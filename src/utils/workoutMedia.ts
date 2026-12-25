const LOCAL_WORKOUT_MEDIA_PREFIX = '/assets/workouts';

function normalizeFilename(filename: string): string {
  const cleaned = filename
    .trim()
    .replace(/^\/+/, '')
    .replace(/^assets\/workouts\//i, '')
    .replace(/^workouts\//i, '');
  return cleaned;
}

export function normalizeWorkoutMediaBaseUrl(rawBaseUrl?: string): string | null {
  const trimmed = (rawBaseUrl ?? '').trim().replace(/\/+$/, '');
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const normalizedPath = parsed.pathname.replace(/\/+$/, '');
  const withWorkoutsPrefix = normalizedPath.toLowerCase().endsWith('/workouts')
    ? normalizedPath
    : `${normalizedPath}/workouts`;

  return `${parsed.origin}${withWorkoutsPrefix}`;
}

export function getWorkoutMediaUrl(filename: string, baseUrlOverride?: string): string {
  const cleanFilename = normalizeFilename(filename);
  if (!cleanFilename) return '';

  const envBaseUrl =
    baseUrlOverride !== undefined
      ? baseUrlOverride
      : (import.meta.env?.VITE_WORKOUT_MEDIA_URL as string | undefined);
  const remoteBase = normalizeWorkoutMediaBaseUrl(envBaseUrl);

  if (remoteBase) {
    return `${remoteBase}/${cleanFilename}`;
  }

  return `${LOCAL_WORKOUT_MEDIA_PREFIX}/${cleanFilename}`;
}

export function isWorkoutPhotoUrl(url?: string): boolean {
  if (!url) return false;
  return url.startsWith(`${LOCAL_WORKOUT_MEDIA_PREFIX}/`) || url.includes('/workouts/');
}
