import {
  alertAcknowledgmentBodySchema,
  alertAcknowledgmentSchema,
  alertEvaluationDetailSchema,
  alertHistorySchema,
  alertIdParamsSchema,
  alertPageQuerySchema,
  unreadAlertsSchema,
} from "@paragliding-forecasts/contracts";
import { type ErrorRequestHandler, type RequestHandler } from "express";

import { AppError } from "../../http/errors/app-error.js";
import { parseRequest, parseResponse } from "../../http/validation.js";
import type { AlertService } from "./alert.service.js";

export const invalidAlertJson: ErrorRequestHandler = (error, _request, _response, next) => {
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

export class AlertController {
  constructor(
    private readonly service: AlertService,
    private readonly corsOrigin: string,
  ) {}

  unread: RequestHandler = (request, response) => {
    const query = parseRequest(alertPageQuerySchema, request.query);
    const body = this.service.unread(query);
    response.set("Cache-Control", "no-store").json(parseResponse(unreadAlertsSchema, body));
  };
  history: RequestHandler = (request, response) => {
    const query = parseRequest(alertPageQuerySchema, request.query);
    response
      .set("Cache-Control", "no-store")
      .json(parseResponse(alertHistorySchema, this.service.history(query)));
  };
  evaluation: RequestHandler = (request, response) => {
    const { id } = parseRequest(alertIdParamsSchema, request.params);
    const evaluation = this.service.evaluation(id);
    response
      .set("Cache-Control", "no-store")
      .json(parseResponse(alertEvaluationDetailSchema, evaluation));
  };
  checkOrigin: RequestHandler = (request, _response, next) => {
    const origin = request.get("Origin");
    if (origin !== undefined && origin !== this.corsOrigin) {
      throw new AppError({
        code: "ALERT_ORIGIN_FORBIDDEN",
        detail: "This origin cannot acknowledge alerts.",
      });
    }
    next();
  };
  acknowledge: RequestHandler = (request, response) => {
    const { id } = parseRequest(alertIdParamsSchema, request.params);
    parseRequest(alertAcknowledgmentBodySchema, request.body as unknown);
    const acknowledgment = this.service.acknowledge(id);
    response
      .set("Cache-Control", "no-store")
      .json(parseResponse(alertAcknowledgmentSchema, acknowledgment));
  };
}
