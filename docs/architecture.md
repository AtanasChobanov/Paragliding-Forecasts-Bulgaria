# Architecture

## Goals

- Deliver a useful local dashboard early, even while forecast values are mock
  or baseline data.
- Keep product-facing code in TypeScript where practical.
- Isolate Python to data and ML workloads that benefit from its ecosystem.
- Preserve provenance, units, confidence, quality, and data status end to end.
- Start with inspectable local components and defer distributed infrastructure.

## Component boundaries

```text
Browser
  |
  v
React dashboard (apps/web)
  |
  | versioned JSON contracts
  v
Express API (apps/api) ------> SQLite / local forecast store
  ^                                      ^
  |                                      |
  | documented records/files             | derived features and predictions
  |                                      |
Python data + ML pipeline (services/ml) -+
  ^
  |
Flight, weather, reanalysis, and sounding sources
```

`packages/contracts` owns browser-facing runtime schemas and inferred
TypeScript types. It does not force Python to consume TypeScript. The
Python/Node boundary stays language-neutral through documented storage schemas
or serialized records.

## Web dashboard

The dashboard owns presentation and user interaction only. It selects a site
and date, calls the API, and renders forecast values with their status,
confidence, units, provenance, loading state, and error state. It does not read
SQLite or calculate prediction probabilities.

The home route loads the site catalog and the selected site's five-day preview
before picking an available date. One deduplicated multi-site summary request
supplies the overview and comparison cards. The page caches these results
until manual reload. The detail route owns the single-site/date request in
both SQLite and mock modes. It presents exact inputs/explanations in bounded scrolling lists and plots published hourly
cloudbase regimes without a map or browser-side model calculation. The detail plot
uses Recharts for responsive SVG axes, lines and areas, loaded on demand. The
web app retains the domain-specific regime band, native hour controls and scrolling
information overlay; chart dependencies do not cross the browser boundary.

## Express API

The API is the browser-facing boundary. It validates requests and responses,
reads repository records, and maps them to stable public contracts. Transport
concerns remain separate from domain/service and repository logic so tests can
run without binding ports or depending on live sources.

T-002 adopts a feature-oriented modular structure. Each feature keeps its
controller, service, repository port, and current adapter together; shared HTTP
middleware, startup configuration, and observability remain cross-cutting
folders. `bootstrap.ts` wires the configured repositories and constructs
the app. `main.ts` owns startup and data-source lifetime. `server.ts` owns TCP
startup and graceful closure.

This is dependency injection without a container. A container should be added
only if measured composition complexity, scoped lifetimes, or multiple runtime
bindings justify it.

The HTTP boundary uses strict Zod schemas from `packages/contracts`, Pino for
structured/redacted logs and request correlation, and
`application/problem+json` for globally handled errors. The default data
source opens the migrated SQLite file read-only through the database workspace.
The site catalog uses active `sites` rows. Dashboard forecasts select whole
publications by site and exact Sofia target date, ranking GFS cycle first and
publication time and IDs second. Metric metadata and cloudbase maxima come
from the winning prediction.

Batched summaries retain one missing item per unpublished site/date. The
fixed Sofia-calendar preview distinguishes a missing publication from a
missing P100. The detailed lookup pins the same winning prediction, then reads
its weather inputs, metric explanations and eleven cloudbase hours in one read transaction.
Missing exact dates return `FORECAST_NOT_FOUND`; missing metrics remain valid. See
[DEC-072](decisions.md#dec-072---read-published-sqlite-forecasts-on-the-home-dashboard)
and [DEC-073](decisions.md#dec-073---read-published-details-and-exact-weather-evidence-in-one-viewport).

## Python data and ML pipeline

The initial Python component is a batch workflow, not a public microservice. It
collects permitted source data, generates features, trains transparent
baselines, backtests results, and writes versioned predictions. An HTTP service
should be introduced only if a measured runtime requirement justifies it.

## Storage

SQLite remains the MVP direction because it is local, inspectable, and easy to
back up. Repository interfaces in the API prevent storage details from leaking
into HTTP handlers.

T-012 established the first Drizzle-owned persistence foundation under
`packages/database`; T-018/S01 extends that same boundary for weather data.
Drizzle/Drizzle Kit remain the sole owners of schema DDL and migration history.
The API imports schema types through repository adapters and Python uses only a
non-migrating, language-neutral SQLite boundary.

Flight and weather ingestion executions are deliberately separate. The former
`ingestion_runs` table is renamed to `flight_ingestion_runs`; weather collectors
write `weather_ingestion_runs`, whose request purpose, source method, permission
evidence, manifest hash, pipeline versions, lifecycle, and counters have
weather-specific meaning. Existing flight rows and foreign keys survive the
rename; legacy internal constraint/index names are retained to avoid an
unnecessary SQLite table rebuild.

The source-neutral weather schema is a hybrid relational design:

- `weather_sources` and `weather_product_runs` identify the provider dataset and
  exact native GFS cycle or ERA5 coverage product. No semantic `model_version`
  is fabricated when those sources do not publish one; source dataset,
  `source_product_key`, timestamps, manifest, and pipeline versions provide the
  reproducible identity. GFS source readiness is specific to the required
  forecast-hour files, so `weather_product_valid_times` stores their verified
  Last-Modified maximum for each valid hour. A job's ready proxy is the maximum
  over its selected valid hours, not an attribute of the whole product cycle.
- `weather_site_sampling_configs`, grids, reusable grid points, versioned
  footprints, and footprint nodes preserve where and how a canonical site was
  sampled. One approved weather coordinate exists per site in T-018; Dobrich
  uses the accepted-flight Kardam centroid, while its `sites` coordinate remains
  the region/map centre.
- `weather_point_samples` holds one canonical point/valid-time record and its
  direct scalar surface fields. Its ingestion run owns the processed fact;
  its product valid time identifies the forecast hour. SQLite guards require
  both paths to reference the same product cycle. Pressure levels, repeated
  CAPE/CIN variants, and interval/statistic measurements stay in normalized
  child tables.
- `weather_daily_feature_snapshots` holds versioned derived ML-ready features.
  Its input links identify the exact hourly samples and must match the daily
  snapshot's ingestion run and point footprint.
  `weather_field_provenance` records source/native meaning and one explicit
  quality state for each stored field, including `real`, `derived`, `missing`,
  `sentinel_missing`, and `invalid_payload`.

The executable T-018 path currently collects GFS only. The schema, catalogue,
source registry, validation-policy family, and provenance contracts retain
future ERA5 compatibility, but no ERA5 CDS collector or end-to-end command is
implemented. DEC-053 defers that adapter to T-038 until joined-data or model
evaluation demonstrates a concrete need. A future ERA5 path remains a separate
`reanalysis` cohort and can never be a GFS fallback row or same-example
forecast substitute.

Raw and interim weather artifacts remain filesystem evidence. The database
stores the ingestion manifest path and SHA-256 rather than duplicating every
artifact in a `weather_artifacts` table. Sounding collection and artifact-first
storage remain T-019; relational sounding persistence is deferred until a
concrete indexed/API/model consumer exists. Flight/weather joins, training
cohorts, and ML execution remain T-020 or later, while GFS/IGRA observational
validation remains the separate T-039 boundary.

The physical SQLite schema is a language-neutral boundary. Python batch code
may read/write the migrated file through a non-migrating persistence adapter,
but must not create tables or run a second migration system. A T-013 run has
the following durable flow:

```text
permitted XCContest input/export
  -> immutable raw artifact
  -> source parser
  -> normalized/validated staging record
  -> site matching and duplicate decision
  -> SQLite flight_records transaction
```

Raw acquisition artifacts are not database rows and are not committed. They
enable repeatable parsing, auditability, and reprocessing without another
source request. Canonical accepted flight records are written to SQLite;
ambiguous or rejected candidates remain in ignored interim/quarantine outputs.

XCContest acquisition starts with one source-default parent-season capture, then
continues with two explicit purposes. The `threshold-100` phase
preserves the existing 100+ coverage strategy. The
`all-distance-activity` phase is part of T-020 and works internally through
source-offered season dates while the public command remains season-based. For
each activity scope, it captures source-default order before explicit distance,
pilot, points, and duration sorts, then uses exact glider classes when a daily
parent view is saturated. It retains observed 0..2000 km records for the seven
canonical locations. Only a positive-distance row may later prove activity.
First-page saturation and mapping gaps remain explicit artifact evidence and
may not be converted into false negative labels. Existing mapping review and
quarantine remain sufficient; no new exclusion table is required.

T-020 labels one `Europe/Sofia` site-day as positive, negative, or unknown for
each inclusive 100/200/300 km threshold. Positive means a confirmed accepted
threshold flight. Negative additionally requires accepted activity, mature and
complete threshold coverage, and terminal mapping evidence. No accepted flight
means unknown. Generated joined datasets remain ignored, deterministic JSONL
artifacts with a hashed manifest rather than new canonical database tables.

T-020 phase 2 is implemented by the offline `flight-label-audit` command under
`services/ml/src/paragliding_forecasts_ml/datasets/`. It reads migrated SQLite
and verifies raw/accepted/stage evidence without database writes or transport.
DEC-063 pins the two reviewed repaired 2022–2025 runs as mature coverage through
the packaged JSON audit policy; a local `--policy-file` can select another
reviewed snapshot set. Sites come from SQLite without a fixed name/count list.
It enumerates every date in the source seasons for those sites, emits an audit
and separate complete/unknown label vectors, and hashes inputs, policies,
provenance, and outputs in a deterministic manifest. It creates no schema or
public API. The weather cohort, acquisition plan, and actual join remain the
later T-020 phases.

The initial project-brief prediction fields map to the T-002 internal
`ForecastPrediction` domain model: numeric site identity/date, generation
timestamp, cloudbase, three XC probability bands, overdevelopment risk,
confidence, and top drivers. This model is neither an ORM/database row nor the
public HTTP DTO. A persisted schema must additionally define probability scale,
cloudbase MSL/AGL semantics, per-output missing/status behavior, provenance,
and source/model version before it can be considered compatible with the
public contract.

Site identity has two explicit forms. A positive integer is the internal ID and
future persistence relationship key; a unique lowercase slug is the public API
lookup key. Slug changes must not require rewriting prediction, weather, or
alert relationships.

The Takt 1 site payload also includes provisional latitude/longitude values for
map placement and is explicitly ordered by numeric ID. It does not contain a
presentation-specific dashboard order. T-009 still owns final coordinate,
alias, and catchment-radius validation.

## Forecast record principles

Every displayed forecast must preserve:

- site and forecast date;
- generation timestamp and source/model version;
- cloudbase with explicit MSL/AGL unit semantics;
- 100+ km, 200+ km, and 300+ km outputs with an explicit probability scale;
- overdevelopment risk and its main drivers;
- confidence and top forecast drivers;
- one explicit data status: `mock`, `manual`, `baseline`, `real`, or `missing`.

Missing values are not zero. Mock or baseline values are not real observations.
Those distinctions must survive ingestion, storage, API serialization, and UI
rendering.

The MVP evening delivery deadline is 20:00 `Europe/Sofia`. DEC-066 pins the
first historical cohort to issue-date GFS 06Z, with source readiness by 16:00
Sofia and D+1, D+2 and D+3 horizons. Later cycles, reanalysis and observations
are not substitutes. A future morning refresh is a separate issue-time cohort.

The overdevelopment MVP is a configurable decision-tree plus smooth score with
critical `High` overrides, explicit missing-input behavior, policy version, and
user-facing reasons. It is an informational weather-risk assessment rather than
a safety guarantee.

The T-022 Python cloudbase baseline reads retained GFS compact grids and
read-only weather-run metadata. Its separate full model column keeps levels
above model ground, including those below a mountain launch that the existing
site sampler omits. It does not alter SQLite profiles, joined datasets or
training features. DEC-058 specifies a 100-hPa mixed-parcel LCL and MetPy CCL
formation diagnostics, with explicit uncalibrated thresholds and sensitivities.

The language-neutral batch distinguishes hourly `cumulus`, `blue`, `other_cloud`,
`indeterminate` and `missing`; only cumulus has an estimated numeric cloudbase.
Potential LCL, MSL/model AGL/signed site AGL, reasons, low confidence and coverage
remain separate. Daily summaries use the maximum estimated base within the
eleven-hour Sofia flying window, with partial-coverage warnings. A blue result
has no estimated cloudbase and does not estimate usable thermal height. No
cloud-top or glider-performance calculation is included. Content-addressed
JSON/JSONL retains inputs, policy, provenance and diagnostics. The owner-run
v1 and version 2 replays passed artifact and output-consistency review. Version 2 daily outputs
also retain a maximum conditional LCL over indeterminate hours only, with a
distinct `potential_base_available` summary when no estimated base exists.
Estimated bases take priority; blue hours never inflate the potential maximum.
Timed significant-cloud context does not assert cloud genus from sky coverage.
`coverage_complete` retains its classification meaning. The API/UI reads those
published hourly regimes and daily maxima from SQLite.
The full consumed model column remains artifact-only; older SQL profiles are
not substitutes. Python regimes are separate from the existing public
data-status enum described next.

The contract models these states from one canonical five-state Zod enum. Its
available-value subset is derived by excluding `missing` and is used only for
the discriminated-union branch that also requires a value and confidence. The
`missing` branch instead requires `null` value/confidence and an explicit
reason, preventing contradictory combinations at the HTTP boundary.

## Owner watchlist

After `forecast-publish` completes its scheduled work, the Python evaluator
reads the committed horizons for the current Sofia issue. It applies the
versioned alert policy using exact forecast chronology. A single SQLite
transaction records each threshold event and its watchlist notification.
The forecast graph keeps the event's source, probability and confidence
available for historical inspection. The owner-run preview uses a read-only
connection and replays the same transitions over an issue-date range.

The loopback Express API reads alert data through its read-only connection.
A separate write connection updates only the acknowledged flag for the
requested watchlist row. The browser checks provenance and dates through the
public contracts and renders the list, count and details. Forecast freshness
uses the forecast data and Sofia issue schedule independently of alert state.

## Deferred decisions

- Exact external forecast and historical archive providers
- Source-specific ingestion permissions and rate limits
- Final launch coordinates, aliases, and catchment radii
- Exact T-012 physical column types, constraints, indexes, and migration
  details within the accepted Takt 2 persistence scope
- Alert delivery channel
- Deployment or cloud infrastructure

These should be decided in the ticket that has enough evidence to own the
trade-off, not guessed during earlier work.
