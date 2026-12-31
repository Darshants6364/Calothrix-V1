import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, X } from 'lucide-react';
import { useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import { isAllowedImageFile } from '../utils/recipeMedia';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

async function compressWeightPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Empty image data'));
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function formatDisplayDate(iso: string): string {
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  const day = parseInt(parts[2], 10);
  const monthIdx = parseInt(parts[1], 10) - 1;
  if (!day || monthIdx < 0 || monthIdx > 11) return iso;
  return `${day} ${MONTHS_SHORT[monthIdx]} ${parts[0]}`;
}

export function LogWeightPage() {
  const {
    todayISO,
    latestWeight,
    userProfile,
    addWeightEntry,
    logWeightReturnPage,
    navigateTo,
    showToast,
  } = useCalothrix();

  const initialUnit: 'kg' | 'lb' = userProfile.units === 'imperial' ? 'lb' : 'kg';
  const [unit, setUnit] = useState<'kg' | 'lb'>(initialUnit);
  const [weightStr, setWeightStr] = useState<string>(() =>
    latestWeight === null
      ? ''
      : initialUnit === 'lb'
      ? (latestWeight * 2.20462).toFixed(1)
      : latestWeight.toFixed(1)
  );
  const [dateInput, setDateInput] = useState<string>(todayISO);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [photoName, setPhotoName] = useState<string>('');
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const weightInputRef = useRef<HTMLInputElement | null>(null);

  const formattedDate = useMemo(() => formatDisplayDate(dateInput), [dateInput]);

  const handleCancel = useCallback(() => {
    navigateTo(logWeightReturnPage === 'log-weight' ? 'progress' : logWeightReturnPage);
  }, [logWeightReturnPage, navigateTo]);

  const handleSave = useCallback(() => {
    const rawVal = parseFloat(weightStr || '0');
    if (Number.isNaN(rawVal) || rawVal <= 0) {
      showToast('Enter a valid weight');
      return;
    }
    const kgValue = unit === 'lb' ? rawVal / 2.20462 : rawVal;
    if (kgValue < 20 || kgValue > 350) {
      showToast(
        unit === 'lb'
          ? 'Weight must be between 44 and 770 lb'
          : 'Weight must be between 20 and 350 kg'
      );
      return;
    }
    const resolvedDate = dateInput || todayISO;
    if (resolvedDate > todayISO) {
      showToast('Please select today or an earlier date');
      return;
    }
    addWeightEntry(Number(kgValue.toFixed(1)), resolvedDate, photoDataUrl);
    const targetPage = logWeightReturnPage === 'log-weight' ? 'progress' : logWeightReturnPage;
    navigateTo(targetPage);
  }, [
    addWeightEntry,
    dateInput,
    logWeightReturnPage,
    navigateTo,
    photoDataUrl,
    showToast,
    todayISO,
    unit,
    weightStr,
  ]);

  const handleWeightChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = e.target.value.replace(/[^0-9.]/g, '');
    const firstDot = cleaned.indexOf('.');
    const normalized =
      firstDot === -1
        ? cleaned
        : `${cleaned.slice(0, firstDot + 1)}${cleaned.slice(firstDot + 1).replace(/\./g, '')}`;
    if (normalized.length <= 6) {
      setWeightStr(normalized);
    }
  };

  useAndroidBackHandler(
    true,
    () => {
      handleCancel();
      return true;
    },
    0
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCancel]);

  const handleToggleUnit = () => {
    const val = parseFloat(weightStr || '0');
    if (unit === 'kg') {
      setUnit('lb');
      if (val > 0) setWeightStr((val * 2.20462).toFixed(1));
    } else {
      setUnit('kg');
      if (val > 0) setWeightStr((val / 2.20462).toFixed(1));
    }
  };

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isAllowedImageFile(file)) {
      showToast('Please choose an image file');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('Photo must be 10 MB or less');
      return;
    }
    try {
      const compressed = await compressWeightPhoto(file);
      setPhotoDataUrl(compressed);
      setPhotoName(file.name);
    } catch {
      showToast('Could not read photo');
    }
  };

  const handleRemovePhoto = () => {
    if (photoInputRef.current) {
      photoInputRef.current.value = '';
    }
    setPhotoDataUrl(undefined);
    setPhotoName('');
  };

  return (
    <div className="min-h-[100dvh] overflow-x-clip pb-[max(1.5rem,env(safe-area-inset-bottom))] bg-surface-page text-on-surface flex flex-col max-w-md mx-auto lg:my-6 lg:min-h-[680px] lg:rounded-3xl lg:border lg:border-outline-variant lg:overflow-hidden lg:shadow-sm">
      {/* Top Header + Form */}
      <div>
        <header className="sticky top-0 z-20 bg-surface px-4 sm:px-5 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-outline-variant">
          <button
            type="button"
            onClick={handleCancel}
            aria-label="Cancel and go back"
            className="justify-self-start inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_1px_3px_rgba(20,22,25,0.06)] hover:bg-surface-container-low active:scale-95 transition-all"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
          <h1 className="justify-self-center font-title text-lg font-semibold text-on-surface">Add Weight</h1>
          <button
            type="button"
            onClick={handleSave}
            aria-label="Save weight entry"
            className="justify-self-end inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_1px_3px_rgba(20,22,25,0.06)] hover:bg-surface-container-low active:scale-95 transition-all"
          >
            <Check className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        {/* Form Rows */}
        <section
          aria-label="Weight entry details"
          className="bg-surface divide-y divide-outline-variant border-b border-outline-variant"
        >
          {/* Weight Row */}
          <div
            onClick={() => weightInputRef.current?.focus()}
            className="px-4 sm:px-5 py-4 flex items-center justify-between gap-4 cursor-text"
          >
            <label htmlFor="log-weight-input" className="font-title text-[15px] font-medium text-on-surface cursor-text">
              Weight
            </label>
            <div className="flex items-center gap-1.5">
              <input
                ref={weightInputRef}
                id="log-weight-input"
                type="text"
                inputMode="decimal"
                value={weightStr}
                onChange={handleWeightChange}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSave();
                  }
                }}
                placeholder="0.0"
                aria-label="Weight value"
                className="w-24 text-right bg-transparent border-0 p-0 font-body text-[17px] leading-none font-medium text-on-surface tabular-nums focus:outline-none focus:ring-0"
              />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleUnit();
                }}
                aria-label="Toggle weight unit"
                className="min-h-[44px] px-2 -mr-2 rounded-lg inline-flex items-center justify-center font-body text-[17px] leading-none font-medium text-brand-blue hover:underline"
              >
                {unit}
              </button>
            </div>
          </div>

          {/* Date Row */}
          <div className="px-4 sm:px-5 py-4 flex items-center justify-between gap-4">
            <label htmlFor="log-weight-date" className="font-title text-[15px] font-medium text-on-surface">
              Date
            </label>
            <div className="relative min-h-[44px] px-2 -mr-2 rounded-lg inline-flex items-center">
              <span className="font-body text-[17px] leading-none font-medium text-brand-blue">
                {formattedDate}
              </span>
              <input
                id="log-weight-date"
                type="date"
                max={todayISO}
                value={dateInput}
                onClick={(e) => {
                  try {
                    e.currentTarget.showPicker?.();
                  } catch {
                    // Ignore browsers that forbid programmatic showPicker
                  }
                }}
                onChange={(e) => {
                  if (e.target.value) setDateInput(e.target.value);
                }}
                aria-label="Select date"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
          </div>

          {/* Progress Photo Row */}
          <div className="px-4 sm:px-5 py-4 flex items-center justify-between gap-4">
            <label
              htmlFor="log-weight-photo"
              className="font-title text-[15px] font-medium text-on-surface cursor-pointer"
            >
              Progress Photo
            </label>
            <label
              htmlFor="log-weight-photo"
              className="min-h-[44px] inline-flex items-center gap-1.5 font-body text-[15px] font-medium text-brand-blue cursor-pointer hover:underline"
            >
              <Camera className="w-[18px] h-[18px]" aria-hidden="true" />
              <span>{photoDataUrl ? 'Change photo' : 'Add photo'}</span>
            </label>
            <input
              ref={photoInputRef}
              id="log-weight-photo"
              type="file"
              accept="image/*"
              onChange={handlePhotoChange}
              className="hidden"
            />
          </div>
        </section>

        {/* Selected Photo Preview */}
        {photoDataUrl && (
          <div className="px-5 pt-4">
            <div className="rounded-[20px] bg-surface border border-outline-variant p-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={photoDataUrl}
                  alt="Selected progress photo"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="w-12 h-14 rounded-lg object-cover bg-surface-container shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-title text-[15px] font-semibold text-on-surface truncate">
                    {photoName || 'Progress photo attached'}
                  </p>
                  <p className="font-label text-xs font-medium text-on-surface-variant">
                    Ready to save with weight
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRemovePhoto}
                aria-label="Remove photo"
                className="w-11 h-11 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface-variant hover:text-on-surface shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
