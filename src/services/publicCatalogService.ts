import type {
  CoachRecipeCategory,
  CoachRecipeItem,
  PublicCoachCertification,
  PublicCoachProfile,
  PublicCoachRecipe,
  PublicCoachingInquiry,
  PublicInquiryMessage,
} from '../types/coach';
import { supabase } from './supabase';
import { isUuid } from '../utils/activityFeed';
import { safeRandomUUID } from '../utils/uuid';
import {
  COACH_RECIPE_CATEGORY_LABEL,
  normalizeCoachRecipeCategory,
} from '../utils/recipeMedia';

const PUBLIC_COACHES_KEY = 'calothrix_public_coaches_v1';
const PUBLIC_RECIPES_KEY = 'calothrix_public_recipes_v1';
const PUBLIC_INQUIRIES_KEY = 'calothrix_public_inquiries_v1';
const PUBLIC_DISCONNECT_NOTICES_KEY = 'calothrix_coach_disconnect_notices_v1';
export const PUBLIC_CATALOG_EVENT = 'calothrix:public-catalog-changed';

export interface CoachDisconnectNotice {
  coachId: string;
  userId: string;
  userName: string;
  userInitials: string;
  avatarUrl?: string;
  inquiryId?: string;
  removedAtISO: string;
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(PUBLIC_CATALOG_EVENT));
    }
  } catch {
    // ignore storage quota failures
  }
}

export function getInitialsFromName(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'CN';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function mapCategoryToMealLabel(category: CoachRecipeCategory | string): string {
  return COACH_RECIPE_CATEGORY_LABEL[normalizeCoachRecipeCategory(category)];
}

export function parseYearsFromExperience(exp?: string): number | null {
  if (!exp) return null;
  const match = exp.match(/(\d+)/);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isFinite(num) && num >= 0 ? num : null;
}

function isMissingRelationError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const msg = 'message' in error ? String(error.message) : '';
  const code = 'code' in error ? String(error.code) : '';
  return (
    code === '42P01' ||
    code === 'PGRST205' ||
    /does not exist|schema cache|Could not find the table/i.test(msg)
  );
}

function rowToCoachProfile(row: Record<string, unknown>): PublicCoachProfile {
  const certs = Array.isArray(row.certifications)
    ? (row.certifications as PublicCoachCertification[])
    : [];
  return {
    coachId: String(row.coach_id ?? ''),
    name: String(row.name ?? 'Coach'),
    initials: String(row.initials ?? getInitialsFromName(String(row.name ?? 'Coach'))),
    avatarUrl: row.avatar_url ? String(row.avatar_url) : undefined,
    headline: String(row.headline ?? ''),
    location: String(row.location ?? ''),
    onlineCoaching: row.online_coaching !== false,
    languages: String(row.languages ?? ''),
    specialties: Array.isArray(row.specialties) ? row.specialties.map(String) : [],
    yearsCoaching:
      typeof row.years_coaching === 'number' && Number.isFinite(row.years_coaching)
        ? row.years_coaching
        : null,
    activeClientsCount:
      typeof row.active_clients_count === 'number' && Number.isFinite(row.active_clients_count)
        ? row.active_clients_count
        : null,
    bio: String(row.bio ?? ''),
    certifications: certs,
    rating: null,
    reviewCount: 0,
    reviews: [],
    updatedAtISO: String(row.updated_at ?? new Date().toISOString()),
  };
}

function rowToPublicRecipe(row: Record<string, unknown>): PublicCoachRecipe {
  const name = String(row.name ?? '');
  const coachNote = String(row.coach_note ?? '');
  const category = normalizeCoachRecipeCategory(row.category, `${name} ${coachNote}`);
  return {
    id: String(row.id ?? ''),
    coachId: String(row.coach_id ?? ''),
    coachName: String(row.coach_name ?? 'Coach'),
    coachInitials: String(row.coach_initials ?? getInitialsFromName(String(row.coach_name ?? 'Coach'))),
    coachAvatarUrl: row.coach_avatar_url ? String(row.coach_avatar_url) : undefined,
    name: String(row.name ?? ''),
    category,
    prepMinutes: Number(row.prep_minutes ?? 15),
    serving: String(row.serving ?? '1 serving'),
    ingredientsSummary: String(row.ingredients_summary ?? ''),
    prepSteps: Array.isArray(row.prep_steps) ? row.prep_steps.map(String) : undefined,
    coachNote: String(row.coach_note ?? ''),
    imageUrl: row.image_url ? String(row.image_url) : undefined,
    youtubeUrl: row.youtube_url ? String(row.youtube_url) : undefined,
    kcal: Number(row.kcal ?? 0),
    protein: Number(row.protein ?? 0),
    carbs: Number(row.carbs ?? 0),
    fat: Number(row.fat ?? 0),
    fibre: Number(row.fibre ?? 0),
    publishedAtISO: String(row.published_at ?? new Date().toISOString()),
  };
}

export function isPendingUserApprovalStatus(
  status?: PublicCoachingInquiry['status'] | string | null
): boolean {
  return status === 'pending_user' || status === 'invited';
}

function rowToInquiry(row: Record<string, unknown>): PublicCoachingInquiry {
  const rawStatus = typeof row.status === 'string' ? row.status : 'open';
  const status: PublicCoachingInquiry['status'] =
    rawStatus === 'connected' ||
    rawStatus === 'closed' ||
    rawStatus === 'pending_coach' ||
    rawStatus === 'pending_user' ||
    rawStatus === 'invited'
      ? rawStatus
      : 'open';
  const normalizedStatus = status;
  const isActiveOrPending =
    normalizedStatus === 'pending_coach' ||
    isPendingUserApprovalStatus(normalizedStatus) ||
    normalizedStatus === 'connected';
  return {
    id: String(row.id ?? ''),
    coachId: String(row.coach_id ?? ''),
    coachName: String(row.coach_name ?? 'Coach'),
    userId: String(row.user_id ?? ''),
    userName: String(row.user_name ?? 'Member'),
    userInitials: String(row.user_initials ?? 'M'),
    recipeId: row.recipe_id ? String(row.recipe_id) : undefined,
    recipeName: row.recipe_name ? String(row.recipe_name) : undefined,
    goalSummary: row.goal_summary ? String(row.goal_summary) : undefined,
    source: row.source === 'invite_code' ? 'invite_code' : 'inquiry',
    status: normalizedStatus,
    clientRemovedAt:
      !isActiveOrPending && row.client_removed_at
        ? String(row.client_removed_at)
        : undefined,
    updatedAtISO: String(row.updated_at ?? new Date().toISOString()),
    messages: Array.isArray(row.messages) ? (row.messages as PublicInquiryMessage[]) : [],
  };
}

async function resolvePublicMediaUrl(
  rawUrl: string | undefined,
  coachId: string,
  folder: 'avatar' | 'recipe',
  assetKey: string
): Promise<string | null> {
  if (!rawUrl || !rawUrl.trim()) return null;
  const trimmed = rawUrl.trim();
  // Already a permanent public URL (avoid caching signed private URLs that expire in 1h)
  const isSignedPrivate =
    /\/storage\/v1\/object\/sign\/calothrix-private\//i.test(trimmed);
  if (
    !isSignedPrivate &&
    (trimmed.startsWith('https://') || trimmed.startsWith('http://'))
  ) {
    return trimmed;
  }

  if (!supabase || !isUuid(coachId)) {
    return trimmed.startsWith('http') ? trimmed : null;
  }

  try {
    let blob: Blob | null = null;
    if (trimmed.startsWith('data:image/')) {
      const res = await fetch(trimmed);
      blob = await res.blob();
    } else if (trimmed.startsWith('calothrix-media:')) {
      const privatePath = trimmed.slice('calothrix-media:'.length);
      const { data } = await supabase.storage.from('calothrix-private').download(privatePath);
      blob = data ?? null;
    } else if (isSignedPrivate) {
      const res = await fetch(trimmed);
      if (res.ok) blob = await res.blob();
    }
    if (!blob || blob.size === 0 || blob.size > 5 * 1024 * 1024) {
      return isSignedPrivate ? null : trimmed.startsWith('http') ? trimmed : null;
    }
    const ext =
      blob.type === 'image/png'
        ? 'png'
        : blob.type === 'image/webp'
        ? 'webp'
        : blob.type === 'image/gif'
        ? 'gif'
        : blob.type === 'image/avif'
        ? 'avif'
        : 'jpg';
    const safeKey = assetKey.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || safeRandomUUID();
    const publicPath = `${coachId}/${folder}-${safeKey}.${ext}`;
    const { error } = await supabase.storage
      .from('calothrix-public')
      .upload(publicPath, blob, { upsert: true, contentType: blob.type || 'image/jpeg' });
    if (error) {
      // Bucket may not be created yet in older DBs; fall back cleanly
      return isSignedPrivate ? null : trimmed.startsWith('http') ? trimmed : null;
    }
    const { data: pub } = supabase.storage.from('calothrix-public').getPublicUrl(publicPath);
    return pub?.publicUrl || null;
  } catch {
    return isSignedPrivate ? null : trimmed.startsWith('http') ? trimmed : null;
  }
}

export async function upsertPublicCoachProfile(profile: PublicCoachProfile): Promise<void> {
  const local = readJson<Record<string, PublicCoachProfile>>(PUBLIC_COACHES_KEY, {});
  local[profile.coachId] = profile;
  writeJson(PUBLIC_COACHES_KEY, local);

  if (!supabase || !isUuid(profile.coachId)) return;
  try {
    const publicAvatarUrl = await resolvePublicMediaUrl(
      profile.avatarUrl,
      profile.coachId,
      'avatar',
      'profile'
    );
    const { error } = await supabase.from('calothrix_public_coaches').upsert({
      coach_id: profile.coachId,
      name: profile.name,
      initials: profile.initials,
      avatar_url: publicAvatarUrl,
      headline: profile.headline,
      location: profile.location,
      online_coaching: profile.onlineCoaching,
      languages: profile.languages,
      specialties: profile.specialties,
      years_coaching: profile.yearsCoaching,
      active_clients_count: profile.activeClientsCount,
      bio: profile.bio,
      certifications: profile.certifications,
      updated_at: new Date().toISOString(),
    });
    if (error && !isMissingRelationError(error)) {
      throw error;
    }
  } catch {
    // Keep local copy available seamlessly
  }
}

export async function publishPublicCoachRecipe(
  recipe: CoachRecipeItem,
  coach: Pick<PublicCoachProfile, 'coachId' | 'name' | 'initials' | 'avatarUrl'>
): Promise<PublicCoachRecipe> {
  const entry: PublicCoachRecipe = {
    id: recipe.id,
    coachId: coach.coachId,
    coachName: coach.name,
    coachInitials: coach.initials,
    coachAvatarUrl: coach.avatarUrl,
    name: recipe.name,
    category: normalizeCoachRecipeCategory(
      recipe.category,
      `${recipe.name} ${recipe.coachNote ?? ''}`
    ),
    prepMinutes: recipe.prepMinutes,
    serving: recipe.serving,
    ingredientsSummary: recipe.ingredientsSummary,
    prepSteps: recipe.prepSteps,
    coachNote: recipe.coachNote,
    imageUrl: recipe.imageUrl,
    youtubeUrl: recipe.youtubeUrl,
    kcal: recipe.kcal,
    protein: recipe.protein,
    carbs: recipe.carbs,
    fat: recipe.fat,
    fibre: recipe.fibre,
    publishedAtISO: recipe.publishedAtISO ?? new Date().toISOString(),
  };

  const local = readJson<PublicCoachRecipe[]>(PUBLIC_RECIPES_KEY, []);
  const next = [entry, ...local.filter((r) => r.id !== entry.id)];
  writeJson(PUBLIC_RECIPES_KEY, next);

  if (supabase && isUuid(entry.coachId)) {
    try {
      const [publicAvatarUrl, publicRecipeImgUrl] = await Promise.all([
        resolvePublicMediaUrl(entry.coachAvatarUrl, entry.coachId, 'avatar', 'profile'),
        resolvePublicMediaUrl(entry.imageUrl, entry.coachId, 'recipe', entry.id),
      ]);
      const { error } = await supabase.from('calothrix_public_recipes').upsert({
        id: entry.id,
        coach_id: entry.coachId,
        coach_name: entry.coachName,
        coach_initials: entry.coachInitials,
        coach_avatar_url: publicAvatarUrl,
        name: entry.name,
        category: entry.category,
        prep_minutes: entry.prepMinutes,
        serving: entry.serving,
        ingredients_summary: entry.ingredientsSummary,
        prep_steps: entry.prepSteps ?? [],
        coach_note: entry.coachNote,
        image_url: publicRecipeImgUrl,
        youtube_url: entry.youtubeUrl ?? null,
        kcal: entry.kcal,
        protein: entry.protein,
        carbs: entry.carbs,
        fat: entry.fat,
        fibre: entry.fibre,
        published_at: entry.publishedAtISO,
        updated_at: new Date().toISOString(),
      });
      if (error && !isMissingRelationError(error)) {
        throw error;
      }
    } catch {
      // Keep local copy available seamlessly
    }
  }

  return entry;
}

export async function unpublishPublicCoachRecipe(recipeId: string): Promise<void> {
  const local = readJson<PublicCoachRecipe[]>(PUBLIC_RECIPES_KEY, []);
  writeJson(
    PUBLIC_RECIPES_KEY,
    local.filter((r) => r.id !== recipeId)
  );

  if (!supabase) return;
  try {
    const { error } = await supabase
      .from('calothrix_public_recipes')
      .delete()
      .eq('id', recipeId);
    if (error && !isMissingRelationError(error)) {
      throw error;
    }
  } catch {
    // Keep local removal applied
  }
}

export function getLocalPublicRecipes(): PublicCoachRecipe[] {
  return readJson<PublicCoachRecipe[]>(PUBLIC_RECIPES_KEY, []).map((r) => ({
    ...r,
    category: normalizeCoachRecipeCategory(r.category, `${r.name} ${r.coachNote}`),
  }));
}

export function getLocalPublicCoachProfile(coachId: string): PublicCoachProfile | null {
  const local = readJson<Record<string, PublicCoachProfile>>(PUBLIC_COACHES_KEY, {});
  return local[coachId] ?? null;
}

export function getLocalPublicCoachesMap(): Record<string, PublicCoachProfile> {
  return readJson<Record<string, PublicCoachProfile>>(PUBLIC_COACHES_KEY, {});
}

export async function listPublicCoachesMap(): Promise<Record<string, PublicCoachProfile>> {
  const local = getLocalPublicCoachesMap();
  if (!supabase) return local;
  try {
    const { data, error } = await supabase
      .from('calothrix_public_coaches')
      .select('*')
      .limit(120);
    if (error || !data) return local;
    const merged: Record<string, PublicCoachProfile> = { ...local };
    for (const row of data) {
      const profile = rowToCoachProfile(row as Record<string, unknown>);
      if (!profile.coachId) continue;
      merged[profile.coachId] = {
        ...profile,
        avatarUrl: profile.avatarUrl || local[profile.coachId]?.avatarUrl,
      };
    }
    try {
      localStorage.setItem(PUBLIC_COACHES_KEY, JSON.stringify(merged));
    } catch {
      // ignore storage quota errors
    }
    return merged;
  } catch {
    return local;
  }
}

export async function listPublicCoachRecipes(): Promise<PublicCoachRecipe[]> {
  const local = getLocalPublicRecipes();
  if (!supabase) return local;
  try {
    const { data, error } = await supabase
      .from('calothrix_public_recipes')
      .select('*')
      .order('published_at', { ascending: false })
      .limit(100);
    if (error) {
      return local;
    }
    const remote = (data ?? []).map((r) => rowToPublicRecipe(r as Record<string, unknown>));
    // Remote is authoritative for cloud (UUID) coaches so unpublishes propagate immediately.
    // Keep only purely local (non-UUID) preview recipes from localStorage.
    const merged = new Map<string, PublicCoachRecipe>();
    for (const r of remote) merged.set(r.id, r);
    for (const r of local) {
      if (!isUuid(r.coachId) && !merged.has(r.id)) {
        merged.set(r.id, r);
      }
    }
    const nextList = Array.from(merged.values()).sort((a, b) =>
      b.publishedAtISO.localeCompare(a.publishedAtISO)
    );
    try {
      localStorage.setItem(PUBLIC_RECIPES_KEY, JSON.stringify(nextList));
    } catch {
      // ignore storage quota errors
    }
    return nextList;
  } catch {
    return local;
  }
}

export async function getPublicCoachProfile(
  coachId: string,
  fallback?: Partial<PublicCoachProfile>
): Promise<PublicCoachProfile> {
  const local = getLocalPublicCoachProfile(coachId);
  let profile = local;

  if (supabase && isUuid(coachId)) {
    try {
      const { data, error } = await supabase
        .from('calothrix_public_coaches')
        .select('*')
        .eq('coach_id', coachId)
        .maybeSingle();
      if (!error && data) {
        const remote = rowToCoachProfile(data as Record<string, unknown>);
        profile = {
          ...remote,
          avatarUrl: remote.avatarUrl || local?.avatarUrl,
        };
      }
    } catch {
      // fall back to local profile
    }
  }

  if (profile) return profile;

  const fallbackName = fallback?.name || 'Coach';
  return {
    coachId,
    name: fallbackName,
    initials: fallback?.initials || getInitialsFromName(fallbackName),
    avatarUrl: fallback?.avatarUrl,
    headline: fallback?.headline || 'Strength & nutrition coach',
    location: fallback?.location || '',
    onlineCoaching: fallback?.onlineCoaching ?? true,
    languages: fallback?.languages || '',
    specialties: fallback?.specialties ?? [],
    yearsCoaching: fallback?.yearsCoaching ?? null,
    activeClientsCount: fallback?.activeClientsCount ?? null,
    bio: fallback?.bio || '',
    certifications: fallback?.certifications ?? [],
    rating: null,
    reviewCount: 0,
    reviews: [],
    updatedAtISO: new Date().toISOString(),
  };
}

export function getLocalInquiriesForUser(userId: string): PublicCoachingInquiry[] {
  return readJson<PublicCoachingInquiry[]>(PUBLIC_INQUIRIES_KEY, []).filter(
    (inq) => inq.userId === userId
  );
}

export function getLocalInquiriesForCoach(coachId: string): PublicCoachingInquiry[] {
  return readJson<PublicCoachingInquiry[]>(PUBLIC_INQUIRIES_KEY, []).filter(
    (inq) => inq.coachId === coachId
  );
}

export function upsertLocalCoachingInquiry(inquiry: PublicCoachingInquiry): void {
  if (!inquiry.coachId || !inquiry.userId) return;
  const all = readJson<PublicCoachingInquiry[]>(PUBLIC_INQUIRIES_KEY, []);
  const existing = all.find(
    (item) => item.coachId === inquiry.coachId && item.userId === inquiry.userId
  );
  const isActiveOrPending =
    inquiry.status === 'pending_coach' ||
    isPendingUserApprovalStatus(inquiry.status) ||
    inquiry.status === 'connected';
  const merged: PublicCoachingInquiry = existing
    ? {
        ...existing,
        ...inquiry,
        clientRemovedAt: isActiveOrPending ? undefined : inquiry.clientRemovedAt,
        messages:
          inquiry.messages.length >= existing.messages.length
            ? inquiry.messages
            : existing.messages,
      }
    : {
        ...inquiry,
        clientRemovedAt: isActiveOrPending ? undefined : inquiry.clientRemovedAt,
      };
  const localAll = all.filter(
    (item) => !(item.coachId === inquiry.coachId && item.userId === inquiry.userId)
  );
  localAll.unshift(merged);
  writeJson(PUBLIC_INQUIRIES_KEY, localAll);
}

export function clearUserInquiriesCache(userId: string): void {
  if (!userId) return;
  try {
    const localAll = readJson<PublicCoachingInquiry[]>(PUBLIC_INQUIRIES_KEY, []);
    const remaining = localAll.filter(
      (inq) =>
        !(
          (inq.userId === userId || inq.coachId === userId) &&
          isUuid(inq.userId) &&
          isUuid(inq.coachId)
        )
    );
    if (remaining.length !== localAll.length) {
      localStorage.setItem(PUBLIC_INQUIRIES_KEY, JSON.stringify(remaining));
    }
  } catch {
    // ignore storage quota errors
  }
}

export async function listCoachingInquiries(
  viewerId: string,
  role: 'user' | 'coach'
): Promise<PublicCoachingInquiry[]> {
  const localAll = readJson<PublicCoachingInquiry[]>(PUBLIC_INQUIRIES_KEY, []);
  const localFiltered = localAll
    .filter((inq) => (role === 'coach' ? inq.coachId === viewerId : inq.userId === viewerId))
    .sort((a, b) => b.updatedAtISO.localeCompare(a.updatedAtISO));

  if (!supabase || !isUuid(viewerId)) return localFiltered;
  try {
    const col = role === 'coach' ? 'coach_id' : 'user_id';
    const { data, error } = await supabase
      .from('calothrix_coaching_inquiries')
      .select('*')
      .eq(col, viewerId)
      .order('updated_at', { ascending: false })
      .limit(100);
    if (error) return localFiltered;
    const remote = (data ?? []).map((r) => rowToInquiry(r as Record<string, unknown>));
    const mergedByPair = new Map<string, PublicCoachingInquiry>();
    for (const r of remote) {
      mergedByPair.set(`${r.coachId}:${r.userId}`, r);
    }
    // Keep purely offline non-UUID entries alongside authoritative remote rows
    for (const l of localFiltered) {
      if (isUuid(l.coachId) && isUuid(l.userId)) continue;
      const key = `${l.coachId}:${l.userId}`;
      if (!mergedByPair.has(key)) {
        mergedByPair.set(key, l);
      }
    }
    try {
      const nextCache = [
        ...remote,
        ...localAll.filter((item) => {
          const matchesViewer =
            role === 'coach' ? item.coachId === viewerId : item.userId === viewerId;
          if (!matchesViewer) return true;
          return !isUuid(item.coachId) || !isUuid(item.userId);
        }),
      ];
      localStorage.setItem(PUBLIC_INQUIRIES_KEY, JSON.stringify(nextCache));
    } catch {
      // ignore storage errors
    }
    return Array.from(mergedByPair.values()).sort((a, b) =>
      b.updatedAtISO.localeCompare(a.updatedAtISO)
    );
  } catch {
    return localFiltered;
  }
}

export async function sendCoachingInquiryMessage(params: {
  coachId: string;
  coachName: string;
  userId: string;
  userName: string;
  userInitials: string;
  senderRole: 'user' | 'coach';
  senderName: string;
  body: string;
  recipeId?: string;
  recipeName?: string;
  goalSummary?: string;
}): Promise<PublicCoachingInquiry> {
  const trimmed = params.body.trim();
  const nowISO = new Date().toISOString();
  const newMsg: PublicInquiryMessage = {
    id: `inq-msg-${safeRandomUUID()}`,
    senderRole: params.senderRole,
    senderName: params.senderName,
    body: trimmed,
    createdAtISO: nowISO,
  };

  const localAll = readJson<PublicCoachingInquiry[]>(PUBLIC_INQUIRIES_KEY, []);
  const existingIdx = localAll.findIndex(
    (inq) => inq.coachId === params.coachId && inq.userId === params.userId
  );

  let updated: PublicCoachingInquiry;
  if (existingIdx >= 0) {
    const existing = localAll[existingIdx];
    const isReopeningClosedLocal = params.senderRole === 'user' && existing.status === 'closed';
    updated = {
      ...existing,
      coachName: params.coachName || existing.coachName,
      userName: params.userName || existing.userName,
      recipeId: existing.recipeId ?? params.recipeId,
      recipeName: existing.recipeName ?? params.recipeName,
      goalSummary: params.goalSummary ?? existing.goalSummary,
      status: isReopeningClosedLocal ? 'open' : existing.status,
      source: isReopeningClosedLocal ? 'inquiry' : existing.source,
      clientRemovedAt: isReopeningClosedLocal ? undefined : existing.clientRemovedAt,
      updatedAtISO: nowISO,
      messages: [...existing.messages, newMsg],
    };
    localAll[existingIdx] = updated;
  } else {
    updated = {
      id: safeRandomUUID(),
      coachId: params.coachId,
      coachName: params.coachName,
      userId: params.userId,
      userName: params.userName,
      userInitials: params.userInitials,
      recipeId: params.recipeId,
      recipeName: params.recipeName,
      goalSummary: params.goalSummary,
      status: 'open',
      updatedAtISO: nowISO,
      messages: [newMsg],
    };
    localAll.unshift(updated);
  }

  const previousLocalAll = localAll.map((item) => ({
    ...item,
    messages: [...item.messages],
  }));
  writeJson(PUBLIC_INQUIRIES_KEY, localAll);

  if (supabase && isUuid(updated.coachId) && isUuid(updated.userId)) {
    const rollbackLocal = () => writeJson(PUBLIC_INQUIRIES_KEY, previousLocalAll);
    const { data: existingRow, error: lookupErr } = await supabase
      .from('calothrix_coaching_inquiries')
      .select('id, status, source, messages, recipe_id, recipe_name, goal_summary')
      .eq('coach_id', updated.coachId)
      .eq('user_id', updated.userId)
      .maybeSingle();

    if (lookupErr) {
      if (!isMissingRelationError(lookupErr)) {
        rollbackLocal();
        throw lookupErr;
      }
      return updated;
    }

    if (existingRow) {
      const remoteMsgs = Array.isArray(existingRow.messages)
        ? (existingRow.messages as PublicInquiryMessage[])
        : [];
      const byMsgId = new Map<string, PublicInquiryMessage>();
      for (const m of remoteMsgs) {
        if (m?.id) byMsgId.set(m.id, m);
      }
      for (const m of updated.messages) {
        if (m?.id) byMsgId.set(m.id, m);
      }
      const mergedMessages = Array.from(byMsgId.values()).sort((a, b) =>
        (a.createdAtISO || '').localeCompare(b.createdAtISO || '')
      );
      const isReopeningClosedInquiry =
        params.senderRole === 'user' && existingRow.status === 'closed';
      const mergedStatus: PublicCoachingInquiry['status'] = isReopeningClosedInquiry
        ? 'open'
        : existingRow.status === 'connected' ||
          existingRow.status === 'closed' ||
          existingRow.status === 'pending_coach' ||
          existingRow.status === 'pending_user' ||
          existingRow.status === 'invited'
        ? existingRow.status
        : updated.status;

      const updatePayload: Record<string, unknown> = {
        coach_name: updated.coachName,
        user_name: updated.userName,
        user_initials: updated.userInitials,
        recipe_id: existingRow.recipe_id ?? updated.recipeId ?? null,
        recipe_name: existingRow.recipe_name ?? updated.recipeName ?? null,
        goal_summary: updated.goalSummary ?? existingRow.goal_summary ?? null,
        status: mergedStatus,
        messages: mergedMessages,
        updated_at: updated.updatedAtISO,
      };
      if (isReopeningClosedInquiry) {
        updatePayload.source = 'inquiry';
        updatePayload.client_removed_at = null;
      }

      const { error: updateErr } = await supabase
        .from('calothrix_coaching_inquiries')
        .update(updatePayload)
        .eq('id', existingRow.id);

      if (updateErr) {
        if (!isMissingRelationError(updateErr)) {
          rollbackLocal();
          throw updateErr;
        }
        return updated;
      }

      updated = {
        ...updated,
        id: String(existingRow.id),
        status: mergedStatus,
        source: isReopeningClosedInquiry
          ? 'inquiry'
          : existingRow.source === 'invite_code'
          ? 'invite_code'
          : updated.source,
        clientRemovedAt: isReopeningClosedInquiry ? undefined : updated.clientRemovedAt,
        messages: mergedMessages,
      };
      const refreshLocal = readJson<PublicCoachingInquiry[]>(PUBLIC_INQUIRIES_KEY, []);
      const idx = refreshLocal.findIndex(
        (inq) => inq.coachId === updated.coachId && inq.userId === updated.userId
      );
      if (idx >= 0) {
        refreshLocal[idx] = updated;
      } else {
        refreshLocal.unshift(updated);
      }
      writeJson(PUBLIC_INQUIRIES_KEY, refreshLocal);
    } else if (params.senderRole === 'user') {
      const { error: insertErr } = await supabase
        .from('calothrix_coaching_inquiries')
        .insert({
          id: isUuid(updated.id) ? updated.id : safeRandomUUID(),
          coach_id: updated.coachId,
          coach_name: updated.coachName,
          user_id: updated.userId,
          user_name: updated.userName,
          user_initials: updated.userInitials,
          recipe_id: updated.recipeId ?? null,
          recipe_name: updated.recipeName ?? null,
          goal_summary: updated.goalSummary ?? null,
          status: updated.status,
          messages: updated.messages,
          updated_at: updated.updatedAtISO,
        });
      if (insertErr && !isMissingRelationError(insertErr)) {
        rollbackLocal();
        throw insertErr;
      }
    } else {
      rollbackLocal();
      throw new Error('Could not find this coaching request to reply to.');
    }
  }

  return updated;
}

export function clearUserLocalCatalogData(userId: string) {
  if (!userId) return;
  try {
    const coaches = readJson<Record<string, PublicCoachProfile>>(PUBLIC_COACHES_KEY, {});
    if (userId in coaches) {
      delete coaches[userId];
      localStorage.setItem(PUBLIC_COACHES_KEY, JSON.stringify(coaches));
    }
    const recipes = readJson<PublicCoachRecipe[]>(PUBLIC_RECIPES_KEY, []);
    const remainingRecipes = recipes.filter((r) => r.coachId !== userId);
    if (remainingRecipes.length !== recipes.length) {
      localStorage.setItem(PUBLIC_RECIPES_KEY, JSON.stringify(remainingRecipes));
    }
    const inquiries = readJson<PublicCoachingInquiry[]>(PUBLIC_INQUIRIES_KEY, []);
    const remainingInquiries = inquiries.filter(
      (inq) => inq.userId !== userId && inq.coachId !== userId
    );
    if (remainingInquiries.length !== inquiries.length) {
      localStorage.setItem(PUBLIC_INQUIRIES_KEY, JSON.stringify(remainingInquiries));
    }
    const notices = readJson<CoachDisconnectNotice[]>(PUBLIC_DISCONNECT_NOTICES_KEY, []);
    const remainingNotices = notices.filter(
      (n) => n.userId !== userId && n.coachId !== userId
    );
    if (remainingNotices.length !== notices.length) {
      localStorage.setItem(PUBLIC_DISCONNECT_NOTICES_KEY, JSON.stringify(remainingNotices));
    }
  } catch {
    // ignore storage errors
  }
}

export async function updateCoachingInquiryStatus(
  inquiryId: string,
  status: PublicCoachingInquiry['status']
): Promise<PublicCoachingInquiry | null> {
  const nowISO = new Date().toISOString();
  const localAll = readJson<PublicCoachingInquiry[]>(PUBLIC_INQUIRIES_KEY, []);
  const idx = localAll.findIndex((inq) => inq.id === inquiryId);
  let updated: PublicCoachingInquiry | null = null;

  if (idx >= 0) {
    updated = { ...localAll[idx], status, updatedAtISO: nowISO };
    localAll[idx] = updated;
    writeJson(PUBLIC_INQUIRIES_KEY, localAll);
  }

  if (supabase && isUuid(inquiryId)) {
    try {
      const { error } = await supabase
        .from('calothrix_coaching_inquiries')
        .update({ status, updated_at: nowISO })
        .eq('id', inquiryId);
      if (error && !isMissingRelationError(error)) {
        // Keep local status update applied
      }
    } catch {
      // Keep local status update applied
    }
  }

  return updated;
}

function isCurrentlyLinkedElsewhereError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const msg = 'message' in error ? String(error.message) : '';
  return /currently connected to another coach/i.test(msg);
}

function isMissingFunctionError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const msg = 'message' in error ? String(error.message) : '';
  const code = 'code' in error ? String(error.code) : '';
  return (
    code === '42883' ||
    code === 'PGRST202' ||
    /could not find the function/i.test(msg) ||
    isMissingRelationError(error)
  );
}

export async function acceptCoachingInquiry(inquiry: PublicCoachingInquiry): Promise<{
  inquiry: PublicCoachingInquiry;
  linkedInCloud: boolean;
  outcome: 'connected' | 'pending_user';
}> {
  let linkedInCloud = false;
  let outcome: 'connected' | 'pending_user' = 'pending_user';

  if (supabase && isUuid(inquiry.id) && isUuid(inquiry.coachId) && isUuid(inquiry.userId)) {
    const { data, error } = await supabase.rpc('calothrix_accept_inquiry', {
      p_inquiry_id: inquiry.id,
    });
    if (!error) {
      if (data === 'connected') {
        outcome = 'connected';
        linkedInCloud = true;
      } else {
        outcome = 'pending_user';
        linkedInCloud = false;
      }
    } else if (isCurrentlyLinkedElsewhereError(error)) {
      outcome = 'pending_user';
      linkedInCloud = false;
      await supabase
        .from('calothrix_coaching_inquiries')
        .update({ status: 'pending_user', updated_at: new Date().toISOString() })
        .eq('id', inquiry.id);
    } else if (!isMissingRelationError(error)) {
      throw error;
    }
  }

  const nowISO = new Date().toISOString();
  const localAll = readJson<PublicCoachingInquiry[]>(PUBLIC_INQUIRIES_KEY, []);
  const idx = localAll.findIndex((inq) => inq.id === inquiry.id);
  const updated: PublicCoachingInquiry = {
    ...(idx >= 0 ? localAll[idx] : inquiry),
    status: outcome,
    updatedAtISO: nowISO,
  };
  if (idx >= 0) {
    localAll[idx] = updated;
  } else {
    localAll.unshift(updated);
  }
  writeJson(PUBLIC_INQUIRIES_KEY, localAll);

  return { inquiry: updated, linkedInCloud, outcome };
}

export async function approveCoachInvitation(
  coachId: string,
  userId: string
): Promise<{ approvedInCloud: boolean }> {
  let approvedInCloud = false;

  if (supabase && isUuid(coachId) && isUuid(userId)) {
    const { error } = await supabase.rpc('calothrix_approve_coach', {
      p_coach_id: coachId,
    });
    if (!error) {
      approvedInCloud = true;
    } else if (isMissingFunctionError(error)) {
      const { error: switchErr } = await supabase.rpc('calothrix_switch_coach', {
        p_coach_id: coachId,
      });
      if (!switchErr) {
        approvedInCloud = true;
      } else if (isMissingFunctionError(switchErr)) {
        const { error: delErr } = await supabase
          .from('calothrix_links')
          .delete()
          .eq('client_id', userId)
          .neq('coach_id', coachId);
        if (delErr && !isMissingRelationError(delErr)) {
          throw delErr;
        }
        const { error: insErr } = await supabase
          .from('calothrix_links')
          .upsert({ client_id: userId, coach_id: coachId }, { onConflict: 'client_id,coach_id' });
        if (insErr && !isMissingRelationError(insErr)) {
          throw insErr;
        }
        approvedInCloud = !delErr && !insErr;
      } else {
        throw switchErr;
      }
    } else {
      throw error;
    }
  }

  const nowISO = new Date().toISOString();
  const localAll = readJson<PublicCoachingInquiry[]>(PUBLIC_INQUIRIES_KEY, []);
  let changed = false;
  const switchedOutCoaches: CoachDisconnectNotice[] = [];
  const nextLocal = localAll.map((inq) => {
    if (inq.userId !== userId) return inq;
    if (inq.coachId === coachId && inq.status !== 'connected') {
      changed = true;
      return {
        ...inq,
        status: 'connected' as const,
        clientRemovedAt: undefined,
        updatedAtISO: nowISO,
      };
    }
    if (inq.coachId !== coachId && inq.status === 'connected') {
      changed = true;
      const nextStatus: PublicCoachingInquiry['status'] =
        inq.source === 'invite_code' && inq.messages.length === 0 ? 'closed' : 'open';
      switchedOutCoaches.push({
        coachId: inq.coachId,
        userId: inq.userId,
        userName: inq.userName || 'Client',
        userInitials: inq.userInitials || getInitialsFromName(inq.userName || 'Client'),
        inquiryId: inq.id,
        removedAtISO: nowISO,
      });
      return {
        ...inq,
        status: nextStatus,
        clientRemovedAt: nowISO,
        updatedAtISO: nowISO,
      };
    }
    return inq;
  });
  for (const notice of switchedOutCoaches) {
    recordCoachDisconnectNotice(notice);
  }
  if (changed) {
    writeJson(PUBLIC_INQUIRIES_KEY, nextLocal);
  } else if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PUBLIC_CATALOG_EVENT));
  }

  return { approvedInCloud };
}

export async function switchToCoachAccount(
  coachId: string,
  userId: string
): Promise<{ switchedInCloud: boolean }> {
  const { approvedInCloud } = await approveCoachInvitation(coachId, userId);
  return { switchedInCloud: approvedInCloud };
}

export async function declineCoachInvitation(
  coachId: string,
  userId: string
): Promise<void> {
  if (!coachId || !userId) return;
  const nowISO = new Date().toISOString();

  if (supabase && isUuid(coachId) && isUuid(userId)) {
    const { error } = await supabase.rpc('calothrix_decline_user_invite', {
      p_coach_id: coachId,
    });
    if (error && isMissingFunctionError(error)) {
      await supabase
        .from('calothrix_coaching_inquiries')
        .update({ status: 'closed', updated_at: nowISO })
        .eq('user_id', userId)
        .eq('coach_id', coachId);
    } else if (error && !isMissingRelationError(error)) {
      throw error;
    }
  }

  const localAll = readJson<PublicCoachingInquiry[]>(PUBLIC_INQUIRIES_KEY, []);
  let changed = false;
  const nextLocal = localAll.map((inq) => {
    if (
      inq.userId === userId &&
      inq.coachId === coachId &&
      isPendingUserApprovalStatus(inq.status)
    ) {
      changed = true;
      const nextStatus: PublicCoachingInquiry['status'] =
        inq.source === 'invite_code' && inq.messages.length === 0 ? 'closed' : 'open';
      return { ...inq, status: nextStatus, updatedAtISO: nowISO };
    }
    return inq;
  });
  if (changed) {
    writeJson(PUBLIC_INQUIRIES_KEY, nextLocal);
  } else if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PUBLIC_CATALOG_EVENT));
  }
}

export function listCoachDisconnectNotices(coachId: string): CoachDisconnectNotice[] {
  if (!coachId) return [];
  return readJson<CoachDisconnectNotice[]>(PUBLIC_DISCONNECT_NOTICES_KEY, []).filter(
    (n) => n.coachId === coachId
  );
}

export function recordCoachDisconnectNotice(notice: CoachDisconnectNotice): void {
  if (!notice.coachId || !notice.userId) return;
  const existing = readJson<CoachDisconnectNotice[]>(PUBLIC_DISCONNECT_NOTICES_KEY, []);
  const filtered = existing.filter(
    (item) => !(item.coachId === notice.coachId && item.userId === notice.userId)
  );
  filtered.unshift(notice);
  writeJson(PUBLIC_DISCONNECT_NOTICES_KEY, filtered);
}

export async function acknowledgeCoachDisconnectNotice(params: {
  coachId: string;
  userId: string;
  inquiryId?: string;
}): Promise<void> {
  const { coachId, userId, inquiryId } = params;
  if (!coachId || !userId) return;

  const existingNotices = readJson<CoachDisconnectNotice[]>(PUBLIC_DISCONNECT_NOTICES_KEY, []);
  const nextNotices = existingNotices.filter(
    (item) => !(item.coachId === coachId && item.userId === userId)
  );
  if (nextNotices.length !== existingNotices.length) {
    writeJson(PUBLIC_DISCONNECT_NOTICES_KEY, nextNotices);
  }

  const localAll = readJson<PublicCoachingInquiry[]>(PUBLIC_INQUIRIES_KEY, []);
  let inqChanged = false;
  const nextInqs = localAll.map((inq) => {
    if (inq.coachId === coachId && inq.userId === userId && inq.clientRemovedAt) {
      inqChanged = true;
      return { ...inq, clientRemovedAt: undefined };
    }
    return inq;
  });
  if (inqChanged) {
    writeJson(PUBLIC_INQUIRIES_KEY, nextInqs);
  }

  if (supabase && inquiryId && isUuid(inquiryId)) {
    try {
      const { error } = await supabase.rpc('calothrix_ack_client_removed', {
        p_inquiry_id: inquiryId,
      });
      if (error && !isMissingFunctionError(error)) {
        // Ignore transient ack errors
      }
    } catch {
      // Ignore offline ack errors
    }
  }
}

export async function resetInquiryStatusOnDisconnect(
  userId: string,
  coachId: string,
  clientInfo?: {
    userName?: string;
    userInitials?: string;
    avatarUrl?: string;
  }
): Promise<void> {
  if (!userId || !coachId) return;
  const nowISO = new Date().toISOString();
  const localAll = readJson<PublicCoachingInquiry[]>(PUBLIC_INQUIRIES_KEY, []);
  let changed = false;
  let matchedInquiry: PublicCoachingInquiry | undefined;

  const nextLocal = localAll.map((inq) => {
    if (inq.userId === userId && inq.coachId === coachId && inq.status !== 'closed') {
      changed = true;
      matchedInquiry = inq;
      const nextStatus: PublicCoachingInquiry['status'] =
        inq.source === 'invite_code' || inq.messages.length === 0 ? 'closed' : 'open';
      return {
        ...inq,
        status: nextStatus,
        clientRemovedAt: nowISO,
        updatedAtISO: nowISO,
      };
    }
    return inq;
  });

  const resolvedName =
    clientInfo?.userName?.trim() || matchedInquiry?.userName?.trim() || 'Client';
  const resolvedInitials =
    clientInfo?.userInitials?.trim() ||
    matchedInquiry?.userInitials?.trim() ||
    getInitialsFromName(resolvedName);

  recordCoachDisconnectNotice({
    coachId,
    userId,
    userName: resolvedName,
    userInitials: resolvedInitials,
    avatarUrl: clientInfo?.avatarUrl,
    inquiryId: matchedInquiry?.id,
    removedAtISO: nowISO,
  });

  if (changed) {
    writeJson(PUBLIC_INQUIRIES_KEY, nextLocal);
  }

  if (supabase && isUuid(userId) && isUuid(coachId)) {
    try {
      const { error } = await supabase.rpc('calothrix_disconnect_coach', {
        p_coach_id: coachId,
      });
      if (error && isMissingFunctionError(error)) {
        const { data: existingRows } = await supabase
          .from('calothrix_coaching_inquiries')
          .select('id, source, messages')
          .eq('user_id', userId)
          .eq('coach_id', coachId)
          .neq('status', 'closed');
        for (const existingRow of existingRows ?? []) {
          const shouldClose =
            existingRow.source === 'invite_code' ||
            !Array.isArray(existingRow.messages) ||
            existingRow.messages.length === 0;
          await supabase
            .from('calothrix_coaching_inquiries')
            .update({
              status: shouldClose ? 'closed' : 'open',
              updated_at: nowISO,
            })
            .eq('id', existingRow.id);
        }
      }
    } catch {
      // ignore if table is not provisioned in local mode
    }
  }
}

const INBOX_READ_PREFIX = 'calothrix_user_inbox_read_v1_';
const COACH_INBOX_READ_PREFIX = 'calothrix_coach_inbox_read_v1_';

export function getInboxReadMap(userId: string): Record<string, string> {
  if (!userId) return {};
  return readJson<Record<string, string>>(`${INBOX_READ_PREFIX}${userId}`, {});
}

export function markCoachThreadRead(userId: string, coachId: string, atISO?: string): void {
  if (!userId || !coachId) return;
  const map = getInboxReadMap(userId);
  const targetISO = atISO || new Date().toISOString();
  const prev = map[coachId] || '';
  if (targetISO > prev) {
    map[coachId] = targetISO;
    writeJson(`${INBOX_READ_PREFIX}${userId}`, map);
  }
}

export function isInquiryUnread(
  inquiry: PublicCoachingInquiry,
  readMap: Record<string, string>
): boolean {
  const lastRead = readMap[inquiry.coachId] || '';
  const lastMsg = inquiry.messages[inquiry.messages.length - 1];
  if (lastMsg && lastMsg.senderRole === 'coach' && lastMsg.createdAtISO > lastRead) {
    return true;
  }
  if (isPendingUserApprovalStatus(inquiry.status) && inquiry.updatedAtISO > lastRead) {
    return true;
  }
  return false;
}

export function isActiveCoachChatUnread(
  coachId: string,
  latestCoachMessageISO: string | null,
  readMap: Record<string, string>
): boolean {
  if (!coachId || !latestCoachMessageISO) return false;
  const lastRead = readMap[coachId] || '';
  return latestCoachMessageISO > lastRead;
}

export function getCoachInboxReadMap(coachId: string): Record<string, string> {
  if (!coachId) return {};
  return readJson<Record<string, string>>(`${COACH_INBOX_READ_PREFIX}${coachId}`, {});
}

export function markCoachInboxThreadRead(
  coachId: string,
  peerId: string,
  atISO?: string
): void {
  if (!coachId || !peerId) return;
  const map = getCoachInboxReadMap(coachId);
  const targetISO = atISO || new Date().toISOString();
  const prev = map[peerId] || '';
  if (targetISO > prev) {
    map[peerId] = targetISO;
    writeJson(`${COACH_INBOX_READ_PREFIX}${coachId}`, map);
  }
}

export function isCoachInquiryUnread(
  inquiry: PublicCoachingInquiry,
  readMap: Record<string, string>
): boolean {
  const lastMsg = inquiry.messages[inquiry.messages.length - 1];
  if (!lastMsg || lastMsg.senderRole !== 'user') return false;
  const lastRead = readMap[inquiry.userId] || '';
  return lastMsg.createdAtISO > lastRead;
}

export function isCoachClientChatUnread(
  clientId: string,
  latestClientMessageISO: string | null,
  readMap: Record<string, string>
): boolean {
  if (!clientId || !latestClientMessageISO) return false;
  const lastRead = readMap[clientId] || '';
  return latestClientMessageISO > lastRead;
}
