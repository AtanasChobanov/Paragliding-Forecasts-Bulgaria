# Project handoff

## T-035 known limitations and safety

The [limitations guide](limitations.md) is linked from the root README and
the data and ML documentation. It explains what the sparse flight labels,
held-out sample, historical GFS cutoff and low-confidence forecasts support.
It covers partial publication, alert timing, and pilot responsibility for
flight decisions. The policy documentation identifies the supplied GFS,
ERA5 and XCContest permission records as demo placeholders. Production
source terms, required provider grants and commercial reuse of data and
models remain with the project owner. The guide links to the NOAA dataset
listing, Copernicus terms and XCContest contact information.

T-035 is in Review on `handover/T-032-T-037`. The sample counts and output
semantics were checked against the backtest and implementation, and
`repo:check`, the seven local documentation links and `git diff --check`
passed.

## T-034 data refresh and ML workflows

The mapping review guide now documents the JSONL fields, review steps,
examples for all four key types and three decisions, provisional promotion,
and the limits of persisted rejection exclusions. Examples include sanitized
launch evidence from retained local runs and labeled hypothetical templates.
All six JSONL examples parsed; 25 focused mapping and pipeline tests and
`repo:check` passed. The direct local Python environment ran the tests after
`uv` could not write its sandboxed interpreter cache. No live source lookup
or database mutation was performed for this documentation follow-up.

Branch `codex/T-034-data-refresh-docs` starts from `8273937`. The
[ML README](../services/ml/README.md#workflows) now leads with the operational
publication, flight refresh, historical GFS acquisition and join, XC
training and independent evaluation, and IGRA refresh workflows.
Each workflow identifies its source policy, prerequisite evidence and
the output IDs consumed by the next step. The reference covers all
28 installed Python commands and their 61 invocation forms, with
copyable examples and flag descriptions. Previous publication and
watchlist anchors still resolve.

The current XC study accepts the pinned corrected development dataset.
The independent evaluator requires the approved 2025 dataset/model pair.
The documented commands can reconstruct or reuse the supported artifact
lineage. A different training dataset needs a versioned study contract.

All 65 distinct CLI examples parsed successfully and installed `--help`
worked for every invocation form. The 254 flag entries match the actual
parsers. Local links and inbound README anchors passed. The three
predictor verification examples loaded existing XC, cloudbase and
overdevelopment bundles read-only. All 819 Python tests, Ruff lint and
format checks, the offline uv lock check, `repo:check` and `git diff --check`
passed. T-034 is in Review. Live acquisitions and a full historical
rebuild or model fit remain owner-run workflows.

The XCContest refresh instructions recommend `--headed` because headless
source rendering can yield an empty flight list. The code review confirms
that `fresh` runs automatic mapping and proposal generation, and `resume`
applies the reviewed sibling `mapping-decisions.jsonl` before validation
and persistence. The 13 focused pipeline tests, `repo:check`, the CLI
example/parser and local-link verification, and `git diff --check` passed.
Live headless and headed collection were not rerun in this documentation
follow-up.

## T-033 clean-checkout installation and startup

Branch `codex/T-033-install-run-instructions` starts from `27ffb54` on
`handover/T-032-T-037`. T-033 is in Review. The
[root quick start](../README.md#quick-start) is the entry point for macOS/Linux
and PowerShell. It covers tools, the npm lockfile install, root environment
configuration, SQLite migration, combined startup and mock mode. The owning
READMEs cover standalone servers, migration tools, browser tests and the
[locked ML setup](../services/ml/README.md#environment-setup).
`forecast-publish` is the documented entry point for the first operational
publication with a supplied GFS policy and XC model bundle.

A temporary macOS source checkout verified `npm ci` with a warm cache,
two runs of `db:migrate`, combined startup in SQLite and mock modes, and the
standalone API watcher and compiled server. The SQLite run returned seven
sites, five unavailable forecast dates and an empty watchlist. The mock run
served forecasts and alerts with the SQLite file absent. The standalone
Vite and API commands also worked with custom ports and a custom SQLite path.
A fresh uv Python install downloaded 3.12.10, synced the lockfile, loaded
the example environment with `--env-file .env`, and passed the ecCodes
self-check.

`repo:check`, `db:check`, `typecheck`, `lint`, `format:check`, `build`,
both Ruff checks, the offline uv lock check and `git diff --check` passed.
All 325 TypeScript and 819 Python tests passed. Vite emitted its existing
bundle-size warning. PowerShell commands and real GFS publication are outside
the macOS verification.

Playwright ran against the unmodified base commit `27ffb54`. Of 34 tests, 30
passed. Four SQLite dashboard layout cases failed and reproduced with one
worker. The 1280×600 test at 100% and the 1280×720 test at 125% reported
overflowing cards. The 1024×768 test at 100% and the 390×844 test at 125%
reported map labels outside the expected bounds. These results belong to
the T-032 dashboard acceptance.

The follow-up documentation audit checked the latest relevant commits and
current code. The API endpoint table covers all nine routes. The web guide
describes the four routed pages and current source layout. The database guide
describes the current schema and seeded reference data. The local data guide
lists the GFS, XCContest and ERA5 policy files and their consumers.

The GitHub `handover/T-032-T-037` ref resolved to `27ffb54` and contains
`707741d`, which adds
`20260824184712_set_copernicus_site_elevations`. Applying the committed
migrations twice to a fresh temporary database produced all seven expected
site elevations with the GLO-30 EGM2008 orthometric bilinear reference.
The foreign-key check was clean. `db:check`, `repo:check`, the 325 TypeScript
tests, relative document links, the API endpoint table and the documented
SQLite table names passed verification.

## T-032 dashboard changes before the beta demo

Branch `codex/T-032-dashboard-demo-polish` starts from `2f02765`. The three
wide-layout dashboard rows use 45%, 30%, and 25% of the main grid's
height after reserving the row gaps. The narrow layout keeps four stacked
panels. Forecast Overview shares the detailed view's 100+ km probability card.
The four remaining cards show 200+ km, 300+ km, cloudbase and OD risk in that
order, each with its own confidence. Global forecast metadata moved to the
overview header. The detailed forecast link is below the cards. The four
overview values use a slightly smaller font on compact desktop layouts.
Forecast and alert views share the chosen cloudbase and OD icons and a
paraglider icon supplied by the owner from SVG Repo for all XC thresholds.
The source and stated license are recorded beside the SVG. The forecast date selector uses a
calendar icon and condition cards abbreviate confidence as “Conf.”.
The flight icon uses a matching stroke to make its lines more prominent.
The header uses the same icon with its own sized and colored mark style.
The flight icon's viewBox includes space for its thickened outer stroke.

Before the row proportion adjustment, all 152 web unit, component and
integration tests passed. `build`,
`typecheck`, `lint`, `format:check`, `repo:check`, and `git diff --check`
passed. The build reported the existing Vite chunk-size warning. The Chromium
results above cover `27ffb54`. The T-032 demo and the owner's visual review
are still open.

## T-031 alert regression tests

Branch `codex/T-031-alert-tests` adds tests for Sofia delivery timing,
threshold transitions, and duplicate prevention. Commit `6405919` covers
all three horizons before, at, and after 20:00 in winter and summer, plus
the D+1 calendar boundary. Commit `e4fa6c3` covers cumulative changes for
both thresholds, recovery after missing metric metadata, retries and model
switches, and isolation by site, target date, and threshold. The evaluator
still reports missed deadlines. The tests use synthetic predictions and
migrated temporary SQLite databases.

The focused command below passed 42 tests. Ruff lint and format checks,
the offline uv lock check, `repo:check`, `db:check`, and `git diff --check`
passed. `npm test` passed 324 tests and the scoped Chromium SQLite watchlist
run passed two tests with local test sockets available.

```bash
uv run --project services/ml --locked pytest services/ml/tests/alerts services/ml/tests/test_forecast_schedule.py -q
```

Commit `5018d83` resolves the T-026 publication race that blocked full-suite
validation on macOS. The losing writer now verifies and reuses the already
published bundle after `ENOTEMPTY`, as it did after `EEXIST`. Other rename
errors still propagate. The concurrent publication test passed with its
original assertions, and the full Python suite passed all 819 tests with
local migration sockets available. Ruff and `repo:check` passed after the
fix. T-031 is in `Review`.

```bash
uv run --project services/ml --locked --no-sync pytest services/ml/tests -q --tb=short
```

## T-030 alert deduplication review

The review considered retries, concurrent evaluation, new forecasts and model
changes. Existing code prevents duplicate warnings for the same site, date and
threshold when the probability has not changed significantly. A significant
change is the agreed explicit refresh. An unusual manual switch to an older
model publication can replay changes after a newer forecast produced no event.
The normal daily retry reuses its publication. The 16 Python alert tests, two
database migration tests and six alert API tests passed.

## T-029 timing review

The verification summary is in [T-029-alert-timing-verification.md](T-029-alert-timing-verification.md).
The ticket is in Review pending owner acceptance of the evidence and its
operational limitations.

T-029 checks the previous Sofia calendar day and DEC-065's 20:00 delivery
deadline. The documented automatic `forecast-publish` workflow checks the
current 06Z from 13:00 and polls unfinished horizons every 15 minutes through
16:00 Europe/Sofia. A complete horizon starts processing immediately. At the
cutoff a missing current-issue horizon stays missing. The existing prior-issue
forecast can still cover an overlapping target date. Alert evaluation runs
after the forecast jobs finish, including partial publication. A morning run
can exit before the 13:00 checks, so the daily invocation must cover that slot.
The owner asked to measure normal processing even if no watchlist event
qualifies and dropped the proposed separate test for an above-threshold alert.

Availability uses the latest S3 Last-Modified across the eleven GRIB and
eleven `.idx` objects per horizon. The local scan reviewed 1,093 matching
SQLite horizons and hash-checked their request plans, plus 42 nonoverlapping
horizons from the 2026 metadata survey. The latest retained horizon was D+3
of 2022-09-21 at 15:19:19 Sofia. A fresh NOAA listing confirmed all three
horizons for that issue and the 2026-12-18 issue:

| GFS 06Z issue | D+1 ready | D+2 ready | D+3 ready | First scheduled check with all three ready |
| --- | --- | --- | --- | --- |
| 2022-09-21 | 15:08:26 | 15:14:40 | 15:19:19 | 15:30 |
| 2026-12-18 | 11:53:28 | 11:45:50 | 12:06:12 | 13:00 |

All times are Europe/Sofia. Among issues with three already recorded local
horizons, the latest readiness was 2025-06-20 at 13:53:55. The 2022 issue
enters that comparison once the live NOAA listing supplies D+1 and D+2.
The sampled historical cohort does not cover every date or estimate the rate
of late sources. The inputs and results are local under
`data/local/t029-rehearsal/` and `data/local/t029-noaa-*-06z-metadata.xml`.

The dated rehearsal used an isolated migrated SQLite database, the frozen XC
model, live NOAA inputs and no checkpoints on startup. A local wrapper set the
issue clock to the first poll with all three horizons ready and advanced it at
wall-clock speed. This measures the real download and processing time while
reconstructing the issue-day completion time. It omits earlier unsuccessful
inventory checks and any prior-issue fallback jobs.

| GFS 06Z issue | Start on issue clock | Measured seconds | D+1 publication | D+2 publication | D+3 publication | Alert evaluation complete | Margin to 20:00 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 2022-09-21 | 15:30 | 916.624 | 15:45:13 | 15:45:13 | 15:45:16 | 15:45:16 | 4:14:44 |
| 2026-12-18 | 13:00 | 953.526 | 13:15:42 | 13:15:53 | 13:15:29 | 13:15:53 | 6:44:07 |

Both commands returned 0, published all three horizons without checkpoint
reuse, evaluated 42 criteria with no skips and recorded zero notifications.
Each isolated SQLite database confirmed seven predictions and 77 cloudbase
hours per horizon. All per-hour readiness timestamps matched the NOAA listings.
Each local issue directory contains `report.json`, `progress.log` and
`exit-code.txt`. The local `check-results.py` rechecks SQLite, the reports and
the source timestamps. No project code or backlog status changed.

The initial review passed 27 Python alert and schedule tests, six alert API
tests, and `repo:check`. Four disposable CLI cases passed in summer and winter.
The on-time scheduled execution on the intended machine remains unverified.

## Current work — T-028

The current branch is `feature/T-028-alert-watchlist-dashboard`. Implementation
is ready for owner review and the backlog status is `Review`. The local plan is
[Т-028-implementation-plan.md](Т-028-implementation-plan.md). The earlier
[Page draft](https://chatgpt.com/space/page_ef1ef51218a08191937c7acdc7b03e94)
is superseded by the local file. Read `AGENTS.md`, this handoff, the relevant
row in [tasks.md](tasks.md), the plan, and the relevant sections of
[decisions.md](decisions.md), [architecture.md](architecture.md), and
[project-brief.md](project-brief.md) before continuing. Keep the local plan out
of Git commits and preserve the owner's uncommitted changes to decisions.

### Database and Python checkpoints

Commit `f9e46bf` adds the `20261217114942_create_alert_watchlist` migration and
its Drizzle schema. Both new tables are `STRICT`. Database tests verified a fresh
database, a populated forecast database, repeated application, preserved
forecast rows, defaults, foreign keys, uniqueness, allowed codes and canonical
UTC timestamps. These tests used temporary databases.

`npm test` passed all 317 tests after rerunning with local test sockets
available. `repo:check`, `db:check`, `typecheck`, `lint`, `format:check`,
`build`, and `git diff --check` passed. Vite reported a chunk-size warning.

The owner ran `npm run db:migrate --workspace @paragliding-forecasts/database`
on the working database. A read-only check confirmed both tables exist with
`strict = 1` in `data/local/paragliding.db`.

Commit `b3293e1` adds the versioned alert policy, decimal transitions and
transactional evaluator. Commit `5c129aa` integrates the alert step under the
forecast publication lock and adds the standalone read-only `alert-evaluate`
command. The 38 focused Python tests passed, including partial publication,
retry, historical exclusion, injected failure and preview reconstruction of
the signal before its date range. Ruff, the locked dependency check and
`repo:check` passed.

The full ML suite reported 803 passing tests and one existing macOS failure in
`test_concurrent_atomic_backtest_publication_and_failure_leave_no_partial_bundle`.
The concurrent T-026 bundle rename raises `OSError: [Errno 66] Directory not
empty`. The targeted test reproduced the same error on `15f3968`, the baseline
before T-028.

### Owner-run preview evidence

The owner ran `alert-evaluate --preview` against published operational GFS
issues for December 14–15, 2026, using `xc-alert-policy/1` and the saved XC
model. Both issues were `evaluated`. Every event count was zero for both
criteria. December 14 had D+1 only and publication ID 23 was late. December 15
had all three horizons and no late publications. The preview measures policy
behavior on retained forecasts.

### Local historical alert replay, 2026-12-18

The Windows machine's `data/local/paragliding.db` had zero rows in
`prediction_runs` and `predictions` and lacked the T-028 alert tables.
`alert-evaluate --preview` completed with `no_data` for the 367 issue dates
from 2024-09-28 through 2025-09-29. Its SQLite reader selects operational
publications. Historical GFS acquisitions keep their original provenance.

At the user's request, the frozen T-023 model scored all 393 retained 06Z v5
historical runs for source season 2025 using the existing read-only retained
feature reader. This covers 131 target dates across seven sites with three
horizons, for 2,751 rows including two missing estimates. The 726 rows shared
with the archived T-026 backtest matched within 2.78e-17. This separate
historical analysis used the same `xc-alert-policy/1` transition function as
preview. The model, thresholds, database and notification state were untouched
by the analysis. No weather requests were needed.

| Threshold | First activations | Confirmed site-days | Audited negatives | Unknown outcomes | Missed positive site-days | Individual recorded flights missed |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 100+ | 349 | 50 of 80 | 47 | 252 | 30 | 51 |
| 200+ | 153 | 13 of 23 | 20 | 120 | 10 | 13 |

Across 13 complete issue weeks from June 2 through August 31, there were 443
first activations and 654 total events across both thresholds, averaging 34.08
and 50.31 per week. Date selection was activity-conditioned. There were 72
retained summer target dates across those calendar weeks. Unknown outcomes
were kept explicit. A first activation counts once per site, target date and
threshold, even if later withdrawn. At D+1, 49 of 80 recorded 100+ site-days
and 13 of 23 recorded 200+ site-days still had an active signal.

The development selection, study and chronological trial files are present
on this machine. Validation predictions for the selected recipe in folds
2023–2024 gave 82 first 100+ activations with 58 confirmed and 59 misses,
and 38 first 200+ activations with 19 confirmed and 13 misses. The 24 complete
summer issue weeks in the two sampled validation folds averaged 4.67 first
activations and 6.42 total events per week across the two thresholds.
These raw counts describe the sampled development cohort.

For Sopot on 2025-08-10, the 100+ probability went from 59.80% at D+3
(activation) to 73.25% at D+2 and 62.95% at D+1 (two probability changes).
The audited maximum distance was 186.99 km.

Local-only outputs are in `data/local/t028-historical-alert-review/`.
From the repository root, run `services/ml/.venv/Scripts/python.exe` with
`data/local/t028-historical-alert-review/predict.py` and then with
`data/local/t028-historical-alert-review/replay.py` to refresh them.
`weekly.csv` groups outcomes by forecast issue week. `summary.json` contains
the totals and timelines. All 16 focused alert tests passed. This playback
is supplementary evidence for review. It does not assess operational
publication timing or select thresholds using the holdout.

### Owner-run operational publication

The owner's automatic `forecast-publish` run for the December 17, 2026 06Z
issue reported `status: complete` for publication and alerts. It published
D+1, D+2 and D+3 as IDs 27, 25 and 26 respectively. SQLite confirmed seven
predictions per horizon. The evaluator checked 42 criteria with no skips and
recorded zero events and notifications. The largest stored probabilities across
the three horizons were 3.16% for 100+ km and 0.24% for 200+ km.

The evaluator took about 3.3 ms and finished at 20:08:19 Sofia, 499 seconds
after the 20:00 target. The owner started the command at 19:26:41 Sofia.
Weather processing dominated the run and the last publication committed at
20:08:18 Sofia. T-029 owns delivery timing verification. This run verifies
operational evaluation with zero qualifying events. Notification creation and
acknowledgment were verified with fixtures. The pasted report did not include
the shell exit code.

### Mock watchlist

Mock mode now provides synthetic alert events for both thresholds and all four event types, with active/inactive and read/unread states. Acknowledgment is in memory and resets on API restart.

The watchlist and bell use event icons and forecast probability bars. The
detail view places model confidence above the probability bar, alongside
the cloudbase maximum and OD risk from the event's linked prediction.
The two condition cards share the forecast detail component, styles, and
metric evidence. Conditional LCL retains its separate label when present.
The paired condition cards stretch to the height of the probability card on
wide screens and flow below it on compact screens.
The detail also shows the previous notified chance when applicable and the
forecast timeline.
All 324 TypeScript tests and 34 Chromium tests passed, including SQLite
forecast linkage and the 390 px mock detail. The changes are in the working
tree for review.

### API and dashboard

The alert API uses separate controller, service and SQLite repository layers.
Commit `ba1d264` adds the versioned alert endpoints and the loopback watchlist
write connection. Commit `bd31011` adds the unread bell and Alert Watchlist.
The bell excludes inactive or acknowledged alerts. Opening an alert shows its
original publication and acknowledges that specific notification. The detail
page offers a retry if the write fails. The map shows forecast freshness
from the selected forecast and the 20:00 Sofia issue schedule.

The final TypeScript suite passed all 325 tests and Chromium passed all 34
smoke tests. `repo:check`, `db:check`, `typecheck`, `lint`, `format:check`,
`build`, `git diff --check`, and Ruff passed. The build emitted a Vite
chunk-size warning. The clean local-test ZIP is generated from committed
sources and includes `.env.example` and the setup instructions.

## Agreed alert behavior and plan review

- The first channel is a single-owner `daily_watchlist`. Versioned policy JSON
  lives in the alert module's resources. `alert_evaluations` references the
  exact published prediction and represents one 100+ or 200+ event; `alerts`
  links one evaluation to channel records and retains `acknowledged` separately.
- Initial activation/withdrawal thresholds are 40% / below 35% for 100+ and
  15% / below 12% for 200+. Significant updates are at least 10 and 5
  percentage points, respectively. Supported event types are activation,
  withdrawal, reactivation and probability change. A 300+ threshold, OD
  changes, missing/restored forecasts and D+1 alone do not generate events.
- The user requested an `active` evaluation flag. Probability-change events
  leave prior active events active; withdrawal or reactivation deactivates the
  prior signal. A transition never changes old `acknowledged` values. The bell
  shows and counts only unread alerts for active evaluations. Opening one
  navigates to evaluation details and acknowledges that alert. The header also
  links to a separate watchlist with active and inactive history.
- The evaluator deactivates **all** active evaluations for the same
  site/date/threshold on withdrawal or reactivation, including multiple prior
  probability changes. The forecast cycle, publication time and IDs order
  the signal history. Evaluation time and ID break remaining ties.
- `forecast-publish` invokes the Python evaluator after current
  operational publications, including partial success and retry. A separate
  read-only preview uses the same rules on selected published operational
  forecasts. Development-data evaluation is explicitly excluded from T-028.
  The plan contains the schema, API, UI, verification and commit sequence.

`DEC-080` records the owner-approved starting thresholds and channel, with
subsequent design refinements. Where its historical text differs from the
latest user correction and the local plan, follow the latest user instruction
and document any accepted supersession during implementation. Missing forecast
updates must be visually distinct from withdrawal. Show forecast source and
latest publication time on the map. The delivery target is 20:00
`Europe/Sofia`; the 16:00 source cutoff is separate and the end-to-end target
has not been demonstrated on the eventual deployment machine.

## Existing foundation and validation

T-025 provides published forecast data in SQLite, a read-only forecast API and
React dashboard. `forecast-publish` and `forecast-prune` are documented in the
[ML README](../services/ml/README.md#publish-and-retain-operational-forecasts-t-025).
Each horizon is committed independently; retries reuse its publication ID.
The current API permits GET/OPTIONS and reads SQLite read-only. Alert
acknowledgment needs the narrowly scoped write path described in the plan.
Drizzle in `packages/database` owns schema and migrations; Python uses the
existing language-neutral SQLite boundary.

The owner runs real collection, preparation, training, prediction, backtest and
replay commands. Agents run automated checks and review produced artifacts
read-only. Keep local SQLite, models, source data and generated outputs out of
Git. The existing final XC model is locally available under
`data/models/xc-probability/5c469fdfebd87261f2070af6d0479cfbe8177d29982fc858cea27af1687e3cbc/`.
Availability on another machine must be checked independently.

T-026's owner-run independent backtest and final checks are documented in the
[T-026 verification report](T-026-backtest-verification.md), while its backlog
row remains `Review`. The report covers 242 site-days, 131 target dates and
three horizons, with positive support of 80/23/5 for 100+/200+/300+. It is an
activity-conditioned cohort, not all calendar days. The model remains a
low-confidence decision-support baseline; it is not a flight safety guarantee.
The 2025 holdout must not be used to tune thresholds. See DEC-079 and the report
for reproduction, metrics and limitations.

For the previously requested development-only threshold assessment, the
chronological study, trial and selection bundles were not found in their local
`data/processed/xc-probability` paths during planning. Verified validation
predictions would need to be restored before measuring; final-model training
predictions are not a substitute. Development cohorts are sampled and
activity-conditioned, so weekly counts do not directly establish production
volume. This work is outside the current T-028 plan.

T-025's completion checkpoint recorded passing TypeScript, browser and ML
checks. Database coverage had a previously documented threshold failure and was
not rerun at that checkpoint. T-026's final evidence includes 787 passing ML
tests plus a separately passing Windows symlink test; it was not one combined
full-suite run. These are historical results, not validation of T-028.

## Follow-on work

- T-027 defines thresholds and the message format; use the current backlog
  status and record verified acceptance separately.
- T-029 verifies at least one-day lead time and operational delivery timing.
  T-030 owns the broader duplicate-warning policy. T-031 adds threshold,
  timing and deduplication tests. T-028 still needs the checks required for its
  own safe operation and retry behavior.
- T-032 covers the beta demonstration; later tickets cover installation, data
  refresh, limitations and handover. Consult [tasks.md](tasks.md) for scope.
- The deployment machine and any Telegram channel are deferred until after
  the local test. If the Copernicus key from the prior archive is active, its
  owner should rotate it.
- The old T-025 PR description was an intentionally uncommitted local draft;
  preserve it if present and do not stage it, open a PR or push implicitly.
