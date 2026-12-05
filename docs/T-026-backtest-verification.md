# T-026 backtest implementation verification

Checkpoint: 2026-12-05. Status: **Review; owner-run evaluation verified, symlink validation blocker remains**.
The implementation follows the accepted
[plan](https://chatgpt.com/space/page_27df11e781688191bcc2b1d57464764b)
and DEC-079. No real backtest, prediction, acquisition, weather-join, database
write or cleanup command was executed by the agent in this implementation.

## Frozen inputs and expected coverage

- Joined backtest dataset: `ff9331b62c23495519c6406948176c90389180f220740bef6cb728fbae9505cf`.
- Frozen model: `5c469fdfebd87261f2070af6d0479cfbe8177d29982fc858cea27af1687e3cbc`.
- Development study: `0eda3e7d8e582d97e52a76eaf110b92b8209855785dd3a1664334963a1ceab2b`.
- Development dataset: `5e88d13ff67e201ce8b0f23ed2d517d5af188e6185cd1496cab8798316bf7394`.
- Cohort: `e75ee4091e9eaaec446a457e8ef09cbb5f02235ff37c38062a3129df64191c14`.
- Label audit: `f30cf3707dc91a310a26938a6c3eb7ca9acacd933d7cfe5f4db6505e5f1ed714`.
- Protocol resource: `xc-backtest-policy-v1.json`.

Previously verified preparation: 726 joined examples, 242 per horizon, 242 unique
site-days, 131 target dates, no exclusions; 80/23/5 positive site-days at
100+/200+/300+, respectively. The 300+ events occur on four dates. The source
season is October 2024–September 2025. The audited calendar has 2,555 site-days,
including 2,313 unknown for each threshold. These are preparation/support counts,
not model-performance results.

## Implementation checks

All new tests use disposable synthetic sources and fitted fixture models.
They verify label-free inference, strict lineage/coverage/units/cutoff checks,
unchanged training missing-input rejection, hand-calculated scores, bin edges,
undefined metrics, fixed pooled weights and deterministic shared date draws.
The CLI round trip forbids fitting, SQLite and sockets, preserves source bytes,
and writes only below the backtest output root. It tests publication/reuse,
replay, forged/tampered payloads and parent hashes, broken linkage, date overlap,
atomic concurrent publication and failed-publication cleanup. Installed-console
help and invalid-argument tests do not load real inputs.

Environment: Python 3.12.10, NumPy 2.5.2, SciPy 1.18.1, scikit-learn 1.9.1,
Pydantic 2.13.4. No dependency or lockfile changes were made.

Executed checks:

- Protocol contracts: 9 passed.
- Projection and existing study tests: 31 passed.
- Metrics plus existing learning/selection tests: 39 passed.
- Publication/CLI plus initial metrics tests: 14 passed.
- Final metrics edge cases (including missing-only-300 and CI interpretation): 14 passed.
- Full ML suite, unfiltered: **782 passed, 1 failed** in 150.94 seconds.
  The existing `test_forecast_prune.py::test_accidental_missing_or_symlink_aborts_before_intent`
  failed at `Path.symlink_to`, before its symlink assertion, with Windows
  `WinError 1314` (missing symlink privilege). The test was not modified or
  weakened. This remains an environment validation blocker.
- Final suite with that one known environment-blocked test deselected: **787 passed,
  1 deselected** in 149.49 seconds, including the final added edge cases.
- `services/ml/.venv/Scripts/ruff.exe check services/ml`: passed.
- `services/ml/.venv/Scripts/ruff.exe format --check services/ml`: 257 files formatted.
- `npm.cmd run repo:check`: passed.
- `git diff --check`: passed.

The full-suite invocation uses the locked environment without syncing or changing
it: `uv run --project services/ml --locked --no-sync --cache-dir .uv-t021-cache pytest services/ml/tests -q --basetemp data/local/t026-full`.
The final follow-up command adds
`-k "not test_accidental_missing_or_symlink_aborts_before_intent"` and uses
`--basetemp data/local/t026-final`. Its deselection is explicit; it does not
establish a passing symlink check. To close that blocker, run the unchanged
single test in an environment that permits symbolic-link creation:

```sh
uv run --project services/ml --locked pytest services/ml/tests/test_forecast_prune.py::test_accidental_missing_or_symlink_aborts_before_intent
```

Temporary fixture output is ignored. No TypeScript or browser/API contract changes
were made, so unrelated TypeScript/browser checks were not run.

## Owner-run evaluation and acceptance — verified 2026-12-05

The owner ran backtest twice and standalone verification successfully. Backtest
ID: `23ee764f9a1ec4f76bbb83f64bbd275119dbfaa7915b0d5cf54f55d7b957facd`.
First execution: 11.159 seconds, `reused: false`; repeat: 6.350 seconds,
`reused: true`, identical ID. Published size: 50,402,789 bytes. Standalone replay
returned `verified: true`. All three reported no network or database access.

Read-only acceptance review verified the bundle manifest and every payload
digest, and checked all 726 saved input hashes against predictions and evaluation
rows. Every evaluation label was compared with its original hashed audited row,
including activity, distance and coverage. FP/FN cases at D+1 were traced through
these same pairs for all thresholds; 300+ had no FN at the historical cutoff.
Coverage is exactly 726 scored rows, 242 per horizon, 242 site-days on 131 dates,
with zero exclusions or missing predictions. Actual positive site-days are
**80/23/5**, correcting the earlier prose typo of 100 positives at 100+.

| Score | Model Brier | Constant Brier | Delta 95% interval |
| --- | ---: | ---: | --- |
| Primary 100/200 six-cell mean | 0.129400 | 0.155278 | [-0.037563, -0.014472] |
| 100+ pooled | 0.186861 | 0.223106 | [-0.054160, -0.019029] |
| 200+ pooled | 0.071939 | 0.087451 | [-0.025787, -0.006073] |
| 300+ pooled | 0.020231 | 0.020509 | [-0.000788, 0.000013] |

Primary relative Brier improvement is 16.665%; this is **not** classification
accuracy or a percentage-point gain in accuracy. All six primary horizon cells
favor the model with individual intervals below zero. All intervals use 2,000
valid replicates; 300+ has 32 valid replicates without positive cases. Its
interval includes zero: probability-score improvement is inconclusive.
Pooled ROC-AUC is 0.748/0.863/0.881 and AP is 0.538/0.424/0.087, respectively.
The large 300+ AUC alone does not establish reliable rare-event probabilities.

At the historical cutoffs, D+1 results (unique site-days) are:

| Threshold | TP | FP | FN | TN | Precision | Recall |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 100+ (28.804% cutoff) | 61 | 71 | 19 | 91 | 46.2% | 76.3% |
| 200+ (5.707% cutoff) | 17 | 47 | 6 | 172 | 26.6% | 73.9% |
| 300+ (0.408% cutoff) | 5 | 59 | 0 | 178 | 7.8% | 100% |

These are diagnostic thresholds, not accepted alert settings. At 50%, D+1
100+ precision rises to 68.2% but recall falls to 37.5% (TP30, FP14, FN50).
200+ and 300+ predict no positives at 50%; their apparent 90.5%/97.9% accuracy
is the all-negative result, missing all positive events.

Calibration is imperfect: pooled 200+ rows in the 20–40% bin average 26.2%
predicted probability versus 47.3% observed frequency (55 horizon rows, 25
site-days). This suggests underprediction there, not a validated correction
factor. Bins reuse the same outcomes across horizons and are not independent
new events. Do not fit a calibrator or select alert thresholds on this holdout
and continue calling it untouched independent evaluation.

The model is useful as a baseline for prioritizing candidate days, especially
100+/200+, with substantial false alarms and imperfect absolute probabilities.
Results apply to recorded XC outcomes in the activity-conditioned cohort, not
all calendar days or flight safety. There is only one held-out season and five
300+ events on four dates. Neighboring-date dependence is not modeled by the
individual approximate intervals. Confidence remains low and uncalibrated.

Implementation and real-data reporting/reuse/replay are complete. T-026 is in
Review because the unchanged forecast-prune symlink test still requires a
passing run with appropriate Windows privileges (or a suitable environment).
Do not mark Done while this mandatory validation blocker remains unresolved.
On 2026-12-05 the acceptance retry inside the sandbox failed during fixture
hardlink creation (WinError 5). Retrying outside the sandbox reached the actual
symlink branch and again failed with WinError 1314 (1 failed in 2.55 seconds).
Repository structure and whitespace checks passed after this documentation update.
