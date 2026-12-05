"""Frozen holdout scores, coverage and shared paired whole-date bootstrap."""

from __future__ import annotations

import math
from collections import Counter
from itertools import pairwise

import numpy as np

from .backtest_models import EvaluationCase, EvaluationPolicy
from .metrics import probability_scores


def classification(probability: float, label: int, cutoff: float) -> str:
    return ("tp" if label else "fp") if probability >= cutoff else ("fn" if label else "tn")


def diagnostics(labels, values, weights, cutoff: float) -> dict:
    classes = [
        classification(float(p), int(y), cutoff) for p, y in zip(values, labels, strict=True)
    ]
    raw = {key: classes.count(key) for key in ("tp", "fp", "tn", "fn")}
    weighted = {
        key: math.fsum(w for w, c in zip(weights, classes, strict=True) if c == key) for key in raw
    }
    tp, fp, tn, fn = (weighted[k] for k in ("tp", "fp", "tn", "fn"))
    return {
        "cutoff": cutoff,
        "confusion_counts": raw,
        "weighted_confusion_counts": weighted,
        "precision": tp / (tp + fp) if tp + fp else None,
        "precision_undefined_reason": None if tp + fp else "no_predicted_positives",
        "recall": tp / (tp + fn) if tp + fn else None,
        "recall_undefined_reason": None if tp + fn else "no_positive_outcomes",
        "f1": 2 * tp / (2 * tp + fp + fn) if 2 * tp + fp + fn else None,
        "f1_undefined_reason": None if 2 * tp + fp + fn else "no_positive_outcomes_or_predictions",
        "accuracy": (tp + tn) / math.fsum(weights),
    }


def support(rows, index: int) -> dict:
    unique = {(r.site_id, r.target_local_date): r for r in rows}
    positive = [r for r in unique.values() if r.labels[index]]
    return {
        "row_count": len(rows),
        "site_day_count": len(unique),
        "target_date_count": len({r.target_local_date for r in rows}),
        "positive_row_count": sum(r.labels[index] for r in rows),
        "positive_site_day_count": len(positive),
        "positive_target_date_count": len({r.target_local_date for r in positive}),
    }


def calibration(rows, index, values, weights, edges) -> list[dict]:
    bins = np.searchsorted(np.asarray(edges[1:-1]), values, side="right")
    result = []
    labels = np.asarray([r.labels[index] for r in rows])
    for i, (low, high) in enumerate(pairwise(edges)):
        mask = bins == i
        members = [r for r, keep in zip(rows, mask, strict=True) if keep]
        result.append(
            {
                "lower": low,
                "upper": high,
                "upper_inclusive": i == len(edges) - 2,
                **support(members, index),
                "weight_sum": math.fsum(weights[mask]),
                "mean_probability": float(np.average(values[mask], weights=weights[mask]))
                if mask.any()
                else None,
                "observed_frequency": float(np.average(labels[mask], weights=weights[mask]))
                if mask.any()
                else None,
            }
        )
    return result


def interval(
    values: np.ndarray,
    *,
    scored_dates: int,
    protocol: EvaluationPolicy,
    zero_positive: int | None = None,
) -> dict:
    valid = np.isfinite(values)
    reason = (
        "insufficient_target_dates"
        if scored_dates < 2
        else (
            "insufficient_valid_bootstrap_replicates"
            if int(valid.sum()) < protocol.bootstrap_min_valid
            else None
        )
    )
    bounds = (
        np.quantile(values[valid], protocol.bootstrap_quantiles, method="linear")
        if reason is None
        else (None, None)
    )
    return {
        "lower": float(bounds[0]) if reason is None else None,
        "upper": float(bounds[1]) if reason is None else None,
        "interpretation": None
        if reason
        else (
            "same_measured_brier"
            if bounds[0] == bounds[1] == 0
            else (
                "lower_model_brier"
                if bounds[1] < 0
                else ("higher_model_brier" if bounds[0] > 0 else "inconclusive_direction")
            )
        ),
        "undefined_reason": reason,
        "valid_replicates": int(valid.sum()),
        "invalid_replicates": int((~valid).sum()),
        "zero_positive_replicates": zero_positive,
    }


def date_multiplicities(dates: tuple[str, ...], protocol: EvaluationPolicy) -> np.ndarray:
    if not dates or dates != tuple(sorted(set(dates))):
        raise ValueError("Bootstrap dates must be nonempty, unique and sorted.")
    rng = np.random.Generator(np.random.PCG64(protocol.bootstrap_seed))
    draws = rng.integers(
        0, len(dates), size=(protocol.bootstrap_replicates, len(dates)), dtype=np.int64
    )
    counts = np.zeros_like(draws)
    np.add.at(counts, (np.arange(protocol.bootstrap_replicates)[:, None], draws), 1)
    return counts


def bootstrap_cell(rows, index, constant, weight, dates, multiplicities):
    """All rows on one target date share the exact same draw multiplicity."""
    by_date = {d: i for i, d in enumerate(dates)}
    totals = np.zeros((len(dates), 4), dtype=np.float64)
    for r in rows:
        y, p = r.labels[index], r.probabilities[index]
        totals[by_date[r.target_local_date]] += [
            weight,
            weight * (p - y) ** 2,
            weight * (constant - y) ** 2,
            y,
        ]
    sampled = multiplicities @ totals
    values = np.full(len(multiplicities), np.nan)
    valid = sampled[:, 0] > 0
    values[valid] = sampled[valid, 1] / sampled[valid, 0] - sampled[valid, 2] / sampled[valid, 0]
    return values, int(np.sum(valid & (sampled[:, 3] == 0)))


def evaluate(
    cases: tuple[EvaluationCase, ...],
    rates: dict,
    dates: tuple[str, ...],
    protocol: EvaluationPolicy,
) -> dict:
    if not cases or tuple(sorted({r.target_local_date for r in cases})) != dates:
        raise ValueError("Metrics require all expected cases and target dates.")
    keys = [(r.site_id, r.target_local_date, r.horizon_days) for r in cases]
    if len(set(keys)) != len(keys):
        raise ValueError("Metrics cannot score duplicated expected cells.")
    multiplicities = date_multiplicities(dates, protocol)
    cells, replicates = {}, {}
    primary_keys = [f"{t}/D+{h}" for t in (100, 200) for h in protocol.horizons]
    for index, threshold in enumerate(protocol.thresholds):
        constant = rates[f"p{threshold}"]
        for horizon in (*protocol.horizons, None):
            key = f"{threshold}/D+{horizon}" if horizon else f"{threshold}/pooled"
            rows = [r for r in cases if horizon is None or r.horizon_days == horizon]
            excluded = [r for r in rows if r.exclusion_reason is not None]
            missing = [
                r for r in rows if r.exclusion_reason is None and r.probabilities[index] is None
            ]
            scored = [
                r for r in rows if r.exclusion_reason is None and r.probabilities[index] is not None
            ]
            if constant is None and scored:
                raise ValueError("Available predictions require an available frozen comparator.")
            weight = 1 if horizon else 1 / 3
            cell = {
                "threshold_km": threshold,
                "horizon_days": horizon,
                "row_weight": weight,
                "coverage": {
                    "expected": support(rows, index),
                    "excluded": support(excluded, index),
                    "prediction_missing": support(missing, index),
                    "scored": support(scored, index),
                    "excluded_reasons": dict(
                        sorted(Counter(r.exclusion_reason for r in excluded).items())
                    ),
                    "missing_reasons": dict(
                        sorted(Counter(r.missing_reasons[index] for r in missing).items())
                    ),
                },
                "model": None,
                "constant": None,
                "delta_brier": None,
                "scores_undefined_reason": "no_scored_examples" if not scored else None,
            }
            if scored:
                labels = np.asarray([r.labels[index] for r in scored], dtype=np.int64)
                weights = np.full(len(scored), weight, dtype=np.float64)
                for name, values in (
                    ("model", np.asarray([r.probabilities[index] for r in scored])),
                    ("constant", np.full(len(scored), constant)),
                ):
                    cell[name] = {
                        **probability_scores(labels, values, weights),
                        "diagnostics": {
                            "historical": diagnostics(labels, values, weights, constant),
                            "reference_50": diagnostics(labels, values, weights, 0.5),
                        },
                        "calibration": calibration(
                            scored,
                            index,
                            values,
                            weights,
                            protocol.calibration_edges[str(threshold)],
                        ),
                    }
                cell["delta_brier"] = cell["model"]["brier"] - cell["constant"]["brier"]
            draws, zero_positive = bootstrap_cell(
                scored, index, constant, weight, dates, multiplicities
            )
            replicates[key] = draws
            cell["delta_brier_ci95"] = interval(
                draws,
                scored_dates=len({r.target_local_date for r in scored}),
                protocol=protocol,
                zero_positive=zero_positive if threshold == 300 else None,
            )
            cells[key] = cell
    complete = all(cells[k]["delta_brier"] is not None for k in primary_keys)
    macro = {
        name: math.fsum(cells[k][name]["brier"] for k in primary_keys) / 6 if complete else None
        for name in ("model", "constant")
    }
    macro.update(
        delta_brier=macro["model"] - macro["constant"] if complete else None,
        undefined_reason=None if complete else "incomplete_primary_components",
        components=primary_keys,
    )
    macro_draws = np.mean(np.stack([replicates[k] for k in primary_keys]), axis=0)
    macro["delta_brier_ci95"] = interval(
        macro_draws,
        scored_dates=min(cells[k]["coverage"]["scored"]["target_date_count"] for k in primary_keys),
        protocol=protocol,
    )
    sites = {
        str(site): {
            "site_slug": next(r.site_slug for r in cases if r.site_id == site),
            "thresholds": {
                str(t): {
                    state: support([r for r in cases if r.site_id == site and predicate(r, i)], i)
                    for state, predicate in (
                        ("expected", lambda r, i: True),
                        ("excluded", lambda r, i: r.exclusion_reason is not None),
                        (
                            "prediction_missing",
                            lambda r, i: r.exclusion_reason is None and r.probabilities[i] is None,
                        ),
                        (
                            "scored",
                            lambda r, i: (
                                r.exclusion_reason is None and r.probabilities[i] is not None
                            ),
                        ),
                    )
                }
                for i, t in enumerate(protocol.thresholds)
            },
        }
        for site in sorted({r.site_id for r in cases})
    }
    return {
        "schema_version": "xc-probability-backtest-metrics/1",
        "primary": macro,
        "cells": cells,
        "sites": sites,
        "bootstrap": {
            "replicates": protocol.bootstrap_replicates,
            "seed": protocol.bootstrap_seed,
            "generator": "PCG64",
            "target_date_count": len(dates),
            "unit": protocol.bootstrap_unit,
            "interval": "individual approximate 95%; linear percentiles",
        },
    }
