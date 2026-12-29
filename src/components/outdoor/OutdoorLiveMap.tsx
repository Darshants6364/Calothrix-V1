/// <reference types="google.maps" />
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  APILoadingStatus,
  Map as GoogleMap,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { LocateFixed, MapPinOff, Minus, Plus } from 'lucide-react';
import type { OutdoorActivityType, OutdoorLatLng } from '../../types/calothrix';
import { ACTIVITY_PROFILES, projectRoutePointsToCanvas } from '../../utils/outdoorMetrics';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';
const MAPS_MAP_ID = (import.meta.env.VITE_GOOGLE_MAPS_MAP_ID as string | undefined)?.trim() || 'DEMO_MAP_ID';

// Neutral initial viewport before the first GPS fix arrives
const DEFAULT_CENTER: OutdoorLatLng = { lat: 37.7749, lng: -122.4194 };
const MIN_ZOOM = 3;
const MAX_ZOOM = 20;
const DEFAULT_GPS_ZOOM = 16;

function detectWebGLSupport(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      typeof window !== 'undefined' &&
        'WebGL2RenderingContext' in window &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

interface OutdoorLiveMapProps {
  activityType: OutdoorActivityType;
  trackingState: 'idle' | 'active' | 'paused';
  currentPosition: OutdoorLatLng | null;
  routePoints: OutdoorLatLng[];
  permissionState: 'prompt' | 'granted' | 'denied' | 'unsupported';
  recenterSignal: number;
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
      strokeColor: '#0E1116',
      strokeOpacity: 0.85,
      strokeWeight: 9,
      zIndex: 10,
    });
    const inner = new mapsLib.Polyline({
      path: [],
      geodesic: true,
      strokeColor: accentColor,
      strokeOpacity: 1,
      strokeWeight: 4.5,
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
}: {
  currentPosition: OutdoorLatLng | null;
  routePoints: OutdoorLatLng[];
  followUser: boolean;
  recenterSignal: number;
}) {
  const map = useMap();
  const hasCenteredInitialRef = useRef(false);
  const lastRecenterSignalRef = useRef(recenterSignal);

  // Trigger map resize after mount / layout animation settles so tiles always fill viewport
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

  useEffect(() => {
    if (!map || !currentPosition) return;
    if (!hasCenteredInitialRef.current) {
      hasCenteredInitialRef.current = true;
      map.setCenter(currentPosition);
      map.setZoom(DEFAULT_GPS_ZOOM);
      return;
    }
    if (followUser) {
      map.panTo(currentPosition);
    }
  }, [map, currentPosition, followUser]);

  useEffect(() => {
    if (!map || recenterSignal === lastRecenterSignalRef.current) return;
    lastRecenterSignalRef.current = recenterSignal;
    if (currentPosition) {
      map.panTo(currentPosition);
      const currZoom = map.getZoom() ?? 15;
      if (currZoom < 15) map.setZoom(DEFAULT_GPS_ZOOM);
    } else if (routePoints.length > 0) {
      map.panTo(routePoints[routePoints.length - 1]);
      map.setZoom(DEFAULT_GPS_ZOOM);
    }
  }, [map, recenterSignal, currentPosition, routePoints]);

  return null;
}

function FallbackVectorMap({
  points,
  currentPosition,
  accentColor,
  zoomLevel,
  statusLabel,
}: {
  points: OutdoorLatLng[];
  currentPosition: OutdoorLatLng | null;
  accentColor: string;
  zoomLevel: number;
  statusLabel?: string;
}) {
  const projected = useMemo(() => {
    const source =
      points.length >= 2
        ? points
        : currentPosition
          ? [currentPosition]
          : [];
    return projectRoutePointsToCanvas(source, 360, 300, 56);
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
  const endPt = projected.length >= 1 ? projected[projected.length - 1] : ([180, 150] as [number, number]);

  return (
    <div className="absolute inset-0 w-full h-full select-none bg-[#12161E]">
      <svg
        viewBox="0 0 360 300"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        role="img"
        aria-label="Outdoor GPS route map"
      >
        <rect width="360" height="300" fill="#12161E" />
        <g transform={`translate(180 150) scale(${scale}) translate(-180 -150)`}>
          {/* Subtle city blocks & green park zones so fallback never reads as blank */}
          <rect x="26" y="24" width="84" height="58" rx="8" fill="#172421" />
          <rect x="224" y="168" width="96" height="68" rx="8" fill="#172421" />
          <rect x="122" y="96" width="82" height="56" rx="6" fill="#181D27" />
          <rect x="218" y="34" width="102" height="48" rx="6" fill="#181D27" />
          <rect x="34" y="176" width="76" height="72" rx="6" fill="#181D27" />

          {/* Secondary street grid */}
          <g stroke="#242B38" strokeWidth="1.5" fill="none">
            <path d="M-40 42 L400 26" />
            <path d="M-40 96 L400 84" />
            <path d="M-40 162 L400 150" />
            <path d="M-40 226 L400 214" />
            <path d="M58 -30 L74 330" />
            <path d="M120 -30 L130 330" />
            <path d="M214 -30 L206 330" />
            <path d="M298 -30 L282 330" />
          </g>

          {/* Primary arterial avenues */}
          <g stroke="#323C4E" strokeWidth="3.2" fill="none">
            <path d="M-40 128 L400 118" />
            <path d="M168 -30 L174 330" />
          </g>

          {pathD && (
            <>
              <path
                d={pathD}
                fill="none"
                stroke="#0E1116"
                strokeWidth={8 / scale}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={pathD}
                fill="none"
                stroke={accentColor}
                strokeWidth={4 / scale}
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
              fill="#121316"
              stroke="#FFFFFF"
              strokeWidth={2.5 / scale}
            />
          )}
          <g transform={`translate(${endPt[0]}, ${endPt[1]}) scale(${1 / scale})`}>
            <circle cx="0" cy="0" r="18" fill="#54BEF7" fillOpacity="0.22" />
            <circle cx="0" cy="0" r="7" fill="#54BEF7" stroke="#FFFFFF" strokeWidth="2.5" />
          </g>
        </g>
      </svg>
      {statusLabel && (
        <div className="pointer-events-none absolute top-3 left-3 rounded-full bg-[#191B1F]/90 border border-[#2C3038] px-3 py-1 font-label text-[11px] font-medium text-[#A1A6B0]">
          {statusLabel}
        </div>
      )}
    </div>
  );
}

function MapControlsOverlay({
  onZoomIn,
  onZoomOut,
  onRecenter,
  canZoomIn,
  canZoomOut,
}: {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onRecenter: () => void;
  canZoomIn: boolean;
  canZoomOut: boolean;
}) {
  return (
    <div className="absolute bottom-3 right-3 z-10 flex flex-col gap-2">
      <div className="flex flex-col rounded-2xl overflow-hidden bg-[#202328]/95 border border-[#2C3038] shadow-lg backdrop-blur-sm">
        <button
          type="button"
          onClick={onZoomIn}
          disabled={!canZoomIn}
          aria-label="Zoom in map"
          className="w-10 h-10 flex items-center justify-center text-white hover:bg-[#2A2D34] disabled:opacity-40 active:scale-95 transition-all border-b border-[#2C3038]"
        >
          <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onZoomOut}
          disabled={!canZoomOut}
          aria-label="Zoom out map"
          className="w-10 h-10 flex items-center justify-center text-white hover:bg-[#2A2D34] disabled:opacity-40 active:scale-95 transition-all"
        >
          <Minus className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        onClick={onRecenter}
        aria-label="Recenter map to current location"
        className="w-10 h-10 rounded-full bg-[#202328]/95 text-[#54BEF7] border border-[#2C3038] flex items-center justify-center shadow-lg hover:bg-[#2A2D34] active:scale-95 transition-transform duration-100 backdrop-blur-sm"
      >
        <LocateFixed className="w-[18px] h-[18px]" aria-hidden="true" />
      </button>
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
  onRequestLocation,
  onRecenter,
  onUseManualMode,
  isManualMode,
  externalError,
}: OutdoorLiveMapProps & { externalError?: boolean }) {
  const status = useApiLoadingStatus();
  const map = useMap();
  const [followUser, setFollowUser] = useState(true);
  const [tilesLoaded, setTilesLoaded] = useState(false);
  const [authFailureTriggered, setAuthFailureTriggered] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<number>(currentPosition ? DEFAULT_GPS_ZOOM : 13);
  const [supportsWebGL] = useState<boolean>(() => detectWebGLSupport());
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

  const handleZoomChanged = useCallback(() => {
    if (!map) return;
    const z = map.getZoom();
    if (typeof z === 'number' && Number.isFinite(z)) {
      setZoomLevel(z);
    }
  }, [map]);

  const handleZoomIn = useCallback(() => {
    if (map) {
      const current = map.getZoom() ?? zoomLevel;
      const next = Math.min(MAX_ZOOM, Math.round(current) + 1);
      map.setZoom(next);
      setZoomLevel(next);
    } else {
      setZoomLevel((z) => Math.min(MAX_ZOOM, z + 1));
    }
  }, [map, zoomLevel]);

  const handleZoomOut = useCallback(() => {
    if (map) {
      const current = map.getZoom() ?? zoomLevel;
      const next = Math.max(MIN_ZOOM, Math.round(current) - 1);
      map.setZoom(next);
      setZoomLevel(next);
    } else {
      setZoomLevel((z) => Math.max(MIN_ZOOM, z - 1));
    }
  }, [map, zoomLevel]);

  const handleRecenterClick = () => {
    setFollowUser(true);
    onRecenter();
  };

  const mapFailed =
    !MAPS_API_KEY ||
    Boolean(externalError) ||
    authFailureTriggered ||
    status === APILoadingStatus.FAILED ||
    status === APILoadingStatus.AUTH_FAILURE;

  const startPoint = routePoints.length >= 2 ? routePoints[0] : null;
  const activePoint = currentPosition ?? (routePoints.length > 0 ? routePoints[routePoints.length - 1] : null);

  return (
    <div className="relative w-full h-full min-h-[300px] sm:min-h-[340px]">
      {mapFailed ? (
        <FallbackVectorMap
          points={routePoints}
          currentPosition={currentPosition}
          accentColor={accentColor}
          zoomLevel={zoomLevel}
          statusLabel={authFailureTriggered ? 'Map key quota reached' : 'Offline map view'}
        />
      ) : (
        <div className="absolute inset-0 w-full h-full">
          <GoogleMap
            mapId={MAPS_MAP_ID}
            colorScheme="DARK"
            renderingType={supportsWebGL ? 'VECTOR' : 'RASTER'}
            defaultCenter={activePoint ?? DEFAULT_CENTER}
            defaultZoom={activePoint ? DEFAULT_GPS_ZOOM : 13}
            minZoom={MIN_ZOOM}
            maxZoom={MAX_ZOOM}
            gestureHandling="greedy"
            scrollwheel
            disableDoubleClickZoom={false}
            disableDefaultUI
            clickableIcons={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            onDragstart={handleDragStart}
            onZoomChanged={handleZoomChanged}
            onTilesLoaded={() => setTilesLoaded(true)}
            style={{ width: '100%', height: '100%' }}
          >
            <CameraController
              currentPosition={currentPosition}
              routePoints={routePoints}
              followUser={followUser}
              recenterSignal={recenterSignal}
            />
            <LiveRoutePolyline points={routePoints} accentColor={accentColor} />

            {startPoint && (
              <AdvancedMarker position={startPoint} title="Start point">
                <div className="w-3.5 h-3.5 rounded-full bg-[#121316] border-[2.5px] border-white shadow-md" />
              </AdvancedMarker>
            )}

            {activePoint && (
              <AdvancedMarker position={activePoint} title="Current location" zIndex={20}>
                <div className="relative flex items-center justify-center w-8 h-8">
                  <span className="absolute inset-0 rounded-full bg-[#54BEF7]/30 animate-ping" />
                  <span className="relative w-4 h-4 rounded-full bg-[#54BEF7] border-[2.5px] border-white shadow-lg" />
                </div>
              </AdvancedMarker>
            )}
          </GoogleMap>

          {!tilesLoaded && (
            <div className="pointer-events-none absolute top-3 left-3 z-10 rounded-full bg-[#191B1F]/85 backdrop-blur-sm border border-[#2C3038] px-3 py-1 font-label text-[11px] font-medium text-[#A1A6B0]">
              Loading map...
            </div>
          )}
        </div>
      )}

      {/* Non-intrusive location access banner only when permission denied or unsupported */}
      {(permissionState === 'denied' || permissionState === 'unsupported') && !isManualMode && (
        <div className="absolute inset-x-3 top-3 z-20 rounded-2xl bg-[#191B1F]/95 backdrop-blur-md border border-[#2C3038] p-3 flex items-center justify-between gap-2.5 shadow-lg">
          <div className="flex items-center gap-2.5 min-w-0">
            <MapPinOff className="w-4 h-4 text-[#FC7059] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-label text-xs font-semibold text-white truncate">
                {permissionState === 'unsupported'
                  ? 'GPS unavailable on this device'
                  : 'Location access needed for live GPS'}
              </p>
              <p className="font-body text-[11px] text-[#A1A6B0] truncate">
                Enable location or switch to indoor pace mode
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {permissionState === 'denied' && (
              <button
                type="button"
                onClick={onRequestLocation}
                className="min-h-8 px-2.5 rounded-full bg-white text-[#121316] font-label text-[11px] font-semibold"
              >
                Retry GPS
              </button>
            )}
            {onUseManualMode && (
              <button
                type="button"
                onClick={onUseManualMode}
                className="min-h-8 px-2.5 rounded-full bg-[#2A2D34] text-white font-label text-[11px] font-semibold border border-[#3A3F4A]"
              >
                Indoor
              </button>
            )}
          </div>
        </div>
      )}

      <MapControlsOverlay
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onRecenter={handleRecenterClick}
        canZoomIn={zoomLevel < MAX_ZOOM}
        canZoomOut={zoomLevel > MIN_ZOOM}
      />
    </div>
  );
}

export function OutdoorLiveMap(props: OutdoorLiveMapProps) {
  const [fallbackZoom, setFallbackZoom] = useState(15);
  const [providerError, setProviderError] = useState(false);

  if (!MAPS_API_KEY) {
    return (
      <div className="relative w-full h-full min-h-[300px] sm:min-h-[340px]">
        <FallbackVectorMap
          points={props.routePoints}
          currentPosition={props.currentPosition}
          accentColor={ACTIVITY_PROFILES[props.activityType].accentColor}
          zoomLevel={fallbackZoom}
          statusLabel="Offline map view"
        />
        <MapControlsOverlay
          onZoomIn={() => setFallbackZoom((z) => Math.min(MAX_ZOOM, z + 1))}
          onZoomOut={() => setFallbackZoom((z) => Math.max(MIN_ZOOM, z - 1))}
          onRecenter={props.onRecenter}
          canZoomIn={fallbackZoom < MAX_ZOOM}
          canZoomOut={fallbackZoom > MIN_ZOOM}
        />
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      libraries={['maps', 'marker', 'core']}
      language="en"
      region="US"
      onError={() => setProviderError(true)}
    >
      <GoogleMapInner {...props} externalError={providerError} />
    </APIProvider>
  );
}
