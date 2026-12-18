import {
  alertIdParamsSchema,
  type AlertEvaluation,
  type AlertEvaluationDetail,
} from "@paragliding-forecasts/contracts";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";

import { ContentState } from "../../components/content-state/ContentState.js";
import type { AlertsApi } from "../../services/api/alerts-api.js";
import { ConfidenceIndicator } from "../dashboard/components/ConfidenceIndicator.js";
import { DataStatusBadge } from "../dashboard/components/DataStatusBadge.js";
import { ForecastChanceProgress } from "../dashboard/components/ForecastChanceProgress.js";
import { RouteIcon } from "../dashboard/components/ForecastIcons.js";
import { formatChancePercent, formatForecastDateLong } from "../dashboard/forecast-presentation.js";
import { alertPageOptions, alertRefreshPolicy, watchlistKey } from "./alert-queries.js";
import { ForecastConditionCards } from "../forecast-details/components/ForecastDetailContent.js";
import { AlertEventIcon, AlertRouteIllustration } from "./AlertIcons.js";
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

const notificationStatus = (evaluation: AlertEvaluation) => {
  if (evaluation.notification === null) return "No notification";
  return evaluation.notification.acknowledged ? "Read" : "Unread";
};

const EventMark = ({ type }: { readonly type: AlertEvaluation["eventType"] }) => (
  <span aria-hidden="true" className={styles.eventMark}>
    <AlertEventIcon type={type} />
  </span>
);

const MarkedDate = ({ date }: { readonly date: string }) => (
  <time dateTime={date}>{formatForecastDateLong(date)}</time>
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
          className={styles.entry ?? ""}
          data-event={evaluation.eventType}
          data-active={evaluation.active}
          to={evaluationPath(evaluation)}
          state={fromBell ? { alertId: evaluation.notification?.id } : undefined}
          onClick={onOpen}
        >
          <span className={styles.entryHeader}>
            <EventMark type={evaluation.eventType} />
            <strong>
              {evaluation.thresholdKm}+ km · {eventLabels[evaluation.eventType]}
            </strong>
            <span className={styles.chevron} aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="m9 6 6 6-6 6" />
              </svg>
            </span>
          </span>
          <span className={styles.location}>
            <strong>{evaluation.site.name}</strong>
            <MarkedDate date={evaluation.targetDate} />
          </span>
          <div className={styles.reading}>
            <span className={styles.readingLabel}>
              <strong>{formatProbability(evaluation.probability)}</strong>
              {evaluation.previousProbability === null ? null : (
                <span>from {formatProbability(evaluation.previousProbability)}</span>
              )}
            </span>
            <ForecastChanceProgress label="forecast chance" value={evaluation.probability * 100} />
          </div>
          <span className={styles.entrySource}>
            {evaluation.lineage.source} · Published{" "}
            <time dateTime={evaluation.lineage.publishedAtUtc}>
              {formatSofia.format(new Date(evaluation.lineage.publishedAtUtc))}
            </time>{" "}
            Sofia
          </span>
          {fromBell ? null : (
            <span className={styles.entryFooter}>
              <span className={styles.state}>
                {evaluation.active ? "Active" : "Inactive"} · {notificationStatus(evaluation)}
              </span>
              <span className={styles.horizon}>D+{evaluation.lineage.horizonDays}</span>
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
        <div className={styles.trayHeading}>
          <span className={styles.trayIcon} aria-hidden="true">
            {icon}
          </span>
          <div>
            <h2>Notifications</h2>
            {evaluations.some((item) => item.dataStatus === "mock") ? (
              <p>Mock data · Example alerts</p>
            ) : null}
          </div>
        </div>
        {query.isPending ? <p role="status">Loading notifications…</p> : null}
        {query.isError ? listFailure(() => void query.refetch()) : null}
        {first?.status === "unavailable" ? unavailable : null}
        {first?.status === "available" && evaluations.length === 0 ? (
          <p className={styles.trayEmpty}>No unread alerts.</p>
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
      <header className={styles.hero}>
        <div className={styles.heroCopy}>
          <h1 id="watchlist-title">Alert Watchlist</h1>
          {evaluations.some((item) => item.dataStatus === "mock") ? (
            <p>Mock data · Example alerts</p>
          ) : null}
        </div>
        <div className={styles.illustration}>
          <AlertRouteIllustration />
        </div>
      </header>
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

const ProbabilityReading = ({
  label,
  probability,
  evidence,
}: {
  readonly label: string;
  readonly probability: number;
  readonly evidence?: ReactNode;
}) => (
  <div className={styles.reading}>
    <div className={styles.probabilityTop}>
      <div className={styles.readingLabel}>
        <strong>{formatProbability(probability)}</strong>
        <span>{label}</span>
      </div>
      {evidence}
    </div>
    <ForecastChanceProgress label={label.toLowerCase()} value={probability * 100} />
  </div>
);

const AlertEvidence = ({ evaluation }: { readonly evaluation: AlertEvaluationDetail }) => {
  const { lineage, confidence, forecastConditions } = evaluation;
  return (
    <div className={styles.detail} data-event={evaluation.eventType}>
      <div className={styles.summaryCards}>
        <section
          className={`${styles.panel ?? ""} ${styles.chancePanel ?? ""}`}
          aria-labelledby="alert-chance-title"
        >
          <div className={styles.panelHeading}>
            <h2 id="alert-chance-title">{evaluation.thresholdKm}+ km chance</h2>
            <DataStatusBadge compact status={evaluation.dataStatus} />
          </div>
          <ProbabilityReading
            label="Current forecast"
            probability={evaluation.probability}
            evidence={
              <div className={styles.probabilityConfidence}>
                <span>Model confidence</span>
                <ConfidenceIndicator
                  accessibleLabel="Model confidence"
                  compact
                  adjacent
                  label={null}
                  confidence={{
                    level: confidence.level,
                    notes: confidence.note ? [confidence.note] : [],
                  }}
                />
              </div>
            }
          />
          {evaluation.previousProbability === null ? null : (
            <div className={styles.previousReading}>
              <ProbabilityReading
                label="Previous notified forecast"
                probability={evaluation.previousProbability}
              />
            </div>
          )}
        </section>
        <ForecastConditionCards conditions={forecastConditions} standalone />
      </div>
      <section className={styles.panel} aria-labelledby="alert-source-title">
        <div className={styles.panelHeading}>
          <h2 id="alert-source-title">Forecast source</h2>
          <span className={styles.sourceLabel}>
            <RouteIcon /> {lineage.source} · D+{lineage.horizonDays}
          </span>
        </div>
        <ol className={styles.timeline}>
          <li>
            <span>GFS cycle (UTC)</span>
            <time dateTime={lineage.cycleAtUtc}>
              {formatCycle.format(new Date(lineage.cycleAtUtc))}
            </time>
          </li>
          <li>
            <span>Published (Sofia)</span>
            <time dateTime={lineage.publishedAtUtc}>
              {formatSofia.format(new Date(lineage.publishedAtUtc))}
            </time>
          </li>
          <li>
            <span>Evaluated (Sofia)</span>
            <time dateTime={evaluation.createdAtUtc}>
              {formatSofia.format(new Date(evaluation.createdAtUtc))}
            </time>
          </li>
        </ol>
        <dl className={styles.references}>
          <div>
            <dt>XC model</dt>
            <dd>{lineage.xcModelId}</dd>
          </div>
          <div>
            <dt>Alert policy</dt>
            <dd>{evaluation.policyVersion}</dd>
          </div>
        </dl>
        <details className={styles.identifiers}>
          <summary>Publication identifiers</summary>
          <dl className={styles.references}>
            <div>
              <dt>Prediction</dt>
              <dd>{lineage.predictionId}</dd>
            </div>
            <div>
              <dt>Publication</dt>
              <dd>{lineage.publicationId}</dd>
            </div>
            <div>
              <dt>Weather run</dt>
              <dd>{lineage.weatherRunKey}</dd>
            </div>
          </dl>
        </details>
      </section>
    </div>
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
      <Link className={styles.backLink ?? ""} to="/watchlist">
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path d="M19 12H5m6-6-6 6 6 6" />
        </svg>
        Back to Alert Watchlist
      </Link>
      <header
        className={`${styles.hero ?? ""} ${styles.eventHero ?? ""}`}
        data-event={evaluation?.eventType}
      >
        {evaluation === undefined ? null : <EventMark type={evaluation.eventType} />}
        <div className={styles.heroCopy}>
          {evaluation === undefined ? null : (
            <p className={styles.detailLocation}>
              {evaluation.site.name} · <MarkedDate date={evaluation.targetDate} />
            </p>
          )}
          <h1 id="alert-detail-title" ref={heading} tabIndex={-1}>
            {evaluation === undefined
              ? "Alert evaluation"
              : `${String(evaluation.thresholdKm)}+ km · ${eventLabels[evaluation.eventType]}`}
          </h1>
          {evaluation === undefined ? null : (
            <>
              <p>{eventReasons[evaluation.eventType]}</p>
              <span className={styles.state}>
                {evaluation.active ? "Active" : "Inactive"} · {notificationStatus(evaluation)}
              </span>
            </>
          )}
        </div>
      </header>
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
