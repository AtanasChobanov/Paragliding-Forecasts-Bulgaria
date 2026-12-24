# Project Decisions

## Purpose

This document records durable project decisions, their rationale, and their
consequences. Temporary progress and Git state belong in
[`handoff.md`](handoff.md); full system design belongs in
[`architecture.md`](architecture.md); requirements belong in
[`project-brief.md`](project-brief.md); implementation work and status belong in
[`tasks.md`](tasks.md).

## Decision index

| Decision ID | Title                                                                           | Status     | Date       |
| ----------- | ------------------------------------------------------------------------------- | ---------- | ---------- |
| DEC-001     | Use one repository with bounded subprojects                                     | Accepted   | 2026-07-15 |
| DEC-002     | Use npm workspaces for TypeScript and uv for Python                             | Accepted   | 2026-07-15 |
| DEC-003     | Use TypeScript by default and limit Python to data/ML work                      | Accepted   | 2026-07-15 |
| DEC-004     | Use React/Vite for web and Node.js/Express for the public API                   | Accepted   | 2026-07-15 |
| DEC-005     | Share browser/API contracts in TypeScript and keep Python language-neutral      | Accepted   | 2026-07-15 |
| DEC-006     | Use a local-first MVP and SQLite storage direction                              | Accepted   | 2026-07-15 |
| DEC-007     | Preserve explicit forecast status, provenance, units, and safety semantics      | Accepted   | 2026-07-15 |
| DEC-008     | Keep generated/local data out of Git with a controlled fixture exception        | Accepted   | 2026-07-15 |
| DEC-009     | Use short-lived ticket branches and pull-request review                         | Accepted   | 2026-07-15 |
| DEC-010     | Organize the API by feature with manual dependency injection                    | Accepted   | 2026-07-17 |
| DEC-011     | Use Zod as the runtime browser/API contract validator                           | Accepted   | 2026-07-17 |
| DEC-012     | Use TSX and Vitest for the initial API development loop                         | Accepted   | 2026-07-17 |
| DEC-013     | Use Pino logging and Problem Details HTTP errors                                | Accepted   | 2026-07-17 |
| DEC-014     | Separate internal numeric site IDs from public slugs                            | Accepted   | 2026-07-20 |
| DEC-015     | Add dashboard-specific forecast read models                                     | Accepted   | 2026-07-21 |
| DEC-016     | Expose provisional map coordinates and confirm Pastrina spelling                | Accepted   | 2026-07-21 |
| DEC-017     | Use a focused React dashboard stack with Leaflet                                | Accepted   | 2026-07-22 |
| DEC-018     | Add a provisional detailed forecast-input read model                            | Accepted   | 2026-07-24 |
| DEC-019     | Use Playwright Chromium for local browser smoke coverage                        | Accepted   | 2026-07-25 |
| DEC-020     | Use a phased Drizzle-owned SQLite foundation for flight data                    | Accepted   | 2026-07-30 |
| DEC-021     | Finalize the normalized T-012 flight foundation schema                          | Accepted   | 2026-08-02 |
| DEC-022     | Collect XCContest list pages through the permitted rendered UI boundary         | Superseded | 2026-08-04 |
| DEC-023     | Partition saturated XCContest first-page views through visible filters          | Accepted   | 2026-08-06 |
| DEC-024     | Derive XCContest country scope from all canonical sites                         | Accepted   | 2026-08-06 |
| DEC-025     | Use durable artifacts between versioned XCContest ingestion stages              | Accepted   | 2026-08-07 |
| DEC-026     | Configure geographic catchments for every initial launch site                   | Accepted   | 2026-08-08 |
| DEC-027     | Review source-site mappings before flight acceptance                            | Accepted   | 2026-08-08 |
| DEC-028     | Default XCContest collection to conservative source pacing                      | Accepted   | 2026-08-11 |
| DEC-029     | Gate one-command XCContest persistence on mapping review                        | Accepted   | 2026-08-11 |
| DEC-030     | Reconcile repeated XCContest source flights without silent overwrite            | Accepted   | 2026-08-12 |
| DEC-031     | Lock weather-source roles and canonical feature semantics                       | Accepted   | 2026-08-16 |
| DEC-032     | Implement GFS and ERA5 weather ingestion in T-018                               | Superseded | 2026-08-17 |
| DEC-033     | Finalize the normalized T-018 weather persistence schema                        | Accepted   | 2026-08-20 |
| DEC-034     | Use one packaged atmospheric catalogue and durable stage protocol               | Accepted   | 2026-08-21 |
| DEC-035     | Pin GFS GRIB parser identity and preserve only canonical weather quality states | Accepted   | 2026-08-21 |
| DEC-036     | Use reviewed site coordinates with bilinear points and radius evidence          | Accepted   | 2026-08-24 |
| DEC-037     | Validate weather sources through a hashed registry and policy                   | Accepted   | 2026-08-26 |
| DEC-038     | Preserve immutable weather artifacts through explicit stage supersession        | Accepted   | 2026-08-26 |
| DEC-039     | Separate hourly weather facts from daily feature builds                         | Accepted   | 2026-09-08 |
| DEC-040     | Fix S07 daily window, profile band, and accepted derivations                    | Superseded | 2026-09-08 |
| DEC-041     | Correct the common GFS S07 profile source contract                              | Accepted   | 2026-09-09 |
| DEC-042     | Activate audited S07 humidity and turbulent-flux inputs                         | Accepted   | 2026-09-09 |
| DEC-043     | Remove unrequired S07 resolved-inversion metrics                                | Accepted   | 2026-09-09 |
| DEC-044     | Bind daily GFS collection to the Sofia flying-window policy                     | Accepted   | 2026-09-10 |
| DEC-045     | Normalize GFS interval products to exact adjacent UTC windows                   | Accepted   | 2026-09-10 |
| DEC-046     | Make weather persistence immutable, atomic, and artifact-replayable             | Accepted   | 2026-09-10 |
| DEC-047     | Supply weather usage authority through an explicit local policy file            | Accepted   | 2026-09-11 |
| DEC-048     | Resolve feature inputs by exact centralized canonical selectors                 | Accepted   | 2026-09-12 |
| DEC-049     | Preserve immutable weather replay across catalogue revisions                    | Superseded | 2026-09-12 |
| DEC-050     | Canonicalize component wind speed with math.hypot                               | Accepted   | 2026-09-13 |
| DEC-051     | Repair expected-graph capture SQL recognition and version persistence /3        | Accepted   | 2026-09-13 |
| DEC-052     | Require exact catalogue identity at every weather stage boundary                | Accepted   | 2026-09-13 |
| DEC-053     | Defer ERA5 collection until model evaluation demonstrates a need                | Accepted   | 2026-09-14 |
| DEC-054     | Keep IGRA soundings artifact-first and outside the training join                 | Accepted   | 2026-09-15 |
| DEC-055     | Match historical GFS examples to the prior-evening forecast cutoff              | Accepted   | 2026-09-23 |
| DEC-056     | Build nested XC labels from confirmed flights and explicit activity evidence    | Accepted   | 2026-09-23 |
| DEC-057     | Use a configurable hybrid rule-and-score overdevelopment baseline               | Accepted   | 2026-09-23 |
| DEC-058     | Evaluate a GFS model-sounding cloudbase baseline with a blue-day state           | Accepted   | 2026-10-28 |
| DEC-059     | Automate deterministic XCContest coordinate mapping dispositions                 | Accepted   | 2026-09-25 |
| DEC-060     | Bound XCContest activity scans to the Bulgarian XC season                        | Accepted   | 2026-09-25 |
| DEC-061     | Persist reviewed XCContest stable-key exclusions                                 | Accepted   | 2026-09-26 |
| DEC-062     | Repair finalized XCContest raw evidence in a separate run                       | Accepted   | 2026-09-27 |
| DEC-063     | Accept reviewed repaired 2022–2025 evidence as mature for label auditing          | Accepted   | 2026-10-01 |
| DEC-064     | Freeze the initial T-020 horizon-matched weather cohort                         | Accepted   | 2026-10-04 |
| DEC-065     | Require evening prediction and alert delivery by 20:00 Sofia time              | Accepted   | 2026-10-04 |
| DEC-066     | Pin the first historical cohort to 06Z and defer 2025 acquisition             | Accepted   | 2026-10-05 |
| DEC-067     | Bound negative reconstructed GFS downward shortwave radiation                 | Accepted   | 2026-10-06 |
| DEC-068     | Store GFS source readiness per valid hour and guard weather graph identity   | Accepted   | 2026-10-06 |
| DEC-069     | Correct joined thermal features through an immutable derived layer          | Accepted   | 2026-10-21 |
| DEC-070     | Develop XC models chronologically and pool the sparse 300+ conversion rate | Accepted | 2026-10-31 |
| DEC-071     | Publish operational 06Z forecasts to SQLite and retain compact evidence | Accepted | 2026-11-17 |
| DEC-072     | Read published SQLite forecasts on the home dashboard | Accepted | 2026-11-17 |
| DEC-073     | Read published details and exact weather evidence in one viewport | Accepted | 2026-11-18 |
| DEC-074     | Use Recharts for the hourly cloudbase plot | Accepted | 2026-11-25 |
| DEC-075     | Replace detail pagination with bounded scrolling | Accepted | 2026-11-25 |
| DEC-076     | Allow owner-managed permanent GRIB cleanup | Accepted | 2026-11-27 |
| DEC-077     | Overlap historical batch downloads with serial processing | Accepted | 2026-11-27 |
| DEC-078     | Resume batches after completed-run GRIB cleanup | Accepted | 2026-11-27 |
| DEC-080     | Start alerts with an owner-only dashboard watchlist and provisional thresholds | Accepted | 2026-12-13 |

## Individual decisions

### DEC-001 — Use one repository with bounded subprojects

**Status:** Accepted

**Date:** 2026-07-15

**Context:** The product needs coordinated web, API, shared-contract, and Python
data/ML work while remaining easy to set up and hand over as a small project.

**Decision:** Keep all components in one repository with explicit boundaries:
`apps/web`, `apps/api`, `packages/contracts`, and `services/ml`, plus shared
`docs`, `data`, and `scripts` areas.

**Rationale:** A single repository keeps cross-component changes, setup,
documentation, and review visible together while directory/package boundaries
prevent responsibilities from collapsing into one application.

**Alternatives considered:** Not formally recorded.

**Consequences:** Cross-component changes can use one branch and PR. Each real
subproject must keep its own responsibilities and local documentation clear;
future agents must not bypass the boundaries for convenience.

**Related files:** [`../README.md`](../README.md),
[`architecture.md`](architecture.md), [`../package.json`](../package.json).

### DEC-002 — Use npm workspaces for TypeScript and uv for Python

**Status:** Accepted

**Date:** 2026-07-15

**Context:** The repository contains both TypeScript and Python concerns and
needs reproducible, unambiguous dependency ownership.

**Decision:** Manage `apps/*` and `packages/*` with npm workspaces from the root,
and manage only `services/ml` with uv and Python 3.12. Commit both
`package-lock.json` and `services/ml/uv.lock`.

**Rationale:** npm matches the requested TypeScript-first stack and provides one
workspace lockfile; uv provides fast, reproducible Python environment management
without mixing ecosystems.

**Alternatives considered:** Yarn and pnpm for JavaScript, and requirements
files, Poetry, or manually managed virtual environments for Python are
explicitly excluded unless an approved migration is recorded.

**Consequences:** Dependencies must be installed into their owning workspace or
uv project. Root npm dependencies are reserved for truly shared tooling. Two
lockfiles are intentional and must remain current.

**Related files:** [`development.md`](development.md),
[`../package.json`](../package.json),
[`../services/ml/pyproject.toml`](../services/ml/pyproject.toml),
[`../services/ml/uv.lock`](../services/ml/uv.lock).

### DEC-003 — Use TypeScript by default and limit Python to data/ML work

**Status:** Accepted

**Date:** 2026-07-15

**Context:** The project prefers as much TypeScript as practical but requires
scientific tooling for weather data, atmospheric features, model training, and
validation.

**Decision:** Use strict TypeScript for product-facing web, API, and shared
contracts. Use Python only where its data/scientific ecosystem provides clear
value: ingestion, feature engineering, atmospheric data, experiments, training,
backtesting, and batch prediction.

**Rationale:** This maximizes one application language without rejecting the
Python ecosystem required for pandas/xarray/NetCDF/modeling workflows.

**Alternatives considered:** An all-TypeScript implementation was discussed as
a preference but not chosen for data/ML work; using Python for the public API
was suggested in the original brief but not selected for the current design.

**Consequences:** Business-facing HTTP and UI logic stays out of Python. Python
code must not absorb Express/API responsibilities without a new decision, and
TypeScript should not reimplement scientific tooling solely for language
uniformity.

**Related files:** [`../README.md`](../README.md),
[`architecture.md`](architecture.md),
[`../services/ml/README.md`](../services/ml/README.md).

### DEC-004 — Use React/Vite for web and Node.js/Express for the public API

**Status:** Accepted

**Date:** 2026-07-15

**Context:** The brief allowed multiple frontend and backend directions, while
the implementation needed a concrete TypeScript-first choice before scaffolding
Takt 1.

**Decision:** Build the dashboard with React, Vite, and TypeScript. Build the
browser-facing local API with Node.js, Express, and TypeScript. The Express API
is the single public backend boundary; the Python component begins as a batch
pipeline rather than another HTTP service.

**Rationale:** These choices support fast local dashboard work, maximize shared
TypeScript knowledge/contracts, and keep model/data responsibilities separate
from browser transport.

**Alternatives considered:** The project brief documented Python FastAPI or a
similar API and allowed Svelte or a lightweight server-rendered UI. Those remain
historical alternatives, not the selected implementation direction.

**Consequences:** `apps/web` owns presentation; `apps/api` owns HTTP and public
validation; `services/ml` writes documented language-neutral outputs. A Python
HTTP service requires measured runtime need and a new accepted decision.

**Related files:** [`architecture.md`](architecture.md),
[`../apps/web/README.md`](../apps/web/README.md),
[`../apps/api/README.md`](../apps/api/README.md),
[`project-brief.md`](project-brief.md).

### DEC-005 — Share browser/API contracts in TypeScript and keep Python language-neutral

**Status:** Accepted

**Date:** 2026-07-15

**Context:** The web and API need consistent request/response shapes, while
directly coupling Python to TypeScript implementation details would make the ML
pipeline fragile.

**Decision:** Use `@paragliding-forecasts/contracts` as the source of truth for
browser/API runtime schemas and inferred payload types. Exchange data with Python
through documented JSON, records, files, or storage schemas rather than imports
or Python-specific serialized objects.

**Rationale:** TypeScript contracts eliminate duplicate browser/API shapes, and
a language-neutral Python boundary preserves independent testing and evolution.

**Alternatives considered:** Not formally recorded.

**Consequences:** Database entities, Express handlers, React components, and
environment configuration do not belong in the contracts package. Payloads and
Python outputs must document units, identifiers, versions, provenance, and
missing-value behavior.

**Related files:** [`architecture.md`](architecture.md),
[`../packages/contracts/README.md`](../packages/contracts/README.md),
[`../services/ml/README.md`](../services/ml/README.md).

### DEC-006 — Use a local-first MVP and SQLite storage direction

**Status:** Accepted

**Date:** 2026-07-15

**Context:** Early Takts require an inspectable application that starts locally,
while actual data volume and concurrency are not yet known.

**Decision:** Optimize the MVP for local execution and use SQLite as the initial
storage direction. Keep persistence behind API repository interfaces and store
local runtime databases under ignored `data/local/`.

**Rationale:** SQLite minimizes infrastructure, is inspectable, and is adequate
until measured requirements justify a server database.

**Alternatives considered:** PostgreSQL is documented as a later option if data
volume or query/concurrency requirements justify it. No ORM/query library has
been selected.

**Consequences:** Do not introduce cloud/distributed infrastructure or
PostgreSQL speculatively. Do not leak SQLite details into HTTP handlers. Schema,
migrations, and access tooling remain work for the ticket that first needs
persistence.

**Related files:** [`architecture.md`](architecture.md),
[`../README.md`](../README.md), [`../data/README.md`](../data/README.md),
[`../.env.example`](../.env.example).

### DEC-007 — Preserve explicit forecast status, provenance, units, and safety semantics

**Status:** Accepted

**Date:** 2026-07-15

**Context:** Early demos may use mock/manual/baseline data, model confidence may
be limited, and paragliding decisions are safety-sensitive.

**Decision:** Every displayed forecast must preserve explicit units, source or
model version, generation time, confidence and known limitations, and one data
status: `mock`, `manual`, `baseline`, `real`, or `missing`. Missing is not zero,
and the product must always be framed as decision support rather than a safety
guarantee. This does not require a dedicated `qualityNotes` field in every
forecast payload.

**Rationale:** Users and reviewers must be able to distinguish evidence quality
and avoid treating incomplete or experimental values as observations or safe-
flying advice.

**Alternatives considered:** Not formally recorded.

**Consequences:** These fields and labels must survive ingestion, storage, API
serialization, UI rendering, screenshots, and demos. Tests must cover missing
and non-real states when the relevant behavior is implemented.

**Related files:** [`architecture.md`](architecture.md),
[`project-brief.md`](project-brief.md), [`../README.md`](../README.md),
[`../packages/contracts/README.md`](../packages/contracts/README.md).

### DEC-008 — Keep generated/local data out of Git with a controlled fixture exception

**Status:** Accepted

**Date:** 2026-07-15

**Context:** Weather, flight, model, and SQLite artifacts can be large,
restricted, generated, sensitive, or unsuitable for normal Git history, while
parsers still require reproducible test inputs.

**Decision:** Ignore content under `data/raw`, `external`, `interim`,
`processed`, `models`, and `local`. Permit only small, sanitized,
redistributable, documented fixtures under `data/samples`. Preserve source,
retrieval, licensing, attribution, and quality metadata when permitted.

**Rationale:** This protects repository size, source terms, pilot privacy, and
reproducibility without making automated parser tests depend on live services.

**Alternatives considered:** Committing full datasets was rejected by the data
policy. External artifact/data-versioning storage is deferred until actual
needs are known.

**Consequences:** Local data directories use tracked markers but their contents
stay ignored. Fixtures require review and provenance/synthetic-origin notes.
Large-file storage or data versioning requires a future decision.

**Related files:** [`../data/README.md`](../data/README.md),
[`../data/.gitignore`](../data/.gitignore),
[`../data/samples/README.md`](../data/samples/README.md),
[`project-brief.md`](project-brief.md).

### DEC-009 — Use short-lived ticket branches and pull-request review

**Status:** Accepted

**Date:** 2026-07-15

**Context:** Takt work must remain reviewable and tied to backlog items without
adding unnecessary long-lived integration branches to a small local-first
project.

**Decision:** Start short-lived `feature/T-...` or `fix/T-...` branches from an
up-to-date `main`, keep each branch scoped to one ticket, use imperative
ticket-prefixed commits, and merge through pull-request review after acceptance
criteria and limitations are visible. Developers move their tickets through
`To Do`, `In Progress`, and `Review` as work advances; `Done` requires the
project's Definition of Done and accepted integration.

**Rationale:** This keeps `main` reproducible, PR diffs focused, and progress
visible without permanent branch drift.

**Alternatives considered:** A permanent `dev`/GitFlow branch was considered but
rejected for the current scale because there is no separate staging/release
train. Stacked feature branches may be used deliberately for dependent work but
are not the default.

**Consequences:** Later work normally waits for or rebases onto the merged
dependency. PRs reference tickets, and task status must reflect actual review
and validation rather than coding completion alone.

**Related files:** [`../CONTRIBUTING.md`](../CONTRIBUTING.md),
[`development.md`](development.md), [`tasks.md`](tasks.md).

### DEC-010 — Organize the API by feature with manual dependency injection

**Status:** Accepted

**Date:** 2026-07-17

**Context:** The API needs clear controller, application/service, and storage
boundaries, but T-002 has only three small HTTP features and no database or
complex object lifetimes.

**Decision:** Group HTTP behavior under feature modules and keep cross-cutting
configuration, HTTP middleware, and observability separate. Each data-backed
feature defines a repository port; `main.ts` manually composes concrete
adapters and services. Keep `app.ts` free of process startup and socket binding.

**Rationale:** Feature cohesion avoids a growing set of repository-wide layer
folders while repository ports preserve testability and future SQLite adapter
replacement. Manual composition provides dependency injection without adding
a container that the current application does not need.

**Alternatives considered:** A repository-wide layered structure and a DI
container were considered. Both add navigation or abstraction cost before the
project has enough features, lifetimes, or bindings to justify them.

**Consequences:** Controllers do not query storage directly. A DI container may
be reconsidered only when concrete composition complexity appears. The mock
adapters are replaceable and do not imply a database implementation.

**Related files:** [`architecture.md`](architecture.md),
[`../apps/api/README.md`](../apps/api/README.md),
[`../apps/api/src/main.ts`](../apps/api/src/main.ts).

### DEC-011 — Use Zod as the runtime browser/API contract validator

**Status:** Accepted

**Date:** 2026-07-17

**Context:** TypeScript types disappear at runtime, while both request inputs
and browser-facing payloads must preserve strict units, missing states,
provenance, and explicit data-status semantics.

**Decision:** Define strict Zod schemas in `@paragliding-forecasts/contracts`
and infer their TypeScript types. Use them to validate API requests and outgoing
payloads. Use Zod independently at API startup to validate only environment
variables the API currently consumes.

**Rationale:** One executable contract prevents static interfaces and runtime
validation from drifting and gives the future web workspace the same payload
semantics as the API.

**Alternatives considered:** Hand-written guards and type-only interfaces were
rejected because they duplicate logic or provide no runtime guarantee. Other
schema libraries were viable but offered no project-specific advantage.

**Consequences:** Contract changes require schema tests and compatibility
review. Database schemas remain a separate language-neutral boundary and must
not import TypeScript implementation details. `dataStatusSchema` is the
canonical five-state definition; the available-value schema is derived by
excluding `missing` and is used in a discriminated union whose missing branch
requires null value/confidence and an explicit reason.

**Related files:** [`../packages/contracts/README.md`](../packages/contracts/README.md),
[`../packages/contracts/src/index.ts`](../packages/contracts/src/index.ts),
[`../apps/api/src/config/env.ts`](../apps/api/src/config/env.ts).

### DEC-012 — Use TSX and Vitest for the initial API development loop

**Status:** Accepted

**Date:** 2026-07-17

**Context:** T-002 needs a real TypeScript watch command, production-oriented
compiled output, and fast automated coverage at unit, HTTP integration, and
real-socket levels.

**Decision:** Use TSX for local TypeScript watch execution, `tsc` with NodeNext
ESM for build/type checking, Vitest as the shared test runner, Supertest for
in-memory Express integration tests, and Vitest's V8 provider for source-wide
coverage with enforced workspace thresholds. Use shared ESLint and Prettier
tooling at the npm workspace root.

**Rationale:** This provides a small, Node.js 24-compatible toolchain with
honest root commands and no test-only server architecture.

**Alternatives considered:** Node's built-in test runner was viable but would
require more local test ergonomics and setup for the same current coverage.
Running TypeScript directly in production was rejected in favor of verifying
compiled output.

**Consequences:** Root scripts must propagate child failures and contracts must
build exactly once before an API build consumes them. Coverage configuration
must include unimported source files and fail below the recorded thresholds.
Future web tooling may reuse the shared quality tools but owns its own
runtime/build dependencies.

**Related files:** [`development.md`](development.md),
[`../package.json`](../package.json),
[`../apps/api/package.json`](../apps/api/package.json).

### DEC-013 — Use Pino logging and Problem Details HTTP errors

**Status:** Accepted

**Date:** 2026-07-17

**Context:** The local API needs request correlation and useful diagnostics
without `console.log`, secret leakage, ad hoc status bodies, or exposing
unexpected exceptions.

**Decision:** Use Pino and `pino-http` for structured application/request logs,
redact credential-bearing headers, and correlate logs with `X-Request-Id`.
Return globally handled `application/problem+json` errors with stable project
codes and safe details.

**Rationale:** Structured logs remain machine-readable outside development,
while one documented error shape gives the future dashboard reliable behavior
for validation, not-found, and internal failures.

**Alternatives considered:** Console logging and route-local error bodies were
rejected because they drift and are difficult to query or sanitize.

**Consequences:** New routes use the shared error path and must not serialize
raw exceptions. Stable problem type/status/title metadata is centralized by
problem code and validated as a one-to-one contract. Sensitive logging fields
require tests through the real `pino-http` serializer when added.

**Related files:** [`../apps/api/README.md`](../apps/api/README.md),
[`../apps/api/src/observability/logger.ts`](../apps/api/src/observability/logger.ts),
[`../packages/contracts/src/problem-details.ts`](../packages/contracts/src/problem-details.ts).

### DEC-014 — Separate internal numeric site IDs from public slugs

**Status:** Accepted

**Date:** 2026-07-20

**Context:** The initial T-002 contract used lowercase location slugs as
`siteId`. The project brief refers to `site_id` relationships across weather,
predictions, and alerts, while site names, aliases, launch clusters, and region
definitions can evolve. The browser also needs a readable and stable lookup
value before persistence is implemented.

**Decision:** Represent site identity with a positive safe-integer `id` and a
separate unique lowercase `slug`. Return both from the sites API, select
forecasts with the `siteSlug` query parameter, and pass the numeric ID through
the forecast repository boundary. Keep the current deterministic IDs in the
in-memory catalog; the future persistence owner must define a `sites` table and
preserve or deliberately migrate that seed mapping.

**Rationale:** Numeric IDs are suitable relationship keys and do not change
when a public slug is renamed. Slugs remain readable API lookup keys and avoid
exposing database navigation as the user-facing selector contract.

**Alternatives considered:** Keeping the slug as both natural primary key and
public identifier is valid for a small immutable catalog, but it couples every
future foreign key to naming changes. Looking forecasts up by numeric ID alone
was rejected because it gives the browser an opaque location selector and
unnecessarily exposes persistence identity at the HTTP boundary.

**Consequences:** T-003 and later frontend work consume `site.slug` for lookup
and may retain `site.id` for identity. T-009 may refine names, aliases, and
region definitions without rewriting prediction relationships. T-002 still
does not select a SQLite access layer or implement schema/migrations.

**Related files:** [`architecture.md`](architecture.md),
[`../packages/contracts/src/sites.ts`](../packages/contracts/src/sites.ts),
[`../packages/contracts/src/forecast.ts`](../packages/contracts/src/forecast.ts),
[`../apps/api/src/modules/sites/in-memory-site.repository.ts`](../apps/api/src/modules/sites/in-memory-site.repository.ts).

### DEC-015 — Add dashboard-specific forecast read models

**Status:** Accepted

**Date:** 2026-07-21

**Context:** The approved dashboard needs one selected-location overview,
several default location cards, and five compact date cards. Fetching the
detailed forecast once per component would duplicate data and couple UI layout
to storage queries. The date strip no longer needs arrows or historical
pagination.

**Decision:** Keep the detailed `GET /api/v1/forecasts` lookup for the later
location/date page. Add `GET /api/v1/forecasts/summaries` with one date and one
CSV list of one through seven unique site slugs, returning one item per site in
numeric-ID order. Add `GET /api/v1/forecasts/days` with only a site slug,
returning exactly the five Europe/Sofia calendar dates centered on today and
only the 100+ km metric per slot. Do not add cursor, offset, limit, anchor, or
direction fields to the dashboard date-preview contract.

The React dashboard will own these requests at route level: fetch sites once,
deduplicate the selected/default summary slugs into one request, index results
by slug, and make one separate days request for the selected site. Cards receive
data as props and do not issue their own requests.

**Rationale:** These shapes match the information density and interactions of
the approved dashboard while keeping network work bounded and storage details
out of React components. Fixed calendar slots make missing dates visible
without pagination state.

**Alternatives considered:** One detailed request per card was rejected because
it over-fetches top drivers and repeats HTTP work. A monolithic dashboard
endpoint was rejected because site metadata, multi-site summaries, and the
selected-site date strip have different cache and refresh triggers. Cursor- or
offset-based date pagination was removed after client review.

**Consequences:** Summary input is strict and duplicate-free; output order is
ID-based rather than request-based. Missing detailed forecasts return `404`,
missing summary records remain `200` items, and missing day records remain
`200` metrics in their fixed slots. The mock snapshot's startup-date limitation
must stay documented until persistence replaces it.

**Related files:** [`architecture.md`](architecture.md),
[`../apps/api/README.md`](../apps/api/README.md),
[`../packages/contracts/src/dashboard-forecasts.ts`](../packages/contracts/src/dashboard-forecasts.ts).

### DEC-016 — Expose provisional map coordinates and confirm Pastrina spelling

**Status:** Accepted

**Date:** 2026-07-21

**Context:** T-004 needs all seven locations selectable from the dashboard map
before T-009 performs field-grade coordinate and catchment validation. The
earlier `Pastrona` label was confirmed to be misspelled.

**Decision:** Add latitude and longitude directly to each site response, retain
the existing numeric IDs, sort the catalog by `id ASC`, and do not add a
`dashboardOrder` field. Rename site ID 6 to `Pastrina` with slug `pastrina`.
Use the agreed provisional coordinates only for initial map placement.

**Rationale:** Coordinates are domain metadata required by any map client,
while a dashboard-specific ordering field would encode current presentation in
the site model. Keeping ID 6 avoids unnecessary identity churn during the
spelling correction.

**Alternatives considered:** Hard-coding map coordinates in React and adding a
separate dashboard order were rejected because both duplicate or leak domain
metadata into presentation. Waiting for T-009 would block the initial selector.

**Consequences:** The site contract now requires bounded geographic
coordinates. T-009 must still verify exact points, aliases, and radii before
ingestion or geographic matching treats them as authoritative.

**Related files:** [`project-brief.md`](project-brief.md),
[`../packages/contracts/src/sites.ts`](../packages/contracts/src/sites.ts),
[`../apps/api/src/modules/sites/in-memory-site.repository.ts`](../apps/api/src/modules/sites/in-memory-site.repository.ts).

### DEC-017 — Use a focused React dashboard stack with Leaflet

**Status:** Accepted

**Date:** 2026-07-22

**Context:** T-003-T-005 need a shareable selected site/date, validated API
data, a bespoke responsive visual system, and a real map with zoom, pan,
labeled pins, and location selection. The dashboard has only two canonical
selection values and three bounded server reads, so a general-purpose client
state store or component framework would add more concepts than the current
scope requires.

**Decision:** Keep `site` and `date` in React Router search parameters and use
TanStack Query for server state. Use native `fetch` and validate every
successful response with the Zod schemas exported by
`@paragliding-forecasts/contracts`. Keep transient UI state local rather than
creating a Redux, Zustand, or custom global Context store.

Style the application with SCSS Modules, Sass `@use`, and one CSS-custom-
property theme. Use the self-hosted Inter family throughout the MVP. Build the
interactive location selector with Leaflet through React Leaflet. Use
OpenStreetMap Standard raster tiles only for the low-volume local MVP, keep the
tile source and attribution centralized/configurable, follow the tile usage
policy, and provide an accessible HTML location selector and tile-failure
fallback.

**Rationale:** This separates shareable browser navigation, cached server data,
and transient presentation state without duplicating sources of truth. SCSS
Modules support the supplied custom design while retaining component scope and
reusable theme tokens. Leaflet provides the required map interactions and
selectable named markers without Google Maps account, billing, or provider
lock-in.

**Alternatives considered:** Raw `useEffect`/`useState` fetching was not chosen
because it would require custom cancellation, stale-response, cache, retry, and
error logic. Redux, Zustand, and a custom dashboard Context were not chosen
because the URL and TanStack Query already own the relevant state. Tailwind and
Bootstrap were not chosen because the supplied visual language is small and
bespoke; both would add a second styling vocabulary, and Bootstrap would also
require substantial visual overrides. Google Maps was not chosen because it
adds billing/account and vendor coupling. A hand-built SVG map was rejected
because it would not provide a real navigable basemap. MapLibre remains a
future option if vector maps become a concrete requirement.

**Consequences:** Web dependencies belong to `apps/web` and must be version-
locked through the root npm lockfile. Route-level query ownership follows
DEC-015; presentational cards do not fetch. URL normalization must distinguish
history `replace` from user-navigation `push`. The browser must never duplicate
shared response schemas. Public OSM tiles require network access, visible
attribution, policy compliance, and have no availability guarantee. T-008 owns
the browser smoke implementation, while T-009 still owns authoritative site
coordinates.

**Related files:** [`handoff.md`](handoff.md),
[`../apps/web/README.md`](../apps/web/README.md),
[`architecture.md`](architecture.md), [`../README.md`](../README.md).

### DEC-018 — Add a provisional detailed forecast-input read model

**Status:** Accepted

**Date:** 2026-07-24

**Context:** T-006/T-007 need to expose the weather and atmospheric context
behind a detailed mock prediction before the persistence, ingestion, and final
weather-feature work is implemented. The detailed page also needs a reliable
way to distinguish mock, manually loaded, baseline, real, and missing inputs.

**Decision:** Extend only the single-site/date `ForecastResponse` with strict
`forecastInputs`. Each input is an available-or-missing value with explicit
status and units in its field name; the object additionally carries source-run
time and provenance. It covers the project brief's temperature, boundary-layer,
wind, humidity, instability, cloud, precipitation, pressure, and convergence
groups. The existing detailed route owns this request; dashboard summaries and
five-day previews remain unchanged. `topDrivers` remains an ordered string
array, and previous-run comparison values are deliberately not added to the API.

**Rationale:** The screen can show inspectable mock evidence now without
inventing storage, model-run history, driver categories, or a second browser
endpoint. Field-level missing states prevent unavailable input from becoming a
plausible numeric zero.

**Consequences:** The contract is a browser read model, not a SQLite schema or
the final weather-feature vocabulary. T-017 remains responsible for final
feature definitions/units and a later persistence owner must map those values
explicitly. The detail UI must label synthetic values and keep its five-output
`Unchanged` comparison as a static placeholder until real repeated model runs
exist.

**Related files:** [`../packages/contracts/src/forecast.ts`](../packages/contracts/src/forecast.ts),
[`../apps/api/src/modules/forecasts/mock-forecast.repository.ts`](../apps/api/src/modules/forecasts/mock-forecast.repository.ts),
[`../apps/web/src/routes/forecast-details/forecast-details-route.tsx`](../apps/web/src/routes/forecast-details/forecast-details-route.tsx).

### DEC-019 — Use Playwright Chromium for local browser smoke coverage

**Status:** Accepted

**Date:** 2026-07-25

**Context:** Vitest, React Testing Library, and MSW validate the web client's
logic and rendered semantics, but cannot prove that the local API, Vite bundle,
React application, browser routing, and HTTP requests work together in a real
browser. T-008 requires a small Takt 1 browser proof for both the dashboard and
the detailed forecast route.

**Decision:** Add `@playwright/test` as an `apps/web` development dependency
and run one Chromium project. Playwright starts the compiled local API and Vite
separately on the normal local ports, waits for both to be ready, and runs two
headless smoke scenarios: dashboard forecast cards, then dashboard-to-detail
navigation and return. Provide separate `test:browser`, `test:browser:headed`,
and `test:browser:ui` commands. Failure-only trace and screenshot artifacts are
ignored; visual baselines, cross-browser coverage, map interaction, and pixel
comparison are out of scope. Block OSM tile requests so the forecast smoke does
not depend on the public tile service.

**Rationale:** Playwright provides real Chromium execution, accessible
role/label locators, automatic waiting, and lifecycle-managed local servers
without a second test framework or a test-only application architecture. A
focused smoke suite catches integration failures that jsdom cannot, while
keeping the local Takt 1 gate small and deterministic.

**Alternatives considered:** Cypress and Selenium would introduce a larger
parallel test stack. Vitest browser mode would reuse the runner but does not
offer the same focused local multi-process E2E workflow for this scope.

**Consequences:** Contributors install the version-matched Chromium binary with
`npm run test:browser:install` before running browser coverage. The regular
`npm test` and V8 coverage commands remain separate from this browser suite.
Ports `3000` and `5173` must be free. Browser smoke validation passed on
2026-07-25 (`2 passed`) and moved T-008 from `In Progress` to `Review`; it
remains a separate check from the regular unit, integration, and component test
commands.

**Related files:** [`../apps/web/playwright.config.ts`](../apps/web/playwright.config.ts),
[`../apps/web/test/browser/dashboard.smoke.spec.ts`](../apps/web/test/browser/dashboard.smoke.spec.ts),
[`../apps/web/README.md`](../apps/web/README.md).

### DEC-020 - Use a phased Drizzle-owned SQLite foundation for flight data

**Status:** Accepted

**Date:** 2026-07-30

**Context:** T-012 is the first persistence task. The product is TypeScript-
first at its browser/API boundary, while Python owns permitted ingestion and ML
batch work. The next task must establish a durable SQLite schema without
prematurely freezing weather, prediction, model, or alert structures that have
their own later discovery/design tasks.

**Decision:** Use Drizzle ORM and Drizzle Kit in a new
`packages/database` TypeScript workspace as the sole owner of SQLite schema
DDL and migration history. T-012 creates only the Takt 2 persistence
foundation: `sites`, source-specific site aliases/takeoff mappings,
`ingestion_runs`, and canonical `flight_records`. The exact physical field
design remains a T-012 deliverable and must be documented and tested before the
task is completed.

Do not create weather features, soundings, processed feature sets, model runs,
predictions, alerts, or a generic future-data schema in T-012. Their owning
tasks add migrations later. The selected flight source for Takt 2 is XCContest,
but the storage schema remains source-neutral through fields such as source
system, source record identity, canonical URL, raw takeoff evidence, and
permission/provenance metadata.

Python ingestion/ML code may write to the migrated SQLite file through a
non-migrating batch persistence adapter after validation. It must not run
Alembic or any other migration tool, declare a competing schema, or become a
public HTTP service. The API reads through feature repository adapters and
continues to own browser-facing contracts.

**Rationale:** This keeps one migration history and one physical schema while
letting Python use the data/scientific ecosystem where it has clear value. A
phased schema keeps the T-012 reviewable, enables T-013 to persist a validated
flight sample, and avoids inventing final weather/model fields before T-017,
T-018, and the modeling tasks define them.

**Alternatives considered:** Creating every table from the initial project
brief now was rejected because it would make unvalidated weather, prediction,
and alert assumptions durable too early. A separate Python ORM/migration system
was rejected because two DDL authorities could drift. Sending every Python
batch output through a TypeScript importer was rejected for the MVP because it
adds an unnecessary process boundary; validated Python batch writes can use the
same SQLite schema directly.

**Consequences:** A T-013 collector/importer must preserve an immutable raw
artifact, normalize and validate it, resolve a canonical project site, decide
duplicates, and then write accepted records to `flight_records`. A canonical
accepted record retains both the raw XCContest takeoff name/ID and a foreign key
to `sites`; ambiguous records go to an interim quarantine rather than receiving
a guessed site ID. T-014 owns duplicate/traceability behavior and T-015 owns
sanitized frozen parser fixtures. The local SQLite file stays ignored under
`data/local`.

**Related files:** [`architecture.md`](architecture.md),
[`handoff.md`](handoff.md), [`tasks.md`](tasks.md),
[`../data/README.md`](../data/README.md),
[`../services/ml/README.md`](../services/ml/README.md).

### DEC-021 — Finalize the normalized T-012 flight foundation schema

**Status:** Accepted

**Date:** 2026-08-02

**Context:** DEC-020 selected Drizzle-owned SQLite and bounded the T-012 scope,
but left the physical schema as a ticket deliverable. The source research,
confirmed seven-site coordinates, supplied XCContest list-page evidence, and
schema review established the needed normalisation and provenance rules.

**Decision:** T-012 creates only `flight_sources`, `sites`,
`source_site_mappings`, `ingestion_runs`, and `flight_records`, as specified in
the accepted T-012 implementation plan supplied during the task. The model is
3NF: source takeoff identity and matching evidence live in an immutable mapping
row; a canonical flight stores the mapping foreign key rather than repeating
site, token, source name, match method, match distance, or distance band.

Accepted flights use `(source_id, source_flight_id)` as their unique external
identity, `takeoff_at_utc` as the single stored event time, canonical scored
distance in kilometres, an optional track URL, and metadata/track validation
level. A source ID remains on the flight row so that the cross-run unique
constraint and composite source-consistency foreign keys are enforceable in
SQLite. `distance_band` is derived at read time.

Run provenance uses an immutable raw-artifact manifest outside SQLite. The run
stores the manifest path/hash, permission flags/reference, source scope URL,
pipeline version, lifecycle timestamps, and outcome counters. Per-artifact
retrieval times and optional ETags remain inside that manifest; no run-level
ETag or retrieval timestamp is stored.

Drizzle/Drizzle Kit remain the sole DDL and migration authority. Python uses
standard-library `sqlite3` only after migration and never owns schema history.

**Consequences:** The first migration creates the five tables and their
constraints/indexes; a second seed migration inserts the seven canonical sites
and XCContest source. There are no speculative weather/model/alert tables,
source aliases without approved evidence, raw payload rows, pilot data,
landing coordinates, score points, linear/tracklog distances, or track-status
column.

**Related files:** [`T-012-flight-schema.drawio`](T-012-flight-schema.drawio),
[`architecture.md`](architecture.md), [`handoff.md`](handoff.md),
[`../data/README.md`](../data/README.md), [`../CONTRIBUTING.md`](../CONTRIBUTING.md).

### DEC-022 - Collect XCContest list pages through the permitted rendered UI boundary

**Status:** Accepted

**Date:** 2026-08-04

**Context:** T-010 established that XCContest flight-list data is dynamically
rendered and that undocumented backend calls, session values and challenge
bypass must not be used. For the present T-013 work, the project owner has
confirmed an ordinary, low-volume browser workflow for the public flights page.
The first implementation needs raw evidence without prematurely owning the
parser, validation, matching, duplicate or persistence responsibilities.

**Decision:** The T-013 collector uses Playwright Chromium only through the
rendered XCContest controls and table. For every requested season it selects
the `BG` country and `FAI3` (`PG *`) category, establishes non-increasing
scored distance order through the rendered length control, then uses the
rendered Next pager rather than calculating page URLs. It paces source state
transitions by at least three seconds, captures the exact rendered `#flights`
fragment once per page, and stops after the first captured page containing a
distance below 100 km. A full raw page is retained even when its final rows
are below the threshold; a later parser must exclude those rows from the
accepted dataset.

The command defaults to headless execution and offers `--headed` and
`--slow-mo-ms` for manual local inspection. It accepts one or more explicit
`--season` values and a fail-closed `--max-pages` safety cap. It does not accept
or persist a permission-reference argument. The later database-import slice
owns the `ingestion_runs` placeholder required by the accepted schema.

The collector writes ignored immutable raw fragments and a manifest under
`data/raw/xccontest/<run-key>/`, with ignored local progress or failure state
under `data/interim/xccontest/<run-key>/`. It must not call undocumented
backend endpoints, retain cookies/tokens, bypass login/consent/Cloudflare or
CAPTCHA, download IGC/track files, retain pilot identity, parse/normalize
flights, assign sites, decide canonical duplicates, or write SQLite records.

**Rationale:** Browser control interaction follows the scope explicitly
authorised for this project, while preserving exact source evidence for a
separate parser run. A source-provided pager avoids a brittle dependence on the
current hash/offset convention. The threshold and page cap reduce collection
volume without silently dropping potentially qualifying pages.

**Consequences:** Collector tests use a fake UI driver and synthetic fragments,
not a frozen source fixture. T-014 remains responsible for canonical duplicate
and persisted source-traceability behavior; T-015 remains responsible for
sanitized frozen parser fixtures. On 2026-08-04, the available headless browser
did not render a visible flight table, so live success is unverified. A
developer must perform a permitted `--headed` run in a normal browser
environment; an interstitial or challenge must be handled only by the ordinary
user flow, never bypassed.

**Related files:** [`../services/ml/README.md`](../services/ml/README.md),

[`handoff.md`](handoff.md), [`tasks.md`](tasks.md),
[`T-010-xccontest-research-report.md`](T-010-xccontest-research-report.md).

### DEC-023 - Partition saturated XCContest first-page views through visible filters

**Status:** Accepted

**Date:** 2026-08-06

**Supersedes:** the pagination portion of DEC-022.

**Context:** In the permitted ordinary browser workflow, XCContest rendered the
first BG/PG list successfully but did not refresh its table after the
source-provided pager action. Opening its offset fragment directly or attempting
to work around an interstitial/challenge is outside the approved boundary.
However, the rendered category, date, and sortable-table controls continue to
operate normally. A first page contains at most 100 rows, so a distance-sorted
page whose final row is still at least 100 km may omit qualifying flights.

**Decision:** For each selected season, collect one `BG` + `PG *` view in
descending distance order. If it is saturated, collect the exact disjoint solo
PG classes `CCC`, `EN D`, `EN C`, `EN B`, and `EN A`, again in descending
distance order. Only a saturated exact class is further divided by every date
offered in the rendered date control. For every still-saturated
class-and-date view, collect pilot, points, and airtime in both source-provided
orders as a best-effort supplement. Do not use the pager, calculate offset
URLs, call undocumented endpoints, or open concurrent tabs.

All source state transitions remain paced by at least three seconds. The
collector stores a separate raw fragment per nonempty category/date/sort view,
and the manifest records its scope. It records a `saturated_unresolved` season
status when a class-and-date view remains saturated even after supplementary
sorts; a successful command must surface that status as incomplete coverage.
It must not claim that alternate sort orders establish exhaustive collection.

**Rationale:** Exact classes create a smaller, non-overlapping partition than
the nested starred classes. Date partitioning is used only when necessary, which
keeps normal low-volume runs small. Alternate sorting may expose additional
records without relying on a prohibited navigation mechanism, but it is not a
completeness proof.

**Consequences:** `--max-pages` is replaced by a fail-closed `--max-views` cap
for all rendered views in a run. The raw collector still does not normalize,
retain pilot identity as an accepted field, deduplicate canonical records,
assign sites, or write SQLite. It may retain raw visible-row evidence and count
repeated source IDs so downstream parsing can prove coverage; it must not drop
overlapping raw observations. The T-013 parser/normalizer owns same-run collapse
by XCContest source flight ID before site assignment, while T-014 hardens
cross-run idempotency, conflict detection, and persisted traceability. T-015
scope remains unchanged. A developer must manually verify a permitted headed
run in a normal desktop browser before treating any live sample as validated.

**Related files:** [`../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/collector.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/collector.py),
[`../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/browser.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/browser.py),
[`../services/ml/README.md`](../services/ml/README.md),
[`handoff.md`](handoff.md).

### DEC-024 - Derive XCContest country scope from all canonical sites

**Status:** Accepted

**Date:** 2026-08-06

**Supersedes:** the hard-coded `BG` country selection in DEC-022 and DEC-023.

**Context:** The collector originally fixed its visible XCContest country filter to
Bulgaria. The canonical `sites` table already carries ISO2 country codes and is the
authoritative project scope. Future sites in other countries must expand source collection
without a collector code edit, while inactive sites remain relevant historical evidence.

**Decision:** Before a collector run creates a browser or raw-artifact directory, Python
uses only standard-library `sqlite3` to open the Drizzle-migrated SQLite file read-only.
It accepts only a relative `file:` URL below repository `data/`, opens it with `mode=ro`,
enables foreign keys, and neither creates a database nor runs DDL or migrations. URL
precedence is CLI `--database-url`, then `DATABASE_URL`, then
`file:./data/local/paragliding.db`. It reads every distinct country using
`SELECT DISTINCT country_code_iso2 FROM sites ORDER BY country_code_iso2`; `is_active`
does not filter this scope. An empty, invalid, unreadable, or unmigrated result fails
closed before browser interaction or artifact creation.

The collector processes each requested `season × country` target sequentially in one
browser session. Country is explicitly selected through the rendered source UI and is
verified against the selected filter and each row launch country. The global `--max-views`
cap remains fail-closed across the complete multi-country run. Manifest schema v2 records
the `all_sites` country scope, per-target statuses, and country-aware artifacts/checkpoints;
the collector version is `xccontest-collector/2`. Existing ignored raw evidence stays
immutable, and later parser work must accept legacy BG-only manifests as well as v2.

**Version policy:** Every change to collector behaviour, browser/source interaction, raw
evidence, run metadata, or CLI contract must increment `collector_version`. Every change
to manifest fields, shape, semantics, or compatibility must increment
`manifest_schema_version`. A collector change without the applicable version bump, focused
tests, and README/decision update is incomplete.

**Rationale:** Reusing the canonical database scope makes country expansion data-driven
without introducing another migration authority or Python dependency. Read-only discovery
prevents an attempted collection from silently creating an empty database or collecting an
accidental fallback scope. Explicit country provenance makes a multi-country raw run
auditable before parsing and persistence exist.

**Consequences:** Adding a site in a new country intentionally expands subsequent source
workload. The collector still does not parse, normalize, match sites, deduplicate, or write
accepted records. T-013 remains in progress; T-014 and T-015 retain their existing scopes.

**Related files:** [`../services/ml/README.md`](../services/ml/README.md),
[`../services/ml/src/paragliding_forecasts_ml/storage/sqlite.py`](../services/ml/src/paragliding_forecasts_ml/storage/sqlite.py),
[`handoff.md`](handoff.md), [`tasks.md`](tasks.md).

### DEC-025 - Use durable artifacts between versioned XCContest ingestion stages

**Status:** Accepted

**Date:** 2026-08-07

**Context:** The collector needs in-memory row values for collection coverage,
threshold, and country checks, while parsing must be replayable after the
browser process exits. A real manifest-v2 run also demonstrated that current
and archived XCContest seasons can expose different canonical detail URL path
forms. Passing collector-only Python objects directly into later ingestion
stages would make replay, audit, and failure recovery depend on one process and
would bypass the immutable evidence boundary.

**Decision:** The exact saved HTML fragments plus their versioned manifest are
the durable collector-to-parser interface. `RowObservation` remains a minimal
ephemeral collector-control model and is not a normalized ingestion payload.
The offline parser reads the immutable artifacts, verifies compatible manifest
metadata/hashes/counters, and writes versioned language-neutral staging output.
Separate stage commands are the current operational interface. A future single
ingestion command may orchestrate them, but stages must communicate through run
keys and durable artifacts or staging outputs rather than shared in-memory
objects.

Parser output versions are independent from collector and manifest versions.
Any change to accepted raw compatibility, selectors, parsing/normalization,
output semantics, deduplication/conflict behaviour, staging layout, or CLI
contract increments `PARSER_VERSION`, writes to a new non-overwriting
`parser-vN` directory, and updates focused compatibility tests and
documentation. Parser v2 accepts legacy/v1 and complete manifest-v2 input.

**Rationale:** Immutable stage boundaries preserve source evidence, allow
offline replay without another source request, make partial-run recovery
possible, and prevent transient browser models from becoming an undocumented
pipeline contract. Independent versioning makes old parser results auditable
while allowing current source variants to be handled explicitly.

**Consequences:** Collector DOM selectors and parser selectors share one source
module, but only the parser owns normalization. `CollectionReport` is a compact
command summary; per-artifact and per-target detail remains only in the manifest.
Version identifiers live in source-specific `versions.py`, while manifest compatibility
policy remains in `manifest.py`. A one-command ingestion wrapper must not skip raw
artifact creation. Existing `parser-v1` staging remains
untouched; parser v2 writes a separate directory. Validation/site mapping and
SQLite persistence remain later T-013 slices.

**Related files:** [`../services/ml/README.md`](../services/ml/README.md),
[`../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/selectors.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/selectors.py),
[`handoff.md`](handoff.md).

### DEC-026 - Configure geographic catchments for every initial launch site

**Status:** Accepted

**Date:** 2026-08-08

**Context:** Source list rows can expose launch coordinates that are near, but not bit-for-bit identical to, canonical launch coordinates. The initial T-009 locations need a deliberate tolerance for site-mapping proposals without reclassifying launch areas as broad regions.

**Decision:** Keep Sofia - Vitosha (Kominite), Zlatitsa, Sopot, Nevsha, Shumen, and Pastrina as `launch_area` sites and set their `catchment_radius_km` values to 5. Keep Dobrich as a `region` with its existing 30 km radius. Geographic matching considers every same-country site with a non-null radius; it does not branch on `site_type`. A coordinate inside exactly one configured radius is a strong mapping proposal, but remains quarantined until a human approves a `source_site_mapping` row.

**Rationale:** This supports ordinary coordinate drift around known launches while retaining a conservative reviewed-mapping gate. The existing schema already validates the radius independently of `site_type`, so no DDL change is needed.

**Consequences:** A reviewed custom Drizzle data migration applies the six 5 km values to existing and fresh databases. Matching code must use inclusive Haversine distance checks, quarantine overlaps, and never call an external geocoder. API/UI contracts remain unchanged because catchments are ingestion configuration.

**Related files:** [`../packages/database/src/schema.ts`](../packages/database/src/schema.ts), [`../packages/database/drizzle/20260808175017_set_launch_area_catchments/migration.sql`](../packages/database/drizzle/20260808175017_set_launch_area_catchments/migration.sql), [`handoff.md`](handoff.md).

### DEC-027 - Review source-site mappings before flight acceptance

**Status:** Accepted

**Date:** 2026-08-08

**Context:** XCContest parser staging preserves source launch name, optional point coordinates, and current opaque site-token URLs, but no source string or nearby coordinate may silently assign a canonical project site.

**Decision:** The site-mapping command creates ignored, grouped JSONL proposals and never writes mappings automatically. A reviewed JSONL file explicitly creates `provisional` or `approved` rows in `source_site_mappings`; approval requires a verification reference and timestamp. The validator accepts only approved mappings. It derives coordinate suggestions from every same-country site with a configured catchment radius, quarantines overlap or unknown evidence, and writes versioned accepted/quarantine/report outputs keyed by a mapping snapshot hash.

**Consequences:** Validation communicates only through parser-v2 JSONL, SQLite mapping rows, and versioned interim files. It neither contacts XCContest nor writes ingestion provenance or flight records; a later T-013 persistence slice owns those writes. Any change to source matching, proposal, review, or validation output semantics increments the corresponding mapping or validation version.

**Related files:** [`../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/site_mapping.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/site_mapping.py), [`../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/validator.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/validator.py), [`../services/ml/README.md`](../services/ml/README.md).

### DEC-028 - Default XCContest collection to conservative source pacing

**Status:** Accepted

**Date:** 2026-08-11

**Context:** XCContest does not publish an official numerical rate limit for the permitted
rendered-browser workflow. Repeated local collector runs without a conservative delay resulted
in an apparent IP-specific server failure. Playwright `slow_mo` delays browser actions, but it is
not a source-rate-limit guarantee.

**Decision:** Pace every browser navigation and source-changing rendered-control operation by
30 seconds by default. The collector accepts a configured source delay no lower than three
seconds; a value below 30 requires an explicit `--acknowledge-rate-limit-risk` flag and is
recorded in manifest schema v3. `--slow-mo-ms` remains debugging-only. The collector uses one
sequential browser session, opens no parallel tabs, does not retry failed source operations, and
stops for manual inspection on an unsuccessful navigation, challenge, or missing table. It does
not rotate IPs, use proxies, or bypass source controls.

**Consequences:** Collector v3 and manifest schema v3 record the effective pacing policy while
parser compatibility retains immutable legacy and v2 raw runs. Thirty seconds is a conservative
operational default, not a published XCContest guarantee. Developers must stop rather than retry
when the source presents an access failure.

**Related files:** [`../services/ml/README.md`](../services/ml/README.md),
[`../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/browser.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/browser.py),
[`handoff.md`](handoff.md).

### DEC-029 - Gate one-command XCContest persistence on mapping review

**Status:** Accepted

**Date:** 2026-08-11

**Context:** The T-013 collector, parser, proposal, validator, and persistence slices already
communicate through immutable raw/interim artifacts. A new top-level command should reduce
operator steps without auto-approving site mappings or persisting a partial mapping decision that
cannot safely be amended before T-014's cross-run idempotency policy.

**Decision:** `xccontest-ingest fresh` performs preflight, collection, parsing, proposal, and
validation sequentially. It automatically creates the read-only mapping proposal artifact, but
never auto-approves mapping evidence. It persists immediately only when validation has no
mapping-actionable quarantines and at least one approved record. Otherwise it exits with the
explicit `awaiting_mapping_review` status before writing canonical flights. After a human completes
the standard sibling reviewed mapping-decision file, `xccontest-ingest resume --run-key <uuid>`
performs only offline reusable stages, transactionally applies that file when present, reloads the
mapping snapshot, creates or verifies validation output, and persists exactly once. A rejection in
the standard sibling review file resolves only the matching proposal evidence:
it remains quarantined and is excluded from persistence, but does not block the approved subset. New,
unresolved, ambiguous, provisional, or country-mismatched mapping evidence still blocks the run. An
explicit `--persist-approved-only` permits a reviewer to retain mapping-actionable
quarantines and persist the approved subset; this forfeits adding the remaining records to that
persisted run until T-014.

**Consequences:** Every stage preserves its current non-overwriting raw/interim directory and
SHA-256 contract. A new mapping snapshot gets a separate `validation-v2/<snapshot>/` directory;
parser artifacts are not recreated and the collector never runs during `resume`. Separate stage
commands remain supported for focused work and recovery. T-014 still owns duplicate/upsert and
retroactive traceability behavior.

**Related files:** [`../services/ml/README.md`](../services/ml/README.md),
[`../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/pipeline.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/pipeline.py),
[`handoff.md`](handoff.md).

### DEC-030 - Reconcile repeated XCContest source flights without silent overwrite

**Status:** Accepted

**Date:** 2026-08-12

**Supersedes:** the T-014 limitation in DEC-029 that `--persist-approved-only`
forfeits adding later approved records to that persisted run. DEC-029's
mapping-review gate remains accepted.

**Context:** The database already enforces `(source_id, source_flight_id)` as a
canonical source identity, while a run can be resumed after a partial approved
subset or a later run can legitimately observe the same flight. Rejecting all
repeats loses offline recovery; a generic upsert or replace could silently
change a source URL, site mapping, takeoff time, distance, duration, route, or
track evidence. T-014 also needs durable per-record quality/provenance notes
without expanding the validated T-012 schema speculatively.

**Decision:** Persistence compares every accepted normalized flight with the
canonical SQLite row for the same source identity before it writes. Exact
same-run evidence is a successful no-op. Cross-run exact duplicates revalidate
the existing canonical row and retain its original creator run. Missing duration,
track, or route information may be enriched only in the defined direction; a
lower-quality or missing incoming value cannot erase an existing known value.
A metadata-to-track validation upgrade is automatic, but not the reverse.

A changed source URL, approved site-mapping ID, takeoff timestamp, normalized
scored distance, two concrete distinct durations, two known distinct route
values, or two concrete distinct track URLs is a conflict. A conflict writes
non-overwriting, ignored `reconciliation-v1/<plan-sha256>` proposal/report
evidence under the run's interim directory and returns
`awaiting_reconciliation_review` without any database write. A complete sibling
JSONL decisions file must copy immutable proposal identity/fingerprints and give
each proposal either `keep_existing` or `accept_incoming`, plus an auditable
reference, reviewer, UTC review timestamp, and rationale. Invalid, stale, or
partial decisions fail closed. One valid reviewed transaction resolves all
conflicts and non-conflicts together.

The normal `fresh`/mapping-review/`resume` gate does not change. The explicit
`--persist-approved-only` path can now create a partial run; after mapping
review, offline resume reconciles prior accepted records and adds newly accepted
records under the same run rather than failing for duplicates.

`flight_records.source_flight_url` remains the chosen source link.
`flight_records.validation_notes` stores schema-v1 machine-verifiable JSON for
versions, mapping/accepted evidence hashes, artifact-reference count/hash,
derived quality flags, and reconciliation outcome/event/optional review
reference. `ingestion_runs.notes` stores append-only versioned persistence
events. Existing legacy notes are not destructively backfilled. No migration is
required because these existing text provenance fields are sufficient; Drizzle
remains the sole schema owner.

**Rationale:** This preserves the highest-value canonical record, allows safe
partial-run recovery and cross-run revalidation, makes a material contradiction
visible to a human, and retains enough hashes and references to audit the
choice without copying raw artifacts or pilot identity into SQLite.

**Consequences:** The persistence revision is `xccontest-persistence/3`.
Operators use the documented reconciliation proposal/decision workflow and
`xccontest-ingest resume` for resolution; neither path contacts XCContest.
Focused unit and migrated-temporary-SQLite integration tests cover enrichment,
preservation, no-op replay, cross-run duplicates, conflict atomicity, stale
decisions, reviewed resolution, and pipeline pause propagation. T-015 remains
responsible for committed sanitized parser fixtures.

**Related files:** [`../services/ml/README.md`](../services/ml/README.md),
[`../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/reconciliation.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/reconciliation.py),
[`../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/persistence.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/persistence.py),
[`handoff.md`](handoff.md).

### DEC-031 - Lock weather-source roles and canonical feature semantics

**Status:** Accepted

**Date:** 2026-08-16

**Context:** T-016 identified candidate historical forecast and reanalysis
sources, but generic provider documentation could not prove exact per-model
field availability, native units, null behavior, step semantics, terrain fit, or
payload cost. T-017 tested representative Bulgarian sites, weather cases, and
forecast leads, then parsed bounded GFS, ERA5, CERRA, and IGRA evidence and
exact hosted IFS HRES/ICON-EU responses.

**Decision:** Use GFS as the coarse exact long-history forecast comparator,
ICON-EU as the preferred recent regional profile forecast, and IFS HRES only as
a conditional high-resolution surface/PBL component rather than a sole source.
Use ERA5 as the long-history reanalysis baseline and CERRA only as an offline
terrain-resolution reanalysis comparator. Use IGRA as upper-air observational
validation, never as a forecast substitute. ERA5 is not a live fallback, and
CERRA's full-domain payload/queue cost precludes per-site live requests.

The T-017 machine-readable catalogue owns canonical weather names and units.
Native representations, model/run/valid/step times, grid point and model
elevation, missing metadata, and source licence/provenance remain mandatory.
Provider PBL/cloud base stay distinct from derived PBL/LCL. CIN is nullable and
normalized to a non-negative magnitude without hiding the native convention.
Thermal strength is not a renamed vertical velocity or square root of TKE;
convective velocity scale may be derived only from validated buoyancy flux and
boundary-layer depth. Wind may enter as native `u`/`v` or speed/direction, with
the counterpart derived and versioned.

**Consequences:** T-018 may implement the locked catalogue but must preserve
explicit `missing` and `derived` states and cannot assume every source supplies
every canonical field. ERA5 bitmap/sentinel handling is required. CERRA's
verified surface cloud fields are already percent, surface wind components must
be derived from native speed/direction, and direct CERRA PBL/cloud-base/CAPE/CIN
remain unavailable. A commercial release still requires owner confirmation of
provider licences, attribution, retention, and direct-source/archive operations.

**Related files:** [`T-017-weather-feature-spike-report.md`](T-017-weather-feature-spike-report.md),
[`weather-field-catalogue.json`](../services/ml/src/paragliding_forecasts_ml/ingestion/atmosphere/resources/weather-field-catalogue.json),
[`handoff.md`](handoff.md).

### DEC-032 - Implement GFS and ERA5 weather ingestion in T-018

**Status:** Superseded by DEC-053 for T-018 timing and delivery ownership

**Date:** 2026-08-17

**Context:** T-017 locks canonical weather semantics and source roles, but it
does not implement storage or source collectors. The project now needs one
complete, reproducible ingestion path before T-020: exact forecasts whose
historical and operational distributions match, plus a separately preserved
reanalysis baseline. A model trained on GFS snapshots cannot safely accept an
ICON-EU or IFS HRES snapshot merely because canonical names and units match.

**Decision:** T-018 implements the source-neutral weather schema and the full
GFS and ERA5 ingestion pipeline through SQLite. GFS is the only exact-forecast
source in this phase, both for historical archive collection and for the
current/future forecasts shown by the product. The collector selects an
explicit, complete GFS run, retains run/availability/retrieval/valid/lead and
grid provenance, and persists the source without substitution by another
forecast model. When a new GFS run is unavailable, retain the most recent
successful GFS result and expose its age rather than silently changing source.

ERA5 is collected independently through the registered CDS access path. It
remains reanalysis, never a live or row-level substitute for a missing GFS
forecast. T-018 stores it with its own reference/step/statistic provenance for
later forecast-to-ERA5 verification, bias-correction pairs, climatology and
separate reanalysis cohorts. Those joins, datasets and all ML work remain out
of T-018. Product documentation and presentation that use ERA5 must include
the applicable Copernicus/ECMWF attribution required by the dataset licence.

T-018 does not implement Open-Meteo, ICON-EU, IFS HRES, direct DWD ICON-EU or
CERRA collectors. They remain future options, each requiring a new accepted
source decision, source-specific adapter and compatible model evaluation:

- Open-Meteo ICON-EU or direct DWD ICON-EU could provide a finer regional
  profile source. Direct DWD would require immutable collection-time archival
  of every selected complete run because it is not an arbitrary-date archive.
- Open-Meteo IFS HRES could provide a high-resolution surface/PBL component,
  but it must not be treated as a complete profile source without a verified
  profile-capable endpoint and a compatible model path.
- CERRA could be used later as an offline terrain-resolution reanalysis
  comparator, with its large full-domain payload and queued retrieval cost
  handled outside operational collection.

IGRA remains the T-019 observational sounding branch and is not part of this
weather-forecast ingestion scope.

**Consequences:** T-018's weather contract and persistence must retain source and
provider-dataset identity, source product key, run/reference/availability,
retrieval/valid/lead/step times, grid coordinates/elevation, interpolation, native provenance, field quality
and feature-contract version. Forecast and reanalysis rows stay distinct. A
future forecast-source addition must select a compatible weather snapshot and
prediction artifact together; it must never relabel or silently blend another
model's values into a GFS cohort. Neighbourhood calculations use physical
distance and retain their footprint version.

**Related files:** [`T-017-weather-feature-spike-report.md`](T-017-weather-feature-spike-report.md),
[`weather-field-catalogue.json`](../services/ml/src/paragliding_forecasts_ml/ingestion/atmosphere/resources/weather-field-catalogue.json),
[`T-016-forecast-data-research-report.md`](T-016-forecast-data-research-report.md),
[handoff.md](handoff.md).

### DEC-033 - Finalize the normalized T-018 weather persistence schema

**Status:** Accepted

**Date:** 2026-08-20

**Context:** T-018/S01 needs an exact relational contract before GFS and ERA5
collectors can persist data. Earlier drafts mixed direct scalar values,
repeatable atmospheric variants, interval values, field quality, grid sampling,
and ingestion provenance. They also risked redundant site/grid foreign keys,
a speculative artifact catalog, and a fabricated model-version value that GFS
and ERA5 files do not reliably publish.

**Decision:** The reviewed `T-012-flight-schema.drawio` weather section is the
physical schema source of truth. Drizzle owns fourteen weather tables:

- `weather_sources`, `weather_ingestion_runs`, and `weather_product_runs` for
  provider dataset, pipeline execution, and native product/cycle identity;
- `weather_site_sampling_configs`, `weather_grids`, `weather_grid_points`,
  `weather_sampling_footprints`, and `weather_sampling_footprint_nodes` for one
  approved site coordinate and reproducible point/neighbourhood sampling;
- `weather_samples`, `weather_profile_levels`,
  `weather_convection_measurements`, and `weather_interval_measurements` for
  direct scalar, vertical-profile, repeatable CAPE/CIN, and explicit
  interval/statistic values; and
- `weather_feature_snapshots` plus `weather_field_provenance` for versioned
  derived ML inputs and per-field native/quality meaning.

Flight and weather ingestion provenance remains separate. The existing
`ingestion_runs` table is renamed to `flight_ingestion_runs`; weather runs use
`weather_ingestion_runs`. A weather run retains `ingestion_method` separately
from `request_purpose`, run-level training/operational permission decisions,
the raw manifest pointer/hash, one pipe-delimited `pipeline_version`, lifecycle,
and counters. The rename preserves the old flight table's internal constraint
and index names so SQLite can perform a data-preserving table rename instead of
a risky rebuild.

No `model_version` column is stored for GFS or ERA5. Reproducibility comes from
`weather_sources`, `source_product_key`, reference/availability/valid times,
raw manifest/hash, and versioned pipeline components; an absent provider
semantic version is never replaced by an invented value.

The storage shape is deliberately hybrid rather than EAV-only or one giant
wide row. Direct single-valued surface fields live on `weather_samples`;
pressure levels, parcel/layer convection variants, and time-window metrics use
normalized child rows; derived ML-ready fields use a versioned wide feature
snapshot. `weather_field_provenance` is the only owner of `quality_state`, one
field at a time. Interval rows retain `source_step_start_hours` and
`source_step_end_hours`, but do not duplicate a row-level quality state.
Temperature is canonical Kelvin, humidity/cloud cover are percent, wind is
metres per second, direction is degrees from north, and explicit AGL/MSL names
are retained wherever present in the accepted diagram.

The schema avoids transitively redundant foreign keys. A sample reaches its
site/grid through `point_footprint_id`, and a footprint node reaches its grid
through `grid_point_id`. Field-provenance ownership is polymorphic but exactly
one of its five owner foreign keys must be set; partial unique indexes enforce
one `(owner, field_code, field_variant)` row despite SQLite NULL semantics.
Nullable convection layer/method-version identities use partial unique indexes
for the same reason.

One weather coordinate is approved per canonical site for T-018. Dobrich uses
the Kardam accepted-flight centroid `43.746321, 28.074025`; the canonical
`sites` coordinate stays the region/map centre. Multi-point regional
aggregation is not implemented.

There is no separate `weather_artifacts`, `weather_surface_samples`,
`weather_profiles`, or generic one-to-many sampling-point table. Raw/interim
files remain immutable filesystem evidence referenced by the run manifest.
Soundings remain T-019.

Cross-row rules that SQLite CHECK constraints cannot express remain mandatory
pipeline validation: point interpolation weights sum to one; footprint/grid
nodes belong to the same grid; point versus neighbourhood footprint roles are
used correctly; grid first-seen runs match the grid source; and every interval
metric and CAPE/CIN slot receives its matching field-provenance row in the same
persistence transaction.

The schema is delivered as one coherent generated/reviewed migration because
all fourteen tables form one foreign-key graph. The migration contains no
GFS/ERA5, site-coordinate, grid, or footprint seed rows; those require separate
reviewed collector/configuration inputs. Migration tests may apply it only to
temporary SQLite files before owner review; generation does not authorize
application to the configured local database.

**Consequences:** Collectors and persistence adapters have an exact target and
must not create parallel JSON/EAV storage. Query indexes follow run lookup,
product/source time, site/footprint valid time, profile pressure, interval
window, field quality, and ingestion-provenance paths. Adding a new source or
metric requires an explicit compatibility/schema decision rather than an
unreviewed column or field code.

**Related files:** [`T-012-flight-schema.drawio`](T-012-flight-schema.drawio),
[`architecture.md`](architecture.md), [`handoff.md`](handoff.md),
[`../packages/database/src/schema.ts`](../packages/database/src/schema.ts).

### DEC-034 - Use one packaged atmospheric catalogue and durable stage protocol

**Status:** Accepted

**Date:** 2026-08-21

**Context:** T-018/S02 needs runtime validation of the T-017 canonical weather
vocabulary and reproducible boundaries before a GFS or ERA5 adapter can be
implemented. A copied Python enum, mutable intermediate files, or one combined
pipeline version would permit silent vocabulary drift and make offline replay
ambiguous.

**Decision:** Move the single machine-readable T-017 catalogue into the ML
package resources. Load it at runtime with strict validation; do not retain a
second manual field vocabulary. Use strict versioned contracts for request
plans, raw manifests, native parser batches, canonical samples/profile levels,
validation reports, feature snapshots, stage manifests, and persistence
receipts. Source adapters own planning/collection and source-native parsing;
source-neutral normalization, spatial alignment, validation, feature building,
and persistence have separate component versions.

Raw evidence lives under `data/raw/weather/<run-key>/`; all derived evidence and
an append-only hash-linked state ledger live under
`data/interim/weather/<run-key>/`. Every durable file is exclusive-create and
SHA-256 verified. `fresh` and offline `resume` are execution modes, while
`failed`, `partial`, `quarantined`, and `persisted` are protocol dispositions.
The existing SQLite lifecycle remains `running`/`succeeded`/`failed`; S08 maps
filesystem outcomes into it without a schema change.

**Consequences:** S02 does not expose a placeholder weather command, make a
network request, parse a real GRIB payload, or write SQLite. Each later slice
must add only its real stage implementation and use the S02 artifact/hash/state
boundary. The T-017 report and all decisions link to the packaged resource.

**Related files:**
[`weather-field-catalogue.json`](../services/ml/src/paragliding_forecasts_ml/ingestion/atmosphere/resources/weather-field-catalogue.json),
[`contracts.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/atmosphere/contracts.py),
[`artifacts.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/artifacts.py),
[`handoff.md`](handoff.md).

### DEC-035 - Pin GFS GRIB parser identity and preserve only canonical weather quality states

**Status:** Accepted

**Date:** 2026-08-21

**Context:** T-018/S04 must make NOAA GFS GRIB parsing reproducible without
trusting mutable ecCodes short names, while preserving the quality vocabulary
already accepted by the weather persistence contract. GFS `HPBL` demonstrates
the risk: in the observed operational table it has a numeric local parameter
identity but an unusable generic short name.

**Decision:** Use Python `eccodes` 2.47.0 and a versioned numeric profile for
NOAA `kwbc` GRIB2 master table 2/local table 1. Verify centre, table versions,
discipline/category/number, level, reference/valid time, step and statistics
before grids pass the raw boundary. Preserve native missing bitmap/sentinel
masks and use only `real`, `derived`, `missing`, `sentinel_missing`, and
`invalid_payload` quality states. Normalize signed GFS CIN to the canonical
positive magnitude while retaining the native sign convention; retain native
U/V and derive wind speed/direction; retain a stated accumulation interval
without inferred de-accumulation unless adjacent intervals and a reset are
proven. GUST has no T-017/S01 destination, so retain it only as native evidence
with an explicit unsupported canonical mapping outcome. Orography is not a
canonical weather measurement, but it must cross the S04 boundary as static
model-grid terrain evidence for S05 elevation diagnostics and below-terrain
filtering.

**Consequences:** S05 consumes hash-verified canonical grid artifacts, not raw
GRIB. A new GUST persistence field requires a separate catalogue/schema decision.
The pinned profile must be deliberately reviewed if NOAA changes its GRIB table
or source identity.

**Related files:** [`profile.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/gfs/profile.py),
[`parser.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/gfs/parser.py),
[`normalizer.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/gfs/normalizer.py),
[`handoff.md`](handoff.md).

**Portability implementation (2026-11-11):** Keep the accepted Python bindings
at 2.47.0. Explicitly lock `eccodeslib==2.47.3.23` on macOS/Linux so uv installs
the native library omitted by the inherited lockfile; Windows retains its
existing bundled bindings wheel. The parser already records the native API
version in its artifacts and input fingerprint. See the ML environment setup
for the native-library self-check.

### DEC-036 - Use reviewed site coordinates with bilinear points and radius evidence

**Status:** Accepted

**Date:** 2026-08-24

**Context:** T-018/S05 needs one deterministic value at each approved weather
site while retaining enough nearby-grid evidence for later spatial features.
The regional Dobrich map centre is not a meaningful launch/sampling point, GFS
terrain is much coarser than the reviewed site terrain, and silently selecting
a nearest cell would discard useful sub-cell position information. The Project
Brief asks for derived convergence and wind-shear indicators, but it does not
require S05 itself to invent a pressure-gradient/divergence formula.

**Decision:** Provision one reviewed `weather_site_sampling_configs` row for
each of the seven canonical sites through committed data migrations. Six use
their canonical site coordinate; Dobrich uses the accepted Kardam coordinate
`43.746321, 28.074025`. Missing or incomplete configuration fails the offline
sampling preflight and is never auto-created during ingestion.

Fetch reviewed reference elevation through the explicit-network
`copernicus-elevations` command using Copernicus DEM GLO-30, bilinear sampling,
and EGM2008 orthometric height. The command is repeatable, not a refresh/resume
protocol: it emits an ignored review artifact and never writes SQLite. A
separate guarded migration pins the seven reviewed results and their reference;
later provider changes require a new review and migration.

The packaged `canonical-site-sampling-policy-v1` uses strict bilinear point
sampling on the canonical regular latitude/longitude grid. Missing contributing
nodes produce an explicit missing value; weights are never renormalized. Wind
components are interpolated first, then speed and meteorological direction are
derived. Nearest-point sampling remains schema-compatible for future policies
but is not implemented by S05.

Separately retain an inclusive 50 km Haversine node footprint for MSL pressure,
surface U/V and 925 hPa U/V. S05 does not calculate convergence, divergence or
pressure-gradient features; it preserves deterministic node evidence for the
versioned S07 feature builder. Pressure-level geopotential height is MSL;
subtract the reviewed site elevation and the bilinear model orography to expose
site-AGL and model-AGL. Exclude a pressure level when either AGL value is
negative. Always report signed and absolute model-minus-site terrain mismatch.

Fingerprint the input manifest, canonical grid geometry and orography, reviewed
site snapshot, packaged policy, point/radius footprints and component version.
The per-sample identity key is an artifact-level deterministic identity, not a
new SQLite column. Equal verified inputs and policy must produce byte-identical
site and neighbourhood artifacts.

**Consequences:** `gfs-sample --run-key <uuid>` is offline-only, reads the
migrated SQLite configuration read-only, consumes only a complete normalized
state event, and appends `spatially_aligned/complete`. Coarse GFS terrain/site
differences remain visible and can affect pressure-level exclusion. S07 owns
the scientific definition and validation of any neighbourhood-derived feature.

**Related files:**
[`canonical-site-sampling-policy-v1.json`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/resources/canonical-site-sampling-policy-v1.json),
[`spatial.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/spatial.py),
[`sites.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/sites.py),
[`handoff.md`](handoff.md).

### DEC-037 - Validate weather sources through a hashed registry and policy

**Status:** Accepted

**Date:** 2026-08-26

**Context:** T-018/S06 must decide whether validation needs invented model IDs,
persisted response headers, or an XCContest-style manual mapping gate. GFS and
ERA5 have different expected coverage, while a source-neutral validator must
fail closed for an unknown or inactive source without turning `weather_sources`
into mutable collector transport configuration.

**Decision:** Seed GFS `noaa_gfs_0p25_aws_grib2` and ERA5 `copernicus_era5` as
active `weather_sources` rows through a guarded migration. Treat that table as
the persistent registry/allow-list and snapshot/hash the exact row in every S06
validation boundary. Source adapters retain their pinned endpoint and their
source-specific request construction; the registry base URL is provenance, not
a runtime override. Do not add a fabricated `model_id`/`model_version`, retain
observed HTTP response headers, or add a manual alias/mapping approval path.

Use packaged `source-aware-weather-validation-policy/1`, keyed by registry
source code. S06 is offline-only and validates hash-linked S05 artifacts against
source/kind, payload media/shape evidence, canonical unit/range/time/lead,
profile order/duplicates/core null policy, and terrain mismatch. GFS requires
a lead and, as superseded by DEC-041, the
1000/975/950/925/900/850/800/750/700/650/600/550/500 hPa profile grain; ERA5 requires
the same profile grain and no lead. Accepted, missing, and quarantined
artifacts are immutable;
quarantine returns exit `2` and blocks S07. S05 v2 no longer assigns a coverage
status; S06 owns that disposition while still reading legacy S05 v1 artifacts.

**Consequences:** Missing required coverage is not equivalent to a corrupt
payload: both receive stable machine-readable reasons, but only violated source
policy/payload integrity quarantines the affected sample. A repeated validator
invocation reuses its evidence and produces no duplicate state event. New source
support or a changed policy requires a new versioned policy/validator and an
explicit compatibility decision.

**Related files:**
[`weather-validation-policy.json`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/resources/weather-validation-policy.json),
[`validation.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/validation.py),
[`schema.ts`](../packages/database/src/schema.ts),
[`handoff.md`](handoff.md).

### DEC-038 - Preserve immutable weather artifacts through explicit stage supersession

**Status:** Accepted

**Date:** 2026-08-26

**Context:** A weather run can contain valid artifacts from multiple component
versions, for example `spatial-v1` followed by `spatial-v2`. The original
linear state ledger accepted only the next stage, so a newer artifact could be
written immutably but remain absent from the ledger. Selecting the highest
filesystem directory would bypass the audited state history and is unsafe.

**Decision:** Keep state events append-only and read schema-v1 events for
backward compatibility. New schema-v2 events may set `supersedes_sequence` only
for a derived stage (`parsed`, `normalized`, `spatially_aligned`, `validated`,
or later derived stages). It must identify the current completed boundary for
that same stage and carry distinct immutable evidence. Raw collection and
persistence remain non-supersedable within a run. Stage commands reuse an exact
producer-version/fingerprint/upstream match; otherwise they create or verify the
versioned artifact and append the explicit superseding event. Downstream stages
select the latest completed event for their immediate input; validation also
requires its own recorded upstream spatial boundary to match it.

**Consequences:** A run remains reproducible at every historical boundary while
newer parser, normalizer, spatial, validator, or feature versions can progress
without a new run UUID. A completed artifact left unledgered by older code can
be hash-verified and attached once, never rewritten. This does not turn raw
collection into a mutable resume operation; a new collection remains a new run.

**Related files:**
[`state.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/state.py),
[`artifacts.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/artifacts.py),
[`parser_cli.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/gfs/parser_cli.py),
[`spatial_cli.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/spatial_cli.py),
[`validation_cli.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/validation_cli.py).

### DEC-039 - Separate hourly weather facts from daily feature builds

**Status:** Accepted

**Date:** 2026-09-08

**Context:** DEC-033 mixed provider-time facts with an ML feature row designed
around one valid instant. S07 instead needs one feature build for a site's
local flying day, calculated from accepted hourly inputs inside the fixed local
flying window. The old schema also retained repeated valid ranges, hashes, and
grid metadata that are derivable or belong in immutable artifacts rather than
stable relational facts.

**Decision:** Supersede the weather-storage portion of DEC-033 with a
source-neutral hourly-to-daily contract. A provider cycle remains
`weather_product_runs` and owns its `weather_sources` reference. Exact provider
times live in `weather_product_valid_times` as unique
`(product_run_id, valid_at_utc)` rows with optional non-negative lead.
`weather_ingestion_runs` references one product run and one
`target_local_date`; it does not repeat `source_id`. Its lifecycle, permission,
manifest SHA-256, pipeline version, counters, and error fields remain because
they describe the ingestion execution.

Provider-time facts become `weather_point_samples` linked to their ingestion
run, product valid time, and point footprint. Their child tables become
`weather_point_profile_levels`, `weather_point_convection_measurements`, and
`weather_point_interval_measurements`. Interval rows retain canonical
start/end and statistic but not duplicate native step columns; native step
evidence remains in `weather_field_provenance`. Profile levels retain provider
geopotential MSL height, derived site-AGL height, and pressure-level vertical
velocity. Model-AGL remains an interim diagnostic, not a relational column.

Replace the one-sample feature row with one typed
`weather_daily_feature_snapshots` row per ingestion, point footprint, and
feature contract. `weather_daily_feature_snapshot_inputs` records the exact
hourly input set as a relational many-to-many mapping, so one immutable hourly
fact can participate in different feature-contract versions without copying
it. `weather_daily_feature_profile_layers` stores repeatable daily vertical
features with explicit AGL boundaries. `weather_field_provenance` gains daily
snapshot and layer owners; its exactly-one-owner rule and partial unique
indexes remain the field-quality and missing/unsupported source of truth.

Provider PBL and cloud base remain explicitly provider-named. No derived-PBL
column duplicates a provider value. Mixed-layer LCL, buoyancy flux, and
convective velocity scale are nullable typed daily outputs and may be
populated only by an accepted, versioned derivation; otherwise provenance must
record `missing` or `unsupported`.

Keep `weather_grids` as minimal provider grid identity
`(source_id, grid_key)`. Grid points, footprints, and footprint nodes retain
the interpolation geometry. Remove grid dimensions/step/hash, grid first-seen
run, footprint version/hash, and feature input hash. Sampling identity is its
method version plus immutable relational site/grid/node definition; daily input
identity is the join table. The raw manifest hash is the only relational
SHA-256 retained. Do not add a grid-point-measurement table or database
window-policy table; raw node fields and the versioned flying-window policy
remain immutable artifacts/code until database configuration has a product
need.

The generated migration is intentionally lossy for the unused pre-persistence
weather runtime tables. It must fail before DDL when any legacy runtime weather
row exists. Apply it only after owner review and confirmation that the target
database has no weather runtime rows requiring conversion.

**Consequences:** S07 can consume the same validated canonical contract from
GFS or ERA5, aggregate hourly facts into one local-day build, and rebuild
another feature-contract version from the recorded inputs. Local date is
stored once on the ingestion run and exact UTC time once on the product valid
time. Cross-row provider/run, footprint-role, complete-input, and flying-window
rules remain persistence and feature-builder transaction responsibilities.

**Related files:** [`schema.ts`](../packages/database/src/schema.ts),
[`migration.sql`](../packages/database/drizzle/20260908181331_refactor_daily_weather_persistence/migration.sql),
[`handoff.md`](handoff.md).

### DEC-040 - Fix S07 daily window, profile band, and accepted derivations

**Status:** Accepted

**Date:** 2026-09-08

**Context:** S07 needs one ML-ready site/day feature snapshot, while source
artifacts remain hourly. The prior GFS selector and validation policy only kept
925/850/700 hPa, which cannot reliably bracket the adopted AGL layers. The
earlier feature plan also proposed aggregates that are not part of the reviewed
typed daily schema.

**Decision:** Use Europe/Sofia, 10:00--20:00 inclusive, as
sofia-flying-window/1: exactly eleven expected hourly valid instants after
DST-aware ZoneInfo conversion. An aggregate is missing only when that feature's
required hourly or interval input coverage is incomplete; another feature in
the same daily snapshot may remain complete. Do not split the day across runs
or assemble one feature snapshot from multiple run keys.

Collect, normalize, sample, and validate GFS HGT/TMP/RH/UGRD/VGRD/VVEL at
1000/975/950/925/900/875/850/800/750/700 hPa, matching ERA5's first profile
band. Pressure surfaces remain MSL evidence; site-AGL is height MSL minus
reviewed site elevation MSL, and a level below site or model terrain is
excluded. S07 uses no extrapolation: layer boundaries must be bracketed by
valid retained profile values.

Accepted formulas are component wind speed sqrt(u²+v²), meteorological
direction from atan2(-u,-v), linear vertical interpolation, endpoint lapse and
vector shear, trapezoidal height-weighted humidity, and full-rank
least-squares planes for neighbourhood pressure-gradient and divergence
∂u/∂x + ∂v/∂y. Arithmetic mean U/V precedes daily wind speed/direction.
Positive canonical CIN is aggregated with maximum, not minimum. The applied
schema correction migration records that decision.

Provider PBL/cloud base remain provider facts. Derived PBL, mixed-layer LCL,
surface buoyancy flux, and Deardorff convective velocity scale are unsupported
until their source inputs and project methods are separately accepted. VVEL,
gust, and TKE never fill those slots. S07 must emit missing/unsupported
provenance and a machine-readable reason instead of a fabricated value.

Keep the collector's 128 MiB default as a fail-closed per-command limit until
a real full-profile 11-hour inventory establishes a reviewed larger daily cap.
The next orchestration change must add a local-date/window option that derives
the eleven UTC valid-at values in one run; it must not use a cross-run
assembler or parallel requests merely to evade the cap.

**Consequences:** S07 receives a source-neutral, sufficiently dense vertical
profile and has exact, constrained formulas and missingness behavior. The
remaining work is implementation of the feature artifact contract, builder,
and daily collection orchestration; it is not another database redesign.

**Related files:** [`T-018-S07-implementaion-plan.md`](T-018-S07-implementaion-plan.md),
[`profile.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/gfs/profile.py),
[`weather-validation-policy.json`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/resources/weather-validation-policy.json).

### DEC-041 - Correct the common GFS S07 profile source contract

**Status:** Accepted

**Date:** 2026-09-09

**Supersedes:** The GFS profile-band and mean-wind-speed wording in DEC-040.

**Context:** DEC-040 required 875 hPa in the common
`gfs.tCCz.pgrb2.0p25.fFFF` object. The official NOAA f003 inventory does not
publish the required HGT/TMP/RH/UGRD/VGRD/VVEL messages at 875 hPa in that
object, so the existing selector fails closed before collection. Its 700 hPa
ceiling also cannot conservatively promise a 3000 m site-AGL boundary at all
reviewed Bulgarian sites.

**Decision:** Keep one GFS `pgrb2.0p25` object per valid instant; do not join
`pgrb2b` merely to obtain 875 hPa. Ignore 875 hPa and require the ordered
profile pressure grain
`1000/975/950/925/900/850/800/750/700/650/600/550/500 hPa` for the current
HGT/TMP/RH/UGRD/VGRD/VVEL GFS profile inputs. The 500 hPa top is conservative
bracketing evidence for the fixed 1500 and 3000 m AGL feature boundaries, not
a new daily pressure-band feature.

The source-aware validation policy records the same profile pressure grain for
both registered source contracts so a source-neutral S07 build has one required
vertical shape. This slice changes only the implemented GFS collector/parser/
normalizer path; the future ERA5 adapter must supply that already-declared
shape through its own source implementation.

Version the changed immutable boundaries: GFS collector `gfs-collector/3`,
parser `gfs-parser/3`, numeric GRIB profile
`noaa-gfs-grib2-table-v2`, normalizer `gfs-normalizer/3`, validation policy
`source-aware-weather-validation-policy/2`, and validator
`source-aware-weather-validator/3`. This preserves prior artifact boundaries
and causes changed upstream evidence to be explicitly superseded rather than
rewritten.

For daily wind semantics, mean U/V produces only the resultant direction.
`wind_speed_*_mean_m_s` is the arithmetic time/height mean of scalar
`hypot(u, v)`, not `hypot(mean(u), mean(v))`; the separately stored component
means retain the resultant-vector information.

**Consequences:** Selector, numeric parser identity, canonical normalization,
spatial input, source validation, fixtures, and tests use one 13-level
contract and reject 875 hPa. A source artifact that lacks a required level is
quarantined or reported as the existing explicit below-terrain missing state;
no level is substituted or extrapolated. No database migration is needed for
this source-contract correction.

The next source-input checkpoint still has to add direct 2 m and
pressure-level SPFH, and verify/pin SHTFL/LHTFL interval/sign metadata before
S07 uses those accepted feature inputs. It must not infer either quantity from
other fields.

**Evidence:** [NOAA GFS pgrb2.0p25 f003 inventory](https://www.nco.ncep.noaa.gov/pmb/products/gfs/gfs.t00z.pgrb2.0p25.f003.shtml)
shows 500--650 hPa HGT/TMP/RH/SPFH/VVEL/UGRD/VGRD and no 875 hPa entries;
its surface section identifies 2 m SPFH and `SHTFL`/`LHTFL` as interval-average
fluxes.

**Related files:** [`profile.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/gfs/profile.py),
[`inventory.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/gfs/inventory.py),
[`weather-validation-policy.json`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/resources/weather-validation-policy.json),
[`T-018-S07-implementaion-plan.md`](T-018-S07-implementaion-plan.md),
[`handoff.md`](handoff.md).

### DEC-042 - Activate audited S07 humidity and turbulent-flux inputs

**Status:** Accepted

**Date:** 2026-09-09

**Context:** DEC-041 corrects the available common-object vertical band, but
S07 still requires direct 2 m and pressure-level specific humidity plus
validated sensible/latent heat-flux intervals. The pre-S07 catalogue and daily
schema also retained four unaccepted derived field families and their five
unused daily columns.

**Decision:** Collect GFS `SPFH` at 2 m and at every DEC-041 pressure level.
Normalize both as direct `specific_humidity_kg_per_kg` evidence, retaining the
2 m `dimension` as `2m_above_ground` and profile `pressure_pa`; neither form is
derived from temperature, relative humidity, or pressure. Require the direct 2
m field and the profile field in the source-aware policy for both source
contracts. A future T-038 ERA5 adapter remains responsible for providing the
same canonical inputs through its separately specified source-normalization
method if the DEC-053 evidence gate is met.

Collect GFS `SHTFL` and `LHTFL` at surface only for lead hours at least one.
Their GRIB statistic must be an interval average; retain their verified
upward-positive GFS sign as canonical upward-positive W/m² interval evidence.
They populate distinct sensible and latent heat-flux inputs. Do not calculate
the removed kinematic buoyancy flux or Deardorff convective velocity scale.

The active catalogue is `t017-spike-v2`: it admits the `unsupported` quality
state with null native/canonical value invariants and removes
`derived_boundary_layer_height_agl_m`, `mixed_layer_lcl_agl_m`,
`surface_buoyancy_flux_kinematic_k_m_s`, and
`convective_velocity_scale_m_s`. Spatial sampling preserves `unsupported` as
null evidence rather than converting it into a real value.

Add nullable hourly `specific_humidity_2m_kg_per_kg` with a `[0,1]` SQLite
constraint. Remove the unused daily
`mixed_layer_lcl_agl_{mean,max}_m`,
`surface_buoyancy_flux_kinematic_mean_k_m_s`, and
`convective_velocity_scale_{mean,max}_m_s` columns through the reviewed
forward-only migration `20260909123754_correct_s07_feature_inputs`; never edit
an applied migration.

Version the changed immutable boundaries: GFS collector `gfs-collector/4`,
parser `gfs-parser/4`, numeric GRIB profile
`noaa-gfs-grib2-table-v3`, normalizer `gfs-normalizer/4`, spatial sampler
`weather-spatial/3`, policy
`source-aware-weather-validation-policy/3`, and validator
`source-aware-weather-validator/4`.

**Consequences:** A source artifact now has the direct humidity anchors and
verified flux intervals that S07 needs, while unsupported values stay explicit
null evidence. The forward migration is approved and covered by fresh-db,
idempotence, strict-table, foreign-key, and constraint tests. Applying it to a
non-test local database remains an explicit owner-authorized operation because
it drops the five legacy daily columns.

**Evidence:** [NOAA GFS pgrb2.0p25 f003 inventory](https://www.nco.ncep.noaa.gov/pmb/products/gfs/gfs.t00z.pgrb2.0p25.f003.shtml)
identifies `SPFH` at 2 m and across the retained pressure band, and `SHTFL` /
`LHTFL` as surface average fields.

**Related files:** [`inventory.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/gfs/inventory.py),
[`normalizer.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/gfs/normalizer.py),
[`weather-validation-policy.json`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/resources/weather-validation-policy.json),
[`schema.ts`](../packages/database/src/schema.ts),
[`migration.sql`](../packages/database/drizzle/20260909123754_correct_s07_feature_inputs/migration.sql),
and [`handoff.md`](handoff.md).

### DEC-043 - Remove unrequired S07 resolved-inversion metrics

**Status:** Accepted

**Date:** 2026-09-09

**Context:** The preliminary S07 plan and daily profile-layer schema contained
`inversion_strength_max_k` and `inversion_depth_at_max_m`. These are model-level
derivations from temperature and height profiles, not GPS or provider fields.
They are not a project-brief requirement and have no accepted ML or prediction
use. Their specialised detection method would add an unneeded second stability
metric alongside the accepted lapse-rate and humidity profiles.

**Decision:** Do not calculate, emit, catalogue, persist, or train on resolved
inversion strength or depth in S07. Retain the accepted lapse-rate and humidity
profile features as the S07 stability evidence. Remove both daily
profile-layer columns and their paired SQLite constraint with the reviewed
forward-only migration `20260909165706_remove_s07_inversion_metrics`; do not
edit any applied migration.

**Consequences:** The S07 vertical helper and test coverage exclude inversion
run detection. Existing databases require the named forward migration before
S08 persistence can rely on the cleaned profile-layer shape. No source
collector, parser, normalizer, hourly sample, or field-catalogue change is
required because these metrics were never raw canonical fields.

**Related files:** [`T-018-S07-implementaion-plan.md`](T-018-S07-implementaion-plan.md),
[`schema.ts`](../packages/database/src/schema.ts),
[`migration.sql`](../packages/database/drizzle/20260909165706_remove_s07_inversion_metrics/migration.sql),
and [`handoff.md`](handoff.md).

### DEC-044 - Bind daily GFS collection to the Sofia flying-window policy

**Status:** Accepted

**Date:** 2026-09-10

**Context:** The approved S07 feature contract is one `Europe/Sofia` local
10:00--20:00 day, but the prior GFS collector exposed only repeatable raw UTC
`--valid-at` arguments. This made the required DST conversion an error-prone
caller responsibility and permitted accidental incomplete/cross-window runs.

**Decision:** `gfs-collect --local-date YYYY-MM-DD` is the daily operational
mode. It is mutually exclusive with low-level `--valid-at`, derives exactly the
eleven Sofia 10:00--20:00 instants through IANA `zoneinfo`, and records
`target_local_date` plus `sofia-flying-window/1` in request/resolved-plan
provenance. The resolved-plan local-date shape is schema v2 and the collector
is versioned as `gfs-collector/5`; existing schema-v1 explicit-UTC plans remain
readable. One local day stays in one selected GFS cycle/run.

**Consequences:** DST conversion cannot be silently supplied by callers.
The 128 MiB default remains fail-closed; no larger default is inferred here.
The bounded 2026-09-10 inventory check for local date `2026-09-11` resolved
the `2026-09-10T00:00:00Z` GFS cycle, selected 594 ranges, and measured
`1,168,112,596` bytes (`1114 MiB` minimum), with no payload download or
artifact write. `--maximum-total-mib 1114` is therefore reviewed only for
that exact replay scope; every new scope needs its own bounded measurement.

**Related files:** [`cli.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/gfs/cli.py),
[`models.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/gfs/models.py),
[`planner.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/gfs/planner.py),
and [`README.md`](../services/ml/README.md).

### DEC-045 - GFS interval products are normalized to exact adjacent UTC windows

**Status:** Accepted

**Date:** 2026-09-10

**Decision:**

- Keep provider interval metadata (`startStep`, `endStep`, and step type)
  as the authority for GFS accumulated and averaged fields.
- Normalize accumulated fields such as total precipitation by subtracting
  two values with the same accumulation anchor.
- Normalize averaged fluxes such as downward short-wave, sensible-heat, and
  latent-heat flux by subtracting their time integrals and dividing by the
  requested adjacent interval duration.
- Treat a valid numeric zero after normalization as observed information,
  not as missing data.
- Use the `[09:00, 10:00)` value only when needed as a boundary baseline;
  the daily flying-window aggregate remains exactly `[10:00, 20:00)` local.
- Stop requesting GFS gust because it has no accepted feature, persistence,
  or model use in the current contract.
- Rationale:
  - GFS may encode forecast-hour 32 as an accumulation or average over
    forecast hours 30-32 rather than only 31-32. Treating that value as a
    one-hour quantity biases precipitation and energy-flux features.
  - Exact interval reconstruction makes fresh and offline replay deterministic
    and keeps temporal semantics explicit.

### DEC-046 - Weather persistence is immutable, atomic, and artifact-replayable

**Status:** Accepted

**Date:** 2026-09-10

**Decision:**

- Python owns weather DML but never creates or migrates schema. It may write
  only to a database already migrated by the committed Drizzle migrations.
- Persist the complete weather graph in one `BEGIN IMMEDIATE` transaction
  and mark the run `succeeded` last. Any failure rolls back the entire
  graph, so no partially succeeded run is visible.
- Identify an acquisition by its natural run key and immutable input
  fingerprint. Replaying an exact persisted run fully revalidates the stored
  graph and is a no-op; any mismatch is an explicit conflict and never an
  overwrite.
- Enrichment is append-only under a new feature-contract or replay run;
  provider revisions use a new source/product run identity. An existing null
  becoming a value under the same immutable identity is a conflict, not an
  in-place patch.
- Preserve expected missing values as SQL `NULL` with field-level
  provenance and a reason code. Unsupported fields are absent from the
  active contract and selector rather than stored as perpetually missing
  metrics.
- `weather-ingest resume` is artifact-only: it must neither instantiate a
  network transport nor make a source request. Verified raw/interim artifacts
  may rebuild derived stages and restore database writes into another freshly
  migrated database.
- GFS provider cloud base remains explicitly unsupported. Add a separately
  named mixed-layer LCL estimate and PBL-minus-LCL gap, plus physically
  derived surface buoyancy flux and convective velocity scale. Remove lower
  layer omega from the feature contract while retaining upper-layer omega and
  the shared persistence columns required to store it.
- Rationale:
  - The policy prevents silent data mutation and duplicate training examples,
    makes recovery independent of another large GFS download, and preserves the
    distinction between provider observations, physical estimates, and missing
    information.

### DEC-047 - Supply weather usage authority through an explicit local policy file

**Status:** Accepted

**Date:** 2026-09-11

**Context:** `weather_ingestion_runs` requires explicit, non-null
`model_training_allowed` and `operational_use_allowed` values. Existing GFS
raw/request artifacts preserve the source permission basis and reference but
do not carry those owner-authorized usage flags. Inferring or hard-coding either
boolean would make an immutable replay appear authorized without evidence.

**Decision:** Follow the established XCContest persistence boundary, scoped by
weather source. By default `weather-persist` resolves local
`data/local/gfs-usage-policy.json` for a GFS run and
`data/local/era5-usage-policy.json` for an ERA5 run. An optional
`--policy-file` override is permitted only when its strict source-specific
schema matches the run: `gfs_usage_policy_schema_version` for GFS or
`era5_usage_policy_schema_version` for ERA5, plus `permission_basis`,
`permission_reference`, `model_training_allowed`, and
`operational_use_allowed`. The adapter hashes the exact selected file bytes
into the persistence input fingerprint and writes its asserted values to the
terminal weather ingestion run. The policy file is local operator authority,
not a replacement for the source raw manifest; the raw source basis/reference
and attribution stay preserved from immutable collection evidence.

The command does not download, alter, or recreate raw artifacts. Replaying a
run with changed policy bytes is an immutable-input conflict, even if the
booleans happen to be the same. Future fresh and resume orchestration must
forward this explicit policy path; no default policy or inferred source-wide
permission flags are allowed.

**Consequences:** Existing retained raw runs can be persisted offline once an
owner supplies the reviewed local policy file. Final production attribution,
retention, and source terms remain an open release decision; this boundary
records the local usage authority actually used for one immutable persistence
run.

**Related files:** [`persistence_models.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/persistence_models.py),
[`persistence.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/persistence.py),
[`persistence_cli.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/persistence_cli.py),
and [`handoff.md`](handoff.md).

### DEC-048 - Resolve feature inputs by exact centralized canonical selectors

**Status:** Accepted

**Date:** 2026-09-12

**Decision:** Weather feature construction resolves every source-backed point,
profile-surface-anchor, thermodynamic, and neighbourhood input through one
central selector registry. A selector matches exactly on canonical `field_code`,
`grain`, and `dimension`; zero matches remain feature-local missing evidence,
while duplicate exact matches or an unmapped source-backed policy identity are
build errors. It never falls back to dimensionless or source-specific inputs.

The schema-v2 `weather-feature-policy-v3` keeps feature contract `/3` and
snapshot/report schemas unchanged, but declares `weather-feature-builder/3`.
The policy supplies the stage producer version, so the feature stage directory,
fingerprint, manifest, and configuration cannot drift from the loaded policy.
Prior v1/v2 policies and their immutable artifacts remain parseable and
untouched. This correction does not alter the accepted GFS terrain policy or
any SQLite persistence mapping.

**Consequences:** Canonical `2m_above_ground`, `10m_above_ground`, surface,
mean-sea-level, cloud, and surface-parcel convection identities are selected
without ambiguity. The v3 build creates a new immutable boundary and supersedes
the v2 ledger event; it does not rewrite prior artifacts. GFS provider cloud
base remains `unsupported/source_field_unavailable`.

### DEC-049 - Preserve immutable weather replay across catalogue revisions

**Status:** Superseded by DEC-052

**Date:** 2026-09-12

**Context:** A retained GFS run recorded the valid `t017-spike-v2` catalogue
identity. Later additive catalogue changes moved the current package to v3.
Requiring every persisted historical request plan to equal the current package
made the offline persistence path reject immutable evidence before SQLite was
opened, contrary to DEC-046.

**Decision:** Treat `RequestPlan` as a strict durable contract at replay time:
verify its artifact hash, schema, run/source/source-kind identity, and planned
artifact-key coverage against the raw manifest, but preserve its recorded
catalogue version/hash without comparing them to the current package. New
planning and request-plan publication remain guarded by an explicit current
catalogue version/hash and source-ID check. The persistence adapter resolves
usage policy through an explicit registry from canonical source ID to policy
family (`noaa_gfs_0p25_aws_grib2` to `gfs`, `copernicus_era5` to `era5`).

Persistence failures publish a valid `persistence/failed` stage manifest and a
retryable `persisted/failed` ledger event only when a complete feature boundary
exists. Failure metadata remains secret-free. Compact manifest/plan/policy
checks run before the one required full raw-payload hash verification.

**Consequences:** Existing hash-valid retained runs survive additive catalogue
updates and require no new collector run. A new acquisition cannot be created
with stale catalogue identity. Raw artifacts remain immutable, and persistence
still performs a complete local raw hash verification before any database write.

**Related files:** [`contracts.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/atmosphere/contracts.py),
[`persistence.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/persistence.py),
and [`persistence_models.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/persistence_models.py).

### DEC-052 - Require exact catalogue identity at every weather stage boundary

**Status:** Accepted

**Date:** 2026-09-13

**Context:** DEC-049 allowed a retained request plan to remain replayable after
an additive catalogue revision. That made recovery convenient, but allowed a
later stage to accept evidence produced against a different catalogue contract.
Even additive changes can alter source or field semantics that a later stage
expects. The normal supported operational path is now the fresh weather command,
which creates every stage under one packaged catalogue identity.

**Decision:** `RequestPlan` loading always validates that its canonical source
ID exists in the currently packaged catalogue and that both its
`catalogue_version` and `catalogue_sha256` exactly match that catalogue. This is
an unconditional stage-boundary gate; there is no compatibility classifier or
exception for additive changes. A mismatch stops processing before feature or
SQLite persistence work. The canonical-source-ID to policy-family registry,
raw-manifest cross-checks, full raw-payload verification, wind calculation, and
expected-graph capture corrections remain independent safeguards.

**Consequences:** A retained run created with an older catalogue is intentionally
not eligible for later-stage continuation. It must be replaced through the
fresh end-to-end weather flow. Each accepted run therefore has one catalogue
contract across collection, parsing, normalization, spatial derivation, feature
construction, and persistence. No database migration is required.

**Related files:** [`contracts.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/atmosphere/contracts.py),
[`artifacts.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/artifacts.py),
and [`persistence.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/persistence.py).

### DEC-050 - Canonicalize component wind speed with math.hypot

**Status:** Accepted

**Date:** 2026-09-13

**Context:** Spatial sampling calculated scalar 10 m wind speed with
`math.hypot(u, v)`, while the feature builder independently calculated the same
physical formula as `(u**2 + v**2) ** 0.5`. Nine retained hourly values differed
by exactly one IEEE-754 ULP, so the strict persistence parity guard correctly
rejected them even though their meteorological meaning was identical.

**Decision:** `component_wind_speed(u_m_s, v_m_s)` is the sole source-neutral
implementation of scalar component wind speed. It requires finite components
and returns `math.hypot(u_m_s, v_m_s)` with no rounding, tolerance, or unit
conversion. Spatial v5 delegates to it without a version increase because the
generated values are byte-identical to v5 evidence. The feature builder moves
to `weather-feature-policy-v4` / `weather-feature-builder/4`, retaining feature
contract /3 and creating a new immutable feature boundary. Persistence keeps
its exact source/feature equality rule; no representation-tolerance comparator
is permitted. Wind direction and its calm-wind semantics are unchanged.

**Consequences:** Existing v3 feature evidence remains immutable but is not the
effective feature boundary after a v4 rebuild. Retained spatial, validation,
raw, parser, and normalizer evidence require no rerun. The owner rebuilds only
features before retrying persistence. A material source/feature value mismatch
continues to abort the SQLite transaction.

**Related files:** [`wind.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/wind.py),
[`spatial.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/spatial.py),
and [`builder.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/features/builder.py).

### DEC-051 - Repair expected-graph capture SQL recognition and version persistence /3

**Status:** Accepted

**Date:** 2026-09-13

**Context:** The immutable v4 feature boundary passed strict source/feature
parity and persistence inserted its candidate graph inside one SQLite
transaction. Post-insert expected-graph capture then rejected the first normal
`INSERT INTO weather_ingestion_runs (...) VALUES (...)` statement. Its raw
regular expression double-escaped `\s`, `\(`, and `\)`, so it matched literal
backslashes rather than the SQL emitted by the shared `_insert` helper. The
transaction rolled back without a committed run graph.

**Decision:** Keep the read-through expected-graph capture and strict complete
immutable graph comparison. Correct its insert-expression escaping to match the
SQL shape generated by `_insert`, add a focused unit test that runs that shared
insert shape through the capture facade without writing its source SQLite
connection, and move the executable boundary to `weather-persistence/3`.
There is no schema migration or upstream artifact rebuild.

**Consequences:** Failed `/2` persistence evidence remains immutable. The new
version produces a distinct persistence input fingerprint and retry boundary;
the owner retries only persistence against the valid feature-builder-v4
artifact. The unit test protects the capture/parser contract, while broader
persistence integration remains separately tracked in S08.

**Related files:** [`persistence.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/persistence.py),
[`persistence_models.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/weather/persistence_models.py),
and [`test_expected_graph_capture.py`](../services/ml/tests/ingestion/weather/test_expected_graph_capture.py).

### DEC-053 - Defer ERA5 collection until model evaluation demonstrates a need

**Status:** Accepted

**Date:** 2026-09-14

**Supersedes:** DEC-032 only for the timing and delivery ownership of ERA5
collection. DEC-031's source roles and the source-neutral contracts accepted by
DEC-032 remain in force.

**Context:** T-018 has implemented a source-neutral SQLite schema and a complete
GFS fresh/offline-resume path through immutable artifacts, normalization,
sampling, validation, features, and persistence. The Project Brief requires a
working historical forecast or reanalysis pipeline and treats reanalysis as a
practical fallback when exact historical forecasts are unavailable; it does not
require both after a usable exact GFS archive is established. Implementing a CDS
collector now would add credentials, transport, storage, and operational scope
without evidence that the initial joined dataset or model needs paired
forecast/reanalysis examples.

**Decision:** T-018 finishes with the source-neutral weather schema and the GFS
fresh/offline-resume pipeline through SQLite. Defer the ERA5 CDS collector and
reanalysis adapter to T-038. Start T-038 only when joined GFS data, a baseline
model, calibration, or backtesting demonstrates a concrete need for
forecast-to-reanalysis bias pairs, climatology, weak cloud-base labels,
confidence calibration, or fine tuning.

ERA5 remains the accepted long-history reanalysis baseline from DEC-031. It is
a separate `reanalysis` cohort and may never be relabelled as a GFS row, used as
a live fallback, or substituted into the same forecast example. Preserve the
existing provider-neutral catalogue and artifact contracts, registered
`copernicus_era5` source, usage-policy family, provenance rules, nullable
CIN/cloud-base destinations, and `era5_0p25_global` schema allowance as
future-compatible capacity. Those contracts are not evidence that collection
has been exercised.

S10 adds no inert ERA5 collector, fake success path, placeholder row, CDS
credential requirement, or ERA5 command. Any later adapter must retain its own
reference/step/statistic provenance and applicable Copernicus/ECMWF permission
and attribution evidence.

**Consequences:** The former T-018/S09 is deferred rather than completed. T-018
may complete after its remaining GFS hardening and bounded live acceptance gates
pass. ERA5 remains visible as T-038, with a model/evaluation evidence gate,
instead of being hidden unfinished T-018 work. Forecast and reanalysis storage
remain distinct and no schema contraction or source-registry removal is
authorized.

**Related files:** [`T-018-S10-implementation-plan.md`](T-018-S10-implementation-plan.md),
[`tasks.md`](tasks.md), [`architecture.md`](architecture.md),
[`../services/ml/README.md`](../services/ml/README.md), and
[`handoff.md`](handoff.md).

### DEC-054 - Keep IGRA soundings artifact-first and outside the training join

**Status:** Accepted

**Date:** 2026-09-15

**Context:** GFS already supplies the forecast vertical profiles used by the
historical and operational weather path. T-019 still needs the independently
observed upper-air branch accepted in DEC-031. A live NOAA IGRA v2.2 spike
confirmed that Sofia station `BUM00015614` is published as mutable raw and
derived station ZIP snapshots rather than a date-query API. Observations are
normally nominal 06/12 UTC, are published with delay, have variable pressure
and height-only levels, and are not information available to the pre-flight
model. The Project Brief's initial `soundings` table is explicitly a starting
model, while T-019's actual consumer is offline validation/calibration.

**Decision:** T-019 implements artifact-only `igra-ingest` inventory, fresh,
and offline-resume handling for explicitly selected UTC observation dates. It
uses official NOAA HTTPS, immutable hash-verified station snapshots, a
fixed-width raw/derived parser, canonical units and field provenance, native
QA/missing evidence, and validated JSONL/report artifacts. It does not write
SQLite, implement a database schema, collect BUFR, generate/OCR images, or
derive project CAPE/CIN.

The ingestion command retains every actual sounding on the selected dates and
does not apply the `Europe/Sofia` 10:00--20:00 flying window. A later comparison
classifies observations against that window and compares an in-window sounding
with the exact hourly GFS valid profile sampled at the IGRA station coordinate.
It may not use the Vitosha site sample or a daily GFS aggregate as a substitute.

T-020's primary model-ready join contains flight labels and exact GFS forecast
features. IGRA soundings are not predictor columns and are not a required join;
using observations published after the forecast would create train/inference
leakage and Sofia-only missingness. A separate later task owns GFS/IGRA
validation and any evidence-based calibration or bias-correction work.

T-019's effective validated artifact manifest is the direct input boundary for
future GFS/IGRA validation and calibration. Relational persistence is unnecessary
for that workflow and remains optional until a concrete API/UI, indexed-analysis,
or operational consumer requires it. Any later Drizzle index must retain replay
from T-019's immutable artifacts rather than becoming their sole copy.

**Consequences:** T-019 remains a bounded parser/ingestion task and introduces
no SQL or new scientific dependency. Provider ETag/`Last-Modified` values may
avoid redundant transport but never replace SHA-256 verification. Raw and
derived records join by station and nominal UTC timestamp; release time is
preserved and cross-checked when present, while missing provider-derived
records/parameters remain expected missing evidence. A future local Skew-T
renderer is a derived presentation artifact: it must retain the accepted
sounding identity, input hashes and renderer/policy version and cannot replace
numeric JSONL. Image scraping/OCR remains a separate last-resort path only when
numeric evidence is unavailable; it must preserve the original image and
provenance, retain per-token confidence/units/geometry, require human review,
and publish explicitly `image_derived` evidence rather than canonical numeric
observations. Neither presentation nor OCR output may become a T-020 predictor.

**Related files:** [`tasks.md`](tasks.md), [`architecture.md`](architecture.md),
[`../services/ml/README.md`](../services/ml/README.md), and
[`handoff.md`](handoff.md).


### DEC-055 - Match historical GFS examples to the prior-evening forecast cutoff

**Status:** Accepted

**Date:** 2026-09-23

**Context:** The production workflow must issue its main forecast during the
evening before the forecast day and then repeat the three-day view every day.
Training on a GFS run that became available after the operational forecast was
issued would leak future information and would overstate model quality. The
Project Owner accepted an evening window of approximately 18:00--20:00 local
time and deferred an optional morning refresh until after the MVP.

**Decision:** Use `20:00 Europe/Sofia` as the versioned MVP as-of cutoff. For
each issue date, select the newest complete GFS cycle whose required products
were available at or before that cutoff. Convert the local cutoff through the
IANA timezone so summer and winter UTC offsets are handled correctly; do not
hard-code an offset. The selected cycle's reference time, provider availability
time, cutoff, valid times, and lead hours remain part of every joined example.

The daily operational cohort covers D+1, D+2, and D+3. Historical examples use
the same horizon: a D+2 example for a target date is built from the issue date
two local calendar days earlier, not from a newer D+1 or same-day run. If no
complete cycle existed by the cutoff, the join records missing weather evidence
and does not substitute a later cycle, reanalysis, or observation.

The exact scheduler minute may later move earlier within the accepted evening
window only through a new versioned cutoff policy and matching historical
rebuild. A future morning refresh is a separate issue-time cohort whose
performance must be evaluated separately; it cannot silently share evening
examples.

**Consequences:** T-020 must create horizon-matched rows and preserve the as-of
selection evidence. Operational prediction and alert work must use the same
cutoff policy. The accepted window means "available by forecast time", not a
literal 24-hour lead requirement.

**Related files:** [`tasks.md`](tasks.md), [`architecture.md`](architecture.md),
[`project-brief.md`](project-brief.md), and [`handoff.md`](handoff.md).

### DEC-056 - Build nested XC labels from confirmed flights and explicit activity evidence

**Status:** Accepted

**Date:** 2026-09-23

**Context:** XCContest stores flights below 100 km, but the implemented
collector, parser, and SQLite constraint were intentionally designed around a
100 km minimum. That is enough to find positive examples, but it cannot
distinguish a site-day with shorter recorded flights from a day with no source
evidence. Treating every absent 100+ flight as a negative would confound weather,
pilot participation, source coverage, privacy, and late uploads.

**Decision:** The model target is the recorded XC achievement at one canonical
site and one `Europe/Sofia` local date. Thresholds are inclusive: `100+`, `200+`,
and `300+` mean `>= 100`, `>= 200`, and `>= 300` scored kilometres. Labels are
nested and are derived from the maximum accepted scored distance for the
site-day:

- `positive` for threshold T when at least one approved, accepted flight is
  `>= T`;
- `negative` when no accepted flight is `>= T`, at least one approved, accepted
  flight at any positive distance proves recorded activity at that site-day,
  and complete source/mapping coverage proves that an in-scope `>= T` candidate
  was not lost;
- `unknown` in every other case. In particular, a day with no accepted flight
  is unknown and never becomes negative by absence alone.

For the MVP, one accepted positive-distance flight is the minimum affirmative
activity observation. The joined dataset must also retain the actual activity
flight count, maximum and total distance, collection-completeness state, and
mapping-completeness state so later evaluation can require a higher activity
count without fetching the source again. Unknown labels remain in an audit
output but are excluded from model fitting and probability calibration.

Keep two acquisition purposes separate. The existing threshold profile remains
the coverage mechanism for 100+ positives and threshold absence. A new
all-distance activity profile collects and persists positive-distance flights,
especially those below 100 km, for the seven canonical locations. A captured
short flight is valid activity evidence even when that daily all-distance view
is saturated; saturation reduces recall and leaves undiscovered site-days
unknown, but it may not manufacture a negative. Raw manifest and reviewed site
mapping evidence determine coverage, not a guess based on row count.

From these rules, a complete site-day with maximum 78 km has labels `0,0,0`; a
157 km day has `1,0,0`; a 240 km day has `1,1,0`; and a 330 km day has `1,1,1`.
This guarantees the label order needed later for
`P(300 km) <= P(200 km) <= P(100 km)`.

**Consequences:** The flight schema and ingestion stages must accept the
inclusive 0..2000 km source domain, while only positive-distance rows may later
prove activity. Source IDs, approved mapping, validation, reconciliation, and
provenance rules remain unchanged. T-020 emits tri-state audit labels and only
binary training rows with sufficient evidence. Product text must describe
recorded XC potential rather than safety or guaranteed flyability.

**Related files:** [`T-020-xccontest-activity-ingestion-plan.md`](T-020-xccontest-activity-ingestion-plan.md),
[`tasks.md`](tasks.md), [`architecture.md`](architecture.md),
[`project-brief.md`](project-brief.md), and [`handoff.md`](handoff.md).

### DEC-057 - Use a configurable hybrid rule-and-score overdevelopment baseline

**Status:** Accepted

**Date:** 2026-09-23

**Context:** T-024 needs an inspectable MVP risk estimate before enough
expert-confirmed examples exist for a separate ML model. Hard thresholds alone
would create unstable jumps around boundary values, while an unexplained score
would not show pilots why the result changed.

**Decision:** T-024 uses a versioned decision tree plus smooth score. The
configurable score may combine precipitation amount, intensity and duration,
thunder/convective probability, CAPE or other accepted instability indicators,
forecast overdevelopment evidence, low cloudbase with precipitation or cloud,
and the time window of adverse conditions. Transition bands or smooth
piecewise contributions replace single-point cliffs around ordinary thresholds.

A critical override sets `High` regardless of the accumulated score. The first
policy must include override branches for configured high precipitation chance,
configured high overdevelopment/convective evidence, and wind above `10 m/s`
in the policy's explicitly named relevant wind field/window. Medium-risk cases
may include low cloudbase and extensive low cloud even without a critical
factor. Exact precipitation, instability, cloudbase, cloud and duration
thresholds remain configuration values reviewed with the Project Owner rather
than literals embedded in code.

Every result carries the policy version, contributing factors, points or
normalized contributions, triggered override, missing-input state, confidence,
and concise user-facing reasons. API and UI show `Low`, `Medium`, or `High` plus
the main reasons. Missing critical inputs cannot silently produce `Low`.

Tests must cover all three levels, transition boundaries, multiple-factor
combinations, each critical override, missing/partial inputs, deterministic
reasons, and policy configuration validation. The result is an informational
assessment of forecast overdevelopment and convective conditions; it is not a
safety guarantee and does not replace pilot judgement.

**Consequences:** No separate overdevelopment ML model is required for the MVP.
Later expert and observed labels may justify one, but it must be compared with
this reproducible baseline. The final numerical policy still belongs to T-024
and must be reviewed before that task is marked complete.

**Owner follow-up, 2026-11-09:** For the retained deterministic GFS source,
use forecast precipitation amount in place of precipitation probability in
the first policy. The accepted critical evidence is any one-hour amount of
at least 2.5 mm, a window total of at least 5 mm, or a joint signal in one
hour with surface CAPE at least 1000 J/kg, surface CIN magnitude at most
50 J/kg and precipitation at least 1 mm. Retain the separate wind override
for the maximum GFS 10 m wind speed strictly above 10 m/s. Evaluate the
10:00–20:00 Europe/Sofia flying window. Wind remains an explicit reason in
the daily OD and related weather-limitations assessment.

T-024 delivers the documented offline `uv` command and its versioned daily
output. T-025 owns connecting that output to the forecast API and displaying
the level and reasons in the UI. The integration storage design is open.
Use one daily sum with 35 points for precipitation (the greater of the hourly
peak and window total ramps), 35 for the strongest same-time surface CAPE/CIN
pair and 30 for mean low cloud and mean 2 m RH. The medium and high boundaries
are 25 and 65 points. Hourly evidence establishes the inputs and overrides.
Incomplete evidence yields a missing level unless it proves an override.

**Owner follow-up, 2026-11-10:** T-024 accepts verified feature builder v4 and
v5 with feature contract 3 and the exact packaged policy hash for each version.
The daily snapshot establishes lineage. OD uses the retained validator values,
including wind speed, so the v5 wind-direction change does not enter the score.

**Related files:** [`tasks.md`](tasks.md), [`architecture.md`](architecture.md),
[`project-brief.md`](project-brief.md), and [`handoff.md`](handoff.md).

### DEC-058 - Evaluate a GFS model-sounding cloudbase baseline with a blue-day state

**Status:** Accepted

**Date:** 2026-10-28 (supersedes the 2026-09-24 proposal and earlier thermal-top options)

**Context:** The owner selected a cloudbase-only first baseline with a separate
assessment of local cumulus formation. Existing GFS inputs are sufficient for
this conditional physical estimate. The six experimental GFS cloud diagnostic
fields are excluded from ingestion and backfill. IGRA remains later independent
profile validation under T-039; there is no new observation/provider dependency.

**Decision:** T-022 produces an offline Python batch, with no API/UI integration,
training, SQLite writes or training-dataset changes. Recover the full column
above model ground from retained compact grids, including levels omitted below
the actual site's elevation by the existing sampler. Keep the model surface,
PBL and profile on one reference. Preserve model/site terrain mismatch and
signed site AGL rather than shifting the temperature/moisture column to a DEM.
This is a T-022 reader, not a change to ingestion or shared feature policy.

Use pressure-weighted mean potential temperature and specific humidity over
100 hPa, the existing Romps liquid LCL, and MetPy 1.7.1 CCL/convective-temperature
diagnostics from the same mean moisture. Evaluate PBL-minus-LCL, surface heating,
low cloud and convective-temperature margin under the explicit versioned policy
in `predictions/cloudbase/policy.py`. The README documents rule order and exact
250 m, 1 K, 20/80% low-cloud and 99% surface-RH margins. They are uncalibrated
baseline thresholds, not claimed universal physical constants. Missing or
multiple CCL intersections remain indeterminate. Use 50/100 hPa and +/-1 K
sensitivity diagnostics without changing the central estimate. No arbitrary
entrainment or overshoot rule is introduced.

**Owner follow-up, 2026-10-28:** Version 2 retains the central LCL physics and
250 m/1 K formation margins, but uncertain formation has an explicit daily
potential-height fallback. Keep `coverage_complete` unchanged. Low cloud >=80%
and near-surface saturation yield unknown-type/indeterminate context rather
than asserting another cloud genus. Preserve timed significant-cloud advisories.
Daily `max_potential_base` uses only bounded indeterminate-hour LCL; blue/missing
hours cannot inflate it. An estimated maximum takes priority; otherwise use the
`potential_base_available` state, explicitly labelled as a conditional LCL.
All-blue days keep the no-cloudbase indicator. These fields support later UI
composition; this change does not implement API/UI integration. Old artifacts
remain immutable under their version 1 identities.

The hourly regimes are `cumulus`, `blue`, `other_cloud`, `indeterminate` and
`missing`; `other_cloud` is reserved and is not inferred solely from cover
or surface RH. A potential LCL remains distinct from a numeric estimated cumulus
base; only `cumulus` has the latter. Blue means local cumulus formation is not
supported, not that useful thermals or a clear sky are guaranteed. Other cloud
is not assigned a guessed fog/stratiform base. No usable thermal top, glider
sink assumption or cloud top is calculated.

Use eleven hourly instants 10:00--20:00 inclusive Europe/Sofia and preserve the
hourly timeline. The overview maximum is over numeric estimated bases only;
any one cumulus hour permits a maximum, with explicit partial-coverage flags.
Only eleven blue hours produce an all-day blue indicator. Every height retains
MSL, model AGL and signed site AGL. Available results have low confidence and
an explicit uncalibrated status. Final display emphasis and HTTP composition
wait until the owner addresses the combined product outputs.

**Consequences:** MetPy is a concrete task-owned dependency for CCL, pinned in
the uv project/lock. Results are immutable, content-addressed JSON/JSONL with
exact sampled inputs, policy, numerical versions, hashes, reasons and a report.
Only retained GFS 06Z D+1/D+2/D+3 with per-hour readiness by 16:00 Sofia enter;
missing readiness does not become clear-sky evidence. Retained metadata/matrices
are verified without requiring archived raw GRIB payloads. Synthetic tests do
not establish meteorological accuracy. The owner completed the version 2 sample replay; artifact and output-consistency
review passed on 2026-10-28. T-022 batch functionality is complete. Scientific
accuracy and observational calibration remain unverified.

**Related files:** [`architecture.md`](architecture.md),
[`handoff.md`](handoff.md), and [`../services/ml/README.md`](../services/ml/README.md).

### DEC-059 - Automate deterministic XCContest coordinate mapping dispositions

**Status:** Accepted

**Date:** 2026-09-25

**Supersedes:** The no-automatic-write portions of DEC-026 and DEC-027, and the
proposal-only portion of DEC-029. Their catchment geometry, approved-mapping
requirement, immutable artifacts, and residual human-review gate remain accepted.

**Context:** The all-distance T-020 collector will encounter many source launch
coordinates. Requiring manual rejection for points clearly outside every one of
the seven project catchments creates recurring review work without improving
mapping accuracy. Conversely, the project already maintains configured radii and
needs repeatable source token/takeoff-ID mappings for coordinate-confirmed
launches. New opaque tokens and IDs may still represent nearby or regional
launches such as Rogachevo, so absence of coordinates must not become an automatic
rejection.

**Decision:** Before residual proposal generation, `xccontest-ingest fresh` and
offline `resume` invoke `xccontest-site-mappings auto-apply`. It retains immutable
v3 automatic decision/report artifacts and writes approved `source_point` plus
observed `source_site_token` and `source_takeoff_id` mappings only when a valid
source coordinate is inside exactly one configured catchment and the source
country matches the target site. The catchment comparison is inclusive at the
radius boundary and never decodes opaque source tokens or calls a geocoder.

A valid coordinate outside all configured catchments is an audit-only automatic
rejection. It creates no source-site mapping and no canonical flight, but does
not block persistence of other approved records. Unknown evidence without valid
coordinates, overlapping catchments, country mismatch, and an approved mapping
whose valid coordinate conflicts with its mapped site remain quarantined for
human review. The automatic stage never alters or silently supersedes an active
mapping; it does not create a global token/ID blacklist or a new exclusion table.

**Consequences:** `site-mapping-v3` contains the automatic decision/report and
residual proposal artifacts; `validation-v3/<mapping-snapshot>/` records an
explicit `mapping_disposition` and auto-rejection count. Pipeline persistence
pauses only for residual `review_required` mapping quarantines. Existing approved
source mappings still accept records without coordinates, unless valid
coordinates show a direct contradiction. Unit coverage must prove unique
in-country approval, no-coordinate/manual residual behavior, outside-catchment
nonblocking rejection, and known-mapping coordinate conflict. Live source
collection remains separately owner-authorized.

**Related files:** [`T-020-xccontest-activity-ingestion-plan.md`](T-020-xccontest-activity-ingestion-plan.md),
[`../services/ml/README.md`](../services/ml/README.md),
[`../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/site_mapping.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/site_mapping.py),
[`../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/pipeline.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/pipeline.py), and
[`handoff.md`](handoff.md).

### DEC-060 - Bound XCContest activity scans to the Bulgarian XC season and stop empty-date sorts

**Status:** Accepted

**Date:** 2026-09-25

**Context:** T-020's all-distance daily scan captures one source-default view plus eight
explicit sort views for every source-offered date. Most winter dates have no rendered rows,
so that policy consumes paced source workload without producing training evidence. The
Bulgarian XC League's published season is 15 February through 15 October, while the main
XC season is commonly described more narrowly as April through September. Winter flying can
still occur, so skipped dates cannot be relabelled as no-flight or zero-probability days.

**Decision:** Keep the public XCContest command season-only. Internally, collect daily
all-distance activity and date-partition fallback views only from 15 February through
15 October inclusive; record every source-offered date outside that window in manifest v5's
per-target `skipped_activity_dates` audit. For an in-window date, retain the source-default parent view first. When it has no active
next page, accept it as complete without category or sort requests, including an exactly
100-row page. Partition only a paginated parent into exact categories, and run the eight
explicit re-sort views only for an exact-category default view that is also paginated.
Move between dates and categories through the current page's rendered selectors instead of
reopening the root and reconstructing season/country state. The untouched season parent and
threshold-first entry views retain their existing behavior.

**Consequences:** The policy reduces paced source views without manufacturing negative
examples. Out-of-window absence remains an explicit coverage limitation; a future product
season state must say that the XC forecast is outside its supported season rather than show
`0%`. Old v1--v4 manifests remain readable under their original scope. New v5 manifests
must validate the fixed policy, skipped dates, and the absence of date-scoped artifacts
outside the policy window. No date CLI option, parallel collection, pager use, or source API bypass is added. Because
no canonical URL is reconstructed between dates, both current-season and archived year-prefixed
URLs remain owned by XCContest's visible controls.

**Sources:** [Bulgarian XC League rules](https://www.xcontest.org/bulgaria/rules/),
[Bulgaria tourism paragliding guide](https://www.tourism.government.bg/sites/tourism.government.bg/files/uploads/info_materials/eng/sport.pdf),
and [Sopot XC conditions](https://airtribune.com/bpcup-2025-sopot-round/info).

**Related files:** [`T-020-xccontest-activity-ingestion-plan.md`](T-020-xccontest-activity-ingestion-plan.md),
[`../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/collector.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/collector.py),
and [`../services/ml/README.md`](../services/ml/README.md).

### DEC-061 - Persist reviewed XCContest stable-key exclusions

**Status:** Accepted

**Date:** 2026-09-26

**Would supersede if accepted:** Only DEC-059's statement that the automatic
mapping workflow creates no exclusion table. DEC-059's coordinate rules,
positive-mapping precedence, immutable evidence, and residual human-review gate
remain unchanged.

**Context:** A human-rejected mapping proposal is currently only run-local. The
same opaque source site token or takeoff ID can therefore create the same
proposal on every later run, even after a reviewer has verified that the exact
source identity belongs outside all supported canonical sites. This repeated
review will become costly when more seasons and locations are ingested. Weak or
changing evidence cannot safely use the same shortcut: names may be reused,
catchment geometry can change, and ambiguous or contradictory coordinates need
fresh human judgment.

**Proposed decision:** Add an audited `source_site_exclusions` table and reuse
only exact, manually reviewed `source_site_token` and `source_takeoff_id`
rejections. The existing minimal review input remains sufficient: the immutable
proposal identity plus `decision = rejected`; optional notes may provide extra
context. Do not require a reference, reviewer identity, review timestamp, or a
new hash field solely for this table. Do not persist name-only, source-point,
ambiguity, country-mismatch, or positive-mapping coordinate-conflict rejections
as reusable exclusions.

Positive mappings and fresh valid coordinates retain precedence. An exclusion
with a new in-scope coordinate, an ambiguous point, or another positively mapped
stable identifier becomes explicit human-review conflict evidence; it must never
silently reject the record. Applying a reviewed
decision stores proposal/run lineage and its technical insertion timestamp.
Extend the pipeline's existing mapping snapshot—rather than adding database hash
columns—so it covers sites, catchments, positive mappings, and exclusions for
safe validation reuse. Retirement is explicit and audited rather than deletion
or direct database editing.

**Consequences:** The mapping artifact and validation snapshot contracts require
new versions. Known applicable exclusions no longer create residual proposals or
block otherwise approved records, but still create traceable quarantine evidence
and no canonical flight. The current 26 reviewed token rejections are eligible
by key type and can use their existing minimal rejected decisions. Any future
site/catchment configuration change requires an explicit audit of active
exclusions; existing historical rejections are not inferred or backfilled.

**Related files:**
[`T-020-persistent-site-exclusions-plan.md`](T-020-persistent-site-exclusions-plan.md),
[`T-020-xccontest-activity-ingestion-plan.md`](T-020-xccontest-activity-ingestion-plan.md),
[`../packages/database/src/schema.ts`](../packages/database/src/schema.ts), and
[`handoff.md`](handoff.md).

### DEC-062 - Repair finalized XCContest raw evidence in a separate run

**Status:** Accepted

**Date:** 2026-09-27

**Context:** The completed 2024/2023/2022 raw run has 85 dated list views whose saved
HTML disagrees with the selected date or manifest observations. The offline parser
correctly refuses to continue. In particular, an empty stale-date view cannot
establish that a day had no flights. Editing immutable source artifacts or relaxing
parser validation would erase the evidence needed for T-020 labels.

**Decision:** Audit every artifact hash, saved selected date, row date, flight ID,
and count offline. For a finalized manifest-v5 run, a separate explicit live
repair operation may re-collect only inconsistent dated source-default views
through the rendered XContest controls at the configured source pace. Verify the
requested date in saved HTML and flight rows before checkpointing each view.
Stop on pagination or inconsistent evidence for coverage review. Copy verified
unchanged artifacts into a new raw run, retain the original run untouched,
record source and replacement hashes in a repair provenance sidecar, and
preflight all rows and counters before writing the new immutable manifest.
Only the new run key proceeds through ordinary offline parsing, mapping,
validation, and persistence.

**Consequences:** The collector revision advances to 6 because rendered list
snapshots now capture controls, rows, and HTML in one browser callback and wait
for the serialized selected date. Manifest schema remains v5. Repair collection
is live and resumable; `xccontest-ingest resume` remains strictly offline.
No activity absence or negative training label is inferred from an unverified
or uncollected view.

**Related files:** [`handoff.md`](handoff.md),
[`../services/ml/README.md`](../services/ml/README.md), and
[`../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/repair.py`](../services/ml/src/paragliding_forecasts_ml/ingestion/xccontest/repair.py).

### DEC-063 - Accept reviewed repaired 2022–2025 evidence as mature for label auditing

**Status:** Accepted

**Date:** 2026-10-01

**Context:** DEC-056 and the architecture require mature coverage before an
absent threshold can become a negative. They do not define a general late-upload
waiting period. The owner explicitly approved treating the two repaired
historical runs as mature for T-020 phase 2.

**Decision:** The maturity policy
`DEC-063-reviewed-repaired-seasons-2022-2025/1` accepts only:

- `9c70c7a0-89f2-4a56-8b8e-a608eb3dde6e` for source seasons 2022, 2023, and 2024;
- `89841b61-c681-4008-b833-031d4aee636e` for source season 2025.

Maturity does not waive raw/date/hash verification, accepted positive-distance
activity, complete coverage, terminal mapping, or canonical persistence checks.
It never turns a no-flight day into a negative. Legacy accepted flights may
retain confirmed positives with their own verified provenance, but legacy runs
are not a source of mature negative coverage. The 2026 subset is excluded.

**Consequences:** The offline audit pins these run/season identities through
`datasets/resources/flight-label-audit-policy.json`, not Python constants, and
records the configuration/hash and maturity-policy version in its manifest and
each site's date coverage. A local `--policy-file` may declare another reviewed
snapshot set without editing product code; a missing generic maturity rule is
not silently inferred for that set. The site catalog comes from SQLite.
This is an explicit acceptance of these historical snapshots, not a guarantee
against future uploads. A generic waiting period or maturity rule for another
run/season remains an open choice; do not infer one from this decision.

**Related files:** [`T-020-offline-flight-label-audit.md`](T-020-offline-flight-label-audit.md),
[`../services/ml/src/paragliding_forecasts_ml/datasets/flight_labels.py`](../services/ml/src/paragliding_forecasts_ml/datasets/flight_labels.py),
and [`handoff.md`](handoff.md).

### DEC-064 - Freeze the initial T-020 horizon-matched weather cohort

**Status:** Accepted

**Date:** 2026-10-04

**Context:** T-020 phase 2 produced a verified v2 audit of mature repaired
2022–2025 flight evidence. The owner chose 2022–2024 for development and the
whole 2025 source season for untouched backtesting, and excluded 2026 because
its current flight coverage is incomplete. Operationally, one evening issue
produces separate predictions for D+1, D+2, and D+3 target dates. Historical
examples must have the same shape.

**Decision:** The versioned `T-020-evening-weather-cohort/1` policy pins audit
`f30cf3707dc91a310a26938a6c3eb7ca9acacd933d7cfe5f4db6505e5f1ed714`.
Reserve all known 2025 site-days for backtesting. Select 160 known 100+ positive
and 160 known 100+ negative 2022–2024 site-days for the initial development
cohort. All development 200+/300+ positives, positives at sites with at most
20 development 100+ positives, and complete known rows on the reviewed
technical sample dates are mandatory. Allocate remaining seats by
site/season/month/threshold-vector strata and rank within strata with a pinned
hash seed. Record each row's conditional inclusion fraction and weight.

One future joined example represents one site, one target local date, one
issue local date, and one D+1/D+2/D+3 horizon. Its weather values come from
that horizon's newest complete GFS cycle available by DEC-055's 20:00 Sofia
cutoff. A site-day's flight outcome can appear in three such examples; all
three stay in the same chronological split. Preserve whole target-date groups
for validation and uncertainty estimation. The offline planner emits only
candidate cycles and valid-time/lead requests; source availability and actual
bytes require a separate metadata probe before acquisition.

**Consequences:** The pinned audit yields 320 selected development site-days
on 235 target dates and 242 backtest site-days on 131 dates, for 1,098 unique
target-date/horizon acquisition requests. Selection or audit changes create a
new content-addressed plan. The balanced sample changes class prevalence;
downstream calibration must define its target population and use the recorded
sampling design. This decision does not accept a GFS storage-retention policy,
authorize a broad download, or establish model performance.

**Related files:** [`T-020-phase-3-gfs-cohort-acquisition-plan.md`](T-020-phase-3-gfs-cohort-acquisition-plan.md),
[`../services/ml/src/paragliding_forecasts_ml/datasets/resources/weather-cohort-policy.json`](../services/ml/src/paragliding_forecasts_ml/datasets/resources/weather-cohort-policy.json),
and [`handoff.md`](handoff.md).

### DEC-065 - Require evening prediction and alert delivery by 20:00 Sofia time

**Status:** Accepted

**Date:** 2026-10-04

**Context:** The owner clarified that predictions and alerts must already have
been dispatched by 20:00 local time. DEC-055 had used 20:00 as the *source
availability* cutoff. A source file first available at that minute cannot be
processed and delivered by the same minute. A one-off metadata survey of 15
historical sample jobs and 42 recent issue/horizon jobs found 12Z completion
proxies as late as 19:18:58 local; the 06Z sample was available much earlier.

**Decision:** The primary D+1/D+2/D+3 evening issue and its alert dispatch
must finish no later than **20:00 Europe/Sofia** on the issue date, using the
IANA timezone (UTC+3 in summer, UTC+2 in winter). All historical predictor
rows must reflect a GFS cycle that the operational workflow can select,
process, and deliver under that rule. A completed 12Z cycle is preferred only
if a measured end-to-end schedule with reserved processing/dispatch margin can
meet the deadline; otherwise use a complete, processed 06Z fallback. Never
choose a later cycle merely because its source metadata predates 20:00.

**Open implementation choice:** The exact latest-safe source time, safety
buffer, whether the three horizons can use different cycles, and fallback
trigger require an operational three-horizon timing rehearsal. Prediction and
alert code do not yet exist, so no 20:00 SLA has been demonstrated. DEC-055's
20:00 *source* cutoff remains a recorded provisional historical convention,
not sufficient authority for broad training acquisition under this delivery
requirement. DEC-064's site-day selection and 2025 reserve remain valid, but
its acquisition cycle/cutoff reference must be versioned again if the safe
source deadline differs. Do not start the broad 1,098-job GFS backfill until
the matching operational and historical rule is frozen.

**Related files:** [`T-020-gfs-metadata-timing-probe-2026-10-04.md`](T-020-gfs-metadata-timing-probe-2026-10-04.md),
[`T-020-phase-3-gfs-cohort-acquisition-plan.md`](T-020-phase-3-gfs-cohort-acquisition-plan.md),
and [`handoff.md`](handoff.md).

### DEC-066 - Pin the first historical cohort to 06Z and defer 2025 acquisition

**Status:** Accepted by the owner for the T-020 implementation

**Date:** 2026-10-05

**Supersedes:** DEC-064's and DEC-065's provisional newest-cycle and 12Z-preference
rule for this historical acquisition. The DEC-064 site-day selection, 2025
reserve, and DEC-065 delivery deadline remain in force.

**Context:** The owner chose the 06Z cycle for every D+1/D+2/D+3 historical
example to leave enough time for forecast processing and alert delivery by
20:00 Europe/Sofia. The observed 12Z metadata tail left too little proven
margin. T-020 needs a development join; T-026 owns the untouched backtest.

**Decision:** Version the cohort policy as `T-020-evening-weather-cohort/2`.
For each issue local date select exactly that date's 06Z GFS cycle, require
every selected GRIB and `.idx` source timestamp to be no later than **16:00
Europe/Sofia**, and record the **20:00 Europe/Sofia** delivery deadline
separately. The four-hour interval is an initial engineering reserve, not a
measured end-to-end service guarantee. Missing or later source evidence is an
explicit excluded horizon, never replaced with 12Z, another date, or an
observation. Acquire the 2022–2024 development split first. Keep the whole
2025 cohort reserved and unchanged; its weather may be acquired later with
the same policy before T-026 evaluation.

For the current 705-job development scope, keep full raw evidence on verified
cold volumes before evicting only the hot raw GRIB payloads. The retained
local metadata, compact intermediate evidence, and SQLite graph remain
auditable. This is a reversible copy-and-evict procedure; it does not accept
irreversible global-raw pruning or change DEC-046 replay semantics. Cold
volumes and their immutable receipts are required for later full restore.

**Consequences:** The existing 12Z technical sample remains useful ingestion
evidence but is ineligible for the fixed-06Z development join. The policy
creates a new cohort plan ID and 06Z run IDs. A future change to cycle or
source deadline requires a new policy, plan, acquisition, and joined dataset
identity. Actual full-cohort metadata availability, throughput, and the live
20:00 delivery promise remain unverified until the owner runs the commands
and the prediction/alert pipeline is measured.

**Related files:** [`T-020-phase-3-gfs-cohort-acquisition-plan.md`](T-020-phase-3-gfs-cohort-acquisition-plan.md),
[`../services/ml/README.md`](../services/ml/README.md), and [`handoff.md`](handoff.md).

### DEC-067 - Bound negative reconstructed GFS downward shortwave radiation

**Status:** Accepted by the owner for the T-020 backfill repair

**Date:** 2026-10-06

**Context:** A 06Z D+1 job for 2021-10-02 fetched all 583 GRIB ranges and
passed spatial sampling and validation, but SQLite rejected a negative
`shortwave_radiation_w_m2` interval value. The original GFS DSWRF averages
were nonnegative. The 30–34 h and 30–35 h averages have a decoded packing
increment of 0.02 W/m²; deaveraging produced a minimum of -0.12 W/m² in one
compact grid cell. The simple packing-error bound is 0.09 W/m², so packing
alone is not proven to explain the entire discrepancy. Across 22 locally
retained parsed runs, original DSWRF was nonnegative and the lowest
reconstructed result was -0.12 W/m².

**Decision:** For current compact GFS normalization, reject a negative
original DSWRF value. After exact adjacent-hour deaveraging, clamp only
reconstructed negative values no lower than -0.20 W/m² to zero. Record the
correction method and a hash-chained report with source references, count and
minimum per affected interval. This is a deliberately small, provisional
physical near-zero tolerance, not a claim of a mathematically proven source
error bound. A value below it fails normalization before SQLite and retains
the raw evidence for investigation and offline resume. Do not silently
relax the SQLite nonnegative constraint or refetch a complete raw run merely
to repeat offline computation.

**Consequences:** Version compact normalization as `gfs-normalizer/9`; retain
read compatibility with existing `/8` compact artifacts. The failed
2021-10-02 D+1 job can be resumed offline after deployment. This decision
does not certify all future dates or change signed sensible/latent fluxes.

**Related files:** [`../services/ml/README.md`](../services/ml/README.md) and
[`handoff.md`](handoff.md).

### DEC-068 - Store GFS source readiness per valid hour and guard weather graph identity

**Status:** Accepted by the owner for the T-020 backfill repair

**Date:** 2026-10-06

**Context:** Two target-day jobs can use different forecast-hour files from the
same native GFS cycle. Their selected-file Last-Modified maxima differ, so
`weather_product_runs.available_at_utc` cannot represent both. The point-sample
schema also allowed its ingestion run and product valid time to refer to
different product runs, despite normal writers creating consistent rows.

**Decision:** Keep the native cycle identity in `weather_product_runs`. Record
`required_inputs_last_modified_at_utc` on `weather_product_valid_times` as the
maximum verified GRIB and `.idx` Last-Modified timestamp for that forecast hour.
The job's source-ready proxy is the maximum over its exact eleven valid hours;
the acquisition receipt and fixed 06Z issue cutoff are independent checks.
This metadata is immutable for a product/valid-hour identity. A conflicting
source revision must be investigated and represented with a new product
identity, never overwritten. Keep both `weather_point_samples` references:
its ingestion run owns the sampled/derived facts, while the product valid time
identifies the forecast hour. Enforce their shared product identity and the
daily snapshot input's matching run and point footprint in SQLite and at join.

**Rollout:** First add the nullable valid-hour field and relational guards.
Populate already persisted GFS rows only from hash-verified local request plans
through a one-off reviewed offline script; the product-level column remains
temporarily for migration safety. Remove it in a later forward-only migration
after the owner reviews the repair report. A missing per-hour timestamp fails
the T-020 06Z join. `started_at_utc` is unchanged.

### DEC-069 - Correct joined thermal features through an immutable derived layer

**Status:** Accepted by the owner for T-021

**Date:** 2026-10-21

**Context:** The T-020 development join is hash-addressed and its 705 succeeded
GFS runs have immutable feature and persistence evidence. Twenty of its 960
rows have four missing daily thermal metrics because valid pressure-profile
nodes between ground and the direct 2 m surface anchor were rejected.
Replaying all runs would require restoring raw files from external volumes.
The necessary surface, interval-flux and profile inputs are already present
in the local SQLite graph. A missing Pastrina flux hour ends at the start of
the flying window, so it does not prevent its ten-interval daily reduction.

**Decision:** Keep the existing SQLite graph and v3 joined dataset unchanged.
Recompute only the four affected daily thermal metrics from the 11 linked
persisted point samples and their ten exact flying-window intervals. Publish
an immutable, content-addressed correction artifact with the input projection,
old/new values, provenance and parent hashes. Materialize a new v4 joined
dataset ID from the verified v3 parent, applying only the allowlisted changes.
The correction and v4 dataset must be verifiable without SQLite or raw GRIB.
Neither raw restoration nor a GFS network acquisition is part of this repair.

**Consequences:** The original acquisition, run keys, feature manifests and
v3 dataset remain valid historical evidence. The v4 rows explicitly identify
their correction; downstream training must select the verified v4 ID when it
wants the repaired thermal values. A future full replay can still be done from
retained raw artifacts. IGRA normalization fixes are separately versioned and
do not change the GFS join.

**Related files:** [`handoff.md`](handoff.md) and
[`../services/ml/README.md`](../services/ml/README.md).

### DEC-070 - Develop XC models chronologically and pool the sparse 300+ conversion rate

**Status:** Accepted. The owner selected the unsmoothed conversion on
2026-10-31 and instructed implementation of the consolidated scope on 2026-11-02.

**Date:** 2026-10-31

**Context:** The owner approved temporary chronological training/validation and
regularization comparisons before fitting all development seasons, and asked
the agent to select and justify the 300+ orientation method and its constants.
There are three positive 300+ site-days among 42 positive 200+ site-days;
all 42 are mandatory development inclusions with sampling weight one.

**Decision:** Compare a small predeclared regularization grid using temporary
2022 fit / 2023 validation and 2022+2023 fit / 2024 validation. Keep target-date
sites/horizons grouped and purge future training outcomes at fold boundaries.
These are separate trial fits, not a requirement to incrementally update one
model. Freeze the recipe and refit all eligible 2022–2024 development data.
2025 remains independent evaluation, not calibration fitting or recipe tuning.

For the initial 300+ orientation, use the pooled empirical conditional rate
q=k/n across all seven sites and all three horizons, counting each training
site-day once. The owner explicitly selected this unsmoothed method on
2026-10-31, superseding the earlier delegated Jeffreys smoothing selection.
No prior or additive constants apply. The final development counts give
q=3/42≈0.071429 and p300(site,date,horizon)=p200(site,date,horizon)*q.
Trial fits use their training-fold counts only; 2025 never contributes.
Empty or unsupported evidence retains explicit insufficient-support handling;
a zero observed success count is not proof of zero population probability.

The shared q is a pooling assumption, not evidence of identical local rates.
p200 supplies site/date/horizon variation; no separate exceptional-day signature
is learned. Site-specific rates remain deferred. The output remains baseline,
exploratory and low confidence: empirical frequency does not establish exactness
or calibration. Serialize the method, training counts and input identity.

**Implementation scope accepted 2026-11-02:** Use the corrected joined v4
dataset `5e88d13ff67e201ce8b0f23ed2d517d5af188e6185cd1496cab8798316bf7394`.
Freeze all 67 available physical inputs (43 daily, 11 lower-layer, 13
upper-layer) with explicit source paths/units. All are required; exclude
structural-null provider cloud base and lower-layer vertical velocity. Do not
add T-022 output, raw hourly predictors or IGRA observations. Three wind
directions become sin/cos; seasonal sin/cos plus seven site and three horizon
one-hot coordinates produce 82 coordinates. Fit weighted means/scales for the
72 continuous coordinates on each stage's training subset only.

Fit p100 and q200=P(200+|100+) with L2 logistic regression, lbfgs, intercept,
max_iter=5000, tol=1e-8 and one numerical thread. Pin scikit-learn 1.9.1 through
uv. Compare C100/C200 in {0.03, 0.1, 0.3}; convergence warnings fail the fit.
Normalize inverse-inclusion weights across eligible unique training site-days
to mean one, then divide each across its three horizons without renormalizing
rows. Each conditional stage owns its scaler/reference/subset. Select by the
equal mean weighted Brier score over two thresholds, three horizons and two
chronological trials; use log loss then smaller C100/C200 for ties (absolute
score tolerance 1e-12). Evaluate against training-only constant rates. Missing
improvement does not switch model families or block technical completion.

The final outputs are p100, p200=p100*q200 and p300=p200*(k/n), with the
conversion computed from unique training site-days, stored with its counts and
lineage, and never reread from labels during inference. Either k=0 or n=0
makes p300 missing with insufficient_300_support; observed 0/n may remain in
diagnostics. Do not smooth it or publish an unsupported certain zero.

The versioned initial confidence policy is low for every available threshold,
with per-threshold reasons and training support. It is not an uncertainty
interval or a function of probability magnitude/input completeness. Explain
p100 and q200 separately using coefficient times deviation from each stage's
weighted training reference; group all 82 coordinates into 12 weather and
three context groups. Store all contributions and at most three ranked groups
per stage. Contributions are logits, not percentage points or causal effects.
For 300+, explain the pooled conversion rather than inventing a weather model.
T-025 owns API/UI presentation; T-026 owns independent 2025 evaluation. Neither
confidence promotion nor a fitted calibrator is included in T-023.

The accepted batch workflow is prepare, train-trials for 2023 and 2024,
select, train-final and predict. Preparation reuses the existing joined-dataset
verifier once; later commands validate their compact consumed artifacts.
Prediction takes explicit persisted GFS run keys and publishes exact inputs,
lineage and estimates in one immutable bundle, with read-only SQLite and no
flight-label access, downloads or training. Accept operational feature builder
v5/contract 3; do not silently substitute uncorrected v4. Use verified JSON
numerical serialization and reload checks, never pickle/joblib. No additional
prepare-inputs or generic verify CLI is introduced.

**Completion gate:** Passing synthetic tests is necessary but insufficient.
The agent runs dependency setup and technical checks. The owner runs every
real study/trial/selection/final-fit/prediction command. Verify those artifacts
and the seven-row retained-GFS smoke before Done; code ready with owner
execution pending is Review. Record measured
metrics, times/sizes and limitations. Lack of demonstrated development benefit
must be explicit and is not evidence of a validated forecast model.

**Artifact/report clarification accepted 2026-11-02:** JSON manifests and
payloads remain authoritative. Do not generate Markdown reports that merely
repeat study inputs, serialized model state or prediction records. Retain a
short deterministic report for chronological trial/selection comparisons,
where it helps assess candidates, baseline comparisons and limitations.
Any retained report is hashed like other payloads. Variable execution timing
belongs in stdout and manifest execution metadata outside content identity,
alongside creation metadata. Record pre-publication elapsed time in the
manifest and total command time/actual published bytes in stdout. Reusing
an existing bundle preserves its original publication metadata and reports
the current execution time on stdout.

**Consequences:** Owner preference prioritizes transparent observed counts over
additional smoothing assumptions. Jeffreys and other prior choices remain
unselected alternatives. Implementation does not authorize weather acquisition,
SQLite mutation, T-022 replay, a calibrator or later-ticket work.

**C-search expansion accepted 2026-11-07 (T-023):** The owner approved nine
predeclared values for each stage: {0.001, 0.003, 0.01, 0.03, 0.1, 0.3, 1, 3,
10}. This supersedes the three-value search for new runs, as regularization
experiment 2: 18 fits and 81 pairs per chronological trial, 36 trial fits plus
two final fits overall. Retain experiment 1 and its exact published bytes/IDs
for reproduction. Keep the feature/method policy and existing study unchanged;
freeze the expanded grid in a separately versioned, hashed experiment.json
alongside trials, selections and final models. Missing experiment metadata in
legacy artifacts means experiment 1. New training defaults to experiment 2;
an explicit --experiment-version 1 reproduces the old search. Selection must
consume both folds of the same experiment; final fitting inherits that version.
Splits, weights, inputs, model family, score/tie rules, confidence and the
reserved 2025 evaluation remain unchanged. The owner runs the new 2023 trial,
then 2024 after review; selection uses their new IDs. This is a fixed wider
development search, not an adaptive loop until a preferred score appears.

**Final model storage accepted 2026-11-07 (T-023).** Store final XC model
bundles in `data/models/xc-probability/<model_id>/`, following the trained
model zone in `data/README.md`. Use that location for publication and loading.
Studies, trials, selections and predictions use `data/processed/xc-probability/`.
Move the existing final bundle intact to retain its content ID.

**Related files:** [`../services/ml/README.md`](../services/ml/README.md) and
[`handoff.md`](handoff.md).

### DEC-071 - Publish operational 06Z forecasts to SQLite and retain compact evidence

**Status:** Accepted in the owner-approved T-025 implementation plan.

**Date:** 2026-11-17

**Decision:** Publish each validated GFS 06Z horizon for the selected XC model
in one SQLite transaction. Keep six Drizzle-owned STRICT tables and the original
immutable predictor packages. The weather run and XC model identify a
publication. Its seven snapshots and 77 cloudbase hours retain per-metric
confidence, limitations and eligible provenance links. The 16:00 Sofia source
cutoff and the 20:00 delivery deadline retain their distinct meanings.

A separate offline process may delete verified operational GRIB payloads 48
hours or more after publication under a per-run lock and durable intent and
receipt. Compact evidence remains available for predictions. The historical
cold archive workflow continues under DEC-066.

**Related files:** [operational workflow](../services/ml/README.md#publish-and-retain-operational-forecasts-t-025).

### DEC-072 - Read published SQLite forecasts on the home dashboard

**Status:** Accepted in the owner-approved T-025 implementation plan.

**Date:** 2026-11-17

**Decision:** Default the API to read-only SQLite for the active site catalog
and home forecast publications. Rank eligible GFS 06Z cycles first, then
publication time and IDs for the same site and exact Sofia target date.
Expose publication availability independently from metric availability. Keep
each selected publication's confidence, limitations, cloudbase regime,
timestamp and model metadata together.

DEC-015's dashboard routes and query parameters remain the transport for the
new summary and days response schemas. The local API and browser adopt these
schemas together. The home route selects only published dates and refreshes on
page reload. Explicit mock mode serves the demo and current detail route.

**Related files:** [HTTP API](../apps/api/README.md),
[web dashboard](../apps/web/README.md).

### DEC-073 - Read published details and exact weather evidence in one viewport

**Status:** Accepted in the owner-approved final T-025 implementation plan.

**Date:** 2026-11-18

**Supersedes:** DEC-018's provisional mock detail contract and DEC-072's
SQLite-detail-unavailable limitation. Home selection and refresh policy remain
in force.

**Decision:** Upgrade the existing local `/api/v1/forecasts` shape in API and
browser together. Reuse summary outputs, metadata and whole-publication ranking.
Pin one prediction before reading its inputs, drivers and hours in a short
read-only SQLite transaction. Never substitute a metric or input from another
publication. No Python execution or artifact-file reads occur at the API boundary.

Expose the fixed 67 XC fields, exact OD intervals, available cloudbase context
and five ranked published explanation groups. Resolve provenance against the
owning row, field, variant, statistic and time. Missing exact SQL inputs retain
names and artifact explanations; the full T-022 profile is not reconstructed
from older SQL profiles. Conflicting evidence and broken published graphs fail
with 5xx; missing values retain status and reason.

Keep eleven actual 10:00–20:00 Sofia cloudbase hours, signed site AGL and
estimated-first maxima. Draw linear segments and separate gradients only across
adjacent hours of one numeric type. Conditional LCL remains distinct from an
estimated cloudbase or usable thermal top. Blue has no numeric height or
clear-sky guarantee. Confidence remains the metric's recorded evidence; the
shared main meter refers only to P100.

Fit the toolbar, summary, paginated input/explanation panels and SVG chart in
one viewport. Remove the detail map and previous-run placeholder. Preserve
exact valid direct dates, availability-aware selectors, explicit Retry and
session caching until manual reload, including keyboard and touch information.

**Related files:** [HTTP API](../apps/api/README.md), [contracts](../packages/contracts/README.md),
[web dashboard](../apps/web/README.md).

### DEC-074 - Use Recharts for the hourly cloudbase plot

**Status:** Accepted by the owner after reviewing chart-library alternatives.

**Date:** 2026-11-25

**Supersedes:** The hand-built chart-rendering choice in the T-025 implementation
plan. DEC-073's data, segmentation, viewport and interaction requirements remain
in force.

**Decision:** Add MIT-licensed Recharts 3.x and its React-aligned `react-is` peer
only to the web workspace. Use `ResponsiveContainer`, `ComposedChart`, axes,
linear lines/areas and a reference line for the detail graph. Load the plot on
demand so the home route does not load the chart library.
Use a Recharts-scoped root npm override for `react-is`: npm otherwise resolves
the hoisted chart to the older test-tool peer despite the web's direct dependency.

Keep separate series/gradients for contiguous numeric segments, explicit nulls,
conditional LCL styling, isolated points, signed AGL in information and the
estimated-first daily maximum. Do not introduce curved interpolation, synthetic
heights or animated intermediate values. Recharts plot/scale hooks place the
themed regime band. Native DOM hour controls and the existing paginated React
portal tooltip retain keyboard, hover, pin, touch and hour/input synchronization,
including all-null hours. Disable the parallel Recharts accessibility layer to
keep one roving focus path through those controls.

**Related files:** [web dashboard](../apps/web/README.md),
[CloudbasePlot](../apps/web/src/features/forecast-details/components/CloudbasePlot.tsx).

### DEC-075 - Replace detail pagination with bounded scrolling

**Status:** Accepted by explicit owner request.

**Date:** 2026-11-25

**Supersedes:** The detail pagination choices in DEC-073/DEC-074 and the T-025
implementation plan. Data provenance, units, missing states, regime rendering
and keyboard/touch requirements remain unchanged.

**Decision:** Remove pagination controls and page-slicing logic. Render every
matching input/driver row in a keyboard-focusable, vertically scrolling list.
Keep the page and section shells within the fixed viewport. Detail information
popovers, including the hourly chart tooltip, show continuous structured content
with a 35vh cap and vertical overflow. Keep topic headings
for longer driver input lists. Use a shared 60%/40% name/value layout on all screen sizes; numeric values must not split into digits.
Home presentation remains unchanged. No new dependency is required.

### DEC-076 - Allow owner-managed permanent GRIB cleanup

**Status:** Accepted by the owner on 2026-11-27.

**Date:** 2026-11-27

**Context:** The owner requested a fast Windows shell script for deleting local
GFS GRIB payloads while retaining indexes and metadata, explicitly omitting
hash verification and an external archive. The owner will execute the script.

**Decision:** Permit the explicit manual `scripts/remove-weather-gribs.ps1`
workflow documented in the ML README. Its fixed scope is ordinary `.grib` and
`.grib2` files directly in UUID run payload folders under this checkout's
`data/raw/weather`. Preserve indexes, JSON, checkpoints and derived artifacts.
This supersedes DEC-066's mandatory cold-copy prerequisite for this explicit
owner-managed workflow. The verified archive workflow remains available.

**Consequences:** Permanent deletion forfeits full raw replay. The script uses
metadata-only selection and native deletion, with optional `-WhatIf`. It
does not inspect run completion, hash payloads or create archive/prune receipts.
Run it with raw writers stopped and after completing the required processing.
DEC-078 supersedes the completed-run check used by historical batch resume.
Full raw audits require their original evidence. The script was supplied for owner-run
execution. This decision does not establish backtest completion.

### DEC-077 - Overlap historical batch downloads with serial processing

**Status:** Accepted implementation choice under the owner's 2026-11-27
request for bounded parallel historical acquisition.

**Date:** 2026-11-27

**Decision:** Add optional `--max-workers` to `weather-backfill batch-run`,
defaulting to one. Concurrent threads download distinct
run plans. A single coordinator runs offline processing and SQLite persistence,
overlapping that processing with other downloads. Preserve the batch lock,
per-run download locks, immutable plans, checks and existing retry policy.
Keep `--max-jobs` as the total new-job limit. Reserve planned raw bytes and
2 GiB scratch for each active/waiting job above the frozen free-space floor.

**Consequences:** Failure or interruption stops new admission and drains active
downloads before releasing the batch lock. Downloaded raw remains resumable.
Serial offline processing avoids concurrent native decoding and competing
SQLite writers within this workflow. Real network speedup remains an owner-run
measurement. Acquisition identity and dataset/model semantics are preserved.

**Owner simplification — 2026-11-27:** Remove the redundant batch resume
CLI alias after checking callers. `batch-run` handles initial execution and
resume with the same batch ID, including bounded concurrent downloads.

### DEC-078 - Resume batches after completed-run GRIB cleanup

**Status:** Accepted under the owner's 2026-11-27 request to continue persisted
runs after permanent manual cleanup.

**Date:** 2026-11-27

**Decision:** When the verified run ledger reports `persisted`, skip that job
only after checking its `succeeded` SQLite run, target date and GFS cycle
against the frozen plan. Use the same check for sequential and concurrent
backfill. This supersedes the full raw/archival audit previously performed
before skipping a completed job. Use the normal collector and offline
verification for unfinished jobs. No run keys or dates are hardcoded.

**Consequences:** Missing GRIB payloads do not block completed-job skipping.
This is a completion/identity check, not a full stored-graph or artifact audit.
Downstream prediction and dataset verification keep their input-validation
boundaries. Missing or mismatched database evidence fails explicitly. Full
raw replay remains unavailable after permanent deletion.

### DEC-079 - Frozen artifact-only 2025 XC backtest

**Status:** Accepted by the owner through the T-026 implementation plan and
2026-12-05 instruction to implement it.

**Date:** 2026-12-05

**Decision:** Evaluate the pinned T-023 model directly on the verified 2025
source-season joined dataset, with labels kept outside inference. Freeze the
protocol in `xc-backtest-policy-v1.json`. Reuse weighted development constant
rates as comparator and diagnostic cutoffs, with a separate 50% reference.
Score Brier, log loss, ranking, confusion and calibration diagnostics by
threshold/horizon and pooled horizon, with equal six-cell 100/200 Brier primary
mean. Use 2,000 shared paired target-date bootstrap draws (PCG64 seed 20261204)
for individual approximate 95% Brier-difference intervals. Retain exclusions,
missing predictions and rare-event support explicitly.

**Consequences:** No fitting, calibration, threshold selection or UI confidence
promotion uses the holdout. Publication and replay require the original joined
artifacts and frozen model/study, without SQLite, GRIB, interim or network access.
The report estimates recorded XC outcomes in the activity-conditioned cohort,
not all calendar days or flight safety. Real backtest/reuse/replay commands are
owner-run; synthetic checks alone do not complete T-026.

### DEC-080 - Start alerts with an owner-only dashboard watchlist and provisional thresholds

**Status:** Accepted by the owner for the initial channel and thresholds.
T-028 implements the detailed behavior below.

**Date:** 2026-12-13

**Decision:** Implement the first alert channel as a dashboard watchlist for
the owner only, without Telegram or another external delivery channel. Start
100+ activation at P100 >= 0.40 and withdraw that criterion only below 0.35;
start 200+ activation at P200 >= 0.15 and withdraw only below 0.12. These are
initial settings, not final or empirically optimal thresholds. Do not create
an independent 300+ alert.

Evaluate these settings on historical development evidence without tuning on
the reserved 2025 season. The requested evidence includes weekly alert counts,
confirmation and missed recorded 100+/200+ outcomes, and one same-site/date
D+3 through D+1 history. Distinguish missing forecast updates from withdrawn
criteria. Show forecast source and the latest forecast timestamp on the map.
Retain the 20:00 Europe/Sofia update target; this decision does not establish
an operational delivery SLA.

**Consequences:** The previous watchlist-plus-Telegram proposal is superseded
for the first version. The supplied response does not explicitly approve all
proposed material-change cutoffs, OD-change messages or final-evening message
rules. Confirm those semantics in the detailed plan. Deployment-machine and
possible future Telegram choices remain deferred until after the local test.
This decision does not select a schema, evaluator language or new dependency,
and does not mark T-027 or T-028 complete.

**Refinement accepted 2026-12-15:** Keep alert policies as versioned JSON
resource files rather than introducing a policy table. Persist structured
codes and data rather than a plain-text message; each channel owns its
presentation. The owner requested a simpler single-table persistence proposal
instead of separate evaluation/event tables. The precise single-table schema
is still under discussion. Future external delivery state belongs to its
own channel/recipient tracking when that channel is implemented.

**Refinement accepted 2026-12-17:** Use two tables. Append one evaluation
per alert-worthy event and distance threshold (100 or 200 km). Each evaluation
can have multiple channel notification records. The first channel is the daily
watchlist, with notifications unread until opened. Activation, withdrawal,
reactivation and changes of at least 10 percentage points for 100+ or 5 for
200+ can trigger notifications. Missing or restored forecasts are handled as
forecast freshness in the dashboard. OD changes and reaching D+1 on their
own do not trigger notifications.
This supersedes the single-table proposal. The versioned policy resources
and channel-specific rendering still apply.

**Normalization refinement:** Each evaluation requires a foreign key to the
exact published prediction. The prediction graph supplies the site, target
and issue dates, and historical presentation data. In the physical
schema, use prediction ID, threshold, event type and immutable policy version
as the deduplication tuple. Derive criterion state from the event history.

**Implementation refinement:** Order signal state by forecast cycle,
publication time and IDs. A probability-change event preserves earlier active
events. Withdrawal and reactivation deactivate every prior active event for
the same site, target date and threshold while preserving read flags. The
Python evaluator runs inside `forecast-publish` after the current issue's
publication jobs, including partial publication and retries. The owner can
replay retained operational issues with the read-only preview command.
The watchlist is available on loopback API bindings. A deployment proxy uses
its own owner access control and forwards to the loopback API.

**Related files:** [task backlog](tasks.md), [handoff](handoff.md),
[initial alert model](project-brief.md#11-initial-data-model).

## Open decisions

| Question                                                                                                                  | Options / constraints                                                                                                                                                                                                                                              | Resolve by                                                               |
| ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| What retention, attribution, licensing, and rate limits apply beyond the current XCContest browser workflow?              | T-013 has a project-owner-confirmed ordinary low-volume UI workflow; do not extend it to bulk/commercial use or SkyNomad without explicit terms.                                                                                                                   | Before broader collection or product use.                                |
| What final production attribution, retention, and archive-operation wording is required for the selected weather sources? | T-018 uses direct NOAA GFS. T-038 may add CDS ERA5 only after its evidence gate; preserve source/permission evidence and the applicable Copernicus/ECMWF attribution if it does. Confirm final product wording and retention operations before commercial release. | Before a commercial release.                                             |
| How should later external alert delivery and deployment work? | DEC-080 selects an owner-only dashboard watchlist first. Choose the execution machine after the local test; consider Telegram only if subsequently requested. | After the local T-028 test. |
| Has T-022 been observationally calibrated? | The owner-run version 2 replay and output-consistency review passed for 36 runs; they do not establish meteorological accuracy. Conditional LCL and estimated bases remain explicitly uncalibrated. | Later independent validation; T-039 covers GFS/profile comparison. |
| What deployment/distribution model is required beyond local development?                                                  | The MVP is local-first; cloud/distributed infrastructure needs a demonstrated requirement.                                                                                                                                                                         | No task assigned; decide when deployment becomes an accepted scope item. |
| What license should the repository use?                                                                                   | No open-source license is currently selected.                                                                                                                                                                                                                      | Repository owner decision; no task assigned.                             |
| Which sites or countries should be added after the initial Bulgarian release? | The initial seven sites have seeded coordinates and catchments. Future candidates should be reviewed for source access, coverage, coordinates and model suitability. See [DEC-024](#dec-024---derive-xccontest-country-scope-from-all-canonical-sites) and [DEC-026](#dec-026---configure-geographic-catchments-for-every-initial-launch-site). | Deferred for owner prioritization after handover. |