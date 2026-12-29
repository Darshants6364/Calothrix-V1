import { apiUrl, isNativeApiMissing } from '../utils/apiUrl';
import { backend, supabase } from './supabase';
import type { VerifiedAccountContext } from '../utils/authArchitecture';
export {
  clearPortalIntent,
  readLastPortalPreference,
  readPortalIntent,
  saveLastPortalPreference,
  savePortalIntent,
  type StoredPortalIntent,
} from '../utils/authArchitecture';

export async function getAccessToken(explicitToken?: string): Promise<string | null> {
  if (explicitToken) return explicitToken;
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function getAuthHeaders(explicitToken?: string): Promise<Record<string, string>> {
  const token = await getAccessToken(explicitToken);
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function requestAccountApi<T>(
  path: string,
  options: { method: 'GET' | 'POST'; body?: unknown; accessToken?: string }
): Promise<T> {
  if (isNativeApiMissing()) {
    throw new Error('Native API URL is missing. Rebuild the app with VITE_API_BASE_URL set.');
  }
  const token = await getAccessToken(options.accessToken);
  if (!token) {
    throw new Error('Your sign-in session expired. Please sign in again.');
  }

  const res = await fetch(apiUrl(path), {
    method: options.method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string' && data.error
        ? data.error
        : `Account request failed (${res.status})`
    );
  }
  return data as T;
}

export function fetchVerifiedAccountContext(accessToken?: string): Promise<VerifiedAccountContext> {
  return requestAccountApi<VerifiedAccountContext>('/api/account/context', {
    method: 'GET',
    accessToken,
  });
}

export function activateMemberRole(params: {
  displayName?: string;
  avatarUrl?: string;
  accessToken?: string;
}): Promise<VerifiedAccountContext> {
  return requestAccountApi<VerifiedAccountContext>('/api/account/activate-member', {
    method: 'POST',
    accessToken: params.accessToken,
    body: {
      displayName: params.displayName,
      avatarUrl: params.avatarUrl,
    },
  });
}

export function submitTrainerApplication(params: {
  displayName?: string;
  avatarUrl?: string;
  specialties?: string[];
  clientVolume?: string;
  certIssuer?: string;
  certLicense?: string;
  certFileName?: string;
  certificatePath?: string;
  preferredInviteCode?: string;
  accessToken?: string;
}): Promise<VerifiedAccountContext> {
  return requestAccountApi<VerifiedAccountContext>('/api/account/trainer-apply', {
    method: 'POST',
    accessToken: params.accessToken,
    body: {
      displayName: params.displayName,
      avatarUrl: params.avatarUrl,
      specialties: params.specialties ?? [],
      clientVolume: params.clientVolume,
      certIssuer: params.certIssuer,
      certLicense: params.certLicense,
      certFileName: params.certFileName,
      certificatePath: params.certificatePath,
      preferredInviteCode: params.preferredInviteCode,
    },
  });
}

export function startMemberSubscriptionTrial(
  planId: 'annual' | 'monthly',
  accessToken?: string
): Promise<VerifiedAccountContext> {
  return requestAccountApi<VerifiedAccountContext>('/api/account/subscription/start-trial', {
    method: 'POST',
    accessToken,
    body: { planId },
  });
}

export function deleteMyAccount(accessToken?: string): Promise<{ ok: boolean }> {
  return requestAccountApi<{ ok: boolean }>('/api/account/delete', {
    method: 'POST',
    accessToken,
  });
}

export async function refreshSupabaseSession(): Promise<string | undefined> {
  const { data } = await backend().auth.getSession();
  return data.session?.access_token;
}
