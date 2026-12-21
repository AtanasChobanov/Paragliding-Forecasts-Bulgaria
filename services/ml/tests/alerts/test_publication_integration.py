import json
from contextlib import closing
from datetime import UTC, date, datetime, time, timedelta
from types import SimpleNamespace
from uuid import uuid4

import pytest

from paragliding_forecasts_ml.alerts import preview
from paragliding_forecasts_ml.predictions.publication import cli
from paragliding_forecasts_ml.predictions.publication.weather import SOFIA, ForecastHorizon
from paragliding_forecasts_ml.storage.file_lock import LockBusyError, file_lock

ISSUE = date(2026, 12, 14)


def moment(issue, hours=19, minutes=0):
    return datetime.combine(issue, time(hours, minutes), SOFIA)


def job(issue, horizon, publication_id=None, *, status="published"):
    return {
        "cycle_reference_utc": ForecastHorizon(issue, horizon).cycle,
        "publication": {"id": publication_id} if publication_id else None,
        "status": status,
    }


@pytest.fixture
def publish_cli(alert_db, monkeypatch, capsys):
    scheduler = SimpleNamespace(
        status=0, jobs=[], visible={}, error=None, now=moment(ISSUE, 19, 59)
    )

    class StubSchedule:
        def __init__(self, _weather, *, started, **_kwargs):
            self.today = started.astimezone(SOFIA).date()

        def run(self, *_pools, **_scope):
            if scheduler.error:
                raise scheduler.error
            return scheduler.status, {
                "status": "complete" if scheduler.status == 0 else "incomplete",
                "jobs": scheduler.jobs,
                "visible_publications_at_start": scheduler.visible,
            }

    sites = {number: f"test-{number}" for number in range(1, 8)}
    monkeypatch.setattr(cli, "_clock", lambda: scheduler.now)
    monkeypatch.setattr(cli, "_preflight", lambda *_: SimpleNamespace(database_url=alert_db.url))
    monkeypatch.setattr(
        cli,
        "load_weather_usage_policy",
        lambda *_, **kw: (
            SimpleNamespace(operational_use_allowed=True),
            None,
        ),
    )
    monkeypatch.setattr(
        cli,
        "load_site_sampling_configs",
        lambda *_, **kw: [
            SimpleNamespace(site_id=site_id, site_slug=slug) for site_id, slug in sites.items()
        ],
    )
    monkeypatch.setattr(cli, "load_model", lambda **kw: SimpleNamespace(site_categories=sites))
    monkeypatch.setattr(cli, "ForecastSchedule", StubSchedule)

    def invoke(*scope):
        status = cli.main(
            ["--project-root", str(alert_db.root), "--model-id", alert_db.model_id, *scope]
        )
        return status, json.loads(capsys.readouterr().out)

    return scheduler, invoke


def test_current_issue_evaluates_after_schedule_under_its_lock(alert_db, publish_cli, monkeypatch):
    scheduler, invoke = publish_cli
    output = []
    for horizon in (1, 2, 3):
        published, prediction = alert_db.publish(ISSUE, ISSUE + timedelta(days=horizon), 0.40, 0.15)
        scheduler.jobs.append(job(ISSUE, horizon, published))
        output.append(prediction)

    evaluate = cli.evaluate_publications

    def evaluate_under_lock(**kwargs):
        lock_path = alert_db.path.with_name(f"{alert_db.path.name}.forecast-publish.lock")
        with pytest.raises(LockBusyError), file_lock(lock_path):
            pytest.fail("Expected the forecast publication lock to be held")
        result = evaluate(**kwargs)
        scheduler.now += timedelta(minutes=2)
        return result

    monkeypatch.setattr(cli, "evaluate_publications", evaluate_under_lock)
    status, report = invoke("--issue-date", ISSUE.isoformat())
    assert status == 0
    assert report["alerts"]["policy_version"] == "xc-alert-policy/1"
    assert report["alerts"]["present_horizons"] == [1, 2, 3]
    assert report["alerts"]["missing_horizons"] == []
    assert report["alerts"]["evaluated_criteria"] == 6
    assert (
        report["alerts"]["recorded_evaluations"] == report["alerts"]["recorded_notifications"] == 6
    )
    assert report["alerts"]["elapsed_seconds"] == 120
    assert report["alerts"]["seconds_after_deadline"] == 60
    assert {row[0] for row in alert_db.notifications()} == set(output)


@pytest.mark.parametrize(
    ("issue", "deadline_utc_hour"),
    [(date(2026, 12, 14), 18), (date(2026, 7, 14), 17)],
    ids=["winter", "summer"],
)
@pytest.mark.parametrize("seconds_from_deadline", [-1, 0, 1], ids=["before", "at", "after"])
def test_watchlist_records_and_reports_sofia_delivery_time(
    alert_db, publish_cli, issue, deadline_utc_hour, seconds_from_deadline
):
    scheduler, invoke = publish_cli
    deadline = datetime.combine(issue, time(deadline_utc_hour), UTC)
    delivered = deadline + timedelta(seconds=seconds_from_deadline)
    scheduler.now = delivered.astimezone(SOFIA)
    assert scheduler.now.date() == issue

    expected = []
    for days in (1, 2, 3):
        target = issue + timedelta(days=days)
        publication, prediction = alert_db.publish(issue, target, 0.40, 0.15)
        scheduler.jobs.append(job(issue, days, publication))
        expected.extend((prediction, threshold, target.isoformat()) for threshold in (100, 200))

    status, report = invoke("--issue-date", issue.isoformat())
    assert status == 0
    alerts = report["alerts"]
    assert alerts["status"] == "complete"
    assert alerts["issue_local_date"] == issue.isoformat()
    assert alerts["present_horizons"] == [1, 2, 3]
    assert alerts["events_by_type"] == {"activated": 6}
    assert alerts["recorded_evaluations"] == alerts["recorded_notifications"] == 6
    assert alerts["deadline_at_utc"] == deadline.strftime("%Y-%m-%dT%H:%M:%SZ")
    recorded_at = delivered.strftime("%Y-%m-%dT%H:%M:%SZ")
    assert alerts["finished_at_utc"] == recorded_at
    assert alerts["seconds_after_deadline"] == max(0, seconds_from_deadline)

    with closing(alert_db.connection()) as db:
        rows = db.execute("""
            SELECT event.prediction_id, event.threshold_km, ingestion.target_local_date,
                   event.created_at_utc, notification.created_at_utc,
                   event.active, notification.acknowledged
            FROM alert_evaluations AS event
            JOIN alerts AS notification ON notification.evaluation_id = event.id
            JOIN predictions AS prediction ON prediction.id = event.prediction_id
            JOIN prediction_runs AS publication ON publication.id = prediction.prediction_run_id
            JOIN weather_ingestion_runs AS ingestion ON ingestion.id = publication.weather_ingestion_run_id
            ORDER BY event.prediction_id, event.threshold_km
            """).fetchall()
    assert rows == [(*forecast, recorded_at, recorded_at, 1, 0) for forecast in expected]


def test_partial_results_and_retry_include_current_reused_publications(alert_db, publish_cli):
    scheduler, invoke = publish_cli
    yesterday = ISSUE - timedelta(days=1)
    primary, first = alert_db.publish(ISSUE, ISSUE + timedelta(days=1), 0.42, 0.18)
    reused, second = alert_db.publish(ISSUE, ISSUE + timedelta(days=2), 0.44, 0.16)
    historical, _ = alert_db.publish(yesterday, ISSUE + timedelta(days=2), 0.95, 0.90)
    scheduler.status = 1
    scheduler.visible = {
        "current": {"id": reused, "cycle_reference_utc": ForecastHorizon(ISSUE, 2).cycle},
        "old": {"id": historical, "cycle_reference_utc": ForecastHorizon(yesterday, 3).cycle},
    }
    scheduler.jobs = [job(ISSUE, 1, primary), job(ISSUE, 3, status="unavailable")]
    status, report = invoke()
    assert status == 1
    assert report["alerts"]["present_horizons"] == [1, 2]
    assert report["alerts"]["missing_horizons"] == [3]
    assert report["alerts"]["events_by_type"] == {"activated": 4}
    assert {row[0] for row in alert_db.notifications()} == {first, second}

    scheduler.jobs[0]["status"] = "already_published"
    status, report = invoke()
    assert status == 1
    assert report["alerts"]["skips"] == {"already_evaluated": 4}
    assert report["alerts"]["recorded_notifications"] == 0
    assert len(alert_db.notifications()) == 4


@pytest.mark.parametrize("mode", ["morning", "issue-date", "run-key"])
def test_publication_of_yesterdays_issue_does_not_evaluate_alerts(alert_db, publish_cli, mode):
    scheduler, invoke = publish_cli
    scheduler.now = moment(ISSUE, 8)
    yesterday = ISSUE - timedelta(days=1)
    publication, _ = alert_db.publish(yesterday, ISSUE + timedelta(days=1), 0.42, 0.16)
    scheduler.jobs = [job(yesterday, 2, publication)]
    scope = {
        "morning": (),
        "issue-date": ("--issue-date", yesterday.isoformat()),
        "run-key": ("--run-key", str(uuid4())),
    }[mode]
    status, report = invoke(*scope)
    assert status == 0
    assert report["alerts"] == {"status": "skipped", "reason": "no_current_issue_scope"}
    assert alert_db.notifications() == []


def test_failed_alert_step_preserves_publication_and_retries(alert_db, publish_cli):
    scheduler, invoke = publish_cli
    publication, prediction = alert_db.publish(ISSUE, ISSUE + timedelta(days=1), 0.45, 0.18)
    scheduler.jobs = [job(ISSUE, 1, publication)]
    with closing(alert_db.connection()) as db, db:
        db.executescript("""
            CREATE TRIGGER reject_test_delivery BEFORE INSERT ON alerts
            BEGIN SELECT RAISE(ABORT, 'test delivery failure'); END;
        """)
    status, report = invoke()
    assert status == 1
    assert report["forecast_status"] == "complete"
    assert report["alerts"]["status"] == "failed"
    assert report["alerts"]["error"]["detail"] == "test delivery failure"
    assert alert_db.notifications() == []
    with closing(alert_db.connection()) as db, db:
        assert db.execute("SELECT id FROM predictions").fetchall() == [(prediction,)]
        db.execute("DROP TRIGGER reject_test_delivery")
    scheduler.jobs = [job(ISSUE, 1, publication, status="already_published")]
    status, report = invoke()
    assert status == 0
    assert report["alerts"]["recorded_notifications"] == 2
    assert len(alert_db.notifications()) == 2


def test_scheduler_failure_reports_skipped_alert_step(publish_cli):
    scheduler, invoke = publish_cli
    scheduler.error = OSError("test scheduler failure")
    status, report = invoke()
    assert status == 1
    assert report["alerts"]["status"] == "not_run"


def test_preview_replays_pre_window_signal_and_leaves_existing_notifications_intact(
    alert_db,
    publish_cli,
    capsys,
):
    scheduler, invoke = publish_cli
    target = ISSUE + timedelta(days=3)
    for offset, probability in enumerate((0.42, 0.48, 0.53)):
        issue = ISSUE + timedelta(days=offset)
        scheduler.now = moment(issue, 21)
        publication, prediction = alert_db.publish(
            issue, target, probability, 0.15, published=moment(issue, 21)
        )
        scheduler.jobs = [job(issue, 3 - offset, publication)]
        assert invoke()[0] == 0
    before = alert_db.path.read_bytes()
    status = preview.main(
        [
            "--preview",
            "--model-id",
            alert_db.model_id,
            "--project-root",
            str(alert_db.root),
            "--database-url",
            alert_db.url,
            "--from-issue-date",
            (ISSUE + timedelta(days=1)).isoformat(),
            "--to-issue-date",
            target.isoformat(),
        ]
    )
    assert status == 0
    report = json.loads(capsys.readouterr().out)
    zero, changed, missing = report["issues"]
    assert report["status"] == "evaluated"
    assert zero["status"] == "evaluated" and not any(zero["by_threshold_km"]["100"].values())
    assert changed["by_threshold_km"]["100"]["probability_changed"] == 1
    assert changed["by_threshold_km"]["200"]["activated"] == 0
    assert changed["present_horizons"] == [1] and changed["missing_horizons"] == [2, 3]
    assert changed["late_publication_ids"] == [publication]
    [example] = changed["examples"]
    assert example["prediction_id"] == prediction
    assert example["previous_probability"] == 0.42 and example["probability"] == 0.53
    assert missing["status"] == "no_data"
    assert alert_db.path.read_bytes() == before
    assert alert_db.notifications()[-1] == (prediction, 100, "probability_changed", 1, 0)
