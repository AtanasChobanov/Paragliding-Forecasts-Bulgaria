# T-029 alert timing verification

## Requirement and schedule

The daily watchlist evaluates qualifying forecasts at least one Sofia calendar
day before their target date. The evening delivery deadline is 20:00
`Europe/Sofia`. The documented automatic `forecast-publish` workflow checks
the issue-day GFS 06Z cycle from 13:00, repeats checks for unfinished horizons
every 15 minutes through 16:00, and processes each complete horizon as soon as
it is ready. It evaluates alerts after the forecast jobs finish, including
partially successful runs.

## Method

The local review compared source-readiness timestamps for 1,135 retained
D+1, D+2 and D+3 horizons from 2022–2026. For each horizon, readiness is the
latest recorded Last-Modified timestamp across the 11 required GRIB files and
their 11 index files. The 1,093 SQLite horizons were checked against their
hash-verified request plans. The remaining 42 came from an earlier metadata
survey. The latest retained input was for D+3 of the 21 September 2022 issue,
at 15:19:19 Sofia. NOAA listings confirmed the required files for all three
horizons of that issue and of 18 December 2026.

Each issue was run using the real forecast publication and alert evaluation
pipeline, fresh NOAA downloads, the frozen XC model and an isolated migrated
SQLite database. A test clock started at the first scheduled check when all
three horizons were ready, and advanced at real speed. The run measured
download, processing, publication and alert evaluation. Earlier unsuccessful
polls and prior-issue fallback jobs were outside the rehearsal.

## Results

All times are Sofia local time. Each evaluation covered 42 criteria without
skips. Each issue produced three publications with seven site forecasts and
77 hourly cloudbase records per horizon. Both commands exited successfully.

| GFS 06Z issue | Last required file | Reconstructed start | Elapsed time | Alert evaluation complete | Margin before 20:00 |
| --- | --- | --- | --- | --- | --- |
| 21 September 2022 | 15:19:19 | 15:30 | 15 min 16.6 sec | 15:45:16 | 4 h 14 min 44 sec |
| 18 December 2026 | 12:06:12 | 13:00 | 15 min 53.5 sec | 13:15:53 | 6 h 44 min 7 sec |

Both evaluations recorded zero notifications because no criterion generated an
event. A previous local controlled check confirmed D+1 notification creation
at 19:00 in both summer and winter. The 27 alert and scheduling tests, six alert
API tests and repository structure check passed during this review.

The measured runs support completing evaluation before 20:00 for the examined
inputs on this machine. Their completion times reconstruct the issue-day clock
from measured durations. The retained historical sample does not cover every
calendar day, and an automatic scheduled run on the eventual deployment machine
has not yet been verified. A previous owner-run issue finished at 20:08:19
after starting at 19:26:41. The daily scheduler must therefore invoke the
workflow early enough to cover the 13:00 checks.

The local evidence is under `data/local/t029-rehearsal/`, including each run's
JSON report, progress log and exit code. The local `check-results.py` rechecks
the reports, SQLite publications and NOAA source timestamps. These generated
artifacts are excluded from Git.
