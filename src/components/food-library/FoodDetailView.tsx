import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, ChevronDown, ChevronRight, ExternalLink, Minus, Play, Plus, X } from 'lucide-react';
import { useAndroidBackHandler, useCalothrix } from '../../context/CalothrixContext';
import type { MealSlot } from '../../types/calothrix';
import { normalizeExternalHttpUrl } from '../../utils/recipeMedia';
import { openExternalUrlOnNative } from '../../utils/openExternalUrl';

export interface FoodDetailItem {
  id: string;
  name: string;
  serving: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  verified: boolean;
  brand: string;
  imageUrl?: string;
  ingredientsSummary?: string;
  prepSteps?: string[];
  youtubeUrl?: string;
  coachId?: string;
  coachName?: string;
  coachInitials?: string;
  coachAvatarUrl?: string;
}

interface PairedFoodOption {
  id: string;
  name: string;
  serving: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  verified: boolean;
}

const PAIRED_FOOD_CANDIDATES: PairedFoodOption[] = [
  {
    id: 'p-soya',
    name: 'Soya Chunks',
    serving: 'Soya Vadi, 50 g',
    kcal: 173,
    protein: 26,
    carbs: 16,
    fat: 1,
    fibre: 6,
    verified: false,
  },
  {
    id: 'p-milkshake',
    name: 'Banana Milkshake',
    serving: '1 regular',
    kcal: 390,
    protein: 12,
    carbs: 64,
    fat: 9,
    fibre: 3,
    verified: true,
  },
  {
    id: 'p-potato',
    name: 'Potato',
    serving: '1 medium boiled',
    kcal: 164,
    protein: 4,
    carbs: 37,
    fat: 0,
    fibre: 3,
    verified: true,
  },
  {
    id: 'p-eggs',
    name: 'Boiled Eggs',
    serving: '2 large',
    kcal: 156,
    protein: 13,
    carbs: 1,
    fat: 11,
    fibre: 0,
    verified: true,
  },
];

const MEAL_OPTIONS: Array<{ slot: MealSlot; label: string }> = [
  { slot: 'breakfast', label: 'Breakfast' },
  { slot: 'lunch', label: 'Lunch' },
  { slot: 'dinner', label: 'Dinner' },
  { slot: 'snack', label: 'Snacks' },
];

const REPORT_REASONS = [
  'Incorrect Food Name',
  'Incorrect Brand',
  'Wrong/Missing Nutrition Information',
  'Duplicate of Existing Entry',
  'Inappropriate Listing',
  'Preferred Serving Size Not Available',
] as const;

const RING_CIRCUMFERENCE = 2 * Math.PI * 40; // ~251.327

function buildServingOptions(baseServing: string): Array<{ label: string; multiplier: number }> {
  const trimmed = baseServing.trim() || '1 serving';
  const lower = trimmed.toLowerCase();

  if (lower.includes('medium')) {
    return [
      { label: trimmed, multiplier: 1 },
      { label: trimmed.replace(/medium/i, 'large'), multiplier: 1.4 },
      { label: '100 g', multiplier: 0.75 },
    ];
  }
  if (lower.includes('regular')) {
    return [
      { label: trimmed, multiplier: 1 },
      { label: trimmed.replace(/regular/i, 'large'), multiplier: 1.4 },
      { label: '250 ml', multiplier: 0.75 },
    ];
  }
  if (lower.includes('scoop')) {
    return [
      { label: trimmed, multiplier: 1 },
      { label: '2 scoops (60 g)', multiplier: 2 },
      { label: '100 g', multiplier: 3.3 },
    ];
  }
  const directMeasureMatch = trimmed.match(/^(\d+(?:\.\d+)?)\s*(g|ml)$/i);
  if (directMeasureMatch) {
    const amount = parseFloat(directMeasureMatch[1]) || 100;
    const unit = directMeasureMatch[2].toLowerCase();
    return [
      { label: trimmed, multiplier: 1 },
      { label: `${Math.round(amount * 1.5)} ${unit}`, multiplier: 1.5 },
      { label: `${Math.max(15, Math.round(amount * 0.5))} ${unit}`, multiplier: 0.5 },
      ...(Math.round(amount) !== 100 ? [{ label: `100 ${unit}`, multiplier: 100 / amount }] : []),
    ];
  }
  const parenGramsMatch = trimmed.match(/\((\d+(?:\.\d+)?)\s*(g|ml)\)/i);
  if (parenGramsMatch) {
    const grams = parseFloat(parenGramsMatch[1]);
    const unit = parenGramsMatch[2].toLowerCase();
    if (Number.isFinite(grams) && grams > 0) {
      return [
        { label: trimmed, multiplier: 1 },
        { label: `Large (${Math.round(grams * 1.4)} ${unit})`, multiplier: 1.4 },
        { label: `Half (${Math.max(10, Math.round(grams * 0.5))} ${unit})`, multiplier: 0.5 },
        ...(grams !== 100 ? [{ label: `100 ${unit}`, multiplier: 100 / grams }] : []),
      ];
    }
  }
  return [
    { label: trimmed, multiplier: 1 },
    { label: `Large (${trimmed})`, multiplier: 1.4 },
    { label: `Half (${trimmed})`, multiplier: 0.5 },
  ];
}

function formatMacroGrams(val: number): string {
  const rounded = Math.round(val * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded} g` : `${rounded.toFixed(1)} g`;
}

export interface LoggedFoodDetailOutput {
  id: string;
  name: string;
  serving: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  imageUrl?: string;
  brand?: string;
  ingredientsSummary?: string;
}

interface FoodDetailViewProps {
  food: FoodDetailItem;
  initialSlot: MealSlot;
  targetMealName?: string;
  isEditingExisting?: boolean;
  onBack: () => void;
  onLogFoods: (targetSlot: MealSlot, items: LoggedFoodDetailOutput[]) => void;
  onOpenCoachProfile?: () => void;
}

export function FoodDetailView({
  food,
  initialSlot,
  targetMealName,
  isEditingExisting = false,
  onBack,
  onLogFoods,
  onOpenCoachProfile,
}: FoodDetailViewProps) {
  const { goals, showToast } = useCalothrix();

  const servingOptions = useMemo(() => buildServingOptions(food.serving), [food.serving]);
  const [selectedServingIdx, setSelectedServingIdx] = useState(0);
  const [servingsCount, setServingsCount] = useState(1);
  const [mealSlot, setMealSlot] = useState<MealSlot>(initialSlot);
  const [selectedPairedIds, setSelectedPairedIds] = useState<string[]>([]);

  const [reportOpen, setReportOpen] = useState(false);
  const [selectedReason, setSelectedReason] = useState('');

  useEffect(() => {
    setSelectedServingIdx(0);
    setServingsCount(1);
    setMealSlot(initialSlot);
    setSelectedPairedIds([]);
    setReportOpen(false);
    setSelectedReason('');
  }, [food.id, initialSlot]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (reportOpen) {
        e.stopPropagation();
        setReportOpen(false);
      }
    };
    if (reportOpen) {
      document.addEventListener('keydown', onKeyDown, true);
      return () => document.removeEventListener('keydown', onKeyDown, true);
    }
    return undefined;
  }, [reportOpen]);

  useAndroidBackHandler(reportOpen, () => {
    setReportOpen(false);
    return true;
  });

  const pairedFoods = useMemo(() => {
    const currentLower = food.name.trim().toLowerCase();
    return PAIRED_FOOD_CANDIDATES.filter((p) => p.name.toLowerCase() !== currentLower).slice(0, 3);
  }, [food.name]);

  const activeServing = servingOptions[selectedServingIdx] ?? servingOptions[0];
  const factor = activeServing.multiplier * servingsCount;

  const scaledKcal = Math.round(food.kcal * factor);
  const scaledCarbs = Math.round(food.carbs * factor * 10) / 10;
  const scaledFat = Math.round(food.fat * factor * 10) / 10;
  const scaledProtein = Math.round(food.protein * factor * 10) / 10;
  const scaledFibre = Math.round(food.fibre * factor);

  const carbsCal = scaledCarbs * 4;
  const fatCal = scaledFat * 9;
  const proteinCal = scaledProtein * 4;
  const macroTotal = carbsCal + fatCal + proteinCal || 1;

  const carbsPct = Math.round((carbsCal / macroTotal) * 100);
  const fatPct = Math.round((fatCal / macroTotal) * 100);
  const proteinPct = Math.max(0, 100 - carbsPct - fatPct);

  const cLen = (carbsPct / 100) * RING_CIRCUMFERENCE;
  const fLen = (fatPct / 100) * RING_CIRCUMFERENCE;
  const pLen = (proteinPct / 100) * RING_CIRCUMFERENCE;

  const goalCalPct = Math.min(100, Math.round((scaledKcal / Math.max(1, goals.kcal)) * 100));
  const goalCarbsPct = Math.min(100, Math.round((scaledCarbs / Math.max(1, goals.carbs)) * 100));
  const goalFatPct = Math.min(100, Math.round((scaledFat / Math.max(1, goals.fat)) * 100));
  const goalProteinPct = Math.min(
    100,
    Math.round((scaledProtein / Math.max(1, goals.protein)) * 100)
  );

  const togglePairedFood = (id: string) => {
    setSelectedPairedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleLog = () => {
    const servingsLabel =
      servingsCount === 1
        ? activeServing.label
        : `${servingsCount} × ${activeServing.label}`;

    const itemsToLog: LoggedFoodDetailOutput[] = [
      {
        id: food.id,
        name: food.name,
        serving: servingsLabel,
        kcal: scaledKcal,
        protein: Math.round(scaledProtein),
        carbs: Math.round(scaledCarbs),
        fat: Math.round(scaledFat),
        fibre: scaledFibre,
        imageUrl: food.imageUrl,
        brand: food.brand,
        ingredientsSummary: food.ingredientsSummary,
      },
      ...pairedFoods
        .filter((p) => selectedPairedIds.includes(p.id))
        .map((p) => ({
          id: p.id,
          name: p.name,
          serving: p.serving,
          kcal: p.kcal,
          protein: p.protein,
          carbs: p.carbs,
          fat: p.fat,
          fibre: p.fibre,
        })),
    ];

    onLogFoods(mealSlot, itemsToLog);
  };

  const handleSubmitReport = () => {
    if (!selectedReason) {
      showToast('Select a reason first');
      return;
    }
    setReportOpen(false);
    showToast(`Feedback submitted: ${selectedReason}`);
  };

  const activeMealLabel =
    MEAL_OPTIONS.find((m) => m.slot === mealSlot)?.label ?? 'Meal';

  const logActionLabel = isEditingExisting
    ? 'Save'
    : targetMealName
    ? selectedPairedIds.length > 0
      ? `Add (${1 + selectedPairedIds.length})`
      : 'Add'
    : selectedPairedIds.length > 0
    ? `Log (${1 + selectedPairedIds.length})`
    : 'Log';

  const bottomCtaLabel = isEditingExisting
    ? `Save to ${activeMealLabel}`
    : targetMealName
    ? selectedPairedIds.length > 0
      ? `Add ${1 + selectedPairedIds.length} items to ${targetMealName}`
      : `Add to ${targetMealName}`
    : selectedPairedIds.length > 0
    ? `Log ${1 + selectedPairedIds.length} items to ${activeMealLabel}`
    : `Log to ${activeMealLabel}`;

  return (
    <div className="flex-1 flex flex-col bg-surface-page text-on-surface relative overflow-x-clip">
      {/* Top Header */}
      <header className="sticky top-0 z-20 bg-surface border-b border-outline-variant px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2.5 flex items-center justify-between gap-2 lg:rounded-t-3xl">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
        </button>

        <h1 className="font-title text-lg font-semibold text-on-surface truncate">
          {isEditingExisting ? 'Nutrition details' : targetMealName ? 'Add to meal' : 'Nutrition details'}
        </h1>

        <button
          type="button"
          onClick={handleLog}
          className="min-h-[40px] px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-secondary active:scale-95 transition-all duration-100 shrink-0"
        >
          <span>{logActionLabel}</span>
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col gap-2 pb-24">
        {/* Food Title + Serving Controls + Calorie Ring Card */}
        <section
          aria-label="Food details and nutrition summary"
          className="bg-surface border-b border-outline-variant px-5 lg:px-8 pt-4 pb-6 flex flex-col gap-4"
        >
          {food.imageUrl && (
            <div className="aspect-[16/9] w-full rounded-2xl overflow-hidden bg-surface-container-low border border-outline-variant/80">
              <img
                src={food.imageUrl}
                alt={food.name}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const wrapper = e.currentTarget.parentElement;
                  if (wrapper) wrapper.style.display = 'none';
                }}
                className="w-full h-full object-cover"
              />
            </div>
          )}

          {/* Food Title & Verified Badge */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <h2 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-on-surface truncate">
                {food.name}
              </h2>
              {food.verified && (
                <span
                  aria-label="Verified nutrition"
                  className="w-5 h-5 rounded-full bg-primary text-on-primary inline-flex items-center justify-center shrink-0"
                >
                  <Check className="w-3 h-3" strokeWidth={3} aria-hidden="true" />
                </span>
              )}
            </div>
            <span className="max-w-[42%] truncate font-label text-[11px] font-medium text-on-surface-variant bg-surface-container-low px-2.5 py-1 rounded-full shrink-0">
              {food.brand}
            </span>
          </div>

          {(() => {
            const safeYoutubeUrl = normalizeExternalHttpUrl(food.youtubeUrl);
            if (!safeYoutubeUrl) return null;
            return (
              <a
                href={safeYoutubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => openExternalUrlOnNative(e, safeYoutubeUrl)}
                className="rounded-2xl bg-surface-container-low border border-outline-variant/80 px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-surface-container transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-brand-coral/12 text-brand-coral flex items-center justify-center shrink-0">
                    <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-xs font-semibold text-on-surface">
                      Watch Recipe Video on YouTube
                    </span>
                    <span className="font-body text-[11px] text-brand-blue-dark underline underline-offset-2 truncate">
                      {safeYoutubeUrl}
                    </span>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
              </a>
            );
          })()}

          {/* Serving & Meal Form Rows */}
          <div className="flex flex-col divide-y divide-outline-variant border-y border-outline-variant">
            {/* Serving Size */}
            <div className="py-3 flex items-center justify-between gap-4">
              <label htmlFor="serving-size-select" className="font-body text-sm text-on-surface">
                Serving size
              </label>
              <div className="relative max-w-[58%] min-w-0">
                <select
                  id="serving-size-select"
                  value={selectedServingIdx}
                  onChange={(e) => setSelectedServingIdx(Number(e.target.value) || 0)}
                  className="appearance-none w-full max-w-full truncate h-10 pl-3 pr-8 rounded-xl border border-outline-variant bg-surface-container-low font-label text-base sm:text-xs font-semibold text-on-surface focus:border-primary focus:outline-none cursor-pointer"
                >
                  {servingOptions.map((opt, idx) => (
                    <option key={`${opt.label}-${idx}`} value={idx}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
              </div>
            </div>

            {/* Number of Servings */}
            <div className="py-3 flex items-center justify-between gap-4">
              <span className="font-body text-sm text-on-surface">Number of servings</span>
              <div className="inline-flex items-center rounded-xl border border-outline-variant bg-surface-container-low h-10 overflow-hidden">
                <button
                  type="button"
                  onClick={() =>
                    setServingsCount((prev) =>
                      prev > 0.5 ? Math.round((prev - 0.5) * 10) / 10 : prev
                    )
                  }
                  aria-label="Decrease servings"
                  className="w-10 h-full flex items-center justify-center text-on-surface-variant hover:text-on-surface active:bg-surface-container transition-colors"
                >
                  <Minus className="w-4 h-4" aria-hidden="true" />
                </button>
                <span className="font-mono text-sm font-semibold text-on-surface tabular-nums min-w-[2.5rem] text-center">
                  {servingsCount}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setServingsCount((prev) =>
                      prev < 10 ? Math.round((prev + 0.5) * 10) / 10 : prev
                    )
                  }
                  aria-label="Increase servings"
                  className="w-10 h-full flex items-center justify-center text-on-surface-variant hover:text-on-surface active:bg-surface-container transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Meal */}
            <div className="py-3 flex items-center justify-between gap-4">
              <label htmlFor="meal-type-select" className="font-body text-sm text-on-surface">
                Meal
              </label>
              <div className="relative">
                <select
                  id="meal-type-select"
                  value={mealSlot}
                  onChange={(e) => setMealSlot(e.target.value as MealSlot)}
                  className="appearance-none h-10 pl-3 pr-8 rounded-xl border border-outline-variant bg-surface-container-low font-label text-base sm:text-xs font-semibold text-on-surface focus:border-primary focus:outline-none cursor-pointer"
                >
                  {MEAL_OPTIONS.map((opt) => (
                    <option key={opt.slot} value={opt.slot}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
              </div>
            </div>
          </div>

          {/* Calorie Ring & Macro Breakdown */}
          <div className="pt-1 flex items-center justify-between gap-4">
            <div className="relative w-24 h-24 shrink-0 flex items-center justify-center">
              <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" aria-hidden="true">
                <circle cx="50" cy="50" r="40" fill="none" stroke="#EDEEF2" strokeWidth="9" />
                {cLen > 0 && (
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="#C6F24E"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={`${cLen.toFixed(1)} ${RING_CIRCUMFERENCE.toFixed(1)}`}
                    strokeDashoffset="0"
                  />
                )}
                {fLen > 0 && (
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="#5BC0FF"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={`${fLen.toFixed(1)} ${RING_CIRCUMFERENCE.toFixed(1)}`}
                    strokeDashoffset={(-cLen).toFixed(1)}
                  />
                )}
                {pLen > 0 && (
                  <circle
                    cx="50"
                    cy="50"
                    r="40"
                    fill="none"
                    stroke="#FF7A66"
                    strokeWidth="9"
                    strokeLinecap="round"
                    strokeDasharray={`${pLen.toFixed(1)} ${RING_CIRCUMFERENCE.toFixed(1)}`}
                    strokeDashoffset={(-(cLen + fLen)).toFixed(1)}
                  />
                )}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-display text-2xl font-bold text-on-surface tabular-nums leading-none">
                  {scaledKcal}
                </span>
                <span className="font-label text-[11px] font-medium text-on-surface-variant mt-0.5">
                  kcal
                </span>
              </div>
            </div>

            {/* 3 Macro Columns */}
            <div className="flex-1 grid grid-cols-3 gap-2 text-center">
              <div className="flex flex-col items-center">
                <div className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-macro-carbs shrink-0" />
                  <span className="font-label text-xs font-semibold text-on-surface-variant tabular-nums">
                    {carbsPct}%
                  </span>
                </div>
                <span className="font-mono text-[15px] font-semibold text-on-surface tabular-nums mt-1">
                  {formatMacroGrams(scaledCarbs)}
                </span>
                <span className="font-label text-[11px] font-medium text-on-surface-variant">
                  Carbs
                </span>
              </div>

              <div className="flex flex-col items-center">
                <div className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-macro-fat shrink-0" />
                  <span className="font-label text-xs font-semibold text-on-surface-variant tabular-nums">
                    {fatPct}%
                  </span>
                </div>
                <span className="font-mono text-[15px] font-semibold text-on-surface tabular-nums mt-1">
                  {formatMacroGrams(scaledFat)}
                </span>
                <span className="font-label text-[11px] font-medium text-on-surface-variant">
                  Fat
                </span>
              </div>

              <div className="flex flex-col items-center">
                <div className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-macro-protein shrink-0" />
                  <span className="font-label text-xs font-semibold text-on-surface-variant tabular-nums">
                    {proteinPct}%
                  </span>
                </div>
                <span className="font-mono text-[15px] font-semibold text-on-surface tabular-nums mt-1">
                  {formatMacroGrams(scaledProtein)}
                </span>
                <span className="font-label text-[11px] font-medium text-on-surface-variant">
                  Protein
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Percent of Daily Goals Card */}
        <section
          aria-label="Percent of daily goals"
          className="bg-surface border-y border-outline-variant px-5 lg:px-8 py-4 flex flex-col gap-4"
        >
          <h3 className="font-title text-[15px] font-semibold text-on-surface">
            Percent of Daily Goals
          </h3>

          <div className="grid grid-cols-4 gap-2">
            <div className="flex flex-col items-center gap-1.5">
              <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden">
                <div
                  className="h-full rounded-full bg-macro-calories transition-all duration-100"
                  style={{ width: `${goalCalPct > 0 ? Math.max(4, goalCalPct) : 0}%` }}
                />
              </div>
              <span className="font-mono text-xs font-medium text-on-surface tabular-nums">
                {goalCalPct}%
              </span>
              <span className="font-label text-[11px] font-medium text-on-surface-variant">
                Calories
              </span>
            </div>

            <div className="flex flex-col items-center gap-1.5">
              <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden">
                <div
                  className="h-full rounded-full bg-macro-carbs transition-all duration-100"
                  style={{ width: `${goalCarbsPct > 0 ? Math.max(4, goalCarbsPct) : 0}%` }}
                />
              </div>
              <span className="font-mono text-xs font-medium text-on-surface tabular-nums">
                {goalCarbsPct}%
              </span>
              <span className="font-label text-[11px] font-medium text-on-surface-variant">
                Carbs
              </span>
            </div>

            <div className="flex flex-col items-center gap-1.5">
              <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden">
                <div
                  className="h-full rounded-full bg-macro-fat transition-all duration-100"
                  style={{ width: `${goalFatPct > 0 ? Math.max(4, goalFatPct) : 0}%` }}
                />
              </div>
              <span className="font-mono text-xs font-medium text-on-surface tabular-nums">
                {goalFatPct}%
              </span>
              <span className="font-label text-[11px] font-medium text-on-surface-variant">
                Fat
              </span>
            </div>

            <div className="flex flex-col items-center gap-1.5">
              <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden">
                <div
                  className="h-full rounded-full bg-macro-protein transition-all duration-100"
                  style={{ width: `${goalProteinPct > 0 ? Math.max(4, goalProteinPct) : 0}%` }}
                />
              </div>
              <span className="font-mono text-xs font-medium text-on-surface tabular-nums">
                {goalProteinPct}%
              </span>
              <span className="font-label text-[11px] font-medium text-on-surface-variant">
                Protein
              </span>
            </div>
          </div>
        </section>

        {/* Coach attribution row (above Ingredients & Preparation so users see it right away) */}
        {food.coachName && (
          <section aria-label="Recipe creator" className="bg-surface border-y border-outline-variant">
            <button
              type="button"
              onClick={onOpenCoachProfile}
              disabled={!onOpenCoachProfile}
              className="w-full px-5 lg:px-8 py-3.5 min-h-[64px] flex items-center justify-between gap-3 text-left hover:bg-surface-container-low active:bg-surface-container transition-colors disabled:cursor-default disabled:hover:bg-surface"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-full bg-surface-container-low border border-outline-variant/60 flex items-center justify-center shrink-0 overflow-hidden">
                  {food.coachAvatarUrl &&
                  (food.coachAvatarUrl.startsWith('http') ||
                    food.coachAvatarUrl.startsWith('data:') ||
                    food.coachAvatarUrl.startsWith('blob:')) ? (
                    <img
                      src={food.coachAvatarUrl}
                      alt={food.coachName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="font-label text-sm font-semibold text-on-surface">
                      {food.coachInitials ||
                        food.coachName
                          .trim()
                          .split(/\s+/)
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((p) => p[0]?.toUpperCase() ?? '')
                          .join('') ||
                        'CN'}
                    </span>
                  )}
                </div>
                <span className="font-body text-[15px] text-on-surface truncate">
                  Recipe by <strong className="font-title font-semibold text-on-surface">{food.coachName}</strong>
                </span>
              </div>
              {onOpenCoachProfile && (
                <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
              )}
            </button>
          </section>
        )}

        {(food.ingredientsSummary || (food.prepSteps && food.prepSteps.length > 0)) && (
          <section
            aria-label="Recipe ingredients and preparation"
            className="bg-surface border-y border-outline-variant px-5 lg:px-8 py-4 flex flex-col gap-3"
          >
            {food.ingredientsSummary && (
              <div className="flex flex-col gap-1.5">
                <h3 className="font-title text-[15px] font-semibold text-on-surface">
                  Ingredients
                </h3>
                <p className="font-body text-xs text-on-surface-variant leading-relaxed">
                  {food.ingredientsSummary}
                </p>
              </div>
            )}
            {food.prepSteps && food.prepSteps.length > 0 && (
              <div className="flex flex-col gap-1.5 pt-2 border-t border-outline-variant/60">
                <h3 className="font-title text-[15px] font-semibold text-on-surface">
                  Preparation Steps
                </h3>
                <ol className="flex flex-col gap-1.5 list-decimal list-inside font-body text-xs text-on-surface-variant leading-relaxed">
                  {food.prepSteps.map((step, idx) => (
                    <li key={idx}>{step}</li>
                  ))}
                </ol>
              </div>
            )}
          </section>
        )}

        {/* Add Frequently Paired Foods */}
        <section
          aria-label="Add frequently paired foods"
          className="bg-surface border-y border-outline-variant flex flex-col"
        >
          <div className="px-5 lg:px-8 pt-4 pb-2">
            <h3 className="font-title text-[15px] font-semibold text-on-surface">
              Add Frequently Paired Foods
            </h3>
          </div>

          <div className="divide-y divide-outline-variant">
            {pairedFoods.map((item) => {
              const isSelected = selectedPairedIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => togglePairedFood(item.id)}
                  aria-pressed={isSelected}
                  className="w-full px-5 lg:px-8 py-3 flex items-center justify-between gap-4 text-left hover:bg-surface-container-low transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-primary border-primary'
                          : 'border-outline-variant bg-transparent'
                      }`}
                    >
                      {isSelected && (
                        <Check
                          className="w-3.5 h-3.5 text-on-primary"
                          strokeWidth={3}
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                          {item.name}
                        </span>
                        {item.verified && (
                          <span
                            aria-label="Verified"
                            className="w-4 h-4 rounded-full bg-primary text-on-primary inline-flex items-center justify-center shrink-0"
                          >
                            <Check className="w-2.5 h-2.5" strokeWidth={3} aria-hidden="true" />
                          </span>
                        )}
                      </div>
                      <span className="font-label text-xs font-semibold text-on-surface-variant truncate">
                        {item.serving}
                      </span>
                    </div>
                  </div>
                  <span className="font-mono text-sm font-semibold text-on-surface tabular-nums shrink-0">
                    {item.kcal}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Footer Report Link */}
        <footer className="px-5 lg:px-8 pt-2 pb-4 flex items-center justify-center gap-1.5 text-center">
          <span className="font-label text-xs font-semibold text-on-surface-variant">
            Is this information incorrect?
          </span>
          <button
            type="button"
            onClick={() => {
              setSelectedReason('');
              setReportOpen(true);
            }}
            className="min-h-[44px] px-2 inline-flex items-center font-label text-xs font-semibold text-on-surface underline underline-offset-2 hover:text-primary active:opacity-70"
          >
            Report food
          </button>
        </footer>
      </main>

      {/* Sticky Bottom Action Bar */}
      <div className="sticky bottom-0 z-20 bg-surface/95 backdrop-blur-md border-t border-outline-variant px-5 lg:px-8 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={handleLog}
          className="w-full min-h-12 px-5 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-between gap-3 hover:bg-secondary active:scale-[0.99] transition-all shadow-sm"
        >
          <span className="min-w-0 flex-1 truncate text-left">{bottomCtaLabel}</span>
          <span className="font-mono text-xs font-semibold text-on-primary/90 tabular-nums shrink-0 whitespace-nowrap">
            {scaledKcal +
              pairedFoods
                .filter((p) => selectedPairedIds.includes(p.id))
                .reduce((s, p) => s + p.kcal, 0)}{' '}
            kcal
          </span>
        </button>
      </div>

      {/* Report Food Feedback Sheet */}
      {reportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-modal-title"
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReportOpen(false);
          }}
        >
          <div className="w-full max-w-md h-full sm:h-auto sm:max-h-[88dvh] pb-[env(safe-area-inset-bottom)] bg-surface sm:rounded-3xl sm:border sm:border-outline-variant sm:shadow-xl flex flex-col overflow-hidden">
            {/* Header */}
            <header className="bg-surface border-b border-outline-variant px-5 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-4 pb-2.5 flex items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                aria-label="Close feedback"
                className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-transform duration-100 shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
              <h2 id="report-modal-title" className="font-title text-lg font-semibold text-on-surface">
                Feedback
              </h2>
              <button
                type="button"
                onClick={handleSubmitReport}
                aria-label="Submit feedback"
                className={`w-10 h-10 rounded-full flex items-center justify-center active:scale-95 transition-all duration-100 shrink-0 ${
                  selectedReason
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container text-on-surface-variant'
                }`}
              >
                <Check className="w-5 h-5" aria-hidden="true" />
              </button>
            </header>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 pt-6 pb-8 flex flex-col gap-4">
              <h3 className="font-headline text-xl font-semibold text-on-surface">
                What&apos;s wrong with the food?
              </h3>

              <div
                role="radiogroup"
                aria-label="Report reason"
                className="divide-y divide-outline-variant border-y border-outline-variant"
              >
                {REPORT_REASONS.map((reason) => {
                  const isSel = selectedReason === reason;
                  return (
                    <button
                      key={reason}
                      type="button"
                      role="radio"
                      aria-checked={isSel}
                      onClick={() => setSelectedReason(reason)}
                      className="w-full py-3.5 flex items-center gap-4 text-left hover:bg-surface-container-low transition-colors"
                    >
                      <span
                        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                          isSel
                            ? 'bg-primary border-primary'
                            : 'border-outline-variant bg-transparent'
                        }`}
                      >
                        {isSel && <span className="w-2.5 h-2.5 rounded-full bg-brand-lime" />}
                      </span>
                      <span className="font-body text-base text-on-surface">{reason}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
