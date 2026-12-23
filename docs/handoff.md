# Project handoff

The [backlog](tasks.md) records ticket scope and status. This page records
what the recipient needs for the final review on `handover/T-032-T-037`.
T-001–T-011 are **Done**, T-012–T-036 are **Review**, and T-037–T-039 are
**To Do**. Earlier session notes are available with
`git show 3743a98:docs/handoff.md`.

## What to hand over

| Deliverable | What the recipient needs |
| --- | --- |
| Source and setup | The repository revision, both lockfiles and `.env.example`. Create a local `.env` and follow the [quick start](../README.md#quick-start). |
| XC model | The intact frozen bundle at `data/models/xc-probability/5c469fdfebd87261f2070af6d0479cfbe8177d29982fc858cea27af1687e3cbc/`. Its manifest and model loaded successfully here with the locked environment and seven site categories. |
| Local source configuration | Supply `gfs-usage-policy.json`, `xccontest-import-policy.json` and `era5-usage-policy.json` separately under `data/local/`. The demo files contain placeholder permission records. ERA5 is deferred. Share any required provider credentials through a separate secure channel. [Policy paths](../data/README.md#local-source-policies) · [Release requirements](limitations.md#source-permissions-before-release) |
| Data for the demo | Use a consistent local SQLite snapshot if showing retained publications. A fresh migration creates the schema and seeds the sites. Use mock mode for a repeatable walkthrough of forecast cards and alert events. Keep local databases and source records outside Git. |
| Data for replay or further model work | Restore the frozen development and 2025 joined datasets, their cohort and acquisition manifests, and the study, trial, selection and backtest bundles from the owner archive as needed. Keep the referenced SQLite, raw or archived weather, and compact intermediate evidence together for workflows that depend on them. [ML workflows](../services/ml/README.md#workflows) · [Backtest verification](T-026-backtest-verification.md) |

## Backlog review

| Tickets | Evidence and remaining review |
| --- | --- |
| T-001–T-002 | The repository setup, local Express/Vite entry points and health endpoint are documented. Repository checks and API socket tests passed. [Quick start](../README.md#quick-start) |
| T-003–T-008 | Dashboard and forecast routes, the seven-site selector, date navigation, status labels and Chromium smoke tests exist. The current compact-layout failures are tracked for T-032 review below. [Web guide](../apps/web/README.md) |
| T-009–T-011 | The seven sites and catchments are seeded, with separate map and weather sampling coordinates where relevant. Source research is recorded in the [XCContest report](T-010-xccontest-research-report.md) and [SkyNomad report](T-011-skynomad-research-report.md). [Catchment decision](decisions.md#dec-026---configure-geographic-catchments-for-every-initial-launch-site) |
| T-012–T-015 | Drizzle owns the flight schema. XCContest collection, reviewed site matching, reconciliation and frozen parser fixtures have automated checks. The retained first import is owner evidence. [Database guide](../packages/database/README.md) · [Parser fixture](../data/samples/xccontest/parser-v3/synthetic-mini-run-v1/README.md) |
| T-016–T-019 | Archive research and feature definitions are recorded. The GFS weather pipeline persists to SQLite. IGRA collects and replays numeric sounding evidence as a separate workflow. [Archive research](T-016-forecast-data-research-report.md) · [Feature inventory](T-017-weather-feature-spike-report.md) · [IGRA workflow](../services/ml/README.md#refresh-igra-soundings) |
| T-020–T-021 | The audited XCContest labels join to horizon-matched GFS features. Thermal correction, feature calculations, units, missingness and the Sofia time window have regression coverage. IGRA comparison remains T-039. [Join verification](T-020-phase-4-joined-dataset-verification.md) |
| T-022–T-025 | Cloudbase, XC probability and overdevelopment baselines publish to SQLite. The dashboard and forecast detail show confidence, drivers and evidence. [Model workflows](../services/ml/README.md#build-the-xc-dataset-and-model) · [Dashboard guide](../apps/web/README.md) |
| T-026 | The independent 2025 report covers 100+, 200+ and 300+ km and false positives and negatives. Replay uses the pinned model and dataset pair. [Backtest verification](T-026-backtest-verification.md) |
| T-027–T-028 | The versioned policy and watchlist UI implement 100+/200+ thresholds, message formats, active/inactive history and acknowledgment. Owner review can use mock events for activation, change, withdrawal and reactivation. [Alert decision](decisions.md#dec-080---start-alerts-with-an-owner-only-dashboard-watchlist-and-provisional-thresholds) |
| T-029–T-031 | Tests cover D+1 timing, threshold transitions and deduplication. Rehearsals support the 20:00 Sofia target for the sampled issues. Scheduling on the deployment machine remains to be verified. An exceptional manual switch to an older model publication can replay a probability change. [Timing verification](T-029-alert-timing-verification.md) |
| T-032 | The dashboard and demo views are present. The demo and owner visual review remain open, with four known Chromium failures listed below. |
| T-033–T-036 | Setup, refresh workflows, limitations and the revised backlog are ready for review. The clean-checkout setup evidence is from macOS. [Setup](../README.md#quick-start) · [Refresh](../services/ml/README.md#workflows) · [Limitations](limitations.md) |
| T-037–T-039 | T-037 is the final walkthrough and retrospective. T-038 remains conditional on evidence for ERA5. T-039 is the observational comparison of GFS and IGRA. Add future locations when the owner prioritizes them. [Open decisions](decisions.md#open-decisions) |

## Verification on the handover branch

On the code at `3743a98`, all **325 TypeScript** and **819 Python** tests
passed. The build, type check, lint, formatting, repository and Drizzle
checks passed, as did both Ruff checks and the offline uv lock check. Vite
reported its existing chunk-size warning.

**Chromium passed 30 of 34 tests.** The 1280×600 test at 100% text and the
1280×720 test at 125% reported overflowing cards. The 1024×768 test at 100%
and the 390×844 test at 125% reported map labels outside the expected bounds.
These four failures also occurred in the prior review of `27ffb54`.

The root coverage command stopped at the database workspace. Its 41 tests
passed, but coverage measured 64.15% statements and lines, 86.95% branches
and 35% functions against the 90% thresholds. The remaining coverage suites
were outside that run.

## Remaining for final review

1. Give the recipient the source revision, policy files and frozen model.
   Confirm which SQLite snapshot and optional replay artifacts they should
   receive. Restore any selected archives and verify the paths on the
   recipient's machine.
2. Run T-037 with the owner. Walk through the seven sites, dates,
   forecast detail and evidence, watchlist history and acknowledgment,
   and the backtest and safety limitations. Use mock alerts to show each event
   type and the retained reports for historical examples. Record the owner's
   acceptance and disposition of the Chromium and coverage failures.
3. Before any public or paid release, resolve the source permissions
   and attribution for that use. If moving to a scheduled deployment,
   confirm timing on the target machine. [Release requirements](limitations.md#source-permissions-before-release)
