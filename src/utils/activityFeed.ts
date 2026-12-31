export type ActivityEventKind =
  | 'recipe'
  | 'nutrition'
  | 'workout'
  | 'outdoor'
  | 'schedule'
  | 'client-recipe'
  | 'client-workout'
  | 'client-weight'
  | 'photo-request'
  | 'photo-access';

export interface ActivityEventPayload {
  kind: ActivityEventKind;
  action?: 'added' | 'updated' | 'logged';
  title: string;
  body?: string;
  meta?: string;
  recipeId?: string;
  targetTab?: 'recipes' | 'workouts';
  targetDayIndex?: number;
}

const MARKER_PREFIX = '[[CALOTHRIX_UPDATE:';
const MARKER_SUFFIX = ']]';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const VALID_KINDS = new Set<ActivityEventKind>([
  'recipe',
  'nutrition',
  'workout',
  'outdoor',
  'schedule',
  'client-recipe',
  'client-workout',
  'client-weight',
  'photo-request',
  'photo-access',
]);

export function isUuid(value: string | null | undefined): boolean {
  return typeof value === 'string' && UUID_RE.test(value.trim());
}

function clampText(value: string | undefined, max: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.length > max ? `${trimmed.slice(0, Math.max(0, max - 1)).trim()}…` : trimmed;
}

export function encodeActivityMessage(event: ActivityEventPayload): string {
  const safePayload: ActivityEventPayload = {
    kind: event.kind,
    ...(event.action ? { action: event.action } : {}),
    title: clampText(event.title, 140) || 'Update',
    ...(event.body ? { body: clampText(event.body, 360) } : {}),
    ...(event.meta ? { meta: clampText(event.meta, 140) } : {}),
    ...(event.recipeId ? { recipeId: clampText(event.recipeId, 120) } : {}),
    ...(event.targetTab ? { targetTab: event.targetTab } : {}),
    ...(typeof event.targetDayIndex === 'number' &&
    Number.isInteger(event.targetDayIndex) &&
    event.targetDayIndex >= 0 &&
    event.targetDayIndex <= 6
      ? { targetDayIndex: event.targetDayIndex }
      : {}),
  };

  let encoded = `${MARKER_PREFIX}${JSON.stringify(safePayload)}${MARKER_SUFFIX}`;
  if (encoded.length > 3800 && safePayload.body) {
    safePayload.body = clampText(safePayload.body, 120);
    encoded = `${MARKER_PREFIX}${JSON.stringify(safePayload)}${MARKER_SUFFIX}`;
  }
  return encoded;
}

export function parseActivityMessage(rawText: string | null | undefined): ActivityEventPayload | null {
  if (typeof rawText !== 'string') return null;
  const trimmed = rawText.trim();
  if (!trimmed.startsWith(MARKER_PREFIX) || !trimmed.endsWith(MARKER_SUFFIX)) {
    return null;
  }
  const jsonStr = trimmed.slice(MARKER_PREFIX.length, trimmed.length - MARKER_SUFFIX.length);
  try {
    const parsed = JSON.parse(jsonStr) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return null;
    const kind = parsed.kind;
    if (typeof kind !== 'string' || !VALID_KINDS.has(kind as ActivityEventKind)) {
      return null;
    }
    const title = typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim() : '';
    if (!title) return null;

    const action =
      parsed.action === 'added' || parsed.action === 'updated' || parsed.action === 'logged'
        ? parsed.action
        : undefined;
    const targetTab =
      parsed.targetTab === 'recipes' || parsed.targetTab === 'workouts'
        ? parsed.targetTab
        : undefined;
    const targetDayIndex =
      typeof parsed.targetDayIndex === 'number' &&
      Number.isInteger(parsed.targetDayIndex) &&
      parsed.targetDayIndex >= 0 &&
      parsed.targetDayIndex <= 6
        ? parsed.targetDayIndex
        : undefined;

    return {
      kind: kind as ActivityEventKind,
      action,
      title,
      body: typeof parsed.body === 'string' && parsed.body.trim() ? parsed.body.trim() : undefined,
      meta: typeof parsed.meta === 'string' && parsed.meta.trim() ? parsed.meta.trim() : undefined,
      recipeId:
        typeof parsed.recipeId === 'string' && parsed.recipeId.trim()
          ? parsed.recipeId.trim()
          : undefined,
      targetTab,
      targetDayIndex,
    };
  } catch {
    return null;
  }
}

export function activityBadgeLabel(event: ActivityEventPayload): string {
  switch (event.kind) {
    case 'recipe':
      return event.action === 'updated' ? 'Recipe Updated' : 'New Recipe Added';
    case 'nutrition':
      return event.action === 'added' ? 'Nutrition Plan Assigned' : 'Nutrition Plan Updated';
    case 'workout':
      return event.action === 'added' ? 'Workout Plan Assigned' : 'Workout Edited';
    case 'outdoor':
      return 'Outdoor Goals Updated';
    case 'schedule':
      return 'Schedule Updated';
    case 'client-recipe':
      return 'New Recipe Added';
    case 'client-workout':
      return 'Workout Completed';
    case 'client-weight':
      return 'Weight Logged';
    case 'photo-request':
      return 'Photo Access Request';
    case 'photo-access':
      return event.action === 'updated' ? 'Photo Access Updated' : 'Photo Access Enabled';
  }
}

export function summarizeActivityEvent(event: ActivityEventPayload): string {
  if (event.kind === 'recipe') return `Shared recipe: ${event.title}`;
  if (event.kind === 'nutrition') return `Updated nutrition plan: ${event.title}`;
  if (event.kind === 'workout') return `Updated workout: ${event.title}`;
  if (event.kind === 'schedule') return `Schedule updated: ${event.title}`;
  if (event.kind === 'client-recipe') return `Logged ${event.title}`;
  if (event.kind === 'client-workout') return `Completed ${event.title}`;
  if (event.kind === 'photo-request') return 'Requested progress photo access';
  if (event.kind === 'photo-access') return event.title || 'Updated progress photo access';
  return event.title || 'Update';
}

export function normalizeLookupTitle(title: string | undefined): string {
  return (title ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}
