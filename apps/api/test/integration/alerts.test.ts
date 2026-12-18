import {
  alertAcknowledgmentSchema,
  alertEvaluationDetailSchema,
  alertHistorySchema,
  problemDetailsSchema,
  unreadAlertsSchema,
} from "@paragliding-forecasts/contracts";
import pino from "pino";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createConfiguredApp } from "../../src/bootstrap.js";
import { parseConfig } from "../../src/config/env.js";
import { seedWatchlist } from "../support/alert-fixtures.js";
import { createForecastDatabase, fixtureNow, seedForecasts } from "../support/forecast-database.js";

const origin = "http://localhost:5173";
const unread = "/api/v1/alerts";
const history = "/api/v1/alert-evaluations";
const ack = (id: number | string) => `${unread}/${String(id)}/acknowledgment`;
const logger = pino({ level: "silent" });

describe("owner watchlist HTTP routes", () => {
  let database: ReturnType<typeof createForecastDatabase>;
  let server: ReturnType<typeof createConfiguredApp>;
  const open = (env = {}) =>
    createConfiguredApp(
      parseConfig({ DATABASE_URL: database.databaseUrl, ...env }),
      logger,
      fixtureNow,
    );

  beforeEach(() => {
    database = createForecastDatabase();
    seedForecasts(database.sqlite);
    seedWatchlist(database.sqlite);
    server = open();
  });

  afterEach(() => {
    server.close();
    database.close();
  });

  it("pages the active unread alerts and the full history with delivery-order cursors", async () => {
    const inboxPage = async (cursor?: string) => {
      const response = await request(server.app)
        .get(unread)
        .query({ limit: 1, ...(cursor && { cursor }) })
        .expect(200)
        .expect("Cache-Control", "no-store");
      return unreadAlertsSchema.parse(response.body);
    };
    const first = await inboxPage();
    expect(first.unreadCount).toBe(2);
    expect(first.items.map(({ id }) => id)).toEqual([103]);
    const second = await inboxPage(first.nextCursor ?? undefined);
    expect(second.unreadCount).toBe(2);
    expect(second.items.map(({ id }) => id)).toEqual([102]);
    expect(second.nextCursor).toBeNull();

    const response = await request(server.app).get(history).expect(200);
    const items = alertHistorySchema.parse(response.body).items;
    expect(items.map(({ id }) => id)).toEqual([101, 103, 102, 104]);
    expect(items[0]).toMatchObject({ active: false, notification: { acknowledged: false } });
    expect(items[3]).toMatchObject({ active: true, notification: { acknowledged: true } });
    const paged = await request(server.app).get(history).query({ limit: 2 }).expect(200);
    const later = await request(server.app)
      .get(history)
      .query({ limit: 2, cursor: alertHistorySchema.parse(paged.body).nextCursor })
      .expect(200);
    expect(alertHistorySchema.parse(later.body).items.map(({ id }) => id)).toEqual([102, 104]);
  });

  it("reads historical provenance and previous probability in forecast order", async () => {
    const response = await request(server.app).get(`${history}/102`).expect(200);
    expect(alertEvaluationDetailSchema.parse(response.body)).toMatchObject({
      site: { id: 1, slug: "sofia-vitosha-kominite" },
      targetDate: "2026-11-18",
      issueDate: "2026-11-17",
      probability: 0.5,
      forecastConditions: {
        cloudbase: { kind: "estimated", valueMslM: 2200, confidence: { level: "low" } },
        overdevelopmentRisk: { value: "high", confidence: { level: "low" } },
      },
      previousProbability: 0.75,
      dataStatus: "baseline",
      confidence: { level: "low" },
      notification: { id: 1102, acknowledged: false },
      lineage: {
        source: "NOAA GFS",
        cycleAtUtc: "2026-11-17T06:00:00Z",
        publishedAtUtc: "2026-11-17T17:00:00Z",
        horizonDays: 1,
        xcModelId: "first-model",
      },
    });
    await request(server.app).get(`${history}/999`).expect(404);
  });

  it("persists only the acknowledged notification and repeats safely after restart", async () => {
    const result = await request(server.app)
      .patch(ack(1103))
      .set("Origin", origin)
      .send({ acknowledged: true })
      .expect(200);
    expect(alertAcknowledgmentSchema.parse(result.body)).toEqual({ id: 1103, acknowledged: true });
    server.close();
    server = open();
    await request(server.app).patch(ack(1103)).send({ acknowledged: true }).expect(200);
    const response = await request(server.app).get(unread).expect(200);
    expect(unreadAlertsSchema.parse(response.body)).toMatchObject({
      unreadCount: 1,
      items: [{ id: 102 }],
    });
    const inactive = await request(server.app).get(`${history}/101`).expect(200);
    expect(alertEvaluationDetailSchema.parse(inactive.body).notification?.acknowledged).toBe(false);
  });

  it("restricts preflight, origin, content and notification IDs", async () => {
    await request(server.app)
      .options(ack(1103))
      .set("Origin", origin)
      .set("Access-Control-Request-Method", "PATCH")
      .set("Access-Control-Request-Headers", "content-type")
      .expect(204)
      .expect("Access-Control-Allow-Methods", "PATCH,OPTIONS")
      .expect("Access-Control-Allow-Origin", origin);
    await request(server.app)
      .options(unread)
      .set("Origin", origin)
      .expect(204)
      .expect("Access-Control-Allow-Methods", "GET,OPTIONS");
    const denied = await request(server.app)
      .patch(ack(1103))
      .set("Origin", "https://untrusted.example")
      .send({ acknowledged: true })
      .expect(403);
    expect(problemDetailsSchema.parse(denied.body).code).toBe("ALERT_ORIGIN_FORBIDDEN");
    expect(denied.headers).not.toHaveProperty("access-control-allow-origin");
    await request(server.app).patch(ack(1103)).send({ acknowledged: false }).expect(400);
    await request(server.app)
      .patch(ack(1103))
      .send({ acknowledged: true, active: false })
      .expect(400);
    await request(server.app).patch(ack(1103)).type("json").send("{broken").expect(400);
    await request(server.app).patch(ack("bad")).send({ acknowledged: true }).expect(400);
    await request(server.app).patch(ack(999)).send({ acknowledged: true }).expect(404);
    await request(server.app).get(unread).query({ limit: 51 }).expect(400);
    await request(server.app).get(unread).query({ cursor: "2026-11-31T12:00:00Z~2" }).expect(400);
    expect(
      database.sqlite.prepare("SELECT acknowledged FROM alerts WHERE id = 1103").get(),
    ).toEqual({ acknowledged: 0 });
  });

  it("returns a retryable error for a busy database", async () => {
    database.sqlite.exec("BEGIN IMMEDIATE");
    try {
      const response = await request(server.app)
        .patch(ack(1103))
        .send({ acknowledged: true })
        .expect(503);
      expect(problemDetailsSchema.parse(response.body).code).toBe("ALERT_STORE_BUSY");
    } finally {
      database.sqlite.exec("ROLLBACK");
    }
    await request(server.app).patch(ack(1103)).send({ acknowledged: true }).expect(200);
  });

  it.each([{ API_HOST: "0.0.0.0" }])("reports an unavailable watchlist for %o", async (env) => {
    server.close();
    server = open(env);
    const response = await request(server.app).get(unread).expect(200);
    expect(unreadAlertsSchema.parse(response.body)).toEqual({
      status: "unavailable",
      items: [],
      unreadCount: 0,
      nextCursor: null,
    });
    await request(server.app).patch(ack(1103)).send({ acknowledged: true }).expect(404);
  });
});
