import { cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

import { getTableName } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-sqlite/migrator";
import { getTableConfig } from "drizzle-orm/sqlite-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { openDatabase, type DatabaseConnection } from "../src/connection.js";
import { runMigrations } from "../src/migrate.js";
import * as schema from "../src/schema.js";

const dataLocalDirectory = fileURLToPath(new URL("../../../data/local/", import.meta.url));

let connection: DatabaseConnection | undefined;
let databaseUrl: string | undefined;
let testDirectory: string | undefined;

const activeConnection = (): DatabaseConnection => {
  if (connection === undefined) {
    throw new Error("The migration test database is not available.");
  }

  return connection;
};

const expectSqlFailure = (statement: string): void => {
  expect(() => {
    activeConnection().sqlite.exec(statement);
  }).toThrow();
};

const insertReferenceRows = (): void => {
  activeConnection().sqlite.exec(`
    INSERT INTO flight_sources (id, code, name, base_url, is_active)
    VALUES (2, 'sky_nomad', 'SkyNomad', 'https://www.skynomad.example', 1);

    INSERT INTO source_site_mappings (
      id, source_id, site_id, key_type, key_value, status
    ) VALUES
      (100, 1, 1, 'source_takeoff_id', 'source-one-takeoff', 'provisional'),
      (200, 2, 2, 'source_takeoff_id', 'source-two-takeoff', 'provisional');

    INSERT INTO flight_ingestion_runs (
      id, run_key, source_id, ingestion_method, status, source_url,
      permission_basis, permission_reference, model_training_allowed,
      operational_use_allowed, raw_manifest_path, raw_manifest_sha256,
      pipeline_version, started_at_utc, completed_at_utc, records_seen,
      records_accepted, records_rejected, records_quarantined, records_deduplicated
    ) VALUES
      (
        1000, '11111111-1111-4111-8111-111111111111', 1, 'manual_export', 'succeeded',
        'https://www.xcontest.org/world/en/flights/', 'written_permission', 'test permission',
        1, 0, 'data/raw/xccontest/test-run-one/manifest.json',
        'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        'test-pipeline', '2026-08-02T10:00:00Z', '2026-08-02T10:01:00Z', 1, 1, 0, 0, 0
      ),
      (
        2000, '22222222-2222-4222-8222-222222222222', 2, 'owner_export', 'succeeded',
        'https://www.skynomad.example/export', 'owner_export', 'test owner export',
        0, 0, 'data/raw/skynomad/test-run-two/manifest.json',
        'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
        'test-pipeline', '2026-08-02T10:00:00Z', '2026-08-02T10:01:00Z', 1, 1, 0, 0, 0
      );
  `);
};

const validFlightSql = (
  id: number,
  sourceFlightId: string,
  validationLevel = "metadata",
  scoredDistanceKm = 150,
): string => `
  INSERT INTO flight_records (
    id, source_id, source_flight_id, source_flight_url, source_site_mapping_id,
    takeoff_at_utc, duration_seconds, scored_distance_km, route_type, track_url,
    validation_level, validation_notes, validated_at_utc,
    created_by_ingestion_run_id, last_validated_by_ingestion_run_id,
    created_at_utc, updated_at_utc
  ) VALUES (
    ${String(id)}, 1, '${sourceFlightId}', 'https://www.xcontest.org/world/en/flights/detail:test', 100,
'2026-08-01T12:00:00Z', 3600, ${String(scoredDistanceKm)}, 'free_flight',
    ${validationLevel === "track" ? "'https://www.xcontest.org/track.php?id=test'" : "NULL"},
    '${validationLevel}', 'validated test record', '2026-08-02T10:00:00Z',
    1000, 1000, '2026-08-02T10:00:00Z', '2026-08-02T10:00:00Z'
  );`;

beforeEach(() => {
  mkdirSync(dataLocalDirectory, { recursive: true });
  testDirectory = mkdtempSync(join(dataLocalDirectory, "t012-migration-test-"));
  databaseUrl = `file:./data/local/${basename(testDirectory)}/foundation.db`;
  runMigrations(databaseUrl);
  connection = openDatabase(databaseUrl);
});

afterEach(() => {
  connection?.close();
  connection = undefined;
  databaseUrl = undefined;

  if (testDirectory !== undefined) {
    rmSync(testDirectory, { force: true, maxRetries: 3, recursive: true, retryDelay: 20 });
    testDirectory = undefined;
  }
});

describe("migrated Drizzle schema", () => {
  it.each(Object.values(schema).map((table) => ({ name: getTableName(table), table })))(
    "matches the SQLite columns and foreign-key relationships for $name",
    ({ name, table }) => {
      const { columns, foreignKeys } = getTableConfig(table);
      const { sqlite } = activeConnection();
      // INTEGER PRIMARY KEY aliases the rowid even when PRAGMA omits NOT NULL.
      const actualColumns = sqlite
        .prepare(
          `SELECT name, type,
             CASE WHEN pk = 1 AND type = 'INTEGER'
               AND (SELECT count(*) FROM pragma_table_info(?1) WHERE pk > 0) = 1
               THEN 1 ELSE [notnull] END AS [notnull]
           FROM pragma_table_info(?1)`,
        )
        .all(name);
      expect(actualColumns).toHaveLength(columns.length);
      expect(actualColumns).toEqual(
        expect.arrayContaining(
          columns.map((column) => ({
            name: column.name,
            type: column.getSQLType().toUpperCase(),
            notnull: Number(column.notNull),
          })),
        ),
      );

      const actualReferences = sqlite
        .prepare(
          `SELECT [table], [from], [to], on_delete, on_update, seq
           FROM pragma_foreign_key_list(?)`,
        )
        .all(name);
      const expectedReferences = foreignKeys.flatMap((foreignKey) => {
        const reference = foreignKey.reference();
        return reference.columns.map((column, index) => ({
          table: getTableName(reference.foreignTable),
          from: column.name,
          to: reference.foreignColumns[index]?.name,
          on_delete: foreignKey.onDelete?.toUpperCase() ?? "NO ACTION",
          on_update: foreignKey.onUpdate?.toUpperCase() ?? "NO ACTION",
          seq: index,
        }));
      });
      expect(actualReferences).toHaveLength(expectedReferences.length);
      expect(actualReferences).toEqual(expect.arrayContaining(expectedReferences));
    },
  );
});

const insertWeatherGraph = (targetConnection = activeConnection()): void => {
  targetConnection.sqlite.exec(`
    INSERT INTO weather_sources (
      id, code, provider_name, dataset_name, source_kind, base_url, is_active
    ) VALUES (
      10, 'noaa_gfs', 'NOAA', 'Global Forecast System', 'forecast',
      'https://nomads.ncep.noaa.gov/', 1
    );

    INSERT INTO weather_product_runs (
      id, source_id, source_product_key, reference_at_utc
    ) VALUES (
      10, 10, 'gfs.20260820/00/atmos', '2026-08-20T00:00:00Z'
    );

    INSERT INTO weather_product_valid_times (
      id, product_run_id, valid_at_utc, lead_hours
    ) VALUES (
      10, 10, '2026-08-20T06:00:00Z', 6
    );

    INSERT INTO weather_ingestion_runs (
      id, run_key, product_run_id, target_local_date, ingestion_method,
      request_purpose, status, source_url, permission_basis, permission_reference,
      model_training_allowed, operational_use_allowed, raw_manifest_path,
      raw_manifest_sha256, feature_manifest_path, feature_manifest_sha256,
      persistence_input_sha256, pipeline_version, started_at_utc, completed_at_utc,
      samples_seen, samples_accepted
    ) VALUES (
      10, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 10, '2026-08-20',
      'public_object_archive', 'historical_forecast', 'succeeded',
      'https://noaa.example/gfs-cycle', 'us_government_work',
      'https://www.noaa.gov/disclaimer', 1, 1,
      'data/raw/weather/noaa-gfs/test/manifest.json',
      'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      'data/interim/weather/noaa-gfs/test/features/feature-builder-stage-manifest.json',
      'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
      'cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
      'gfs-collector/1|gfs-decoder/1|weather-validation/1|weather-persistence/1',
      '2026-08-20T00:00:00Z', '2026-08-20T00:05:00Z', 1, 1
    );

    INSERT INTO weather_grids (id, source_id, grid_key)
    VALUES (10, 10, 'gfs_0p25_global');

    INSERT INTO weather_grid_points (
      id, grid_id, latitude_deg, longitude_deg, model_elevation_msl_m
    ) VALUES (10, 10, 42.5, 23.25, 830);

    INSERT INTO weather_sampling_footprints (
      id, site_id, grid_id, purpose, sampling_method, sampling_method_version, radius_km
    ) VALUES
      (10, 1, 10, 'point', 'bilinear', 'bilinear-v1', NULL),
      (11, 1, 10, 'neighbourhood', 'radius', 'radius-v1', 50);

    INSERT INTO weather_sampling_footprint_nodes (
      footprint_id, grid_point_id, distance_km, interpolation_weight
    ) VALUES (10, 10, 12.5, 1), (11, 10, 12.5, NULL);

    INSERT INTO weather_point_samples (
      id, ingestion_run_id, product_valid_time_id, point_footprint_id,
      coverage_status, air_temperature_2m_k, wind_speed_10m_m_s,
      wind_direction_10m_degrees_from_north
    ) VALUES (
      10, 10, 10, 10, 'complete', 293.15, 4.2, 270
    );

    INSERT INTO weather_point_profile_levels (
      id, weather_point_sample_id, pressure_pa, geopotential_height_msl_m,
      level_height_site_agl_m, air_temperature_k, wind_speed_m_s,
      wind_direction_degrees_from_north, vertical_velocity_pa_s
    ) VALUES (10, 10, 85000, 1500, 700, 285.15, 7, 280, -0.2);

    INSERT INTO weather_point_convection_measurements (
      id, weather_point_sample_id, parcel_method, calculation_method,
      cape_j_per_kg, cin_magnitude_j_per_kg
    ) VALUES (10, 10, 'provider_unspecified', 'provider', NULL, NULL);

    INSERT INTO weather_point_interval_measurements (
      id, weather_point_sample_id, field_code, component, interval_start_utc,
      interval_end_utc, statistic_type, canonical_value
    ) VALUES (
      10, 10, 'precipitation_amount_mm', 'total', '2026-08-20T03:00:00Z',
      '2026-08-20T06:00:00Z', 'accumulation', 0
    );

    INSERT INTO weather_daily_feature_snapshots (
      id, ingestion_run_id, point_footprint_id, neighbourhood_footprint_id,
      feature_contract_version, air_temperature_2m_mean_k
    ) VALUES (
      10, 10, 10, 11, 'weather-features-v1', 293.15
    );

    INSERT INTO weather_daily_feature_snapshot_inputs (
      daily_feature_snapshot_id, weather_point_sample_id
    ) VALUES (10, 10);

    INSERT INTO weather_daily_feature_profile_layers (
      id, daily_feature_snapshot_id, layer_base_agl_m, layer_top_agl_m,
      temperature_lapse_rate_mean_k_per_km
    ) VALUES (10, 10, 0, 1500, 6.5);

    INSERT INTO weather_field_provenance (
      weather_point_sample_id, field_code, quality_state, source_reference_at_utc,
      native_field_name, native_unit, native_value, normalization_method,
      normalization_version, raw_artifact_key, native_message_reference
    ) VALUES (
      10, 'air_temperature_2m_k', 'real', '2026-08-20T00:00:00Z',
      'TMP:2 m above ground', 'K', 293.15, 'identity', '1',
      'data/raw/weather/noaa-gfs/test/gfs.t00z.pgrb2.0p25.f006', 'message-1'
    );

    INSERT INTO weather_field_provenance (
      point_convection_measurement_id, field_code, quality_state, missing_reason_code
    ) VALUES
      (10, 'cape_j_per_kg', 'missing', 'source_field_unavailable'),
      (10, 'cin_magnitude_j_per_kg', 'missing', 'source_field_unavailable');

    INSERT INTO weather_field_provenance (
      point_interval_measurement_id, field_code, quality_state, source_reference_at_utc,
      native_field_name, native_unit, native_value, normalization_method,
      normalization_version
    ) VALUES (
      10, 'precipitation_amount_mm', 'real', '2026-08-20T00:00:00Z',
      'APCP:surface:3-6 hour acc', 'kg m-2', 0, 'kg_m2_to_mm', '1'
    );

    INSERT INTO weather_field_provenance (
      point_profile_level_id, field_code, quality_state, native_field_name,
      native_unit, native_value, normalization_method, normalization_version
    ) VALUES (
      10, 'air_temperature_k', 'real', 'TMP:850 mb', 'K', 285.15, 'identity', '1'
    );

    INSERT INTO weather_field_provenance (
      daily_feature_snapshot_id, field_code, quality_state, statistic_type, derivation_method,
      derivation_version
    ) VALUES (
      10, 'air_temperature_2m_mean_k', 'derived', 'mean', 'arithmetic_mean', '1'
    );

    INSERT INTO weather_field_provenance (
      daily_feature_profile_layer_id, field_code, quality_state, statistic_type,
      derivation_method, derivation_version
    ) VALUES (
      10, 'temperature_lapse_rate_mean_k_per_km', 'derived', 'mean', 'endpoint_difference', '1'
    );
  `);
};

describe("database foundation migrations", () => {
  it("migrates a fresh database, seeds the catalog, and is idempotent", () => {
    const sqlite = activeConnection().sqlite;

    expect(sqlite.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
    expect(sqlite.prepare("SELECT count(*) AS count FROM __drizzle_migrations").get()).toEqual({
      count: 21,
    });

    if (databaseUrl === undefined) {
      throw new Error("The migration test database URL is not available.");
    }

    runMigrations(databaseUrl);

    expect(sqlite.prepare("SELECT count(*) AS count FROM __drizzle_migrations").get()).toEqual({
      count: 21,
    });
    expect(
      sqlite
        .prepare(
          `SELECT id, slug, latitude_deg, longitude_deg, catchment_radius_km,
            country_code_iso2, time_zone, is_active
           FROM sites ORDER BY id`,
        )
        .all(),
    ).toEqual([
      {
        catchment_radius_km: 5,
        country_code_iso2: "BG",
        id: 1,
        is_active: 1,
        latitude_deg: 42.6013,
        longitude_deg: 23.2844,
        slug: "sofia-vitosha-kominite",
        time_zone: "Europe/Sofia",
      },
      {
        catchment_radius_km: 5,
        country_code_iso2: "BG",
        id: 2,
        is_active: 1,
        latitude_deg: 42.7302,
        longitude_deg: 24.0923,
        slug: "zlatitsa",
        time_zone: "Europe/Sofia",
      },
      {
        catchment_radius_km: 5,
        country_code_iso2: "BG",
        id: 3,
        is_active: 1,
        latitude_deg: 42.68733,
        longitude_deg: 24.749962,
        slug: "sopot",
        time_zone: "Europe/Sofia",
      },
      {
        catchment_radius_km: 5,
        country_code_iso2: "BG",
        id: 4,
        is_active: 1,
        latitude_deg: 43.2622,
        longitude_deg: 27.2846,
        slug: "nevsha",
        time_zone: "Europe/Sofia",
      },
      {
        catchment_radius_km: 5,
        country_code_iso2: "BG",
        id: 5,
        is_active: 1,
        latitude_deg: 43.2575,
        longitude_deg: 26.9258,
        slug: "shumen",
        time_zone: "Europe/Sofia",
      },
      {
        catchment_radius_km: 5,
        country_code_iso2: "BG",
        id: 6,
        is_active: 1,
        latitude_deg: 43.4282,
        longitude_deg: 23.3032,
        slug: "pastrina",
        time_zone: "Europe/Sofia",
      },
      {
        catchment_radius_km: 30,
        country_code_iso2: "BG",
        id: 7,
        is_active: 1,
        latitude_deg: 43.56667,
        longitude_deg: 27.83333,
        slug: "dobrich-region",
        time_zone: "Europe/Sofia",
      },
    ]);
    expect(sqlite.prepare("SELECT code, name, is_active FROM flight_sources").all()).toEqual([
      { code: "xccontest", is_active: 1, name: "XCContest" },
    ]);
    expect(
      sqlite
        .prepare(
          `SELECT code, provider_name, dataset_name, source_kind, base_url, is_active
           FROM weather_sources ORDER BY code`,
        )
        .all(),
    ).toEqual([
      {
        base_url: "https://cds.climate.copernicus.eu",
        code: "copernicus_era5",
        dataset_name: "ERA5",
        is_active: 1,
        provider_name: "Copernicus Climate Change Service (ECMWF)",
        source_kind: "reanalysis",
      },
      {
        base_url: "https://noaa-gfs-bdp-pds.s3.amazonaws.com",
        code: "noaa_gfs_0p25_aws_grib2",
        dataset_name: "Global Forecast System 0.25° GRIB2",
        is_active: 1,
        provider_name: "NOAA",
        source_kind: "forecast",
      },
    ]);
  });

  it("creates strict tables and all required named indexes", () => {
    const sqlite = activeConnection().sqlite;

    expect(
      sqlite
        .prepare(
          `SELECT name, strict FROM pragma_table_list
           WHERE name IN (
             'flight_sources', 'sites', 'source_site_mappings', 'source_site_exclusions', 'flight_ingestion_runs', 'flight_records'
           )
           ORDER BY name`,
        )
        .all(),
    ).toEqual([
      { name: "flight_ingestion_runs", strict: 1 },
      { name: "flight_records", strict: 1 },
      { name: "flight_sources", strict: 1 },
      { name: "sites", strict: 1 },
      { name: "source_site_exclusions", strict: 1 },
      { name: "source_site_mappings", strict: 1 },
    ]);
    expect(
      sqlite
        .prepare(
          `SELECT name FROM sqlite_master
           WHERE type = 'index' AND name IN (
             'flight_records_created_by_ingestion_run_index',
             'flight_records_mapping_takeoff_at_index',
             'flight_records_takeoff_distance_index',
             'ingestion_runs_source_started_at_index',
             'source_site_exclusions_active_key_unique',
             'source_site_exclusions_lookup_index',
             'source_site_exclusions_origin_audit_index',
             'source_site_mappings_active_key_unique',
             'source_site_mappings_active_point_unique',
             'source_site_mappings_site_source_status_index'
           )
           ORDER BY name`,
        )
        .all(),
    ).toEqual([
      { name: "flight_records_created_by_ingestion_run_index" },
      { name: "flight_records_mapping_takeoff_at_index" },
      { name: "flight_records_takeoff_distance_index" },
      { name: "ingestion_runs_source_started_at_index" },
      { name: "source_site_exclusions_active_key_unique" },
      { name: "source_site_exclusions_lookup_index" },
      { name: "source_site_exclusions_origin_audit_index" },
      { name: "source_site_mappings_active_key_unique" },
      { name: "source_site_mappings_active_point_unique" },
      { name: "source_site_mappings_site_source_status_index" },
    ]);
  });

  it("accepts browser UI as an explicit ingestion method", () => {
    activeConnection().sqlite.exec(`
      INSERT INTO flight_ingestion_runs (
        id, run_key, source_id, ingestion_method, status, source_url, permission_basis,
        permission_reference, raw_manifest_path, raw_manifest_sha256, pipeline_version,
        started_at_utc, completed_at_utc
      ) VALUES (
        3000, '33333333-3333-4333-8333-333333333333', 1, 'browser_ui', 'succeeded',
        'https://www.xcontest.org/world/en/flights/', 'written_permission', 'test permission',
        'data/raw/xccontest/test-run/manifest.json',
        'cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
        'test-pipeline', '2026-08-11T08:00:00Z', '2026-08-11T08:01:00Z'
      );
    `);
  });
  it("accepts the full flight distance storage domain and rejects out-of-range values", () => {
    insertReferenceRows();
    const sqlite = activeConnection().sqlite;

    const distances: readonly (readonly [number, number])[] = [
      [10, 0],
      [11, 78.5],
      [12, 100],
      [13, 2000],
    ];
    for (const [id, distance] of distances) {
      sqlite.exec(validFlightSql(id, `distance-${String(id)}`, "metadata", distance));
    }

    expectSqlFailure(validFlightSql(14, "negative-distance", "metadata", -0.01));
    expectSqlFailure(validFlightSql(15, "too-far-distance", "metadata", 2000.01));
  });
  it("enforces source consistency, flight identity, and validation levels", () => {
    insertReferenceRows();
    const sqlite = activeConnection().sqlite;

    sqlite.exec(validFlightSql(1, "source-flight-1"));
    sqlite.exec(validFlightSql(2, "source-flight-2", "track"));
    expectSqlFailure(validFlightSql(3, "source-flight-1"));
    expectSqlFailure(`
      INSERT INTO flight_records (
        id, source_id, source_flight_id, source_flight_url, source_site_mapping_id,
        takeoff_at_utc, scored_distance_km, route_type, validation_level, validation_notes,
        validated_at_utc, created_by_ingestion_run_id, last_validated_by_ingestion_run_id,
        created_at_utc, updated_at_utc
      ) VALUES (
        4, 1, 'wrong-mapping-source', 'https://example.test/flight', 200,
        '2026-08-01T12:00:00Z', 150, 'free_flight', 'metadata', 'test',
        '2026-08-02T10:00:00Z', 1000, 1000, '2026-08-02T10:00:00Z', '2026-08-02T10:00:00Z'
      );
    `);
    expectSqlFailure(`
      INSERT INTO flight_records (
        id, source_id, source_flight_id, source_flight_url, source_site_mapping_id,
        takeoff_at_utc, scored_distance_km, route_type, validation_level, validation_notes,
        validated_at_utc, created_by_ingestion_run_id, last_validated_by_ingestion_run_id,
        created_at_utc, updated_at_utc
      ) VALUES (
        5, 1, 'wrong-created-run-source', 'https://example.test/flight', 100,
        '2026-08-01T12:00:00Z', 150, 'free_flight', 'metadata', 'test',
        '2026-08-02T10:00:00Z', 2000, 1000, '2026-08-02T10:00:00Z', '2026-08-02T10:00:00Z'
      );
    `);
    expectSqlFailure(`
      INSERT INTO flight_records (
        id, source_id, source_flight_id, source_flight_url, source_site_mapping_id,
        takeoff_at_utc, scored_distance_km, route_type, validation_level, validation_notes,
        validated_at_utc, created_by_ingestion_run_id, last_validated_by_ingestion_run_id,
        created_at_utc, updated_at_utc
      ) VALUES (
        6, 1, 'wrong-last-run-source', 'https://example.test/flight', 100,
        '2026-08-01T12:00:00Z', 150, 'free_flight', 'metadata', 'test',
        '2026-08-02T10:00:00Z', 1000, 2000, '2026-08-02T10:00:00Z', '2026-08-02T10:00:00Z'
      );
    `);
    expectSqlFailure(`
      INSERT INTO flight_records (
        id, source_id, source_flight_id, source_flight_url, source_site_mapping_id,
        takeoff_at_utc, scored_distance_km, route_type, validation_level, validation_notes,
        validated_at_utc, created_by_ingestion_run_id, last_validated_by_ingestion_run_id,
        created_at_utc, updated_at_utc
      ) VALUES (
        7, 1, 'unknown-validation-level', 'https://example.test/flight', 100,
        '2026-08-01T12:00:00Z', 150, 'free_flight', 'unverified', 'test',
        '2026-08-02T10:00:00Z', 1000, 1000, '2026-08-02T10:00:00Z', '2026-08-02T10:00:00Z'
      );
    `);
  });

  it("rejects invalid mapping, run, flight, and strict-type values", () => {
    insertReferenceRows();

    expectSqlFailure(`
      INSERT INTO source_site_mappings (id, source_id, site_id, key_type, key_value, status)
      VALUES (300, 1, 1, 'source_takeoff_id', NULL, 'provisional');
    `);
    expectSqlFailure(`
      INSERT INTO source_site_mappings (
        id, source_id, site_id, key_type, key_value, status, verification_reference, verified_at_utc
      ) VALUES (301, 1, 1, 'normalized_name', 'Sopot', 'approved', NULL, NULL);
    `);
    expectSqlFailure(`
      INSERT INTO source_site_mappings (
        id, source_id, site_id, key_type, point_latitude_deg, point_longitude_deg, status
      ) VALUES (302, 1, 1, 'source_point', 42.6, NULL, 'provisional');
    `);
    activeConnection().sqlite.exec(`
      INSERT INTO source_site_mappings (id, source_id, site_id, key_type, key_value, status)
      VALUES (303, 1, 1, 'source_site_token', 'shared-token', 'provisional');
    `);
    expectSqlFailure(`
      INSERT INTO source_site_mappings (id, source_id, site_id, key_type, key_value, status)
      VALUES (304, 1, 2, 'source_site_token', 'shared-token', 'approved');
    `);

    expectSqlFailure(`
      INSERT INTO flight_ingestion_runs (
        id, run_key, source_id, ingestion_method, status, source_url, permission_basis,
        permission_reference, raw_manifest_path, raw_manifest_sha256, pipeline_version,
        started_at_utc, completed_at_utc
      ) VALUES (
        3000, '33333333-3333-4333-8333-333333333333', 1, 'manual_export', 'running',
        'https://example.test/source', 'written_permission', 'test',
        'data/raw/test/manifest.json',
        'cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc',
        'test', '2026-08-02T10:00:00Z', '2026-08-02T10:01:00Z'
      );
    `);
    expectSqlFailure(`
      INSERT INTO flight_ingestion_runs (
        id, run_key, source_id, ingestion_method, status, source_url, permission_basis,
        permission_reference, raw_manifest_path, raw_manifest_sha256, pipeline_version,
        started_at_utc, records_seen, records_accepted
      ) VALUES (
        3001, '33333333-3333-4333-8333-333333333334', 1, 'manual_export', 'running',
        'https://example.test/source', 'written_permission', 'test',
        'data/../manifest.json',
        'CCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCC',
        'test', '2026-08-02T10:00:00Z', 1, 2
      );
    `);

    expectSqlFailure(`
      INSERT INTO flight_records (
        id, source_id, source_flight_id, source_flight_url, source_site_mapping_id,
        takeoff_at_utc, duration_seconds, scored_distance_km, route_type, validation_level,
        validation_notes, validated_at_utc, created_by_ingestion_run_id,
        last_validated_by_ingestion_run_id, created_at_utc, updated_at_utc
      ) VALUES (
        8, 1, 'invalid-range-time', 'https://example.test/flight', 100,
        '2026-08-01T12:00Z', 0, 99, 'not-a-route', 'metadata', 'test',
        '2026-08-02T10:00:00Z', 1000, 1000, '2026-08-02T10:00:01Z', '2026-08-02T10:00:00Z'
      );
    `);
    expectSqlFailure(`
      INSERT INTO sites (
        id, slug, name, country_code_iso2, site_type, latitude_deg, longitude_deg, time_zone, is_active
      ) VALUES (99, 'strict-test', 'Strict test', 'BG', 'launch_area', 42, 23, 'Europe/Sofia', 'true');
    `);
  });

  it("removes rejected inversion metrics from daily profile layers", () => {
    const columns = activeConnection()
      .sqlite.prepare(
        "SELECT name FROM pragma_table_info('weather_daily_feature_profile_layers') ORDER BY cid",
      )
      .all()
      .map((row) => (row as { name: string }).name);
    const createSql = activeConnection()
      .sqlite.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?")
      .get("weather_daily_feature_profile_layers") as { sql: string };

    expect(columns).not.toContain("inversion_strength_max_k");
    expect(columns).not.toContain("inversion_depth_at_max_m");
    expect(createSql.sql).not.toContain(
      "weather_daily_feature_profile_layers_inversion_pair_check",
    );
  });
  it("creates all accepted weather tables as STRICT tables", () => {
    const rows = activeConnection()
      .sqlite.prepare(
        `SELECT name, strict FROM pragma_table_list
         WHERE name LIKE 'weather_%'
         ORDER BY name`,
      )
      .all();

    expect(rows).toHaveLength(17);
    expect(rows.every((row) => (row as { strict: number }).strict === 1)).toBe(true);
    expect(rows.map((row) => (row as { name: string }).name)).toEqual([
      "weather_daily_feature_profile_layers",
      "weather_daily_feature_snapshot_inputs",
      "weather_daily_feature_snapshots",
      "weather_field_provenance",
      "weather_grid_points",
      "weather_grids",
      "weather_ingestion_runs",
      "weather_point_convection_measurements",
      "weather_point_interval_measurements",
      "weather_point_profile_levels",
      "weather_point_samples",
      "weather_product_runs",
      "weather_product_valid_times",
      "weather_sampling_footprint_nodes",
      "weather_sampling_footprints",
      "weather_site_sampling_configs",
      "weather_sources",
    ]);
  });

  it("seeds one reviewed sampling coordinate and Copernicus elevation per site", () => {
    const rows = activeConnection()
      .sqlite.prepare(
        `SELECT site_id, latitude_deg, longitude_deg, coordinate_reference,
                reference_elevation_msl_m, elevation_reference
         FROM weather_site_sampling_configs
         ORDER BY site_id`,
      )
      .all();

    expect(rows).toEqual([
      {
        site_id: 1,
        latitude_deg: 42.6013,
        longitude_deg: 23.2844,
        coordinate_reference: "canonical_site_coordinate_v1",
        reference_elevation_msl_m: 1793.929,
        elevation_reference: "copernicus_dem_glo30_egm2008_orthometric_bilinear_v1",
      },
      {
        site_id: 2,
        latitude_deg: 42.7302,
        longitude_deg: 24.0923,
        coordinate_reference: "canonical_site_coordinate_v1",
        reference_elevation_msl_m: 1129.007,
        elevation_reference: "copernicus_dem_glo30_egm2008_orthometric_bilinear_v1",
      },
      {
        site_id: 3,
        latitude_deg: 42.68733,
        longitude_deg: 24.749962,
        coordinate_reference: "canonical_site_coordinate_v1",
        reference_elevation_msl_m: 1445.337,
        elevation_reference: "copernicus_dem_glo30_egm2008_orthometric_bilinear_v1",
      },
      {
        site_id: 4,
        latitude_deg: 43.2622,
        longitude_deg: 27.2846,
        coordinate_reference: "canonical_site_coordinate_v1",
        reference_elevation_msl_m: 307.87,
        elevation_reference: "copernicus_dem_glo30_egm2008_orthometric_bilinear_v1",
      },
      {
        site_id: 5,
        latitude_deg: 43.2575,
        longitude_deg: 26.9258,
        coordinate_reference: "canonical_site_coordinate_v1",
        reference_elevation_msl_m: 447.1,
        elevation_reference: "copernicus_dem_glo30_egm2008_orthometric_bilinear_v1",
      },
      {
        site_id: 6,
        latitude_deg: 43.4282,
        longitude_deg: 23.3032,
        coordinate_reference: "canonical_site_coordinate_v1",
        reference_elevation_msl_m: 522.765,
        elevation_reference: "copernicus_dem_glo30_egm2008_orthometric_bilinear_v1",
      },
      {
        site_id: 7,
        latitude_deg: 43.746321,
        longitude_deg: 28.074025,
        coordinate_reference: "kardam_accepted_flight_centroid_v1",
        reference_elevation_msl_m: 190.402,
        elevation_reference: "copernicus_dem_glo30_egm2008_orthometric_bilinear_v1",
      },
    ]);
  });

  it("accepts a normalized weather graph and explicit per-field missingness", () => {
    insertWeatherGraph();

    expect(
      activeConnection()
        .sqlite.prepare("SELECT count(*) AS count FROM weather_field_provenance")
        .get(),
    ).toEqual({ count: 7 });
    expect(
      activeConnection()
        .sqlite.prepare(
          `SELECT cape_j_per_kg, cin_magnitude_j_per_kg
           FROM weather_point_convection_measurements WHERE id = 10`,
        )
        .get(),
    ).toEqual({ cape_j_per_kg: null, cin_magnitude_j_per_kg: null });
  });

  it("keeps hourly product and daily input identities consistent", () => {
    insertWeatherGraph();
    const sqlite = activeConnection().sqlite;
    sqlite.exec(`
      INSERT INTO weather_product_runs (id, source_id, source_product_key, reference_at_utc)
      VALUES (11, 10, 'gfs.20260820/06/atmos', '2026-08-20T06:00:00Z');
      INSERT INTO weather_product_valid_times
        (id, product_run_id, valid_at_utc, lead_hours, required_inputs_last_modified_at_utc)
      VALUES (11, 11, '2026-08-20T12:00:00Z', 6, '2026-08-20T09:00:00Z');
    `);
    expectSqlFailure(`
      INSERT INTO weather_point_samples
        (id, ingestion_run_id, product_valid_time_id, point_footprint_id, coverage_status)
      VALUES (11, 10, 11, 10, 'complete');
    `);
    expectSqlFailure("UPDATE weather_point_samples SET product_valid_time_id = 11 WHERE id = 10;");
    expectSqlFailure("UPDATE weather_product_valid_times SET product_run_id = 11 WHERE id = 10;");
    expectSqlFailure("UPDATE weather_ingestion_runs SET product_run_id = 11 WHERE id = 10;");
    sqlite.exec(`
      INSERT INTO weather_product_valid_times
        (id, product_run_id, valid_at_utc, lead_hours)
      VALUES (12, 10, '2026-08-20T07:00:00Z', 7);
      INSERT INTO weather_point_samples
        (id, ingestion_run_id, product_valid_time_id, point_footprint_id, coverage_status)
      VALUES (12, 10, 12, 11, 'complete');
    `);
    expectSqlFailure(`
      INSERT INTO weather_daily_feature_snapshot_inputs
        (daily_feature_snapshot_id, weather_point_sample_id) VALUES (10, 12);
    `);
    expectSqlFailure("UPDATE weather_point_samples SET point_footprint_id = 11 WHERE id = 10;");
    expectSqlFailure(
      "UPDATE weather_daily_feature_snapshots SET point_footprint_id = 11 WHERE id = 10;",
    );
    expectSqlFailure(`
      UPDATE weather_daily_feature_snapshot_inputs SET weather_point_sample_id = 12
      WHERE daily_feature_snapshot_id = 10 AND weather_point_sample_id = 10;
    `);
    expectSqlFailure(`
      UPDATE weather_product_valid_times
      SET required_inputs_last_modified_at_utc = 'not-a-utc-time' WHERE id = 10;
    `);
  });

  it("rejects broken source, interval, footprint, identity, and provenance semantics", () => {
    insertWeatherGraph();

    expectSqlFailure(`
      INSERT INTO weather_product_valid_times (
        id, product_run_id, valid_at_utc, lead_hours
      ) VALUES (99, 10, '2026-08-20T06:00:00Z', 6);
    `);
    expectSqlFailure(`
      INSERT INTO weather_grids (id, source_id, grid_key)
      VALUES (99, 10, 'gfs_0p25_global');
    `);
    expectSqlFailure(`
      INSERT INTO weather_sampling_footprints (
        id, site_id, grid_id, purpose, sampling_method, sampling_method_version, radius_km
      ) VALUES (
        99, 1, 10, 'point', 'radius', 'bad-v1', 25
      );
    `);
    expectSqlFailure(`
      INSERT INTO weather_sampling_footprints (
        id, site_id, grid_id, purpose, sampling_method, sampling_method_version, radius_km
      ) VALUES (
        98, 1, 10, 'neighbourhood', 'radius', 'bad-v2', NULL
      );
    `);
    expectSqlFailure(`
      INSERT INTO weather_sampling_footprint_nodes (
        footprint_id, grid_point_id, distance_km, interpolation_weight
      ) VALUES (10, 10, 12.5, 1.1);
    `);
    expectSqlFailure(`
      UPDATE weather_point_samples
      SET specific_humidity_2m_kg_per_kg = -0.1
      WHERE id = 10;
    `);
    expectSqlFailure(`
      UPDATE weather_point_samples
      SET provider_boundary_layer_height_agl_m = -1,
          provider_boundary_layer_method = 'provider'
      WHERE id = 10;
    `);
    expectSqlFailure(`
      UPDATE weather_point_samples
      SET provider_boundary_layer_height_agl_m = 100,
          provider_boundary_layer_method = NULL
      WHERE id = 10;
    `);
    expectSqlFailure(`
      INSERT INTO weather_point_convection_measurements (
        weather_point_sample_id, parcel_method, calculation_method
      ) VALUES (10, 'provider_unspecified', 'provider');
    `);
    expectSqlFailure(`
      INSERT INTO weather_point_interval_measurements (
        weather_point_sample_id, field_code, component, interval_start_utc,
        interval_end_utc, statistic_type, canonical_value
      ) VALUES (
        10, 'shortwave_radiation_w_m2', 'not_applicable',
        '2026-08-20T03:00:00Z', '2026-08-20T06:00:00Z', 'instantaneous', -1
      );
    `);
    expectSqlFailure(`
      INSERT INTO weather_daily_feature_snapshots (
        id, ingestion_run_id, point_footprint_id, neighbourhood_footprint_id,
        feature_contract_version, air_temperature_2m_min_k, air_temperature_2m_max_k
      ) VALUES (
        99, 10, 10, 11, 'invalid-temperature-order-v1', 300, 290
      );
    `);
    expectSqlFailure(`
      INSERT INTO weather_field_provenance (
        weather_point_sample_id, point_interval_measurement_id, field_code, quality_state
      ) VALUES (10, 10, 'invalid_owner', 'real');
    `);
    expectSqlFailure(`
      INSERT INTO weather_field_provenance (
        weather_point_sample_id, field_code, quality_state
      ) VALUES (10, 'air_temperature_2m_k', 'real');
    `);
    expectSqlFailure(`
      INSERT INTO weather_field_provenance (
        weather_point_sample_id, field_code, quality_state, native_value
      ) VALUES (10, 'missing_with_value', 'missing', 0);
    `);
  });
});

const migrationsDirectory = fileURLToPath(new URL("../drizzle/", import.meta.url));
const weatherMigrationDirectory = "20260820160216_create_weather_foundation";
const dailyWeatherMigrationDirectory = "20260908181331_refactor_daily_weather_persistence";
const insertPublication = (
  id: number,
  weatherId: number,
  model: string,
  targetConnection = activeConnection(),
): void => {
  targetConnection.sqlite
    .prepare(
      `INSERT INTO prediction_runs (
         id, weather_ingestion_run_id, xc_model_id, created_at_utc,
         cloudbase_method_version, overdevelopment_policy_version
       ) VALUES (?, ?, ?, '2026-08-20T14:00:00Z', 'cloudbase/2', 'overdevelopment/1')`,
    )
    .run(id, weatherId, model);
};

describe("prediction publication schema", () => {
  it("creates exactly six new STRICT prediction tables", () => {
    expect(
      activeConnection()
        .sqlite.prepare(
          "SELECT name, strict FROM pragma_table_list WHERE name GLOB 'prediction*' ORDER BY name",
        )
        .all(),
    ).toEqual(
      [
        "prediction_cloudbase_hours",
        "prediction_driver_inputs",
        "prediction_drivers",
        "prediction_metric_details",
        "prediction_runs",
        "predictions",
      ].map((name) => ({ name, strict: 1 })),
    );
  });

  it("allows two models for one run and protects snapshot identity from inserts and updates", () => {
    insertWeatherGraph();
    const sqlite = activeConnection().sqlite;
    sqlite.exec(`
      INSERT INTO weather_ingestion_runs (
        id, run_key, product_run_id, target_local_date, ingestion_method, request_purpose,
        status, source_url, permission_basis, permission_reference, raw_manifest_path,
        raw_manifest_sha256, pipeline_version, started_at_utc
      ) SELECT 11, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', product_run_id, target_local_date,
        ingestion_method, request_purpose, 'running', source_url, permission_basis,
        permission_reference, raw_manifest_path, raw_manifest_sha256, pipeline_version, started_at_utc
      FROM weather_ingestion_runs WHERE id = 10;
      INSERT INTO weather_daily_feature_snapshots (
        id, ingestion_run_id, point_footprint_id, neighbourhood_footprint_id, feature_contract_version
      ) VALUES (11, 11, 10, 11, 'weather-features-v1');
    `);
    insertPublication(1, 10, "model-a");
    expect(() => {
      insertPublication(2, 10, "model-a");
    }).toThrow();
    insertPublication(2, 10, "model-b");
    insertPublication(3, 11, "model-a");
    sqlite.exec(`
      INSERT INTO predictions (id, prediction_run_id, daily_feature_snapshot_id, cloudbase_summary_state)
      VALUES (1, 1, 10, 'blue'), (2, 2, 10, 'blue'), (3, 3, 11, 'blue');
    `);
    expectSqlFailure(`
      INSERT INTO predictions (prediction_run_id, daily_feature_snapshot_id, cloudbase_summary_state)
      VALUES (1, 11, 'blue')
    `);
    expectSqlFailure("UPDATE predictions SET daily_feature_snapshot_id = 11 WHERE id = 1");
    expectSqlFailure("UPDATE prediction_runs SET weather_ingestion_run_id = 11 WHERE id = 1");
    expect(() => {
      sqlite.exec("UPDATE weather_daily_feature_snapshots SET ingestion_run_id = 10 WHERE id = 11");
    }).toThrow("Weather snapshot update breaks prediction run identity");
  });

  it("rejects invalid values and lets the writer roll back an entire publication", () => {
    insertWeatherGraph();
    const sqlite = activeConnection().sqlite;
    sqlite.exec("BEGIN");
    insertPublication(1, 10, "model-a");
    for (const [p100, p200, p300] of [
      [-0.1, null, null],
      [0.5, 0.6, null],
      [null, 0.5, null],
      [0.5, 0.4, 0.45],
    ] as const) {
      expect(() =>
        sqlite
          .prepare(
            `INSERT INTO predictions (
                id, prediction_run_id, daily_feature_snapshot_id, cloudbase_summary_state,
                p_100km, p_200km, p_300km
             ) VALUES (1, 1, 10, 'blue', ?, ?, ?)`,
          )
          .run(p100, p200, p300),
      ).toThrow();
    }
    sqlite.exec(`
      INSERT INTO predictions (
        id, prediction_run_id, daily_feature_snapshot_id, cloudbase_summary_state,
        p_100km, p_200km, p_300km, overdevelopment_risk
      ) VALUES (1, 1, 10, 'blue', 0.5, 0.4, 0.1, 'high');
      INSERT INTO prediction_metric_details (prediction_id, metric_code, data_status, confidence_level)
      VALUES (1, 'cloudbase', 'baseline', 'low');
      INSERT INTO prediction_drivers (id, prediction_id, metric_code, rank, kind, code, message)
      VALUES (1, 1, 'cloudbase', 1, 'cloudbase_reason', 'blue', 'No local cumulus expected.');
    `);
    for (const regime of ["fog", null]) {
      expect(() =>
        sqlite
          .prepare(
            `INSERT INTO prediction_cloudbase_hours (prediction_id, valid_at_utc, regime, reason_code)
             VALUES (1, '2026-08-20T07:00:00Z', ?, 'test')`,
          )
          .run(regime),
      ).toThrow();
    }
    expectSqlFailure(`
      INSERT INTO prediction_driver_inputs (prediction_driver_id, input_ordinal, input_key)
      VALUES (1, 1, NULL)
    `);
    expectSqlFailure(`
      UPDATE prediction_drivers SET kind = 'pooled_conversion', support_successes = 3, support_total = 42
      WHERE id = 1
    `);
    sqlite.exec("ROLLBACK");
    expect(sqlite.prepare("SELECT * FROM prediction_runs").all()).toEqual([]);
    expect(sqlite.prepare("SELECT * FROM predictions").all()).toEqual([]);
    expect(sqlite.prepare("SELECT * FROM prediction_drivers").all()).toEqual([]);
    expect(sqlite.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  });
});

const insertForecastForAlerts = (targetConnection = activeConnection()): void => {
  insertWeatherGraph(targetConnection);
  insertPublication(1, 10, "model-a", targetConnection);
  targetConnection.sqlite.exec(`
    INSERT INTO predictions (
      id, prediction_run_id, daily_feature_snapshot_id, cloudbase_summary_state, p_100km, p_200km
    ) VALUES (1, 1, 10, 'blue', 0.5, 0.2);
  `);
};

describe("alert watchlist schema", () => {
  const timestamp = "2026-08-20T14:00:00Z";

  it("creates STRICT tables and retains one watchlist record per event and channel", () => {
    const sqlite = activeConnection().sqlite;
    expect(
      sqlite
        .prepare(
          "SELECT name, strict FROM pragma_table_list WHERE name IN ('alert_evaluations', 'alerts') ORDER BY name",
        )
        .all(),
    ).toEqual([
      { name: "alert_evaluations", strict: 1 },
      { name: "alerts", strict: 1 },
    ]);

    insertForecastForAlerts();
    const insertEvaluation = sqlite.prepare(`
      INSERT INTO alert_evaluations (id, prediction_id, threshold_km, event_type, policy_version, created_at_utc)
      VALUES (?, ?, ?, 'activated', 'xc-alert-policy/1', ?)
    `);
    const insertAlert = sqlite.prepare(`
      INSERT INTO alerts (evaluation_id, delivery_channel, created_at_utc)
      VALUES (?, 'daily_watchlist', ?)
    `);

    insertEvaluation.run(10, 1, 100, timestamp);
    insertEvaluation.run(20, 1, 200, timestamp);
    insertAlert.run(10, timestamp);
    insertAlert.run(20, timestamp);
    expect(
      sqlite
        .prepare(
          `SELECT evaluation.prediction_id, evaluation.threshold_km, evaluation.active, alert.acknowledged
           FROM alert_evaluations AS evaluation JOIN alerts AS alert ON alert.evaluation_id = evaluation.id
           ORDER BY evaluation.threshold_km`,
        )
        .all(),
    ).toEqual([
      { prediction_id: 1, threshold_km: 100, active: 1, acknowledged: 0 },
      { prediction_id: 1, threshold_km: 200, active: 1, acknowledged: 0 },
    ]);

    expect(() => insertEvaluation.run(30, 1, 100, timestamp)).toThrow("UNIQUE constraint failed");
    expect(() => insertAlert.run(10, timestamp)).toThrow("UNIQUE constraint failed");
    expect(() => insertEvaluation.run(30, 99, 100, timestamp)).toThrow(
      "FOREIGN KEY constraint failed",
    );
    expect(() => insertAlert.run(99, timestamp)).toThrow("FOREIGN KEY constraint failed");
    expectSqlFailure("DELETE FROM predictions WHERE id = 1");
    expectSqlFailure("DELETE FROM alert_evaluations WHERE id = 10");
  });

  it("rejects invalid alert values, timestamp formats and UTC calendar dates", () => {
    insertForecastForAlerts();
    const sqlite = activeConnection().sqlite;
    const insertEvaluation = sqlite.prepare(`
      INSERT INTO alert_evaluations (prediction_id, threshold_km, event_type, active, policy_version, created_at_utc)
      VALUES (1, ?, ?, ?, ?, ?)
    `);
    for (const [parameters, constraint] of [
      [[300, "activated", 1, "xc-alert-policy/1", timestamp], "threshold"],
      [[100, "restored", 1, "xc-alert-policy/1", timestamp], "event_type"],
      [[100, "activated", 2, "xc-alert-policy/1", timestamp], "active"],
      [[100, "activated", 1, " ", timestamp], "policy_version"],
      [[100, "activated", 1, "xc-alert-policy/1", "2026-08-20T17:00:00+03:00"], "created_at_utc"],
      [[100, "activated", 1, "xc-alert-policy/1", "2026-02-29T14:00:00Z"], "created_at_utc"],
    ] as const) {
      expect(() => insertEvaluation.run(...parameters)).toThrow(
        `alert_evaluations_${constraint}_check`,
      );
    }
    expect(() =>
      insertEvaluation.run("100 km", "activated", 1, "xc-alert-policy/1", timestamp),
    ).toThrow("cannot store TEXT value in INTEGER column");

    const { lastInsertRowid: evaluationId } = insertEvaluation.run(
      100,
      "activated",
      1,
      "xc-alert-policy/1",
      timestamp,
    );
    const insertAlert = sqlite.prepare(`
      INSERT INTO alerts (evaluation_id, delivery_channel, acknowledged, created_at_utc)
      VALUES (?, ?, ?, ?)
    `);
    expect(() => insertAlert.run(evaluationId, "telegram", 0, timestamp)).toThrow(
      "alerts_delivery_channel_check",
    );
    expect(() => insertAlert.run(evaluationId, "daily_watchlist", -1, timestamp)).toThrow(
      "alerts_acknowledged_check",
    );
    expect(() =>
      insertAlert.run(evaluationId, "daily_watchlist", 0, "2026-08-20T24:00:00Z"),
    ).toThrow("alerts_created_at_utc_check");
  });
});

const copernicusElevationMigrationDirectory = "20260824184712_set_copernicus_site_elevations";
const hourlyTimingMigrationDirectory = "20261006194824_t020_gfs_hourly_source_timing";
const prePublicationMigrationDirectory = "20261006203210_t020_drop_product_available_at";
const publicationMigrationDirectory = "20261116205434_create_prediction_publications";

let upgradeConnection: DatabaseConnection | undefined;
let upgradeTestDirectory: string | undefined;

afterEach(() => {
  upgradeConnection?.close();
  upgradeConnection = undefined;

  if (upgradeTestDirectory !== undefined) {
    rmSync(upgradeTestDirectory, { force: true, maxRetries: 3, recursive: true, retryDelay: 20 });
    upgradeTestDirectory = undefined;
  }
});

describe("weather foundation upgrade", () => {
  it("adds alert tables to a populated forecast database without changing the publication", () => {
    mkdirSync(dataLocalDirectory, { recursive: true });
    upgradeTestDirectory = mkdtempSync(join(dataLocalDirectory, "t028-alert-upgrade-test-"));
    const oldMigrationsDirectory = join(upgradeTestDirectory, "old-migrations");
    mkdirSync(oldMigrationsDirectory);
    for (const entry of readdirSync(migrationsDirectory, { withFileTypes: true })) {
      if (entry.isDirectory() && entry.name <= publicationMigrationDirectory) {
        cpSync(join(migrationsDirectory, entry.name), join(oldMigrationsDirectory, entry.name), {
          recursive: true,
        });
      }
    }
    const databaseUrl = `file:./data/local/${basename(upgradeTestDirectory)}/upgrade.db`;
    upgradeConnection = openDatabase(databaseUrl);
    migrate(upgradeConnection.db, { migrationsFolder: oldMigrationsDirectory });
    insertForecastForAlerts(upgradeConnection);
    const sqlite = upgradeConnection.sqlite;
    const predictionsBefore = sqlite.prepare("SELECT * FROM predictions").all();
    const runsBefore = sqlite.prepare("SELECT * FROM prediction_runs").all();

    runMigrations(databaseUrl);
    runMigrations(databaseUrl);

    expect(sqlite.prepare("SELECT * FROM predictions").all()).toEqual(predictionsBefore);
    expect(sqlite.prepare("SELECT * FROM prediction_runs").all()).toEqual(runsBefore);
    expect(sqlite.prepare("SELECT * FROM alert_evaluations").all()).toEqual([]);
    expect(sqlite.prepare("SELECT * FROM alerts").all()).toEqual([]);
    expect(sqlite.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  });

  it("adds forecast publications to a populated weather database", () => {
    mkdirSync(dataLocalDirectory, { recursive: true });
    upgradeTestDirectory = mkdtempSync(join(dataLocalDirectory, "t025-publication-upgrade-test-"));
    const oldMigrationsDirectory = join(upgradeTestDirectory, "old-migrations");
    mkdirSync(oldMigrationsDirectory);
    for (const entry of readdirSync(migrationsDirectory, { withFileTypes: true })) {
      if (entry.isDirectory() && entry.name <= prePublicationMigrationDirectory) {
        cpSync(join(migrationsDirectory, entry.name), join(oldMigrationsDirectory, entry.name), {
          recursive: true,
        });
      }
    }
    const databaseUrl = `file:./data/local/${basename(upgradeTestDirectory)}/upgrade.db`;
    upgradeConnection = openDatabase(databaseUrl);
    migrate(upgradeConnection.db, { migrationsFolder: oldMigrationsDirectory });
    insertWeatherGraph(upgradeConnection);
    const sqlite = upgradeConnection.sqlite;
    const before = sqlite.prepare("SELECT * FROM weather_daily_feature_snapshots").all();

    runMigrations(databaseUrl);
    runMigrations(databaseUrl);

    expect(sqlite.prepare("SELECT * FROM weather_daily_feature_snapshots").all()).toEqual(before);
    expect(sqlite.prepare("SELECT * FROM prediction_runs").all()).toEqual([]);
    expect(sqlite.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  });

  it("removes product timing without losing populated hourly timing or foreign keys", () => {
    mkdirSync(dataLocalDirectory, { recursive: true });
    upgradeTestDirectory = mkdtempSync(join(dataLocalDirectory, "t020-timing-upgrade-test-"));
    const oldMigrationsDirectory = join(upgradeTestDirectory, "old-migrations");
    mkdirSync(oldMigrationsDirectory);
    for (const entry of readdirSync(migrationsDirectory, { withFileTypes: true })) {
      if (entry.isDirectory() && entry.name <= hourlyTimingMigrationDirectory) {
        cpSync(join(migrationsDirectory, entry.name), join(oldMigrationsDirectory, entry.name), {
          recursive: true,
        });
      }
    }
    const databaseUrl = `file:./data/local/${basename(upgradeTestDirectory)}/upgrade.db`;
    upgradeConnection = openDatabase(databaseUrl);
    migrate(upgradeConnection.db, { migrationsFolder: oldMigrationsDirectory });
    insertWeatherGraph(upgradeConnection);
    upgradeConnection.sqlite.exec(
      "UPDATE weather_product_valid_times " +
        "SET required_inputs_last_modified_at_utc = '2026-08-20T03:30:00Z' WHERE id = 10",
    );
    upgradeConnection.sqlite.exec(`
      PRAGMA foreign_keys = OFF;
      INSERT INTO weather_product_valid_times (id, product_run_id, valid_at_utc)
      VALUES (999, -1, '2026-08-20T13:00:00Z');
      PRAGMA foreign_keys = ON;
    `);
    expect(() => {
      runMigrations(databaseUrl);
    }).toThrow("Weather schema migration requires an existing valid foreign-key graph.");
    expect(
      upgradeConnection.sqlite
        .prepare("SELECT name FROM pragma_table_info('weather_product_runs') WHERE name = ?")
        .get("available_at_utc"),
    ).toEqual({ name: "available_at_utc" });
    upgradeConnection.sqlite.exec("DELETE FROM weather_product_valid_times WHERE id = 999");
    upgradeConnection.close();
    upgradeConnection = undefined;
    runMigrations(databaseUrl);
    upgradeConnection = openDatabase(databaseUrl);
    expect(
      upgradeConnection.sqlite
        .prepare(
          "SELECT required_inputs_last_modified_at_utc AS timing " +
            "FROM weather_product_valid_times WHERE id = 10",
        )
        .get(),
    ).toEqual({ timing: "2026-08-20T03:30:00Z" });
    expect(
      upgradeConnection.sqlite
        .prepare("PRAGMA table_info(weather_product_runs)")
        .all()
        .some((column) => column.name === "available_at_utc"),
    ).toBe(false);
    expect(upgradeConnection.sqlite.prepare("PRAGMA foreign_keys").get()).toEqual({
      foreign_keys: 1,
    });
    expect(upgradeConnection.sqlite.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
    expect(
      upgradeConnection.sqlite.prepare("SELECT count(*) AS count FROM weather_point_samples").get(),
    ).toEqual({ count: 1 });
    runMigrations(databaseUrl);
  });

  it("renames the populated flight ingestion table without losing rows or foreign keys", () => {
    mkdirSync(dataLocalDirectory, { recursive: true });
    upgradeTestDirectory = mkdtempSync(join(dataLocalDirectory, "t018-upgrade-test-"));
    const oldMigrationsDirectory = join(upgradeTestDirectory, "old-migrations");
    mkdirSync(oldMigrationsDirectory);

    for (const entry of readdirSync(migrationsDirectory, { withFileTypes: true })) {
      if (entry.isDirectory() && entry.name < weatherMigrationDirectory) {
        cpSync(join(migrationsDirectory, entry.name), join(oldMigrationsDirectory, entry.name), {
          recursive: true,
        });
      }
    }

    const databaseUrl = `file:./data/local/${basename(upgradeTestDirectory)}/upgrade.db`;
    upgradeConnection = openDatabase(databaseUrl);
    migrate(upgradeConnection.db, { migrationsFolder: oldMigrationsDirectory });
    upgradeConnection.sqlite.exec(`
      INSERT INTO source_site_mappings (
        id, source_id, site_id, key_type, key_value, status
      ) VALUES (500, 1, 1, 'source_takeoff_id', 'upgrade-takeoff', 'provisional');

      INSERT INTO ingestion_runs (
        id, run_key, source_id, ingestion_method, status, source_url,
        permission_basis, permission_reference, model_training_allowed,
        operational_use_allowed, raw_manifest_path, raw_manifest_sha256,
        pipeline_version, started_at_utc, completed_at_utc,
        records_seen, records_accepted
      ) VALUES (
        500, '55555555-5555-4555-8555-555555555555', 1, 'manual_export', 'succeeded',
        'https://www.xcontest.org/world/en/flights/', 'written_permission',
        'upgrade test permission', 1, 0,
        'data/raw/xccontest/upgrade-test/manifest.json',
        '5555555555555555555555555555555555555555555555555555555555555555',
        'xccontest-collector/2|xccontest-parser/2|xccontest-validation/2|xccontest-persistence/1',
        '2026-08-20T10:00:00Z', '2026-08-20T10:01:00Z', 1, 1
      );

      INSERT INTO flight_records (
        id, source_id, source_flight_id, source_flight_url, source_site_mapping_id,
        takeoff_at_utc, scored_distance_km, route_type, validation_level,
        validation_notes, validated_at_utc, created_by_ingestion_run_id,
        last_validated_by_ingestion_run_id, created_at_utc, updated_at_utc
      ) VALUES (
        500, 1, 'upgrade-flight', 'https://example.test/upgrade-flight', 500,
        '2026-08-19T10:00:00Z', 150, 'free_flight', 'metadata', 'upgrade test',
        '2026-08-20T10:00:00Z', 500, 500,
        '2026-08-20T10:00:00Z', '2026-08-20T10:00:00Z'
      );
    `);
    upgradeConnection.close();
    upgradeConnection = undefined;

    runMigrations(databaseUrl);
    upgradeConnection = openDatabase(databaseUrl);

    expect(
      upgradeConnection.sqlite
        .prepare("SELECT run_key FROM flight_ingestion_runs WHERE id = 500")
        .get(),
    ).toEqual({ run_key: "55555555-5555-4555-8555-555555555555" });
    expect(
      upgradeConnection.sqlite
        .prepare(
          `SELECT created_by_ingestion_run_id, last_validated_by_ingestion_run_id
           FROM flight_records WHERE id = 500`,
        )
        .get(),
    ).toEqual({
      created_by_ingestion_run_id: 500,
      last_validated_by_ingestion_run_id: 500,
    });
    expect(upgradeConnection.sqlite.prepare("PRAGMA foreign_key_check").all()).toEqual([]);
  });

  it("refuses the lossy weather refactor when legacy runtime weather rows exist", () => {
    mkdirSync(dataLocalDirectory, { recursive: true });
    upgradeTestDirectory = mkdtempSync(join(dataLocalDirectory, "t018-weather-guard-test-"));
    const oldMigrationsDirectory = join(upgradeTestDirectory, "old-migrations");
    mkdirSync(oldMigrationsDirectory);

    for (const entry of readdirSync(migrationsDirectory, { withFileTypes: true })) {
      if (entry.isDirectory() && entry.name < dailyWeatherMigrationDirectory) {
        cpSync(join(migrationsDirectory, entry.name), join(oldMigrationsDirectory, entry.name), {
          recursive: true,
        });
      }
    }

    const databaseUrl = `file:./data/local/${basename(upgradeTestDirectory)}/upgrade.db`;
    upgradeConnection = openDatabase(databaseUrl);
    migrate(upgradeConnection.db, { migrationsFolder: oldMigrationsDirectory });
    upgradeConnection.sqlite.exec(`
      INSERT INTO weather_sources (
        id, code, provider_name, dataset_name, source_kind, base_url, is_active
      ) VALUES (
        10, 'guard_source', 'Guard provider', 'Guard dataset', 'forecast',
        'https://example.test/weather', 1
      );

      INSERT INTO weather_ingestion_runs (
        id, run_key, source_id, ingestion_method, request_purpose, status,
        source_url, permission_basis, permission_reference, raw_manifest_path,
        raw_manifest_sha256, pipeline_version, started_at_utc
      ) VALUES (
        10, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 10, 'official_api',
        'historical_forecast', 'running', 'https://example.test/weather',
        'test', 'test', 'data/raw/weather/guard/manifest.json',
        'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        'weather-collector/1', '2026-08-20T00:00:00Z'
      );
    `);
    upgradeConnection.close();
    upgradeConnection = undefined;

    expect(() => {
      runMigrations(databaseUrl);
    }).toThrow();
  });

  it("refuses to overwrite drifted sampling coordinates with Copernicus elevations", () => {
    mkdirSync(dataLocalDirectory, { recursive: true });
    upgradeTestDirectory = mkdtempSync(join(dataLocalDirectory, "t018-dem-guard-test-"));
    const oldMigrationsDirectory = join(upgradeTestDirectory, "old-migrations");
    mkdirSync(oldMigrationsDirectory);

    for (const entry of readdirSync(migrationsDirectory, { withFileTypes: true })) {
      if (entry.isDirectory() && entry.name < copernicusElevationMigrationDirectory) {
        cpSync(join(migrationsDirectory, entry.name), join(oldMigrationsDirectory, entry.name), {
          recursive: true,
        });
      }
    }

    const databaseUrl = `file:./data/local/${basename(upgradeTestDirectory)}/guard.db`;
    upgradeConnection = openDatabase(databaseUrl);
    migrate(upgradeConnection.db, { migrationsFolder: oldMigrationsDirectory });
    upgradeConnection.sqlite.exec(
      "UPDATE weather_site_sampling_configs SET latitude_deg = 43.7 WHERE site_id = 7",
    );
    upgradeConnection.close();
    upgradeConnection = undefined;

    expect(() => {
      runMigrations(databaseUrl);
    }).toThrow();
  });
});
