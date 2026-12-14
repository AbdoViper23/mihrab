'use client';

/**
 * Interactive MapLibre GL map for Mihrab mosques.
 *
 * Map data © OpenStreetMap contributors (ODbL) — attribution required.
 * Tiles provided by OpenFreeMap (https://tiles.openfreemap.org/styles/liberty).
 *
 * Load with `next/dynamic(..., { ssr: false })` in Next.js pages so MapLibre
 * only initializes in the browser.
 */

import 'maplibre-gl/dist/maplibre-gl.css';
import { setWorkerUrl } from 'maplibre-gl';

import type { ReactNode } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTheme } from '@/components/shell/theme-toggle';
import Map, {
  AttributionControl,
  Marker,
  NavigationControl,
  Popup,
  type MapLayerMouseEvent,
  type MapRef,
  type ViewStateChangeEvent,
} from 'react-map-gl/maplibre';

export type MosqueMarkerStatus = 'unclaimed' | 'claimed' | 'verified';

export interface MosqueMarker {
  id: string;
  lat: number;
  lng: number;
  label: string;
  status: MosqueMarkerStatus;
}

export interface MosqueMapBounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface MosqueMapProps {
  markers: MosqueMarker[];
  center?: { lat: number; lng: number };
  zoom?: number;
  onMarkerClick?: (id: string) => void;
  onMapClick?: (lat: number, lng: number) => void;
  renderPopup?: (id: string) => ReactNode;
  onMoveEnd?: (bounds: MosqueMapBounds) => void;
  className?: string;
  /**
   * Controlled selection (e.g. a bottom sheet outside the map). Leave undefined to let the
   * map track the clicked marker itself.
   */
  selectedId?: string | null;
  /** Zoom buttons (top-right). Default true. */
  showNavigation?: boolean;
  /**
   * Bump to fly to `center`/`zoom` again even when they haven't changed (e.g. tapping
   * the same city twice after panning away).
   */
  recenterKey?: number;
}

// The bundled MapLibre can't find its worker (webpack turns import.meta.url into
// a file:// path), so serve it ourselves. Copied by scripts/copy-maplibre-worker.mjs.
setWorkerUrl('/vendor/maplibre-gl-worker.mjs');

const OPENFREEMAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
// Dark navy style for dark mode (same tiles, same attribution).
const OPENFREEMAP_STYLE_DARK = 'https://tiles.openfreemap.org/styles/fiord';
const DEFAULT_CENTER = { lat: 30.0444, lng: 31.2357 }; // Cairo
const DEFAULT_ZOOM = 11;

function getMarkerColors(status: MosqueMarkerStatus): {
  fill: string;
  stroke: string;
} {
  if (status === 'claimed' || status === 'verified') {
    return { fill: '#1B2A4A', stroke: '#D4A017' };
  }
  return { fill: '#8A8F9C', stroke: '#FFFFFF' };
}

export function MosqueMap({
  markers,
  center = DEFAULT_CENTER,
  zoom = DEFAULT_ZOOM,
  onMarkerClick,
  onMapClick,
  renderPopup,
  onMoveEnd,
  className,
  selectedId: controlledSelectedId,
  showNavigation = true,
  recenterKey = 0,
}: MosqueMapProps) {
  const theme = useTheme();
  const mapRef = useRef<MapRef | null>(null);
  const [internalSelectedId, setSelectedId] = useState<string | null>(null);
  const selectedId =
    controlledSelectedId !== undefined ? controlledSelectedId : internalSelectedId;
  const lastCenteredRef = useRef<{ lat: number; lng: number; zoom: number; key: number }>({
    lat: center.lat,
    lng: center.lng,
    zoom,
    key: recenterKey,
  });

  useEffect(() => {
    const prev = lastCenteredRef.current;
    if (
      prev.lat === center.lat &&
      prev.lng === center.lng &&
      prev.zoom === zoom &&
      prev.key === recenterKey
    ) {
      return;
    }
    lastCenteredRef.current = { lat: center.lat, lng: center.lng, zoom, key: recenterKey };
    mapRef.current?.flyTo({
      center: [center.lng, center.lat],
      zoom,
      duration: 900,
    });
  }, [center.lat, center.lng, zoom, recenterKey]);

  const selectedMarker =
    selectedId !== null
      ? markers.find((marker) => marker.id === selectedId) ?? null
      : null;

  const handleMapClick = useCallback(
    (event: MapLayerMouseEvent) => {
      setSelectedId(null);
      if (onMapClick) {
        onMapClick(event.lngLat.lat, event.lngLat.lng);
      }
    },
    [onMapClick],
  );

  const handleMoveEnd = useCallback(
    (event: ViewStateChangeEvent) => {
      if (!onMoveEnd) return;
      const bounds = event.target.getBounds();
      if (!bounds) return;
      onMoveEnd({
        south: bounds.getSouth(),
        west: bounds.getWest(),
        north: bounds.getNorth(),
        east: bounds.getEast(),
      });
    },
    [onMoveEnd],
  );

  return (
    <div
      className={
        className
          ? `relative h-full w-full overflow-hidden ${className}`
          : 'relative h-full min-h-[320px] w-full overflow-hidden'
      }
    >
      <Map
        ref={mapRef}
        initialViewState={{
          latitude: center.lat,
          longitude: center.lng,
          zoom,
        }}
        mapStyle={theme === 'dark' ? OPENFREEMAP_STYLE_DARK : OPENFREEMAP_STYLE}
        attributionControl={false}
        onClick={handleMapClick}
        onMoveEnd={handleMoveEnd}
        style={{ width: '100%', height: '100%' }}
      >
        {showNavigation ? <NavigationControl position="top-right" /> : null}
        <AttributionControl compact={false} position="bottom-right" />

        {markers.map((marker) => {
          const { fill, stroke } = getMarkerColors(marker.status);
          const isSelected = marker.id === selectedId;
          const isClaimed = marker.status !== 'unclaimed';

          return (
            <Marker
              key={marker.id}
              latitude={marker.lat}
              longitude={marker.lng}
              anchor="bottom"
              style={{ zIndex: isSelected ? 30 : isClaimed ? 20 : 1 }}
              onClick={(e) => {
                e.originalEvent.stopPropagation();
                setSelectedId(marker.id);
                onMarkerClick?.(marker.id);
              }}
            >
              <button
                type="button"
                aria-label={marker.label}
                title={marker.label}
                className="group relative flex cursor-pointer items-center justify-center border-0 bg-transparent p-0 focus:outline-none"
              >
                <svg
                  width={isSelected ? 34 : 28}
                  height={isSelected ? 42 : 36}
                  viewBox="0 0 28 36"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                  className="drop-shadow-md transition-transform group-hover:scale-110"
                >
                  <path
                    d="M14 1C6.82 1 1 6.82 1 14C1 23.25 14 35 14 35C14 35 27 23.25 27 14C27 6.82 21.18 1 14 1Z"
                    fill={fill}
                    stroke={stroke}
                    strokeWidth="2"
                  />
                  <circle cx="14" cy="13.5" r="4.5" fill={stroke} />
                </svg>
              </button>
            </Marker>
          );
        })}

        {selectedMarker && renderPopup ? (
          <Popup
            latitude={selectedMarker.lat}
            longitude={selectedMarker.lng}
            anchor="top"
            offset={8}
            closeOnClick={false}
            onClose={() => setSelectedId(null)}
          >
            <div className="min-w-[200px] text-start">
              {renderPopup(selectedMarker.id)}
            </div>
          </Popup>
        ) : null}
      </Map>
    </div>
  );
}

export default MosqueMap;
