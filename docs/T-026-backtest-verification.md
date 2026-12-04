# T-026 backtest implementation verification

Checkpoint: 2026-12-05. Status: **In Progress; owner-run evaluation pending**.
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
site-days, 131 target dates, no exclusions; 100/23/5 positive site-days at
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

## Owner-run evaluation and acceptance

The exact commands are in the
[ML workflow](../services/ml/README.md#t-026-independent-2025-xc-backtest).
The owner must run the real backtest, repeat it, and run standalone verification.
Expected repeat behavior: identical `backtest_id`, `reused: true`, unchanged
creation metadata. Verification must return `verified: true`.

Then review `report.md`, `metrics.json` and `backtest.json` in the returned local
output directory; verify expected coverage and 300+ support, inspect selected
FP/FN references, and record actual aggregate scores and the backtest ID here.
No performance numbers or backtest ID are fabricated in this checkpoint.

Intervals are individual approximate 95% Brier-difference intervals, not a
simultaneous guarantee. Activity selection, sparse 300+ support and dependence
between neighboring dates limit conclusions. There is no calibration training,
alert policy, safety assessment or UI confidence promotion. T-026 cannot move to
Review/Done before the real report and required acceptance checks are complete.
