"""The independent-season protocol cannot silently become a tuning interface."""

import json

import pytest

from paragliding_forecasts_ml.predictions.xc_probability.backtest_models import (
    EvaluationCase,
    EvaluationPolicy,
    load_evaluation_policy,
)


def test_packaged_protocol_pins_the_untouched_season_and_numerical_rules():
    policy, content = load_evaluation_policy()
    assert EvaluationPolicy.model_validate_json(content) == policy
    assert policy.source_season == 2025
    assert policy.bootstrap_replicates == 2000
    assert policy.bootstrap_min_valid == 1900
    assert policy.bootstrap_seed == 20261204
    assert policy.dataset_id != policy.development_dataset_id
    assert len(policy.source_audit_id) == 64


@pytest.mark.parametrize(
    "key,value",
    [
        ("source_season", 2024),
        ("bootstrap_seed", 1),
        ("bootstrap_replicates", 100),
        ("log_clip", 0.001),
        ("bootstrap_quantile_method", "nearest"),
        ("calibration_edges", {"100": [0, 1]}),
        ("unexpected_tuning_flag", True),
    ],
)
def test_protocol_rejects_unsupported_rules(key, value):
    _, content = load_evaluation_policy()
    data = json.loads(content)
    data[key] = value
    with pytest.raises(ValueError):
        EvaluationPolicy.model_validate(data)


def test_case_requires_nested_labels_and_explicit_missing_reasons():
    data = {
        "site_id": 1,
        "site_slug": "fixture",
        "target_local_date": "2025-01-01",
        "horizon_days": 1,
        "label_row_sha256": "a" * 64,
        "label_evidence": {"fixture": True},
        "labels": (1, 0, 0),
        "probabilities": (None, None, None),
        "missing_reasons": ("missing",) * 3,
        "forecast_identity": {"fixture": True},
    }
    assert EvaluationCase(**data).source_season == 2025
    with pytest.raises(ValueError):
        EvaluationCase(**{**data, "labels": (0, 1, 0)})
    with pytest.raises(ValueError):
        EvaluationCase(**{**data, "missing_reasons": (None,) * 3})
