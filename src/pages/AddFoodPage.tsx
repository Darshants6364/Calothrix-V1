import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  Mic,
  Plus,
  PlusCircle,
  QrCode,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { QuickAddView } from '../components/QuickAddView';
import { useCalothrix } from '../context/CalothrixContext';
import type { MealSlot } from '../types/calothrix';

interface LibraryFood {
  id: string;
  name: string;
  kcal: number;
  serving: string;
  p: number;
  c: number;
  f: number;
  fibre: number;
  verified: boolean;
  savedId?: string;
}

const SLOT_OPTIONS: Array<{ slot: MealSlot; label: string }> = [
  { slot: 'breakfast', label: 'Breakfast' },
  { slot: 'lunch', label: 'Lunch' },
  { slot: 'snack', label: 'Snacks' },
  { slot: 'dinner', label: 'Dinner' },
];

const LIBRARY_TABS = ['All', 'My meals', 'My recipes', 'My foods'] as const;
const SECTION_TITLES = ['Recently logged', 'Your meals', 'Your recipes', 'Your foods'];

const STATIC_LISTS: LibraryFood[][] = [
  [
    { id: 'a1', name: 'Banana milkshake', kcal: 390, serving: '1 regular', p: 12, c: 64, f: 9, fibre: 3, verified: true },
    { id: 'a2', name: 'Potato, boiled', kcal: 164, serving: '1 medium', p: 4, c: 37, f: 0, fibre: 3, verified: true },
    { id: 'a3', name: 'Soya chunks', kcal: 173, serving: '50 g', p: 26, c: 16, f: 1, fibre: 6, verified: false },
    { id: 'a4', name: 'Oats', kcal: 369, serving: '1 cup', p: 13, c: 63, f: 6, fibre: 9, verified: false },
    { id: 'a5', name: 'Milk, whole', kcal: 149, serving: '1 cup', p: 8, c: 12, f: 8, fibre: 0, verified: true },
    { id: 'a6', name: 'Ragi mudde', kcal: 236, serving: '65 g', p: 5, c: 49, f: 1, fibre: 4, verified: false },
  ],
  [
    { id: 'm1', name: 'Chicken rice bowl', kcal: 640, serving: '1 bowl', p: 46, c: 68, f: 18, fibre: 5, verified: false },
    { id: 'm2', name: 'Oats and banana bowl', kcal: 380, serving: '1 bowl', p: 16, c: 64, f: 7, fibre: 8, verified: false },
    { id: 'm3', name: 'Greek yogurt and almonds', kcal: 360, serving: '1 serving', p: 26, c: 22, f: 18, fibre: 4, verified: false },
  ],
  [
    { id: 'r1', name: 'Protein pancakes', kcal: 310, serving: '2 pancakes', p: 28, c: 34, f: 7, fibre: 3, verified: false },
    { id: 'r2', name: 'Veg khichdi', kcal: 420, serving: '1 bowl', p: 14, c: 68, f: 9, fibre: 7, verified: false },
  ],
  [
    { id: 'f1', name: 'Whey shake', kcal: 120, serving: '1 scoop', p: 24, c: 3, f: 1, fibre: 0, verified: false },
    { id: 'f2', name: 'Almonds', kcal: 164, serving: '28 g', p: 6, c: 6, f: 14, fibre: 4, verified: false },
    { id: 'f3', name: 'Soya chunks', kcal: 173, serving: '50 g', p: 26, c: 16, f: 1, fibre: 6, verified: false },
    { id: 'f4', name: 'Ragi mudde', kcal: 236, serving: '65 g', p: 5, c: 49, f: 1, fibre: 4, verified: false },
  ],
];

interface AnalyzedItem {
  name: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
}

interface NutritionHighlight {
  headline: string;
  detail: string;
  kind: 'protein' | 'carbs' | 'fat' | 'balanced';
}

function getNutritionHighlight(item: LibraryFood): NutritionHighlight {
  const proteinCals = item.p * 4;
  const carbCals = item.c * 4;
  const fatCals = item.f * 9;
  const totalMacroCals = Math.max(1, proteinCals + carbCals + fatCals);

  const proteinRatio = proteinCals / totalMacroCals;
  const fatRatio = fatCals / totalMacroCals;
  const carbRatio = carbCals / totalMacroCals;

  if (item.p >= 20 || proteinRatio >= 0.34) {
    return {
      headline: 'High protein food!',
      detail:
        item.fibre >= 4
          ? `${item.p}g protein · ${item.fibre}g fibre`
          : `${item.p}g protein · ${item.kcal} kcal`,
      kind: 'protein',
    };
  }

  if (item.f >= 12 || fatRatio >= 0.45) {
    return {
      headline: 'Good fat source!',
      detail:
        item.fibre >= 3
          ? `${item.f}g healthy fat · ${item.fibre}g fibre`
          : `${item.f}g healthy fat · ${item.p}g protein`,
      kind: 'fat',
    };
  }

  if (item.fibre >= 6) {
    return {
      headline: 'High fibre & carbs!',
      detail: `${item.fibre}g fibre · ${item.c}g carbs`,
      kind: 'carbs',
    };
  }

  if (item.c >= 25 || carbRatio >= 0.5) {
    return {
      headline: 'Energy-rich carbs!',
      detail:
        item.p >= 8
          ? `${item.c}g carbs · ${item.p}g protein`
          : `${item.c}g carbs · ${item.f}g fat`,
      kind: 'carbs',
    };
  }

  return {
    headline: 'Balanced nutrition!',
    detail: `${item.p}g protein · ${item.c}g carbs · ${item.f}g fat`,
    kind: 'balanced',
  };
}

function parseMealDescription(text: string): AnalyzedItem[] {
  const lower = text.toLowerCase();
  const items: AnalyzedItem[] = [];

  if (lower.includes('egg')) {
    items.push({ name: '2 boiled eggs', kcal: 156, p: 13, c: 1, f: 11 });
  }
  if (lower.includes('toast') || lower.includes('bread')) {
    items.push({ name: '1 toast with butter', kcal: 165, p: 4, c: 15, f: 10 });
  }
  if (lower.includes('coffee')) {
    items.push({ name: 'Black coffee', kcal: 5, p: 0, c: 1, f: 0 });
  }
  if (lower.includes('chicken') || lower.includes('rice')) {
    items.push({ name: 'Chicken rice bowl', kcal: 520, p: 38, c: 56, f: 14 });
  }
  if (lower.includes('salad')) {
    items.push({ name: 'Side garden salad', kcal: 65, p: 2, c: 8, f: 3 });
  }
  if (lower.includes('oats') || lower.includes('banana')) {
    items.push({ name: 'Oats & banana bowl', kcal: 340, p: 12, c: 58, f: 6 });
  }
  if (items.length === 0) {
    items.push({ name: text.trim(), kcal: 340, p: 18, c: 36, f: 12 });
  }
  return items;
}

export function AddFoodPage() {
  const {
    mealModalSlot,
    mealModalMode,
    mealReturnPage,
    closeMealLogger,
    logMeal,
    savedMeals,
    removeSavedMeal,
    showToast,
  } = useCalothrix();

  const [subView, setSubView] = useState<'add-food' | 'quick-add'>('add-food');
  const [slot, setSlot] = useState<MealSlot>(mealModalSlot);
  const [mealMenuOpen, setMealMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<number>(3);
  const [query, setQuery] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const [describeOpen, setDescribeOpen] = useState(
    mealModalMode === 'voice-log' || mealModalMode === 'meal-scan'
  );
  const [describeText, setDescribeText] = useState('');
  const [analyzedItems, setAnalyzedItems] = useState<AnalyzedItem[] | null>(null);

  const [justLoggedId, setJustLoggedId] = useState<string | null>(null);
  const [foodLoggedVisible, setFoodLoggedVisible] = useState(false);
  const logFeedbackTimerRef = useRef<number | null>(null);

  const mealMenuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const describeBoxRef = useRef<HTMLElement>(null);
  const describeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSlot(mealModalSlot);
    setDescribeOpen(mealModalMode === 'voice-log' || mealModalMode === 'meal-scan');
    setSubView('add-food');
    setMealMenuOpen(false);
  }, [mealModalSlot, mealModalMode]);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (mealMenuOpen) {
          setMealMenuOpen(false);
        } else if (describeOpen) {
          setDescribeOpen(false);
          describeInputRef.current?.blur();
        } else if (subView === 'quick-add') {
          setSubView('add-food');
        }
      }
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [mealMenuOpen, describeOpen, subView]);

  useEffect(() => {
    if (!mealMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (mealMenuRef.current && !mealMenuRef.current.contains(e.target as Node)) {
        setMealMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [mealMenuOpen]);

  useEffect(() => {
    if (!describeOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (describeBoxRef.current && !describeBoxRef.current.contains(e.target as Node)) {
        setDescribeOpen(false);
        describeInputRef.current?.blur();
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [describeOpen]);

  useEffect(() => {
    return () => {
      if (logFeedbackTimerRef.current) window.clearTimeout(logFeedbackTimerRef.current);
    };
  }, []);

  const activeSlotLabel = SLOT_OPTIONS.find((s) => s.slot === slot)?.label ?? 'Breakfast';

  const tabItems = useMemo<LibraryFood[]>(() => {
    if (activeTab === 1) {
      const savedAsFoods: LibraryFood[] = savedMeals.map((s) => ({
        id: s.id,
        savedId: s.id,
        name: s.name,
        kcal: s.kcal,
        serving: 'Saved meal',
        p: s.protein,
        c: s.carbs,
        f: s.fat,
        fibre: s.fibre,
        verified: false,
      }));
      return [...savedAsFoods, ...STATIC_LISTS[1]];
    }
    return STATIC_LISTS[activeTab] ?? STATIC_LISTS[3];
  }, [activeTab, savedMeals]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tabItems.filter((item) => {
      if (verifiedOnly && !item.verified) return false;
      return !q || item.name.toLowerCase().includes(q);
    });
  }, [tabItems, verifiedOnly, query]);

  const analyzedTotals = useMemo(() => {
    if (!analyzedItems) return null;
    return analyzedItems.reduce(
      (acc, it) => ({
        kcal: acc.kcal + it.kcal,
        p: acc.p + it.p,
        c: acc.c + it.c,
        f: acc.f + it.f,
      }),
      { kcal: 0, p: 0, c: 0, f: 0 }
    );
  }, [analyzedItems]);

  const handleDirectLogFood = (item: LibraryFood) => {
    const slotTitle = activeSlotLabel === 'Snacks' ? 'Snack' : activeSlotLabel;
    logMeal(
      {
        slot,
        title: slotTitle,
        itemsSummary: item.name,
        kcal: item.kcal,
        protein: item.p,
        carbs: item.c,
        fat: item.f,
        fibre: item.fibre,
      },
      { silent: true }
    );

    setJustLoggedId(item.id);
    setFoodLoggedVisible(true);
    if (logFeedbackTimerRef.current) window.clearTimeout(logFeedbackTimerRef.current);
    logFeedbackTimerRef.current = window.setTimeout(() => {
      setJustLoggedId(null);
      setFoodLoggedVisible(false);
    }, 3000);
  };

  const handleAnalyzeMeal = () => {
    const trimmed = describeText.trim();
    if (!trimmed) {
      showToast('Describe what you ate first');
      describeInputRef.current?.focus();
      return;
    }
    setAnalyzedItems(parseMealDescription(trimmed));
  };

  const handleLogAnalyzed = () => {
    if (!analyzedItems || !analyzedTotals) return;
    const slotTitle = activeSlotLabel === 'Snacks' ? 'Snack' : activeSlotLabel;
    const summary = analyzedItems.map((it) => it.name).join(' + ');
    logMeal({
      slot,
      title: slotTitle,
      itemsSummary: summary,
      kcal: analyzedTotals.kcal,
      protein: analyzedTotals.p,
      carbs: analyzedTotals.c,
      fat: analyzedTotals.f,
      fibre: 4,
    });
    setDescribeText('');
    setAnalyzedItems(null);
    setDescribeOpen(false);
  };

  return (
    <div className="min-h-screen bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
      <div className="min-h-screen lg:min-h-[calc(100vh-3rem)] bg-surface text-on-surface w-full max-w-md lg:max-w-2xl mx-auto flex flex-col relative lg:my-6 lg:rounded-3xl lg:border lg:border-outline-variant lg:shadow-sm">
        {subView === 'quick-add' ? (
          <QuickAddView
            initialSlot={slot}
            onSlotChange={setSlot}
            onBack={() => setSubView('add-food')}
            onComplete={() => {
              if (mealReturnPage === 'today') {
                closeMealLogger();
              } else {
                setSubView('add-food');
              }
            }}
          />
        ) : (
          <>
            {/* Top Header */}
            <header className="sticky top-0 z-20 bg-surface lg:rounded-t-3xl px-5 pt-4 pb-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={closeMealLogger}
                aria-label="Close Add food"
                className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>

              {/* Centered Meal Selector Dropdown */}
              <div ref={mealMenuRef} className="relative flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => setMealMenuOpen((prev) => !prev)}
                  aria-haspopup="listbox"
                  aria-expanded={mealMenuOpen}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full hover:bg-surface-container-low active:scale-95 transition-all duration-100"
                >
                  <span className="font-title text-lg font-semibold text-on-surface">
                    {activeSlotLabel}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-on-surface-variant transition-transform duration-100 ${
                      mealMenuOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {mealMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Choose meal"
                    className="absolute top-full left-1/2 -translate-x-1/2 mt-1 w-48 rounded-2xl bg-surface border border-outline-variant p-1 shadow-lg flex flex-col gap-0.5 z-30"
                  >
                    {SLOT_OPTIONS.map((opt) => {
                      const isOn = opt.slot === slot;
                      return (
                        <button
                          key={opt.slot}
                          type="button"
                          role="option"
                          aria-selected={isOn}
                          onClick={() => {
                            setSlot(opt.slot);
                            setMealMenuOpen(false);
                          }}
                          className={`rounded-xl px-3 py-2.5 flex items-center justify-between text-left transition-colors ${
                            isOn ? 'bg-surface-container-low' : 'hover:bg-surface-container-low'
                          }`}
                        >
                          <span className="font-title text-[15px] font-semibold text-on-surface">
                            {opt.label}
                          </span>
                          {isOn && <Check className="w-4 h-4 text-on-surface" aria-hidden="true" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="w-10 h-10 shrink-0" aria-hidden="true" />
            </header>

            {/* Main Content */}
            <main className="flex-1 px-5 pt-1 pb-24 flex flex-col gap-4">
              {/* Search Input */}
              <div className="flex items-center gap-2 h-12 px-4 rounded-2xl bg-surface-container-low">
                <Search className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  aria-label="Search foods"
                  placeholder="Search foods, brands, recipes…"
                  className="flex-1 min-w-0 bg-transparent border-0 p-0 font-body text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
                />
                {query.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label="Clear search"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Compact 1-Line Underline Tabs */}
              <nav
                aria-label="Food library tabs"
                className="-mt-1 flex items-center gap-6 border-b border-outline-variant overflow-x-auto no-scrollbar shrink-0"
              >
                {LIBRARY_TABS.map((label, idx) => {
                  const isActive = activeTab === idx;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setActiveTab(idx)}
                      aria-pressed={isActive}
                      className={`h-9 px-0 border-b-2 -mb-px font-label text-xs font-semibold whitespace-nowrap transition-colors duration-100 ${
                        isActive
                          ? 'border-primary text-on-surface'
                          : 'border-transparent text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </nav>

              {/* 4 Quick-Log Action Tiles */}
              <section aria-label="Quick capture options" className="grid grid-cols-4 gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    showToast('Point your camera at a barcode');
                    searchInputRef.current?.focus();
                  }}
                  className="h-20 rounded-2xl bg-surface-container-low text-on-surface flex flex-col items-center justify-center gap-1.5 px-1 hover:bg-surface-container active:scale-95 transition-all duration-100"
                >
                  <QrCode className="w-5 h-5" aria-hidden="true" />
                  <span className="font-label text-xs font-semibold">Barcode</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDescribeOpen(true);
                    showToast('Listening… describe what you ate');
                    window.setTimeout(() => describeInputRef.current?.focus(), 40);
                  }}
                  className="h-20 rounded-2xl bg-surface-container-low text-on-surface flex flex-col items-center justify-center gap-1.5 px-1 hover:bg-surface-container active:scale-95 transition-all duration-100"
                >
                  <Mic className="w-5 h-5" aria-hidden="true" />
                  <span className="font-label text-xs font-semibold">Voice log</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDescribeOpen(true);
                    showToast('Describe your plate to estimate macros');
                    window.setTimeout(() => describeInputRef.current?.focus(), 40);
                  }}
                  className="h-20 rounded-2xl bg-surface-container-low text-on-surface flex flex-col items-center justify-center gap-1.5 px-1 hover:bg-surface-container active:scale-95 transition-all duration-100"
                >
                  <Camera className="w-5 h-5" aria-hidden="true" />
                  <span className="font-label text-xs font-semibold">Meal scan</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSubView('quick-add')}
                  className="h-20 rounded-2xl bg-surface-container-low text-on-surface flex flex-col items-center justify-center gap-1.5 px-1 hover:bg-surface-container active:scale-95 transition-all duration-100"
                >
                  <PlusCircle className="w-5 h-5" aria-hidden="true" />
                  <span className="font-label text-xs font-semibold">Quick add</span>
                </button>
              </section>

              {/* Describe Meal (Direct input + expands Analyze meal button on tap/focus) */}
              <section
                ref={describeBoxRef}
                aria-label="Describe meal"
                className="rounded-2xl bg-surface border border-outline-variant overflow-hidden shrink-0"
              >
                <div className="h-12 px-4 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <Sparkles className="w-[18px] h-[18px] text-on-surface shrink-0" aria-hidden="true" />
                    <input
                      ref={describeInputRef}
                      type="text"
                      value={describeText}
                      onFocus={() => setDescribeOpen(true)}
                      onClick={() => setDescribeOpen(true)}
                      onChange={(e) => {
                        setDescribeText(e.target.value);
                        if (!describeOpen) setDescribeOpen(true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAnalyzeMeal();
                        }
                      }}
                      aria-label="Describe what you ate"
                      placeholder="Describe what you ate…"
                      className="flex-1 min-w-0 bg-transparent border-0 p-0 font-body text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDescribeOpen((prev) => {
                        const next = !prev;
                        if (next) {
                          window.setTimeout(() => describeInputRef.current?.focus(), 20);
                        }
                        return next;
                      });
                    }}
                    aria-expanded={describeOpen}
                    aria-label={describeOpen ? 'Hide analyze meal' : 'Show analyze meal'}
                    className="flex items-center gap-1.5 shrink-0 py-1 pl-1 rounded-full hover:opacity-80 active:scale-95 transition-all duration-100"
                  >
                    <span className="font-label text-[11px] font-medium bg-primary text-on-primary px-2 py-0.5 rounded-full">
                      AI
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-on-surface-variant transition-transform duration-100 ${
                        describeOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                {describeOpen && (
                  <div className="px-4 pb-3.5 pt-2.5 flex flex-col gap-2.5 border-t border-outline-variant">
                    <button
                      type="button"
                      onClick={handleAnalyzeMeal}
                      className="w-full h-10 rounded-full bg-primary text-on-primary font-label text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-secondary active:scale-[0.98] transition-all duration-100"
                    >
                      <Sparkles className="w-4 h-4" aria-hidden="true" />
                      <span>Analyze meal</span>
                    </button>

                    {analyzedItems && analyzedTotals && (
                      <div className="pt-2 border-t border-outline-variant flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-label text-xs font-semibold text-on-surface-variant">
                            Estimated nutrition
                          </span>
                          <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                            {analyzedTotals.kcal} kcal
                          </span>
                        </div>
                        <div className="flex flex-col divide-y divide-outline-variant">
                          {analyzedItems.map((it, i) => (
                            <div
                              key={`${it.name}-${i}`}
                              className="py-2 flex items-center justify-between gap-2"
                            >
                              <span className="font-body text-sm text-on-surface truncate">
                                {it.name}
                              </span>
                              <span className="font-mono text-xs text-on-surface-variant tabular-nums shrink-0">
                                {it.kcal} kcal
                              </span>
                            </div>
                          ))}
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-2 font-label text-[11px] font-medium text-on-surface-variant tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-brand-lime" />
                              {analyzedTotals.p}g P
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-brand-coral" />
                              {analyzedTotals.c}g C
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-brand-sky" />
                              {analyzedTotals.f}g F
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={handleLogAnalyzed}
                            className="h-9 px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold shrink-0 hover:bg-secondary active:scale-95 transition-all duration-100"
                          >
                            Log to {activeSlotLabel}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Section Heading + Filter Button */}
              <div className="flex items-center justify-between gap-2 pt-1">
                <h2 className="font-headline text-xl font-semibold text-on-surface">
                  {query.trim() ? 'Results' : SECTION_TITLES[activeTab]}
                </h2>
                <button
                  type="button"
                  onClick={() => setVerifiedOnly((prev) => !prev)}
                  aria-label="Filter verified foods"
                  aria-pressed={verifiedOnly}
                  className={`w-10 h-10 rounded-full border flex items-center justify-center active:scale-95 transition-colors duration-100 shrink-0 ${
                    verifiedOnly
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-surface text-on-surface border-outline-variant hover:bg-surface-container-low'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* Food List or Empty State */}
              {filteredItems.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-surface-container-highest p-6 flex flex-col items-center text-center gap-2">
                  <span className="font-title text-[15px] font-semibold text-on-surface">
                    {query.trim() ? `Nothing found for “${query.trim()}”` : 'No matching foods'}
                  </span>
                  <span className="font-label text-xs text-on-surface-variant">
                    Try another spelling, or add it yourself.
                  </span>
                  <button
                    type="button"
                    onClick={() => setSubView('quick-add')}
                    className="mt-1 h-10 px-4 rounded-full bg-primary text-brand-lime font-label text-sm font-semibold active:scale-95 transition-transform duration-100"
                  >
                    {query.trim() ? `Quick add “${query.trim()}”` : 'Quick add'}
                  </button>
                </div>
              ) : (
                <section aria-label="Foods" className="flex flex-col gap-2">
                  {filteredItems.map((item) => {
                    const isJustAdded = justLoggedId === item.id;
                    const highlight = isJustAdded ? getNutritionHighlight(item) : null;
                    const pillTone =
                      highlight?.kind === 'protein'
                        ? 'bg-brand-lime/25 border-brand-lime/50'
                        : highlight?.kind === 'fat'
                        ? 'bg-water-tint border-brand-sky/40'
                        : highlight?.kind === 'carbs'
                        ? 'bg-brand-coral/12 border-brand-coral/30'
                        : 'bg-surface-container-low border-outline-variant';

                    return (
                      <article
                        key={item.id}
                        className="rounded-2xl bg-surface px-4 py-3 border border-outline-variant flex flex-col transition-all duration-150"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                                {item.name}
                              </span>
                              {item.verified && (
                                <span
                                  aria-label="Verified"
                                  className="w-4 h-4 rounded-full bg-primary text-brand-lime inline-flex items-center justify-center shrink-0"
                                >
                                  <Check className="w-2.5 h-2.5" strokeWidth={3} aria-hidden="true" />
                                </span>
                              )}
                            </div>
                            <span className="font-label text-xs text-on-surface-variant tabular-nums">
                              <strong className="font-mono text-xs font-semibold text-on-surface">
                                {item.kcal}
                              </strong>{' '}
                              kcal · {item.serving}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {item.savedId && (
                              <button
                                type="button"
                                onClick={() => removeSavedMeal(item.savedId!)}
                                aria-label={`Remove saved ${item.name}`}
                                className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:text-brand-coral"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDirectLogFood(item)}
                              aria-label={`Log ${item.name}`}
                              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 active:scale-95 transition-colors duration-100 ${
                                isJustAdded
                                  ? 'bg-primary text-brand-lime'
                                  : 'border border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container'
                              }`}
                            >
                              {isJustAdded ? (
                                <Check className="w-5 h-5" aria-hidden="true" />
                              ) : (
                                <Plus className="w-5 h-5" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        </div>

                        {highlight && (
                          <div className="mt-2.5 pt-2.5 border-t border-outline-variant flex items-center">
                            <div
                              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 max-w-full ${pillTone}`}
                            >
                              {highlight.kind === 'protein' && (
                                <span
                                  className="macro-icon-mask macro-icon-protein w-3.5 h-3.5 bg-brand-green shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              {highlight.kind === 'fat' && (
                                <span
                                  className="macro-icon-mask macro-icon-fat w-3.5 h-3.5 bg-brand-blue-dark shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              {highlight.kind === 'carbs' && (
                                <span
                                  className="macro-icon-mask macro-icon-carbs w-3.5 h-3.5 bg-brand-coral shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              {highlight.kind === 'balanced' && (
                                <Sparkles className="w-3.5 h-3.5 text-on-surface shrink-0" aria-hidden="true" />
                              )}
                              <span className="font-label text-xs text-on-surface truncate">
                                <strong className="font-semibold">{highlight.headline}</strong>{' '}
                                <span className="text-on-surface-variant">{highlight.detail}</span>
                              </span>
                            </div>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </section>
              )}
            </main>

            {/* Small Food Logged Pill Button */}
            {foodLoggedVisible && (
              <div className="fixed bottom-10 left-1/2 lg:left-[calc(50%+8rem)] -translate-x-1/2 z-20">
                <button
                  type="button"
                  onClick={() => setFoodLoggedVisible(false)}
                  className="rounded-full bg-primary text-on-primary px-4 py-2 shadow-lg inline-flex items-center gap-1.5 font-label text-xs font-semibold active:scale-95 transition-all duration-100 whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5 text-brand-lime" strokeWidth={2.5} aria-hidden="true" />
                  <span>Food logged!</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
