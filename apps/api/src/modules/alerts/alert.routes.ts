import {
  alertAcknowledgmentBodySchema,
  alertAcknowledgmentSchema,
  alertEvaluationSchema,
  alertHistorySchema,
  alertIdParamsSchema,
  alertPageQuerySchema,
  unreadAlertsSchema,
} from "@paragliding-forecasts/contracts";
import { json, Router, type ErrorRequestHandler, type RequestHandler } from "express";

import { AppError } from "../../http/errors/app-error.js";
import { parseRequest, parseResponse } from "../../http/validation.js";
import type { createAlertAcknowledgmentWriter, SqliteAlerts } from "./sqlite-alerts.js";

export const acknowledgmentPath = "/api/v1/alerts/:id/acknowledgment";
const unavailable = { status: "unavailable", items: [], nextCursor: null };

const invalidJson: ErrorRequestHandler = (error, _request, _response, next) => {
  next(
    error instanceof AppError
      ? error
      : new AppError({
          code: "VALIDATION_ERROR",
          detail: "Expected a valid acknowledgment JSON body.",
          cause: error,
        }),
  );
};

export const createAlertRouter = ({
  reader,
  acknowledge,
  corsOrigin,
}: {
  readonly reader: SqliteAlerts | undefined;
  readonly acknowledge: ReturnType<typeof createAlertAcknowledgmentWriter> | undefined;
  readonly corsOrigin: string;
}) => {
  const router = Router();
  router.get("/api/v1/alerts", (request, response) => {
    const query = parseRequest(alertPageQuerySchema, request.query);
    const body = reader?.unread(query) ?? { ...unavailable, unreadCount: 0 };
    response.set("Cache-Control", "no-store").json(parseResponse(unreadAlertsSchema, body));
  });
  router.get("/api/v1/alert-evaluations", (request, response) => {
    const query = parseRequest(alertPageQuerySchema, request.query);
    response
      .set("Cache-Control", "no-store")
      .json(parseResponse(alertHistorySchema, reader?.history(query) ?? unavailable));
  });
  router.get("/api/v1/alert-evaluations/:id", (request, response) => {
    const { id } = parseRequest(alertIdParamsSchema, request.params);
    const evaluation = reader?.evaluation(id);
    if (evaluation === undefined) {
      throw new AppError({
        code: "ALERT_NOT_FOUND",
        detail: "No watchlist evaluation has this ID.",
      });
    }
    response
      .set("Cache-Control", "no-store")
      .json(parseResponse(alertEvaluationSchema, evaluation));
  });
  const checkOrigin: RequestHandler = (request, _response, next) => {
    const origin = request.get("Origin");
    if (origin !== undefined && origin !== corsOrigin) {
      throw new AppError({
        code: "ALERT_ORIGIN_FORBIDDEN",
        detail: "This origin cannot acknowledge alerts.",
      });
    }
    next();
  };
  const acknowledgeAlert: RequestHandler = (request, response) => {
    const { id } = parseRequest(alertIdParamsSchema, request.params);
    parseRequest(alertAcknowledgmentBodySchema, request.body as unknown);
    const acknowledgment = acknowledge?.(id);
    if (acknowledgment === undefined) {
      throw new AppError({
        code: "ALERT_NOT_FOUND",
        detail: "No daily watchlist alert has this ID.",
      });
    }
    response
      .set("Cache-Control", "no-store")
      .json(parseResponse(alertAcknowledgmentSchema, acknowledgment));
  };
  router.patch(
    acknowledgmentPath,
    checkOrigin,
    json({ limit: "1kb" }),
    invalidJson,
    acknowledgeAlert,
  );
  return router;
};
