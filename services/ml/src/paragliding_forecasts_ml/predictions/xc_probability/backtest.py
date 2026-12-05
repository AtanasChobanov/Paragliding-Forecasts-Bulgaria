"""Artifact-only independent evaluation, immutable publication and full replay."""

from __future__ import annotations

from importlib.resources import files
from pathlib import Path
from time import perf_counter

from ...ingestion.weather.serialization import canonical_json_bytes, pretty_json_bytes, sha256_bytes
from .artifacts import artifact_directory, publish_bundle, read_bundle
from .backtest_metrics import classification, evaluate
from .backtest_models import EvaluationPolicy, load_evaluation_policy
from .backtest_report import LIMITATIONS, report
from .backtest_source import pair_predictions, read_source
from .model_io import load_model
from .models import ArtifactParent
from .policy import POLICY_RESOURCE, load_policy
from .prediction import predict_records
from .study import load_study
from .trials import constant_rates


def evaluation_rows(cases, rates) -> bytes:
    result = []
    for row in cases:
        thresholds = {}
        for i, t in enumerate((100, 200, 300)):
            p, constant, y = row.probabilities[i], rates[f"p{t}"], row.labels[i]
            thresholds[str(t)] = {
                "state": "scored" if p is not None else "prediction_missing",
                "missing_reason": row.missing_reasons[i],
                "model_probability": p,
                "constant_probability": constant,
                "classifications": {
                    name: {
                        "cutoff": cutoff,
                        "model": classification(p, y, cutoff)
                        if p is not None and cutoff is not None
                        else None,
                        "constant": classification(constant, y, cutoff)
                        if p is not None and constant is not None and cutoff is not None
                        else None,
                    }
                    for name, cutoff in (("historical", constant), ("reference_50", 0.5))
                },
            }
        result.append(
            canonical_json_bytes({**row.model_dump(mode="json"), "thresholds": thresholds})
        )
    return b"".join(result)


def parent_references(protocol: EvaluationPolicy) -> tuple[ArtifactParent, ...]:
    return (
        ArtifactParent(kind="model", artifact_id=protocol.model_id),
        ArtifactParent(kind="study", artifact_id=protocol.study_id),
    )


def build_payloads(
    *, project_root: Path, protocol: EvaluationPolicy, protocol_bytes: bytes
) -> dict[str, bytes]:
    """Rebuild exclusively from verified parents; no fit or retained-weather reader."""
    if EvaluationPolicy.model_validate_json(protocol_bytes) != protocol:
        raise ValueError("Evaluation policy bytes and parsed protocol differ.")
    model = load_model(model_id=protocol.model_id, project_root=project_root)
    study = load_study(study_id=protocol.study_id, project_root=project_root)
    if (
        model.study_id != protocol.study_id
        or model.dataset_id != protocol.development_dataset_id
        or study.metadata.dataset_id != protocol.development_dataset_id
        or study.metadata.cohort_plan_id != protocol.cohort_plan_id
        or study.metadata.source_audit_id != protocol.source_audit_id
    ):
        raise ValueError(
            "Frozen model/study/development/cohort/audit linkage differs from protocol."
        )
    source = read_source(project_root=project_root, protocol=protocol)
    if set(source.expected_dates) & {r.inputs.target_local_date for r in study.rows}:
        raise ValueError("Holdout target dates overlap development target dates.")
    policy, _ = load_policy()
    predictions = (
        predict_records(model, protocol.model_id, source.inputs, policy) if source.inputs else ()
    )
    paired = pair_predictions(source, predictions)
    cases = (*paired, *source.excluded)
    rates = constant_rates(study.rows, model.conversion)
    metrics = evaluate(cases, rates, source.expected_dates, protocol)
    metadata = {
        "schema_version": "xc-probability-backtest/1",
        "protocol_version": protocol.schema_version,
        "dataset_id": protocol.dataset_id,
        "model_id": protocol.model_id,
        "study_id": protocol.study_id,
        "development_dataset_id": protocol.development_dataset_id,
        "cohort_plan_id": protocol.cohort_plan_id,
        "source_audit_id": protocol.source_audit_id,
        "source_season": protocol.source_season,
        "dataset_manifest_sha256": sha256_bytes(source.manifest_bytes),
        "evaluation_policy_sha256": sha256_bytes(protocol_bytes),
        "parent_manifest_sha256": {
            p.kind: sha256_bytes(
                (
                    artifact_directory(project_root, p.kind, p.artifact_id) / "manifest.json"
                ).read_bytes()
            )
            for p in parent_references(protocol)
        },
        "audit_context": source.audit_context,
        "training_support": {
            s.parameters.stage: s.parameters.support.model_dump(mode="json") for s in model.models
        },
        "conversion": model.conversion.model_dump(mode="json"),
        "constant_rates": rates,
        "expected_row_count": len(cases),
        "input_row_count": len(paired),
        "excluded_row_count": len(source.excluded),
        "expected_site_day_count": len({(r.site_id, r.target_local_date) for r in cases}),
        "target_date_count": len(source.expected_dates),
        "expected_target_dates": list(source.expected_dates),
        "exclusions": [r.model_dump(mode="json") for r in source.excluded],
        "coverage": {key: cell["coverage"] for key, cell in metrics["cells"].items()},
        "calibration_status": model.calibration_status,
        "confidence_level": model.available_confidence_level,
        "limitations": list(LIMITATIONS),
    }
    return {
        "policy.json": files(__package__).joinpath("resources", POLICY_RESOURCE).read_bytes(),
        "evaluation_policy.json": protocol_bytes,
        "dataset_manifest.json": source.manifest_bytes,
        "backtest.json": pretty_json_bytes(metadata),
        "inputs.jsonl": b"".join(canonical_json_bytes(r) for r in source.inputs),
        "predictions.jsonl": b"".join(canonical_json_bytes(r) for r in predictions),
        "evaluation_rows.jsonl": evaluation_rows(paired, rates),
        "metrics.json": pretty_json_bytes(metrics),
        "report.md": report(metadata, metrics, cases, rates),
    }


def _require_exact(actual: dict[str, bytes], expected: dict[str, bytes]) -> None:
    if actual != expected:
        changed = sorted(
            name
            for name in actual.keys() | expected.keys()
            if actual.get(name) != expected.get(name)
        )
        raise ValueError(
            f"Backtest differs from verified source/model replay: {', '.join(changed)}."
        )


def backtest(*, dataset_id: str, model_id: str, project_root: Path) -> dict:
    started_at = perf_counter()
    protocol, protocol_bytes = load_evaluation_policy()
    if (dataset_id, model_id) != (protocol.dataset_id, protocol.model_id):
        raise ValueError("Backtest v1 requires the pinned independent dataset/model pair.")
    root = project_root.resolve()
    payloads = build_payloads(project_root=root, protocol=protocol, protocol_bytes=protocol_bytes)
    result = publish_bundle(
        root=root,
        kind="backtest",
        payloads=payloads,
        parents=parent_references(protocol),
        started_at=started_at,
        validate_payload=lambda actual: _require_exact(actual, payloads),
    )
    return {
        **result,
        "dataset_id": dataset_id,
        "model_id": model_id,
        "network_access": False,
        "database_access": "none",
    }


def verify_backtest(*, backtest_id: str, project_root: Path) -> dict:
    root = project_root.resolve()
    manifest, payloads = read_bundle(
        artifact_directory(root, "backtest", backtest_id), kind="backtest", artifact_id=backtest_id
    )
    protocol, protocol_bytes = load_evaluation_policy()
    if manifest.parents != parent_references(protocol):
        raise ValueError("Backtest model/study parents differ from the frozen protocol.")
    if payloads.get("evaluation_policy.json") != protocol_bytes:
        raise ValueError("Backtest evaluation policy differs from the packaged frozen protocol.")
    expected = build_payloads(project_root=root, protocol=protocol, protocol_bytes=protocol_bytes)
    _require_exact(payloads, expected)
    return {
        "backtest_id": backtest_id,
        "verified": True,
        "network_access": False,
        "database_access": "none",
    }
