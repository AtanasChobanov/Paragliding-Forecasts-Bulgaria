"""Concurrent fake downloads through the batch entry point, without network access."""

import sqlite3
from threading import Barrier, Event, get_ident
from types import SimpleNamespace

import pytest

from paragliding_forecasts_ml.datasets import weather_backfill_cli as backfill
from paragliding_forecasts_ml.datasets import weather_parallel_backfill as parallel


@pytest.fixture
def batch(tmp_path, monkeypatch):
    jobs = [{"run_key": str(index), "selected_bytes": 2**30} for index in range(4)]
    workload = {
        "jobs": jobs,
        "minimum_free_gib": 1,
        "usage_policy_sha256": "policy",
        "site_config_sha256": "sites",
        "sampling_policy_sha256": "sampling",
        "compact_selection_version": "crop",
    }
    preflight = SimpleNamespace(
        database_url="db",
        **{
            k: workload[k]
            for k in ("site_config_sha256", "sampling_policy_sha256", "compact_selection_version")
        },
    )
    args = SimpleNamespace(
        project_root=tmp_path,
        batch_id="batch",
        policy_file=None,
        database_url="db",
        max_workers=2,
        max_jobs=4,
        minimum_free_gib=1,
        allow_live_network=True,
    )
    states = {}
    monkeypatch.setattr(backfill, "_workload", lambda *_: (tmp_path, workload))
    monkeypatch.setattr(backfill, "_preflight", lambda *_: preflight)
    monkeypatch.setattr(backfill, "load_weather_usage_policy", lambda *_a, **_k: (None, "policy"))
    monkeypatch.setattr(
        backfill, "_job_status", lambda _, job: {"state": states.get(job["run_key"], "pending")}
    )
    monkeypatch.setattr(backfill, "status", lambda _: {"jobs": dict(states)})
    monkeypatch.setattr(parallel.shutil, "disk_usage", lambda _: SimpleNamespace(free=100 * 2**30))
    monkeypatch.setattr(backfill, "_download_job", lambda *_: {})

    def finish(_, job, timing):
        states[job["run_key"]] = "persisted"
        return {"run_key": job["run_key"], "status": "inserted"}

    monkeypatch.setattr(backfill, "_finish_job", finish)
    return args, jobs, states, finish


def test_downloads_overlap_but_processing_is_serial_and_jobs_are_bounded(batch, monkeypatch):
    args, _jobs, states, finish = batch
    args.max_jobs = 2
    barrier = Barrier(2)
    coordinator = get_ident()
    threads = set()

    def download(*_):
        threads.add(get_ident())
        barrier.wait(timeout=5)
        return {}

    def process(*values):
        assert get_ident() == coordinator
        return finish(*values)

    monkeypatch.setattr(backfill, "_download_job", download)
    monkeypatch.setattr(backfill, "_finish_job", process)
    output = backfill.run(args)
    assert len(threads) == 2
    assert [job["run_key"] for job in output["executed_jobs"]] == ["0", "1"]
    assert states == {"0": "persisted", "1": "persisted"}
    assert not (args.project_root / "run.lock").exists()


@pytest.mark.parametrize("workers", [1, 2])
def test_resume_verifies_and_skips_persisted_jobs(batch, monkeypatch, workers):
    args, _jobs, states, _ = batch
    args.max_workers = workers
    states["0"] = "persisted"
    args.max_jobs = 1
    verified = []
    monkeypatch.setattr(
        backfill, "_require_persisted_row", lambda _db, _root, key, job: verified.append((key, job))
    )
    output = backfill.run(args)
    assert verified == [("0", _jobs[0])]
    assert [job["run_key"] for job in output["executed_jobs"]] == ["1"]


@pytest.fixture
def persisted_database(tmp_path):
    directory = tmp_path / "data/local"
    directory.mkdir(parents=True)
    database = directory / "weather.db"
    with sqlite3.connect(database) as connection:
        connection.executescript("""
            CREATE TABLE weather_product_runs (id INTEGER PRIMARY KEY, reference_at_utc TEXT);
            CREATE TABLE weather_ingestion_runs (
                run_key TEXT PRIMARY KEY, status TEXT, target_local_date TEXT, product_run_id INTEGER
            );
            INSERT INTO weather_product_runs VALUES (1, '2025-07-26T06:00:00Z');
            INSERT INTO weather_ingestion_runs VALUES ('saved', 'succeeded', '2025-07-27', 1);
        """)
    return (
        tmp_path,
        database,
        {"target_local_date": "2025-07-27", "selected_cycle_utc": "2025-07-26T06:00:00Z"},
    )


def test_persisted_database_check_needs_no_raw_or_interim_files(persisted_database):
    root, _database, job = persisted_database
    backfill._require_persisted_row("file:./data/local/weather.db", root, "saved", job)
    assert not (root / "data/raw").exists()
    assert not (root / "data/interim").exists()


@pytest.mark.parametrize("change", ["missing", "failed", "date", "cycle"])
def test_persisted_database_check_rejects_inconsistent_evidence(persisted_database, change):
    root, database, job = persisted_database
    with sqlite3.connect(database) as connection:
        if change == "missing":
            connection.execute("DELETE FROM weather_ingestion_runs")
        elif change == "failed":
            connection.execute("UPDATE weather_ingestion_runs SET status = 'failed'")
        elif change == "date":
            connection.execute("UPDATE weather_ingestion_runs SET target_local_date = '2025-07-28'")
        else:
            connection.execute(
                "UPDATE weather_product_runs SET reference_at_utc = '2025-07-26T12:00:00Z'"
            )
    with pytest.raises(backfill.BackfillError):
        backfill._require_persisted_row("file:./data/local/weather.db", root, "saved", job)


def test_disk_reservations_reduce_concurrency(batch, monkeypatch):
    args, _, _, finish = batch
    # Exactly one raw + scratch reservation above the minimum-free reserve.
    monkeypatch.setattr(parallel.shutil, "disk_usage", lambda _: SimpleNamespace(free=4 * 2**30))
    active = set()

    def download(_, directory, job):
        assert not active
        active.add(job["run_key"])
        return {}

    def process(_, job, timing):
        active.remove(job["run_key"])
        return finish(args, job, timing)

    monkeypatch.setattr(backfill, "_download_job", download)
    monkeypatch.setattr(backfill, "_finish_job", process)
    assert len(backfill.run(args)["executed_jobs"]) == 4


def test_insufficient_disk_stops_before_download(batch, monkeypatch):
    args, *_ = batch
    monkeypatch.setattr(parallel.shutil, "disk_usage", lambda _: SimpleNamespace(free=0))
    monkeypatch.setattr(backfill, "_download_job", lambda *_: pytest.fail("download started"))
    with pytest.raises(backfill.BackfillError, match="Free space"):
        backfill.run(args)
    assert not (args.project_root / "run.lock").exists()


@pytest.mark.parametrize("failure", [RuntimeError("network"), KeyboardInterrupt()])
def test_failure_drains_active_downloads_before_releasing_batch_lock(batch, monkeypatch, failure):
    args, *_ = batch
    barrier = Barrier(2)
    failed = Event()
    drained = Event()
    started = []

    def download(_, directory, job):
        started.append(job["run_key"])
        barrier.wait(timeout=5)
        if job["run_key"] == "0":
            failed.set()
            raise failure
        assert failed.wait(timeout=5)
        assert (directory / "run.lock").exists()
        drained.set()
        return {}

    monkeypatch.setattr(backfill, "_download_job", download)
    with pytest.raises(type(failure)):
        backfill.run(args)
    assert drained.is_set()
    assert sorted(started) == ["0", "1"]
    assert not (args.project_root / "run.lock").exists()


def test_second_batch_writer_is_rejected(batch):
    args, *_ = batch
    lock = args.project_root / "run.lock"
    lock.write_text("existing writer")
    with pytest.raises(backfill.BackfillError, match="writer lock"):
        backfill.run(args)
    assert lock.read_text() == "existing writer"


def test_terminal_job_status_stops_new_scheduling(batch, monkeypatch):
    args, *_ = batch
    monkeypatch.setattr(backfill, "_finish_job", lambda *_: {"status": "quarantined"})
    assert backfill.run(args)["executed_jobs"] == [{"status": "quarantined"}]


def test_cli_worker_default_and_invalid_count(capsys):
    parsed = backfill.build_parser().parse_args(["batch-run", "--batch-id", "batch"])
    assert parsed.max_workers == 1
    assert backfill.main(["batch-run", "--batch-id", "batch", "--max-workers", "0"]) == 2
    assert "--max-workers must be positive" in capsys.readouterr().err


def test_single_worker_retains_sequential_entry_point(batch, monkeypatch):
    args, _, _, finish = batch
    args.max_workers = 1
    args.max_jobs = 2
    events = []
    monkeypatch.setattr(
        backfill,
        "_download_job",
        lambda _, directory, job: events.append(("download", job["run_key"])) or {},
    )

    def process(_, job, timing):
        events.append(("process", job["run_key"]))
        return finish(args, job, timing)

    monkeypatch.setattr(backfill, "_finish_job", process)
    assert len(backfill.run(args)["executed_jobs"]) == 2
    assert events == [("download", "0"), ("process", "0"), ("download", "1"), ("process", "1")]


def test_processing_failure_drains_downloads(batch, monkeypatch):
    args, *_ = batch
    started = []

    def download(_, directory, job):
        assert (directory / "run.lock").exists()
        started.append(job["run_key"])
        return {}

    def process(*_):
        raise backfill.BackfillError("processing failed")

    monkeypatch.setattr(backfill, "_download_job", download)
    monkeypatch.setattr(backfill, "_finish_job", process)
    with pytest.raises(backfill.BackfillError, match="processing failed"):
        backfill.run(args)
    assert sorted(started) == ["0", "1"]
    assert not (args.project_root / "run.lock").exists()
