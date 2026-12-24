import { Capacitor } from '@capacitor/core';

const nativeApiBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim().replace(/\/+$/, '');

export function apiUrl(path: string): string {
  return nativeApiBaseUrl && Capacitor.isNativePlatform() && path.startsWith('/api/')
    ? `${nativeApiBaseUrl}${path}`
    : path;
}
