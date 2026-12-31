/// <reference types="google.maps" />
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  APILoadingStatus,
  ColorScheme,
  Map as GoogleMap,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Layers, LocateFixed, MapPinOff, Minus, Plus, RefreshCw } from 'lucide-react';
import type { OutdoorActivityType, OutdoorLatLng } from '../../types/calothrix';
import { apiUrl } from '../../utils/apiUrl';
import { ACTIVITY_PROFILES, projectRoutePointsToCanvas } from '../../utils/outdoorMetrics';

const BUILD_TIME_MAPS_API_KEY =
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';
const BUILD_TIME_MAPS_MAP_ID =
  (import.meta.env.VITE_GOOGLE_MAPS_MAP_ID as string | undefined)?.trim() || 'DEMO_MAP_ID';
const MAPS_LIBRARIES: Array<'maps' | 'marker'> = ['maps', 'marker'];

// Neutral fallback before geolocation locks on user coordinates
const DEFAULT_CENTER: OutdoorLatLng = { lat: 12.9716, lng: 77.5946 };
const MIN_ZOOM = 3;
const MAX_ZOOM = 20;
const DEFAULT_GPS_ZOOM = 16;

let cachedPublicMapsConfig: { apiKey: string; mapId: string } | null = BUILD_TIME_MAPS_API_KEY
  ? { apiKey: BUILD_TIME_MAPS_API_KEY, mapId: BUILD_TIME_MAPS_MAP_ID }
  : null;

interface OutdoorLiveMapProps {
  activityType: OutdoorActivityType;
  trackingState: 'idle' | 'active' | 'paused';
  currentPosition: OutdoorLatLng | null;
  routePoints: OutdoorLatLng[];
  permissionState: 'prompt' | 'granted' | 'denied' | 'unsupported';
  recenterSignal: number;
  controlsBottomClassName?: string;
  onRequestLocation: () => void;
  onRecenter: () => void;
  onUseManualMode?: () => void;
  isManualMode?: boolean;
}

function LiveRoutePolyline({
  points,
  accentColor,
}: {
  points: OutdoorLatLng[];
  accentColor: string;
}) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');
  const outerPolylineRef = useRef<google.maps.Polyline | null>(null);
  const innerPolylineRef = useRef<google.maps.Polyline | null>(null);

  useEffect(() => {
    if (!map || !mapsLib) return;

    const outer = new mapsLib.Polyline({
      path: [],
      geodesic: true,
      strokeColor: '#0B0E13',
      strokeOpacity: 0.72,
      strokeWeight: 9,
      zIndex: 10,
    });
    const inner = new mapsLib.Polyline({
      path: [],
      geodesic: true,
      strokeColor: accentColor,
      strokeOpacity: 1,
      strokeWeight: 5,
      zIndex: 11,
    });

    outer.setMap(map);
    inner.setMap(map);
    outerPolylineRef.current = outer;
    innerPolylineRef.current = inner;

    return () => {
      outer.setMap(null);
      inner.setMap(null);
      outerPolylineRef.current = null;
      innerPolylineRef.current = null;
    };
  }, [map, mapsLib]);

  useEffect(() => {
    if (innerPolylineRef.current) {
      innerPolylineRef.current.setOptions({ strokeColor: accentColor });
    }
  }, [accentColor]);

  useEffect(() => {
    if (!outerPolylineRef.current || !innerPolylineRef.current) return;
    outerPolylineRef.current.setPath(points);
    innerPolylineRef.current.setPath(points);
  }, [points]);

  return null;
}

function CameraController({
  currentPosition,
  routePoints,
  followUser,
  recenterSignal,
  bottomPaddingPx = 220,
}: {
  currentPosition: OutdoorLatLng | null;
  routePoints: OutdoorLatLng[];
  followUser: boolean;
  recenterSignal: number;
  bottomPaddingPx?: number;
}) {
  const map = useMap();
  const hasCenteredInitialRef = useRef(false);
  const lastRecenterSignalRef = useRef(recenterSignal);

  useEffect(() => {
    if (!map) return;
    const triggerResize = () => {
      try {
        google.maps.event.trigger(map, 'resize');
      } catch {
        // ignore if event helper unavailable
      }
    };
    const t1 = window.setTimeout(triggerResize, 60);
    const t2 = window.setTimeout(triggerResize, 240);

    let observer: ResizeObserver | null = null;
    const div = map.getDiv?.();
    const target = div?.parentElement ?? div;
    if (target && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => triggerResize());
      observer.observe(target);
    }

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      observer?.disconnect();
    };
  }, [map]);

  // Offset visual center slightly upward so the user's dot isn't hidden under the bottom floating dock
  const panWithDockOffset = useCallback(
    (target: OutdoorLatLng) => {
      if (!map) return;
      map.panTo(target);
      try {
        if (bottomPaddingPx > 0) {
          map.panBy(0, Math.round(bottomPaddingPx * 0.34));
        }
      } catch {
        // ignore panBy error prior to projection load
      }
    },
    [map, bottomPaddingPx]
  );

  useEffect(() => {
    if (!map || !currentPosition) return;
    if (!hasCenteredInitialRef.current) {
      hasCenteredInitialRef.current = true;
      map.setCenter(currentPosition);
      map.setZoom(DEFAULT_GPS_ZOOM);
      window.setTimeout(() => {
        try {
          if (bottomPaddingPx > 0) {
            map.panBy(0, Math.round(bottomPaddingPx * 0.34));
          }
        } catch {
          // ignore
        }
      }, 120);
      return;
    }
    if (followUser) {
      panWithDockOffset(currentPosition);
    }
  }, [map, currentPosition, followUser, bottomPaddingPx, panWithDockOffset]);

  useEffect(() => {
    if (!map || recenterSignal === lastRecenterSignalRef.current) return;
    lastRecenterSignalRef.current = recenterSignal;
    const target =
      currentPosition ?? (routePoints.length > 0 ? routePoints[routePoints.length - 1] : null);
    if (target) {
      hasCenteredInitialRef.current = true;
      const currZoom = map.getZoom() ?? 14;
      if (currZoom < DEFAULT_GPS_ZOOM) {
        map.setZoom(DEFAULT_GPS_ZOOM);
      }
      panWithDockOffset(target);
    }
  }, [map, recenterSignal, currentPosition, routePoints, panWithDockOffset]);

  return null;
}

function DarkMapControls({
  onZoomIn,
  onZoomOut,
  onRecenter,
  onToggleMapType,
  isSatellite,
  canZoomIn,
  canZoomOut,
  bottomClassName,
}: {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onRecenter: () => void;
  onToggleMapType?: () => void;
  isSatellite?: boolean;
  canZoomIn: boolean;
  canZoomOut: boolean;
  bottomClassName: string;
}) {
  return (
    <div
      className={`absolute right-3.5 sm:right-5 z-20 flex flex-col gap-2 ${bottomClassName}`}
    >
      {onToggleMapType && (
        <button
          type="button"
          onClick={onToggleMapType}
          aria-label={isSatellite ? 'Switch to dark street map' : 'Switch to satellite map'}
          title={isSatellite ? 'Street Map' : 'Satellite'}
          className={`w-11 h-11 rounded-full backdrop-blur-md border flex items-center justify-center shadow-lg active:scale-95 transition-all duration-100 ${
            isSatellite
              ? 'bg-[#C2E846] text-[#121316] border-[#C2E846]'
              : 'bg-[#141820]/88 text-white border-white/12 hover:bg-[#1E2430]'
          }`}
        >
          <Layers className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
      )}

      <div className="flex flex-col rounded-2xl overflow-hidden bg-[#141820]/88 backdrop-blur-md border border-white/12 shadow-lg">
        <button
          type="button"
          onClick={onZoomIn}
          disabled={!canZoomIn}
          aria-label="Zoom in map"
          className="w-11 h-11 flex items-center justify-center text-white hover:bg-white/10 disabled:opacity-35 active:scale-95 transition-all border-b border-white/10"
        >
          <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onZoomOut}
          disabled={!canZoomOut}
          aria-label="Zoom out map"
          className="w-11 h-11 flex items-center justify-center text-white hover:bg-white/10 disabled:opacity-35 active:scale-95 transition-all"
        >
          <Minus className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        onClick={onRecenter}
        aria-label="Recenter map to current location"
        className="w-11 h-11 rounded-full bg-[#141820]/90 backdrop-blur-md text-[#54BEF7] border border-white/12 flex items-center justify-center shadow-lg hover:bg-[#1E2430] active:scale-95 transition-all duration-100"
      >
        <LocateFixed className="w-[18px] h-[18px]" aria-hidden="true" />
      </button>
    </div>
  );
}

function LiveGoogleMapControls({
  onRecenter,
  mapTypeId,
  onToggleMapType,
  bottomClassName,
}: {
  onRecenter: () => void;
  mapTypeId: 'roadmap' | 'hybrid';
  onToggleMapType: () => void;
  bottomClassName: string;
}) {
  const map = useMap();

  const handleZoomIn = () => {
    if (!map) return;
    const z = map.getZoom() ?? DEFAULT_GPS_ZOOM;
    map.setZoom(Math.min(MAX_ZOOM, z + 1));
  };

  const handleZoomOut = () => {
    if (!map) return;
    const z = map.getZoom() ?? DEFAULT_GPS_ZOOM;
    map.setZoom(Math.max(MIN_ZOOM, z - 1));
  };

  return (
    <DarkMapControls
      onZoomIn={handleZoomIn}
      onZoomOut={handleZoomOut}
      onRecenter={onRecenter}
      onToggleMapType={onToggleMapType}
      isSatellite={mapTypeId === 'hybrid'}
      canZoomIn
      canZoomOut
      bottomClassName={bottomClassName}
    />
  );
}

function DarkFallbackVectorMap({
  points,
  currentPosition,
  accentColor,
  zoomLevel,
  statusLabel,
  onRetry,
}: {
  points: OutdoorLatLng[];
  currentPosition: OutdoorLatLng | null;
  accentColor: string;
  zoomLevel: number;
  statusLabel?: string;
  onRetry?: () => void;
}) {
  const projected = useMemo(() => {
    const source =
      points.length >= 2 ? points : currentPosition ? [currentPosition] : [];
    return projectRoutePointsToCanvas(source, 400, 620, 64);
  }, [points, currentPosition]);

  const pathD = useMemo(() => {
    if (projected.length < 2) return '';
    return projected.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt[0]} ${pt[1]}`).join(' ');
  }, [projected]);

  const scale = useMemo(() => {
    const delta = zoomLevel - 15;
    return Math.max(0.55, Math.min(2.4, Math.pow(1.16, delta)));
  }, [zoomLevel]);

  const startPt = projected.length >= 2 ? projected[0] : null;
  const endPt =
    projected.length >= 1
      ? projected[projected.length - 1]
      : ([200, 240] as [number, number]);

  return (
    <div className="absolute inset-0 w-full h-full select-none bg-[#0D1117]">
      <svg
        viewBox="0 0 400 620"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        role="img"
        aria-label="Outdoor dark GPS route map"
      >
        <defs>
          <radialGradient id="gpsDotGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.45" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="400" height="620" fill="#0D1117" />

        <g transform={`translate(200 260) scale(${scale}) translate(-200 -260)`}>
          {/* Subtle water channel */}
          <path
            d="M -60 460 C 40 420, 120 490, 220 430 C 310 380, 390 420, 480 390 L 480 440 C 390 470, 300 430, 220 480 C 120 540, 40 470, -60 510 Z"
            fill="#102235"
          />

          {/* Parks / green spaces in muted dark emerald */}
          <rect x="20" y="70" width="96" height="84" rx="14" fill="#13221B" />
          <rect x="270" y="210" width="110" height="92" rx="16" fill="#13221B" />
          <rect x="64" y="340" width="84" height="68" rx="12" fill="#13221B" />

          {/* Urban blocks */}
          <rect x="132" y="90" width="88" height="66" rx="8" fill="#141A23" />
          <rect x="236" y="42" width="124" height="72" rx="8" fill="#141A23" />
          <rect x="16" y="182" width="96" height="106" rx="8" fill="#141A23" />
          <rect x="132" y="178" width="114" height="84" rx="8" fill="#141A23" />
          <rect x="168" y="286" width="84" height="92" rx="8" fill="#141A23" />
          <rect x="280" y="328" width="102" height="62" rx="8" fill="#141A23" />
          <rect x="24" y="510" width="120" height="80" rx="8" fill="#141A23" />
          <rect x="176" y="502" width="140" height="94" rx="8" fill="#141A23" />

          {/* Local streets */}
          <g stroke="#1E2633" strokeWidth="4" strokeLinecap="round" fill="none">
            <path d="M-40 60 L440 40" />
            <path d="M-40 164 L440 150" />
            <path d="M-40 272 L440 258" />
            <path d="M-40 388 L440 374" />
            <path d="M-40 500 L440 486" />
            <path d="M56 -40 L68 680" />
            <path d="M124 -40 L132 680" />
            <path d="M262 -40 L256 680" />
            <path d="M352 -40 L340 680" />
          </g>

          {/* Secondary arterials */}
          <g stroke="#293446" strokeWidth="6" strokeLinecap="round" fill="none">
            <path d="M-40 116 L440 100" />
            <path d="M-40 318 L440 304" />
            <path d="M196 -40 L204 680" />
          </g>

          {/* Primary road highlight */}
          <g stroke="#344156" strokeWidth="8.5" strokeLinecap="round" fill="none">
            <path d="M-40 218 L440 202" />
            <path d="M226 -40 L236 680" />
          </g>
          <g stroke="#222C3C" strokeWidth="5.5" strokeLinecap="round" fill="none">
            <path d="M-40 218 L440 202" />
            <path d="M226 -40 L236 680" />
          </g>

          {/* Recorded route glow */}
          {pathD && (
            <>
              <path
                d={pathD}
                fill="none"
                stroke="#0B0E13"
                strokeWidth={10 / scale}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity="0.85"
              />
              <path
                d={pathD}
                fill="none"
                stroke={accentColor}
                strokeWidth={5 / scale}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          )}

          {startPt && (
            <circle
              cx={startPt[0]}
              cy={startPt[1]}
              r={5 / scale}
              fill="#FFFFFF"
              stroke="#0B0E13"
              strokeWidth={2.5 / scale}
            />
          )}

          {/* Active GPS marker */}
          <g transform={`translate(${endPt[0]}, ${endPt[1]}) scale(${1 / scale})`}>
            <circle cx="0" cy="0" r="30" fill="url(#gpsDotGlow)" />
            <circle cx="0" cy="0" r="14" fill={accentColor} fillOpacity="0.24" />
            <circle cx="0" cy="0" r="7.5" fill={accentColor} stroke="#0B0E13" strokeWidth="2.5" />
          </g>
        </g>
      </svg>

      {(statusLabel || onRetry) && (
        <div className="absolute top-[max(4.5rem,calc(env(safe-area-inset-top)+3.75rem))] left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 whitespace-nowrap">
          {statusLabel && (
            <div className="pointer-events-none rounded-md bg-[#141820]/88 backdrop-blur-md border border-white/12 px-3 py-1 font-label text-[11px] font-medium text-[#D1D5DB] shadow-md">
              {statusLabel}
            </div>
          )}
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="min-h-[44px] rounded-full bg-[#141820]/92 backdrop-blur-md border border-white/12 px-3.5 py-2 font-label text-[11px] font-semibold text-white shadow-md hover:bg-[#1E2430] active:scale-95 transition-all inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" aria-hidden="true" />
              <span>Retry</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function PermissionBanner({
  permissionState,
  isManualMode,
  bottomClassName,
  onRequestLocation,
  onUseManualMode,
}: {
  permissionState: OutdoorLiveMapProps['permissionState'];
  isManualMode?: boolean;
  bottomClassName: string;
  onRequestLocation: () => void;
  onUseManualMode?: () => void;
}) {
  if ((permissionState !== 'denied' && permissionState !== 'unsupported') || isManualMode) {
    return null;
  }

  return (
    <div
      className={`absolute inset-x-3.5 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-md z-20 rounded-2xl bg-[#141820]/95 backdrop-blur-md border border-white/12 p-3 flex items-center justify-between gap-2.5 shadow-xl ${bottomClassName}`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <MapPinOff className="w-4 h-4 text-[#FC7059] shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-label text-xs font-semibold text-white truncate">
            {permissionState === 'unsupported'
              ? 'GPS unavailable on this device'
              : 'Location access needed for live GPS'}
          </p>
          <p className="font-body text-[11px] text-[#9CA3AF] truncate">
            Allow location or switch to indoor mode
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        {permissionState === 'denied' && (
          <button
            type="button"
            onClick={onRequestLocation}
            className="min-h-[44px] px-3.5 rounded-full bg-[#C2E846] text-[#121316] font-label text-xs font-bold"
          >
            Retry GPS
          </button>
        )}
        {onUseManualMode && (
          <button
            type="button"
            onClick={onUseManualMode}
            className="min-h-[44px] px-3.5 rounded-full bg-[#242A35] text-white font-label text-xs font-semibold border border-white/12"
          >
            Indoor
          </button>
        )}
      </div>
    </div>
  );
}

function GoogleMapInner({
  activityType,
  trackingState,
  currentPosition,
  routePoints,
  permissionState,
  recenterSignal,
  controlsBottomClassName = 'bottom-[248px]',
  onRequestLocation,
  onRecenter,
  onUseManualMode,
  isManualMode,
  apiKey,
  mapId,
  externalError,
  isOnline,
  onRetryMap,
}: OutdoorLiveMapProps & {
  apiKey: string;
  mapId: string;
  externalError?: boolean;
  isOnline: boolean;
  onRetryMap: () => void;
}) {
  const status = useApiLoadingStatus();
  const [followUser, setFollowUser] = useState(true);
  const [authFailureTriggered, setAuthFailureTriggered] = useState(false);
  const [fallbackZoom, setFallbackZoom] = useState(15);
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'hybrid'>('roadmap');
  const accentColor = ACTIVITY_PROFILES[activityType].accentColor;

  useEffect(() => {
    const onQuotaOrAuth = () => setAuthFailureTriggered(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaOrAuth);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaOrAuth);
  }, []);

  useEffect(() => {
    if (trackingState === 'active') {
      setFollowUser(true);
    }
  }, [trackingState, recenterSignal]);

  const handleDragStart = useCallback(() => {
    setFollowUser(false);
  }, []);

  const handleRecenterClick = () => {
    setFollowUser(true);
    onRecenter();
  };

  const mapFailed =
    !apiKey ||
    Boolean(externalError) ||
    authFailureTriggered ||
    status === APILoadingStatus.FAILED ||
    status === APILoadingStatus.AUTH_FAILURE;

  const isLoadingApi =
    !mapFailed &&
    (status === APILoadingStatus.LOADING || status === APILoadingStatus.NOT_LOADED);

  const startPoint = routePoints.length >= 2 ? routePoints[0] : null;
  const activePoint =
    currentPosition ?? (routePoints.length > 0 ? routePoints[routePoints.length - 1] : null);

  const failureLabel =
    authFailureTriggered || status === APILoadingStatus.AUTH_FAILURE
      ? 'Map key quota reached'
      : !isOnline
        ? 'Offline map view'
        : 'Map temporarily unavailable';

  return (
    <div className="relative w-full h-full bg-[#0B0E13]">
      {mapFailed ? (
        <>
          <DarkFallbackVectorMap
            points={routePoints}
            currentPosition={currentPosition}
            accentColor={accentColor}
            zoomLevel={fallbackZoom}
            statusLabel={failureLabel}
            onRetry={isOnline ? onRetryMap : undefined}
          />
          <DarkMapControls
            onZoomIn={() => setFallbackZoom((z) => Math.min(MAX_ZOOM, z + 1))}
            onZoomOut={() => setFallbackZoom((z) => Math.max(MIN_ZOOM, z - 1))}
            onRecenter={handleRecenterClick}
            canZoomIn={fallbackZoom < MAX_ZOOM}
            canZoomOut={fallbackZoom > MIN_ZOOM}
            bottomClassName={controlsBottomClassName}
          />
        </>
      ) : (
        <div className="absolute inset-0 w-full h-full bg-[#0B0E13]">
          <GoogleMap
            mapId={mapId}
            colorScheme={ColorScheme.DARK}
            backgroundColor="#0B0E13"
            mapTypeId={mapTypeId}
            defaultCenter={activePoint ?? DEFAULT_CENTER}
            defaultZoom={activePoint ? DEFAULT_GPS_ZOOM : 14}
            minZoom={MIN_ZOOM}
            maxZoom={MAX_ZOOM}
            gestureHandling="greedy"
            scrollwheel
            disableDoubleClickZoom={false}
            disableDefaultUI
            clickableIcons={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            onDragstart={handleDragStart}
            style={{ width: '100%', height: '100%' }}
          >
            <CameraController
              currentPosition={currentPosition}
              routePoints={routePoints}
              followUser={followUser}
              recenterSignal={recenterSignal}
              bottomPaddingPx={220}
            />
            <LiveRoutePolyline points={routePoints} accentColor={accentColor} />

            {startPoint && (
              <AdvancedMarker position={startPoint} title="Start point">
                <div className="w-4 h-4 rounded-full bg-white border-[3px] border-[#0B0E13] shadow-lg" />
              </AdvancedMarker>
            )}

            {activePoint && (
              <AdvancedMarker position={activePoint} title="Current location" zIndex={20}>
                <div className="relative flex items-center justify-center w-9 h-9">
                  <span
                    className="absolute inset-0 rounded-full animate-ping opacity-30"
                    style={{ backgroundColor: accentColor }}
                  />
                  <span
                    className="relative w-4 h-4 rounded-full border-[2.5px] border-[#0B0E13] shadow-lg"
                    style={{ backgroundColor: accentColor }}
                  />
                </div>
              </AdvancedMarker>
            )}

            <LiveGoogleMapControls
              onRecenter={handleRecenterClick}
              mapTypeId={mapTypeId}
              onToggleMapType={() =>
                setMapTypeId((prev) => (prev === 'roadmap' ? 'hybrid' : 'roadmap'))
              }
              bottomClassName={controlsBottomClassName}
            />
          </GoogleMap>

          {isLoadingApi && (
            <div className="pointer-events-none absolute top-[max(4.5rem,calc(env(safe-area-inset-top)+3.75rem))] left-1/2 -translate-x-1/2 z-10 rounded-md bg-[#141820]/90 backdrop-blur-md border border-white/12 px-3 py-1 font-label text-[11px] font-medium text-[#D1D5DB] shadow-md">
              Loading dark map...
            </div>
          )}
        </div>
      )}

      <PermissionBanner
        permissionState={permissionState}
        isManualMode={isManualMode}
        bottomClassName={
          controlsBottomClassName === 'bottom-[248px]'
            ? 'bottom-[260px]'
            : controlsBottomClassName
        }
        onRequestLocation={onRequestLocation}
        onUseManualMode={onUseManualMode}
      />
    </div>
  );
}

export function OutdoorLiveMap(props: OutdoorLiveMapProps) {
  const [fallbackZoom, setFallbackZoom] = useState(15);
  const [providerError, setProviderError] = useState(false);
  const [retryCounter, setRetryCounter] = useState(0);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [publicConfig, setPublicConfig] = useState<{ apiKey: string; mapId: string } | null>(
    () => cachedPublicMapsConfig
  );
  const [configResolved, setConfigResolved] = useState<boolean>(() =>
    Boolean(cachedPublicMapsConfig?.apiKey)
  );

  const controlsBottomClass = props.controlsBottomClassName ?? 'bottom-[248px]';

  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      setProviderError(false);
      setRetryCounter((c) => c + 1);
    };
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (publicConfig?.apiKey) {
      setConfigResolved(true);
      return;
    }

    let cancelled = false;
    void fetch(apiUrl('/api/public-config'))
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json().catch(() => null)) as {
          googleMapsApiKey?: string;
          googleMapsMapId?: string;
        } | null;
      })
      .then((data) => {
        if (cancelled) return;
        const apiKey = (data?.googleMapsApiKey || '').trim();
        const mapId = (data?.googleMapsMapId || '').trim() || BUILD_TIME_MAPS_MAP_ID;
        if (apiKey) {
          cachedPublicMapsConfig = { apiKey, mapId };
          setPublicConfig(cachedPublicMapsConfig);
        }
      })
      .catch(() => {
        // Offline or unreachable backend; resolved state handles clean fallback
      })
      .finally(() => {
        if (!cancelled) setConfigResolved(true);
      });

    return () => {
      cancelled = true;
    };
  }, [publicConfig?.apiKey, retryCounter]);

  const handleProviderError = useCallback(() => {
    setProviderError(true);
  }, []);

  const handleRetryMap = useCallback(() => {
    setProviderError(false);
    setConfigResolved(Boolean(publicConfig?.apiKey));
    setRetryCounter((c) => c + 1);
  }, [publicConfig?.apiKey]);

  const resolvedApiKey = publicConfig?.apiKey || BUILD_TIME_MAPS_API_KEY;
  const resolvedMapId = publicConfig?.mapId || BUILD_TIME_MAPS_MAP_ID;

  if (!resolvedApiKey) {
    const statusLabel = !configResolved
      ? 'Loading dark map...'
      : !isOnline
        ? 'Offline map view'
        : 'Preview map · GPS ready';

    return (
      <div className="relative w-full h-full bg-[#0B0E13]">
        <DarkFallbackVectorMap
          points={props.routePoints}
          currentPosition={props.currentPosition}
          accentColor={ACTIVITY_PROFILES[props.activityType].accentColor}
          zoomLevel={fallbackZoom}
          statusLabel={statusLabel}
          onRetry={configResolved && isOnline ? handleRetryMap : undefined}
        />
        <DarkMapControls
          onZoomIn={() => setFallbackZoom((z) => Math.min(MAX_ZOOM, z + 1))}
          onZoomOut={() => setFallbackZoom((z) => Math.max(MIN_ZOOM, z - 1))}
          onRecenter={props.onRecenter}
          canZoomIn={fallbackZoom < MAX_ZOOM}
          canZoomOut={fallbackZoom > MIN_ZOOM}
          bottomClassName={controlsBottomClass}
        />
        <PermissionBanner
          permissionState={props.permissionState}
          isManualMode={props.isManualMode}
          bottomClassName={
            controlsBottomClass === 'bottom-[248px]'
              ? 'bottom-[260px]'
              : controlsBottomClass
          }
          onRequestLocation={props.onRequestLocation}
          onUseManualMode={props.onUseManualMode}
        />
      </div>
    );
  }

  return (
    <APIProvider
      key={retryCounter}
      apiKey={resolvedApiKey}
      libraries={MAPS_LIBRARIES}
      language="en"
      region="IN"
      onError={handleProviderError}
    >
      <GoogleMapInner
        {...props}
        apiKey={resolvedApiKey}
        mapId={resolvedMapId}
        externalError={providerError}
        isOnline={isOnline}
        onRetryMap={handleRetryMap}
      />
    </APIProvider>
  );
}
