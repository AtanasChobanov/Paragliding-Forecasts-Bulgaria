import type { Site, SiteSlug } from "@paragliding-forecasts/contracts";
import {
  divIcon,
  latLngBounds,
  type LeafletEventHandlerFnMap,
  type LatLngBounds,
  type FitBoundsOptions,
} from "leaflet";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { MapContainer, Marker, TileLayer, Tooltip, useMap } from "react-leaflet";

import { getSiteLabelPresentation, openStreetMapStandardProvider } from "../map-provider.js";
import styles from "./SiteMap.module.scss";

export interface SiteMapProps {
  readonly forecastUpdate?: ReactNode;
  readonly onSelectSite: (siteSlug: SiteSlug) => void;
  readonly selectedSite: Site;
  readonly showInstructions?: boolean;
  readonly sites: readonly Site[];
  readonly viewportMode?: "all-sites" | "selected-site";
}

export const createSiteBounds = (sites: readonly Site[]): LatLngBounds =>
  latLngBounds(sites.map((site) => [site.latitude, site.longitude]));

// Vitosha's label extends west of the catalog bounds. The easternmost
// location's label points inward, so it only needs room for its pin.
const allSitesPadding = {
  paddingTopLeft: [86, 58],
  paddingBottomRight: [26, 20],
} satisfies FitBoundsOptions;
const selectedSitePadding = { padding: [28, 28] } satisfies FitBoundsOptions;

const getAllSitesPadding = (height: number): FitBoundsOptions => {
  if (height >= 96) return allSitesPadding;

  // Keep the symbols above their anchors inside short maps and still leave room
  // for the latitude range. Full label padding can exceed the frame height.
  return {
    paddingTopLeft: [38, Math.floor(height * 0.8)],
    paddingBottomRight: [26, Math.floor(height * 0.1)],
  };
};

const usePrefersReducedMotion = (): boolean => {
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");

    const updatePreference = () => {
      setReducedMotion(query.matches);
    };

    query.addEventListener("change", updatePreference);
    return () => {
      query.removeEventListener("change", updatePreference);
    };
  }, []);

  return reducedMotion;
};

interface MapViewportControllerProps {
  readonly selectedSite: Site;
  readonly sites: readonly Site[];
  readonly viewportMode: "all-sites" | "selected-site";
}

const MapViewportController = ({
  selectedSite,
  sites,
  viewportMode,
}: MapViewportControllerProps) => {
  const map = useMap();
  const reducedMotion = usePrefersReducedMotion();
  const siteSignature = sites
    .map((site) => `${String(site.id)}:${String(site.latitude)}:${String(site.longitude)}`)
    .join("|");

  useEffect(() => {
    const selectedOnly = viewportMode === "selected-site";
    const bounds = createSiteBounds(selectedOnly ? [selectedSite] : sites);
    const fit = () => {
      map.invalidateSize({ pan: false });
      map.fitBounds(bounds, {
        animate: false,
        maxZoom: selectedOnly ? 10 : 8,
        ...(selectedOnly ? selectedSitePadding : getAllSitesPadding(map.getSize().y)),
      });
    };
    fit();

    if (!selectedOnly && typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(fit);
      observer.observe(map.getContainer());
      return () => {
        observer.disconnect();
      };
    }
  }, [map, selectedSite, siteSignature, sites, viewportMode]);

  useEffect(() => {
    if (viewportMode === "selected-site") {
      return;
    }

    map.panInside([selectedSite.latitude, selectedSite.longitude], {
      animate: !reducedMotion,
      duration: reducedMotion ? 0 : 0.25,
      ...getAllSitesPadding(map.getSize().y),
    });
  }, [map, reducedMotion, selectedSite.latitude, selectedSite.longitude, viewportMode]);

  return null;
};

interface SiteMarkerProps {
  readonly onSelectSite: (siteSlug: SiteSlug) => void;
  readonly selected: boolean;
  readonly site: Site;
}

const SiteMarker = ({ onSelectSite, selected, site }: SiteMarkerProps) => {
  const icon = useMemo(
    () =>
      divIcon({
        className: [styles.marker, selected ? styles.selectedMarker : undefined]
          .filter((candidate): candidate is string => candidate !== undefined)
          .join(" "),
        html: '<span aria-hidden="true"></span>',
        iconAnchor: [20, 44],
        iconSize: [40, 44],
        tooltipAnchor: [0, -25],
      }),
    [selected],
  );
  const label = getSiteLabelPresentation(site.slug);
  const eventHandlers = useMemo<LeafletEventHandlerFnMap>(
    () => ({
      click: () => {
        onSelectSite(site.slug);
      },
    }),
    [onSelectSite, site.slug],
  );

  return (
    <Marker
      eventHandlers={eventHandlers}
      icon={icon}
      keyboard={false}
      position={[site.latitude, site.longitude]}
      title={`${site.name}${selected ? " (selected)" : ""}`}
    >
      <Tooltip
        className={selected ? styles.selectedTooltip : styles.tooltip}
        direction={label.direction}
        interactive={false}
        offset={label.offset}
        opacity={1}
        permanent
      >
        {site.name}
      </Tooltip>
    </Marker>
  );
};

type TileState = "error" | "loading" | "ready";

const InstructionPin = () => (
  <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24">
    <path d="M12 22s7-6.1 7-13A7 7 0 0 0 5 9c0 6.9 7 13 7 13Z" />
    <circle cx="12" cy="9" r="2.5" />
  </svg>
);

export const SiteMap = ({
  forecastUpdate,
  onSelectSite,
  selectedSite,
  showInstructions = true,
  sites,
  viewportMode = "all-sites",
}: SiteMapProps) => {
  const [tileState, setTileState] = useState<TileState>("loading");
  const bounds = useMemo(() => createSiteBounds(sites), [sites]);
  const tileEventHandlers = useMemo<LeafletEventHandlerFnMap>(
    () => ({
      load: () => {
        setTileState((current) => (current === "error" ? current : "ready"));
      },
      loading: () => {
        setTileState((current) => (current === "error" ? current : "loading"));
      },
      tileerror: () => {
        setTileState("error");
      },
    }),
    [],
  );

  return (
    <div className={styles.region} role="region" aria-label="Interactive forecast location map">
      <div className={styles.mapFrame}>
        <MapContainer
          attributionControl
          bounds={bounds}
          boundsOptions={{
            maxZoom: 8,
            ...(viewportMode === "all-sites" ? allSitesPadding : selectedSitePadding),
          }}
          className={styles.map ?? ""}
          keyboard={false}
          maxZoom={12}
          minZoom={viewportMode === "all-sites" ? 1 : 6}
          zoomSnap={viewportMode === "all-sites" ? 0.25 : 1}
          scrollWheelZoom={false}
          zoomControl
        >
          <TileLayer
            attribution={openStreetMapStandardProvider.attribution}
            eventHandlers={tileEventHandlers}
            maxZoom={openStreetMapStandardProvider.maximumZoom}
            url={openStreetMapStandardProvider.url}
          />
          <MapViewportController
            selectedSite={selectedSite}
            sites={sites}
            viewportMode={viewportMode}
          />
          {sites.map((site) => (
            <SiteMarker
              key={`${String(site.id)}:${site.slug === selectedSite.slug ? "selected" : "idle"}`}
              onSelectSite={onSelectSite}
              selected={site.slug === selectedSite.slug}
              site={site}
            />
          ))}
        </MapContainer>
        {tileState === "loading" ? (
          <p aria-live="polite" className={styles.mapState}>
            Loading basemap…
          </p>
        ) : null}
        {tileState === "error" ? (
          <p className={styles.mapState} role="status">
            The basemap could not be loaded. Location labels and the selector remain available.
          </p>
        ) : null}
        <span
          aria-label="Map orientation: north is at the top"
          className={styles.compass}
          role="img"
        >
          <span aria-hidden="true" className={styles.compassNorth}>
            N
          </span>
          <span aria-hidden="true" className={styles.compassNeedle}>
            <span className={styles.northPointer} />
            <span className={styles.southPointer} />
          </span>
        </span>
      </div>
      {showInstructions || forecastUpdate !== undefined ? (
        <div className={styles.instructions}>
          <InstructionPin />
          {forecastUpdate ?? <span>Select a pin to update the dashboard</span>}
          {showInstructions ? (
            <span className="visually-hidden">
              Select a pin or use the location selector above. Scroll-wheel zoom is disabled; use
              the visible map controls.
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};
