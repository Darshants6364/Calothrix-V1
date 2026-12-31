import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  QrCode,
  Trash2,
} from 'lucide-react';
import { useAndroidBackHandler, useCalothrix } from '../../context/CalothrixContext';
import type { MealComponentItem, MealSlot, SavedMeal } from '../../types/calothrix';
import { MealNutritionSummary } from './MealNutritionSummary';
import { isAllowedImageFile } from '../../utils/recipeMedia';

const SLOT_CHOICES: Array<{ slot: MealSlot; label: string }> = [
  { slot: 'breakfast', label: 'Breakfast' },
  { slot: 'lunch', label: 'Lunch' },
  { slot: 'dinner', label: 'Dinner' },
  { slot: 'snack', label: 'Snacks' },
];

export interface CreateMealDraft {
  name: string;
  slot: MealSlot;
  alsoLogToday: boolean;
  photoDataUrl?: string;
  directionsOpen: boolean;
  directions: string;
  items: MealComponentItem[];
}

export function createInitialMealDraft(initialSlot: MealSlot | null): CreateMealDraft {
  return {
    name: '',
    slot: initialSlot ?? 'breakfast',
    alsoLogToday: Boolean(initialSlot),
    photoDataUrl: undefined,
    directionsOpen: false,
    directions: '',
    items: [],
  };
}

interface CreateMealViewProps {
  draft: CreateMealDraft;
  onDraftChange: React.Dispatch<React.SetStateAction<CreateMealDraft>>;
  onOpenFoodPicker: (mode: 'default' | 'barcode') => void;
  onBack: () => void;
  onSaved: (meal: Omit<SavedMeal, 'id'>, alsoLogToSlot?: MealSlot) => void;
}

export function CreateMealView({
  draft,
  onDraftChange,
  onOpenFoodPicker,
  onBack,
  onSaved,
}: CreateMealViewProps) {
  const { showToast } = useCalothrix();
  const [slotMenuOpen, setSlotMenuOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const slotMenuRef = useRef<HTMLDivElement>(null);

  useAndroidBackHandler(
    true,
    () => {
      if (slotMenuOpen) {
        setSlotMenuOpen(false);
      } else {
        onBack();
      }
      return true;
    },
    slotMenuOpen ? 10 : 0
  );

  useEffect(() => {
    if (!slotMenuOpen) return;
    const onOutside = (e: PointerEvent) => {
      if (slotMenuRef.current && !slotMenuRef.current.contains(e.target as Node)) {
        setSlotMenuOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSlotMenuOpen(false);
    };
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [slotMenuOpen]);

  const { name, slot, alsoLogToday, photoDataUrl, directionsOpen, directions, items } = draft;

  const totals = useMemo(() => {
    return items.reduce(
      (acc, it) => ({
        kcal: acc.kcal + it.kcal,
        protein: acc.protein + it.protein,
        carbs: acc.carbs + it.carbs,
        fat: acc.fat + it.fat,
        fibre: acc.fibre + it.fibre,
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }
    );
  }, [items]);

  const activeSlotLabel = SLOT_CHOICES.find((s) => s.slot === slot)?.label ?? 'Breakfast';
  const canSave = items.length > 0 && name.trim().length > 0;

  const handlePhotoPick = (e: React.ChangeEvent<HTMLInputElement>) => {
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
    const reader = new FileReader();
    reader.onerror = () => showToast('Could not load selected photo');
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        showToast('Could not load selected photo');
        return;
      }
      const img = new Image();
      img.onerror = () => onDraftChange((prev) => ({ ...prev, photoDataUrl: dataUrl }));
      img.onload = () => {
        const maxDim = 960;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          onDraftChange((prev) => ({ ...prev, photoDataUrl: dataUrl }));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        onDraftChange((prev) => ({
          ...prev,
          photoDataUrl: canvas.toDataURL('image/jpeg', 0.82),
        }));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleSave = () => {
    const cleanName = name.trim() || (items[0] ? `${items[0].name} meal` : '');
    if (!cleanName) {
      showToast('Name your meal first');
      nameInputRef.current?.focus();
      return;
    }
    if (items.length === 0) {
      showToast('Add at least one food item');
      onOpenFoodPicker('default');
      return;
    }

    onSaved(
      {
        slot,
        name: cleanName,
        kcal: totals.kcal,
        protein: totals.protein,
        carbs: totals.carbs,
        fat: totals.fat,
        fibre: totals.fibre,
        servings: 1,
        directions: directions.trim() || undefined,
        photoDataUrl,
        items,
      },
      alsoLogToday ? slot : undefined
    );
  };

  return (
    <div className="flex flex-col flex-1 bg-surface lg:rounded-3xl text-on-surface relative overflow-x-clip">
      {/* Top Hero Header */}
      <div className="relative bg-primary text-on-primary lg:rounded-t-3xl overflow-hidden shrink-0">
        {photoDataUrl ? (
          <>
            <img
              src={photoDataUrl}
              alt="Meal preview"
              onError={() => onDraftChange((prev) => ({ ...prev, photoDataUrl: undefined }))}
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-black/65 via-black/45 to-black/75" />
          </>
        ) : (
          <svg
            aria-hidden="true"
            viewBox="0 0 400 180"
            className="absolute inset-0 w-full h-full opacity-[0.12] text-white pointer-events-none"
            preserveAspectRatio="xMidYMid slice"
          >
            <g fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="64" cy="48" r="24" />
              <circle cx="64" cy="48" r="10" />
              <rect x="130" y="16" width="44" height="58" rx="8" />
              <rect x="220" y="24" width="52" height="52" rx="10" />
              <circle cx="336" cy="54" r="22" />
              <path d="M24 128 h96 M50 112 v32 M288 104 v54 M340 100 a28 28 0 1 0 0.1 0 z" />
              <circle cx="195" cy="134" r="28" />
            </g>
          </svg>
        )}

        <header className="relative z-10 px-4 sm:px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to My meals"
            className="w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-sm flex items-center justify-center text-white active:scale-95 transition-all shrink-0"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <h1 className="font-title text-lg font-semibold text-white">
            Create a Meal
          </h1>

          <button
            type="button"
            onClick={handleSave}
            className={`min-h-[44px] px-3 rounded-full font-label text-sm font-semibold transition-colors ${
              canSave ? 'text-white hover:bg-white/15' : 'text-white/65 hover:text-white'
            }`}
          >
            Save
          </button>
        </header>

        <div className="relative z-10 pt-3 pb-11 flex flex-col items-center justify-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoPick}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-col items-center gap-1.5 group"
          >
            <span className="w-12 h-12 rounded-2xl bg-white/95 text-primary flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <Camera className="w-5 h-5" aria-hidden="true" />
            </span>
            <span className="font-label text-xs font-semibold text-white">
              {photoDataUrl ? 'Change Photo' : 'Add Photo'}
            </span>
          </button>
          {photoDataUrl && (
            <button
              type="button"
              onClick={() => onDraftChange((prev) => ({ ...prev, photoDataUrl: undefined }))}
              className="min-h-[44px] px-3 inline-flex items-center font-label text-xs text-white/85 hover:text-white underline"
            >
              Remove photo
            </button>
          )}
        </div>
      </div>

      {/* Overlapping Quick-Action Banner */}
      <div className="-mt-6 px-4 sm:px-5 relative z-20 shrink-0">
        <button
          type="button"
          onClick={() => onOpenFoodPicker('barcode')}
          className="w-full rounded-2xl bg-secondary text-white px-4 py-3 shadow-md border border-white/10 flex items-center justify-between gap-3 hover:bg-primary active:scale-[0.99] transition-all"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-white/15 text-white flex items-center justify-center shrink-0">
              <QrCode className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="font-label text-sm font-semibold truncate">
              Log it faster with <span className="text-white underline decoration-white/40 underline-offset-2">Barcode Scan</span>
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-white/75 shrink-0" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable Page Form Body */}
      <main className="flex-1 flex flex-col pt-2 pb-6">
        {/* Name Your Meal */}
        <div className="px-5 py-3.5 border-b border-outline-variant bg-surface">
          <input
            ref={nameInputRef}
            type="text"
            value={name}
            onChange={(e) => onDraftChange((prev) => ({ ...prev, name: e.target.value }))}
            aria-label="Name Your Meal"
            placeholder="Name Your Meal"
            className="w-full bg-transparent border-0 p-0 font-body text-base text-on-surface placeholder:text-on-surface-variant focus:outline-none"
          />
        </div>

        {/* Default Meal Slot Row */}
        <div
          ref={slotMenuRef}
          className="relative px-5 py-3.5 border-b border-outline-variant bg-surface flex items-center justify-between gap-2"
        >
          <span className="font-title text-[15px] font-medium text-on-surface">
            Default Meal
          </span>
          <button
            type="button"
            onClick={() => setSlotMenuOpen((prev) => !prev)}
            className="inline-flex items-center gap-1 font-label text-sm font-semibold text-primary hover:opacity-80 min-h-[44px] px-2 -mr-2 rounded-lg"
          >
            <span>{activeSlotLabel}</span>
            <ChevronDown
              className={`w-4 h-4 transition-transform ${slotMenuOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>

          {slotMenuOpen && (
            <div
              role="listbox"
              aria-label="Default meal slot"
              className="absolute right-4 sm:right-5 top-full mt-1 w-[min(11rem,calc(100vw-2rem))] rounded-2xl bg-surface border border-outline-variant p-1 shadow-lg flex flex-col gap-0.5 z-30"
            >
              {SLOT_CHOICES.map((opt) => {
                const isSelected = opt.slot === slot;
                return (
                  <button
                    key={opt.slot}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onDraftChange((prev) => ({ ...prev, slot: opt.slot }));
                      setSlotMenuOpen(false);
                    }}
                    className={`min-h-[44px] rounded-xl px-3 py-2 flex items-center justify-between text-left ${
                      isSelected ? 'bg-surface-container-low' : 'hover:bg-surface-container-low'
                    }`}
                  >
                    <span className="font-label text-sm font-semibold text-on-surface">
                      {opt.label}
                    </span>
                    {isSelected && <Check className="w-4 h-4 text-on-surface" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Log to today toggle row */}
        <button
          type="button"
          onClick={() => onDraftChange((prev) => ({ ...prev, alsoLogToday: !prev.alsoLogToday }))}
          aria-pressed={alsoLogToday}
          className="px-5 py-3.5 border-b border-outline-variant bg-surface flex items-center justify-between gap-2 text-left hover:bg-surface-container-low/50 transition-colors"
        >
          <span className="font-title text-[15px] font-medium text-on-surface">
            Also log to {activeSlotLabel} today
          </span>
          <span
            className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
              alsoLogToday
                ? 'bg-primary border-primary text-on-primary'
                : 'border-outline-variant bg-surface'
            }`}
          >
            {alsoLogToday && <Check className="w-3.5 h-3.5" strokeWidth={3} />}
          </span>
        </button>

        {/* Calorie Donut + Macros + Expandable Nutrition Info */}
        <MealNutritionSummary
          kcal={totals.kcal}
          carbs={totals.carbs}
          fat={totals.fat}
          protein={totals.protein}
          fibre={totals.fibre}
        />

        {/* Meal Items Section */}
        <section aria-label="Meal Items" className="bg-surface">
          <div className="px-5 pt-5 pb-2.5 border-b border-outline-variant flex items-center justify-between">
            <h2 className="font-headline text-lg font-bold text-on-surface">
              Meal Items
            </h2>
            {items.length > 0 && (
              <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                {items.length} {items.length === 1 ? 'item' : 'items'}
              </span>
            )}
          </div>

          {items.length > 0 && (
            <div className="divide-y divide-outline-variant border-b border-outline-variant">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="px-5 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-title text-[15px] font-semibold text-on-surface truncate">
                      {item.name}
                    </p>
                    <p className="font-label text-xs text-on-surface-variant tabular-nums">
                      {item.serving} · {item.protein}g P · {item.carbs}g C · {item.fat}g F
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-sm font-semibold text-on-surface tabular-nums">
                      {item.kcal}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onDraftChange((prev) => ({
                          ...prev,
                          items: prev.items.filter((p) => p.id !== item.id),
                        }))
                      }
                      aria-label={`Remove ${item.name}`}
                      className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant hover:text-brand-coral hover:bg-surface-container-low"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => onOpenFoodPicker('default')}
            className="w-full px-5 py-4 border-b border-outline-variant text-left font-title text-[15px] font-semibold text-primary hover:bg-surface-container-low transition-colors"
          >
            Add items to this meal
          </button>
        </section>

        {/* Directions Section */}
        <section aria-label="Directions" className="bg-surface">
          <div className="px-5 pt-5 pb-2.5 border-b border-outline-variant flex items-center justify-between">
            <h2 className="font-headline text-lg font-bold text-on-surface">
              Directions
            </h2>
            <button
              type="button"
              onClick={() =>
                onDraftChange((prev) => ({ ...prev, directionsOpen: !prev.directionsOpen }))
              }
              className="min-h-[44px] px-2 -mr-2 font-label text-sm font-semibold text-primary hover:underline"
            >
              {directionsOpen ? 'Done' : directions.trim() ? 'Edit' : 'Add'}
            </button>
          </div>

          {directionsOpen ? (
            <div className="px-5 py-3.5 border-b border-outline-variant">
              <textarea
                rows={3}
                value={directions}
                onChange={(e) =>
                  onDraftChange((prev) => ({ ...prev, directions: e.target.value }))
                }
                autoFocus
                placeholder="Write preparation or assembly steps for this meal…"
                className="w-full rounded-xl bg-surface-container-low border border-outline-variant p-3 font-body text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary resize-none"
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onDraftChange((prev) => ({ ...prev, directionsOpen: true }))}
              className="w-full px-5 py-4 border-b border-outline-variant text-left font-body text-[15px] text-primary hover:bg-surface-container-low transition-colors"
            >
              {directions.trim() ? (
                <span className="text-on-surface">{directions}</span>
              ) : (
                <span className="font-semibold">Add instructions for making this meal</span>
              )}
            </button>
          )}
        </section>
      </main>

      {/* Sticky Bottom Full-Width Action Bar */}
      <div className="sticky bottom-0 z-20 bg-surface border-t border-outline-variant px-4 sm:px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:rounded-b-3xl">
        {items.length === 0 ? (
          <button
            type="button"
            onClick={() => onOpenFoodPicker('default')}
            className="w-full min-h-[48px] rounded-full bg-primary text-on-primary font-label text-[15px] font-semibold hover:bg-secondary active:scale-[0.99] transition-all"
          >
            Add Food
          </button>
        ) : (
          <button
            type="button"
            onClick={handleSave}
            className="w-full min-h-[48px] rounded-full bg-primary text-on-primary font-label text-[15px] font-semibold hover:bg-secondary active:scale-[0.99] transition-all"
          >
            Save Meal
          </button>
        )}
      </div>
    </div>
  );
}
