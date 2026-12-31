import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, ChevronDown } from 'lucide-react';
import { useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import type { MealSlot } from '../types/calothrix';

const SLOT_OPTIONS: Array<{ slot: MealSlot; label: string }> = [
  { slot: 'breakfast', label: 'Breakfast' },
  { slot: 'lunch', label: 'Lunch' },
  { slot: 'dinner', label: 'Dinner' },
  { slot: 'snack', label: 'Snacks' },
];

interface QuickAddViewProps {
  initialSlot: MealSlot;
  onSlotChange: (slot: MealSlot) => void;
  onBack: () => void;
  onComplete: () => void;
  targetMealName?: string;
  onPickItem?: (item: {
    name: string;
    serving: string;
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
    fibre: number;
  }) => void;
}

export function QuickAddView({
  initialSlot,
  onSlotChange,
  onBack,
  onComplete,
  targetMealName,
  onPickItem,
}: QuickAddViewProps) {
  const { logMeal, showToast } = useCalothrix();

  const [slot, setSlot] = useState<MealSlot>(initialSlot);
  const [mealMenuOpen, setMealMenuOpen] = useState(false);
  const [calories, setCalories] = useState('');
  const [fat, setFat] = useState('');
  const [carbs, setCarbs] = useState('');
  const [protein, setProtein] = useState('');

  const caloriesRef = useRef<HTMLInputElement>(null);
  const fatRef = useRef<HTMLInputElement>(null);
  const carbsRef = useRef<HTMLInputElement>(null);
  const proteinRef = useRef<HTMLInputElement>(null);
  const mealMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSlot(initialSlot);
  }, [initialSlot]);

  useEffect(() => {
    if (!mealMenuOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (mealMenuRef.current && !mealMenuRef.current.contains(e.target as Node)) {
        setMealMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMealMenuOpen(false);
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [mealMenuOpen]);

  useAndroidBackHandler(
    mealMenuOpen,
    () => {
      setMealMenuOpen(false);
      return true;
    },
    10
  );

  const kcalNum = parseInt(calories, 10) || 0;
  const isValid = kcalNum > 0;
  const activeSlotLabel = SLOT_OPTIONS.find((s) => s.slot === slot)?.label ?? 'Breakfast';

  const handleNumericChange = (
    raw: string,
    setter: React.Dispatch<React.SetStateAction<string>>
  ) => {
    setter(raw.replace(/[^0-9]/g, ''));
  };

  const handleSave = () => {
    if (!isValid) {
      showToast('Enter calorie amount first');
      caloriesRef.current?.focus();
      return;
    }

    const pNum = parseInt(protein, 10) || 0;
    const cNum = parseInt(carbs, 10) || 0;
    const fNum = parseInt(fat, 10) || 0;

    if (onPickItem) {
      onPickItem({
        name: `Quick add (${kcalNum} kcal)`,
        serving: 'Quick add',
        kcal: kcalNum,
        protein: pNum,
        carbs: cNum,
        fat: fNum,
        fibre: 0,
      });
      onComplete();
      return;
    }

    logMeal({
      slot,
      title: activeSlotLabel === 'Snacks' ? 'Snack' : activeSlotLabel,
      itemsSummary: `Quick add (${kcalNum} kcal)`,
      kcal: kcalNum,
      protein: pNum,
      carbs: cNum,
      fat: fNum,
      fibre: 0,
    });

    onComplete();
  };

  return (
    <div className="flex flex-col flex-1 bg-surface lg:rounded-3xl text-on-surface overflow-x-clip">
      {/* Top Header */}
      <header className="sticky top-0 z-20 bg-surface lg:rounded-t-3xl px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Add food"
          className="justify-self-start w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
        </button>

        <h2 className="justify-self-center font-title text-lg font-semibold text-on-surface text-center">
          Quick add
        </h2>

        <button
          type="button"
          onClick={handleSave}
          aria-label="Save quick add"
          className={`justify-self-end w-11 h-11 rounded-full border flex items-center justify-center active:scale-95 transition-colors duration-100 shrink-0 ${
            isValid
              ? 'bg-primary text-on-primary border-primary'
              : 'bg-surface-container-low text-on-surface-variant border-outline-variant'
          }`}
        >
          <Check className="w-5 h-5" aria-hidden="true" />
        </button>
      </header>

      {/* Main Form */}
      <div className="flex-1 px-4 sm:px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-5">
        {/* Core Entry Card: Meal + Calories */}
        <section
          aria-label="Meal and calories"
          className="rounded-2xl bg-surface border border-outline-variant divide-y divide-outline-variant"
        >
          {/* Meal Row */}
          {onPickItem ? (
            <div className="px-4 py-3.5 flex items-center justify-between gap-2">
              <span className="font-title text-[15px] font-semibold text-on-surface">
                Adding to
              </span>
              <span className="font-label text-sm font-semibold text-primary truncate">
                {targetMealName?.trim() || 'Meal items'}
              </span>
            </div>
          ) : (
            <div ref={mealMenuRef} className="relative px-4 py-3.5 flex items-center justify-between gap-2">
              <span className="font-title text-[15px] font-semibold text-on-surface">Meal</span>
              <button
                type="button"
                onClick={() => setMealMenuOpen((prev) => !prev)}
                aria-haspopup="listbox"
                aria-expanded={mealMenuOpen}
                className="inline-flex items-center gap-1 rounded-full min-h-[44px] px-3 py-1 -mr-2 hover:bg-surface-container-low text-on-surface active:scale-95 transition-all duration-100"
              >
                <span className="font-label text-sm font-semibold text-on-surface">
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
                  className="absolute right-4 top-full mt-1 w-[min(11rem,calc(100vw-2rem))] rounded-2xl bg-surface border border-outline-variant p-1 shadow-lg flex flex-col gap-0.5 z-30"
                >
                  {SLOT_OPTIONS.map((opt) => {
                    const isSelected = opt.slot === slot;
                    return (
                      <button
                        key={opt.slot}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => {
                          setSlot(opt.slot);
                          onSlotChange(opt.slot);
                          setMealMenuOpen(false);
                        }}
                        className={`min-h-[44px] rounded-xl px-3 py-2 flex items-center justify-between text-left transition-colors ${
                          isSelected ? 'bg-surface-container-low' : 'hover:bg-surface-container-low'
                        }`}
                      >
                        <span className="font-label text-sm font-semibold text-on-surface">
                          {opt.label}
                        </span>
                        {isSelected && <Check className="w-4 h-4 text-on-surface" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Calories Row */}
          <div className="px-4 py-3.5 flex items-center justify-between gap-2">
            <label
              htmlFor="quick-add-calories-input"
              className="font-title text-[15px] font-semibold text-on-surface shrink-0"
            >
              Calories
            </label>
            <div className="flex items-center justify-end gap-1.5 flex-1 min-w-0">
              <input
                ref={caloriesRef}
                id="quick-add-calories-input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={calories}
                onChange={(e) => handleNumericChange(e.target.value, setCalories)}
                placeholder="Enter calorie amount"
                className="w-full max-w-[160px] sm:max-w-[190px] bg-transparent border-0 p-0 text-right font-mono text-base sm:text-sm font-semibold text-on-surface placeholder:font-body placeholder:font-normal placeholder:text-on-surface-variant tabular-nums focus:outline-none"
              />
              {isValid && (
                <span className="font-label text-xs font-semibold text-on-surface-variant shrink-0">
                  kcal
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Macros Section */}
        <section aria-label="Macronutrients" className="flex flex-col gap-2">
          <div className="flex items-center justify-between px-1">
            <h3 className="font-label text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
              Macros
            </h3>
            <span className="font-label text-[11px] font-medium text-on-surface-variant bg-surface-container-low px-2 py-0.5 rounded-md">
              Optional
            </span>
          </div>

          <div className="rounded-2xl bg-surface border border-outline-variant divide-y divide-outline-variant">
            {/* Total Fat */}
            <div
              onClick={() => fatRef.current?.focus()}
              className="px-4 py-3.5 flex items-center justify-between gap-2 cursor-text"
            >
              <label htmlFor="quick-add-fat" className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-macro-fat shrink-0" aria-hidden="true" />
                <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                  Total Fat (g)
                </span>
              </label>
              <div className="flex items-center justify-end gap-1 shrink-0">
                <input
                  ref={fatRef}
                  id="quick-add-fat"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={fat}
                  onChange={(e) => handleNumericChange(e.target.value, setFat)}
                  placeholder="0"
                  className="w-24 bg-transparent border-0 p-0 text-right font-mono text-base sm:text-sm font-semibold text-on-surface placeholder:text-on-surface-variant/70 tabular-nums focus:outline-none"
                />
                <span
                  className={`font-mono text-sm font-semibold select-none ${
                    fat ? 'text-on-surface' : 'text-on-surface-variant/70'
                  }`}
                >
                  g
                </span>
              </div>
            </div>

            {/* Total Carbohydrate */}
            <div
              onClick={() => carbsRef.current?.focus()}
              className="px-4 py-3.5 flex items-center justify-between gap-2 cursor-text"
            >
              <label htmlFor="quick-add-carbs" className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-macro-carbs shrink-0" aria-hidden="true" />
                <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                  Total Carbohydrate (g)
                </span>
              </label>
              <div className="flex items-center justify-end gap-1 shrink-0">
                <input
                  ref={carbsRef}
                  id="quick-add-carbs"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={carbs}
                  onChange={(e) => handleNumericChange(e.target.value, setCarbs)}
                  placeholder="0"
                  className="w-24 bg-transparent border-0 p-0 text-right font-mono text-base sm:text-sm font-semibold text-on-surface placeholder:text-on-surface-variant/70 tabular-nums focus:outline-none"
                />
                <span
                  className={`font-mono text-sm font-semibold select-none ${
                    carbs ? 'text-on-surface' : 'text-on-surface-variant/70'
                  }`}
                >
                  g
                </span>
              </div>
            </div>

            {/* Protein */}
            <div
              onClick={() => proteinRef.current?.focus()}
              className="px-4 py-3.5 flex items-center justify-between gap-2 cursor-text"
            >
              <label htmlFor="quick-add-protein" className="flex items-center gap-2 min-w-0">
                <span className="w-2.5 h-2.5 rounded-full bg-macro-protein shrink-0" aria-hidden="true" />
                <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                  Protein (g)
                </span>
              </label>
              <div className="flex items-center justify-end gap-1 shrink-0">
                <input
                  ref={proteinRef}
                  id="quick-add-protein"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={protein}
                  onChange={(e) => handleNumericChange(e.target.value, setProtein)}
                  placeholder="0"
                  className="w-24 bg-transparent border-0 p-0 text-right font-mono text-base sm:text-sm font-semibold text-on-surface placeholder:text-on-surface-variant/70 tabular-nums focus:outline-none"
                />
                <span
                  className={`font-mono text-sm font-semibold select-none ${
                    protein ? 'text-on-surface' : 'text-on-surface-variant/70'
                  }`}
                >
                  g
                </span>
              </div>
            </div>
          </div>
        </section>

      </div>
    </div>
  );
}
