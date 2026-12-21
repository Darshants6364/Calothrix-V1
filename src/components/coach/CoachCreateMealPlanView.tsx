import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Check,
  Clock,
  ImagePlus,
  Loader2,
  Pencil,
  Play,
  Plus,
  Search,
  Sparkles,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { COMMON_FOODS } from '../../data/foodCatalog';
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
  compressRecipeImageFile,
  matchSeedRecipeImage,
  normalizeExternalHttpUrl,
  RECIPE_GALLERY_OPTIONS,
  slotToRecipeCategory,
} from '../../utils/recipeMedia';
import { CoachRecipeDetailView } from './CoachRecipeDetailView';

interface CoachCreateMealPlanViewProps {
  clients: CoachClient[];
  recipes?: CoachRecipeItem[];
  onBack: () => void;
  onSaveMealPlan: (plan: CoachPlanTemplate, assignClientId?: string) => void;
  onShowToast?: (msg: string) => void;
}

interface SlotState {
  slot: MealSlot;
  label: string;
  recipeId?: string;
  title: string;
  itemsSummary: string;
  imageUrl?: string;
  prepMinutes?: number;
  serving?: string;
  prepSteps?: string[];
  youtubeUrl?: string;
  coachTip?: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  configured: boolean;
}

const INITIAL_SLOTS: SlotState[] = [
  {
    slot: 'breakfast',
    label: 'Breakfast',
    title: 'Greek Yogurt & Berry Whey Bowl',
    itemsSummary: 'Greek yogurt, berries, whey (340 kcal · 32g P)',
    kcal: 340,
    protein: 32,
    carbs: 34,
    fat: 7,
    fibre: 6,
    configured: true,
  },
  {
    slot: 'lunch',
    label: 'Lunch',
    title: 'Herb Chicken Rice Bowl',
    itemsSummary: 'Grilled chicken bowl, basmati rice (520 kcal · 46g P)',
    kcal: 520,
    protein: 46,
    carbs: 54,
    fat: 12,
    fibre: 6,
    configured: true,
  },
  {
    slot: 'dinner',
    label: 'Dinner',
    title: 'Recovery Dinner',
    itemsSummary: 'Tap + to add dinner items',
    kcal: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    fibre: 0,
    configured: false,
  },
  {
    slot: 'snack',
    label: 'Snack',
    title: 'Protein Snack',
    itemsSummary: '2 boiled eggs, apple (235 kcal · 14g P)',
    kcal: 235,
    protein: 14,
    carbs: 21,
    fat: 11,
    fibre: 4,
    configured: true,
  },
];

export function CoachCreateMealPlanView({
  clients,
  recipes = [],
  onBack,
  onSaveMealPlan,
  onShowToast,
}: CoachCreateMealPlanViewProps) {
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState(
    '1,850 kcal high-protein fat loss, 4 meals'
  );
  const [aiLoading, setAiLoading] = useState(false);

  const [planName, setPlanName] = useState('High-Protein Fat Loss');
  const [protein, setProtein] = useState('150');
  const [carbs, setCarbs] = useState('185');
  const [fat, setFat] = useState('55');
  const [fibre, setFibre] = useState('30');
  const [waterMl, setWaterMl] = useState('2800');
  const [dietaryNotes, setDietaryNotes] = useState(
    'Hit protein target across 4 balanced meals and stay hydrated.'
  );

  const [slots, setSlots] = useState<SlotState[]>(INITIAL_SLOTS);

  // Edit / Add food to slot modal & detail preview
  const slotPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const [inspectingSlotKey, setInspectingSlotKey] = useState<MealSlot | null>(null);
  const [brokenImgMap, setBrokenImgMap] = useState<Record<string, boolean>>({});
  const [editingSlot, setEditingSlot] = useState<MealSlot | null>(null);
  const [slotPickerTab, setSlotPickerTab] = useState<'recipes' | 'custom'>('recipes');
  const [recipeSearch, setRecipeSearch] = useState('');
  const [recipeCategoryFilter, setRecipeCategoryFilter] = useState<'all' | CoachRecipeCategory>('all');
  const [foodSearch, setFoodSearch] = useState('');
  const [slotRecipeId, setSlotRecipeId] = useState<string | undefined>(undefined);
  const [slotTitle, setSlotTitle] = useState('');
  const [slotItems, setSlotItems] = useState('');
  const [slotImageUrl, setSlotImageUrl] = useState('');
  const [slotImageError, setSlotImageError] = useState(false);
  const [slotShowGallery, setSlotShowGallery] = useState(false);
  const [slotUploadingPhoto, setSlotUploadingPhoto] = useState(false);
  const [slotYoutubeUrl, setSlotYoutubeUrl] = useState('');
  const [slotPrepStepsText, setSlotPrepStepsText] = useState('');
  const [slotPrepMinutes, setSlotPrepMinutes] = useState('15');
  const [slotServing, setSlotServing] = useState('1 meal');
  const [slotCoachTip, setSlotCoachTip] = useState('');
  const [slotKcal, setSlotKcal] = useState('450');
  const [slotP, setSlotP] = useState('40');
  const [slotC, setSlotC] = useState('45');
  const [slotF, setSlotF] = useState('12');

  const pNum = Math.max(0, Number(protein) || 0);
  const cNum = Math.max(0, Number(carbs) || 0);
  const fNum = Math.max(0, Number(fat) || 0);
  const totalKcal = pNum * 4 + cNum * 4 + fNum * 9;

  const macroPercents = useMemo(() => {
    const pKcal = pNum * 4;
    const cKcal = cNum * 4;
    const fKcal = fNum * 9;
    const sum = Math.max(1, pKcal + cKcal + fKcal);
    const pPct = Math.round((pKcal / sum) * 100);
    const cPct = Math.round((cKcal / sum) * 100);
    const fPct = Math.max(0, 100 - pPct - cPct);
    return { pPct, cPct, fPct };
  }, [pNum, cNum, fNum]);

  const filteredFoods = useMemo(() => {
    const q = foodSearch.trim().toLowerCase();
    if (!q) return COMMON_FOODS.slice(0, 12);
    return COMMON_FOODS.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.keywords.some((kw) => kw.toLowerCase().includes(q))
    ).slice(0, 15);
  }, [foodSearch]);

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
    if (preset === 'muscle-gain') {
      setAiPrompt('2,850 kcal lean muscle surplus, high carb');
      setPlanName('Lean Muscle Gain');
      setProtein('195');
      setCarbs('340');
      setFat('78');
      setFibre('35');
      setWaterMl('3200');
      setSlots([
        {
          slot: 'breakfast',
          label: 'Breakfast',
          title: 'Protein Oats & Peanut Butter',
          itemsSummary: 'Oats, whey, banana, peanut butter (680 kcal · 44g P)',
          kcal: 680,
          protein: 44,
          carbs: 82,
          fat: 18,
          fibre: 10,
          configured: true,
        },
        {
          slot: 'lunch',
          label: 'Lunch',
          title: 'Double Chicken Pasta Bowl',
          itemsSummary: 'Double chicken pasta, olive oil (840 kcal · 58g P)',
          kcal: 840,
          protein: 58,
          carbs: 98,
          fat: 22,
          fibre: 8,
          configured: true,
        },
        {
          slot: 'dinner',
          label: 'Dinner',
          title: 'Lean Steak & Sweet Potato',
          itemsSummary: 'Lean steak, sweet potato, greens (790 kcal · 54g P)',
          kcal: 790,
          protein: 54,
          carbs: 86,
          fat: 24,
          fibre: 9,
          configured: true,
        },
        {
          slot: 'snack',
          label: 'Snack',
          title: 'Cottage Cheese & Honey Toast',
          itemsSummary: 'Cottage cheese, sourdough toast, honey (420 kcal · 30g P)',
          kcal: 420,
          protein: 30,
          carbs: 52,
          fat: 10,
          fibre: 5,
          configured: true,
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
      setSlots([
        {
          slot: 'breakfast',
          label: 'Breakfast',
          title: 'Avocado & Egg Sourdough',
          itemsSummary: 'Avocado & egg sourdough toast (390 kcal · 22g P)',
          kcal: 390,
          protein: 22,
          carbs: 34,
          fat: 18,
          fibre: 7,
          configured: true,
        },
        {
          slot: 'lunch',
          label: 'Lunch',
          title: 'Turkey Protein Wrap & Greens',
          itemsSummary: 'Turkey wrap, mixed greens, fruit (610 kcal · 44g P)',
          kcal: 610,
          protein: 44,
          carbs: 64,
          fat: 18,
          fibre: 8,
          configured: true,
        },
        {
          slot: 'dinner',
          label: 'Dinner',
          title: 'Grilled Salmon & Jasmine Rice',
          itemsSummary: 'Grilled salmon, jasmine rice (680 kcal · 48g P)',
          kcal: 680,
          protein: 48,
          carbs: 68,
          fat: 22,
          fibre: 7,
          configured: true,
        },
        {
          slot: 'snack',
          label: 'Snack',
          title: 'Protein Banana Oat Loaf',
          itemsSummary: 'Protein banana oat loaf, Greek yogurt (380 kcal · 28g P)',
          kcal: 380,
          protein: 28,
          carbs: 48,
          fat: 8,
          fibre: 6,
          configured: true,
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
    setSlots([
      {
        slot: 'breakfast',
        label: 'Breakfast',
        title: 'Greek Yogurt & Berry Whey Bowl',
        itemsSummary: 'Greek yogurt, berries, whey (340 kcal · 32g P)',
        kcal: 340,
        protein: 32,
        carbs: 34,
        fat: 7,
        fibre: 6,
        configured: true,
      },
      {
        slot: 'lunch',
        label: 'Lunch',
        title: 'Herb Chicken & Basmati Bowl',
        itemsSummary: 'Herb chicken bowl, basmati rice (520 kcal · 46g P)',
        kcal: 520,
        protein: 46,
        carbs: 54,
        fat: 12,
        fibre: 6,
        configured: true,
      },
      {
        slot: 'dinner',
        label: 'Dinner',
        title: 'Grilled Salmon & Quinoa',
        itemsSummary: 'Grilled salmon, quinoa, broccoli (490 kcal · 40g P)',
        kcal: 490,
        protein: 40,
        carbs: 38,
        fat: 19,
        fibre: 8,
        configured: true,
      },
      {
        slot: 'snack',
        label: 'Snack',
        title: 'Boiled Eggs & Almonds',
        itemsSummary: '2 boiled eggs, apple, almonds (260 kcal · 18g P)',
        kcal: 260,
        protein: 18,
        carbs: 24,
        fat: 11,
        fibre: 5,
        configured: true,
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

      setSlots([
        {
          slot: 'breakfast',
          label: 'Breakfast',
          title: isVeg ? 'Paneer & Oats Protein Bowl' : 'Greek Yogurt & Berry Whey Bowl',
          itemsSummary: `${
            isVeg ? 'Besan chilla / paneer bhurji & berries' : 'Greek yogurt, oats, berries, whey'
          } (${b.kcal} kcal · ${b.protein}g P)`,
          ...b,
          fibre: 7,
          configured: true,
        },
        {
          slot: 'lunch',
          label: 'Lunch',
          title: isVeg ? 'Grilled Paneer Quinoa Bowl' : 'Herb Chicken Rice Bowl',
          itemsSummary: `${
            isVeg ? 'Paneer tikka, quinoa, roasted veggies' : 'Grilled chicken, basmati rice, greens'
          } (${l.kcal} kcal · ${l.protein}g P)`,
          ...l,
          fibre: 8,
          configured: true,
        },
        {
          slot: 'dinner',
          label: 'Dinner',
          title: isVeg ? 'Tofu Stir-Fry & Millet' : isLowCarb ? 'Salmon & Avocado Greens' : 'Salmon & Sweet Potato',
          itemsSummary: `${
            isVeg
              ? 'Crispy tofu, stir-fry greens, millet'
              : isLowCarb
              ? 'Baked salmon, avocado, asparagus'
              : 'Baked salmon, sweet potato, greens'
          } (${d.kcal} kcal · ${d.protein}g P)`,
          ...d,
          fibre: 8,
          configured: true,
        },
        {
          slot: 'snack',
          label: 'Snack',
          title: isVeg ? 'Roasted Chana & Protein Shake' : 'Whey Shake & Almonds',
          itemsSummary: `${
            isVeg ? 'Whey/soy isolate, roasted chana, almonds' : 'Whey protein, apple, almonds'
          } (${s.kcal} kcal · ${s.protein}g P)`,
          ...s,
          fibre: 5,
          configured: true,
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
        const slotLabels: Record<MealSlot, string> = {
          breakfast: 'Breakfast',
          lunch: 'Lunch',
          dinner: 'Dinner',
          snack: 'Snack',
        };
        const slotOrder: MealSlot[] = ['breakfast', 'lunch', 'dinner', 'snack'];
        const bySlot = new Map<MealSlot, SlotState>();
        for (const m of generated.prescribedMeals) {
          if (!bySlot.has(m.slot)) {
            bySlot.set(m.slot, {
              slot: m.slot,
              label: slotLabels[m.slot] ?? 'Meal',
              title: m.title,
              itemsSummary: m.itemsSummary,
              kcal: m.kcal,
              protein: m.protein,
              carbs: m.carbs,
              fat: m.fat,
              fibre: m.fibre,
              configured: true,
            });
          }
        }
        setSlots((prev) =>
          slotOrder.map((slotKey) => {
            const found = bySlot.get(slotKey);
            if (found) return found;
            const prevItem = prev.find((p) => p.slot === slotKey);
            return prevItem ?? INITIAL_SLOTS.find((p) => p.slot === slotKey)!;
          })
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

  const openSlotModal = (slotObj: SlotState, forceTab?: 'recipes' | 'custom') => {
    setEditingSlot(slotObj.slot);
    setSlotPickerTab(forceTab ?? (recipes.length > 0 ? 'recipes' : 'custom'));
    setRecipeSearch('');
    setRecipeCategoryFilter('all');
    setFoodSearch('');
    setSlotRecipeId(slotObj.recipeId);
    setSlotTitle(slotObj.configured ? slotObj.title : `${slotObj.label} Meal`);
    setSlotItems(slotObj.configured ? slotObj.itemsSummary : '');
    setSlotImageUrl(slotObj.configured ? slotObj.imageUrl ?? '' : '');
    setSlotImageError(false);
    setSlotShowGallery(false);
    setSlotYoutubeUrl(slotObj.configured ? slotObj.youtubeUrl ?? '' : '');
    setSlotPrepStepsText(slotObj.configured && slotObj.prepSteps ? slotObj.prepSteps.join('\n') : '');
    setSlotPrepMinutes(String(slotObj.prepMinutes ?? 15));
    setSlotServing(slotObj.serving ?? '1 meal');
    setSlotCoachTip(slotObj.coachTip ?? '');
    setSlotKcal(String(slotObj.configured ? slotObj.kcal : 450));
    setSlotP(String(slotObj.configured ? slotObj.protein : 38));
    setSlotC(String(slotObj.configured ? slotObj.carbs : 44));
    setSlotF(String(slotObj.configured ? slotObj.fat : 12));
  };

  const handleSlotPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSlotUploadingPhoto(true);
    try {
      const dataUrl = await compressRecipeImageFile(file);
      setSlotImageError(false);
      setSlotImageUrl(dataUrl);
      onShowToast?.('Meal photo updated');
    } catch (err) {
      onShowToast?.(err instanceof Error ? err.message : 'Unable to upload photo');
    } finally {
      setSlotUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handlePickFoodIntoSlot = (food: (typeof COMMON_FOODS)[number]) => {
    setSlotRecipeId(undefined);
    setSlotTitle(food.name);
    setSlotItems(`${food.name} (${food.serving} · ${food.kcal} kcal)`);
    setSlotKcal(String(food.kcal));
    setSlotP(String(food.protein));
    setSlotC(String(food.carbs));
    setSlotF(String(food.fat));
  };

  const handlePickRecipeIntoSlot = (recipe: CoachRecipeItem) => {
    if (!editingSlot) return;
    setSlots((prev) =>
      prev.map((s) =>
        s.slot === editingSlot
          ? {
              ...s,
              recipeId: recipe.id,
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
              configured: true,
            }
          : s
      )
    );
    setEditingSlot(null);
    onShowToast?.(`Selected “${recipe.name}”`);
  };

  const handleSaveSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSlot) return;
    const kcalVal = Math.max(0, Number(slotKcal) || 0);
    const pVal = Math.max(0, Number(slotP) || 0);
    const cVal = Math.max(0, Number(slotC) || 0);
    const fVal = Math.max(0, Number(slotF) || 0);
    const summaryText =
      slotItems.trim() || `${slotTitle.trim() || 'Custom meal'} (${kcalVal} kcal · ${pVal}g P)`;
    const parsedSteps = slotPrepStepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const cleanedImg = slotImageUrl.trim() || undefined;
    const cleanedYoutube = normalizeExternalHttpUrl(slotYoutubeUrl) ?? undefined;

    setSlots((prev) =>
      prev.map((s) =>
        s.slot === editingSlot
          ? {
              ...s,
              recipeId: slotRecipeId,
              title: slotTitle.trim() || `${s.label} Meal`,
              itemsSummary: summaryText,
              imageUrl: cleanedImg,
              youtubeUrl: cleanedYoutube,
              prepMinutes: Math.max(2, Number(slotPrepMinutes) || 15),
              serving: slotServing.trim() || '1 meal',
              prepSteps: parsedSteps.length > 0 ? parsedSteps : undefined,
              coachTip: slotCoachTip.trim() || undefined,
              kcal: kcalVal,
              protein: pVal,
              carbs: cVal,
              fat: fVal,
              fibre: 6,
              configured: true,
            }
          : s
      )
    );
    setEditingSlot(null);
    onShowToast?.('Updated meal slot');
  };

  const handleSavePlan = () => {
    const resolvedName = planName.trim() || 'Custom Meal Plan';
    const resolvedKcal = Math.max(1000, totalKcal || 1850);

    const prescribedMeals: CoachPrescribedMeal[] = slots
      .filter((s) => s.configured)
      .map((s, idx) => {
        const matchedRecipe =
          (s.recipeId ? recipes.find((r) => r.id === s.recipeId) : undefined) ??
          recipes.find((r) => r.name.trim().toLowerCase() === s.title.trim().toLowerCase());
        return {
          id: `pm-mp-${Date.now()}-${idx}`,
          recipeId: s.recipeId ?? matchedRecipe?.id,
          slot: s.slot,
          title: s.title,
          itemsSummary: s.itemsSummary,
          imageUrl:
            s.imageUrl ??
            matchedRecipe?.imageUrl ??
            matchSeedRecipeImage(s.title, slotToRecipeCategory(s.slot)),
          prepMinutes: s.prepMinutes ?? matchedRecipe?.prepMinutes ?? 15,
          serving: s.serving ?? matchedRecipe?.serving ?? '1 meal',
          prepSteps:
            s.prepSteps && s.prepSteps.length > 0 ? s.prepSteps : matchedRecipe?.prepSteps,
          youtubeUrl: s.youtubeUrl ?? matchedRecipe?.youtubeUrl,
          coachTip: s.coachTip ?? matchedRecipe?.coachNote,
          kcal: s.kcal || Math.round(resolvedKcal / 4),
          protein: s.protein || Math.round(pNum / 4),
          carbs: s.carbs || Math.round(cNum / 4),
          fat: s.fat || Math.round(fNum / 4),
          fibre: s.fibre || 6,
        };
      });

    // Ensure at least 1 meal exists if coach cleared all
    if (prescribedMeals.length === 0) {
      prescribedMeals.push({
        id: `pm-mp-${Date.now()}-0`,
        slot: 'lunch',
        title: 'Balanced High-Protein Meal',
        itemsSummary: 'Lean protein, complex carbs & vegetables',
        kcal: Math.round(resolvedKcal * 0.35),
        protein: Math.round(pNum * 0.35),
        carbs: Math.round(cNum * 0.35),
        fat: Math.round(fNum * 0.35),
        fibre: 8,
      });
    }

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
      protein: pNum,
      carbs: cNum,
      fat: fNum,
      fibre: Math.max(15, Number(fibre) || 30),
      waterGoalMl: Math.max(1500, Number(waterMl) || 2800),
      dietaryNotes: dietaryNotes.trim(),
      prescribedMeals,
      weeklySchedule: [],
      assignedClientIds: [],
      createdAtISO: new Date().toISOString().slice(0, 10),
    };

    onSaveMealPlan(newPlan);
  };

  if (inspectingSlotKey) {
    const slotObj = slots.find((s) => s.slot === inspectingSlotKey);
    if (slotObj) {
      const matchedRecipe =
        (slotObj.recipeId ? recipes.find((r) => r.id === slotObj.recipeId) : undefined) ??
        recipes.find((r) => r.name.trim().toLowerCase() === slotObj.title.trim().toLowerCase());
      const resolvedImage =
        slotObj.imageUrl ??
        matchedRecipe?.imageUrl ??
        matchSeedRecipeImage(slotObj.title, slotToRecipeCategory(slotObj.slot));
      const detailRecipe: CoachRecipeItem = {
        id: slotObj.recipeId ?? `slot-${slotObj.slot}`,
        name: slotObj.title,
        category: slotToRecipeCategory(slotObj.slot),
        prepMinutes: slotObj.prepMinutes ?? matchedRecipe?.prepMinutes ?? 15,
        serving: slotObj.serving ?? matchedRecipe?.serving ?? '1 meal',
        ingredientsSummary: slotObj.itemsSummary,
        prepSteps:
          slotObj.prepSteps && slotObj.prepSteps.length > 0
            ? slotObj.prepSteps
            : matchedRecipe?.prepSteps,
        coachNote:
          slotObj.coachTip ??
          matchedRecipe?.coachNote ??
          'Balanced whole-food meal aligned with plan targets.',
        imageUrl: resolvedImage,
        youtubeUrl: slotObj.youtubeUrl ?? matchedRecipe?.youtubeUrl,
        kcal: slotObj.kcal,
        protein: slotObj.protein,
        carbs: slotObj.carbs,
        fat: slotObj.fat,
        fibre: slotObj.fibre,
        assignedClientIds: [],
        accentTone: 'green',
      };

      return (
        <CoachRecipeDetailView
          key={slotObj.slot}
          recipe={detailRecipe}
          backLabel="Back to meal plan"
          subtitleOverride={`${slotObj.label} · ${planName.trim() || 'New Meal Plan'}`}
          editButtonLabel="Edit Slot"
          onBack={() => setInspectingSlotKey(null)}
          onEdit={() => {
            setInspectingSlotKey(null);
            openSlotModal(slotObj, 'custom');
          }}
          onUpdateRecipe={(updatedItem) => {
            setSlots((prev) =>
              prev.map((s) =>
                s.slot === slotObj.slot
                  ? {
                      ...s,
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
                  : s
              )
            );
          }}
          onShowToast={onShowToast}
        />
      );
    }
  }

  return (
    <div className="min-h-[100svh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col">
      <div className="w-full max-w-md lg:max-w-5xl mx-auto flex-1 flex flex-col">
        {/* Contextual Sticky Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-5 lg:px-8 pt-3.5 pb-2.5 grid grid-cols-3 items-center border-b border-outline-variant/70">
          <div className="justify-self-start">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to plans"
              className="w-11 h-11 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <h1 className="justify-self-center font-headline text-[18px] sm:text-xl font-bold tracking-[-0.2px] text-on-surface whitespace-nowrap">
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
        <main className="flex-1 px-5 lg:px-8 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] flex flex-col gap-4">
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
                  className="w-9 h-9 rounded-full bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container flex items-center justify-center shrink-0"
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
                  className="w-full min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-on-surface placeholder:text-on-surface-variant/65 font-body text-sm focus:bg-surface focus:border-primary outline-none"
                />

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  <button
                    type="button"
                    onClick={() => applyAiPreset('fat-loss')}
                    className="shrink-0 px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant/80 text-on-surface font-label text-[11px] font-semibold hover:bg-surface-container transition-colors whitespace-nowrap"
                  >
                    1,850 Fat Loss
                  </button>
                  <button
                    type="button"
                    onClick={() => applyAiPreset('muscle-gain')}
                    className="shrink-0 px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant/80 text-on-surface font-label text-[11px] font-semibold hover:bg-surface-container transition-colors whitespace-nowrap"
                  >
                    2,850 Muscle Gain
                  </button>
                  <button
                    type="button"
                    onClick={() => applyAiPreset('balanced')}
                    className="shrink-0 px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant/80 text-on-surface font-label text-[11px] font-semibold hover:bg-surface-container transition-colors whitespace-nowrap"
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
                  className="w-full min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-on-surface font-body text-sm focus:bg-surface focus:border-primary outline-none transition-colors"
                />
              </section>

              {/* Daily Macro Targets */}
              <section
                aria-label="Daily targets"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-title text-[15px] font-semibold text-on-surface">
                    Daily Targets
                  </h2>
                  <span className="font-mono text-sm font-semibold text-on-surface tabular-nums">
                    {totalKcal.toLocaleString()} kcal
                  </span>
                </div>

                {/* Live Macro Ratio Split Bar */}
                <div
                  className="flex items-center gap-1 h-2 rounded-full overflow-hidden bg-surface-container-low"
                  aria-hidden="true"
                >
                  <span
                    className="h-full bg-brand-green rounded-l-full transition-all"
                    style={{ width: `${macroPercents.pPct}%` }}
                  />
                  <span
                    className="h-full bg-brand-coral transition-all"
                    style={{ width: `${macroPercents.cPct}%` }}
                  />
                  <span
                    className="h-full bg-brand-sky rounded-r-full transition-all"
                    style={{ width: `${macroPercents.fPct}%` }}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <label className="flex flex-col gap-1">
                    <span className="flex items-center gap-1.5 font-label text-[11px] font-medium text-on-surface-variant">
                      <span className="w-2 h-2 rounded-full bg-brand-green" aria-hidden="true" />
                      Protein (g)
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={protein}
                      onChange={(e) => setProtein(e.target.value)}
                      className="w-full min-h-11 px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-sm text-on-surface tabular-nums focus:bg-surface focus:border-primary outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="flex items-center gap-1.5 font-label text-[11px] font-medium text-on-surface-variant">
                      <span className="w-2 h-2 rounded-full bg-brand-coral" aria-hidden="true" />
                      Carbs (g)
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={carbs}
                      onChange={(e) => setCarbs(e.target.value)}
                      className="w-full min-h-11 px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-sm text-on-surface tabular-nums focus:bg-surface focus:border-primary outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="flex items-center gap-1.5 font-label text-[11px] font-medium text-on-surface-variant">
                      <span className="w-2 h-2 rounded-full bg-brand-sky" aria-hidden="true" />
                      Fat (g)
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={fat}
                      onChange={(e) => setFat(e.target.value)}
                      className="w-full min-h-11 px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-sm text-on-surface tabular-nums focus:bg-surface focus:border-primary outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-outline-variant/60">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      Fibre Target (g)
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={fibre}
                      onChange={(e) => setFibre(e.target.value)}
                      className="w-full min-h-10 px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-xs text-on-surface tabular-nums outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      Hydration (ml)
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      step={100}
                      value={waterMl}
                      onChange={(e) => setWaterMl(e.target.value)}
                      className="w-full min-h-10 px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-xs text-on-surface tabular-nums outline-none"
                    />
                  </label>
                </div>
              </section>
            </div>

            {/* Right Column: Meal Slots + Notes & Assign */}
            <div className="lg:col-span-7 flex flex-col gap-4">
              <section
                aria-label="Meal slots"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-2.5"
              >
                <h2 className="font-title text-[15px] font-semibold text-on-surface">
                  Meals
                </h2>

                {slots.map((slotObj) => {
                  const matchedRecipe =
                    (slotObj.recipeId
                      ? recipes.find((r) => r.id === slotObj.recipeId)
                      : undefined) ??
                    recipes.find(
                      (r) => r.name.trim().toLowerCase() === slotObj.title.trim().toLowerCase()
                    );
                  const thumbUrl =
                    slotObj.imageUrl ??
                    matchedRecipe?.imageUrl ??
                    (slotObj.configured
                      ? matchSeedRecipeImage(slotObj.title, slotToRecipeCategory(slotObj.slot))
                      : undefined);
                  const hasThumb = Boolean(thumbUrl && !brokenImgMap[slotObj.slot]);
                  const hasVideo = Boolean(
                    normalizeExternalHttpUrl(slotObj.youtubeUrl ?? matchedRecipe?.youtubeUrl)
                  );
                  return (
                    <div
                      key={slotObj.slot}
                      className="rounded-2xl bg-surface-container-low border border-outline-variant p-3.5 flex items-center justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (slotObj.configured) {
                            setInspectingSlotKey(slotObj.slot);
                          } else {
                            openSlotModal(slotObj);
                          }
                        }}
                        className="flex items-center gap-3 min-w-0 flex-1 text-left group"
                      >
                        {hasThumb ? (
                          <img
                            src={thumbUrl}
                            alt={slotObj.title}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setBrokenImgMap((prev) => ({ ...prev, [slotObj.slot]: true }))
                            }
                            className="w-12 h-12 rounded-xl object-cover border border-outline-variant/70 shrink-0"
                          />
                        ) : (
                          <span className="w-12 h-12 rounded-xl bg-surface border border-outline-variant/70 flex items-center justify-center shrink-0 text-primary">
                            <UtensilsCrossed className="w-5 h-5" aria-hidden="true" />
                          </span>
                        )}
                        <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-title text-[15px] font-semibold text-on-surface group-hover:text-primary transition-colors truncate">
                              {slotObj.configured ? slotObj.title : slotObj.label}
                            </span>
                            {slotObj.configured && slotObj.kcal > 0 && (
                              <span className="font-mono text-[11px] font-semibold text-brand-green tabular-nums shrink-0">
                                {slotObj.kcal} kcal
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-on-surface-variant min-w-0">
                            <span className="font-label text-[11px] font-semibold shrink-0">
                              {slotObj.label}
                            </span>
                            <span className="truncate">{slotObj.itemsSummary}</span>
                            {hasVideo && (
                              <span className="inline-flex items-center gap-0.5 font-label text-[11px] font-semibold text-brand-coral shrink-0">
                                <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                                Video
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => openSlotModal(slotObj)}
                        aria-label={
                          slotObj.configured
                            ? `Change or edit ${slotObj.label} recipe`
                            : `Add food to ${slotObj.label}`
                        }
                        className="w-11 h-11 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container active:scale-95 transition-all shrink-0"
                      >
                        {slotObj.configured ? (
                          <Pencil className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Plus className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </section>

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
                    className="w-full min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                  />
                </div>
              </section>
            </div>
          </div>
        </main>
      </div>

      {/* Bottom Save Bar */}
      <footer className="fixed bottom-0 left-0 right-0 lg:left-64 bg-surface/95 backdrop-blur-md border-t border-outline-variant px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] z-20">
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

      {/* Slot Recipe / Meal Editor Modal */}
      {editingSlot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Select meal for slot"
          className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditingSlot(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[88svh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface border-t sm:border border-outline-variant px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl flex flex-col gap-3"
          >
            <span
              aria-hidden="true"
              className="w-10 h-1 rounded-full bg-surface-container-highest mx-auto sm:hidden"
            />
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <h2 className="font-headline text-lg font-bold text-on-surface capitalize">
                  Add {editingSlot === 'snack' ? 'Snack' : editingSlot}
                </h2>
                <span className="font-label text-[11px] text-on-surface-variant">
                  {slotPickerTab === 'recipes'
                    ? 'Select from your Coach Recipes'
                    : 'Customize meal title, foods & macros'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                aria-label="Close"
                className="w-10 h-10 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Mode Switcher: Coach Recipes vs Custom */}
            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-surface-container-low border border-outline-variant/70">
              <button
                type="button"
                onClick={() => setSlotPickerTab('recipes')}
                className={`min-h-9 rounded-xl font-label text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  slotPickerTab === 'recipes'
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Coach Recipes ({recipes.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setSlotPickerTab('custom')}
                className={`min-h-9 rounded-xl font-label text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  slotPickerTab === 'custom'
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Custom / Edit</span>
              </button>
            </div>

            {slotPickerTab === 'recipes' ? (
              <div className="flex flex-col gap-2.5">
                <div className="relative flex items-center">
                  <Search
                    className="w-4 h-4 text-on-surface-variant absolute left-3.5 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={recipeSearch}
                    onChange={(e) => setRecipeSearch(e.target.value)}
                    placeholder="Search coach recipes or ingredients..."
                    aria-label="Search coach recipes"
                    className="w-full min-h-10 pl-10 pr-9 rounded-full bg-surface-container-low border border-outline-variant text-xs text-on-surface outline-none focus:border-primary"
                  />
                  {recipeSearch && (
                    <button
                      type="button"
                      onClick={() => setRecipeSearch('')}
                      aria-label="Clear recipe search"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface absolute right-1"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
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
                      className={`min-h-8 px-3 rounded-full font-label text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        recipeCategoryFilter === tab.id
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-low border border-outline-variant/80 text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-col gap-2 max-h-[48svh] overflow-y-auto pr-0.5">
                  {filteredRecipes.length === 0 ? (
                    <div className="rounded-2xl bg-surface-container-low p-4 text-center flex flex-col items-center gap-2">
                      <span className="font-body text-xs text-on-surface-variant">
                        No matching recipes found.
                      </span>
                      <button
                        type="button"
                        onClick={() => setSlotPickerTab('custom')}
                        className="min-h-9 px-3.5 rounded-full bg-surface border border-outline-variant font-label text-xs font-semibold text-on-surface"
                      >
                        Add Custom Meal Instead
                      </button>
                    </div>
                  ) : (
                    filteredRecipes.map((recipe) => {
                      const currentSlot = slots.find((s) => s.slot === editingSlot);
                      const isSelected =
                        currentSlot?.configured &&
                        (currentSlot.recipeId === recipe.id ||
                          currentSlot.title.trim().toLowerCase() ===
                            recipe.name.trim().toLowerCase());
                      const hasThumb = Boolean(recipe.imageUrl && !brokenImgMap[recipe.id]);
                      const hasVideo = Boolean(normalizeExternalHttpUrl(recipe.youtubeUrl));
                      return (
                        <button
                          key={recipe.id}
                          type="button"
                          onClick={() => handlePickRecipeIntoSlot(recipe)}
                          className={`w-full rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left transition-all ${
                            isSelected
                              ? 'bg-surface-container-low border-primary/60'
                              : 'bg-surface-container-low/50 border-outline-variant/75 hover:bg-surface-container-low'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            {hasThumb ? (
                              <img
                                src={recipe.imageUrl}
                                alt={recipe.name}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setBrokenImgMap((prev) => ({ ...prev, [recipe.id]: true }))
                                }
                                className="w-11 h-11 rounded-xl object-cover border border-outline-variant/70 shrink-0"
                              />
                            ) : (
                              <span className="w-11 h-11 rounded-xl bg-surface border border-outline-variant/70 flex items-center justify-center shrink-0 text-primary">
                                <UtensilsCrossed className="w-4 h-4" aria-hidden="true" />
                              </span>
                            )}
                            <div className="flex flex-col min-w-0 flex-1">
                              <span className="font-title text-sm font-semibold text-on-surface truncate">
                                {recipe.name}
                              </span>
                              <span className="font-body text-[11px] text-on-surface-variant truncate">
                                {recipe.ingredientsSummary}
                              </span>
                              <div className="flex items-center gap-2 text-[11px] font-mono text-on-surface-variant tabular-nums mt-0.5 flex-wrap">
                                <span className="font-semibold text-on-surface">{recipe.kcal} kcal</span>
                                <span className="text-brand-green font-semibold">{recipe.protein}P</span>
                                <span className="text-brand-coral font-semibold">{recipe.carbs}C</span>
                                <span className="text-brand-blue font-semibold">{recipe.fat}F</span>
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
                            className={`inline-flex items-center gap-1 min-h-8 px-2.5 rounded-full font-label text-[11px] font-semibold shrink-0 ${
                              isSelected
                                ? 'bg-primary text-on-primary'
                                : 'bg-surface border border-outline-variant text-on-surface'
                            }`}
                          >
                            {isSelected ? (
                              <>
                                <Check className="w-3 h-3" aria-hidden="true" />
                                <span>Selected</span>
                              </>
                            ) : (
                              <span>Select</span>
                            )}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveSlot} className="flex flex-col gap-3">
                {/* Quick Catalog Food Picker */}
                <div className="flex flex-col gap-2">
                  <div className="relative flex items-center">
                    <Search
                      className="w-4 h-4 text-on-surface-variant absolute left-3.5 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={foodSearch}
                      onChange={(e) => setFoodSearch(e.target.value)}
                      placeholder="Quick pick from food library..."
                      aria-label="Search food library"
                      className="w-full min-h-11 pl-10 pr-10 rounded-full bg-surface-container-low border border-outline-variant text-xs text-on-surface outline-none focus:border-primary"
                    />
                    {foodSearch && (
                      <button
                        type="button"
                        onClick={() => setFoodSearch('')}
                        aria-label="Clear food search"
                        className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface absolute right-1"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {filteredFoods.map((food) => (
                      <button
                        key={food.id}
                        type="button"
                        onClick={() => handlePickFoodIntoSlot(food)}
                        className="min-h-9 px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant font-label text-[11px] font-medium text-on-surface hover:bg-surface-container shrink-0 whitespace-nowrap"
                      >
                        {food.name} · {food.kcal} kcal
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="ms-title"
                    className="font-label text-xs font-semibold text-on-surface"
                  >
                    Meal Title
                  </label>
                  <input
                    id="ms-title"
                    type="text"
                    required
                    value={slotTitle}
                    onChange={(e) => setSlotTitle(e.target.value)}
                    className="min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="ms-items"
                    className="font-label text-xs font-semibold text-on-surface"
                  >
                    Foods &amp; Portions
                  </label>
                  <input
                    id="ms-items"
                    type="text"
                    placeholder="e.g., Grilled salmon 180g, quinoa 150g, greens"
                    value={slotItems}
                    onChange={(e) => setSlotItems(e.target.value)}
                    className="min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                  />
                </div>

                <div className="flex flex-col gap-2 rounded-2xl bg-surface-container-low p-3 border border-outline-variant/80">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-xs font-semibold text-on-surface">
                      Photo (Optional)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        ref={slotPhotoInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleSlotPhotoUpload}
                        className="sr-only"
                        aria-label="Upload meal photo"
                      />
                      <button
                        type="button"
                        disabled={slotUploadingPhoto}
                        onClick={() => slotPhotoInputRef.current?.click()}
                        className="min-h-8 px-2.5 rounded-full bg-surface border border-outline-variant font-label text-[11px] font-semibold text-on-surface inline-flex items-center gap-1"
                      >
                        {slotUploadingPhoto ? (
                          <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                        ) : (
                          <Camera className="w-3 h-3" aria-hidden="true" />
                        )}
                        <span>{slotImageUrl ? 'Change' : 'Upload'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSlotShowGallery((v) => !v)}
                        className="min-h-8 px-2.5 rounded-full bg-surface border border-outline-variant font-label text-[11px] font-semibold text-on-surface inline-flex items-center gap-1"
                      >
                        <ImagePlus className="w-3 h-3" aria-hidden="true" />
                        <span>Gallery</span>
                      </button>
                      {slotImageUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setSlotImageUrl('');
                            setSlotImageError(false);
                          }}
                          className="font-label text-[11px] font-semibold text-brand-coral px-1"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                  {slotImageUrl && !slotImageError && (
                    <img
                      src={slotImageUrl}
                      alt={slotTitle || 'Slot meal preview'}
                      referrerPolicy="no-referrer"
                      onError={() => setSlotImageError(true)}
                      className="w-full h-32 rounded-xl object-cover border border-outline-variant/60"
                    />
                  )}
                  {slotShowGallery && (
                    <div className="grid grid-cols-3 gap-1.5">
                      {RECIPE_GALLERY_OPTIONS.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setSlotImageError(false);
                            setSlotImageUrl(item.url);
                            setSlotShowGallery(false);
                          }}
                          className={`rounded-xl overflow-hidden border aspect-[4/3] ${
                            slotImageUrl === item.url
                              ? 'border-primary ring-2 ring-primary/30'
                              : 'border-outline-variant'
                          }`}
                        >
                          <img
                            src={item.url}
                            alt={item.label}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="ms-youtube"
                    className="font-label text-xs font-semibold text-on-surface"
                  >
                    YouTube Video Link (Optional)
                  </label>
                  <input
                    id="ms-youtube"
                    type="url"
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={slotYoutubeUrl}
                    onChange={(e) => setSlotYoutubeUrl(e.target.value)}
                    className="min-h-10 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-xs sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[11px] text-on-surface-variant">kcal</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={slotKcal}
                      onChange={(e) => setSlotKcal(e.target.value)}
                      className="min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm text-center tabular-nums outline-none focus:border-primary"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[11px] text-brand-green font-medium">P (g)</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={slotP}
                      onChange={(e) => setSlotP(e.target.value)}
                      className="min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm text-center tabular-nums outline-none focus:border-primary"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[11px] text-brand-coral font-medium">C (g)</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={slotC}
                      onChange={(e) => setSlotC(e.target.value)}
                      className="min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm text-center tabular-nums outline-none focus:border-primary"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[11px] text-brand-blue font-medium">F (g)</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={slotF}
                      onChange={(e) => setSlotF(e.target.value)}
                      className="min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm text-center tabular-nums outline-none focus:border-primary"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary transition-colors mt-1"
                >
                  Update Meal Slot
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
