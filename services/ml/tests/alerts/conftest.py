"""Synthetic forecast publications on the migrated SQLite schema."""

from contextlib import closing
from datetime import datetime, time
from sqlite3 import connect
from uuid import uuid4

import pytest

from paragliding_forecasts_ml.predictions.publication.weather import SOFIA, utc_text
from paragliding_forecasts_ml.storage.sqlite import repository_root

MODEL = "a" * 64
URL = "file:./data/local/alerts-test.db"


class AlertDatabase:
    def __init__(self, root):
        self.root = root
        self.path = root / "data/local/alerts-test.db"
        self.url = URL
        self.model_id = MODEL

    def connection(self):
        db = connect(self.path)
        db.execute("PRAGMA foreign_keys = ON")
        return db

    def publish(
        self,
        issue,
        target,
        p100,
        p200,
        *,
        published=None,
        purpose="operational_forecast",
        model_id=MODEL,
        omit_metric=None,
        site_id=1,
    ):
        cycle = f"{issue}T06:00:00Z"
        stamp = utc_text(published or datetime.combine(issue, time(18), SOFIA))
        with closing(self.connection()) as db, db:
            db.execute(
                """INSERT OR IGNORE INTO weather_product_runs (source_id, source_product_key, reference_at_utc)
                   SELECT id, ?, ? FROM weather_sources WHERE code = 'noaa_gfs_0p25_aws_grib2'""",
                (f"gfs.{issue:%Y%m%d}/06/atmos", cycle),
            )
            run = db.execute(
                """INSERT INTO weather_ingestion_runs (
                     product_run_id, run_key, target_local_date, ingestion_method, request_purpose, status,
                     source_url, permission_basis, permission_reference, operational_use_allowed,
                     raw_manifest_path, raw_manifest_sha256, feature_manifest_path, feature_manifest_sha256,
                     persistence_input_sha256, pipeline_version, started_at_utc, completed_at_utc
                   ) SELECT id, ?, ?, 'public_object_archive', ?, 'succeeded',
                     'https://example.test/gfs', 'test', 'test', 1,
                     'data/raw/test.json', ?, 'data/interim/test.json', ?, ?, 'test/1', ?, ?
                   FROM weather_product_runs WHERE reference_at_utc = ?""",
                (
                    str(uuid4()),
                    target.isoformat(),
                    purpose,
                    "a" * 64,
                    "b" * 64,
                    "c" * 64,
                    cycle,
                    cycle,
                    cycle,
                ),
            ).lastrowid
            snapshot = db.execute(
                """INSERT INTO weather_daily_feature_snapshots (
                       ingestion_run_id, point_footprint_id, neighbourhood_footprint_id, feature_contract_version
                   ) SELECT ?, point.id, neighbourhood.id, 'test/1'
                   FROM weather_sampling_footprints AS point
                   JOIN weather_sampling_footprints AS neighbourhood
                     ON neighbourhood.site_id = point.site_id AND neighbourhood.grid_id = point.grid_id
                   WHERE point.site_id = ? AND point.purpose = 'point'
                     AND neighbourhood.purpose = 'neighbourhood'""",
                (run, site_id),
            ).lastrowid
            publication = db.execute(
                """INSERT INTO prediction_runs (
                     id, weather_ingestion_run_id, xc_model_id, created_at_utc, cloudbase_method_version,
                     overdevelopment_policy_version
                   ) VALUES (? + 100, ?, ?, ?, 'test/1', 'test/1')""",
                (run, run, model_id, stamp),
            ).lastrowid
            prediction = db.execute(
                """INSERT INTO predictions (prediction_run_id, daily_feature_snapshot_id,
                        p_100km, p_200km, cloudbase_summary_state) VALUES (?, ?, ?, ?, 'blue')""",
                (publication, snapshot, p100, p200),
            ).lastrowid
            for metric, probability in (("p100", p100), ("p200", p200)):
                if metric != omit_metric:
                    db.execute(
                        """INSERT INTO prediction_metric_details (prediction_id, metric_code, data_status,
                            confidence_level, missing_reason_code) VALUES (?, ?, ?, ?, ?)""",
                        (
                            prediction,
                            metric,
                            "missing" if probability is None else "baseline",
                            None if probability is None else "low",
                            "test" if probability is None else None,
                        ),
                    )
        return publication, prediction

    def notifications(self):
        with closing(self.connection()) as db:
            return db.execute(
                """SELECT prediction_id, threshold_km, event_type, active, acknowledged
                   FROM alert_evaluations JOIN alerts ON alerts.evaluation_id = alert_evaluations.id
                   ORDER BY alert_evaluations.id"""
            ).fetchall()


@pytest.fixture
def alert_db(tmp_path):
    database = AlertDatabase(tmp_path)
    database.path.parent.mkdir(parents=True)
    migrations = repository_root() / "packages/database/drizzle"
    with closing(database.connection()) as db:
        for migration in sorted(migrations.glob("*/migration.sql")):
            db.executescript(migration.read_text(encoding="utf-8"))
        db.executescript("""
            INSERT INTO weather_grids (id, source_id, grid_key)
                SELECT 1, id, 'gfs_0p25_global' FROM weather_sources WHERE code = 'noaa_gfs_0p25_aws_grib2';
            INSERT INTO weather_sampling_footprints (id, site_id, grid_id, purpose, sampling_method,
                    sampling_method_version, radius_km) VALUES
                (1, 1, 1, 'point', 'bilinear', 'test/1', NULL),
                (2, 1, 1, 'neighbourhood', 'radius', 'test/1', 50),
                (3, 2, 1, 'point', 'bilinear', 'test/1', NULL),
                (4, 2, 1, 'neighbourhood', 'radius', 'test/1', 50);
        """)
    return database
