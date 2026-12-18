import { expect, test, type Page } from "@playwright/test";

const openDashboard = async (page: Page): Promise<void> => {
  await page.route("https://tile.openstreetmap.org/**", async (route) => {
    await route.abort();
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.getByRole("main", { name: "XC Forecast dashboard" })).toBeVisible();
  await expect(page).toHaveURL(/\/\?site=[a-z0-9-]+&date=\d{4}-\d{2}-\d{2}$/u);
};

const expectDashboardForecast = async (page: Page): Promise<void> => {
  await expect(page.getByLabel("Location", { exact: true })).toHaveValue("sofia-vitosha-kominite");

  const dates = page.getByRole("list", { name: "Five-day forecast dates" });
  await expect(dates.getByRole("button")).toHaveCount(5);

  const metrics = page.getByRole("list", { name: "Forecast metrics" });
  await expect(metrics.getByRole("listitem")).toHaveCount(5);
  await expect(metrics.getByRole("listitem").filter({ hasText: "100+ km" })).toContainText(/\d+%/u);
  await expect(metrics.getByRole("listitem").filter({ hasText: "Cloudbase" })).toContainText(
    /\d[\d,]*m MSL/u,
  );
  await expect(metrics.getByRole("listitem").filter({ hasText: "200+ km" })).toContainText(/\d+%/u);
  await expect(metrics.getByRole("listitem").filter({ hasText: "300+ km" })).toContainText(/\d+%/u);
  await expect(metrics.getByRole("listitem").filter({ hasText: "OD risk" })).toContainText(
    /Low|Medium|High/u,
  );
  await expect(page.getByText("Mock data", { exact: true }).first()).toBeVisible();
};

test("loads the dashboard with the required forecast cards", async ({ page }) => {
  await openDashboard(page);
  await expectDashboardForecast(page);
  await expect(
    page.getByRole("link", { name: "View detailed forecast", exact: true }),
  ).toBeVisible();
});

test("shows example alert events in mock mode", async ({ page }) => {
  await openDashboard(page);
  await page.getByRole("button", { name: /Notifications, 5 unread/u }).click();
  await expect(page.getByRole("region", { name: "Notifications" })).toContainText(
    "Mock data · Example alerts",
  );
  await page.getByRole("link", { name: "Alert Watchlist", exact: true }).click();
  const main = page.getByRole("main");
  await expect(main).toContainText("Mock data · Example alerts");
  for (const label of [
    "Signal activated",
    "Signal withdrawn",
    "Signal reactivated",
    "Chance changed",
    "Inactive · Unread",
    "Active · Read",
  ])
    await expect(main).toContainText(label);

  await expect(main.getByRole("progressbar")).toHaveCount(8);
  await main.getByRole("link", { name: /100\+ km · Chance changed/u }).click();
  const chance = main.getByRole("region", { name: "100+ km chance" });
  const cloudbase = main.getByRole("article", { name: "Cloudbase", exact: true });
  const risk = main.getByRole("article", { name: "OD risk", exact: true });
  await expect
    .poll(async () => {
      const [chanceBox, cloudbaseBox, riskBox] = await Promise.all([
        chance.boundingBox(),
        cloudbase.boundingBox(),
        risk.boundingBox(),
      ]);
      return (
        chanceBox &&
        cloudbaseBox &&
        riskBox &&
        Math.abs(chanceBox.height - cloudbaseBox.height) <= 3 &&
        Math.abs(chanceBox.height - riskBox.height) <= 3
      );
    })
    .toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(main.getByRole("heading", { name: "100+ km · Chance changed" })).toBeVisible();
  await expect(main.getByText("58%", { exact: true })).toBeVisible();
  await expect(main.getByText("45%", { exact: true })).toBeVisible();
  await expect(main.getByRole("progressbar")).toHaveCount(2);
  await expect(main.getByRole("article", { name: "Cloudbase", exact: true })).toContainText(
    "2,900 m MSL",
  );
  await expect(main.getByRole("article", { name: "OD risk", exact: true })).toContainText("Low");
  await expect
    .poll(() => main.evaluate((element) => element.scrollWidth <= element.clientWidth))
    .toBe(true);
});

test("opens the detailed forecast from the dashboard and returns with the selection", async ({
  page,
}) => {
  await openDashboard(page);
  await expectDashboardForecast(page);

  const dashboardUrl = new URL(page.url());
  const selectedSite = dashboardUrl.searchParams.get("site");
  const selectedDate = dashboardUrl.searchParams.get("date");

  if (selectedSite === null || selectedDate === null) {
    throw new Error("The dashboard did not resolve a canonical site and forecast date.");
  }

  await page.getByRole("link", { name: "View detailed forecast", exact: true }).click();
  await expect(page).toHaveURL(
    new RegExp(`/forecast\\?site=${selectedSite}&date=${selectedDate}$`, "u"),
  );

  const detail = page.getByRole("main", { name: "Detailed forecast" });
  await expect(detail).toBeVisible();
  await expect(detail.getByRole("heading", { level: 1 })).toBeVisible();

  const outputs = detail.locator('[aria-label="Detailed forecast outputs"]');
  await expect(outputs.getByRole("article")).toHaveCount(5);
  await expect(outputs.getByRole("article").filter({ hasText: "Cloudbase" })).toContainText(
    /m MSL/u,
  );
  await expect(outputs.getByRole("article").filter({ hasText: "100+ km" })).toContainText(/\d+%/u);
  await expect(outputs.getByRole("article").filter({ hasText: "200+ km" })).toContainText(/\d+%/u);
  await expect(outputs.getByRole("article").filter({ hasText: "300+ km" })).toContainText(/\d+%/u);
  await expect(outputs.getByRole("article").filter({ hasText: "OD risk" })).toContainText(
    /Low|Medium|High/u,
  );
  await expect(detail.getByText("Mock", { exact: true }).first()).toBeVisible();
  await expect(detail.getByRole("heading", { name: "Forecast inputs" })).toBeVisible();
  await expect(detail.getByLabel("XC input group")).toHaveValue("Surface temperature");
  await expect(detail.getByRole("heading", { name: "Why this result" })).toBeVisible();
  await expect(detail.getByRole("heading", { name: "Compared with previous run" })).toHaveCount(0);

  await detail.getByRole("link", { name: "All sites" }).click();
  await expect(page).toHaveURL(new RegExp(`/\\?site=${selectedSite}&date=${selectedDate}$`, "u"));
  await expect(page.getByRole("main", { name: "XC Forecast dashboard" })).toBeVisible();
});
