import { Capacitor } from '@capacitor/core';

const DEFAULT_NATIVE_API_BASE_URL = 'https://calothrix-v1.onrender.com';

const nativeApiBaseUrl = (
  import.meta.env?.VITE_API_BASE_URL?.trim() || DEFAULT_NATIVE_API_BASE_URL
).replace(/\/+$/, '');

export function isNativeApiMissing(): boolean {
  return Capacitor.isNativePlatform() && !nativeApiBaseUrl;
}

export function apiUrl(path: string): string {
  return nativeApiBaseUrl && Capacitor.isNativePlatform() && path.startsWith('/api/')
    ? `${nativeApiBaseUrl}${path}`
    : path;
}

export const NATIVE_OAUTH_REDIRECT_URL = 'com.calothrix.app://auth/callback';

export function publicAppOrigin(): string {
  if (nativeApiBaseUrl && Capacitor.isNativePlatform()) {
    return nativeApiBaseUrl;
  }
  return typeof window !== 'undefined' ? window.location.origin : '';
}

export function oauthRedirectUrl(): string {
  if (Capacitor.isNativePlatform()) {
    return NATIVE_OAUTH_REDIRECT_URL;
  }
  return publicAppOrigin();
}

