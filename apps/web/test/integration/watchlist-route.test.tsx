import type { AlertEvaluation, AlertEvaluationDetail } from "@paragliding-forecasts/contracts";
import { fireEvent, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { MemoryRouter, Route, Routes, type MemoryRouterProps } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { AlertBell, AlertEvaluationRoute, Watchlist } from "../../src/features/alerts/Watchlist.js";
import { createAlertsApi } from "../../src/services/api/alerts-api.js";
import { createApiClient } from "../../src/services/api/api-client.js";
import { createDashboardOutputs } from "../support/dashboard-fixtures.js";
import { createDeferred } from "../support/deferred.js";
import { renderWithQueryClient } from "../support/render.js";
import { server } from "../support/server.js";

const origin = "https://watchlist.example.test";
const unreadUrl = origin + "/api/v1/alerts";
const historyUrl = origin + "/api/v1/alert-evaluations";
const createdAtUtc = "2026-07-17T12:00:00Z";
const cursor = createdAtUtc + "~21";

const evaluation: AlertEvaluation = {
  id: 21,
  notification: {
    id: 101,
    channel: "daily_watchlist",
    createdAtUtc,
    acknowledged: false,
  },
  active: true,
  eventType: "probability_changed",
  thresholdKm: 100,
  policyVersion: "watchlist-v1",
  createdAtUtc,
  site: { id: 3, slug: "sopot", name: "Sopot" },
  targetDate: "2026-07-18",
  issueDate: "2026-07-17",
  lineage: {
    predictionId: 7,
    publicationId: 4,
    weatherRunKey: "f4e3f33c-020a-4f3e-b180-2a6b765e8125",
    source: "NOAA GFS",
    cycleAtUtc: "2026-07-17T06:00:00Z",
    publishedAtUtc: createdAtUtc,
    horizonDays: 1,
    xcModelId: "xc-test",
  },
  probability: 0.41,
  previousProbability: 0.35,
  dataStatus: "mock",
  confidence: { level: "low", note: "Limited support" },
};

const { cloudbase, overdevelopmentRisk } = createDashboardOutputs();
const detail: AlertEvaluationDetail = {
  ...evaluation,
  forecastConditions: { cloudbase, overdevelopmentRisk },
};

const page = (items: AlertEvaluation[] = [], nextCursor: string | null = null) =>
  ({ status: "available", items, nextCursor }) as const;
const unavailable = { status: "unavailable", items: [], nextCursor: null } as const;

const renderWatchlist = (entry: NonNullable<MemoryRouterProps["initialEntries"]>[number] = "/") => {
  const api = createAlertsApi(createApiClient({ baseUrl: origin }));
  renderWithQueryClient(
    <MemoryRouter initialEntries={[entry]}>
      <button type="button">Outside</button>
      <AlertBell api={api} icon={<span aria-hidden="true">Bell</span>} />
      <Routes>
        <Route path="/" element={<h1>Dashboard</h1>} />
        <Route path="/watchlist" element={<Watchlist api={api} />} />
        <Route path="/watchlist/:id" element={<AlertEvaluationRoute api={api} />} />
      </Routes>
    </MemoryRouter>,
  );
  return userEvent.setup();
};

describe("alert watchlist", () => {
  it("uses the unread cursor, retains the first page, and dismisses the tray with Escape or outside pointer", async () => {
    const nextPage = createDeferred();
    const requests: URLSearchParams[] = [];
    const second: AlertEvaluation = {
      ...evaluation,
      id: 20,
      eventType: "reactivated",
      previousProbability: null,
    };
    server.use(
      http.get(unreadUrl, async ({ request }) => {
        const { searchParams } = new URL(request.url);
        requests.push(searchParams);
        if (searchParams.has("cursor")) {
          await nextPage.promise;
          return HttpResponse.json({ ...page([second]), unreadCount: 2 });
        }
        return HttpResponse.json({ ...page([evaluation], cursor), unreadCount: 2 });
      }),
    );

    const user = renderWatchlist();
    const bell = await screen.findByRole("button", { name: "Notifications, 2 unread" });
    await user.click(bell);
    const tray = within(screen.getByRole("region", { name: "Notifications" }));
    expect(tray.getByText("Mock data · Example alerts")).toBeVisible();
    expect(tray.getByText("from 35%")).toBeVisible();
    try {
      await user.click(tray.getByRole("button", { name: "Load more alerts" }));
      expect(tray.getByRole("button", { name: "Loading more…" })).toBeDisabled();
    } finally {
      nextPage.resolve();
    }
    expect(await tray.findByRole("link", { name: /Signal reactivated/u })).toBeVisible();
    expect(tray.getByRole("list", { name: "Unread alerts" })).toHaveTextContent("Chance changed");
    expect(requests.map((params) => params.get("limit"))).not.toContain(null);
    expect(requests.map((params) => params.get("limit")).every((limit) => limit === "8")).toBe(
      true,
    );
    expect(requests.map((params) => params.get("cursor"))).toEqual(
      expect.arrayContaining([null, cursor]),
    );
    expect(tray.queryByRole("button", { name: "Load more alerts" })).toBeNull();

    await user.keyboard("a");
    expect(bell).toHaveAttribute("aria-expanded", "true");
    await user.keyboard("{Escape}");
    expect(bell).toHaveFocus();
    expect(bell).toHaveAttribute("aria-expanded", "false");
    await user.click(bell);
    fireEvent.pointerDown(screen.getByRole("button", { name: "Outside" }));
    expect(screen.queryByRole("region", { name: "Notifications" })).toBeNull();
    await user.click(bell);
    await user.click(bell);
    expect(bell).toHaveAttribute("aria-expanded", "false");
  });

  it("includes inactive and previously read evaluations in archive pages without acknowledging them", async () => {
    const withdrawn: AlertEvaluation = {
      ...evaluation,
      id: 20,
      active: false,
      eventType: "withdrawn",
      previousProbability: null,
      notification: null,
      dataStatus: "baseline",
    };
    const read: AlertEvaluation = {
      ...evaluation,
      id: 19,
      eventType: "activated",
      previousProbability: null,
      dataStatus: "baseline",
      notification: evaluation.notification && { ...evaluation.notification, acknowledged: true },
    };
    const cursors: (string | null)[] = [];
    const acknowledge = vi.fn(() => HttpResponse.error());
    server.use(
      http.get(unreadUrl, () => HttpResponse.json({ ...page(), unreadCount: 0 })),
      http.get(historyUrl, ({ request }) => {
        const url = new URL(request.url);
        cursors.push(url.searchParams.get("cursor"));
        return HttpResponse.json(
          url.searchParams.has("cursor") ? page([read]) : page([withdrawn], cursor),
        );
      }),
      http.get(historyUrl + "/20", () =>
        HttpResponse.json({
          ...withdrawn,
          confidence: { level: "low", note: null },
          forecastConditions: detail.forecastConditions,
        }),
      ),
      http.patch(unreadUrl + "/101/acknowledgment", acknowledge),
    );

    const user = renderWatchlist("/watchlist");
    const withdrawnLink = await screen.findByRole("link", { name: /Signal withdrawn/u });
    expect(withdrawnLink).toHaveTextContent("Inactive · No notification");
    await user.click(screen.getByRole("button", { name: "Load more alerts" }));
    expect(await screen.findByRole("link", { name: /Signal activated/u })).toHaveTextContent(
      "Active · Read",
    );
    expect(cursors).toEqual([null, cursor]);

    await user.click(withdrawnLink);
    const heading = await screen.findByRole("heading", { name: "100+ km · Signal withdrawn" });
    expect(heading).toHaveFocus();
    expect(screen.getByText("Inactive · No notification")).toBeVisible();
    expect(screen.queryByText("Previous notified forecast")).toBeNull();
    expect(screen.getByRole("region", { name: "Forecast source" })).toHaveTextContent(
      "NOAA GFS · D+1",
    );
    await user.click(screen.getByText("Publication identifiers"));
    expect(screen.getByText(evaluation.lineage.weatherRunKey)).toBeVisible();
    expect(acknowledge).not.toHaveBeenCalled();
  });

  it("acknowledges the selected notification by its own ID and refetches after a successful retry", async () => {
    const bodies: unknown[] = [];
    let acknowledged = false;
    server.use(
      http.get(unreadUrl, () =>
        HttpResponse.json(
          acknowledged ? { ...page(), unreadCount: 0 } : { ...page([evaluation]), unreadCount: 1 },
        ),
      ),
      http.get(historyUrl + "/21", () =>
        HttpResponse.json(
          acknowledged && detail.notification !== null
            ? { ...detail, notification: { ...detail.notification, acknowledged: true } }
            : detail,
        ),
      ),
      http.patch(unreadUrl + "/101/acknowledgment", async ({ request }) => {
        bodies.push(await request.json());
        if (bodies.length === 1) return HttpResponse.json({}, { status: 503 });
        acknowledged = true;
        return HttpResponse.json({ id: 101, acknowledged: true });
      }),
    );

    const user = renderWatchlist();
    await user.click(await screen.findByRole("button", { name: "Notifications, 1 unread" }));
    await user.click(screen.getByRole("link", { name: /Chance changed/u }));
    expect(await screen.findByRole("heading", { name: "100+ km · Chance changed" })).toBeVisible();
    const chances = within(screen.getByRole("region", { name: "100+ km chance" }));
    expect(chances.getByText("41%")).toBeVisible();
    expect(chances.getByText("35%")).toBeVisible();
    expect(chances.getByText("Previous notified forecast")).toBeVisible();
    expect(screen.getByText("Active · Unread")).toBeVisible();
    expect(screen.queryByRole("region", { name: "Notifications" })).toBeNull();
    await user.click(await screen.findByRole("button", { name: "Retry acknowledgment" }));
    expect(await screen.findByRole("button", { name: "Notifications, 0 unread" })).toBeVisible();
    expect(await screen.findByText("Active · Read")).toBeVisible();
    expect(bodies).toEqual([{ acknowledged: true }, { acknowledged: true }]);
  });

  it.each([
    {
      history: page(),
      notifications: { ...page(), unreadCount: 0 },
      archiveMessage: "No alert evaluations yet.",
      trayMessage: "No unread alerts.",
    },
    {
      history: unavailable,
      notifications: { ...unavailable, unreadCount: 0 },
      archiveMessage: "The watchlist is unavailable in this mode.",
      trayMessage: "The watchlist is unavailable in this mode.",
    },
  ])(
    "separates $history.status states from failures",
    async ({ history, notifications, archiveMessage, trayMessage }) => {
      const release = createDeferred();
      server.use(
        http.get(unreadUrl, async () => {
          await release.promise;
          return HttpResponse.json(notifications);
        }),
        http.get(historyUrl, async () => {
          await release.promise;
          return HttpResponse.json(history);
        }),
      );
      const user = renderWatchlist("/watchlist");
      try {
        expect(screen.getByText("Loading alert history…")).toBeVisible();
        await user.click(screen.getByRole("button", { name: "Notifications, 0 unread" }));
        expect(screen.getByText("Loading notifications…")).toBeVisible();
      } finally {
        release.resolve();
      }
      expect(await within(screen.getByRole("main")).findByText(archiveMessage)).toBeVisible();
      expect(
        await within(screen.getByRole("region", { name: "Notifications" })).findByText(trayMessage),
      ).toBeVisible();
    },
  );

  it("shows a retry for an invalid archive response and a failing notifications request", async () => {
    let historyAttempts = 0;
    let unreadAvailable = false;
    server.use(
      http.get(historyUrl, () =>
        HttpResponse.json(++historyAttempts === 1 ? { ...page(), nextCursor: "invalid" } : page()),
      ),
      http.get(unreadUrl, () =>
        unreadAvailable
          ? HttpResponse.json({ ...page(), unreadCount: 0 })
          : HttpResponse.json({}, { status: 503 }),
      ),
    );
    const user = renderWatchlist("/watchlist");
    const archive = within(screen.getByRole("main"));
    await user.click(await archive.findByRole("button", { name: "Retry alerts" }));
    expect(await archive.findByText("No alert evaluations yet.")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Notifications, 0 unread" }));
    const tray = within(screen.getByRole("region", { name: "Notifications" }));
    const retry = await tray.findByRole("button", { name: "Retry alerts" });
    unreadAvailable = true;
    await user.click(retry);
    expect(await tray.findByText("No unread alerts.")).toBeVisible();
  });

  it("shows an invalid route without requesting an evaluation", () => {
    const request = vi.fn(() => HttpResponse.error());
    server.use(
      http.get(unreadUrl, () => HttpResponse.json({ ...page(), unreadCount: 0 })),
      http.get(historyUrl + "/:id", request),
      http.patch(unreadUrl + "/:id/acknowledgment", request),
    );

    renderWatchlist("/watchlist/0");
    expect(screen.getByRole("heading", { name: "Alert evaluation unavailable" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Back to Alert Watchlist" })).toHaveAttribute(
      "href",
      "/watchlist",
    );
    expect(request).not.toHaveBeenCalled();
  });
});
