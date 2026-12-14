import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, Delete, X } from 'lucide-react';
import { useCalothrix } from '../context/CalothrixContext';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const KEYPAD_KEYS: Array<{
  key: string;
  label?: string;
  sub?: string;
  type: 'digit' | 'decimal' | 'back';
}> = [
  { key: '1', label: '1', type: 'digit' },
  { key: '2', label: '2', sub: 'ABC', type: 'digit' },
  { key: '3', label: '3', sub: 'DEF', type: 'digit' },
  { key: '4', label: '4', sub: 'GHI', type: 'digit' },
  { key: '5', label: '5', sub: 'JKL', type: 'digit' },
  { key: '6', label: '6', sub: 'MNO', type: 'digit' },
  { key: '7', label: '7', sub: 'PQRS', type: 'digit' },
  { key: '8', label: '8', sub: 'TUV', type: 'digit' },
  { key: '9', label: '9', sub: 'WXYZ', type: 'digit' },
  { key: '.', label: '.', type: 'decimal' },
  { key: '0', label: '0', type: 'digit' },
  { key: 'back', type: 'back' },
];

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
    initialUnit === 'lb'
      ? (latestWeight * 2.20462).toFixed(1)
      : latestWeight.toFixed(1)
  );
  const [isInitial, setIsInitial] = useState(true);
  const [dateInput, setDateInput] = useState<string>(todayISO);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [photoName, setPhotoName] = useState<string>('');
  const photoInputRef = useRef<HTMLInputElement | null>(null);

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
      showToast('Weight must be between 20 and 350 kg');
      return;
    }
    addWeightEntry(Number(kgValue.toFixed(1)), dateInput || todayISO, photoDataUrl);
    const targetPage = logWeightReturnPage === 'log-weight' ? 'progress' : logWeightReturnPage;
    if (targetPage === 'progress') {
      navigateTo('progress', { progressTab: 'weight' });
    } else {
      navigateTo(targetPage);
    }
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

  const handleKeyPress = useCallback(
    (key: string) => {
      if (key === 'back') {
        if (isInitial) {
          setWeightStr('');
          setIsInitial(false);
        } else {
          setWeightStr((prev) => prev.slice(0, -1));
        }
        return;
      }

      if (isInitial) {
        setWeightStr(key === '.' ? '0.' : key);
        setIsInitial(false);
        return;
      }

      if (key === '.') {
        setWeightStr((prev) => {
          if (prev.includes('.')) return prev;
          return `${prev || '0'}.`;
        });
        return;
      }

      setWeightStr((prev) => {
        if (prev === '0') return key;
        if (prev.length >= 6) return prev;
        return `${prev}${key}`;
      });
    },
    [isInitial]
  );

  // Physical keyboard support for desktop entry
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.tagName === 'INPUT' && (target as HTMLInputElement).type === 'date') {
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        handleKeyPress(e.key);
      } else if (e.key === '.') {
        e.preventDefault();
        handleKeyPress('.');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleKeyPress('back');
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleSave();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleCancel, handleKeyPress, handleSave]);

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
    if (!file) return;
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
    <div className="min-h-screen bg-surface-page text-on-surface flex flex-col justify-between max-w-md mx-auto lg:my-6 lg:min-h-[820px] lg:rounded-3xl lg:border lg:border-outline-variant lg:overflow-hidden lg:shadow-sm">
      {/* Top Header + Form */}
      <div>
        <header className="bg-surface px-5 py-3.5 flex items-center justify-between border-b border-outline-variant">
          <button
            type="button"
            onClick={handleCancel}
            aria-label="Cancel and go back"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_1px_3px_rgba(20,22,25,0.06)] hover:bg-surface-container-low active:scale-95 transition-all"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
          <h1 className="font-title text-lg font-semibold text-on-surface">Add Weight</h1>
          <button
            type="button"
            onClick={handleSave}
            aria-label="Save weight entry"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_1px_3px_rgba(20,22,25,0.06)] hover:bg-surface-container-low active:scale-95 transition-all"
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
          <div className="px-5 py-4 flex items-center justify-between gap-4">
            <span className="font-title text-[15px] font-medium text-on-surface">Weight</span>
            <div className="flex items-center gap-1.5">
              <div className="flex items-center">
                <span
                  className={`font-body text-[17px] leading-none tabular-nums ${
                    isInitial ? 'text-on-surface-variant' : 'text-on-surface font-medium'
                  }`}
                >
                  {weightStr || '0'}
                </span>
                <span
                  aria-hidden="true"
                  className="animate-pulse inline-block w-0.5 h-5 bg-brand-blue ml-0.5 rounded-full"
                />
              </div>
              <button
                type="button"
                onClick={handleToggleUnit}
                aria-label="Toggle weight unit"
                className="font-body text-[17px] leading-none font-medium text-brand-blue hover:underline"
              >
                {unit}
              </button>
            </div>
          </div>

          {/* Date Row */}
          <div className="px-5 py-4 flex items-center justify-between gap-4">
            <label htmlFor="log-weight-date" className="font-title text-[15px] font-medium text-on-surface">
              Date
            </label>
            <div className="relative">
              <span className="font-body text-[17px] leading-none font-medium text-brand-blue">
                {formattedDate}
              </span>
              <input
                id="log-weight-date"
                type="date"
                max={todayISO}
                value={dateInput}
                onChange={(e) => {
                  if (e.target.value) setDateInput(e.target.value);
                }}
                aria-label="Select date"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>
          </div>

          {/* Progress Photo Row */}
          <div className="px-5 py-4 flex items-center justify-between gap-4">
            <label
              htmlFor="log-weight-photo"
              className="font-title text-[15px] font-medium text-on-surface cursor-pointer"
            >
              Progress Photo
            </label>
            <label
              htmlFor="log-weight-photo"
              className="inline-flex items-center gap-1.5 font-body text-[15px] font-medium text-brand-blue cursor-pointer hover:underline"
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
                className="w-8 h-8 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface-variant hover:text-on-surface shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Numeric Keypad */}
      <section
        aria-label="Numeric keypad"
        className="bg-surface-container rounded-t-[28px] border-t border-outline-variant px-2 pt-2.5 pb-6"
      >
        <div className="grid grid-cols-3 gap-1.5">
          {KEYPAD_KEYS.map((item) => {
            if (item.type === 'decimal') {
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleKeyPress('.')}
                  aria-label="Decimal point"
                  className="h-[52px] rounded-lg text-on-surface flex items-center justify-center active:bg-surface-container-high transition-colors"
                >
                  <span className="font-body text-[24px] leading-none font-semibold">.</span>
                </button>
              );
            }
            if (item.type === 'back') {
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleKeyPress('back')}
                  aria-label="Backspace"
                  className="h-[52px] rounded-lg text-on-surface flex items-center justify-center active:bg-surface-container-high transition-colors"
                >
                  <Delete className="w-[22px] h-[22px]" aria-hidden="true" />
                </button>
              );
            }
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleKeyPress(item.key)}
                className="h-[52px] rounded-lg bg-surface text-on-surface shadow-[0_1px_0_rgba(20,22,25,0.14)] flex flex-col items-center justify-center active:bg-surface-container-low transition-colors"
              >
                <span className="font-body text-[22px] leading-tight font-normal">{item.label}</span>
                {item.sub && (
                  <span className="font-label text-[10px] leading-[12px] tracking-[0.8px] font-semibold text-on-surface">
                    {item.sub}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
