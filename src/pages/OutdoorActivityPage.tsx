import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Footprints,
  History,
  Pause,
  Play,
  Share2,
  Square,
  Zap,
} from 'lucide-react';
import { OutdoorLiveMap } from '../components/outdoor/OutdoorLiveMap';
import { ShareOutdoorModal } from '../components/outdoor/ShareOutdoorModal';
import { useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import type {
  OutdoorActivitySession,
  OutdoorActivityType,
  OutdoorLatLng,
} from '../types/calothrix';
import {
  ACTIVITY_PROFILES,
  calculateRealtimeKcalPerSecond,
  downsampleRoutePoints,
  formatDistanceValue,
  formatDistanceWithUnit,
  formatDurationHMS,
  formatPace,
  formatSpeedValue,
  haversineKm,
} from '../utils/outdoorMetrics';

interface TimedGpsSample extends OutdoorLatLng {
  ts: number;
  alt: number | null;
}

export function OutdoorActivityPage() {
  const {
    navigateTo,
    outdoorReturnPage,
    selectedDateISO,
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
  const [maxSpeedKmh, setMaxSpeedKmh] = useState(0);
  const [elevationGainM, setElevationGainM] = useState(0);
  const [caloriesKcal, setCaloriesKcal] = useState(0);
  const [currentPosition, setCurrentPosition] = useState<OutdoorLatLng | null>(null);
  const [routePoints, setRoutePoints] = useState<OutdoorLatLng[]>([]);
  const [permissionState, setPermissionState] = useState<
    'prompt' | 'granted' | 'denied' | 'unsupported'
  >('prompt');
  const [indoorMode, setIndoorMode] = useState(false);
  const [recenterSignal, setRecenterSignal] = useState(0);
  const [confirmLeaveTarget, setConfirmLeaveTarget] = useState<'back' | 'history' | null>(null);
  const [justFinishedSession, setJustFinishedSession] = useState<OutdoorActivitySession | null>(
    null
  );
  const [shareSession, setShareSession] = useState<OutdoorActivitySession | null>(null);

  // Refs synced for 1Hz calorie integration & background resume accuracy
  const activeStartMsRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef<number>(0);
  const lastTickSecondRef = useRef<number>(0);
  const selectedActivityRef = useRef<OutdoorActivityType>(selectedActivity);
  selectedActivityRef.current = selectedActivity;
  const weightKgRef = useRef<number>(weightKg);
  weightKgRef.current = weightKg;
  const indoorModeRef = useRef<boolean>(indoorMode);
  indoorModeRef.current = indoorMode;

  const liveSpeedKmhRef = useRef<number>(0);
  const lastMovementTsRef = useRef<number>(0);
  const recentGradeRef = useRef<number>(0);
  const lastSampleRef = useRef<TimedGpsSample | null>(null);
  const lastAcceptedAltRef = useRef<number | null>(null);
  const hasRealGpsFixRef = useRef<boolean>(false);
  const watchIdRef = useRef<number | null>(null);

  const stopGpsWatch = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const probeCurrentLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setPermissionState('unsupported');
      return;
    }
    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setPermissionState('granted');
          setCurrentPosition({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          });
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            setPermissionState('denied');
          }
        },
        {
          enableHighAccuracy: true,
          maximumAge: 10000,
          timeout: 8000,
        }
      );
    } catch {
      setPermissionState('unsupported');
    }
  }, []);

  useEffect(() => {
    probeCurrentLocation();
    return () => {
      stopGpsWatch();
    };
  }, [probeCurrentLocation, stopGpsWatch]);

  const syncElapsedAndCalories = useCallback(() => {
    const now = Date.now();
    const runningDelta =
      activeStartMsRef.current !== null ? Math.max(0, now - activeStartMsRef.current) : 0;
    const totalMs = accumulatedMsRef.current + runningDelta;
    const totalSec = Math.floor(totalMs / 1000);
    setElapsedSeconds(totalSec);

    const deltaSec = totalSec - lastTickSecondRef.current;
    if (deltaSec <= 0) return;
    lastTickSecondRef.current = totalSec;

    let effectiveSpeedKmh = liveSpeedKmhRef.current;

    if (indoorModeRef.current) {
      const targetSpeed = ACTIVITY_PROFILES[selectedActivityRef.current].speedKmh;
      effectiveSpeedKmh = targetSpeed;
      liveSpeedKmhRef.current = targetSpeed;
      setCurrentSpeedKmh(targetSpeed);
      setMaxSpeedKmh((m) => Math.max(m, targetSpeed));
      setDistanceKm((prev) => prev + (targetSpeed / 3600) * deltaSec);
    } else if (hasRealGpsFixRef.current) {
      // Decay speed smoothly to zero when stationary at crossings (> 5s without movement)
      if (now - lastMovementTsRef.current > 5000 && liveSpeedKmhRef.current > 0) {
        effectiveSpeedKmh = Math.max(0, liveSpeedKmhRef.current * 0.45);
        if (effectiveSpeedKmh < 0.5) effectiveSpeedKmh = 0;
        liveSpeedKmhRef.current = effectiveSpeedKmh;
        setCurrentSpeedKmh(effectiveSpeedKmh);
      }
    }

    const kcalPerSec = calculateRealtimeKcalPerSecond({
      speedKmh: effectiveSpeedKmh,
      activityType: selectedActivityRef.current,
      weightKg: weightKgRef.current,
      grade: recentGradeRef.current,
    });
    setCaloriesKcal((prev) => prev + kcalPerSec * deltaSec);
  }, []);

  useEffect(() => {
    if (trackingState !== 'active') return;
    syncElapsedAndCalories();
    const timer = window.setInterval(syncElapsedAndCalories, 1000);
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        syncElapsedAndCalories();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [trackingState, syncElapsedAndCalories]);

  const startGpsWatch = useCallback(() => {
    stopGpsWatch();
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setPermissionState('unsupported');
      return;
    }

    try {
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          setPermissionState('granted');
          const { latitude, longitude, accuracy, speed, altitude } = pos.coords;
          const nowTs = pos.timestamp || Date.now();
          const coord: OutdoorLatLng = { lat: latitude, lng: longitude };
          setCurrentPosition(coord);

          // Ignore coarse tower/WiFi jumps over 45m during active route capture
          if (typeof accuracy === 'number' && accuracy > 45) return;

          const sample: TimedGpsSample = {
            lat: latitude,
            lng: longitude,
            ts: nowTs,
            alt: typeof altitude === 'number' && Number.isFinite(altitude) ? altitude : null,
          };

          hasRealGpsFixRef.current = true;
          const prev = lastSampleRef.current;

          if (!prev) {
            lastSampleRef.current = sample;
            lastAcceptedAltRef.current = sample.alt;
            lastMovementTsRef.current = Date.now();
            setRoutePoints((pts) => (pts.length === 0 ? [coord] : pts));
            return;
          }

          const dtHours = Math.max(0.5 / 3600, (sample.ts - prev.ts) / 3_600_000);
          const segKm = haversineKm(prev, sample);
          const computedKmh = segKm / dtHours;

          // Filter stationary drift (< 3.5m) unless Doppler speed confirms active stride
          const dopplerKmh =
            typeof speed === 'number' && Number.isFinite(speed) && speed >= 0 ? speed * 3.6 : null;

          if (segKm < 0.0035 && (dopplerKmh === null || dopplerKmh < 1.5)) {
            return;
          }
          // Reject impossible GPS teleport spikes (> 42 km/h)
          if (computedKmh > 42) {
            return;
          }

          // Elevation gain & incline grade calculation (noise floor 1.5m)
          if (sample.alt !== null && lastAcceptedAltRef.current !== null && segKm > 0.008) {
            const altDiffM = sample.alt - lastAcceptedAltRef.current;
            if (altDiffM >= 1.5 && altDiffM <= 25) {
              setElevationGainM((g) => g + altDiffM);
              recentGradeRef.current = Math.min(0.15, altDiffM / (segKm * 1000));
              lastAcceptedAltRef.current = sample.alt;
            } else if (altDiffM <= -1.5) {
              recentGradeRef.current = 0;
              lastAcceptedAltRef.current = sample.alt;
            }
          } else if (sample.alt !== null && lastAcceptedAltRef.current === null) {
            lastAcceptedAltRef.current = sample.alt;
          }

          lastSampleRef.current = sample;
          lastMovementTsRef.current = Date.now();

          const rawInstantSpeed =
            dopplerKmh !== null ? dopplerKmh * 0.6 + computedKmh * 0.4 : computedKmh;
          const clampedSpeed = Math.min(36, Math.max(0, rawInstantSpeed));
          const smoothedSpeed =
            liveSpeedKmhRef.current > 0
              ? liveSpeedKmhRef.current * 0.55 + clampedSpeed * 0.45
              : clampedSpeed;

          liveSpeedKmhRef.current = smoothedSpeed;
          setCurrentSpeedKmh(smoothedSpeed);
          setMaxSpeedKmh((m) => Math.max(m, smoothedSpeed));
          setDistanceKm((d) => d + segKm);
          setRoutePoints((pts) => [...pts, coord]);
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            setPermissionState('denied');
          }
        },
        {
          enableHighAccuracy: true,
          maximumAge: 1500,
          timeout: 10000,
        }
      );
    } catch {
      setPermissionState('unsupported');
    }
  }, [stopGpsWatch]);

  const safeOutdoorReturnPage =
    outdoorReturnPage === 'outdoor' || outdoorReturnPage === 'outdoor-history'
      ? 'today'
      : outdoorReturnPage;

  const handleBackRequest = useCallback(() => {
    if (shareSession) {
      setShareSession(null);
      return true;
    }
    if (justFinishedSession) {
      setJustFinishedSession(null);
      return true;
    }
    if (confirmLeaveTarget) {
      setConfirmLeaveTarget(null);
      return true;
    }
    if (trackingState !== 'idle' && elapsedSeconds >= 5) {
      setConfirmLeaveTarget('back');
      return true;
    }
    stopGpsWatch();
    navigateTo(safeOutdoorReturnPage);
    return true;
  }, [
    shareSession,
    justFinishedSession,
    confirmLeaveTarget,
    trackingState,
    elapsedSeconds,
    stopGpsWatch,
    navigateTo,
    safeOutdoorReturnPage,
  ]);

  useAndroidBackHandler(true, handleBackRequest);

  useEffect(() => {
    if (!confirmLeaveTarget && !justFinishedSession) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConfirmLeaveTarget(null);
        setJustFinishedSession(null);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [confirmLeaveTarget, justFinishedSession]);

  const resetSessionState = () => {
    stopGpsWatch();
    activeStartMsRef.current = null;
    accumulatedMsRef.current = 0;
    lastTickSecondRef.current = 0;
    liveSpeedKmhRef.current = 0;
    lastMovementTsRef.current = 0;
    recentGradeRef.current = 0;
    lastSampleRef.current = null;
    lastAcceptedAltRef.current = null;
    hasRealGpsFixRef.current = false;
    setTrackingState('idle');
    setElapsedSeconds(0);
    setDistanceKm(0);
    setCaloriesKcal(0);
    setCurrentSpeedKmh(0);
    setMaxSpeedKmh(0);
    setElevationGainM(0);
    setRoutePoints([]);
  };

  const handleStart = () => {
    accumulatedMsRef.current = 0;
    activeStartMsRef.current = Date.now();
    lastTickSecondRef.current = 0;
    lastMovementTsRef.current = Date.now();
    recentGradeRef.current = 0;
    lastSampleRef.current = null;
    lastAcceptedAltRef.current = null;
    hasRealGpsFixRef.current = false;
    liveSpeedKmhRef.current = indoorMode ? ACTIVITY_PROFILES[selectedActivity].speedKmh : 0;

    setElapsedSeconds(0);
    setDistanceKm(0);
    setCaloriesKcal(0);
    setCurrentSpeedKmh(liveSpeedKmhRef.current);
    setMaxSpeedKmh(liveSpeedKmhRef.current);
    setElevationGainM(0);
    setRoutePoints(currentPosition ? [currentPosition] : []);
    setTrackingState('active');
    if (!indoorMode) {
      startGpsWatch();
    }
  };

  const handlePause = () => {
    syncElapsedAndCalories();
    if (activeStartMsRef.current !== null) {
      accumulatedMsRef.current += Math.max(0, Date.now() - activeStartMsRef.current);
      activeStartMsRef.current = null;
    }
    stopGpsWatch();
    liveSpeedKmhRef.current = 0;
    setCurrentSpeedKmh(0);
    setTrackingState('paused');
  };

  const handleResume = () => {
    activeStartMsRef.current = Date.now();
    lastMovementTsRef.current = Date.now();
    lastSampleRef.current = null;
    setTrackingState('active');
    if (!indoorMode) {
      startGpsWatch();
    }
  };

  const handleFinish = (): OutdoorActivitySession => {
    syncElapsedAndCalories();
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
      maxSpeedKmh: maxSpeedKmh > 0 ? Number(maxSpeedKmh.toFixed(1)) : undefined,
      elevationGainM: elevationGainM >= 1 ? Math.round(elevationGainM) : undefined,
      caloriesBurned: finalBurn,
      gpsMode: indoorMode ? 'indoor' : 'gps',
      routePoints: routePoints.length >= 2 ? downsampleRoutePoints(routePoints) : undefined,
      completedAtISO: new Date().toISOString(),
    };

    logOutdoorSession(session);
    showToast(
      `${activityLabel} saved · ${formatDistanceWithUnit(finalDistKm, isImperial)} in ${formatDurationHMS(finalSecs)}`
    );
    resetSessionState();
    setJustFinishedSession(session);
    return session;
  };

  const handleOpenHistory = () => {
    if (trackingState !== 'idle' && elapsedSeconds >= 5) {
      setConfirmLeaveTarget('history');
      return;
    }
    stopGpsWatch();
    navigateTo('outdoor-history');
  };

  const handleRecenter = () => {
    setRecenterSignal((s) => s + 1);
    probeCurrentLocation();
    showToast('Centered on current location');
  };

  const avgSpeedForPace = useMemo(() => {
    if (elapsedSeconds > 0 && distanceKm > 0) {
      return distanceKm / (elapsedSeconds / 3600);
    }
    return currentSpeedKmh;
  }, [elapsedSeconds, distanceKm, currentSpeedKmh]);

  const displayDistance = formatDistanceValue(distanceKm, isImperial);
  const distanceUnit = isImperial ? 'mi' : 'km';
  const displaySpeed =
    trackingState === 'active' || elapsedSeconds > 0
      ? formatSpeedValue(currentSpeedKmh, isImperial)
      : '0.0';
  const speedUnit = isImperial ? 'mph' : 'km/h';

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

          <button
            type="button"
            onClick={handleOpenHistory}
            aria-label="Activity timeline history"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#202328] text-white border border-[#2C3038] hover:bg-[#2A2D34] active:scale-95 transition-transform duration-100 shrink-0 relative"
          >
            <History className="w-[18px] h-[18px]" aria-hidden="true" />
            {outdoorSessions.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#C2E846] text-[#121316] font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
                {outdoorSessions.length > 9 ? '9+' : outdoorSessions.length}
              </span>
            )}
          </button>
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
                    active ? 'bg-white text-[#121316]' : 'text-[#A1A6B0] hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </section>

          {/* Live Google Maps Route Card */}
          <section
            aria-label="Live route map"
            className="relative rounded-[20px] overflow-hidden bg-[#0C0D10] border border-[#2C3038] h-[320px] sm:h-[360px] min-h-[300px] lg:min-h-[380px] lg:flex-1"
          >
            <OutdoorLiveMap
              activityType={selectedActivity}
              trackingState={trackingState}
              currentPosition={currentPosition}
              routePoints={routePoints}
              permissionState={permissionState}
              recenterSignal={recenterSignal}
              onRequestLocation={() => {
                setIndoorMode(false);
                probeCurrentLocation();
                if (trackingState === 'active') startGpsWatch();
              }}
              onRecenter={handleRecenter}
              onUseManualMode={() => {
                setIndoorMode(true);
                showToast('Indoor pace mode active');
              }}
              isManualMode={indoorMode}
            />
          </section>

          {/* Live Activity Metrics Card */}
          <section
            aria-label="Live activity metrics"
            className="bg-[#191B1F] rounded-[20px] border border-[#2C3038] p-4 flex flex-col gap-3.5"
          >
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

            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#2C3038]">
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="font-label text-[11px] font-medium text-[#A1A6B0]">
                  Avg Pace
                </span>
                <span className="font-mono text-[13px] font-semibold text-white tabular-nums truncate">
                  {elapsedSeconds > 0 && distanceKm > 0
                    ? formatPace(avgSpeedForPace, isImperial)
                    : isImperial
                      ? '-- min/mi'
                      : '-- min/km'}
                </span>
              </div>

              <div className="flex flex-col gap-0.5 min-w-0 pl-2.5 border-l border-[#2C3038]">
                <span className="font-label text-[11px] font-medium text-[#A1A6B0]">Speed</span>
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
                  onClick={() => handleFinish()}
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
                    onClick={() => handleFinish()}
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

      {/* Post-Finish Summary + Instant Share */}
      {justFinishedSession && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="outdoor-summary-title"
          onClick={() => setJustFinishedSession(null)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#191B1F] border border-[#2C3038] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex flex-col gap-1">
              <span className="font-label text-xs font-semibold uppercase tracking-wider text-[#C2E846]">
                Activity Saved
              </span>
              <h2 id="outdoor-summary-title" className="font-headline text-xl font-bold text-white">
                {ACTIVITY_PROFILES[justFinishedSession.type].label} Complete
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#121316] border border-[#2C3038] p-3.5">
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-[11px] text-[#A1A6B0]">Distance</span>
                <span className="font-headline text-base font-bold text-white tabular-nums">
                  {formatDistanceWithUnit(justFinishedSession.distanceKm, isImperial)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 pl-2 border-l border-[#2C3038]">
                <span className="font-label text-[11px] text-[#A1A6B0]">Time</span>
                <span className="font-mono text-base font-bold text-white tabular-nums">
                  {formatDurationHMS(justFinishedSession.durationSeconds)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 pl-2 border-l border-[#2C3038]">
                <span className="font-label text-[11px] text-[#A1A6B0]">Calories</span>
                <span className="font-mono text-base font-bold text-[#FC7059] tabular-nums">
                  {justFinishedSession.caloriesBurned} kcal
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const s = justFinishedSession;
                  setJustFinishedSession(null);
                  setShareSession(s);
                }}
                className="min-h-12 rounded-full bg-[#C2E846] text-[#121316] font-label text-sm font-bold inline-flex items-center justify-center gap-2"
              >
                <Share2 className="w-4 h-4" aria-hidden="true" />
                <span>Share</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setJustFinishedSession(null);
                  navigateTo('outdoor-history');
                }}
                className="min-h-12 rounded-full bg-[#202328] border border-[#2C3038] text-white font-label text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <History className="w-4 h-4" aria-hidden="true" />
                <span>Timeline</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Leaving Active Session */}
      {confirmLeaveTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="leave-outdoor-title"
          onClick={() => setConfirmLeaveTarget(null)}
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
                You have an active {ACTIVITY_PROFILES[selectedActivity].label.toLowerCase()} session (
                {displayDistance} {distanceUnit}).
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const target = confirmLeaveTarget;
                  setConfirmLeaveTarget(null);
                  resetSessionState();
                  navigateTo(target === 'history' ? 'outdoor-history' : safeOutdoorReturnPage);
                }}
                className="min-h-12 rounded-full border border-[#2C3038] bg-[#202328] text-white font-label text-sm font-semibold"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = confirmLeaveTarget;
                  setConfirmLeaveTarget(null);
                  handleFinish();
                  setJustFinishedSession(null);
                  navigateTo(target === 'history' ? 'outdoor-history' : safeOutdoorReturnPage);
                }}
                className="min-h-12 rounded-full bg-[#C2E846] text-[#121316] font-label text-sm font-bold"
              >
                Save &amp; exit
              </button>
            </div>
          </div>
        </div>
      )}

      {shareSession && (
        <ShareOutdoorModal
          session={shareSession}
          isImperial={isImperial}
          onClose={() => setShareSession(null)}
        />
      )}
    </div>
  );
}
