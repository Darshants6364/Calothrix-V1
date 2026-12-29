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
import { LocateFixed, MapPinOff, Maximize2, Minus, Plus, RefreshCw } from 'lucide-react';
import type { OutdoorActivityType, OutdoorLatLng } from '../../types/calothrix';
import { ACTIVITY_PROFILES, projectRoutePointsToCanvas } from '../../utils/outdoorMetrics';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';
const MAPS_MAP_ID = (import.meta.env.VITE_GOOGLE_MAPS_MAP_ID as string | undefined)?.trim() || 'DEMO_MAP_ID';

const DEFAULT_CENTER: OutdoorLatLng = { lat: 20.5937, lng: 78.9629 };
const MIN_ZOOM = 3;
const MAX_ZOOM = 20;
const DEFAULT_GPS_ZOOM = 16;

type MapVisualStyle = 'street' | 'satellite' | 'dark';

interface OutdoorLiveMapProps {
  activityType: OutdoorActivityType;
  trackingState: 'idle' | 'active' | 'paused';
  currentPosition: OutdoorLatLng | null;
  routePoints: OutdoorLatLng[];
  permissionState: 'prompt' | 'granted' | 'denied' | 'unsupported';
  recenterSignal: number;
  signalLabel?: string;
  onRequestLocation: () => void;
  onRecenter: () => void;
  onUseManualMode?: () => void;
  isManualMode?: boolean;
}

function LiveRoutePolyline({
  points,
  accentColor,
  isDarkStyle,
}: {
  points: OutdoorLatLng[];
  accentColor: string;
  isDarkStyle: boolean;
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
      strokeColor: isDarkStyle ? '#0B0D11' : '#FFFFFF',
      strokeOpacity: 0.95,
      strokeWeight: 10,
      zIndex: 10,
    });
    const inner = new mapsLib.Polyline({
      path: [],
      geodesic: true,
      strokeColor: accentColor,
      strokeOpacity: 1,
      strokeWeight: 5.5,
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
  }, [map, mapsLib, isDarkStyle]);

  useEffect(() => {
    if (innerPolylineRef.current) {
      innerPolylineRef.current.setOptions({ strokeColor: accentColor });
    }
    if (outerPolylineRef.current) {
      outerPolylineRef.current.setOptions({
        strokeColor: isDarkStyle ? '#0B0D11' : '#FFFFFF',
      });
    }
  }, [accentColor, isDarkStyle]);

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
  fitRouteSignal,
}: {
  currentPosition: OutdoorLatLng | null;
  routePoints: OutdoorLatLng[];
  followUser: boolean;
  recenterSignal: number;
  fitRouteSignal: number;
}) {
  const map = useMap();
  const coreLib = useMapsLibrary('core');
  const hasCenteredInitialRef = useRef(false);
  const lastRecenterSignalRef = useRef(recenterSignal);
  const lastFitRouteSignalRef = useRef(fitRouteSignal);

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

  useEffect(() => {
    if (!map || !coreLib || fitRouteSignal === lastFitRouteSignalRef.current) return;
    lastFitRouteSignalRef.current = fitRouteSignal;
    if (routePoints.length < 2) return;
    const bounds = new coreLib.LatLngBounds();
    routePoints.forEach((pt) => bounds.extend(pt));
    if (currentPosition) bounds.extend(currentPosition);
    map.fitBounds(bounds, { top: 44, right: 56, bottom: 44, left: 44 });
  }, [map, coreLib, fitRouteSignal, routePoints, currentPosition]);

  return null;
}

function FallbackVectorMap({
  points,
  currentPosition,
  accentColor,
  zoomLevel,
  isDarkStyle,
  statusLabel,
  onRetryLiveMap,
}: {
  points: OutdoorLatLng[];
  currentPosition: OutdoorLatLng | null;
  accentColor: string;
  zoomLevel: number;
  isDarkStyle: boolean;
  statusLabel?: string;
  onRetryLiveMap?: () => void;
}) {
  const projected = useMemo(() => {
    const source =
      points.length >= 2
        ? points
        : currentPosition
          ? [currentPosition]
          : [];
    return projectRoutePointsToCanvas(source, 360, 290, 56);
  }, [points, currentPosition]);

  const pathD = useMemo(() => {
    if (projected.length < 2) return '';
    return projected.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt[0]} ${pt[1]}`).join(' ');
  }, [projected]);

  const scale = useMemo(() => {
    const delta = zoomLevel - 15;
    return Math.max(0.6, Math.min(2.4, Math.pow(1.16, delta)));
  }, [zoomLevel]);

  const startPt = projected.length >= 2 ? projected[0] : null;
  const endPt =
    projected.length >= 1 ? projected[projected.length - 1] : ([180, 145] as [number, number]);

  const palette = isDarkStyle
    ? {
        bg: '#141922',
        block: '#1B222E',
        park: '#172824',
        water: '#152538',
        minorRoad: '#283242',
        majorRoad: '#38465C',
        majorCasing: '#0F131A',
        label: '#7B8798',
        routeCasing: '#0E1116',
      }
    : {
        bg: '#EFECE6',
        block: '#E4E0D8',
        park: '#CFE8BE',
        water: '#B7DCF6',
        minorRoad: '#FFFFFF',
        majorRoad: '#FCE181',
        majorCasing: '#E2BA53',
        label: '#6B7280',
        routeCasing: '#FFFFFF',
      };

  return (
    <div
      className="absolute inset-0 w-full h-full select-none"
      style={{ backgroundColor: palette.bg }}
    >
      <svg
        viewBox="0 0 360 290"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full block"
        role="img"
        aria-label="Outdoor street route map"
      >
        <rect width="360" height="290" fill={palette.bg} />
        <g transform={`translate(180 145) scale(${scale}) translate(-180 -145)`}>
          {/* Neighborhood blocks, parks, and river so map never reads as blank */}
          <rect x="20" y="18" width="88" height="58" rx="8" fill={palette.park} />
          <rect x="228" y="166" width="98" height="68" rx="10" fill={palette.park} />
          <path d="M-20 264 Q 140 232 390 268 L390 310 L-20 310 Z" fill={palette.water} />
          <rect x="124" y="90" width="84" height="54" rx="6" fill={palette.block} />
          <rect x="224" y="28" width="102" height="50" rx="6" fill={palette.block} />
          <rect x="26" y="168" width="80" height="66" rx="6" fill={palette.block} />

          {/* Local streets */}
          <g stroke={palette.minorRoad} strokeWidth="5.5" strokeLinecap="round" fill="none">
            <path d="M-40 44 L400 28" />
            <path d="M-40 94 L400 82" />
            <path d="M-40 160 L400 148" />
            <path d="M-40 218 L400 206" />
            <path d="M62 -30 L76 320" />
            <path d="M122 -30 L132 320" />
            <path d="M216 -30 L206 320" />
            <path d="M298 -30 L282 320" />
          </g>

          {/* Primary arterial roads with crisp Google/Apple Maps casing */}
          <g stroke={palette.majorCasing} strokeWidth="10.5" strokeLinecap="round" fill="none">
            <path d="M-40 126 L400 116" />
            <path d="M168 -30 L174 320" />
          </g>
          <g stroke={palette.majorRoad} strokeWidth="7.5" strokeLinecap="round" fill="none">
            <path d="M-40 126 L400 116" />
            <path d="M168 -30 L174 320" />
          </g>

          <text
            x="220"
            y="112"
            fill={palette.label}
            fontSize="8.5"
            fontWeight="600"
            fontFamily="Instrument Sans, system-ui, sans-serif"
          >
            Main Ave
          </text>
          <text
            x="38"
            y="50"
            fill={palette.label}
            fontSize="8"
            fontWeight="600"
            fontFamily="Instrument Sans, system-ui, sans-serif"
          >
            Central Park
          </text>

          {/* Active route track */}
          {pathD && (
            <>
              <path
                d={pathD}
                fill="none"
                stroke={palette.routeCasing}
                strokeWidth={9 / scale}
                strokeLinecap="round"
                strokeLinejoin="round"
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
              r={5.5 / scale}
              fill="#121316"
              stroke="#FFFFFF"
              strokeWidth={2.5 / scale}
            />
          )}

          {/* Crisp Zomato/Swiggy style live user beacon */}
          <g transform={`translate(${endPt[0]}, ${endPt[1]}) scale(${1 / scale})`}>
            <circle cx="0" cy="0" r="22" fill="#0284C7" fillOpacity="0.16" />
            <circle cx="0" cy="0" r="8" fill="#0284C7" stroke="#FFFFFF" strokeWidth="3" />
          </g>
        </g>
      </svg>

      {(statusLabel || onRetryLiveMap) && (
        <div className="absolute top-3 left-3 z-10 flex items-center gap-2 rounded-xl bg-white/95 text-[#141619] border border-black/10 px-2.5 py-1.5 shadow-sm">
          {statusLabel && (
            <span className="font-label text-[11px] font-semibold">{statusLabel}</span>
          )}
          {onRetryLiveMap && (
            <button
              type="button"
              onClick={onRetryLiveMap}
              className="inline-flex items-center gap-1 font-label text-[11px] font-bold text-[#0284C7] hover:underline"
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

function MapControlsOverlay({
  onZoomIn,
  onZoomOut,
  onRecenter,
  onFitRoute,
  canZoomIn,
  canZoomOut,
  hasRoute,
  isLightSurface,
}: {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onRecenter: () => void;
  onFitRoute?: () => void;
  canZoomIn: boolean;
  canZoomOut: boolean;
  hasRoute: boolean;
  isLightSurface: boolean;
}) {
  const btnBg = isLightSurface
    ? 'bg-white/95 text-[#141619] border-black/10 hover:bg-white'
    : 'bg-[#202328]/95 text-white border-[#2C3038] hover:bg-[#2A2D34]';
  const divider = isLightSurface ? 'border-black/10' : 'border-[#2C3038]';

  return (
    <div className="absolute bottom-3 right-3 z-10 flex flex-col gap-2">
      <div className={`flex flex-col rounded-2xl overflow-hidden border shadow-md backdrop-blur-sm ${btnBg}`}>
        <button
          type="button"
          onClick={onZoomIn}
          disabled={!canZoomIn}
          aria-label="Zoom in map"
          className={`w-11 h-11 flex items-center justify-center disabled:opacity-35 active:scale-95 transition-all border-b ${divider}`}
        >
          <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onZoomOut}
          disabled={!canZoomOut}
          aria-label="Zoom out map"
          className="w-11 h-11 flex items-center justify-center disabled:opacity-35 active:scale-95 transition-all"
        >
          <Minus className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
      </div>

      {hasRoute && onFitRoute && (
        <button
          type="button"
          onClick={onFitRoute}
          aria-label="Fit entire route on map"
          className={`w-11 h-11 rounded-full border flex items-center justify-center shadow-md active:scale-95 transition-transform duration-100 backdrop-blur-sm ${btnBg}`}
        >
          <Maximize2 className="w-[17px] h-[17px]" aria-hidden="true" />
        </button>
      )}

      <button
        type="button"
        onClick={onRecenter}
        aria-label="Recenter map to current location"
        className={`w-11 h-11 rounded-full border flex items-center justify-center shadow-md active:scale-95 transition-transform duration-100 backdrop-blur-sm ${btnBg} text-[#0284C7]`}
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
  signalLabel,
  onRequestLocation,
  onRecenter,
  onUseManualMode,
  isManualMode,
  externalError,
}: OutdoorLiveMapProps & { externalError?: boolean }) {
  const status = useApiLoadingStatus();
  const map = useMap();
  const [mapStyle, setMapStyle] = useState<MapVisualStyle>('street');
  const [followUser, setFollowUser] = useState(true);
  const [tilesLoaded, setTilesLoaded] = useState(false);
  const [tileTimedOut, setTileTimedOut] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const [fitRouteSignal, setFitRouteSignal] = useState(0);
  const [authFailureTriggered, setAuthFailureTriggered] = useState(false);
  const [zoomLevel, setZoomLevel] = useState<number>(currentPosition ? DEFAULT_GPS_ZOOM : 15);
  const accentColor = ACTIVITY_PROFILES[activityType].accentColor;

  useEffect(() => {
    const onQuotaOrAuth = () => setAuthFailureTriggered(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaOrAuth);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaOrAuth);
  }, []);

  // Watchdog: if real tiles fail to paint within 5s (blocked/WebView/key restriction), switch cleanly to street vector map
  useEffect(() => {
    if (tilesLoaded || authFailureTriggered || externalError) return;
    const timer = window.setTimeout(() => {
      if (!tilesLoaded) {
        setTileTimedOut(true);
      }
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [tilesLoaded, authFailureTriggered, externalError, retryNonce, mapStyle]);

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
    tileTimedOut ||
    status === APILoadingStatus.FAILED ||
    status === APILoadingStatus.AUTH_FAILURE;

  const isDarkStyle = mapStyle === 'dark';
  const startPoint = routePoints.length >= 2 ? routePoints[0] : null;
  const activePoint =
    currentPosition ?? (routePoints.length > 0 ? routePoints[routePoints.length - 1] : null);

  return (
    <div
      className={`relative w-full h-full min-h-[280px] sm:min-h-[340px] ${
        isDarkStyle ? 'bg-[#141922]' : 'bg-[#EFECE6]'
      }`}
    >
      {mapFailed ? (
        <FallbackVectorMap
          points={routePoints}
          currentPosition={currentPosition}
          accentColor={accentColor}
          zoomLevel={zoomLevel}
          isDarkStyle={isDarkStyle}
          statusLabel={
            authFailureTriggered
              ? 'Street vector map (API quota)'
              : tileTimedOut
                ? 'Street vector map'
                : 'Offline street map'
          }
          onRetryLiveMap={
            tileTimedOut && !authFailureTriggered
              ? () => {
                  setTileTimedOut(false);
                  setTilesLoaded(false);
                  setRetryNonce((n) => n + 1);
                }
              : undefined
          }
        />
      ) : (
        <div className="absolute inset-0 w-full h-full">
          <GoogleMap
            key={`${mapStyle}-${retryNonce}`}
            mapId={MAPS_MAP_ID}
            colorScheme={isDarkStyle ? 'DARK' : 'LIGHT'}
            mapTypeId={mapStyle === 'satellite' ? 'hybrid' : 'roadmap'}
            renderingType="RASTER"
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
            onZoomChanged={handleZoomChanged}
            onTilesLoaded={() => setTilesLoaded(true)}
            style={{ width: '100%', height: '100%' }}
          >
            <CameraController
              currentPosition={currentPosition}
              routePoints={routePoints}
              followUser={followUser}
              recenterSignal={recenterSignal}
              fitRouteSignal={fitRouteSignal}
            />
            <LiveRoutePolyline
              points={routePoints}
              accentColor={accentColor}
              isDarkStyle={isDarkStyle}
            />

            {startPoint && (
              <AdvancedMarker position={startPoint} title="Start point" zIndex={15}>
                <div className="flex flex-col items-center">
                  <span className="w-4 h-4 rounded-full bg-[#121316] border-[3px] border-white shadow-md" />
                </div>
              </AdvancedMarker>
            )}

            {activePoint && (
              <AdvancedMarker position={activePoint} title="Current location" zIndex={25}>
                <div className="relative flex items-center justify-center w-9 h-9">
                  <span className="absolute inset-0 rounded-full bg-[#0284C7]/25 animate-ping" />
                  <span className="relative w-4 h-4 rounded-full bg-[#0284C7] border-[3px] border-white shadow-lg" />
                </div>
              </AdvancedMarker>
            )}
          </GoogleMap>

          {!tilesLoaded && (
            <div className="pointer-events-none absolute top-3 left-3 z-10 rounded-xl bg-white/95 border border-black/10 px-2.5 py-1 font-label text-[11px] font-semibold text-[#141619] shadow-sm">
              Loading street map...
            </div>
          )}
        </div>
      )}

      {/* Map Visual Style Toggle: Street (Zepto/Zomato clarity), Satellite, Dark */}
      <div
        role="group"
        aria-label="Map layer style"
        className={`absolute top-3 right-3 z-10 inline-flex items-center p-0.5 rounded-xl border shadow-md backdrop-blur-sm ${
          isDarkStyle ? 'bg-[#202328]/95 border-[#2C3038]' : 'bg-white/95 border-black/10'
        }`}
      >
        {(
          [
            { id: 'street', label: 'Map' },
            { id: 'satellite', label: 'Satellite' },
            { id: 'dark', label: 'Dark' },
          ] as const
        ).map(({ id, label }) => {
          const active = mapStyle === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTilesLoaded(false);
                setMapStyle(id);
              }}
              aria-pressed={active}
              className={`min-h-[32px] px-2.5 rounded-lg font-label text-[11px] font-semibold whitespace-nowrap transition-colors ${
                active
                  ? isDarkStyle
                    ? 'bg-white text-[#121316]'
                    : 'bg-[#141619] text-white'
                  : isDarkStyle
                    ? 'text-[#A1A6B0] hover:text-white'
                    : 'text-[#525866] hover:text-[#141619]'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Bottom-left signal note for office/outdoor GPS clarity */}
      {signalLabel && (
        <div
          className={`pointer-events-none absolute bottom-3 left-3 z-10 rounded-xl border px-2.5 py-1 font-mono text-[11px] font-medium tabular-nums shadow-sm backdrop-blur-sm ${
            isDarkStyle
              ? 'bg-[#202328]/90 text-[#E5E7EB] border-[#2C3038]'
              : 'bg-white/92 text-[#141619] border-black/10'
          }`}
        >
          {signalLabel}
        </div>
      )}

      {/* Non-intrusive location access banner when permission denied or unsupported */}
      {(permissionState === 'denied' || permissionState === 'unsupported') && !isManualMode && (
        <div className="absolute inset-x-3 top-13 z-20 rounded-2xl bg-[#191B1F]/95 backdrop-blur-md border border-[#2C3038] p-3 flex items-center justify-between gap-2.5 shadow-lg">
          <div className="flex items-center gap-2.5 min-w-0">
            <MapPinOff className="w-4 h-4 text-[#FC7059] shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <p className="font-label text-xs font-semibold text-white truncate">
                {permissionState === 'unsupported'
                  ? 'GPS unavailable on this device'
                  : 'Location needed for live route'}
              </p>
              <p className="font-body text-[11px] text-[#A1A6B0] truncate">
                Allow GPS or switch to Indoor Track
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {permissionState === 'denied' && (
              <button
                type="button"
                onClick={onRequestLocation}
                className="min-h-9 px-3 rounded-full bg-white text-[#121316] font-label text-[11px] font-semibold whitespace-nowrap"
              >
                Retry GPS
              </button>
            )}
            {onUseManualMode && (
              <button
                type="button"
                onClick={onUseManualMode}
                className="min-h-9 px-3 rounded-full bg-[#2A2D34] text-white font-label text-[11px] font-semibold border border-[#3A3F4A] whitespace-nowrap"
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
        onFitRoute={() => setFitRouteSignal((n) => n + 1)}
        canZoomIn={zoomLevel < MAX_ZOOM}
        canZoomOut={zoomLevel > MIN_ZOOM}
        hasRoute={routePoints.length >= 2}
        isLightSurface={!isDarkStyle}
      />
    </div>
  );
}

export function OutdoorLiveMap(props: OutdoorLiveMapProps) {
  const [fallbackZoom, setFallbackZoom] = useState(15);
  const [providerError, setProviderError] = useState(false);

  if (!MAPS_API_KEY) {
    return (
      <div className="relative w-full h-full min-h-[280px] sm:min-h-[340px]">
        <FallbackVectorMap
          points={props.routePoints}
          currentPosition={props.currentPosition}
          accentColor={ACTIVITY_PROFILES[props.activityType].accentColor}
          zoomLevel={fallbackZoom}
          isDarkStyle={false}
          statusLabel="Offline street map"
        />
        <MapControlsOverlay
          onZoomIn={() => setFallbackZoom((z) => Math.min(MAX_ZOOM, z + 1))}
          onZoomOut={() => setFallbackZoom((z) => Math.max(MIN_ZOOM, z - 1))}
          onRecenter={props.onRecenter}
          canZoomIn={fallbackZoom < MAX_ZOOM}
          canZoomOut={fallbackZoom > MIN_ZOOM}
          hasRoute={props.routePoints.length >= 2}
          isLightSurface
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
