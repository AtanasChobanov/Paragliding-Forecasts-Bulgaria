import { BrowserRouter } from "react-router-dom";

import { AppRoutes } from "./app/app-routes.js";
import { AppHeader } from "./components/app-header/AppHeader.js";
import type { AlertsApi } from "./services/api/alerts-api.js";
import type { DashboardApi } from "./services/api/dashboard-api.js";
import styles from "./App.module.scss";

export interface AppProps {
  readonly dashboardApi: DashboardApi;
  readonly alertsApi?: AlertsApi;
}

export const App = ({ dashboardApi, alertsApi }: AppProps) => (
  <div className={styles.app}>
    <BrowserRouter>
      <AppHeader alertsApi={alertsApi} />
      <div className={styles.frame}>
        <AppRoutes dashboardApi={dashboardApi} alertsApi={alertsApi} />
      </div>
    </BrowserRouter>
  </div>
);
