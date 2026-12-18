import type { AlertPageQuery } from "@paragliding-forecasts/contracts";

export interface AlertRepository {
  unread(query: AlertPageQuery): unknown;
  history(query: AlertPageQuery): unknown;
  evaluation(id: number): unknown;
  acknowledge(id: number): unknown;
}
