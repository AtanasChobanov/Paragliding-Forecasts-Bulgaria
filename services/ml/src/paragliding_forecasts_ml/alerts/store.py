"""Select published GFS forecasts and persist exact watchlist events atomically."""

from collections import Counter, defaultdict
from collections.abc import Callable, Iterable, Iterator
from contextlib import closing
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from decimal import Decimal
from pathlib import Path
from sqlite3 import Connection, Row

from ..ingestion.gfs.models import GFS_SOURCE_ID
from ..predictions.publication.weather import SOFIA, ForecastHorizon, utc_text
from ..storage.sqlite import open_writable_database
from .policy import Policy, Signal, Threshold, transition

HORIZONS = (1, 2, 3)

_FORECAST_JOINS = """
    FROM predictions AS prediction
    JOIN prediction_runs AS publication ON publication.id = prediction.prediction_run_id
    JOIN weather_ingestion_runs AS ingestion ON ingestion.id = publication.weather_ingestion_run_id
    JOIN weather_product_runs AS product ON product.id = ingestion.product_run_id
    JOIN weather_sources AS source ON source.id = product.source_id
    JOIN weather_daily_feature_snapshots AS snapshot ON snapshot.id = prediction.daily_feature_snapshot_id
        AND snapshot.ingestion_run_id = ingestion.id
    JOIN weather_sampling_footprints AS footprint ON footprint.id = snapshot.point_footprint_id
        AND footprint.purpose = 'point'
    JOIN sites AS site ON site.id = footprint.site_id
"""


@dataclass(frozen=True)
class Forecast:
    prediction_id: int
    publication_id: int
    cycle_at_utc: str
    published_at_utc: str
    site_id: int
    site_slug: str
    horizon: ForecastHorizon
    p100: Decimal | None
    p200: Decimal | None

    @property
    def order(self) -> tuple[str, str, int, int]:
        return self.cycle_at_utc, self.published_at_utc, self.publication_id, self.prediction_id

    def key(self, threshold: Threshold) -> tuple[int, date, Threshold]:
        return self.site_id, self.horizon.target_date, threshold

    def probability(self, threshold: Threshold) -> Decimal | None:
        return self.p100 if threshold == 100 else self.p200


def _probability(value: object, status: str | None) -> Decimal | None:
    if status != "baseline" or not isinstance(value, (int, float)):
        return None
    probability = Decimal(str(value))
    return probability if probability.is_finite() and 0 <= probability <= 1 else None


def read_forecasts(
    connection: Connection, model_id: str, first_issue: date, last_issue: date
) -> Iterator[Forecast]:
    """Read the selected model's operational publications in forecast order."""
    rows = connection.execute(
        f"""
        SELECT prediction.id AS prediction_id, publication.id AS publication_id,
               publication.created_at_utc AS published_at_utc, site.id AS site_id, site.slug,
               ingestion.target_local_date, product.reference_at_utc AS cycle, product.source_product_key,
               prediction.p_100km, p100.data_status AS p100_status,
               prediction.p_200km, p200.data_status AS p200_status
        {_FORECAST_JOINS}
        LEFT JOIN prediction_metric_details AS p100 ON p100.prediction_id = prediction.id AND p100.metric_code = 'p100'
        LEFT JOIN prediction_metric_details AS p200 ON p200.prediction_id = prediction.id AND p200.metric_code = 'p200'
        WHERE publication.xc_model_id = ? AND source.code = ? AND source.source_kind = 'forecast'
          AND ingestion.status = 'succeeded' AND ingestion.operational_use_allowed = 1
          AND ingestion.request_purpose = 'operational_forecast'
          AND product.reference_at_utc BETWEEN ? AND ?
          AND product.reference_at_utc LIKE '%T06:00:00Z'
        ORDER BY cycle, published_at_utc, publication_id, prediction_id
        """,
        (
            model_id,
            GFS_SOURCE_ID,
            ForecastHorizon(first_issue, 1).cycle,
            ForecastHorizon(last_issue, 1).cycle,
        ),
    )
    for row in rows:
        cycle = datetime.fromisoformat(row["cycle"])
        issue = cycle.astimezone(SOFIA).date()
        target = date.fromisoformat(row["target_local_date"])
        horizon = ForecastHorizon(issue, (target - issue).days)
        if (
            horizon.days not in HORIZONS
            or row["cycle"] != horizon.cycle
            or row["source_product_key"] != f"gfs.{cycle:%Y%m%d}/06/atmos"
        ):
            continue
        yield Forecast(
            row["prediction_id"],
            row["publication_id"],
            row["cycle"],
            row["published_at_utc"],
            row["site_id"],
            row["slug"],
            horizon,
            _probability(row["p_100km"], row["p100_status"]),
            _probability(row["p_200km"], row["p200_status"]),
        )


def latest_forecasts(forecasts: Iterable[Forecast]) -> tuple[Forecast, ...]:
    """Choose the latest whole forecast for each issue, site and target."""
    latest = {}
    for forecast in forecasts:
        key = forecast.horizon, forecast.site_id
        if key not in latest or latest[key].order < forecast.order:
            latest[key] = forecast
    return tuple(sorted(latest.values(), key=lambda forecast: forecast.order))


@dataclass(frozen=True)
class RecordedEvent:
    id: int
    order: tuple[str, str, int, int]
    signal: Signal
    active: bool


def _history(
    connection: Connection, issue: date
) -> dict[tuple[int, date, Threshold], list[RecordedEvent]]:
    rows = connection.execute(
        f"""
        SELECT site.id AS site_id, ingestion.target_local_date, evaluation.id, evaluation.active,
               evaluation.threshold_km, evaluation.event_type, publication.created_at_utc,
               product.reference_at_utc, publication.id AS publication_id, prediction.id AS prediction_id,
               CASE evaluation.threshold_km WHEN 100 THEN prediction.p_100km ELSE prediction.p_200km END AS probability
        {_FORECAST_JOINS}
        JOIN alert_evaluations AS evaluation ON evaluation.prediction_id = prediction.id
        WHERE ingestion.target_local_date BETWEEN ? AND ?
        ORDER BY product.reference_at_utc, publication.created_at_utc, publication.id, prediction.id,
                 evaluation.created_at_utc, evaluation.id
        """,
        ((issue + timedelta(days=1)).isoformat(), (issue + timedelta(days=3)).isoformat()),
    )
    history = defaultdict(list)
    for row in rows:
        key = row["site_id"], date.fromisoformat(row["target_local_date"]), row["threshold_km"]
        order = (
            row["reference_at_utc"],
            row["created_at_utc"],
            row["publication_id"],
            row["prediction_id"],
        )
        probability = _probability(row["probability"], "baseline")
        if probability is None:
            raise ValueError(f"Alert evaluation {row['id']} has no valid forecast probability.")
        history[key].append(
            RecordedEvent(
                row["id"], order, Signal(row["event_type"], probability), bool(row["active"])
            )
        )
    return history


def _record(
    connection: Connection,
    forecast: Forecast,
    threshold: Threshold,
    signal: Signal,
    previous: list[RecordedEvent],
    policy: Policy,
    stamp: str,
) -> None:
    if signal.event_type in ("withdrawn", "reactivated"):
        connection.executemany(
            "UPDATE alert_evaluations SET active = 0 WHERE id = ?",
            [(event.id,) for event in previous if event.active],
        )
    evaluation_id = connection.execute(
        """INSERT INTO alert_evaluations (prediction_id, threshold_km, event_type, policy_version, created_at_utc)
           VALUES (?, ?, ?, ?, ?)""",
        (forecast.prediction_id, threshold, signal.event_type, policy.policy_version, stamp),
    ).lastrowid
    connection.execute(
        "INSERT INTO alerts (evaluation_id, delivery_channel, created_at_utc) VALUES (?, 'daily_watchlist', ?)",
        (evaluation_id, stamp),
    )


@dataclass
class EvaluationResult:
    present_horizons: set[int] = field(default_factory=set)
    evaluated_criteria: int = 0
    events: Counter[str] = field(default_factory=Counter)
    skips: Counter[str] = field(default_factory=Counter)


def evaluate_publications(
    *,
    project_root: Path,
    database_url: str,
    model_id: str,
    issue: date,
    publication_ids: Iterable[int],
    policy: Policy,
    clock: Callable[[], datetime],
) -> EvaluationResult:
    """Evaluate the selected current-issue publication IDs in a single short transaction."""
    result = EvaluationResult()
    selected_ids = set(publication_ids)
    if not selected_ids:
        return result
    with closing(open_writable_database(database_url, project_root)) as connection, connection:
        connection.row_factory = Row
        connection.execute("BEGIN IMMEDIATE")
        eligible = tuple(read_forecasts(connection, model_id, issue, issue))
        selected = tuple(
            forecast for forecast in eligible if forecast.publication_id in selected_ids
        )
        # The scheduler picks the reusable weather run. Alert chronology picks the latest
        # published forecast within each confirmed horizon, even if the run IDs differ.
        horizons = {forecast.horizon for forecast in selected}
        forecasts = latest_forecasts(
            forecast for forecast in eligible if forecast.horizon in horizons
        )
        excluded = selected_ids.difference(forecast.publication_id for forecast in selected)
        if excluded:
            result.skips["ineligible_publication"] = len(excluded)
        history = _history(connection, issue)
        for forecast in forecasts:
            result.present_horizons.add(forecast.horizon.days)
            now = clock()
            if forecast.horizon.target_date <= now.astimezone(SOFIA).date():
                result.skips["target_date_reached"] += len(policy.criteria)
                continue
            for criterion in policy.criteria:
                threshold = criterion.threshold_km
                probability = forecast.probability(threshold)
                if probability is None:
                    result.skips["missing_or_invalid_probability"] += 1
                    continue
                previous = history.get(forecast.key(threshold), [])
                last = previous[-1] if previous else None
                if last and forecast.order <= last.order:
                    reason = (
                        "already_evaluated" if forecast.order == last.order else "older_forecast"
                    )
                    result.skips[reason] += 1
                    continue
                result.evaluated_criteria += 1
                signal = transition(criterion, probability, last.signal if last else None)
                if signal:
                    _record(
                        connection, forecast, threshold, signal, previous, policy, utc_text(clock())
                    )
                    result.events[signal.event_type] += 1
    return result
