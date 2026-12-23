# Known limitations and safety

## Flight planning

Use the dashboard to shortlist cross-country (XC) days for further checks
at the seven covered Bulgarian sites. The dashboard provides planning support.
It is not an aviation weather service or a guarantee of safe or flyable
conditions. Pilots remain responsible for their decisions. Check official
aviation weather, current conditions at the launch and along the route,
airspace and site rules, and your own limits before flying.
[BHPA pilot training guide](https://www.bhpa.co.uk/pdf/BHPA_EP_Training_Guide.pdf#page=15).

The GFS inputs use a 0.25° grid. Local terrain, launch gusts, turbulence
and individual storms can be missed. The daily cloudbase value is a maximum
within the Sofia flying window. A conditional LCL describes a potential
condensation level under the model assumptions. Low overdevelopment risk
describes the scope of the model's screening rules. Use the hourly breakdown
and metric notes to see the evidence behind the daily values.
[NOAA GFS dataset](https://registry.opendata.aws/noaa-gfs-bdp-pds/).

## Sparse flight records and confidence

The XC models learn from audited recorded flights. Which days pilots choose to
fly, where they launch, and which flights they upload all affect the evidence.
A date without a recorded flight can remain unknown. A known negative requires
activity and sufficient audit coverage, and the backtest covers the sampled
site-days with usable labels. The resulting probabilities are estimates for XC
planning. Pilot performance and unobserved days fall outside what that evaluation
establishes.

The independent 2025 source season covered 242 site-days on 131 target dates.
The same site-day appears at three horizons, giving 726 forecast rows. There
were 80, 23 and 5 positive site-days for 100+, 200+ and 300+ km respectively.
The five 300+ outcomes occurred on four dates. The 300+ estimate uses the
200+ model probability multiplied by a pooled conversion rate from training.
The evidence supports limited comparison on the sampled cohort, with
inconclusive improvement at 300+ and too little support for site-specific
performance claims. [Independent backtest](T-026-backtest-verification.md#evaluation-population-and-coverage).

Published estimates carry `baseline` status and current scored metrics use low
confidence. XC probabilities are uncalibrated. The confidence label describes
the evidence and method behind an individual metric. A card's percentage is
the model's estimated chance at that distance threshold. Cloudbase and
overdevelopment are also uncalibrated baselines. Check the metric details for
missing inputs and reasons. A missing metric has no numeric value. The separate
`mock` mode displays synthetic examples.

## Historical forecasts and daily availability

Evaluation uses the forecast that could have been available for each decision.
The historical join requires the issue-date GFS 06Z cycle for D+1 through D+3.
Each horizon needs the eleven hourly inputs for 10:00–20:00 Sofia, with the
required GRIB files and indexes verifiably ready by 16:00 Sofia on the issue
date. Missing or late archive evidence excludes that example. Later cycles,
observations and ERA5 reanalysis describe different information sets. ERA5
collection is deferred and IGRA soundings are a separate observation workflow.
[Weather acquisition and join](../services/ml/README.md#build-the-xc-dataset-and-model).

A daily publication can be partial, late or absent. The dashboard may show an
earlier eligible forecast for the same target date. Check its source cycle and
publication time. Watchlist events reflect estimated XC thresholds and changes
in published probabilities. Delivery by 20:00 Sofia is a target that depends on
input availability and processing. The timing rehearsal covers selected issues
on the test machine. [Alert timing verification](T-029-alert-timing-verification.md#results).

## Source permissions before release

`gfs-usage-policy.json`, `era5-usage-policy.json` and
`xccontest-import-policy.json` are supplied separately from the GitHub
repository. They are demonstration configurations with placeholder permission
records. The development workflows used this configuration to exercise
historical weather backfills, XCContest ingestion, model training and the
local demo. The files are not provider grants and do not establish rights for
production, public launch or commercial sale. The pipeline reads their fields
as configuration and records those assertions with the run.

Before public or commercial release, the project owner must check each
source's current terms for the exact dataset, access method and intended use.
Review automated collection and volume, storage and retention, training and
reuse of models trained on existing records, use in operational XC forecasts,
and display or redistribution of raw data and derived results on the site.
Record the applicable terms and attribution. Where the intended use requires
provider approval, obtain and retain it before using the affected data or
models in the release. Replace the demo policy records with references to the
verified terms or grants.

- **XCContest.** The project has no documented provider grant for production
  collection or commercial reuse. Confirm the intended access and reuse with
  XCContest. [XCContest contact information](https://www.xcontest.org/world/en/faq/).
- **NOAA GFS.** The AWS listing for the project's NODD dataset states open
  reuse and gives guidance on attribution, modified data and endorsement.
  Record the terms for the actual feed used. [NOAA GFS dataset terms](https://registry.opendata.aws/noaa-gfs-bdp-pds/).
- **Copernicus ERA5.** Check the CDS access terms and the licence assigned to
  the exact ERA5 dataset if it is added. Document its attribution and any
  conditions for derived outputs. [CDS terms](https://cds.climate.copernicus.eu/licences/terms-of-use-cds).
  [ERA5 catalogue](https://cds.climate.copernicus.eu/datasets/reanalysis-era5-complete).
