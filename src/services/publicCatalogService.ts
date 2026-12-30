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

const PUBLIC_COACHES_KEY = 'calothrix_public_coaches_v1';
const PUBLIC_RECIPES_KEY = 'calothrix_public_recipes_v1';
const PUBLIC_INQUIRIES_KEY = 'calothrix_public_inquiries_v1';
export const PUBLIC_CATALOG_EVENT = 'calothrix:public-catalog-changed';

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

export function mapCategoryToMealLabel(category: CoachRecipeCategory): string {
  if (category === 'breakfast') return 'Breakfast';
  if (category === 'snack') return 'Snack';
  return 'Main meal';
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
  const cat = String(row.category ?? 'lunch-dinner');
  const category: CoachRecipeCategory =
    cat === 'breakfast' || cat === 'snack' ? cat : 'lunch-dinner';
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

function rowToInquiry(row: Record<string, unknown>): PublicCoachingInquiry {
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
    status:
      row.status === 'connected' || row.status === 'closed' ? row.status : 'open',
    updatedAtISO: String(row.updated_at ?? new Date().toISOString()),
    messages: Array.isArray(row.messages) ? (row.messages as PublicInquiryMessage[]) : [],
  };
}

export async function upsertPublicCoachProfile(profile: PublicCoachProfile): Promise<void> {
  const local = readJson<Record<string, PublicCoachProfile>>(PUBLIC_COACHES_KEY, {});
  local[profile.coachId] = profile;
  writeJson(PUBLIC_COACHES_KEY, local);

  if (!supabase || !isUuid(profile.coachId)) return;
  try {
    const { error } = await supabase.from('calothrix_public_coaches').upsert({
      coach_id: profile.coachId,
      name: profile.name,
      initials: profile.initials,
      avatar_url: profile.avatarUrl && !profile.avatarUrl.startsWith('data:') ? profile.avatarUrl : null,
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
    category: recipe.category,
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
      const { error } = await supabase.from('calothrix_public_recipes').upsert({
        id: entry.id,
        coach_id: entry.coachId,
        coach_name: entry.coachName,
        coach_initials: entry.coachInitials,
        coach_avatar_url:
          entry.coachAvatarUrl && !entry.coachAvatarUrl.startsWith('data:')
            ? entry.coachAvatarUrl
            : null,
        name: entry.name,
        category: entry.category,
        prep_minutes: entry.prepMinutes,
        serving: entry.serving,
        ingredients_summary: entry.ingredientsSummary,
        prep_steps: entry.prepSteps ?? [],
        coach_note: entry.coachNote,
        image_url:
          entry.imageUrl && !entry.imageUrl.startsWith('data:') ? entry.imageUrl : null,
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
  return readJson<PublicCoachRecipe[]>(PUBLIC_RECIPES_KEY, []);
}

export function getLocalPublicCoachProfile(coachId: string): PublicCoachProfile | null {
  const local = readJson<Record<string, PublicCoachProfile>>(PUBLIC_COACHES_KEY, {});
  return local[coachId] ?? null;
}

export async function listPublicCoachRecipes(): Promise<PublicCoachRecipe[]> {
  const local = readJson<PublicCoachRecipe[]>(PUBLIC_RECIPES_KEY, []);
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
    const merged = new Map<string, PublicCoachingInquiry>();
    for (const r of remote) merged.set(r.id, r);
    for (const l of localFiltered) {
      const existing = merged.get(l.id);
      if (!existing || l.updatedAtISO > existing.updatedAtISO) {
        merged.set(l.id, l);
      }
    }
    return Array.from(merged.values()).sort((a, b) =>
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
    updated = {
      ...existing,
      coachName: params.coachName || existing.coachName,
      userName: params.userName || existing.userName,
      recipeId: existing.recipeId ?? params.recipeId,
      recipeName: existing.recipeName ?? params.recipeName,
      goalSummary: params.goalSummary ?? existing.goalSummary,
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

  writeJson(PUBLIC_INQUIRIES_KEY, localAll);

  if (supabase && isUuid(updated.coachId) && isUuid(updated.userId)) {
    try {
      const { error } = await supabase.from('calothrix_coaching_inquiries').upsert(
        {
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
        },
        { onConflict: 'coach_id,user_id' }
      );
      if (error && !isMissingRelationError(error)) {
        // Keep local message saved; ignore remote schema gap gracefully
      }
    } catch {
      // Keep local message saved
    }
  }

  return updated;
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

export async function acceptCoachingInquiry(
  inquiry: PublicCoachingInquiry
): Promise<{ inquiry: PublicCoachingInquiry; linkedInCloud: boolean }> {
  let linkedInCloud = false;

  if (supabase && isUuid(inquiry.id) && isUuid(inquiry.coachId) && isUuid(inquiry.userId)) {
    try {
      const { error } = await supabase.rpc('calothrix_accept_inquiry', {
        p_inquiry_id: inquiry.id,
      });
      if (!error) {
        linkedInCloud = true;
      } else if (!isMissingRelationError(error)) {
        throw error;
      }
    } catch (err) {
      // Re-throw business rule errors (e.g. connected to another coach)
      const msg = err && typeof err === 'object' && 'message' in err ? String(err.message) : '';
      if (/another coach/i.test(msg)) {
        throw err;
      }
    }
  }

  const nowISO = new Date().toISOString();
  const localAll = readJson<PublicCoachingInquiry[]>(PUBLIC_INQUIRIES_KEY, []);
  const idx = localAll.findIndex((inq) => inq.id === inquiry.id);
  const updated: PublicCoachingInquiry = {
    ...(idx >= 0 ? localAll[idx] : inquiry),
    status: 'connected',
    updatedAtISO: nowISO,
  };
  if (idx >= 0) {
    localAll[idx] = updated;
  } else {
    localAll.unshift(updated);
  }
  writeJson(PUBLIC_INQUIRIES_KEY, localAll);

  return { inquiry: updated, linkedInCloud };
}
