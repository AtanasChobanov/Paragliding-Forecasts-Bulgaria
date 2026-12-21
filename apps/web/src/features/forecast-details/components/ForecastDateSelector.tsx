import type { ForecastDate, ForecastDay } from "@paragliding-forecasts/contracts";
import type { ChangeEvent } from "react";

import { formatForecastDateLong } from "../../dashboard/forecast-presentation.js";
import styles from "./ForecastDateSelector.module.scss";

export interface ForecastDateSelectorProps {
  readonly days: readonly ForecastDay[];
  readonly onSelectDate: (date: ForecastDate) => void;
  readonly selectedDate: ForecastDate;
}

export const ForecastDateSelector = ({
  days,
  onSelectDate,
  selectedDate,
}: ForecastDateSelectorProps) => {
  const handleChange = (event: ChangeEvent<HTMLSelectElement>) => {
    onSelectDate(event.target.value);
  };

  return (
    <div className={styles.field}>
      <label htmlFor="forecast-detail-date-selector">
        <svg aria-hidden="true" className={styles.calendar} viewBox="0 0 24 24">
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M7 3v4M17 3v4M3 10h18M7 14h2m3 0h2m3 0h1M7 17h2m3 0h2" />
        </svg>
        <span className="visually-hidden">Forecast date</span>
      </label>
      <select id="forecast-detail-date-selector" value={selectedDate} onChange={handleChange}>
        {!days.some((day) => day.forecastDate === selectedDate) ? (
          <option value={selectedDate}>
            {formatForecastDateLong(selectedDate)} · Requested date
          </option>
        ) : null}
        {days.map((day) => (
          <option
            disabled={day.availability === "missing"}
            key={day.forecastDate}
            value={day.forecastDate}
          >
            {formatForecastDateLong(day.forecastDate)}
          </option>
        ))}
      </select>
    </div>
  );
};
