import type { MouseEvent } from 'react';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';

export function isSafeHttpUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function openExternalUrlOnNative(
  event: MouseEvent<HTMLAnchorElement>,
  url: string | null | undefined
): void {
  if (!isSafeHttpUrl(url)) {
    event.preventDefault();
    return;
  }
  if (Capacitor.isNativePlatform()) {
    event.preventDefault();
    void Browser.open({ url, toolbarColor: '#FFFFFF' }).catch(() => {});
  }
}
