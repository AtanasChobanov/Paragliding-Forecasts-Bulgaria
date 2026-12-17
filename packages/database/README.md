# Database workspace

`@paragliding-forecasts/database` is the sole owner of SQLite schema
declarations, Drizzle migration history, and the Node-side connection boundary.
It owns both the validated-flight foundation and the T-018 source-neutral
weather persistence contract. Python may write rows through a non-migrating
adapter, but it never owns DDL.

The default database is `data/local/paragliding.db`, configured as
`DATABASE_URL=file:./data/local/paragliding.db`. The connection accepts only a
relative `file:` URL that resolves below the repository `data/` directory and
enables `PRAGMA foreign_keys = ON` for every Node connection.

## Commands

Run these from the repository root:

```powershell
npm.cmd run db:generate --workspace @paragliding-forecasts/database -- --name <lower_snake_case_name>
npm.cmd run db:check --workspace @paragliding-forecasts/database
npm.cmd run db:migrate --workspace @paragliding-forecasts/database
npm.cmd run test --workspace @paragliding-forecasts/database
```

`db:generate` creates Drizzle migration files. Review SQL and its metadata
before `db:migrate`; never use `drizzle-kit push`. The migrator applies only the
committed files in `drizzle/`, so a second run records no duplicate work.

The migrations use SQLite `STRICT` tables. Drizzle Kit does not yet declare
that table option in the TypeScript schema, so every reviewed generated
migration receives only the minimum explicit `STRICT` amendment before review.

The T-028 `create_alert_watchlist` migration adds two empty tables to the
forecast schema and preserves existing publications. `alert_evaluations` links
each 100 or 200 km event to its exact prediction and policy version. `alerts`
stores one `daily_watchlist` notification per evaluation. New evaluations are
active and new notifications are unread. Both timestamps use UTC to the second
(`YYYY-MM-DDTHH:MM:SSZ`); foreign keys protect the forecast and evaluation
records referenced by the watchlist. Apply the migration with `db:migrate`
before enabling the alert writer.

The first T-020 hourly-source-timing migration adds nullable
`weather_product_valid_times.required_inputs_last_modified_at_utc`. GFS stores
the maximum verified GRIB/`.idx` Last-Modified time for one valid hour; a
job's source-ready proxy is derived from its selected hours. After the owner's
one-off repair, a second forward-only migration removes the obsolete
`weather_product_runs.available_at_utc` column. This rebuilds the product table
while preserving its IDs and the per-hour timing rows. The migration entrypoint
temporarily disables foreign-key enforcement outside Drizzle's transaction as
SQLite requires for a populated parent-table rebuild, checks the rebuilt graph
inside that transaction, and restores enforcement afterward. Take a fresh
SQLite backup after the repair and before running `db:migrate` on the owner DB.
Migration triggers reject point samples whose run and valid time belong to
different products, and daily inputs whose run or point footprint differs
from their snapshot. These trigger invariants also apply to updates of
referenced identity fields; the Drizzle schema alone cannot express them.

## Current schema boundary

The flight path uses `flight_sources`, `sites`, `source_site_mappings`,
`flight_ingestion_runs`, and `flight_records`. T-018 renames the former
`ingestion_runs` table without rebuilding it, preserving existing rows and
foreign keys. Its legacy internal constraint and index names intentionally stay
unchanged because renaming those objects would require an unsafe, unnecessary
SQLite table rebuild.

The weather path uses fourteen normalized tables:

- source and execution identity: `weather_sources`, `weather_ingestion_runs`,
  and `weather_product_runs`;
- approved site/grid sampling: `weather_site_sampling_configs`,
  `weather_grids`, `weather_grid_points`, `weather_sampling_footprints`, and
  `weather_sampling_footprint_nodes`;
- canonical and repeated measurements: `weather_samples`,
  `weather_profile_levels`, `weather_convection_measurements`, and
  `weather_interval_measurements`;
- derived ML-ready values and per-field audit meaning:
  `weather_feature_snapshots` and `weather_field_provenance`.

Raw/interim artifacts remain files under `data/raw` and `data/interim`; the
run's manifest path and SHA-256 are the database pointer. There is deliberately
no `weather_artifacts` table. Field quality such as `real`, `derived`, or
`missing` is stored per field in `weather_field_provenance`, not once for a
multi-field record.

`weather_sources` is the approved persistent source registry and validator allow-list.
`20260826120000_seed_approved_weather_sources` seeds the active GFS
`noaa_gfs_0p25_aws_grib2` and ERA5 `copernicus_era5` rows with their public
base URLs. It does not make the database a transport configuration store:
source adapters retain their reviewed pinned endpoint and source-specific auth,
path, rate-limit, and request construction. S06 snapshots and hashes the exact
registry row that authorized a validation run.
The foundation migration contains schema only. Reviewed follow-up data
migrations provision exactly one `weather_site_sampling_configs` row for every
canonical site. Six use their canonical site coordinates; Dobrich uses the
accepted Kardam weather coordinate `43.746321, 28.074025`. Ingestion never
auto-creates or recommends these rows: a missing/incomplete row fails sampling
preflight.

`20260824184712_set_copernicus_site_elevations` pins the seven reviewed
Copernicus DEM GLO-30 bilinear EGM2008 orthometric elevations. Its guard requires
the exact coordinate/reference pre-state and aborts instead of overwriting
drifted configuration. A repeatable live fetch is a review aid; it does not
update the database. Grids and sampling footprints remain run/model-derived and
are persisted later by T-018/S08.

`20260824183235_add_provider_pbl_agl` adds the missing direct provider boundary-
layer AGL field to `weather_samples`, distinct from the versioned derived PBL
field on `weather_feature_snapshots`.
