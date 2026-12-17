import { openDatabase } from "@paragliding-forecasts/database";
import type { Logger } from "pino";

import { createApp } from "./app.js";
import { API_VERSION } from "./app-metadata.js";
import type { ApiConfig } from "./config/env.js";
import { createRootRouter } from "./http/router.js";
import { createAlertRouter } from "./modules/alerts/alert.routes.js";
import { SqliteAlertRepository } from "./modules/alerts/sqlite-alert.repository.js";
import { MockAlertRepository } from "./modules/alerts/mock-alert.repository.js";
import { AlertService } from "./modules/alerts/alert.service.js";
import type { AlertRepository } from "./modules/alerts/alert.repository.js";
import type { ForecastRepository } from "./modules/forecasts/forecast.repository.js";
import { createForecastRouter } from "./modules/forecasts/forecast.routes.js";
import { ForecastService } from "./modules/forecasts/forecast.service.js";
import { MockForecastRepository } from "./modules/forecasts/mock-forecast.repository.js";
import { SqliteForecastRepository } from "./modules/forecasts/sqlite-forecast.repository.js";
import { createHealthRouter } from "./modules/health/health.routes.js";
import { InMemorySiteRepository } from "./modules/sites/in-memory-site.repository.js";
import type { SiteRepository } from "./modules/sites/site.repository.js";
import { createSiteRouter } from "./modules/sites/site.routes.js";
import { SiteService } from "./modules/sites/site.service.js";
import { SqliteSiteRepository } from "./modules/sites/sqlite-site.repository.js";

interface ForecastDataSource {
  readonly sites: SiteRepository;
  readonly forecasts: ForecastRepository;
  readonly alerts?: AlertRepository;
  readonly close: () => void;
}

const openForecastData = (config: ApiConfig, now: () => Date): ForecastDataSource => {
  if (config.forecastDataMode === "mock") {
    return {
      sites: new InMemorySiteRepository(),
      forecasts: new MockForecastRepository({ now }),
      alerts: new MockAlertRepository(now()),
      close: () => undefined,
    };
  }

  let connection: ReturnType<typeof openDatabase>;
  try {
    connection = openDatabase(config.databaseUrl, { readOnly: true });
  } catch (error) {
    throw new Error(
      "Unable to open the forecast database read-only. Check DATABASE_URL and that the file exists.",
      {
        cause: error,
      },
    );
  }

  let writer: ReturnType<typeof openDatabase> | undefined;
  try {
    // Preparing the adapters' statements verifies the columns and tables needed by the API.
    const localWatchlist = ["127.0.0.1", "::1", "localhost"].includes(config.host.toLowerCase());
    if (localWatchlist) {
      writer = openDatabase(config.databaseUrl);
      writer.sqlite.exec("PRAGMA busy_timeout = 1000");
    }
    return {
      sites: new SqliteSiteRepository(connection.sqlite),
      forecasts: new SqliteForecastRepository(connection.sqlite),
      ...(writer === undefined
        ? {}
        : { alerts: new SqliteAlertRepository(connection.sqlite, writer.sqlite) }),
      close() {
        try {
          writer?.close();
        } finally {
          connection.close();
        }
      },
    };
  } catch (error) {
    writer?.close();
    connection.close();
    throw new Error(
      "The forecast database schema is unavailable. Apply the repository's database migrations.",
      {
        cause: error,
      },
    );
  }
};

export const createConfiguredApp = (config: ApiConfig, logger: Logger, now = () => new Date()) => {
  const data = openForecastData(config, now);

  try {
    const siteService = new SiteService(data.sites);
    const forecastService = new ForecastService(data.forecasts, siteService, now);
    const router = createRootRouter([
      createHealthRouter({ now, version: API_VERSION }),
      createSiteRouter({ siteService }),
      createForecastRouter({ forecastService }),
      createAlertRouter({
        service: new AlertService(data.alerts),
        corsOrigin: config.corsOrigin,
      }),
    ]);
    return {
      app: createApp({
        corsOrigin: config.corsOrigin,
        logger,
        router,
        allowAlertAcknowledgment: data.alerts !== undefined,
      }),
      close: data.close,
    };
  } catch (error) {
    data.close();
    throw error;
  }
};
