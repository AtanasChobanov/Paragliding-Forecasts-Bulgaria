# Web dashboard

React and Vite serve the forecast dashboard and owner watchlist. React Router
owns navigation, TanStack Query owns server state, and
`@paragliding-forecasts/contracts` validates API responses. The interface uses
SCSS Modules, shared theme tokens and self-hosted Inter.

## Run locally

Follow the [root quick start](../../README.md#quick-start) for the API and
Vite together. If the API is already running at `VITE_API_BASE_URL`, start
only Vite from the repository root:

```bash
npm run dev:web
```

Open [the dashboard](http://localhost:5173) with the default configuration.
Use `npm.cmd` in place of `npm` for these commands in PowerShell.
Starting Vite this way rebuilds the contracts. If an API watcher restarts
after that build, wait for its health endpoint to respond before loading
the dashboard.

## Configuration

Browser-exposed variables must use Vite's `VITE_` prefix. Never place secrets
in web environment variables because they are bundled into client code.

Vite reads configuration from the repository root. Restart it after editing
`.env`.

- `VITE_API_BASE_URL` - absolute HTTP(S) base URL of the local Express API;
  required at startup in the browser and supplied by `.env.example`.
- `WEB_PORT` - Vite development port, default `5173`. Vite reports an error
  if the port is occupied. Match the dashboard's exact browser origin in
  `CORS_ORIGIN` on the API.

## Web workspace checks

```bash
npm run build --workspace @paragliding-forecasts/web
npm run typecheck --workspace @paragliding-forecasts/web
npm test --workspace @paragliding-forecasts/web
npm run test:coverage --workspace @paragliding-forecasts/web
```

These commands and standalone `dev:web` build the shared contracts first.

## Browser smoke tests

After `npm ci`, install the matching Playwright Chromium once per machine
and after updates that require a new browser build.

```bash
npm run test:browser:install
npm run test:browser
```

Playwright starts its own mock and SQLite fixtures. The API ports are 3300
and 3301 and the web ports are 5373 and 5374. The SQLite fixture migrates a
disposable database. Use `npm run test:browser:headed` for a visible browser
or `npm run test:browser:ui` for interactive debugging.

## Pages

| URL | Page |
| --- | --- |
| `/?site=<slug>&date=YYYY-MM-DD` | Select a site and date, view the overview and comparison cards, and inspect recent forecast availability. |
| `/forecast?site=<slug>&date=YYYY-MM-DD` | Inspect an exact forecast, its model inputs and explanations, and hourly cloudbase. |
| `/watchlist` | Browse active and inactive 100+ and 200+ km alert history. |
| `/watchlist/:id` | Inspect the forecast evidence behind one alert evaluation. |

## Dashboard

The wide layout places the overview and comparison cards beside the location
map, with the five-day strip spanning the bottom. The panels stack on narrow
screens. The overview includes the 100+ km probability bar and cards for
200+, 300+, cloudbase and overdevelopment risk. Each metric shows its own
confidence and data status. The comparison and date card confidence readings
describe P100. A missing P100 leaves the other metrics visible.

Cloudbase and conditional LCL show whole metres MSL. Blue, other cloud,
uncertain and unavailable have distinct labels. Positive probabilities below
0.01% display as `<0.01%`. The overview and comparison information panels
show source, publication and model metadata. In SQLite mode the map shows
the selected forecast's source, cycle and publication time, including a
missing newer issue when the selected date uses older data.

The map uses React Leaflet and OpenStreetMap raster tiles. The native location
selector and map pins use the same site catalog and URL selection. The selector
supports full keyboard navigation, and the map supports pointer pan and visible
zoom controls. If the tile service is unavailable, the location names,
selection and forecast stay usable.

### URL selection behavior

An unknown site falls back to the smallest catalog ID. The home route
requests five dates centered on Today in `Europe/Sofia` from the API.
A requested available date stays selected. Otherwise the route prefers
available Today, then the nearest available future date, then the nearest
available past date. Without a publication the URL keeps just the site.
Unpublished date buttons are disabled. Published dates with missing P100
remain selectable. Intentional site/date changes are recorded in browser
history.

Other Locations shows the three catalog entries after the smallest ID.
One batched request deduplicates those sites with the selected site and
populates the overview and comparison cards for the chosen date.

## Detailed forecast view

Open a forecast from the overview or an available comparison card in either
SQLite or mock mode. The site and date controls request an exact publication.
A valid date outside the five-day preview stays in the selector. An
unpublished exact date shows an empty state. **All sites** returns to the
dashboard with the same selection.

The summary shows probabilities, cloudbase or conditional LCL, and
overdevelopment risk with confidence, limitations and publication metadata.
Three evidence panels give access to:

- **Forecast inputs.** Scrollable grouped lists expose all 67 XC feature
  fields and the hourly OD/cloudbase context. Row details preserve source,
  quality, canonical units, interval and layer bounds, and missing reasons.
- **Explanations.** Five metric tabs or a compact selector show the ranked
  drivers and their inputs. XC drivers reflect model direction relative to
  the training reference. P200 can show its conditional step and P300 its
  pooled support. OD explanations preserve points and critical overrides.
- **Hourly cloudbase.** A lazy-loaded Recharts plot displays eleven Sofia
  hours. Solid lines and circles show estimated base, dashed lines and
  diamonds show conditional LCL, and the regime band identifies blue,
  other cloud, indeterminate and missing hours. Numeric segments break at
  gaps. The daily peak follows the published estimated-first selection.

Selecting an hour on the chart synchronizes the hourly input panels. The
hour tooltip includes MSL, model and site AGL, confidence, regime, reason and
matching input values. Arrow keys and Home/End move among hours. Enter or
press pins the tooltip. Escape or an outside press dismisses it. Evidence
lists and longer information panels scroll within the detail layout.

Recharts is a web workspace dependency. Keep its `react-is` peer and the
root npm override aligned with React when upgrading.

## Alert Watchlist

The header bell shows active unread notifications and the total unread count.
Opening the tray refreshes the list. Selecting a notification opens its
evaluation and marks that notification as read. A failed acknowledgment
keeps the detail open with a retry control. Opening an evaluation from history
leaves read status as it was.

The watchlist includes active and inactive evaluations, with **Load more**
for additional pages. Each detail page shows its threshold and event type,
the probability and any previous notified value, confidence, cloudbase or
conditional LCL, OD risk and exact publication lineage. Mock alerts are
labeled as examples and their read state resets on API restart.

## API queries and recovery

The browser distinguishes network errors, HTTP Problem Details and invalid
successful responses. TanStack Query propagates cancellation and retries one
network or HTTP 5xx failure. The site catalog, date preview and forecast
content keep independent states and offer Retry where applicable. Forecast
queries reuse cached results across navigation. Reload the page for a new
publication or Sofia calendar day. Watchlist queries refresh on focus and
after a successful acknowledgment.

## Source layout

```text
apps/web/
├── index.html
├── src/
│   ├── app/                        # Providers, route registration and query client
│   ├── components/
│   │   ├── app-header/              # Header and navigation
│   │   ├── content-state/           # Shared loading, empty and error states
│   │   └── dashboard-panel/         # Shared panel shell
│   ├── config/                     # Browser runtime configuration
│   ├── features/
│   │   ├── alerts/                  # Bell, history, evaluation and alert queries
│   │   ├── dashboard/components/    # Overview, comparisons, map and date controls
│   │   └── forecast-details/components/ # Evidence panels and hourly chart
│   ├── routes/
│   │   ├── dashboard/
│   │   └── forecast-details/
│   ├── services/api/               # HTTP client, dashboard and watchlist endpoints
│   ├── styles/                     # Tokens and global styles
│   ├── App.tsx
│   └── main.tsx
└── test/                            # Unit, component, integration and browser suites
```

Vitest, React Testing Library and MSW cover query behavior, response validation,
routes, data states and keyboard interactions. Playwright exercises the mock
and SQLite modes with a fixed Sofia date, including forecast navigation and
evidence, map labels, and watchlist acknowledgment. Tests intercept public
tiles. Browser traces and screenshots are written to ignored test results.
