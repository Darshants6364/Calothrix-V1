import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Footprints,
  History,
  LocateFixed,
  Pause,
  Play,
  Route,
  Square,
  X,
  Zap,
} from 'lucide-react';
import { useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import type { OutdoorActivitySession, OutdoorActivityType } from '../types/calothrix';
import { kmToMiles } from '../utils/units';

const ACTIVITY_PROFILES: Record<
  OutdoorActivityType,
  {
    label: string;
    speedKmh: number;
    met: number;
    routeName: string;
  }
> = {
  walking: { label: 'Walking', speedKmh: 5.2, met: 3.8, routeName: 'Waterfront Loop · Walk' },
  jogging: { label: 'Jogging', speedKmh: 8.6, met: 7.5, routeName: 'Waterfront Loop · Jog' },
  running: { label: 'Running', speedKmh: 11.4, met: 10.2, routeName: 'Waterfront Loop · Run' },
};

const ROUTE_WAYPOINTS: ReadonlyArray<readonly [number, number]> = [
  [74, 232],
  [104, 196],
  [138, 176],
  [166, 134],
  [214, 114],
  [246, 82],
  [284, 94],
];

interface GpsPoint {
  lat: number;
  lng: number;
  ts: number;
}

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function formatDurationHMS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = String(Math.floor(safe / 3600)).padStart(2, '0');
  const mins = String(Math.floor((safe % 3600) / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

function formatPace(speedKmh: number, isImperial: boolean): string {
  const unitLabel = isImperial ? 'min/mi' : 'min/km';
  if (!Number.isFinite(speedKmh) || speedKmh <= 0.3) return `-- ${unitLabel}`;
  const speedInUnit = isImperial ? kmToMiles(speedKmh) : speedKmh;
  const minPerUnit = 60 / Math.max(0.2, speedInUnit);
  if (minPerUnit > 59) return `-- ${unitLabel}`;
  const mins = Math.floor(minPerUnit);
  let secs = Math.round((minPerUnit - mins) * 60);
  let adjMins = mins;
  if (secs === 60) {
    adjMins += 1;
    secs = 0;
  }
  return `${adjMins}:${String(secs).padStart(2, '0')} ${unitLabel}`;
}

function projectGpsTrackToSvg(points: GpsPoint[]): Array<[number, number]> {
  if (points.length === 0) return [];
  if (points.length === 1) return [[180, 150]];

  let minLat = points[0].lat;
  let maxLat = points[0].lat;
  let minLng = points[0].lng;
  let maxLng = points[0].lng;
  for (const p of points) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lng < minLng) minLng = p.lng;
    if (p.lng > maxLng) maxLng = p.lng;
  }

  const latSpan = Math.max(0.0008, maxLat - minLat);
  const lngSpan = Math.max(0.0008, maxLng - minLng);
  const padX = 56;
  const padY = 48;
  const drawW = 360 - padX * 2;
  const drawH = 300 - padY * 2;

  return points.map((p) => {
    const nx = (p.lng - minLng) / lngSpan;
    const ny = (p.lat - minLat) / latSpan;
    const x = padX + nx * drawW;
    const y = 300 - padY - ny * drawH;
    return [Number(x.toFixed(1)), Number(y.toFixed(1))];
  });
}

function formatSessionDateShort(dateISO: string, todayISO: string): string {
  if (dateISO === todayISO) return 'Today';
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return dateISO;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function OutdoorActivityPage() {
  const {
    navigateTo,
    outdoorReturnPage,
    selectedDateISO,
    todayISO,
    userProfile,
    latestWeight,
    outdoorSessions,
    logOutdoorSession,
    showToast,
  } = useCalothrix();

  const isImperial = userProfile.units === 'imperial';
  const weightKg = Math.max(35, Math.min(200, latestWeight ?? 70));

  const [selectedActivity, setSelectedActivity] = useState<OutdoorActivityType>('jogging');
  const [trackingState, setTrackingState] = useState<'idle' | 'active' | 'paused'>('idle');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [distanceKm, setDistanceKm] = useState(0);
  const [currentSpeedKmh, setCurrentSpeedKmh] = useState(0);
  const [caloriesKcal, setCaloriesKcal] = useState(0);
  const [gpsPoints, setGpsPoints] = useState<GpsPoint[]>([]);
  const [gpsStatus, setGpsStatus] = useState<'ready' | 'live' | 'estimated' | 'paused'>('ready');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [confirmLeaveOpen, setConfirmLeaveOpen] = useState(false);
  const [mapZoomKey, setMapZoomKey] = useState(0);

  // Anchor timers to Date.now() so mobile screen lock / backgrounding preserves accuracy
  const activeStartMsRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef<number>(0);
  const lastSimulatedSecondRef = useRef<number>(0);
  const selectedActivityRef = useRef<OutdoorActivityType>(selectedActivity);
  selectedActivityRef.current = selectedActivity;
  const weightKgRef = useRef<number>(weightKg);
  weightKgRef.current = weightKg;
  const hasRealGpsDistanceRef = useRef<boolean>(false);
  const watchIdRef = useRef<number | null>(null);

  const stopGpsWatch = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const syncElapsedAndSim = useCallback(() => {
    const runningDelta =
      activeStartMsRef.current !== null ? Math.max(0, Date.now() - activeStartMsRef.current) : 0;
    const totalMs = accumulatedMsRef.current + runningDelta;
    const totalSec = Math.floor(totalMs / 1000);
    setElapsedSeconds(totalSec);

    const deltaSec = totalSec - lastSimulatedSecondRef.current;
    if (deltaSec > 0) {
      lastSimulatedSecondRef.current = totalSec;
      const profile = ACTIVITY_PROFILES[selectedActivityRef.current];
      const kcalPerSec = (profile.met * weightKgRef.current * 3.5) / 200 / 60;
      setCaloriesKcal((prev) => prev + kcalPerSec * deltaSec);

      if (!hasRealGpsDistanceRef.current) {
        const jitter = ((totalSec % 5) - 2) * 0.1;
        const speed = Math.max(2.0, profile.speedKmh + jitter);
        setCurrentSpeedKmh(speed);
        setDistanceKm((prev) => prev + (speed / 3600) * deltaSec);
      }
    }
  }, []);

  useEffect(() => {
    if (trackingState !== 'active') return;
    syncElapsedAndSim();
    const timer = window.setInterval(syncElapsedAndSim, 1000);
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        syncElapsedAndSim();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [trackingState, syncElapsedAndSim]);

  useEffect(() => {
    return () => {
      stopGpsWatch();
    };
  }, [stopGpsWatch]);

  const startGpsWatch = useCallback(() => {
    stopGpsWatch();
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('estimated');
      return;
    }

    try {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const { latitude, longitude, accuracy, speed } = pos.coords;
          if (typeof accuracy === 'number' && accuracy > 80) return;

          const nextPt: GpsPoint = {
            lat: latitude,
            lng: longitude,
            ts: pos.timestamp || Date.now(),
          };

          setGpsPoints((prev) => {
            if (prev.length === 0) {
              setGpsStatus('live');
              return [nextPt];
            }
            const last = prev[prev.length - 1];
            const dtHours = Math.max(1 / 3600, (nextPt.ts - last.ts) / 3_600_000);
            const segKm = haversineKm(last, nextPt);
            const computedKmh = segKm / dtHours;

            // Ignore GPS noise (< 3m) and implausible jumps (> 45 km/h)
            if (segKm < 0.003 || computedKmh > 45) {
              setGpsStatus('live');
              return prev;
            }

            hasRealGpsDistanceRef.current = true;
            setGpsStatus('live');
            setDistanceKm((d) => d + segKm);
            const liveSpeedKmh =
              typeof speed === 'number' && Number.isFinite(speed) && speed >= 0
                ? speed * 3.6
                : computedKmh;
            setCurrentSpeedKmh(Math.min(40, Math.max(0, liveSpeedKmh)));
            return [...prev, nextPt];
          });
        },
        () => {
          setGpsStatus((curr) => (curr === 'live' ? 'live' : 'estimated'));
        },
        {
          enableHighAccuracy: true,
          maximumAge: 2500,
          timeout: 8000,
        }
      );
    } catch {
      setGpsStatus('estimated');
    }
  }, [stopGpsWatch]);

  const handleBackRequest = useCallback(() => {
    if (historyOpen) {
      setHistoryOpen(false);
      return true;
    }
    if (confirmLeaveOpen) {
      setConfirmLeaveOpen(false);
      return true;
    }
    if (trackingState !== 'idle' && elapsedSeconds >= 5) {
      setConfirmLeaveOpen(true);
      return true;
    }
    stopGpsWatch();
    navigateTo(outdoorReturnPage);
    return true;
  }, [historyOpen, confirmLeaveOpen, trackingState, elapsedSeconds, stopGpsWatch, navigateTo, outdoorReturnPage]);

  useAndroidBackHandler(true, handleBackRequest);

  useEffect(() => {
    if (!historyOpen && !confirmLeaveOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setHistoryOpen(false);
        setConfirmLeaveOpen(false);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [historyOpen, confirmLeaveOpen]);

  const handleStart = () => {
    accumulatedMsRef.current = 0;
    activeStartMsRef.current = Date.now();
    lastSimulatedSecondRef.current = 0;
    hasRealGpsDistanceRef.current = false;
    setElapsedSeconds(0);
    setDistanceKm(0);
    setCaloriesKcal(0);
    setCurrentSpeedKmh(ACTIVITY_PROFILES[selectedActivity].speedKmh);
    setGpsPoints([]);
    setGpsStatus('estimated');
    setTrackingState('active');
    startGpsWatch();
  };

  const handlePause = () => {
    syncElapsedAndSim();
    if (activeStartMsRef.current !== null) {
      accumulatedMsRef.current += Math.max(0, Date.now() - activeStartMsRef.current);
      activeStartMsRef.current = null;
    }
    stopGpsWatch();
    setTrackingState('paused');
    setGpsStatus('paused');
  };

  const handleResume = () => {
    activeStartMsRef.current = Date.now();
    setTrackingState('active');
    setGpsStatus(hasRealGpsDistanceRef.current ? 'live' : 'estimated');
    startGpsWatch();
  };

  const resetSessionState = () => {
    stopGpsWatch();
    activeStartMsRef.current = null;
    accumulatedMsRef.current = 0;
    lastSimulatedSecondRef.current = 0;
    hasRealGpsDistanceRef.current = false;
    setTrackingState('idle');
    setElapsedSeconds(0);
    setDistanceKm(0);
    setCaloriesKcal(0);
    setCurrentSpeedKmh(0);
    setGpsPoints([]);
    setGpsStatus('ready');
  };

  const handleFinish = () => {
    syncElapsedAndSim();
    stopGpsWatch();
    const totalMs =
      accumulatedMsRef.current +
      (activeStartMsRef.current !== null ? Math.max(0, Date.now() - activeStartMsRef.current) : 0);
    const finalSecs = Math.max(1, Math.floor(totalMs / 1000));
    const finalDistKm = Math.max(0, Number(distanceKm.toFixed(2)));
    const avgSpeed = finalSecs > 0 ? finalDistKm / (finalSecs / 3600) : 0;
    const finalBurn = Math.max(1, Math.round(caloriesKcal));
    const activityLabel = ACTIVITY_PROFILES[selectedActivity].label;

    const session: OutdoorActivitySession = {
      id: `out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dateISO: selectedDateISO,
      type: selectedActivity,
      distanceKm: finalDistKm,
      durationSeconds: finalSecs,
      avgSpeedKmh: Number(avgSpeed.toFixed(1)),
      caloriesBurned: finalBurn,
      gpsMode: hasRealGpsDistanceRef.current ? 'gps' : 'simulated',
      completedAtISO: new Date().toISOString(),
    };

    logOutdoorSession(session);

    const displayDist = isImperial
      ? `${kmToMiles(finalDistKm).toFixed(2)} mi`
      : `${finalDistKm.toFixed(2)} km`;
    showToast(`${activityLabel} saved · ${displayDist} in ${formatDurationHMS(finalSecs)}`);
    resetSessionState();
  };

  const handleRecenter = () => {
    setMapZoomKey((k) => k + 1);
    showToast('Centered on current GPS location');
  };

  // Compute SVG polyline + marker position
  const liveProjectedPoints = useMemo(() => {
    if (gpsPoints.length >= 2) {
      return projectGpsTrackToSvg(gpsPoints);
    }
    return null;
  }, [gpsPoints]);

  const routeSvgPath = useMemo(() => {
    const pts = liveProjectedPoints ?? ROUTE_WAYPOINTS;
    return pts.map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt[0]} ${pt[1]}`).join(' ');
  }, [liveProjectedPoints]);

  const startMarkerPt = liveProjectedPoints ? liveProjectedPoints[0] : ROUTE_WAYPOINTS[0];
  const currentMarkerPt = useMemo(() => {
    if (liveProjectedPoints && liveProjectedPoints.length > 0) {
      return liveProjectedPoints[liveProjectedPoints.length - 1];
    }
    if (trackingState === 'idle') {
      return ROUTE_WAYPOINTS[ROUTE_WAYPOINTS.length - 1];
    }
    const idx = elapsedSeconds % ROUTE_WAYPOINTS.length;
    return ROUTE_WAYPOINTS[idx];
  }, [liveProjectedPoints, trackingState, elapsedSeconds]);

  const displayDistance = isImperial
    ? kmToMiles(distanceKm).toFixed(2)
    : distanceKm.toFixed(2);
  const distanceUnit = isImperial ? 'mi' : 'km';
  const displaySpeed =
    elapsedSeconds > 0
      ? isImperial
        ? kmToMiles(currentSpeedKmh).toFixed(1)
        : currentSpeedKmh.toFixed(1)
      : '0.0';
  const speedUnit = isImperial ? 'mph' : 'km/h';
  const avgSpeedForPace =
    elapsedSeconds > 0 && distanceKm > 0
      ? distanceKm / (elapsedSeconds / 3600)
      : elapsedSeconds > 0
      ? currentSpeedKmh
      : 0;

  const badgeMeta =
    trackingState === 'active'
      ? {
          dotClass: gpsStatus === 'live' ? 'bg-[#C2E846]' : 'bg-[#54BEF7]',
          text: gpsStatus === 'live' ? 'GPS Live' : 'Est. Live',
        }
      : trackingState === 'paused'
      ? { dotClass: 'bg-[#FC7059]', text: 'Paused' }
      : { dotClass: 'bg-[#C2E846]', text: 'GPS Ready' };

  const routeBadgeText =
    liveProjectedPoints && liveProjectedPoints.length >= 2
      ? `${ACTIVITY_PROFILES[selectedActivity].label} · Live Track`
      : trackingState === 'idle'
      ? ACTIVITY_PROFILES[selectedActivity].routeName
      : `${ACTIVITY_PROFILES[selectedActivity].label} · Active Route`;

  const recentSessions = useMemo(
    () =>
      [...outdoorSessions].sort((a, b) =>
        b.completedAtISO.localeCompare(a.completedAtISO)
      ),
    [outdoorSessions]
  );

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-[#0E1116] text-white flex flex-col">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-[#0E1116]/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={handleBackRequest}
              aria-label="Back"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#202328] text-white border border-[#2C3038] hover:bg-[#2A2D34] active:scale-95 transition-transform duration-100 shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <h1 className="font-headline text-[22px] sm:text-2xl leading-[28px] tracking-[-0.25px] font-bold text-white truncate">
              Outdoor Activity
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#202328] border border-[#2C3038]">
              <span className={`w-2 h-2 rounded-full ${badgeMeta.dotClass}`} aria-hidden="true" />
              <span className="font-label text-[11px] font-medium text-white">
                {badgeMeta.text}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              aria-label="Outdoor activity history"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#202328] text-white border border-[#2C3038] hover:bg-[#2A2D34] active:scale-95 transition-transform duration-100 shrink-0 relative"
            >
              <History className="w-[18px] h-[18px]" aria-hidden="true" />
              {recentSessions.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#C2E846] text-[#121316] font-mono text-[10px] font-bold flex items-center justify-center">
                  {recentSessions.length > 9 ? '9+' : recentSessions.length}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-1 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-3.5 sm:gap-4">
          {/* Activity Selection: Walking, Jogging, Running */}
          <section
            aria-label="Activity type"
            className="grid grid-cols-3 gap-1.5 bg-[#191B1F] p-1 rounded-full border border-[#2C3038]"
          >
            {(
              [
                { id: 'walking', label: 'Walking', Icon: Footprints },
                { id: 'jogging', label: 'Jogging', Icon: Activity },
                { id: 'running', label: 'Running', Icon: Zap },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = selectedActivity === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedActivity(id)}
                  className={`min-h-[40px] py-2 px-2.5 rounded-full flex items-center justify-center gap-1.5 font-label text-xs font-semibold transition-colors duration-100 ${
                    active
                      ? 'bg-white text-[#121316]'
                      : 'text-[#A1A6B0] hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </section>

          {/* Route Map Card */}
          <section
            aria-label="Live route map"
            className="relative rounded-[20px] overflow-hidden bg-[#0C0D10] border border-[#2C3038] min-h-[250px] sm:min-h-[288px] flex-1 flex flex-col"
          >
            <svg
              key={mapZoomKey}
              viewBox="0 0 360 300"
              preserveAspectRatio="xMidYMid slice"
              className="w-full h-full min-h-[250px] sm:min-h-[288px] flex-1 block select-none"
              role="img"
              aria-label="Outdoor GPS route map"
            >
              <rect width="360" height="300" fill="#12151B" />

              {/* Park & Waterfront Zones */}
              <path d="M0 190 Q90 165 180 205 T360 185 L360 300 L0 300 Z" fill="#161D26" />
              <path d="M220 0 L360 0 L360 120 Q285 110 245 65 Z" fill="#151E1B" />

              {/* Street Grid */}
              <g stroke="#232832" strokeWidth="2" fill="none">
                <path d="M0 54 L360 36" />
                <path d="M0 118 L360 102" />
                <path d="M0 178 L360 168" />
                <path d="M48 0 L68 300" />
                <path d="M142 0 L152 300" />
                <path d="M258 0 L244 300" />
              </g>
              <g stroke="#1B1F27" strokeWidth="1" fill="none">
                <path d="M0 86 L360 72" />
                <path d="M0 148 L360 135" />
                <path d="M98 0 L108 300" />
                <path d="M202 0 L196 300" />
                <path d="M312 0 L302 300" />
              </g>

              {/* Route Shadow */}
              <path
                d={routeSvgPath}
                fill="none"
                stroke="#2C3038"
                strokeWidth="8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Active GPS Route (Lime) */}
              <path
                d={routeSvgPath}
                fill="none"
                stroke="#C2E846"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Start Point */}
              <circle
                cx={startMarkerPt[0]}
                cy={startMarkerPt[1]}
                r="5"
                fill="#121316"
                stroke="#FFFFFF"
                strokeWidth="2.5"
              />

              {/* Current Marker */}
              <g transform={`translate(${currentMarkerPt[0]}, ${currentMarkerPt[1]})`}>
                <circle cx="0" cy="0" r="16" fill="#54BEF7" fillOpacity="0.22" />
                <circle cx="0" cy="0" r="7" fill="#54BEF7" stroke="#FFFFFF" strokeWidth="2.5" />
              </g>
            </svg>

            {/* Top-Left Route Context Badge */}
            <div className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#191B1F]/90 backdrop-blur-xs border border-[#2C3038] max-w-[calc(100%-5rem)]">
              <Route className="w-3.5 h-3.5 text-[#C2E846] shrink-0" aria-hidden="true" />
              <span className="font-label text-[11px] font-medium text-white truncate">
                {routeBadgeText}
              </span>
            </div>

            {/* Recenter Button */}
            <button
              type="button"
              onClick={handleRecenter}
              aria-label="Recenter map to current location"
              className="absolute bottom-3 right-3 w-10 h-10 rounded-full bg-[#202328]/95 text-[#54BEF7] border border-[#2C3038] flex items-center justify-center active:scale-95 transition-transform duration-100"
            >
              <LocateFixed className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          </section>

          {/* Live Activity Metrics Card */}
          <section
            aria-label="Live activity metrics"
            className="bg-[#191B1F] rounded-[20px] border border-[#2C3038] p-4 flex flex-col gap-3.5"
          >
            {/* Primary Metrics: Distance & Duration */}
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-label text-[11px] font-medium uppercase tracking-wider text-[#A1A6B0]">
                  Distance
                </span>
                <div className="flex items-baseline gap-1">
                  <span className="font-headline text-2xl sm:text-[26px] leading-[30px] font-bold text-white tabular-nums">
                    {displayDistance}
                  </span>
                  <span className="font-label text-xs font-semibold text-[#C2E846]">
                    {distanceUnit}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-0.5 min-w-0 pl-4 border-l border-[#2C3038]">
                <span className="font-label text-[11px] font-medium uppercase tracking-wider text-[#A1A6B0]">
                  Duration
                </span>
                <span className="font-mono text-2xl sm:text-[26px] leading-[30px] font-bold text-white tabular-nums">
                  {formatDurationHMS(elapsedSeconds)}
                </span>
              </div>
            </div>

            {/* Secondary Strip: Avg Pace, Speed, Calories */}
            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#2C3038]">
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-label text-[11px] font-medium text-[#A1A6B0]">
                  Avg Pace
                </span>
                <span className="font-mono text-[13px] font-semibold text-white tabular-nums truncate">
                  {elapsedSeconds > 0
                    ? formatPace(avgSpeedForPace, isImperial)
                    : isImperial
                    ? '-- min/mi'
                    : '-- min/km'}
                </span>
              </div>

              <div className="flex flex-col gap-0.5 min-w-0 pl-2.5 border-l border-[#2C3038]">
                <span className="font-label text-[11px] font-medium text-[#A1A6B0]">
                  Speed
                </span>
                <span className="font-mono text-[13px] font-semibold text-[#54BEF7] tabular-nums truncate">
                  {displaySpeed} {speedUnit}
                </span>
              </div>

              <div className="flex flex-col gap-0.5 min-w-0 pl-2.5 border-l border-[#2C3038]">
                <span className="font-label text-[11px] font-medium text-[#A1A6B0]">
                  Calories
                </span>
                <span className="font-mono text-[13px] font-semibold text-[#FC7059] tabular-nums truncate">
                  {Math.round(caloriesKcal)} kcal
                </span>
              </div>
            </div>
          </section>

          {/* Tracking Controls */}
          <section aria-label="Tracking controls" className="flex flex-col gap-2 pt-0.5">
            {trackingState === 'idle' && (
              <button
                type="button"
                onClick={handleStart}
                className="w-full min-h-[52px] py-3 px-6 rounded-full bg-[#C2E846] text-[#121316] font-label text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 hover:brightness-95 active:scale-[0.98] transition-all"
              >
                <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                <span>Start</span>
              </button>
            )}

            {trackingState === 'active' && (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handlePause}
                  className="min-h-[52px] py-3 px-4 rounded-full bg-[#2A2D34] text-white border border-[#2C3038] font-label text-sm font-semibold uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-[#343841] active:scale-[0.98] transition-all"
                >
                  <Pause className="w-[18px] h-[18px] fill-current" aria-hidden="true" />
                  <span>Pause</span>
                </button>
                <button
                  type="button"
                  onClick={handleFinish}
                  className="min-h-[52px] py-3 px-4 rounded-full bg-[#FC7059] text-[#121316] font-label text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 hover:brightness-95 active:scale-[0.98] transition-all"
                >
                  <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Finish</span>
                </button>
              </div>
            )}

            {trackingState === 'paused' && (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleResume}
                    className="min-h-[52px] py-3 px-4 rounded-full bg-[#C2E846] text-[#121316] font-label text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 hover:brightness-95 active:scale-[0.98] transition-all"
                  >
                    <Play className="w-[18px] h-[18px] fill-current" aria-hidden="true" />
                    <span>Resume</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleFinish}
                    className="min-h-[52px] py-3 px-4 rounded-full bg-[#FC7059] text-[#121316] font-label text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 hover:brightness-95 active:scale-[0.98] transition-all"
                  >
                    <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>Finish</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={resetSessionState}
                  className="min-h-[36px] mx-auto px-3 font-label text-xs font-medium text-[#A1A6B0] hover:text-white transition-colors"
                >
                  Discard session
                </button>
              </>
            )}
          </section>
        </main>
      </div>

      {/* Saved Outdoor Sessions Sheet */}
      {historyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="outdoor-history-title"
          onClick={() => setHistoryOpen(false)}
          className="fixed inset-0 z-50 bg-black/65 flex items-end sm:items-center justify-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#191B1F] border border-[#2C3038] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col">
                <h2 id="outdoor-history-title" className="font-headline text-lg font-bold text-white">
                  Recent Outdoor Sessions
                </h2>
                <span className="font-label text-xs text-[#A1A6B0]">
                  Saved walks, jogs &amp; runs
                </span>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                aria-label="Close history"
                className="w-10 h-10 rounded-full bg-[#202328] border border-[#2C3038] flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {recentSessions.length === 0 ? (
              <div className="rounded-2xl bg-[#121316] border border-[#2C3038] p-6 text-center flex flex-col items-center gap-2">
                <Footprints className="w-7 h-7 text-[#C2E846]" aria-hidden="true" />
                <p className="font-title text-sm font-semibold text-white">
                  No outdoor sessions yet
                </p>
                <p className="font-body text-xs text-[#A1A6B0] max-w-[240px]">
                  Start a walk, jog, or run to track distance, pace, and calories burned.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {recentSessions.slice(0, 15).map((item) => {
                  const dist = isImperial
                    ? `${kmToMiles(item.distanceKm).toFixed(2)} mi`
                    : `${item.distanceKm.toFixed(2)} km`;
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl bg-[#121316] border border-[#2C3038] p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-title text-sm font-semibold text-white">
                            {ACTIVITY_PROFILES[item.type].label}
                          </span>
                          <span className="font-label text-[11px] text-[#A1A6B0]">
                            {formatSessionDateShort(item.dateISO, todayISO)}
                          </span>
                        </div>
                        <span className="font-mono text-xs text-[#A1A6B0] tabular-nums">
                          {formatDurationHMS(item.durationSeconds)} ·{' '}
                          {formatPace(item.avgSpeedKmh, isImperial)}
                        </span>
                      </div>
                      <div className="flex flex-col items-end shrink-0">
                        <span className="font-headline text-base font-bold text-[#C2E846] tabular-nums">
                          {dist}
                        </span>
                        <span className="font-mono text-[11px] text-[#FC7059] tabular-nums">
                          {item.caloriesBurned} kcal
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Confirm Leaving Active Session */}
      {confirmLeaveOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="leave-outdoor-title"
          onClick={() => setConfirmLeaveOpen(false)}
          className="fixed inset-0 z-50 bg-black/65 flex items-end sm:items-center justify-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#191B1F] border border-[#2C3038] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex flex-col gap-1">
              <h2 id="leave-outdoor-title" className="font-headline text-lg font-bold text-white">
                Save or discard activity?
              </h2>
              <p className="font-body text-sm text-[#A1A6B0]">
                You have an active {ACTIVITY_PROFILES[selectedActivity].label.toLowerCase()} session ({displayDistance}{' '}
                {distanceUnit}).
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setConfirmLeaveOpen(false);
                  resetSessionState();
                  navigateTo(outdoorReturnPage);
                }}
                className="min-h-12 rounded-full border border-[#2C3038] bg-[#202328] text-white font-label text-sm font-semibold"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmLeaveOpen(false);
                  handleFinish();
                  navigateTo(outdoorReturnPage);
                }}
                className="min-h-12 rounded-full bg-[#C2E846] text-[#121316] font-label text-sm font-bold"
              >
                Save &amp; exit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
