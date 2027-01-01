import type {
  OutdoorActivitySession,
  OutdoorActivityType,
  OutdoorLatLng,
} from '../types/calothrix';
import { downsampleRoutePoints } from '../utils/outdoorMetrics';
import { supabase } from './supabase';

const PENDING_QUEUE_PREFIX = 'calothrix_pending_outdoor_activities_v1:';
const TABLE_NAME = 'calothrix_outdoor_activities';

interface OutdoorActivityRow {
  id: string;
  user_id: string;
  date_iso: string;
  activity_type: OutdoorActivityType;
  distance_km: number | string;
  duration_seconds: number;
  avg_speed_kmh: number | string;
  max_speed_kmh: number | string | null;
  elevation_gain_m: number | null;
  calories_burned: number;
  gps_mode: 'gps' | 'indoor' | 'simulated';
  route_points: unknown;
  completed_at: string;
}

function sanitizeRoutePoints(points?: OutdoorLatLng[]): OutdoorLatLng[] {
  if (!Array.isArray(points)) return [];
  const valid = points
    .filter(
      (pt) =>
        pt &&
        typeof pt.lat === 'number' &&
        typeof pt.lng === 'number' &&
        Number.isFinite(pt.lat) &&
        Number.isFinite(pt.lng) &&
        pt.lat >= -90 &&
        pt.lat <= 90 &&
        pt.lng >= -180 &&
        pt.lng <= 180
    )
    .map((pt) => ({
      lat: Number(pt.lat.toFixed(6)),
      lng: Number(pt.lng.toFixed(6)),
    }));
  return downsampleRoutePoints(valid, 360);
}

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

function formatLocalDateISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function toDbPayload(userId: string, session: OutdoorActivitySession) {
  const safeId = session.id.trim().slice(0, 120);
  const safeType: OutdoorActivityType =
    session.type === 'walking' ||
    session.type === 'jogging' ||
    session.type === 'running' ||
    session.type === 'cycling'
      ? session.type
      : 'jogging';
  const safeMode =
    session.gpsMode === 'indoor' || session.gpsMode === 'simulated'
      ? session.gpsMode
      : 'gps';

  return {
    id: safeId,
    user_id: userId,
    date_iso: /^\d{4}-\d{2}-\d{2}$/.test(session.dateISO)
      ? session.dateISO
      : formatLocalDateISO(),
    activity_type: safeType,
    distance_km: Number(clampNumber(session.distanceKm, 0, 500).toFixed(3)),
    duration_seconds: Math.round(clampNumber(session.durationSeconds, 1, 86400)),
    avg_speed_kmh: Number(clampNumber(session.avgSpeedKmh, 0, 90).toFixed(2)),
    max_speed_kmh:
      typeof session.maxSpeedKmh === 'number' && Number.isFinite(session.maxSpeedKmh)
        ? Number(clampNumber(session.maxSpeedKmh, 0, 90).toFixed(2))
        : null,
    elevation_gain_m:
      typeof session.elevationGainM === 'number' && Number.isFinite(session.elevationGainM)
        ? Math.round(clampNumber(session.elevationGainM, 0, 20000))
        : null,
    calories_burned: Math.round(clampNumber(session.caloriesBurned, 0, 20000)),
    gps_mode: safeMode,
    route_points: sanitizeRoutePoints(session.routePoints),
    completed_at: session.completedAtISO || new Date().toISOString(),
  };
}

function fromDbRow(row: OutdoorActivityRow): OutdoorActivitySession {
  const parsedRoute = Array.isArray(row.route_points)
    ? sanitizeRoutePoints(row.route_points as OutdoorLatLng[])
    : [];
  return {
    id: row.id,
    dateISO: row.date_iso,
    type: row.activity_type,
    distanceKm: Number(row.distance_km) || 0,
    durationSeconds: Number(row.duration_seconds) || 1,
    avgSpeedKmh: Number(row.avg_speed_kmh) || 0,
    maxSpeedKmh:
      row.max_speed_kmh !== null && row.max_speed_kmh !== undefined
        ? Number(row.max_speed_kmh)
        : undefined,
    elevationGainM:
      row.elevation_gain_m !== null && row.elevation_gain_m !== undefined
        ? Number(row.elevation_gain_m)
        : undefined,
    caloriesBurned: Number(row.calories_burned) || 0,
    gpsMode: row.gps_mode ?? 'gps',
    routePoints: parsedRoute.length >= 2 ? parsedRoute : undefined,
    completedAtISO: row.completed_at,
  };
}

function readPendingQueue(userId: string): OutdoorActivitySession[] {
  if (typeof localStorage === 'undefined' || !userId) return [];
  try {
    const raw = localStorage.getItem(`${PENDING_QUEUE_PREFIX}${userId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePendingQueue(userId: string, sessions: OutdoorActivitySession[]) {
  if (typeof localStorage === 'undefined' || !userId) return;
  try {
    const key = `${PENDING_QUEUE_PREFIX}${userId}`;
    if (sessions.length === 0) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(sessions.slice(0, 40)));
    }
  } catch {
    // ignore storage quota errors
  }
}

function enqueuePendingSession(userId: string, session: OutdoorActivitySession) {
  const existing = readPendingQueue(userId).filter((s) => s.id !== session.id);
  writePendingQueue(userId, [session, ...existing]);
}

export async function saveOutdoorActivityToSupabase(
  userId: string | null | undefined,
  session: OutdoorActivitySession
): Promise<boolean> {
  if (!supabase || !userId) return false;

  try {
    const { data: userData } = await supabase.auth.getUser();
    const authUid = userData.user?.id;
    if (!authUid || authUid !== userId) {
      enqueuePendingSession(userId, session);
      return false;
    }

    const row = toDbPayload(authUid, session);
    const { error } = await supabase
      .from(TABLE_NAME)
      .upsert(row, { onConflict: 'id' });

    if (error) {
      enqueuePendingSession(userId, session);
      return false;
    }

    const remaining = readPendingQueue(userId).filter((s) => s.id !== session.id);
    writePendingQueue(userId, remaining);
    return true;
  } catch {
    enqueuePendingSession(userId, session);
    return false;
  }
}

export async function flushPendingOutdoorActivities(
  userId: string | null | undefined
): Promise<void> {
  if (!supabase || !userId) return;
  const queued = readPendingQueue(userId);
  if (queued.length === 0) return;

  const { data: userData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
  const authUid = userData.user?.id;
  if (!authUid || authUid !== userId) return;

  const stillPending: OutdoorActivitySession[] = [];
  for (const session of queued) {
    try {
      const row = toDbPayload(authUid, session);
      const { error } = await supabase
        .from(TABLE_NAME)
        .upsert(row, { onConflict: 'id' });
      if (error) stillPending.push(session);
    } catch {
      stillPending.push(session);
    }
  }
  writePendingQueue(userId, stillPending);
}

export async function loadOutdoorActivitiesFromSupabase(
  userId: string | null | undefined
): Promise<OutdoorActivitySession[] | null> {
  if (!supabase || !userId) return null;

  try {
    const { data, error } = await supabase
      .from(TABLE_NAME)
      .select(
        'id, user_id, date_iso, activity_type, distance_km, duration_seconds, avg_speed_kmh, max_speed_kmh, elevation_gain_m, calories_burned, gps_mode, route_points, completed_at'
      )
      .eq('user_id', userId)
      .order('completed_at', { ascending: false })
      .limit(200);

    if (error || !data) return null;
    return (data as OutdoorActivityRow[]).map(fromDbRow);
  } catch {
    return null;
  }
}

export function mergeOutdoorActivitySessions(
  remote: OutdoorActivitySession[],
  local: OutdoorActivitySession[]
): OutdoorActivitySession[] {
  const byId = new Map<string, OutdoorActivitySession>();
  for (const s of local) {
    if (s?.id) byId.set(s.id, s);
  }
  for (const s of remote) {
    if (s?.id) {
      const existing = byId.get(s.id);
      if (
        !existing ||
        (s.routePoints?.length ?? 0) >= (existing.routePoints?.length ?? 0)
      ) {
        byId.set(s.id, s);
      }
    }
  }
  return Array.from(byId.values()).sort((a, b) =>
    (b.completedAtISO || '').localeCompare(a.completedAtISO || '')
  );
}

export async function deleteOutdoorActivityFromSupabase(
  userId: string | null | undefined,
  sessionId: string
): Promise<boolean> {
  if (!sessionId) return false;
  if (userId) {
    const remaining = readPendingQueue(userId).filter((s) => s.id !== sessionId);
    writePendingQueue(userId, remaining);
  }
  if (!supabase || !userId) return true;

  try {
    const { data: userData } = await supabase.auth.getUser();
    const authUid = userData.user?.id;
    if (!authUid || authUid !== userId) return false;

    const { error } = await supabase
      .from(TABLE_NAME)
      .delete()
      .eq('id', sessionId)
      .eq('user_id', authUid);

    return !error;
  } catch {
    return false;
  }
}

export function clearPendingOutdoorQueue(userId: string | null | undefined) {
  if (!userId) return;
  writePendingQueue(userId, []);
}
