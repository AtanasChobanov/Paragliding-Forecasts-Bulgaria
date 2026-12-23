# Database workspace

`@paragliding-forecasts/database` is the sole owner of SQLite schema
declarations, Drizzle migration history, and the Node-side connection boundary.
It owns flight, weather, forecast and alert persistence. Python uses the
migrated schema through a non-migrating adapter.

The default database is `data/local/paragliding.db`, configured as
`DATABASE_URL=file:./data/local/paragliding.db`. The connection accepts only a
relative `file:` URL that resolves below the repository `data/` directory and
enables `PRAGMA foreign_keys = ON` for every Node connection.

## Apply migrations

After `npm ci` and local [configuration](../../README.md#local-configuration),
run from the repository root:

```bash
npm run db:migrate --workspace @paragliding-forecasts/database
```

Use `npm.cmd` in PowerShell. The migrator uses `DATABASE_URL` from the process
environment, then the root `.env`, then the default path. It creates the SQLite
file and its parent directory as needed and applies pending migrations from
`drizzle/`. Rerunning it on an up-to-date database leaves the migration
history as it was. Node's built-in `node:sqlite` supplies the SQLite engine.

## Schema maintenance commands

Use these when working on the database workspace.

```powershell
npm.cmd run db:generate --workspace @paragliding-forecasts/database -- --name <lower_snake_case_name>
npm.cmd run db:check --workspace @paragliding-forecasts/database
npm.cmd run test --workspace @paragliding-forecasts/database
```

`db:generate` creates Drizzle migration files for a schema change.
Review the generated SQL and metadata before applying the migration.
`db:check` checks the Drizzle migration metadata. Follow the
[migration review workflow](../../CONTRIBUTING.md#database-migrations)
when committing a schema change.

The migrations use SQLite `STRICT` tables. Drizzle Kit does not yet declare
that table option in the TypeScript schema, so every reviewed generated
migration receives only the minimum explicit `STRICT` amendment before review.

## Seeded reference data

A fresh migration seeds seven active sites, their weather sampling
configuration, and the source registry entries. Each
`weather_site_sampling_configs` row has a sampling coordinate and a reviewed
Copernicus DEM GLO-30 elevation in metres MSL. The
[`set_copernicus_site_elevations` migration](drizzle/20260824184712_set_copernicus_site_elevations/migration.sql)
sets `reference_elevation_msl_m` and `elevation_reference` with the EGM2008
orthometric bilinear reference. Dobrich uses the Kardam weather sampling
coordinate while the site catalog keeps its map coordinate. GFS jobs load
these configurations during sampling preflight.

The source registry includes NOAA GFS and Copernicus ERA5. Live weather
acquisition uses GFS. The registry describes source identity and eligibility,
while source adapters define transport and local usage policies supply the
permission evidence.

## Schema

| Area | Tables and responsibilities |
| --- | --- |
| Flights | `sites`, `flight_sources`, `source_site_mappings`, `source_site_exclusions`, `flight_ingestion_runs`, and `flight_records` track canonical sites, source review decisions and accepted flights. |
| Weather identity | `weather_sources`, `weather_ingestion_runs`, `weather_product_runs`, and `weather_product_valid_times` record provenance, product versions and per-hour readiness. |
| Spatial sampling | `weather_site_sampling_configs`, `weather_grids`, `weather_grid_points`, `weather_sampling_footprints`, and `weather_sampling_footprint_nodes` identify each approved sampling location and footprint. |
| Weather facts | `weather_point_samples` and its profile, convection and interval children keep canonical hourly measurements. |
| Weather features | `weather_daily_feature_snapshots`, `weather_daily_feature_snapshot_inputs`, `weather_daily_feature_profile_layers`, and `weather_field_provenance` retain derived features and the exact hourly evidence and field quality. |
| Published forecasts | `prediction_runs`, `predictions`, `prediction_cloudbase_hours`, `prediction_metric_details`, `prediction_drivers`, and `prediction_driver_inputs` retain the selected model outputs and their evidence. |
| Watchlist | `alert_evaluations` links threshold events to their exact prediction. `alerts` stores the channel notification and acknowledgment state. |

Weather and flight artifacts remain under `data/raw/` and `data/interim/`.
Ingestion records retain the corresponding evidence identity. Forecast and
alert tables start empty and are populated by the publication workflow.
See [schema.ts](src/schema.ts) for the table declarations and
[Architecture](../../docs/architecture.md#storage) for the data flow.
