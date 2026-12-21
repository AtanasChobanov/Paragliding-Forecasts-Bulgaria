import { NavLink } from "react-router-dom";

import { AlertBell } from "../../features/alerts/Watchlist.js";
import type { AlertsApi } from "../../services/api/alerts-api.js";
import styles from "./AppHeader.module.scss";
import { FlightIcon } from "../../features/dashboard/components/ForecastIcons.js";

const BellMark = () => (
  <svg aria-hidden="true" className={styles.bell} focusable="false" viewBox="0 0 24 24">
    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z" />
    <path d="M10 21h4" />
  </svg>
);

export const AppHeader = ({ alertsApi }: { readonly alertsApi?: AlertsApi | undefined } = {}) => (
  <header className={styles.header}>
    <div className={styles.brand} aria-label="XC Forecast">
      <FlightIcon className={styles.mark} />
      <span>XC Forecast</span>
    </div>
    <span aria-hidden="true" className={styles.divider} />
    {alertsApi === undefined ? (
      <span className={styles.currentSection}>Dashboard</span>
    ) : (
      <>
        <nav className={styles.navigation} aria-label="Main navigation">
          <NavLink className={styles.navLink ?? ""} to="/" end>
            Dashboard
          </NavLink>
          <NavLink className={styles.navLink ?? ""} to="/watchlist">
            Alert Watchlist
          </NavLink>
        </nav>
        <AlertBell api={alertsApi} icon={<BellMark />} />
      </>
    )}
    <p className="visually-hidden">
      <strong>Decision support only</strong>
      <span>Not aviation weather</span>
    </p>
  </header>
);
