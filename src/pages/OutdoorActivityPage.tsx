import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import {
  Activity,
  ArrowLeft,
  Bike,
  Check,
  ChevronDown,
  Footprints,
  History,
  Pause,
  Play,
  Share2,
  Square,
  X,
  Zap,
} from 'lucide-react';
import { OutdoorLiveMap } from '../components/outdoor/OutdoorLiveMap';
import { ShareOutdoorModal } from '../components/outdoor/ShareOutdoorModal';
import { useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import {
  openAppLocationSettings,
  probeCurrentGpsFix,
  requestLocationPermission,
  startActiveGpsWatch,
  startIdleLocationPreview,
  type GpsPositionFix,
  type LocationPermissionStatus,
} from '../services/gpsTrackingService';
import type {
  OutdoorActivitySession,
  OutdoorActivityType,
  OutdoorLatLng,
} from '../types/calothrix';
import {
  ACTIVITY_ORDER,
  ACTIVITY_PROFILES,
  calculateAverageSpeedKmh,
  calculateRealtimeKcalPerSecond,
  clearActiveOutdoorDraft,
  computeRecoveredTiming,
  downsampleRoutePoints,
  evaluateGpsSample,
  formatDistanceValue,
  formatDistanceWithUnit,
  formatDurationHMS,
  formatPace,
  formatSpeedValue,
  formatSpeedWithUnit,
  readActiveOutdoorDraft,
  saveActiveOutdoorDraft,
  type TimedGpsSample,
} from '../utils/outdoorMetrics';

function ActivityIcon({
  type,
  className = 'w-5 h-5',
}: {
  type: OutdoorActivityType;
  className?: string;
}) {
  if (type === 'walking') return <Footprints className={className} aria-hidden="true" />;
  if (type === 'jogging') return <Activity className={className} aria-hidden="true" />;
  if (type === 'cycling') return <Bike className={className} aria-hidden="true" />;
  return <Zap className={className} aria-hidden="true" />;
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
  const [sportPickerOpen, setSportPickerOpen] = useState(false);
  const [trackingState, setTrackingState] = useState<'idle' | 'active' | 'paused'>('idle');
  const [elapsedMs, setElapsedMs] = useState(0);
  const [distanceKm, setDistanceKm] = useState(0);
  const [currentSpeedKmh, setCurrentSpeedKmh] = useState(0);
  const [maxSpeedKmh, setMaxSpeedKmh] = useState(0);
  const [elevationGainM, setElevationGainM] = useState(0);
  const [caloriesKcal, setCaloriesKcal] = useState(0);
  const [currentPosition, setCurrentPosition] = useState<OutdoorLatLng | null>(null);
  const [routePoints, setRoutePoints] = useState<OutdoorLatLng[]>([]);
  const [permissionState, setPermissionState] = useState<LocationPermissionStatus>('prompt');
  const [indoorMode, setIndoorMode] = useState(false);
  const [recenterSignal, setRecenterSignal] = useState(0);
  const [confirmLeaveTarget, setConfirmLeaveTarget] = useState<'back' | 'history' | null>(null);
  const [justFinishedSession, setJustFinishedSession] = useState<OutdoorActivitySession | null>(
    null
  );
  const [shareSession, setShareSession] = useState<OutdoorActivitySession | null>(null);

  // Refs synced for exact millisecond integration, background GPS continuity & crash recovery
  const activeStartMsRef = useRef<number | null>(null);
  const accumulatedMsRef = useRef<number>(0);
  const lastTickMsRef = useRef<number>(0);
  const lastSavedSecRef = useRef<number>(0);
  const selectedActivityRef = useRef<OutdoorActivityType>(selectedActivity);
  selectedActivityRef.current = selectedActivity;
  const trackingStateRef = useRef<'idle' | 'active' | 'paused'>(trackingState);
  trackingStateRef.current = trackingState;
  const weightKgRef = useRef<number>(weightKg);
  weightKgRef.current = weightKg;
  const indoorModeRef = useRef<boolean>(indoorMode);
  indoorModeRef.current = indoorMode;

  const distanceKmRef = useRef<number>(0);
  const caloriesKcalRef = useRef<number>(0);
  const elevationGainMRef = useRef<number>(0);
  const maxSpeedKmhRef = useRef<number>(0);
  const routePointsRef = useRef<OutdoorLatLng[]>([]);

  const liveSpeedKmhRef = useRef<number>(0);
  const lastMovementTsRef = useRef<number>(0);
  const recentGradeRef = useRef<number>(0);
  const lastSampleRef = useRef<TimedGpsSample | null>(null);
  const lastAcceptedAltRef = useRef<number | null>(null);
  const hasRealGpsFixRef = useRef<boolean>(false);

  const watchStopRef = useRef<(() => Promise<void>) | null>(null);
  const watchGenerationRef = useRef<number>(0);
  const restoredOnMountRef = useRef<boolean>(false);

  const activeProfile = ACTIVITY_PROFILES[selectedActivity];
  const elapsedSeconds = Math.floor(elapsedMs / 1000);

  const persistActiveDraft = useCallback(() => {
    const state = trackingStateRef.current;
    if (state !== 'active' && state !== 'paused') return;
    saveActiveOutdoorDraft({
      version: 1,
      selectedActivity: selectedActivityRef.current,
      trackingState: state,
      indoorMode: indoorModeRef.current,
      activeStartMs: activeStartMsRef.current,
      accumulatedMs: accumulatedMsRef.current,
      distanceKm: distanceKmRef.current,
      caloriesKcal: caloriesKcalRef.current,
      elevationGainM: elevationGainMRef.current,
      maxSpeedKmh: maxSpeedKmhRef.current,
      currentSpeedKmh: liveSpeedKmhRef.current,
      routePoints: routePointsRef.current,
      lastSample: lastSampleRef.current,
      lastAcceptedAltM: lastAcceptedAltRef.current,
      lastMovementTs: lastMovementTsRef.current,
      recentGrade: recentGradeRef.current,
      savedAtMs: Date.now(),
    });
  }, []);

  const stopGpsWatch = useCallback(() => {
    watchGenerationRef.current += 1;
    const stop = watchStopRef.current;
    watchStopRef.current = null;
    if (stop) {
      void stop();
    }
  }, []);

  const probeCurrentLocation = useCallback(() => {
    void probeCurrentGpsFix({
      onPermissionChange: (status) => {
        setPermissionState(status);
      },
      onFix: (fix, isCoarseInitial) => {
        setPermissionState('granted');
        const coord: OutdoorLatLng = { lat: fix.lat, lng: fix.lng };
        if (isCoarseInitial) {
          setCurrentPosition((prev) => prev ?? coord);
        } else {
          setCurrentPosition(coord);
        }
      },
    });
  }, []);

  const handleIncomingGpsFix = useCallback(
    (fix: GpsPositionFix) => {
      if (trackingStateRef.current !== 'active' || indoorModeRef.current) return;

      const isNative = Capacitor.isNativePlatform();
      if (
        Number.isFinite(fix.lat) &&
        Number.isFinite(fix.lng) &&
        (fix.accuracyM === null || fix.accuracyM <= 180)
      ) {
        setCurrentPosition({ lat: fix.lat, lng: fix.lng });
      }

      const evaluation = evaluateGpsSample({
        lat: fix.lat,
        lng: fix.lng,
        ts: fix.ts,
        accuracyM: fix.accuracyM,
        speedMps: fix.speedMps,
        altitudeM: fix.altitudeM,
        prevSample: lastSampleRef.current,
        lastAcceptedAltM: lastAcceptedAltRef.current,
        prevSmoothedSpeedKmh: liveSpeedKmhRef.current,
        prevGrade: recentGradeRef.current,
        isNative,
        activityType: selectedActivityRef.current,
      });

      if (!evaluation.accepted) {
        return;
      }

      hasRealGpsFixRef.current = true;
      lastSampleRef.current = evaluation.sample;
      lastAcceptedAltRef.current = evaluation.nextLastAcceptedAltM;
      recentGradeRef.current = evaluation.nextGrade;
      lastMovementTsRef.current = Date.now();

      if (evaluation.isFirstFix) {
        if (routePointsRef.current.length <= 1) {
          routePointsRef.current = [evaluation.coord];
          setRoutePoints([evaluation.coord]);
        }
        if (evaluation.smoothedSpeedKmh > 0) {
          liveSpeedKmhRef.current = evaluation.smoothedSpeedKmh;
          setCurrentSpeedKmh(evaluation.smoothedSpeedKmh);
          if (evaluation.smoothedSpeedKmh > maxSpeedKmhRef.current) {
            maxSpeedKmhRef.current = evaluation.smoothedSpeedKmh;
            setMaxSpeedKmh(evaluation.smoothedSpeedKmh);
          }
        }
        persistActiveDraft();
        return;
      }

      liveSpeedKmhRef.current = evaluation.smoothedSpeedKmh;
      setCurrentSpeedKmh(evaluation.smoothedSpeedKmh);

      if (evaluation.smoothedSpeedKmh > maxSpeedKmhRef.current) {
        maxSpeedKmhRef.current = evaluation.smoothedSpeedKmh;
        setMaxSpeedKmh(evaluation.smoothedSpeedKmh);
      }

      if (evaluation.elevationGainDeltaM > 0) {
        elevationGainMRef.current += evaluation.elevationGainDeltaM;
        setElevationGainM(elevationGainMRef.current);
      }

      distanceKmRef.current += evaluation.segmentKm;
      setDistanceKm(distanceKmRef.current);

      const nextPoints = [...routePointsRef.current, evaluation.coord];
      routePointsRef.current = nextPoints;
      setRoutePoints(nextPoints);

      persistActiveDraft();
    },
    [persistActiveDraft]
  );

  const startGpsWatch = useCallback(() => {
    stopGpsWatch();
    const myGen = ++watchGenerationRef.current;
    const activityLabel = ACTIVITY_PROFILES[selectedActivityRef.current].label;

    void startActiveGpsWatch({
      activityLabel,
      onPermissionChange: (status) => {
        if (watchGenerationRef.current !== myGen) return;
        setPermissionState(status);
      },
      onFix: (fix) => {
        if (watchGenerationRef.current !== myGen) return;
        setPermissionState('granted');
        handleIncomingGpsFix(fix);
      },
    }).then((handle) => {
      if (watchGenerationRef.current !== myGen) {
        void handle.stop();
        return;
      }
      watchStopRef.current = handle.stop;
    });
  }, [handleIncomingGpsFix, stopGpsWatch]);

  const syncElapsedAndCalories = useCallback(() => {
    const now = Date.now();
    const runningDelta =
      activeStartMsRef.current !== null ? Math.max(0, now - activeStartMsRef.current) : 0;
    const totalMs = accumulatedMsRef.current + runningDelta;
    setElapsedMs(totalMs);

    const deltaMs = totalMs - lastTickMsRef.current;
    if (deltaMs <= 0) return;
    lastTickMsRef.current = totalMs;
    const deltaSec = deltaMs / 1000;

    if (indoorModeRef.current) {
      const targetSpeed = ACTIVITY_PROFILES[selectedActivityRef.current].speedKmh;
      liveSpeedKmhRef.current = targetSpeed;
      setCurrentSpeedKmh(targetSpeed);
      if (targetSpeed > maxSpeedKmhRef.current) {
        maxSpeedKmhRef.current = targetSpeed;
        setMaxSpeedKmh(targetSpeed);
      }
      distanceKmRef.current += (targetSpeed / 3600) * deltaSec;
      setDistanceKm(distanceKmRef.current);

      const kcalPerSec = calculateRealtimeKcalPerSecond({
        speedKmh: targetSpeed,
        activityType: selectedActivityRef.current,
        weightKg: weightKgRef.current,
        grade: 0,
      });
      caloriesKcalRef.current += kcalPerSec * deltaSec;
      setCaloriesKcal(caloriesKcalRef.current);
    } else {
      const timeSinceMoveMs = now - lastMovementTsRef.current;
      let effectiveSpeedKmh = liveSpeedKmhRef.current;

      if (hasRealGpsFixRef.current && timeSinceMoveMs > 5000 && liveSpeedKmhRef.current > 0) {
        effectiveSpeedKmh = Math.max(0, liveSpeedKmhRef.current * 0.45);
        if (effectiveSpeedKmh < 0.5) effectiveSpeedKmh = 0;
        liveSpeedKmhRef.current = effectiveSpeedKmh;
        setCurrentSpeedKmh(effectiveSpeedKmh);
      }

      // Guard against overcounting calories during long background pauses while stopped
      if (hasRealGpsFixRef.current && timeSinceMoveMs > 8000 && deltaSec > 6) {
        const restingRate = calculateRealtimeKcalPerSecond({
          speedKmh: 0,
          activityType: selectedActivityRef.current,
          weightKg: weightKgRef.current,
          grade: 0,
        });
        caloriesKcalRef.current += restingRate * deltaSec;
      } else {
        const kcalPerSec = calculateRealtimeKcalPerSecond({
          speedKmh: effectiveSpeedKmh,
          activityType: selectedActivityRef.current,
          weightKg: weightKgRef.current,
          grade: recentGradeRef.current,
        });
        caloriesKcalRef.current += kcalPerSec * deltaSec;
      }
      setCaloriesKcal(caloriesKcalRef.current);
    }

    const totalSec = Math.floor(totalMs / 1000);
    if (totalSec - lastSavedSecRef.current >= 5) {
      lastSavedSecRef.current = totalSec;
      persistActiveDraft();
    }
  }, [persistActiveDraft]);

  // Mount: check interruption draft & probe live GPS position; unmount: flush draft & clear watcher
  useEffect(() => {
    if (!restoredOnMountRef.current) {
      restoredOnMountRef.current = true;
      const draft = readActiveOutdoorDraft();
      if (draft) {
        const timing = computeRecoveredTiming(draft);
        selectedActivityRef.current = draft.selectedActivity;
        indoorModeRef.current = draft.indoorMode;
        trackingStateRef.current = draft.trackingState;
        activeStartMsRef.current = timing.activeStartMs;
        accumulatedMsRef.current = timing.accumulatedMs;
        lastTickMsRef.current = timing.totalMs;
        lastSavedSecRef.current = timing.elapsedSeconds;

        distanceKmRef.current = draft.distanceKm;
        caloriesKcalRef.current = draft.caloriesKcal;
        elevationGainMRef.current = draft.elevationGainM;
        maxSpeedKmhRef.current = draft.maxSpeedKmh;
        routePointsRef.current = draft.routePoints;
        liveSpeedKmhRef.current = draft.trackingState === 'active' ? draft.currentSpeedKmh : 0;
        lastSampleRef.current = draft.lastSample;
        lastAcceptedAltRef.current = draft.lastAcceptedAltM;
        lastMovementTsRef.current = draft.lastMovementTs;
        recentGradeRef.current = draft.recentGrade;
        hasRealGpsFixRef.current = Boolean(draft.lastSample);

        setSelectedActivity(draft.selectedActivity);
        setIndoorMode(draft.indoorMode);
        setElapsedMs(timing.totalMs);
        setDistanceKm(draft.distanceKm);
        setCaloriesKcal(draft.caloriesKcal);
        setElevationGainM(draft.elevationGainM);
        setMaxSpeedKmh(draft.maxSpeedKmh);
        setCurrentSpeedKmh(liveSpeedKmhRef.current);
        setRoutePoints(draft.routePoints);
        if (draft.routePoints.length > 0) {
          setCurrentPosition(draft.routePoints[draft.routePoints.length - 1]);
        }
        setTrackingState(draft.trackingState);

        if (draft.trackingState === 'active' && !draft.indoorMode) {
          startGpsWatch();
        }
        showToast('Resumed your active outdoor session');
      } else {
        probeCurrentLocation();
      }
    } else {
      probeCurrentLocation();
    }

    return () => {
      persistActiveDraft();
      stopGpsWatch();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep user's current marker locked to real-time location while idle on the map screen
  useEffect(() => {
    if (trackingState !== 'idle' || indoorMode) return;
    let disposed = false;
    let stopFn: (() => Promise<void>) | null = null;

    void startIdleLocationPreview({
      onPermissionChange: (status) => {
        if (!disposed) setPermissionState(status);
      },
      onFix: (fix) => {
        if (disposed) return;
        setPermissionState('granted');
        if (Number.isFinite(fix.lat) && Number.isFinite(fix.lng)) {
          setCurrentPosition({ lat: fix.lat, lng: fix.lng });
        }
      },
    }).then((handle) => {
      if (disposed) {
        void handle.stop();
      } else {
        stopFn = handle.stop;
      }
    });

    return () => {
      disposed = true;
      if (stopFn) {
        void stopFn();
      }
    };
  }, [trackingState, indoorMode]);

  useEffect(() => {
    if (trackingState !== 'active') return;
    syncElapsedAndCalories();
    const timer = window.setInterval(syncElapsedAndCalories, 500);
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        syncElapsedAndCalories();
      } else {
        persistActiveDraft();
      }
    };
    const onPageHide = () => persistActiveDraft();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', onPageHide);

    const nativeSubPromise = Capacitor.isNativePlatform()
      ? CapacitorApp.addListener('appStateChange', ({ isActive }) => {
          if (isActive) {
            syncElapsedAndCalories();
          } else {
            persistActiveDraft();
          }
        })
      : null;

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pagehide', onPageHide);
      void nativeSubPromise?.then((handle) => handle.remove()).catch(() => {});
    };
  }, [trackingState, syncElapsedAndCalories, persistActiveDraft]);

  const safeOutdoorReturnPage =
    outdoorReturnPage === 'outdoor' || outdoorReturnPage === 'outdoor-history'
      ? 'today'
      : outdoorReturnPage;

  const handleBackRequest = useCallback(() => {
    if (shareSession) {
      setShareSession(null);
      return true;
    }
    if (sportPickerOpen) {
      setSportPickerOpen(false);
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
    clearActiveOutdoorDraft();
    stopGpsWatch();
    navigateTo(safeOutdoorReturnPage);
    return true;
  }, [
    shareSession,
    sportPickerOpen,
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
    if (!confirmLeaveTarget && !justFinishedSession && !sportPickerOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSportPickerOpen(false);
        setConfirmLeaveTarget(null);
        setJustFinishedSession(null);
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [confirmLeaveTarget, justFinishedSession, sportPickerOpen]);

  const resetSessionState = () => {
    stopGpsWatch();
    clearActiveOutdoorDraft();
    activeStartMsRef.current = null;
    accumulatedMsRef.current = 0;
    lastTickMsRef.current = 0;
    lastSavedSecRef.current = 0;
    liveSpeedKmhRef.current = 0;
    lastMovementTsRef.current = 0;
    recentGradeRef.current = 0;
    lastSampleRef.current = null;
    lastAcceptedAltRef.current = null;
    hasRealGpsFixRef.current = false;
    distanceKmRef.current = 0;
    caloriesKcalRef.current = 0;
    elevationGainMRef.current = 0;
    maxSpeedKmhRef.current = 0;
    routePointsRef.current = [];
    trackingStateRef.current = 'idle';
    setTrackingState('idle');
    setElapsedMs(0);
    setDistanceKm(0);
    setCaloriesKcal(0);
    setCurrentSpeedKmh(0);
    setMaxSpeedKmh(0);
    setElevationGainM(0);
    setRoutePoints([]);
  };

  const handleSelectActivity = (type: OutdoorActivityType) => {
    selectedActivityRef.current = type;
    setSelectedActivity(type);
    setSportPickerOpen(false);
    if (trackingStateRef.current === 'active' || trackingStateRef.current === 'paused') {
      persistActiveDraft();
    }
  };

  const handleStart = async () => {
    setSportPickerOpen(false);
    if (!indoorMode) {
      const status = await requestLocationPermission();
      setPermissionState(status);
      if (status === 'denied') {
        showToast('Enable location access to record your GPS route');
      }
    }

    const startPts = currentPosition ? [currentPosition] : [];
    const now = Date.now();
    accumulatedMsRef.current = 0;
    activeStartMsRef.current = now;
    lastTickMsRef.current = 0;
    lastSavedSecRef.current = 0;
    lastMovementTsRef.current = now;
    recentGradeRef.current = 0;
    lastSampleRef.current = null;
    lastAcceptedAltRef.current = null;
    hasRealGpsFixRef.current = false;
    distanceKmRef.current = 0;
    caloriesKcalRef.current = 0;
    elevationGainMRef.current = 0;
    routePointsRef.current = startPts;

    const initialSpeed = indoorMode ? ACTIVITY_PROFILES[selectedActivity].speedKmh : 0;
    liveSpeedKmhRef.current = initialSpeed;
    maxSpeedKmhRef.current = initialSpeed;
    trackingStateRef.current = 'active';

    setElapsedMs(0);
    setDistanceKm(0);
    setCaloriesKcal(0);
    setCurrentSpeedKmh(initialSpeed);
    setMaxSpeedKmh(initialSpeed);
    setElevationGainM(0);
    setRoutePoints(startPts);
    setTrackingState('active');
    persistActiveDraft();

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
    trackingStateRef.current = 'paused';
    setCurrentSpeedKmh(0);
    setTrackingState('paused');
    persistActiveDraft();
  };

  const handleResume = () => {
    const now = Date.now();
    activeStartMsRef.current = now;
    lastMovementTsRef.current = now;
    lastSampleRef.current = null;
    trackingStateRef.current = 'active';
    setTrackingState('active');
    persistActiveDraft();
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
    const finalSecs = Math.max(1, Math.round(totalMs / 1000));
    const rawDistKm = Math.max(0, distanceKmRef.current);
    const finalDistKm = Number(rawDistKm.toFixed(3));
    const exactAvgSpeed = calculateAverageSpeedKmh(rawDistKm, Math.max(500, totalMs));
    const roundedAvgSpeed = Number(exactAvgSpeed.toFixed(1));
    const rawMaxSpeed = Math.max(maxSpeedKmhRef.current, rawDistKm > 0 ? exactAvgSpeed : 0);
    const finalBurn = caloriesKcalRef.current >= 0.5 ? Math.round(caloriesKcalRef.current) : 0;
    const activityLabel = ACTIVITY_PROFILES[selectedActivity].label;
    const finalRoute = routePointsRef.current;

    const session: OutdoorActivitySession = {
      id: `out-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dateISO: selectedDateISO,
      type: selectedActivity,
      distanceKm: finalDistKm,
      durationSeconds: finalSecs,
      avgSpeedKmh: roundedAvgSpeed,
      maxSpeedKmh: rawMaxSpeed > 0 ? Number(rawMaxSpeed.toFixed(1)) : undefined,
      elevationGainM:
        elevationGainMRef.current >= 1 ? Math.round(elevationGainMRef.current) : undefined,
      caloriesBurned: finalBurn,
      gpsMode: indoorMode ? 'indoor' : 'gps',
      routePoints: finalRoute.length >= 2 ? downsampleRoutePoints(finalRoute) : undefined,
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
    setSportPickerOpen(false);
    if (trackingState !== 'idle' && elapsedSeconds >= 5) {
      setConfirmLeaveTarget('history');
      return;
    }
    clearActiveOutdoorDraft();
    stopGpsWatch();
    navigateTo('outdoor-history');
  };

  const handleRecenter = () => {
    setRecenterSignal((s) => s + 1);
    probeCurrentLocation();
    showToast('Centered on current location');
  };

  const handleRetryLocation = async () => {
    setIndoorMode(false);
    indoorModeRef.current = false;
    if (Capacitor.isNativePlatform() && permissionState === 'denied') {
      const requested = await requestLocationPermission();
      setPermissionState(requested);
      if (requested === 'denied') {
        await openAppLocationSettings();
      }
    }
    probeCurrentLocation();
    if (trackingStateRef.current === 'active') {
      startGpsWatch();
    }
  };

  const liveAvgSpeedKmh = useMemo(
    () => calculateAverageSpeedKmh(distanceKm, elapsedMs),
    [distanceKm, elapsedMs]
  );

  const displayDistance = formatDistanceValue(distanceKm, isImperial);
  const distanceUnit = isImperial ? 'mi' : 'km';
  const displayAvgSpeed = formatSpeedValue(liveAvgSpeedKmh, isImperial);
  const displayCurrentSpeed =
    trackingState === 'active' ? formatSpeedValue(currentSpeedKmh, isImperial) : '0.0';
  const speedUnit = isImperial ? 'mph' : 'km/h';

  const isCycling = selectedActivity === 'cycling';
  const showElevationBadge = elevationGainM >= 1;

  // Keeps floating map zoom/layer/recenter controls above the bottom dock
  const controlsBottomClassName =
    trackingState === 'paused'
      ? 'bottom-[max(19.25rem,calc(env(safe-area-inset-bottom)+18.25rem))]'
      : 'bottom-[max(16.75rem,calc(env(safe-area-inset-bottom)+15.75rem))]';

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#0B0E13] text-white select-none">
      {/* FULL-SCREEN DARK MAP */}
      <div className="absolute inset-0 z-0">
        <OutdoorLiveMap
          activityType={selectedActivity}
          trackingState={trackingState}
          currentPosition={currentPosition}
          routePoints={routePoints}
          permissionState={permissionState}
          recenterSignal={recenterSignal}
          controlsBottomClassName={controlsBottomClassName}
          onRequestLocation={() => {
            void handleRetryLocation();
          }}
          onRecenter={handleRecenter}
          onUseManualMode={() => {
            stopGpsWatch();
            indoorModeRef.current = true;
            setIndoorMode(true);
            persistActiveDraft();
            showToast('Indoor pace mode active');
          }}
          isManualMode={indoorMode}
        />
      </div>

      {/* Subtle dark top/bottom scrims for crisp legibility */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-28 z-10 bg-gradient-to-b from-[#0B0E13]/85 via-[#0B0E13]/40 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-64 z-10 bg-gradient-to-t from-[#0B0E13]/92 via-[#0B0E13]/50 to-transparent"
      />

      {/* FLOATING TOP HEADER */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-20 px-4 sm:px-6 pt-[max(0.9rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between gap-2 max-w-2xl mx-auto">
        <button
          type="button"
          onClick={handleBackRequest}
          aria-label="Back"
          className="pointer-events-auto inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#141820]/88 backdrop-blur-md text-white border border-white/12 shadow-lg hover:bg-[#1E2430] active:scale-95 transition-all shrink-0"
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
        </button>

        {/* Compact Status Pill (Floating centered) */}
        <div className="pointer-events-auto inline-flex items-center gap-2 rounded-full bg-[#141820]/88 backdrop-blur-md border border-white/12 px-3.5 py-2 shadow-lg">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              trackingState === 'active'
                ? 'animate-pulse'
                : trackingState === 'paused'
                  ? 'opacity-70'
                  : ''
            }`}
            style={{
              backgroundColor:
                trackingState === 'paused' ? '#FBBF24' : activeProfile.accentColor,
            }}
            aria-hidden="true"
          />
          <span className="font-headline text-sm font-bold text-white tracking-[-0.15px] whitespace-nowrap">
            {trackingState === 'active'
              ? `${activeProfile.label} · Live`
              : trackingState === 'paused'
                ? `${activeProfile.label} · Paused`
                : 'Record Activity'}
          </span>
          {indoorMode && (
            <span className="font-label text-[10px] font-semibold uppercase tracking-wider text-[#C2E846] pl-1 border-l border-white/15">
              Indoor
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleOpenHistory}
          aria-label="Activity timeline history"
          className="pointer-events-auto inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#141820]/88 backdrop-blur-md text-white border border-white/12 shadow-lg hover:bg-[#1E2430] active:scale-95 transition-all shrink-0 relative"
        >
          <History className="w-[18px] h-[18px]" aria-hidden="true" />
          {outdoorSessions.length > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#C2E846] text-[#121316] font-mono text-[10px] font-bold flex items-center justify-center tabular-nums shadow">
              {outdoorSessions.length > 9 ? '9+' : outdoorSessions.length}
            </span>
          )}
        </button>
      </header>

      {/* FLOATING BOTTOM STRAVA-STYLE TELEMETRY & ACTION DOCK */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 px-3.5 sm:px-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <section
          aria-label="Live activity tracker controls"
          className="pointer-events-auto w-full max-w-lg mx-auto rounded-[28px] bg-[#11151D]/92 backdrop-blur-xl border border-white/12 shadow-[0_20px_50px_rgba(0,0,0,0.65)] p-4 flex flex-col gap-3.5"
        >
          {/* Primary Metrics Row: Time | Distance | Avg Speed */}
          <div className="grid grid-cols-3 gap-2">
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-label text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                Duration
              </span>
              <span className="font-mono text-[19px] sm:text-[22px] leading-tight font-bold text-white tabular-nums tracking-[-0.03em] truncate">
                {formatDurationHMS(elapsedSeconds)}
              </span>
            </div>

            <div className="flex flex-col gap-0.5 min-w-0 pl-2.5 border-l border-white/10">
              <span className="font-label text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                Distance
              </span>
              <div className="flex items-baseline gap-1 min-w-0">
                <span className="font-headline text-[21px] sm:text-[24px] leading-tight font-bold text-white tabular-nums truncate">
                  {displayDistance}
                </span>
                <span
                  className="font-label text-[11px] font-bold shrink-0"
                  style={{ color: activeProfile.accentColor }}
                >
                  {distanceUnit}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-0.5 min-w-0 pl-2.5 border-l border-white/10">
              <span className="font-label text-[10px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
                Avg Speed
              </span>
              <div className="flex items-baseline gap-1 min-w-0">
                <span className="font-mono text-[20px] sm:text-[22px] leading-tight font-bold text-[#54BEF7] tabular-nums truncate">
                  {displayAvgSpeed}
                </span>
                <span className="font-label text-[10px] font-semibold text-[#9CA3AF] shrink-0">
                  {speedUnit}
                </span>
              </div>
            </div>
          </div>

          {/* Secondary Metrics Row: Avg Pace | Live Speed | Calories (plus Elev when active) */}
          <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-white/10">
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-label text-[10px] font-medium text-[#9CA3AF]">
                {isCycling ? 'Max Speed' : 'Avg Pace'}
              </span>
              <span className="font-mono text-xs sm:text-[13px] font-semibold text-white tabular-nums truncate">
                {isCycling
                  ? `${formatSpeedValue(maxSpeedKmh, isImperial)} ${speedUnit}`
                  : elapsedMs > 500 && distanceKm > 0
                    ? formatPace(liveAvgSpeedKmh, isImperial)
                    : isImperial
                      ? '-- min/mi'
                      : '-- min/km'}
              </span>
            </div>

            <div className="flex flex-col gap-0.5 min-w-0 pl-2.5 border-l border-white/10">
              <span className="font-label text-[10px] font-medium text-[#9CA3AF]">
                {showElevationBadge && !isCycling ? 'Elev Gain' : 'Current'}
              </span>
              <span className="font-mono text-xs sm:text-[13px] font-semibold text-white tabular-nums truncate">
                {showElevationBadge && !isCycling
                  ? `+${Math.round(elevationGainM)} m`
                  : `${displayCurrentSpeed} ${speedUnit}`}
              </span>
            </div>

            <div className="flex flex-col gap-0.5 min-w-0 pl-2.5 border-l border-white/10">
              <span className="font-label text-[10px] font-medium text-[#9CA3AF]">
                Calories
              </span>
              <span className="font-mono text-xs sm:text-[13px] font-semibold text-[#FC7059] tabular-nums truncate">
                {Math.round(caloriesKcal)} kcal
              </span>
            </div>
          </div>

          {/* Action Row (Strava-style Sport Dropdown + Start / Pause / Resume / Finish) */}
          {trackingState === 'idle' && (
            <div className="flex items-center gap-2.5 pt-0.5">
              {/* Strava-style Sport Selector Dropdown Button */}
              <button
                type="button"
                onClick={() => setSportPickerOpen(true)}
                aria-haspopup="listbox"
                aria-expanded={sportPickerOpen}
                aria-label={`Selected activity: ${activeProfile.label}. Tap to change sport`}
                className="min-h-[54px] px-3.5 rounded-full bg-[#1C222D] hover:bg-[#252D3B] border border-white/14 flex items-center gap-2 text-white active:scale-[0.98] transition-all shrink-0"
              >
                <span
                  className="w-8 h-8 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: `${activeProfile.accentColor}22`,
                    color: activeProfile.accentColor,
                  }}
                >
                  <ActivityIcon type={selectedActivity} className="w-4 h-4" />
                </span>
                <span className="font-label text-sm font-semibold whitespace-nowrap">
                  {activeProfile.label}
                </span>
                <ChevronDown className="w-4 h-4 text-[#9CA3AF] shrink-0" aria-hidden="true" />
              </button>

              {/* Prominent Start Button */}
              <button
                type="button"
                onClick={handleStart}
                style={{ backgroundColor: activeProfile.accentColor }}
                className="flex-1 min-h-[54px] px-5 rounded-full text-[#121316] font-headline text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg hover:brightness-95 active:scale-[0.98] transition-all"
              >
                <Play className="w-5 h-5 fill-current" aria-hidden="true" />
                <span>Start</span>
              </button>
            </div>
          )}

          {trackingState === 'active' && (
            <div className="grid grid-cols-2 gap-2.5 pt-0.5">
              <button
                type="button"
                onClick={handlePause}
                className="min-h-[54px] py-3 px-4 rounded-full bg-[#242B37] text-white border border-white/12 font-label text-sm font-semibold uppercase tracking-wider flex items-center justify-center gap-2 hover:bg-[#2E3645] active:scale-[0.98] transition-all"
              >
                <Pause className="w-[18px] h-[18px] fill-current" aria-hidden="true" />
                <span>Pause</span>
              </button>
              <button
                type="button"
                onClick={() => handleFinish()}
                className="min-h-[54px] py-3 px-4 rounded-full bg-[#FC7059] text-[#121316] font-headline text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg hover:brightness-95 active:scale-[0.98] transition-all"
              >
                <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Finish</span>
              </button>
            </div>
          )}

          {trackingState === 'paused' && (
            <div className="flex flex-col gap-2 pt-0.5">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleResume}
                  style={{ backgroundColor: activeProfile.accentColor }}
                  className="min-h-[54px] py-3 px-4 rounded-full text-[#121316] font-headline text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg hover:brightness-95 active:scale-[0.98] transition-all"
                >
                  <Play className="w-[18px] h-[18px] fill-current" aria-hidden="true" />
                  <span>Resume</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleFinish()}
                  className="min-h-[54px] py-3 px-4 rounded-full bg-[#FC7059] text-[#121316] font-headline text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg hover:brightness-95 active:scale-[0.98] transition-all"
                >
                  <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Finish</span>
                </button>
              </div>
              <div className="flex items-center justify-between px-2">
                <button
                  type="button"
                  onClick={() => setSportPickerOpen(true)}
                  className="min-h-[32px] font-label text-xs font-medium text-[#9CA3AF] hover:text-white inline-flex items-center gap-1 transition-colors"
                >
                  <span>Change sport ({activeProfile.label})</span>
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={resetSessionState}
                  className="min-h-[32px] font-label text-xs font-medium text-[#FC7059] hover:text-[#FF8E7B] transition-colors"
                >
                  Discard
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* STRAVA-STYLE SPORT SELECTOR BOTTOM SHEET */}
      {sportPickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sport-picker-title"
          onClick={() => setSportPickerOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[28px] sm:rounded-[28px] bg-[#141820] border border-white/12 p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <h2 id="sport-picker-title" className="font-headline text-lg font-bold text-white">
                  Choose Activity
                </h2>
                <p className="font-body text-xs text-[#9CA3AF]">
                  Calibrates GPS filtering, speed limits &amp; calorie burn
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSportPickerOpen(false)}
                aria-label="Close activity menu"
                className="w-9 h-9 rounded-full bg-[#1F2530] border border-white/10 flex items-center justify-center text-[#D1D5DB] hover:text-white"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div role="listbox" aria-label="Activity sports" className="flex flex-col gap-2 pt-1">
              {ACTIVITY_ORDER.map((type) => {
                const profile = ACTIVITY_PROFILES[type];
                const isSelected = selectedActivity === type;
                return (
                  <button
                    key={type}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelectActivity(type)}
                    className={`w-full rounded-2xl p-3.5 border flex items-center justify-between gap-3 text-left transition-all active:scale-[0.99] ${
                      isSelected
                        ? 'bg-[#1F2633] border-white/25'
                        : 'bg-[#10141C] border-white/8 hover:bg-[#191F2A]'
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: `${profile.accentColor}22`,
                          color: profile.accentColor,
                        }}
                      >
                        <ActivityIcon type={type} className="w-5 h-5" />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="font-headline text-[15px] font-bold text-white leading-tight">
                          {profile.label}
                        </span>
                        <span className="font-body text-xs text-[#9CA3AF] truncate">
                          {profile.description}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                        isSelected
                          ? 'text-[#121316]'
                          : 'border border-white/20 bg-transparent'
                      }`}
                      style={isSelected ? { backgroundColor: profile.accentColor } : undefined}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Post-Finish Summary + Instant Share */}
      {justFinishedSession && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="outdoor-summary-title"
          onClick={() => setJustFinishedSession(null)}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[28px] sm:rounded-[28px] bg-[#141820] border border-white/12 p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex flex-col gap-1">
              <span
                className="font-label text-xs font-semibold uppercase tracking-wider"
                style={{ color: ACTIVITY_PROFILES[justFinishedSession.type].accentColor }}
              >
                Activity Saved
              </span>
              <h2 id="outdoor-summary-title" className="font-headline text-xl font-bold text-white">
                {ACTIVITY_PROFILES[justFinishedSession.type].label} Complete
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-x-2 gap-y-3 rounded-2xl bg-[#0D1117] border border-white/10 p-4">
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-[11px] text-[#9CA3AF]">Distance</span>
                <span className="font-headline text-base font-bold text-white tabular-nums">
                  {formatDistanceWithUnit(justFinishedSession.distanceKm, isImperial)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 pl-2.5 border-l border-white/10">
                <span className="font-label text-[11px] text-[#9CA3AF]">Duration</span>
                <span className="font-mono text-base font-bold text-white tabular-nums">
                  {formatDurationHMS(justFinishedSession.durationSeconds)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 pl-2.5 border-l border-white/10">
                <span className="font-label text-[11px] text-[#9CA3AF]">Calories</span>
                <span className="font-mono text-base font-bold text-[#FC7059] tabular-nums">
                  {justFinishedSession.caloriesBurned} kcal
                </span>
              </div>

              <div className="flex flex-col gap-0.5 pt-2.5 border-t border-white/10">
                <span className="font-label text-[11px] text-[#9CA3AF]">Avg Speed</span>
                <span className="font-mono text-sm font-bold text-[#54BEF7] tabular-nums">
                  {formatSpeedWithUnit(justFinishedSession.avgSpeedKmh, isImperial)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 pt-2.5 pl-2.5 border-t border-l border-white/10">
                <span className="font-label text-[11px] text-[#9CA3AF]">Avg Pace</span>
                <span className="font-mono text-sm font-bold text-white tabular-nums">
                  {formatPace(justFinishedSession.avgSpeedKmh, isImperial)}
                </span>
              </div>
              <div className="flex flex-col gap-0.5 pt-2.5 pl-2.5 border-t border-l border-white/10">
                <span className="font-label text-[11px] text-[#9CA3AF]">Max Speed</span>
                <span className="font-mono text-sm font-bold text-white tabular-nums">
                  {justFinishedSession.maxSpeedKmh
                    ? formatSpeedWithUnit(justFinishedSession.maxSpeedKmh, isImperial)
                    : '--'}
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
                className="min-h-12 rounded-full bg-[#202632] border border-white/12 text-white font-label text-sm font-semibold inline-flex items-center justify-center gap-2"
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
          className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-[28px] sm:rounded-[28px] bg-[#141820] border border-white/12 p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex flex-col gap-1">
              <h2 id="leave-outdoor-title" className="font-headline text-lg font-bold text-white">
                Save or discard activity?
              </h2>
              <p className="font-body text-sm text-[#9CA3AF]">
                You have an active {activeProfile.label.toLowerCase()} session ({displayDistance}{' '}
                {distanceUnit}).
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
                className="min-h-12 rounded-full border border-white/12 bg-[#202632] text-white font-label text-sm font-semibold"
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
