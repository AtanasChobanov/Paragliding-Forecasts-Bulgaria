import type { DatabaseSync } from "node:sqlite";

export const seedWatchlist = (sqlite: DatabaseSync) => {
  const add = sqlite.prepare(`
    INSERT INTO alert_evaluations (id, prediction_id, threshold_km, event_type, active, policy_version, created_at_utc)
    SELECT ?, prediction.id, ?, ?, ?, 'xc-alert-policy/1', ?
    FROM predictions AS prediction
    JOIN prediction_runs AS run ON run.id = prediction.prediction_run_id
    JOIN weather_daily_feature_snapshots AS snapshot ON snapshot.id = prediction.daily_feature_snapshot_id
    WHERE run.xc_model_id = ? AND snapshot.point_footprint_id = 2`);
  add.run(101, 100, "activated", 0, "2026-11-17T19:00:00Z", "late-import");
  add.run(102, 100, "probability_changed", 1, "2026-11-17T18:45:00Z", "first-model");
  add.run(103, 200, "activated", 1, "2026-11-17T18:45:00Z", "first-model");
  add.run(104, 100, "probability_changed", 1, "2026-11-17T18:20:00Z", "second-model");
  sqlite.exec(`
    INSERT INTO alerts (id, evaluation_id, delivery_channel, acknowledged, created_at_utc)
    SELECT id + 1000, id, 'daily_watchlist', id = 104, created_at_utc FROM alert_evaluations
  `);
};
