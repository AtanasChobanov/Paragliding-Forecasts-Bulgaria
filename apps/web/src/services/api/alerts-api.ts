import {
  alertAcknowledgmentSchema,
  alertEvaluationSchema,
  alertHistorySchema,
  unreadAlertsSchema,
  type AlertAcknowledgment,
  type AlertEvaluation,
  type AlertHistory,
  type UnreadAlerts,
} from "@paragliding-forecasts/contracts";

import type { ApiClient } from "./api-client.js";

export interface AlertsApi {
  readonly unread: (signal: AbortSignal, cursor?: string) => Promise<UnreadAlerts>;
  readonly history: (signal: AbortSignal, cursor?: string) => Promise<AlertHistory>;
  readonly evaluation: (id: number, signal: AbortSignal) => Promise<AlertEvaluation>;
  readonly acknowledge: (id: number) => Promise<AlertAcknowledgment>;
}

export const createAlertsApi = (client: ApiClient): AlertsApi => ({
  unread: (signal, cursor) =>
    client.get({
      endpoint: "api/v1/alerts",
      schema: unreadAlertsSchema,
      signal,
      searchParameters:
        cursor === undefined
          ? [["limit", "8"]]
          : [
              ["limit", "8"],
              ["cursor", cursor],
            ],
    }),
  history: (signal, cursor) =>
    client.get({
      endpoint: "api/v1/alert-evaluations",
      schema: alertHistorySchema,
      signal,
      searchParameters: cursor === undefined ? [] : [["cursor", cursor]],
    }),
  evaluation: (id, signal) =>
    client.get({
      endpoint: `api/v1/alert-evaluations/${String(id)}`,
      schema: alertEvaluationSchema,
      signal,
    }),
  acknowledge: (id) =>
    client.patch({
      endpoint: `api/v1/alerts/${String(id)}/acknowledgment`,
      schema: alertAcknowledgmentSchema,
      body: { acknowledged: true },
    }),
});
