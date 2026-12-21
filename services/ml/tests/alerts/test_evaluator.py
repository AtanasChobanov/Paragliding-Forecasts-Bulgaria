from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from datetime import date, datetime, time, timedelta
from decimal import Decimal
from sqlite3 import IntegrityError
from threading import Barrier

import pytest
from pydantic import ValidationError

from paragliding_forecasts_ml.alerts.policy import Policy, Signal, load_policy, transition
from paragliding_forecasts_ml.alerts.store import evaluate_publications
from paragliding_forecasts_ml.predictions.publication.weather import SOFIA

ISSUE = date(2026, 12, 14)
TARGET = ISSUE + timedelta(days=3)


def moment(issue, hours=19, minutes=0):
    return datetime.combine(issue, time(hours, minutes), SOFIA)


def evaluate(db, issue, *ids, clock=None, policy=None, model_id=None):
    return evaluate_publications(
        project_root=db.root,
        database_url=db.url,
        model_id=model_id or db.model_id,
        issue=issue,
        publication_ids=ids,
        clock=clock or (lambda: moment(issue)),
        policy=policy or load_policy(),
    )


@pytest.mark.parametrize(
    ("threshold", "entry", "exit", "delta"),
    [(100, "0.40", "0.35", "0.10"), (200, "0.15", "0.12", "0.05")],
)
def test_policy_boundaries(threshold, entry, exit, delta):
    criterion = next(item for item in load_policy().criteria if item.threshold_km == threshold)
    entry, exit, delta = map(Decimal, (entry, exit, delta))
    small = Decimal("0.000001")
    active = Signal("activated", entry)
    assert transition(criterion, entry - small, None) is None
    assert transition(criterion, entry, None) == active
    assert transition(criterion, exit, active) is None
    assert transition(criterion, exit - small, active) == Signal("withdrawn", exit - small)
    assert transition(criterion, entry + delta - small, active) is None
    high = transition(criterion, entry + delta, active)
    assert high == Signal("probability_changed", entry + delta)
    assert transition(criterion, entry, high) == Signal("probability_changed", entry)
    withdrawn = transition(criterion, exit - small, high)
    assert withdrawn == Signal("withdrawn", exit - small)
    assert transition(criterion, entry - small, withdrawn) is None
    assert transition(criterion, entry, withdrawn) == Signal("reactivated", entry)


def test_policy_rejects_bad_threshold_and_duplicate_criterion():
    policy = load_policy().model_dump()
    first, second = policy["criteria"]
    with pytest.raises(ValidationError):
        Policy.model_validate(
            {**policy, "criteria": ({**first, "activation": Decimal("1.01")}, second)}
        )
    with pytest.raises(ValidationError):
        Policy.model_validate({**policy, "criteria": (first, {**second, "threshold_km": 100})})


@pytest.mark.parametrize(
    ("threshold", "probabilities"),
    [
        (100, (0.42, 0.47, 0.53)),
        (100, (0.60, 0.54, 0.50)),
        (200, (0.16, 0.18, 0.21)),
        (200, (0.24, 0.22, 0.19)),
    ],
    ids=["100km-up", "100km-down", "200km-up", "200km-down"],
)
def test_d3_through_d1_accumulates_against_last_notified_forecast(
    alert_db, threshold, probabilities
):
    published = []
    for offset, probability in enumerate(probabilities):
        issue = ISSUE + timedelta(days=offset)
        p100, p200 = (probability, 0.15) if threshold == 100 else (0.42, probability)
        publication, prediction = alert_db.publish(issue, TARGET, p100, p200)
        result = evaluate(alert_db, issue, publication)
        assert result.present_horizons == {3 - offset}
        assert result.evaluated_criteria == 2
        assert result.events == ({"activated": 2}, {}, {"probability_changed": 1})[offset]
        published.append((publication, prediction))
    assert alert_db.notifications() == [
        (published[0][1], 100, "activated", 1, 0),
        (published[0][1], 200, "activated", 1, 0),
        (published[2][1], threshold, "probability_changed", 1, 0),
    ]
    result = evaluate(alert_db, ISSUE, published[0][0])
    assert result.skips["older_forecast"] == 1
    assert result.skips["already_evaluated"] == 1
    future_policy = load_policy().model_copy(update={"policy_version": "xc-alert-policy/2"})
    assert not evaluate(alert_db, ISSUE, published[0][0], policy=future_policy).events


def test_withdrawal_rollback_and_reactivation_preserve_read_flags(alert_db):
    predictions = []
    for offset, probability in enumerate((0.41, 0.51, 0.61, 0.34, 0.40)):
        issue = ISSUE + timedelta(days=min(offset, 2))
        publication, prediction = alert_db.publish(
            issue, TARGET, probability, 0.15, published=moment(issue, 18, offset)
        )
        if offset == 3:
            with closing(alert_db.connection()) as db, db:
                db.execute("UPDATE alerts SET acknowledged = 1 WHERE evaluation_id = 1")
                db.executescript("""
                    CREATE TRIGGER reject_test_delivery BEFORE INSERT ON alerts
                    BEGIN SELECT RAISE(ABORT, 'test delivery failure'); END;
                """)
            before = alert_db.notifications()
            assert [row[3:] for row in before] == [(1, 1), (1, 0), (1, 0), (1, 0)]
            with pytest.raises(IntegrityError, match="test delivery failure"):
                evaluate(alert_db, issue, publication)
            assert alert_db.notifications() == before
            with closing(alert_db.connection()) as db, db:
                assert db.execute("SELECT count(*) FROM alert_evaluations").fetchone() == (4,)
                assert db.execute("SELECT count(*) FROM alerts").fetchone() == (4,)
                db.execute("DROP TRIGGER reject_test_delivery")
        evaluate(alert_db, issue, publication)
        predictions.append(prediction)
        if offset == 3:
            assert [row[3] for row in alert_db.notifications()] == [0, 1, 0, 0, 1]
    assert alert_db.notifications() == [
        (predictions[0], 100, "activated", 0, 1),
        (predictions[0], 200, "activated", 1, 0),
        (predictions[1], 100, "probability_changed", 0, 0),
        (predictions[2], 100, "probability_changed", 0, 0),
        (predictions[3], 100, "withdrawn", 0, 0),
        (predictions[4], 100, "reactivated", 1, 0),
    ]


def test_missing_metric_and_reaching_target_do_not_withdraw(alert_db):
    first, prediction = alert_db.publish(ISSUE, TARGET, 0.42, None)
    evaluate(alert_db, ISSUE, first)
    second_issue = ISSUE + timedelta(days=1)
    missing, _ = alert_db.publish(second_issue, TARGET, 0.2, None, omit_metric="p100")
    result = evaluate(alert_db, second_issue, missing)
    assert result.skips["missing_or_invalid_probability"] == 2
    last_issue = second_issue + timedelta(days=1)
    last, _ = alert_db.publish(last_issue, TARGET, 0.20, None)
    assert evaluate(alert_db, last_issue, last, clock=lambda: moment(TARGET, 0)).skips == {
        "target_date_reached": 2,
    }
    assert alert_db.notifications() == [(prediction, 100, "activated", 1, 0)]
    assert evaluate(alert_db, last_issue, last).events == {"withdrawn": 1}


def test_restored_metric_uses_last_notified_probability(alert_db):
    first, first_prediction = alert_db.publish(ISSUE, TARGET, 0.42, 0.15)
    assert evaluate(alert_db, ISSUE, first).events == {"activated": 2}

    second_issue = ISSUE + timedelta(days=1)
    missing, _ = alert_db.publish(second_issue, TARGET, 0.42, 0.15, omit_metric="p100")
    result = evaluate(alert_db, second_issue, missing)
    assert result.skips == {"missing_or_invalid_probability": 1}
    assert not result.events

    last_issue = TARGET - timedelta(days=1)
    restored, _ = alert_db.publish(last_issue, TARGET, 0.42, 0.15)
    assert not evaluate(alert_db, last_issue, restored).events

    refresh, refresh_prediction = alert_db.publish(
        last_issue, TARGET, 0.52, 0.15, published=moment(last_issue, 18, 30)
    )
    assert evaluate(alert_db, last_issue, refresh).events == {"probability_changed": 1}
    assert alert_db.notifications() == [
        (first_prediction, 100, "activated", 1, 0),
        (first_prediction, 200, "activated", 1, 0),
        (refresh_prediction, 100, "probability_changed", 1, 0),
    ]


@pytest.mark.parametrize("seconds_from_midnight", [-1, 0], ids=["previous-day", "target-day"])
def test_d1_watchlist_at_sofia_calendar_boundary(alert_db, seconds_from_midnight):
    issue = date(2026, 7, 31)
    target = issue + timedelta(days=1)
    publication, prediction = alert_db.publish(issue, target, 0.40, 0.15)
    now = datetime.combine(target, time.min, SOFIA) + timedelta(seconds=seconds_from_midnight)

    result = evaluate(alert_db, issue, publication, clock=lambda: now)

    if seconds_from_midnight < 0:
        assert result.events == {"activated": 2}
        assert alert_db.notifications() == [
            (prediction, 100, "activated", 1, 0),
            (prediction, 200, "activated", 1, 0),
        ]
    else:
        assert result.skips == {"target_date_reached": 2}
        assert not result.events
        assert alert_db.notifications() == []


def test_whole_forecast_selection_excludes_older_model_and_nonoperational_rows(alert_db):
    older, _ = alert_db.publish(ISSUE, TARGET, 0.55, 0.25)
    _, latest = alert_db.publish(ISSUE, TARGET, 0.55, 0.25, omit_metric="p100")
    historical, _ = alert_db.publish(ISSUE, TARGET, 0.65, 0.30, purpose="historical_forecast")
    other_model, _ = alert_db.publish(ISSUE, TARGET, 0.65, 0.30, model_id="b" * 64)
    result = evaluate(alert_db, ISSUE, older, historical, other_model)
    assert result.skips == {"ineligible_publication": 2, "missing_or_invalid_probability": 1}
    assert result.events == {"activated": 1}
    assert alert_db.notifications()[0][:2] == (latest, 200)


def test_new_publication_and_model_switch_notify_only_on_material_change(alert_db):
    first, first_prediction = alert_db.publish(ISSUE, TARGET, 0.45, None)
    assert evaluate(alert_db, ISSUE, first).events == {"activated": 1}
    assert not evaluate(alert_db, ISSUE, first).events
    with closing(alert_db.connection()) as db, db:
        db.execute("UPDATE alerts SET acknowledged = 1")

    same, _ = alert_db.publish(ISSUE, TARGET, 0.45, None, published=moment(ISSUE, 18, 10))
    assert not evaluate(alert_db, ISSUE, same).events

    next_issue = ISSUE + timedelta(days=1)
    next_model = "b" * 64
    small_change, _ = alert_db.publish(next_issue, TARGET, 0.54, None, model_id=next_model)
    assert not evaluate(alert_db, next_issue, small_change, model_id=next_model).events
    assert alert_db.notifications() == [(first_prediction, 100, "activated", 1, 1)]

    significant_change, significant_prediction = alert_db.publish(
        next_issue, TARGET, 0.55, None, model_id=next_model, published=moment(next_issue, 18, 10)
    )
    result = evaluate(alert_db, next_issue, significant_change, model_id=next_model)
    assert result.events == {"probability_changed": 1}
    retry = evaluate(alert_db, next_issue, significant_change, model_id=next_model)
    assert retry.skips["already_evaluated"] == 1
    assert not retry.events
    assert alert_db.notifications() == [
        (first_prediction, 100, "activated", 1, 1),
        (significant_prediction, 100, "probability_changed", 1, 0),
    ]
    with closing(alert_db.connection()) as db:
        assert db.execute("SELECT count(*) FROM alert_evaluations").fetchone() == (2,)
        assert db.execute("SELECT count(*) FROM alerts").fetchone() == (2,)


def test_manual_model_selection_compares_with_last_event_after_quiet_newer_forecast(alert_db):
    first, first_prediction = alert_db.publish(ISSUE, TARGET, 0.45, None)
    assert evaluate(alert_db, ISSUE, first).events == {"activated": 1}

    last_issue = TARGET - timedelta(days=1)
    older_model = "b" * 64
    older, older_prediction = alert_db.publish(last_issue, TARGET, 0.60, None, model_id=older_model)
    newer, _ = alert_db.publish(
        last_issue, TARGET, 0.47, None, published=moment(last_issue, 18, 30)
    )
    assert not evaluate(alert_db, last_issue, newer).events

    result = evaluate(alert_db, last_issue, older, model_id=older_model)
    assert result.events == {"probability_changed": 1}
    assert not evaluate(alert_db, last_issue, older, model_id=older_model).events
    assert alert_db.notifications() == [
        (first_prediction, 100, "activated", 1, 0),
        (older_prediction, 100, "probability_changed", 1, 0),
    ]


def test_withdrawal_is_scoped_to_site_target_date_and_threshold(alert_db):
    primary, primary_prediction = alert_db.publish(ISSUE, TARGET, 0.60, 0.15)
    other_site, other_site_prediction = alert_db.publish(ISSUE, TARGET, 0.60, None, site_id=2)
    other_date, other_date_prediction = alert_db.publish(
        ISSUE, TARGET - timedelta(days=1), 0.60, None
    )
    assert evaluate(alert_db, ISSUE, primary, other_site, other_date).events == {"activated": 4}
    with closing(alert_db.connection()) as db, db:
        db.execute("UPDATE alerts SET acknowledged = 1")

    next_issue = ISSUE + timedelta(days=1)
    withdrawal, withdrawal_prediction = alert_db.publish(next_issue, TARGET, 0.34, 0.15)
    assert evaluate(alert_db, next_issue, withdrawal).events == {"withdrawn": 1}
    assert alert_db.notifications() == [
        (primary_prediction, 100, "activated", 0, 1),
        (primary_prediction, 200, "activated", 1, 1),
        (other_site_prediction, 100, "activated", 1, 1),
        (other_date_prediction, 100, "activated", 1, 1),
        (withdrawal_prediction, 100, "withdrawn", 1, 0),
    ]


def test_simultaneous_retries_deliver_once(alert_db):
    publication, prediction = alert_db.publish(ISSUE, TARGET, 0.42, 0.16)
    concurrent = Barrier(2, timeout=5)

    def run():
        concurrent.wait()
        return evaluate(alert_db, ISSUE, publication)

    with ThreadPoolExecutor(max_workers=2) as pool:
        attempts = [pool.submit(run) for _ in range(2)]
        written = sorted(sum(attempt.result().events.values()) for attempt in attempts)
    assert written == [0, 2]
    assert alert_db.notifications() == [
        (prediction, 100, "activated", 1, 0),
        (prediction, 200, "activated", 1, 0),
    ]
