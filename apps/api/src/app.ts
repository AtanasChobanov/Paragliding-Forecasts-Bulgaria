import cors, { type CorsOptions } from "cors";
import express, { type Express, type Router } from "express";
import type { Logger } from "pino";

import { errorHandler } from "./http/middleware/error-handler.js";
import { notFoundHandler } from "./http/middleware/not-found.js";
import { acknowledgmentPath } from "./modules/alerts/alert.routes.js";
import { createHttpLogger } from "./observability/http-logger.js";

export interface AppDependencies {
  readonly corsOrigin: string;
  readonly logger: Logger;
  readonly router: Router;
  readonly allowAlertAcknowledgment?: boolean;
}

export const createApp = ({
  corsOrigin,
  logger,
  router,
  allowAlertAcknowledgment = false,
}: AppDependencies): Express => {
  const app = express();

  app.disable("x-powered-by");
  app.use(createHttpLogger(logger));
  const options: CorsOptions = {
    allowedHeaders: ["Content-Type", "X-Request-Id"],
    credentials: false,
    exposedHeaders: ["X-Request-Id"],
    origin(requestOrigin, callback) {
      callback(null, requestOrigin === undefined || requestOrigin === corsOrigin);
    },
    optionsSuccessStatus: 204,
  };
  if (allowAlertAcknowledgment) {
    app.options(acknowledgmentPath, cors({ ...options, methods: ["PATCH", "OPTIONS"] }));
  }
  app.use(cors({ ...options, methods: ["GET", "OPTIONS"] }));
  app.use(router);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};
