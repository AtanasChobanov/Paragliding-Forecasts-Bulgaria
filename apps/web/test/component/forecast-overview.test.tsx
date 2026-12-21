import type { DashboardForecastOutputs, ForecastSummary } from "@paragliding-forecasts/contracts";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";

import { ForecastOverview } from "../../src/features/dashboard/components/ForecastOverview.js";
import { createForecastSummariesResponse, missingMetric } from "../support/dashboard-fixtures.js";

type AvailableSummary = Extract<ForecastSummary, { readonly availability: "available" }>;
type MissingSummary = Extract<ForecastSummary, { readonly availability: "missing" }>;

const renderWithRouter = (content: ReactNode) => render(<MemoryRouter>{content}</MemoryRouter>);

const getAvailableSummary = (): AvailableSummary => {
  const summary = createForecastSummariesResponse().summaries.find(
    (candidate): candidate is AvailableSummary => candidate.availability === "available",
  );

  if (summary === undefined) {
    throw new Error("Expected an available summary fixture.");
  }

  return summary;
};

const getMissingSummary = (): MissingSummary => {
  const summary = createForecastSummariesResponse().summaries.find(
    (candidate): candidate is MissingSummary => candidate.availability === "missing",
  );

  if (summary === undefined) {
    throw new Error("Expected a missing summary fixture.");
  }

  return summary;
};

describe("ForecastOverview", () => {
  it("renders the 100+ km bar above four metrics with individual confidence", () => {
    const summary = getAvailableSummary();
    const outputs = {
      ...summary.outputs,
      chance300KmPct: {
        value: 12,
        dataStatus: "mock",
        confidence: { level: "medium" },
      },
      overdevelopmentRisk: {
        value: "medium",
        dataStatus: "mock",
        confidence: { level: "high" },
      },
    } satisfies DashboardForecastOutputs;
    renderWithRouter(
      <ForecastOverview
        forecastDate="2026-07-18"
        siteName="Sopot"
        summary={{ ...summary, outputs }}
      />,
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "Sopot · Saturday, 18 Jul" }),
    ).toBeVisible();
    expect(screen.queryByText("Mock data")).not.toBeInTheDocument();
    const probability = screen.getByRole("article", { name: "100+ km" });
    expect(within(probability).getByRole("progressbar")).toHaveAttribute("aria-valuenow", "65");
    expect(
      within(probability).getByRole("group", { name: "P100 model confidence. Low confidence" }),
    ).toBeVisible();
    const metrics = screen.getByRole("list", { name: "Forecast metrics" });
    expect(probability.nextElementSibling).toBe(metrics);
    const cards = within(metrics).getAllByRole("listitem");
    expect(cards.map((card) => within(card).getByRole("group").getAttribute("aria-label"))).toEqual(
      [
        "200+ km chance confidence. Low confidence",
        "300+ km chance confidence. Medium confidence",
        "Cloudbase confidence. Low confidence",
        "OD risk confidence. High confidence",
      ],
    );
    expect(within(metrics).getAllByText("Mock")).toHaveLength(4);
    expect(within(metrics).getByText("2,400")).toBeVisible();
    expect(within(metrics).getByText("m MSL")).toBeVisible();
    const info = within(probability).getByRole("button", { name: "100+ km information" });
    fireEvent.focus(info);
    const popup = screen.getByRole("region", { name: "100+ km evidence" });
    expect(info).toHaveAttribute("aria-expanded", "true");
    expect(within(popup).getByText("Synthetic demonstration value.")).toBeVisible();
    fireEvent.keyDown(info, { key: "Escape" });
    expect(info).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("link", { name: "View detailed forecast" })).toHaveAttribute(
      "href",
      "/forecast?site=sopot&date=2026-07-18",
    );
  });

  it("keeps available values while rendering a partial metric as unavailable", () => {
    const available = getAvailableSummary();
    const outputs: DashboardForecastOutputs = {
      ...available.outputs,
      chance100KmPct: { value: 65, dataStatus: "baseline", confidence: { level: "low" } },
      chance200KmPct: missingMetric,
    };

    renderWithRouter(
      <ForecastOverview
        forecastDate="2026-07-18"
        siteName="Sopot"
        summary={{ ...available, outputs }}
      />,
    );

    const metrics = screen.getByRole("list", { name: "Forecast metrics" });
    expect(within(metrics).getByText("2,400")).toBeVisible();
    const probability = screen.getByRole("article", { name: "100+ km" });
    expect(within(probability).getByText("Baseline")).toBeVisible();
    expect(within(metrics).getAllByText("Unavailable")).toHaveLength(3);
    expect(within(metrics).getByTitle(missingMetric.missingReason)).toHaveAttribute(
      "title",
      missingMetric.missingReason,
    );
    expect(
      within(metrics).getByRole("group", {
        name: "200+ km chance confidence. Confidence unavailable",
      }),
    ).toBeVisible();
    expect(within(metrics).queryByText("0")).not.toBeInTheDocument();
  });

  it("renders all metrics and confidence as unavailable without inventing zeros", () => {
    const available = getAvailableSummary();
    const outputs: DashboardForecastOutputs = {
      cloudbase: {
        kind: "missing",
        dataStatus: "missing",
        confidence: null,
        missingReason: missingMetric.missingReason,
      },
      chance100KmPct: missingMetric,
      chance200KmPct: missingMetric,
      chance300KmPct: missingMetric,
      overdevelopmentRisk: missingMetric,
    };

    renderWithRouter(
      <ForecastOverview
        forecastDate="2026-07-18"
        siteName="Sopot"
        summary={{ ...available, outputs }}
      />,
    );

    expect(screen.getAllByRole("group", { name: /Confidence unavailable/u })).toHaveLength(5);
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();
    expect(screen.queryByText("0")).not.toBeInTheDocument();
  });

  it("renders a summary-level missing reason without outputs or metadata", () => {
    renderWithRouter(
      <ForecastOverview
        forecastDate="2026-07-18"
        siteName="Zlatitsa"
        summary={getMissingSummary()}
      />,
    );

    expect(screen.getByText("Forecast unavailable")).toBeVisible();
    expect(screen.getByText("No forecast exists for Zlatitsa on 2026-07-18.")).toBeVisible();
    expect(screen.queryByRole("list", { name: "Forecast metrics" })).not.toBeInTheDocument();
    expect(screen.queryByText("mock-v2")).not.toBeInTheDocument();
  });

  it("treats an omitted summary as partial service content", () => {
    renderWithRouter(
      <ForecastOverview forecastDate="2026-07-18" siteName="Sopot" summary={undefined} />,
    );

    expect(screen.getByText("No summary was returned for the selected location.")).toBeVisible();
    expect(screen.getByText("The service response omitted the selected location.")).toBeVisible();
  });
});
