"use client";

import * as React from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

/**
 * A single plottable point. `index` ties the pin back to its position in the
 * active day's `activities` array so card ↔ marker highlighting stays in sync.
 */
export interface MapMarker {
  index: number;
  lat: number;
  lng: number;
  title: string;
  timeOfDay?: string;
  color: string;
}

export interface ItineraryMapProps {
  /** Markers for the currently-active day. Changing this clears old pins. */
  markers: MapMarker[];
  /** `index` of the highlighted activity, or null. */
  activeIndex: number | null;
  /** Bumped whenever the active day changes — used to re-key the pin layer. */
  dayKey: string;
  /** Fired when a pin is clicked, so the matching card can highlight too. */
  onMarkerSelect?: (index: number) => void;
}

// Dark-canvas raster tiles (Esri "World Dark Gray Base") so the map blends into
// the slate dashboard instead of fighting it with a bright street map. Esri is
// chosen over CARTO because the latter's CDN is unreachable in some networks.
const TILE_URL =
  "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}";
const TILE_ATTRIBUTION =
  'Tiles &copy; <a href="https://www.esri.com/">Esri</a> &mdash; Esri, HERE, Garmin, &copy; OpenStreetMap contributors';
// Esri's Dark Gray Canvas is published up to zoom 16.
const TILE_MAX_ZOOM = 16;

/**
 * Build a crisp teardrop pin as an inline-SVG `divIcon`. Using `divIcon` (vs.
 * the default image marker) sidesteps Leaflet's classic bundler icon-404s and
 * lets us tint each pin by time-of-day and scale/glow the active one.
 */
function createPinIcon(color: string, active: boolean): L.DivIcon {
  const size = active ? 46 : 34;
  const glow = active ? `filter:drop-shadow(0 0 6px ${color});` : "";
  const pulse = active
    ? `<span class="pin-pulse" style="background:${color}"></span>`
    : "";

  const html = `
    <div class="pin" style="width:${size}px;height:${size}px;${glow}">
      ${pulse}
      <svg viewBox="0 0 24 24" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 0C7 0 3 3.8 3 8.8c0 6.4 9 15.2 9 15.2s9-8.8 9-15.2C21 3.8 17 0 12 0z"
              fill="${color}" stroke="rgba(255,255,255,0.9)" stroke-width="1.4"/>
        <circle cx="12" cy="8.8" r="3.1" fill="#0f172a"/>
      </svg>
    </div>`;

  return L.divIcon({
    html,
    className: "pin-wrap",
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size + 6],
  });
}

/**
 * Imperatively drives the Leaflet map in response to React prop changes:
 *  - refits the viewport to the active day's pins whenever the day changes
 *  - flies to the highlighted pin when a card is clicked
 *  - revalidates size on mount (the panel is flex-sized, so Leaflet can
 *    initialise before the container has its final height)
 */
function MapController({
  markers,
  activeIndex,
  dayKey,
}: Pick<ItineraryMapProps, "markers" | "activeIndex" | "dayKey">) {
  const map = useMap();

  React.useEffect(() => {
    // Container may not have its final size on first paint.
    map.invalidateSize();
  }, [map]);

  // Refit to all of the active day's pins when the day (its key) changes.
  React.useEffect(() => {
    map.invalidateSize();
    if (markers.length === 0) return;

    if (markers.length === 1) {
      map.setView([markers[0].lat, markers[0].lng], 14, { animate: true });
      return;
    }

    const bounds = L.latLngBounds(
      markers.map((m) => [m.lat, m.lng] as [number, number]),
    );
    map.fitBounds(bounds, { padding: [64, 64], maxZoom: 15, animate: true });
    // Refit keyed on the day, not marker identity, so streaming pins within
    // the same day don't yank the viewport around on every token.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, dayKey]);

  // Gently fly to the pin whose card was just clicked.
  React.useEffect(() => {
    if (activeIndex == null) return;
    const target = markers.find((m) => m.index === activeIndex);
    if (!target) return;
    map.flyTo([target.lat, target.lng], Math.max(map.getZoom(), 14), {
      duration: 0.6,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, activeIndex]);

  return null;
}

/** Marker wrapper that auto-opens its popup while highlighted. */
function PinMarker({
  marker,
  active,
  onSelect,
}: {
  marker: MapMarker;
  active: boolean;
  onSelect?: (index: number) => void;
}) {
  const ref = React.useRef<L.Marker>(null);

  React.useEffect(() => {
    if (active) ref.current?.openPopup();
  }, [active]);

  return (
    <Marker
      ref={ref}
      position={[marker.lat, marker.lng]}
      icon={createPinIcon(marker.color, active)}
      zIndexOffset={active ? 1000 : 0}
      eventHandlers={{ click: () => onSelect?.(marker.index) }}
    >
      <Popup>
        <span className="pin-popup-title">{marker.title}</span>
        {marker.timeOfDay ? (
          <span className="pin-popup-sub">{marker.timeOfDay}</span>
        ) : null}
      </Popup>
    </Marker>
  );
}

export default function ItineraryMap({
  markers,
  activeIndex,
  dayKey,
  onMarkerSelect,
}: ItineraryMapProps) {
  return (
    <div className="relative h-full w-full">
      {/* Scoped styling for the Leaflet-managed DOM (lives outside React's
          tree) so pins and popups match the dark dashboard. */}
      <style>{`
        .leaflet-container {
          background: #0f172a;
          font-family: inherit;
        }
        /* Leaflet 1.9 sets 'plus-lighter' on tiles to hide sub-pixel seams,
           but that additively blends dark tiles into the dark panel until they
           vanish. Force normal compositing so the basemap always shows. */
        .leaflet-tile { mix-blend-mode: normal !important; }
        .pin-wrap { background: transparent; border: 0; }
        .pin {
          position: relative;
          display: flex;
          align-items: flex-end;
          justify-content: center;
          transition: filter 0.2s ease;
        }
        .pin-pulse {
          position: absolute;
          bottom: 2px;
          left: 50%;
          width: 14px;
          height: 14px;
          margin-left: -7px;
          border-radius: 9999px;
          opacity: 0.55;
          animation: pin-ping 1.6s cubic-bezier(0, 0, 0.2, 1) infinite;
        }
        @keyframes pin-ping {
          0% { transform: scale(1); opacity: 0.55; }
          75%, 100% { transform: scale(3.2); opacity: 0; }
        }
        .leaflet-popup-content-wrapper {
          background: #0f172a;
          color: #f8fafc;
          border: 1px solid #1e293b;
          border-radius: 12px;
          box-shadow: 0 10px 30px rgba(0,0,0,0.45);
        }
        .leaflet-popup-tip { background: #0f172a; border: 1px solid #1e293b; }
        .leaflet-popup-content { margin: 10px 14px; }
        .pin-popup-title { display: block; font-weight: 600; font-size: 13px; }
        .pin-popup-sub {
          display: block;
          margin-top: 2px;
          font-size: 11px;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          color: #94a3b8;
        }
        .leaflet-control-attribution {
          background: rgba(15,23,42,0.7) !important;
          color: #64748b !important;
        }
        .leaflet-control-attribution a { color: #94a3b8 !important; }
        .leaflet-bar a {
          background: #0f172a;
          color: #e2e8f0;
          border-color: #1e293b;
        }
        .leaflet-bar a:hover { background: #1e293b; }
      `}</style>

      <MapContainer
        center={[20, 0]}
        zoom={2}
        scrollWheelZoom
        zoomControl
        className="h-full w-full"
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer
          url={TILE_URL}
          attribution={TILE_ATTRIBUTION}
          maxZoom={TILE_MAX_ZOOM}
        />
        <MapController
          markers={markers}
          activeIndex={activeIndex}
          dayKey={dayKey}
        />
        {markers.map((marker) => (
          <PinMarker
            key={`${dayKey}-${marker.index}`}
            marker={marker}
            active={marker.index === activeIndex}
            onSelect={onMarkerSelect}
          />
        ))}
      </MapContainer>
    </div>
  );
}
