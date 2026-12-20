import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Pencil,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { COMMON_FOODS } from '../../data/foodCatalog';
import { createScheduleFromPreset } from '../../data/coachSeedData';
import type { MealSlot } from '../../types/calothrix';
import type {
  CoachClient,
  CoachPlanTemplate,
  CoachPrescribedMeal,
} from '../../types/coach';

interface CoachCreateMealPlanViewProps {
  clients: CoachClient[];
  onBack: () => void;
  onSaveMealPlan: (plan: CoachPlanTemplate, assignClientId?: string) => void;
  onShowToast?: (msg: string) => void;
}

interface SlotState {
  slot: MealSlot;
  label: string;
  title: string;
  itemsSummary: string;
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
  onBack,
  onSaveMealPlan,
  onShowToast,
}: CoachCreateMealPlanViewProps) {
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState(
    '1,850 kcal high-protein fat loss, 4 meals'
  );

  const [planName, setPlanName] = useState('High-Protein Fat Loss');
  const [protein, setProtein] = useState('150');
  const [carbs, setCarbs] = useState('185');
  const [fat, setFat] = useState('55');
  const [fibre, setFibre] = useState('30');
  const [waterMl, setWaterMl] = useState('2800');
  const [dietaryNotes, setDietaryNotes] = useState(
    'Hit protein target across 4 balanced meals and stay hydrated.'
  );
  const [assignClientId, setAssignClientId] = useState('');

  const [slots, setSlots] = useState<SlotState[]>(INITIAL_SLOTS);

  // Edit / Add food to slot modal
  const [editingSlot, setEditingSlot] = useState<MealSlot | null>(null);
  const [foodSearch, setFoodSearch] = useState('');
  const [slotTitle, setSlotTitle] = useState('');
  const [slotItems, setSlotItems] = useState('');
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

  const handleAiGenerate = () => {
    const raw = aiPrompt.trim();
    const q = raw.toLowerCase();
    const cleanedNums = raw.replace(/,/g, '');
    const kcalMatch = cleanedNums.match(/\b([1-4]\d{3})\b/);
    const customKcal = kcalMatch ? Number(kcalMatch[1]) : null;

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
    setAiOpen(false);
  };

  const openSlotModal = (slotObj: SlotState) => {
    setEditingSlot(slotObj.slot);
    setFoodSearch('');
    setSlotTitle(slotObj.configured ? slotObj.title : `${slotObj.label} Meal`);
    setSlotItems(slotObj.configured ? slotObj.itemsSummary : '');
    setSlotKcal(String(slotObj.configured ? slotObj.kcal : 450));
    setSlotP(String(slotObj.configured ? slotObj.protein : 38));
    setSlotC(String(slotObj.configured ? slotObj.carbs : 44));
    setSlotF(String(slotObj.configured ? slotObj.fat : 12));
  };

  const handlePickFoodIntoSlot = (food: (typeof COMMON_FOODS)[number]) => {
    setSlotTitle(food.name);
    setSlotItems(`${food.name} (${food.serving} · ${food.kcal} kcal)`);
    setSlotKcal(String(food.kcal));
    setSlotP(String(food.protein));
    setSlotC(String(food.carbs));
    setSlotF(String(food.fat));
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

    setSlots((prev) =>
      prev.map((s) =>
        s.slot === editingSlot
          ? {
              ...s,
              title: slotTitle.trim() || `${s.label} Meal`,
              itemsSummary: summaryText,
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
      .map((s, idx) => ({
        id: `pm-mp-${Date.now()}-${idx}`,
        slot: s.slot,
        title: s.title,
        itemsSummary: s.itemsSummary,
        kcal: s.kcal || Math.round(resolvedKcal / 4),
        protein: s.protein || Math.round(pNum / 4),
        carbs: s.carbs || Math.round(cNum / 4),
        fat: s.fat || Math.round(fNum / 4),
        fibre: s.fibre || 6,
      }));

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
      split: '4x Upper / Lower',
      equipment: 'Full gym',
      daysPerWeek: 4,
      kcal: resolvedKcal,
      protein: pNum,
      carbs: cNum,
      fat: fNum,
      fibre: Math.max(15, Number(fibre) || 30),
      waterGoalMl: Math.max(1500, Number(waterMl) || 2800),
      dietaryNotes: dietaryNotes.trim(),
      prescribedMeals,
      weeklySchedule: createScheduleFromPreset(
        [
          { dayIndex: 0, isRest: true, focus: 'Rest & Steps', durationMin: 0, exercises: [] },
          {
            dayIndex: 1,
            isRest: false,
            focus: 'Upper Body Strength',
            durationMin: 45,
            exercises: [
              { name: 'Incline dumbbell press', muscleGroup: 'Chest', setsReps: '4 × 10' },
              { name: 'Lat pulldown', muscleGroup: 'Back', setsReps: '4 × 12' },
              { name: 'Seated cable row', muscleGroup: 'Back', setsReps: '3 × 12' },
            ],
          },
          {
            dayIndex: 2,
            isRest: false,
            focus: 'Lower Body Strength',
            durationMin: 45,
            exercises: [
              { name: 'Back squat', muscleGroup: 'Legs', setsReps: '4 × 8' },
              { name: 'Romanian deadlift', muscleGroup: 'Hamstrings', setsReps: '3 × 10' },
            ],
          },
          { dayIndex: 3, isRest: true, focus: 'Active Recovery', durationMin: 0, exercises: [] },
          {
            dayIndex: 4,
            isRest: false,
            focus: 'Upper Hypertrophy',
            durationMin: 45,
            exercises: [
              { name: 'Flat dumbbell press', muscleGroup: 'Chest', setsReps: '3 × 10' },
              { name: 'Cable lateral raise', muscleGroup: 'Shoulders', setsReps: '3 × 15' },
            ],
          },
          {
            dayIndex: 5,
            isRest: false,
            focus: 'Lower & Core',
            durationMin: 45,
            exercises: [
              { name: 'Leg press', muscleGroup: 'Legs', setsReps: '3 × 12' },
              { name: 'Seated calf raise', muscleGroup: 'Calves', setsReps: '4 × 15' },
            ],
          },
          { dayIndex: 6, isRest: true, focus: 'Rest & Mobility', durationMin: 0, exercises: [] },
        ],
        `mp-${Date.now()}`
      ),
      assignedClientIds: assignClientId ? [assignClientId] : [],
      createdAtISO: new Date().toISOString().slice(0, 10),
    };

    onSaveMealPlan(newPlan, assignClientId || undefined);
  };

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
        <main className="flex-1 px-5 lg:px-8 pt-4 pb-28 flex flex-col gap-4">
          {/* Collapsible AI Meal Plan Builder */}
          {aiOpen && (
            <section
              aria-label="AI Meal Plan Builder"
              className="rounded-3xl bg-primary text-on-primary p-4 flex flex-col gap-3 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-7 h-7 rounded-full bg-on-primary text-primary flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="font-title text-[15px] font-semibold text-on-primary">
                    Build with AI Coach
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setAiOpen(false)}
                  aria-label="Hide AI Coach"
                  className="w-9 h-9 rounded-full bg-secondary text-on-primary/80 hover:text-on-primary flex items-center justify-center"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="e.g., 1,850 kcal high-protein fat loss, 4 meals"
                aria-label="Meal plan prompt"
                className="w-full min-h-11 px-3.5 rounded-2xl bg-secondary border border-white/15 text-on-primary placeholder:text-white/60 font-body text-sm focus:border-white/50 outline-none"
              />

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  onClick={() => applyAiPreset('fat-loss')}
                  className="min-h-9 px-3 py-1 rounded-full bg-secondary text-on-primary/90 font-label text-[11px] font-semibold hover:bg-white/20 transition-colors whitespace-nowrap shrink-0"
                >
                  1,850 Fat Loss
                </button>
                <button
                  type="button"
                  onClick={() => applyAiPreset('muscle-gain')}
                  className="min-h-9 px-3 py-1 rounded-full bg-secondary text-on-primary/90 font-label text-[11px] font-semibold hover:bg-white/20 transition-colors whitespace-nowrap shrink-0"
                >
                  2,850 Muscle Gain
                </button>
                <button
                  type="button"
                  onClick={() => applyAiPreset('balanced')}
                  className="min-h-9 px-3 py-1 rounded-full bg-secondary text-on-primary/90 font-label text-[11px] font-semibold hover:bg-white/20 transition-colors whitespace-nowrap shrink-0"
                >
                  2,200 Balanced
                </button>
              </div>

              <button
                type="button"
                onClick={handleAiGenerate}
                className="w-full min-h-11 rounded-full bg-on-primary text-primary font-label text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-surface-container-low active:scale-[0.99] transition-all"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Generate Macros &amp; Meals</span>
              </button>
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
                <div className="flex items-center justify-between">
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
                <div className="flex items-center justify-between">
                  <h2 className="font-title text-[15px] font-semibold text-on-surface">
                    Meals
                  </h2>
                  <span className="font-label text-[11px] text-on-surface-variant">
                    Tap + to add or edit foods
                  </span>
                </div>

                {slots.map((slotObj) => (
                  <div
                    key={slotObj.slot}
                    className="rounded-2xl bg-surface-container-low border border-outline-variant p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-title text-[15px] font-semibold text-on-surface">
                          {slotObj.label}
                        </span>
                        {slotObj.configured && slotObj.kcal > 0 && (
                          <span className="font-mono text-[11px] font-semibold text-brand-green tabular-nums">
                            {slotObj.kcal} kcal
                          </span>
                        )}
                      </div>
                      <span className="font-body text-xs sm:text-sm text-on-surface-variant truncate">
                        {slotObj.itemsSummary}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => openSlotModal(slotObj)}
                      aria-label={
                        slotObj.configured
                          ? `Edit ${slotObj.label} items`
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
                ))}
              </section>

              <section className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3">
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

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="mp-assign"
                    className="font-label text-xs font-semibold text-on-surface-variant"
                  >
                    Assign to Client Immediately (optional)
                  </label>
                  <select
                    id="mp-assign"
                    value={assignClientId}
                    onChange={(e) => setAssignClientId(e.target.value)}
                    className="w-full min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none focus:border-primary"
                  >
                    <option value="">Save to Meal Plans library only</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.goalLabel})
                      </option>
                    ))}
                  </select>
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

      {/* Slot Food Editor Modal */}
      {editingSlot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit meal slot"
          className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditingSlot(null)}
        >
          <form
            onSubmit={handleSaveSlot}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[88svh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface border-t sm:border border-outline-variant px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl flex flex-col gap-3"
          >
            <span
              aria-hidden="true"
              className="w-10 h-1 rounded-full bg-surface-container-highest mx-auto sm:hidden"
            />
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-lg font-bold text-on-surface capitalize">
                {editingSlot === 'snack' ? 'Snack' : editingSlot} Foods
              </h2>
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                aria-label="Close"
                className="w-10 h-10 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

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
        </div>
      )}
    </div>
  );
}
