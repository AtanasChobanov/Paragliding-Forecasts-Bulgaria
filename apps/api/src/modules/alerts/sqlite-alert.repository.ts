import type { AlertPageQuery } from "@paragliding-forecasts/contracts";
import type { DatabaseSync, SQLOutputValue } from "node:sqlite";

import { AppError } from "../../http/errors/app-error.js";
import type { AlertRepository } from "./alert.repository.js";
import {
  metricSql,
  readPublishedForecastConditions,
} from "../forecasts/sqlite-forecast.repository.js";
import { toForecastDate } from "../forecasts/forecast-date.js";

const events = `
  WITH forecast_events AS NOT MATERIALIZED (
    SELECT evaluation.*, prediction.p_100km, prediction.p_200km,
           publication.id AS publication_id, publication.created_at_utc AS published_at_utc,
           publication.xc_model_id, ingestion.target_local_date, ingestion.run_key,
           product.reference_at_utc AS cycle_at_utc, source.code AS source_code,
           site.id AS site_id, site.slug, site.name
    FROM alert_evaluations AS evaluation
    JOIN predictions AS prediction ON prediction.id = evaluation.prediction_id
    JOIN prediction_runs AS publication ON publication.id = prediction.prediction_run_id
    JOIN weather_ingestion_runs AS ingestion ON ingestion.id = publication.weather_ingestion_run_id
    JOIN weather_product_runs AS product ON product.id = ingestion.product_run_id
    JOIN weather_sources AS source ON source.id = product.source_id
    JOIN weather_daily_feature_snapshots AS snapshot ON snapshot.id = prediction.daily_feature_snapshot_id
      AND snapshot.ingestion_run_id = ingestion.id
    JOIN weather_sampling_footprints AS footprint ON footprint.id = snapshot.point_footprint_id
    JOIN sites AS site ON site.id = footprint.site_id
  )
`;

const projection = `
  SELECT event.*, alert.id AS alert_id, alert.acknowledged, alert.created_at_utc AS notification_at_utc,
         metric.data_status, metric.confidence_level, metric.confidence_note,
         CASE event.threshold_km WHEN 100 THEN event.p_100km ELSE event.p_200km END AS probability,
         CASE WHEN event.event_type = 'probability_changed' THEN (
           SELECT CASE prior.threshold_km WHEN 100 THEN prior.p_100km ELSE prior.p_200km END
           FROM forecast_events AS prior
           WHERE (prior.site_id, prior.target_local_date, prior.threshold_km) =
                 (event.site_id, event.target_local_date, event.threshold_km)
             AND (prior.cycle_at_utc, prior.published_at_utc, prior.publication_id, prior.prediction_id,
                  prior.created_at_utc, prior.id) <
                 (event.cycle_at_utc, event.published_at_utc, event.publication_id, event.prediction_id,
                  event.created_at_utc, event.id)
           ORDER BY prior.cycle_at_utc DESC, prior.published_at_utc DESC, prior.publication_id DESC,
                    prior.prediction_id DESC, prior.created_at_utc DESC, prior.id DESC
           LIMIT 1
         ) END AS previous_probability
  FROM forecast_events AS event
  LEFT JOIN prediction_metric_details AS metric ON metric.prediction_id = event.prediction_id
    AND metric.metric_code = CASE event.threshold_km WHEN 100 THEN 'p100' ELSE 'p200' END
  LEFT JOIN alerts AS alert ON alert.evaluation_id = event.id AND alert.delivery_channel = 'daily_watchlist'
`;

const unreadFilter = "event.active = 1 AND alert.acknowledged = 0";
const dayMs = 86_400_000;

type AlertRow = Record<string, SQLOutputValue>;

const mapEvaluation = (row: AlertRow) => {
  const issueDate = toForecastDate(new Date(String(row.cycle_at_utc)));
  const targetDate = String(row.target_local_date);
  return {
    id: row.id,
    notification:
      row.alert_id === null
        ? null
        : {
            id: row.alert_id,
            channel: "daily_watchlist",
            acknowledged: row.acknowledged === 1,
            createdAtUtc: row.notification_at_utc,
          },
    active: row.active === 1,
    eventType: row.event_type,
    thresholdKm: row.threshold_km,
    policyVersion: row.policy_version,
    createdAtUtc: row.created_at_utc,
    site: { id: row.site_id, slug: row.slug, name: row.name },
    targetDate,
    issueDate,
    lineage: {
      predictionId: row.prediction_id,
      publicationId: row.publication_id,
      weatherRunKey: row.run_key,
      source: row.source_code === "noaa_gfs_0p25_aws_grib2" ? "NOAA GFS" : row.source_code,
      cycleAtUtc: row.cycle_at_utc,
      publishedAtUtc: row.published_at_utc,
      horizonDays: (Date.parse(targetDate) - Date.parse(issueDate)) / dayMs,
      xcModelId: row.xc_model_id,
    },
    probability: row.probability,
    previousProbability: row.previous_probability,
    dataStatus: row.data_status,
    confidence: { level: row.confidence_level, note: row.confidence_note },
  };
};

const page = (rows: AlertRow[], limit: number, unread: boolean) => {
  const last = rows.length > limit ? rows[limit - 1] : undefined;
  return {
    status: "available",
    items: rows.slice(0, limit).map(mapEvaluation),
    nextCursor:
      last === undefined
        ? null
        : unread
          ? `${String(last.notification_at_utc)}~${String(last.alert_id)}`
          : `${String(last.created_at_utc)}~${String(last.id)}`,
  };
};

export class SqliteAlertRepository implements AlertRepository {
  readonly #sqlite;
  readonly #acknowledge;
  readonly #unread;
  readonly #unreadCount;
  readonly #history;
  readonly #evaluation;

  constructor(sqlite: DatabaseSync, writer: DatabaseSync) {
    this.#acknowledge = createAlertAcknowledgmentWriter(writer);
    this.#sqlite = sqlite;
    this.#unread = sqlite.prepare(`${events}${projection}
      WHERE ${unreadFilter} AND (? IS NULL OR (alert.created_at_utc, alert.id) < (?, ?))
      ORDER BY alert.created_at_utc DESC, alert.id DESC LIMIT ?`);
    this.#unreadCount = sqlite.prepare(`
      SELECT count(*) AS count FROM alerts AS alert
      JOIN alert_evaluations AS event ON event.id = alert.evaluation_id
      WHERE alert.delivery_channel = 'daily_watchlist' AND ${unreadFilter}`);
    this.#history = sqlite.prepare(`${events}${projection}
      WHERE ? IS NULL OR (event.created_at_utc, event.id) < (?, ?)
      ORDER BY event.created_at_utc DESC, event.id DESC LIMIT ?`);
    this.#evaluation = sqlite.prepare(`${events},
      selected_event AS (${projection} WHERE event.id = ?)
      SELECT selected_event.*, prediction.cloudbase_summary_state AS cloudbaseState,
             prediction.overdevelopment_risk AS risk, prediction.overdevelopment_score AS score,
             cloud.estimated_cloudbase_msl_m AS height, cloud.regime AS hourRegime,
             (SELECT json_group_object(metric.metric_code, ${metricSql})
              FROM prediction_metric_details AS metric
              WHERE metric.prediction_id = prediction.id
                AND metric.metric_code IN ('cloudbase', 'overdevelopment')) AS conditionMetrics
      FROM selected_event
      JOIN predictions AS prediction ON prediction.id = selected_event.prediction_id
      LEFT JOIN prediction_cloudbase_hours AS cloud ON cloud.prediction_id = prediction.id
        AND cloud.valid_at_utc = CASE prediction.cloudbase_summary_state
          WHEN 'cloudbase_available' THEN prediction.cloudbase_max_at_utc
          WHEN 'potential_base_available' THEN prediction.conditional_lcl_max_at_utc
        END`);
  }

  unread({ cursor, limit }: AlertPageQuery) {
    const time = cursor?.createdAtUtc ?? null;
    this.#sqlite.exec("BEGIN");
    try {
      const unreadCount = this.#unreadCount.get()?.count;
      const rows = this.#unread.all(time, time, cursor?.id ?? null, limit + 1);
      return { ...page(rows, limit, true), unreadCount };
    } finally {
      this.#sqlite.exec("ROLLBACK");
    }
  }

  history({ cursor, limit }: AlertPageQuery) {
    const time = cursor?.createdAtUtc ?? null;
    return page(this.#history.all(time, time, cursor?.id ?? null, limit + 1), limit, false);
  }

  acknowledge(id: number) {
    return this.#acknowledge(id);
  }

  evaluation(id: number) {
    const row = this.#evaluation.get(id);
    if (row === undefined) return undefined;
    return {
      ...mapEvaluation(row),
      forecastConditions: readPublishedForecastConditions(
        row,
        JSON.parse(String(row.conditionMetrics)),
      ),
    };
  }
}

const sqliteBusy = (error: unknown) =>
  error instanceof Error &&
  "errcode" in error &&
  typeof error.errcode === "number" &&
  [5, 6].includes(error.errcode & 0xff);

export const createAlertAcknowledgmentWriter = (sqlite: DatabaseSync) => {
  const acknowledge = sqlite.prepare(`
    UPDATE alerts SET acknowledged = 1 WHERE id = ? AND delivery_channel = 'daily_watchlist'
    RETURNING id
  `);
  return (id: number) => {
    try {
      return acknowledge.get(id) === undefined ? undefined : { id, acknowledged: true };
    } catch (error) {
      if (sqliteBusy(error)) {
        throw new AppError({
          code: "ALERT_STORE_BUSY",
          detail: "The alert database is busy. Retry shortly.",
          cause: error,
        });
      }
      throw error;
    }
  };
};
