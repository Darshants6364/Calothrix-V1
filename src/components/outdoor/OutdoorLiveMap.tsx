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
import { LocateFixed, MapPinOff, Minus, Plus, RefreshCw } from 'lucide-react';
import type { OutdoorActivityType, OutdoorLatLng } from '../../types/calothrix';
import { apiUrl } from '../../utils/apiUrl';
import { ACTIVITY_PROFILES, projectRoutePointsToCanvas } from '../../utils/outdoorMetrics';

const BUILD_TIME_MAPS_API_KEY =
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';
const BUILD_TIME_MAPS_MAP_ID =
  (import.meta.env.VITE_GOOGLE_MAPS_MAP_ID as string | undefined)?.trim() || 'DEMO_MAP_ID';
const MAPS_LIBRARIES: Array<'maps' | 'marker'> = ['maps', 'marker'];

// Neutral world-friendly fallback before geolocation locks on user coordinates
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
      strokeColor: '#FFFFFF',
      strokeOpacity: 0.95,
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
}: {
  currentPosition: OutdoorLatLng | null;
  routePoints: OutdoorLatLng[];
  followUser: boolean;
  recenterSignal: number;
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
    const target =
      currentPosition ?? (routePoints.length > 0 ? routePoints[routePoints.length - 1] : null);
    if (target) {
      hasCenteredInitialRef.current = true;
      map.panTo(target);
      const currZoom = map.getZoom() ?? 14;
      if (currZoom < DEFAULT_GPS_ZOOM) {
        map.setZoom(DEFAULT_GPS_ZOOM);
      }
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
  const endPt =
    projected.length >= 1 ? projected[projected.length - 1] : ([180, 150] as [number, number]);

  return (
    <div className="absolute inset-0 w-full h-full select-none bg-[#EFECE6]">
      <svg
        viewBox="0 0 360 300"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        role="img"
        aria-label="Outdoor GPS route map"
      >
        <rect width="360" height="300" fill="#EFECE6" />
        <g transform={`translate(180 150) scale(${scale}) translate(-180 -150)`}>
          <rect x="26" y="24" width="84" height="58" rx="8" fill="#CFE8BE" />
          <rect x="224" y="168" width="96" height="68" rx="8" fill="#CFE8BE" />
          <rect x="122" y="96" width="82" height="56" rx="6" fill="#E4E0D8" />
          <rect x="218" y="34" width="102" height="48" rx="6" fill="#E4E0D8" />
          <rect x="34" y="176" width="76" height="72" rx="6" fill="#E4E0D8" />

          <g stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" fill="none">
            <path d="M-40 42 L400 26" />
            <path d="M-40 96 L400 84" />
            <path d="M-40 162 L400 150" />
            <path d="M-40 226 L400 214" />
            <path d="M58 -30 L74 330" />
            <path d="M120 -30 L130 330" />
            <path d="M214 -30 L206 330" />
            <path d="M298 -30 L282 330" />
          </g>

          <g stroke="#FCE181" strokeWidth="7" strokeLinecap="round" fill="none">
            <path d="M-40 128 L400 118" />
            <path d="M168 -30 L174 330" />
          </g>

          {pathD && (
            <>
              <path
                d={pathD}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={9 / scale}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={pathD}
                fill="none"
                stroke={accentColor}
                strokeWidth={4.5 / scale}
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
            <circle cx="0" cy="0" r="18" fill="#0284C7" fillOpacity="0.2" />
            <circle cx="0" cy="0" r="7" fill="#0284C7" stroke="#FFFFFF" strokeWidth="2.5" />
          </g>
        </g>
      </svg>
      {(statusLabel || onRetry) && (
        <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5">
          {statusLabel && (
            <div className="pointer-events-none rounded-full bg-white/95 border border-black/10 px-3 py-1 font-label text-[11px] font-medium text-[#141619] shadow-sm">
              {statusLabel}
            </div>
          )}
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="rounded-full bg-white/95 border border-black/10 px-2.5 py-1 font-label text-[11px] font-semibold text-[#0284C7] shadow-sm hover:bg-white active:scale-95 transition-all inline-flex items-center gap-1"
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

function FallbackZoomControls({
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
      <div className="flex flex-col rounded-2xl overflow-hidden bg-white/95 border border-black/10 shadow-md">
        <button
          type="button"
          onClick={onZoomIn}
          disabled={!canZoomIn}
          aria-label="Zoom in map"
          className="w-10 h-10 flex items-center justify-center text-[#141619] hover:bg-black/5 disabled:opacity-40 active:scale-95 transition-all border-b border-black/10"
        >
          <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onZoomOut}
          disabled={!canZoomOut}
          aria-label="Zoom out map"
          className="w-10 h-10 flex items-center justify-center text-[#141619] hover:bg-black/5 disabled:opacity-40 active:scale-95 transition-all"
        >
          <Minus className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
      </div>

      <button
        type="button"
        onClick={onRecenter}
        aria-label="Recenter map to current location"
        className="w-10 h-10 rounded-full bg-white/95 text-[#0284C7] border border-black/10 flex items-center justify-center shadow-md hover:bg-white active:scale-95 transition-transform duration-100"
      >
        <LocateFixed className="w-[18px] h-[18px]" aria-hidden="true" />
      </button>
    </div>
  );
}

function PermissionBanner({
  permissionState,
  isManualMode,
  onRequestLocation,
  onUseManualMode,
}: {
  permissionState: OutdoorLiveMapProps['permissionState'];
  isManualMode?: boolean;
  onRequestLocation: () => void;
  onUseManualMode?: () => void;
}) {
  if ((permissionState !== 'denied' && permissionState !== 'unsupported') || isManualMode) {
    return null;
  }

  return (
    <div className="absolute inset-x-3 bottom-12 z-20 rounded-2xl bg-[#191B1F]/95 backdrop-blur-md border border-[#2C3038] p-3 flex items-center justify-between gap-2.5 shadow-lg">
      <div className="flex items-center gap-2.5 min-w-0">
        <MapPinOff className="w-4 h-4 text-[#FC7059] shrink-0" aria-hidden="true" />
        <div className="min-w-0">
          <p className="font-label text-xs font-semibold text-white truncate">
            {permissionState === 'unsupported'
              ? 'GPS unavailable on this device'
              : 'Location access needed for live GPS'}
          </p>
          <p className="font-body text-[11px] text-[#A1A6B0] truncate">
            Allow location or switch to indoor pace mode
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

  const failureLabel = authFailureTriggered || status === APILoadingStatus.AUTH_FAILURE
    ? 'Map key quota reached'
    : !isOnline
      ? 'Offline map view'
      : 'Map temporarily unavailable';

  return (
    <div className="relative w-full h-full min-h-[300px] sm:min-h-[340px] bg-[#EFECE6]">
      {mapFailed ? (
        <>
          <FallbackVectorMap
            points={routePoints}
            currentPosition={currentPosition}
            accentColor={accentColor}
            zoomLevel={fallbackZoom}
            statusLabel={failureLabel}
            onRetry={isOnline ? onRetryMap : undefined}
          />
          <FallbackZoomControls
            onZoomIn={() => setFallbackZoom((z) => Math.min(MAX_ZOOM, z + 1))}
            onZoomOut={() => setFallbackZoom((z) => Math.max(MIN_ZOOM, z - 1))}
            onRecenter={handleRecenterClick}
            canZoomIn={fallbackZoom < MAX_ZOOM}
            canZoomOut={fallbackZoom > MIN_ZOOM}
          />
        </>
      ) : (
        <div className="absolute inset-0 w-full h-full">
          <GoogleMap
            mapId={mapId}
            renderingType="RASTER"
            defaultCenter={activePoint ?? DEFAULT_CENTER}
            defaultZoom={activePoint ? DEFAULT_GPS_ZOOM : 14}
            minZoom={MIN_ZOOM}
            maxZoom={MAX_ZOOM}
            gestureHandling="greedy"
            scrollwheel
            disableDoubleClickZoom={false}
            zoomControl
            mapTypeControl
            streetViewControl={false}
            fullscreenControl={false}
            rotateControl={false}
            scaleControl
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
            />
            <LiveRoutePolyline points={routePoints} accentColor={accentColor} />

            {startPoint && (
              <AdvancedMarker position={startPoint} title="Start point">
                <div className="w-4 h-4 rounded-full bg-[#121316] border-[2.5px] border-white shadow-md" />
              </AdvancedMarker>
            )}

            {activePoint && (
              <AdvancedMarker position={activePoint} title="Current location" zIndex={20}>
                <div className="relative flex items-center justify-center w-8 h-8">
                  <span className="absolute inset-0 rounded-full bg-[#0284C7]/25 animate-ping" />
                  <span className="relative w-4 h-4 rounded-full bg-[#0284C7] border-[2.5px] border-white shadow-lg" />
                </div>
              </AdvancedMarker>
            )}
          </GoogleMap>

          {isLoadingApi && (
            <div className="pointer-events-none absolute top-3 left-3 z-10 rounded-full bg-white/95 border border-black/10 px-3 py-1 font-label text-[11px] font-medium text-[#141619] shadow-sm">
              Loading Google Maps...
            </div>
          )}

          {/* Top-right single Recenter button — leaves Google's bottom-right +/- zoom & top-left Map/Satellite unobstructed */}
          <button
            type="button"
            onClick={handleRecenterClick}
            aria-label="Recenter map to current location"
            className="absolute top-2.5 right-2.5 z-10 w-10 h-10 rounded-full bg-white text-[#0284C7] border border-black/10 flex items-center justify-center shadow-md hover:bg-neutral-50 active:scale-95 transition-transform duration-100"
          >
            <LocateFixed className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>
      )}

      <PermissionBanner
        permissionState={permissionState}
        isManualMode={isManualMode}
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
      ? 'Loading Google Maps...'
      : !isOnline
        ? 'Offline map view'
        : 'Google Maps key not configured';

    return (
      <div className="relative w-full h-full min-h-[300px] sm:min-h-[340px]">
        <FallbackVectorMap
          points={props.routePoints}
          currentPosition={props.currentPosition}
          accentColor={ACTIVITY_PROFILES[props.activityType].accentColor}
          zoomLevel={fallbackZoom}
          statusLabel={statusLabel}
          onRetry={configResolved && isOnline ? handleRetryMap : undefined}
        />
        <FallbackZoomControls
          onZoomIn={() => setFallbackZoom((z) => Math.min(MAX_ZOOM, z + 1))}
          onZoomOut={() => setFallbackZoom((z) => Math.max(MIN_ZOOM, z - 1))}
          onRecenter={props.onRecenter}
          canZoomIn={fallbackZoom < MAX_ZOOM}
          canZoomOut={fallbackZoom > MIN_ZOOM}
        />
        <PermissionBanner
          permissionState={props.permissionState}
          isManualMode={props.isManualMode}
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
