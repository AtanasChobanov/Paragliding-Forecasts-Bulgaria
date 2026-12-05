"""Hand-calculated scores and reproducible paired target-date intervals."""

import math
from datetime import date, timedelta

import numpy as np
import pytest

from paragliding_forecasts_ml.predictions.xc_probability import backtest_metrics as bm
from paragliding_forecasts_ml.predictions.xc_probability.backtest_models import (
    EvaluationCase,
    load_evaluation_policy,
)


def case(day="2025-01-01", site=1, horizon=1, y=0, p=0.25, *, excluded=None, missing=None):
    return EvaluationCase(
        site_id=site,
        site_slug=f"site-{site}",
        target_local_date=day,
        horizon_days=horizon,
        label_row_sha256="a" * 64,
        label_evidence={"fixture": True},
        labels=(y, y, y),
        probabilities=(None,) * 3 if excluded or missing else (p,) * 3,
        missing_reasons=(missing,) * 3,
        exclusion_reason=excluded,
        forecast_identity={"fixture": True},
    )


def test_hand_calculated_scores_classification_equal_cutoff_and_empty_bins():
    protocol, _ = load_evaluation_policy()
    rows = (
        case(y=0, p=0),
        case(site=2, y=0, p=0.5),
        case(site=3, y=1, p=0.5),
        case(site=4, y=1, p=1),
    )
    result = bm.evaluate(rows, {f"p{t}": 0.5 for t in (100, 200, 300)}, ("2025-01-01",), protocol)
    cell = result["cells"]["100/D+1"]
    scores = cell["model"]
    assert scores["brier"] == 0.125
    assert scores["log_loss"] == pytest.approx(math.log(2) / 2)
    assert scores["roc_auc"] == 0.875
    assert scores["average_precision"] == pytest.approx(5 / 6)
    d = scores["diagnostics"]["historical"]
    assert d["confusion_counts"] == {"tp": 2, "fp": 1, "tn": 1, "fn": 0}
    assert d["precision"] == 2 / 3 and d["recall"] == 1 and d["f1"] == 0.8
    assert d["accuracy"] == 0.75
    assert cell["delta_brier"] == -0.125
    assert cell["constant"]["diagnostics"]["historical"]["confusion_counts"] == {
        "tp": 2,
        "fp": 2,
        "tn": 0,
        "fn": 0,
    }
    assert sum(b["row_count"] for b in scores["calibration"]) == 4
    empty = scores["calibration"][1]
    assert empty["row_count"] == 0 and empty["mean_probability"] is None
    assert result["primary"]["undefined_reason"] == "incomplete_primary_components"


@pytest.mark.parametrize("threshold", [100, 200, 300])
def test_every_calibration_boundary_is_left_closed_including_zero_and_one(threshold):
    protocol, _ = load_evaluation_policy()
    edges = protocol.calibration_edges[str(threshold)]
    rows = [case(site=i + 1, p=p) for i, p in enumerate(edges)]
    bins = bm.calibration(rows, 0, np.array(edges), np.ones(len(edges)), edges)
    assert [b["row_count"] for b in bins] == [1] * (len(edges) - 2) + [2]
    assert bins[-1]["upper_inclusive"] is True
    assert bins[-1]["mean_probability"] == (edges[-2] + 1) / 2


def test_undefined_metrics_are_explicit_and_log_clipping_does_not_change_brier():
    protocol, _ = load_evaluation_policy()
    result = bm.evaluate(
        (case(p=0),), {f"p{t}": 0.25 for t in (100, 200, 300)}, ("2025-01-01",), protocol
    )
    scores = result["cells"]["100/D+1"]["model"]
    assert scores["brier"] == 0 and scores["log_loss"] > 0
    assert (
        scores["roc_auc"] is None and scores["roc_auc_undefined_reason"] == "single_outcome_class"
    )
    assert scores["average_precision_undefined_reason"] == "no_positive_outcomes"
    d = scores["diagnostics"]["reference_50"]
    assert d["precision_undefined_reason"] == "no_predicted_positives"
    assert d["recall_undefined_reason"] == "no_positive_outcomes"
    assert d["f1_undefined_reason"] == "no_positive_outcomes_or_predictions"


def test_coverage_accounts_for_every_cell_and_keeps_fixed_pooled_weights():
    protocol, _ = load_evaluation_policy()
    rows = tuple(case(horizon=h, p=0.5, y=1) for h in (1, 2)) + (
        case(horizon=3, missing="required_inputs_missing"),
        case(site=2, horizon=1, excluded="late_source"),
    )
    result = bm.evaluate(rows, {f"p{t}": 0.25 for t in (100, 200, 300)}, ("2025-01-01",), protocol)
    cell = result["cells"]["100/pooled"]
    cov = cell["coverage"]
    assert [
        cov[k]["row_count"] for k in ("expected", "excluded", "prediction_missing", "scored")
    ] == [4, 1, 1, 2]
    assert cell["row_weight"] == 1 / 3
    assert cell["model"]["diagnostics"]["historical"]["weighted_confusion_counts"]["tp"] == 2 / 3
    assert result["cells"]["100/D+3"]["model"] is None
    assert result["cells"]["100/D+3"]["scores_undefined_reason"] == "no_scored_examples"
    assert result["sites"]["1"]["thresholds"]["100"]["scored"]["site_day_count"] == 1


def test_date_draws_use_pcg64_keep_all_sites_and_horizons_and_repeat_multiplicity():
    protocol, _ = load_evaluation_policy()
    dates = ("2025-01-01", "2025-01-02", "2025-01-03")
    counts = bm.date_multiplicities(dates, protocol)
    rng = np.random.Generator(np.random.PCG64(20261204))
    draws = rng.integers(0, 3, size=(2000, 3), dtype=np.int64)
    assert np.array_equal(counts, np.array([np.bincount(d, minlength=3) for d in draws]))
    assert np.array_equal(counts, bm.date_multiplicities(dates, protocol))
    assert np.all(counts.sum(axis=1) == 3) and counts.max() == 3
    rows = tuple(
        case(day=d, site=s, horizon=h, y=int(i == 1), p=0.2 * (i + 1))
        for i, d in enumerate(dates)
        for s in (1, 2)
        for h in (1, 2, 3)
    )
    values, zero = bm.bootstrap_cell(rows, 0, 0.25, 1 / 3, dates, counts)
    manual = []
    for draw in draws:
        repeated = [r for d in draw for r in rows if r.target_local_date == dates[d]]
        manual.append(
            np.mean([(r.probabilities[0] - r.labels[0]) ** 2 for r in repeated])
            - np.mean([(0.25 - r.labels[0]) ** 2 for r in repeated])
        )
    assert values == pytest.approx(manual)
    assert zero == sum(1 not in d for d in draws)
    ci = bm.interval(values, scored_dates=3, protocol=protocol)
    assert [ci["lower"], ci["upper"]] == pytest.approx(
        np.quantile(manual, [0.025, 0.975], method="linear")
    )


def test_equal_comparator_has_zero_paired_delta_and_shared_primary_intervals():
    protocol, _ = load_evaluation_policy()
    dates = ("2025-01-01", "2025-01-02")
    rows = tuple(
        case(day=d, horizon=h, y=int(i == 1), p=0.25)
        for i, d in enumerate(dates)
        for h in (1, 2, 3)
    )
    result = bm.evaluate(rows, {f"p{t}": 0.25 for t in (100, 200, 300)}, dates, protocol)
    assert result["primary"]["delta_brier"] == 0
    assert result["primary"]["delta_brier_ci95"]["lower"] == 0
    assert all(c["delta_brier_ci95"]["upper"] == 0 for c in result["cells"].values())
    assert result["cells"]["300/pooled"]["delta_brier_ci95"]["zero_positive_replicates"] > 0


def test_sparse_scored_dates_can_make_too_many_empty_bootstrap_replicates():
    protocol, _ = load_evaluation_policy()
    dates = tuple(str(date(2024, 10, 1) + timedelta(days=i)) for i in range(100))
    rows = (case(day=dates[0]), case(day=dates[1]))
    counts = bm.date_multiplicities(dates, protocol)
    values, _ = bm.bootstrap_cell(rows, 0, 0.25, 1, dates, counts)
    ci = bm.interval(values, scored_dates=2, protocol=protocol)
    assert ci["undefined_reason"] == "insufficient_valid_bootstrap_replicates"
    assert ci["lower"] is None and ci["invalid_replicates"] > 100
    assert (
        bm.interval(values, scored_dates=1, protocol=protocol)["undefined_reason"]
        == "insufficient_target_dates"
    )


def test_missing_only_300_does_not_remove_other_threshold_scores_or_primary():
    protocol, _ = load_evaluation_policy()
    dates = ("2025-01-01", "2025-01-02")
    rows = tuple(
        case(day=d, horizon=h, y=i).model_copy(
            update={
                "probabilities": (0.25, 0.1, None),
                "missing_reasons": (None, None, "insufficient_300_support"),
            }
        )
        for i, d in enumerate(dates)
        for h in (1, 2, 3)
    )
    result = bm.evaluate(rows, {"p100": 0.25, "p200": 0.1, "p300": None}, dates, protocol)
    assert result["primary"]["model"] is not None
    rare = result["cells"]["300/pooled"]
    assert rare["model"] is rare["constant"] is None
    assert rare["scores_undefined_reason"] == "no_scored_examples"
    assert rare["coverage"]["prediction_missing"]["row_count"] == 6
    assert rare["coverage"]["scored"]["row_count"] == 0


def test_reference_50_has_no_positive_300_predictions_at_frozen_conversion_bound():
    labels = np.asarray([0, 1, 1])
    values = np.asarray([0, 0.01, 3 / 42])
    scores = bm.diagnostics(labels, values, np.ones(3), 0.5)
    assert scores["confusion_counts"] == {"tp": 0, "fp": 0, "tn": 1, "fn": 2}
    assert scores["precision_undefined_reason"] == "no_predicted_positives"


@pytest.mark.parametrize(
    "value,expected",
    [
        (-0.1, "lower_model_brier"),
        (0.1, "higher_model_brier"),
        (0, "same_measured_brier"),
    ],
)
def test_interval_interpretation_follows_predeclared_direction(value, expected):
    protocol, _ = load_evaluation_policy()
    ci = bm.interval(np.full(2000, value), scored_dates=2, protocol=protocol)
    assert ci["interpretation"] == expected
    ci = bm.interval(np.linspace(-0.2, 0.2, 2000), scored_dates=2, protocol=protocol)
    assert ci["interpretation"] == "inconclusive_direction"
