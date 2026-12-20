import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Loader2,
  Minus,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { analyzeClientWithAI } from '../../services/coachAiService';
import type { MealSlot } from '../../types/calothrix';
import type { CoachClient, CoachPrescribedMeal } from '../../types/coach';

interface EditableMealItem {
  id: string;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

interface EditableMealSlot {
  id: string;
  slot: MealSlot;
  name: string;
  time: string;
  items: EditableMealItem[];
}

const SLOT_DEFAULT_TIMES: Record<MealSlot, string> = {
  breakfast: '8:00 AM',
  lunch: '1:00 PM',
  snack: '4:30 PM',
  dinner: '8:00 PM',
};

const QUICK_ADD_FOODS: Array<{
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}> = [
  { name: 'Greek Yogurt (200g)', kcal: 140, protein: 20, carbs: 8, fat: 2 },
  { name: 'Grilled Chicken (150g)', kcal: 240, protein: 45, carbs: 0, fat: 5 },
  { name: 'Basmati Rice (180g)', kcal: 230, protein: 4, carbs: 50, fat: 1 },
  { name: '2 Boiled Eggs', kcal: 155, protein: 13, carbs: 1, fat: 11 },
  { name: 'Paneer Tikka (150g)', kcal: 270, protein: 24, carbs: 6, fat: 16 },
  { name: 'Whey Isolate Shake', kcal: 130, protein: 27, carbs: 3, fat: 1 },
];

function buildInitialEditableMeals(client: CoachClient): EditableMealSlot[] {
  const source = client.prescribedMeals;
  if (source && source.length > 0) {
    return source.map((m, idx) => {
      const parts = m.itemsSummary
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const count = Math.max(1, parts.length);
      const itemList: EditableMealItem[] =
        parts.length > 0
          ? parts.map((part, pIdx) => ({
              id: `${m.id}-it-${pIdx}`,
              name: part,
              kcal: Math.round(m.kcal / count),
              protein: Math.round(m.protein / count),
              carbs: Math.round(m.carbs / count),
              fat: Math.round(m.fat / count),
            }))
          : [
              {
                id: `${m.id}-it-0`,
                name: m.title,
                kcal: m.kcal,
                protein: m.protein,
                carbs: m.carbs,
                fat: m.fat,
              },
            ];

      return {
        id: m.id || `slot-${idx}`,
        slot: m.slot,
        name: m.title,
        time: SLOT_DEFAULT_TIMES[m.slot] || '12:30 PM',
        items: itemList,
      };
    });
  }

  return [
    {
      id: 'slot-b',
      slot: 'breakfast',
      name: 'Breakfast',
      time: '8:00 AM',
      items: [
        { id: 'b-1', name: 'Greek yogurt (200g)', kcal: 140, protein: 20, carbs: 8, fat: 2 },
        { id: 'b-2', name: 'Oats & berries', kcal: 280, protein: 12, carbs: 46, fat: 5 },
      ],
    },
    {
      id: 'slot-l',
      slot: 'lunch',
      name: 'Lunch',
      time: '1:00 PM',
      items: [
        { id: 'l-1', name: 'Grilled chicken breast (170g)', kcal: 280, protein: 48, carbs: 0, fat: 6 },
        { id: 'l-2', name: 'Basmati rice & greens', kcal: 290, protein: 6, carbs: 56, fat: 4 },
      ],
    },
    {
      id: 'slot-s',
      slot: 'snack',
      name: 'Snack',
      time: '4:30 PM',
      items: [
        { id: 's-1', name: '2 boiled eggs & toast', kcal: 280, protein: 16, carbs: 24, fat: 12 },
      ],
    },
    {
      id: 'slot-d',
      slot: 'dinner',
      name: 'Dinner',
      time: '8:00 PM',
      items: [
        { id: 'd-1', name: 'Seared salmon / paneer (160g)', kcal: 360, protein: 36, carbs: 14, fat: 18 },
        { id: 'd-2', name: 'Roasted vegetables & quinoa', kcal: 210, protein: 8, carbs: 36, fat: 4 },
      ],
    },
  ];
}

interface CoachEditNutritionPlanViewProps {
  client: CoachClient;
  onBack: () => void;
  onSave: (updates: {
    planName: string;
    mealsPerDay: 3 | 4 | 5;
    kcalTarget: number;
    proteinTarget: number;
    carbsTarget: number;
    fatTarget: number;
    fibreTarget: number;
    waterTargetMl: number;
    coachNote: string;
    prescribedMeals: CoachPrescribedMeal[];
  }) => void;
  onShowToast: (msg: string) => void;
}

export function CoachEditNutritionPlanView({
  client,
  onBack,
  onSave,
  onShowToast,
}: CoachEditNutritionPlanViewProps) {
  const [planName, setPlanName] = useState(
    client.planName.split('·')[0].trim() || 'Custom Nutrition Plan'
  );
  const [mealsPerDay, setMealsPerDay] = useState<3 | 4 | 5>(client.mealsPerDay ?? 4);
  const [protein, setProtein] = useState(client.proteinTarget);
  const [carbs, setCarbs] = useState(client.carbsTarget);
  const [fat, setFat] = useState(client.fatTarget);
  const [fibre, setFibre] = useState(client.fibreTarget);
  const [waterMl, setWaterMl] = useState(client.waterTargetMl);
  const [coachNote, setCoachNote] = useState(client.coachNote);
  const [meals, setMeals] = useState<EditableMealSlot[]>(() =>
    buildInitialEditableMeals(client)
  );

  // Add Food Modal state
  const [activeMealIdx, setActiveMealIdx] = useState<number | null>(null);
  const [customFoodName, setCustomFoodName] = useState('');
  const [customFoodKcal, setCustomFoodKcal] = useState('');

  // AI Adjust state
  const [aiLoading, setAiLoading] = useState(false);

  const macroCalc = useMemo(() => {
    const p = Math.max(0, protein);
    const c = Math.max(0, carbs);
    const f = Math.max(0, fat);
    const kcal = Math.round(p * 4 + c * 4 + f * 9);
    const total = Math.max(1, kcal);
    const pPct = Math.round(((p * 4) / total) * 100);
    const cPct = Math.round(((c * 4) / total) * 100);
    const fPct = Math.max(0, 100 - pPct - cPct);
    return { kcal, pPct, cPct, fPct };
  }, [protein, carbs, fat]);

  const totalMealKcal = useMemo(
    () =>
      meals.reduce(
        (sum, meal) => sum + meal.items.reduce((ms, it) => ms + it.kcal, 0),
        0
      ),
    [meals]
  );

  const handleFrequencyChange = (freq: 3 | 4 | 5) => {
    setMealsPerDay(freq);
    setMeals((prev) => {
      if (freq === 3 && prev.length > 3) {
        return prev.slice(0, 3);
      }
      if (freq === 4 && prev.length < 4) {
        return [
          ...prev,
          {
            id: `slot-${Date.now()}`,
            slot: 'snack',
            name: 'Afternoon Snack',
            time: '4:30 PM',
            items: [
              { id: `sn-${Date.now()}`, name: 'Greek Yogurt (200g)', kcal: 140, protein: 20, carbs: 8, fat: 2 },
            ],
          },
        ];
      }
      if (freq === 5 && prev.length < 5) {
        const next = [...prev];
        while (next.length < 5) {
          next.push({
            id: `slot-pw-${next.length}-${Date.now()}`,
            slot: 'snack',
            name: next.length === 4 ? 'Post-Workout Shake' : 'Pre-Workout Fuel',
            time: next.length === 4 ? '6:30 PM' : '4:00 PM',
            items: [
              {
                id: `pw-${Date.now()}-${next.length}`,
                name: 'Whey Isolate Shake & Banana',
                kcal: 225,
                protein: 27,
                carbs: 26,
                fat: 1,
              },
            ],
          });
        }
        return next;
      }
      return prev;
    });
  };

  const handleAiAdjust = async () => {
    setAiLoading(true);
    try {
      const analysis = await analyzeClientWithAI(client, 'nutrition');
      const rec = analysis.recommendedTargets;
      setProtein(rec.protein);
      setCarbs(rec.carbs);
      setFat(rec.fat);
      setFibre(rec.fibre);
      setWaterMl(rec.waterMl);
      if (rec.rationale) {
        setCoachNote(rec.rationale);
      }
      onShowToast('AI optimized macros from 7-day intake');
    } catch {
      // Deterministic nutritional heuristic fallback if API fails
      const loggedDays = client.days7.filter((d) => d.meals.some((m) => m.kcal > 0));
      const avgP =
        loggedDays.length > 0
          ? Math.round(
              loggedDays.reduce(
                (s, d) => s + d.meals.reduce((ms, m) => ms + m.protein, 0),
                0
              ) / loggedDays.length
            )
          : protein;
      const nextP = avgP < protein - 15 ? Math.max(120, protein - 10) : protein + 5;
      const nextC = Math.max(80, carbs - 10);
      setProtein(nextP);
      setCarbs(nextC);
      onShowToast('Adjusted protein & carbs based on 7-day adherence');
    } finally {
      setAiLoading(false);
    }
  };

  const handleRemoveFoodItem = (mealIdx: number, itemIdx: number) => {
    setMeals((prev) =>
      prev.map((m, mIdx) =>
        mIdx === mealIdx
          ? { ...m, items: m.items.filter((_, iIdx) => iIdx !== itemIdx) }
          : m
      )
    );
  };

  const handleAddQuickFood = (item: (typeof QUICK_ADD_FOODS)[number]) => {
    if (activeMealIdx === null) return;
    setMeals((prev) =>
      prev.map((m, idx) =>
        idx === activeMealIdx
          ? {
              ...m,
              items: [
                ...m.items,
                {
                  id: `fi-${Date.now()}`,
                  name: item.name,
                  kcal: item.kcal,
                  protein: item.protein,
                  carbs: item.carbs,
                  fat: item.fat,
                },
              ],
            }
          : m
      )
    );
    setActiveMealIdx(null);
  };

  const handleAddCustomFood = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeMealIdx === null) return;
    const trimmed = customFoodName.trim();
    if (!trimmed) return;
    const kcalVal = Math.max(20, Number(customFoodKcal) || 200);
    setMeals((prev) =>
      prev.map((m, idx) =>
        idx === activeMealIdx
          ? {
              ...m,
              items: [
                ...m.items,
                {
                  id: `fc-${Date.now()}`,
                  name: trimmed,
                  kcal: kcalVal,
                  protein: Math.round((kcalVal * 0.25) / 4),
                  carbs: Math.round((kcalVal * 0.45) / 4),
                  fat: Math.round((kcalVal * 0.3) / 9),
                },
              ],
            }
          : m
      )
    );
    setCustomFoodName('');
    setCustomFoodKcal('');
    setActiveMealIdx(null);
  };

  const handleAddMealSlot = () => {
    const slotPresets = [
      { name: 'Pre-Workout', time: '4:00 PM', slot: 'snack' as MealSlot },
      { name: 'Post-Workout', time: '6:30 PM', slot: 'snack' as MealSlot },
      { name: 'Evening Snack', time: '9:30 PM', slot: 'snack' as MealSlot },
    ];
    const preset = slotPresets[meals.length % slotPresets.length];
    setMeals((prev) => [
      ...prev,
      {
        id: `slot-${Date.now()}`,
        slot: preset.slot,
        name: preset.name,
        time: preset.time,
        items: [
          {
            id: `it-${Date.now()}`,
            name: 'Whey protein shake',
            kcal: 130,
            protein: 27,
            carbs: 3,
            fat: 1,
          },
        ],
      },
    ]);
  };

  const handleSave = () => {
    const prescribedMeals: CoachPrescribedMeal[] = meals.map((m) => {
      const sumKcal = m.items.reduce((s, it) => s + it.kcal, 0);
      const sumP = m.items.reduce((s, it) => s + it.protein, 0);
      const sumC = m.items.reduce((s, it) => s + it.carbs, 0);
      const sumF = m.items.reduce((s, it) => s + it.fat, 0);
      return {
        id: m.id,
        slot: m.slot,
        title: m.name,
        itemsSummary: m.items.map((it) => it.name).join(', ') || 'Custom meal slot',
        kcal: sumKcal,
        protein: sumP,
        carbs: sumC,
        fat: sumF,
        fibre: Math.round(fibre / Math.max(1, meals.length)),
      };
    });

    const splitSuffix = client.planName.includes('·')
      ? ` · ${client.planName.split('·').slice(1).join('·').trim()}`
      : '';

    onSave({
      planName: `${planName.trim() || 'Custom Nutrition Plan'}${splitSuffix}`,
      mealsPerDay,
      kcalTarget: Math.max(1200, macroCalc.kcal),
      proteinTarget: Math.max(40, protein),
      carbsTarget: Math.max(20, carbs),
      fatTarget: Math.max(20, fat),
      fibreTarget: Math.max(15, fibre),
      waterTargetMl: Math.max(1000, waterMl),
      coachNote: coachNote.trim() || client.coachNote,
      prescribedMeals,
    });
  };

  return (
    <div className="min-h-[100svh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col">
      <div className="w-full max-w-md lg:max-w-4xl mx-auto flex-1 flex flex-col">
        {/* Contextual Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-5 lg:px-8 pt-3.5 pb-3 grid grid-cols-[auto_1fr_auto] items-center gap-2 border-b border-outline-variant/70">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to client"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <div className="flex flex-col items-center text-center min-w-0">
            <h1 className="font-title text-[17px] font-semibold text-on-surface truncate">
              Edit Nutrition Plan
            </h1>
            <span className="font-label text-xs text-on-surface-variant truncate">
              {client.name} · {client.weekLabel || 'Week 4'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleAiAdjust}
            disabled={aiLoading}
            className="inline-flex items-center gap-1.5 min-h-10 px-3.5 py-1.5 rounded-full bg-surface border border-outline-variant shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface font-label text-xs font-semibold hover:bg-surface-container-low active:scale-95 transition-all shrink-0 disabled:opacity-60"
          >
            {aiLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            )}
            <span>{aiLoading ? 'Tuning' : 'AI Adjust'}</span>
          </button>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-5 lg:px-8 pt-4 pb-8 flex flex-col gap-3.5">
          {/* Plan Name & Meal Frequency */}
          <section
            aria-label="Plan details"
            className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
          >
            <div className="flex flex-col gap-1.5">
              <label htmlFor="coach-nut-plan-name" className="font-label text-xs font-semibold text-on-surface">
                Plan Name
              </label>
              <input
                id="coach-nut-plan-name"
                type="text"
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                className="w-full min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-on-surface font-body text-sm focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="font-label text-xs font-medium text-on-surface-variant">
                Meals per day
              </span>
              <div
                className="inline-flex rounded-full bg-surface-container-low p-0.5 border border-outline-variant"
                role="group"
                aria-label="Meals per day"
              >
                {([3, 4, 5] as const).map((freq) => (
                  <button
                    key={freq}
                    type="button"
                    onClick={() => handleFrequencyChange(freq)}
                    className={`min-h-8 px-3.5 py-1 rounded-full font-label text-xs font-semibold transition-colors ${
                      mealsPerDay === freq
                        ? 'bg-primary text-on-primary'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {freq}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Daily Macro & Calorie Targets */}
          <section
            aria-label="Daily targets"
            className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col">
                <h2 className="font-title text-[16px] font-semibold text-on-surface">
                  Daily Targets
                </h2>
                <span className="font-label text-xs text-on-surface-variant">
                  Auto-calculated from macros
                </span>
              </div>
              <div className="px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-mono text-xs font-semibold tabular-nums">
                {macroCalc.kcal.toLocaleString()} kcal
              </div>
            </div>

            {/* Macro Split Bar */}
            <div className="flex flex-col gap-1.5">
              <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden flex">
                <div
                  className="h-full bg-brand-green transition-all duration-200"
                  style={{ width: `${macroCalc.pPct}%` }}
                />
                <div
                  className="h-full bg-brand-coral transition-all duration-200"
                  style={{ width: `${macroCalc.cPct}%` }}
                />
                <div
                  className="h-full bg-brand-sky transition-all duration-200"
                  style={{ width: `${macroCalc.fPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between font-label text-xs text-on-surface-variant tabular-nums">
                <span>P {macroCalc.pPct}%</span>
                <span>C {macroCalc.cPct}%</span>
                <span>F {macroCalc.fPct}%</span>
              </div>
            </div>

            {/* Easy Stepper Inputs */}
            <div className="flex flex-col gap-2.5 pt-1">
              {[
                {
                  key: 'protein',
                  label: 'Protein',
                  dotClass: 'bg-brand-green',
                  value: protein,
                  min: 40,
                  max: 400,
                  onChange: setProtein,
                },
                {
                  key: 'carbs',
                  label: 'Carbs',
                  dotClass: 'bg-brand-coral',
                  value: carbs,
                  min: 20,
                  max: 600,
                  onChange: setCarbs,
                },
                {
                  key: 'fat',
                  label: 'Fat',
                  dotClass: 'bg-brand-sky',
                  value: fat,
                  min: 20,
                  max: 200,
                  onChange: setFat,
                },
              ].map((row) => (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-surface-container-low border border-outline-variant/80 px-3.5 py-2"
                >
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${row.dotClass} shrink-0`} />
                    <span className="font-label text-xs font-semibold text-on-surface">
                      {row.label}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => row.onChange(Math.max(row.min, row.value - 5))}
                      aria-label={`Decrease ${row.label} by 5g`}
                      className="w-9 h-9 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container active:scale-95 transition-all"
                    >
                      <Minus className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <div className="flex items-baseline gap-0.5 w-16 justify-center">
                      <input
                        type="number"
                        aria-label={`${row.label} grams`}
                        value={row.value}
                        min={row.min}
                        max={row.max}
                        onChange={(e) =>
                          row.onChange(Math.max(0, Number(e.target.value) || 0))
                        }
                        className="w-12 text-center bg-transparent border-0 p-0 font-mono text-[15px] font-semibold text-on-surface tabular-nums focus:ring-0 outline-none"
                      />
                      <span className="font-label text-xs text-on-surface-variant">g</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => row.onChange(Math.min(row.max, row.value + 5))}
                      aria-label={`Increase ${row.label} by 5g`}
                      className="w-9 h-9 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container active:scale-95 transition-all"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Fibre & Hydration Secondary Row */}
            <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-outline-variant/60">
              <div className="flex flex-col gap-1">
                <label htmlFor="nut-fibre" className="font-label text-[11px] font-medium text-on-surface-variant">
                  Fibre Target (g)
                </label>
                <input
                  id="nut-fibre"
                  type="number"
                  min={15}
                  max={80}
                  value={fibre}
                  onChange={(e) => setFibre(Math.max(10, Number(e.target.value) || 30))}
                  className="min-h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-xs font-semibold text-on-surface tabular-nums outline-none focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="nut-water" className="font-label text-[11px] font-medium text-on-surface-variant">
                  Hydration Goal (ml)
                </label>
                <input
                  id="nut-water"
                  type="number"
                  step={100}
                  min={1000}
                  max={6000}
                  value={waterMl}
                  onChange={(e) => setWaterMl(Math.max(1000, Number(e.target.value) || 2500))}
                  className="min-h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-xs font-semibold text-on-surface tabular-nums outline-none focus:border-primary"
                />
              </div>
            </div>
          </section>

          {/* Assigned Meals (Editable) */}
          <section aria-label="Assigned meals" className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-[16px] font-semibold text-on-surface">
                Assigned Meals
              </h2>
              <span className="font-label text-xs text-on-surface-variant tabular-nums">
                {meals.length} meals · {totalMealKcal.toLocaleString()} kcal
              </span>
            </div>

            <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2">
              {meals.map((meal, mIdx) => {
                const mealKcal = meal.items.reduce((sum, it) => sum + it.kcal, 0);
                return (
                  <div
                    key={meal.id}
                    className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                          {meal.name}
                        </span>
                        <span className="font-label text-[11px] text-on-surface-variant">
                          {meal.time}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                          {mealKcal} kcal
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveMealIdx(mIdx)}
                          className="inline-flex items-center gap-1 min-h-8 px-2.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Food</span>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      {meal.items.length === 0 ? (
                        <div className="rounded-xl bg-surface-container-low px-3 py-2 text-xs text-on-surface-variant">
                          Empty slot — tap + Food to add items.
                        </div>
                      ) : (
                        meal.items.map((item, iIdx) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between gap-2 bg-surface-container-low rounded-xl px-3 py-2 border border-outline-variant/60"
                          >
                            <span className="font-body text-xs font-medium text-on-surface truncate">
                              {item.name}
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                                {item.kcal} kcal
                              </span>
                              <button
                                type="button"
                                onClick={() => handleRemoveFoodItem(mIdx, iIdx)}
                                aria-label={`Remove ${item.name}`}
                                className="w-7 h-7 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface transition-colors"
                              >
                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleAddMealSlot}
              className="w-full min-h-11 rounded-2xl border border-dashed border-outline-variant bg-surface font-label text-xs font-semibold text-on-surface hover:bg-surface-container-low transition-colors flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Meal Slot</span>
            </button>
          </section>

          {/* Coach Instructions */}
          <section aria-label="Coach instructions" className="flex flex-col gap-1.5">
            <label htmlFor="coach-nut-notes" className="font-title text-[16px] font-semibold text-on-surface">
              Coach Notes
            </label>
            <textarea
              id="coach-nut-notes"
              rows={2}
              value={coachNote}
              onChange={(e) => setCoachNote(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-surface border border-outline-variant/80 text-on-surface font-body text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none resize-none"
            />
          </section>
        </main>

        {/* Sticky Save Bar */}
        <div className="sticky bottom-0 z-20 bg-surface/95 backdrop-blur-md border-t border-outline-variant/80 px-5 lg:px-8 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="px-5 min-h-12 rounded-full bg-surface-container-low border border-outline-variant font-label text-sm font-semibold text-on-surface flex items-center justify-center hover:bg-surface-container transition-colors shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.99] transition-all flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>Save Plan</span>
          </button>
        </div>
      </div>

      {/* Add Food Modal */}
      {activeMealIdx !== null && meals[activeMealIdx] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="food-modal-title"
          className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setActiveMealIdx(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-surface px-5 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-3.5 border-t sm:border border-outline-variant shadow-xl max-h-[85svh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="food-modal-title" className="font-title text-lg font-semibold text-on-surface truncate">
                Add Food to {meals[activeMealIdx].name}
              </h2>
              <button
                type="button"
                onClick={() => setActiveMealIdx(null)}
                aria-label="Close"
                className="w-9 h-9 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-label text-xs font-medium text-on-surface-variant">
                Quick Add
              </span>
              <div className="grid grid-cols-2 gap-2">
                {QUICK_ADD_FOODS.map((food) => (
                  <button
                    key={food.name}
                    type="button"
                    onClick={() => handleAddQuickFood(food)}
                    className="text-left p-2.5 rounded-2xl bg-surface-container-low border border-outline-variant/80 hover:bg-surface-container transition-colors"
                  >
                    <div className="font-label text-xs font-semibold text-on-surface truncate">
                      {food.name}
                    </div>
                    <div className="font-mono text-[11px] text-on-surface-variant tabular-nums mt-0.5">
                      {food.kcal} kcal · {food.protein}g P
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleAddCustomFood}
              className="flex flex-col gap-2 pt-2.5 border-t border-outline-variant/70"
            >
              <span className="font-label text-xs font-medium text-on-surface-variant">
                Or enter custom item
              </span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customFoodName}
                  onChange={(e) => setCustomFoodName(e.target.value)}
                  placeholder="e.g., Oats (60g)"
                  className="flex-1 min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-body text-sm text-on-surface outline-none focus:border-primary"
                />
                <input
                  type="number"
                  value={customFoodKcal}
                  onChange={(e) => setCustomFoodKcal(e.target.value)}
                  placeholder="kcal"
                  className="w-22 min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm text-on-surface tabular-nums outline-none focus:border-primary"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-11 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary transition-colors"
              >
                Add to Meal
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
