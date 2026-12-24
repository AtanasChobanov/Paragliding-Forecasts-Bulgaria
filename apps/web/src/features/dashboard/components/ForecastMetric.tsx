import type { DataStatus } from "@paragliding-forecasts/contracts";
import type { ReactNode } from "react";

import type { DisplayConfidence } from "../forecast-presentation.js";
import { ConfidenceIndicator } from "./ConfidenceIndicator.js";
import { DataStatusBadge } from "./DataStatusBadge.js";
import styles from "./ForecastMetric.module.scss";

export interface ForecastMetricProps {
  readonly icon: ReactNode;
  readonly label: string;
  readonly dataStatus: DataStatus;
  readonly confidence: DisplayConfidence;
  readonly unit?: string;
  readonly value: string;
  readonly missingReason?: string | undefined;
}

export const ForecastMetric = ({
  icon,
  label,
  dataStatus,
  confidence,
  unit,
  value,
  missingReason,
}: ForecastMetricProps) => (
  <li className={styles.metric}>
    <div className={styles.metricHeader}>
      <span aria-hidden="true" className={styles.icon}>
        {icon}
      </span>
      <DataStatusBadge compact short status={dataStatus} />
    </div>
    <div className={styles.valueRow}>
      <strong
        className={missingReason === undefined ? styles.value : styles.unavailable}
        title={missingReason}
      >
        {value}
      </strong>
      {unit === undefined ? null : <span className={styles.unit}>{unit}</span>}
    </div>
    <span className={styles.label}>{label}</span>
    <div className={styles.confidence}>
      <ConfidenceIndicator
        accessibleLabel={`${label} confidence`}
        compact
        confidence={confidence}
        label="Conf."
        shortUnavailable
      />
    </div>
  </li>
);
