"""Versioned thresholds and transitions shared by publication and preview."""

from dataclasses import dataclass
from decimal import Decimal
from importlib.resources import files
from typing import Annotated, Literal, Self

from pydantic import Field, model_validator

from ..ingestion.atmosphere.contracts import AtmosphericContract

Threshold = Literal[100, 200]
EventType = Literal["activated", "withdrawn", "reactivated", "probability_changed"]
EVENT_TYPES = ("activated", "withdrawn", "reactivated", "probability_changed")
Fraction = Annotated[Decimal, Field(ge=0, le=1, allow_inf_nan=False)]


class Criterion(AtmosphericContract):
    threshold_km: Threshold
    activation: Fraction
    withdrawal: Fraction
    change: Fraction

    @model_validator(mode="after")
    def ordered(self) -> Self:
        if self.withdrawal >= self.activation or self.change == 0:
            raise ValueError("Alert thresholds require withdrawal < activation and change > 0.")
        return self


class Policy(AtmosphericContract):
    policy_version: str = Field(pattern=r"^xc-alert-policy/[1-9][0-9]*$")
    criteria: tuple[Criterion, Criterion]

    @model_validator(mode="after")
    def independent_thresholds(self) -> Self:
        if {criterion.threshold_km for criterion in self.criteria} != {100, 200}:
            raise ValueError("An alert policy must define one 100 km and one 200 km criterion.")
        return self


def load_policy() -> Policy:
    return Policy.model_validate_json(
        files(__package__).joinpath("resources", "alert-policy-v1.json").read_bytes()
    )


@dataclass(frozen=True)
class Signal:
    event_type: EventType
    probability: Decimal


def transition(
    criterion: Criterion, probability: Decimal, previous: Signal | None
) -> Signal | None:
    if previous is None:
        return Signal("activated", probability) if probability >= criterion.activation else None
    if previous.event_type == "withdrawn":
        return Signal("reactivated", probability) if probability >= criterion.activation else None
    if probability < criterion.withdrawal:
        return Signal("withdrawn", probability)
    if abs(probability - previous.probability) >= criterion.change:
        return Signal("probability_changed", probability)
    return None
