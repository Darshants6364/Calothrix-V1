import type {
  OutdoorActivityType,
  OutdoorLatLng,
  OutdoorTelemetrySample,
} from '../types/calothrix';
import { kmToMiles } from './units';

export const ACTIVITY_PROFILES: Record<
  OutdoorActivityType,
  {
    label: string;
    speedKmh: number;
    met: number;
    stepsPerKm: number;
    accentColor: string;
    routeName: string;
  }
> = {
  walking: {
    label: 'Walking',
    speedKmh: 5.2,
    met: 3.8,
    stepsPerKm: 1320,
    accentColor: '#6BBF1A',
    routeName: 'Outdoor Walk',
  },
  jogging: {
    label: 'Jogging',
    speedKmh: 8.6,
    met: 7.5,
    stepsPerKm: 1140,
    accentColor: '#0284C7',
    routeName: 'Outdoor Jog',
  },
  running: {
    label: 'Running',
    speedKmh: 11.4,
    met: 10.2,
    stepsPerKm: 980,
    accentColor: '#FC4C02',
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
    // Standing / brief traffic pause resting expenditure (~1.25 MET)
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

export function estimateStepsForActivity(
  distanceKm: number,
  activityType: OutdoorActivityType
): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return 0;
  return Math.max(0, Math.round(distanceKm * ACTIVITY_PROFILES[activityType].stepsPerKm));
}

export function formatDurationHMS(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hrs = String(Math.floor(safe / 3600)).padStart(2, '0');
  const mins = String(Math.floor((safe % 3600) / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${hrs}:${mins}:${secs}`;
}

export function formatShortTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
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

/**
 * Downsamples long GPS tracks smoothly without mutating endpoints for compact storage & rendering.
 */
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

/**
 * Downsamples live telemetry speed/elevation points for persistent Strava-style charts.
 */
export function downsampleTelemetrySamples(
  samples: OutdoorTelemetrySample[],
  maxSamples = 72
): OutdoorTelemetrySample[] {
  if (samples.length <= maxSamples) return samples;
  const step = (samples.length - 1) / (maxSamples - 1);
  const out: OutdoorTelemetrySample[] = [];
  for (let i = 0; i < maxSamples - 1; i += 1) {
    out.push(samples[Math.round(i * step)]);
  }
  out.push(samples[samples.length - 1]);
  return out;
}

/**
 * Projects lat/lng GPS coordinates into normalized canvas/SVG 2D coordinates preserving aspect ratio.
 */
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
