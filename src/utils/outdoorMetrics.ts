import type { OutdoorActivityType, OutdoorLatLng } from '../types/calothrix';
import { kmToMiles } from './units';

export interface ActivityProfile {
  label: string;
  shortLabel: string;
  description: string;
  speedKmh: number;
  maxValidSpeedKmh: number;
  met: number;
  accentColor: string;
  routeName: string;
}

export const ACTIVITY_ORDER: readonly OutdoorActivityType[] = [
  'walking',
  'jogging',
  'running',
  'cycling',
] as const;

export const ACTIVITY_PROFILES: Record<OutdoorActivityType, ActivityProfile> = {
  walking: {
    label: 'Walking',
    shortLabel: 'Walk',
    description: 'Easy outdoor walk & steps',
    speedKmh: 5.2,
    maxValidSpeedKmh: 15,
    met: 3.8,
    accentColor: '#C2E846',
    routeName: 'Outdoor Walk',
  },
  jogging: {
    label: 'Jogging',
    shortLabel: 'Jog',
    description: 'Steady aerobic pace',
    speedKmh: 8.6,
    maxValidSpeedKmh: 24,
    met: 7.5,
    accentColor: '#54BEF7',
    routeName: 'Outdoor Jog',
  },
  running: {
    label: 'Running',
    shortLabel: 'Run',
    description: 'Tempo, sprints & endurance',
    speedKmh: 11.4,
    maxValidSpeedKmh: 34,
    met: 10.2,
    accentColor: '#FC7059',
    routeName: 'Outdoor Run',
  },
  cycling: {
    label: 'Cycling',
    shortLabel: 'Ride',
    description: 'Road, gravel & urban rides',
    speedKmh: 19.5,
    maxValidSpeedKmh: 75,
    met: 7.5,
    accentColor: '#A78BFA',
    routeName: 'Outdoor Ride',
  },
};

export function isOutdoorActivityType(value: unknown): value is OutdoorActivityType {
  return (
    value === 'walking' ||
    value === 'jogging' ||
    value === 'running' ||
    value === 'cycling'
  );
}

export function haversineKm(a: OutdoorLatLng, b: OutdoorLatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371.0088; // Mean Earth radius (IUGG)
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  const clampedH = Math.min(1, Math.max(0, h));
  return 2 * R * Math.atan2(Math.sqrt(clampedH), Math.sqrt(1 - clampedH));
}

/**
 * Compendium of Physical Activities interpolated MET values for cycling by speed (km/h).
 */
function cyclingMetForSpeed(speedKmh: number): number {
  const points: Array<[number, number]> = [
    [0.8, 2.0],
    [8.0, 3.5],
    [12.0, 4.5],
    [16.1, 5.8], // <10 mph leisure
    [19.3, 6.8], // 10–11.9 mph light
    [22.5, 8.0], // 12–13.9 mph moderate
    [25.7, 10.0], // 14–15.9 mph vigorous
    [30.6, 12.0], // 16–19 mph racing
    [35.0, 15.8], // >20 mph very fast
    [50.0, 16.5],
  ];

  if (speedKmh <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i += 1) {
    const [x1, y1] = points[i - 1];
    const [x2, y2] = points[i];
    if (speedKmh <= x2) {
      const t = (speedKmh - x1) / (x2 - x1);
      return y1 + t * (y2 - y1);
    }
  }
  return points[points.length - 1][1];
}

/**
 * Physiological gross calorie burn rate (kcal/sec) scaled by user weight, live speed,
 * activity type, and positive climb grade.
 * - Walking / Jogging / Running: ACSM VO2 equations with smooth 6.4–7.2 km/h blend.
 * - Cycling: Compendium speed-MET curve + mechanical climbing power (24% gross efficiency).
 */
export function calculateRealtimeKcalPerSecond(params: {
  speedKmh: number;
  activityType: OutdoorActivityType;
  weightKg: number;
  grade?: number;
}): number {
  const safeWeightKg = Math.max(35, Math.min(200, params.weightKg || 70));
  const maxSpeed = ACTIVITY_PROFILES[params.activityType].maxValidSpeedKmh;
  const speed = Number.isFinite(params.speedKmh)
    ? Math.max(0, Math.min(maxSpeed, params.speedKmh))
    : 0;
  const positiveGrade =
    typeof params.grade === 'number' && Number.isFinite(params.grade)
      ? Math.max(0, Math.min(0.15, params.grade))
      : 0;

  if (speed < 0.8) {
    const restingVo2 = 1.2 * 3.5; // light standing / stopped at signal
    return (restingVo2 * safeWeightKg) / 200 / 60;
  }

  if (params.activityType === 'cycling') {
    const baseMet = cyclingMetForSpeed(speed);
    const baseKcalPerSec = (baseMet * 3.5 * safeWeightKg) / 200 / 60;
    if (positiveGrade <= 0) return baseKcalPerSec;
    // Extra climbing power: (m * g * v_vertical) / (0.24 gross efficiency * 4184 J/kcal)
    const speedMps = speed / 3.6;
    const verticalMps = speedMps * positiveGrade;
    const climbKcalPerSec = (safeWeightKg * 9.81 * verticalMps) / (0.24 * 4184);
    return baseKcalPerSec + climbKcalPerSec;
  }

  const speedMPerMin = (speed * 1000) / 60;
  const walkVo2 = 3.5 + 0.1 * speedMPerMin + 1.8 * speedMPerMin * positiveGrade;
  const runVo2 = 3.5 + 0.2 * speedMPerMin + 0.9 * speedMPerMin * positiveGrade;

  let vo2MlKgMin: number;
  if (params.activityType === 'running' && speed >= 6.0) {
    vo2MlKgMin = runVo2;
  } else if (speed <= 6.4) {
    vo2MlKgMin = walkVo2;
  } else if (speed >= 7.2) {
    vo2MlKgMin = runVo2;
  } else {
    // Smooth blend across walk/jog transition zone to prevent sudden jumps
    const t = (speed - 6.4) / 0.8;
    vo2MlKgMin = walkVo2 * (1 - t) + runVo2 * t;
  }

  return (vo2MlKgMin * safeWeightKg) / 200 / 60;
}

/**
 * Exact average speed in km/h from raw distance (km) and exact elapsed active time (ms).
 */
export function calculateAverageSpeedKmh(distanceKm: number, elapsedMs: number): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return 0;
  if (!Number.isFinite(elapsedMs) || elapsedMs < 500) return 0;
  const hours = elapsedMs / 3_600_000;
  const speed = distanceKm / hours;
  return Number.isFinite(speed) && speed >= 0 ? speed : 0;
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
  activityType?: OutdoorActivityType;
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
    activityType = 'jogging',
  } = params;

  const maxValidSpeedKmh = ACTIVITY_PROFILES[activityType].maxValidSpeedKmh;
  const maxJumpSpeedKmh = maxValidSpeedKmh * 1.15;
  const maxQuickJumpKm = activityType === 'cycling' ? 0.55 : 0.25;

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
      safeSpeedMps !== null ? Math.min(maxValidSpeedKmh, Math.max(0, safeSpeedMps * 3.6)) : 0;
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

  // Activity-aware rejection of teleportation spikes / single-reading multipath jumps
  if (computedKmh > maxJumpSpeedKmh || (segKm > maxQuickJumpKm && dtSec < 15)) {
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
  const baseMinMoveKm =
    safeAcc !== null ? Math.max(0.0035, Math.min(0.024, (safeAcc * 0.35) / 1000)) : 0.004;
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
  const clampedSpeed = Math.min(maxValidSpeedKmh, Math.max(0, rawInstantSpeed));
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
    if (!isOutdoorActivityType(parsed.selectedActivity)) {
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
): { elapsedSeconds: number; totalMs: number; activeStartMs: number | null; accumulatedMs: number } {
  if (draft.trackingState === 'active' && draft.activeStartMs !== null) {
    const runningMs = Math.max(0, nowMs - draft.activeStartMs);
    const totalMs = draft.accumulatedMs + runningMs;
    return {
      elapsedSeconds: Math.floor(totalMs / 1000),
      totalMs,
      activeStartMs: draft.activeStartMs,
      accumulatedMs: draft.accumulatedMs,
    };
  }
  const totalMs = Math.max(0, draft.accumulatedMs);
  return {
    elapsedSeconds: Math.floor(totalMs / 1000),
    totalMs,
    activeStartMs: null,
    accumulatedMs: draft.accumulatedMs,
  };
}

/**
 * Parses common height string formats ("175 cm", "1.75 m", "5'9\"", "5 ft 9 in") into cm.
 */
export function parseHeightCm(raw?: string | null): number | null {
  if (!raw) return null;
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return null;

  const cmMatch = trimmed.match(/(\d+(?:\.\d+)?)\s*cm/);
  if (cmMatch) {
    const cm = Number(cmMatch[1]);
    return cm >= 120 && cm <= 230 ? cm : null;
  }

  const ftInMatch = trimmed.match(/(\d+)\s*(?:'|ft)\s*(\d+(?:\.\d+)?)?/);
  if (ftInMatch) {
    const ft = Number(ftInMatch[1]);
    const inches = ftInMatch[2] ? Number(ftInMatch[2]) : 0;
    const cm = (ft * 12 + inches) * 2.54;
    return cm >= 120 && cm <= 230 ? cm : null;
  }

  const mMatch = trimmed.match(/^(1\.\d+|2\.\d+)\s*m?$/);
  if (mMatch) {
    const cm = Number(mMatch[1]) * 100;
    return cm >= 120 && cm <= 230 ? cm : null;
  }

  const bareNum = Number(trimmed);
  if (Number.isFinite(bareNum) && bareNum >= 120 && bareNum <= 230) {
    return bareNum;
  }
  return null;
}

/**
 * Estimates steps for foot-based outdoor activities (walking, jogging, running)
 * using biomechanics stride length scaled by user height and speed.
 * Returns 0 for cycling since pedaling does not count walking/running steps.
 */
export function estimateStepsForSession(
  session: {
    type: OutdoorActivityType;
    distanceKm: number;
    avgSpeedKmh?: number;
  },
  heightCm?: number | null
): number {
  if (session.type === 'cycling') return 0;
  if (!Number.isFinite(session.distanceKm) || session.distanceKm <= 0) return 0;

  const safeHeightM =
    heightCm && Number.isFinite(heightCm) && heightCm >= 120 && heightCm <= 230
      ? heightCm / 100
      : 1.72;
  const speed = Math.max(0, session.avgSpeedKmh ?? 0);

  let strideM: number;
  if (session.type === 'walking') {
    const base = safeHeightM * 0.415; // ~0.71m at 172cm
    const speedFactor = speed > 0 ? Math.max(0.88, Math.min(1.14, 0.94 + (speed - 4.5) * 0.04)) : 1;
    strideM = base * speedFactor;
  } else if (session.type === 'jogging') {
    const base = safeHeightM * 0.54; // ~0.93m at 172cm (~1,075 steps/km)
    const speedFactor = speed > 0 ? Math.max(0.9, Math.min(1.15, 0.98 + (speed - 8.5) * 0.03)) : 1;
    strideM = base * speedFactor;
  } else {
    // running
    const base = safeHeightM * 0.59; // ~1.01m at 172cm (~990 steps/km)
    const speedFactor = speed > 0 ? Math.max(0.9, Math.min(1.22, 0.96 + (speed - 10) * 0.035)) : 1;
    strideM = base * speedFactor;
  }

  return Math.max(0, Math.round((session.distanceKm * 1000) / Math.max(0.45, strideM)));
}

/**
 * Formats outdoor duration compactly for summary cards ("16 min", "<1 min", "1h 12m").
 */
export function formatOutdoorDurationCompact(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  if (safe === 0) return '0 min';
  if (safe < 60) return '<1 min';
  const totalMins = Math.round(safe / 60);
  if (totalMins < 60) return `${totalMins} min`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
}

/**
 * Computes a dynamic display label for the day's outdoor activities
 * (e.g., "Running", "Walking", "Walk & Run", "Cycling", or "Outdoor Activity").
 */
export function getDynamicOutdoorLabel(
  sessions: Array<{ type: OutdoorActivityType; completedAtISO: string }>
): { label: string; primaryType: OutdoorActivityType | null } {
  if (sessions.length === 0) {
    return { label: 'Outdoor Activity', primaryType: null };
  }

  const ordered = [...sessions].sort((a, b) => b.completedAtISO.localeCompare(a.completedAtISO));
  const uniqueTypes: OutdoorActivityType[] = [];
  for (const s of ordered) {
    if (!uniqueTypes.includes(s.type)) uniqueTypes.push(s.type);
  }

  if (uniqueTypes.length === 1) {
    return {
      label: ACTIVITY_PROFILES[uniqueTypes[0]].label,
      primaryType: uniqueTypes[0],
    };
  }

  if (uniqueTypes.length === 2) {
    return {
      label: `${ACTIVITY_PROFILES[uniqueTypes[0]].shortLabel} & ${ACTIVITY_PROFILES[uniqueTypes[1]].shortLabel}`,
      primaryType: uniqueTypes[0],
    };
  }

  return {
    label: `${ACTIVITY_PROFILES[uniqueTypes[0]].shortLabel} + ${uniqueTypes.length - 1} more`,
    primaryType: uniqueTypes[0],
  };
}

