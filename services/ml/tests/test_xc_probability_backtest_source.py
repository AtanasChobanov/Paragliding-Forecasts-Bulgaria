"""Synthetic joined projection; no owner data or real weather commands."""

import copy
from datetime import date, timedelta

import pytest
from services.ml.tests.test_xc_probability_study import synthetic_sources

from paragliding_forecasts_ml.ingestion.gfs.models import sofia_window_instants
from paragliding_forecasts_ml.ingestion.weather.serialization import (
    canonical_json_bytes,
    sha256_bytes,
)
from paragliding_forecasts_ml.predictions.xc_probability import backtest_source
from paragliding_forecasts_ml.predictions.xc_probability.backtest_models import (
    load_evaluation_policy,
)
from paragliding_forecasts_ml.predictions.xc_probability.inputs import joined_input
from paragliding_forecasts_ml.predictions.xc_probability.policy import load_policy


def write_source(root, monkeypatch, *, mutate=None, excluded=False):
    selected, original = synthetic_sources()
    selected = copy.deepcopy([r for r in selected if r["source_season"] == 2024])
    rows = copy.deepcopy([r for r in original if r["target_local_date"].startswith("2023")])
    audit = []
    for row in selected:
        row.update(
            source_season=2025,
            split="backtest",
            sampling_weight=1,
            inclusion_probability={"numerator": 1, "denominator": 1},
        )
        row["target_local_date"] = row["target_local_date"].replace("2023", "2024")
        label = {
            "source_season": 2025,
            "site_id": row["site_id"],
            "local_date": row["target_local_date"],
            "labels": {
                t: {
                    "state": s,
                    "positive_source_flight_ids": ["private-fixture"] if s == "positive" else [],
                }
                for t, s in row["labels"].items()
            },
            "flight_count": 5,
            "max_distance_km": 350 if row["labels"]["300"] == "positive" else 150,
            "coverage": {"mature": True},
        }
        row["label_row_sha256"] = sha256_bytes(canonical_json_bytes(label))
        audit.append(label)
    by_key = {(r["site_id"], r["target_local_date"]): r for r in selected}
    audited = {(r["site_id"], r["local_date"]): r for r in audit}
    for row in rows:
        row["target_local_date"] = row["target_local_date"].replace("2023", "2024")
        target = row["target_local_date"]
        issue = date.fromisoformat(target) - timedelta(days=row["horizon_days"])
        row.update(
            split="backtest",
            sampling_weight=1,
            inclusion_probability={"numerator": 1, "denominator": 1},
            issue_local_date=str(issue),
            cycle_reference_utc=f"{issue}T06:00:00Z",
            issue_cutoff_utc=f"{issue}T13:00:00Z",
            valid_times_utc=list(sofia_window_instants(target)),
        )
        row["weather"]["required_inputs_last_modified_at_utc"] = f"{issue}T10:00:00Z"
        key = row["site_id"], target
        row["label_evidence"] = {
            **{
                k: audited[key][k]
                for k in ("labels", "flight_count", "max_distance_km", "coverage")
            },
            "label_row_sha256": by_key[key]["label_row_sha256"],
        }
    if mutate:
        mutate(selected, rows)

    def digest(content):
        return {"bytes": len(content), "sha256": sha256_bytes(content)}

    calendar = b"".join(canonical_json_bytes(r) for r in audit)
    audit_dir = root / "data/processed/flight-label-audits" / ("f" * 64)
    audit_dir.mkdir(parents=True, exist_ok=True)
    (audit_dir / "site_day_label_audit.jsonl").write_bytes(calendar)
    monkeypatch.setattr(
        backtest_source,
        "_load_audit",
        lambda *a: ({"outputs": {"site_day_label_audit.jsonl": digest(calendar)}}, audit, "f" * 64),
    )
    selected_bytes = b"".join(canonical_json_bytes(r) for r in selected)
    cohort = {
        "source_audit_id": "f" * 64,
        "outputs": {"selected_site_days.jsonl": digest(selected_bytes)},
    }
    cohort_id = sha256_bytes(canonical_json_bytes(cohort))
    cohort_dir = root / "data/processed/weather-cohorts" / cohort_id
    cohort_dir.mkdir(parents=True, exist_ok=True)
    (cohort_dir / "manifest.json").write_bytes(
        canonical_json_bytes({**cohort, "plan_id": cohort_id})
    )
    (cohort_dir / "selected_site_days.jsonl").write_bytes(selected_bytes)
    exclusions = []
    if excluded:
        row = rows.pop(0)
        row.pop("weather")
        exclusions = [{**row, "reason": "missing_weather"}]
    payloads = {
        "backtest_2025_examples.jsonl": b"".join(canonical_json_bytes(r) for r in rows),
        "excluded_examples.jsonl": b"".join(canonical_json_bytes(r) for r in exclusions),
    }
    manifest = {
        "schema_version": "weather-flight-joined-dataset/3",
        "split": "backtest",
        "cohort_plan_id": cohort_id,
        "source_audit_id": "f" * 64,
        "examples": len(rows),
        "excluded": len(exclusions),
        "outputs": {name: digest(content) for name, content in payloads.items()},
    }
    dataset_id = sha256_bytes(canonical_json_bytes(manifest))
    directory = root / "data/processed/joined-weather" / dataset_id
    directory.mkdir(parents=True, exist_ok=True)
    (directory / "manifest.json").write_bytes(
        canonical_json_bytes({**manifest, "dataset_id": dataset_id})
    )
    for name, content in payloads.items():
        (directory / name).write_bytes(content)
    monkeypatch.setattr(
        backtest_source,
        "verify_joined_dataset",
        lambda **kw: {"verified": True, "split": "backtest"},
    )
    policy, _ = load_evaluation_policy()
    return policy.model_copy(
        update={"dataset_id": dataset_id, "cohort_plan_id": cohort_id, "source_audit_id": "f" * 64}
    ), rows


def test_projection_has_no_labels_and_covers_excluded_keys(tmp_path, monkeypatch):
    protocol, rows = write_source(tmp_path, monkeypatch, excluded=True)
    source = backtest_source.read_source(project_root=tmp_path, protocol=protocol)
    assert len(source.inputs) == 41 and len(source.excluded) == 1
    assert len(source.expected_dates) == 2
    assert source.excluded[0].exclusion_reason == "missing_weather"
    serialized = b"".join(canonical_json_bytes(r) for r in source.inputs)
    assert b"private-fixture" not in serialized and b"label" not in serialized
    policy, _ = load_policy()
    before = joined_input(rows[0], policy)
    rows[0]["label_evidence"] = {"poison": "never-a-predictor"}
    assert joined_input(rows[0], policy) == before


@pytest.mark.parametrize(
    "mutation",
    [
        lambda s, r: r.append(copy.deepcopy(r[0])),
        lambda s, r: r.pop(),
        lambda s, r: s[0].update(source_season=2024),
        lambda s, r: r[0]["label_evidence"].update(flight_count=999),
        lambda s, r: r[0].update(sampling_weight=2),
        lambda s, r: r[0]["weather"]["feature_quality"][0].update(native_unit="wrong"),
        lambda s, r: r[0]["weather"].update(
            required_inputs_last_modified_at_utc="2024-10-04T20:00:00Z"
        ),
    ],
)
def test_projection_rejects_broken_keys_lineage_units_and_cutoff(tmp_path, monkeypatch, mutation):
    protocol, _ = write_source(tmp_path, monkeypatch, mutate=mutation)
    with pytest.raises(ValueError):
        backtest_source.read_source(project_root=tmp_path, protocol=protocol)


def test_missing_features_remain_explicit_without_weakening_training(tmp_path, monkeypatch):
    def missing(s, rows):
        policy, _ = load_policy()
        spec = next(x for x in policy.required_features if x.scope == "daily")
        rows[0]["weather"]["features"][spec.feature_key] = None
        rows[0]["weather"]["feature_quality"][0].update(
            quality_state="missing", missing_reason_code="fixture_missing"
        )

    protocol, rows = write_source(tmp_path, monkeypatch, mutate=missing)
    source = backtest_source.read_source(project_root=tmp_path, protocol=protocol)
    assert any(o.value is None for r in source.inputs for o in r.observations)
    policy, _ = load_policy()
    with pytest.raises(ValueError, match="Required training feature"):
        joined_input(rows[0], policy)
