import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  cloudbaseHourSchema,
  forecastDetailInputsSchema,
  forecastDriverSchema,
  forecastExplanationSchema,
  forecastInputRowSchema,
  forecastResponseSchema,
  sofiaFlyingHours,
  xcInputInventory,
} from "../src/index.js";
import { createForecast, requirePublishedValue } from "./forecast-fixture.js";

describe("published detail contract", () => {
  it("matches all 67 ML policy fields, owners, units, statistics and order", () => {
    const policy = JSON.parse(
      readFileSync(
        new URL(
          "../../../services/ml/src/paragliding_forecasts_ml/predictions/xc_probability/resources/xc-probability-policy-v1.json",
          import.meta.url,
        ),
        "utf8",
      ),
    ) as { required_features: Record<string, unknown>[] };
    expect(xcInputInventory).toHaveLength(67);
    expect(
      xcInputInventory.map((s) => [
        s.key,
        s.column,
        s.scope,
        s.unit,
        s.fieldCode,
        s.variant,
        s.statistic,
      ]),
    ).toEqual(
      policy.required_features.map((s) => [
        s.feature_id,
        s.feature_key,
        s.scope,
        s.canonical_unit,
        s.field_code,
        s.variant ?? "canonical",
        s.statistic,
      ]),
    );
  });
  it.each(["2026-03-29", "2026-10-25", "2026-07-18", "2026-11-18"])(
    "uses the correct actual Sofia hours on %s",
    (date) => {
      const forecast = createForecast(date);
      expect(forecastResponseSchema.safeParse(forecast).success).toBe(true);
      const clock = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Sofia",
        hour: "2-digit",
        hourCycle: "h23",
      });
      expect(sofiaFlyingHours(date).map((at) => clock.format(new Date(at)))).toEqual(
        Array.from({ length: 11 }, (_, i) => String(i + 10)),
      );
      requirePublishedValue(forecast.cloudbaseHours[1]).validAtUtc = requirePublishedValue(
        forecast.cloudbaseHours[0],
      ).validAtUtc;
      expect(forecastResponseSchema.safeParse(forecast).success).toBe(false);
    },
  );
  it.each(["blue", "other_cloud", "indeterminate", "missing"] as const)(
    "accepts %s without fabricated heights",
    (regime) => {
      const f = createForecast();
      f.cloudbaseHours = f.cloudbaseHours.map((h) => ({
        ...h,
        regime,
        heightMslM: null,
        heightModelAglM: null,
        heightSiteAglM: null,
        confidenceLevel: regime === "missing" ? null : "low",
      }));
      f.outputs.cloudbase =
        regime === "missing"
          ? {
              kind: regime,
              dataStatus: "missing",
              confidence: null,
              missingReason: "Missing profile",
            }
          : { kind: regime, dataStatus: "baseline", confidence: { level: "low" } };
      f.explanations[4] = {
        metricCode: "cloudbase",
        dataStatus: f.outputs.cloudbase.dataStatus,
        confidenceLevel: regime === "missing" ? null : "low",
        ...(regime === "missing" ? { missingReason: "Missing profile" } : {}),
        drivers: [],
      };
      expect(forecastResponseSchema.safeParse(f).success).toBe(true);
      expect(
        cloudbaseHourSchema.safeParse({ ...f.cloudbaseHours[0], heightMslM: 2000 }).success,
      ).toBe(false);
    },
  );
  it("keeps estimated maxima ahead of higher conditional hours, and rejects a foreign maximum", () => {
    const f = createForecast();
    f.cloudbaseHours[1] = {
      ...requirePublishedValue(f.cloudbaseHours[1]),
      regime: "indeterminate",
      heightMslM: 3000,
    };
    expect(forecastResponseSchema.safeParse(f).success).toBe(true);
    f.outputs.cloudbase = {
      kind: "conditional_lcl",
      valueMslM: 3000,
      dataStatus: "mock",
      confidence: { level: "low" },
    };
    expect(forecastResponseSchema.safeParse(f).success).toBe(false);
  });
  it("allows conditional-only LCL and signed site AGL but requires confidence and complete height triples", () => {
    const f = createForecast();
    f.cloudbaseHours = f.cloudbaseHours.map((h) => ({ ...h, regime: "indeterminate" }));
    f.outputs.cloudbase = {
      kind: "conditional_lcl",
      valueMslM: 2200,
      dataStatus: "mock",
      confidence: { level: "low" },
    };
    expect(forecastResponseSchema.safeParse(f).success).toBe(true);
    expect(
      cloudbaseHourSchema.safeParse({ ...f.cloudbaseHours[0], confidenceLevel: null }).success,
    ).toBe(false);
    expect(
      cloudbaseHourSchema.safeParse({ ...f.cloudbaseHours[0], heightModelAglM: null }).success,
    ).toBe(false);
    expect(
      cloudbaseHourSchema.safeParse({
        ...f.cloudbaseHours[0],
        reasonCode: "potential_base_outside_profile",
      }).success,
    ).toBe(false);
    expect(
      cloudbaseHourSchema.safeParse({
        ...f.cloudbaseHours[0],
        reasonCode: "potential_base_outside_profile",
        heightMslM: null,
        heightModelAglM: null,
        heightSiteAglM: null,
      }).success,
    ).toBe(true);
  });
});

describe("forecast evidence consistency", () => {
  const hour = "2026-07-18T07:00:00Z";
  const nextHour = "2026-07-18T08:00:00Z";
  const field = requirePublishedValue(createForecast().forecastInputs.xcFeatures[0]);
  const driver = { code: "test", message: "Synthetic evidence", rank: 1, inputs: [] };

  it("checks input missingness and both bounds of an accumulation interval", () => {
    const missing = {
      ...field,
      dataStatus: "missing",
      value: null,
      missingReason: "No GRIB field",
    };
    expect(forecastInputRowSchema.safeParse(missing).success).toBe(true);
    expect(
      forecastInputRowSchema.safeParse({ ...field, intervalStartUtc: hour, intervalEndUtc: hour })
        .success,
    ).toBe(true);
    for (const patch of [
      { value: null },
      { dataStatus: "missing" },
      { value: null, dataStatus: "missing" },
    ]) {
      expect(forecastInputRowSchema.safeParse({ ...field, ...patch })).toMatchObject({
        success: false,
        error: { issues: [{ message: "Input value, status and missing reason disagree." }] },
      });
    }
    for (const patch of [
      { intervalStartUtc: hour },
      { intervalEndUtc: hour },
      { intervalStartUtc: nextHour, intervalEndUtc: hour },
    ]) {
      expect(forecastInputRowSchema.safeParse({ ...field, ...patch })).toMatchObject({
        success: false,
        error: { issues: [{ message: "Invalid input interval." }] },
      });
    }
  });

  it("rejects changed feature order, units, scope, statistic and layer bounds", () => {
    const { forecastInputs } = createForecast();
    const layerIndex = forecastInputs.xcFeatures.findIndex(
      (feature) => feature.layerTopAglM !== undefined,
    );
    expect(layerIndex).toBeGreaterThanOrEqual(0);
    for (const [index, patch] of [
      [0, { key: "unknown" }],
      [0, { unit: "unknown" }],
      [0, { scope: "unknown" }],
      [0, { statistic: "unknown" }],
      [layerIndex, { layerBaseAglM: -1 }],
      [layerIndex, { layerTopAglM: -1 }],
    ] as const) {
      const rows = forecastInputs.xcFeatures.map((row, i) =>
        index === i ? { ...row, ...patch } : row,
      );
      expect(
        forecastDetailInputsSchema.safeParse({ ...forecastInputs, xcFeatures: rows }),
      ).toMatchObject({
        success: false,
        error: { issues: [{ path: ["xcFeatures", index] }] },
      });
    }
  });

  it("resolves driver input evidence to a field or an unavailable reason with a valid locator", () => {
    const located = {
      inputKey: field.key,
      field: { ...field, provenanceId: 2 },
      provenanceId: 2,
      validAtUtc: hour,
      intervalEndUtc: nextHour,
    };
    const missing = { inputKey: field.key, unavailableReason: "No matching feature" };
    const cause = { ...driver, kind: "cloudbase_reason" };
    expect(forecastDriverSchema.safeParse({ ...cause, inputs: [located, missing] }).success).toBe(
      true,
    );
    for (const invalid of [
      { inputKey: field.key },
      { ...located, unavailableReason: missing.unavailableReason },
      { ...located, provenanceId: 3 },
      { ...missing, provenanceId: 3 },
      { ...located, validAtUtc: undefined },
      { ...located, intervalEndUtc: hour },
    ]) {
      expect(forecastDriverSchema.safeParse({ ...cause, inputs: [invalid] })).toMatchObject({
        success: false,
        error: { issues: [{ path: ["inputs", 0] }] },
      });
    }
  });

  const contribution = {
    ...driver,
    kind: "xc_contribution",
    xcStage: "p100",
    direction: "lowers",
    contributionLogit: -0.5,
  };
  const pooled = { ...driver, kind: "pooled_conversion", supportSuccesses: 0, supportTotal: 7 };
  const score = { ...driver, kind: "od_score_component", scorePoints: 25 };

  it("requires the evidence appropriate to each driver kind", () => {
    for (const valid of [contribution, pooled, score, { ...driver, kind: "od_override" }]) {
      expect(forecastDriverSchema.parse(valid)).toEqual(valid);
    }
    for (const invalid of [
      { ...contribution, xcStage: undefined },
      { ...contribution, direction: undefined },
      { ...contribution, contributionLogit: undefined },
      { ...driver, kind: "od_override", xcStage: "p100" },
      { ...driver, kind: "od_override", direction: "zero" },
      { ...driver, kind: "od_override", contributionLogit: 0 },
      { ...driver, kind: "od_override", scorePoints: 10 },
      { ...driver, kind: "od_override", supportTotal: 7 },
      { ...driver, kind: "od_override", supportSuccesses: 0 },
      { ...pooled, supportSuccesses: undefined },
      { ...pooled, supportTotal: undefined },
      { ...pooled, supportSuccesses: 8 },
    ]) {
      expect(forecastDriverSchema.safeParse(invalid).success).toBe(false);
    }
  });

  it("ties driver ranks and XC stages to the metric being explained", () => {
    const group = { dataStatus: "baseline", confidenceLevel: "low", metricCode: "p100" };
    const q200 = { ...contribution, xcStage: "q200" };
    const cloud = { ...driver, kind: "cloudbase_reason" };
    for (const [metricCode, drivers] of [
      ["p100", [contribution]],
      ["p200", [q200]],
      ["p300", [pooled]],
      ["overdevelopment", [score]],
      ["cloudbase", [cloud]],
    ]) {
      expect(forecastExplanationSchema.safeParse({ ...group, metricCode, drivers }).success).toBe(
        true,
      );
    }
    for (const [metricCode, drivers] of [
      ["p100", [contribution, contribution]],
      ["p100", [q200]],
      ["p200", [contribution]],
      ["p300", [contribution]],
      ["p100", [pooled]],
      ["cloudbase", [score]],
      ["p100", [cloud]],
    ]) {
      expect(forecastExplanationSchema.safeParse({ ...group, metricCode, drivers })).toMatchObject({
        success: false,
        error: { issues: [{ message: "Driver rank or metric association is inconsistent." }] },
      });
    }
  });

  it("requires the same flying window and evidence in forecast summaries and explanations", () => {
    for (const bound of ["windowStartUtc", "windowEndUtc"] as const) {
      const forecast = createForecast();
      forecast.forecastInputs[bound] = forecast.generatedAt;
      expect(forecastResponseSchema.safeParse(forecast)).toMatchObject({
        success: false,
        error: { issues: [{ message: "Flying window differs from the Sofia target date." }] },
      });
    }
    const forecast = createForecast();
    requirePublishedValue(forecast.forecastInputs.hourlyContext[0]).validAtUtc = nextHour;
    expect(forecastResponseSchema.safeParse(forecast)).toMatchObject({
      success: false,
      error: { issues: [{ path: ["cloudbaseHours", 0] }] },
    });
    for (const patch of [
      { metricCode: "p200" },
      { dataStatus: "baseline" },
      { confidenceLevel: "high" },
      { confidenceNote: "Unpublished note" },
      { limitationsNote: "Unpublished limitation" },
    ]) {
      const forecast = createForecast();
      const p100 = { ...forecast.explanations[0], ...patch };
      expect(
        forecastResponseSchema.safeParse({
          ...forecast,
          explanations: [p100, ...forecast.explanations.slice(1)],
        }),
      ).toMatchObject({
        success: false,
        error: { issues: [{ path: ["explanations", 0] }] },
      });
    }
  });

  it("uses the hourly maximum and reports mixed nonnumeric hours as indeterminate", () => {
    const forecast = createForecast();
    expect(
      forecastResponseSchema.safeParse({
        ...forecast,
        outputs: {
          ...forecast.outputs,
          cloudbase: { ...forecast.outputs.cloudbase, valueMslM: 2199 },
        },
      }),
    ).toMatchObject({
      success: false,
      error: { issues: [{ path: ["outputs", "cloudbase"] }] },
    });

    forecast.cloudbaseHours = forecast.cloudbaseHours.map((h, i) => ({
      ...h,
      regime: i === 0 ? "blue" : "other_cloud",
      heightMslM: null,
      heightModelAglM: null,
      heightSiteAglM: null,
    }));
    forecast.outputs.cloudbase = { kind: "blue", dataStatus: "mock", confidence: { level: "low" } };
    expect(forecastResponseSchema.safeParse(forecast)).toMatchObject({
      success: false,
      error: {
        issues: [{ message: "Daily nonnumeric cloudbase disagrees with its hourly regimes." }],
      },
    });
    forecast.outputs.cloudbase.kind = "indeterminate";
    expect(forecastResponseSchema.safeParse(forecast).success).toBe(true);
  });
});
