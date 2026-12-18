import { json, Router } from "express";
import { AlertController, invalidAlertJson } from "./alert.controller.js";
import type { AlertService } from "./alert.service.js";

export const acknowledgmentPath = "/api/v1/alerts/:id/acknowledgment";
export const createAlertRouter = ({
  service,
  corsOrigin,
}: {
  readonly service: AlertService;
  readonly corsOrigin: string;
}) => {
  const router = Router();
  const controller = new AlertController(service, corsOrigin);
  router.get("/api/v1/alerts", controller.unread);
  router.get("/api/v1/alert-evaluations", controller.history);
  router.get("/api/v1/alert-evaluations/:id", controller.evaluation);
  router.patch(
    acknowledgmentPath,
    controller.checkOrigin,
    json({ limit: "1kb" }),
    invalidAlertJson,
    controller.acknowledge,
  );
  return router;
};
