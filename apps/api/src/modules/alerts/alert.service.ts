import type { AlertPageQuery } from "@paragliding-forecasts/contracts";
import { AppError } from "../../http/errors/app-error.js";
import type { AlertRepository } from "./alert.repository.js";

const unavailable = { status: "unavailable", items: [], nextCursor: null };
export class AlertService {
  constructor(private readonly repository: AlertRepository | undefined) {}
  unread(query: AlertPageQuery) {
    return this.repository?.unread(query) ?? { ...unavailable, unreadCount: 0 };
  }
  history(query: AlertPageQuery) {
    return this.repository?.history(query) ?? unavailable;
  }
  evaluation(id: number) {
    const result = this.repository?.evaluation(id);
    if (result === undefined)
      throw new AppError({
        code: "ALERT_NOT_FOUND",
        detail: "No watchlist evaluation has this ID.",
      });
    return result;
  }
  acknowledge(id: number) {
    const result = this.repository?.acknowledge(id);
    if (result === undefined)
      throw new AppError({
        code: "ALERT_NOT_FOUND",
        detail: "No daily watchlist alert has this ID.",
      });
    return result;
  }
}
