"""Frozen independent-season evaluation contracts, separate from training policy."""

from __future__ import annotations

from importlib.resources import files
from typing import Literal

from pydantic import Field, JsonValue, model_validator

from ...ingestion.atmosphere.contracts import AtmosphericContract
from .models import Probability, Sha256


class EvaluationPolicy(AtmosphericContract):
    schema_version: Literal["xc-probability-backtest-policy/1"]
    dataset_id: Sha256
    model_id: Sha256
    study_id: Sha256
    development_dataset_id: Sha256
    cohort_plan_id: Sha256
    source_audit_id: Sha256
    source_season: Literal[2025]
    horizons: tuple[Literal[1], Literal[2], Literal[3]]
    thresholds: tuple[Literal[100], Literal[200], Literal[300]]
    cutoff_rule: Literal["development_constant_and_0.5; p>=cutoff"]
    pooled_row_weight: Literal["1/3; no missing-weight redistribution"]
    primary_rule: Literal["equal mean of six 100/200 horizon Brier cells"]
    log_clip: Literal[1e-15]
    bootstrap_replicates: Literal[2000]
    bootstrap_seed: Literal[20261204]
    bootstrap_generator: Literal["PCG64"]
    bootstrap_unit: Literal["all expected target dates, shared paired draws"]
    bootstrap_min_valid: Literal[1900]
    bootstrap_quantiles: tuple[Literal[0.025], Literal[0.975]]
    bootstrap_quantile_method: Literal["linear"]
    calibration_edges: dict[str, tuple[Probability, ...]]
    report_rule: Literal["top 5 FP descending p, FN ascending p; date/site/horizon/run ties"]

    @model_validator(mode="after")
    def fixed_edges(self) -> EvaluationPolicy:
        common = (0, 0.05, 0.1, 0.2, 0.4, 0.6, 0.8, 1)
        rare = (0, 0.001, 0.0025, 0.005, 0.01, 0.02, 0.04, 0.08, 1)
        if self.calibration_edges != {"100": common, "200": common, "300": rare}:
            raise ValueError("Unsupported frozen backtest calibration edges.")
        return self


def load_evaluation_policy() -> tuple[EvaluationPolicy, bytes]:
    content = files(__package__).joinpath("resources", "xc-backtest-policy-v1.json").read_bytes()
    return EvaluationPolicy.model_validate_json(content), content


class EvaluationCase(AtmosphericContract):
    """An expected cohort cell. Labels never enter ForecastInput or inference."""

    site_id: int = Field(gt=0)
    site_slug: str = Field(min_length=1)
    target_local_date: str
    horizon_days: Literal[1, 2, 3]
    source_season: Literal[2025] = 2025
    label_row_sha256: Sha256
    label_evidence: dict[str, JsonValue]
    labels: tuple[Literal[0, 1], Literal[0, 1], Literal[0, 1]]
    exclusion_reason: str | None = None
    probabilities: tuple[Probability | None, Probability | None, Probability | None]
    missing_reasons: tuple[str | None, str | None, str | None]
    input_sha256: Sha256 | None = None
    run_key: str | None = None
    forecast_identity: dict[str, JsonValue]

    @model_validator(mode="after")
    def outcomes_and_availability(self) -> EvaluationCase:
        if not self.labels[2] <= self.labels[1] <= self.labels[0]:
            raise ValueError("Backtest outcomes must be nested.")
        for value, reason in zip(self.probabilities, self.missing_reasons, strict=True):
            if self.exclusion_reason is not None:
                if value is not None or reason is not None:
                    raise ValueError("Excluded cells cannot be scored or prediction-missing.")
            elif (value is None) != (reason is not None):
                raise ValueError("Missing predictions require an explicit reason.")
        return self
