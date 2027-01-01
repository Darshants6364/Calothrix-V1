import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  MoreHorizontal,
  RotateCcw,
  Share,
  Trash2,
} from 'lucide-react';
import {
  BreakfastIcon,
  DinnerIcon,
  LunchIcon,
  SnacksIcon,
} from './Icons';
import { ShareFoodModal, type ShareFoodPayload } from './ShareFoodModal';
import { addDays, parseISODate, toISODate, useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import type { MealEntry, MealSlot } from '../types/calothrix';

const MEAL_SLOTS: Array<{
  slot: MealSlot;
  label: string;
  icon: typeof BreakfastIcon;
}> = [
  { slot: 'breakfast', label: 'Breakfast', icon: BreakfastIcon },
  { slot: 'lunch', label: 'Lunch', icon: LunchIcon },
  { slot: 'dinner', label: 'Dinner', icon: DinnerIcon },
  { slot: 'snack', label: 'Snacks', icon: SnacksIcon },
];

function formatPreviousSummary(meals: MealEntry[]): string {
  if (meals.length === 0) return '';
  if (meals.length === 1) {
    return `${meals[0].itemsSummary} · ${meals[0].kcal} cal`;
  }
  return `${meals[0].itemsSummary} and ${meals.length - 1} more`;
}

interface MealSlotCardProps {
  slotDef: (typeof MEAL_SLOTS)[number];
  slotMeals: MealEntry[];
  prevSlotMeals: MealEntry[];
  menuOpen: boolean;
  onToggleMenu: () => void;
  onCloseMenu: () => void;
  onOpenDiary: () => void;
  onLog: () => void;
  onRepeatYesterday: () => void;
  onClearSlot: () => void;
  onSaveMeal: () => void;
  onShareMeal: () => void;
}

function MealSlotCard({
  slotDef,
  slotMeals,
  prevSlotMeals,
  menuOpen,
  onToggleMenu,
  onCloseMenu,
  onOpenDiary,
  onLog,
  onRepeatYesterday,
  onClearSlot,
  onSaveMeal,
  onShareMeal,
}: MealSlotCardProps) {
  const Icon = slotDef.icon;
  const isLogged = slotMeals.length > 0;
  const totalKcal = slotMeals.reduce((sum, m) => sum + m.kcal, 0);
  const summaryText = slotMeals.map((m) => m.itemsSummary).join(' + ');
  const canSwipeYesterday = !isLogged && prevSlotMeals.length > 0;
  const prevSummary = formatPreviousSummary(prevSlotMeals);

  const [swipeX, setSwipeX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragStartPos = useRef<{ x: number; y: number } | null>(null);
  const capturedPointerId = useRef<number | null>(null);
  const didDrag = useRef(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onCloseMenu();
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMenu();
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen, onCloseMenu]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!canSwipeYesterday) return;
    dragStartPos.current = { x: e.clientX, y: e.clientY };
    capturedPointerId.current = null;
    didDrag.current = false;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartPos.current) return;
    const dx = e.clientX - dragStartPos.current.x;
    const dy = e.clientY - dragStartPos.current.y;

    if (!dragging) {
      if (Math.abs(dy) > 8 && Math.abs(dy) >= Math.abs(dx)) {
        dragStartPos.current = null;
        return;
      }
      if (dx > 8 && dx > Math.abs(dy)) {
        setDragging(true);
        didDrag.current = true;
        capturedPointerId.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture errors on synthetic events
        }
      } else {
        return;
      }
    }

    setSwipeX(Math.max(0, Math.min(96, dx)));
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (capturedPointerId.current !== null) {
      try {
        if (e.currentTarget.hasPointerCapture(capturedPointerId.current)) {
          e.currentTarget.releasePointerCapture(capturedPointerId.current);
        }
      } catch {
        // Ignore release errors
      }
    }
    dragStartPos.current = null;
    capturedPointerId.current = null;
    if (!dragging) return;
    setDragging(false);
    if (swipeX >= 52) {
      onRepeatYesterday();
    }
    setSwipeX(0);
  };

  return (
    <div className="relative rounded-2xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)]">
      {/* Main Row */}
      <div className="px-4 py-3.5 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onOpenDiary}
          aria-label={`Open ${slotDef.label} daily summary`}
          className="flex items-center gap-3 min-w-0 flex-1 text-left rounded-xl hover:opacity-80 active:scale-[0.99] transition-all duration-100"
        >
          <span className="w-10 h-10 rounded-xl bg-[#F0F1F4] border border-outline-variant/80 flex items-center justify-center shrink-0">
            <Icon className="w-[22px] h-[22px]" />
          </span>
          <div className="flex flex-col min-w-0">
            <h3 className="font-title text-[16px] font-semibold text-on-surface leading-tight">
              {slotDef.label}
            </h3>
            {isLogged && (
              <p className="font-body text-xs text-on-surface-variant truncate mt-0.5 tabular-nums">
                {summaryText} · {totalKcal} cal
              </p>
            )}
          </div>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={onToggleMenu}
              aria-label={`${slotDef.label} options`}
              aria-expanded={menuOpen}
              className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant/70 hover:text-on-surface hover:bg-surface-container-low transition-colors"
            >
              <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-1 w-52 max-w-[calc(100vw-2rem)] rounded-2xl bg-surface border border-outline-variant p-1.5 shadow-lg z-30 flex flex-col gap-0.5"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onCloseMenu();
                    onRepeatYesterday();
                  }}
                  disabled={prevSlotMeals.length === 0}
                  className={`w-full min-h-[44px] rounded-xl px-3 py-2 text-left flex items-center gap-2 text-xs font-label font-semibold transition-colors ${
                    prevSlotMeals.length > 0
                      ? 'text-on-surface hover:bg-surface-container-low'
                      : 'text-on-surface-variant/45 cursor-not-allowed'
                  }`}
                >
                  <RotateCcw className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                  <span>Log yesterday&apos;s meal</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onCloseMenu();
                    onClearSlot();
                  }}
                  disabled={!isLogged}
                  className={`w-full min-h-[44px] rounded-xl px-3 py-2 text-left flex items-center gap-2 text-xs font-label font-semibold transition-colors ${
                    isLogged
                      ? 'text-on-surface hover:bg-surface-container-low'
                      : 'text-on-surface-variant/45 cursor-not-allowed'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5 text-brand-coral shrink-0" aria-hidden="true" />
                  <span>Clear {slotDef.label.toLowerCase()}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onCloseMenu();
                    onSaveMeal();
                  }}
                  disabled={!isLogged}
                  className={`w-full min-h-[44px] rounded-xl px-3 py-2 text-left flex items-center gap-2 text-xs font-label font-semibold transition-colors ${
                    isLogged
                      ? 'text-on-surface hover:bg-surface-container-low'
                      : 'text-on-surface-variant/45 cursor-not-allowed'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                  <span>Save meal</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onCloseMenu();
                    onShareMeal();
                  }}
                  disabled={!isLogged}
                  className={`w-full min-h-[44px] rounded-xl px-3 py-2 text-left flex items-center gap-2 text-xs font-label font-semibold transition-colors ${
                    isLogged
                      ? 'text-on-surface hover:bg-surface-container-low'
                      : 'text-on-surface-variant/45 cursor-not-allowed'
                  }`}
                >
                  <Share className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                  <span>Share {slotDef.label.toLowerCase()}</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onLog}
            className="px-4 py-1.5 min-h-[44px] rounded-full bg-[#E3E6EC] text-primary border border-[#CFD3DC] hover:bg-[#D7DBE3] active:scale-95 transition-all duration-100 font-label text-xs font-semibold shrink-0"
          >
            Log
          </button>
        </div>
      </div>

      {/* Expandable Swipe-Right Repeat Yesterday Footer */}
      {canSwipeYesterday && (
        <div className="relative border-t border-outline-variant/80 overflow-hidden rounded-b-2xl">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[#E3E6EC] flex items-center gap-1.5 px-4 text-primary font-label text-xs font-semibold"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{swipeX >= 52 ? 'Release to log' : 'Log again'}</span>
          </div>

          <div
            role="button"
            tabIndex={0}
            aria-label={`Swipe right or tap to log yesterday's ${slotDef.label.toLowerCase()} again: ${prevSummary}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
            onPointerCancel={handlePointerEnd}
            onClick={() => {
              if (!didDrag.current) {
                onRepeatYesterday();
              }
              didDrag.current = false;
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onRepeatYesterday();
              }
            }}
            style={swipeX > 0 ? { transform: `translateX(${swipeX}px)` } : undefined}
            className={`relative bg-surface px-4 py-3 cursor-pointer select-none touch-pan-y hover:bg-surface-container-low/60 ${
              dragging ? '' : 'transition-transform duration-150'
            }`}
          >
            <p className="font-label text-[13px] font-semibold text-on-surface leading-snug">
              Swipe right to log yesterday&apos;s meal again
            </p>
            <p className="font-body text-xs text-on-surface-variant mt-0.5 truncate">
              {prevSummary}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export function MealsSection() {
  const {
    selectedDateISO,
    mealsByDate,
    currentDayMeals,
    openMealLogger,
    repeatPreviousDaySlot,
    clearMealSlot,
    saveMealSlot,
    navigateTo,
  } = useCalothrix();

  const [openMenuSlot, setOpenMenuSlot] = useState<MealSlot | null>(null);
  const [shareMeal, setShareMeal] = useState<ShareFoodPayload | null>(null);

  useAndroidBackHandler(
    Boolean(openMenuSlot),
    () => {
      setOpenMenuSlot(null);
      return true;
    },
    10
  );

  const prevDayMeals = useMemo(() => {
    const prevISO = toISODate(addDays(parseISODate(selectedDateISO), -1));
    return mealsByDate[prevISO] ?? [];
  }, [mealsByDate, selectedDateISO]);

  return (
    <section aria-label="Meals" className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-title text-lg font-semibold text-on-surface">Meals</h2>
        <button
          type="button"
          onClick={() => navigateTo('diary')}
          className="min-h-[44px] px-2.5 -mr-2.5 rounded-lg inline-flex items-center font-label text-sm font-semibold text-primary/80 hover:text-primary active:scale-95 transition-all duration-100"
        >
          View diary
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 items-start">
        {MEAL_SLOTS.map((slotDef) => {
          const slotMeals = currentDayMeals.filter((m) => m.slot === slotDef.slot);
          const prevSlotMeals = prevDayMeals.filter((m) => m.slot === slotDef.slot);
          const isLogged = slotMeals.length > 0;

          return (
            <MealSlotCard
              key={slotDef.slot}
              slotDef={slotDef}
              slotMeals={slotMeals}
              prevSlotMeals={prevSlotMeals}
              menuOpen={openMenuSlot === slotDef.slot}
              onToggleMenu={() =>
                setOpenMenuSlot((prev) => (prev === slotDef.slot ? null : slotDef.slot))
              }
              onCloseMenu={() => setOpenMenuSlot(null)}
              onOpenDiary={() => navigateTo('diary', { diarySlot: slotDef.slot })}
              onLog={() =>
                openMealLogger({
                  title: isLogged
                    ? `Add to ${slotDef.label}`
                    : `Log ${slotDef.label.toLowerCase()}`,
                  slot: slotDef.slot,
                  mode: 'log-food',
                })
              }
              onRepeatYesterday={() => repeatPreviousDaySlot(slotDef.slot)}
              onClearSlot={() => clearMealSlot(slotDef.slot)}
              onSaveMeal={() => saveMealSlot(slotDef.slot)}
              onShareMeal={() => {
                if (slotMeals.length === 0) return;
                const totals = slotMeals.reduce(
                  (acc, m) => ({
                    kcal: acc.kcal + m.kcal,
                    protein: acc.protein + m.protein,
                    carbs: acc.carbs + m.carbs,
                    fat: acc.fat + m.fat,
                  }),
                  { kcal: 0, protein: 0, carbs: 0, fat: 0 }
                );
                const displayName =
                  slotMeals.length === 1
                    ? slotMeals[0].itemsSummary
                    : `${slotDef.label} (${slotMeals.length} items)`;
                setShareMeal({
                  name: displayName,
                  ...totals,
                });
              }}
            />
          );
        })}
      </div>

      {shareMeal && <ShareFoodModal food={shareMeal} onClose={() => setShareMeal(null)} />}
    </section>
  );
}
