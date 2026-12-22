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
 * - On iOS (iPhone/iPad): uses the native Share Sheet with the image file so
 *   "Save Image" writes directly into Photos. Falls back to a long-press preview.
 * - On Android & Desktop: triggers a DOM-attached Blob download (which Android
 *   indexes straight into the Gallery / Downloads folder).
 */
export async function saveImageToGallery(
  blob: Blob,
  filename: string,
  title: string
): Promise<SaveImageResult> {
  const file = new File([blob], filename, { type: blob.type || 'image/png' });

  // iOS Safari/Chrome cannot save <a download> directly to the Photos library.
  // Calling navigator.share synchronously before any awaits preserves user gesture.
  if (isIosDevice()) {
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

  // Android & Desktop: DOM-attached object URL download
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
