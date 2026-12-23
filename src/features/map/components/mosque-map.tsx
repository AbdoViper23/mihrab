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
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '@/components/shell/theme-toggle';
import type { GeoJSONSource } from 'maplibre-gl';
import Map, {
  AttributionControl,
  Layer,
  Marker,
  NavigationControl,
  Popup,
  Source,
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
  /**
   * Draw the mosques as a clustered GPU layer (numbered bubbles that split as you zoom)
   * instead of one DOM pin each. For the explorer, where hundreds of pins would pile up;
   * the selected mosque is still drawn as a pin on top.
   */
  clustered?: boolean;
}

const SOURCE_ID = 'mosques';
const CLUSTER_LAYER = 'mosque-clusters';
const COUNT_LAYER = 'mosque-cluster-count';
const POINT_LAYER = 'mosque-points';
const INTERACTIVE_LAYERS = [CLUSTER_LAYER, POINT_LAYER];

function Pin({ fill, stroke, selected }: { fill: string; stroke: string; selected: boolean }) {
  return (
    <svg
      width={selected ? 34 : 28}
      height={selected ? 42 : 36}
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
  );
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
  clustered = false,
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

  // Clustered mode: the selected mosque leaves the layer (it is drawn as a pin instead).
  const geojson = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: markers
        .filter((marker) => marker.id !== selectedId)
        .map((marker) => ({
          type: 'Feature' as const,
          properties: {
            id: marker.id,
            claimed: marker.status === 'unclaimed' ? 0 : 1,
          },
          geometry: { type: 'Point' as const, coordinates: [marker.lng, marker.lat] },
        })),
    }),
    [markers, selectedId],
  );
  const [cursor, setCursor] = useState<string | undefined>(undefined);

  const handleMapClick = useCallback(
    (event: MapLayerMouseEvent) => {
      const feature = clustered ? event.features?.[0] : undefined;
      if (feature && feature.layer.id === CLUSTER_LAYER) {
        // Zoom into the bubble until it splits.
        const map = mapRef.current;
        const source = map?.getSource(SOURCE_ID) as GeoJSONSource | undefined;
        const clusterId = Number(feature.properties?.cluster_id);
        const geometry = feature.geometry;
        if (map && source && geometry.type === 'Point') {
          void source
            .getClusterExpansionZoom(clusterId)
            .then((expansionZoom) => {
              map.easeTo({
                center: geometry.coordinates as [number, number],
                zoom: Math.min(expansionZoom, 18),
                duration: 500,
              });
            })
            .catch(() => {});
        }
        return;
      }
      if (feature && feature.layer.id === POINT_LAYER) {
        const id = String(feature.properties?.id ?? '');
        if (id) {
          setSelectedId(id);
          onMarkerClick?.(id);
          return;
        }
      }
      setSelectedId(null);
      if (onMapClick) {
        onMapClick(event.lngLat.lat, event.lngLat.lng);
      }
    },
    [clustered, onMapClick, onMarkerClick],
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
          ? `relative isolate h-full w-full overflow-hidden ${className}`
          : 'relative isolate h-full min-h-[320px] w-full overflow-hidden'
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
        interactiveLayerIds={clustered ? INTERACTIVE_LAYERS : undefined}
        onMouseEnter={clustered ? () => setCursor('pointer') : undefined}
        onMouseLeave={clustered ? () => setCursor(undefined) : undefined}
        cursor={cursor}
        style={{ width: '100%', height: '100%' }}
      >
        {showNavigation ? <NavigationControl position="top-right" /> : null}
        <AttributionControl compact={false} position="bottom-right" />

        {clustered ? (
          <>
            <Source
              id={SOURCE_ID}
              type="geojson"
              data={geojson}
              cluster
              clusterRadius={56}
              clusterMaxZoom={15}
              clusterProperties={{ claimed: ['+', ['get', 'claimed']] }}
            >
              {/* Bubble: navy; a gold ring when it holds at least one claimed mosque. */}
              <Layer
                id={CLUSTER_LAYER}
                type="circle"
                filter={['has', 'point_count']}
                paint={{
                  'circle-color': '#1B2A4A',
                  'circle-radius': ['step', ['get', 'point_count'], 15, 10, 19, 50, 24, 200, 29],
                  'circle-stroke-width': 3,
                  'circle-stroke-color': [
                    'case',
                    ['>', ['get', 'claimed'], 0],
                    '#D4A017',
                    'rgba(255,255,255,0.92)',
                  ],
                }}
              />
              <Layer
                id={COUNT_LAYER}
                type="symbol"
                filter={['has', 'point_count']}
                layout={{
                  'text-field': ['get', 'point_count_abbreviated'],
                  'text-font': ['Noto Sans Bold'],
                  'text-size': 13,
                  'text-allow-overlap': true,
                }}
                paint={{ 'text-color': '#F7F3EA' }}
              />
              {/* Single mosque: claimed ones larger, navy with a gold ring. */}
              <Layer
                id={POINT_LAYER}
                type="circle"
                filter={['!', ['has', 'point_count']]}
                paint={{
                  'circle-color': ['case', ['==', ['get', 'claimed'], 1], '#1B2A4A', '#8A8F9C'],
                  'circle-radius': ['case', ['==', ['get', 'claimed'], 1], 9, 7],
                  'circle-stroke-width': 2.5,
                  'circle-stroke-color': [
                    'case',
                    ['==', ['get', 'claimed'], 1],
                    '#D4A017',
                    '#FFFFFF',
                  ],
                }}
              />
            </Source>
            {selectedMarker ? (
              <Marker
                latitude={selectedMarker.lat}
                longitude={selectedMarker.lng}
                anchor="bottom"
                style={{ zIndex: 30 }}
              >
                <span title={selectedMarker.label} className="group relative flex">
                  <Pin {...getMarkerColors(selectedMarker.status)} selected />
                </span>
              </Marker>
            ) : null}
          </>
        ) : (
          markers.map((marker) => {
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
                  <Pin fill={fill} stroke={stroke} selected={isSelected} />
                </button>
              </Marker>
            );
          })
        )}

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
