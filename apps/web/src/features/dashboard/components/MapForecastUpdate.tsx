import type { ForecastSummary } from "@paragliding-forecasts/contracts";

import { formatGeneratedAt } from "../forecast-presentation.js";

const cycleDay = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

export const MapForecastUpdate = ({
  summary,
}: {
  readonly summary: ForecastSummary | undefined;
}) => {
  if (summary?.availability !== "available") {
    return (
      <span role="status" aria-label="Forecast update">
        Forecast update missing
      </span>
    );
  }
  const { metadata } = summary;
  return (
    <span role="status" aria-label="Forecast update">
      <strong>{metadata.source}</strong>
      {metadata.mode === "sqlite" ? (
        <>
          {" "}
          · Cycle{" "}
          <time dateTime={metadata.cycleAtUtc}>
            {cycleDay.format(new Date(metadata.cycleAtUtc))} {metadata.cycleAtUtc.slice(11, 13)}Z
          </time>
        </>
      ) : null}
      {" · Published "}
      <time dateTime={summary.generatedAt}>{formatGeneratedAt(summary.generatedAt)}</time>
      {metadata.mode === "sqlite" && (metadata.fromPreviousIssue || summary.updateMissing) ? (
        <>
          {" "}
          · <strong>Newer update missing</strong>
        </>
      ) : null}
    </span>
  );
};
