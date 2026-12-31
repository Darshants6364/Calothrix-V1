import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  Loader2,
  Minus,
  Play,
  Plus,
  Sparkles,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { analyzeClientWithAI } from '../../services/coachAiService';
import type { MealSlot } from '../../types/calothrix';
import type {
  CoachClient,
  CoachPrescribedMeal,
  CoachRecipeItem,
} from '../../types/coach';
import {
  normalizeExternalHttpUrl,
  resolvePrescribedMealWithRecipe,
  slotToRecipeCategory,
} from '../../utils/recipeMedia';
import { CoachRecipeDetailView } from './CoachRecipeDetailView';
import { useAndroidBackHandler } from '../../context/CalothrixContext';

const SLOT_ORDER: Array<{
  slot: MealSlot;
  label: string;
  time: string;
}> = [
  { slot: 'breakfast', label: 'Breakfast', time: '8:00 AM' },
  { slot: 'lunch', label: 'Lunch', time: '1:00 PM' },
  { slot: 'snack', label: 'Snack', time: '4:30 PM' },
  { slot: 'dinner', label: 'Dinner', time: '8:00 PM' },
];

interface CuratedOptionPreset {
  slot: MealSlot;
  title: string;
  itemsSummary: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
}

const CURATED_SLOT_OPTIONS: CuratedOptionPreset[] = [
  // Breakfast options
  {
    slot: 'breakfast',
    title: 'Greek Yogurt & Chia Crunch Bowl',
    itemsSummary: '200g 0% Greek yogurt, berries, 10g chia seeds',
    kcal: 340,
    protein: 32,
    carbs: 29,
    fat: 9,
    fibre: 8,
  },
  {
    slot: 'breakfast',
    title: 'Egg White & Oats Protein Bowl',
    itemsSummary: '4 egg whites + 1 whole egg, 45g rolled oats, berries',
    kcal: 390,
    protein: 34,
    carbs: 42,
    fat: 9,
    fibre: 7,
  },
  {
    slot: 'breakfast',
    title: 'Paneer Bhurji & Multigrain Toast',
    itemsSummary: '130g low-fat paneer scramble, 2 multigrain toast, herbs',
    kcal: 430,
    protein: 29,
    carbs: 38,
    fat: 16,
    fibre: 6,
  },
  {
    slot: 'breakfast',
    title: 'Moong Dal Chilla & Mint Chutney',
    itemsSummary: '2 protein moong chillas, 80g paneer stuffing, mint chutney',
    kcal: 380,
    protein: 28,
    carbs: 40,
    fat: 10,
    fibre: 7,
  },
  {
    slot: 'breakfast',
    title: 'Avocado Toast & Poached Eggs',
    itemsSummary: '2 sourdough slices, 2 eggs + 2 whites, 1/2 avocado',
    kcal: 440,
    protein: 28,
    carbs: 36,
    fat: 20,
    fibre: 7,
  },
  // Lunch options
  {
    slot: 'lunch',
    title: 'Peri-Peri Chicken & Sweet Potato',
    itemsSummary: '170g grilled chicken breast, 160g baked sweet potato, greens',
    kcal: 540,
    protein: 48,
    carbs: 56,
    fat: 12,
    fibre: 7,
  },
  {
    slot: 'lunch',
    title: 'Mediterranean Chicken Quinoa Bowl',
    itemsSummary: '160g grilled chicken, 140g cooked quinoa, cucumber, feta',
    kcal: 560,
    protein: 46,
    carbs: 54,
    fat: 15,
    fibre: 8,
  },
  {
    slot: 'lunch',
    title: 'Tandoori Paneer, Dal & Jeera Rice',
    itemsSummary: '150g grilled paneer, 150g yellow dal, 130g jeera rice, salad',
    kcal: 590,
    protein: 36,
    carbs: 66,
    fat: 18,
    fibre: 9,
  },
  {
    slot: 'lunch',
    title: 'Turkey Wrap & Roasted Peppers',
    itemsSummary: '150g lean turkey breast, whole-grain tortilla, hummus, greens',
    kcal: 480,
    protein: 42,
    carbs: 48,
    fat: 12,
    fibre: 7,
  },
  // Snack options
  {
    slot: 'snack',
    title: 'Turkey & Avocado Rice Cakes',
    itemsSummary: '110g sliced turkey, 2 rice cakes, 1/4 avocado',
    kcal: 265,
    protein: 24,
    carbs: 22,
    fat: 8,
    fibre: 4,
  },
  {
    slot: 'snack',
    title: 'Whey Isolate & Banana Shake',
    itemsSummary: '1 scoop whey isolate, 1 medium banana, cold water',
    kcal: 235,
    protein: 27,
    carbs: 28,
    fat: 2,
    fibre: 3,
  },
  {
    slot: 'snack',
    title: 'Roasted Chana & Boiled Eggs',
    itemsSummary: '30g roasted chana, 2 boiled eggs, cucumber',
    kcal: 250,
    protein: 20,
    carbs: 18,
    fat: 11,
    fibre: 5,
  },
  {
    slot: 'snack',
    title: 'Cottage Cheese & Almonds',
    itemsSummary: '180g low-fat cottage cheese, 12 almonds, cinnamon',
    kcal: 260,
    protein: 24,
    carbs: 10,
    fat: 13,
    fibre: 3,
  },
  // Dinner options
  {
    slot: 'dinner',
    title: 'Miso Glazed Salmon & Greens',
    itemsSummary: '160g roasted salmon, sautéed bok choy, steamed broccoli',
    kcal: 490,
    protein: 42,
    carbs: 24,
    fat: 22,
    fibre: 6,
  },
  {
    slot: 'dinner',
    title: 'Herb Paneer & Quinoa Stir-Fry',
    itemsSummary: '150g low-fat paneer/tofu, 110g cooked quinoa, broccoli & peppers',
    kcal: 520,
    protein: 38,
    carbs: 48,
    fat: 17,
    fibre: 8,
  },
  {
    slot: 'dinner',
    title: 'Grilled Chicken Caesar Salad',
    itemsSummary: '170g grilled chicken, romaine, light parmesan dressing, croutons',
    kcal: 470,
    protein: 46,
    carbs: 26,
    fat: 18,
    fibre: 5,
  },
  {
    slot: 'dinner',
    title: 'Lemon Garlic Prawns & Zucchini Noodles',
    itemsSummary: '180g tiger prawns, zucchini noodles, cherry tomatoes, olive oil',
    kcal: 390,
    protein: 40,
    carbs: 18,
    fat: 15,
    fibre: 4,
  },
];

function buildInitialOptions(client: CoachClient): CoachPrescribedMeal[] {
  if (client.prescribedMeals && client.prescribedMeals.length > 0) {
    return client.prescribedMeals.map((m, idx) => ({
      ...m,
      id: m.id || `opt-${m.slot}-${idx}-${Date.now()}`,
    }));
  }

  return [];
}

function recipeCategoryMatchesSlot(
  cat: CoachRecipeItem['category'],
  slot: MealSlot
): boolean {
  if (slot === 'breakfast') return cat === 'breakfast';
  if (slot === 'snack') return cat === 'snack';
  return cat === 'lunch-dinner';
}

interface CoachEditNutritionPlanViewProps {
  client: CoachClient;
  coachRecipes?: CoachRecipeItem[];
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
    dailyStepsGoal?: number;
    dailyDistanceGoalKm?: number;
    weeklyOutdoorDays?: number;
    coachNote: string;
    prescribedMeals: CoachPrescribedMeal[];
  }) => void;
  onShowToast: (msg: string) => void;
}

export function CoachEditNutritionPlanView({
  client,
  coachRecipes = [],
  onBack,
  onSave,
  onShowToast,
}: CoachEditNutritionPlanViewProps) {
  const initialPlanName =
    client.planName && client.planName !== 'No plan assigned'
      ? client.planName.split('·')[0].trim()
      : '';
  const initialMealsPerDay: 3 | 4 | 5 =
    client.mealsPerDay === 3 || client.mealsPerDay === 4 || client.mealsPerDay === 5
      ? client.mealsPerDay
      : 4;
  const [protein, setProtein] = useState(Math.max(0, client.proteinTarget || 0));
  const [carbs, setCarbs] = useState(Math.max(0, client.carbsTarget || 0));
  const [fat, setFat] = useState(Math.max(0, client.fatTarget || 0));
  const [fibre, setFibre] = useState(Math.max(0, client.fibreTarget || 0));
  const [waterMl, setWaterMl] = useState(Math.max(0, client.waterTargetMl || 0));
  const [dailySteps, setDailySteps] = useState(
    typeof client.dailyStepsGoal === 'number' && client.dailyStepsGoal >= 1000
      ? client.dailyStepsGoal
      : 8000
  );
  const [dailyDistanceKm, setDailyDistanceKm] = useState(
    typeof client.dailyDistanceGoalKm === 'number' && client.dailyDistanceGoalKm >= 0.5
      ? client.dailyDistanceGoalKm
      : 5
  );
  const [weeklyOutdoorDays, setWeeklyOutdoorDays] = useState(
    typeof client.weeklyOutdoorDays === 'number' && client.weeklyOutdoorDays >= 1
      ? Math.min(7, Math.max(1, client.weeklyOutdoorDays))
      : 4
  );
  const [coachNote, setCoachNote] = useState(client.coachNote || '');
  const [mealOptions, setMealOptions] = useState<CoachPrescribedMeal[]>(() =>
    buildInitialOptions(client)
  );

  // Add / Inspect Meal Option state
  const [inspectingMealId, setInspectingMealId] = useState<string | null>(null);
  const [brokenImgIds, setBrokenImgIds] = useState<Record<string, boolean>>({});
  const [addingSlot, setAddingSlot] = useState<MealSlot | null>(null);
  const [customTitle, setCustomTitle] = useState('');
  const [customItems, setCustomItems] = useState('');
  const [customYoutubeUrl, setCustomYoutubeUrl] = useState('');
  const [customKcal, setCustomKcal] = useState('');
  const [customProtein, setCustomProtein] = useState('');

  // AI Adjust state
  const [aiLoading, setAiLoading] = useState(false);

  useEffect(() => {
    if (!addingSlot) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAddingSlot(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [addingSlot]);

  useAndroidBackHandler(Boolean(addingSlot || inspectingMealId), () => {
    if (addingSlot) {
      setAddingSlot(null);
      return true;
    }
    if (inspectingMealId) {
      setInspectingMealId(null);
      return true;
    }
    return false;
  });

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

  const optionsBySlot = useMemo(() => {
    const grouped: Record<MealSlot, CoachPrescribedMeal[]> = {
      breakfast: [],
      lunch: [],
      snack: [],
      dinner: [],
    };
    mealOptions.forEach((opt) => {
      if (grouped[opt.slot]) {
        grouped[opt.slot].push(opt);
      }
    });
    return grouped;
  }, [mealOptions]);

  const avgDailyPlanKcal = useMemo(() => {
    return SLOT_ORDER.reduce((sum, s) => {
      const list = optionsBySlot[s.slot];
      if (list.length === 0) return sum;
      const slotAvg = list.reduce((acc, item) => acc + item.kcal, 0) / list.length;
      return sum + Math.round(slotAvg);
    }, 0);
  }, [optionsBySlot]);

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
    } catch (err) {
      onShowToast(
        err instanceof Error
          ? err.message
          : 'Unable to optimize macros right now. Please try again.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleRemoveOption = (optionId: string) => {
    setMealOptions((prev) => prev.filter((m) => m.id !== optionId));
  };

  const isOptionAssignedInSlot = (slot: MealSlot, title: string) => {
    const norm = title.trim().toLowerCase();
    return optionsBySlot[slot].some((m) => m.title.trim().toLowerCase() === norm);
  };

  const handleTogglePresetOption = (
    slot: MealSlot,
    option: {
      recipeId?: string;
      title: string;
      itemsSummary: string;
      imageUrl?: string;
      prepMinutes?: number;
      serving?: string;
      prepSteps?: string[];
      youtubeUrl?: string;
      kcal: number;
      protein: number;
      carbs: number;
      fat: number;
      fibre: number;
      coachTip?: string;
    }
  ) => {
    const norm = option.title.trim().toLowerCase();
    const existing = optionsBySlot[slot].find(
      (m) =>
        (option.recipeId && m.recipeId === option.recipeId) ||
        m.title.trim().toLowerCase() === norm
    );
    if (existing) {
      setMealOptions((prev) => prev.filter((m) => m.id !== existing.id));
      return;
    }
    const created: CoachPrescribedMeal = {
      id: `opt-${slot}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      recipeId: option.recipeId,
      slot,
      title: option.title,
      itemsSummary: option.itemsSummary,
      imageUrl: option.imageUrl,
      prepMinutes: option.prepMinutes,
      serving: option.serving,
      prepSteps: option.prepSteps,
      youtubeUrl: option.youtubeUrl,
      kcal: option.kcal,
      protein: option.protein,
      carbs: option.carbs,
      fat: option.fat,
      fibre: option.fibre,
      coachTip: option.coachTip,
    };
    setMealOptions((prev) => [...prev, created]);
  };

  const handleAddCustomOption = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addingSlot) return;
    const trimmed = customTitle.trim();
    if (!trimmed) return;

    const rawYoutube = customYoutubeUrl.trim();
    const cleanedYoutube = rawYoutube ? normalizeExternalHttpUrl(rawYoutube) : undefined;
    if (rawYoutube && !cleanedYoutube) {
      onShowToast('Enter a valid YouTube or video URL');
      return;
    }

    const kcalNum = Number(customKcal);
    const kcalVal = customKcal.trim() !== '' && Number.isFinite(kcalNum) ? Math.max(0, kcalNum) : 350;
    const pNum = Number(customProtein);
    const pVal =
      customProtein.trim() !== '' && Number.isFinite(pNum)
        ? Math.max(0, pNum)
        : Math.round((kcalVal * 0.28) / 4);
    const remainingKcal = Math.max(0, kcalVal - pVal * 4);
    const cVal = Math.round((remainingKcal * 0.62) / 4);
    const fVal = Math.max(0, Math.round((remainingKcal * 0.38) / 9));

    const created: CoachPrescribedMeal = {
      id: `opt-${addingSlot}-cust-${Date.now()}`,
      slot: addingSlot,
      title: trimmed,
      itemsSummary: customItems.trim() || `${trimmed} · 1 serving`,
      imageUrl: '',
      youtubeUrl: cleanedYoutube ?? undefined,
      kcal: kcalVal,
      protein: pVal,
      carbs: cVal,
      fat: fVal,
      fibre: 5,
    };

    setMealOptions((prev) => [...prev, created]);
    setCustomTitle('');
    setCustomItems('');
    setCustomYoutubeUrl('');
    setCustomKcal('');
    setCustomProtein('');
    setAddingSlot(null);
    onShowToast(`Added ${trimmed} to ${addingSlot}`);
  };

  const handleSave = () => {
    // Keep slot order grouped cleanly: breakfast -> lunch -> snack -> dinner
    const ordered: CoachPrescribedMeal[] = SLOT_ORDER.flatMap(
      (s) => optionsBySlot[s.slot]
    );

    const activeSlots = SLOT_ORDER.filter((s) => optionsBySlot[s.slot].length > 0).length;
    const derivedMealsPerDay: 3 | 4 | 5 =
      activeSlots >= 5
        ? 5
        : activeSlots === 3
        ? 3
        : activeSlots === 4
        ? 4
        : initialMealsPerDay;

    onSave({
      planName: initialPlanName || 'Nutrition Plan',
      mealsPerDay: derivedMealsPerDay,
      kcalTarget: Math.max(0, macroCalc.kcal),
      proteinTarget: Math.max(0, protein),
      carbsTarget: Math.max(0, carbs),
      fatTarget: Math.max(0, fat),
      fibreTarget: Math.max(0, fibre),
      waterTargetMl: Math.max(0, waterMl),
      dailyStepsGoal: Math.round(Math.min(50000, Math.max(1000, dailySteps || 8000))),
      dailyDistanceGoalKm: Number(Math.min(100, Math.max(0.5, dailyDistanceKm || 5)).toFixed(1)),
      weeklyOutdoorDays: Math.min(7, Math.max(1, Math.round(weeklyOutdoorDays || 4))),
      coachNote: coachNote.trim(),
      prescribedMeals: ordered,
    });
  };

  const activeSlotMeta = SLOT_ORDER.find((s) => s.slot === addingSlot);
  const matchingCoachRecipes = useMemo(() => {
    if (!addingSlot) return [];
    const matched = coachRecipes.filter((r) =>
      recipeCategoryMatchesSlot(r.category, addingSlot)
    );
    const rest = coachRecipes.filter(
      (r) => !recipeCategoryMatchesSlot(r.category, addingSlot)
    );
    return [...matched, ...rest].slice(0, 6);
  }, [addingSlot, coachRecipes]);

  const curatedForSlot = useMemo(() => {
    if (!addingSlot) return [];
    return CURATED_SLOT_OPTIONS.filter((o) => o.slot === addingSlot);
  }, [addingSlot]);

  if (inspectingMealId) {
    const rawOpt = mealOptions.find((m) => m.id === inspectingMealId);
    if (rawOpt) {
      const resolvedOpt = resolvePrescribedMealWithRecipe(rawOpt, coachRecipes);
      const slotMeta = SLOT_ORDER.find((s) => s.slot === resolvedOpt.slot);
      const asRecipeItem: CoachRecipeItem = {
        id: resolvedOpt.recipeId ?? resolvedOpt.id,
        name: resolvedOpt.title,
        category: slotToRecipeCategory(resolvedOpt.slot),
        prepMinutes: resolvedOpt.prepMinutes ?? 15,
        serving: resolvedOpt.serving ?? '1 meal',
        ingredientsSummary: resolvedOpt.itemsSummary,
        prepSteps: resolvedOpt.prepSteps,
        coachNote:
          resolvedOpt.coachTip ??
          'Balanced meal aligned with client daily nutrition targets.',
        imageUrl: resolvedOpt.imageUrl,
        youtubeUrl: resolvedOpt.youtubeUrl,
        kcal: resolvedOpt.kcal,
        protein: resolvedOpt.protein,
        carbs: resolvedOpt.carbs,
        fat: resolvedOpt.fat,
        fibre: resolvedOpt.fibre,
        assignedClientIds: [client.id],
        accentTone: 'green',
      };
      return (
        <CoachRecipeDetailView
          key={resolvedOpt.id}
          recipe={asRecipeItem}
          backLabel="Back to nutrition plan"
          subtitleOverride={`${slotMeta?.label ?? 'Meal'} · ${client.name}`}
          onBack={() => setInspectingMealId(null)}
          onUpdateRecipe={(updatedItem) => {
            setMealOptions((prev) =>
              prev.map((m) =>
                m.id === resolvedOpt.id
                  ? {
                      ...m,
                      title: updatedItem.name,
                      itemsSummary: updatedItem.ingredientsSummary,
                      imageUrl: updatedItem.imageUrl,
                      youtubeUrl: updatedItem.youtubeUrl,
                      prepMinutes: updatedItem.prepMinutes,
                      serving: updatedItem.serving,
                      prepSteps: updatedItem.prepSteps,
                      coachTip: updatedItem.coachNote,
                      kcal: updatedItem.kcal,
                      protein: updatedItem.protein,
                      carbs: updatedItem.carbs,
                      fat: updatedItem.fat,
                      fibre: updatedItem.fibre,
                    }
                  : m
              )
            );
          }}
          onShowToast={onShowToast}
        />
      );
    }
  }

  return (
    <div className="min-h-[100dvh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col overflow-x-clip">
      <div className="w-full max-w-md lg:max-w-4xl mx-auto flex-1 flex flex-col">
        {/* Contextual Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-outline-variant/70">
          <div className="justify-self-start min-w-11">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to client"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="justify-self-center flex flex-col items-center text-center min-w-0 max-w-full">
            <h1 className="font-title text-[16px] sm:text-[17px] font-semibold text-on-surface truncate max-w-full">
              Edit Nutrition Plan
            </h1>
            <span className="font-label text-xs text-on-surface-variant truncate max-w-full">
              {client.name}{client.weekLabel ? ` · ${client.weekLabel}` : ''}
            </span>
          </div>

          <div className="justify-self-end">
            <button
              type="button"
              onClick={handleAiAdjust}
              disabled={aiLoading}
              className="inline-flex items-center gap-1.5 min-h-10 px-3 sm:px-3.5 py-1.5 rounded-full bg-surface border border-outline-variant shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface font-label text-xs font-semibold hover:bg-surface-container-low active:scale-95 transition-all shrink-0 disabled:opacity-60"
            >
              {aiLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              )}
              <span>{aiLoading ? 'Tuning' : 'AI Adjust'}</span>
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-4 flex flex-col gap-3.5">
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
                  className="h-full bg-macro-protein transition-all duration-200"
                  style={{ width: `${macroCalc.pPct}%` }}
                />
                <div
                  className="h-full bg-macro-carbs transition-all duration-200"
                  style={{ width: `${macroCalc.cPct}%` }}
                />
                <div
                  className="h-full bg-macro-fat transition-all duration-200"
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
                  dotClass: 'bg-macro-protein',
                  value: protein,
                  min: 0,
                  max: 400,
                  onChange: setProtein,
                },
                {
                  key: 'carbs',
                  label: 'Carbs',
                  dotClass: 'bg-macro-carbs',
                  value: carbs,
                  min: 0,
                  max: 600,
                  onChange: setCarbs,
                },
                {
                  key: 'fat',
                  label: 'Fat',
                  dotClass: 'bg-macro-fat',
                  value: fat,
                  min: 0,
                  max: 200,
                  onChange: setFat,
                },
              ].map((row) => (
                <div
                  key={row.key}
                  className="flex items-center justify-between gap-2 rounded-2xl bg-surface-container-low border border-outline-variant/80 px-3 sm:px-3.5 py-2"
                >
                  <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                    <span className={`w-2.5 h-2.5 rounded-full ${row.dotClass} shrink-0`} />
                    <span className="font-label text-xs font-semibold text-on-surface truncate">
                      {row.label}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => row.onChange(Math.max(row.min, row.value - 5))}
                      aria-label={`Decrease ${row.label} by 5g`}
                      className="w-10 h-10 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container active:scale-95 transition-all"
                    >
                      <Minus className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <div className="flex items-baseline gap-0.5 w-12 min-[360px]:w-14 sm:w-16 justify-center">
                      <input
                        type="number"
                        inputMode="numeric"
                        aria-label={`${row.label} grams`}
                        value={row.value}
                        min={row.min}
                        max={row.max}
                        onChange={(e) =>
                          row.onChange(Math.max(0, Number(e.target.value) || 0))
                        }
                        className="w-11 sm:w-12 text-center bg-transparent border-0 p-0 font-mono text-base sm:text-[15px] font-semibold text-on-surface tabular-nums focus:ring-0 outline-none"
                      />
                      <span className="font-label text-xs text-on-surface-variant">g</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => row.onChange(Math.min(row.max, row.value + 5))}
                      aria-label={`Increase ${row.label} by 5g`}
                      className="w-10 h-10 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container active:scale-95 transition-all"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Fibre & Hydration Secondary Row */}
            <div className="grid grid-cols-2 gap-2.5 pt-1 border-t border-outline-variant/60">
              <div className="flex flex-col gap-1 min-w-0">
                <label htmlFor="nut-fibre" className="font-label text-[11px] font-medium text-on-surface-variant">
                  Fibre Target (g)
                </label>
                <input
                  id="nut-fibre"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={80}
                  value={fibre}
                  onChange={(e) => setFibre(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full min-w-0 min-h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-xs font-semibold text-on-surface tabular-nums outline-none focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <label htmlFor="nut-water" className="font-label text-[11px] font-medium text-on-surface-variant">
                  Hydration Goal (ml)
                </label>
                <input
                  id="nut-water"
                  type="number"
                  inputMode="numeric"
                  step={100}
                  min={0}
                  max={6000}
                  value={waterMl}
                  onChange={(e) => setWaterMl(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full min-w-0 min-h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-xs font-semibold text-on-surface tabular-nums outline-none focus:border-primary"
                />
              </div>
            </div>

            {/* Outdoor Activity Goals Row */}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-outline-variant/60">
              <div className="flex flex-col gap-1 min-w-0">
                <label htmlFor="nut-steps" className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                  Daily steps
                </label>
                <input
                  id="nut-steps"
                  type="number"
                  inputMode="numeric"
                  step={500}
                  min={1000}
                  max={50000}
                  value={dailySteps}
                  onChange={(e) => setDailySteps(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full min-w-0 min-h-10 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-xs font-semibold text-on-surface tabular-nums outline-none focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <label htmlFor="nut-dist" className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                  Distance (km)
                </label>
                <input
                  id="nut-dist"
                  type="number"
                  inputMode="decimal"
                  step={0.5}
                  min={0.5}
                  max={100}
                  value={dailyDistanceKm}
                  onChange={(e) => setDailyDistanceKm(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full min-w-0 min-h-10 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-xs font-semibold text-on-surface tabular-nums outline-none focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <label htmlFor="nut-odays" className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                  Outdoor d/wk
                </label>
                <input
                  id="nut-odays"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={7}
                  value={weeklyOutdoorDays}
                  onChange={(e) => setWeeklyOutdoorDays(Math.max(1, Math.min(7, Number(e.target.value) || 1)))}
                  className="w-full min-w-0 min-h-10 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-xs font-semibold text-on-surface tabular-nums outline-none focus:border-primary"
                />
              </div>
            </div>
          </section>

          {/* Assigned Meals (Multiple Options per Meal Time) */}
          <section aria-label="Assigned meal options" className="flex flex-col gap-2.5">
            <div className="flex items-start justify-between gap-2 flex-wrap">
              <div className="flex flex-col min-w-0">
                <h2 className="font-title text-[16px] font-semibold text-on-surface">
                  Assigned Meals
                </h2>
                <span className="font-label text-xs text-on-surface-variant">
                  Suggest 1–4 options per meal time for client to choose &amp; log
                </span>
              </div>
              <span className="font-label text-xs font-semibold text-on-surface-variant tabular-nums shrink-0 mt-0.5">
                {mealOptions.length} options · ~{avgDailyPlanKcal.toLocaleString()} kcal
              </span>
            </div>

            <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2">
              {SLOT_ORDER.map((slotMeta) => {
                const slotList = optionsBySlot[slotMeta.slot];
                return (
                  <div
                    key={slotMeta.slot}
                    className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-title text-[15px] font-semibold text-on-surface">
                            {slotMeta.label}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-water-tint text-brand-blue-dark font-label text-[10px] font-semibold tabular-nums">
                            {slotList.length} {slotList.length === 1 ? 'meal' : 'meals'}
                          </span>
                        </div>
                        <span className="font-label text-[11px] text-on-surface-variant">
                          {slotMeta.time} · Client chooses 1
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setAddingSlot(slotMeta.slot)}
                        className="inline-flex items-center gap-1 min-h-10 px-3.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Add</span>
                      </button>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      {slotList.length === 0 ? (
                        <button
                          type="button"
                          onClick={() => setAddingSlot(slotMeta.slot)}
                          className="rounded-xl border border-dashed border-outline-variant bg-surface-container-low/60 px-3 py-2.5 text-xs text-on-surface-variant hover:text-on-surface text-left transition-colors"
                        >
                          No meals suggested yet — tap + Add to suggest recipes for {slotMeta.label.toLowerCase()}.
                        </button>
                      ) : (
                        slotList.map((rawOpt) => {
                          const opt = resolvePrescribedMealWithRecipe(rawOpt, coachRecipes);
                          const hasThumb = Boolean(opt.imageUrl && !brokenImgIds[opt.id]);
                          const hasVideo = Boolean(normalizeExternalHttpUrl(opt.youtubeUrl));
                          return (
                            <div
                              key={opt.id}
                              className="flex items-center justify-between gap-2 bg-surface-container-low rounded-2xl px-3 py-2.5 border border-outline-variant/60"
                            >
                              <button
                                type="button"
                                onClick={() => setInspectingMealId(opt.id)}
                                className="flex items-center gap-2.5 min-w-0 flex-1 text-left group"
                              >
                                {hasThumb ? (
                                  <img
                                    src={opt.imageUrl}
                                    alt={opt.title}
                                    referrerPolicy="no-referrer"
                                    onError={() =>
                                      setBrokenImgIds((prev) => ({ ...prev, [opt.id]: true }))
                                    }
                                    className="w-11 h-11 rounded-xl object-cover border border-outline-variant/70 shrink-0"
                                  />
                                ) : (
                                  <span className="w-11 h-11 rounded-xl bg-surface border border-outline-variant/70 flex items-center justify-center shrink-0 text-primary">
                                    <UtensilsCrossed className="w-4 h-4" aria-hidden="true" />
                                  </span>
                                )}
                                <div className="flex flex-col min-w-0 flex-1">
                                  <span className="font-title text-[13px] font-semibold text-on-surface truncate group-hover:text-primary transition-colors">
                                    {opt.title}
                                  </span>
                                  <span className="font-body text-[11px] text-on-surface-variant truncate mt-0.5">
                                    {opt.itemsSummary}
                                  </span>
                                  <div className="flex items-center gap-2 font-mono text-[11px] text-on-surface-variant tabular-nums mt-0.5 flex-wrap">
                                    <span>
                                      {opt.kcal} kcal · {opt.protein}P · {opt.carbs}C · {opt.fat}F
                                    </span>
                                    {hasVideo && (
                                      <span className="inline-flex items-center gap-0.5 font-label font-semibold text-brand-coral">
                                        <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                                        Video
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </button>

                              <button
                                type="button"
                                onClick={() => handleRemoveOption(opt.id)}
                                aria-label={`Remove ${opt.title}`}
                                className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:text-brand-coral hover:bg-surface transition-colors shrink-0"
                              >
                                <X className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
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
              placeholder="Add nutrition guidance or reminders for this client..."
              className="w-full px-3.5 py-2.5 rounded-2xl bg-surface border border-outline-variant/80 text-on-surface font-body text-base sm:text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none resize-none"
            />
          </section>
        </main>

        {/* Sticky Save Bar */}
        <div className="sticky bottom-0 z-20 bg-surface/95 backdrop-blur-md border-t border-outline-variant/80 px-4 sm:px-5 lg:px-8 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center gap-2.5">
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
            <span>Save &amp; Sync Options</span>
          </button>
        </div>
      </div>

      {/* Add Meal / Recipe Option Modal */}
      {addingSlot && activeSlotMeta && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="meal-option-modal-title"
          className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setAddingSlot(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-surface px-4 sm:px-5 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-3.5 border-t sm:border border-outline-variant shadow-xl max-h-[88dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 id="meal-option-modal-title" className="font-title text-lg font-semibold text-on-surface truncate">
                  {activeSlotMeta.label} Options
                </h2>
                <p className="font-label text-xs text-on-surface-variant">
                  Tap meals or recipes to suggest for {client.name.split(' ')[0]}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddingSlot(null)}
                aria-label="Done"
                className="min-h-10 px-3.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold shrink-0"
              >
                Done ({optionsBySlot[addingSlot].length})
              </button>
            </div>

            {/* Coach Recipes Library */}
            {matchingCoachRecipes.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <span className="inline-flex items-center gap-1.5 font-label text-xs font-semibold text-on-surface">
                  <BookOpen className="w-3.5 h-3.5 text-brand-blue-dark" aria-hidden="true" />
                  <span>From Coach Recipes</span>
                </span>
                <div className="flex flex-col gap-1.5">
                  {matchingCoachRecipes.map((rec) => {
                    const added = isOptionAssignedInSlot(addingSlot, rec.name);
                    const hasThumb = Boolean(rec.imageUrl && !brokenImgIds[rec.id]);
                    const hasVideo = Boolean(normalizeExternalHttpUrl(rec.youtubeUrl));
                    return (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() =>
                          handleTogglePresetOption(addingSlot, {
                            recipeId: rec.id,
                            title: rec.name,
                            itemsSummary: rec.ingredientsSummary,
                            imageUrl: rec.imageUrl,
                            prepMinutes: rec.prepMinutes,
                            serving: rec.serving,
                            prepSteps: rec.prepSteps,
                            youtubeUrl: rec.youtubeUrl,
                            kcal: rec.kcal,
                            protein: rec.protein,
                            carbs: rec.carbs,
                            fat: rec.fat,
                            fibre: rec.fibre,
                            coachTip: rec.coachNote,
                          })
                        }
                        className={`w-full rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left transition-all ${
                          added
                            ? 'bg-water-tint/70 border-brand-blue/50'
                            : 'bg-surface-container-low border-outline-variant/80 hover:bg-surface-container'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          {hasThumb ? (
                            <img
                              src={rec.imageUrl}
                              alt={rec.name}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenImgIds((prev) => ({ ...prev, [rec.id]: true }))
                              }
                              className="w-10 h-10 rounded-xl object-cover border border-outline-variant/70 shrink-0"
                            />
                          ) : (
                            <span className="w-10 h-10 rounded-xl bg-surface border border-outline-variant/70 flex items-center justify-center shrink-0 text-primary">
                              <UtensilsCrossed className="w-4 h-4" aria-hidden="true" />
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="font-title text-xs font-semibold text-on-surface truncate">
                              {rec.name}
                            </div>
                            <div className="flex items-center gap-1.5 font-mono text-[11px] text-on-surface-variant tabular-nums truncate">
                              <span>
                                {rec.kcal} kcal · {rec.protein}g P · {rec.ingredientsSummary}
                              </span>
                              {hasVideo && (
                                <span className="inline-flex items-center gap-0.5 font-label font-semibold text-brand-coral shrink-0">
                                  <Play className="w-2.5 h-2.5 fill-current" aria-hidden="true" />
                                  Video
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                            added
                              ? 'bg-brand-blue-dark text-white'
                              : 'bg-surface border border-outline-variant text-on-surface'
                          }`}
                        >
                          {added ? (
                            <Check className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Plus className="w-4 h-4" aria-hidden="true" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Curated Slot Suggestions */}
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-xs font-semibold text-on-surface">
                Quick {activeSlotMeta.label} Ideas
              </span>
              <div className="flex flex-col gap-1.5">
                {curatedForSlot.map((item) => {
                  const added = isOptionAssignedInSlot(addingSlot, item.title);
                  return (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => handleTogglePresetOption(addingSlot, item)}
                      className={`w-full rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left transition-all ${
                        added
                          ? 'bg-water-tint/70 border-brand-blue/50'
                          : 'bg-surface-container-low border-outline-variant/80 hover:bg-surface-container'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-title text-xs font-semibold text-on-surface truncate">
                          {item.title}
                        </div>
                        <div className="font-body text-[11px] text-on-surface-variant truncate">
                          {item.itemsSummary}
                        </div>
                        <div className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                          {item.kcal} kcal · {item.protein}P · {item.carbs}C · {item.fat}F
                        </div>
                      </div>
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                          added
                            ? 'bg-brand-blue-dark text-white'
                            : 'bg-surface border border-outline-variant text-on-surface'
                        }`}
                      >
                        {added ? (
                          <Check className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Plus className="w-4 h-4" aria-hidden="true" />
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Meal Option Form */}
            <form
              onSubmit={handleAddCustomOption}
              className="flex flex-col gap-2.5 pt-2.5 border-t border-outline-variant/70"
            >
              <span className="font-label text-xs font-semibold text-on-surface">
                Or create custom {activeSlotMeta.label.toLowerCase()} option
              </span>
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Option name (e.g., Besan Chilla & Curd)"
                className="w-full min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-body text-base sm:text-sm text-on-surface outline-none focus:border-primary"
              />
              <input
                type="text"
                value={customItems}
                onChange={(e) => setCustomItems(e.target.value)}
                placeholder="Ingredients / portion (e.g., 2 chillas, 150g low-fat curd)"
                className="w-full min-h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-body text-base sm:text-xs text-on-surface outline-none focus:border-primary"
              />
              <input
                type="url"
                value={customYoutubeUrl}
                onChange={(e) => setCustomYoutubeUrl(e.target.value)}
                placeholder="YouTube video link (optional)"
                aria-label="YouTube video link"
                className="w-full min-h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-body text-base sm:text-xs text-on-surface outline-none focus:border-primary"
              />
              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1 min-w-0">
                  <label htmlFor="opt-kcal" className="font-label text-[11px] text-on-surface-variant">
                    Calories (kcal)
                  </label>
                  <input
                    id="opt-kcal"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={2000}
                    value={customKcal}
                    onChange={(e) => setCustomKcal(e.target.value)}
                    placeholder="e.g. 420"
                    className="w-full min-w-0 min-h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm text-on-surface tabular-nums outline-none focus:border-primary"
                  />
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <label htmlFor="opt-pro" className="font-label text-[11px] text-on-surface-variant">
                    Protein (g)
                  </label>
                  <input
                    id="opt-pro"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={200}
                    value={customProtein}
                    onChange={(e) => setCustomProtein(e.target.value)}
                    placeholder="e.g. 32"
                    className="w-full min-w-0 min-h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm text-on-surface tabular-nums outline-none focus:border-primary"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={!customTitle.trim()}
                className="w-full min-h-11 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary disabled:opacity-45 transition-colors"
              >
                Add to {activeSlotMeta.label} Options
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
