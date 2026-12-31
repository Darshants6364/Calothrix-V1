import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  BadgeCheck,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  Pencil,
  Play,
  Plus,
  PlusCircle,
  Share,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { openExternalUrlOnNative } from '../utils/openExternalUrl';
import { FoodDetailView } from '../components/food-library/FoodDetailView';
import { ShareFoodModal, type ShareFoodPayload } from '../components/ShareFoodModal';
import {
  addDays,
  formatRelativeDateLabel,
  parseISODate,
  toISODate,
  useAndroidBackHandler,
  useCalothrix,
} from '../context/CalothrixContext';
import type { MealEntry, MealSlot, TrainerRecipe } from '../types/calothrix';
import { normalizeExternalHttpUrl } from '../utils/recipeMedia';

function inferRecipeSlot(recipe: TrainerRecipe): MealSlot {
  if (recipe.slot) return recipe.slot;
  const lower = recipe.tag.toLowerCase();
  if (lower.includes('breakfast') || lower.includes('morning')) return 'breakfast';
  if (lower.includes('dinner')) return 'dinner';
  if (lower.includes('snack')) return 'snack';
  return 'lunch';
}

const MEAL_SLOTS: Array<{ slot: MealSlot; name: string }> = [
  { slot: 'breakfast', name: 'Breakfast' },
  { slot: 'lunch', name: 'Lunch' },
  { slot: 'dinner', name: 'Dinner' },
  { slot: 'snack', name: 'Snacks' },
];

const MONTHS_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const CIRCUMFERENCE = 257.6;

function computeDayMacroSummary(meals: MealEntry[]) {
  const totals = meals.reduce(
    (acc, m) => ({
      kcal: acc.kcal + m.kcal,
      protein: acc.protein + m.protein,
      carbs: acc.carbs + m.carbs,
      fat: acc.fat + m.fat,
    }),
    { kcal: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const { kcal, protein, carbs, fat } = totals;
  const macroCal = protein * 4 + carbs * 4 + fat * 9;
  if (macroCal <= 0) {
    return {
      kcal,
      protein,
      carbs,
      fat,
      pPct: 0,
      cPct: 0,
      fPct: 0,
      pLen: 0,
      cLen: 0,
      fLen: 0,
      cOffset: 0,
      fOffset: 0,
    };
  }

  const cPct = Math.round(((carbs * 4) / macroCal) * 100);
  const fPct = Math.round(((fat * 9) / macroCal) * 100);
  const pPct = Math.max(0, 100 - cPct - fPct);

  const gap = 5;
  const pLen = Math.max(0, (pPct / 100) * CIRCUMFERENCE - gap);
  const cLen = Math.max(0, (cPct / 100) * CIRCUMFERENCE - gap);
  const fLen = Math.max(0, (fPct / 100) * CIRCUMFERENCE - gap);

  return {
    kcal,
    protein,
    carbs,
    fat,
    pPct,
    cPct,
    fPct,
    pLen,
    cLen,
    fLen,
    cOffset: -((pPct / 100) * CIRCUMFERENCE),
    fOffset: -(((pPct + cPct) / 100) * CIRCUMFERENCE),
  };
}

export function DailyDiaryPage() {
  const {
    todayDate,
    todayISO,
    diaryDays,
    selectedDateISO,
    setSelectedDateISO,
    mealsByDate,
    currentDayMeals,
    diaryFocusSlot,
    setDiaryFocusSlot,
    logMeal,
    updateMeal,
    removeMeal,
    saveSelectedMeals,
    openMealLogger,
    navigateTo,
    trainerConnected,
    trainerProfile,
    trainerRecipes,
    showToast,
  } = useCalothrix();

  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [copyMenuOpen, setCopyMenuOpen] = useState(false);
  const [calOpen, setCalOpen] = useState(false);
  const [calYear, setCalYear] = useState(() => todayDate.getFullYear());
  const [calMonth, setCalMonth] = useState(() => todayDate.getMonth());
  const [calMode, setCalMode] = useState<'days' | 'months' | 'years'>('days');
  const [isMouseDragging, setIsMouseDragging] = useState(false);
  const [shareFood, setShareFood] = useState<ShareFoodPayload | null>(null);
  const [expandedCoachSlots, setExpandedCoachSlots] = useState<Record<string, boolean>>({});
  const [inspectedCoachRecipe, setInspectedCoachRecipe] = useState<{
    recipe: TrainerRecipe;
    dateISO: string;
    slot: MealSlot;
    slotLabel: string;
  } | null>(null);
  const [inspectedLoggedMeal, setInspectedLoggedMeal] = useState<{
    entry: MealEntry;
    dateISO: string;
  } | null>(null);
  const [brokenCoachImgs, setBrokenCoachImgs] = useState<Record<string, boolean>>({});

  const copyRef = useRef<HTMLDivElement>(null);
  const calRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<Record<string, HTMLElement | null>>({});

  const carouselRef = useRef<HTMLDivElement>(null);
  const hasRestoredSlideRef = useRef(false);
  const programmaticTargetRef = useRef<number | null>(null);
  const programmaticTimerRef = useRef<number | null>(null);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startScrollLeft: number;
    draggingHorizontally: boolean;
  } | null>(null);

  const selectedDayIndex = useMemo(() => {
    const idx = diaryDays.findIndex((d) => d.dateISO === selectedDateISO);
    return idx >= 0 ? idx : diaryDays.length - 1;
  }, [diaryDays, selectedDateISO]);

  const restoreDaySlideInstantly = (idx: number) => {
    const el = carouselRef.current;
    if (!el || !el.clientWidth) return false;
    programmaticTargetRef.current = idx;
    el.scrollLeft = idx * el.clientWidth;
    window.requestAnimationFrame(() => {
      if (carouselRef.current && carouselRef.current.clientWidth) {
        carouselRef.current.scrollLeft = idx * carouselRef.current.clientWidth;
      }
      programmaticTargetRef.current = null;
    });
    return true;
  };

  // Restore exact selected day slide instantly on mount & when exiting Edit mode
  useLayoutEffect(() => {
    if (isEditMode) {
      hasRestoredSlideRef.current = false;
      return;
    }
    if (restoreDaySlideInstantly(selectedDayIndex)) {
      hasRestoredSlideRef.current = true;
      return;
    }
    const raf = window.requestAnimationFrame(() => {
      restoreDaySlideInstantly(selectedDayIndex);
      hasRestoredSlideRef.current = true;
    });
    return () => window.cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditMode]);

  // Smoothly slide when selectedDay changes via header arrows or calendar picker
  useEffect(() => {
    if (isEditMode || !hasRestoredSlideRef.current) return;
    const el = carouselRef.current;
    if (!el || !el.clientWidth) return;
    const targetLeft = selectedDayIndex * el.clientWidth;
    if (Math.abs(el.scrollLeft - targetLeft) > 8) {
      programmaticTargetRef.current = selectedDayIndex;
      if (programmaticTimerRef.current) window.clearTimeout(programmaticTimerRef.current);
      el.scrollTo({ left: targetLeft, behavior: 'smooth' });
      programmaticTimerRef.current = window.setTimeout(() => {
        programmaticTargetRef.current = null;
      }, 450);
    }
  }, [selectedDayIndex, isEditMode]);

  useEffect(() => {
    return () => {
      if (programmaticTimerRef.current) window.clearTimeout(programmaticTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!diaryFocusSlot || diaryFocusSlot === 'breakfast') return;
    const el = slotRefs.current[`${selectedDateISO}-${diaryFocusSlot}`];
    if (el) {
      window.setTimeout(() => {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 80);
    }
    setDiaryFocusSlot(null);
  }, [diaryFocusSlot, selectedDateISO, setDiaryFocusSlot]);

  useAndroidBackHandler(
    Boolean(copyMenuOpen || calOpen),
    () => {
      if (copyMenuOpen) {
        setCopyMenuOpen(false);
        return true;
      }
      if (calOpen) {
        setCalOpen(false);
        return true;
      }
      return false;
    },
    0
  );

  useAndroidBackHandler(
    Boolean(shareFood || inspectedLoggedMeal || inspectedCoachRecipe || isEditMode),
    () => {
      if (shareFood) {
        setShareFood(null);
        return true;
      }
      if (inspectedLoggedMeal) {
        setInspectedLoggedMeal(null);
        return true;
      }
      if (inspectedCoachRecipe) {
        setInspectedCoachRecipe(null);
        return true;
      }
      if (isEditMode) {
        setIsEditMode(false);
        setSelectedIds({});
        return true;
      }
      return false;
    },
    -10
  );

  useEffect(() => {
    if (!copyMenuOpen && !calOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (copyMenuOpen && copyRef.current && !copyRef.current.contains(e.target as Node)) {
        setCopyMenuOpen(false);
      }
      if (calOpen && calRef.current && !calRef.current.contains(e.target as Node)) {
        setCalOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCopyMenuOpen(false);
        setCalOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [copyMenuOpen, calOpen]);

  const handleScrollCarousel = () => {
    const el = carouselRef.current;
    if (!el || !el.clientWidth || isMouseDragging) return;
    if (programmaticTargetRef.current !== null) {
      const targetLeft = programmaticTargetRef.current * el.clientWidth;
      if (Math.abs(el.scrollLeft - targetLeft) < 4) {
        programmaticTargetRef.current = null;
      }
      return;
    }
    const idx = Math.max(0, Math.min(diaryDays.length - 1, Math.round(el.scrollLeft / el.clientWidth)));
    const nextISO = diaryDays[idx]?.dateISO;
    if (nextISO !== undefined && nextISO !== selectedDateISO) {
      setSelectedDateISO(nextISO);
      setCopyMenuOpen(false);
    }
  };

  const slideToDayIndex = (idx: number) => {
    const clampedIdx = Math.max(0, Math.min(diaryDays.length - 1, idx));
    const targetISO = diaryDays[clampedIdx]?.dateISO;
    const el = carouselRef.current;
    if (targetISO !== undefined && targetISO !== selectedDateISO) {
      setSelectedDateISO(targetISO);
    }
    if (el && el.clientWidth) {
      programmaticTargetRef.current = clampedIdx;
      if (programmaticTimerRef.current) window.clearTimeout(programmaticTimerRef.current);
      el.scrollTo({ left: clampedIdx * el.clientWidth, behavior: 'smooth' });
      programmaticTimerRef.current = window.setTimeout(() => {
        programmaticTargetRef.current = null;
      }, 450);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || isEditMode) return;
    const target = e.target as HTMLElement;
    if (target.closest('button, a, input, select, textarea, [role="menu"]')) return;
    const el = carouselRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startScrollLeft: el.scrollLeft,
      draggingHorizontally: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const el = carouselRef.current;
    if (!drag || !drag.active || !el) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.draggingHorizontally) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        drag.draggingHorizontally = true;
        setIsMouseDragging(true);
        setCopyMenuOpen(false);
      } else if (Math.abs(dy) > 10) {
        dragStateRef.current = null;
        return;
      }
    }
    if (drag.draggingHorizontally) {
      el.scrollLeft = drag.startScrollLeft - dx;
    }
  };

  const finishMouseDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const el = carouselRef.current;
    dragStateRef.current = null;
    if (!drag || !drag.draggingHorizontally || !el || !el.clientWidth) {
      setIsMouseDragging(false);
      return;
    }
    const dx = e.clientX - drag.startX;
    let targetIdx = Math.round(el.scrollLeft / el.clientWidth);
    if (dx < -48) {
      targetIdx = Math.min(diaryDays.length - 1, selectedDayIndex + 1);
    } else if (dx > 48) {
      targetIdx = Math.max(0, selectedDayIndex - 1);
    }
    setIsMouseDragging(false);
    slideToDayIndex(targetIdx);
  };

  const selectedCount = useMemo(
    () => Object.values(selectedIds).filter(Boolean).length,
    [selectedIds]
  );

  const yesterdayMeal = useMemo(() => {
    const prevISO = toISODate(addDays(parseISODate(selectedDateISO), -1));
    const prev = mealsByDate[prevISO] ?? [];
    return prev.find((m) => m.slot === 'lunch') ?? prev[0] ?? null;
  }, [mealsByDate, selectedDateISO]);

  const threeDaysAgoMeal = useMemo(() => {
    const targetISO = toISODate(addDays(parseISODate(selectedDateISO), -3));
    const prev = mealsByDate[targetISO] ?? [];
    return prev.find((m) => m.slot === 'dinner') ?? prev[0] ?? null;
  }, [mealsByDate, selectedDateISO]);

  const threeDaysAgoLabel = useMemo(() => {
    const target = addDays(parseISODate(selectedDateISO), -3);
    const weekdaysShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
    return `${weekdaysShort[target.getDay()]} ${target.getDate()} ${MONTHS_SHORT[target.getMonth()]}`;
  }, [selectedDateISO]);

  const handleCopyPreset = (preset: 'yesterday' | 'threeDaysAgo') => {
    const source = preset === 'yesterday' ? yesterdayMeal : threeDaysAgoMeal;
    if (!source) {
      showToast('No logged meals to copy from that day');
      setCopyMenuOpen(false);
      return;
    }
    logMeal({
      slot: source.slot,
      title: source.title,
      itemsSummary: source.itemsSummary,
      kcal: source.kcal,
      protein: source.protein,
      carbs: source.carbs,
      fat: source.fat,
      fibre: source.fibre,
    });
    setCopyMenuOpen(false);
  };

  const handleSaveSelected = () => {
    const selectedItems = currentDayMeals.filter((m) => !!selectedIds[m.id]);
    if (selectedItems.length === 0) return;
    saveSelectedMeals(selectedItems);
    setSelectedIds({});
  };

  const handleRemoveSelected = () => {
    const idsToDelete = Object.keys(selectedIds).filter((id) => selectedIds[id]);
    idsToDelete.forEach((id) => removeMeal(id));
    setSelectedIds({});
    if (idsToDelete.length > 0) {
      showToast(`Deleted ${idsToDelete.length} ${idsToDelete.length === 1 ? 'item' : 'items'}`);
    }
  };

  const toggleItem = (id: string, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = { ...prev };
      if (checked) next[id] = true;
      else delete next[id];
      return next;
    });
  };

  const toggleMealGroup = (items: MealEntry[], checked: boolean) => {
    setSelectedIds((prev) => {
      const next = { ...prev };
      items.forEach((it) => {
        if (checked) next[it.id] = true;
        else delete next[it.id];
      });
      return next;
    });
  };

  const daysInCalMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const firstDayOffset = new Date(calYear, calMonth, 1).getDay();

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface-page text-on-surface flex flex-col">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-2xl mx-auto flex flex-col relative">
        {/* Top Header: View Mode vs Edit Mode */}
        {!isEditMode ? (
          <header className="sticky top-0 z-20 bg-surface-page/95 backdrop-blur-md px-4 sm:px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-2 grid grid-cols-[1fr_auto_1fr] items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => navigateTo('today')}
              aria-label="Back to Today"
              className="justify-self-start w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>

            <div ref={calRef} className="justify-self-center min-w-0 relative flex items-center gap-0.5 sm:gap-1">
              <button
                type="button"
                onClick={() => slideToDayIndex(selectedDayIndex - 1)}
                disabled={selectedDayIndex <= 0}
                aria-label="Previous day"
                className="w-11 h-11 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant disabled:opacity-35 active:scale-95 transition-all duration-100 shrink-0"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!calOpen) {
                    const sel = parseISODate(selectedDateISO);
                    setCalYear(sel.getFullYear());
                    setCalMonth(sel.getMonth());
                    setCalMode('days');
                  }
                  setCalOpen((prev) => !prev);
                }}
                aria-haspopup="dialog"
                aria-expanded={calOpen}
                className="min-h-[44px] inline-flex items-center gap-1 px-1.5 sm:px-2.5 py-1 rounded-full hover:bg-surface-container active:scale-95 transition-all duration-100 min-w-0"
              >
                <span className="font-title text-base sm:text-lg font-semibold text-on-surface truncate max-w-[38vw] sm:max-w-none">
                  {formatRelativeDateLabel(selectedDateISO, todayDate)}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-on-surface-variant shrink-0 transition-transform duration-100 ${
                    calOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              <button
                type="button"
                onClick={() => slideToDayIndex(selectedDayIndex + 1)}
                disabled={selectedDayIndex >= diaryDays.length - 1}
                aria-label="Next day"
                className="w-11 h-11 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface-variant disabled:opacity-35 active:scale-95 transition-all duration-100 shrink-0"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>

              {/* Compact Calendar Popover */}
              {calOpen && (() => {
                const yearGridStart = Math.floor(calYear / 12) * 12;
                const isNextDisabled =
                  calMode === 'days'
                    ? calYear > todayDate.getFullYear() ||
                      (calYear === todayDate.getFullYear() && calMonth >= todayDate.getMonth())
                    : calMode === 'months'
                    ? calYear >= todayDate.getFullYear()
                    : yearGridStart + 11 >= todayDate.getFullYear();

                return (
                <div
                  role="dialog"
                  aria-label="Pick a day"
                  className="absolute top-full left-1/2 -translate-x-1/2 mt-1.5 w-[min(17.5rem,calc(100vw-2rem))] rounded-2xl bg-surface border border-outline-variant p-3 shadow-lg z-40 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      aria-label={
                        calMode === 'days'
                          ? 'Previous month'
                          : calMode === 'months'
                          ? 'Previous year'
                          : 'Previous years'
                      }
                      onClick={() => {
                        if (calMode === 'days') {
                          if (calMonth === 0) {
                            setCalMonth(11);
                            setCalYear((y) => y - 1);
                          } else {
                            setCalMonth((m) => m - 1);
                          }
                        } else if (calMode === 'months') {
                          setCalYear((y) => y - 1);
                        } else {
                          setCalYear((y) => y - 12);
                        }
                      }}
                      className="w-11 h-11 rounded-full hover:bg-surface-container-low flex items-center justify-center text-on-surface"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCalMode((prev) =>
                          prev === 'days' ? 'months' : prev === 'months' ? 'years' : 'days'
                        )
                      }
                      className="min-h-[44px] px-3 rounded-full font-label text-sm font-semibold text-on-surface hover:bg-surface-container-low"
                    >
                      {calMode === 'days'
                        ? `${MONTHS_FULL[calMonth]} ${calYear}`
                        : calMode === 'months'
                        ? `${calYear}`
                        : `${yearGridStart} – ${yearGridStart + 11}`}
                    </button>
                    <button
                      type="button"
                      disabled={isNextDisabled}
                      aria-label={
                        calMode === 'days'
                          ? 'Next month'
                          : calMode === 'months'
                          ? 'Next year'
                          : 'Next years'
                      }
                      onClick={() => {
                        if (isNextDisabled) return;
                        if (calMode === 'days') {
                          if (calMonth === 11) {
                            setCalMonth(0);
                            setCalYear((y) => y + 1);
                          } else {
                            setCalMonth((m) => m + 1);
                          }
                        } else if (calMode === 'months') {
                          setCalYear((y) => Math.min(todayDate.getFullYear(), y + 1));
                        } else {
                          setCalYear((y) => Math.min(todayDate.getFullYear(), y + 12));
                        }
                      }}
                      className="w-11 h-11 rounded-full hover:bg-surface-container-low flex items-center justify-center text-on-surface disabled:opacity-35 disabled:pointer-events-none"
                    >
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  {calMode === 'days' && (
                    <div className="grid grid-cols-7 gap-0.5 text-center">
                      {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((wd, idx) => (
                        <span
                          key={`${wd}-${idx}`}
                          className="font-label text-[11px] font-medium text-on-surface-variant py-0.5"
                        >
                          {wd}
                        </span>
                      ))}
                      {Array.from({ length: firstDayOffset }).map((_, i) => (
                        <span key={`empty-${i}`} />
                      ))}
                      {Array.from({ length: daysInCalMonth }, (_, i) => i + 1).map((d) => {
                        const cellISO = toISODate(new Date(calYear, calMonth, d));
                        const isFutureCell = cellISO > todayISO;
                        const matchingDay = diaryDays.find((item) => item.dateISO === cellISO);
                        const isAvailable = !!matchingDay && !isFutureCell;
                        const isSelected = cellISO === selectedDateISO;
                        return (
                          <button
                            key={d}
                            type="button"
                            disabled={isFutureCell}
                            onClick={() => {
                              if (isFutureCell) return;
                              if (isAvailable) {
                                setSelectedDateISO(cellISO);
                              } else {
                                showToast(`No logged diary for ${d} ${MONTHS_SHORT[calMonth]} ${calYear}`);
                              }
                              setCalOpen(false);
                            }}
                            className={`h-9 rounded-lg flex items-center justify-center font-label text-[11px] tabular-nums transition-colors ${
                              isSelected
                                ? 'bg-primary text-on-primary font-semibold'
                                : isFutureCell
                                ? 'text-on-surface-variant/35 cursor-default'
                                : isAvailable
                                ? 'text-on-surface font-semibold hover:bg-surface-container-low'
                                : 'text-on-surface-variant/60 hover:bg-surface-container-low'
                            }`}
                          >
                            {d}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {calMode === 'months' && (
                    <div className="grid grid-cols-3 gap-1.5">
                      {MONTHS_SHORT.map((mName, idx) => {
                        const isFutureMonth =
                          calYear > todayDate.getFullYear() ||
                          (calYear === todayDate.getFullYear() && idx > todayDate.getMonth());
                        return (
                          <button
                            key={mName}
                            type="button"
                            disabled={isFutureMonth}
                            onClick={() => {
                              if (isFutureMonth) return;
                              setCalMonth(idx);
                              setCalMode('days');
                            }}
                            className={`py-2 rounded-lg font-label text-xs font-semibold transition-colors ${
                              idx === calMonth
                                ? 'bg-primary text-on-primary'
                                : isFutureMonth
                                ? 'text-on-surface-variant/35 cursor-default'
                                : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                            }`}
                          >
                            {mName}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {calMode === 'years' && (
                    <div className="grid grid-cols-3 gap-1.5">
                      {Array.from({ length: 12 }, (_, i) => yearGridStart + i).map((yr) => {
                        const isFutureYear = yr > todayDate.getFullYear();
                        return (
                          <button
                            key={yr}
                            type="button"
                            disabled={isFutureYear}
                            onClick={() => {
                              if (isFutureYear) return;
                              setCalYear(yr);
                              if (yr === todayDate.getFullYear() && calMonth > todayDate.getMonth()) {
                                setCalMonth(todayDate.getMonth());
                              }
                              setCalMode('months');
                            }}
                            className={`py-2 rounded-lg font-mono text-xs font-semibold tabular-nums transition-colors ${
                              yr === calYear
                                ? 'bg-primary text-on-primary'
                                : isFutureYear
                                ? 'text-on-surface-variant/35 cursor-default'
                                : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                            }`}
                          >
                            {yr}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                );
              })()}
            </div>

            <div className="justify-self-end w-11 h-11 shrink-0" aria-hidden="true" />
          </header>
        ) : (
          <header className="sticky top-0 z-20 bg-surface-page/95 backdrop-blur-md px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setIsEditMode(false);
                setSelectedIds({});
              }}
              aria-label="Cancel editing"
              className="justify-self-start w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>

            <span className="justify-self-center font-title text-lg font-semibold text-on-surface">Edit diary</span>

            <button
              type="button"
              onClick={() => {
                setIsEditMode(false);
                setSelectedIds({});
              }}
              className="justify-self-end min-h-[44px] px-4 py-2 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-95 transition-all duration-100 shrink-0"
            >
              Done
            </button>
          </header>
        )}

        {/* Main Content */}
        {isEditMode ? (
          <main className="flex-1 px-4 sm:px-5 pt-1 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-12 flex flex-col gap-4">
            <section aria-label="Meals" className="flex flex-col gap-2.5">
              {MEAL_SLOTS.map((slotDef) => {
                const items = currentDayMeals.filter((m) => m.slot === slotDef.slot);
                const hasItems = items.length > 0;
                const mealTotals = items.reduce(
                  (acc, it) => ({
                    kcal: acc.kcal + it.kcal,
                    p: acc.p + it.protein,
                    c: acc.c + it.carbs,
                    f: acc.f + it.fat,
                  }),
                  { kcal: 0, p: 0, c: 0, f: 0 }
                );
                const allChecked = hasItems && items.every((it) => !!selectedIds[it.id]);

                if (!hasItems) {
                  return (
                    <article
                      key={slotDef.slot}
                      className="rounded-2xl bg-surface border border-outline-variant p-4 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="checkbox"
                          disabled
                          aria-label={`Select ${slotDef.name}`}
                          className="w-5 h-5 rounded border-outline-variant text-primary opacity-40"
                        />
                        <h2 className="font-title text-lg font-semibold text-on-surface">
                          {slotDef.name}
                        </h2>
                      </div>
                    </article>
                  );
                }

                return (
                  <article
                    key={slotDef.slot}
                    className="rounded-2xl bg-surface border border-outline-variant p-4 flex flex-col gap-2.5"
                  >
                    <label className="flex items-start justify-between gap-2 cursor-pointer">
                      <div className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={allChecked}
                          onChange={(e) => toggleMealGroup(items, e.target.checked)}
                          aria-label={`Select all in ${slotDef.name}`}
                          className="mt-1 w-5 h-5 rounded border-outline text-primary focus:ring-primary shrink-0"
                        />
                        <div className="flex flex-col gap-0.5">
                          <h2 className="font-title text-lg font-semibold text-on-surface">
                            {slotDef.name}
                          </h2>
                          <p className="font-label text-xs font-semibold text-on-surface-variant tabular-nums">
                            P {Math.round(mealTotals.p)}g &nbsp; C {Math.round(mealTotals.c)}g &nbsp; F{' '}
                            {Math.round(mealTotals.f)}g
                          </p>
                        </div>
                      </div>
                      <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums shrink-0">
                        {mealTotals.kcal} kcal
                      </span>
                    </label>

                    <div className="border-t border-outline-variant" />

                    <div className="flex flex-col divide-y divide-outline-variant/60">
                      {items.map((item) => {
                        const checked = !!selectedIds[item.id];
                        return (
                          <label
                            key={item.id}
                            className="flex items-center justify-between gap-2 py-2.5 min-h-[44px] cursor-pointer active:bg-surface-container-low/60 transition-colors"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => toggleItem(item.id, e.target.checked)}
                                aria-label={`Select ${item.itemsSummary}`}
                                className="w-5 h-5 rounded border-outline text-primary focus:ring-primary shrink-0"
                              />
                              <div className="flex flex-col min-w-0">
                                <div className="flex items-center gap-1 min-w-0">
                                  <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                                    {item.itemsSummary}
                                  </span>
                                  <BadgeCheck
                                    className="w-4 h-4 text-brand-green shrink-0"
                                    aria-label="Verified"
                                  />
                                </div>
                                <span className="font-body text-xs text-on-surface-variant tabular-nums truncate">
                                  P {item.protein}g · C {item.carbs}g · F {item.fat}g
                                </span>
                              </div>
                            </div>

                            <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums shrink-0">
                              {item.kcal}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </article>
                );
              })}
            </section>
          </main>
        ) : (
          <main
            ref={carouselRef}
            onScroll={handleScrollCarousel}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishMouseDrag}
            onPointerCancel={finishMouseDrag}
            className={`flex-1 w-full flex items-start overflow-x-auto no-scrollbar select-none ${
              isMouseDragging ? 'cursor-grabbing' : 'snap-x snap-mandatory'
            }`}
          >
            {diaryDays.map((day) => {
              const dayMeals = mealsByDate[day.dateISO] ?? [];
              const macroSummary = computeDayMacroSummary(dayMeals);
              const isCurrentSlide = day.dateISO === selectedDateISO;

              return (
                <div
                  key={day.dateISO}
                  className="w-full shrink-0 snap-center px-4 sm:px-5 pt-1 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:pb-12 flex flex-col gap-4"
                >
                  {/* Daily Macro Summary Card & Actions */}
                  <section aria-label={`${day.label} macro summary`} className="flex flex-col gap-2.5">
                    <article className="rounded-2xl bg-surface p-4 border border-outline-variant flex flex-col items-center gap-4">
                      {/* Segmented Donut Ring */}
                      <div className="relative w-24 h-24 flex items-center justify-center shrink-0">
                        <svg viewBox="0 0 100 100" className="w-24 h-24 -rotate-90" aria-hidden="true">
                          <circle cx="50" cy="50" r="41" fill="none" stroke="#EDEEF2" strokeWidth="8" />
                          {macroSummary.pLen > 0 && (
                            <circle
                              cx="50"
                              cy="50"
                              r="41"
                              fill="none"
                              stroke="#FF7A66"
                              strokeWidth="8"
                              strokeLinecap="round"
                              strokeDasharray={`${macroSummary.pLen.toFixed(1)} ${CIRCUMFERENCE}`}
                              strokeDashoffset="0"
                              className="transition-all duration-300"
                            />
                          )}
                          {macroSummary.cLen > 0 && (
                            <circle
                              cx="50"
                              cy="50"
                              r="41"
                              fill="none"
                              stroke="#C6F24E"
                              strokeWidth="8"
                              strokeLinecap="round"
                              strokeDasharray={`${macroSummary.cLen.toFixed(1)} ${CIRCUMFERENCE}`}
                              strokeDashoffset={macroSummary.cOffset.toFixed(1)}
                              className="transition-all duration-300"
                            />
                          )}
                          {macroSummary.fLen > 0 && (
                            <circle
                              cx="50"
                              cy="50"
                              r="41"
                              fill="none"
                              stroke="#5BC0FF"
                              strokeWidth="8"
                              strokeLinecap="round"
                              strokeDasharray={`${macroSummary.fLen.toFixed(1)} ${CIRCUMFERENCE}`}
                              strokeDashoffset={macroSummary.fOffset.toFixed(1)}
                              className="transition-all duration-300"
                            />
                          )}
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                          <span className="font-headline text-xl font-bold text-on-surface tabular-nums leading-none">
                            {macroSummary.kcal.toLocaleString()}
                          </span>
                          <span className="font-label text-[11px] font-medium text-on-surface-variant mt-0.5">
                            kcal
                          </span>
                        </div>
                      </div>

                      {/* 3 Macro Columns */}
                      <div className="w-full grid grid-cols-3 gap-2 text-center pt-2 border-t border-outline-variant">
                        <div className="flex flex-col items-center gap-0.5">
                          <span className="font-label text-xs font-semibold text-on-surface-variant tabular-nums">
                            {macroSummary.pPct}%
                          </span>
                          <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
                            {Math.round(macroSummary.protein)} g
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-macro-protein shrink-0" aria-hidden="true" />
                            <span className="font-label text-[11px] font-medium text-on-surface-variant">
                              Protein
                            </span>
                          </span>
                        </div>
                        <div className="flex flex-col items-center gap-0.5">
                          <span className="font-label text-xs font-semibold text-on-surface-variant tabular-nums">
                            {macroSummary.cPct}%
                          </span>
                          <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
                            {Math.round(macroSummary.carbs)} g
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-macro-carbs shrink-0" aria-hidden="true" />
                            <span className="font-label text-[11px] font-medium text-on-surface-variant">
                              Carbs
                            </span>
                          </span>
                        </div>
                        <div className="flex flex-col items-center gap-0.5">
                          <span className="font-label text-xs font-semibold text-on-surface-variant tabular-nums">
                            {macroSummary.fPct}%
                          </span>
                          <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
                            {Math.round(macroSummary.fat)} g
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-macro-fat shrink-0" aria-hidden="true" />
                            <span className="font-label text-[11px] font-medium text-on-surface-variant">
                              Fat
                            </span>
                          </span>
                        </div>
                      </div>
                    </article>

                    {/* Copy from & Edit Row */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <div ref={isCurrentSlide ? copyRef : undefined} className="relative">
                        <button
                          type="button"
                          onClick={() => {
                            if (!isCurrentSlide) setSelectedDateISO(day.dateISO);
                            setCopyMenuOpen((prev) => !prev);
                          }}
                          aria-haspopup="menu"
                          aria-expanded={isCurrentSlide && copyMenuOpen}
                          className="w-full rounded-2xl bg-surface border border-outline-variant py-3 px-4 flex flex-col items-center justify-center gap-1 hover:bg-surface-container-low active:scale-95 transition-all duration-100"
                        >
                          <Copy className="w-[18px] h-[18px] text-on-surface" aria-hidden="true" />
                          <span className="font-label text-sm font-semibold text-on-surface">
                            Copy from
                          </span>
                        </button>

                        {isCurrentSlide && copyMenuOpen && (
                          <div
                            role="menu"
                            aria-label="Copy meals from"
                            className="absolute top-full left-0 mt-1.5 w-[min(16rem,calc(100vw-2rem))] rounded-2xl bg-surface border border-outline-variant p-1.5 shadow-lg z-30 flex flex-col gap-0.5"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              disabled={!yesterdayMeal}
                              onClick={() => handleCopyPreset('yesterday')}
                              className="w-full rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low active:scale-[0.98] transition-all duration-100 disabled:opacity-50 disabled:pointer-events-none"
                            >
                              <div className="flex flex-col min-w-0">
                                <span className="font-label text-sm font-semibold text-on-surface">
                                  Yesterday
                                </span>
                                <span className="font-label text-[11px] text-on-surface-variant truncate">
                                  {yesterdayMeal
                                    ? `${yesterdayMeal.title} · ${yesterdayMeal.kcal} kcal`
                                    : 'No meals logged'}
                                </span>
                              </div>
                              <PlusCircle className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                            </button>

                            <button
                              type="button"
                              role="menuitem"
                              disabled={!threeDaysAgoMeal}
                              onClick={() => handleCopyPreset('threeDaysAgo')}
                              className="w-full rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low active:scale-[0.98] transition-all duration-100 disabled:opacity-50 disabled:pointer-events-none"
                            >
                              <div className="flex flex-col min-w-0">
                                <span className="font-label text-sm font-semibold text-on-surface">
                                  {threeDaysAgoLabel}
                                </span>
                                <span className="font-label text-[11px] text-on-surface-variant truncate">
                                  {threeDaysAgoMeal
                                    ? `${threeDaysAgoMeal.title} · ${threeDaysAgoMeal.kcal} kcal`
                                    : 'No meals logged'}
                                </span>
                              </div>
                              <PlusCircle className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          if (!isCurrentSlide) setSelectedDateISO(day.dateISO);
                          setIsEditMode(true);
                          setSelectedIds({});
                          setCopyMenuOpen(false);
                        }}
                        className="rounded-2xl bg-surface border border-outline-variant py-3 px-4 flex flex-col items-center justify-center gap-1 hover:bg-surface-container-low active:scale-95 transition-all duration-100"
                      >
                        <Pencil className="w-[18px] h-[18px] text-on-surface" aria-hidden="true" />
                        <span className="font-label text-sm font-semibold text-on-surface">Edit</span>
                      </button>
                    </div>
                  </section>

                  {/* Meal Cards Container */}
                  <section aria-label={`${day.label} meals`} className="flex flex-col gap-2.5">
                    {MEAL_SLOTS.map((slotDef) => {
                      const items = dayMeals.filter((m) => m.slot === slotDef.slot);
                      const hasItems = items.length > 0;
                      const mealTotals = items.reduce(
                        (acc, it) => ({
                          kcal: acc.kcal + it.kcal,
                          p: acc.p + it.protein,
                          c: acc.c + it.carbs,
                          f: acc.f + it.fat,
                        }),
                        { kcal: 0, p: 0, c: 0, f: 0 }
                      );
                      const coachOptions = trainerConnected
                        ? trainerRecipes.filter((r) => inferRecipeSlot(r) === slotDef.slot)
                        : [];
                      const slotExpandKey = `${day.dateISO}-${slotDef.slot}`;
                      const showCoachWhenLogged = Boolean(expandedCoachSlots[slotExpandKey]);

                      const handleLogCoachOption = (recipe: TrainerRecipe) => {
                        if (!isCurrentSlide) setSelectedDateISO(day.dateISO);
                        logMeal(
                          {
                            slot: slotDef.slot,
                            title: slotDef.name === 'Snacks' ? 'Snack' : slotDef.name,
                            itemsSummary: recipe.name,
                            kcal: recipe.kcal,
                            protein: recipe.protein,
                            carbs: recipe.carbs,
                            fat: recipe.fat,
                            fibre: recipe.fibre,
                          },
                          { dateISO: day.dateISO }
                        );
                      };

                      const renderCoachOptionsBlock = (compactHeader: boolean) => (
                        <div className="pt-2.5 border-t border-outline-variant/80 flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <Sparkles
                                className="w-3.5 h-3.5 text-brand-green shrink-0"
                                aria-hidden="true"
                              />
                              <span className="font-label text-xs font-semibold text-on-surface truncate">
                                {compactHeader
                                  ? `${trainerProfile.name.split(' ')[0]}’s picks`
                                  : `Coach picks · Choose 1`}
                              </span>
                            </div>
                            <span className="px-2 py-0.5 rounded-md bg-surface-container-low border border-outline-variant/80 font-mono text-[10px] font-semibold text-on-surface-variant shrink-0">
                              {coachOptions.length} {coachOptions.length === 1 ? 'meal' : 'meals'}
                            </span>
                          </div>

                          <div className="flex flex-col gap-1.5">
                            {coachOptions.map((recipe) => {
                              const alreadyLogged = items.some(
                                (it) =>
                                  it.itemsSummary.toLowerCase() === recipe.name.toLowerCase()
                              );
                              const hasThumb = Boolean(recipe.imageUrl && !brokenCoachImgs[recipe.id]);
                              const safeYoutubeUrl = normalizeExternalHttpUrl(recipe.youtubeUrl);
                              return (
                                <div
                                  key={recipe.id}
                                  className={`rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2.5 transition-colors ${
                                    alreadyLogged
                                      ? 'bg-brand-lime/15 border-brand-green/35'
                                      : 'bg-surface-container-low/75 border-outline-variant/80'
                                  }`}
                                >
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setInspectedCoachRecipe({
                                        recipe,
                                        dateISO: day.dateISO,
                                        slot: slotDef.slot,
                                        slotLabel:
                                          slotDef.name === 'Snacks' ? 'Snack' : slotDef.name,
                                      })
                                    }
                                    className="flex items-center gap-2.5 min-w-0 flex-1 text-left group"
                                  >
                                    {hasThumb && (
                                      <img
                                        src={recipe.imageUrl}
                                        alt={recipe.name}
                                        referrerPolicy="no-referrer"
                                        onError={() =>
                                          setBrokenCoachImgs((prev) => ({
                                            ...prev,
                                            [recipe.id]: true,
                                          }))
                                        }
                                        className="w-11 h-11 rounded-xl object-cover border border-outline-variant/70 shrink-0"
                                      />
                                    )}
                                    <div className="flex flex-col min-w-0 flex-1">
                                      <span className="font-title text-sm font-semibold text-on-surface truncate group-hover:text-primary transition-colors">
                                        {recipe.name}
                                      </span>
                                      <span className="font-body text-[11px] text-on-surface-variant tabular-nums truncate mt-0.5">
                                        {recipe.kcal} kcal · {recipe.protein}g P · {recipe.carbs}g C ·{' '}
                                        {recipe.fat}g F{recipe.serving ? ` · ${recipe.serving}` : ''}
                                      </span>
                                      {safeYoutubeUrl && (
                                        <span className="inline-flex items-center gap-1 font-label text-[11px] font-semibold text-brand-coral mt-0.5">
                                          <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                                          <span>Video &amp; recipe inside</span>
                                        </span>
                                      )}
                                    </div>
                                  </button>

                                  <div className="flex items-center gap-1.5 shrink-0">
                                    {safeYoutubeUrl && (
                                      <a
                                        href={safeYoutubeUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => openExternalUrlOnNative(e, safeYoutubeUrl)}
                                        aria-label={`Watch ${recipe.name} video on YouTube`}
                                        className="w-11 h-11 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-brand-coral hover:bg-surface-container transition-colors"
                                      >
                                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                                      </a>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleLogCoachOption(recipe)}
                                      className={`min-h-[44px] px-3.5 rounded-full font-label text-xs font-semibold inline-flex items-center gap-1 shrink-0 active:scale-95 transition-all ${
                                        alreadyLogged
                                          ? 'bg-primary text-on-primary'
                                          : 'bg-primary text-on-primary hover:bg-secondary'
                                      }`}
                                    >
                                      {alreadyLogged ? (
                                        <>
                                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                          <span>Logged</span>
                                        </>
                                      ) : (
                                        <>
                                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                          <span>Log</span>
                                        </>
                                      )}
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );

                      if (!hasItems) {
                        return (
                          <article
                            key={slotDef.slot}
                            ref={(el) => {
                              slotRefs.current[`${day.dateISO}-${slotDef.slot}`] = el;
                            }}
                            className="rounded-2xl bg-surface border border-outline-variant p-4 flex flex-col gap-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <h2 className="font-title text-lg font-semibold text-on-surface">
                                {slotDef.name}
                              </h2>

                              <button
                                type="button"
                                onClick={() => {
                                  if (!isCurrentSlide) setSelectedDateISO(day.dateISO);
                                  openMealLogger({
                                    title: `Log ${slotDef.name.toLowerCase()}`,
                                    slot: slotDef.slot,
                                    mode: 'log-food',
                                  });
                                }}
                                className="min-h-[44px] px-4 py-1.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container active:scale-95 transition-all duration-100"
                              >
                                Log food
                              </button>
                            </div>

                            {coachOptions.length > 0 && renderCoachOptionsBlock(false)}
                          </article>
                        );
                      }

                      return (
                        <article
                          key={slotDef.slot}
                          ref={(el) => {
                            slotRefs.current[`${day.dateISO}-${slotDef.slot}`] = el;
                          }}
                          className="rounded-2xl bg-surface border border-outline-variant p-4 flex flex-col gap-2.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex flex-col gap-0.5">
                              <h2 className="font-title text-lg font-semibold text-on-surface">
                                {slotDef.name}
                              </h2>
                              <p className="font-label text-xs font-semibold text-on-surface-variant tabular-nums">
                                P {Math.round(mealTotals.p)}g &nbsp; C {Math.round(mealTotals.c)}g &nbsp; F{' '}
                                {Math.round(mealTotals.f)}g
                              </p>
                            </div>
                            <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums shrink-0">
                              {mealTotals.kcal} kcal
                            </span>
                          </div>

                          <div className="border-t border-outline-variant" />

                          <div className="flex flex-col divide-y divide-outline-variant/60">
                            {items.map((item) => (
                              <div
                                key={item.id}
                                className="flex items-center justify-between gap-2 py-2"
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setInspectedLoggedMeal({
                                      entry: item,
                                      dateISO: day.dateISO,
                                    })
                                  }
                                  className="flex items-center gap-2.5 min-w-0 flex-1 text-left group rounded-xl hover:opacity-85 transition-opacity"
                                >
                                  {item.imageUrl && (
                                    <img
                                      src={item.imageUrl}
                                      alt={item.itemsSummary}
                                      referrerPolicy="no-referrer"
                                      onError={(e) => {
                                        e.currentTarget.style.display = 'none';
                                      }}
                                      className="w-11 h-11 rounded-xl object-cover border border-outline-variant/80 shrink-0"
                                    />
                                  )}
                                  <div className="flex flex-col min-w-0">
                                    <div className="flex items-center gap-1 min-w-0">
                                      <span className="font-title text-[15px] font-semibold text-on-surface truncate group-hover:text-primary transition-colors">
                                        {item.itemsSummary}
                                      </span>
                                      <BadgeCheck
                                        className="w-4 h-4 text-brand-green shrink-0"
                                        aria-label="Verified"
                                      />
                                    </div>
                                    <span className="font-body text-xs text-on-surface-variant tabular-nums truncate">
                                      {item.serving ? `${item.serving} · ` : ''}P {item.protein}g · C {item.carbs}g · F {item.fat}g
                                    </span>
                                  </div>
                                </button>

                                <div className="flex items-center gap-2 shrink-0">
                                  <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
                                    {item.kcal}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setShareFood({
                                        name: item.itemsSummary,
                                        kcal: item.kcal,
                                        protein: item.protein,
                                        carbs: item.carbs,
                                        fat: item.fat,
                                      })
                                    }
                                    aria-label={`Share ${item.itemsSummary}`}
                                    className="w-11 h-11 rounded-full hover:bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface-variant hover:text-on-surface active:scale-95 transition-all duration-100"
                                  >
                                    <Share className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
                            {coachOptions.length > 0 ? (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedCoachSlots((prev) => ({
                                    ...prev,
                                    [slotExpandKey]: !prev[slotExpandKey],
                                  }))
                                }
                                className="min-h-[44px] px-3.5 py-1.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface-variant hover:text-on-surface inline-flex items-center gap-1"
                              >
                                <Sparkles className="w-3.5 h-3.5 text-brand-green" aria-hidden="true" />
                                <span>
                                  Coach picks ({coachOptions.length})
                                </span>
                                <ChevronDown
                                  className={`w-3.5 h-3.5 transition-transform ${
                                    showCoachWhenLogged ? 'rotate-180' : ''
                                  }`}
                                  aria-hidden="true"
                                />
                              </button>
                            ) : (
                              <span />
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                if (!isCurrentSlide) setSelectedDateISO(day.dateISO);
                                openMealLogger({
                                  title: `Add to ${slotDef.name}`,
                                  slot: slotDef.slot,
                                  mode: 'log-food',
                                });
                              }}
                              className="min-h-[44px] px-4 py-1.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container active:scale-95 transition-all duration-100"
                            >
                              Log more
                            </button>
                          </div>

                          {coachOptions.length > 0 &&
                            showCoachWhenLogged &&
                            renderCoachOptionsBlock(true)}
                        </article>
                      );
                    })}
                  </section>
                </div>
              );
            })}
          </main>
        )}

        {/* Edit Mode Bottom Action Bar */}
        {isEditMode && selectedCount > 0 && (
          <div className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 lg:left-[calc(50%+8rem)] -translate-x-1/2 z-30 max-w-[calc(100vw-2rem)]">
            <div className="rounded-2xl bg-surface border border-outline-variant p-1.5 shadow-[0_8px_28px_rgba(20,22,25,0.12)] flex items-center gap-1">
              <button
                type="button"
                onClick={handleSaveSelected}
                aria-label="Save meal"
                className="flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-surface text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 font-label text-xs font-semibold whitespace-nowrap"
              >
                <Bookmark className="w-4 h-4 text-on-surface" aria-hidden="true" />
                <span>Save meal</span>
              </button>
              <span aria-hidden="true" className="w-px h-5 bg-outline-variant shrink-0" />
              <button
                type="button"
                onClick={handleRemoveSelected}
                aria-label="Delete selected"
                className="flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-surface text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 font-label text-xs font-semibold whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4 text-on-surface" aria-hidden="true" />
                <span>Delete</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {shareFood && <ShareFoodModal food={shareFood} onClose={() => setShareFood(null)} />}

      {inspectedCoachRecipe && (
        <div className="fixed inset-0 z-50 bg-surface-page overflow-y-auto">
          <FoodDetailView
            food={{
              id: inspectedCoachRecipe.recipe.id,
              name: inspectedCoachRecipe.recipe.name,
              serving: inspectedCoachRecipe.recipe.serving || '1 meal',
              kcal: inspectedCoachRecipe.recipe.kcal,
              protein: inspectedCoachRecipe.recipe.protein,
              carbs: inspectedCoachRecipe.recipe.carbs,
              fat: inspectedCoachRecipe.recipe.fat,
              fibre: inspectedCoachRecipe.recipe.fibre,
              verified: true,
              brand: `${trainerProfile.name.split(' ')[0]}’s recipe`,
              imageUrl: inspectedCoachRecipe.recipe.imageUrl,
              ingredientsSummary:
                inspectedCoachRecipe.recipe.ingredientsSummary ||
                inspectedCoachRecipe.recipe.coachNote,
              prepSteps: inspectedCoachRecipe.recipe.prepSteps,
              youtubeUrl: inspectedCoachRecipe.recipe.youtubeUrl,
            }}
            initialSlot={inspectedCoachRecipe.slot}
            targetMealName={inspectedCoachRecipe.slotLabel}
            onBack={() => setInspectedCoachRecipe(null)}
            onLogFoods={(targetSlot, loggedItems) => {
              if (inspectedCoachRecipe.dateISO !== selectedDateISO) {
                setSelectedDateISO(inspectedCoachRecipe.dateISO);
              }
              loggedItems.forEach((it) => {
                logMeal(
                  {
                    slot: targetSlot,
                    title: targetSlot === 'snack' ? 'Snack' : targetSlot.charAt(0).toUpperCase() + targetSlot.slice(1),
                    itemsSummary: it.name,
                    serving: it.serving,
                    brand: it.brand,
                    imageUrl: it.imageUrl,
                    ingredientsSummary: it.ingredientsSummary,
                    kcal: it.kcal,
                    protein: it.protein,
                    carbs: it.carbs,
                    fat: it.fat,
                    fibre: it.fibre,
                  },
                  { dateISO: inspectedCoachRecipe.dateISO }
                );
              });
              setInspectedCoachRecipe(null);
            }}
          />
        </div>
      )}

      {inspectedLoggedMeal && (
        <div className="fixed inset-0 z-50 bg-surface-page overflow-y-auto">
          <FoodDetailView
            food={{
              id: inspectedLoggedMeal.entry.id,
              name: inspectedLoggedMeal.entry.itemsSummary,
              serving: inspectedLoggedMeal.entry.serving || '1 serving',
              kcal: inspectedLoggedMeal.entry.kcal,
              protein: inspectedLoggedMeal.entry.protein,
              carbs: inspectedLoggedMeal.entry.carbs,
              fat: inspectedLoggedMeal.entry.fat,
              fibre: inspectedLoggedMeal.entry.fibre,
              verified: true,
              brand: inspectedLoggedMeal.entry.brand || inspectedLoggedMeal.entry.title,
              imageUrl: inspectedLoggedMeal.entry.imageUrl,
              ingredientsSummary: inspectedLoggedMeal.entry.ingredientsSummary,
            }}
            initialSlot={inspectedLoggedMeal.entry.slot}
            isEditingExisting
            onBack={() => setInspectedLoggedMeal(null)}
            onLogFoods={(targetSlot, updatedItems) => {
              const [primary, ...paired] = updatedItems;
              if (primary) {
                updateMeal(
                  inspectedLoggedMeal.entry.id,
                  {
                    slot: targetSlot,
                    title:
                      targetSlot === 'snack'
                        ? 'Snack'
                        : targetSlot.charAt(0).toUpperCase() + targetSlot.slice(1),
                    itemsSummary: primary.name,
                    serving: primary.serving,
                    kcal: primary.kcal,
                    protein: primary.protein,
                    carbs: primary.carbs,
                    fat: primary.fat,
                    fibre: primary.fibre,
                  },
                  { dateISO: inspectedLoggedMeal.dateISO }
                );
              }
              paired.forEach((extra) => {
                logMeal(
                  {
                    slot: targetSlot,
                    title:
                      targetSlot === 'snack'
                        ? 'Snack'
                        : targetSlot.charAt(0).toUpperCase() + targetSlot.slice(1),
                    itemsSummary: extra.name,
                    serving: extra.serving,
                    kcal: extra.kcal,
                    protein: extra.protein,
                    carbs: extra.carbs,
                    fat: extra.fat,
                    fibre: extra.fibre,
                  },
                  { dateISO: inspectedLoggedMeal.dateISO }
                );
              });
              setInspectedLoggedMeal(null);
            }}
          />
        </div>
      )}
    </div>
  );
}
