# Data and ML service

This document is the operational reference for the local Python data and ML
service. It keeps source collection, offline replay, review, validation, and
persistence boundaries explicit. Commands below operate only on local artifacts
unless they explicitly require `--allow-live-network`.

## T-026 independent 2025 XC backtest

DEC-079 fixes an offline evaluation of the existing frozen XC model. The input
is the verified **joined backtest dataset**, not `forecast-publish`, retained
weather runs or a new training build. No downloads, SQLite reads/writes,
training, calibration or threshold selection occur. Flight labels are kept in
sidecars and joined to predictions only for evaluation. The 2025 *source season*
runs from October 2024 through September 2025; it is not calendar year 2025.

From the repository root, the owner runs:

```sh
uv run --project services/ml --locked xc-probability backtest --dataset-id ff9331b62c23495519c6406948176c90389180f220740bef6cb728fbae9505cf --model-id 5c469fdfebd87261f2070af6d0479cfbe8177d29982fc858cea27af1687e3cbc
```

Run the **same command a second time**. It must return the same `backtest_id`
and `reused: true`, preserving the original creation metadata. Then substitute
that returned ID below:

```sh
uv run --project services/ml --locked xc-probability verify-backtest --backtest-id <backtest-id>
```

`<backtest-id>` is a placeholder, not a literal argument. Both commands accept
`--project-root`; neither accepts database/network/tuning flags or alternate
production dataset/model pairs. Stdout is one JSON result. Failure returns 1
with an explanation on stderr; invalid CLI syntax returns 2. Verification must
return `verified: true`.

Outputs are immutable, content-addressed bundles in
`data/processed/xc-probability/backtest/<backtest-id>/`. Open `report.md` for the
Bulgarian report. The bundle contains `policy.json`, the separate packaged
`evaluation_policy.json`, exact `dataset_manifest.json`, `backtest.json`,
label-free `inputs.jsonl`, existing-format `predictions.jsonl`, separate
`evaluation_rows.jsonl`, `metrics.json`, `report.md` and `manifest.json`.
Inputs, predictions and evaluation rows share sorted unique run/site ordering;
excluded expected cells remain explicit in metadata/coverage. Payload identity
includes numerical versions and excludes this execution's timing metadata.
Generated output and private flight references stay local and ignored.

Expected owner-run input coverage is 726 rows, 242 per D+1/D+2/D+3, 242 distinct
site-days on 131 target dates, zero exclusions and no missing predictions.
Known 100+/200+/300+ support is respectively 80/23/5 positive site-days,
with the five 300+ events on only four dates. The audited calendar has 2,555
site-days, including 2,313 unknown for each threshold. No-flight days are not
negative examples. The owner-run backtest, reuse and replay passed on 2026-12-05; actual scores
and interpretation are recorded in the verification note below.

The comparator is the weighted development frequency from unique site-days:
P100 = 212/736, P200 = 42/736 and P300 = (42/736)*(3/42). Development conversion
support is 3/42. Classification uses `p >= cutoff` at each development frequency
and, separately, 50%, for both model and comparator on identical scored rows.
At the historical cutoff the constant is always classified positive by equality.
P300 cannot reach 50%; that reference has no positive model predictions.

Brier is the primary probability score; log loss clips only the logarithm at
1e-15, with ROC-AUC/AP and confusion/precision/recall/F1/accuracy diagnostics.
Report nine threshold/horizon cells and three pooled cells (row weight 1/3,
without reallocating missing horizon weights). Primary mean is the equal mean
of the six 100+/200+ horizon Brier cells; it is null if any component is absent.
Coverage distinguishes exclusions, missing predictions and scored examples;
site/day/date counts prevent repeated horizons being mistaken for more events.
Site tables give support/coverage, without site-specific performance claims.
Undefined values are null with explicit reasons.

Calibration is diagnostic only. The fixed edges are
`[0,.05,.1,.2,.4,.6,.8,1]` for 100+/200+ and
`[0,.001,.0025,.005,.01,.02,.04,.08,1]` for 300+. Bins are left-closed,
right-open, with 1 included in the final bin. Empty bins remain explicit.

Individual approximate 95% intervals apply to `Brier(model)-Brier(constant)`;
negative delta favors the model. The protocol uses 2,000 shared paired
whole-target-date bootstrap samples, PCG64 seed 20261204, over *all expected*
dates. Repeated dates repeat all their sites/horizons. Intervals use linear
2.5/97.5 percentiles and require at least two scored dates (in every primary
component) and 1,900 valid replicates. Empty replicates are invalid; zero-positive
300+ replicates with scored rows remain valid and are counted. There is no
simultaneous 95% guarantee across cells, and adjacent-date dependence is not
modeled. The report lists up to five FP and five FN per threshold/horizon/cutoff,
with deterministic ranking and saved input/label references; JSONL retains all.

Replay re-verifies the original joined/cohort/acquisition/label-audit artifacts
and frozen model/study, then recomputes projection, inference, labels, comparator,
metrics, intervals and report bytes. Retain those processed source artifacts and
the locked numerical environment. It does **not** need SQLite, raw GRIB or
weather interim files. Existing model training/prediction formats and confidence
remain unchanged: baseline, uncalibrated, low confidence. These results concern
recorded XC outcomes in the activity-conditioned cohort, not flight safety.

See [T-026 verification](../../docs/T-026-backtest-verification.md) for the
implementation checks, real owner-run results and remaining validation gate.

## T-023 XC probability baseline

The `predictions/xc_probability` module implements study preparation,
chronological trials, recipe selection, final JSON-model fitting and prediction
from persisted GFS features. DEC-070 records the accepted scope. Both
experiment-2 trials, selection and the final model passed artifact review.
Independent forecast accuracy remains unverified.

The packaged `xc-probability-policy-v1.json` explicitly maps 43 daily, 11
0–1500 m layer and 13 1500–3000 m layer inputs to weather policy v5, including
units, field identity and derivation. All 67 physical inputs are required.
Three wind directions expand to sin/cos, followed by seasonal sin/cos and the
seven site/three horizon categories: 82 coordinates, with only the first 72
standardized. Structural-null provider cloud bases and lower-layer vertical
velocities are excluded. T-022 outputs are not XC inputs.

The contracts retain separate p100/q200 stage parameters, weighted training
references, unique site-day support and the unsmoothed 300+ k/n conversion.
Available probabilities are nested, baseline, uncalibrated and low confidence;
missing estimates carry null value/confidence and a reason. Fifteen distinct
weather/context contribution groups describe each stage's calculation in logit
units. These explanations do not establish physical causality or flight safety.

### Prepare the frozen development study

From the repository root, the owner runs:

```powershell
uv run --project services/ml --locked xc-probability prepare `
  --dataset-id 5e88d13ff67e201ce8b0f23ed2d517d5af188e6185cd1496cab8798316bf7394
```

Optional `--project-root <path>` selects the repository root. This initial
version accepts only that pinned corrected-v4 development dataset. It calls
the reusable joined-dataset verifier once, including its existing correction
and parent checks. It then rechecks the consumed JSONL bytes against the
verified source manifests and uses the cohort's source-season mapping. It
does not access SQLite, download weather, run T-022 or fit a classifier.

The command rejects missing required physical inputs, unknown/non-nested
labels, incomplete horizon groups, nonfinite values, invalid units or changed
lineage. It expects 960 rows, 320 site-days on 235 target dates, and 160/42/3
positive site-days. The 2023/2024 folds group every target date's sites and
horizons, purging training outcomes on/after the earliest validation issue
date. Expected exclusive cutoffs are 2022-09-28 and 2023-10-02, with 282/318
and 600/360 training/validation rows and no additional purges in this dataset.
Temporary purges do not remove rows from the final training partition.

The one stdout JSON object contains `study_id`, absolute `output_directory`,
counts, `elapsed_seconds`, `published_bytes` and `reused`. Errors go to stderr
and return a nonzero exit code. Outputs are immutable and ignored under
`data/processed/xc-probability/study/<study_id>/`:

- `manifest.json`: content identity, parent references, numerical versions,
  payload hashes/sizes and separate creation/execution metadata.
- `study.json`: source lineage, ordered feature/coordinate identities,
  frozen site categories, summaries by source season and temporal fold row IDs.
- `rows.jsonl`: selected physical inputs with units/quality/provenance,
  separated binary labels, original sampling metadata and source-row hashes.
- `weights.json`: p100/q200 fit partitions for both folds and final training.
  Each eligible site-day's inverse-inclusion weight is normalized across its
  training subset, then split equally among three horizons; rows are not
  renormalized to mean one.
- `policy.json`, `dataset_manifest.json`, `cohort_manifest.json`: exact frozen
  policy and upstream identity evidence.

There is no redundant study Markdown report. JSON is authoritative. Only the
future trial/selection comparisons retain a concise deterministic Markdown
summary to help assess candidate scores, constant baselines and limitations.
Variable timing is excluded from content identity: the manifest records
elapsed time up to publication preparation, and stdout measures the full
command and actual bytes including the manifest. Repetition preserves both
the content ID and original publication metadata. Later consumers recheck
this compact bundle's schemas, hashes, numerical compatibility, folds and
weights without retraversing the weather acquisition history.

Synthetic checks cover the full 960-row regression inventory and source
projection errors; synthetic success does not validate model quality.
The owner's first study completed in 23.08 s with 46,694,941 bytes;
artifact `0eda3e7d8e582d97e52a76eaf110b92b8209855785dd3a1664334963a1ceab2b`
passed read-only compact reload, hashes, fold/support and training-weight review.
It has 736 total original site-day weight. No classifier was fitted in that review.

### Train the chronological development trials

The owner runs each fold separately after reviewing the previous result:

```powershell
uv run --project services/ml --locked xc-probability train-trials `
  --study-id 0eda3e7d8e582d97e52a76eaf110b92b8209855785dd3a1664334963a1ceab2b `
  --fold 2023 --experiment-version 2
```

Use `--fold 2024` only for the next trial after reviewing the 2023 artifact.
Both accept optional `--project-root <path>`. Experiment 2 is the default.
It reuses and revalidates the already prepared study; do not rerun prepare for
this expansion. It does not repeat the joined-weather verifier, open SQLite or
download anything. Training reads only its fold's eligible development rows. Source
season 2025 is excluded from study fitting and is reserved for T-026.

The 67 physical inputs become 70 coordinates by replacing three wind
directions with sin/cos. Gregorian year phase adds two coordinates, using
366 days in leap years, followed by the frozen site/horizon one-hot categories.
For each p100/q200 stage, learn weighted population means/scales only on its
training subset. The first 72 coordinates are standardized; one-hot values
stay unchanged. Exact constant columns use scale one. q200 fits only positive
100+ site-days and has its own normalized weights, scaler and reference.

Each experiment-2 command fits nine p100 and nine q200 L2 logistic variants at
`C={0.001, 0.003, 0.01, 0.03, 0.1, 0.3, 1, 3, 10}`, then evaluates all 81
combinations using p200=p100*q200. Each stage variant is fitted once, then
reused across pairs. The fixed grid is packaged in
`xc-regularization-experiment-v2.json` and retained as hashed `experiment.json`
in trial, selection and final-model bundles. It overrides only the original
C grid in policy.json; the feature/study policy bytes remain unchanged.
`--experiment-version 1` reproduces the original `{0.03, 0.1, 0.3}` search
(six fits/nine pairs). Old bundles without experiment metadata mean version 1
and retain their exact JSON/report bytes and IDs. The selection and final fit
inherit the trial experiment; mixing experiment versions across folds is rejected.
The pinned scikit-learn 1.9.1 API expresses pure L2 with `l1_ratio=0.0`;
`lbfgs`, intercept, `max_iter=5000`, `tol=1e-8`, no class balancing and one
numerical thread remain fixed. Missing classes or convergence warnings fail
the command without partial publication, retries or changing settings.
JSON inference is checked against sklearn `predict_proba` over all fitting
and validation rows at absolute tolerance 1e-12. Four compact training/validation
probes per stage retain sklearn expectations for reload checking.

300+ uses unique training site-day k/n, not horizon row counts. Trial 2023
expects 0/10: all 300+ validation predictions and scores remain missing with
`insufficient_300_support`. Trial 2024 expects 2/23. The constant comparator
uses only original weighted training frequencies for 100+/200+ and the same
supported 300+ conversion; validation outcome frequency is never its forecast.

The immutable trial bundle contains:

- `trial.json`: experiment version and 18 fitted stage states, weighted references/support,
  numerical probes, algorithm arguments, fold boundary and pooled conversion.
- `validation_predictions.jsonl`: all 81 candidates' per-row p100, q200,
  final p200 and available/missing p300, linked to frozen study row IDs.
- `metrics.json`: original-weight Brier, log loss, ROC-AUC, average precision,
  raw/weighted confusion counts and weighted precision/recall at diagnostic
  threshold 0.5, plus five fixed calibration bins. Metrics are reported by
  horizon and pooled; undefined ranking metrics carry nulls with reasons,
  and empty bins have null means/frequencies. Log loss alone clips probabilities
  at 1e-15; stored predictions are unchanged.
- `report.md`: concise candidate comparison against the training-only constant,
  support limitations and the distinction between development and independent
  evaluation. It contains no execution time and does not select a final model.
- `experiment.json`, `policy.json` and `manifest.json`: frozen experiment/method policy, study parent,
  content hashes, numerical versions and separate execution metadata.

Each candidate's mean score gives equal weight to 100+ and final 200+ at
three horizons (six components per fold). The eventual selection averages
both chronological trials, giving 12 components; 300+ never selects the recipe.
The calibration table is diagnostic and does not fit a calibrator. All
estimates remain uncalibrated baseline with low confidence. Diagnostic 0.5
does not set alert thresholds. Repeated horizons are not independent events.

Stdout returns one JSON object with `trial_id`, absolute `output_directory`,
fit/candidate/row/prediction counts, stored k/n support, constant mean scores,
current elapsed time and published bytes. Experiment 2 expects 18 fits, 81 candidates,
282 training/318 validation rows and 25,758 prediction records for fold 2023;
600/360 rows and 29,160 records for fold 2024. Repetition verifies existing
content and preserves the original publication metadata. Reload recomputes
predictions/diagnostics and verifies training-only scalers/references without
refitting an estimator. Both experiment-1 owner-run trials passed compact reload,
numerical, support and diagnostic review; their nine candidates improved the
mean development Brier comparator in each fold. Those results do not establish
independent final-model quality or the outcome of the expanded experiment.
Exact legacy IDs/timings are retained in the handoff.

### Select the recipe and fit the final model

After reviewing both trials, the owner runs:

```powershell
uv run --project services/ml --locked xc-probability select `
  --study-id 0eda3e7d8e582d97e52a76eaf110b92b8209855785dd3a1664334963a1ceab2b `
  --trial-id <verified-experiment-2-trial-2023-id> `
  --trial-id <verified-experiment-2-trial-2024-id>
```

Exactly two distinct trial IDs for the same study/policy/environment are
required, with one fold each for 2023 and 2024 and the same experiment version.
Use the two new IDs returned by experiment 2. Argument order is immaterial.
The command reloads the compact study and trials and verifies their saved
predictions and diagnostics. It performs no fitting, weather-history traversal,
SQLite access or network operation.

Scoring dimensions are named centrally in `scoring_layout.py`. Horizons and
validation seasons come from the packaged policy; the selection thresholds
are explicitly 100+/final 200+, keeping 300+ outside recipe selection. Component,
grid and fit counts are computed from these axes, not literal divisors/counts:
currently 2*3*2=12 selection components, 3*2=6 per trial and 9*9=81 candidates
with 9*2=18 fits per trial for the current experiment. Artifact validators
derive the grid and fit counts from each artifact's declared experiment version.
The helper also produces the exact ordered component keys used for validation.
The v1 input dimensions and packaged feature/method policy remain frozen;
adding a supported horizon/season still requires compatible contracts and artifacts.
Existing v1 report wording remains byte-compatible with published artifacts.

`selection.json` retains all candidates and their twelve equally weighted
100+/final-200+ components (two folds, three horizons, two thresholds), plus
the training-only constant comparator. Minimize mean weighted Brier. Candidates
within absolute 1e-12 of the global minimum are tied; choose the lower analogous
mean log loss, then smaller C100, then smaller C200. 300+ never enters selection.
The deterministic `report.md` summarizes that comparison and the development
limitations. If no candidate improves the constant comparator, the selected
logistic recipe is retained and the lack of demonstrated benefit is explicit.
The command returns `selection_id`, chosen `c100`/`c200`, scores, counts, path,
elapsed time and published bytes in one stdout JSON object.

Only after reviewing the selection artifact, the owner runs:

```powershell
uv run --project services/ml --locked xc-probability train-final `
  --study-id 0eda3e7d8e582d97e52a76eaf110b92b8209855785dd3a1664334963a1ceab2b `
  --selection-id <verified-selection-id>
```

Both commands accept optional `--project-root <path>`. Final fitting requires
a valid selection and verifies both referenced trials before fitting. There
are no manual C arguments or skip-selection mode. Fit p100 from scratch on
all 960 development rows and q200 on the 480 positive-100+ rows. Use the final
frozen weight partitions; temporary chronological purges do not apply.
Compute unique training-site-day k/n again for this fit and store the expected
3/42, support and lineage. Inference later uses those saved counts/ratio.
No extra calibrator, bootstrap, model family or 2025 data is introduced.

Final models are published and loaded by ID under
`data/models/xc-probability/<model_id>/`. The final bundle contains
`manifest.json`, `policy.json`, `experiment.json`
(experiment 2 only) and `model.json`, with
no redundant Markdown report. It retains ordered input/coordinate/category
identities, each stage's means/scales, coefficients/intercept, weighted
reference, baseline logit, support, numerical probes, final-row digests and
conversion counts. It also freezes driver groups, templates and per-threshold
low-confidence reasons, along with method/library and policy identities.

An embedded selection snapshot and its stable manifest identity bind the
chosen recipe to the original selection bytes and parent IDs. Creation/time
metadata is excluded from that evidence. Model loading verifies the snapshot,
policy, dimensions, finite numbers, support, self-check probabilities and
baseline-logit/group-contribution reconstruction, without opening a study,
trial, dataset or database. Pure inference uses the loaded numerical state.
No pickle/joblib serialization is used. The development scores remain separate
from final refit support; no accuracy claim is based on the fit's own rows.

Final stdout returns `model_id`, source IDs, chosen C values, 960/480 fit row
counts, source seasons, actual stored k/n and measured time/bytes. Predictions
remain baseline, uncalibrated and low confidence. See the handoff for the
verified selection and final model IDs, metrics and timings.

### Predict from retained GFS features

For the T-023 smoke check, run from the repository root with the verified
model ID and the retained 2026-10-27 GFS 06Z D+1 run for 2026-10-28.

```powershell
uv run --project services/ml --locked xc-probability predict `
  --model-id 5c469fdfebd87261f2070af6d0479cfbe8177d29982fc858cea27af1687e3cbc `
  --run-key 91ae8760-fdc2-4bd6-8f3f-af3bedc00e46
```

Repeat `--run-key` to include more explicitly chosen, already persisted runs.
Optional `--project-root` selects the artifact root. `--database-url` selects
the existing local SQLite file, with `DATABASE_URL` and
`file:./data/local/paragliding.db` as fallbacks. The reader opens SQLite
read-only. It checks permitted operational use, GFS 06Z and D+1/D+2/D+3
identity, all eleven local flying-window hours and source readiness by 16:00
Europe/Sofia. It checks the effective persistence stage, receipt, and hashed
retained feature batches from builder v5 / contract 3. It reads raw manifest
metadata only. Prediction uses the saved model without fitting or reading
flight labels, the training dataset, or any raw GRIB payloads.

Stdout reports `prediction_id`, `output_directory`, run keys, row and missing
metric counts, saved training support and 300+ conversion, elapsed seconds,
published bytes, and `reused`. A single immutable bundle is published under
`data/processed/xc-probability/prediction/<prediction_id>/`.

- `inputs.jsonl` stores the 67 exact physical input values per run/site in
  policy order, with units, quality states, forecast times, and provenance
  references. Each canonical record has a SHA-256 link from its prediction.
- `predictions.jsonl` stores nested 100+, 200+, and 300+ probabilities in
  0–1 units, with baseline status, per-threshold low confidence and reason
  codes. Available rows include 15 grouped logit contributions per stage,
  up to three ranked drivers per stage, and deterministic English messages.
  The 200+ explanation references the separate p100 and q200 stages.
  The 300+ explanation applies the saved pooled conversion to p200.
- `prediction.json` summarizes the run keys, training support, pooled
  conversion, output counts and confidence/explanation policy versions.
  `manifest.json` binds the final model parent and payload hashes.
  `policy.json` retains the exact model policy.

A missing required input yields null probabilities and null confidence for
that row. An unsupported pooled conversion makes only 300+ missing when its
inputs are complete. The prediction bundle can be verified and replayed
from its saved inputs and final model. Repeating an identical run keeps its
content ID and the original publication metadata.

The verified owner-run smoke produced seven complete rows and a 458,488-byte
bundle in 0.288 s. Its exact inputs, nested probabilities, 3/42 pooled training
ratio, and separate stage drivers passed read-only replay. The smoke check
verifies the operational path. Independent forecast accuracy remains a
separate 2025 evaluation. See the handoff for the bundle ID and site results.
For later forecasts, use a completed GFS ingestion run with the same frozen
model ID.

## T-024 offline overdevelopment baseline

From the repository root, select one or more retained GFS forecasts:

```powershell
uv run --project services/ml --locked overdevelopment-predict --run-key 91ae8760-fdc2-4bd6-8f3f-af3bedc00e46
```

Repeat `--run-key` for additional unique run UUIDs. `--project-root` selects
the artifact root. `--database-url` selects an existing SQLite file beneath
`data/`, defaulting to `DATABASE_URL` or `file:./data/local/paragliding.db`.
The reader requires operational-use-authorized, succeeded GFS 06Z D+1 through
D+3 runs and per-hour source readiness by 16:00 Europe/Sofia on the issue date.
It verifies the effective ledger, raw manifest metadata, validator accepted
samples, feature builder v4 or v5 / contract 3 lineage and persistence receipt.
Each builder version must match its packaged policy and recorded hash. The
daily feature snapshot supplies lineage checks. OD uses the weather values
in the validator samples.
The SQLite connection is read-only. The command runs offline from retained
metadata and samples, so archived GRIB payloads can stay on cold storage.

The fixed 10:00–20:00 Europe/Sofia window has ten one-hour APCP intervals and
eleven instantaneous forecast times. Match APCP to the surface CAPE/CIN at
each interval start. Wind, low-cloud cover and 2 m relative humidity include
20:00. One daily score combines the maximum of the hourly and accumulated
precipitation ramps (35 points), strongest paired surface CAPE/CIN signal
(35 points), and mean low-cloud cover with mean humidity (30 points).
`medium` starts at 25 points and `high` starts at 65.

The versioned `overdevelopment-policy-v1.json` resource sets all ramps,
weights and thresholds. Three critical rules independently set daily `high`:

- At least 2.5 mm in one hour or at least 5 mm in the window.
- Surface CAPE at least 1000 J/kg, CIN magnitude at most 50 J/kg and at least
  1 mm precipitation in the same interval.
- GFS 10 m wind strictly greater than 10 m/s in the window.

Missing required evidence produces a null level, score and confidence unless
available evidence proves a critical rule. A proven override on partial
evidence produces `high`, low confidence and a null score. Complete baseline
results always have low confidence. CIN is only required for slots with CAPE
above the policy ramp floor. The result is an ordinal screening signal for
OD and related weather limitations around the sampled site. Its thresholds
are uncalibrated and the grid limits resolution of local storms and launch
gusts. The score is informational for planning and a low result carries no
assurance of flyability.

Stdout reports the prediction ID, directory, selected run keys, row and risk
counts, partial/missing coverage, reuse, elapsed time and published bytes.
The immutable bundle under `data/processed/overdevelopment/<prediction_id>/`
contains `policy.json`, `inputs.jsonl`, `predictions.jsonl` and `manifest.json`.
Each forecast run/site/date has one result with evidence times, coverage,
contributions, overrides and up to three concise reasons. Repeating the same
batch, including with reordered run keys, reuses the original bundle. An
invalid argument exits 2 and a source or publication failure exits 1.

Verify and replay a saved bundle from the repository root:

```powershell
uv run --project services/ml --locked python -c "from pathlib import Path; from paragliding_forecasts_ml.predictions.overdevelopment.artifacts import load_prediction; print(load_prediction('<prediction_id>', project_root=Path.cwd()).model_dump_json(indent=2))"
```

Replay reads the bundle alone and compares fresh evaluation of its exact
saved inputs and policy with the stored predictions. T-025 owns connecting
this daily output to the forecast API and dashboard.

The owner verified the mixed v4/v5 batch
`dd62d58df9fdfefc0209b19398e818ba1e86e0238356f8d10e38b031f188bcb8`.
It contains 28 complete site-days across D+1 through D+3 (11 low, 14 medium,
3 high). A read-only audit matched all 1,764 saved observations to the
validator samples and recalculated the scores and overrides. The reverse-order
invocation returned the same ID with `reused: true`. Standalone replay verified
all 28 results. These checks establish reproducibility on the retained forecasts.

## T-022 offline cloudbase baseline

`cloudbase-predict` processes explicitly selected, already persisted GFS 06Z
D+1/D+2/D+3 runs. It makes no source requests and opens SQLite read-only.
It writes a separate prediction artifact; ingestion, stored weather profiles,
joined training datasets and their feature policies remain unchanged.
The owner completed the version 2 retained-data replay: 36 runs, 2,772 hourly
and 252 daily records. Artifact integrity, contracts, maxima and cloud-context
review passed; see `docs/handoff.md` for the exact local artifact identity.
Automated checks use synthetic inputs. Meteorological accuracy remains unverified.

From the repository root, after `uv sync --project services/ml`:

```powershell
uv run --project services/ml cloudbase-predict --run-key <run-uuid>
```

Repeat `--run-key <run-uuid>` to process multiple runs together. Optional
`--database-url file:./data/local/paragliding.db` selects an existing repository
SQLite database; `--project-root` selects the repository artifact root.
`--help` only displays usage. Missing or inconsistent run evidence fails with
nonzero exit status and does not publish a partial batch. There are no fetch,
plan, coverage or analysis subcommands.

Prerequisites: retained run ledger, raw **manifest metadata**, persistence
receipt, parser/normalizer/spatial/validation/feature manifests, compact grid
metadata and referenced native/derived `.npy` matrices. Raw GRIB payloads are
not required. Source identities, hashes, units, cycle/lead and lineage are
checked without recursively requiring deleted raw payloads. The original
archived site elevation and interpolation footprint are used. A missing or
late per-hour source-ready timestamp cannot become a blue-day result. The
issue-date cutoff is 16:00 Europe/Sofia, using the pinned 06Z forecast.

The column is sampled from retained grids with strict bilinear interpolation.
Only levels above model ground and with pressure below surface pressure enter
it. This deliberately recovers levels below the actual launch elevation that
were omitted by site-profile sampling, without restoring them in SQLite.
Model-ground anchoring keeps the surface state, mixed layer and PBL consistent;
it is not a correction for the model's smoothed mountain terrain.

The versioned method is `mixed100-romps-ccl/2`, with policy
`cloudbase-baseline-policy/2` and JSON schema `cloudbase-batch/2`:

- Average potential temperature and specific humidity over the lowest 100 hPa
  with pressure-weighted trapezoids, then bring the parcel to surface pressure.
  Compute liquid-water LCL with the existing Romps implementation.
- Compute MetPy 1.7.1 CCL and convective temperature from the same mean moisture
  and environmental temperature profile. Pressure-to-height interpolation is
  bounded and linear in log pressure. Zero/multiple CCL intersections remain
  unresolved; no intersection does not prove cloudless conditions.
- Use model PBL minus LCL and 2 m temperature minus convective temperature as
  separate formation evidence. Surface buoyancy flux uses the existing helper,
  model-relative profile heights and matching sensible/latent flux intervals.
- Retain 50/100 hPa and parcel-temperature -1/0/+1 K sensitivity diagnostics.
  They flag sensitivity; they neither override the central result nor provide
  a statistical uncertainty interval.

Formation policy is applied in this order after a valid central LCL:

| Condition | Hourly regime | Estimated numeric cloudbase |
| --- | --- | --- |
| Surface RH >= 99%, or low cloud >= 80% | `indeterminate`, unknown cloud type | null; keep conditional LCL |
| Missing/invalid low cloud, LCL above profile, missing/ambiguous CCL | `indeterminate` | null |
| PBL-LCL >= 250 m, T2m-Tconv >= 1 K, positive buoyancy flux | `cumulus` | central mixed LCL |
| PBL-LCL <= -250 m, T2m-Tconv <= -1 K, low cloud <= 20% | `blue` | null |
| Conflicting, transitional or incomplete formation evidence | `indeterminate` | null |
| Missing/invalid required mixed-layer column or unavailable source | `missing` | null |

These numerical formation margins are explicit **uncalibrated policy choices**,
not universal meteorological thresholds. `blue` means local thermally generated
cumulus is not supported; it does not guarantee an entirely clear sky, useful
thermals or flight performance. `other_cloud` does not estimate stratiform/fog
base. CCL supports formation assessment; the output base remains LCL. No cloud
top, parcel overshoot or usable thermal height is produced.

Hourly results retain `potential_base` separately from
`estimated_cloudbase` (numeric only for `cumulus`), `regime`, `data_status`,
`confidence`, reasons, limitations, source identity and diagnostics. Every
height object contains metres MSL, metres above model ground, and signed metres
above the archived site elevation. Negative site AGL is preserved, not clamped.
A model/site elevation difference of at least 250 m is flagged. Every available
estimate has low confidence and `not_observationally_calibrated` status.

Every site/date/horizon has eleven explicit hours, 10:00 through 20:00 inclusive
in Europe/Sofia, with UTC/local timestamps. Daily `max_cloudbase` is the largest
**estimated cumulus base** among those hours; potential bases on blue or
indeterminate hours never enter the maximum. Ties use the earliest hour. One
cumulus hour is sufficient for a numeric summary. Only eleven blue hours permit
an all-day `blue` summary. Missing/conflicting hours instead remain visible in
counts, `coverage_complete` and warnings; a partial numeric maximum is only a
maximum over the resolved hours. All-other-cloud and all-missing days have
separate states. API/UI integration and XC/overdevelopment combination are
deferred; these records do not change existing HTTP contracts.

Version 2 adds the agreed conditional-height fallback. Each daily result keeps
`max_cloudbase` and its timestamps for estimated hours, and separately keeps
`max_potential_base`, `potential_max_at_utc` and `potential_max_at_local` from
**indeterminate hours only**, bounded by the retained profile top. Blue, missing
and reserved `other_cloud` hours do not enter that potential maximum. Equal
heights use the earliest hour. Expected bases take display priority: the state
is `cloudbase_available` if any exist; otherwise `potential_base_available`
if a valid conditional maximum exists. All-blue days still have no numeric
summary. Missing or out-of-profile LCL cannot manufacture a fallback.

`significant_cloud_hours` contains UTC/local instants with low cloud >=80%.
Daily `reason_codes` and limitations retain unknown-cloud-type and uncertain-LCL-
applicability context, even when another hour supplies an estimated maximum.
The low-cloud percentage does not identify cloud genus. Near-saturation likewise
does not by itself prove a particular cloud type. These cases retain conditional
LCL but never claim it is the base of existing stratiform or advected cloud.
Formation gates of 250 m/1 K remain the conservative assessment policy; unresolved
formation now has its own displayed potential height rather than losing that
orientation. LCL physics is unchanged. `coverage_complete` keeps its name and
classification meaning: a potential numeric summary can still have false coverage.

The report displays the expected maximum first, otherwise the conditional maximum,
with its distinct state and significant-cloud times. JSON stdout and the manifest
include `daily_state_counts`. Schema/method/policy versions are now 2, creating a
new immutable artifact without changing v1 files. This is the Python batch output;
frontend/API mapping is still deferred and no browser card is changed here.

Successful execution prints JSON with counts and an absolute output directory:
`data/processed/cloudbase/<content-derived-id>/`. It contains:

| File | Contents |
| --- | --- |
| `inputs.jsonl` | Exact finite-valued sampled column and source-readiness inputs |
| `policy.json` | Frozen thresholds and method assumptions |
| `hourly.jsonl` | Hourly potential/conditional cloud bases and formation diagnostics |
| `daily.jsonl` | Daily maxima, regimes and coverage |
| `report.md` | Counts, reasons, limitations, daily maxima and stored/full-column LCL differences |
| `manifest.json` | Source references, hashes, schema/method/policy identities and numerical-library versions |

Repeated execution with the same inputs and numerical environment returns the
same artifact identity and preserves the first creation timestamp. Existing
changed or incomplete outputs are rejected rather than overwritten. Published
batches are local ignored artifacts. Agreement with stored LCL is a comparison
of computations, not verification against observed cloud bases. No scientific
accuracy or operational delivery guarantee has been established.

Synthetic checks (no real prediction replay):

```powershell
uv run --project services/ml pytest services/ml/tests/test_cloudbase_physics.py services/ml/tests/test_cloudbase_inputs.py services/ml/tests/test_cloudbase_calculation.py services/ml/tests/test_cloudbase_service.py -q
```

## Service orientation and setup
### Status

The permitted XCContest browser collector and its offline parser/normalizer are
implemented. The parser turns immutable rendered list artifacts into deduplicated
local staging records only; it does not match sites, update mappings, write
SQLite, or make source requests. Weather feature engineering and the T-022
cloudbase batch are also implemented below; XC training remains a later task.

### Why Python exists in a TypeScript-first repository

Product behavior, HTTP transport, and the dashboard stay in TypeScript. Python
is used only where its scientific ecosystem is the practical choice:

- historical flight and weather ingestion;
- tabular and atmospheric feature engineering;
- `pandas`, `xarray`, NetCDF, and sounding workflows;
- transparent baseline and tree-based models;
- backtesting, calibration, and batch prediction.

The Node API remains the only browser-facing backend. The initial Python side
is a batch pipeline that writes documented, versioned outputs for the API to
read; it is not automatically a second HTTP service.

### Environment setup

From the repository root:

```powershell
uv sync --project services/ml --locked
uv run --project services/ml --locked python -m eccodes selfcheck
```

`uv` reads this project's `.python-version` and creates `services/ml/.venv`.
Python 3.12.10 matches the retained frozen XC model's numerical environment;
the model reader checks the exact Python, NumPy, SciPy, scikit-learn and
Pydantic versions. Use the committed `uv.lock` with `--locked` for setup and
commands. Do not copy a virtual environment or `node_modules` from another
computer; recreate them using uv and npm.

The Python `eccodes==2.47.0` bindings need a native ecCodes library. The project
explicitly locks `eccodeslib==2.47.3.23` for macOS/Linux because the inherited
lockfile omitted that platform dependency. The wheel supplies the native
library and its definitions; Homebrew and manual library-path exports are not
needed for this setup. Windows continues to use its existing bindings wheel.
The self-check above must find the library and report that the system is ready.
Ruff success alone does not check imports or native libraries.

#### VS Code

Open the repository root and install Microsoft's Python and Pylance extensions.
After syncing, run **Python: Select Interpreter**, choose **Enter interpreter
path**, and select `services/ml/.venv/bin/python` on macOS/Linux or
`services/ml/.venv/Scripts/python.exe` on Windows. Then run **Developer: Reload
Window** and open a new terminal. Running `uv run` in a terminal does not select
the interpreter used by Pylance.

The ignored local `.vscode/settings.json` can aid discovery:

```json
{
  "python.defaultInterpreterPath": "${workspaceFolder}/services/ml/.venv",
  "python-envs.defaultEnvManager": "ms-python.python:venv",
  "python-envs.workspaceSearchPaths": ["./services/ml/.venv"],
  "python.testing.pytestEnabled": true,
  "python.testing.pytestArgs": ["services/ml/tests"]
}
```

Explicitly select the interpreter even if a different environment was previously
saved for this workspace. Avoid installing packages into system Python to clear
editor diagnostics.

#### Fresh GFS and predictions on a new machine

An empty database created by the documented npm migrator is sufficient; old
flight/weather rows and the historical development dataset are not needed for
new inference with the retained final XC model. Keep the reviewed local
`data/local/gfs-usage-policy.json` and the intact model directory
`data/models/xc-probability/5c469fdfebd87261f2070af6d0479cfbe8177d29982fc858cea27af1687e3cbc/`.
The migrations supply the reviewed sites, elevations and sampling configuration.

The owner runs the following from the repository root. These are **zsh/bash**
templates: replace the quoted placeholders before execution. PowerShell
examples elsewhere use backticks; zsh/bash uses a backslash for continuation.

```bash
uv run --project services/ml --locked weather-ingest fresh \
  --purpose operational_forecast \
  --explicit-run-at '<issue-date>T06:00:00Z' \
  --local-date '<target-date-YYYY-MM-DD>' \
  --maximum-total-mib '<reviewed-daily-cap-MiB>' \
  --allow-live-network

uv run --project services/ml --locked xc-probability predict \
  --model-id 5c469fdfebd87261f2070af6d0479cfbe8177d29982fc858cea27af1687e3cbc \
  --run-key '<new-successful-run-key>'
uv run --project services/ml --locked cloudbase-predict --run-key '<new-successful-run-key>'
uv run --project services/ml --locked overdevelopment-predict --run-key '<new-successful-run-key>'
```

Choose the issue-date 06Z cycle and a target date at D+1, D+2 or D+3. Prediction
requires source readiness by 16:00 Europe/Sofia on the issue date; a later
download does not replace that evidence. Review the acquisition byte cap for
the chosen daily scope using the existing [collection workflow](#gfs-raw-planning-and-collection-t-018s03).
`gfs-collect` alone only collects raw evidence; `weather-ingest fresh` also
parses, samples, validates, builds features and persists the completed run.
Use its new successful run key for inference, rather than historical example
keys from the handoff. Retain the resulting manifests, ledger, interim batches
and SQLite together. Cloudbase also needs the compact grid matrices.

Verify the local environment without downloading weather or writing real
predictions:

```bash
uv run --project services/ml --locked pytest services/ml/tests -q
uv run --project services/ml --locked ruff check services/ml
uv run --project services/ml --locked ruff format --check services/ml
```

Only add a dependency when a task requires a new one; this is not a setup step.
Use uv rather than editing an activated environment. For example:

```powershell
uv add --project services/ml pandas
uv add --project services/ml --dev pytest
```

### Planned layout

```text
services/ml/
|-- src/paragliding_forecasts_ml/
|   |-- ingestion/
|   |   |-- common/
|   |   `-- xccontest/
|   |-- features/
|   |-- models/
|   |-- prediction/
|   |-- storage/
|   `-- validation/
|-- tests/
|-- pyproject.toml
`-- uv.lock
```

## XCContest flight ingestion (T-020)

### Offline site-day label audit (T-020 phase 2)

```powershell
uv run --project services/ml flight-label-audit
```

This command reads existing SQLite and immutable source/stage evidence. It
does not collect XCContest, apply mapping decisions, write SQLite, collect GFS,
join weather, or train a model. The packaged JSON policy currently declares
source seasons 2022–2025; repeat `--season` to audit a subset, for example
`--season 2024 --season 2025`. The CLI has no hardcoded year choices; omitted
`--season` selects all seasons declared in the chosen policy.
A source season spans 1 October of the preceding year through 30 September.
`--database-url` follows the existing repository-relative SQLite configuration.

The versioned module is `datasets/flight_labels.py`, with verification/publication
in `datasets/flight_label_audit.py`. Labels apply independently to each canonical
site and `Europe/Sofia` flying date. Thresholds 100/200/300 km are inclusive:
one accepted threshold flight gives `positive`; one accepted positive-distance
flight plus complete mature coverage and terminal mapping can give `negative`;
everything else is `unknown`. Stored zero-distance flights do not prove activity.
The site catalog comes from SQLite, including historical inactive sites; there
is no Python list or fixed site count. The full calendar includes no-activity
and out-of-window days, so a
missing flight is never silently assigned a negative. Labels remain nested.

DEC-063 explicitly accepts the repaired 2022–2024 and 2025 run identities as
mature historical snapshots. Those identities are data in the packaged
`datasets/resources/flight-label-audit-policy.json`, not constants in Python.
For another snapshot set, copy that JSON to a local ignored file, update its
version and declared runs/seasons, and use `--policy-file`:

```powershell
uv run --project services/ml flight-label-audit `
  --season 2027 --policy-file data/local/flight-label-audit-policy.json
```

Each `coverage_runs` entry has `run_key`, a nonempty `seasons` list, and a boolean
`mature`. Exactly one chosen snapshot may cover each season: the audit must not
silently select a superseded or overlapping run merely because it is newer.
`mature: true` is an operator's explicit acceptance of a historical snapshot for
negative labels, not a claim that the collector measured upload completeness.
`false` keeps absence unknown but preserves confirmed positives. A succeeded
ingestion alone cannot establish that late uploads have finished. No generic
waiting period is assumed. New years/run identities require configuration data
and persisted compatible evidence, not Python edits or a new per-year module.
The policy version, document, and file SHA-256 are retained in the manifest.

The builder verifies the selected persisted records against canonical
SQLite and current approved site mapping, raw artifact hashes/counts/dates,
effective persistence and validation provenance, parser staging, rejected
threshold candidates, and reviewed mapping dispositions. An earlier accepted
out-of-window 100+ flight retains its independently verified positive evidence;
it cannot supply negative coverage. Superseded faulty raw runs are not used.

The negative coverage gate is conservative: a non-paginated source-default
daily parent view and its complete/empty scope are required. Exact-category
fallback alone does not prove exhaustive coverage. Unresolved mapping blocks
run-wide negative eligibility; a parser rejection/conflict that could hide a
threshold candidate blocks absence for that threshold across the run. Known
short parser rejections cannot hide a 100+ achievement and do not block it.
Confirmed positives survive those coverage gaps.

Outputs go to `data/processed/flight-label-audits/<audit-id>/`:

- `site_day_label_audit.jsonl`: every site/date, activity count/max/total km,
  accepted source identities, tri-state labels/reasons, threshold-positive IDs,
  and source/mapping/activity/maturity coverage with raw hash pointers;
- `known_site_day_labels.jsonl`: only vectors with all three labels known;
- `unknown_site_day_labels.jsonl`: all vectors with any unknown label, retaining
  their confirmed positives; exclude this file from supervised fitting;
- `summary.json`: inventories by site, season, and site/season, complete vectors,
  independent positive dates, unknown reasons, and minimum 1/2/3 activity
  sensitivity. This comparison does not change the one-flight default;
- `manifest.json`: policy/schema/query versions, database byte/logical snapshot
  hashes, every consumed file hash, run/stage/mapping provenance, output hashes,
  limitations, and the content-derived audit identity.

The file partition is by the **whole three-label vector**, not by flight distance
or by the 100+ label alone. Shumen on 2023-10-17 has 107.88 km accepted evidence:
100+ is `positive`, but 200+/300+ are `unknown` because that date has no complete
daily capture. It therefore belongs in the any-unknown file with its positive
100+ evidence preserved. Likewise a short flight incidentally visible in an
out-of-window season view does not prove that another longer flight was absent.
The full audit is the source for threshold-specific positives; the known file
currently contains only complete vectors. No no-activity/partial day is made
negative merely to move it between files.

Version 2 includes database-driven sites and configurable snapshot selection.
An owner-data v2 output is present locally and is the pinned input for the
T-020 phase 3 cohort planner. The older v1 outputs remain audit history.

No current execution timestamp enters the outputs. A repeat with identical
inputs has identical bytes and reuses an identical existing directory. New
outputs publish atomically; a changed existing output fails without overwrite.
Optional `--output-directory` must remain below ignored `data/processed/`.
Source artifacts, database bytes, and the policy are rechecked before publication. The
command fails with exit code 1 if evidence is missing, changed, incompatible,
unpermitted for training, or inconsistent; it never recollects or repairs it.

Reproduce the synthetic offline boundary/threshold tests:

```powershell
uv run --project services/ml pytest services/ml/tests/datasets -q
uv run --project services/ml ruff check services/ml
uv run --project services/ml ruff format --check services/ml
```

Recorded XC achievement is not a safety label, proof of weather-only potential,
or guaranteed flyability. Realised flight counts/distances are label evidence,
not future-weather predictor inputs. See
[`T-020-offline-flight-label-audit.md`](../../docs/T-020-offline-flight-label-audit.md)
for the verified owner-data inventory. Broad GFS acquisition remains gated by
the separate phase 3 cohort/storage plan.

### Offline weather cohort planner (T-020 phase 3)

```powershell
uv run --project services/ml weather-cohort
```

This command reads and hash-verifies the pinned v2 label audit and the packaged
`datasets/resources/weather-cohort-policy.json`. It reads no GFS metadata or
payload, makes no network request, and does not modify SQLite. The policy
selects 160 known 100+ positive and 160 known 100+ negative site-days from
source seasons 2022–2024. All development 200+/300+ positives, positives from
sites with at most 20 development 100+ positives, and known rows on the chosen
technical sample dates are mandatory. Remaining seats are allocated by
site/season/month/threshold-vector stratum, then chosen by a pinned hash seed.
Each selected row records its conditional inclusion fraction and sampling
weight. The entire 2025 season remains an unsampled backtest; 2026 is excluded.
All three horizons for one selected site-day stay in the same split.

The current pinned audit produces 320 development site-days on 235 target
dates, 242 backtest site-days on 131 target dates, and 1,098 unique target-date
and horizon requests. Each request has the issue local date, DST-aware 20:00
Sofia cutoff in UTC, eleven valid UTC hours, site IDs, and nominal candidate
GFS cycles with their lead hours. Candidate cycles are **not** claims of source
availability. The bounded technical-sample probe below checks an explicitly
chosen 12Z or 06Z cycle and measures exact bytes. The full cohort's operational
as-of policy is still gated by the 20:00 **delivery** requirement (DEC-065).

Outputs publish atomically under `data/processed/weather-cohorts/<plan-id>/`:

- `selected_site_days.jsonl`: development/backtest rows, three known labels,
  source-row hashes, inclusion fractions, and weights;
- `unselected_development_site_days.jsonl`: eligible development rows outside
  the bounded sample;
- `acquisition_jobs.jsonl`: one date/horizon request shared by all selected
  sites on that date; it does not duplicate downloads per site;
- `summary.json` and `manifest.json`: counts, limitations, policy and source
  hashes, output hashes, and the content-derived plan ID.

A repeat with identical inputs yields byte-identical outputs; an existing
directory with changed bytes is rejected. Optional `--audit-id` must match the
policy, and optional `--policy-file` creates a new versioned policy/plan rather
than silently reusing the pinned cohort. `--output-directory` must be under
ignored `data/processed/`. The 320 development site-days can later yield at
most 960 horizon-specific training examples, and 242 backtest site-days at
most 726 examples; weather gaps can reduce those counts. The three rows for
one site-day share a flight outcome and are not independent events. Sampling
weights require a defined downstream target population and calibration policy.

```powershell
uv run --project services/ml pytest services/ml/tests/datasets/test_weather_cohort.py -q
```

### Bounded GFS technical sample (T-020 phase 3)

`weather-backfill` currently handles only the five **pinned technical target
dates** in the cohort policy: 2022-05-01, 2023-08-22, 2024-06-29,
2025-07-19, and 2025-08-02. It acquires one target date's D+1, D+2, and D+3
forecasts from **three different historical issue dates**. It does not create
model predictions or send alerts. Its explicit 12Z/06Z choice is a technical
timing experiment, **not** the final training as-of rule. No separate dates
JSON is needed: `--target-date` selects dates already in the immutable
`weather-cohort` output. With no `--target-date`, `probe` selects all five
dates (15 jobs); start with one date.
The new index timestamp evidence and resumable raw collection identify new
runs as `gfs-collector/7`; older run artifacts retain their recorded version.

From the repository root, use the existing cohort plan ID and a conservative
3-job example. The `probe` request contacts NOAA for GRIB `HEAD` and `.idx`
metadata only; it neither downloads GRIB ranges nor writes SQLite:

```powershell
uv run --project services/ml weather-backfill probe `
  --cohort-plan-id 2ed9a4d3c46480dc730958894beca1dcb954b07c737b910f64ea7dac4f9c8cad `
  --target-date 2022-05-01 --cycle 12 --max-jobs 3 `
  --maximum-total-mib 2048 --maximum-sample-gib 5 `
  --allow-metadata-network
```

Copy the returned `sample_id` for the following calls. `probe` creates an
immutable, hash-checked `data/processed/weather-samples/<sample-id>/manifest.json`
and one request-plan JSON per date/horizon. Its stdout includes each target,
issue date, horizon, run UUID, selected cycle, provider metadata time, and exact
selected bytes. The sample pins the usage-policy SHA-256 along with site and
sampling identities; `run` refuses changed inputs. It requires the existing
migrated SQLite, site/elevation
configuration, and `data/local/gfs-usage-policy.json` before source access.
Review that local policy for the intended historical training authority; it
is not generated by this command and remains ignored by Git. Override it with
`--policy-file PATH` and SQLite with `--database-url DATABASE_URL` if needed.
`--target-date` is repeatable; `--max-jobs` is a hard cap and every date
requires all three horizons. `--maximum-total-mib` limits **each** job;
`--maximum-sample-gib` limits the **sum**. An unavailable/changed inventory,
late source metadata, or exceeded byte cap stops without publishing a partial
sample manifest. A 06Z comparison uses a separate `probe` invocation with
`--cycle 6`, yielding a different `sample_id`; it does not silently switch
cycles inside the 12Z sample.
`--project-root` on every subcommand defaults to this repository's root; pass
it only when operating another checkout. `probe --max-jobs` defaults to 15.

Inspect the sample offline, then run at most one full job at a time:

```powershell
uv run --project services/ml weather-backfill status --sample-id <sample-id>
uv run --project services/ml weather-backfill run `
  --sample-id <sample-id> --max-jobs 1 --minimum-free-gib 20 `
  --allow-live-network
```

Repeat `run` until `status` reports all three jobs `persisted`, or use
`--max-jobs 3` after the first successful job if disk capacity permits. Each
call skips completed jobs, checks free space against the next job's exact
selected bytes **plus** the requested reserve, verifies the pinned GRIB/index
source identity, fetches only missing ranges, and runs parsing, site sampling,
validation, feature construction, and SQLite persistence before advancing.
It writes immutable raw evidence in `data/raw/weather/<run-key>/`, derived
evidence and state events in `data/interim/weather/<run-key>/`, and accepted
weather rows in the configured SQLite. The compact grid is sampled for every
configured site once per date/horizon job; sites do not trigger separate GFS
downloads. Stderr shows job start and raw completion; stdout JSON includes
run UUIDs, stage reports, source/raw/offline completion timestamps, and
remaining job status. A validation quarantine stops the sample before
persisting that job.
`run` and `resume-live` default to `--max-jobs 1` and
`--minimum-free-gib 20`; `--allow-live-network` is required for both. Exit
code 0 means the invoked work finished, 1 means an operational error, and 2
means a completed invocation stopped on a quarantined/incomplete job or an
invalid numeric cap.

If interrupted, use the same sample ID with `resume-live`; it verifies saved
range checkpoints and source identity before requesting missing ranges. A
complete raw run continues through the offline stages. Existing
`weather-ingest resume --run-key <uuid>` remains strictly offline and works
only after raw completion:

```powershell
uv run --project services/ml weather-backfill resume-live `
  --sample-id <sample-id> --max-jobs 1 --minimum-free-gib 20 `
  --allow-live-network
uv run --project services/ml weather-backfill status --sample-id <sample-id>
uv run --project services/ml weather-artifacts audit `
  --run-key <run-key-from-status> --scope effective
```

`status` performs no network access or database write; it reports each job's
state and count of checkpoint files, plus any writer lock. A verified payload
checkpoint is reused; a completed file without its checkpoint is re-fetched
once and compared byte for byte before being accepted. Changed source
ETag/length/timestamp or index hash fails closed. If the process was forcibly
killed and left `run.lock`, first confirm it is no longer running; after five
minutes use the offline recovery command:

```powershell
uv run --project services/ml weather-backfill recover-lock `
  --sample-id <sample-id> --confirm-writer-stopped
```

It preserves the old lock as a receipt. Normal `Ctrl-C` exits release the
lock automatically. Do not delete
raw files to free space while a sample run is active. These commands do not
implement broad 1,098-job batching or a raw-retention policy; those remain
separate Phase 3 work.

### Commands and collector workflow

Run a new end-to-end XCContest ingestion pipeline:

```powershell
uv run --env-file .env --project services/ml xccontest-ingest fresh `
  --season 2024 `
  --headed `
  --policy-file data/local/xccontest-import-policy.json
```

`fresh` first writes and applies an immutable automatic decision artifact, but only for a valid
source coordinate inside exactly one configured, same-country catchment. It creates approved
`source_point` plus any observed opaque site-token or source-takeoff-ID mappings, with the catchment
and mapping-snapshot evidence retained in the artifact. A valid coordinate outside every configured
catchment is recorded as an automatic rejection and never becomes a mapping or canonical flight.
Unknown/no-coordinate evidence, overlapping catchments, country mismatch, or a coordinate that
contradicts an approved mapping remains in the human review flow. `propose` is read-only and contains
only those residual cases; `apply` is always a human-reviewed SQLite write. If validation finds a
residual mapping-actionable quarantine without a matching reviewed rejection, it exits with
`awaiting_mapping_review` (exit code 2) before persistence. Copy and review the generated
`site-mapping-v4` decisions file, then continue entirely offline. `resume` applies that
reviewed sibling file transactionally before it rebuilds validation:

```powershell
uv run --env-file .env --project services/ml xccontest-ingest resume `
  --run-key <uuid> `
  --policy-file data/local/xccontest-import-policy.json
```

`resume` reuses valid parser, automatic-mapping, proposal, and current mapping-snapshot validation artifacts; it
never opens a browser. Persistence then compares each accepted record with the canonical SQLite
flight of the same source identity. Exact repeats revalidate, known values can be enriched, and
conflicts stop with `awaiting_reconciliation_review` (exit code 2) before any database write.
Follow the [Flight reconciliation and review workflow](#flight-reconciliation-and-review-workflow)
below to resolve those JSONL decisions. `--persist-approved-only` remains an explicit exceptional path
for the accepted subset; a later reviewed `resume` reconciles the same run rather than losing the
ability to add remaining records. The separate `xccontest-collect`, `xccontest-parse`,
`xccontest-site-mappings`, `xccontest-validate`, and `xccontest-persist` commands remain supported
for focused collection, review, replay, and recovery.
Run the collector for one or more explicitly selected XCContest seasons:

```powershell
uv sync --project services/ml
uv run --env-file .env --project services/ml xccontest-collect --season 2025
uv run --env-file .env --project services/ml xccontest-collect --season 2025 --season 2024
```

If collection is interrupted before its immutable manifest is finalized, recover the same
source run rather than starting a new one:

```powershell
uv run --env-file .env --project services/ml xccontest-collect resume --run-key <uuid>
```

Collector recovery verifies every checkpointed artifact hash, restores the recorded collection
configuration (including source pacing and view cap), and resumes with the first unfinished
scope. It is a source-paced browser operation, not an offline replay, and it does not add date
selection options. In contrast, `xccontest-ingest resume` is the later browser-free offline
parse/validate/reconcile/persist continuation.

### Repair a finalized run with stale date HTML

If `xccontest-ingest resume` fails because a saved list fragment does not agree with
its manifest, audit the completed raw run first. `xccontest-repair audit` is read-only:
it checks every artifact hash and compares the serialized date, flight dates, row
IDs, and row counts with the manifest. It reports every inconsistent view, including
empty stale-date pages that could otherwise look like reliable no-flight evidence.

```powershell
uv run --project services/ml xccontest-repair audit `
  --run-key 724845c1-7b75-4900-a74c-d61e9de83157
```

For this run the offline audit identifies 85 dated source-default views out of 1487.
A live repair requests only those views, at the existing recommended 30-second
source-transition pace. It prints the **new repair run key before opening the
browser**. Keep that key for recovery. The original raw run and manifest are never
edited.

```powershell
uv run --project services/ml xccontest-repair collect `
  --run-key 724845c1-7b75-4900-a74c-d61e9de83157 `
  --headed --timeout-seconds 90 --source-delay-seconds 30 `
  --max-views 100 --allow-live-network
```

If interrupted, resume the repair run, **not** the original source run:

```powershell
uv run --project services/ml xccontest-repair resume `
  --repair-run-key <repair-run-key> --allow-live-network
```

The repair checkpoint hash-verifies completed replacement views and restores the
saved browser configuration. Each replacement must show the requested date in the
saved HTML and in every flight row, have the same browser/HTML row IDs, match the
requested country, and have no next page. A paginated replacement stops for
coverage review. Missing, changed, or unverifiable evidence stops rather than
guessing a no-flight day. On success, the tool copies unchanged verified fragments
into a new raw directory, records source/replacement hashes in
`repair-provenance.json`, checks all rows and counters, and writes a complete
manifest for the new run. It does **not** run the parser or write SQLite.

Continue the ordinary offline ingestion using the **new** run key from the JSON
result, including the existing mapping and reconciliation review gates:

```powershell
uv run --env-file .env --project services/ml xccontest-ingest resume `
  --run-key <repair-run-key> `
  --policy-file data/local/xccontest-import-policy.json
```

It is headless by default. Use `--headed` for local UI inspection. `--slow-mo-ms` is
only a Playwright debugging slowdown, not a rate-limit control. Source-changing browser
operations wait 30 seconds by default. `--source-delay-seconds` may increase that delay;
values from 3 up to but excluding 30 require the explicit
`--acknowledge-rate-limit-risk` flag. No value below 3 is accepted. Before creating a
browser or artifact directory, the command opens the
Drizzle-migrated SQLite database in read-only mode and derives distinct ISO2 codes from
all `sites` rows, including inactive sites. `DATABASE_URL` precedence is `--database-url`,
then the process environment, then `file:./data/local/paragliding.db`; only relative
`file:` URLs below repository `data/` are accepted. The root `.env` is loaded by
`uv run --env-file .env`, not by a Python dotenv dependency.

The collector processes every requested `season × country` target sequentially in one
browser session. For each season it first captures the parent `FAI3` (`PG *`) source-default
view, without claiming that this is any explicit source ordering. It then preserves the
threshold-first 100+ km phase: distance descending comes first; a saturated view (a
source-provided next page and a last distance of at least 100 km) is partitioned with the
rendered exact `CCC`, `EN D`, `EN C`, `EN B`, and `EN A` controls. It never activates the
pager or constructs an offset URL.

Only after that threshold phase, the collector reads the dates offered by XCContest's
visible date control in chronological order. Its all-distance activity scan collects only
15 February through 15 October inclusive and records every skipped 16 October--14 February
source date in the immutable target audit. For each in-window date it captures the all-distance source-default view. When that view has
no active next page, it is complete as captured—even at exactly 100 rows—and no category or
sort views are requested. A paginated daily parent is partitioned through the exact classes;
only an exact-category default view that is itself paginated triggers the explicit distance,
pilot, points, and airtime orderings in both directions. Date and category changes use the
rendered selectors on the current season page, so archived season URLs retain their year path
and the collector does not revisit the root page between dates. A control transition requires
the expected selected value plus a changed URL, document, or rendered flight fragment; this
allows consecutive empty dates with byte-identical flight HTML without accepting stale rows.
This activity phase finds
0--2000 km source rows; it supplements rather than weakens the 100+ coverage process. Date
traversal is internal: the public CLI remains season-only and has no user-selected date or
date-range option.

Every navigation and rendered-control transition is sequential and source-paced; this
collector intentionally does not open parallel tabs or retry a failed source operation. A
failed navigation response, challenge, or missing rendered table stops the run for manual
inspection. It writes exact rendered `#flights` fragments — including verified empty daily
views — under ignored `data/raw/xccontest/<run-key>/`, with progress/failure state under
ignored `data/interim/xccontest/<run-key>/`. The exact saved HTML fragment is the durable
parser input and retains the source fields without conversion. The ephemeral
`RowObservation` model contains only flight ID, distance, and launch country because those
values drive coverage, threshold, and country checks; it is not an ingestion-stage payload.

The in-memory `CollectionReport` is only a compact command/log summary: manifest relative
path and hash, lifecycle, requested/completed scope summaries, aggregate counters, skipped activity-date count, and the
unresolved-scope count. Per-artifact detail and target statuses exist only in the immutable
manifest; no raw root path, raw HTML, or row data is carried by the report.

Manifest schema v5 records the database-derived `all_sites` country scope, per-target status,
the immutable activity-date policy and exact skipped dates, source date and category,
acquisition purpose (`threshold_100` or
`all_distance_activity`), source-default or explicit sort mode, next-page evidence, source
flight IDs, observation counts below 100 km and at/above 100 km, hashes, timestamps, and
per-activity scope completeness. The checkpoint records every verified completed artifact and the latest
scope, so recovery starts at the first unfinished scope without refetching completed views.
`--max-views` remains a fail-closed cap across the full run, rather than a pagination cap.

A run reports `incomplete` when a category/date view remains saturated after all supplementary
sort views. Valid observed flights can still proceed through the offline review and persistence
stages, but `flight_ingestion_runs` lineage retains the partial coverage state; absence of a
row is never a known-negative result. A stored 0 km row is retained as source evidence, but a
later dataset/label builder must require a positive distance before using it as activity
evidence.

Automated tests use a fake UI driver; they do not make live XCContest requests.
When a developer's browser environment cannot render the list table, stop and
run the command manually with `--headed`; do not bypass consent, Cloudflare,
CAPTCHA, login, or call undocumented backend endpoints directly.

Parse an already collected raw run without browser or network access:

```powershell
uv run --project services/ml xccontest-parse --run-key <uuid>
```

Parser v2 accepts legacy BG-only, manifest-v2, and manifest-v3 runs under their original
100--2000 km contract, plus manifest-v4 and manifest-v5 runs under the inclusive 0--2000 km
storage contract. Manifest v5 also carries the bounded all-distance activity coverage used by
T-020 label audit. It rejects unknown manifest versions. For versioned runs it verifies scope,
artifact and run counters, every SHA-256, actual saved row/qualifying counts, and every dated
view's serialized selection/flight dates before
normalizing the numeric flight ID, UTC takeoff timestamp, launch evidence, route, distance,
duration, and both supported XCContest detail URL forms. It removes identical same-run duplicates
and keeps every contributing raw artifact reference. A valid version-v4 or version-v5 incomplete
manifest is replayable offline: its coverage limitation remains provenance rather than a parser
failure. Unknown or
ambiguous launch evidence, site mapping approval, and SQLite persistence remain outside this
command.

### Frozen parser fixture regression test

data/samples/xccontest/parser-v3/synthetic-mini-run-v1 is a small,
project-authored manifest-v3/HTML mini-run with reviewed parser-v3 golden
outputs. It contains no live XCContest data or pilot information. The
fixture-based integration/regression test copies it into a temporary raw layout,
executes the real offline parser, and compares every emitted JSONL/report
artifact without a browser, network request, or SQLite database:

```powershell
uv run --project services/ml pytest `
  services/ml/tests/ingestion/xccontest/test_parser_fixtures.py -vv
```

See data/samples/xccontest/parser-v3/synthetic-mini-run-v1/README.md for the
fixture's synthetic origin, sanitation/redistribution constraints, and exact
coverage matrix. Keep fixtures small and separate from ignored live/raw runs.

### Human site mapping, persistent exclusions, and validation

This boundary automatically handles only deterministic coordinate evidence, then sends the
residual cases to human review. A proposal is evidence to inspect,
not permission for the program to assign flights to a project site. No external
geocoding is used and `propose` never changes SQLite.

#### 1. Apply deterministic coordinate mappings

Start with a completed parser-v3 run and a migrated local database. From the repository
root, use the normal `.env` database configuration (or pass `--database-url`):

```powershell
npm.cmd run db:migrate --workspace @paragliding-forecasts/database
uv run --env-file .env --project services/ml xccontest-site-mappings auto-apply --run-key <uuid>
```

`auto-apply` writes `automatic-mapping-decisions.jsonl` and
`automatic-mapping-report.json`. It writes approved mappings only when a valid source
coordinate is inside exactly one configured catchment and the source country matches that
site. It adds the exact `source_point` and any observed `source_site_token` and
`source_takeoff_id` to that site. A coordinate outside all configured catchments receives
an audit-only automatic rejection: it creates no mapping, is never persisted as a flight,
and does not require human review. It never decodes a token, calls an external geocoder,
or replaces an existing active mapping.

#### 2. Create residual review proposals

Run the read-only proposal command after `auto-apply`:

```powershell
uv run --env-file .env --project services/ml xccontest-site-mappings propose --run-key <uuid>
```

`propose` contains only evidence not resolved by the automatic policy: absent/invalid
coordinates, overlap, country mismatch, or a valid coordinate that conflicts with an
already approved mapping. For a run key such as
`f1032827-a98d-4c01-969e-e67b4885f90d`, the directory contains:

```text
data/interim/xccontest/f1032827-a98d-4c01-969e-e67b4885f90d/site-mapping-v4/
  automatic-mapping-decisions.jsonl
  automatic-mapping-report.json
  mapping-proposals.jsonl
  proposal-report.json
```

The `data/interim/` directory is ignored by Git. `mapping-proposals.jsonl` is immutable
evidence: do not edit it. It contains one JSON object per line (JSONL), grouped by the
strongest available source evidence. Copy it to a sibling review file, then edit only the
copy:

```powershell
$runKey = 'f1032827-a98d-4c01-969e-e67b4885f90d'
$mappingDir = "data/interim/xccontest/$runKey/site-mapping-v4"
Copy-Item "$mappingDir/mapping-proposals.jsonl" "$mappingDir/mapping-decisions.jsonl"
```

Use this recommended location and filename so the proposed evidence and the human
review stay together. The apply command accepts a file elsewhere too, but the review
file must remain local/ignored: it can contain real source evidence and reviewer notes.

A proposal exposes the evidence to review:

- `key_type` and its matching value identify exactly what will be persisted. Never
  change either to “correct” a source value; reject it or create a separate reviewed
  mapping instead.
- `source_takeoff_id`, `source_site_token`, and `normalized_name` use a non-empty
  string in `key_value`. Keep the proposed value exactly as written. A site token is an
  opaque XCContest token, not a human-readable slug. A normalized name is already
  Unicode-normalized, case-folded, and whitespace-collapsed; do not replace it with
  the display name.
- `source_point` uses `key_value: null` and the exact numeric
  `point_latitude_deg`/`point_longitude_deg` from the proposal (rounded to at most six decimal places).
  Do not round, swap, or otherwise alter the pair.
- `source_display_names`, `sample_source_flight_ids`, `seasons`, and
  `catchment_suggestions` are review context. They are not mapping keys. A unique
  catchment suggestion in a residual proposal is still only a suggestion; independently
  verify the location.
- `recommendation` is `inside_unique_catchment`, `ambiguous_catchment`,
  `review_required`, or `mapping_coordinate_conflict`. `review_reasons` and
  `matching_mapping_ids` identify a contradiction with an existing approved mapping.
  No residual recommendation is an automatic approval.

#### 3. Complete each review decision

Keep one JSON object per line; do not wrap lines in `[` / `]` and do not put commas
between lines. It is safe, and useful for traceability, to retain every field copied from
the proposal. `apply` ignores proposal-only context fields. Add the fields below to every
line you retain.

| Field | Required for | Exact format and meaning |
| --- | --- | --- |
| `decision` | Every retained line | One of `approved`, `provisional`, or `rejected`. This is the reviewer’s decision, not a proposal recommendation. |
| `site_slug` | `approved`, `provisional` | Exact existing canonical `sites.slug` value, such as `sopot`. Use the `site_slug` in a verified catchment suggestion when applicable; otherwise obtain the canonical slug from the sites table. |
| `verification_reference` | `approved` | Non-empty audit reference describing how the reviewer established the mapping. Use the consistent template `<evidence-kind>:<stable-reference>; reviewed-by:<initials-or-id>; reviewed-on:<YYYY-MM-DD>`. Examples: `xccontest-detail:https://www.xcontest.org/world/en/flights/detail:...; reviewed-by:AB; reviewed-on:2026-08-10` or `manual-coordinate-check:site-survey-2026-07; reviewed-by:AB; reviewed-on:2026-08-10`. This is an auditable string, not a URL-only field. |
| `verified_at_utc` | Optional for `approved` | UTC timestamp exactly `YYYY-MM-DDTHH:MM:SSZ`, for example `2026-08-10T14:30:00Z`. If omitted for an approved decision, `apply` records its current UTC time; include it when the review time itself matters. |
| `source_display_name` | Optional | One original human-readable launch label, for example `Sopot`. It aids later audit but is never used as a matching key. |
| `notes` | Optional | Short plain-text reviewer rationale, uncertainty, or pointer to supporting evidence. Do not put secrets or pilot-identifying data here. |

A `provisional` mapping is stored but will never allow a flight through validation. Use
it when the hypothesis is useful to preserve but has not met the approval standard; omit
`verification_reference` and `verified_at_utc`. A `rejected` line writes no mapping and
needs no `site_slug`; retain `proposal_id` and add `notes` so the decision remains
traceable in the local file.

`retired` is a database status for historical mappings; it is **not** an accepted
`decision` value for this command. Do not edit SQLite manually to retire or reassign an
active mapping. The current apply command rejects a conflicting active key and rolls back
the entire file; correction/retirement needs an explicit follow-up workflow.

#### 4. Valid examples

The first example approves an opaque source token after manual verification. It is a
complete, ready-to-apply JSONL line; additional copied proposal fields are allowed but
not required:

```json
{"proposal_id":"keep-the-proposal-id-for-local-traceability","source":"xccontest","key_type":"source_site_token","key_value":"exact-token-from-proposal","source_display_name":"Sopot","decision":"approved","site_slug":"sopot","verification_reference":"xccontest-detail:https://www.xcontest.org/world/en/flights/detail:...; reviewed-by:AB; reviewed-on:2026-08-10","verified_at_utc":"2026-08-10T14:30:00Z","notes":"Launch page and source token were checked against the Sopot canonical site."}
```

A coordinate mapping must preserve its exact pair and has no `key_value`:

```json
{"proposal_id":"keep-the-proposal-id-for-local-traceability","source":"xccontest","key_type":"source_point","key_value":null,"point_latitude_deg":42.68733,"point_longitude_deg":24.749962,"source_display_name":"Sopot","decision":"provisional","site_slug":"sopot","notes":"Inside the configured 5 km catchment, but source-side evidence still needs review."}
```

A rejected proposal can be minimal:

```json
{"proposal_id":"keep-the-proposal-id-for-local-traceability","decision":"rejected","notes":"Generic launch name has no reliable evidence linking it to a canonical site."}
```

#### 5. Apply the reviewed file

The normal pipeline path is simply `xccontest-ingest resume`: when the sibling
`mapping-decisions.jsonl` exists, it validates and applies it in one SQLite
transaction before validation and persistence. Any invalid line, unknown `site_slug`,
missing approval reference, or conflicting active mapping aborts the apply without a
partial write. The standalone command below remains available only for focused mapping
operations; it is not required after ordinary human review.

```powershell
$runKey = 'f1032827-a98d-4c01-969e-e67b4885f90d'
uv run --env-file .env --project services/ml xccontest-site-mappings apply `
  --review-file "data/interim/xccontest/$runKey/site-mapping-v4/mapping-decisions.jsonl"
```

The output reports ordinary mapping counts plus `exclusions_inserted`, `exclusions_unchanged`, and `rejected_not_persisted`. A minimal `decision = rejected` for an immutable `source_site_token` or `source_takeoff_id` proposal creates (or idempotently reuses) a durable exclusion; name and point rejections remain run-local. `approved`
rows become reusable `source_site_mappings` records; a matching existing `provisional`
row for the same site can be promoted to `approved`. The top-level `resume` command
reloads that updated mapping snapshot and performs this revalidation automatically.

A durable exclusion never maps a flight to a site. An exact exclusion with no conflicting
new evidence is recorded as `known_source_site_exclusion` / `persisted_rejection` in the
validation quarantine and does not pause persistence. A new in-scope or ambiguous coordinate,
or another active positive mapping, produces `mapping_exclusion_conflict` for human review.
To retire a stale exclusion without losing audit history:

```powershell
uv run --env-file .env --project services/ml xccontest-site-mappings retire-exclusion `
  --exclusion-id <id> `
  --reason "short scope-change reason"
```
Validate an existing parser-v3 run against only approved mappings:

```powershell
uv run --env-file .env --project services/ml xccontest-validate --run-key <uuid>
```

The validator writes non-overwriting `validation-v4/<mapping-snapshot-sha256>/`
outputs: `accepted-flights.jsonl`, `site-quarantine.jsonl`, and
`validation-report.json`. It does not call XCContest or create `flight_ingestion_runs` or
`flight_records`; the later persistence slice owns that transaction. Re-run validation
after mapping approvals to obtain a new mapping-snapshot output.
The top-level `xccontest-ingest` command orchestrates the same collector, parser,
automatic coordinate mapping, residual proposal, validator, and persistence boundaries
without passing ephemeral `RowObservation` values. It writes the same non-overwriting
stage outputs in the same locations. The conditional mapping review gate stops before
persistence only when residual manual cases remain, preserving the run key and all
artifacts for offline `resume`; when the reviewed sibling file is present, `resume`
applies it, reloads the mapping snapshot, and never contacts XCContest.
Run the local Python suite with:

```powershell
uv run --project services/ml pytest
```

The cloudbase prediction entry point is `cloudbase-predict`, documented above.

Do not add placeholder modules that report success without doing the documented
work.

### Integration contract

Python outputs must carry source, units, timestamps, site identifiers, model or
pipeline version, confidence, and data status. Prefer language-neutral storage
or serialization. Avoid coupling the Node API to Python internals or pickled
objects.

Python reads permitted XCContest inputs into immutable raw artifacts, parses them
into source records, normalizes and validates them, resolves a canonical project
site, and writes accepted flight records to the SQLite schema owned by
`packages/database`. Python is a non-migrating client of that schema:
Drizzle/Drizzle Kit own all DDL and migrations. Ambiguous or rejected records
remain as ignored interim/quarantine outputs rather than entering the canonical
flight table.

The collector owns source UI control and raw artifact retention. It does not drop
repeated flight IDs because the umbrella PG view deliberately overlaps exact-category
and rescue-sort views; its repeated-observation count is operational coverage
metadata. The offline `xccontest-parse --run-key <uuid>` command validates legacy
BG-only and current manifests plus every artifact hash, then writes non-overwritable
`parser-v3` outputs under `data/interim/xccontest/<run-key>/`: deduplicated
`normalized-flights.jsonl`, `parse-rejections.jsonl`, and `parse-report.json`.
Equal same-run IDs become one record with all artifact references; conflicting IDs
become one conflicted candidate without a selected value. It never writes or
proposes `source_site_mappings`, retains pilot identity, calls XCContest, or writes
SQLite. Mapping/validation uses durable parser JSONL, reviewed
`source_site_mappings`, and versioned accepted/quarantine outputs. Persistence
reconciles repeated source identities, preserves traceability, and writes canonical
flights only after the reviewed validation boundary. Frozen parser fixtures, when
added, must remain small, sanitized, permitted, and separate from live/raw data.

### Collector versioning policy

Every edit that changes collector behaviour, browser/source interaction, retained raw
evidence, run metadata, or the CLI contract must increment `collector_version`. Every
edit that changes manifest fields, shape, semantics, or compatibility must increment
`manifest_schema_version` as well. A collector commit or pull request without the
applicable version bump, focused tests, and corresponding README/decision update is
incomplete. Current values are `xccontest-collector/6` and manifest schema v5. Current
version identifiers live in `ingestion/xccontest/versions.py`; manifest compatibility
policy remains in `manifest.py`.

Ignored raw artifacts and their manifests are immutable: later parser work must support
legacy BG-only manifests as well as v2 country-aware manifests rather than rewriting
historical evidence.

### Parser versioning policy

The parser version is independent of the raw manifest schema version. Any
change to accepted raw compatibility, selectors, parsing or normalization
behaviour, output fields/semantics, deduplication/conflict handling, staging
layout, or parser CLI contract must increment `PARSER_VERSION` and use a new
non-overwriting `parser-vN` output directory. The same change must include
focused legacy/current-manifest tests and update this README and the handoff. The
staging directory is derived from the parser revision in `versions.py`, so the version
identifier and `parser-vN` directory cannot drift. Current parser v3 accepts legacy/v1
and complete manifest-v2 inputs, and rejects every date-filtered raw view whose saved HTML
does not prove its manifest date.

### Reproducibility and data safety

- Pin resolved dependencies in `uv.lock`.
- Keep raw downloads, local databases, caches, and trained artifacts out of Git.
- Commit only small, licensed, sanitized samples needed for repeatable tests.
- Preserve source URLs and quality notes when the source permits it.
- Report 100/200/300 km validation separately and avoid false precision for
  sparse labels.


### Persist and reconcile validated XCContest flights

`xccontest-persist` is an offline final stage: it never contacts XCContest or invokes collection,
parsing, or validation. Apply the committed database migrations, validate a run after required
mapping decisions, and create the ignored policy file described below before invoking it:

```powershell
npm.cmd run db:migrate --workspace @paragliding-forecasts/database
uv run --env-file .env --project services/ml xccontest-persist `
  --run-key <uuid-v4> `
  --validation-snapshot <64-lowercase-hex-sha256> `
  --policy-file data/local/xccontest-import-policy.json
```

The policy JSON must contain exactly these booleans and non-empty permission provenance:

```json
{
  "permission_basis": "written_permission",
  "permission_reference": "Written XCContest permission held by the project owner; confirmed 2026-08-10",
  "model_training_allowed": true,
  "operational_use_allowed": true
}
```

`permission_basis` is one of `written_permission`, `source_terms`, `owner_export`,
`official_api_terms`, or `pilot_provided`. The command verifies the raw manifest, parser and
validation reports/files, their SHA-256 values, approved mapping snapshot, current mapping rows,
record fields, and source identity before opening its transaction.

A successful reconciliation writes a canonical `flight_records` row only when no row already
exists for `(source_id, source_flight_id)`. Existing rows are revalidated, enriched, or preserved
under the deterministic reconciliation policy. A material contradiction (source URL, site mapping, takeoff
time, distance, two concrete durations/track URLs, or two known route types) creates a local,
immutable proposal artifact and returns `awaiting_reconciliation_review`. It changes neither
flights nor runs until a complete reviewed decisions JSONL file is supplied and `resume` or this
command is rerun.

The concise outcomes in the JSON report are `applied` (with per-outcome counts) or `no_op` for an
exact already-applied replay. The direct persist command returns exit code 0 for `succeeded`, 2
for an outstanding reconciliation review, and 1 for failed validation or invalid decision evidence.

### Flight reconciliation and review workflow

#### Purpose and boundary

Persistence makes an already validated XCContest flight snapshot
repeatable and auditable.  It is an **offline** boundary: it reads the existing
`parser-v3` and `validation-v4` artifacts, verifies their hashes, and reconciles
accepted records with migrated SQLite.  It does not collect, open a browser, or
contact XCContest.

The source identity of a canonical flight is the database constraint
`(source_id, source_flight_id)`.  A second observation of that identity is not
silently inserted or overwritten.  It is classified before any database write.

The system deliberately keeps the mapping-review gate introduced by DEC-029:

1. `xccontest-ingest fresh` automatically applies only unique same-country coordinate
   mappings, records outside-catchment candidates as audit-only automatic rejections,
   then creates proposals for residual cases and stops with `awaiting_mapping_review`
   only if a residual mapping-actionable quarantine is unresolved.
2. A human completes residual mapping decisions, then runs `xccontest-ingest resume`.
   `resume` is offline, applies the sibling decision file transactionally, and
   revalidates against the resulting current mapping snapshot.
3. Only then does persistence reconcile the accepted flights. A reconciliation
   conflict creates another explicit review pause rather than a partial write.

`--persist-approved-only` remains an explicit, exceptional path.  It may persist
currently accepted records while unresolved mapping quarantines remain.  When
mapping review later permits the remaining records, `resume` reuses the same
`flight_ingestion_runs` row and reconciles the earlier subset instead of failing on
duplicates.  It is not the normal `fresh` workflow and never bypasses the
mapping-review requirement for a quarantined record.

#### What is compared

Every accepted validation record is normalized to these canonical values before
comparison.  Distances use an exact normalized decimal representation, so JSON
`150`, `150.0`, and `150.00` are equal; there is intentionally no arbitrary
numeric tolerance.

| Field | Reconciliation rule |
| --- | --- |
| `source_flight_url` | Different non-empty URL is a human-review conflict. |
| `source_site_mapping_id` | Different approved mapping is a human-review conflict. |
| `takeoff_at_utc` | Different timestamp is a human-review conflict. |
| `scored_distance_km` | Different normalized decimal is a human-review conflict. |
| `duration_seconds` | `null` to a concrete value enriches; concrete to `null` preserves the existing value; two different concrete values conflict. |
| `route_type` | `unknown` to known enriches; known to `unknown` preserves the existing value; two different known values conflict. |
| `track_url` | `null` to a URL enriches; URL to `null` preserves the existing value; two distinct URLs conflict. |
| `validation_level` | `metadata` to `track` enriches automatically; the reverse preserves the existing level. |

The resulting outcome is one of the following:

| Outcome | Effect on `flight_records` |
| --- | --- |
| `inserted` | Create a new canonical flight. |
| `revalidated_unchanged` | Keep canonical values and refresh validation/provenance metadata. |
| `enriched` | Fill only the allowed missing or lower-quality values. |
| `preserved_existing` | Keep a better existing value when the incoming value is missing, unknown, or lower validation level. |
| `reviewed_keep_existing` | A human chose the entire existing canonical value set for a conflict. |
| `reviewed_accept_incoming` | A human chose the entire incoming canonical value set for a conflict. |

There is no implicit field-by-field merge for a conflict.  `accept_incoming`
means the incoming canonical record wins; `keep_existing` means the existing
canonical record wins.  The proposal exposes both complete values so a reviewer
can make that choice deliberately.

#### Normal reconciliation flow

```text
validated accepted JSONL + current SQLite
                |
                v
       classify each source identity
         |       |          |
         |       |          +-- conflict --> write immutable proposal --> pause
         |       |
         |       +-- existing --> revalidate / enrich / preserve
         |
         +-- absent --> insert
                |
                v
       one BEGIN IMMEDIATE transaction
                |
                v
  update run event + canonical flights + quality notes
```

The transaction first verifies all raw/parser/validation SHA-256 evidence, the
current mapping snapshot, and that every selected mapping is still approved for
XCContest.  If any comparison needs reconciliation review, it rolls back before
creating or changing an `flight_ingestion_runs` or `flight_records` row.  Therefore a
batch containing one conflict and several new flights cannot partially persist.

For a successful reconciliation:

- The first persistence of a run creates its `flight_ingestion_runs` row.  A later
  partial-run resume updates that same row and appends a new event in its
  versioned `notes` JSON.
- A cross-run duplicate creates a new `flight_ingestion_runs` row, but never a second
  `flight_records` row for the same source identity.
- `created_by_ingestion_run_id` is never changed. An applied reconciliation
  refreshes `last_validated_by_ingestion_run_id`, `validation_notes`, and
  `updated_at_utc` on the canonical flight. For a same-run resume the validator
  run ID naturally remains the same; a cross-run duplicate changes it to the
  later run.
- `validated_at_utc` is the timestamp placed in the immutable accepted-flight
  validation artifact, not the persistence timestamp. An applied artifact created
  by a later validation supplies its value; a replay of the same evidence does
  not reinterpret it as "now". `updated_at_utc` is the reconciliation-write
  timestamp.
- Repeating the exact already-applied validation evidence for the same run is a
  successful no-op. It reports `reconciliation.status: "no_op"` and writes no
  additional database event or flight update.

This is intentionally a compare-and-reconcile policy rather than SQLite
`INSERT OR REPLACE`: replacement would lose provenance and could silently choose
the wrong distance, launch mapping, or takeoff time.

#### Resolving a reconciliation conflict

When persistence returns `status: "awaiting_reconciliation_review"`, its JSON
report contains `reconciliation.proposals_path`, `report_path`, and
`decisions_path`.  The files are local and ignored by Git:

```text
data/interim/xccontest/<run-key>/
  reconciliation-v1/
    <plan-sha256>/
      reconciliation-proposals.jsonl  # generated immutable evidence
      reconciliation-report.json       # generated hash/count summary
      reconciliation-decisions.jsonl   # reviewer-created decision file
```

The `<plan-sha256>` includes the run key, validation snapshot, accepted JSONL
hash, and the comparison results.  Do not guess the directory name; copy the
paths returned by the pause report.  If validation evidence or the database
state changes, a new plan is generated and an old decisions file is deliberately
not reused.

##### Reviewer procedure

1. Read `reconciliation-report.json` and inspect each line in
   `reconciliation-proposals.jsonl`.  It contains `existing`, `incoming`, and
   `conflicting_fields`; it contains no pilot identity fields.
2. Copy the proposal file next to itself.  Never edit the proposal file.

   ```powershell
   $reconciliationDir = 'data/interim/xccontest/<run-key>/reconciliation-v1/<plan-sha256>'
   Copy-Item "$reconciliationDir/reconciliation-proposals.jsonl" `
     "$reconciliationDir/reconciliation-decisions.jsonl"
   ```

3. Keep every copied immutable field exactly as generated.  Add the decision
   fields below to every JSONL line.  A decision file must contain exactly one
   decision for every proposal; it cannot resolve only a subset.
4. Run the usual offline resume command.  It uses the already existing raw and
   interim artifacts and does not launch the collector.

   ```powershell
   uv run --env-file .env --project services/ml xccontest-ingest resume `
     --run-key <uuid> `
     --policy-file data/local/xccontest-import-policy.json
   ```

`xccontest-persist` can be used for a focused stage replay instead.  Supply the
same `--run-key`, exact validation snapshot, and policy file.  Both commands
return exit code `2` while review is pending; malformed evidence returns an
error and exit code `1`.

##### Required decision fields

The following values are copied from the proposal and are immutable evidence:

- `proposal_id`
- `reconciliation_schema_version`
- `run_key`
- `source`
- `source_flight_id`
- `validation_snapshot_sha256`
- `accepted_flights_sha256`
- `existing_fingerprint`
- `incoming_fingerprint`

The reviewer adds these fields:

| Field | Required value |
| --- | --- |
| `decision` | Exactly `keep_existing` or `accept_incoming`. |
| `verification_reference` | Non-empty auditable evidence reference. Prefer a stable source artifact/detail URL plus review context, for example `raw-artifact:data/raw/xccontest/<run>/views/?; detail-url:https://www.xcontest.org/?`. |
| `reviewed_by` | Non-empty reviewer identifier or initials. |
| `reviewed_at_utc` | UTC timestamp exactly `YYYY-MM-DDTHH:MM:SSZ`. |
| `notes` | Non-empty concise rationale for the selected canonical record. Do not add credentials or pilot-identifying data. |

Example decision line (the placeholders must be replaced by the unchanged values
copied from the generated proposal):

```json
{"proposal_id":"<copied>","reconciliation_schema_version":1,"run_key":"<copied>","source":"xccontest","source_flight_id":"12345","validation_snapshot_sha256":"<copied-sha>","accepted_flights_sha256":"<copied-sha>","existing_fingerprint":"<copied-sha>","incoming_fingerprint":"<copied-sha>","decision":"keep_existing","verification_reference":"raw-artifact:data/raw/xccontest/<run-key>/?; reviewed-source-detail:https://www.xcontest.org/world/en/flights/detail:12345","reviewed_by":"AB","reviewed_at_utc":"2026-08-12T12:00:00Z","notes":"The retained source artifact confirms the previously stored scored distance."}
```

The validator rejects a missing, duplicate, stale, incomplete, or edited
immutable record.  It also rejects a decision that does not cover every
proposal.  Nothing is written until the entire decisions file is valid.

#### Quality and traceability notes

`flight_records.source_flight_url` remains the canonical link for the chosen
record.  Persistence writes a compact, machine-verifiable JSON object to
`flight_records.validation_notes` whenever it inserts, revalidates, enriches,
preserves, or resolves a record.  Its current `schema_version` is `1`:

```json
{
  "schema_version": 1,
  "evidence_level": "metadata",
  "parser_version": "xccontest-parser/3",
  "validator_version": "xccontest-validator/2",
  "persistence_version": "xccontest-persistence/3",
  "mapping_key_type": "source_site_token",
  "mapping_snapshot_sha256": "<sha256>",
  "accepted_flights_sha256": "<sha256>",
  "artifact_reference_count": 2,
  "artifact_references_sha256": "<sha256>",
  "quality_flags": ["track_not_verified"],
  "reconciliation": {
    "outcome": "revalidated_unchanged",
    "event_sha256": "<sha256>",
    "decision_reference": null
  }
}
```

`quality_flags` are derived from the chosen canonical value, not from an
operator free-text judgement:

- `track_not_verified` for metadata-level evidence;
- `route_type_unknown` when the route type is `unknown`;
- `duration_missing` when duration is null;
- `incoming_missing_value_preserved` when a lower-quality incoming value was
  deliberately not allowed to erase a known value; and
- `manual_reconciliation` for either reviewed conflict outcome.

The reconciliation object carries the outcome, deterministic persistence event
hash, and (for manual decisions) the reviewer-supplied verification reference.
The full per-artifact references stay in the verified parser/validation
artifacts; the database retains their count and deterministic hash to avoid
duplicating raw evidence or personal data.

Legacy plain-text `validation_notes` remain readable. The system does not perform
a destructive database backfill.  A legacy row receives schema-v1 notes only
when a later valid reconciliation actually updates or revalidates it.

Run-level history is append-only within the versioned JSON held in
`flight_ingestion_runs.notes`.  Each applied event records its validation report and
accepted JSONL paths/hashes, reconciliation plan hash, optional decisions hash,
mapping-review completeness, outcome counts, and timestamp.

#### Operational outcomes and troubleshooting

| Result | Meaning | Next action |
| --- | --- | --- |
| `awaiting_mapping_review` | Unknown/ambiguous/provisional mapping evidence remains. | Review site mappings; do not create reconciliation decisions yet. |
| `awaiting_reconciliation_review` | A mapped accepted flight conflicts with an existing canonical record. No database writes occurred. | Create the complete reconciliation decisions JSONL, then use `resume`. |
| `succeeded` + `reconciliation.status: applied` | All records were inserted, revalidated, enriched, preserved, or manually resolved in one transaction. | Retain the output JSON and ignored local artifacts for audit. |
| `succeeded` + `reconciliation.status: no_op` | The same run/evidence was already applied. | No action; there was no duplicate write. |
| Error about mapping snapshot or mapping approval | Approved mappings changed after validation. | Re-run validation, then resume using its new snapshot. |
| Error about decision evidence | The decisions file is malformed, stale, or was edited beyond permitted fields. | Regenerate/read the current proposal plan and produce a complete matching decisions file. |

#### Verification approach

The deterministic unit tests cover exact comparison, allowed enrichment, preservation,
conflict classification, decision-evidence validation, and quality-note semantics.
The persistence integration suite runs the committed Drizzle migrations against
an isolated temporary SQLite file, then uses real foreign keys, unique
constraints, transactions, `persist_import`, reconciliation code, and synthetic
raw/parser/validation artifacts with SHA-256 evidence. It covers inserts,
same-run no-op, cross-run duplicates and validation provenance, enrichment,
missing-value preservation, conflicts with no partial writes, complete
`keep_existing` and `accept_incoming` decisions, stale decisions, forced
mid-transaction rollback, source URL retention, quality-note semantics, and
creator/last-validator provenance.

Two pipeline component tests exercise the real mapping-review transaction and
`resume_run` boundary on that same isolated database: (1)
`persist-approved-only` inserts 174 accepted records, eight reviewed mappings
are applied to yield a new 182-record snapshot, resume revalidates 174 and
inserts 8, and its identical replay is a no-op; (2) two remaining mappings are
rejected through the real review transaction, then resume revalidates the
unchanged accepted snapshot without changing any business fields. Run them with:

```powershell
uv run --project services/ml pytest services/ml/tests/ingestion/xccontest/test_reconciliation.py -q
```

No Docker instance is required: SQLite is the production test boundary, and no
test sends a request to XCContest. The existing 449-row local database is not a
test fixture and is deliberately not mutated by automated tests; verify it with
the offline smoke procedure below.

#### Manual offline verification with the current local data

Do **not** delete `flight_records`, edit a raw/validation/proposal artifact, or
run `fresh` to test reconciliation. The existing canonical rows are the required
comparison baseline. The commands below use only the local 2024 raw/interim
artifacts and the already migrated database; none opens a browser or contacts
XCContest. They do make the intended local database updates, so create a backup
first.

```powershell
Copy-Item data/local/paragliding.db data/local/paragliding.before-t14-manual.db
```

The current known 2024 run is `8d809838-3ff8-42ce-9977-3997cd2536bc`. Its
current approved mapping snapshot is
`fbe9bc251bc07b287d16e2c2127c70daf0b781754ca871931bd6530680ea2204`; it has
182 accepted canonical records already created by ingestion run 2. Run its first
reconciliation replay as follows:

```powershell
uv run --env-file .env --project services/ml xccontest-ingest resume `
  --run-key 8d809838-3ff8-42ce-9977-3997cd2536bc `
  --policy-file data/local/xccontest-import-policy.json
```

Expected result: process exit code 0 and JSON `status: "succeeded"`. Under
`persistence.reconciliation`, expect `status: "applied"`,
`counts.revalidated_unchanged: 182`, and zero `inserted`, `enriched`,
`preserved_existing`, and reviewed outcomes. The existing 182 rows retain their
creator run and receive schema-v1 `validation_notes`, current validator-run
provenance, and one append-only persistence event. The mapping review portion
should report no actionable quarantines and 26 reviewed-rejected quarantine
records.

Inspect the expected local state without modifying it:

```powershell
@'
import json
import sqlite3
from pathlib import Path

connection = sqlite3.connect(Path('data/local/paragliding.db'))
for label, sql in (
    ('flight_records', 'SELECT count(*) FROM flight_records'),
    ('quality_notes_v1', "SELECT count(*) FROM flight_records WHERE validation_notes LIKE '{\"schema_version\":1,%'"),
    ('flight_ingestion_runs', 'SELECT count(*) FROM flight_ingestion_runs'),
):
    print(label, connection.execute(sql).fetchone()[0])
print(connection.execute(
    "SELECT notes FROM flight_ingestion_runs WHERE run_key = ?",
    ('8d809838-3ff8-42ce-9977-3997cd2536bc',),
).fetchone()[0])
connection.close()
'@ | uv run --project services/ml python -
```

Expected counts after that first replay: `flight_records 449`,
`quality_notes_v1 182`, and `flight_ingestion_runs 2`. The printed run notes contain
`schema_version: 2` and one `reconciliation_applied` event.

Run exactly the same `resume` command a second time. Expected result: exit code
0, top-level `status: "succeeded"`, and
`persistence.reconciliation.status: "no_op"`. It must not change the flight,
run, or event counts.

The 2025/2026 run `f1032827-a98d-4c01-969e-e67b4885f90d` is an optional
follow-up, not the deterministic smoke check. Its existing validation artifacts
use an older mapping snapshot, so `resume` will create/verify a new local
`validation-v4/<current-snapshot>/` directory before reconciliation. It can
revalidate its 267 existing records and may add records now eligible through
newer approved mappings. Review the JSON output and backup first; do not assume
its counts equal the old 267-record snapshot.

A real-data conflict should not be manufactured by modifying historical evidence
or deleting/updating a canonical row. The isolated integration test below is the
safe reproducible manual proof of conflict atomicity, generated proposals, and
both reviewer decisions:

```powershell
uv run --project services/ml pytest `
  services/ml/tests/ingestion/xccontest/test_reconciliation.py -q
```

Expected result: seven tests pass. They migrate a temporary SQLite file and use
synthetic fixture artifacts only; cleanup removes them afterwards.

## GFS weather forecast ingestion (T-018)

### Atmospheric durable protocol (T-018/S02)

The packaged T-017 catalogue at
`src/paragliding_forecasts_ml/ingestion/atmosphere/resources/weather-field-catalogue.json`
is the only canonical atmospheric vocabulary. Runtime contracts validate field
codes and canonical units directly against it; do not add a parallel Python
field enum.

A weather run owns immutable raw evidence under
`data/raw/weather/<run-key>/`: `request-plan.json`, native payloads, and
`manifest.json`. Derived outputs are immutable version/fingerprint directories
under `data/interim/weather/<run-key>/`, with an append-only hash-linked state
ledger under `state/events/`. Artifacts are written once, referenced by
repository-relative path/SHA-256/byte count, and verified before a downstream
stage can use them. A schema-v2 state event may explicitly supersede the current
immutable parser/normalizer/spatial/validator boundary for the same run; it
never overwrites the older artifact or event. Re-running a command reuses an
exact version/fingerprint/upstream boundary, while a changed component version
or upstream input appends a new event linked by `supersedes_sequence`.

The contract stages are collector, parser, normalizer, spatial aligner,
validator, feature builder, and persistence. Their versions are independent;
`weather_ingestion_runs.pipeline_version` will receive their fixed-order
pipe-delimited tuple only in S08. `fresh` creates one new run UUID and `resume`
is offline. `failed` may retry from the last hash-verified stage; `partial` and
`persisted` are terminal; `quarantined` may only be emitted or resolved by a new
validation output.

S02 deliberately registers no weather CLI command. S03 onward will expose a
stage command only when it implements the corresponding real behavior.

### GFS raw planning and collection (T-018/S03)

`gfs-collect` is the real, deliberately opt-in raw-only command. It checks the
official `.idx` inventory and GRIB object metadata before collecting an explicit
GFS cycle, or the newest complete cycle at/before a supplied cutoff. It writes a
hash-verified request plan, native index, selected GRIB byte ranges, collection
record and raw manifest below `data/raw/weather/<run-key>/`. It does not parse
GRIB, sample a site, write SQLite, join flights, or train a model.

A GFS message is global at 0.25 degrees: `.idx` byte ranges reduce variables,
levels and leads, but cannot reduce the geographic grid. The S03 collector
therefore does **not** use `weather_site_sampling_configs` to choose bytes; S05
samples the already-provenanced global fields at those approved coordinates.
Successful collection initializes the append-only run ledger and records the
verified raw-manifest boundary.

### Daily flying-window follow-up for S07

The accepted product policy is one local Europe/Sofia day, 10:00--20:00
inclusive (eleven valid instants), from one selected product run. Use
`--local-date YYYY-MM-DD` for this operational mode: it derives and records the
exact DST-aware eleven UTC instants under `sofia-flying-window/1`. The older,
repeatable `--valid-at` interface remains available only for low-level,
explicitly scoped collection and is mutually exclusive with `--local-date`.
One local day must stay in one collection run; do not split it into child runs
or build a cross-run assembler.
GFS profile collection now includes HGT/TMP/RH/UGRD/VGRD/VVEL at
1000/975/950/925/900/850/800/750/700/650/600/550/500 hPa. These pressure levels flow
through parsing, normalization, canonical sampling, and source validation so
the S07 builder can bracket AGL layers without a source-specific path.

The default `--maximum-total-mib 128` remains a fail-closed safety limit. A
bounded NOAA HEAD/`.idx` measurement on 2026-09-10 for local date `2026-09-11`
resolved the `2026-09-10T00:00:00Z` run, selected 594 ranges, and required
`1,168,112,596` bytes (`1114 MiB` minimum). It downloaded no GRIB payload and
wrote no artifact. Use `--maximum-total-mib 1114` only when replaying that exact
resolved day/run; measure and review each different daily scope rather than
raising the global default or parallelising around it.

Operational use should request the 10:00--20:00 `Europe/Sofia` thermal-XC window
for today through D+2 from one selected complete GFS cycle. Historical/training
use must be cohort-driven: request exact historical cycles only for the flight
site-days and deterministic controls chosen by T-020, rather than bulk-fetching
calendar years. The default 128 MiB cap applies to one command execution.

The source policy is conservative: 400/401/403/404/405/410/413/416/422 and 500
fail once; only 408, 429, 502, 503 and 504 retry. There are at most three total
attempts; 408 waits 60 seconds once, 502/503/504 wait 30 then 120 seconds, and
429 honours `Retry-After` with a 120-second minimum and a 900-second safe cap.
A changed `.idx`, absent object, incomplete run and transport failure have
separate recorded outcomes.

Default tests make no network request:

```powershell
uv run --project services/ml pytest services/ml/tests/ingestion/gfs -q
```

Manual bounded live collection (do not run as part of the default test suite):

```powershell
uv run --project services/ml gfs-collect --purpose operational_forecast --explicit-run-at 2026-08-21T00:00:00Z --valid-at 2026-08-21T07:00:00Z --allow-live-network
```

Review the resulting manifest and byte cap before repeating it. The example has
one valid time only; an operational D0--D2 request must explicitly list every
chosen UTC valid hour after converting the local window, including DST.

### Command options

```powershell
uv run --project services/ml gfs-collect [options]
```

| Option | Required | Behaviour |
| --- | --- | --- |
| `--purpose operational_forecast` or `historical_forecast` | Yes | Immutable provenance for intended use. It does not change native GFS message selection. |
| `--local-date <YYYY-MM-DD>` | One time-scope mode | Derive and record the fixed DST-aware 10:00--20:00 Europe/Sofia window. Mutually exclusive with `--valid-at`. |
| `--valid-at <UTC>` | One time-scope mode, repeatable | Low-level explicit forecast valid timestamp in `YYYY-MM-DDTHH:MM:SSZ`. Mutually exclusive with `--local-date`. |
| `--explicit-run-at <UTC>` | One selection mode | Use this exact 00/06/12/18Z GFS cycle. Recommended for historical/training. |
| `--newest-complete-before <UTC>` | One selection mode | Select the newest complete cycle available at or before this UTC cutoff. |
| `--maximum-total-mib <integer>` | No; default `128` | Fail closed if selected byte ranges exceed the cap. One valid hour is currently about 31 MB. |
| `--project-root <path>` | No; current directory | Root receiving `data/raw/weather/<run-key>/` and `data/interim/weather/<run-key>/`. |
| `--allow-live-network` | Yes | Required acknowledgement before any NOAA request. |

`--explicit-run-at` and `--newest-complete-before` are mutually exclusive. The
planner checks at most eight six-hourly candidates when newest-run selection is
used; this is intentionally not a CLI override.

### Operational examples

For the normal daily S07 collection mode, use one local date rather than eleven
manual UTC flags:

```powershell
uv run --project services/ml gfs-collect `
  --purpose operational_forecast `
  --explicit-run-at <UTC-cycle> `
  --local-date <YYYY-MM-DD> `
  --maximum-total-mib <reviewed-daily-cap> `
  --allow-live-network
```
Use an explicit reviewed cycle when you know which run to use:

```powershell
uv run --project services/ml gfs-collect `
  --purpose operational_forecast `
  --explicit-run-at 2026-08-21T00:00:00Z `
  --valid-at 2026-08-21T07:00:00Z `
  --allow-live-network
```

Use `--newest-complete-before` when the collector should choose the freshest
complete cycle. The cutoff is an availability boundary, not the valid forecast
time. This example asks for the newest cycle available by 10:30Z, then requests
its 11:00Z forecast:

```powershell
uv run --project services/ml gfs-collect `
  --purpose operational_forecast `
  --newest-complete-before 2026-08-21T10:30:00Z `
  --valid-at 2026-08-21T11:00:00Z `
  --allow-live-network
```

For the intended 10:00--20:00 `Europe/Sofia` thermal-XC window, pass one
`--local-date YYYY-MM-DD`. The CLI derives the UTC instants (DST-aware) and
keeps them in one same-cycle run. Supply a reviewed explicit daily cap when the
default 128 MiB cap proves insufficient; do not split the window into batches.

### Historical example

S03 already supports historical raw collection. Supply the exact historical run
that existed before the flight day, rather than bulk-fetching calendar years:

```powershell
uv run --project services/ml gfs-collect `
  --purpose historical_forecast `
  --explicit-run-at 2025-06-14T00:00:00Z `
  --valid-at 2025-06-15T10:00:00Z `
  --allow-live-network
```

This is `f034`: the forecast issued at 00Z on 14 June and valid at 10Z on 15
June. Repeat `--valid-at` only for a small same-cycle batch. T-020 will select
the historical flight/control cohorts; S04--S08 must parse, sample, normalize,
validate and persist the raw outputs before they form a training dataset.

### Output and safety

The `.idx` artifact is the official text index (message number, byte offset,
native parameter, level and forecast descriptor). It contains no grid values.
Each `gfs-f<lead>-r<ordinal>.grib2` is a real selected GRIB2 byte-range payload,
not a pointer; it contains global 0.25-degree messages that S04 will parse.

JSON artifacts are pretty-printed, deterministically sorted and SHA-256
verified. Do not edit them after collection because their hash covers the exact
stored bytes. Use a read-only formatter for older compact JSON files.

### GFS GRIB parser and normalizer (T-018/S04)

`gfs-parse` is an offline-only parser/normalizer stage. It accepts an existing,
complete, hash-verified S03 run and never contacts NOAA or recalculates selector
provenance:

```powershell
uv run --project services/ml gfs-parse --run-key <uuid> --database-url file:./data/local/paragliding.db
```

The parser pins ecCodes `2.47.0` and the observed NOAA `kwbc` GRIB2 table profile
(master table `2`, local table `1`). It checks message number/order, numeric
parameter identity, level, run/valid time, step range, statistic and grid
metadata before values can cross the raw boundary. `HPBL` is identified through
its numeric GRIB identity, not its ecCodes `shortName`.

Parser v6 reads the migrated site rows from SQLite in read-only mode and combines
them with the packaged sampling policy. It still validates every complete global
message in transient memory, but persists only one deterministic compact
little-endian float64 matrix, one little-bit-order packed compact missing mask,
and `compact-native-grid-batch.json`. The descriptor records the verified native
geometry, global crop bounds, all required global nodes, point/radius footprints,
site and policy hashes, and the resulting selection fingerprint. For the current
reviewed configuration this is a 77-node union inside an `8 x 24` crop; those
dimensions are regression evidence rather than production constants. Legacy v5
full-grid contracts remain readable and immutable.

Normalizer v8 writes separate canonical surface/convection/interval grains and
pressure-level grains for S05 without reconstructing the crop. Identity
normalizations and static GFS orography reference their immutable parser matrix
rows directly; transformed CIN, adjacent intervals and grid wind derivations are
stored together in one `compact-canonical-derived-values.npy` matrix. Its stage
inputs explicitly include the reused parser matrix. It retains native `u`/`v`,
derives wind speed and meteorological direction, converts signed GFS CIN to
positive magnitude while
retaining the native convention, and records interval boundaries without
inventing a rate. Precipitation is only de-accumulated when a proven reset and
adjacent interval are available; the S03 shortest explicit accumulation interval
is otherwise retained directly.

Field quality uses only the persistence-compatible states: `real`, `derived`,
`missing`, `sentinel_missing`, and `invalid_payload`. Bitmap/sentinel cells are
`sentinel_missing`; a physically zero value remains `real`. A malformed message
or incompatible identity fails as `invalid_payload`. `GUST` remains parsed as
native evidence but has no T-017 canonical field or S01 persistence destination,
so it is listed as an unsupported mapping outcome rather than persisted as a
quality-state measurement.

### Canonical site/grid sampling (T-018/S05)

`gfs-sample` is offline-only. It requires a complete normalized state event,
verifies every input hash, reads the migrated SQLite site configuration in
read-only mode, writes immutable site/neighbourhood artifacts, and appends a
`spatially_aligned/complete` event:

```powershell
uv run --project services/ml gfs-sample --run-key <uuid>
```

Spatial v6 verifies that the normalizer descriptor's site snapshot, policy,
native geometry and selection hashes match its own read-only inputs. It keeps
global node identities in footprints and provenance, but translates every
lookup to compact coordinates and fails closed if a requested node is absent.
The command-scoped verification session loads each referenced compact matrix at
most once.

The packaged `canonical-site-sampling-policy-v1` implements only:

- bilinear point sampling on the canonical regular latitude/longitude grid;
- an inclusive 50 km physical-radius footprint for later spatial features.

Nearest-point sampling is deliberately not implemented. Bilinear weights are
strict: if any positive-weight contributing node is missing, the result is
missing and weights are not renormalized. U/V components are interpolated
before wind speed and meteorological direction are derived, avoiding circular
angle interpolation.

Scalar component wind speed uses the shared `component_wind_speed` helper, which
returns `math.hypot(u, v)` without rounding or tolerance. Spatial sampling and
the feature builder use that same implementation so their immutable evidence
remains bit-identical; persistence retains strict equality rather than accepting
numerical-nearness.

The radius artifact retains node values for MSL pressure, surface U/V and 925
hPa U/V. S05 does not calculate pressure gradients, convergence or divergence;
the versioned S07 feature builder owns those formulas and their scientific
validation. Keeping the physical-radius nodes now prevents S07 from having to
reinterpret or re-read the source grid.

Each sample records reviewed site elevation, bilinear GFS model orography, and
both signed and absolute terrain mismatch. Pressure-level geopotential heights
remain MSL evidence; S05 derives site-AGL and model-AGL and excludes a level if
either is negative. Coarse GFS terrain is never substituted for site terrain or
silently adjusted to match it.

The deterministic fingerprint includes the normalized manifest, grid geometry
and orography, the complete reviewed site-config snapshot, policy bytes,
footprints and component version. `sample_identity_key` is an artifact identity
used for deterministic audit/testing; it is not a SQLite field. Equal verified
inputs produce byte-identical `canonical-site-samples.json` and
`neighbourhood-node-samples.json` outputs.

### Source-aware validation and quarantine (T-018/S06)

`weather-validate` is offline-only. It requires a complete S05 spatial event,
verifies the complete hash chain to the raw manifest, reads the migrated
`weather_sources` registry read-only, and writes an immutable
`validator-v2/<fingerprint>/` boundary. The fingerprint includes the exact
spatial-manifest hash, packaged source-policy bytes, and canonical registry-row
hash.

```powershell
uv run --project services/ml weather-validate --run-key <uuid>
```

The implemented command validates GFS evidence. Its source-neutral contracts
also retain the future ERA5 policy branch, but no ERA5 collector or end-to-end
command exists. GFS requires forecast lead time and the
1000/975/950/925/900/850/800/750/700/650/600/550/500 hPa profile band; ERA5 requires no
forecast lead and the same policy profile set. The 875 hPa level is deliberately excluded. It checks
source/kind, raw payload role/media type and GFS magic,
catalogue units, finite/range values, time/lead/local-date consistency, field
and sample duplicates, profile ordering, core nulls, and terrain mismatch.
Below-terrain pressure-level exclusions and calm-wind direction are explicit
non-penalizing missingness, not silent interpolation.

The output partition is machine-readable: `accepted-samples.json`,
`missing-evidence.json`, `quarantined-samples.json`, `validation-report.json`,
`validation-snapshot.json`, and `stage-manifest.json`. Exit `0` means complete;
exit `2` means quarantine (and blocks S07); exit `1` is an operational or hash
chain failure. Repeating the same validated run reuses the prior immutable
boundary and appends no duplicate ledger event. There is no manual alias or
mapping approval file for weather validation.
### Versioned daily feature artifacts (T-018/S07)

`weather-build-features` is offline-only. It requires the current S06
`validated/complete` state, verifies the complete S05/S06/raw hash chain, and
writes one immutable policy-owned `feature_builder-v3/<fingerprint>/` boundary. The default schema-v2 policy is `weather-feature-policy-v3`, with feature contract `/3` and builder `/3`; v2 artifacts remain immutable and parseable:

```powershell
uv run --project services/ml weather-build-features --run-key <uuid>
```

Canonical inputs are selected exactly by field code, grain, and dimension through a central registry: 2 m fields use `2m_above_ground`, wind components use `10m_above_ground`, pressure distinguishes `surface` from `mean_sea_level`, cloud dimensions stay explicit, and CAPE/CIN use surface-parcel convection. There is no dimensionless or source-specific fallback; duplicate exact inputs and unmapped source-backed policy identities fail the build before an artifact is published.

The stage never calls a provider and never writes SQLite. It emits ordered v2
hourly feature snapshots, one daily site/local-date snapshot with the two
approved AGL layers, and a machine-readable quality report. The fingerprint
covers the validator manifest, accepted and missing S06 evidence, exact S05
neighbourhood evidence, packaged feature-policy bytes, contract/builder
versions. A missing feature is retained as `null` with its machine-readable
reason; it does not turn a complete validation boundary into a failed feature
build. Strict daily values need all eleven Europe/Sofia 10:00--20:00 instants,
and interval values need exact non-overlapping `[10:00,20:00)` coverage.

The planner fit uses only S05 neighbourhood mean-sea-level pressure and surface
U/V nodes. It does not substitute the retained 925 hPa node values. A quarantined
validator boundary returns exit `2` and creates no S07 artifact or state event;
operational/hash-chain failures return exit `1`; a complete or reused boundary
returns exit `0`.

### Atomic offline weather persistence (T-018/S08)

`weather-persist` consumes only the latest effective `validated/complete` and
`features_built/complete` artifacts. It never creates or migrates SQLite schema
and never starts a network request. Like `xccontest-persist`, it requires explicit local source usage authority;
it has no implicit permission defaults. The default policy paths are
`data/local/gfs-usage-policy.json` for GFS and
`data/local/era5-usage-policy.json` for ERA5. The source-specific version key
prevents passing a policy for one source to the other.

```json
{
  "gfs_usage_policy_schema_version": 1,
  "permission_basis": "source_terms",
  "permission_reference": "Owner-reviewed GFS usage terms",
  "model_training_allowed": false,
  "operational_use_allowed": false
}
```

```powershell
# Resolves data/local/gfs-usage-policy.json for this GFS run.
uv run --project services/ml weather-persist --run-key <uuid>

# An explicit path is allowed only when its source-specific schema matches the run.
uv run --project services/ml weather-persist --run-key <uuid> --policy-file <path-to-gfs-policy.json>
```

The adapter maps the canonical raw source ID to its policy family
(`noaa_gfs_0p25_aws_grib2` to `gfs`; `copernicus_era5` to `era5`). Every
request plan, including a retained plan loaded for persistence, must match the
current packaged catalogue version and hash exactly. A catalogue update makes
an older run ineligible for continuation: use the fresh end-to-end weather flow
instead. Persistence still verifies every retained raw payload locally before
writing SQLite, but validates compact plan/policy metadata first.

The policy bytes hash is part of the immutable persistence input.
`weather-persistence/3` retains the same strict graph comparison and corrects
the read-through expected-graph capture so it recognizes the internally
produced `INSERT` shape. It creates a distinct retry fingerprint; no weather
collection, feature rebuild, or SQLite migration is required for that repair.

Only GFS currently has a producer and runnable end-to-end ingestion command.
The ERA5 registry, policy-family mapping, validation branch, and persistence
capacity are future-compatible contracts, not an implemented CDS collection
path. DEC-053 defers that adapter to T-038 until model or evaluation evidence
demonstrates a concrete need.

The adapter
uses one `BEGIN IMMEDIATE` transaction, records field-level missing/unsupported
provenance, and returns a no-op only when an existing terminal run has the same
immutable inputs and complete expected graph counts. Do not commit policy files
containing owner-specific terms or enable either usage flag without an explicit
owner review.

`weather-ingest` provides the matching orchestration boundary. `fresh` validates
that the explicit policy and migrated SQLite schema exist before it reaches GFS
and requires a reviewed byte cap plus `--allow-live-network`. `resume` exposes
no transport or network flags and calls only the retained-artifact stage
services before persistence:

```powershell
uv run --project services/ml weather-ingest resume `
  --run-key <uuid>

# Optional override; it must use the GFS policy schema for this GFS command.
uv run --project services/ml weather-ingest resume `
  --run-key <uuid> `
  --policy-file <path-to-gfs-policy.json>
```

A `partial` raw run stops as `incomplete_coverage`; a validation quarantine
stops before features or persistence. A successful persisted run returns
`inserted`, `revalidated_no_op`, or `recovered_committed_write`.
Both modes execute the same typed offline services in-process with one run
context, one metadata-only ledger snapshot, and one command-scoped artifact
verification session. Their structured result includes stage create/reuse
dispositions and a secret-free `verification_summary`. Fresh duplicate
acquisition identity additionally binds the reviewed site-config hash, packaged
sampling-policy hash, and compact-selection version; changing any of those
requires a new run rather than silently reusing an older compact graph.
The real command chain is:

```powershell
uv run --project services/ml gfs-collect <reviewed options> --allow-live-network
uv run --project services/ml gfs-parse --run-key <uuid>
uv run --project services/ml gfs-sample --run-key <uuid>
uv run --project services/ml weather-validate --run-key <uuid>
uv run --project services/ml weather-build-features --run-key <uuid>
```

Only collection can access NOAA. Parse/normalize and sampling are offline
resume stages; sampling never writes SQLite.

### Explicit weather artifact audits

`weather-artifacts audit` validates the small append-only ledger first, then
hash-verifies either the current effective boundaries or every historical and
superseded boundary. Normal stage commands never run the expensive all-history
scope implicitly:

```powershell
uv run --project services/ml weather-artifacts audit --run-key <uuid> --scope effective
uv run --project services/ml weather-artifacts audit --run-key <uuid> --scope all
```

Use `effective` for the operational lineage. Use `all` only for deliberate
maintenance of retained history; missing or corrupt evidence referenced solely
by an unused superseded event does not block the effective audit. The JSON
report includes command-local files/bytes hashed, cache hits, manifests parsed,
boundaries verified, just-written registrations, and hashing time; these
diagnostics are not persisted in SQLite.

### Verified T-018 bounded GFS acceptance

On 2026-09-14, the owner-authorized bounded GFS run for local date
`2026-09-14`, cycle `2026-09-14T00:00:00Z`, and
`operational_forecast` completed under `--maximum-total-mib 1109`:

- run key: `0200117a-2638-4e98-ac42-534db32315dd`;
- raw boundary: `275fda76fb498ed3758c017fd337cb488876abb337a19c9617a709841b6c9047`;
- 1,163,650,418 retained raw bytes and 25.32 MiB of interim artifacts;
- parser v6, normalizer v8, spatial v6, validator v7, feature builder v4,
  and persistence v3 completed successfully;
- the compact artifacts contain an 8 x 24 crop for 77 required nodes; no
  parser or normalizer global numeric array was retained;
- the primary SQLite result contains 1 ingestion run, 77 point samples, 308
  interval measurements, 759 profile levels, 154 convection measurements, 7
  daily snapshots, 14 profile layers, 77 snapshot inputs, and 9,554 field
  provenance rows.

Collection completed in 15 minutes 8 seconds and the complete fresh flow in
15 minutes 45 seconds. Its command-scoped verifier processed 597 files and
1,163,650,418 bytes in 1.225 seconds, with 11,916 cache hits.

The same-database `weather-ingest resume` returned `revalidated_no_op` with
unchanged counts. A separately migrated seeded SQLite database restored the
same graph through offline `resume`, returning `inserted` with the same counts
and no network access. Finally, `weather-artifacts audit --scope effective`
verified all seven effective boundaries from the eight-event ledger (619 files,
1,190,198,723 bytes, and seven parsed manifests). The retained raw data is not
committed; this evidence is an operational record, not a bundled fixture.

### Reviewed Copernicus site elevation command

`copernicus-elevations` repeatably samples Copernicus DEM GLO-30 for every
approved site coordinate. Create an OAuth client under User Settings in the
[Copernicus Data Space Sentinel Hub dashboard](https://shapps.dataspace.copernicus.eu/dashboard/)
([official authentication instructions](https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Overview/Authentication.html))
and put its values only in the ignored root `.env` file:

```dotenv
CDSE_CLIENT_ID=<client-id>
CDSE_CLIENT_SECRET=<client-secret>
```

Then run:

```powershell
uv run --project services/ml copernicus-elevations --allow-live-network
```

The command uses bilinear sampling and EGM2008 orthometric MSL height, writes an
ignored JSON review artifact, and never writes SQLite. It is intentionally a
single repeatable fetch command, not a refresh/resume workflow. A provider-side
dataset or processing change may produce a different result later; accepting
that result requires review and a new guarded data migration. The currently
reviewed seven values are pinned by
`20260824184712_set_copernicus_site_elevations`.

## Fixed 06Z T-020 cohort and resumable acquisition

The current T-020 policy uses the **06Z cycle on each issue date** for D+1,
D+2 and D+3. All selected GRIB and index metadata must be ready by 16:00
`Europe/Sofia`; 20:00 local is the separate prediction and alert delivery
deadline. This is a historical as-of rule, not a measured live delivery SLA.
`development` covers 2022–2024. The entire 2025 `backtest` cohort stays
reserved; its acquisition can follow later. The earlier 12Z technical sample
does not satisfy the 06Z joined-dataset rule. No dates JSON file is needed:
the content-addressed cohort plan lists every selected site-day and all three
jobs per target date. Commands below are run from the repository root after
`uv sync --project services/ml`, with the existing migrated local SQLite and
GFS usage policy available.

**Hourly source-timing repair:** An exact GFS cycle can serve
several target-day jobs with different forecast-hour files. SQLite now has
`weather_product_valid_times.required_inputs_last_modified_at_utc` for the
per-hour maximum of GRIB and `.idx` Last-Modified; persistence checks it
against the immutable request plan. `weather-join` derives a job's ready proxy
from its exact eleven hours and requires equality with the frozen acquisition
receipt and the 16:00 issue cutoff. The obsolete product-level
`available_at_utc` column is removed by the follow-up forward-only migration;
run that database migration before resuming GFS ingestion with this code. The
owner authorized a one-off offline repair on 2026-10-06: verified artifacts
supplied 209 hourly values for 19 persisted runs, including the four active
06Z jobs.
Four older 00Z test runs lacked suitable metadata and retain NULL hourly
values; they cannot enter the fixed 06Z join. The one-off script was deleted
after the repair. No GFS data was fetched for this step. Existing NULL
per-hour values fail the new join. `weather_ingestion_runs.started_at_utc`
is not changed in this work.

1. Freeze the new offline cohort policy and note the printed `plan_id`:

   ```powershell
   uv run --project services/ml weather-cohort
   ```

   This verifies the pinned label audit, writes hashed `manifest.json`,
   `selected_site_days.jsonl`, and `acquisition_jobs.jsonl` below
   `data/processed/weather-cohorts/<plan-id>/`. Expect 320 development
   site-days, 235 dates and 705 development jobs if the pinned audit is
   unchanged. It makes no GFS request.

2. Resolve GFS metadata in restartable portions until `finalized: true`;
   repeat the same command with the same options, using the printed
   `acquisition_id` to inspect progress:

   ```powershell
   uv run --project services/ml weather-backfill resolve `
     --cohort-plan-id <plan-id> --split development `
     --max-new-jobs 75 --maximum-total-mib 2048 `
     --allow-metadata-network
   uv run --project services/ml weather-backfill resolution-status `
     --acquisition-id <acquisition-id>
   ```

   `resolve` performs NOAA metadata HEAD/index requests, **no GRIB payload
   ranges**. It checkpoints each job as `ready`, `missing_weather` or
   `late_source` under `data/processed/weather-acquisitions/<acquisition-id>/`.
   A `ready` job has a frozen request plan and exact selected bytes. A
   missing/late job will be excluded from the join; do not substitute a later
   cycle. `--max-new-jobs` bounds new metadata work per invocation;
   `--maximum-total-mib` is the per-job cap. A changed site, sampling, usage
   policy, byte cap or split creates a distinct acquisition identity. Keep
   these arguments constant for resume.

3. Freeze one capacity-bounded batch and note its `batch_id` and
   `planned_selected_bytes`:

   ```powershell
   uv run --project services/ml weather-backfill batch-create `
     --acquisition-id <acquisition-id> `
     --max-target-dates 25 --max-new-gib 100 --minimum-free-gib 80
   uv run --project services/ml weather-backfill batch-status `
     --batch-id <batch-id>
   ```

   This is offline. It groups all ready horizons of each selected target date,
   reserves 64 MiB per job plus 2 GiB scratch, checks free space and keeps
   80 GiB on D:. The default 100 GiB cap is a **ceiling**, not an expected
   batch size. The next call returns the same incomplete batch for resume.
   Manifests and copied frozen plans live under
   `data/processed/weather-batches/<batch-id>/`.

4. Run one job at a time through download, validation, daily features and
   SQLite. Repeat after inspecting status; an interrupted partial range is
   resumed, and a completed SQLite job is verified and skipped:

   ```powershell
   uv run --project services/ml weather-backfill batch-run `
     --batch-id <batch-id> --max-jobs 1 `
     --minimum-free-gib 80 --allow-live-network
   uv run --project services/ml weather-backfill batch-status `
     --batch-id <batch-id>
   ```

   Use `batch-run` again with the same batch ID to resume interrupted work.
   A persisted ledger entry is checked against a `succeeded` SQLite run with
   the planned target date and GFS cycle, then skipped. This completion check
   reads no GRIB payloads or archive receipts, so owner-cleaned completed runs
   can be skipped. Missing or inconsistent SQLite evidence fails explicitly.
   Unfinished runs still use the existing download and offline verification
   path. Prediction and joined-dataset commands perform their own input checks.
   `--max-jobs` limits newly completed jobs in this invocation.
   Progress goes to stderr; the final JSON lists each executed run, timing,
   status and remaining job states. Raw global GRIB ranges are under
   `data/raw/weather/<run-key>/`; compact/intermediate stages are under
   `data/interim/weather/<run-key>/`; successful weather rows are in SQLite.
   If a process is **confirmed stopped** and its `run.lock` is at least five
   minutes old, `weather-backfill batch-recover-lock --batch-id <batch-id>
   --confirm-writer-stopped` records the stale lock and permits resume.

   The compact GFS normalizer (`gfs-normalizer/9`) checks original downward
   shortwave radiation for negative values. A reconstructed one-hour value
   between `-0.20` and `0 W/m²` is set to zero; the normalized grain records
   `gfs_shortwave_near_zero_clamp`, and its immutable
   `shortwave-corrections.json` records the source messages, affected grid-cell
   count and minimum before correction. A more negative value stops that job
   before SQLite with a diagnostic error. This threshold is an empirical
   near-zero tolerance, not a GRIB packing guarantee. Keep the raw artifacts
   for investigation. `weather-ingest resume --run-key <run-key>` reruns the
   offline stages from those artifacts without GFS requests; after it succeeds,
   `batch-run` skips the persisted job and continues the unfinished batch.
   The batch runner stops admitting new work after a job failure.

   For concurrent downloads in `batch-run`, add
   `--max-workers 2` and set `--max-jobs` to the total number of new jobs to
   finish in this invocation. For example:

   ```sh
   uv run --project services/ml --locked weather-backfill batch-run --batch-id <batch-id> --max-jobs 15 --max-workers 2 --minimum-free-gib 80 --allow-live-network
   ```

   The default is one worker, preserving sequential execution. Multiple
   threads download distinct runs while one coordinator processes completed
   raw data and performs SQLite writes serially. Each downloader keeps its
   existing source checks, checkpoints and retries. Admission reserves the
   full planned raw bytes plus 2 GiB scratch per active/waiting job above the
   batch's frozen minimum-free reserve. These conservative reservations can
   reduce concurrency when space is tight. A fully downloaded resumable run
   reserves scratch only. Two workers are a starting point for owner timing
   checks; actual throughput and provider throttling remain unmeasured.

   The existing batch lock spans all workers. Use one terminal per batch.
   On an error or Ctrl+C, active downloads are allowed to finish before the
   lock is released, which may take time during network retries. Their raw
   checkpoints remain available to the next invocation. Offline processing
   stops on failure, leaving completed downloads for resume. DEC-077 records
   the concurrency boundary.

5. After every selected job in the batch is `persisted`, copy its full
   evidence to a mounted **other drive** and verify the cold copy before
   freeing D: raw payloads:

   ```powershell
   uv run --project services/ml weather-artifacts archive-batch `
     --batch-id <batch-id> --volume-root E:\WeatherArchive --max-runs 25
   uv run --project services/ml weather-artifacts evict-batch `
     --batch-id <batch-id> --volume-root E:\WeatherArchive --max-runs 25
   ```

   Create `E:\WeatherArchive` first and replace it with the **actual** mounted
   volume path. Archive copies raw **and** interim bytes, rereads hashes and
   checks the succeeded SQLite graph; its catalogue is kept under
   `data/processed/weather-archives/<run-key>/`. Eviction deletes only verified
   local `raw/payloads/*.grib2`, retaining metadata, compact intermediate
   evidence and SQLite rows. The cold volume has a UUID marker so a changed
   drive letter cannot silently stand in for a different device. Review each
   JSON `processed_runs` report; rerun a bounded command after interruption.
   An individual `weather-artifacts archive --run-key <uuid> --volume-root
   E:\WeatherArchive`, `evict-local`, `restore`, and `audit --scope compact`
   handle or inspect one run. `restore` copies the full payload back and
   verifies the effective artifact chain. Keep the cold volume available;
   eviction is **reversible**, not permission to delete its only full copy.
   The older 12Z sample runs can be archived individually by their run keys,
   but they are not reused as 06Z training rows.

6. Repeat steps 3–5 until `batch-create` returns `complete: true`. Then build
   the offline development dataset:

   ```powershell
   uv run --project services/ml weather-join `
     --acquisition-id <acquisition-id>
   ```

   The result prints `dataset_id`, example and excluded counts, and the
   output directory. The hashed `training_examples.jsonl`,
   `excluded_examples.jsonl`, and `manifest.json` are under
   `data/processed/joined-weather/<dataset-id>/`. Each example is one
   **site × target date × horizon** with its own exact 06Z run, eleven valid
   hours, source-ready cutoff and delivery deadline, flight label evidence,
   feature units and quality/provenance. A
   backtest acquisition later produces `backtest_2025_examples.jsonl` in a
   separate immutable dataset identity. The join never downloads GFS.

   Verify any published dataset again without network or SQLite writes:

   ```powershell
   uv run --project services/ml weather-join `
     --verify-dataset-id <dataset-id>
   ```

   Verification rehashes both JSONL files and the manifest identity, checks
   complete site/date/horizon coverage against the pinned cohort and acquisition,
   validates the 06Z issue dates, Sofia cutoff, eleven valid hours and leads,
   known nested XC labels, units, missingness and field-level provenance against
   the packaged weather feature policy. Missing or late source receipts must
   appear only in `excluded_examples.jsonl`. The verification command reads
   retained metadata artifacts but never fetches GFS or reads/writes SQLite.
   The verified development result and its limits are recorded in
   `docs/T-020-phase-4-joined-dataset-verification.md`.

### T-021 versioned thermal correction

The original T-020 join and SQLite graph remain immutable. The T-021
`weather-join-correct` command reads the persisted hourly surface, flux and
profile inputs for the parent v3 dataset and writes a separate, hash-addressed
correction artifact plus a v4 joined dataset. It recalculates only the four
daily buoyancy/convective-velocity features and their provenance. It makes no
GFS request, requires no raw GRIB files, and does not update SQLite.

```powershell
uv run --project services/ml weather-join-correct build `
  --parent-dataset-id c294ebdf21cb2380548a52ec46b1f174ec85ce381e7561f88d6c55a3245c1c38 `
  --expected-candidates 20
uv run --project services/ml weather-join-correct verify `
  --correction-id 22c8d088635217bdd78792c1a1c1b1514ce92b8f8365d271a156739051a45c51
uv run --project services/ml weather-join `
  --verify-dataset-id 5e88d13ff67e201ce8b0f23ed2d517d5af188e6185cd1496cab8798316bf7394
```

`build` refuses an unexpected candidate count when `--expected-candidates`
is supplied and returns the same IDs on a repeat run over unchanged inputs.
The two `verify` actions are artifact-only: they need the parent join,
acquisition/cohort/label metadata and correction files, but no SQLite or raw
weather files. The correction record includes the ten interval inputs and
old/new quality evidence. The v4 verifier permits changes only to the four
allowlisted values, their four quality records and the correction locator;
the other 940 example lines are byte-identical to v3. The correction artifact
retains the exact per-row inputs, old/new values and quality records; its
verifier recalculates all 20 rows from that evidence. The corrected join has
960 training examples, zero exclusions and 80 recovered daily values.

For operator planning, 15 metadata inventories averaged **1.081 GiB/job**.
Extrapolation gives approximately **762 GiB** selected raw for 705 development
jobs and **425 GiB** more for 393 reserved 2025 jobs, before compact stages,
archive duplication, retries and reserve. Fifteen completed sample runs
averaged **14.41 minutes/job**: roughly **169 hours** development or **264
hours** including 2025 if run serially. These are estimates, not guarantees;
the finalized metadata manifest gives the exact selected-byte sum. The 2025
weather download is not required for the first T-020 training join.

## NOAA IGRA sounding ingestion (T-019)

`igra-ingest` is the artifact-only NOAA IGRA v2.2 observation boundary for
Sofia `BUM00015614`. It gathers the numeric raw and provider-derived sounding
members for explicitly selected UTC dates and publishes immutable,
SHA-256-verified JSONL and report artifacts. It does **not** write SQLite, add
prediction features, join flights, compare GFS, render a Skew-T, or perform
image/OCR work.

### Pipeline and artifact lifecycle

```text
inventory (live HEAD only)
  -> review size and source metadata
fresh (live, bounded GET)
  -> immutable raw source snapshot
  -> fixed-width raw/derived parsing
  -> unit/provenance normalization
  -> validation and quarantine partition
  -> effective validated manifest
resume (offline only)
  -> hash-verify the same artifacts
  -> replay any incomplete offline stages / return the same result
```

`inventory` and `fresh` require `--allow-live-network` as an explicit operator
acknowledgement. They use only the five approved NOAA source-policy URLs.
`inventory` makes HEAD requests only: it records object metadata and the
minimum required MiB but creates no local artifact. `fresh` repeats inventory,
requires a positive `--maximum-total-mib`, rejects an over-cap scope before any
GET, and may reuse an already verified immutable raw snapshot when the provider
metadata is unchanged. It always creates a new run root and processes the full
pipeline.

A successful `fresh` creates data below `data/raw/soundings/<source-snapshot-id>/`
and `data/interim/soundings/<run-key>/`. The source-stage reference is the JSON
file `source-snapshot-reference.json`; its extension is intentional and it is
not compatible with the earlier extensionless `snapshot` mistake. Parsed,
normalized, and validator directories are versioned and fingerprinted. The
validator boundary includes accepted, quarantined, and missing-evidence JSONL,
a validation report, and `stage-manifest.json`. The terminal result's
`validated_manifest` gives the exact relative path and SHA-256 of that manifest.
Do not edit any generated artifact: its hash covers its exact bytes.

`resume` has no network flag and must never contact NOAA. It only reads local
state, recursively verifies referenced SHA-256 evidence, then reuses completed
immutable stages or continues an interrupted offline stage. It is the preferred
way to inspect a completed run and should return the same validated-manifest
identity as `fresh`.

### Commands and examples

All command results are deterministic, sorted, pretty-printed JSON. The exit
code is `0` when at least one sounding is accepted and none is quarantined, `2`
when the selected scope has no accepted sounding or has quarantined soundings,
and `1` for configuration, transport, parser, or evidence-verification errors.
Read `accepted_soundings`, `quarantined_soundings`, `missing_evidence`,
`source_snapshot_id`, and `validated_manifest` before using an output in a later
validation task.

First inventory the proposed live scope. This uses HEAD only and leaves no
artifact behind:

```powershell
uv run --project services/ml igra-ingest inventory `
  --station-id BUM00015614 `
  --date 2025-08-02 `
  --date 2025-08-11 `
  --archive period-of-record `
  --allow-live-network
```

Review `minimum_required_mib`, the five `remote_objects`, their final URLs and
content lengths. If the required size exceeds the intended cap, stop and choose
a narrower scope; never increase the cap automatically. `--archive auto` uses
the rolling archive only for current-UTC-year dates. Use
`--archive period-of-record` for historical dates; `recent` explicitly selects
the rolling source.

After review, run the bounded collection. This command may download source
objects and stores ignored local artifacts:

```powershell
uv run --project services/ml igra-ingest fresh `
  --station-id BUM00015614 `
  --date 2025-08-02 `
  --date 2025-08-11 `
  --archive period-of-record `
  --maximum-total-mib 80 `
  --allow-live-network
```

`--date` can be repeated as above. Alternatively use `--start-date` and
`--end-date` for an inclusive UTC range. `--nominal-hour` is repeatable and
filters to specific nominal UTC hours; omit it to retain every actual sounding
on the selected dates. The Sofia 10:00--20:00 flying window is deliberately not
an ingestion filter: T-039 classifies observation timing later.

To replay a successful or interrupted run without network access, copy the
`run_key` from `fresh` and run:

```powershell
uv run --project services/ml igra-ingest resume `
  --run-key 5ae72afe-e71e-4c32-ade8-cd57426533e8
```

`resume` preserves an old completed stage and its pinned normalizer version.
To apply a newer IGRA normalizer to retained source evidence, create a separate
offline run instead:

```powershell
uv run --project services/ml igra-ingest reprocess `
  --run-key 5ae72afe-e71e-4c32-ade8-cd57426533e8
```

This verifies and reuses the original source snapshot, records its original
run key and request-plan hash in the new run, and parses/normalizes/validates
without network access. It requires the retained IGRA raw ZIP snapshot.
The old run and its validated manifest remain unchanged. A partly completed
old run whose pinned producer version has changed must use `reprocess` rather
than silently continue under a different version.

For that reviewed two-date example, the live HEAD-only inventory reported five
objects totaling exactly `75,714,341` compressed bytes (`73 MiB` minimum) with
no warnings. The bounded `fresh` returned `network_mode: "cache_reuse"`, four
accepted soundings, zero quarantined soundings, zero missing-evidence records,
and exit code `0`. Its source snapshot ID is
`c7dd598ab2114720d0ee53ae024eebfd6148a480293e5185d171e4155e3a6fe6`.
`resume` returned the same outcome and its effective manifest SHA-256 is
`b7cb4e3100f321a28dcad36ecd456a2c2b1310544db2a9a3cdc10c943b0c4abd`, below
`data/interim/soundings/5ae72afe-e71e-4c32-ade8-cd57426533e8/`. It is safe to
repeat because it is an offline evidence replay, not a new collection.

### Future Skew-T and image-only handling (not implemented)

The accepted numeric levels are the only planned input for a future Skew-T
renderer. A future dedicated ticket should add an offline renderer that resolves
one accepted sounding from the effective validated manifest and emits a derived
SVG or PNG. The renderer must keep the source sounding key, input artifact
SHA-256s, rendering-policy and renderer versions, units, station coordinates,
and generated-at time beside the image. It must never replace the numeric JSONL,
become the source of truth, or be used by T-020 as a predictor. Tests should
prove the rendered artifact is reproducible from fixed accepted numeric fixtures
and that a changed input hash produces a new presentation artifact.

OCR or scraping of a third-party sounding diagram is a last-resort, separate
future enhancement only when the original numeric source is unavailable. That
future adapter should (1) retain the original image immutably with URL, licence,
retrieval metadata, MIME type, dimensions, and SHA-256; (2) store every OCR
candidate with its pixel bounding box, raw token, OCR engine/model version,
confidence, recognised unit and coordinate transform; (3) validate axis,
station, nominal time, units, and physically plausible profile ordering before
any mapping; and (4) require explicit human review before publishing a
separately labelled `image_derived` evidence artifact. Low-confidence,
ambiguous, or unreviewed values must remain quarantine/manual-review evidence,
not silently become canonical observations. OCR output must retain uncertainty,
may not overwrite an accepted numeric profile, and remains excluded from model
predictors and GFS/IGRA calibration until a dedicated validation policy accepts
it.

### Scope and safety boundary

IGRA is delayed observational evidence, not a prediction-time input. T-020
must join flight labels only to pre-flight exact GFS features. T-039 may consume
the effective validated manifest to compare GFS at the exact Sofia station and
nominal time; it owns any calibration/bias assessment. Raw numeric profiles
make later chart rendering possible, but no image scraping, OCR, or diagram
interpretation belongs here.

Offline verification on 2026-09-17 passed Ruff and the full ML test suite
before live acceptance. The owner then successfully ran the reviewed bounded
`fresh` scope and an offline `resume`: both returned four accepted soundings,
zero quarantine/missing evidence, exit code `0`, and the identical validated
manifest SHA-256. T-019 is now in Review.

## Publish and retain operational forecasts (T-025)

Set up the locked uv environment, apply the repository's Drizzle migrations
with `npm run db:migrate --workspace @paragliding-forecasts/database`, and
provide the reviewed GFS usage policy and the intact XC model directory under
`data/models/xc-probability/<xc-model-id>/`. Startup checks the database, the
GFS registry and operational permission, and the seven configured sites.
Run the commands from the repository root. Both accept `--project-root` and
`--database-url` for an existing SQLite database below the project data root.
Publication also accepts `--policy-file`.

```bash
uv run --project services/ml --locked forecast-publish \
  --model-id <xc-model-id> --allow-live-network
```

Without an explicit scope the command fixes its start date in Europe/Sofia.
Before 13:00 it fills any gaps for today, tomorrow and the day after from
yesterday's 06Z. If work continues into 13:00, it begins checking today's 06Z.
From 13:00 it checks today's 06Z immediately and polls unfinished horizons
every 15 minutes through 16:00. A start at or after 16:00 checks once. An
eligible newer horizon takes priority over queued older work for the same
target date. A morning run with all three visible dates published for the
chosen model reports `covered` without contacting NOAA or writing forecasts.

`--issue-date YYYY-MM-DD` checks one 06Z cycle immediately for D+1 through
D+3. Repeat the same dated command without `--allow-live-network` to reuse
completed SQLite publications or resume from retained inputs. Another offline
mode accepts repeatable `--run-key UUID` values for exact eligible local runs.
Each NOAA request requires `--allow-live-network`. Each horizon requires
eleven hourly inputs from 10:00 to 20:00 Sofia with GRIB and index
Last-Modified evidence no later than 16:00 Sofia on the issue date. The
20:00 publication deadline is tracked separately against actual creation time.

The default shared worker limit is five (`--max-workers`). The default selected
GRIB limit is 2048 MiB per horizon (`--maximum-total-mib`). Each active weather
job also reserves a 2 GiB processing allowance. Each ready date commits
independently. A completed weather run and model pair preserves its publication
ID and creation time on retry. Interrupted work resumes from verified weather,
range and predictor checkpoints under `data/local/forecast-publications` and
the original artifact directories. Stdout contains one JSON report. Progress
goes to stderr. Exit codes are 0 for complete scope, 1 for partial or failed
scope and 2 for invalid arguments.

### Evaluate the daily watchlist (T-028)

After the forecast jobs finish, `forecast-publish` evaluates the committed
operational publications for the Sofia issue fixed at startup. It includes
successful horizons from partial runs and reuses their publication IDs on
retry. Yesterday's morning fallback and other historical publications keep
their existing publication behavior. Each 100 or 200 km watchlist event and
its unread notification are stored together. If this step fails, the
forecast rows remain available and the command exits with status 1. Repeat
the same current-issue publication command to retry the alert step.

The JSON report's `alerts` section records the policy, available and missing
horizons, evaluated criteria, events, notifications, skip reasons, and timing
against 20:00 Sofia. The thresholds are versioned in the packaged
`alerts/resources/alert-policy-v1.json`. They are provisional XC decision-support
thresholds with no flight safety or delivery guarantee.

To inspect an inclusive range of existing operational issues for the chosen
model, run from the repository root:

```bash
uv run --project services/ml --locked alert-evaluate --preview \
  --model-id <xc-model-id> \
  --from-issue-date YYYY-MM-DD --to-issue-date YYYY-MM-DD
```

Preview opens SQLite read-only and replays the same transitions in forecast
order. It uses up to two earlier issue dates for initial state, and reports
event counts by criterion, examples, unavailable horizons, and publication
IDs that missed the issue deadline. A date with usable publications and zero
events has status `evaluated`. A date without matching publications has
status `no_data`. Preview measures the policy on retained inputs and includes
late publications. It makes no weather requests and does not measure timely
notification delivery. Exit codes are 0 for a completed preview (including
`no_data`), 1 for an execution failure, and 2 for invalid arguments.

### Retain operational forecast evidence

```bash
uv run --project services/ml --locked forecast-prune
```

This is a separate one-shot offline command. Only managed operational GRIB
payloads with a verified publication at least 48 hours old are eligible.
An active per-run lock causes a skip. The command validates the manifest,
ledger reference, paths, file sizes and hashes and writes a durable removal
intent before deleting files. It records a receipt after deletion. Retry the
same command to finish an interrupted prune. The report lists pruned and
skipped runs, errors and bytes removed in that execution. Exit codes are 0
for a successful check, 1 for a check or deletion error and 2 for invalid
arguments.

Schedule a separate daily invocation at 03:00 Europe/Sofia when configuring
the target machine. Indexes, manifests, ledger, intermediate artifacts,
predictor packages and SQLite remain available. `weather-artifacts audit
--scope compact --run-key <run-key>` verifies the operational receipt and
retained evidence. Full weather replay needs the original GRIB files.
Predictors can use the retained weather inputs. Historical cold archives
retain their separate copy, eviction and restore receipts.

Inspect one issued cycle in SQLite. A complete issue has three publication
rows with seven forecasts and 77 cloudbase hours each. Filter by model ID
as well when a cycle has been published for multiple models.

```sql
SELECT r.target_local_date, p.id, p.xc_model_id, p.created_at_utc,
       w.reference_at_utc, p.cloudbase_method_version, p.overdevelopment_policy_version,
       count(DISTINCT d.id) AS forecasts, count(h.valid_at_utc) AS cloudbase_hours
FROM prediction_runs AS p
JOIN weather_ingestion_runs AS r ON r.id = p.weather_ingestion_run_id
JOIN weather_product_runs AS w ON w.id = r.product_run_id
JOIN predictions AS d ON d.prediction_run_id = p.id
JOIN prediction_cloudbase_hours AS h ON h.prediction_id = d.id
WHERE w.reference_at_utc = '2026-11-16T06:00:00Z'
GROUP BY p.id ORDER BY r.target_local_date, p.id;

SELECT p.id, d.id AS prediction_id, s.slug, d.cloudbase_summary_state,
       d.cloudbase_max_at_utc, base.estimated_cloudbase_msl_m,
       base.estimated_cloudbase_model_agl_m, base.estimated_cloudbase_site_agl_m,
       d.conditional_lcl_max_at_utc, lcl.estimated_cloudbase_msl_m AS conditional_lcl_msl_m
FROM predictions AS d
JOIN prediction_runs AS p ON p.id = d.prediction_run_id
JOIN weather_daily_feature_snapshots AS f ON f.id = d.daily_feature_snapshot_id
JOIN weather_sampling_footprints AS w ON w.id = f.point_footprint_id
JOIN sites AS s ON s.id = w.site_id
LEFT JOIN prediction_cloudbase_hours AS base
  ON base.prediction_id = d.id AND base.valid_at_utc = d.cloudbase_max_at_utc
LEFT JOIN prediction_cloudbase_hours AS lcl
  ON lcl.prediction_id = d.id AND lcl.valid_at_utc = d.conditional_lcl_max_at_utc
WHERE p.id = 1 ORDER BY s.slug;

SELECT m.metric_code, m.data_status, m.confidence_level, m.missing_reason_code,
       d.rank, d.xc_stage, d.kind, d.message, d.contribution_logit,
       d.support_successes, d.support_total,
       i.input_key, i.valid_at_utc, i.interval_end_utc, w.field_code, w.field_variant
FROM prediction_metric_details AS m
LEFT JOIN prediction_drivers AS d
  ON d.prediction_id = m.prediction_id AND d.metric_code = m.metric_code
LEFT JOIN prediction_driver_inputs AS i ON i.prediction_driver_id = d.id
LEFT JOIN weather_field_provenance AS w ON w.id = i.weather_field_provenance_id
WHERE m.prediction_id = 1 ORDER BY m.metric_code, d.rank, i.input_ordinal;

PRAGMA foreign_key_check;
```

XC contributions describe P100 and conditional Q200 logits relative to their
training references. The 300+ driver records pooled empirical support.
Cloudbase heights retain model MSL and AGL reference frames and signed site
AGL. The conditional LCL stays distinguishable by its indeterminate hourly
regime. These are informational baseline forecasts with uncalibrated outputs.
