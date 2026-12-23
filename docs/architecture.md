# Architecture

## Component boundaries

```text
Flight, weather and sounding sources
                  |
                  v
Python batch workflows (services/ml) --> Local evidence and model artifacts
                  |
                  v
SQLite (packages/database owns schema and migrations)
                  ^
                  |
Express API (apps/api) <---- versioned JSON ---- React dashboard (apps/web)
                  |
             packages/contracts
```

`packages/contracts` owns the Zod runtime schemas and inferred TypeScript
types for the HTTP boundary. SQLite records and versioned artifacts form the
language-neutral boundary between Node and Python.

## Web dashboard

The React app owns site/date selection, navigation, presentation and
accessible loading and error states. The dashboard loads sites and the
selected site's five-day forecast preview, then makes one deduplicated
summary request for the overview and comparison cards. The detail route
loads one exact site/date and shows its inputs, ranked explanations and
hourly cloudbase chart. The alert routes show watchlist history and the
original forecast evidence for each event. Forecast pages reuse cached
responses until manual reload. The alert bell refreshes its unread list
when opened. The browser reads forecasts through the API. See the
[web README](../apps/web/README.md).

## Express API

Express validates requests and responses with the shared Zod contracts.
Pino correlates structured logs with `X-Request-Id`. HTTP errors use
`application/problem+json`. Feature modules group controllers, services
and repositories. `bootstrap.ts` wires the data sources, `main.ts` owns
process startup, and `server.ts` manages the listener and graceful shutdown.

The default SQLite repositories read the active site catalog and select
one operational GFS 06Z publication per site and requested Sofia date.
Cycle wins first, followed by publication time and IDs. The detail reader
pins that prediction and reads its input and result evidence in one
transaction. An unpublished exact detail returns `FORECAST_NOT_FOUND`.
Summaries retain a missing item per unpublished site/date, and the five-day
preview distinguishes an unpublished date from a published date with missing
P100. Mock repositories serve synthetic forecasts and watchlist examples
through the same contracts. See the [API routes](../apps/api/README.md#endpoints)
and the [forecast selection decision](decisions.md#dec-072---read-published-sqlite-forecasts-on-the-home-dashboard).

## Python data and ML pipeline

Python runs batch workflows for permitted flight, weather and sounding
collection, feature building, training, backtesting and forecast publication.
Local source policies record operator assertions about source use. Production
permissions depend on the applicable source terms and any required provider
grants. [Source permissions before release](limitations.md#source-permissions-before-release).

- **XCContest.** Source artifacts and manifests support offline parsing.
  Normalized candidates pass validation, site mapping and duplicate
  reconciliation before accepted flights are persisted. Captures retain
  100+ km coverage and separate all-distance activity evidence. Saturation
  or unresolved mapping keeps label coverage incomplete.
- **GFS.** Weather processing collects or reuses the required forecast hours,
  parses and samples the grids, validates the evidence, and persists hourly
  facts and daily features. Weather runs keep the checked registry and policy
  evidence. ERA5 is a separate reanalysis source family with a deferred CDS
  adapter. [ERA5 decision](decisions.md#dec-053---defer-era5-collection-until-model-evaluation-demonstrates-a-need)
- **IGRA soundings.** Sounding ingestion produces versioned artifacts.
  The training join uses the retained GFS weather features. IGRA serves
  separate observation and validation work. [Sounding decision](decisions.md#dec-054---keep-igra-soundings-artifact-first-and-outside-the-training-join)
- **Training and evaluation.** The offline flight-label audit distinguishes
  positive, negative and unknown site-days for each inclusive XC threshold.
  A negative requires accepted activity and mature evidence of complete
  threshold coverage and mapping. Joined features, frozen cohorts, trained
  XC bundles and independent-season backtests are versioned local artifacts.
  [Label decision](decisions.md#dec-056---build-nested-xc-labels-from-confirmed-flights-and-explicit-activity-evidence)
- **Publication.** `forecast-publish` prepares eligible GFS horizons, scores
  XC probabilities, cloudbase and overdevelopment risk, then commits the
  outputs and evidence to SQLite by horizon. The watchlist runs after the
  forecast jobs. [Publication workflow](../services/ml/README.md#publish-and-retain-operational-forecasts-t-025)

## Storage

Drizzle and the committed migrations in `packages/database` own schema and
reference data. Node opens SQLite through the database workspace. Python
operates on the migrated database with the standard SQLite adapter.

- Numeric site IDs link storage records. Public slugs are the HTTP lookup
  keys. The migrations seed the map catalog and independent weather sampling
  coordinates with reviewed Copernicus elevations. Dobrich's weather
  coordinate is the Kardam centroid. [Seeded reference data](../packages/database/README.md#seeded-reference-data)
- Flight and weather executions use separate ingestion tables. Weather
  product valid times store verified source readiness per hour. A horizon's
  readiness is the latest required hourly GRIB or index timestamp.
- Hourly weather samples and normalized children retain measurements keyed
  to the matching product cycle. Daily snapshots link to their exact hourly
  input samples from the same ingestion run and footprint. Per-field
  provenance preserves native meaning and quality.
- Forecast publications link the exact weather run and model versions with
  their site predictions, cloudbase hours, metric details, ranked drivers
  and input links. Watchlist evaluations reference those predictions.
- Raw and interim evidence is stored as files and verified through manifests
  and hashes. Joined training records and full model columns also stay in
  the artifact store. See the [database schema overview](../packages/database/README.md#schema).

## Forecast record principles

Forecasts preserve the site and Sofia target date, issue and publication
times, source and model versions, units, confidence and available drivers.
The public statuses are `mock`, `manual`, `baseline`, `real` and `missing`.
Missing metrics carry null values and confidence with an explicit reason.
The dashboard uses published baselines as planning support.

- Operational publication considers GFS 06Z at D+1 through D+3. Source
  readiness for the current issue closes at 16:00 Sofia. The delivery
  target is 20:00 Sofia. An earlier eligible issue can cover the same
  target date when the latest issue has a gap.
- XC probabilities represent 100+, 200+ and 300+ km thresholds on an
  inclusive scale. Forecast cards use percentages. Watchlist probabilities
  use values from 0 to 1.
- The hourly cloudbase model reports cumulus, blue, other cloud, indeterminate
  or missing. Estimated and conditional cloudbase heights preserve MSL,
  model AGL and signed site AGL references. The 10:00–20:00 Sofia summary
  prefers the maximum estimated cumulus base, then the maximum eligible
  conditional LCL. Blue hours carry a regime and no numeric height.
  [Cloudbase decision](decisions.md#dec-058---evaluate-a-gfs-model-sounding-cloudbase-baseline-with-a-blue-day-state)
- The overdevelopment baseline scores published weather inputs with a
  versioned policy, critical high-risk overrides and readable reasons.
  Risk levels and confidence provide evidence for planning decisions.

## Owner watchlist

The Python evaluator reads committed predictions for the current Sofia issue,
applies a versioned policy for 100+ and 200+ km thresholds, and records
evaluation events and notifications transactionally. Acknowledgment is
independent of evaluation activity. The read-only preview replays transitions
over an issue-date range.

On loopback the API reads watchlist history through its read-only connection.
A separate writer updates the acknowledgment flag on one notification.
The bell lists active unread notifications and the watchlist includes inactive
events. Each evaluation links to the original forecast, independent of later
publication or alert activity. [Watchlist decision](decisions.md#dec-080---start-alerts-with-an-owner-only-dashboard-watchlist-and-provisional-thresholds)
