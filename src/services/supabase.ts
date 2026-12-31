import { Capacitor } from '@capacitor/core';
import { createClient } from '@supabase/supabase-js';
import { useEffect, useState } from 'react';
import { safeRandomUUID } from '../utils/uuid';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const isNativePlatform = Capacitor.isNativePlatform();
export const supabase =
  url && key
    ? createClient(url, key, {
        auth: {
          flowType: 'pkce',
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: !isNativePlatform,
        },
      })
    : null;
export function backend() {
  if (!supabase) throw new Error('Supabase is not configured. Set the project URL and publishable key.');
  return supabase;
}
export const errorText = (error: unknown) => error && typeof error === 'object' && 'message' in error ? String(error.message) : 'Could not reach Calothrix. Please try again.';
const bucket = 'calothrix-private';
const prefix = 'calothrix-media:';
const SIGNED_URL_TTL_SECONDS = 3600;
const SIGNED_URL_REFRESH_BUFFER_MS = 5 * 60 * 1000;
const signedToPath = new Map<string, string>();
const pathToSigned = new Map<string, { signedUrl: string; expiresAt: number }>();
const pendingUploads = new Map<string, Map<string, Promise<string>>>();

export function clearMediaCache() {
  signedToPath.clear();
  pathToSigned.clear();
  pendingUploads.clear();
}

export async function uploadPrivate(file: Blob, userId: string) {
  const path = `${userId}/${safeRandomUUID()}`;
  const { error } = await backend().storage.from(bucket).upload(path, file);
  if (error) throw error;
  return `${prefix}${path}`;
}

async function mapMedia(value: any, transform: (value: string) => Promise<string>): Promise<any> {
  if (typeof value === 'string') return transform(value);
  if (Array.isArray(value)) return Promise.all(value.map((item) => mapMedia(item, transform)));
  if (value && typeof value === 'object') return Object.fromEntries(await Promise.all(Object.entries(value).map(async ([k, v]) => [k, await mapMedia(v, transform)])));
  return value;
}
export const packMedia = (value: unknown, userId: string) => mapMedia(value, async (text) => {
  if (signedToPath.has(text)) return signedToPath.get(text)!;
  if (!/^data:image\/(jpeg|jpg|png|webp|gif|heic|heif|avif);base64,/.test(text)) return text;
  const cache = pendingUploads.get(userId) ?? new Map<string, Promise<string>>();
  pendingUploads.set(userId, cache);
  if (!cache.has(text)) {
    cache.set(text, fetch(text).then((res) => res.blob()).then((blob) => uploadPrivate(blob, userId)).catch((error) => { cache.delete(text); throw error; }));
    if (cache.size > 64) cache.delete(cache.keys().next().value!);
  }
  return cache.get(text)!;
});
export const unpackMedia = <T,>(value: T): Promise<T> => mapMedia(value, async (text) => {
  if (!text.startsWith(prefix)) return text;
  const cached = pathToSigned.get(text);
  if (cached && cached.expiresAt - SIGNED_URL_REFRESH_BUFFER_MS > Date.now()) {
    return cached.signedUrl;
  }
  const { data } = await backend().storage.from(bucket).createSignedUrl(text.slice(prefix.length), SIGNED_URL_TTL_SECONDS);
  if (!data?.signedUrl) return cached?.signedUrl ?? text;
  const expiresAt = Date.now() + SIGNED_URL_TTL_SECONDS * 1000;
  if (cached?.signedUrl && cached.signedUrl !== data.signedUrl) {
    signedToPath.delete(cached.signedUrl);
  }
  pathToSigned.set(text, { signedUrl: data.signedUrl, expiresAt });
  if (pathToSigned.size > 256) {
    const oldestKey = pathToSigned.keys().next().value;
    if (oldestKey) {
      const oldestVal = pathToSigned.get(oldestKey);
      if (oldestVal) signedToPath.delete(oldestVal.signedUrl);
      pathToSigned.delete(oldestKey);
    }
  }
  signedToPath.set(data.signedUrl, text);
  return data.signedUrl;
});
export async function loadState<T>(userId: string, section: string): Promise<T | null> {
  const { data, error } = await backend().from('calothrix_state').select('payload').eq('user_id', userId).eq('section', section).maybeSingle();
  if (error) throw error;
  return data ? unpackMedia(data.payload as T) : null;
}
const queues = new Map<string, Promise<void>>();
export function saveState(userId: string, section: string, value: unknown) {
  const queueKey = `${userId}/${section}`;
  const pending = (queues.get(queueKey) ?? Promise.resolve()).catch(() => {}).then(async () => {
    const payload = await packMedia(value, userId);
    const { error } = await backend().from('calothrix_state').upsert({ user_id: userId, section, payload });
    if (error) throw error;
  });
  queues.set(queueKey, pending);
  void pending.finally(() => { if (queues.get(queueKey) === pending) queues.delete(queueKey); }).catch(() => {});
  return pending;
}
export async function flushState(userId: string): Promise<boolean> {
  const pending = [...queues].filter(([k]) => k.startsWith(`${userId}/`)).map(([, p]) => p);
  if (pending.length === 0) return true;
  const results = await Promise.allSettled(pending);
  return results.every((result) => result.status === 'fulfilled');
}
export type NetworkLink = {
  client_id: string;
  coach_id: string;
  client_name: string;
  coach_name: string;
  tracking: any;
  client_avatar?: string | null;
  coach_avatar?: string | null;
};
export async function getNetwork(): Promise<NetworkLink[]> {
  const { data, error } = await backend().rpc('calothrix_network');
  if (error) throw error;
  const rows = (data ?? []) as NetworkLink[];
  return Promise.all(
    rows.map(async (row) => {
      const hasSharedPhotos =
        row.tracking &&
        typeof row.tracking === 'object' &&
        Array.isArray(row.tracking.progressPhotos) &&
        row.tracking.progressPhotos.length > 0;
      const [client_avatar, coach_avatar, unpackedPhotos] = await Promise.all([
        row.client_avatar ? unpackMedia(row.client_avatar) : Promise.resolve(null),
        row.coach_avatar ? unpackMedia(row.coach_avatar) : Promise.resolve(null),
        hasSharedPhotos ? unpackMedia(row.tracking.progressPhotos) : Promise.resolve(null),
      ]);
      const tracking =
        hasSharedPhotos && unpackedPhotos
          ? { ...row.tracking, progressPhotos: unpackedPhotos }
          : row.tracking;
      return { ...row, tracking, client_avatar, coach_avatar };
    })
  );
}
export type RemoteMessage = { id: string; client_id: string; coach_id: string; sender_id: string; body: string; created_at: string };
export async function listMessages(userId: string, role: 'client' | 'coach'): Promise<RemoteMessage[]> {
  const { data, error } = await backend().from('calothrix_messages').select('*').eq(`${role}_id`, userId).order('created_at', { ascending: false }).limit(500);
  if (error) throw error;
  return (data ?? []).reverse();
}
export async function sendMessage(clientId: string, coachId: string, body: string) {
  const { error } = await backend().from('calothrix_messages').insert({ client_id: clientId, coach_id: coachId, body: body.trim() });
  if (error) throw error;
}
export function useRemoteListStatus<T>(identity: string | null, loader: () => Promise<T[]>, version = 0): { items: T[]; loaded: boolean } {
  const [rows, setRows] = useState<{ identity: string; items: T[] }>();
  useEffect(() => {
    if (!identity) return;
    let stopped = false;
    let running = false;
    const refresh = async () => {
      if (running) return;
      running = true;
      try { const items = await loader(); if (!stopped) setRows({ identity, items }); }
      catch { /* Keep the last successful response during a transient outage. */ }
      finally { running = false; }
    };
    void refresh();
    const id = window.setInterval(refresh, 8000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    const onOnline = () => void refresh();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      stopped = true;
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [identity, version]);
  const loaded = Boolean(identity && rows?.identity === identity);
  return { items: loaded ? rows?.items ?? [] : [], loaded };
}
export function useRemoteList<T>(identity: string | null, loader: () => Promise<T[]>, version = 0) {
  return useRemoteListStatus(identity, loader, version).items;
}
