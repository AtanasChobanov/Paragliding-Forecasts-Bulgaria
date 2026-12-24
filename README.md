# Paragliding Forecasts Bulgaria

Local-first decision-support software for identifying promising paragliding
cross-country (XC) days in Bulgaria. The dashboard presents GFS-based
forecasts, XC probabilities trained on historical flight evidence, and a
local alert watchlist.

> **Safety:** this project is planning support, not an aviation weather service
> and not a guarantee that a day is safe or flyable. Pilots remain responsible
> for official weather checks, airspace, site rules, equipment, and personal
> decisions.

## Quick start

### 1. Install the tools

- [Git](https://git-scm.com/install/) to clone the repository.
- [Node.js](https://nodejs.org/en/download) **24.x** with **npm 11.x** for the
  API, dashboard and migrations. Choose the 24.x line on the download page.
- A web browser to open the dashboard.
- [uv](https://docs.astral.sh/uv/getting-started/installation/) for the Python
  workflows. uv can install the required **Python 3.12.10** when it syncs the
  project. The dashboard can run before you set up Python.

Open a new terminal after installation and check the tools on your PATH.

```bash
git --version
node --version
npm --version
```

In Windows PowerShell, use `npm.cmd --version` and the `npm.cmd` commands
below to avoid execution policy restrictions on `npm.ps1`.

### 2. Open the project root

Clone the project if you need a copy.

```bash
git clone https://github.com/AtanasChobanov/Paragliding-Forecasts-Bulgaria.git
cd Paragliding-Forecasts-Bulgaria
```

If you received a specific branch or revision, check it out before installing.
For an existing download, open the folder containing `package.json` and
`.env.example`. Run the following commands from that folder.

### 3. Install the npm workspaces and create local configuration

Run one block for your shell. The copy step preserves an existing `.env`.
The first dependency install needs access to the npm registry or a warm cache.

**macOS / Linux**

```bash
npm ci
if [ ! -f .env ]; then cp .env.example .env; fi
```

**Windows PowerShell**

```powershell
npm.cmd ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

`npm ci` installs and links all four workspaces from `package-lock.json`.
For a first local run, the template values are sufficient.

### 4. Migrate SQLite and start the dashboard

The default `FORECAST_DATA_MODE=sqlite` reads from
`data/local/paragliding.db`. Run the migrator before starting the servers for
the first time and again when pulling changes with new committed migrations.

**macOS / Linux**

```bash
npm run db:migrate --workspace @paragliding-forecasts/database && npm run dev
```

**Windows PowerShell**

```powershell
npm.cmd run db:migrate --workspace @paragliding-forecasts/database
if ($LASTEXITCODE -eq 0) { npm.cmd run dev }
```

Start `dev` once the migration has succeeded. It builds the shared contracts
and database code, then starts Express and Vite together. Leave the terminal
running and open [the dashboard](http://localhost:5173). To check the API,
open [its health endpoint](http://127.0.0.1:3000/health) and look for the JSON
status `ok`. Press Ctrl+C in the terminal to stop both servers.

A freshly migrated database contains seven sites. Its forecast dates are
unavailable until data has been published. The watchlist starts empty and
populates when published forecasts trigger alerts. The dashboard reads SQLite
publications through the API. Python batch commands produce new publications.

### Start with demo data

For synthetic forecasts and watchlist examples, set `FORECAST_DATA_MODE=mock`
in the root `.env` and run `npm run dev` (`npm.cmd run dev` in PowerShell).
This mode can skip the SQLite migration and the Python setup. To switch back,
stop the servers, set `FORECAST_DATA_MODE=sqlite`, and return to
[step 4](#4-migrate-sqlite-and-start-the-dashboard).

### Set up the Python workflows

Follow the [ML environment setup](services/ml/README.md#environment-setup)
to install the locked Python dependencies and verify ecCodes. To populate
the SQLite dashboard, follow [forecast publication](services/ml/README.md#publish-and-retain-operational-forecasts-t-025).
That workflow requires `data/local/gfs-usage-policy.json` and a compatible XC
model bundle. For XCContest and future ERA5 work, see the
[local source policy checklist](data/README.md#local-source-policies).

## Local configuration

Edit the root `.env` and restart the servers after changing it. The defaults
in `.env.example` work together.

| Setting | Default | When to change it |
| --- | --- | --- |
| `FORECAST_DATA_MODE` | `sqlite` | Set `mock` for the synthetic demo. |
| `DATABASE_URL` | `file:./data/local/paragliding.db` | Choose a repository-relative `file:` path below `data/`. Apply migrations to that file and use the same path for publication. |
| `API_HOST`, `API_PORT` | `127.0.0.1`, `3000` | Keep the local API on loopback. If its port changes, update `VITE_API_BASE_URL` too. |
| `VITE_API_BASE_URL` | `http://127.0.0.1:3000` | Use the absolute HTTP(S) URL the browser should call. |
| `WEB_PORT`, `CORS_ORIGIN` | `5173`, `http://localhost:5173` | If the web port changes, update the origin and use that exact scheme, host and port in the browser. |

If the API or Vite reports an occupied port, stop the other process or change
the corresponding port and its paired setting above. An API error about a
missing file or schema calls for checking `DATABASE_URL` and applying
migrations before startup.

Keep `.env`, credentials, datasets, model bundles and local databases out of
Git. See the [local data rules](data/README.md) and the
[API](apps/api/README.md#configuration) and
[web](apps/web/README.md#configuration) settings.

## Other development commands

| Command | When to use it |
| --- | --- |
| `npm run repo:check` | Check the repository structure and workspace metadata. |
| `npm run dev:api` | Run only the API in watch mode. |
| `npm run dev:web` | Run only Vite when an API is already available at `VITE_API_BASE_URL`. |
| `npm run start:api` | Build and run only the compiled API without a watcher. |
| `npm run build` | Build the workspaces and emit the production web bundle. |

See the [development guide](docs/development.md#command-contract) for linting,
type checks, and tests, and the [web README](apps/web/README.md#browser-smoke-tests)
for the optional Playwright setup.

## Current dashboard

Choose a location and one of five Sofia calendar dates. The dashboard shows
100+/200+/300+ km chances, cloudbase or conditional LCL in metres MSL, and
overdevelopment risk. Published predictions carry the `baseline` status with
per-metric confidence and limitations. Use the information button in the
overview header to inspect the source cycle, publication time, horizon and
model versions.
Dates without a publication are disabled. Reload the page to see newly
published forecasts or update the five-day window after Sofia midnight.

Available cards link to `/forecast?site=<slug>&date=YYYY-MM-DD` in both modes.
Detail shows all 67 XC inputs, metric-specific published drivers and eleven
cloudbase hours with distinct regimes and height references. Input and
explanation panels scroll within the detail view. Information buttons
identify synthetic data in explicit `mock` mode.

In SQLite mode, the dashboard shows the latest forecast source, cycle and
publication time on the map. The header bell opens
active unread notifications. **Alert Watchlist** opens the full history and
the original forecast evidence for each event. See the
[watchlist workflow](services/ml/README.md#evaluate-the-daily-watchlist-t-028)
for publication and preview.

## Known limitations

The dashboard uses low-confidence baselines. Sparse recorded flights,
especially at 200+ and 300+ km, and gaps in historical forecast evidence limit
what the models can establish. The separately supplied source policy files
contain demo placeholders. Review actual source terms and obtain any required
permission before public or commercial release. [Known limitations and safety](docs/limitations.md).

## Documentation map

- [Architecture](docs/architecture.md) and [decisions](docs/decisions.md) for
  system boundaries and accepted choices.
- [Development guide](docs/development.md) and [contributing](CONTRIBUTING.md)
  for engineering and review workflows.
- [Backlog](docs/tasks.md) for ticket scope and status.
- [Final review](docs/T-037-final-review.md) for the self-guided demo,
  retrospective and test results.
- [Handoff](docs/handoff.md) for the deliverables, verification and remaining
  work for the final review.
- [Web](apps/web/README.md), [API](apps/api/README.md),
  [contracts](packages/contracts/README.md),
  [database](packages/database/README.md), and [ML](services/ml/README.md) for
  workspace commands and behavior.

## Delivery and definition of done

Work is delivered in two-week Takts. A ticket is done only when its behavior is
reproducible from a clean checkout, relevant assumptions and data status are
documented, appropriate checks pass, and known limitations are recorded.

## License

No open-source license has been selected yet. Add one only after the repository
owner makes an explicit licensing decision.
