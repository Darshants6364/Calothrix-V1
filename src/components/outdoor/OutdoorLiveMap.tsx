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
import { LocateFixed, MapPinOff } from 'lucide-react';
import type { OutdoorActivityType, OutdoorLatLng } from '../../types/calothrix';
import { ACTIVITY_PROFILES, projectRoutePointsToCanvas } from '../../utils/outdoorMetrics';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';
const MAPS_MAP_ID = (import.meta.env.VITE_GOOGLE_MAPS_MAP_ID as string | undefined)?.trim() || 'DEMO_MAP_ID';

// Neutral initial viewport before the first GPS fix arrives
const DEFAULT_CENTER: OutdoorLatLng = { lat: 37.7749, lng: -122.4194 };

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

  useEffect(() => {
    if (!map || !currentPosition) return;
    if (!hasCenteredInitialRef.current) {
      hasCenteredInitialRef.current = true;
      map.setCenter(currentPosition);
      map.setZoom(16);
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
      if (currZoom < 15) map.setZoom(16);
    } else if (routePoints.length > 0) {
      map.panTo(routePoints[routePoints.length - 1]);
      map.setZoom(16);
    }
  }, [map, recenterSignal, currentPosition, routePoints]);

  return null;
}

function FallbackVectorMap({
  points,
  currentPosition,
  accentColor,
}: {
  points: OutdoorLatLng[];
  currentPosition: OutdoorLatLng | null;
  accentColor: string;
}) {
  const projected = useMemo(() => {
    const source =
      points.length >= 2
        ? points
        : currentPosition
          ? [currentPosition]
          : [];
    return projectRoutePointsToCanvas(source, 360, 300, 52);
  }, [points, currentPosition]);

  const pathD = useMemo(() => {
    if (projected.length < 2) return '';
    return projected.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt[0]} ${pt[1]}`).join(' ');
  }, [projected]);

  const startPt = projected.length >= 2 ? projected[0] : null;
  const endPt = projected.length >= 1 ? projected[projected.length - 1] : ([180, 150] as [number, number]);

  return (
    <svg
      viewBox="0 0 360 300"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full min-h-[260px] sm:min-h-[310px] flex-1 block select-none"
      role="img"
      aria-label="Outdoor GPS route map"
    >
      <rect width="360" height="300" fill="#12151B" />
      <g stroke="#202530" strokeWidth="1.5" fill="none">
        <path d="M0 60 L360 44" />
        <path d="M0 130 L360 116" />
        <path d="M0 205 L360 192" />
        <path d="M72 0 L88 300" />
        <path d="M180 0 L176 300" />
        <path d="M286 0 L272 300" />
      </g>
      {pathD && (
        <>
          <path
            d={pathD}
            fill="none"
            stroke="#0E1116"
            strokeWidth="8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={pathD}
            fill="none"
            stroke={accentColor}
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
      {startPt && (
        <circle
          cx={startPt[0]}
          cy={startPt[1]}
          r="5"
          fill="#121316"
          stroke="#FFFFFF"
          strokeWidth="2.5"
        />
      )}
      <g transform={`translate(${endPt[0]}, ${endPt[1]})`}>
        <circle cx="0" cy="0" r="18" fill="#54BEF7" fillOpacity="0.22" />
        <circle cx="0" cy="0" r="7" fill="#54BEF7" stroke="#FFFFFF" strokeWidth="2.5" />
      </g>
    </svg>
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
}: OutdoorLiveMapProps) {
  const status = useApiLoadingStatus();
  const [followUser, setFollowUser] = useState(true);
  const accentColor = ACTIVITY_PROFILES[activityType].accentColor;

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
    !MAPS_API_KEY ||
    status === APILoadingStatus.FAILED ||
    status === APILoadingStatus.AUTH_FAILURE;

  const startPoint = routePoints.length >= 2 ? routePoints[0] : null;
  const activePoint = currentPosition ?? (routePoints.length > 0 ? routePoints[routePoints.length - 1] : null);

  return (
    <div className="relative w-full h-full min-h-[260px] sm:min-h-[310px] flex-1 flex flex-col">
      {mapFailed ? (
        <FallbackVectorMap
          points={routePoints}
          currentPosition={currentPosition}
          accentColor={accentColor}
        />
      ) : (
        <div className="w-full h-full min-h-[260px] sm:min-h-[310px] flex-1">
          <GoogleMap
            mapId={MAPS_MAP_ID}
            colorScheme="DARK"
            defaultCenter={activePoint ?? DEFAULT_CENTER}
            defaultZoom={activePoint ? 16 : 13}
            gestureHandling="greedy"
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
        </div>
      )}

      {/* Non-intrusive location access banner only when permission denied or unsupported */}
      {(permissionState === 'denied' || permissionState === 'unsupported') && !isManualMode && (
        <div className="absolute inset-x-3 top-3 z-10 rounded-2xl bg-[#191B1F]/95 backdrop-blur-md border border-[#2C3038] p-3 flex items-center justify-between gap-2.5 shadow-lg">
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

      {/* Recenter Button */}
      <button
        type="button"
        onClick={handleRecenterClick}
        aria-label="Recenter map to current location"
        className="absolute bottom-3 right-3 z-10 w-10 h-10 rounded-full bg-[#202328]/95 text-[#54BEF7] border border-[#2C3038] flex items-center justify-center shadow-lg active:scale-95 transition-transform duration-100"
      >
        <LocateFixed className="w-[18px] h-[18px]" aria-hidden="true" />
      </button>
    </div>
  );
}

export function OutdoorLiveMap(props: OutdoorLiveMapProps) {
  if (!MAPS_API_KEY) {
    return (
      <div className="relative w-full h-full min-h-[260px] sm:min-h-[310px] flex-1 flex flex-col">
        <FallbackVectorMap
          points={props.routePoints}
          currentPosition={props.currentPosition}
          accentColor={ACTIVITY_PROFILES[props.activityType].accentColor}
        />
        <button
          type="button"
          onClick={props.onRecenter}
          aria-label="Recenter map to current location"
          className="absolute bottom-3 right-3 z-10 w-10 h-10 rounded-full bg-[#202328]/95 text-[#54BEF7] border border-[#2C3038] flex items-center justify-center shadow-lg active:scale-95 transition-transform duration-100"
        >
          <LocateFixed className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <APIProvider
      apiKey={MAPS_API_KEY}
      libraries={['maps', 'marker', 'core']}
      language="en"
      region="US"
    >
      <GoogleMapInner {...props} />
    </APIProvider>
  );
}
