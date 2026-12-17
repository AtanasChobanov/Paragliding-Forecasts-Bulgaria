"""Replay alert rules over retained operational publications using read-only SQLite."""

import argparse
import json
from collections.abc import Sequence
from contextlib import closing
from datetime import date, datetime, timedelta
from pathlib import Path
from sqlite3 import Error as SqliteError
from sqlite3 import Row

from ..ingestion.atmosphere.contracts import SHA256_PATTERN
from ..storage.sqlite import configured_database_url, open_read_only_database, repository_root
from .policy import EVENT_TYPES, Policy, Signal, Threshold, load_policy, transition
from .store import HORIZONS, latest_forecasts, read_forecasts


def _dates(first: date, last: date):
    return (first + timedelta(days=offset) for offset in range((last - first).days + 1))


def preview(
    database_url: str,
    root: Path,
    model_id: str,
    first_issue: date,
    last_issue: date,
    policy: Policy,
) -> dict:
    if last_issue < first_issue:
        raise ValueError("The ending issue date must be on or after the starting issue date.")
    # A target is first forecast at D+3, at most two issues before its D+1.
    history_start = date.fromordinal(max(date.min.toordinal(), first_issue.toordinal() - 2))
    with closing(open_read_only_database(database_url, root)) as connection, connection:
        connection.row_factory = Row
        connection.execute("BEGIN")
        forecasts = latest_forecasts(
            read_forecasts(connection, model_id, history_start, last_issue)
        )

    issues = {
        issue: {
            "issue_local_date": issue.isoformat(),
            "by_threshold_km": {
                str(criterion.threshold_km): dict.fromkeys(EVENT_TYPES, 0)
                for criterion in policy.criteria
            },
            "examples": [],
        }
        for issue in _dates(first_issue, last_issue)
    }
    present = {issue: set() for issue in issues}
    late = {issue: set() for issue in issues}
    previous: dict[tuple[int, date, Threshold], Signal] = {}
    for forecast in forecasts:
        horizon = forecast.horizon
        issue = horizon.issue_date
        daily = issues.get(issue)
        if daily is not None:
            present[issue].add(horizon.days)
            if datetime.fromisoformat(forecast.published_at_utc) > horizon.deadline:
                late[issue].add(forecast.publication_id)
        for criterion in policy.criteria:
            threshold = criterion.threshold_km
            probability = forecast.probability(threshold)
            if probability is None:
                continue
            key = forecast.key(threshold)
            last_signal = previous.get(key)
            signal = transition(criterion, probability, last_signal)
            if signal is None:
                continue
            previous[key] = signal
            if daily is None:
                continue
            daily["by_threshold_km"][str(threshold)][signal.event_type] += 1
            if len(daily["examples"]) < 8:
                daily["examples"].append(
                    {
                        "site_slug": forecast.site_slug,
                        "target_local_date": horizon.target_date.isoformat(),
                        "horizon_days": horizon.days,
                        "prediction_id": forecast.prediction_id,
                        "publication_id": forecast.publication_id,
                        "threshold_km": threshold,
                        "event_type": signal.event_type,
                        "previous_probability": float(last_signal.probability)
                        if last_signal
                        else None,
                        "probability": float(probability),
                    }
                )

    for issue, daily in issues.items():
        daily.update(
            status="evaluated" if present[issue] else "no_data",
            present_horizons=sorted(present[issue]),
            missing_horizons=sorted(set(HORIZONS) - present[issue]),
            late_publication_ids=sorted(late[issue]),
        )
    return {
        "status": "evaluated" if any(present.values()) else "no_data",
        "mode": "preview",
        "model_id": model_id,
        "policy_version": policy.policy_version,
        "issues": list(issues.values()),
        "limitations": [
            "Replay uses retained publications in forecast order and can have missing horizons.",
            "Late publications are included; replay does not establish when notifications were available.",
        ],
    }


def _parse_issue_date(value: str) -> date:
    try:
        parsed = date.fromisoformat(value)
        if parsed.isoformat() == value:
            return parsed
    except ValueError:
        pass
    raise argparse.ArgumentTypeError("Expected a date in YYYY-MM-DD form.")


def main(arguments: Sequence[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="alert-evaluate", description=__doc__)
    parser.add_argument("--preview", action="store_true", required=True)
    parser.add_argument("--model-id", required=True)
    parser.add_argument("--from-issue-date", type=_parse_issue_date, required=True)
    parser.add_argument("--to-issue-date", type=_parse_issue_date, required=True)
    parser.add_argument("--database-url", help="Existing repository-relative SQLite file: URL.")
    parser.add_argument("--project-root", type=Path, default=repository_root())
    args = parser.parse_args(arguments)
    if SHA256_PATTERN.fullmatch(args.model_id) is None:
        parser.error("--model-id requires a lowercase SHA-256 model ID")
    if args.to_issue_date < args.from_issue_date:
        parser.error("--to-issue-date must be on or after --from-issue-date")
    status = 0
    try:
        report = preview(
            configured_database_url(args.database_url),
            args.project_root,
            args.model_id,
            args.from_issue_date,
            args.to_issue_date,
            load_policy(),
        )
    except (RuntimeError, OSError, SqliteError, ValueError) as error:
        status = 1
        report = {"status": "failed", "reason": type(error).__name__, "detail": str(error)}
    print(json.dumps(report, allow_nan=False, sort_keys=True))
    return status
