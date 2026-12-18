import type { AlertEvaluation } from "@paragliding-forecasts/contracts";

import { OpportunityIcon } from "../dashboard/components/ForecastIcons.js";

export const AlertEventIcon = ({ type }: { readonly type: AlertEvaluation["eventType"] }) => {
  switch (type) {
    case "activated":
      return <OpportunityIcon />;
    case "withdrawn":
      return (
        <svg viewBox="0 0 24 24">
          <path d="m4 7 6 6 4-3 6 7m-5 0h5v-5" />
        </svg>
      );
    case "reactivated":
      return (
        <svg viewBox="0 0 24 24">
          <path d="M4 13a8 8 0 1 1 2.4 5.7M4 7v6h6" />
        </svg>
      );
    case "probability_changed":
      return (
        <svg viewBox="0 0 24 24">
          <path d="M4 16h16m-4-4 4 4-4 4M20 8H4m4-4L4 8l4 4" />
        </svg>
      );
  }
};

export const AlertRouteIllustration = () => (
  <svg aria-hidden="true" focusable="false" viewBox="0 0 320 140" fill="none">
    <g className="contours" stroke="currentColor" strokeWidth="1">
      <path d="M-23 147C6 43 90 84 130 27c27-39 86-47 133-22 49 25 41 68 90 77" />
      <path d="M-9 152c28-98 109-66 151-117 32-37 74-43 113-20 45 26 39 61 95 78" />
      <path d="M8 157c21-88 105-69 145-115 30-34 61-37 95-17 42 25 43 61 100 80" />
      <path d="M24 161c24-83 102-70 142-111 29-29 54-32 78-14 40 30 55 70 106 81" />
      <path d="M44 161c24-71 101-64 132-104 18-22 45-26 64-9 27 23 48 62 111 80" />
      <path d="M65 161c23-56 95-66 118-94 16-19 35-24 50-8 29 32 56 63 118 76" />
    </g>
    <path
      d="M31 108c28-25 46 7 78-12s26-49 61-41 47 24 86-17"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeDasharray="4 6"
    />
    <g fill="var(--color-primary-soft)" stroke="currentColor" strokeWidth="2">
      <circle cx="31" cy="108" r="5" />
      <circle cx="109" cy="96" r="4" />
      <circle cx="170" cy="55" r="4" />
      <path d="M256 49s-9-9-9-15a9 9 0 0 1 18 0c0 6-9 15-9 15Z" />
      <circle cx="256" cy="34" r="2.5" />
    </g>
  </svg>
);
