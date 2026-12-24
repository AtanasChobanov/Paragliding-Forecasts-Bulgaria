# Data and ML service

The Python CLI collects and validates source evidence, builds datasets, fits
and evaluates the XC baseline, and publishes forecasts and alerts to SQLite.
The dashboard reads publications through the Express API.

## Workflows

| Goal | Start here |
| --- | --- |
| Refresh forecasts and the watchlist for the dashboard | [Publish and retain operational forecasts](#publish-and-retain-operational-forecasts) |
| Collect or update XCContest flights | [Refresh flight records](#refresh-flight-records) |
| Acquire historical GFS data, build the join and fit the XC model | [Build the XC dataset and model](#build-the-xc-dataset-and-model) |
| Evaluate the frozen model on the independent 2025 source season | [Run the independent XC backtest](#run-the-independent-xc-backtest) |
| Collect or reprocess NOAA sounding evidence | [Refresh IGRA soundings](#refresh-igra-soundings) |
| Recover or inspect one stage, or look up a flag | [Command reference](#command-reference) |

## Environment setup

Run commands from the repository root in PowerShell, bash or zsh. Install
[uv](https://docs.astral.sh/uv/getting-started/installation/) first.

```bash
uv sync --project services/ml --locked
uv run --project services/ml --locked python --version
uv run --project services/ml --locked python -m eccodes selfcheck
```

The interpreter should be Python 3.12.10 and ecCodes should report that the
system is ready. The frozen XC bundles also check the exact numerical
library versions. The locked ecCodes dependencies supply the native
library on supported platforms. For editor integration, select
`services/ml/.venv/bin/python` on macOS/Linux or
`services/ml/.venv/Scripts/python.exe` on Windows.

Follow the [root setup](../../README.md#quick-start) to configure and migrate
SQLite before running commands that use it. Use the same database for
ingestion, joined datasets and publication. See the [local source policy
checklist](../../data/README.md#local-source-policies) for GFS, XCContest and
the deferred ERA5 workflow. The separately supplied demo files contain
placeholder permission records. Use the applicable source terms, attribution
and pacing for live access, and obtain any required permission for the
intended use. Keep credentials, raw artifacts and private records in local
ignored files. [Source permissions before release](../../docs/limitations.md#source-permissions-before-release).

Commands below use the default `file:./data/local/paragliding.db`. For another
migrated path, use `--database-url` where supported or load the repository
`.env` with `uv run --project services/ml --locked --env-file .env COMMAND`.
Replace `YOUR_...` arguments with the exact IDs or paths from preceding
reports. A `run_key` is a UUID. Bundle IDs, including `model_id` and
`dataset_id`, are content hashes. Keep each command's JSON result to track
these dependencies.

## Publish and retain operational forecasts

<a id="publish-and-retain-operational-forecasts-t-025"></a>

1. Migrate the database and supply `data/local/gfs-usage-policy.json` with
   operational use allowed. Restore the intact compatible model directory
   `data/models/xc-probability/YOUR_MODEL_ID/` or
   [fit the model](#build-the-xc-dataset-and-model). The migrations supply
   the sites, weather sampling coordinates and Copernicus elevations.
2. Run the operational command. It collects or resumes GFS input, runs
   parse, spatial sampling, validation, feature building and persistence,
   scores XC, cloudbase and overdevelopment, and publishes to SQLite
   by horizon. The watchlist runs after the forecast jobs.

   ```bash
   uv run --project services/ml --locked forecast-publish --model-id YOUR_MODEL_ID --allow-live-network
   ```

3. Inspect the JSON `jobs` and `alerts`, then reload the dashboard. A
   complete issue publishes D+1 through D+3 with seven forecasts and 77
   cloudbase hours per horizon. Partial publication preserves finished
   horizons. Retry with the same model and scope to reuse checkpoints and
   publication IDs. An alert failure leaves the forecast rows available
   and returns exit code 1.

Run the automatic daily invocation at 13:00 Europe/Sofia. A morning run
can fill missing visible dates using yesterday's 06Z and exit before 13:00.
From 13:00 today's 06Z is checked immediately, then every 15 minutes until
16:00 for unfinished horizons. A start at or after 16:00 checks once. A
newer eligible horizon takes priority over an older queued one.

Each horizon needs eleven GFS hours from 10:00 to 20:00 Sofia, with the
required GRIB and index evidence available by 16:00 on the issue date.
The 20:00 publication and alert delivery target is tracked separately.
A missing current horizon remains missing unless a previous eligible
publication covers the same target date. The automatic schedule reports
timing against the actual delivery target.

Use [publication options](#forecast-publish) for a specific issue or
retained run, [alert preview](#evaluate-the-daily-watchlist) to test the
alert rules offline, and [operational retention](#forecast-prune) for the
separate prune command. The API can display already published rows with
the ML process stopped. Forecasts provide planning support and carry
baseline status and uncertainty.

## Refresh flight records

1. Migrate SQLite, restore the reviewed `data/local/xccontest-import-policy.json`
   and install Python's Chromium build on the collection machine.

   ```bash
   uv run --project services/ml --locked playwright install chromium
   ```

2. Collect the desired XCContest source season through the complete pipeline.
   Season 2025 spans October 2024 through September 2025. Repeat
   `--season` for several seasons. The browser uses the country scope from
   the migrated site catalog. The collector defaults to headless Chromium.
   Headless rendering can return an empty flight list even when the source
   has flights, so use `--headed` to show Chromium and inspect collection.

   ```bash
   uv run --project services/ml --locked xccontest-ingest fresh --season 2025 --policy-file data/local/xccontest-import-policy.json --headed
   ```

   After collection, `fresh` automatically parses the run, applies
   deterministic coordinate mappings and generates residual mapping
   proposals. It then validates the records and attempts persistence.
   The standalone `xccontest-site-mappings auto-apply` and `propose`
   commands perform those same focused stages when needed separately.

3. Read the report and note `run_key`. `succeeded` means the approved
   records were persisted. Inspect collection coverage and rejected or
   quarantined records before using the run for training labels.
   For `awaiting_mapping_review` or `awaiting_reconciliation_review`, follow
   [flight review and recovery](#flight-review-and-recovery), then resume
   from the same raw run without reopening the browser.

   ```bash
   uv run --project services/ml --locked xccontest-ingest resume --run-key YOUR_FLIGHT_RUN_KEY --policy-file data/local/xccontest-import-policy.json
   ```

If collection stopped before finalizing the raw manifest, first use
[`xccontest-collect resume`](#xccontest-collect) to finish the browser stage.
`xccontest-ingest resume` then runs the offline stages. For incorrect
rendered date evidence in an already finalized run, use
[`xccontest-repair`](#xccontest-repair) to build a separate repaired run.

The season scan captures the 100+ km threshold views separately from
all-distance activity. The activity stage considers the source-offered
dates between 15 February and 15 October. Coverage metadata keeps skipped
dates, first-page saturation and unresolved scopes visible.

## Build the XC dataset and model

Development uses source seasons 2022–2024 and the independent split uses
source season 2025. The commands below rebuild the approved lineage.
`flight-label-audit` pins reviewed, persisted XCContest snapshots, and
`weather-cohort` pins the label audit. Importing new flights leaves those
policy pins in place. To plan a different cohort, supply compatible, reviewed
audit/cohort policies. The current model preparation accepts only the
pinned corrected development dataset. Supporting a different training
dataset or holdout requires a corresponding versioned policy and study
contract. The current CLI supports refitting and comparing recipes on the
accepted study.

### 1. Audit flight labels and freeze the cohort

Restore the reviewed persisted flights along with their referenced raw
and validation artifacts, or reuse the intact published label audit.
After checking the input manifests, run:

```bash
uv run --project services/ml --locked flight-label-audit
uv run --project services/ml --locked weather-cohort --audit-id YOUR_AUDIT_ID
```

Copy `audit_id` from the first report and `plan_id` from the second. The
audit emits positive, negative and unknown labels for inclusive 100/200/300 km
thresholds. A negative requires verified activity and complete mature
coverage. Unobserved activity and incomplete mapping leave absence unknown.
The cohort freezes the known site-days and the issue-date GFS 06Z requests
for each target's D+1, D+2 and D+3 horizons.

### 2. Acquire the historical weather

Use the GFS policy, migrated database and a storage budget for both raw
selected ranges and compact stages. First resolve metadata for the chosen
split. Repeat with the same options until `finalized: true`.

```bash
uv run --project services/ml --locked weather-backfill resolve --cohort-plan-id YOUR_PLAN_ID --split development --allow-metadata-network
```

`resolve` uses metadata and index requests. It freezes request plans and
selected bytes and marks jobs `ready`, `missing_weather` or `late_source`
against the 16:00 Sofia source cutoff. Preserve the reported
`acquisition_id`. Missing or late jobs remain excluded from the join.

Next create and run one capacity-bounded batch at a time:

```bash
uv run --project services/ml --locked weather-backfill batch-create --acquisition-id YOUR_ACQUISITION_ID --max-target-dates 25 --max-new-gib 100 --minimum-free-gib 80
uv run --project services/ml --locked weather-backfill batch-run --batch-id YOUR_BATCH_ID --max-jobs 15 --max-workers 2 --minimum-free-gib 80 --allow-live-network
```

Copy the returned `batch_id` and repeat `batch-run` with it until all jobs
are persisted. `--max-jobs` limits newly completed jobs per invocation and
download workers overlap while offline processing and SQLite writes remain
serial. On interruption, repeat the same batch command. A completed SQLite
run is verified and skipped. A failed job stops new admissions. Inspect
[`batch-status`](#weather-backfill) before retrying and keep completed raw
checkpoints for unfinished work. Every new batch uses the same acquisition
ID. Stop creating batches when `batch-create` reports `complete: true`.

Use `planned_selected_bytes` and the free-space checks to plan storage.
Batch creation allows 64 MiB per selected run plus 2 GiB scratch. Concurrent
downloads reserve scratch per active or waiting job above the frozen
free-space reserve, so disk space can limit worker admission.
For a fully persisted batch, [archive to a separate mounted volume and
verify the cold copy](#weather-artifacts) before local payload eviction.
Keep the SQLite rows, metadata and compact artifacts with the acquisition.
This bulk workflow handles the whole weather chain for each ready job.

### 3. Join and verify the feature dataset

```bash
uv run --project services/ml --locked weather-join --acquisition-id YOUR_ACQUISITION_ID
uv run --project services/ml --locked weather-join --verify-dataset-id YOUR_DATASET_ID
```

Use the join's `dataset_id` for verification. A development bundle under
`data/processed/joined-weather/` includes `training_examples.jsonl`,
`excluded_examples.jsonl` and `manifest.json`. Every included example has
one site, Sofia target date, horizon, label, and exact weather/provenance
links. The independent split uses `backtest_2025_examples.jsonl`.
Verification uses retained artifacts and makes no live requests.

The pinned development study requires the corrected v4 bundle. If
rebuilding it from the pinned v3 parent, run the narrowly scoped offline
thermal correction and verify the result:

```bash
uv run --project services/ml --locked weather-join-correct build --parent-dataset-id YOUR_PARENT_DATASET_ID --expected-candidates 20
uv run --project services/ml --locked weather-join-correct verify --correction-id YOUR_CORRECTION_ID
```

The correction uses persisted hourly flux, surface and profile evidence.
It publishes a separate joined dataset and correction artifact. Use the
corrected `dataset_id` reported by the build for training. If rebuilding
the acquisition on a different policy or with different source evidence
changes the dataset ID, restore the approved pinned bundle or use a
separately reviewed study contract before fitting.

### 4. Prepare, select and fit

Run each command with the IDs printed by the preceding results. If the
corrected bundle is already available, begin here.

```bash
uv run --project services/ml --locked xc-probability prepare --dataset-id 5e88d13ff67e201ce8b0f23ed2d517d5af188e6185cd1496cab8798316bf7394
uv run --project services/ml --locked xc-probability train-trials --study-id YOUR_STUDY_ID --fold 2023 --experiment-version 2
uv run --project services/ml --locked xc-probability train-trials --study-id YOUR_STUDY_ID --fold 2024 --experiment-version 2
uv run --project services/ml --locked xc-probability select --study-id YOUR_STUDY_ID --trial-id YOUR_TRIAL_2023_ID --trial-id YOUR_TRIAL_2024_ID
uv run --project services/ml --locked xc-probability train-final --study-id YOUR_STUDY_ID --selection-id YOUR_SELECTION_ID
```

The study freezes feature fields, rows, chronological folds and weights.
Trial selection minimizes mean weighted Brier across 100+/200+, D+1–D+3
and both folds. The folds use development seasons only and group all sites
and horizons for a target date. Fit weights account for cohort sampling and
share a site-day's weight across three horizons. The final model refits
the selected L2 logistic stages on eligible development rows. P200 is
P100 multiplied by the fitted conditional conversion Q200. P300 multiplies
P200 by the pooled empirical 300+ conversion among 200+ positives.
Fitting and selection use development data. The calibration tables are
diagnostic.

The final report's `model_id` selects
`data/models/xc-probability/<model-id>/`. Retain the referenced study and
bundle lineage for verification and replay. Use the model with
[`forecast-publish`](#publish-and-retain-operational-forecasts) for dashboard
updates, or with [retained-input predictors](#retained-input-predictors) to
inspect metrics offline.

## Run the independent XC backtest

Restore the verified joined 2025 backtest dataset, approved frozen XC model
and referenced processed lineage. To acquire the holdout weather, follow
the historical acquisition and join steps above with `--split backtest`.
The evaluator accepts the pinned dataset/model pair. If source evidence
changes the rebuilt IDs, use the approved retained bundles.

```bash
uv run --project services/ml --locked xc-probability backtest --dataset-id ff9331b62c23495519c6406948176c90389180f220740bef6cb728fbae9505cf --model-id 5c469fdfebd87261f2070af6d0479cfbe8177d29982fc858cea27af1687e3cbc
uv run --project services/ml --locked xc-probability verify-backtest --backtest-id YOUR_BACKTEST_ID
```

The content-addressed bundle under
`data/processed/xc-probability/backtest/<backtest-id>/` contains label-free
inputs, predictions, separate evaluation rows, metrics and a Bulgarian
`report.md`. Brier is the primary probability score. The report compares
against a development-frequency baseline and includes coverage, calibration
diagnostics and paired date-bootstrap intervals where supported. Replay
revalidates the input lineage and result bytes from retained bundles.
It needs neither SQLite nor raw GRIB. Keep the 2025 results independent of
model tuning or alert-threshold selection. See the [backtest verification
report](../../docs/T-026-backtest-verification.md) for cohort and results.

## Refresh IGRA soundings

1. Inventory the selected dates for the configured Sofia station. Inventory
   performs metadata HEAD requests and reports the total required cap.

   ```bash
   uv run --project services/ml --locked igra-ingest inventory --station-id BUM00015614 --date 2025-08-02 --date 2025-08-11 --archive period-of-record --allow-live-network
   ```

2. Review `minimum_required_mib` and the remote objects. Use an approved
   cap large enough for the returned objects, or choose another viable
   scope. `fresh` enforces the cap before downloading payloads.

   ```bash
   uv run --project services/ml --locked igra-ingest fresh --station-id BUM00015614 --date 2025-08-02 --date 2025-08-11 --archive period-of-record --maximum-total-mib 80 --allow-live-network
   ```

3. Check `accepted_soundings`, `quarantined_soundings`, `missing_evidence`
   and `validated_manifest`. Resume or verify the local stages using the
   reported run key.

   ```bash
   uv run --project services/ml --locked igra-ingest resume --run-key YOUR_SOUNDING_RUN_KEY
   ```

The workflow stores immutable raw snapshots in `data/raw/soundings/` and
normalized/validated evidence in `data/interim/soundings/`. Dates and
nominal hours are UTC. The artifacts serve observational validation
separately from SQLite publication and XC training. Use
[`igra-ingest reprocess`](#igra-ingest) to apply the current producer to
retained ZIPs in a new offline run.

## Working with retained evidence

Raw manifests inventory source requests or rendered views and their hashes.
Interim stages retain per-stage manifests and append-only effective state.
Processed datasets, models and predictor packages are content-addressed.
Keep the exact prerequisite artifacts together. A weather run UUID alone
cannot restore evicted GRIB ranges. Full replay needs retained or restored
raw payloads, while eligible compact audits and prediction reads use the
persisted SQLite graph and stage evidence.

### Flight review and recovery

Automatic mapping requires valid coordinates inside one same-country
catchment. Outside-all-catchment evidence is recorded as a rejection.
Missing coordinates, overlaps, country mismatch and conflicts with approved
mappings require review. Resolve mapping review before reconciliation.

For mapping review, use `data/interim/xccontest/<run-key>/site-mapping-v4/`.
Copy `mapping-proposals.jsonl` to the sibling `mapping-decisions.jsonl`;
keep `mapping-proposals.jsonl` and `proposal-report.json` unchanged. JSONL
is **not a JSON array**: each line is one complete JSON object, without commas
between lines. Add review fields to each copied object; do not change its
`proposal_id`, `source`, `key_type`, `key_value`, or point coordinates.
Keep the other generated evidence for context. Each included line must have a
valid decision; remove a line from the decisions copy if it is not yet reviewed.
A partial review can still leave the pipeline waiting for review.

#### Mapping decision fields

| Field | Meaning and values |
| --- | --- |
| `proposal_id` | Generated proposal identity. Keep it exactly as provided; it binds a decision to this run's proposal. |
| `source` | Keep `xccontest`. |
| `key_type` | Keep one of `source_site_token`, `source_takeoff_id`, `source_point`, or `normalized_name`. These identify, respectively, the opaque XCContest site token, source takeoff ID, exact point, or normalized launch name. |
| `key_value` | Keep the exact generated string for token, takeoff ID or normalized name; for `source_point` keep `null`. A normalized name uses Unicode NFKC, case folding and collapsed whitespace, without transliteration. Do not decode or alter tokens. |
| `point_latitude_deg`, `point_longitude_deg` | Preserve both generated values, including `null`. A point key uses the exact decimal-degree latitude and longitude from the proposal, rounded by the producer to six decimal places. They are identity evidence, not fields to replace with the canonical site's center. |
| `decision` | Add `approved`, `provisional`, or `rejected` as described below. |
| `site_slug` | Required for `approved` and `provisional`: an existing site slug, one of `sofia-vitosha-kominite`, `zlatitsa`, `sopot`, `nevsha`, `shumen`, `pastrina`, `dobrich-region`. Not required for `rejected`. |
| `verification_reference` | Required nonempty string for `approved`. Describe independently checked evidence so another reviewer can repeat it: URL or source, coordinates, comparison and reviewer/date as appropriate. The code does not verify the truth of this text. It is not stored for provisional or rejected decisions. |
| `verified_at_utc` | Optional for `approved`; use a canonical UTC timestamp such as `2026-08-10T14:30:00Z`. If omitted, application time is used. It is not stored for provisional or rejected decisions. |
| `source_display_name` | Optional display label for an approved or provisional mapping, for example `Nevsha`. It does not replace the matching key. The generated `source_display_names` array is proposal evidence, not this field. |
| `notes` | Optional text explaining the reasoning, uncertainty or rejection. For a persisted stable-key rejection it is stored with the exclusion; for a point/name rejection retain it in the local decisions file. |

Generated fields such as `candidate_count`, `catchment_suggestions`,
`recommendation`, `review_reasons`, `sample_source_flight_ids`, and `seasons`
provide context; they do not themselves approve a mapping. The apply operation
uses the fields above; adding arbitrary fields such as `reviewed_by` does not
make them persisted review metadata. Put reviewer identity in the reference or
notes. Never include private pilot information in documentation or commits.

#### How to check the evidence

1. Inspect the proposal's source name, sample flight IDs, seasons, suggestions
   and any conflict reasons. A suggestion is a lead, not proof.
2. For a **token**, open the corresponding XCContest launch/hotspot URL from
   the source evidence, with the exact `filter[site]` token. Inspect the launch
   and its position on the map. For a **takeoff ID**, use the corresponding
   XCContest source record or launch detail, confirm that the ID identifies
   that location, and inspect its position. Record the actual URL or other
   reproducible evidence used; do not construct an unsupported ID URL by guess.
3. For a **point**, look up the proposal's latitude and longitude on the
   XCContest interactive map or flight search. XCContest's `filter[point]`
   example below orders coordinates as **longitude, latitude**, while the
   JSON fields are latitude, longitude. For a **name-only** proposal, search
   for that launch online, identify its position on a reliable map and record
   the source. A common or ambiguous name alone is insufficient proof.
4. Compare the location with the configured site centers and catchment radii
   in the migrated `sites` table, including country and any conflicting mapping.
   The initial launch-area radius is 5 km; Dobrich region is 30 km. Use the
   actual database values, which may change. Approve only when the evidence
   supports the destination and resolves ambiguity; if uncertain, use
   `provisional` or leave the line unreviewed. A matching name alone does not
   establish that a point falls inside a catchment.

The following are **individual JSONL lines**, shown separately for readability.
The token and point examples are adapted from the local review for run
`f1032827-a98d-4c01-969e-e67b4885f90d`; their original evidence references
included the reviewer and date. The other examples are illustrative, with
placeholder proposal IDs and evidence: replace them with actual proposal values
and sources after review. Examples omit generated context fields; in practice
keep them in the copied lines.

**Approve a token:** the reviewer checked the linked XCContest hotspot for
Nevsha and identified the corresponding configured location.

```jsonl
{"proposal_id":"1d73ed5fb90d85a7bd764059b68546e5039c6aa9f40b78aba2efdf0f8df00bba","source":"xccontest","key_type":"source_site_token","key_value":"MTAxMw.LUlDZz7VFQNV","point_latitude_deg":null,"point_longitude_deg":null,"decision":"approved","site_slug":"nevsha","source_display_name":"Nevsha","verification_reference":"xccontest-launch-detail:https://www.xcontest.org/2025/world/en/hotspots?detail#filter[date]=2025-08-16@filter[site]=MTAxMw.LUlDZz7VFQNV; reviewed-by:AC; reviewed-on:2026-08-10"}
```

**Approve a point:** the original review searched XCContest at longitude
24.74823, latitude 42.69663. Its proposal suggested Sopot at 1.044 km
within the configured 5 km radius.

```jsonl
{"proposal_id":"f628b20fd209a516444c0c6a1618ee1d871daed921a4e42c828d6fe6d550ee60","source":"xccontest","key_type":"source_point","key_value":null,"point_latitude_deg":42.69663,"point_longitude_deg":24.74823,"decision":"approved","site_slug":"sopot","verification_reference":"manual-coordinate-check:https://www.xcontest.org/2025/world/en/flights-search/?filter[point]=24.74823%2042.69663&list[sort]=pts&list[dir]=down&filter[radius]=500; reviewed-by:AC; reviewed-on:2026-08-10"}
```

**Approve a takeoff ID:** hypothetical format after checking the actual source
record and location. The ID is an opaque string, not a site slug.

```jsonl
{"proposal_id":"YOUR_PROPOSAL_ID","source":"xccontest","key_type":"source_takeoff_id","key_value":"YOUR_EXACT_TAKEOFF_ID","point_latitude_deg":null,"point_longitude_deg":null,"decision":"approved","site_slug":"sopot","verification_reference":"YOUR_CHECKED_SOURCE_URL; takeoff ID and coordinates checked against Sopot catchment; reviewed-by:YOUR_NAME","verified_at_utc":"2026-08-10T14:30:00Z"}
```

**Approve a normalized name:** hypothetical format after locating the specific
launch and checking the catchment. Preserve the generated normalized key;
record the actual map URL and coordinates in the reference.

```jsonl
{"proposal_id":"YOUR_PROPOSAL_ID","source":"xccontest","key_type":"normalized_name","key_value":"sopot","point_latitude_deg":null,"point_longitude_deg":null,"decision":"approved","site_slug":"sopot","verification_reference":"YOUR_CHECKED_MAP_URL; launch coordinates YOUR_LAT,YOUR_LON checked against Sopot catchment; reviewed-by:YOUR_NAME","verified_at_utc":"2026-08-10T14:30:00Z"}
```

**Provisional:** use when a destination is plausible but not verified. It
stores a hypothesis in `source_site_mappings`; it is not an approved match,
and a flight with only this mapping remains quarantined for review. It can
also participate in conflict detection. To promote it later, review the same
key for the same site, change the decision to `approved`, add a verification
reference and apply again. A provisional mapping is not a rejection.

```jsonl
{"proposal_id":"YOUR_PROPOSAL_ID","source":"xccontest","key_type":"source_site_token","key_value":"YOUR_EXACT_TOKEN","point_latitude_deg":null,"point_longitude_deg":null,"decision":"provisional","site_slug":"sopot","notes":"Possible Sopot launch; position still needs independent verification"}
```

**Reject:** retain the original evidence and proposal ID, set `decision` to
`rejected`, and explain the checked evidence in `notes`; no site slug is
needed. This example uses a real token rejection from another local run; its
note is illustrative and must be replaced with the actual review evidence.

```jsonl
{"proposal_id":"10699cd5e51e56e14d292e48c401b1f8da1bd20bba14a51a16291cfa074902aa","source":"xccontest","key_type":"source_site_token","key_value":"NDE4Nw.T_J95aOxk41_","point_latitude_deg":null,"point_longitude_deg":null,"decision":"rejected","notes":"YOUR_CHECKED_SOURCE_URL; describe why this launch is outside the configured catchments; reviewed-by:YOUR_NAME; reviewed-on:2026-08-10"}
```

Applying a rejection tied to the unchanged sibling proposal persists an active
`source_site_exclusions` row **only for `source_site_token` and
`source_takeoff_id`**. On a later run, an exact matching stable key is normally
excluded from new proposals and its flights remain quarantined as a known
exclusion. New conflicting evidence, including an active positive mapping or
coordinates inside or overlapping a catchment, triggers review instead of
silently suppressing it. Rejections by `source_point` or `normalized_name`
are not persisted as reusable exclusions and can reappear in a later run;
the current run still recognizes a rejection tied to its proposal. The apply
report distinguishes `exclusions_inserted`, `exclusions_unchanged` and
`rejected_not_persisted`. An active exclusion conflicts with approval or
provisional mapping for the same stable key; resolve the evidence and use the
explicit exclusion-retirement command before a justified positive mapping.
See [`xccontest-site-mappings`](#xccontest-site-mappings) for that command.

`xccontest-ingest resume` automatically applies the reviewed sibling file
atomically, revalidates against the updated mapping snapshot, then attempts
reconciliation and persistence. Use the same run key and policy as in the
command above. A separate `xccontest-site-mappings apply` invocation is
available for focused mapping work. If unresolved actionable mappings remain,
the pipeline pauses again with `awaiting_mapping_review`. A conflicting
flight may instead require reconciliation review.

The explicit `--persist-approved-only` mode allows
persistence of the approved subset despite actionable quarantines. Resolve
the remaining mapping evidence before treating the run as complete coverage.

For reconciliation review, use `reconciliation.proposals_path` and
`decisions_path` from the pause report. Copy the full proposal JSONL to the
decisions path, preserving its proposal ID, schema version, run key, source
identity, validation/accepted hashes and existing/incoming fingerprints.
Add a `decision` of `keep_existing` or `accept_incoming`,
`verification_reference`, `reviewed_by`, `reviewed_at_utc`
(`YYYY-MM-DDTHH:MM:SSZ`) and `notes` to every row. Then run the same
offline resume. A changed comparison generates a new plan. Identical
replays are no-ops, and conflicts pause before writing any flight rows
for the reviewed batch.

### Weather evidence and retention

Operational and historical acquisitions retain the exact GFS cycle, selected
valid hours and Last-Modified timestamps, including the latest timestamp of
each hourly GRIB/index pair. Sampled facts and snapshots keep their field
quality and provenance. The daily feature join verifies evidence for the
fixed eleven-hour Sofia window. Compact GFS normalization records small
negative reconstructed shortwave values from −0.20 to 0 W/m² as zero with
correction evidence. More negative values stop the job for investigation.

For historical batches, `weather-artifacts archive-batch` copies full raw
and interim evidence and checks hashes and SQLite. Use `evict-batch` only
after that verified copy. Both are bounded by `--max-runs`. A volume marker
protects the archive destination identity. Retain the verified cold copy
for `restore`. Routine operational retention instead uses
[`forecast-prune`](#forecast-prune), which removes eligible operational
GRIB payloads after their retention period and keeps compact receipts.

### Retained-input predictors

`xc-probability predict`, `cloudbase-predict` and `overdevelopment-predict`
write immutable bundles from exact eligible retained GFS UUIDs. Use them
for investigation or offline repeatability. Dashboard publication still goes
through `forecast-publish`.

- XC preserves units, per-field inputs, exact model identity, nested
  probabilities, model-reference contributions and pooled 300+ support.
- Cloudbase reads compact grids and persisted run metadata. It builds its
  model column above model ground, retaining levels below launch.
  It records estimated cumulus base, blue, other cloud, indeterminate and
  missing regimes. Conditional LCL on eligible indeterminate hours stays
  separate from estimated cumulus base. Daily maxima prefer estimated base
  and retain MSL, model AGL, signed site AGL and coverage.
- Overdevelopment scores an explicit versioned policy with critical high-risk
  overrides. Drivers preserve the reason, score contributions and linked
  input evidence. Missing required inputs remain visible as such.

For an already published predictor bundle, these optional Python checks
read the retained package locally. XC also verifies its saved model.
Overdevelopment replays the policy, and cloudbase verifies the hourly
links and daily aggregation.

```bash
uv run --project services/ml --locked python -c "from pathlib import Path; from paragliding_forecasts_ml.predictions.xc_probability.prediction import load_prediction; load_prediction(prediction_id='YOUR_XC_PREDICTION_ID', project_root=Path.cwd())"
uv run --project services/ml --locked python -c "from pathlib import Path; from paragliding_forecasts_ml.predictions.cloudbase.service import load_prediction; load_prediction('YOUR_CLOUDBASE_ARTIFACT_ID', project_root=Path.cwd())"
uv run --project services/ml --locked python -c "from pathlib import Path; from paragliding_forecasts_ml.predictions.overdevelopment.artifacts import load_prediction; load_prediction('YOUR_OD_PREDICTION_ID', project_root=Path.cwd())"
```

### Artifact and policy reference

| Boundary | Evidence to retain |
| --- | --- |
| XCContest raw run | `data/raw/xccontest/<run-key>/manifest.json` and every referenced rendered fragment. The parser verifies retained date evidence and fragment hashes. |
| XCContest stages | `data/interim/xccontest/<run-key>/parser-v3/` contains normalized records and parse rejections. `validation-v4/<mapping-snapshot-sha256>/` contains accepted records, site quarantine and the validation report. Keep mapping and reconciliation decisions beside the proposals they resolve. |
| GFS run | `data/raw/weather/<run-key>/request-plan.json`, the raw manifest and selected ranges/indexes. `data/interim/weather/<run-key>/` stage outputs and hash-linked `state/events/`. A newer stage can supersede an older effective stage while preserving both versions. |
| Label audit and cohort | `data/processed/flight-label-audits/<audit-id>/` contains `site_day_label_audit.jsonl`, known/unknown vectors, the summary and manifest. `data/processed/weather-cohorts/<plan-id>/` contains selected site-days and acquisition jobs. |
| Weather acquisition and batch | `data/processed/weather-acquisitions/<acquisition-id>/` tracks metadata plans and receipts. `data/processed/weather-batches/<batch-id>/` tracks frozen jobs and progress. |
| Joined dataset and study | The join retains included/excluded examples and their manifest. The compact XC study retains `study.json`, `rows.jsonl`, `weights.json` and `manifest.json`. |
| Model and predictors | The model bundle contains `model.json`, the policy, experiment settings when applicable and manifest. Predictor packages retain the exact inputs, predictions, policy and hashes. |
| IGRA | Keep the downloaded snapshot, the run's source snapshot reference and the parsed, normalized and validated manifests. Retain the ZIP snapshot for `reprocess`. |

For new label snapshots, the packaged
[flight audit policy](src/paragliding_forecasts_ml/datasets/resources/flight-label-audit-policy.json)
defines `coverage_runs` with run UUIDs, covered seasons and an explicit
`mature` flag. Choose one reviewed snapshot per selected season. A
non-mature run can preserve confirmed positives while leaving absence
unknown. Positive-distance accepted flight evidence supports activity.
The negative gate also verifies complete daily parent-view coverage,
parser evidence and terminal mapping. The audit keeps every site/day and
partitions complete label vectors separately from vectors with any unknown
label. The [cohort policy](src/paragliding_forecasts_ml/datasets/resources/weather-cohort-policy.json)
pins the accepted audit and its sampling and horizon rules.

The [atmospheric field catalogue](src/paragliding_forecasts_ml/ingestion/atmosphere/resources/weather-field-catalogue.json)
defines canonical field codes and units. Spatial sampling uses bilinear
weights and a 50 km physical-radius footprint. The point sample becomes
missing when a positive-weight node is absent. Interpolation works on wind
components before speed/direction are derived. Model terrain and the reviewed
site elevation remain separate. The feature builder selects exact field,
grain and dimension, preserves nulls and provenance, and requires complete
adjacent interval coverage for strict daily aggregations. The GFS reader keeps
per-hour source-ready timestamps so a partially ready issue can be traced
without substituting a later cycle.

Mapping rejections for stable `source_site_token` or `source_takeoff_id`
keys can create durable exclusions. Rejections of names or coordinate
points stay local to the review. New conflicting in-scope coordinate evidence
requires review again. Use `retire-exclusion` for a stale persisted exclusion.
Maintain the [collector, manifest and parser versions](src/paragliding_forecasts_ml/ingestion/xccontest/versions.py)
when changing their contracts. Keep source artifacts and their hashes
immutable and preserve supported reads of older versions.

### Inspect a published issue

Use a read-only SQLite connection and select the issue/model you published.
The counts below should be seven forecasts and 77 cloudbase hours for each
complete horizon.

```sql
SELECT r.target_local_date, p.id, p.xc_model_id, p.created_at_utc,
       COUNT(DISTINCT d.id) AS forecasts, COUNT(h.valid_at_utc) AS cloudbase_hours
FROM prediction_runs AS p
JOIN weather_ingestion_runs AS r ON r.id = p.weather_ingestion_run_id
JOIN weather_product_runs AS w ON w.id = r.product_run_id
JOIN predictions AS d ON d.prediction_run_id = p.id
JOIN prediction_cloudbase_hours AS h ON h.prediction_id = d.id
WHERE w.reference_at_utc = '2026-12-17T06:00:00Z'
GROUP BY p.id
ORDER BY r.target_local_date, p.id;
```

The [watchlist policy](src/paragliding_forecasts_ml/alerts/resources/alert-policy-v1.json)
activates at 40% for 100+ km and 15% for 200+ km. The withdrawal thresholds
are below 35% and below 12%, respectively. Significant changes are at least
10 and 5 percentage points. The `alerts` report records policy, available and
missing horizons, criterion counts, skips and timing against 20:00 Sofia.
Events and unread notifications are committed together for the current
Sofia issue.

### Verify the local environment

These checks use local fixtures.

```bash
uv run --project services/ml --locked pytest services/ml/tests -q
uv run --project services/ml --locked ruff check services/ml
uv run --project services/ml --locked ruff format --check services/ml
uv lock --project services/ml --check --offline
```

## Command reference

The reference includes the complete workflows above and the focused stage
commands used for diagnosis, repair and evidence replay. Each example is
a single shell line. Replace the `YOUR_...` values before running it.
Add `--help` after a command or subcommand to inspect its installed parser.
Options listed as switches take no value. Repeatable arguments use the
same flag once per value.

- [Publication and alerts](#publication-and-alert-maintenance)
- [Flight collection, repair and review](#flight-collection-repair-and-review)
- [Flight labels, historical GFS and datasets](#flight-labels-historical-gfs-and-datasets)
- [Weather stages, archive and site elevations](#weather-stages-archive-and-site-elevations)
- [XC study, models and predictor packages](#xc-study-models-and-predictor-packages)
- [Sounding acquisition and replay](#sounding-acquisition-and-replay)

Common flags shown in the individual command tables:

- `--project-root PATH` points to the repository data root. The default is
  the checkout detected by the command, or the working directory for IGRA.
- `--database-url FILE_URL` selects a migrated repository-relative
  `file:` path below `data/`. Fallback is the process `DATABASE_URL`
  then `file:./data/local/paragliding.db`. Most Python CLIs need an
  explicit uv `--env-file .env` to load root environment overrides.
- `--policy-file PATH` selects a local reviewed JSON policy for the command's
  purpose. XCContest import, flight-label audit, weather cohort and GFS
  usage policies are distinct formats.
- `--allow-live-network` explicitly allows the documented source calls.
  `--allow-metadata-network` on historical planning permits metadata/index
  requests. Keep acquisition and repair within the permission and limits
  of the selected source.

### Publication and alert maintenance

#### forecast-publish

Collect or resume eligible GFS weather, score all three predictor families, publish each
completed horizon, and evaluate current-issue watchlist events. With no scoped option, use
the daily Sofia schedule. The command keeps verified per-run range/weather/predictor
checkpoints under `data/local/forecast-publications/`. Progress goes to stderr and the JSON
summary to stdout. Exit 0 means the scope completed, 1 means partial or failed work, and 2
means invalid arguments.

```bash
uv run --project services/ml --locked forecast-publish --model-id YOUR_MODEL_ID --allow-live-network
uv run --project services/ml --locked forecast-publish --model-id YOUR_MODEL_ID --issue-date 2026-12-17
uv run --project services/ml --locked forecast-publish --model-id YOUR_MODEL_ID --run-key YOUR_WEATHER_RUN_KEY
```

Choose at most one of `--issue-date`, `--run-key`.

| Flag | Value and behavior |
| --- | --- |
| `--model-id` | Required. Content ID of an intact frozen XC model bundle. |
| `--issue-date` | `YYYY-MM-DD` Sofia issue date. Checks one 06Z cycle for D+1–D+3, with no scheduled polling. With no scope, use the automatic Sofia schedule. |
| `--run-key` | Repeatable. UUID of an exact eligible retained GFS 06Z run. Repeat with distinct UUIDs for multiple runs. Selects offline execution. |
| `--database-url` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |
| `--policy-file` | Reviewed weather usage-policy JSON for the source, normally `data/local/gfs-usage-policy.json` for GFS. |
| `--maximum-total-mib` | Default `2048`. Positive MiB limit on selected NOAA GRIB range bytes per horizon. |
| `--max-workers` | Default `5`. Positive shared limit across weather work, predictors and SQLite publication. |
| `--allow-live-network` | Switch. Enable the source requests used by this workflow. |


#### Evaluate the daily watchlist

<a id="alert-evaluate"></a>
<a id="evaluate-the-daily-watchlist-t-028"></a>

Replay the versioned alert policy on retained operational SQLite publications. Preview reads
up to two earlier issue dates for initial state and reports event counts, sample events,
unavailable horizons and late publication IDs. An evaluated issue may have zero events.
`no_data` is a valid result for a date without matching publications. Preview is read-only
and measures the policy on retained evidence. Exit 0 is a completed preview, 1 an execution
failure and 2 invalid arguments.

```bash
uv run --project services/ml --locked alert-evaluate --preview --model-id YOUR_MODEL_ID --from-issue-date 2026-12-14 --to-issue-date 2026-12-17
```

| Flag | Value and behavior |
| --- | --- |
| `--preview` | Required, switch. Run the read-only policy preview. |
| `--model-id` | Required. Content ID of an intact frozen XC model bundle. |
| `--from-issue-date` | Required. First Sofia issue date in `YYYY-MM-DD` (inclusive). |
| `--to-issue-date` | Required. Last Sofia issue date in `YYYY-MM-DD` (inclusive). Must be at or after the first date. |
| `--database-url` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |


#### forecast-prune

Remove managed operational GRIB payloads after a verified publication is at least 48 hours
old. Run as a separate offline daily job at 03:00 Sofia. It skips locked runs and historical
or cold-archive workflows. It validates artifacts before the first deletion, persists its
intent, and records a durable receipt. Rerun after interruption to complete that intent.
Inspect pruned and skipped runs, errors and bytes removed. Exit 1 means a check or delete
failed. Metadata, index files, compact intermediate evidence, predictor artifacts and SQLite
remain available.

```bash
uv run --project services/ml --locked forecast-prune
```

| Flag | Value and behavior |
| --- | --- |
| `--database-url` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |


### Flight collection, repair and review

#### xccontest-ingest

##### xccontest-ingest fresh

Collect source views, parse immutable artifacts, automatically apply deterministic mappings
and generate residual proposals, then validate and persist approved records. The browser
starts after policy and database preflight. Headless Chromium is the default and can return
an empty list even when flights exist. The recommended `--headed` mode lets the operator
inspect the source view. The result includes status and the raw run key.

```bash
uv run --project services/ml --locked xccontest-ingest fresh --season 2025 --policy-file data/local/xccontest-import-policy.json --headed
```

| Flag | Value and behavior |
| --- | --- |
| `--season YEAR` | Required, repeatable. XCContest source-season year (2000–2100 for browser collection). A season uses October through September. |
| `--policy-file PATH` | Required. Reviewed XCContest import policy, normally `data/local/xccontest-import-policy.json`. |
| `--database-url FILE_URL` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |
| `--headed` | Switch. Show Chromium instead of running it headlessly. |
| `--slow-mo-ms MILLISECONDS` | Default `0`. Nonnegative Playwright action slowdown in milliseconds for debugging. Source pacing is controlled separately. |
| `--source-delay-seconds SECONDS` | Default `30`. Seconds between source-changing operations. Minimum 3. Use the default 30 for ordinary collection. |
| `--acknowledge-rate-limit-risk` | Switch. Explicit acknowledgment required by the collector for a source delay below 30 seconds. Follow the reviewed source pacing. |
| `--timeout-seconds SECONDS` | Default `30`. Positive per-operation browser timeout in seconds. |
| `--max-views COUNT` | Default `2000`. Positive cap on rendered views for this run. |
| `--persist-approved-only` | Switch. Persist the approved subset despite actionable mapping quarantines. Remaining records can be reviewed and resumed later. |

##### xccontest-ingest resume

Start from a finalized raw run. Apply the sibling `mapping-decisions.jsonl` if present,
reuse valid stages, and finish validation, reconciliation and persistence offline. Exit 0
means succeeded. Exit 2
indicates a review pause or no accepted records. Read the status and evidence paths in the
report.

```bash
uv run --project services/ml --locked xccontest-ingest resume --run-key YOUR_FLIGHT_RUN_KEY --policy-file data/local/xccontest-import-policy.json
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key UUID` | Required. UUID of the retained source or stage run described above. |
| `--policy-file PATH` | Required. Reviewed XCContest import policy, normally `data/local/xccontest-import-policy.json`. |
| `--database-url FILE_URL` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |
| `--persist-approved-only` | Switch. Persist the approved subset despite actionable mapping quarantines. Remaining records can be reviewed and resumed later. |


#### xccontest-collect

Collect raw country-scoped rendered PG flight-list evidence through the source UI. Keep the
requested source season, 100+ km coverage, all-distance activity views and scope gaps in the
raw manifest. This isolates the raw collection stage. Use the full ingestion command for a
normal refresh.

```bash
uv run --project services/ml --locked xccontest-collect --season 2025
```

| Flag | Value and behavior |
| --- | --- |
| `--season YEAR` | Required, repeatable. XCContest source-season year (2000–2100 for browser collection). A season uses October through September. |
| `--database-url FILE_URL` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |
| `--headed` | Switch. Show Chromium instead of running it headlessly. |
| `--slow-mo-ms MILLISECONDS` | Default `0`. Nonnegative Playwright action slowdown in milliseconds for debugging. Source pacing is controlled separately. |
| `--source-delay-seconds SECONDS` | Default `30`. Seconds between source-changing operations. Minimum 3. Use the default 30 for ordinary collection. |
| `--acknowledge-rate-limit-risk` | Switch. Explicit acknowledgment required by the collector for a source delay below 30 seconds. Follow the reviewed source pacing. |
| `--timeout-seconds SECONDS` | Default `30`. Positive per-operation browser timeout in seconds. |
| `--max-views COUNT` | Default `2000`. Positive cap on rendered views for this run. |

##### xccontest-collect resume

Finish a run whose raw manifest was interrupted. Verify checkpointed view hashes and continue
browser collection using its recorded scope, pacing and limits.

```bash
uv run --project services/ml --locked xccontest-collect resume --run-key YOUR_FLIGHT_RUN_KEY
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key UUID` | Required. UUID of the retained source or stage run described above. |


#### xccontest-parse

Parse a finalized immutable raw flight run offline. Deduplicate observations of the same
source flight and write normalized staging JSONL and a parser report. Mapping, validation and
storage are later boundaries.

```bash
uv run --project services/ml --locked xccontest-parse --run-key YOUR_FLIGHT_RUN_KEY
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key UUID` | Required. UUID of the retained source or stage run described above. |


#### xccontest-repair

##### xccontest-repair audit

Audit a finalized raw run for inconsistent selected dates and retained HTML. Read the list of
affected scopes before deciding to recollect.

```bash
uv run --project services/ml --locked xccontest-repair audit --run-key YOUR_FLIGHT_RUN_KEY
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key` | Required. UUID of the retained source or stage run described above. |

##### xccontest-repair collect

Audit then recollect only inconsistent scopes through the source UI. It builds a separate raw
repair run and retains the original evidence. Run the normal offline import continuation
against the completed repair UUID.

```bash
uv run --project services/ml --locked xccontest-repair collect --run-key YOUR_FLIGHT_RUN_KEY --allow-live-network
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key` | Required. UUID of the retained source or stage run described above. |
| `--headed` | Switch. Show Chromium instead of running it headlessly. |
| `--timeout-seconds` | Default `90`. Positive per-operation browser timeout in seconds. |
| `--source-delay-seconds` | Default `30`. Source pacing in seconds for the repair collector. Use a value of at least 30. |
| `--max-views` | Default `100`. Positive cap on rendered views for this run. |
| `--allow-live-network` | Required, switch. Enable the source requests used by this workflow. |

##### xccontest-repair resume

Continue an interrupted raw repair run through the source UI with the recorded repair scope
and pacing. Use the repair run key from its collect/start result.

```bash
uv run --project services/ml --locked xccontest-repair resume --repair-run-key YOUR_REPAIR_RUN_KEY --allow-live-network
```

| Flag | Value and behavior |
| --- | --- |
| `--repair-run-key` | Required. UUID of the interrupted repair run. |
| `--allow-live-network` | Required, switch. Enable the source requests used by this workflow. |


#### xccontest-site-mappings

##### xccontest-site-mappings auto-apply

Apply deterministic unique-catchment coordinate matches and record audit-only automatic
rejections. The full `xccontest-ingest fresh` pipeline runs this stage automatically.
Writes decisions and a report under the run's versioned mapping directory.

```bash
uv run --project services/ml --locked xccontest-site-mappings auto-apply --run-key YOUR_FLIGHT_RUN_KEY
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key UUID` | Required. UUID of the retained source or stage run described above. |
| `--database-url DATABASE_URL` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |

##### xccontest-site-mappings propose

Write remaining evidence for human review after automatic mapping. The full
`xccontest-ingest fresh` pipeline generates these proposals automatically. Inspect the
proposal and its reported context before copying it into a decisions file.

```bash
uv run --project services/ml --locked xccontest-site-mappings propose --run-key YOUR_FLIGHT_RUN_KEY
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key UUID` | Required. UUID of the retained source or stage run described above. |
| `--database-url DATABASE_URL` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |

##### xccontest-site-mappings apply

Apply a human-reviewed mapping JSONL file in one transaction. See the review procedure and
fields above. Normal ingestion resume already applies the sibling file.

```bash
uv run --project services/ml --locked xccontest-site-mappings apply --review-file YOUR_MAPPING_DECISIONS_PATH
```

| Flag | Value and behavior |
| --- | --- |
| `--review-file PATH` | Required. Path to reviewed mapping-decision JSONL. |
| `--database-url DATABASE_URL` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |

##### xccontest-site-mappings retire-exclusion

Retire a reviewed stable-key exclusion in SQLite and keep its audit record. Use the active
exclusion ID and record the reason for retirement.

```bash
uv run --project services/ml --locked xccontest-site-mappings retire-exclusion --exclusion-id 42 --reason "Corrected source identity reviewed"
```

| Flag | Value and behavior |
| --- | --- |
| `--exclusion-id ID` | Required. Positive numeric ID of an active persisted exclusion. |
| `--reason TEXT` | Required. Nonempty review rationale for retirement. |
| `--database-url DATABASE_URL` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |


#### xccontest-validate

Validate parsed staging against the current approved mapping snapshot. Read
accepted/rejected/quarantine rows and the exact validation snapshot from the report.

```bash
uv run --project services/ml --locked xccontest-validate --run-key YOUR_FLIGHT_RUN_KEY
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key UUID` | Required. UUID of the retained source or stage run described above. |
| `--database-url DATABASE_URL` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |


#### xccontest-persist

Verify and import one validation snapshot transactionally using the same duplicate
reconciliation policy as the full pipeline. A conflicting identity returns the reconciliation
proposal paths for review.

```bash
uv run --project services/ml --locked xccontest-persist --run-key YOUR_FLIGHT_RUN_KEY --validation-snapshot YOUR_VALIDATION_SHA256 --policy-file data/local/xccontest-import-policy.json
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key UUID` | Required. UUID of the retained source or stage run described above. |
| `--validation-snapshot SHA256` | Required. Exact validation snapshot SHA-256 from the validation output. |
| `--policy-file PATH` | Required. Reviewed XCContest import policy, normally `data/local/xccontest-import-policy.json`. |
| `--database-url DATABASE_URL` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |


### Flight labels, historical GFS and datasets

#### flight-label-audit

Verify persisted reviewed flight snapshots and retained coverage evidence, then publish
deterministic site-day labels under `data/processed/flight-label-audits/`. The default policy
selects the reviewed 2022–2025 snapshots.

```bash
uv run --project services/ml --locked flight-label-audit
```

| Flag | Value and behavior |
| --- | --- |
| `--season` | Repeatable. Any source-season year present in the audit policy. Omit to audit all configured seasons. |
| `--database-url` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |
| `--policy-file` | Reviewed audit policy pinning persisted run and season snapshots. Defaults to the packaged flight-label audit policy. |
| `--output-directory` | Path below `data/processed/`. Use a new directory or the exact existing output. |


#### weather-cohort

Verify the pinned audit and select reproducible development and holdout site-days. Write the
three-horizon request plan, site-days and manifest under `data/processed/weather-cohorts/`.

```bash
uv run --project services/ml --locked weather-cohort --audit-id YOUR_AUDIT_ID
```

| Flag | Value and behavior |
| --- | --- |
| `--audit-id` | Content ID of the retained label audit. It must match the cohort policy. |
| `--policy-file` | Reviewed cohort policy with the compatible pinned audit ID. Defaults to the packaged weather-cohort policy. |
| `--output-directory` | Path below `data/processed/`. Use a new directory or the exact existing output. |


#### weather-backfill

##### weather-backfill resolve

Freeze 06Z metadata plans for the selected cohort split. Uses metadata and index calls with
checkpoints under `data/processed/weather-acquisitions/`. Repeat unchanged to continue. An
altered policy, split or cap can change the acquisition ID.

```bash
uv run --project services/ml --locked weather-backfill resolve --cohort-plan-id YOUR_PLAN_ID --split development --allow-metadata-network
```

| Flag | Value and behavior |
| --- | --- |
| `--cohort-plan-id` | Required. Content ID returned by `weather-cohort`. |
| `--split` | Required. `development` selects 2022–2024. `backtest` selects 2025. `all` resolves both for acquisition inspection. Joined datasets require an acquisition for one split. |
| `--max-new-jobs` | Default `75`. Positive limit on new metadata resolutions per invocation. |
| `--maximum-total-mib` | Default `2048`. Positive selected-byte cap in MiB per planned weather job. |
| `--allow-metadata-network` | Required, switch. Enable metadata and index requests without GRIB payload ranges. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |
| `--policy-file` | Reviewed weather usage-policy JSON for the source, normally `data/local/gfs-usage-policy.json` for GFS. |
| `--database-url` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |

##### weather-backfill resolution-status

Read metadata resolution progress and missing, late and ready job counts for the acquisition
without contacting NOAA.

```bash
uv run --project services/ml --locked weather-backfill resolution-status --acquisition-id YOUR_ACQUISITION_ID
```

| Flag | Value and behavior |
| --- | --- |
| `--acquisition-id` | Required. Content ID returned by `weather-backfill resolve`. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |

##### weather-backfill batch-create

Freeze the next disk-bounded batch of ready jobs, grouping ready horizons for each selected
target date. Reuses an incomplete batch. Returns `complete: true` when all ready jobs are
persisted. Reserves per-job overhead and scratch in addition to raw ranges. Run after
resolution is finalized.

```bash
uv run --project services/ml --locked weather-backfill batch-create --acquisition-id YOUR_ACQUISITION_ID --max-target-dates 50 --max-new-gib 200 --minimum-free-gib 20
```

| Flag | Value and behavior |
| --- | --- |
| `--acquisition-id` | Required. Content ID returned by `weather-backfill resolve`. |
| `--max-target-dates` | Default `25`. Positive cap on whole target dates admitted to a batch. |
| `--max-new-gib` | Default `100`. Batch capacity ceiling in GiB. Minimum 3. |
| `--minimum-free-gib` | Default `80`. Nonnegative free-space reserve in GiB. Batch admission uses the reserve recorded at batch creation. |
| `--database-url` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |

##### weather-backfill batch-run

Download or resume frozen ranges, then parse, validate, build features and persist. Uses one
writer per batch and serial offline processing even with parallel downloads. Completed jobs
are verified against SQLite, including after local GRIB cleanup. A failed job halts admission
while active downloads may finish. Inspect `executed_jobs` and `remaining`. Exit 2 indicates
a non-success job or invalid limits.

```bash
uv run --project services/ml --locked weather-backfill batch-run --batch-id YOUR_BATCH_ID --max-jobs 150 --max-workers 5 --minimum-free-gib 20 --allow-live-network
```

| Flag | Value and behavior |
| --- | --- |
| `--batch-id` | Required. Content ID returned by `weather-backfill batch-create`. |
| `--max-jobs` | Default `1`. Positive cap on newly completed jobs in this invocation. |
| `--max-workers` | Default `1`. Positive maximum of concurrent download workers. Offline processing and SQLite writes stay serial. |
| `--minimum-free-gib` | Default `80`. Nonnegative free-space reserve in GiB. Batch admission uses the reserve recorded at batch creation. |
| `--allow-live-network` | Required, switch. Enable the source requests used by this workflow. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |
| `--policy-file` | Reviewed weather usage-policy JSON for the source, normally `data/local/gfs-usage-policy.json` for GFS. |
| `--database-url` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |

##### weather-backfill batch-status

Show retained batch job checkpoints including persisted and offline-pending work.

```bash
uv run --project services/ml --locked weather-backfill batch-status --batch-id YOUR_BATCH_ID
```

| Flag | Value and behavior |
| --- | --- |
| `--batch-id` | Required. Content ID returned by `weather-backfill batch-create`. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |

##### weather-backfill batch-recover-lock

Release a stale batch writer lock and retain the recovery record. Confirm the writer stopped
and the lock is at least five minutes old, then repeat `batch-run`.

```bash
uv run --project services/ml --locked weather-backfill batch-recover-lock --batch-id YOUR_BATCH_ID --confirm-writer-stopped
```

| Flag | Value and behavior |
| --- | --- |
| `--batch-id` | Required. Content ID returned by `weather-backfill batch-create`. |
| `--confirm-writer-stopped` | Required, switch. Confirm the old writer has stopped before releasing a stale lock. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |

##### weather-backfill probe

Resolve one bounded technical sample of metadata and selected ranges. The 12Z path is useful
for source diagnostics and is outside the fixed 06Z join. The sample ID is used by the
bounded `run` and `resume-live` commands.

```bash
uv run --project services/ml --locked weather-backfill probe --cohort-plan-id YOUR_PLAN_ID --target-date YOUR_COHORT_TARGET_DATE --cycle 6 --max-jobs 25 --allow-metadata-network
```

| Flag | Value and behavior |
| --- | --- |
| `--cohort-plan-id` | Required. Content ID returned by `weather-cohort`. |
| `--target-date YYYY-MM-DD` | Repeatable. Sofia target date (`YYYY-MM-DD`) from the cohort plan. Repeat to request several, or omit for the default bounded sample. |
| `--cycle` | Required. `6` requests 06Z, the cycle used by the join. `12` requests 12Z for technical comparison. |
| `--max-jobs` | Default `15`. Positive cap on jobs admitted to the sample. |
| `--maximum-total-mib` | Default `2048`. Positive selected-byte cap in MiB per planned weather job. |
| `--maximum-sample-gib` | Default `25`. Positive total selected-byte cap in GiB for the technical sample. |
| `--allow-metadata-network` | Required, switch. Enable metadata and index requests without GRIB payload ranges. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |
| `--policy-file` | Reviewed weather usage-policy JSON for the source, normally `data/local/gfs-usage-policy.json` for GFS. |
| `--database-url` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |

##### weather-backfill run

Fetch and process a bounded probed sample through SQLite. Reuses completed sample checkpoints.

```bash
uv run --project services/ml --locked weather-backfill run --sample-id YOUR_SAMPLE_ID --max-jobs 25 --allow-live-network
```

| Flag | Value and behavior |
| --- | --- |
| `--sample-id` | Required. Technical sample ID returned by `weather-backfill probe`. |
| `--max-jobs` | Default `1`. Positive cap on newly completed jobs in this invocation. |
| `--minimum-free-gib` | Default `20`. Nonnegative free-space reserve in GiB. Batch admission uses the reserve recorded at batch creation. |
| `--allow-live-network` | Required, switch. Enable the source requests used by this workflow. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |
| `--policy-file` | Reviewed weather usage-policy JSON for the source, normally `data/local/gfs-usage-policy.json` for GFS. |
| `--database-url` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |

##### weather-backfill resume-live

Continue a previously probed technical sample from its verified progress and request missing
ranges when needed.

```bash
uv run --project services/ml --locked weather-backfill resume-live --sample-id YOUR_SAMPLE_ID --max-jobs 25 --allow-live-network
```

| Flag | Value and behavior |
| --- | --- |
| `--sample-id` | Required. Technical sample ID returned by `weather-backfill probe`. |
| `--max-jobs` | Default `1`. Positive cap on newly completed jobs in this invocation. |
| `--minimum-free-gib` | Default `20`. Nonnegative free-space reserve in GiB. Batch admission uses the reserve recorded at batch creation. |
| `--allow-live-network` | Required, switch. Enable the source requests used by this workflow. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |
| `--policy-file` | Reviewed weather usage-policy JSON for the source, normally `data/local/gfs-usage-policy.json` for GFS. |
| `--database-url` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |

##### weather-backfill status

Inspect local checkpoints for a technical sample.

```bash
uv run --project services/ml --locked weather-backfill status --sample-id YOUR_SAMPLE_ID
```

| Flag | Value and behavior |
| --- | --- |
| `--sample-id` | Required. Technical sample ID returned by `weather-backfill probe`. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |

##### weather-backfill recover-lock

Release a stale technical sample writer lock once the writer has stopped and the lock is at
least five minutes old.

```bash
uv run --project services/ml --locked weather-backfill recover-lock --sample-id YOUR_SAMPLE_ID --confirm-writer-stopped
```

| Flag | Value and behavior |
| --- | --- |
| `--sample-id` | Required. Technical sample ID returned by `weather-backfill probe`. |
| `--confirm-writer-stopped` | Required, switch. Confirm the old writer has stopped before releasing a stale lock. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |


#### weather-join

Build an immutable development or independent joined dataset from a finalized acquisition and
matching persisted weather. Verify mode re-reads the bundle and its retained metadata and
checks IDs, hashes, expected site/date/horizon coverage, labels, units and feature provenance
without SQLite writes or network requests.

```bash
uv run --project services/ml --locked weather-join --acquisition-id YOUR_ACQUISITION_ID
uv run --project services/ml --locked weather-join --verify-dataset-id YOUR_DATASET_ID
```

Choose exactly one of `--acquisition-id`, `--verify-dataset-id`.

| Flag | Value and behavior |
| --- | --- |
| `--acquisition-id` | Content ID returned by `weather-backfill resolve`. |
| `--verify-dataset-id` | Joined dataset ID to verify offline. |
| `--database-url` | Migrated SQLite URL for building the join. Artifact verification uses retained files. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |


#### weather-join-correct

##### weather-join-correct build

Recompute four thermal features in supported v3 joined evidence using persisted hourly
inputs. Publish a new v4 dataset and a correction artifact with exact old and new values and
quality. Repeating unchanged inputs reuses the result.

```bash
uv run --project services/ml --locked weather-join-correct build --parent-dataset-id YOUR_PARENT_DATASET_ID --expected-candidates 20
```

| Flag | Value and behavior |
| --- | --- |
| `--parent-dataset-id` | Required. Supported v3 development joined-dataset ID. |
| `--database-url` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |
| `--expected-candidates` | Exact number of candidate rows expected before correction. Omit to use the normal candidate checks without a specified count. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |

##### weather-join-correct verify

Verify the correction artifact, recalculation and associated joined datasets from retained
files.

```bash
uv run --project services/ml --locked weather-join-correct verify --correction-id YOUR_CORRECTION_ID
```

| Flag | Value and behavior |
| --- | --- |
| `--correction-id` | Required. Content ID returned by `weather-join-correct build`. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |


### Weather stages, archive and site elevations

#### weather-ingest

##### weather-ingest fresh

Process one bounded GFS window end to end through SQLite. Use it for a diagnosed scope or
retained-input inference. Dashboard publication also runs the predictors and alerts.

```bash
uv run --project services/ml --locked weather-ingest fresh --purpose historical_forecast --local-date 2025-08-03 --explicit-run-at 2025-08-02T06:00:00Z --maximum-total-mib 2048 --allow-live-network
```

Choose exactly one of `--explicit-run-at`, `--newest-complete-before`.

| Flag | Value and behavior |
| --- | --- |
| `--local-date YYYY-MM-DD` | Required. Sofia calendar date (`YYYY-MM-DD`). Expands to the inclusive hourly 10:00–20:00 window. |
| `--purpose` | Required. `historical_forecast` records retrospective acquisition. `operational_forecast` records operational acquisition under the appropriate GFS policy. |
| `--explicit-run-at UTC` | Exact GFS issue timestamp in UTC with `Z`, at a GFS cycle boundary. |
| `--newest-complete-before UTC` | UTC timestamp with `Z` used as the cutoff for the newest complete eligible cycle. |
| `--maximum-total-mib MIB` | Required. Positive MiB cap for the selected source payload. |
| `--allow-live-network` | Required, switch. Required to collect NOAA payloads for a fresh run. |
| `--policy-file PATH` | Reviewed weather usage-policy JSON for the source, normally `data/local/gfs-usage-policy.json` for GFS. |
| `--database-url DATABASE_URL` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |

##### weather-ingest resume

Continue the offline parse, sample, validation, feature and persistence stages of a run with
retained complete raw evidence. A partially downloaded scope still needs its acquisition
workflow to finish collecting the ranges.

```bash
uv run --project services/ml --locked weather-ingest resume --run-key YOUR_WEATHER_RUN_KEY
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key UUID` | Required. UUID of the retained source or stage run described above. |
| `--policy-file PATH` | Reviewed weather usage-policy JSON for the source, normally `data/local/gfs-usage-policy.json` for GFS. |
| `--database-url DATABASE_URL` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |


#### gfs-collect

Plan and download selected NOAA GRIB ranges and indexes into immutable raw weather artifacts.
Use a single Sofia day for the full feature workflow or explicit UTC valid hours for
diagnostics. Review the byte cap before requesting data.

```bash
uv run --project services/ml --locked gfs-collect --purpose historical_forecast --local-date 2025-08-03 --explicit-run-at 2025-08-02T06:00:00Z --maximum-total-mib 2048 --allow-live-network
```

Choose exactly one of `--valid-at`, `--local-date`.

Choose exactly one of `--explicit-run-at`, `--newest-complete-before`.

| Flag | Value and behavior |
| --- | --- |
| `--valid-at UTC` | Repeatable. One UTC valid instant (`YYYY-MM-DDTHH:MM:SSZ`). Repeat for several hours. |
| `--local-date YYYY-MM-DD` | Sofia calendar date (`YYYY-MM-DD`). Expands to the inclusive hourly 10:00–20:00 window. |
| `--explicit-run-at UTC` | Exact GFS issue timestamp in UTC with `Z`, at a GFS cycle boundary. |
| `--newest-complete-before UTC` | UTC timestamp with `Z` used as the cutoff for the newest complete eligible cycle. |
| `--purpose` | Required. `historical_forecast` records retrospective acquisition. `operational_forecast` records operational acquisition under the appropriate GFS policy. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |
| `--maximum-total-mib` | Default `128`. Positive MiB cap for the selected source payload. |
| `--allow-live-network` | Required, switch. Enable the source requests used by this workflow. |


#### gfs-parse

Verify retained raw files, decode GRIB with ecCodes and normalize source fields into compact
stage artifacts with interval and quality evidence.

```bash
uv run --project services/ml --locked gfs-parse --run-key YOUR_WEATHER_RUN_KEY
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key` | Required. UUID of the retained source or stage run described above. |
| `--database-url DATABASE_URL` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |


#### gfs-sample

Align normalized weather to the seeded site sampling configuration. Stores site point/radius
footprints, sampled hourly values and their lineage.

```bash
uv run --project services/ml --locked gfs-sample --run-key YOUR_WEATHER_RUN_KEY
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key` | Required. UUID of the retained source or stage run described above. |
| `--database-url DATABASE_URL` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |


#### weather-validate

Validate the sampled run, registry and source-aware inputs. Publish accepted evidence and
quarantine or missing-input reasons.

```bash
uv run --project services/ml --locked weather-validate --run-key YOUR_WEATHER_RUN_KEY
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key` | Required. UUID of the retained source or stage run described above. |
| `--database-url DATABASE_URL` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |


#### weather-build-features

Build daily weather features from the validated stage, the Sofia flying window and approved
vertical/profile contracts. Emits features and field provenance without writing SQLite.

```bash
uv run --project services/ml --locked weather-build-features --run-key YOUR_WEATHER_RUN_KEY
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key` | Required. UUID of the retained source or stage run described above. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |


#### weather-persist

Verify offline feature and source evidence, then persist an immutable SQLite weather graph
with provenance in one transaction. Replaying a verified completed run is a no-op.

```bash
uv run --project services/ml --locked weather-persist --run-key YOUR_WEATHER_RUN_KEY
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key UUID` | Required. UUID of the retained source or stage run described above. |
| `--policy-file PATH` | Reviewed weather usage-policy JSON for the source, normally `data/local/gfs-usage-policy.json` for GFS. |
| `--database-url DATABASE_URL` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |


#### weather-artifacts

##### weather-artifacts audit

Verify checksums and the ledger for the requested artifact scope. Compact mode supports
eligible published or archived runs with verified retention evidence.

```bash
uv run --project services/ml --locked weather-artifacts audit --run-key YOUR_WEATHER_RUN_KEY --scope compact
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key UUID` | Required. UUID of the retained source or stage run described above. |
| `--scope` | Required. `effective` verifies the active stage chain. `all` also verifies retained superseded evidence. `compact` verifies eligible retained evidence and archive/prune receipts after GRIB removal. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |
| `--database-url` | SQLite URL used for compact verification. Effective and all-history audits read the artifact store. |

##### weather-artifacts archive

Copy and verify a single succeeded historical run's full raw and interim evidence to a
mounted cold volume. Retain the archive catalog under `data/processed/weather-archives/`.

```bash
uv run --project services/ml --locked weather-artifacts archive --run-key YOUR_WEATHER_RUN_KEY --volume-root "YOUR_MOUNTED_ARCHIVE_PATH"
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key UUID` | Required. UUID of the retained source or stage run described above. |
| `--volume-root` | Required. Path to the existing mounted archive directory. Use the matching marked cold volume for eviction or restoration. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |
| `--database-url` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |

##### weather-artifacts evict-local

Remove verified local raw GRIB payloads for a single cold-archived run. The verified external
copy, metadata and compact evidence remain.

```bash
uv run --project services/ml --locked weather-artifacts evict-local --run-key YOUR_WEATHER_RUN_KEY --volume-root "YOUR_MOUNTED_ARCHIVE_PATH"
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key UUID` | Required. UUID of the retained source or stage run described above. |
| `--volume-root` | Required. Path to the existing mounted archive directory. Use the matching marked cold volume for eviction or restoration. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |
| `--database-url` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |

##### weather-artifacts restore

Restore verified GRIB payloads from the matching cold volume and verify the effective
evidence chain.

```bash
uv run --project services/ml --locked weather-artifacts restore --run-key YOUR_WEATHER_RUN_KEY --volume-root "YOUR_MOUNTED_ARCHIVE_PATH"
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key UUID` | Required. UUID of the retained source or stage run described above. |
| `--volume-root` | Required. Path to the existing mounted archive directory. Use the matching marked cold volume for eviction or restoration. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |
| `--database-url` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |

##### weather-artifacts archive-batch

Copy and verify full evidence for persisted runs in a batch. Read `processed_runs` and repeat
in bounded portions.

```bash
uv run --project services/ml --locked weather-artifacts archive-batch --batch-id YOUR_BATCH_ID --volume-root "YOUR_MOUNTED_ARCHIVE_PATH" --max-runs 25
```

| Flag | Value and behavior |
| --- | --- |
| `--batch-id` | Required. Content ID returned by `weather-backfill batch-create`. |
| `--volume-root` | Required. Path to the existing mounted archive directory. Use the matching marked cold volume for eviction or restoration. |
| `--max-runs` | Default `25`. Positive number of persisted runs to handle in this invocation. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |
| `--database-url` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |

##### weather-artifacts evict-batch

Evict only local GRIB payloads whose verified cold copy is available. Review the archive
result first, and retain the archive volume for restoration.

```bash
uv run --project services/ml --locked weather-artifacts evict-batch --batch-id YOUR_BATCH_ID --volume-root "YOUR_MOUNTED_ARCHIVE_PATH" --max-runs 25
```

| Flag | Value and behavior |
| --- | --- |
| `--batch-id` | Required. Content ID returned by `weather-backfill batch-create`. |
| `--volume-root` | Required. Path to the existing mounted archive directory. Use the matching marked cold volume for eviction or restoration. |
| `--max-runs` | Default `25`. Positive number of persisted runs to handle in this invocation. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |
| `--database-url` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |


#### copernicus-elevations

Fetch and verify Copernicus GLO-30 EGM2008 elevations for the configured canonical weather
coordinates and write a review JSON report. Provide `CDSE_CLIENT_ID` and `CDSE_CLIENT_SECRET`
locally. The command reads SQLite and leaves the reviewed seed values to migrations.

```bash
uv run --project services/ml --locked copernicus-elevations --allow-live-network --output data/interim/weather/site-elevations/copernicus-dem-review.json
```

| Flag | Value and behavior |
| --- | --- |
| `--database-url DATABASE_URL` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |
| `--output` | Default `data/interim/weather/site-elevations/copernicus-dem-glo30-v1.json`. Local JSON output path for the reviewed elevation report. |
| `--allow-live-network` | Required, switch. Enable the source requests used by this workflow. |


### XC study, models and predictor packages

#### xc-probability

##### xc-probability prepare

Verify the pinned corrected development join and publish the compact study with feature
identity, folds, source rows and weights.

```bash
uv run --project services/ml --locked xc-probability prepare --dataset-id 5e88d13ff67e201ce8b0f23ed2d517d5af188e6185cd1496cab8798316bf7394
```

| Flag | Value and behavior |
| --- | --- |
| `--dataset-id` | Required. Pinned corrected v4 development joined-dataset ID shown in the example. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |

##### xc-probability train-trials

Fit the two logistic stages across the selected experiment's regularization grid for one
chronological fold. Save trial identity, model states, validation predictions and
diagnostics.

```bash
uv run --project services/ml --locked xc-probability train-trials --study-id YOUR_STUDY_ID --fold 2023 --experiment-version 2
uv run --project services/ml --locked xc-probability train-trials --study-id YOUR_STUDY_ID --fold 2024 --experiment-version 2
```

| Flag | Value and behavior |
| --- | --- |
| `--study-id` | Required. Content ID returned by `xc-probability prepare`. |
| `--fold` | Required. `2023` validates on source season 2023. `2024` validates on source season 2024. Each trains on eligible preceding development rows. |
| `--experiment-version` | Default `2`. `1` uses three C values and nine pairs. `2` uses nine C values and 81 pairs. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |

##### xc-probability select

Verify exactly two trials for the same study and experiment version, one per fold, then
publish the weighted Brier selection and constant-baseline comparison.

```bash
uv run --project services/ml --locked xc-probability select --study-id YOUR_STUDY_ID --trial-id YOUR_TRIAL_2023_ID --trial-id YOUR_TRIAL_2024_ID
```

| Flag | Value and behavior |
| --- | --- |
| `--study-id` | Required. Content ID returned by `xc-probability prepare`. |
| `--trial-id` | Required. Exactly two distinct trial bundle IDs, one 2023 and one 2024 from the same study/experiment. Repeat the flag. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |

##### xc-probability train-final

Refit the chosen recipe on the frozen development partition and publish the compatible XC
model bundle. Read the returned model ID and keep its study lineage.

```bash
uv run --project services/ml --locked xc-probability train-final --study-id YOUR_STUDY_ID --selection-id YOUR_SELECTION_ID
```

| Flag | Value and behavior |
| --- | --- |
| `--study-id` | Required. Content ID returned by `xc-probability prepare`. |
| `--selection-id` | Required. Verified selection bundle ID returned by `xc-probability select`. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |

##### xc-probability predict

Read retained eligible GFS features and a verified local model, then write an immutable
offline XC prediction bundle under `data/processed/xc-probability/prediction/`.

```bash
uv run --project services/ml --locked xc-probability predict --model-id YOUR_MODEL_ID --run-key YOUR_WEATHER_RUN_KEY
```

| Flag | Value and behavior |
| --- | --- |
| `--model-id` | Required. Content ID of an intact frozen XC model bundle. |
| `--run-key` | Required, repeatable. UUID of the retained source or stage run described above. |
| `--database-url` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |

##### xc-probability backtest

Evaluate the pinned frozen model and independent joined dataset offline. Publishes metrics,
scored and excluded evidence and the report without fitting a model.

```bash
uv run --project services/ml --locked xc-probability backtest --dataset-id ff9331b62c23495519c6406948176c90389180f220740bef6cb728fbae9505cf --model-id 5c469fdfebd87261f2070af6d0479cfbe8177d29982fc858cea27af1687e3cbc
```

| Flag | Value and behavior |
| --- | --- |
| `--dataset-id` | Required. Pinned independent 2025 joined dataset expected by the evaluation protocol. |
| `--model-id` | Required. Pinned frozen model ID from the independent evaluation protocol. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |

##### xc-probability verify-backtest

Recompute and verify an immutable backtest from its verified input artifacts. Look for
`verified: true`. Repetition of the preceding backtest command reuses an equivalent result.

```bash
uv run --project services/ml --locked xc-probability verify-backtest --backtest-id YOUR_BACKTEST_ID
```

| Flag | Value and behavior |
| --- | --- |
| `--backtest-id` | Required. Content ID returned by `xc-probability backtest`. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |


#### cloudbase-predict

Calculate hourly cloudbase regimes and daily summaries for retained eligible GFS 06Z runs.
Requires compact grids as well as validated SQLite evidence. Publishes under
`data/processed/cloudbase/` without SQLite writes.

```bash
uv run --project services/ml --locked cloudbase-predict --run-key YOUR_WEATHER_RUN_KEY
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key` | Required, repeatable. UUID of the retained source or stage run described above. |
| `--database-url` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |


#### overdevelopment-predict

Score the packaged OD policy for explicitly selected retained GFS inputs. Publishes daily
score, risk evidence and reasons under `data/processed/overdevelopment/` without SQLite
writes.

```bash
uv run --project services/ml --locked overdevelopment-predict --run-key YOUR_WEATHER_RUN_KEY
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key` | Required, repeatable. UUID of the retained source or stage run described above. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |
| `--database-url` | Migrated repository-relative `file:` URL under `data/`. Uses the shared SQLite default when omitted. |


### Sounding acquisition and replay

#### igra-ingest

##### igra-ingest inventory

Read NOAA IGRA v2.2 object metadata and minimum cap for the requested sounding scope. Writes
no local artifacts.

```bash
uv run --project services/ml --locked igra-ingest inventory --station-id BUM00015614 --date 2025-08-02 --date 2025-08-11 --archive period-of-record --allow-live-network
```

| Flag | Value and behavior |
| --- | --- |
| `--station-id` | Required. Configured NOAA station `BUM00015614` for Sofia. |
| `--date` | Repeatable. UTC date `YYYY-MM-DD`. Repeat for several unique dates. Choose this or a complete inclusive range. Maximum 366 dates per run. |
| `--start-date` | First UTC date `YYYY-MM-DD` for inclusive range mode. Pair with `--end-date`. |
| `--end-date` | Last UTC date `YYYY-MM-DD` for inclusive range mode. Pair with `--start-date`. |
| `--nominal-hour` | Repeatable. Unique nominal UTC hours 0–23. Repeat the flag to filter several hours, or omit to retain all actual soundings in scope. |
| `--archive` | Default `auto`. `auto` chooses recent for dates all in the current UTC year, otherwise period-of-record. `recent` explicitly uses the rolling archive and accepts only current UTC-year dates. `period-of-record` uses the full archive. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |
| `--allow-live-network` | Required, switch. Enable the source requests used by this workflow. |

##### igra-ingest fresh

Inventory, fetch or reuse the verified archive snapshot, parse and validate to a new run.
Exit 0 means accepted soundings without quarantine, 2 means quarantine or no accepted
soundings, and 1 means execution or verification failure.

```bash
uv run --project services/ml --locked igra-ingest fresh --station-id BUM00015614 --date 2025-08-02 --date 2025-08-11 --archive period-of-record --maximum-total-mib 80 --allow-live-network
```

| Flag | Value and behavior |
| --- | --- |
| `--station-id` | Required. Configured NOAA station `BUM00015614` for Sofia. |
| `--date` | Repeatable. UTC date `YYYY-MM-DD`. Repeat for several unique dates. Choose this or a complete inclusive range. Maximum 366 dates per run. |
| `--start-date` | First UTC date `YYYY-MM-DD` for inclusive range mode. Pair with `--end-date`. |
| `--end-date` | Last UTC date `YYYY-MM-DD` for inclusive range mode. Pair with `--start-date`. |
| `--nominal-hour` | Repeatable. Unique nominal UTC hours 0–23. Repeat the flag to filter several hours, or omit to retain all actual soundings in scope. |
| `--archive` | Default `auto`. `auto` chooses recent for dates all in the current UTC year, otherwise period-of-record. `recent` explicitly uses the rolling archive and accepts only current UTC-year dates. `period-of-record` uses the full archive. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |
| `--allow-live-network` | Required, switch. Enable the source requests used by this workflow. |
| `--maximum-total-mib` | Required. Positive MiB cap for the complete compressed archive object set. Compare with inventory's `minimum_required_mib`. |

##### igra-ingest resume

Offline continuation or verification of the same sounding run. Keeps the original normalizer
identity and verifies referenced hashes.

```bash
uv run --project services/ml --locked igra-ingest resume --run-key YOUR_SOUNDING_RUN_KEY
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key` | Required. UUID of the retained source or stage run described above. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |

##### igra-ingest reprocess

Offline reprocessing with the current implementation into a separate run. Requires the
original retained source ZIP snapshot and records it as lineage.

```bash
uv run --project services/ml --locked igra-ingest reprocess --run-key YOUR_SOUNDING_RUN_KEY
```

| Flag | Value and behavior |
| --- | --- |
| `--run-key` | Required. UUID of the retained source or stage run described above. |
| `--project-root` | Repository root containing the data tree. Run from the repository root to use the normal default. |
