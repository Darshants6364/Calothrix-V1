import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChefHat,
  Clock,
  Minus,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { COMMON_FOODS } from '../../data/foodCatalog';
import type { MealSlot } from '../../types/calothrix';
import type {
  CoachClient,
  CoachRecipeCategory,
  CoachRecipeItem,
} from '../../types/coach';

export interface PublishRecipePayload {
  recipe: Omit<CoachRecipeItem, 'id' | 'assignedClientIds'>;
  publishToClients: boolean;
  assignClientId?: string;
  assignSlot?: MealSlot;
}

interface CoachCreateRecipeViewProps {
  clients: CoachClient[];
  onBack: () => void;
  onPublishRecipe: (payload: PublishRecipePayload) => void;
  onShowToast?: (msg: string) => void;
}

const CATEGORY_OPTIONS: Array<{
  id: CoachRecipeCategory;
  label: string;
  defaultSlot: MealSlot;
}> = [
  { id: 'breakfast', label: 'Breakfast', defaultSlot: 'breakfast' },
  { id: 'lunch-dinner', label: 'Mains', defaultSlot: 'lunch' },
  { id: 'snack', label: 'Snacks', defaultSlot: 'snack' },
];

const SLOT_OPTIONS: Array<{ value: MealSlot; label: string }> = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snack', label: 'Snacks' },
];

const TONE_MAP: Record<CoachRecipeCategory, CoachRecipeItem['accentTone']> = {
  breakfast: 'sky',
  'lunch-dinner': 'green',
  snack: 'coral',
};

interface RecipePreset {
  id: string;
  label: string;
  name: string;
  category: CoachRecipeCategory;
  prepMinutes: number;
  serving: string;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  ingredients: string[];
  steps: string[];
  coachNote: string;
}

const RECIPE_PRESETS: RecipePreset[] = [
  {
    id: 'chicken-rice',
    label: 'High-Protein Chicken Bowl',
    name: 'Herb Grilled Chicken & Quinoa Bowl',
    category: 'lunch-dinner',
    prepMinutes: 20,
    serving: '1 bowl · 420 g',
    protein: 46,
    carbs: 48,
    fat: 12,
    fibre: 7,
    ingredients: [
      '180g chicken breast, trimmed',
      '140g cooked quinoa',
      '80g roasted zucchini & bell peppers',
      '1 tsp extra virgin olive oil & lemon herbs',
    ],
    steps: [
      'Season chicken breast with oregano, garlic, salt, and pepper, then sear 5–6 min per side.',
      'Warm cooked quinoa with chopped herbs and toss with roasted vegetables.',
      'Slice chicken over the bowl and finish with lemon juice and olive oil.',
    ],
    coachNote: 'Ideal post-workout main. Swap chicken for 160g paneer or firm tofu on vegetarian days.',
  },
  {
    id: 'protein-oats',
    label: 'Overnight Protein Oats',
    name: 'Blueberry Whey Overnight Oats',
    category: 'breakfast',
    prepMinutes: 5,
    serving: '1 jar · 340 g',
    protein: 34,
    carbs: 46,
    fat: 9,
    fibre: 8,
    ingredients: [
      '55g rolled oats',
      '1 scoop vanilla whey isolate (30g)',
      '150g low-fat Greek yogurt',
      '60g blueberries & 1 tsp chia seeds',
    ],
    steps: [
      'Whisk Greek yogurt, whey isolate, and 80 ml cold water or almond milk until smooth.',
      'Stir in rolled oats and chia seeds, top with blueberries, and refrigerate overnight.',
    ],
    coachNote: 'Prep 3 jars on Sunday for effortless morning protein compliance.',
  },
  {
    id: 'paneer-wrap',
    label: 'Paneer Tikka Wrap',
    name: 'Smoky Paneer Tikka Protein Wrap',
    category: 'lunch-dinner',
    prepMinutes: 15,
    serving: '1 wrap · 310 g',
    protein: 32,
    carbs: 38,
    fat: 16,
    fibre: 6,
    ingredients: [
      '140g low-fat paneer cubes',
      '1 whole wheat high-fibre roti or wrap',
      '50g hung curd & tikka spice marinade',
      'Sliced red onion, cucumber & mint chutney',
    ],
    steps: [
      'Toss paneer cubes in spiced yogurt marinade and pan-sear until golden on edges.',
      'Warm the wrap, spread mint chutney, add seared paneer and crunchy veggies, and roll tightly.',
    ],
    coachNote: 'Great vegetarian lunch option with steady slow-release carbs.',
  },
  {
    id: 'berry-shake',
    label: 'Recovery Berry Smoothie',
    name: 'Triple Berry Recovery Shake',
    category: 'snack',
    prepMinutes: 4,
    serving: '1 glass · 380 ml',
    protein: 30,
    carbs: 32,
    fat: 5,
    fibre: 6,
    ingredients: [
      '1 scoop whey or plant protein (30g)',
      '100g frozen mixed berries',
      '1 small banana (80g)',
      '220ml unsweetened soy or skim milk',
    ],
    steps: [
      'Add milk, berries, banana, and protein powder into a blender.',
      'Blend on high for 35 seconds until silky and serve chilled.',
    ],
    coachNote: 'Fast-digesting post-training snack when appetite is low.',
  },
];

export function CoachCreateRecipeView({
  clients,
  onBack,
  onPublishRecipe,
  onShowToast,
}: CoachCreateRecipeViewProps) {
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  // AI Quick-Fill panel
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('High-protein 480 kcal lunch bowl');

  // Basics
  const [title, setTitle] = useState('');
  const [titleError, setTitleError] = useState(false);
  const [category, setCategory] = useState<CoachRecipeCategory>('lunch-dinner');
  const [prepMinutes, setPrepMinutes] = useState<number>(15);
  const [serving, setServing] = useState('1 bowl · 360 g');

  // Macros
  const [protein, setProtein] = useState('42');
  const [carbs, setCarbs] = useState('44');
  const [fat, setFat] = useState('12');
  const [fibre, setFibre] = useState('6');
  const [manualKcal, setManualKcal] = useState('');
  const [autoCalcKcal, setAutoCalcKcal] = useState(true);

  // Ingredients & quick picker
  const [ingredients, setIngredients] = useState<string[]>([
    '180g chicken breast or paneer',
    '140g cooked jasmine rice or quinoa',
  ]);
  const [newIngredient, setNewIngredient] = useState('');
  const [foodSearchOpen, setFoodSearchOpen] = useState(false);
  const [foodSearch, setFoodSearch] = useState('');

  // Preparation steps & Coach Guidance
  const [prepSteps, setPrepSteps] = useState<string[]>([
    'Season protein and sear until golden and cooked through.',
  ]);
  const [newStep, setNewStep] = useState('');
  const [coachNote, setCoachNote] = useState('');

  // Publish & optional client assignment
  const [publishToClients, setPublishToClients] = useState(true);
  const [assignClientId, setAssignClientId] = useState('');
  const [assignSlot, setAssignSlot] = useState<MealSlot>('lunch');

  const pNum = Math.max(0, Number(protein) || 0);
  const cNum = Math.max(0, Number(carbs) || 0);
  const fNum = Math.max(0, Number(fat) || 0);
  const fibNum = Math.max(0, Number(fibre) || 0);

  const calculatedKcal = Math.round(pNum * 4 + cNum * 4 + fNum * 9);
  const resolvedKcal = autoCalcKcal
    ? calculatedKcal
    : Math.max(0, Number(manualKcal) || calculatedKcal);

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

  const filteredCatalogFoods = useMemo(() => {
    const q = foodSearch.trim().toLowerCase();
    if (!q) return COMMON_FOODS.slice(0, 10);
    return COMMON_FOODS.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.keywords.some((kw) => kw.toLowerCase().includes(q))
    ).slice(0, 12);
  }, [foodSearch]);

  const handleSelectCategory = (nextCat: CoachRecipeCategory) => {
    setCategory(nextCat);
    const opt = CATEGORY_OPTIONS.find((c) => c.id === nextCat);
    if (opt) setAssignSlot(opt.defaultSlot);
  };

  const applyPreset = (preset: RecipePreset) => {
    setTitle(preset.name);
    setTitleError(false);
    setCategory(preset.category);
    setPrepMinutes(preset.prepMinutes);
    setServing(preset.serving);
    setProtein(String(preset.protein));
    setCarbs(String(preset.carbs));
    setFat(String(preset.fat));
    setFibre(String(preset.fibre));
    setAutoCalcKcal(true);
    setIngredients(preset.ingredients);
    setPrepSteps(preset.steps);
    setCoachNote(preset.coachNote);
    const opt = CATEGORY_OPTIONS.find((c) => c.id === preset.category);
    if (opt) setAssignSlot(opt.defaultSlot);
    onShowToast?.(`Filled “${preset.name}”`);
  };

  const handleAiGenerate = () => {
    const q = aiPrompt.trim().toLowerCase();
    const cleaned = q.replace(/,/g, '');
    const kcalMatch = cleaned.match(/\b([2-9]\d{2}|1\d{3})\b/);
    const requestedKcal = kcalMatch ? Number(kcalMatch[1]) : null;

    let base: RecipePreset = RECIPE_PRESETS[0];
    if (q.includes('oat') || q.includes('breakfast') || q.includes('morning')) {
      base = RECIPE_PRESETS[1];
    } else if (q.includes('paneer') || q.includes('veg') || q.includes('wrap')) {
      base = RECIPE_PRESETS[2];
    } else if (q.includes('snack') || q.includes('shake') || q.includes('smoothie')) {
      base = RECIPE_PRESETS[3];
    }

    if (requestedKcal && requestedKcal >= 150 && requestedKcal <= 1500) {
      const baseKcal = Math.max(1, base.protein * 4 + base.carbs * 4 + base.fat * 9);
      const scale = requestedKcal / baseKcal;
      applyPreset({
        ...base,
        protein: Math.round(base.protein * scale),
        carbs: Math.round(base.carbs * scale),
        fat: Math.round(base.fat * scale),
        fibre: Math.max(2, Math.round(base.fibre * scale)),
      });
    } else {
      applyPreset(base);
    }
    setAiOpen(false);
  };

  const handleAddIngredient = () => {
    const val = newIngredient.trim();
    if (!val) return;
    setIngredients((prev) => [...prev, val]);
    setNewIngredient('');
  };

  const handlePickCatalogFood = (food: (typeof COMMON_FOODS)[number]) => {
    setIngredients((prev) => [...prev, `${food.serving} ${food.name}`]);
    if (!title.trim()) {
      setTitle(`${food.name} Power Bowl`);
      setTitleError(false);
    }
    onShowToast?.(`Added ${food.name} to ingredients`);
  };

  const handleAddStep = () => {
    const val = newStep.trim();
    if (!val) return;
    setPrepSteps((prev) => [...prev, val]);
    setNewStep('');
  };

  const handlePublish = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setTitleError(true);
      titleInputRef.current?.focus();
      titleInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      onShowToast?.('Enter a recipe title before publishing');
      return;
    }

    const cleanIngredients = ingredients.map((i) => i.trim()).filter(Boolean);
    const cleanSteps = prepSteps.map((s) => s.trim()).filter(Boolean);

    const recipePayload: Omit<CoachRecipeItem, 'id' | 'assignedClientIds'> = {
      name: trimmedTitle,
      category,
      prepMinutes: Math.max(1, prepMinutes),
      serving: serving.trim() || '1 serving',
      ingredientsSummary:
        cleanIngredients.length > 0
          ? cleanIngredients.join(', ')
          : 'Whole-food coach-curated ingredients',
      prepSteps: cleanSteps.length > 0 ? cleanSteps : undefined,
      coachNote:
        coachNote.trim() || 'Coach-curated macro-balanced recipe for daily adherence.',
      kcal: Math.max(50, resolvedKcal || 400),
      protein: pNum,
      carbs: cNum,
      fat: fNum,
      fibre: fibNum,
      publishedToClients: publishToClients,
      publishedAtISO: new Date().toISOString().slice(0, 10),
      accentTone: TONE_MAP[category],
    };

    onPublishRecipe({
      recipe: recipePayload,
      publishToClients,
      assignClientId: assignClientId || undefined,
      assignSlot: assignClientId ? assignSlot : undefined,
    });
  };

  return (
    <div className="min-h-[100svh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col">
      <div className="w-full max-w-md lg:max-w-5xl mx-auto flex-1 flex flex-col">
        {/* Clean Full-Page Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-5 lg:px-8 pt-3.5 pb-2.5 grid grid-cols-3 items-center border-b border-outline-variant/70">
          <div className="justify-self-start">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to Coach Recipes"
              className="w-11 h-11 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <h1 className="justify-self-center font-headline text-[18px] sm:text-xl font-bold tracking-[-0.2px] text-on-surface whitespace-nowrap">
            Create Recipe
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

        {/* Main Form Content */}
        <main className="flex-1 px-5 lg:px-8 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] flex flex-col gap-4">
          {/* Optional Collapsible AI Recipe Assistant */}
          {aiOpen && (
            <section
              aria-label="AI Recipe Assistant"
              className="rounded-3xl bg-primary text-on-primary p-4 flex flex-col gap-3 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-full bg-on-primary text-primary flex items-center justify-center shrink-0">
                    <ChefHat className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <span className="font-title text-[15px] font-semibold text-on-primary">
                    Draft Recipe with AI
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setAiOpen(false)}
                  aria-label="Close AI recipe assistant"
                  className="w-9 h-9 rounded-full bg-secondary text-on-primary/80 hover:text-on-primary flex items-center justify-center"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="e.g., 450 kcal paneer wrap or protein overnight oats"
                aria-label="Recipe prompt"
                className="w-full min-h-11 px-3.5 rounded-2xl bg-secondary border border-white/15 text-on-primary placeholder:text-white/60 font-body text-sm focus:border-white/50 outline-none"
              />

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {RECIPE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      applyPreset(preset);
                      setAiOpen(false);
                    }}
                    className="min-h-9 px-3 py-1 rounded-full bg-secondary text-on-primary/90 font-label text-[11px] font-semibold hover:bg-white/20 transition-colors whitespace-nowrap shrink-0"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleAiGenerate}
                className="w-full min-h-11 rounded-full bg-on-primary text-primary font-label text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-surface-container-low active:scale-[0.99] transition-all"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Populate Recipe Fields</span>
              </button>
            </section>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left Column: Recipe Basics & Nutrition */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              {/* Recipe Basics */}
              <section
                aria-label="Recipe basics"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3.5"
              >
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="recipe-title"
                    className="font-title text-[15px] font-semibold text-on-surface"
                  >
                    Recipe Title
                  </label>
                  <input
                    ref={titleInputRef}
                    id="recipe-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (titleError && e.target.value.trim()) setTitleError(false);
                    }}
                    placeholder="e.g., Teriyaki Chicken & Jasmine Rice"
                    className={`w-full min-h-11 px-3.5 rounded-2xl bg-surface-container-low border text-on-surface font-body text-sm focus:bg-surface outline-none transition-colors ${
                      titleError
                        ? 'border-brand-coral focus:border-brand-coral'
                        : 'border-outline-variant focus:border-primary'
                    }`}
                  />
                  {titleError && (
                    <span className="font-label text-xs font-medium text-brand-coral">
                      Please enter a recipe title to publish.
                    </span>
                  )}
                </div>

                {/* Category Selector */}
                <div className="flex flex-col gap-1.5">
                  <span className="font-label text-xs font-semibold text-on-surface-variant">
                    Meal Category
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {CATEGORY_OPTIONS.map((opt) => {
                      const active = category === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleSelectCategory(opt.id)}
                          className={`min-h-10 px-2.5 rounded-xl border font-label text-xs font-semibold whitespace-nowrap transition-colors ${
                            active
                              ? 'bg-primary text-on-primary border-primary'
                              : 'bg-surface-container-low border-outline-variant/80 text-on-surface hover:bg-surface-container'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Prep Time & Serving */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-xs font-semibold text-on-surface-variant flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Prep Time</span>
                    </span>
                    <div className="flex items-center justify-between bg-surface-container-low rounded-2xl border border-outline-variant px-1.5 py-1 min-h-11">
                      <button
                        type="button"
                        onClick={() => setPrepMinutes((m) => Math.max(1, m - 5))}
                        aria-label="Decrease prep time"
                        className="w-9 h-9 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface active:scale-95"
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                        {prepMinutes} min
                      </span>
                      <button
                        type="button"
                        onClick={() => setPrepMinutes((m) => Math.min(180, m + 5))}
                        aria-label="Increase prep time"
                        className="w-9 h-9 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface active:scale-95"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="recipe-serving"
                      className="font-label text-xs font-semibold text-on-surface-variant"
                    >
                      Serving Size
                    </label>
                    <input
                      id="recipe-serving"
                      type="text"
                      value={serving}
                      onChange={(e) => setServing(e.target.value)}
                      placeholder="1 bowl · 360 g"
                      className="w-full min-h-11 px-3 rounded-2xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:bg-surface focus:border-primary outline-none"
                    />
                  </div>
                </div>
              </section>

              {/* Nutrition & Macros */}
              <section
                aria-label="Nutrition and macros per serving"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-col">
                    <h2 className="font-title text-[15px] font-semibold text-on-surface">
                      Macros per Serving
                    </h2>
                    <span className="font-label text-[11px] text-on-surface-variant tabular-nums">
                      {macroPercents.pPct}% P · {macroPercents.cPct}% C · {macroPercents.fPct}% F
                    </span>
                  </div>
                  <span className="font-mono text-base font-bold text-on-surface tabular-nums">
                    {resolvedKcal.toLocaleString()} kcal
                  </span>
                </div>

                {/* Live Macro Split Bar */}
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

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <label className="flex flex-col gap-1">
                    <span className="flex items-center gap-1.5 font-label text-[11px] font-semibold text-on-surface-variant">
                      <span className="w-2 h-2 rounded-full bg-brand-green" aria-hidden="true" />
                      Protein (g)
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={protein}
                      onChange={(e) => setProtein(e.target.value)}
                      className="w-full min-h-11 px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-sm text-on-surface tabular-nums focus:bg-surface focus:border-primary outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="flex items-center gap-1.5 font-label text-[11px] font-semibold text-on-surface-variant">
                      <span className="w-2 h-2 rounded-full bg-brand-coral" aria-hidden="true" />
                      Carbs (g)
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={carbs}
                      onChange={(e) => setCarbs(e.target.value)}
                      className="w-full min-h-11 px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-sm text-on-surface tabular-nums focus:bg-surface focus:border-primary outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="flex items-center gap-1.5 font-label text-[11px] font-semibold text-on-surface-variant">
                      <span className="w-2 h-2 rounded-full bg-brand-sky" aria-hidden="true" />
                      Fat (g)
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={fat}
                      onChange={(e) => setFat(e.target.value)}
                      className="w-full min-h-11 px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-sm text-on-surface tabular-nums focus:bg-surface focus:border-primary outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-[11px] font-semibold text-on-surface-variant">
                      Fibre (g)
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={fibre}
                      onChange={(e) => setFibre(e.target.value)}
                      className="w-full min-h-11 px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-sm text-on-surface tabular-nums focus:bg-surface focus:border-primary outline-none"
                    />
                  </label>
                </div>

                {/* Calories Mode */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant/60">
                  <button
                    type="button"
                    onClick={() => {
                      if (autoCalcKcal) {
                        setManualKcal(String(calculatedKcal));
                        setAutoCalcKcal(false);
                      } else {
                        setAutoCalcKcal(true);
                      }
                    }}
                    className="font-label text-xs font-semibold text-primary hover:underline"
                  >
                    {autoCalcKcal ? 'Edit kcal manually' : 'Auto-calculate kcal from macros'}
                  </button>

                  {!autoCalcKcal && (
                    <input
                      type="number"
                      inputMode="numeric"
                      aria-label="Manual calories"
                      value={manualKcal}
                      onChange={(e) => setManualKcal(e.target.value)}
                      className="w-24 min-h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm text-right text-on-surface tabular-nums focus:border-primary outline-none"
                    />
                  )}
                </div>
              </section>
            </div>

            {/* Right Column: Ingredients, Method & Publish Options */}
            <div className="lg:col-span-7 flex flex-col gap-4">
              {/* Ingredients Builder */}
              <section
                aria-label="Ingredients"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-col">
                    <h2 className="font-title text-[15px] font-semibold text-on-surface">
                      Ingredients
                    </h2>
                    <span className="font-label text-[11px] text-on-surface-variant">
                      {ingredients.length} items · Add portions or pick from food library
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFoodSearchOpen((prev) => !prev)}
                    className="min-h-9 px-3 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors whitespace-nowrap shrink-0"
                  >
                    {foodSearchOpen ? 'Hide Library' : '+ Quick Pick'}
                  </button>
                </div>

                {foodSearchOpen && (
                  <div className="rounded-2xl bg-surface-container-low border border-outline-variant/70 p-3 flex flex-col gap-2">
                    <div className="relative flex items-center">
                      <Search
                        className="w-4 h-4 text-on-surface-variant absolute left-3 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={foodSearch}
                        onChange={(e) => setFoodSearch(e.target.value)}
                        placeholder="Search whole foods to insert..."
                        aria-label="Search ingredients food library"
                        className="w-full min-h-10 pl-9 pr-9 rounded-full bg-surface border border-outline-variant text-xs text-on-surface outline-none focus:border-primary"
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
                      {filteredCatalogFoods.map((food) => (
                        <button
                          key={food.id}
                          type="button"
                          onClick={() => handlePickCatalogFood(food)}
                          className="min-h-9 px-3 py-1 rounded-full bg-surface border border-outline-variant font-label text-[11px] font-medium text-on-surface hover:bg-surface-container shrink-0 whitespace-nowrap"
                        >
                          + {food.name} ({food.serving})
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-2">
                  {ingredients.map((item, idx) => (
                    <div
                      key={`${idx}-${item}`}
                      className="rounded-2xl bg-surface-container-low border border-outline-variant/70 pl-3.5 pr-1.5 py-1.5 flex items-center justify-between gap-2"
                    >
                      <span className="font-body text-sm text-on-surface leading-snug break-words flex-1 min-w-0">
                        {item}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setIngredients((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove ${item}`}
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-on-surface-variant hover:text-brand-coral hover:bg-brand-coral/10 transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newIngredient}
                    onChange={(e) => setNewIngredient(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddIngredient();
                      }
                    }}
                    placeholder="Add ingredient (e.g., 150g broccoli)"
                    aria-label="New ingredient"
                    className="flex-1 min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:bg-surface focus:border-primary outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddIngredient}
                    aria-label="Add ingredient"
                    className="min-h-11 px-4 rounded-2xl bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all shrink-0"
                  >
                    Add
                  </button>
                </div>
              </section>

              {/* Preparation Steps & Coach Guidance */}
              <section
                aria-label="Preparation method and coach tip"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-title text-[15px] font-semibold text-on-surface">
                    Preparation Steps
                  </h2>
                  <span className="font-label text-[11px] text-on-surface-variant">
                    Optional · Shown to clients
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {prepSteps.map((step, idx) => (
                    <div
                      key={`${idx}-${step.slice(0, 16)}`}
                      className="rounded-2xl bg-surface-container-low border border-outline-variant/70 pl-3.5 pr-1.5 py-2 flex items-start justify-between gap-2"
                    >
                      <div className="flex items-start gap-2.5 flex-1 min-w-0 pt-0.5">
                        <span className="w-6 h-6 rounded-full bg-surface border border-outline-variant font-mono text-[11px] font-bold text-primary flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <span className="font-body text-sm text-on-surface leading-snug break-words">
                          {step}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPrepSteps((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove step ${idx + 1}`}
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-on-surface-variant hover:text-brand-coral hover:bg-brand-coral/10 transition-colors shrink-0"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newStep}
                    onChange={(e) => setNewStep(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddStep();
                      }
                    }}
                    placeholder="Add cooking step..."
                    aria-label="New preparation step"
                    className="flex-1 min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:bg-surface focus:border-primary outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddStep}
                    aria-label="Add step"
                    className="min-h-11 px-4 rounded-2xl bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors shrink-0"
                  >
                    Add Step
                  </button>
                </div>

                <div className="flex flex-col gap-1 pt-2 border-t border-outline-variant/60">
                  <label
                    htmlFor="recipe-coach-note"
                    className="font-label text-xs font-semibold text-on-surface-variant"
                  >
                    Coach Guidance &amp; Swap Note
                  </label>
                  <input
                    id="recipe-coach-note"
                    type="text"
                    value={coachNote}
                    onChange={(e) => setCoachNote(e.target.value)}
                    placeholder="e.g., Post-lift recovery meal · swap chicken for paneer on veg days"
                    className="w-full min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:bg-surface focus:border-primary outline-none"
                  />
                </div>
              </section>

              {/* Publish & Assignment Settings */}
              <section
                aria-label="Publish settings"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-[15px] font-semibold text-on-surface">
                      Publish to Client Meal Feed
                    </span>
                    <span className="font-body text-xs text-on-surface-variant">
                      Visible in your Coach Recipes library and client Trainer Meals tab
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={publishToClients}
                    aria-label="Publish to client meal feed"
                    onClick={() => setPublishToClients((prev) => !prev)}
                    className={`w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 ${
                      publishToClients ? 'bg-primary' : 'bg-surface-container-highest'
                    }`}
                  >
                    <span
                      className={`block w-6 h-6 rounded-full bg-surface shadow-xs transition-transform ${
                        publishToClients ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant/60">
                  <span className="font-label text-xs font-semibold text-on-surface-variant flex items-center gap-1.5">
                    <UserPlus className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                    <span>Also Assign Directly to Client (optional)</span>
                  </span>

                  <div className={`grid gap-2 ${assignClientId ? 'grid-cols-2' : 'grid-cols-1'}`}>
                    <select
                      aria-label="Assign recipe to client"
                      value={assignClientId}
                      onChange={(e) => setAssignClientId(e.target.value)}
                      className="min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant font-body text-sm text-on-surface outline-none focus:border-primary"
                    >
                      <option value="">Publish to Coach Recipes only</option>
                      {clients.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>

                    {assignClientId && (
                      <select
                        aria-label="Select meal slot"
                        value={assignSlot}
                        onChange={(e) => setAssignSlot(e.target.value as MealSlot)}
                        className="min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant font-body text-sm text-on-surface outline-none focus:border-primary"
                      >
                        {SLOT_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              </section>
            </div>
          </div>
        </main>
      </div>

      {/* Sticky Bottom Publish Bar */}
      <footer className="fixed bottom-0 left-0 right-0 lg:left-64 bg-surface/95 backdrop-blur-md border-t border-outline-variant px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] z-20">
        <div className="max-w-md lg:max-w-5xl mx-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="min-h-12 px-5 rounded-full bg-surface-container-low border border-outline-variant font-label text-sm font-semibold text-on-surface hover:bg-surface-container transition-colors shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => handlePublish()}
            className="flex-1 min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.99] transition-all"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>Publish Recipe</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
