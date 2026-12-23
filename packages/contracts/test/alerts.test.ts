import { describe, expect, it } from "vitest";

import {
  alertAcknowledgmentBodySchema,
  alertEvaluationSchema,
  alertIdParamsSchema,
  alertPageQuerySchema,
  unreadAlertsSchema,
  type AlertEvaluation,
} from "../src/index.js";

const timestamp = "2026-07-17T12:00:00Z";
const evaluation: AlertEvaluation = {
  id: 21,
  notification: null,
  active: true,
  eventType: "activated",
  thresholdKm: 100,
  policyVersion: "alert-v1",
  createdAtUtc: timestamp,
  site: { id: 3, slug: "sopot", name: "Sopot" },
  targetDate: "2026-07-18",
  issueDate: "2026-07-17",
  lineage: {
    predictionId: 7,
    publicationId: 4,
    weatherRunKey: "f4e3f33c-020a-4f3e-b180-2a6b765e8125",
    source: "NOAA GFS",
    cycleAtUtc: "2026-07-17T06:00:00Z",
    publishedAtUtc: timestamp,
    horizonDays: 1,
    xcModelId: "xc-test",
  },
  probability: 0.41,
  previousProbability: null,
  dataStatus: "baseline",
  confidence: { level: "low", note: null },
};

describe("alert transport contracts", () => {
  it("decodes a stable timestamp and ID cursor with a bounded page size", () => {
    expect(alertPageQuerySchema.parse({})).toEqual({ limit: 20 });
    expect(alertPageQuerySchema.parse({ limit: "50", cursor: timestamp + "~21" })).toEqual({
      limit: 50,
      cursor: { createdAtUtc: timestamp, id: 21 },
    });
    expect(alertIdParamsSchema.parse({ id: "21" })).toEqual({ id: 21 });
    expect(alertPageQuerySchema.safeParse({ limit: "51" }).success).toBe(false);
  });

  it.each([
    "2026-07-17T12:00:00.001Z~21",
    "2026-07-17T12:00:00Z~0",
    "2026-07-17T12:00:00Z~9007199254740992",
    "2026-07-17T12:00:00Z~21~22",
  ])("rejects malformed or unsafe cursors: %s", (cursor) => {
    expect(alertPageQuerySchema.safeParse({ cursor }).success).toBe(false);
  });

  it("requires a previous probability only for a probability change and accepts zero", () => {
    expect(alertEvaluationSchema.parse(evaluation)).toEqual(evaluation);
    const change = { ...evaluation, eventType: "probability_changed", previousProbability: 0 };
    expect(alertEvaluationSchema.parse(change)).toEqual(change);
    for (const invalid of [
      { ...change, previousProbability: null },
      { ...evaluation, eventType: "withdrawn", previousProbability: 0.41 },
    ]) {
      expect(alertEvaluationSchema.safeParse(invalid)).toMatchObject({
        success: false,
        error: { issues: [{ path: ["previousProbability"] }] },
      });
    }
  });

  it("keeps unavailable notifications empty and makes acknowledgment one-way", () => {
    const unavailable = { status: "unavailable", items: [], nextCursor: null, unreadCount: 0 };
    expect(unreadAlertsSchema.parse(unavailable)).toEqual(unavailable);
    expect(unreadAlertsSchema.safeParse({ ...unavailable, unreadCount: 1 }).success).toBe(false);
    expect(alertAcknowledgmentBodySchema.parse({ acknowledged: true })).toEqual({
      acknowledged: true,
    });
    expect(alertAcknowledgmentBodySchema.safeParse({ acknowledged: false }).success).toBe(false);
  });
});
