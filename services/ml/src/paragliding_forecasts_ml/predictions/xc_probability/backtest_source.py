"""Verified joined-artifact projection with label sidecars and exact cohort coverage."""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path

from ...datasets.weather_cohort import _load_audit
from ...datasets.weather_join_verify import verify_joined_dataset
from ...ingestion.weather.serialization import canonical_json_bytes, sha256_bytes
from .backtest_models import EvaluationCase, EvaluationPolicy
from .inputs import ForecastInput, joined_input
from .policy import load_policy
from .prediction import PredictionRow
from .study import _source_manifest


@dataclass(frozen=True)
class BacktestSource:
    manifest_bytes: bytes
    manifest: dict
    inputs: tuple[ForecastInput, ...]
    sources: tuple[dict, ...]
    excluded: tuple[EvaluationCase, ...]
    expected_dates: tuple[str, ...]
    audit_context: dict


def pair_predictions(
    source: BacktestSource, predictions: tuple[PredictionRow, ...]
) -> tuple[EvaluationCase, ...]:
    result = []
    for inputs, sidecar, prediction in zip(source.inputs, source.sources, predictions, strict=True):
        if prediction.input_sha256 != sha256_bytes(canonical_json_bytes(inputs)) or (
            prediction.run_key,
            prediction.site_id,
            prediction.target_local_date,
            prediction.horizon_days,
        ) != (inputs.run_key, inputs.site_id, inputs.target_local_date, inputs.horizon_days):
            raise ValueError("Backtest prediction does not match its saved input and label key.")
        metrics = (
            prediction.probabilities.p100,
            prediction.probabilities.p200,
            prediction.probabilities.p300,
        )
        result.append(
            EvaluationCase(
                **{
                    **sidecar,
                    "forecast_identity": {
                        **sidecar["forecast_identity"],
                        "source_ready_at_utc": inputs.source_ready_at_utc,
                    },
                },
                input_sha256=prediction.input_sha256,
                run_key=prediction.run_key,
                probabilities=tuple(m.value for m in metrics),
                missing_reasons=tuple(getattr(m, "missing_reason", None) for m in metrics),
            )
        )
    return tuple(result)


def checked_bytes(path: Path, expected: dict) -> bytes:
    content = path.read_bytes()
    if expected != {"bytes": len(content), "sha256": sha256_bytes(content)}:
        raise ValueError(f"Verified backtest source changed before projection: {path.name}.")
    return content


def label_sidecar(row: dict) -> dict:
    evidence = row["label_evidence"]
    states = tuple(evidence["labels"][str(t)]["state"] for t in (100, 200, 300))
    if any(state not in {"positive", "negative"} for state in states):
        raise ValueError("Unknown outcome cannot enter the backtest.")
    return {
        **{key: row[key] for key in ("site_id", "site_slug", "target_local_date", "horizon_days")},
        "label_row_sha256": evidence["label_row_sha256"],
        "label_evidence": evidence,
        "labels": tuple(int(state == "positive") for state in states),
        "forecast_identity": {
            key: row[key]
            for key in (
                "issue_local_date",
                "cycle_reference_utc",
                "issue_cutoff_utc",
                "valid_times_utc",
            )
        },
    }


def read_source(*, project_root: Path, protocol: EvaluationPolicy) -> BacktestSource:
    verification = verify_joined_dataset(dataset_id=protocol.dataset_id, project_root=project_root)
    if verification.get("verified") is not True or verification.get("split") != "backtest":
        raise ValueError("Backtest requires successfully verified backtest artifacts.")
    directory = project_root / "data/processed/joined-weather" / protocol.dataset_id
    manifest_bytes = (directory / "manifest.json").read_bytes()
    manifest = _source_manifest(manifest_bytes, "dataset_id", protocol.dataset_id)
    if (
        manifest["schema_version"] != "weather-flight-joined-dataset/3"
        or manifest["split"] != "backtest"
        or manifest["cohort_plan_id"] != protocol.cohort_plan_id
        or manifest["source_audit_id"] != protocol.source_audit_id
    ):
        raise ValueError("Backtest source schema, split, cohort or audit differs from protocol.")
    cohort_dir = project_root / "data/processed/weather-cohorts" / protocol.cohort_plan_id
    cohort = _source_manifest(
        (cohort_dir / "manifest.json").read_bytes(), "plan_id", protocol.cohort_plan_id
    )
    if cohort["source_audit_id"] != protocol.source_audit_id:
        raise ValueError("Backtest cohort has a different audit parent.")
    audit_dir = project_root / "data/processed/flight-label-audits" / protocol.source_audit_id
    audit_manifest, audited_rows, audit_manifest_sha = _load_audit(
        audit_dir, protocol.source_audit_id
    )
    season_rows = [r for r in audited_rows if r["source_season"] == protocol.source_season]
    audited = {(r["site_id"], r["local_date"]): r for r in season_rows}
    calendar = [
        r
        for line in checked_bytes(
            audit_dir / "site_day_label_audit.jsonl",
            audit_manifest["outputs"]["site_day_label_audit.jsonl"],
        ).splitlines()
        if (r := json.loads(line))["source_season"] == protocol.source_season
    ]
    audit_context = {
        "manifest_sha256": audit_manifest_sha,
        "calendar_site_days": len(calendar),
        "unknown_site_days": {
            str(t): sum(r["labels"][str(t)]["state"] == "unknown" for r in calendar)
            for t in protocol.thresholds
        },
    }
    selected_bytes = checked_bytes(
        cohort_dir / "selected_site_days.jsonl", cohort["outputs"]["selected_site_days.jsonl"]
    )
    selected = {}
    for line in selected_bytes.splitlines():
        row = json.loads(line)
        if row["split"] != "backtest":
            continue
        key = row["site_id"], row["target_local_date"]
        if key in selected or row["source_season"] != protocol.source_season:
            raise ValueError(
                "Backtest cohort contains repeated site-days or a wrong source season."
            )
        selected[key] = row
    expected = {(site, target, h) for site, target in selected for h in protocol.horizons}
    if not expected:
        raise ValueError("Backtest cohort is empty.")
    seen, signatures, projected, excluded = set(), {}, [], []
    policy, _ = load_policy()
    for name in ("backtest_2025_examples.jsonl", "excluded_examples.jsonl"):
        content = checked_bytes(directory / name, manifest["outputs"][name])
        for line in content.splitlines():
            row = json.loads(line)
            key = row["site_id"], row["target_local_date"], row["horizon_days"]
            if key not in expected or key in seen or row["split"] != "backtest":
                raise ValueError("Backtest cohort key is unexpected or repeated.")
            seen.add(key)
            cohort_row = selected[key[:2]]
            sidecar = label_sidecar(row)
            label = audited[key[:2]]
            if sidecar["label_evidence"] != {
                **{k: label[k] for k in ("labels", "flight_count", "max_distance_km", "coverage")},
                "label_row_sha256": sha256_bytes(canonical_json_bytes(label)),
            }:
                raise ValueError("Joined outcome evidence differs from the original audited label.")
            if (
                row["site_slug"] != cohort_row["site_slug"]
                or sidecar["label_row_sha256"] != cohort_row["label_row_sha256"]
                or tuple(
                    row["label_evidence"]["labels"][str(t)]["state"] for t in protocol.thresholds
                )
                != tuple(cohort_row["labels"][str(t)] for t in protocol.thresholds)
                or row["sampling_weight"] != 1
                or row["sampling_weight"] != cohort_row["sampling_weight"]
                or row["inclusion_probability"] != {"numerator": 1, "denominator": 1}
                or row["inclusion_probability"] != cohort_row["inclusion_probability"]
            ):
                raise ValueError("Backtest label, site or sampling metadata differs from cohort.")
            signature = json.dumps(row["label_evidence"], sort_keys=True)
            if signatures.setdefault(key[:2], signature) != signature:
                raise ValueError("Backtest label evidence differs across horizons.")
            if name == "excluded_examples.jsonl":
                excluded.append(
                    EvaluationCase(
                        **sidecar,
                        probabilities=(None,) * 3,
                        missing_reasons=(None,) * 3,
                        exclusion_reason=row["reason"],
                    )
                )
            else:
                projected.append((joined_input(row, policy, require_available=False), sidecar))
    if seen != expected:
        raise ValueError(
            "Backtest must retain every expected site-day/horizon, including exclusions."
        )
    projected.sort(key=lambda pair: (pair[0].run_key, pair[0].site_id))
    keys = [(row.run_key, row.site_id) for row, _ in projected]
    if len(set(keys)) != len(keys):
        raise ValueError("Backtest repeats a run/site input identity.")
    if len(projected) != manifest["examples"] or len(excluded) != manifest["excluded"]:
        raise ValueError("Backtest source row counts differ from manifest.")
    return BacktestSource(
        manifest_bytes,
        manifest,
        tuple(row for row, _ in projected),
        tuple(sidecar for _, sidecar in projected),
        tuple(excluded),
        tuple(sorted({target for _, target in selected})),
        audit_context,
    )
