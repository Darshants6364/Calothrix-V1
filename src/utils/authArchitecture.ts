export type AccountRole = 'client' | 'coach';
export type PortalKind = 'client' | 'coach';
export type PortalIntentKind = 'login' | 'signup';
export type TrainerStatus = 'none' | 'pending' | 'approved' | 'rejected';
export type MemberSubscriptionStatus =
  | 'inactive'
  | 'trialing'
  | 'active'
  | 'past_due'
  | 'canceled';

export interface VerifiedSubscriptionSummary {
  status: MemberSubscriptionStatus;
  isActive: boolean;
  planId: string;
  planLabel: string;
  provider: string;
  trialEndsAt: string | null;
  currentPeriodEnd: string | null;
}

export interface VerifiedCoachProfileSummary {
  inviteCode: string;
  specialties: string[];
  clientVolume: string;
  certIssuer?: string;
  certLicense?: string;
  certFileName?: string;
  certificatePath?: string;
}

export interface VerifiedAccountContext {
  userId: string;
  email: string;
  displayName: string;
  avatarUrl: string;
  roles: AccountRole[];
  trainerStatus: TrainerStatus;
  coachProfile: VerifiedCoachProfileSummary | null;
  subscription: VerifiedSubscriptionSummary;
}

export interface SubscriptionRowLike {
  status?: string | null;
  plan_id?: string | null;
  plan_label?: string | null;
  provider?: string | null;
  trial_ends_at?: string | null;
  current_period_end?: string | null;
}

export function normalizeRoles(raw: unknown): AccountRole[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<AccountRole>();
  for (const item of raw) {
    if (item === 'client' || item === 'coach') {
      seen.add(item);
    }
  }
  return Array.from(seen);
}

export function normalizeTrainerStatus(raw: unknown): TrainerStatus {
  if (raw === 'pending' || raw === 'approved' || raw === 'rejected') return raw;
  return 'none';
}

export function getDefaultSubscriptionSummary(): VerifiedSubscriptionSummary {
  return {
    status: 'inactive',
    isActive: false,
    planId: 'free',
    planLabel: 'Calothrix Free',
    provider: 'none',
    trialEndsAt: null,
    currentPeriodEnd: null,
  };
}

export function evaluateSubscriptionEntitlement(
  row: SubscriptionRowLike | null | undefined,
  nowMs = Date.now()
): VerifiedSubscriptionSummary {
  if (!row) {
    return getDefaultSubscriptionSummary();
  }

  const rawStatus =
    row.status === 'trialing' ||
    row.status === 'active' ||
    row.status === 'past_due' ||
    row.status === 'canceled'
      ? row.status
      : 'inactive';

  const trialEndsAt = typeof row.trial_ends_at === 'string' && row.trial_ends_at ? row.trial_ends_at : null;
  const currentPeriodEnd =
    typeof row.current_period_end === 'string' && row.current_period_end ? row.current_period_end : null;

  let effectiveStatus: MemberSubscriptionStatus = rawStatus;

  if (rawStatus === 'trialing' && trialEndsAt) {
    const endMs = Date.parse(trialEndsAt);
    if (Number.isFinite(endMs) && endMs <= nowMs) {
      effectiveStatus = 'inactive';
    }
  }

  if (rawStatus === 'active' && currentPeriodEnd) {
    const endMs = Date.parse(currentPeriodEnd);
    if (Number.isFinite(endMs) && endMs <= nowMs) {
      effectiveStatus = 'inactive';
    }
  }

  const isActive = effectiveStatus === 'active' || effectiveStatus === 'trialing';
  const planId = typeof row.plan_id === 'string' && row.plan_id.trim() ? row.plan_id.trim() : 'free';
  const planLabel =
    typeof row.plan_label === 'string' && row.plan_label.trim()
      ? row.plan_label.trim()
      : isActive
      ? 'Calothrix Pro'
      : 'Calothrix Free';
  const provider =
    typeof row.provider === 'string' && row.provider.trim() ? row.provider.trim() : 'none';

  return {
    status: effectiveStatus,
    isActive,
    planId,
    planLabel,
    provider,
    trialEndsAt,
    currentPeriodEnd,
  };
}

export type PortalAccessAction =
  | 'allow-coach'
  | 'coach-pending'
  | 'coach-rejected'
  | 'start-trainer-onboarding'
  | 'mismatch-missing-coach'
  | 'allow-member-tracker'
  | 'require-member-subscription'
  | 'activate-member-for-coach'
  | 'start-member-onboarding'
  | 'activate-member-and-check-sub';

export interface PortalAccessDecision {
  action: PortalAccessAction;
  portal: PortalKind;
  hasClientRole: boolean;
  hasCoachRole: boolean;
}

export function resolvePortalAccess(params: {
  requestedPortal: PortalKind;
  intent: PortalIntentKind;
  roles: AccountRole[];
  trainerStatus: TrainerStatus;
  subscription: VerifiedSubscriptionSummary;
}): PortalAccessDecision {
  const hasClientRole = params.roles.includes('client');
  const hasCoachRole = params.roles.includes('coach');

  if (params.requestedPortal === 'coach') {
    if (hasCoachRole && params.trainerStatus === 'approved') {
      return {
        action: 'allow-coach',
        portal: 'coach',
        hasClientRole,
        hasCoachRole,
      };
    }

    if (params.trainerStatus === 'pending') {
      return {
        action: 'coach-pending',
        portal: 'coach',
        hasClientRole,
        hasCoachRole,
      };
    }

    if (params.trainerStatus === 'rejected') {
      return {
        action: 'coach-rejected',
        portal: 'coach',
        hasClientRole,
        hasCoachRole,
      };
    }

    // Email authenticates identity across both portals: if the user has not yet
    // registered their separate (free) Trainer profile, route straight into Trainer
    // onboarding instead of blocking them with a role-mismatch banner.
    return {
      action: 'start-trainer-onboarding',
      portal: 'coach',
      hasClientRole,
      hasCoachRole,
    };
  }

  // requestedPortal === 'client'
  if (hasClientRole) {
    return {
      action: params.subscription.isActive ? 'allow-member-tracker' : 'require-member-subscription',
      portal: 'client',
      hasClientRole,
      hasCoachRole,
    };
  }

  if (params.intent === 'login' && hasCoachRole) {
    return {
      action: 'activate-member-for-coach',
      portal: 'client',
      hasClientRole,
      hasCoachRole,
    };
  }

  if (params.intent === 'signup') {
    return {
      action: 'start-member-onboarding',
      portal: 'client',
      hasClientRole,
      hasCoachRole,
    };
  }

  return {
    action: 'activate-member-and-check-sub',
    portal: 'client',
    hasClientRole,
    hasCoachRole,
  };
}

export function shouldAllowClientStateAutoSave(params: {
  userId: string | null;
  activePortal: PortalKind;
  accountRoles: AccountRole[];
  authCompleted?: boolean;
}): boolean {
  return Boolean(
    params.userId &&
      params.authCompleted &&
      params.activePortal === 'client' &&
      params.accountRoles.includes('client')
  );
}

export function shouldAllowCoachWorkspaceSync(params: {
  userId: string | null;
  activePortal: PortalKind;
  accountRoles: AccountRole[];
  trainerStatus: TrainerStatus;
}): boolean {
  return Boolean(
    params.userId &&
      params.activePortal === 'coach' &&
      params.accountRoles.includes('coach') &&
      params.trainerStatus === 'approved'
  );
}

export function hasDualPortalAccess(params: {
  accountRoles: AccountRole[];
  trainerStatus: TrainerStatus;
}): boolean {
  return (
    params.accountRoles.includes('client') &&
    params.accountRoles.includes('coach') &&
    params.trainerStatus === 'approved'
  );
}

export function deriveDisplayNameFromEmail(email: string, fallback = 'Member'): string {
  const localPart = email.split('@')[0] ?? '';
  const cleaned = localPart
    .split(/[._+-]+/)
    .filter(Boolean)
    .map((seg) => seg.charAt(0).toUpperCase() + seg.slice(1).toLowerCase())
    .join(' ');
  return cleaned || fallback;
}

export function isPlaceholderDisplayName(name: string | null | undefined): boolean {
  if (typeof name !== 'string') return true;
  const normalized = name.trim().toLowerCase();
  return (
    !normalized ||
    normalized === 'new member' ||
    normalized === 'new coach' ||
    normalized === 'member' ||
    normalized === 'coach'
  );
}

const PORTAL_INTENT_KEY = 'calothrix_portal_intent_v1';
const LAST_PORTAL_PREFIX = 'calothrix_last_portal_v1_';
const PORTAL_INTENT_TTL_MS = 10 * 60 * 1000;

export interface StoredPortalIntent {
  portal: PortalKind;
  flow: PortalIntentKind;
  createdAt: number;
}

export function savePortalIntent(portal: PortalKind, flow: PortalIntentKind) {
  const payload: StoredPortalIntent = {
    portal,
    flow,
    createdAt: Date.now(),
  };
  const serialized = JSON.stringify(payload);
  try {
    sessionStorage.setItem(PORTAL_INTENT_KEY, serialized);
  } catch {
    // Ignore storage restriction
  }
  try {
    localStorage.setItem(PORTAL_INTENT_KEY, serialized);
  } catch {
    // Ignore storage restriction
  }
}

export function readPortalIntent(): StoredPortalIntent | null {
  const parse = (raw: string | null): StoredPortalIntent | null => {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Partial<StoredPortalIntent>;
      if (
        (parsed.portal === 'client' || parsed.portal === 'coach') &&
        (parsed.flow === 'login' || parsed.flow === 'signup') &&
        typeof parsed.createdAt === 'number' &&
        Date.now() - parsed.createdAt <= PORTAL_INTENT_TTL_MS
      ) {
        return {
          portal: parsed.portal,
          flow: parsed.flow,
          createdAt: parsed.createdAt,
        };
      }
    } catch {
      // Ignore malformed storage
    }
    return null;
  };

  try {
    const fromSession = parse(sessionStorage.getItem(PORTAL_INTENT_KEY));
    if (fromSession) return fromSession;
  } catch {
    // Ignore
  }
  try {
    const fromLocal = parse(localStorage.getItem(PORTAL_INTENT_KEY));
    if (fromLocal) return fromLocal;
  } catch {
    // Ignore
  }
  return null;
}

export function clearPortalIntent() {
  try {
    sessionStorage.removeItem(PORTAL_INTENT_KEY);
  } catch {
    // Ignore
  }
  try {
    localStorage.removeItem(PORTAL_INTENT_KEY);
  } catch {
    // Ignore
  }
}

export function saveLastPortalPreference(userId: string, portal: PortalKind) {
  try {
    localStorage.setItem(`${LAST_PORTAL_PREFIX}${userId}`, portal);
  } catch {
    // Ignore
  }
}

export function readLastPortalPreference(userId: string): PortalKind | null {
  try {
    const raw = localStorage.getItem(`${LAST_PORTAL_PREFIX}${userId}`);
    return raw === 'coach' || raw === 'client' ? raw : null;
  } catch {
    return null;
  }
}

export function formatSupabaseApiError(err: unknown, fallback: string): string {
  if (err instanceof Error) {
    const msg = err.message.trim();
    if (msg) return msg;
  }
  if (err && typeof err === 'object') {
    const record = err as {
      code?: unknown;
      message?: unknown;
      details?: unknown;
      hint?: unknown;
    };
    const code = typeof record.code === 'string' ? record.code.trim() : '';
    const msg = typeof record.message === 'string' ? record.message.trim() : '';
    const hint = typeof record.hint === 'string' ? record.hint.trim() : '';
    const details = typeof record.details === 'string' ? record.details.trim() : '';

    if (
      code === '42703' ||
      code === '42P01' ||
      code === 'PGRST204' ||
      code === 'PGRST205' ||
      /schema cache|column .* does not exist|relation .* does not exist/i.test(msg)
    ) {
      return `Database schema update required (${msg || code}). Run supabase/migrations/20261224000000_calothrix_multi_role.sql in the Supabase SQL Editor.`;
    }

    if (msg) {
      const base = code ? `[${code}] ${msg}` : msg;
      if (hint) return `${base} — ${hint}`;
      if (details) return `${base} — ${details}`;
      return base;
    }
  }
  return fallback;
}

const BOOT_SPLASH_KEY = 'calothrix_boot_splash_v1';
const OAUTH_REDIRECT_KEY = 'calothrix_oauth_redirect_v1';
const OAUTH_REDIRECT_TTL_MS = 5 * 60 * 1000;

export function hasOAuthCallbackParams(search: string, hash: string): boolean {
  const s = search.startsWith('?') ? search.slice(1) : search;
  const h = hash.startsWith('#') ? hash.slice(1) : hash;
  const searchParams = new URLSearchParams(s);
  const hashParams = new URLSearchParams(h);
  return Boolean(
    searchParams.has('code') ||
      searchParams.has('error') ||
      searchParams.has('error_description') ||
      hashParams.has('access_token') ||
      hashParams.has('refresh_token') ||
      hashParams.has('error') ||
      hashParams.has('error_description')
  );
}

export function extractOAuthCallbackError(search: string, hash: string): string | null {
  const s = search.startsWith('?') ? search.slice(1) : search;
  const h = hash.startsWith('#') ? hash.slice(1) : hash;
  const searchParams = new URLSearchParams(s);
  const hashParams = new URLSearchParams(h);
  const errCode = searchParams.get('error') || hashParams.get('error') || '';
  const errDesc =
    searchParams.get('error_description') || hashParams.get('error_description') || '';

  if (!errCode && !errDesc) return null;
  if (errCode === 'access_denied' || /denied|cancel/i.test(errDesc)) {
    return 'Sign-in was canceled. You can try again anytime.';
  }
  return errDesc || 'Could not complete sign-in. Please try again.';
}

export function wasBootSplashShown(): boolean {
  try {
    return sessionStorage.getItem(BOOT_SPLASH_KEY) === '1';
  } catch {
    return false;
  }
}

export function markBootSplashShown() {
  try {
    sessionStorage.setItem(BOOT_SPLASH_KEY, '1');
  } catch {
    // Ignore storage restriction
  }
}

export function markOAuthRedirectPending(provider: 'Google' | 'Apple', returnStep?: string) {
  const serialized = JSON.stringify({ provider, returnStep, createdAt: Date.now() });
  try {
    sessionStorage.setItem(OAUTH_REDIRECT_KEY, serialized);
  } catch {
    // Ignore storage restriction
  }
  try {
    localStorage.setItem(OAUTH_REDIRECT_KEY, serialized);
  } catch {
    // Ignore storage restriction
  }
}

export function readOAuthRedirectPending(): {
  provider: 'Google' | 'Apple';
  returnStep?: string;
  createdAt: number;
} | null {
  const parse = (
    raw: string | null
  ): { provider: 'Google' | 'Apple'; returnStep?: string; createdAt: number } | null => {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as {
        provider?: unknown;
        returnStep?: unknown;
        createdAt?: unknown;
      };
      if (
        (parsed.provider === 'Google' || parsed.provider === 'Apple') &&
        typeof parsed.createdAt === 'number' &&
        Date.now() - parsed.createdAt <= OAUTH_REDIRECT_TTL_MS
      ) {
        return {
          provider: parsed.provider,
          returnStep: typeof parsed.returnStep === 'string' ? parsed.returnStep : undefined,
          createdAt: parsed.createdAt,
        };
      }
    } catch {
      // Ignore malformed storage
    }
    return null;
  };

  try {
    const fromSession = parse(sessionStorage.getItem(OAUTH_REDIRECT_KEY));
    if (fromSession) return fromSession;
  } catch {
    // Ignore storage restriction
  }
  try {
    const fromLocal = parse(localStorage.getItem(OAUTH_REDIRECT_KEY));
    if (fromLocal) return fromLocal;
  } catch {
    // Ignore storage restriction
  }
  return null;
}

export function clearOAuthRedirectPending() {
  try {
    sessionStorage.removeItem(OAUTH_REDIRECT_KEY);
  } catch {
    // Ignore storage restriction
  }
  try {
    localStorage.removeItem(OAUTH_REDIRECT_KEY);
  } catch {
    // Ignore storage restriction
  }
}


