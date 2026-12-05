"""Disposable end-to-end backtest/CLI/replay tests; never uses owner data."""

import json
import socket
import sqlite3
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from importlib.resources import files
from pathlib import Path
from time import perf_counter

import pytest
from services.ml.tests.test_xc_probability_backtest_source import write_source
from sklearn.linear_model import LogisticRegression

from paragliding_forecasts_ml.ingestion.weather.serialization import (
    canonical_json_bytes,
    pretty_json_bytes,
)
from paragliding_forecasts_ml.predictions.xc_probability import backtest as bt
from paragliding_forecasts_ml.predictions.xc_probability import cli, model_io, selection, trials
from paragliding_forecasts_ml.predictions.xc_probability.artifacts import (
    artifact_directory,
    publish_bundle,
    read_bundle,
)
from paragliding_forecasts_ml.predictions.xc_probability.backtest_models import (
    load_evaluation_policy,
)
from paragliding_forecasts_ml.predictions.xc_probability.backtest_report import number
from paragliding_forecasts_ml.predictions.xc_probability.policy import load_policy
from paragliding_forecasts_ml.predictions.xc_probability.study import (
    compile_study,
    validate_study_payload,
)


def prepare_fixture(root, monkeypatch, study):
    protocol, _ = write_source(root, monkeypatch, excluded=True)
    cohort_bytes = (
        root / "data/processed/weather-cohorts" / protocol.cohort_plan_id / "manifest.json"
    ).read_bytes()
    from paragliding_forecasts_ml.ingestion.weather.serialization import sha256_bytes

    development = {
        "schema_version": "weather-flight-joined-dataset/4",
        "split": "development",
        "excluded": 0,
        "examples": len(study.rows),
        "cohort_plan_id": protocol.cohort_plan_id,
        "source_audit_id": protocol.source_audit_id,
        "parent_dataset_id": "b" * 64,
        "correction_id": "c" * 64,
    }
    dataset_id = sha256_bytes(canonical_json_bytes(development))
    dataset_bytes = canonical_json_bytes({**development, "dataset_id": dataset_id})
    policy, _ = load_policy()
    study = compile_study(
        study.rows,
        policy=policy,
        lineage={
            **{
                k: development[k]
                for k in ("parent_dataset_id", "correction_id", "cohort_plan_id", "source_audit_id")
            },
            "dataset_id": dataset_id,
            "dataset_manifest_sha256": sha256_bytes(dataset_bytes),
            "cohort_manifest_sha256": sha256_bytes(cohort_bytes),
        },
    )
    study_result = publish_bundle(
        root=root,
        kind="study",
        started_at=perf_counter(),
        payloads={
            "study.json": pretty_json_bytes(study.metadata),
            "rows.jsonl": b"".join(canonical_json_bytes(r) for r in study.rows),
            "weights.json": pretty_json_bytes(
                {"weights": [r.model_dump(mode="json") for r in study.weights]}
            ),
            "dataset_manifest.json": dataset_bytes,
            "cohort_manifest.json": cohort_bytes,
        },
        validate_payload=validate_study_payload,
    )
    study_id = study_result["study_id"]
    trial_ids = [
        trials.train_trials(study_id=study_id, fold=fold, project_root=root, experiment_version=1)[
            "trial_id"
        ]
        for fold in (2023, 2024)
    ]
    chosen = selection.select_recipe(study_id=study_id, trial_ids=trial_ids, project_root=root)
    model_id = model_io.train_final(
        study_id=study_id, selection_id=chosen["selection_id"], project_root=root
    )["model_id"]
    protocol = protocol.model_copy(
        update={"model_id": model_id, "study_id": study_id, "development_dataset_id": dataset_id}
    )
    monkeypatch.setattr(
        bt, "load_evaluation_policy", lambda: (protocol, pretty_json_bytes(protocol))
    )
    return protocol


def blocked(*args, **kwargs):
    pytest.fail("Backtest/replay attempted fitting, SQLite or network access.")


def test_offline_cli_publishes_reuses_replays_and_rejects_all_tampering(
    tmp_path, monkeypatch, synthetic_study, capsys
):
    protocol = prepare_fixture(tmp_path, monkeypatch, synthetic_study)
    model = bt.load_model(model_id=protocol.model_id, project_root=tmp_path)
    study = bt.load_study(study_id=protocol.study_id, project_root=tmp_path)
    with monkeypatch.context() as broken:
        broken.setattr(
            bt, "load_model", lambda **kw: model.model_copy(update={"study_id": "f" * 64})
        )
        with pytest.raises(ValueError, match="linkage"):
            bt.build_payloads(
                project_root=tmp_path, protocol=protocol, protocol_bytes=pretty_json_bytes(protocol)
            )
    with monkeypatch.context() as broken:
        source = bt.read_source(project_root=tmp_path, protocol=protocol)
        row = study.rows[0]
        overlap = row.model_copy(
            update={
                "inputs": row.inputs.model_copy(
                    update={"target_local_date": source.expected_dates[0]}
                )
            }
        )
        broken.setattr(
            bt, "load_study", lambda **kw: replace(study, rows=(overlap, *study.rows[1:]))
        )
        with pytest.raises(ValueError, match="overlap"):
            bt.build_payloads(
                project_root=tmp_path, protocol=protocol, protocol_bytes=pretty_json_bytes(protocol)
            )
    before = {p.relative_to(tmp_path): p.read_bytes() for p in tmp_path.rglob("*") if p.is_file()}
    monkeypatch.setattr(LogisticRegression, "fit", blocked)
    monkeypatch.setattr(sqlite3, "connect", blocked)
    monkeypatch.setattr(socket.socket, "connect", blocked)
    args = [
        "backtest",
        "--model-id",
        protocol.model_id,
        "--dataset-id",
        protocol.dataset_id,
        "--project-root",
        str(tmp_path),
    ]
    assert cli.main(args) == 0
    output = capsys.readouterr()
    assert not output.err
    first = json.loads(output.out)
    assert first["reused"] is False and first["database_access"] == "none"
    directory = Path(first["output_directory"])
    manifest_bytes = (directory / "manifest.json").read_bytes()
    metadata = json.loads((directory / "backtest.json").read_bytes())
    metrics = json.loads((directory / "metrics.json").read_bytes())
    assert metadata["expected_row_count"] == 42 and metadata["excluded_row_count"] == 1
    assert metadata["input_row_count"] == 41
    assert metrics["primary"]["model"] is not None
    assert len((directory / "inputs.jsonl").read_bytes().splitlines()) == 41
    assert b"private-fixture" not in (directory / "inputs.jsonl").read_bytes()
    assert b"private-fixture" in (directory / "evaluation_rows.jsonl").read_bytes()
    assert "Ограничения" in (directory / "report.md").read_text(encoding="utf-8")
    assert cli.main(args) == 0
    repeat = json.loads(capsys.readouterr().out)
    assert repeat["backtest_id"] == first["backtest_id"] and repeat["reused"] is True
    assert (directory / "manifest.json").read_bytes() == manifest_bytes
    assert (
        cli.main(
            [
                "verify-backtest",
                "--backtest-id",
                first["backtest_id"],
                "--project-root",
                str(tmp_path),
            ]
        )
        == 0
    )
    assert json.loads(capsys.readouterr().out)["verified"] is True
    for relative, content in before.items():
        assert (tmp_path / relative).read_bytes() == content
    added = {p.relative_to(tmp_path) for p in tmp_path.rglob("*") if p.is_file()} - before.keys()
    assert all(
        str(p).replace("\\", "/").startswith("data/processed/xc-probability/backtest/")
        for p in added
    )

    # Hash verification rejects any changed byte; full replay rejects forged metric/report content too.
    manifest, payloads = read_bundle(directory, kind="backtest", artifact_id=first["backtest_id"])
    for name in payloads:
        path = directory / name
        content = path.read_bytes()
        path.write_bytes(content + b" ")
        with pytest.raises(ValueError, match="changed"):
            bt.verify_backtest(backtest_id=first["backtest_id"], project_root=tmp_path)
        path.write_bytes(content)
    for name in (
        "inputs.jsonl",
        "evaluation_rows.jsonl",
        "metrics.json",
        "report.md",
        "dataset_manifest.json",
        "backtest.json",
    ):
        forged = publish_bundle(
            root=tmp_path,
            kind="backtest",
            started_at=perf_counter(),
            parents=manifest.parents,
            payloads={**payloads, name: payloads[name] + b" "},
            validate_payload=lambda p: None,
        )
        with pytest.raises(ValueError, match="differs from verified"):
            bt.verify_backtest(backtest_id=forged["backtest_id"], project_root=tmp_path)
    model_manifest = artifact_directory(tmp_path, "model", protocol.model_id) / "manifest.json"
    saved = model_manifest.read_bytes()
    data = json.loads(saved)
    data["execution"]["elapsed_seconds_before_publication"] += 1
    model_manifest.write_bytes(pretty_json_bytes(data))
    with pytest.raises(ValueError, match="backtest.json"):
        bt.verify_backtest(backtest_id=first["backtest_id"], project_root=tmp_path)
    model_manifest.write_bytes(saved)
    source_file = (
        tmp_path
        / "data/processed/joined-weather"
        / protocol.dataset_id
        / "backtest_2025_examples.jsonl"
    )
    source_file.write_bytes(source_file.read_bytes() + b" ")
    with pytest.raises(ValueError, match="source changed"):
        bt.verify_backtest(backtest_id=first["backtest_id"], project_root=tmp_path)


def test_concurrent_atomic_backtest_publication_and_failure_leave_no_partial_bundle(
    tmp_path, monkeypatch
):
    # Exercise the shared publisher without concurrently invoking sklearn/native model loading.
    protocol, content = load_evaluation_policy()
    monkeypatch.setattr(bt, "load_evaluation_policy", lambda: (protocol, content))
    monkeypatch.setattr(
        bt,
        "build_payloads",
        lambda **kw: {
            "fixture.json": b"{}\n",
            "policy.json": files(bt.__package__)
            .joinpath("resources", bt.POLICY_RESOURCE)
            .read_bytes(),
        },
    )

    def run():
        return bt.backtest(
            dataset_id=protocol.dataset_id, model_id=protocol.model_id, project_root=tmp_path
        )

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda _: run(), range(2)))
    assert results[0]["backtest_id"] == results[1]["backtest_id"]
    assert sorted(r["reused"] for r in results) == [False, True]
    directory = Path(results[0]["output_directory"])
    assert {p.name for p in directory.parent.iterdir()} == {directory.name}
    with pytest.raises(ValueError):
        publish_bundle(
            root=tmp_path,
            kind="backtest",
            payloads={"bad": b"bad"},
            started_at=perf_counter(),
            validate_payload=lambda p: (_ for _ in ()).throw(ValueError("synthetic failure")),
        )
    assert {p.name for p in directory.parent.iterdir()} == {directory.name}


def test_pinned_ids_are_checked_before_loading_sources(tmp_path, monkeypatch, capsys):
    monkeypatch.setattr(bt, "build_payloads", blocked)
    assert (
        cli.main(
            [
                "backtest",
                "--dataset-id",
                "a" * 64,
                "--model-id",
                "b" * 64,
                "--project-root",
                str(tmp_path),
            ]
        )
        == 1
    )
    output = capsys.readouterr()
    assert not output.out and "pinned" in output.err
    assert not list(tmp_path.iterdir())


def test_installed_console_help_and_invalid_arguments_do_not_load_data():
    console = Path(sys.executable).parent / (
        "xc-probability.exe" if sys.platform == "win32" else "xc-probability"
    )
    for command in ("backtest", "verify-backtest"):
        result = subprocess.run(
            [str(console), command, "--help"], capture_output=True, text=True, check=False
        )
        assert result.returncode == 0 and "--project-root" in result.stdout
        invalid = subprocess.run(
            [str(console), command, "--allow-live-network"],
            capture_output=True,
            text=True,
            check=False,
        )
        assert invalid.returncode == 2 and not invalid.stdout


def test_report_preserves_tiny_nonzero_values():
    assert number(1e-8) != "0.0000"
    assert number(1e-8, percent=True) != "0.00%"
    assert number(None) == "—"
