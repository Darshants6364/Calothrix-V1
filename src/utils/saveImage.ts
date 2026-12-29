import { Capacitor } from '@capacitor/core';
import { copyTextToClipboard } from './clipboard';

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/iPad|iPhone|iPod/i.test(ua)) return true;
  // iPadOS 13+ reports Macintosh with touch points
  return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

export function isAndroidDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android/i.test(navigator.userAgent || '');
}

export function isNativeMobileWebView(): boolean {
  return Capacitor.isNativePlatform();
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to read image data'));
      }
    };
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read image data'));
    reader.readAsDataURL(blob);
  });
}

export function triggerBlobDownload(blob: Blob, filename: string): boolean {
  // Native Android/iOS WebViews ignore or fail on `blob:` <a download> links.
  if (Capacitor.isNativePlatform()) {
    return false;
  }
  try {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    // Keep the object URL alive long enough for mobile download managers
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return true;
  } catch {
    return false;
  }
}

export function canShareImageFile(file: File): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return false;
  }
  try {
    if (typeof navigator.canShare === 'function') {
      return navigator.canShare({ files: [file] });
    }
    return false;
  } catch {
    return false;
  }
}

export type SaveImageResult = 'shared' | 'downloaded' | 'preview' | 'cancelled' | 'error';

/**
 * Saves a PNG/image Blob to the user's device gallery.
 * - On iOS (iPhone/iPad) and native Android/iOS Capacitor WebViews: uses the native
 *   Share Sheet with the image file so users can save directly to Photos / Gallery,
 *   or falls back to an in-app long-press preview instead of broken `blob:` downloads.
 * - On Desktop & mobile web browsers: triggers a DOM-attached Blob download.
 */
export async function saveImageToGallery(
  blob: Blob,
  filename: string,
  title: string
): Promise<SaveImageResult> {
  const file = new File([blob], filename, { type: blob.type || 'image/png' });

  if (isIosDevice() || Capacitor.isNativePlatform()) {
    if (canShareImageFile(file)) {
      try {
        await navigator.share({
          files: [file],
          title,
        });
        return 'shared';
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return 'cancelled';
        }
        // Fall through to long-press preview
      }
    }
    return 'preview';
  }

  // Android web browser & Desktop: DOM-attached object URL download
  const ok = triggerBlobDownload(blob, filename);
  if (ok) {
    return 'downloaded';
  }

  // Last-resort fallback: share sheet or long-press preview
  if (canShareImageFile(file)) {
    try {
      await navigator.share({ files: [file], title });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  return 'preview';
}

export type ExportTextResult = 'shared' | 'downloaded' | 'copied' | 'cancelled' | 'error';

/**
 * Exports CSV/JSON text across Desktop, Mobile Browsers, and Native Android/iOS WebViews.
 * Native WebViews cannot save `blob:` URLs via `<a download>`, so we use the native
 * Share Sheet (file first, then plain text) and fall back cleanly to clipboard copy.
 */
export async function exportTextData(params: {
  content: string;
  filename: string;
  mimeType: string;
  title: string;
}): Promise<ExportTextResult> {
  const { content, filename, mimeType, title } = params;
  const blob = new Blob([content], { type: mimeType });

  if (isIosDevice() || Capacitor.isNativePlatform()) {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      const file = new File([blob], filename, { type: mimeType.split(';')[0] || 'text/plain' });
      try {
        if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], title });
          return 'shared';
        }
        await navigator.share({ title, text: content });
        return 'shared';
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return 'cancelled';
        }
      }
    }
    return (await copyTextToClipboard(content)) ? 'copied' : 'error';
  }

  if (triggerBlobDownload(blob, filename)) {
    return 'downloaded';
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text: content });
      return 'shared';
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  return (await copyTextToClipboard(content)) ? 'copied' : 'error';
}
