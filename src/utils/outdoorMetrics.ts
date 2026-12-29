import type { OutdoorActivityType, OutdoorLatLng } from '../types/calothrix';
import { kmToMiles } from './units';

export const ACTIVITY_PROFILES: Record<
  OutdoorActivityType,
  {
    label: string;
    speedKmh: number;
    met: number;
    accentColor: string;
    routeName: string;
  }
> = {
  walking: {
    label: 'Walking',
    speedKmh: 5.2,
    met: 3.8,
    accentColor: '#C2E846',
    routeName: 'Outdoor Walk',
  },
  jogging: {
    label: 'Jogging',
    speedKmh: 8.6,
    met: 7.5,
    accentColor: '#54BEF7',
    routeName: 'Outdoor Jog',
  },
  running: {
    label: 'Running',
    speedKmh: 11.4,
    met: 10.2,
    accentColor: '#FC7059',
    routeName: 'Outdoor Run',
  },
};

export function haversineKm(a: OutdoorLatLng, b: OutdoorLatLng): number {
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

/**
 * Production physiological calorie rate (kcal/sec) using ACSM walking/running VO2 equations
 * scaled by live user weight, speed, and optional positive incline grade.
 */
export function calculateRealtimeKcalPerSecond(params: {
  speedKmh: number;
  activityType: OutdoorActivityType;
  weightKg: number;
  grade?: number;
}): number {
  const safeWeightKg = Math.max(35, Math.min(200, params.weightKg || 70));
  const speed = Number.isFinite(params.speedKmh) ? Math.max(0, Math.min(35, params.speedKmh)) : 0;
  const positiveGrade =
    typeof params.grade === 'number' && Number.isFinite(params.grade)
      ? Math.max(0, Math.min(0.15, params.grade))
      : 0;

  if (speed < 0.8) {
    const standingVo2 = 1.25 * 3.5;
    return (standingVo2 * safeWeightKg) / 200 / 60;
  }

  const speedMPerMin = (speed * 1000) / 60;
  const useRunningEquation = params.activityType === 'running' || speed >= 6.8;

  const vo2MlKgMin = useRunningEquation
    ? 3.5 + 0.2 * speedMPerMin + 0.9 * speedMPerMin * positiveGrade
    : 3.5 + 0.1 * speedMPerMin + 1.8 * speedMPerMin * positiveGrade;

  return (vo2MlKgMin * safeWeightKg) / 200 / 60;
}

export function formatDurationHMS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = String(Math.floor(safe / 3600)).padStart(2, '0');
  const mins = String(Math.floor((safe % 3600) / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

export function formatPace(speedKmh: number, isImperial: boolean): string {
  const unitLabel = isImperial ? 'min/mi' : 'min/km';
  if (!Number.isFinite(speedKmh) || speedKmh <= 0.4) return `-- ${unitLabel}`;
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

export function formatDistanceValue(distanceKm: number, isImperial: boolean): string {
  return (isImperial ? kmToMiles(distanceKm) : distanceKm).toFixed(2);
}

export function formatDistanceWithUnit(distanceKm: number, isImperial: boolean): string {
  return `${formatDistanceValue(distanceKm, isImperial)} ${isImperial ? 'mi' : 'km'}`;
}

export function formatSpeedValue(speedKmh: number, isImperial: boolean): string {
  return (isImperial ? kmToMiles(speedKmh) : speedKmh).toFixed(1);
}

export function formatSpeedWithUnit(speedKmh: number, isImperial: boolean): string {
  return `${formatSpeedValue(speedKmh, isImperial)} ${isImperial ? 'mph' : 'km/h'}`;
}

export function downsampleRoutePoints(points: OutdoorLatLng[], maxPoints = 180): OutdoorLatLng[] {
  if (points.length <= maxPoints) return points;
  const step = (points.length - 1) / (maxPoints - 1);
  const sampled: OutdoorLatLng[] = [];
  for (let i = 0; i < maxPoints - 1; i += 1) {
    sampled.push(points[Math.round(i * step)]);
  }
  sampled.push(points[points.length - 1]);
  return sampled;
}

export function projectRoutePointsToCanvas(
  points: OutdoorLatLng[],
  width: number,
  height: number,
  pad = 14
): Array<[number, number]> {
  if (points.length === 0) return [];
  if (points.length === 1) return [[width / 2, height / 2]];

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

  const midLatRad = ((minLat + maxLat) / 2) * (Math.PI / 180);
  const lngScale = Math.max(0.25, Math.cos(midLatRad));

  const rawLatSpan = Math.max(0.0002, maxLat - minLat);
  const rawLngSpan = Math.max(0.0002, (maxLng - minLng) * lngScale);

  const innerW = Math.max(10, width - pad * 2);
  const innerH = Math.max(10, height - pad * 2);
  const fitScale = Math.min(innerW / rawLngSpan, innerH / rawLatSpan);

  const drawnW = rawLngSpan * fitScale;
  const drawnH = rawLatSpan * fitScale;
  const offsetX = pad + (innerW - drawnW) / 2;
  const offsetY = pad + (innerH - drawnH) / 2;

  return points.map((p) => {
    const x = offsetX + (p.lng - minLng) * lngScale * fitScale;
    const y = offsetY + (maxLat - p.lat) * fitScale;
    return [Number(x.toFixed(1)), Number(y.toFixed(1))];
  });
}

export interface TimedGpsSample extends OutdoorLatLng {
  ts: number;
  alt: number | null;
  accuracyM?: number | null;
  speedMps?: number | null;
}

export interface EvaluatedGpsStep {
  accepted: boolean;
  reason?:
    | 'invalid_coords'
    | 'poor_accuracy'
    | 'stale_timestamp'
    | 'stationary_noise'
    | 'unrealistic_jump';
  isFirstFix?: boolean;
  coord: OutdoorLatLng;
  sample: TimedGpsSample;
  segmentKm: number;
  elevationGainDeltaM: number;
  nextLastAcceptedAltM: number | null;
  nextGrade: number;
  smoothedSpeedKmh: number;
}

export function evaluateGpsSample(params: {
  lat: number;
  lng: number;
  ts: number;
  accuracyM?: number | null;
  speedMps?: number | null;
  altitudeM?: number | null;
  prevSample: TimedGpsSample | null;
  lastAcceptedAltM: number | null;
  prevSmoothedSpeedKmh: number;
  prevGrade: number;
  isNative: boolean;
}): EvaluatedGpsStep {
  const {
    lat,
    lng,
    ts,
    accuracyM = null,
    speedMps = null,
    altitudeM = null,
    prevSample,
    lastAcceptedAltM,
    prevSmoothedSpeedKmh,
    prevGrade,
    isNative,
  } = params;

  const coord: OutdoorLatLng = { lat, lng };
  const safeTs = Number.isFinite(ts) && ts > 0 ? ts : Date.now();
  const safeAlt =
    typeof altitudeM === 'number' && Number.isFinite(altitudeM) ? altitudeM : null;
  const safeAcc =
    typeof accuracyM === 'number' && Number.isFinite(accuracyM) && accuracyM >= 0
      ? accuracyM
      : null;
  const safeSpeedMps =
    typeof speedMps === 'number' && Number.isFinite(speedMps) && speedMps >= 0
      ? speedMps
      : null;

  const sample: TimedGpsSample = {
    lat,
    lng,
    ts: safeTs,
    alt: safeAlt,
    accuracyM: safeAcc,
    speedMps: safeSpeedMps,
  };

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return {
      accepted: false,
      reason: 'invalid_coords',
      coord,
      sample,
      segmentKm: 0,
      elevationGainDeltaM: 0,
      nextLastAcceptedAltM: lastAcceptedAltM,
      nextGrade: prevGrade,
      smoothedSpeedKmh: prevSmoothedSpeedKmh,
    };
  }

  const maxAllowedAccuracyM = prevSample === null ? (isNative ? 80 : 200) : isNative ? 45 : 140;
  if (safeAcc !== null && safeAcc > maxAllowedAccuracyM) {
    return {
      accepted: false,
      reason: 'poor_accuracy',
      coord,
      sample,
      segmentKm: 0,
      elevationGainDeltaM: 0,
      nextLastAcceptedAltM: lastAcceptedAltM,
      nextGrade: prevGrade,
      smoothedSpeedKmh: prevSmoothedSpeedKmh,
    };
  }

  if (!prevSample) {
    const initialSpeed =
      safeSpeedMps !== null ? Math.min(36, Math.max(0, safeSpeedMps * 3.6)) : 0;
    return {
      accepted: true,
      isFirstFix: true,
      coord,
      sample,
      segmentKm: 0,
      elevationGainDeltaM: 0,
      nextLastAcceptedAltM: safeAlt,
      nextGrade: 0,
      smoothedSpeedKmh: initialSpeed,
    };
  }

  if (safeTs <= prevSample.ts) {
    return {
      accepted: false,
      reason: 'stale_timestamp',
      coord,
      sample,
      segmentKm: 0,
      elevationGainDeltaM: 0,
      nextLastAcceptedAltM: lastAcceptedAltM,
      nextGrade: prevGrade,
      smoothedSpeedKmh: prevSmoothedSpeedKmh,
    };
  }

  const dtSec = Math.max(0.5, (safeTs - prevSample.ts) / 1000);
  const dtHours = dtSec / 3600;
  const segKm = haversineKm(prevSample, sample);
  const computedKmh = segKm / dtHours;
  const dopplerKmh = safeSpeedMps !== null ? safeSpeedMps * 3.6 : null;

  // Reject impossible teleportation spikes or sudden single-reading multipath jumps
  if (computedKmh > 42 || (segKm > 0.25 && dtSec < 15)) {
    return {
      accepted: false,
      reason: 'unrealistic_jump',
      coord,
      sample,
      segmentKm: 0,
      elevationGainDeltaM: 0,
      nextLastAcceptedAltM: lastAcceptedAltM,
      nextGrade: prevGrade,
      smoothedSpeedKmh: prevSmoothedSpeedKmh,
    };
  }

  // Dynamic drift threshold scaled with reported horizontal accuracy
  const baseMinMoveKm = safeAcc !== null ? Math.max(0.0035, Math.min(0.024, (safeAcc * 0.35) / 1000)) : 0.004;
  const isLikelyStationaryMultipath =
    dopplerKmh !== null && dopplerKmh < 0.8 && segKm < 0.0075;

  if (segKm < baseMinMoveKm || isLikelyStationaryMultipath) {
    return {
      accepted: false,
      reason: 'stationary_noise',
      coord,
      sample,
      segmentKm: 0,
      elevationGainDeltaM: 0,
      nextLastAcceptedAltM: lastAcceptedAltM,
      nextGrade: prevGrade,
      smoothedSpeedKmh: prevSmoothedSpeedKmh,
    };
  }

  let elevationGainDeltaM = 0;
  let nextLastAcceptedAltM = lastAcceptedAltM;
  let nextGrade = prevGrade;

  if (safeAlt !== null && lastAcceptedAltM !== null && segKm >= 0.008) {
    const altDiffM = safeAlt - lastAcceptedAltM;
    if (altDiffM >= 1.8 && altDiffM <= 25) {
      elevationGainDeltaM = altDiffM;
      nextGrade = Math.min(0.15, altDiffM / (segKm * 1000));
      nextLastAcceptedAltM = safeAlt;
    } else if (altDiffM <= -1.8 && altDiffM >= -35) {
      nextGrade = 0;
      nextLastAcceptedAltM = safeAlt;
    }
  } else if (safeAlt !== null && lastAcceptedAltM === null) {
    nextLastAcceptedAltM = safeAlt;
  }

  const rawInstantSpeed =
    dopplerKmh !== null ? dopplerKmh * 0.6 + computedKmh * 0.4 : computedKmh;
  const clampedSpeed = Math.min(36, Math.max(0, rawInstantSpeed));
  const smoothedSpeedKmh =
    prevSmoothedSpeedKmh > 0
      ? prevSmoothedSpeedKmh * 0.52 + clampedSpeed * 0.48
      : clampedSpeed;

  return {
    accepted: true,
    isFirstFix: false,
    coord,
    sample,
    segmentKm: segKm,
    elevationGainDeltaM,
    nextLastAcceptedAltM,
    nextGrade,
    smoothedSpeedKmh,
  };
}

export const ACTIVE_OUTDOOR_DRAFT_STORAGE_KEY = 'calothrix_active_outdoor_session_v1';
const MAX_DRAFT_AGE_MS = 12 * 60 * 60 * 1000;

export interface PersistedActiveOutdoorDraft {
  version: 1;
  selectedActivity: OutdoorActivityType;
  trackingState: 'active' | 'paused';
  indoorMode: boolean;
  activeStartMs: number | null;
  accumulatedMs: number;
  distanceKm: number;
  caloriesKcal: number;
  elevationGainM: number;
  maxSpeedKmh: number;
  currentSpeedKmh: number;
  routePoints: OutdoorLatLng[];
  lastSample: TimedGpsSample | null;
  lastAcceptedAltM: number | null;
  lastMovementTs: number;
  recentGrade: number;
  savedAtMs: number;
}

export function saveActiveOutdoorDraft(draft: PersistedActiveOutdoorDraft): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const compact: PersistedActiveOutdoorDraft = {
      ...draft,
      routePoints:
        draft.routePoints.length > 600
          ? downsampleRoutePoints(draft.routePoints, 600)
          : draft.routePoints,
    };
    localStorage.setItem(ACTIVE_OUTDOOR_DRAFT_STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // ignore storage quota failures
  }
}

export function clearActiveOutdoorDraft(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(ACTIVE_OUTDOOR_DRAFT_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function readActiveOutdoorDraft(nowMs = Date.now()): PersistedActiveOutdoorDraft | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(ACTIVE_OUTDOOR_DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedActiveOutdoorDraft>;
    if (!parsed || parsed.version !== 1) return null;
    if (parsed.trackingState !== 'active' && parsed.trackingState !== 'paused') return null;
    if (
      parsed.selectedActivity !== 'walking' &&
      parsed.selectedActivity !== 'jogging' &&
      parsed.selectedActivity !== 'running'
    ) {
      return null;
    }
    const savedAt = typeof parsed.savedAtMs === 'number' ? parsed.savedAtMs : 0;
    if (!savedAt || nowMs - savedAt > MAX_DRAFT_AGE_MS || nowMs + 60_000 < savedAt) {
      clearActiveOutdoorDraft();
      return null;
    }

    const validRoute = Array.isArray(parsed.routePoints)
      ? parsed.routePoints.filter(
          (p): p is OutdoorLatLng =>
            Boolean(p) &&
            typeof p.lat === 'number' &&
            typeof p.lng === 'number' &&
            Number.isFinite(p.lat) &&
            Number.isFinite(p.lng)
        )
      : [];

    return {
      version: 1,
      selectedActivity: parsed.selectedActivity,
      trackingState: parsed.trackingState,
      indoorMode: Boolean(parsed.indoorMode),
      activeStartMs:
        typeof parsed.activeStartMs === 'number' && Number.isFinite(parsed.activeStartMs)
          ? parsed.activeStartMs
          : null,
      accumulatedMs:
        typeof parsed.accumulatedMs === 'number' && parsed.accumulatedMs >= 0
          ? parsed.accumulatedMs
          : 0,
      distanceKm:
        typeof parsed.distanceKm === 'number' && parsed.distanceKm >= 0
          ? parsed.distanceKm
          : 0,
      caloriesKcal:
        typeof parsed.caloriesKcal === 'number' && parsed.caloriesKcal >= 0
          ? parsed.caloriesKcal
          : 0,
      elevationGainM:
        typeof parsed.elevationGainM === 'number' && parsed.elevationGainM >= 0
          ? parsed.elevationGainM
          : 0,
      maxSpeedKmh:
        typeof parsed.maxSpeedKmh === 'number' && parsed.maxSpeedKmh >= 0
          ? parsed.maxSpeedKmh
          : 0,
      currentSpeedKmh:
        typeof parsed.currentSpeedKmh === 'number' && parsed.currentSpeedKmh >= 0
          ? parsed.currentSpeedKmh
          : 0,
      routePoints: validRoute,
      lastSample: parsed.lastSample ?? null,
      lastAcceptedAltM:
        typeof parsed.lastAcceptedAltM === 'number' ? parsed.lastAcceptedAltM : null,
      lastMovementTs:
        typeof parsed.lastMovementTs === 'number' ? parsed.lastMovementTs : savedAt,
      recentGrade: typeof parsed.recentGrade === 'number' ? parsed.recentGrade : 0,
      savedAtMs: savedAt,
    };
  } catch {
    return null;
  }
}

export function computeRecoveredTiming(
  draft: PersistedActiveOutdoorDraft,
  nowMs = Date.now()
): { elapsedSeconds: number; activeStartMs: number | null; accumulatedMs: number } {
  if (draft.trackingState === 'active' && draft.activeStartMs !== null) {
    const runningMs = Math.max(0, nowMs - draft.activeStartMs);
    const totalMs = draft.accumulatedMs + runningMs;
    return {
      elapsedSeconds: Math.floor(totalMs / 1000),
      activeStartMs: draft.activeStartMs,
      accumulatedMs: draft.accumulatedMs,
    };
  }
  return {
    elapsedSeconds: Math.floor(Math.max(0, draft.accumulatedMs) / 1000),
    activeStartMs: null,
    accumulatedMs: draft.accumulatedMs,
  };
}


