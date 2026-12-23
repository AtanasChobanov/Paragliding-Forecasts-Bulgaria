# Development guide

## Package-manager boundaries

- Use npm from the repository root for `apps/*` and `packages/*`.
- Use uv with `--project services/ml` for Python dependencies and commands.
- Commit `package-lock.json` and `services/ml/uv.lock` after they are generated.
- Do not use Yarn, pnpm, pip requirements files, Poetry, or manually managed
  virtual environments unless the project records an explicit migration.

## Clean-checkout setup

Use the [root quick start](../README.md#quick-start) for the install order,
shell commands, local configuration and server startup. For Python work,
follow the [ML environment setup](../services/ml/README.md#environment-setup).
Jobs that ingest or publish source data also use
[local source policies](../data/README.md#local-source-policies).

## Adding dependencies

These are examples for implementation work, not additional clean-checkout
setup steps. `uv sync` installs the declared Python dependencies; `uv add`
changes `pyproject.toml` and the lockfile.

Install JavaScript dependencies into the package that owns them:

```powershell
npm.cmd install express --workspace @paragliding-forecasts/api
npm.cmd install react --workspace @paragliding-forecasts/web
npm.cmd install zod --workspace @paragliding-forecasts/contracts
```

Install Python dependencies through uv:

```powershell
uv add --project services/ml pandas
uv add --project services/ml --dev pytest
```

Avoid adding application dependencies to the npm workspace root. Root-level
dependencies are reserved for tooling used across multiple TypeScript
workspaces.

## SQLite schema and migrations

`packages/database` owns SQLite schema declarations, reviewed Drizzle
migrations and migration history. Node uses its built-in SQLite engine.
Python reads or writes records through an adapter against the migrated schema.

Apply committed migrations during [local setup](../packages/database/README.md#apply-migrations).
If your ticket changes the schema, use the generation and verification
commands in the [database README](../packages/database/README.md#schema-maintenance-commands).

Use `db:generate` to create SQL migration files from the Drizzle schema,
review the result, then apply it through `db:migrate`. Keep the schema
declaration, generated SQL, and migration snapshots together in the commit.

Migration names passed to Drizzle Kit are concise lower `snake_case`, for
example `create_flight_foundation`. Never edit or rename a migration that has
been applied outside a disposable local test database; create a new migration.
Migration tests must start with a fresh ignored SQLite file and prove the
migrator can be run again safely.

## Command contract

The runnable workspaces implement these root commands:

| Command | Contract |
| --- | --- |
| `npm run dev` | Supervise the API and Vite watchers; stop the sibling when either exits |
| `npm run dev:api` | Build contracts and database workspace and start the API watcher |
| `npm run dev:web` | Build contracts and start Vite on the configured strict port |
| `npm run start:api` | Build API and its workspace dependencies and start compiled JavaScript |
| `npm run build` | Build database, contracts/API, and emit the production Vite bundle |
| `npm run typecheck` | Type-check database, contracts, API and web, building declarations required by the workspaces |
| `npm run lint` | Lint TypeScript and TSX source/tests, including database |
| `npm run format:check` | Verify maintained TS/TSX/HTML/SCSS/config formatting |
| `npm test` | Run database, contract, API, and web unit/integration/component suites |
| `npm run test:coverage` | Run V8 coverage for database/contracts/API/web and enforce thresholds |
| `npm run test:browser:install` | Download the Playwright Chromium binary used by browser smoke tests |
| `npm run test:browser` | Run local mock and disposable SQLite browser fixtures headlessly |
| `npm run test:browser:headed` | Run the same smoke tests with visible Chromium |
| `npm run test:browser:ui` | Run browser smoke tests through Playwright's interactive UI |
| `npm run db:generate --workspace @paragliding-forecasts/database -- --name <lower_snake_case_name>` | Generate a named migration for review |
| `npm run db:check --workspace @paragliding-forecasts/database` | Validate Drizzle schema/migration metadata |
| `npm run db:migrate --workspace @paragliding-forecasts/database` | Apply reviewed committed migrations to the configured local database |
| `npm run repo:check` | Validate repository and runnable workspace structure |

The root test commands include all four implemented TypeScript workspaces.
Each executable command must perform real work and fail when its child check
fails.

## Environment variables

`.env.example` is the reviewed contract for local configuration. `.env` is
ignored and local. When adding a variable:

1. add a safe example value and comment to `.env.example`;
2. validate it at the owning application's startup boundary;
3. document it in that subproject's README;
4. never expose secrets through a `VITE_` variable.

An application validates only configuration it currently consumes. Reserved
future settings may remain documented without forcing an unrelated service to
own their semantics.

## Branch and review flow

Use short-lived ticket branches and pull requests, including for scaffolding.
Recommended names are `feature/T-123-short-description` and
`fix/T-123-short-description`. Keep `main` in a reproducible state and reference
the backlog item in commits and pull requests.

## Checks by area

Run the checks relevant to the changed area.

| Area | Expected checks |
| --- | --- |
| Repository | structure/workspace validation and clean-lockfile install |
| Web | typecheck, unit/component tests, production build, browser smoke test |
| API | build, lint, format, typecheck, unit/integration tests, real-socket smoke test |
| Contracts | build, schema/type tests, invariant and compatibility checks |
| Database | fresh-file migrations, migration idempotence, schema/constraint integrity, and connection-path checks |
| ML | Ruff, pytest, schema/data-quality checks, reproducible backtests |

Do not make the root command report success by swallowing failed child checks.

## Data and safety

Run ingestion against cached or frozen samples during automated tests. Live
source checks should be explicit and rate-limited. Document provider terms,
attribution, timezone handling, coordinate assumptions, and missing data.

Forecast outputs are decision support. UI copy, API fields, screenshots, and
demo notes must not imply a guarantee of safe flying conditions.
