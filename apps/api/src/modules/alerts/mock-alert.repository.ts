import type { AlertEvaluation, AlertPageQuery } from "@paragliding-forecasts/contracts";
import { addForecastDays, toForecastDate } from "../forecasts/forecast-date.js";
import type { AlertRepository } from "./alert.repository.js";

export class MockAlertRepository implements AlertRepository {
  readonly #items: AlertEvaluation[];

  constructor(now: Date) {
    const issue = toForecastDate(now);
    const cycle = `${issue}T06:00:00Z`;
    const definitions = [
      ["activated", 100, true, false, 0.45, null],
      ["activated", 200, true, false, 0.19, null],
      ["withdrawn", 100, true, false, 0.32, null],
      ["withdrawn", 200, false, false, 0.1, null],
      ["reactivated", 100, true, true, 0.42, null],
      ["reactivated", 200, true, false, 0.17, null],
      ["probability_changed", 100, true, false, 0.58, 0.45],
      ["probability_changed", 200, false, true, 0.16, 0.23],
    ] as const;
    this.#items = definitions.map(
      ([eventType, thresholdKm, active, acknowledged, probability, previousProbability], index) => {
        const id = index + 1;
        const timestamp = `${issue}T${String(18 - index).padStart(2, "0")}:00:00Z`;
        return {
          id,
          eventType,
          thresholdKm,
          active,
          probability,
          previousProbability,
          notification: { id, channel: "daily_watchlist", acknowledged, createdAtUtc: timestamp },
          policyVersion: "xc-alert-policy/1",
          createdAtUtc: timestamp,
          site: { id: 1, slug: "sofia-vitosha-kominite", name: "Sofia - Vitosha (Kominite)" },
          targetDate: addForecastDays(issue, (index % 3) + 1),
          issueDate: issue,
          lineage: {
            predictionId: id,
            publicationId: id,
            weatherRunKey: "11111111-1111-4111-8111-111111111111",
            source: "NOAA GFS",
            cycleAtUtc: cycle,
            publishedAtUtc: timestamp,
            horizonDays: ((index % 3) + 1) as 1 | 2 | 3,
            xcModelId: "mock-example",
          },
          dataStatus: "mock",
          confidence: { level: "low", note: "Synthetic example for preview." },
        };
      },
    );
  }
  private page(items: AlertEvaluation[], query: AlertPageQuery) {
    const cursor = query.cursor;
    const filtered = cursor
      ? items.filter(
          (item) =>
            `${item.createdAtUtc}~${String(item.id).padStart(16, "0")}` <
            `${cursor.createdAtUtc}~${String(cursor.id).padStart(16, "0")}`,
        )
      : items;
    const page = filtered.slice(0, query.limit);
    const last = page.at(-1);
    return {
      status: "available",
      items: page,
      nextCursor:
        filtered.length > query.limit && last ? `${last.createdAtUtc}~${String(last.id)}` : null,
    };
  }
  unread(query: AlertPageQuery) {
    const items = this.#items.filter(
      (item) => item.active && item.notification?.acknowledged === false,
    );
    return { ...this.page(items, query), unreadCount: items.length };
  }
  history(query: AlertPageQuery) {
    return this.page(this.#items, query);
  }
  evaluation(id: number) {
    const item = this.#items.find((item) => item.id === id);
    if (!item) return undefined;
    const details = { dataStatus: "mock", confidence: { level: "medium" } } as const;
    return {
      ...item,
      forecastConditions: {
        cloudbase: { ...details, kind: "estimated", valueMslM: 2200 + item.id * 100 },
        overdevelopmentRisk: { ...details, value: item.id % 2 === 0 ? "medium" : "low" },
      },
    };
  }
  acknowledge(id: number) {
    const item = this.evaluation(id);
    if (!item?.notification) return undefined;
    item.notification.acknowledged = true;
    return { id, acknowledged: true };
  }
}
