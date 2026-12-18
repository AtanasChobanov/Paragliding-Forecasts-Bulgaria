import { expect, test } from "@playwright/test";

test("opens unread alerts by keyboard and persists just the selected acknowledgment", async ({
  page,
}) => {
  await page.route("https://tile.openstreetmap.org/**", async (route) => route.abort());
  let rejectFirstAcknowledgment = true;
  await page.route("**/api/v1/alerts/1103/acknowledgment", async (route) => {
    if (route.request().method() === "PATCH" && rejectFirstAcknowledgment) {
      rejectFirstAcknowledgment = false;
      await route.abort();
    } else {
      await route.continue();
    }
  });
  await page.goto("/");
  const bell = page.getByRole("button", { name: /Notifications, \d+ unread/u });
  const tray = page.getByRole("region", { name: "Notifications" });
  await expect(bell).toHaveAccessibleName("Notifications, 2 unread");
  await bell.focus();
  await page.keyboard.press("Enter");
  await expect(tray.getByRole("link")).toHaveCount(2);
  await expect(tray).not.toContainText("100+ km · Signal activated");
  await page.keyboard.press("Escape");
  await expect(tray).toBeHidden();
  await expect(bell).toBeFocused();
  await expect(bell).toHaveAccessibleName("Notifications, 2 unread");

  await page.keyboard.press("Enter");
  await expect(tray.getByRole("link", { name: /200\+ km/u })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(tray.getByRole("link", { name: /200\+ km/u })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/watchlist\/103$/u);
  await expect(page.getByRole("heading", { name: "200+ km · Signal activated" })).toBeVisible();
  await expect(page.getByRole("main")).toContainText("NOAA GFS");
  await expect(page.getByRole("main")).toContainText("25%");
  await expect(page.getByRole("article", { name: "Cloudbase", exact: true })).toContainText(
    "2,200 m MSL",
  );
  await expect(page.getByRole("article", { name: "OD risk", exact: true })).toContainText("High");
  await expect(
    page.getByRole("group", { name: "Model confidence. High confidence" }),
  ).toBeVisible();
  await expect(bell).toHaveAccessibleName("Notifications, 2 unread");
  const retry = page.getByRole("button", { name: "Retry acknowledgment" });
  await expect(retry).toBeVisible();
  await retry.click();
  await expect(retry).toBeHidden();
  await expect(bell).toHaveAccessibleName("Notifications, 1 unread");
  await bell.click();
  await expect(tray.getByRole("link")).toHaveCount(1);
  await expect(tray.getByRole("link")).toContainText("100+ km · Chance changed");
  await page.keyboard.press("Escape");

  await page.getByRole("link", { name: "Alert Watchlist", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Alert Watchlist" })).toBeVisible();
  const history = page.getByRole("list", { name: "Alert history" });
  await expect(history.getByRole("link")).toHaveCount(4);
  const inactive = history.getByRole("link", { name: /100\+ km · Signal activated/u });
  await expect(inactive).toContainText("Inactive · Unread");
  await expect(history.getByRole("link", { name: /200\+ km/u })).toContainText("Active · Read");
  await inactive.click();
  await expect(page.getByRole("main")).toContainText("late-import");
  await expect(page.getByRole("main")).toContainText("75%");
  await expect(bell).toHaveAccessibleName("Notifications, 1 unread");
});

test("shows the selected forecast lineage and missing updates on the map independently of alerts", async ({
  page,
}) => {
  await page.route("https://tile.openstreetmap.org/**", async (route) => route.abort());
  await page.goto("/?site=zlatitsa&date=2026-11-18");
  const map = page.getByRole("region", { name: "Interactive forecast location map" });
  const freshness = map.getByRole("status", { name: "Forecast update" });
  await expect(freshness).toContainText("NOAA GFS");
  await expect(freshness).toContainText("16 Nov 06Z");
  await expect(freshness.locator("time").last()).toHaveAttribute(
    "datetime",
    "2026-11-17T19:00:00Z",
  );
  await expect(freshness).toContainText("Newer update missing");
  await expect(freshness).not.toContainText("withdrawn");

  await page.route(/\/api\/v1\/forecasts\/days\?siteSlug=dobrich-region$/u, async (route) => {
    await route.fulfill({
      headers: { "Access-Control-Allow-Origin": new URL(page.url()).origin },
      json: {
        siteId: 7,
        siteSlug: "dobrich-region",
        timeZone: "Europe/Sofia",
        todayDate: "2026-11-17",
        days: [15, 16, 17, 18, 19].map((day) => ({
          availability: "missing",
          forecastDate: `2026-11-${String(day)}`,
          missingReason: "Fixture has no published forecast.",
          chance100KmPct: {
            value: null,
            dataStatus: "missing",
            confidence: null,
            missingReason: "Fixture has no published forecast.",
          },
        })),
      },
    });
  });
  await page.getByLabel("Location", { exact: true }).selectOption("dobrich-region");
  await expect(freshness).toHaveText("Forecast update missing");
});
