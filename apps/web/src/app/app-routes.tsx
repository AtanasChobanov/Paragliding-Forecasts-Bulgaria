import { Route, Routes } from "react-router-dom";

import { AlertEvaluationRoute, Watchlist } from "../features/alerts/Watchlist.js";
import { DashboardRoute } from "../routes/dashboard/dashboard-route.js";
import { ForecastDetailsRoute } from "../routes/forecast-details/forecast-details-route.js";
import type { DashboardApi } from "../services/api/dashboard-api.js";
import type { AlertsApi } from "../services/api/alerts-api.js";

export interface AppRoutesProps {
  readonly dashboardApi: DashboardApi;
  readonly alertsApi?: AlertsApi | undefined;
}

export const AppRoutes = ({ dashboardApi, alertsApi }: AppRoutesProps) => (
  <Routes>
    <Route path="/" element={<DashboardRoute dashboardApi={dashboardApi} />} />
    <Route path="/forecast" element={<ForecastDetailsRoute dashboardApi={dashboardApi} />} />
    {alertsApi === undefined ? null : (
      <>
        <Route path="/watchlist" element={<Watchlist api={alertsApi} />} />
        <Route path="/watchlist/:id" element={<AlertEvaluationRoute api={alertsApi} />} />
      </>
    )}
  </Routes>
);
