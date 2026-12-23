# Final handover demo and retrospective

Use the steps below to review the local dashboard, forecast details, alert
watchlist and available evidence. The [handoff checklist](handoff.md)
identifies the repository, model, data and local configuration to receive.

## Start the demo

Prepare the npm workspaces and root `.env` using the
[quick start](../README.md#quick-start). Start in mock mode for a repeatable
walkthrough with synthetic forecasts and alert events. Run one of these
blocks from the repository root in a dedicated terminal.

**macOS / Linux**

```bash
FORECAST_DATA_MODE=mock npm run dev
```

**Windows PowerShell**

```powershell
$env:FORECAST_DATA_MODE = "mock"
npm.cmd run dev
```

Open the dashboard at [localhost:5173](http://localhost:5173). For a clean
repeat of the watchlist steps, restart the API to reset mock acknowledgments.

## Try the dashboard

1. Open **Location** and look for Sofia – Vitosha (Kominite),
   Zlatitsa, Sopot, Nevsha, Shumen, Pastrina and Dobrich region. Select
   **Sopot**, then click a different map pin. The active location and overview
   should follow both controls. Try changing the location with the keyboard.
2. Select another date in the five-day strip. Check that the selected date
   and overview move together and that the URL retains the site and date.
   Find the 100+, 200+ and 300+ km chances, cloudbase and OD risk. Open
   **Forecast information** and check that the details identify the source
   as mock data. Compare the selected location with the other location cards.
3. Choose **View detailed forecast**. Check the five output cards and their
   individual confidence notes. Switch the **Forecast inputs** group, open a
   field's information and inspect its units and source evidence. Select a
   metric in **Why this result** and inspect its drivers.
4. In **Hourly cloudbase**, select a time and check the hour, regime, height
   reference and confidence in the details. A conditional LCL is labelled
   separately from an estimated cumulus base. Choose **All sites** and check
   that the dashboard returns to the selected site and date.

## Try the alert watchlist

1. Open the bell in the header and note the unread count. Open an active
   notification. Inspect its threshold, target date, event and forecast
   details. Reopen the bell and check that the count has dropped by one.
2. Open **Alert Watchlist**. Find the same event marked read and check that
   the history includes both active and inactive entries. Look for each of
   **Signal activated**, **Signal withdrawn**, **Signal reactivated** and
   **Chance changed**.
3. Open a **Chance changed** entry. Compare the current and previous chances
   and inspect the linked source cycle and model. The alert detail retains
   the evidence from the issue that triggered that event.

## Inspect retained evidence

- If you received the SQLite snapshot, stop the demo and use a new terminal
  with `FORECAST_DATA_MODE=sqlite` in the root `.env`. Choose a published date
  and compare its `baseline` status and source issue with the mock cards.
  With the retained December snapshot, open
  [Sopot on 19 December 2026](http://localhost:5173/forecast?site=sopot&date=2026-12-19)
  directly if it is outside the dashboard's five-day window. Dates without
  a publication appear unavailable. A freshly migrated database starts with
  seven sites and an empty forecast/watchlist.
  [SQLite quick start](../README.md#4-migrate-sqlite-and-start-the-dashboard)
- Open the [independent backtest](T-026-backtest-verification.md#evaluation-population-and-coverage).
  Check the 242 site-days and the recorded 80, 23 and 5 positives for
  100+, 200+ and 300+ km respectively. The mean Brier score across the
  100+/200+ horizons was 0.1294 for the model and 0.1553 for the constant
  reference. Review the false-positive and false-negative examples. The
  estimates are low-confidence planning support, and the sample is too
  sparse for firm 300+ conclusions.
- Review the [known limitations](limitations.md) and
  [alert timing evidence](T-029-alert-timing-verification.md#results). The
  20:00 Sofia delivery target was checked on selected issues. Pilots make
  flight decisions using official aviation weather, local conditions,
  applicable restrictions and their own judgment.

## Retrospective

- **Keep the local workflow reproducible.** The source checkout starts the
  dashboard in mock mode without the historical archive. SQLite migrations
  seed the catalog, and the data, model and source issue remain traceable
  through the published forecast and watchlist.
- **Carry the operating gaps forward.** Historical model verification depends
  on the retained artifacts named in the handoff. Demonstrate the schedule
  on the target machine before relying on alert timing. The separately
  supplied policy files contain demo placeholders. Resolve applicable
  provider terms and permissions before public or paid release.
- **Prioritize the next validation.** T-039 compares GFS profiles with IGRA
  observations. T-038 adds ERA5 only if evaluation establishes a need.
  Consider additional locations when evidence and source access can support
  them. [Backlog](tasks.md) · [Open decisions](decisions.md#open-decisions)

## Verification

On macOS, `npm test` passed 379 TypeScript tests and
`uv run --project services/ml --locked --no-sync pytest services/ml/tests`
passed 819 Python tests. The build, type checking, lint, formatting,
repository and Drizzle checks, Ruff and the offline uv lock check passed.
The build reported the existing Vite chunk-size warning.

A separate Chromium walkthrough using `npm run dev` verified site/date
selection, forecast detail, return navigation, mock alert history and
acknowledgment. SQLite mode opened the retained Sopot example against a
temporary snapshot. The automated walkthrough blocked external map tiles.

### Chromium

`npm run test:browser` passed all 34 tests across the mock and disposable
SQLite fixtures. The existing dashboard layout checks cover all eight
viewport and text-size combinations.

| Viewport and text size | What the layout check verifies |
| --- | --- |
| 1280×600 at 100%, 1280×720 at 125% | Compact card spacing fits all three comparison cards within their assigned height. |
| 1024×768 at 100%, 390×844 at 125% | Height-aware Leaflet padding keeps all seven pin symbols within the visible map frame. |

[Dashboard layout checks](../apps/web/test/browser/dashboard.sqlite.spec.ts)

### TypeScript coverage

`npm run test:coverage` passed the existing thresholds for all four
workspaces.

| Workspace | Statements | Branches | Functions | Lines |
| --- | ---: | ---: | ---: | ---: |
| Database | 98.11% | 91.30% | 100% | 98.11% |
| Contracts | 99.48% | 98.12% | 100% | 99.47% |
| API | 87.39% | 83.62% | 88.42% | 87.78% |
| Web | 95.58% | 81.75% | 96.73% | 96.20% |

Database tests compare Drizzle columns and foreign keys with a migrated
SQLite database and verify that the legacy weather upgrade stops on
broken references. Contracts tests cover alert cursor and event rules,
forecast inputs, drivers and cloudbase evidence. Web tests cover watchlist
pagination, loading and error states, the alert detail and acknowledgment
retry through the HTTP client.

## Reviewer sign-off

Record the revision, browser and OS, the results of the steps you tried,
and any issue you want resolved before accepting the handover.
