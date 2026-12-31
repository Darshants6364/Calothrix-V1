import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Loader2,
  Pencil,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { toISODate, useAndroidBackHandler } from '../../context/CalothrixContext';
import { generateCoachPlanWithAI } from '../../services/coachAiService';
import type { MealSlot } from '../../types/calothrix';
import type {
  CoachClient,
  CoachPlanTemplate,
  CoachPrescribedMeal,
  CoachRecipeCategory,
  CoachRecipeItem,
} from '../../types/coach';
import {
  matchSeedRecipeImage,
  normalizeExternalHttpUrl,
  resolvePrescribedMealWithRecipe,
  slotToRecipeCategory,
} from '../../utils/recipeMedia';
import { BreakfastIcon, DinnerIcon, LunchIcon, SnacksIcon } from '../Icons';
import {
  CoachCreateRecipeView,
  type PublishRecipePayload,
} from './CoachCreateRecipeView';
import { CoachRecipeDetailView } from './CoachRecipeDetailView';
import { CoachEmptyState } from './CoachEmptyState';

interface CoachCreateMealPlanViewProps {
  clients: CoachClient[];
  recipes?: CoachRecipeItem[];
  onBack: () => void;
  onSaveMealPlan: (plan: CoachPlanTemplate, assignClientId?: string) => void;
  onCreateRecipe?: (payload: PublishRecipePayload) => void;
  onShowToast?: (msg: string) => void;
}

const SLOT_OPTIONS: Array<{ slot: MealSlot; label: string; Icon: typeof BreakfastIcon }> = [
  { slot: 'breakfast', label: 'Breakfast', Icon: BreakfastIcon },
  { slot: 'lunch', label: 'Lunch', Icon: LunchIcon },
  { slot: 'snack', label: 'Snack', Icon: SnacksIcon },
  { slot: 'dinner', label: 'Dinner', Icon: DinnerIcon },
];

export function CoachCreateMealPlanView({
  clients: _clients,
  recipes = [],
  onBack,
  onSaveMealPlan,
  onCreateRecipe,
  onShowToast,
}: CoachCreateMealPlanViewProps) {
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const [planName, setPlanName] = useState('');
  const [protein, setProtein] = useState('0');
  const [carbs, setCarbs] = useState('0');
  const [fat, setFat] = useState('0');
  const [fibre, setFibre] = useState('0');
  const [waterMl, setWaterMl] = useState('0');
  const [dietaryNotes, setDietaryNotes] = useState('');

  const [prescribedMeals, setPrescribedMeals] = useState<CoachPrescribedMeal[]>([]);

  // Full-page recipe selector, creator & meal detail preview
  const [inspectingMealId, setInspectingMealId] = useState<string | null>(null);
  const [selectingSlotKey, setSelectingSlotKey] = useState<MealSlot | null>(null);
  const [replacingMealId, setReplacingMealId] = useState<string | null>(null);
  const [creatingRecipeForSlot, setCreatingRecipeForSlot] = useState(false);
  const [brokenImgMap, setBrokenImgMap] = useState<Record<string, boolean>>({});
  const [recipeSearch, setRecipeSearch] = useState('');
  const [recipeCategoryFilter, setRecipeCategoryFilter] = useState<'all' | CoachRecipeCategory>('all');

  useAndroidBackHandler(
    Boolean(inspectingMealId || selectingSlotKey || creatingRecipeForSlot),
    () => {
      if (creatingRecipeForSlot) {
        setCreatingRecipeForSlot(false);
        return true;
      }
      if (inspectingMealId) {
        setInspectingMealId(null);
        return true;
      }
      if (selectingSlotKey) {
        setSelectingSlotKey(null);
        setReplacingMealId(null);
        return true;
      }
      return false;
    }
  );

  const pNum = Math.max(0, Number(protein) || 0);
  const cNum = Math.max(0, Number(carbs) || 0);
  const fNum = Math.max(0, Number(fat) || 0);
  const totalKcal = pNum * 4 + cNum * 4 + fNum * 9;

  // Average macros per active meal slot (matching CoachPlanDetailView behavior)
  const mealsMacroSummary = useMemo(() => {
    const slotKeys: MealSlot[] = ['breakfast', 'lunch', 'snack', 'dinner'];
    let kcal = 0;
    let pro = 0;
    let carb = 0;
    let fatVal = 0;
    let fib = 0;
    for (const s of slotKeys) {
      const list = prescribedMeals.filter((m) => m.slot === s);
      if (list.length === 0) continue;
      kcal += Math.round(list.reduce((acc, m) => acc + m.kcal, 0) / list.length);
      pro += Math.round(list.reduce((acc, m) => acc + m.protein, 0) / list.length);
      carb += Math.round(list.reduce((acc, m) => acc + m.carbs, 0) / list.length);
      fatVal += Math.round(list.reduce((acc, m) => acc + m.fat, 0) / list.length);
      fib += Math.round(list.reduce((acc, m) => acc + (m.fibre ?? 0), 0) / list.length);
    }
    return { kcal, protein: pro, carbs: carb, fat: fatVal, fibre: fib };
  }, [prescribedMeals]);

  const hasManualMacros = pNum > 0 || cNum > 0 || fNum > 0;
  const displayKcal = hasManualMacros ? totalKcal : mealsMacroSummary.kcal;

  const macroPercents = useMemo(() => {
    const effP = hasManualMacros ? pNum : mealsMacroSummary.protein;
    const effC = hasManualMacros ? cNum : mealsMacroSummary.carbs;
    const effF = hasManualMacros ? fNum : mealsMacroSummary.fat;
    const pKcal = effP * 4;
    const cKcal = effC * 4;
    const fKcal = effF * 9;
    const sum = Math.max(1, pKcal + cKcal + fKcal);
    const pPct = Math.round((pKcal / sum) * 100);
    const cPct = Math.round((cKcal / sum) * 100);
    const fPct = Math.max(0, 100 - pPct - cPct);
    return { pPct, cPct, fPct };
  }, [hasManualMacros, pNum, cNum, fNum, mealsMacroSummary]);

  const filteredRecipes = useMemo(() => {
    const q = recipeSearch.trim().toLowerCase();
    return recipes.filter((r) => {
      const matchesCat =
        recipeCategoryFilter === 'all' || r.category === recipeCategoryFilter;
      const matchesQuery =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.ingredientsSummary.toLowerCase().includes(q) ||
        r.coachNote.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [recipes, recipeSearch, recipeCategoryFilter]);

  const applyAiPreset = (preset: 'fat-loss' | 'muscle-gain' | 'balanced') => {
    const ts = Date.now();
    if (preset === 'muscle-gain') {
      setAiPrompt('2,850 kcal lean muscle surplus, high carb');
      setPlanName('Lean Muscle Gain');
      setProtein('195');
      setCarbs('340');
      setFat('78');
      setFibre('35');
      setWaterMl('3200');
      setPrescribedMeals([
        {
          id: `pm-ai-${ts}-1`,
          slot: 'breakfast',
          title: 'Protein Oats & Peanut Butter',
          itemsSummary: '85g oats, 1.5 scoops whey, banana, 20g peanut butter',
          kcal: 680,
          protein: 44,
          carbs: 82,
          fat: 18,
          fibre: 10,
        },
        {
          id: `pm-ai-${ts}-2`,
          slot: 'lunch',
          title: 'Double Chicken Pasta Bowl',
          itemsSummary: '210g grilled chicken, pasta, olive oil & veggies',
          kcal: 840,
          protein: 58,
          carbs: 98,
          fat: 22,
          fibre: 8,
        },
        {
          id: `pm-ai-${ts}-3`,
          slot: 'snack',
          title: 'Cottage Cheese & Honey Toast',
          itemsSummary: 'Cottage cheese, sourdough toast, honey',
          kcal: 420,
          protein: 30,
          carbs: 52,
          fat: 10,
          fibre: 5,
        },
        {
          id: `pm-ai-${ts}-4`,
          slot: 'dinner',
          title: 'Lean Steak & Sweet Potato',
          itemsSummary: '200g lean steak, sweet potato, steamed greens',
          kcal: 790,
          protein: 54,
          carbs: 86,
          fat: 24,
          fibre: 9,
        },
      ]);
      onShowToast?.('Applied 2,850 kcal Muscle Gain template');
      return;
    }

    if (preset === 'balanced') {
      setAiPrompt('2,200 kcal balanced whole-food maintenance');
      setPlanName('Balanced Maintenance');
      setProtein('160');
      setCarbs('230');
      setFat('68');
      setFibre('32');
      setWaterMl('3000');
      setPrescribedMeals([
        {
          id: `pm-ai-${ts}-1`,
          slot: 'breakfast',
          title: 'Avocado & Egg Sourdough',
          itemsSummary: '2 sourdough slices, 2 poached eggs, 1/2 avocado',
          kcal: 390,
          protein: 22,
          carbs: 34,
          fat: 18,
          fibre: 7,
        },
        {
          id: `pm-ai-${ts}-2`,
          slot: 'lunch',
          title: 'Turkey Protein Wrap & Greens',
          itemsSummary: 'Turkey wrap, mixed greens, fresh fruit',
          kcal: 610,
          protein: 44,
          carbs: 64,
          fat: 18,
          fibre: 8,
        },
        {
          id: `pm-ai-${ts}-3`,
          slot: 'snack',
          title: 'Protein Banana Oat Loaf',
          itemsSummary: 'Protein banana oat loaf, Greek yogurt',
          kcal: 380,
          protein: 28,
          carbs: 48,
          fat: 8,
          fibre: 6,
        },
        {
          id: `pm-ai-${ts}-4`,
          slot: 'dinner',
          title: 'Grilled Salmon & Jasmine Rice',
          itemsSummary: '175g grilled salmon, jasmine rice, broccolini',
          kcal: 680,
          protein: 48,
          carbs: 68,
          fat: 22,
          fibre: 7,
        },
      ]);
      onShowToast?.('Applied 2,200 kcal Balanced template');
      return;
    }

    setAiPrompt('1,850 kcal high-protein fat loss, 4 meals');
    setPlanName('High-Protein Fat Loss');
    setProtein('150');
    setCarbs('185');
    setFat('55');
    setFibre('30');
    setWaterMl('2800');
    setPrescribedMeals([
      {
        id: `pm-ai-${ts}-1`,
        slot: 'breakfast',
        title: 'Greek Yogurt & Berry Whey Bowl',
        itemsSummary: '200g 0% Greek yogurt, berries, 1/2 scoop whey',
        kcal: 340,
        protein: 32,
        carbs: 34,
        fat: 7,
        fibre: 6,
      },
      {
        id: `pm-ai-${ts}-2`,
        slot: 'lunch',
        title: 'Herb Chicken & Basmati Bowl',
        itemsSummary: '175g grilled herb chicken, 160g basmati rice & greens',
        kcal: 520,
        protein: 46,
        carbs: 54,
        fat: 12,
        fibre: 6,
      },
      {
        id: `pm-ai-${ts}-3`,
        slot: 'snack',
        title: 'Boiled Eggs & Almonds',
        itemsSummary: '2 boiled eggs, sliced apple, 12g almonds',
        kcal: 260,
        protein: 18,
        carbs: 24,
        fat: 11,
        fibre: 5,
      },
      {
        id: `pm-ai-${ts}-4`,
        slot: 'dinner',
        title: 'Grilled Salmon & Quinoa',
        itemsSummary: '170g grilled salmon, cooked quinoa, steamed broccoli',
        kcal: 490,
        protein: 40,
        carbs: 38,
        fat: 19,
        fibre: 8,
      },
    ]);
    onShowToast?.('Applied 1,850 kcal Fat Loss template');
  };

  const applyLocalFallback = (raw: string, customKcal: number | null) => {
    const q = raw.toLowerCase();
    if (customKcal && customKcal >= 1200 && customKcal <= 4500) {
      const isVeg = q.includes('veg') || q.includes('plant') || q.includes('paneer');
      const isLowCarb = q.includes('keto') || q.includes('low carb') || q.includes('low-carb');
      const isGain =
        q.includes('muscle') || q.includes('gain') || q.includes('bulk') || customKcal >= 2500;
      const isCut =
        q.includes('cut') || q.includes('loss') || q.includes('lean') || customKcal <= 2000;

      const pRatio = isLowCarb ? 0.34 : isCut ? 0.34 : 0.28;
      const fRatio = isLowCarb ? 0.50 : 0.27;
      const cRatio = Math.max(0.12, 1 - pRatio - fRatio);

      const targetP = Math.round((customKcal * pRatio) / 4);
      const targetC = Math.round((customKcal * cRatio) / 4);
      const targetF = Math.round((customKcal * fRatio) / 9);

      const scaleSlot = (share: number) => ({
        kcal: Math.round(customKcal * share),
        protein: Math.round(targetP * share),
        carbs: Math.round(targetC * share),
        fat: Math.round(targetF * share),
      });

      const b = scaleSlot(0.24);
      const l = scaleSlot(0.32);
      const d = scaleSlot(0.30);
      const s = scaleSlot(0.14);

      const planLabel = `${customKcal.toLocaleString()} kcal ${
        isVeg ? 'Vegetarian ' : isLowCarb ? 'Low-Carb ' : ''
      }${isGain ? 'Muscle Gain' : isCut ? 'Fat Loss' : 'Balanced'}`;

      setPlanName(planLabel);
      setProtein(String(targetP));
      setCarbs(String(targetC));
      setFat(String(targetF));
      setFibre(String(isLowCarb ? 25 : isGain ? 35 : 30));
      setWaterMl(String(customKcal >= 2500 ? 3200 : 2800));
      setDietaryNotes(
        `${
          isVeg
            ? 'Plant & dairy protein sources'
            : isLowCarb
            ? 'Low-glycemic carbs around workouts'
            : 'Even protein distribution across 4 meals'
        } · ${customKcal.toLocaleString()} kcal target.`
      );

      const ts = Date.now();
      setPrescribedMeals([
        {
          id: `pm-fb-${ts}-1`,
          slot: 'breakfast',
          title: isVeg ? 'Paneer & Oats Protein Bowl' : 'Greek Yogurt & Berry Whey Bowl',
          itemsSummary: isVeg
            ? 'Besan chilla / paneer bhurji & berries'
            : 'Greek yogurt, oats, berries, whey',
          ...b,
          fibre: 7,
        },
        {
          id: `pm-fb-${ts}-2`,
          slot: 'lunch',
          title: isVeg ? 'Grilled Paneer Quinoa Bowl' : 'Herb Chicken Rice Bowl',
          itemsSummary: isVeg
            ? 'Paneer tikka, quinoa, roasted veggies'
            : 'Grilled chicken, basmati rice, greens',
          ...l,
          fibre: 8,
        },
        {
          id: `pm-fb-${ts}-3`,
          slot: 'snack',
          title: isVeg ? 'Roasted Chana & Protein Shake' : 'Whey Shake & Almonds',
          itemsSummary: isVeg
            ? 'Whey/soy isolate, roasted chana, almonds'
            : 'Whey protein, apple, almonds',
          ...s,
          fibre: 5,
        },
        {
          id: `pm-fb-${ts}-4`,
          slot: 'dinner',
          title: isVeg
            ? 'Tofu Stir-Fry & Millet'
            : isLowCarb
            ? 'Salmon & Avocado Greens'
            : 'Salmon & Sweet Potato',
          itemsSummary: isVeg
            ? 'Crispy tofu, stir-fry greens, millet'
            : isLowCarb
            ? 'Baked salmon, avocado, asparagus'
            : 'Baked salmon, sweet potato, greens',
          ...d,
          fibre: 8,
        },
      ]);
      onShowToast?.(`Generated ${planLabel} plan`);
    } else if (q.includes('muscle') || q.includes('gain') || q.includes('bulk')) {
      applyAiPreset('muscle-gain');
    } else if (q.includes('balance') || q.includes('maint')) {
      applyAiPreset('balanced');
    } else {
      applyAiPreset('fat-loss');
    }
  };

  const handleAiGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (aiLoading) return;
    const raw = aiPrompt.trim() || '1,850 kcal high-protein fat loss, 4 meals';
    const q = raw.toLowerCase();
    const cleanedNums = raw.replace(/,/g, '');
    const kcalMatch = cleanedNums.match(/\b([1-4]\d{3})\b/);
    const customKcal = kcalMatch ? Number(kcalMatch[1]) : null;

    setAiLoading(true);
    try {
      const generated = await generateCoachPlanWithAI({
        goal: raw,
        dietPreference:
          q.includes('veg') || q.includes('plant')
            ? 'Vegetarian high-protein'
            : q.includes('keto') || q.includes('low carb')
            ? 'Low-carb high-protein'
            : 'High-protein whole-food meals',
        equipment: 'Full gym',
        daysPerWeek: 4,
        targetKcal: customKcal && customKcal >= 1200 && customKcal <= 4500 ? customKcal : undefined,
        notes: raw,
      });

      setPlanName(generated.name || 'AI Meal Plan');
      setProtein(String(generated.protein || 160));
      setCarbs(String(generated.carbs || 195));
      setFat(String(generated.fat || 58));
      setFibre(String(generated.fibre || 30));
      setWaterMl(String(generated.waterGoalMl || 2800));
      if (generated.dietaryNotes) setDietaryNotes(generated.dietaryNotes);

      if (Array.isArray(generated.prescribedMeals) && generated.prescribedMeals.length > 0) {
        const ts = Date.now();
        setPrescribedMeals(
          generated.prescribedMeals.map((m, idx) => ({
            id: `pm-gen-${ts}-${idx}`,
            slot: m.slot,
            title: m.title,
            itemsSummary: m.itemsSummary,
            kcal: m.kcal,
            protein: m.protein,
            carbs: m.carbs,
            fat: m.fat,
            fibre: m.fibre,
          }))
        );
      }
      onShowToast?.(`AI drafted ${generated.name || 'meal plan'}`);
    } catch {
      applyLocalFallback(raw, customKcal);
    } finally {
      setAiLoading(false);
      setAiOpen(false);
    }
  };

  const openSlotSelector = (slot: MealSlot, mealIdToReplace?: string | null) => {
    setSelectingSlotKey(slot);
    setReplacingMealId(mealIdToReplace ?? null);
    setCreatingRecipeForSlot(false);
    setRecipeSearch('');
    setRecipeCategoryFilter('all');
  };

  const handlePickRecipeIntoSlot = (recipe: CoachRecipeItem) => {
    if (!selectingSlotKey) return;
    const slotLabel = SLOT_OPTIONS.find((s) => s.slot === selectingSlotKey)?.label ?? 'Meal';

    if (replacingMealId) {
      setPrescribedMeals((prev) =>
        prev.map((m) =>
          m.id === replacingMealId
            ? {
                ...m,
                recipeId: recipe.id,
                slot: selectingSlotKey,
                title: recipe.name,
                itemsSummary: recipe.ingredientsSummary,
                imageUrl: recipe.imageUrl,
                prepMinutes: recipe.prepMinutes,
                serving: recipe.serving,
                prepSteps: recipe.prepSteps,
                youtubeUrl: recipe.youtubeUrl,
                coachTip: recipe.coachNote,
                kcal: recipe.kcal,
                protein: recipe.protein,
                carbs: recipe.carbs,
                fat: recipe.fat,
                fibre: recipe.fibre,
              }
            : m
        )
      );
      setSelectingSlotKey(null);
      setReplacingMealId(null);
      setCreatingRecipeForSlot(false);
      onShowToast?.(`Updated ${slotLabel} to “${recipe.name}”`);
      return;
    }

    const alreadyAdded = prescribedMeals.some(
      (m) =>
        m.slot === selectingSlotKey &&
        (m.recipeId === recipe.id ||
          m.title.trim().toLowerCase() === recipe.name.trim().toLowerCase())
    );
    if (alreadyAdded) {
      setSelectingSlotKey(null);
      setCreatingRecipeForSlot(false);
      onShowToast?.(`“${recipe.name}” is already in ${slotLabel}`);
      return;
    }

    const newMeal: CoachPrescribedMeal = {
      id: `pm-mp-${recipe.id}-${Date.now()}`,
      recipeId: recipe.id,
      slot: selectingSlotKey,
      title: recipe.name,
      itemsSummary: recipe.ingredientsSummary,
      imageUrl: recipe.imageUrl,
      prepMinutes: recipe.prepMinutes,
      serving: recipe.serving,
      prepSteps: recipe.prepSteps,
      youtubeUrl: recipe.youtubeUrl,
      coachTip: recipe.coachNote,
      kcal: recipe.kcal,
      protein: recipe.protein,
      carbs: recipe.carbs,
      fat: recipe.fat,
      fibre: recipe.fibre,
    };
    setPrescribedMeals((prev) => [...prev, newMeal]);
    setSelectingSlotKey(null);
    setCreatingRecipeForSlot(false);
    onShowToast?.(`Added “${recipe.name}” to ${slotLabel}`);
  };

  const handleRemoveMeal = (mealId: string) => {
    setPrescribedMeals((prev) => prev.filter((m) => m.id !== mealId));
    if (inspectingMealId === mealId) {
      setInspectingMealId(null);
    }
    onShowToast?.('Removed meal');
  };

  const handleSavePlan = () => {
    const resolvedName = planName.trim();
    if (!resolvedName) {
      onShowToast?.('Enter a meal plan name first');
      document.getElementById('mp-plan-name')?.focus();
      return;
    }

    if (prescribedMeals.length === 0) {
      onShowToast?.('Add at least one meal to your plan');
      return;
    }

    const normalizedMeals: CoachPrescribedMeal[] = prescribedMeals.map((m, idx) => {
      const resolved = resolvePrescribedMealWithRecipe(m, recipes);
      return {
        ...resolved,
        id: resolved.id || `pm-mp-${Date.now()}-${idx}`,
        imageUrl:
          resolved.imageUrl !== undefined
            ? resolved.imageUrl
            : matchSeedRecipeImage(resolved.title, slotToRecipeCategory(resolved.slot)),
        prepMinutes: resolved.prepMinutes ?? 15,
        serving: resolved.serving ?? '1 meal',
        kcal: Number.isFinite(resolved.kcal) ? resolved.kcal : 0,
        protein: Number.isFinite(resolved.protein) ? resolved.protein : 0,
        carbs: Number.isFinite(resolved.carbs) ? resolved.carbs : 0,
        fat: Number.isFinite(resolved.fat) ? resolved.fat : 0,
        fibre: Number.isFinite(resolved.fibre) ? resolved.fibre : 0,
      };
    });

    const resolvedKcal = hasManualMacros ? totalKcal : mealsMacroSummary.kcal;
    const resolvedProtein = hasManualMacros ? pNum : mealsMacroSummary.protein;
    const resolvedCarbs = hasManualMacros ? cNum : mealsMacroSummary.carbs;
    const resolvedFat = hasManualMacros ? fNum : mealsMacroSummary.fat;
    const parsedFibre =
      fibre.trim() !== '' && Number.isFinite(Number(fibre)) ? Math.max(0, Number(fibre)) : 0;
    const resolvedFibre = parsedFibre > 0 ? parsedFibre : mealsMacroSummary.fibre;

    const newPlan: CoachPlanTemplate = {
      id: `p-mp-${Date.now()}`,
      name: resolvedName,
      category:
        resolvedKcal <= 2000
          ? 'Fat Loss'
          : resolvedKcal >= 2500
          ? 'Muscle Gain'
          : 'Balanced',
      split: 'Meal Plan',
      equipment: 'Full gym',
      daysPerWeek: 0,
      kcal: resolvedKcal,
      protein: resolvedProtein,
      carbs: resolvedCarbs,
      fat: resolvedFat,
      fibre: resolvedFibre,
      waterGoalMl:
        waterMl.trim() !== '' && Number.isFinite(Number(waterMl))
          ? Math.max(0, Number(waterMl))
          : 0,
      dietaryNotes: dietaryNotes.trim(),
      prescribedMeals: normalizedMeals,
      weeklySchedule: [],
      assignedClientIds: [],
      createdAtISO: toISODate(new Date()),
    };

    onSaveMealPlan(newPlan);
  };

  if (inspectingMealId) {
    const foundMeal = prescribedMeals.find((m) => m.id === inspectingMealId);
    if (foundMeal) {
      const resolvedMeal = resolvePrescribedMealWithRecipe(foundMeal, recipes);
      const slotLabel =
        SLOT_OPTIONS.find((s) => s.slot === resolvedMeal.slot)?.label ?? 'Meal';
      const detailRecipe: CoachRecipeItem = {
        id: resolvedMeal.recipeId ?? resolvedMeal.id,
        name: resolvedMeal.title,
        category: slotToRecipeCategory(resolvedMeal.slot),
        prepMinutes: resolvedMeal.prepMinutes ?? 15,
        serving: resolvedMeal.serving ?? '1 meal',
        ingredientsSummary: resolvedMeal.itemsSummary,
        prepSteps: resolvedMeal.prepSteps,
        coachNote:
          resolvedMeal.coachTip ??
          'Balanced whole-food meal aligned with plan targets.',
        imageUrl: resolvedMeal.imageUrl,
        youtubeUrl: resolvedMeal.youtubeUrl,
        kcal: resolvedMeal.kcal,
        protein: resolvedMeal.protein,
        carbs: resolvedMeal.carbs,
        fat: resolvedMeal.fat,
        fibre: resolvedMeal.fibre,
        assignedClientIds: [],
        accentTone: 'green',
      };

      return (
        <CoachRecipeDetailView
          key={resolvedMeal.id}
          recipe={detailRecipe}
          backLabel="Back to meal plan"
          subtitleOverride={`${slotLabel} · ${planName.trim() || 'New Meal Plan'}`}
          editButtonLabel="Change Recipe"
          onBack={() => setInspectingMealId(null)}
          onEdit={() => {
            setInspectingMealId(null);
            openSlotSelector(resolvedMeal.slot, resolvedMeal.id);
          }}
          onUpdateRecipe={(updatedItem) => {
            setPrescribedMeals((prev) =>
              prev.map((m) =>
                m.id === resolvedMeal.id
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

  if (selectingSlotKey && creatingRecipeForSlot) {
    return (
      <CoachCreateRecipeView
        key={`meal-plan-recipe-${selectingSlotKey}`}
        defaultCategory={slotToRecipeCategory(selectingSlotKey)}
        onBack={() => setCreatingRecipeForSlot(false)}
        onPublishRecipe={(payload) => {
          onCreateRecipe?.(payload);
          setRecipeCategoryFilter('all');
          setRecipeSearch('');
          setCreatingRecipeForSlot(false);
        }}
        onShowToast={onShowToast}
      />
    );
  }

  if (selectingSlotKey) {
    const slotLabel =
      SLOT_OPTIONS.find((s) => s.slot === selectingSlotKey)?.label ?? 'Meal';
    const isSelectorEmpty = filteredRecipes.length === 0;
    const replacingMeal = replacingMealId
      ? prescribedMeals.find((m) => m.id === replacingMealId)
      : undefined;

    return (
      <div className="min-h-[100dvh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col overflow-x-clip">
        <div className="w-full max-w-md lg:max-w-5xl mx-auto flex-1 flex flex-col">
          <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-2.5 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-outline-variant/70">
            <div className="justify-self-start min-w-11">
              <button
                type="button"
                onClick={() => {
                  setSelectingSlotKey(null);
                  setReplacingMealId(null);
                }}
                aria-label="Back to meal plan"
                className="w-11 h-11 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="justify-self-center flex flex-col items-center text-center min-w-0 max-w-full">
              <h1 className="font-headline text-[17px] sm:text-xl font-bold tracking-[-0.2px] text-on-surface truncate max-w-full">
                {replacingMealId ? `Change ${slotLabel}` : `Add to ${slotLabel}`}
              </h1>
              <span className="font-label text-[11px] text-on-surface-variant truncate max-w-full">
                Choose a Coach Recipe or create a new one
              </span>
            </div>

            <div className="justify-self-end">
              <button
                type="button"
                onClick={() => setCreatingRecipeForSlot(true)}
                className="inline-flex items-center gap-1.5 min-h-10 px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all whitespace-nowrap shrink-0"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Create</span>
              </button>
            </div>
          </header>

          <main
            className={`flex-1 px-4 sm:px-5 lg:px-8 pt-4 flex flex-col gap-3.5 ${
              isSelectorEmpty ? 'pb-0' : 'pb-[max(1.75rem,env(safe-area-inset-bottom))]'
            }`}
          >
            {/* Search & Category Filters */}
            <div className="flex flex-col gap-2.5">
              <div className="relative flex items-center">
                <Search
                  className="w-[18px] h-[18px] text-on-surface-variant absolute left-3.5 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={recipeSearch}
                  onChange={(e) => setRecipeSearch(e.target.value)}
                  placeholder="Search coach recipes or ingredients..."
                  aria-label="Search coach recipes"
                  className={`w-full min-h-11 pl-10 ${
                    recipeSearch ? 'pr-10' : 'pr-4'
                  } rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface font-body text-base sm:text-sm placeholder:text-on-surface-variant/70 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors`}
                />
                {recipeSearch && (
                  <button
                    type="button"
                    onClick={() => setRecipeSearch('')}
                    aria-label="Clear recipe search"
                    className="absolute right-0.5 w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'breakfast', label: 'Breakfast' },
                    { id: 'lunch-dinner', label: 'Mains' },
                    { id: 'snack', label: 'Snacks' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRecipeCategoryFilter(tab.id)}
                    className={`min-h-10 px-3.5 rounded-full font-label text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      recipeCategoryFilter === tab.id
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface border border-outline-variant/80 text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {isSelectorEmpty ? (
              <section aria-label="Empty recipe selector" className="flex-1 flex flex-col pt-2">
                <CoachEmptyState
                  variant="sheet"
                  kind="recipe"
                  title={recipes.length === 0 ? 'No saved recipes yet.' : 'No matching recipes.'}
                  description={
                    recipes.length === 0
                      ? 'Create a recipe with ingredients, macros, and prep steps, then select it for this meal.'
                      : 'Try clearing your filters or create a new recipe for this meal slot.'
                  }
                  primaryActionLabel="Create Recipe"
                  onPrimaryAction={() => setCreatingRecipeForSlot(true)}
                  secondaryActionLabel={recipes.length > 0 ? 'Clear filters' : undefined}
                  onSecondaryAction={
                    recipes.length > 0
                      ? () => {
                          setRecipeSearch('');
                          setRecipeCategoryFilter('all');
                        }
                      : undefined
                  }
                />
              </section>
            ) : (
              <section
                aria-label="Available coach recipes"
                className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2"
              >
                {filteredRecipes.map((recipe) => {
                  const RecipeIcon =
                    recipe.category === 'breakfast'
                      ? BreakfastIcon
                      : recipe.category === 'snack'
                      ? SnacksIcon
                      : LunchIcon;
                  const isAddedInSlot = prescribedMeals.some(
                    (m) =>
                      m.slot === selectingSlotKey &&
                      (m.recipeId === recipe.id ||
                        m.title.trim().toLowerCase() === recipe.name.trim().toLowerCase())
                  );
                  const isCurrentReplaceTarget = Boolean(
                    replacingMeal &&
                      (replacingMeal.recipeId === recipe.id ||
                        replacingMeal.title.trim().toLowerCase() ===
                          recipe.name.trim().toLowerCase())
                  );
                  const isHighlighted = replacingMealId ? isCurrentReplaceTarget : isAddedInSlot;
                  const hasThumb = Boolean(recipe.imageUrl && !brokenImgMap[recipe.id]);
                  const hasVideo = Boolean(normalizeExternalHttpUrl(recipe.youtubeUrl));

                  return (
                    <button
                      key={recipe.id}
                      type="button"
                      onClick={() => handlePickRecipeIntoSlot(recipe)}
                      className={`w-full rounded-2xl border px-3.5 py-3 flex items-center justify-between gap-3 text-left transition-all active:scale-[0.99] ${
                        isHighlighted
                          ? 'bg-surface border-primary/60 shadow-[0_1px_3px_rgba(20,22,25,0.06)]'
                          : 'bg-surface border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] hover:bg-surface-container-low/60'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        {hasThumb ? (
                          <img
                            src={recipe.imageUrl}
                            alt={recipe.name}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenImgMap((prev) => ({ ...prev, [recipe.id]: true }))
                            }
                            className="w-12 h-12 rounded-xl object-cover border border-outline-variant/70 shrink-0"
                          />
                        ) : (
                          <span className="w-12 h-12 rounded-xl bg-surface-container-low border border-outline-variant/70 flex items-center justify-center shrink-0 text-primary">
                            <RecipeIcon className="w-5 h-5" />
                          </span>
                        )}
                        <div className="flex flex-col min-w-0 flex-1">
                          <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                            {recipe.name}
                          </span>
                          <span className="font-body text-xs text-on-surface-variant truncate">
                            {recipe.ingredientsSummary}
                          </span>
                          <div className="flex items-center gap-2 text-[11px] font-mono text-on-surface-variant tabular-nums mt-0.5 flex-wrap">
                            <span className="font-semibold text-on-surface">{recipe.kcal} kcal</span>
                            <span className="text-macro-protein-text font-semibold">{recipe.protein}P</span>
                            <span className="text-macro-carbs-text font-semibold">{recipe.carbs}C</span>
                            <span className="text-macro-fat-text font-semibold">{recipe.fat}F</span>
                            <span className="inline-flex items-center gap-0.5">
                              <Clock className="w-3 h-3" aria-hidden="true" />
                              {recipe.prepMinutes}m
                            </span>
                            {hasVideo && (
                              <span className="inline-flex items-center gap-0.5 font-label font-semibold text-brand-coral">
                                <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                                Video
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 min-h-[38px] px-3 rounded-full font-label text-xs font-semibold shrink-0 ${
                          isHighlighted
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container-low border border-outline-variant text-on-surface'
                        }`}
                      >
                        {isHighlighted ? (
                          <>
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{replacingMealId ? 'Selected' : 'Added'}</span>
                          </>
                        ) : (
                          <span>{replacingMealId ? 'Select' : 'Add'}</span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </section>
            )}
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col overflow-x-clip">
      <div className="w-full max-w-md lg:max-w-5xl mx-auto flex-1 flex flex-col">
        {/* Contextual Sticky Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-2.5 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-outline-variant/70">
          <div className="justify-self-start min-w-11">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to plans"
              className="w-11 h-11 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <h1 className="justify-self-center font-headline text-[17px] sm:text-xl font-bold tracking-[-0.2px] text-on-surface truncate max-w-full">
            New Meal Plan
          </h1>

          <div className="justify-self-end">
            <button
              type="button"
              aria-expanded={aiOpen}
              onClick={() => setAiOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 min-h-10 px-3.5 py-1.5 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface font-label text-xs font-semibold hover:bg-surface-container-low active:scale-95 transition-all whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>AI Fill</span>
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[calc(5.25rem+env(safe-area-inset-bottom))] flex flex-col gap-4">
          {/* Collapsible AI Meal Plan Builder */}
          {aiOpen && (
            <section
              aria-label="AI Meal Plan Builder"
              className="rounded-3xl bg-surface border border-primary/25 p-4 flex flex-col gap-3 shadow-[0_2px_10px_rgba(20,22,25,0.06)]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col">
                    <span className="font-title text-[15px] font-semibold text-on-surface leading-tight">
                      Build with AI Coach
                    </span>
                    <span className="font-label text-[11px] text-on-surface-variant">
                      Draft calories, macros &amp; 4 daily meal slots
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAiOpen(false)}
                  aria-label="Hide AI Coach"
                  className="w-10 h-10 rounded-full bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleAiGenerate} className="flex flex-col gap-3">
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="e.g., 1,850 kcal high-protein vegetarian, 4 meals"
                  aria-label="Meal plan prompt"
                  className="w-full min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-on-surface placeholder:text-on-surface-variant/65 font-body text-base sm:text-sm focus:bg-surface focus:border-primary outline-none"
                />

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  <button
                    type="button"
                    onClick={() => applyAiPreset('fat-loss')}
                    className="shrink-0 min-h-10 px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant/80 text-on-surface font-label text-[11px] font-semibold hover:bg-surface-container transition-colors whitespace-nowrap"
                  >
                    1,850 Fat Loss
                  </button>
                  <button
                    type="button"
                    onClick={() => applyAiPreset('muscle-gain')}
                    className="shrink-0 min-h-10 px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant/80 text-on-surface font-label text-[11px] font-semibold hover:bg-surface-container transition-colors whitespace-nowrap"
                  >
                    2,850 Muscle Gain
                  </button>
                  <button
                    type="button"
                    onClick={() => applyAiPreset('balanced')}
                    className="shrink-0 min-h-10 px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant/80 text-on-surface font-label text-[11px] font-semibold hover:bg-surface-container transition-colors whitespace-nowrap"
                  >
                    2,200 Balanced
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={aiLoading}
                  className="w-full min-h-11 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-secondary active:scale-[0.99] transition-all disabled:opacity-65"
                >
                  {aiLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Drafting Macros &amp; Meals...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" aria-hidden="true" />
                      <span>Generate Macros &amp; Meals</span>
                    </>
                  )}
                </button>
              </form>
            </section>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left Column: Plan Name + Daily Targets */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              {/* Plan Name */}
              <section className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-2">
                <label
                  htmlFor="mp-plan-name"
                  className="font-title text-[15px] font-semibold text-on-surface"
                >
                  Plan Name
                </label>
                <input
                  id="mp-plan-name"
                  type="text"
                  placeholder="e.g., High-Protein Fat Loss"
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  className="w-full min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-on-surface font-body text-base sm:text-sm focus:bg-surface focus:border-primary outline-none transition-colors"
                />
              </section>

              {/* Daily Macro Targets */}
              <section
                aria-label="Daily targets"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-col">
                    <h2 className="font-title text-[15px] font-semibold text-on-surface">
                      Daily Targets
                    </h2>
                    {!hasManualMacros && mealsMacroSummary.kcal > 0 && (
                      <span className="font-label text-[11px] text-on-surface-variant tabular-nums">
                        {mealsMacroSummary.protein}g P · {mealsMacroSummary.carbs}g C ·{' '}
                        {mealsMacroSummary.fat}g F from added meals
                      </span>
                    )}
                  </div>
                  <span className="font-mono text-sm font-semibold text-on-surface tabular-nums">
                    {displayKcal.toLocaleString()} kcal
                  </span>
                </div>

                {/* Live Macro Ratio Split Bar */}
                <div
                  className="flex items-center gap-1 h-2 rounded-full overflow-hidden bg-surface-container-low"
                  aria-hidden="true"
                >
                  <span
                    className="h-full bg-macro-protein rounded-l-full transition-all"
                    style={{ width: `${macroPercents.pPct}%` }}
                  />
                  <span
                    className="h-full bg-macro-carbs transition-all"
                    style={{ width: `${macroPercents.cPct}%` }}
                  />
                  <span
                    className="h-full bg-macro-fat rounded-r-full transition-all"
                    style={{ width: `${macroPercents.fPct}%` }}
                  />
                </div>

                <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
                  <label className="flex flex-col gap-1 min-w-0">
                    <span className="flex items-center gap-1 font-label text-[10.5px] sm:text-[11px] font-medium text-on-surface-variant truncate">
                      <span className="w-2 h-2 rounded-full bg-macro-protein shrink-0" aria-hidden="true" />
                      <span className="truncate">Protein (g)</span>
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={protein}
                      onFocus={(e) => {
                        if (e.target.value === '0') e.target.select();
                      }}
                      onChange={(e) => setProtein(e.target.value)}
                      className="w-full min-w-0 min-h-11 px-2.5 sm:px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm text-on-surface tabular-nums focus:bg-surface focus:border-primary outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1 min-w-0">
                    <span className="flex items-center gap-1 font-label text-[10.5px] sm:text-[11px] font-medium text-on-surface-variant truncate">
                      <span className="w-2 h-2 rounded-full bg-macro-carbs shrink-0" aria-hidden="true" />
                      <span className="truncate">Carbs (g)</span>
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={carbs}
                      onFocus={(e) => {
                        if (e.target.value === '0') e.target.select();
                      }}
                      onChange={(e) => setCarbs(e.target.value)}
                      className="w-full min-w-0 min-h-11 px-2.5 sm:px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm text-on-surface tabular-nums focus:bg-surface focus:border-primary outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1 min-w-0">
                    <span className="flex items-center gap-1 font-label text-[10.5px] sm:text-[11px] font-medium text-on-surface-variant truncate">
                      <span className="w-2 h-2 rounded-full bg-macro-fat shrink-0" aria-hidden="true" />
                      <span className="truncate">Fat (g)</span>
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={fat}
                      onFocus={(e) => {
                        if (e.target.value === '0') e.target.select();
                      }}
                      onChange={(e) => setFat(e.target.value)}
                      className="w-full min-w-0 min-h-11 px-2.5 sm:px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm text-on-surface tabular-nums focus:bg-surface focus:border-primary outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-outline-variant/60">
                  <label className="flex flex-col gap-1 min-w-0">
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      Fibre Target (g)
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={fibre}
                      onFocus={(e) => {
                        if (e.target.value === '0') e.target.select();
                      }}
                      onChange={(e) => setFibre(e.target.value)}
                      className="w-full min-h-10 px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-xs text-on-surface tabular-nums outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1 min-w-0">
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      Hydration (ml)
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      step={100}
                      value={waterMl}
                      onFocus={(e) => {
                        if (e.target.value === '0') e.target.select();
                      }}
                      onChange={(e) => setWaterMl(e.target.value)}
                      className="w-full min-h-10 px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-xs text-on-surface tabular-nums outline-none"
                    />
                  </label>
                </div>
              </section>
            </div>

            {/* Right Column: Meal Slots (matching CoachPlanDetailView layout) + Notes */}
            <div className="lg:col-span-7 flex flex-col gap-3">
              {SLOT_OPTIONS.map(({ slot, label, Icon }) => {
                const slotMeals = prescribedMeals.filter((m) => m.slot === slot);
                return (
                  <section
                    key={slot}
                    aria-label={`${label} meals`}
                    className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon className="w-6 h-6 shrink-0" />
                        <div className="flex flex-col min-w-0">
                          <span className="font-title text-[15px] font-semibold text-on-surface">
                            {label}
                          </span>
                          <span className="font-label text-[11px] font-medium text-on-surface-variant">
                            {slotMeals.length > 0
                              ? `${slotMeals.length} ${slotMeals.length === 1 ? 'meal' : 'meals'}`
                              : 'No meals added yet'}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openSlotSelector(slot)}
                        aria-label={`Add recipe to ${label}`}
                        className="min-h-10 px-3.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container inline-flex items-center gap-1 shrink-0 active:scale-95 transition-all"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Add</span>
                      </button>
                    </div>

                    {slotMeals.length > 0 && (
                      <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant/60">
                        {slotMeals.map((rawMeal) => {
                          const meal = resolvePrescribedMealWithRecipe(rawMeal, recipes);
                          const hasPhoto = Boolean(meal.imageUrl && !brokenImgMap[meal.id]);
                          const safeYoutubeUrl = normalizeExternalHttpUrl(meal.youtubeUrl);

                          return (
                            <div
                              key={meal.id}
                              className="rounded-2xl bg-surface-container-low px-3 sm:px-3.5 py-2.5 flex items-center justify-between gap-2 sm:gap-2.5"
                            >
                              <button
                                type="button"
                                onClick={() => setInspectingMealId(meal.id)}
                                className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 text-left group"
                              >
                                {hasPhoto ? (
                                  <img
                                    src={meal.imageUrl}
                                    alt={meal.title}
                                    referrerPolicy="no-referrer"
                                    onError={() =>
                                      setBrokenImgMap((prev) => ({
                                        ...prev,
                                        [meal.id]: true,
                                      }))
                                    }
                                    className="w-11 h-11 min-[360px]:w-14 min-[360px]:h-14 rounded-2xl object-cover border border-outline-variant/70 shrink-0"
                                  />
                                ) : (
                                  <span className="w-11 h-11 min-[360px]:w-14 min-[360px]:h-14 rounded-2xl bg-surface border border-outline-variant/70 flex items-center justify-center shrink-0">
                                    <Icon className="w-5 h-5 min-[360px]:w-6 min-[360px]:h-6 text-primary" />
                                  </span>
                                )}

                                <div className="flex flex-col min-w-0 flex-1">
                                  <span className="font-title text-sm font-semibold text-on-surface truncate group-hover:text-primary transition-colors">
                                    {meal.title}
                                  </span>
                                  <span className="font-body text-xs text-on-surface-variant mt-0.5 line-clamp-1">
                                    {meal.itemsSummary}
                                  </span>
                                  <div className="flex items-center gap-2 text-[11px] font-mono text-on-surface-variant tabular-nums mt-0.5 flex-wrap">
                                    <span className="font-semibold text-on-surface">
                                      {meal.kcal} kcal
                                    </span>
                                    <span>
                                      {meal.protein}P · {meal.carbs}C · {meal.fat}F
                                    </span>
                                    {safeYoutubeUrl && (
                                      <span className="inline-flex items-center gap-1 font-label font-semibold text-brand-coral">
                                        <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                                        <span>Video</span>
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </button>

                              <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => openSlotSelector(slot, meal.id)}
                                  aria-label={`Change ${meal.title}`}
                                  className="w-10 h-10 rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-surface-container flex items-center justify-center transition-colors"
                                >
                                  <Pencil className="w-4 h-4" aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveMeal(meal.id)}
                                  aria-label={`Remove ${meal.title}`}
                                  className="w-10 h-10 rounded-xl text-on-surface-variant hover:text-brand-coral hover:bg-brand-coral/10 flex items-center justify-center transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </section>
                );
              })}

              <section className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-2">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="mp-notes"
                    className="font-label text-xs font-semibold text-on-surface-variant"
                  >
                    Coach Guidance Note
                  </label>
                  <input
                    id="mp-notes"
                    type="text"
                    value={dietaryNotes}
                    onChange={(e) => setDietaryNotes(e.target.value)}
                    placeholder="Meal timing, hydration, or swap instructions..."
                    className="w-full min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                  />
                </div>
              </section>
            </div>
          </div>
        </main>
      </div>

      {/* Bottom Save Bar */}
      <footer className="fixed bottom-0 left-0 right-0 lg:left-64 bg-surface/95 backdrop-blur-md border-t border-outline-variant px-4 sm:px-5 lg:px-8 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] z-20">
        <div className="max-w-md lg:max-w-5xl mx-auto">
          <button
            type="button"
            onClick={handleSavePlan}
            className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary active:scale-[0.99] transition-all"
          >
            Save Meal Plan
          </button>
        </div>
      </footer>
    </div>
  );
}
