import { alertIdParamsSchema, type AlertEvaluation } from "@paragliding-forecasts/contracts";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";

import { ContentState } from "../../components/content-state/ContentState.js";
import type { AlertsApi } from "../../services/api/alerts-api.js";
import {
  formatChancePercent,
  formatConfidence,
  formatDataStatus,
  formatForecastDateLong,
} from "../dashboard/forecast-presentation.js";
import { alertPageOptions, alertRefreshPolicy, watchlistKey } from "./alert-queries.js";
import styles from "./Watchlist.module.scss";

const eventLabels: Record<AlertEvaluation["eventType"], string> = {
  activated: "Signal activated",
  withdrawn: "Signal withdrawn",
  reactivated: "Signal reactivated",
  probability_changed: "Chance changed",
};

const eventReasons: Record<AlertEvaluation["eventType"], string> = {
  activated: "The forecast reached the activation threshold.",
  withdrawn: "The forecast fell below the withdrawal threshold.",
  reactivated: "The forecast reached the activation threshold again.",
  probability_changed:
    "The forecast changed enough since the last notification to trigger an update.",
};

const formatProbability = (value: number) => formatChancePercent(value * 100);
const formatSofia = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Sofia",
  hourCycle: "h23",
});
const formatCycle = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
  hourCycle: "h23",
});

const evaluationPath = (evaluation: AlertEvaluation) => `/watchlist/${String(evaluation.id)}`;

const Probability = ({ evaluation }: { readonly evaluation: AlertEvaluation }) => (
  <span>
    {evaluation.previousProbability === null
      ? formatProbability(evaluation.probability)
      : `${formatProbability(evaluation.previousProbability)} → ${formatProbability(evaluation.probability)}`}
  </span>
);

const AlertList = ({
  evaluations,
  fromBell = false,
  onOpen,
}: {
  readonly evaluations: readonly AlertEvaluation[];
  readonly fromBell?: boolean;
  readonly onOpen?: () => void;
}) => (
  <ul className={styles.list} aria-label={fromBell ? "Unread alerts" : "Alert history"}>
    {evaluations.map((evaluation) => (
      <li key={evaluation.id}>
        <Link
          className={[styles.entry, evaluation.active ? undefined : styles.inactive].join(" ")}
          to={evaluationPath(evaluation)}
          state={fromBell ? { alertId: evaluation.notification?.id } : undefined}
          onClick={onOpen}
        >
          <strong>
            {evaluation.thresholdKm}+ km · {eventLabels[evaluation.eventType]}
          </strong>
          <span>
            {evaluation.site.name} ·{" "}
            <time dateTime={evaluation.targetDate}>
              {formatForecastDateLong(evaluation.targetDate)}
            </time>
          </span>
          <span className={styles.metrics}>
            <Probability evaluation={evaluation} /> · {evaluation.lineage.source} ·{" "}
            {formatConfidence(evaluation.confidence.level)}
          </span>
          {fromBell ? null : (
            <span className={styles.state}>
              {evaluation.active ? "Active" : "Inactive"} ·{" "}
              {evaluation.notification?.acknowledged === false
                ? "Unread"
                : evaluation.notification === null
                  ? "No notification"
                  : "Read"}
            </span>
          )}
        </Link>
      </li>
    ))}
  </ul>
);

const unavailable = <p role="status">The watchlist is unavailable in this mode.</p>;
const listFailure = (retry: () => void) => (
  <ContentState
    variant="error"
    title="Watchlist could not be loaded"
    message="Try loading the alerts again."
    onRetry={retry}
    retryLabel="Retry alerts"
  />
);

const MoreAlerts = ({
  pending,
  onMore,
}: {
  readonly pending: boolean;
  readonly onMore: () => void;
}) => (
  <button className={styles.action} disabled={pending} onClick={onMore} type="button">
    {pending ? "Loading more…" : "Load more alerts"}
  </button>
);

export const AlertBell = ({ api, icon }: { readonly api: AlertsApi; readonly icon: ReactNode }) => {
  const query = useInfiniteQuery(alertPageOptions("unread", api.unread));
  const [open, setOpen] = useState(false);
  const trayId = useId();
  const region = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const first = query.data?.pages[0];
  const count = first?.unreadCount ?? 0;
  const evaluations = query.data?.pages.flatMap((page) => page.items) ?? [];

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    const handleOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !region.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("keydown", handleKey);
    document.addEventListener("pointerdown", handleOutside);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.removeEventListener("pointerdown", handleOutside);
    };
  }, [open]);

  const toggle = () => {
    if (!open) void query.refetch();
    setOpen(!open);
  };

  return (
    <div className={styles.bellRegion} ref={region}>
      <button
        aria-controls={trayId}
        aria-expanded={open}
        aria-label={`Notifications, ${String(count)} unread`}
        className={styles.bellButton}
        onClick={toggle}
        ref={trigger}
        type="button"
      >
        {icon}
        {count > 0 ? (
          <span aria-hidden="true" className={styles.badge}>
            {count}
          </span>
        ) : null}
      </button>
      <section aria-label="Notifications" className={styles.tray} hidden={!open} id={trayId}>
        <h2>Notifications</h2>
        {evaluations.some((item) => item.dataStatus === "mock") ? (
          <p>Mock data · Example alerts</p>
        ) : null}
        {query.isPending ? <p role="status">Loading notifications…</p> : null}
        {query.isError ? listFailure(() => void query.refetch()) : null}
        {first?.status === "unavailable" ? unavailable : null}
        {first?.status === "available" && evaluations.length === 0 ? (
          <p>No unread alerts.</p>
        ) : null}
        {evaluations.length > 0 ? (
          <AlertList
            evaluations={evaluations}
            fromBell
            onOpen={() => {
              setOpen(false);
            }}
          />
        ) : null}
        {query.hasNextPage ? (
          <MoreAlerts
            pending={query.isFetchingNextPage}
            onMore={() => void query.fetchNextPage()}
          />
        ) : null}
      </section>
    </div>
  );
};

export const Watchlist = ({ api }: { readonly api: AlertsApi }) => {
  const query = useInfiniteQuery(alertPageOptions("history", api.history));
  const first = query.data?.pages[0];
  const evaluations = query.data?.pages.flatMap((page) => page.items) ?? [];
  return (
    <main className={styles.page} aria-labelledby="watchlist-title">
      <h1 id="watchlist-title">Alert Watchlist</h1>
      {evaluations.some((item) => item.dataStatus === "mock") ? (
        <p>Mock data · Example alerts</p>
      ) : null}
      {query.isPending ? <p role="status">Loading alert history…</p> : null}
      {query.isError ? listFailure(() => void query.refetch()) : null}
      {first?.status === "unavailable" ? unavailable : null}
      {first?.status === "available" && evaluations.length === 0 ? (
        <p>No alert evaluations yet.</p>
      ) : null}
      {evaluations.length > 0 ? <AlertList evaluations={evaluations} /> : null}
      {query.hasNextPage ? (
        <MoreAlerts pending={query.isFetchingNextPage} onMore={() => void query.fetchNextPage()} />
      ) : null}
    </main>
  );
};

const AlertEvidence = ({ evaluation }: { readonly evaluation: AlertEvaluation }) => {
  const { lineage } = evaluation;
  return (
    <article className={styles.detail}>
      <h2>
        {evaluation.site.name} ·{" "}
        <time dateTime={evaluation.targetDate}>
          {formatForecastDateLong(evaluation.targetDate)}
        </time>
      </h2>
      <p>{eventReasons[evaluation.eventType]}</p>
      <p>
        <Probability evaluation={evaluation} /> · {formatDataStatus(evaluation.dataStatus)} ·{" "}
        {formatConfidence(evaluation.confidence.level)}
      </p>
      {evaluation.confidence.note ? <p>{evaluation.confidence.note}</p> : null}
      <dl className={styles.evidence}>
        <dt>Status</dt>
        <dd>{evaluation.active ? "Active" : "Inactive"}</dd>
        <dt>Notification</dt>
        <dd>
          {evaluation.notification?.acknowledged === false
            ? "Unread"
            : evaluation.notification === null
              ? "Unavailable"
              : "Read"}
        </dd>
        <dt>Forecast source</dt>
        <dd>
          {lineage.source} · D+{lineage.horizonDays}
        </dd>
        <dt>GFS cycle (UTC)</dt>
        <dd>
          <time dateTime={lineage.cycleAtUtc}>
            {formatCycle.format(new Date(lineage.cycleAtUtc))}
          </time>
        </dd>
        <dt>Published (Sofia)</dt>
        <dd>
          <time dateTime={lineage.publishedAtUtc}>
            {formatSofia.format(new Date(lineage.publishedAtUtc))}
          </time>
        </dd>
        <dt>Evaluated (Sofia)</dt>
        <dd>
          <time dateTime={evaluation.createdAtUtc}>
            {formatSofia.format(new Date(evaluation.createdAtUtc))}
          </time>
        </dd>
        <dt>Prediction</dt>
        <dd>{lineage.predictionId}</dd>
        <dt>Publication</dt>
        <dd>{lineage.publicationId}</dd>
        <dt>Weather run</dt>
        <dd>{lineage.weatherRunKey}</dd>
        <dt>XC model</dt>
        <dd>{lineage.xcModelId}</dd>
        <dt>Alert policy</dt>
        <dd>{evaluation.policyVersion}</dd>
      </dl>
    </article>
  );
};

const EvaluationDetail = ({
  api,
  id,
  alertId,
}: {
  readonly api: AlertsApi;
  readonly id: number;
  readonly alertId: number | undefined;
}) => {
  const client = useQueryClient();
  const heading = useRef<HTMLHeadingElement>(null);
  const started = useRef(false);
  const query = useQuery({
    ...alertRefreshPolicy,
    queryKey: [...watchlistKey, "detail", id],
    queryFn: ({ signal }) => api.evaluation(id, signal),
  });
  const [acknowledgmentFailed, setAcknowledgmentFailed] = useState(false);
  const acknowledge = useCallback(
    (notificationId: number) => {
      setAcknowledgmentFailed(false);
      void api.acknowledge(notificationId).then(
        () => client.invalidateQueries({ queryKey: watchlistKey }),
        () => {
          setAcknowledgmentFailed(true);
        },
      );
    },
    [api, client],
  );

  useEffect(() => {
    heading.current?.focus();
  }, []);

  useEffect(() => {
    if (alertId !== undefined && !started.current) {
      started.current = true;
      acknowledge(alertId);
    }
  }, [acknowledge, alertId]);

  const evaluation = query.data;
  return (
    <main className={styles.page} aria-labelledby="alert-detail-title">
      <Link to="/watchlist">Back to Alert Watchlist</Link>
      <h1 id="alert-detail-title" ref={heading} tabIndex={-1}>
        {evaluation === undefined
          ? "Alert evaluation"
          : `${String(evaluation.thresholdKm)}+ km · ${eventLabels[evaluation.eventType]}`}
      </h1>
      {query.isPending ? <p role="status">Loading alert evaluation…</p> : null}
      {query.isError ? listFailure(() => void query.refetch()) : null}
      {evaluation === undefined ? null : <AlertEvidence evaluation={evaluation} />}
      {acknowledgmentFailed && alertId !== undefined ? (
        <ContentState
          variant="error"
          title="Alert is still unread"
          message="The acknowledgment could not be saved."
          onRetry={() => {
            acknowledge(alertId);
          }}
          retryLabel="Retry acknowledgment"
        />
      ) : null}
    </main>
  );
};

export const AlertEvaluationRoute = ({ api }: { readonly api: AlertsApi }) => {
  const parsed = alertIdParamsSchema.safeParse(useParams());
  const location = useLocation();
  const state: unknown = location.state;
  const alertId =
    typeof state === "object" &&
    state !== null &&
    "alertId" in state &&
    typeof state.alertId === "number" &&
    Number.isSafeInteger(state.alertId) &&
    state.alertId > 0
      ? state.alertId
      : undefined;
  if (!parsed.success) {
    return (
      <main className={styles.page}>
        <Link to="/watchlist">Back to Alert Watchlist</Link>
        <h1>Alert evaluation unavailable</h1>
      </main>
    );
  }
  return <EvaluationDetail api={api} id={parsed.data.id} alertId={alertId} key={location.key} />;
};
