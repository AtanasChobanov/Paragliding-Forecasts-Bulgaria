# T-026 — Backtest report and implementation verification

Checkpoint: 2026-12-06. Status: **Done; owner-run evaluation and final validation verified**.
The implementation follows the accepted
[plan](https://chatgpt.com/space/page_27df11e781688191bcc2b1d57464764b)
and DEC-079. No real backtest, prediction, acquisition, weather-join, database
write or cleanup command was executed by the agent in this implementation.

## Scope

This report presents the frozen 2025 XC backtest inputs, coverage, probability
scores, false positives and false negatives, calibration diagnostics, uncertainty
intervals, reproduction dependencies and implementation verification. Results
are aggregated; examples omit pilot identities and individual flight references.
Full local evidence remains in the ignored backtest bundle: `report.md`,
`metrics.json`, `inputs.jsonl`, `predictions.jsonl` and `evaluation_rows.jsonl`.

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

## Evaluation population and coverage

A **site-day** is one site on one target date. The 242 site-days are each
predicted one, two and three days ahead (D+1, D+2 and D+3), giving 726 forecast
rows, not 726 independent observed days. Positive counts are 80/23/5 for
100+/200+/300+; negative counts are 162/219/237.

`y=1` denotes an audited recorded XC result reaching the distance threshold;
`y=0` denotes a known negative under the accepted audit policy. Unknown days
are excluded. No recorded flights do not prove that conditions prevented flying.
Results apply to this activity-conditioned cohort, not every calendar day.
Probability `p` lies in [0,1]. Labels are paired after inference and never enter
model features.

### Coverage by site

Every site has zero exclusions and zero missing predictions. Each site-day
has three forecast horizons.

| Site | Site-days | Target dates | Positive 100+ | Positive 200+ | Positive 300+ |
| --- | ---: | ---: | ---: | ---: | ---: |
| sofia-vitosha-kominite | 57 | 57 | 12 | 0 | 0 |
| zlatitsa | 30 | 30 | 6 | 1 | 0 |
| sopot | 69 | 69 | 23 | 2 | 0 |
| nevsha | 21 | 21 | 11 | 9 | 0 |
| shumen | 54 | 54 | 21 | 6 | 1 |
| pastrina | 6 | 6 | 4 | 2 | 1 |
| dobrich-region | 5 | 5 | 3 | 3 | 3 |

Dates overlap across sites, so the date counts do not sum to 131 distinct dates.
The sample does not support separate site-specific performance claims or intervals.

## Probability scores: formulas and results

For row weights `w_i` and `W=sum(w_i)`:

```text
Brier = sum(w_i * (p_i-y_i)^2) / W
Log loss = -sum(w_i * [y_i*ln(q_i)+(1-y_i)*ln(1-q_i)]) / W
q_i = min(max(p_i, 1e-15), 1-1e-15)  # logarithms only
Delta Brier = Brier(model) - Brier(constant)
Relative improvement = (Brier(constant)-Brier(model)) / Brier(constant)
```

Brier measures mean squared probability error, not classification accuracy.
For `p=0.8`, the error is 0.04 when the event occurs and 0.64 otherwise.
Confident mistakes receive larger penalties. Lower Brier and log loss are better.
Clipping prevents `ln(0)`; Brier uses the original probabilities.

Individual-horizon weights are 1; pooled weights are 1/3. Missing-horizon weights
are not redistributed. Model and comparator use identical scored rows; none are
missing here. Primary Brier is the equal mean of the six 100+/200+ horizon cells.
300+ is excluded from that primary score because support is sparse.
The primary relative improvement is
`(0.1552781213-0.1294002694)/0.1552781213 = 16.665%`.

The constant comparator uses unique development site-days and their sampling
weights: `P100=212/736`, `P200=42/736`, `P300=(42/736)*(3/42)`.
These rates are frozen from development, not fitted to the 2025 holdout.

ROC-AUC measures ranking: how often a positive case ranks above a negative,
with half credit for ties. AUC 0.5 represents random ranking; 1 is perfect.
It does not measure probability calibration. Average precision summarizes the
precision-recall ranking as `AP=sum((R_k-R_(k-1))*P_k)` across distinct score
thresholds, using weighted sklearn handling of ties. Rare events can have high
AUC alongside low AP and many false positives.

| Threshold / horizon | Model Brier | Constant Brier | Model log loss | Constant log loss | Model AUC | Model AP | Delta CI95 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| 100/D+1 | 0.185270 | 0.223106 | 0.540981 | 0.638881 | 0.7527 | 0.5572 | [-0.05581954, -0.01948189] |
| 100/D+2 | 0.186553 | 0.223106 | 0.546859 | 0.638881 | 0.7488 | 0.5430 | [-0.05492532, -0.01961003] |
| 100/D+3 | 0.188761 | 0.223106 | 0.552452 | 0.638881 | 0.7419 | 0.5308 | [-0.05330253, -0.01542930] |
| 100/pooled | 0.186861 | 0.223106 | 0.546764 | 0.638881 | 0.7481 | 0.5375 | [-0.05415967, -0.01902877] |
| 200/D+1 | 0.071997 | 0.087451 | 0.242741 | 0.325330 | 0.8628 | 0.4579 | [-0.02530098, -0.00582733] |
| 200/D+2 | 0.072089 | 0.087451 | 0.240979 | 0.325330 | 0.8610 | 0.4288 | [-0.02575306, -0.00594666] |
| 200/D+3 | 0.071732 | 0.087451 | 0.243821 | 0.325330 | 0.8616 | 0.4496 | [-0.02611287, -0.00598515] |
| 200/pooled | 0.071939 | 0.087451 | 0.242514 | 0.325330 | 0.8628 | 0.4239 | [-0.02578717, -0.00607335] |
| 300/D+1 | 0.020238 | 0.020509 | 0.098564 | 0.117690 | 0.8751 | 0.1051 | [-0.00077521, 0.00001793] |
| 300/D+2 | 0.020237 | 0.020509 | 0.097323 | 0.117690 | 0.8793 | 0.0907 | [-0.00073683, 0.00000636] |
| 300/D+3 | 0.020217 | 0.020509 | 0.098387 | 0.117690 | 0.8802 | 0.1208 | [-0.00085818, 0.00002287] |
| 300/pooled | 0.020231 | 0.020509 | 0.098091 | 0.117690 | 0.8805 | 0.0871 | [-0.00078800, 0.00001261] |

## Classification counts and diagnostic cutoffs

The distance threshold defines the event. The probability cutoff defines a
positive prediction: `p >= cutoff`. Historical cutoffs are approximately
28.804%, 5.707% and 0.408%; calculations use unrounded rates. A separate 50%
reference is also reported. These were fixed before evaluation and are not
accepted production alert settings.

| | Observed positive label y=1 | Observed negative label y=0 |
| --- | --- | --- |
| Positive prediction p≥cutoff | TP: detected positive | FP: false positive |
| Negative prediction p<cutoff | FN: missed positive | TN: correct negative |
| Threshold / horizon | Cutoff | TP | FP | FN | TN | Precision | Recall | Accuracy | F1 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100/D+1 | historical (28.804%) | 61 | 71 | 19 | 91 | 46.21% | 76.25% | 62.81% | 57.55% |
| 100/D+1 | reference_50 (50.000%) | 30 | 14 | 50 | 148 | 68.18% | 37.50% | 73.55% | 48.39% |
| 100/D+2 | historical (28.804%) | 60 | 67 | 20 | 95 | 47.24% | 75.00% | 64.05% | 57.97% |
| 100/D+2 | reference_50 (50.000%) | 28 | 17 | 52 | 145 | 62.22% | 35.00% | 71.49% | 44.80% |
| 100/D+3 | historical (28.804%) | 60 | 63 | 20 | 99 | 48.78% | 75.00% | 65.70% | 59.11% |
| 100/D+3 | reference_50 (50.000%) | 30 | 18 | 50 | 144 | 62.50% | 37.50% | 71.90% | 46.88% |
| 200/D+1 | historical (5.707%) | 17 | 47 | 6 | 172 | 26.56% | 73.91% | 78.10% | 39.08% |
| 200/D+1 | reference_50 (50.000%) | 0 | 0 | 23 | 219 | undefined | 0.00% | 90.50% | 0.00% |
| 200/D+2 | historical (5.707%) | 19 | 49 | 4 | 170 | 27.94% | 82.61% | 78.10% | 41.76% |
| 200/D+2 | reference_50 (50.000%) | 0 | 0 | 23 | 219 | undefined | 0.00% | 90.50% | 0.00% |
| 200/D+3 | historical (5.707%) | 17 | 48 | 6 | 171 | 26.15% | 73.91% | 77.69% | 38.64% |
| 200/D+3 | reference_50 (50.000%) | 0 | 0 | 23 | 219 | undefined | 0.00% | 90.50% | 0.00% |
| 300/D+1 | historical (0.408%) | 5 | 59 | 0 | 178 | 7.81% | 100.00% | 75.62% | 14.49% |
| 300/D+1 | reference_50 (50.000%) | 0 | 0 | 5 | 237 | undefined | 0.00% | 97.93% | 0.00% |
| 300/D+2 | historical (0.408%) | 5 | 63 | 0 | 174 | 7.35% | 100.00% | 73.97% | 13.70% |
| 300/D+2 | reference_50 (50.000%) | 0 | 0 | 5 | 237 | undefined | 0.00% | 97.93% | 0.00% |
| 300/D+3 | historical (0.408%) | 5 | 60 | 0 | 177 | 7.69% | 100.00% | 75.21% | 14.29% |
| 300/D+3 | reference_50 (50.000%) | 0 | 0 | 5 | 237 | undefined | 0.00% | 97.93% | 0.00% |

```text
Precision = TP / (TP+FP)          # fraction of positive predictions confirmed
Recall = TP / (TP+FN)             # fraction of actual positives detected
Accuracy = (TP+TN) / (TP+FP+FN+TN)
F1 = 2*TP / (2*TP+FP+FN)          # balances precision and recall
```

Weighted calculations substitute weight sums for counts. D+1 weights are 1.
For 100+/D+1, precision is `61/132=46.21%`, recall `61/80=76.25%`, accuracy
`152/242=62.81%` and F1 `122/212=57.55%`. Counts reconcile as TP+FN=80,
FP+TN=162 and total=242. For 200+, precision is `17/64=26.56%` and recall
`17/23=73.91%`. For 300+, precision is `5/64=7.81%` and recall `5/5=100%`;
five events do not establish future 100% recall.

Zero denominators produce null with a reason: precision without predicted
positives, recall/AP without observed positives, and F1 without observed or
predicted positives. AUC is undefined when only one outcome class exists.
Each horizon table covers the same 242 site-days; horizons are not independent
new events.

Raising the cutoff changes classifications, not model probabilities. At 50%,
100+/D+1 precision rises to `30/44=68.18%` while recall falls to `30/80=37.5%`.
200+/300+ predict no positives at 50%. Their accuracy is then 90.50%/97.93%
despite missing every positive event, illustrating why accuracy alone misleads.

At historical cutoffs the constant always predicts positive by equality:
TP/FP/FN/TN are 80/162/0/0, 23/219/0/0 and 5/237/0/0 per horizon.
At 50% it always predicts negative: 0/0/80/162, 0/0/23/219 and 0/0/5/237.
Unlike the model, it cannot distinguish promising from weak days.

### Anonymized observed FP/FN examples

One D+1 case per threshold/error at the historical cutoff: highest probability
for FP, lowest for FN. Only probability and the observed maximum's distance
band are shown; site, date, exact flight distance and flight IDs are omitted.
Complete references remain in the local evaluation rows and generated report.

| Threshold | Case | p | Observed label y | Observed maximum distance band |
| --- | --- | ---: | ---: | --- |
| 100+ | FP | 74.86% | 0 | <100 km |
| 100+ | FN | 12.32% | 1 | 100–<200 km |
| 200+ | FP | 40.94% | 0 | <100 km |
| 200+ | FN | 1.12% | 1 | 200–<300 km |
| 300+ | FP | 2.92% | 0 | <100 km |
| 300+ | FN: none | — | — | — |

## Calibration bins

A bin groups similar forecast probabilities. For example, compare the average
prediction in [20%,40%) with the observed positive fraction:

```text
mean_p(bin) = sum(w_i*p_i for i in bin) / sum(w_i for i in bin)
observed_frequency(bin) = sum(w_i*y_i for i in bin) / sum(w_i for i in bin)
```

Predictions averaging 30% are well calibrated in that group if about 30% of its
outcomes are positive. Each individual outcome is still binary, not 30% realized.

Fixed edges are `[0,.05,.1,.2,.4,.6,.8,1]` for 100+/200+ and
`[0,.001,.0025,.005,.01,.02,.04,.08,1]` for 300+. Finer low-probability bins
make rare-event differences visible. This is a predefined diagnostic design,
not an optimized set of boundaries selected from 2025 results. Bins include
their lower edge and exclude their upper edge, except the last bin includes 1.
Exactly 20% belongs to [20%,40%), not [10%,20%).

Changing bins changes the displayed grouping, not predictions, Brier, AUC or
classification at a fixed cutoff. It does not calibrate the model. The protocol
freezes these boundaries; changing them requires a new protocol identity.
Empty bins have null averages, not 0% success. Small bins provide weak evidence.
The pooled table repeats outcomes across horizons. A site-day may appear in
different bins at different horizons; support counts are not additive independent
events.

| Threshold | Bin | Forecast rows | Positive rows | Site-days / dates | Mean p | Observed frequency |
| --- | --- | ---: | ---: | --- | ---: | ---: |
| 100+ | [0%, 5%) | 42 | 1 | 23 / 22 | 3.07% | 2.38% |
| 100+ | [5%, 10%) | 70 | 2 | 41 / 35 | 7.79% | 2.86% |
| 100+ | [10%, 20%) | 122 | 24 | 75 / 57 | 15.28% | 19.67% |
| 100+ | [20%, 40%) | 262 | 80 | 124 / 88 | 30.54% | 30.53% |
| 100+ | [40%, 60%) | 176 | 105 | 86 / 53 | 49.37% | 59.66% |
| 100+ | [60%, 80%) | 54 | 28 | 24 / 19 | 67.01% | 51.85% |
| 100+ | [80%, 100%] | 0 | 0 | 0 / 0 | undefined | undefined |
| 200+ | [0%, 5%) | 510 | 12 | 179 / 114 | 1.53% | 2.35% |
| 200+ | [5%, 10%) | 83 | 9 | 45 / 36 | 7.16% | 10.84% |
| 200+ | [10%, 20%) | 74 | 20 | 40 / 33 | 14.47% | 27.03% |
| 200+ | [20%, 40%) | 55 | 26 | 25 / 23 | 26.19% | 47.27% |
| 200+ | [40%, 60%) | 4 | 2 | 2 / 2 | 41.67% | 50.00% |
| 200+ | [60%, 80%) | 0 | 0 | 0 / 0 | undefined | undefined |
| 200+ | [80%, 100%] | 0 | 0 | 0 / 0 | undefined | undefined |
| 300+ | [0%, 0.1%) | 275 | 0 | 108 / 81 | 0.04% | 0.00% |
| 300+ | [0.1%, 0.25%) | 192 | 0 | 89 / 69 | 0.16% | 0.00% |
| 300+ | [0.25%, 0.5%) | 83 | 1 | 47 / 39 | 0.36% | 1.20% |
| 300+ | [0.5%, 1%) | 83 | 7 | 38 / 31 | 0.72% | 8.43% |
| 300+ | [1%, 2%) | 71 | 5 | 31 / 26 | 1.48% | 7.04% |
| 300+ | [2%, 4%) | 22 | 2 | 12 / 11 | 2.37% | 9.09% |
| 300+ | [4%, 8%) | 0 | 0 | 0 / 0 | undefined | undefined |
| 300+ | [8%, 100%] | 0 | 0 | 0 / 0 | undefined | undefined |

For 200+ in [20%,40%), 26 of 55 forecast rows are positive: `26/55=47.27%`,
versus mean prediction 26.19%, covering 25 site-days. This suggests underprediction
in this group, not a justified universal multiplier of 47/26. The 100+ deviations
are mixed. The small number of 300+ events makes its calibration especially unstable.

## Interpretation of the 95% intervals

Intervals describe **model minus constant Brier**, not an individual flight's
probability or UI confidence level. They estimate sensitivity to the sampled dates.

Imagine 131 cards, one per target date, each containing all its sites and horizons.
Draw 131 cards with replacement: some dates repeat and others disappear.
Recompute the paired Brier difference. Repeat 2,000 times using shared draws for
all cells. The model is never refitted. Grouping by date avoids treating sites
and horizons from the same date as independent observations.

PCG64 seed 20261204 ensures repeatability. Bounds are the 2.5th and 97.5th
percentiles with linear interpolation, retaining the central 95% of bootstrap
estimates. The conventional 95% level was fixed in advance, not chosen after
seeing favorable results. The fixed 2,000 draws are a practical protocol choice,
not a guarantee of statistical accuracy.

The primary interval [-0.037563,-0.014472] is entirely negative, supporting
lower model error in these resamples. The 300+ pooled interval
[-0.000788,+0.000013] includes zero, leaving the direction inconclusive.
An entirely positive interval would favor the constant; an entirely zero interval
would indicate equal measured Brier. These are not guarantees for future seasons
or a statement assigning 95% probability to a fixed true difference being inside.

Publication requires two scored dates, in every primary component, and at least
1,900 valid replicates. Empty resamples are invalid. All 2,000 are valid here;
32 of the 300+ resamples contain no positives but retain scored rows and remain
valid for Brier.

Intervals are approximate and individual, without simultaneous 95% coverage
across all cells. Date grouping preserves within-date dependence but does not
model dependence between neighboring weather days. One season and four positive
300+ dates limit conclusions. Changing the confidence level, seed or draw count
would change the interval, not the original predictions or point estimates.

## Reproduction dependencies

The current `backtest` and `verify-backtest` commands require more than the model
and joined dataset. Preserve these six source directories under their original
repository-relative paths:

| Directory | Required contents and purpose |
| --- | --- |
| `data/models/xc-probability/<model-id>/` | Complete immutable bundle: parameters, policy, embedded selection snapshot and manifest. All payload hashes and numerical versions are checked. |
| `data/processed/joined-weather/<backtest-dataset-id>/` | Manifest, `backtest_2025_examples.jsonl`, and `excluded_examples.jsonl`, including the empty exclusions file. Supplies forecast features and separate labels. |
| `data/processed/xc-probability/study/<study-id>/` | Complete frozen study bundle with development rows, weights and manifest snapshots. Supplies comparator rates and development-date overlap checks; no refitting occurs. |
| `data/processed/weather-cohorts/<cohort-id>/` | Manifest and all outputs: `selected_site_days.jsonl`, `acquisition_jobs.jsonl`, `summary.json`, `unselected_development_site_days.jsonl`. The shared verifier hashes every output. |
| `data/processed/flight-label-audits/<audit-id>/` | Manifest, `known_site_day_labels.jsonl`, `site_day_label_audit.jsonl`. Validates outcomes and calendar/unknown support. Separate summary and unknown-only files are not opened on this path; copying the full folder is convenient. |
| `data/processed/weather-acquisitions/f8a6ee5bfcc8502161d04ace58326969c67835751e65493f5a94ab2c334a378a/` | Session, manifest, job receipts in `jobs/` and referenced JSON request plans in `plans/`. Validates finalized acquisition, dates, cycles, readiness and plan hashes. Copy the full metadata folder; it contains no GRIB payloads. |

`verify-backtest` additionally needs the complete backtest output bundle.
`backtest` can create it from the source directories above. Verification rebuilds
results from original sources, so the saved output alone does not provide replay.

The original development joined directory is **not required**: its ID records
provenance and its manifest snapshot is embedded in the study. Original
trial/selection directories and older correction/parent datasets are also not
opened: the model and study contain the necessary snapshots. Raw GFS GRIB,
raw indexes, weather interim, SQLite and previous backfill batch bundles are
not read by this evaluation path. Other operations may still need them.

Use the same code revision, packaged model/evaluation/weather policies,
configuration resources and locked numerical environment. The committed evaluation
resource is `services/ml/src/paragliding_forecasts_ml/predictions/xc_probability/resources/xc-backtest-policy-v1.json`.
Numerical versions must match bundle manifests; an arbitrary Python environment
is insufficient.

Dependency inspection followed `backtest.build_payloads`, `backtest_source.read_source`,
`verify_joined_dataset`, `_resolution`, `resolution_status`, `_receipt` and `_cohort`.
In particular, `_receipt` verifies request-plan snapshots. The acquisition metadata
is therefore required even though its ID was absent from the initial frozen-input
list. This describes existing behavior, not a new export/import tool. Fully
self-contained replay from the output bundle would require a separate contract change.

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
  weakened. This was an environment validation blocker, resolved by the owner on 2026-12-06.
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
establish a passing symlink check. The owner resolved that blocker by running the unchanged single test from an
administrator PowerShell session on 2026-12-06:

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
