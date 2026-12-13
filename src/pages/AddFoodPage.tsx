import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  Download,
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
import {
  CreateMealView,
  type CreateMealDraft,
  createInitialMealDraft,
} from '../components/food-library/CreateMealView';
import { CreateFoodModal } from '../components/food-library/FoodModals';
import {
  CreateRecipeModal,
  DiscoverRecipesModal,
  ImportRecipeModal,
  RecipeDetailModal,
} from '../components/food-library/RecipeModals';
import { useCalothrix } from '../context/CalothrixContext';
import { COMMON_FOODS, type DiscoverRecipe } from '../data/foodCatalog';
import type {
  CustomFood,
  FoodLibraryTab,
  MealComponentItem,
  MealSlot,
  SavedMeal,
  SavedRecipe,
} from '../types/calothrix';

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
}

const SLOT_OPTIONS: Array<{ slot: MealSlot; label: string }> = [
  { slot: 'breakfast', label: 'Breakfast' },
  { slot: 'lunch', label: 'Lunch' },
  { slot: 'dinner', label: 'Dinner' },
  { slot: 'snack', label: 'Snacks' },
];

const LIBRARY_TABS: ReadonlyArray<{ tab: FoodLibraryTab; label: string }> = [
  { tab: 0, label: 'All' },
  { tab: 1, label: 'My meals' },
  { tab: 2, label: 'My recipes' },
  { tab: 3, label: 'My foods' },
];

const ALL_RECENT_FOODS: LibraryFood[] = [
  { id: 'a1', name: 'Banana milkshake', kcal: 390, serving: '1 regular', p: 12, c: 64, f: 9, fibre: 3, verified: true },
  { id: 'a2', name: 'Potato, boiled', kcal: 164, serving: '1 medium', p: 4, c: 37, f: 0, fibre: 3, verified: true },
  { id: 'a3', name: 'Soya chunks', kcal: 173, serving: '50 g', p: 26, c: 16, f: 1, fibre: 6, verified: false },
  { id: 'a4', name: 'Oats', kcal: 369, serving: '1 cup', p: 13, c: 63, f: 6, fibre: 9, verified: false },
  { id: 'a5', name: 'Milk, whole', kcal: 149, serving: '1 cup', p: 8, c: 12, f: 8, fibre: 0, verified: true },
  { id: 'a6', name: 'Ragi mudde', kcal: 236, serving: '65 g', p: 5, c: 49, f: 1, fibre: 4, verified: false },
];

const EMPTY_LIBRARY_STATE: Record<
  Exclude<FoodLibraryTab, 0>,
  {
    searchPlaceholder: string;
    sectionTitle: string;
    imageSrc: string;
    imageAlt: string;
    heading: string;
    body: string;
  }
> = {
  1: {
    searchPlaceholder: 'Search my meals…',
    sectionTitle: 'Your meals',
    imageSrc: '/assets/illustrations/my-meals-empty.png',
    imageAlt: 'Saved meal plate and bowl illustration',
    heading: 'Log your go-to meals faster.',
    body: 'Create and save your favorite meals to log quickly again and again.',
  },
  2: {
    searchPlaceholder: 'Search my recipes…',
    sectionTitle: 'Your recipes',
    imageSrc: '/assets/illustrations/my-recipes-empty.png',
    imageAlt: 'Homemade recipe pot and wooden spoon illustration',
    heading: 'Save your own go-to recipes.',
    body: 'Add your favorite homemade recipes for fast, easy logging every time in Calothrix.',
  },
  3: {
    searchPlaceholder: 'Search my foods…',
    sectionTitle: 'Your foods',
    imageSrc: '/assets/illustrations/my-foods-empty.png',
    imageAlt: 'Fresh pantry foods illustration',
    heading: 'Add your own custom foods.',
    body: 'Save homemade meals, local staples, and custom macros for faster logging in Calothrix.',
  },
};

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

interface PendingLogPayload {
  feedbackId: string;
  itemsSummary: string;
  serving?: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  clearDescribe?: boolean;
}

function getSlotLabel(slot: MealSlot): string {
  return SLOT_OPTIONS.find((s) => s.slot === slot)?.label ?? 'Breakfast';
}

function getSlotTitle(slot: MealSlot): string {
  const label = getSlotLabel(slot);
  return label === 'Snacks' ? 'Snack' : label;
}

function getNutritionHighlight(item: {
  kcal: number;
  p: number;
  c: number;
  f: number;
  fibre: number;
}): NutritionHighlight {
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
    mealModalTab,
    mealReturnPage,
    closeMealLogger,
    logMeal,
    savedMeals,
    addSavedMeal,
    removeSavedMeal,
    savedRecipes,
    addSavedRecipe,
    removeSavedRecipe,
    customFoods,
    addCustomFood,
    removeCustomFood,
    showToast,
  } = useCalothrix();

  const [subView, setSubView] = useState<'add-food' | 'quick-add' | 'create-meal'>('add-food');
  const [mealDraftTarget, setMealDraftTarget] = useState<'create-meal' | null>(null);
  const [createMealDraft, setCreateMealDraft] = useState<CreateMealDraft>(() =>
    createInitialMealDraft(mealModalSlot)
  );
  const [slot, setSlot] = useState<MealSlot | null>(mealModalSlot);
  const [mealMenuOpen, setMealMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<FoodLibraryTab>(mealModalTab);
  const [query, setQuery] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const [describeOpen, setDescribeOpen] = useState(
    mealModalMode === 'voice-log' || mealModalMode === 'meal-scan'
  );
  const [describeText, setDescribeText] = useState('');
  const [analyzedItems, setAnalyzedItems] = useState<AnalyzedItem[] | null>(null);

  const [justLoggedId, setJustLoggedId] = useState<string | null>(null);
  const [foodLoggedVisible, setFoodLoggedVisible] = useState(false);
  const [pendingLog, setPendingLog] = useState<PendingLogPayload | null>(null);

  // Action Modals
  const [createRecipeOpen, setCreateRecipeOpen] = useState(false);
  const [discoverRecipesOpen, setDiscoverRecipesOpen] = useState(false);
  const [importRecipeOpen, setImportRecipeOpen] = useState(false);
  const [activeRecipeDetail, setActiveRecipeDetail] = useState<SavedRecipe | null>(null);
  const [createFoodOpen, setCreateFoodOpen] = useState(false);
  const [expandedMealId, setExpandedMealId] = useState<string | null>(null);

  const logFeedbackTimerRef = useRef<number | null>(null);
  const mealMenuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const describeBoxRef = useRef<HTMLElement>(null);
  const describeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSlot(mealModalSlot);
    setActiveTab(mealModalTab);
    setDescribeOpen(mealModalMode === 'voice-log' || mealModalMode === 'meal-scan');
    setSubView('add-food');
    setMealDraftTarget(null);
    setMealMenuOpen(false);
    setPendingLog(null);
  }, [mealModalSlot, mealModalMode, mealModalTab]);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (pendingLog) {
          setPendingLog(null);
        } else if (mealMenuOpen) {
          setMealMenuOpen(false);
        } else if (describeOpen) {
          setDescribeOpen(false);
          describeInputRef.current?.blur();
        } else if (subView === 'quick-add') {
          setSubView('add-food');
        } else if (mealDraftTarget) {
          setSubView(mealDraftTarget);
          setMealDraftTarget(null);
          setActiveTab(1);
        }
      }
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [mealMenuOpen, describeOpen, subView, pendingLog, mealDraftTarget]);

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

  const activeSlotLabel = slot ? getSlotLabel(slot) : 'Select a meal';

  const triggerLoggedFeedback = (feedbackId: string) => {
    setJustLoggedId(feedbackId);
    setFoodLoggedVisible(true);
    if (logFeedbackTimerRef.current) window.clearTimeout(logFeedbackTimerRef.current);
    logFeedbackTimerRef.current = window.setTimeout(() => {
      setJustLoggedId(null);
      setFoodLoggedVisible(false);
    }, 3000);
  };

  const commitLogToSlot = (targetSlot: MealSlot, payload: PendingLogPayload) => {
    logMeal(
      {
        slot: targetSlot,
        title: getSlotTitle(targetSlot),
        itemsSummary: payload.itemsSummary,
        kcal: payload.kcal,
        protein: payload.protein,
        carbs: payload.carbs,
        fat: payload.fat,
        fibre: payload.fibre,
      },
      { silent: true }
    );
    triggerLoggedFeedback(payload.feedbackId);
    if (payload.clearDescribe) {
      setDescribeText('');
      setAnalyzedItems(null);
      setDescribeOpen(false);
    }
  };

  const appendItemToDraft = (
    target: 'create-meal',
    item: Omit<MealComponentItem, 'id'>
  ) => {
    const created: MealComponentItem = {
      ...item,
      id: `mci-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setCreateMealDraft((prev) => ({ ...prev, items: [...prev.items, created] }));
    setMealDraftTarget(null);
    setActiveTab(1);
    setQuery('');
    setDiscoverRecipesOpen(false);
    setActiveRecipeDetail(null);
    setCreateFoodOpen(false);
    setCreateRecipeOpen(false);
    setImportRecipeOpen(false);
    setSubView(target);
    showToast(`Added “${created.name}” to meal`);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleOpenNormalPickerForMeal = (
    target: 'create-meal',
    mode: 'default' | 'barcode' = 'default'
  ) => {
    setMealDraftTarget(target);
    setActiveTab(0);
    setQuery('');
    setDescribeOpen(false);
    setSubView('add-food');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    if (mode === 'barcode') {
      showToast('Point your camera at a barcode or search below');
      window.setTimeout(() => searchInputRef.current?.focus(), 60);
    }
  };

  const attemptLog = (payload: PendingLogPayload, explicitSlot?: MealSlot) => {
    if (mealDraftTarget) {
      appendItemToDraft(mealDraftTarget, {
        name: payload.itemsSummary,
        serving: payload.serving ?? '1 serving',
        kcal: payload.kcal,
        protein: payload.protein,
        carbs: payload.carbs,
        fat: payload.fat,
        fibre: payload.fibre,
      });
      if (payload.clearDescribe) {
        setDescribeText('');
        setAnalyzedItems(null);
        setDescribeOpen(false);
      }
      return;
    }

    const resolvedSlot = explicitSlot ?? slot;
    if (!resolvedSlot) {
      setPendingLog(payload);
      return;
    }
    commitLogToSlot(resolvedSlot, payload);
  };

  // All Tab merged food items (user custom items + catalog when searching + recent items)
  const allTabItems = useMemo<LibraryFood[]>(() => {
    const fromCustomFoods: LibraryFood[] = customFoods.map((f) => ({
      id: `all-cf-${f.id}`,
      name: f.brand ? `${f.name} · ${f.brand}` : f.name,
      kcal: f.kcal,
      serving: f.serving,
      p: f.protein,
      c: f.carbs,
      f: f.fat,
      fibre: f.fibre,
      verified: false,
    }));
    const fromMeals: LibraryFood[] = savedMeals.map((m) => ({
      id: `all-sm-${m.id}`,
      name: m.name,
      kcal: m.kcal,
      serving: 'My meal',
      p: m.protein,
      c: m.carbs,
      f: m.fat,
      fibre: m.fibre,
      verified: false,
    }));
    const fromRecipes: LibraryFood[] = savedRecipes.map((r) => ({
      id: `all-sr-${r.id}`,
      name: r.name,
      kcal: r.kcalPerServing,
      serving: '1 serving',
      p: r.proteinPerServing,
      c: r.carbsPerServing,
      f: r.fatPerServing,
      fibre: r.fibrePerServing,
      verified: false,
    }));
    const baseItems = [...fromCustomFoods, ...fromMeals, ...fromRecipes, ...ALL_RECENT_FOODS];
    const seenNames = new Set(baseItems.map((b) => b.name.toLowerCase()));
    const fromCatalog: LibraryFood[] = COMMON_FOODS.filter(
      (c) => !seenNames.has(c.name.toLowerCase())
    ).map((c) => ({
      id: c.id,
      name: c.name,
      kcal: c.kcal,
      serving: c.serving,
      p: c.protein,
      c: c.carbs,
      f: c.fat,
      fibre: c.fibre,
      verified: c.verified,
    }));
    return [...baseItems, ...fromCatalog];
  }, [customFoods, savedMeals, savedRecipes]);

  const filteredAllItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const visibleBase = q
      ? allTabItems
      : allTabItems.filter((item) => !item.id.startsWith('cat-'));
    return visibleBase.filter((item) => {
      if (verifiedOnly && !item.verified) return false;
      return !q || item.name.toLowerCase().includes(q);
    });
  }, [allTabItems, verifiedOnly, query]);

  const filteredSavedMeals = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return savedMeals;
    return savedMeals.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.items ?? []).some((it) => it.name.toLowerCase().includes(q))
    );
  }, [savedMeals, query]);

  const filteredSavedRecipes = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return savedRecipes;
    return savedRecipes.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.ingredients.some((i) => i.name.toLowerCase().includes(q))
    );
  }, [savedRecipes, query]);

  const filteredCustomFoods = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customFoods;
    return customFoods.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        (f.brand && f.brand.toLowerCase().includes(q))
    );
  }, [customFoods, query]);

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
    const summary = analyzedItems.map((it) => it.name).join(' + ');
    attemptLog({
      feedbackId: 'analyzed-meal',
      itemsSummary: summary,
      serving: 'Meal estimate',
      kcal: analyzedTotals.kcal,
      protein: analyzedTotals.p,
      carbs: analyzedTotals.c,
      fat: analyzedTotals.f,
      fibre: 4,
      clearDescribe: true,
    });
  };

  const handleSaveCreatedMeal = (
    mealData: Omit<SavedMeal, 'id'>,
    alsoLogToSlot?: MealSlot
  ) => {
    const created = addSavedMeal(mealData);
    if (alsoLogToSlot) {
      setSlot(alsoLogToSlot);
      commitLogToSlot(alsoLogToSlot, {
        feedbackId: created.id,
        itemsSummary: created.name,
        kcal: created.kcal,
        protein: created.protein,
        carbs: created.carbs,
        fat: created.fat,
        fibre: created.fibre,
      });
    }
    setCreateMealDraft(createInitialMealDraft(slot));
    setSubView('add-food');
  };

  const handleLogSavedMeal = (meal: SavedMeal) => {
    attemptLog({
      feedbackId: meal.id,
      itemsSummary: meal.name,
      serving: 'My meal',
      kcal: meal.kcal,
      protein: meal.protein,
      carbs: meal.carbs,
      fat: meal.fat,
      fibre: meal.fibre,
    });
  };

  const handleSaveRecipe = (recipeData: Omit<SavedRecipe, 'id'>, alsoLog?: boolean) => {
    const created = addSavedRecipe(recipeData);
    if (alsoLog) {
      attemptLog({
        feedbackId: created.id,
        itemsSummary: created.name,
        serving: '1 serving',
        kcal: created.kcalPerServing,
        protein: created.proteinPerServing,
        carbs: created.carbsPerServing,
        fat: created.fatPerServing,
        fibre: created.fibrePerServing,
      });
    }
  };

  const handleLogDiscoverRecipe = (recipe: DiscoverRecipe) => {
    attemptLog({
      feedbackId: recipe.id,
      itemsSummary: recipe.name,
      serving: '1 serving',
      kcal: recipe.kcalPerServing,
      protein: recipe.proteinPerServing,
      carbs: recipe.carbsPerServing,
      fat: recipe.fatPerServing,
      fibre: recipe.fibrePerServing,
    });
  };

  const handleLogRecipeServings = (recipe: SavedRecipe, multiplier: number) => {
    const label = multiplier === 1 ? recipe.name : `${recipe.name} (${multiplier}×)`;
    attemptLog({
      feedbackId: recipe.id,
      itemsSummary: label,
      serving: `${multiplier} ${multiplier === 1 ? 'serving' : 'servings'}`,
      kcal: Math.round(recipe.kcalPerServing * multiplier),
      protein: Math.round(recipe.proteinPerServing * multiplier),
      carbs: Math.round(recipe.carbsPerServing * multiplier),
      fat: Math.round(recipe.fatPerServing * multiplier),
      fibre: Math.round(recipe.fibrePerServing * multiplier),
    });
  };

  const handleSaveCustomFood = (foodData: Omit<CustomFood, 'id'>, alsoLog?: boolean) => {
    const created = addCustomFood(foodData);
    if (alsoLog) {
      attemptLog({
        feedbackId: created.id,
        itemsSummary: created.brand ? `${created.name} (${created.brand})` : created.name,
        serving: created.serving,
        kcal: created.kcal,
        protein: created.protein,
        carbs: created.carbs,
        fat: created.fat,
        fibre: created.fibre,
      });
    }
  };

  const handleLogCustomFood = (food: CustomFood) => {
    attemptLog({
      feedbackId: food.id,
      itemsSummary: food.brand ? `${food.name} (${food.brand})` : food.name,
      serving: food.serving,
      kcal: food.kcal,
      protein: food.protein,
      carbs: food.carbs,
      fat: food.fat,
      fibre: food.fibre,
    });
  };

  const isLibraryView = activeTab !== 0;
  const activeLibraryMeta = activeTab !== 0 ? EMPTY_LIBRARY_STATE[activeTab] : null;

  const renderUnderlineTabs = () => (
    <nav
      aria-label="Food library tabs"
      className="-mt-1 flex items-center gap-6 border-b border-outline-variant overflow-x-auto no-scrollbar shrink-0"
    >
      {LIBRARY_TABS.map(({ tab, label }) => {
        const isActive = activeTab === tab;
        return (
          <button
            key={label}
            type="button"
            onClick={() => {
              setActiveTab(tab);
              setQuery('');
            }}
            aria-current={isActive ? 'page' : undefined}
            aria-pressed={isActive}
            className={`h-9 px-0 border-b-2 -mb-px inline-flex items-center font-label text-xs font-semibold whitespace-nowrap transition-colors duration-100 ${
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
  );

  const renderHighlightBanner = (item: {
    kcal: number;
    p: number;
    c: number;
    f: number;
    fibre: number;
  }) => {
    const highlight = getNutritionHighlight(item);
    const toneClass =
      highlight.kind === 'protein'
        ? 'bg-brand-lime/25 border-brand-lime/50'
        : highlight.kind === 'fat'
        ? 'bg-water-tint border-brand-sky/40'
        : highlight.kind === 'carbs'
        ? 'bg-brand-coral/12 border-brand-coral/30'
        : 'bg-surface-container-low border-outline-variant';

    return (
      <div className="mt-2.5 pt-2.5 border-t border-outline-variant flex items-center">
        <div className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 max-w-full ${toneClass}`}>
          {highlight.kind === 'protein' && (
            <span className="macro-icon-mask macro-icon-protein w-3.5 h-3.5 bg-brand-green shrink-0" aria-hidden="true" />
          )}
          {highlight.kind === 'fat' && (
            <span className="macro-icon-mask macro-icon-fat w-3.5 h-3.5 bg-brand-blue-dark shrink-0" aria-hidden="true" />
          )}
          {highlight.kind === 'carbs' && (
            <span className="macro-icon-mask macro-icon-carbs w-3.5 h-3.5 bg-brand-coral shrink-0" aria-hidden="true" />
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
    );
  };

  return (
    <div
      className={`min-h-screen flex flex-col text-on-surface ${
        isLibraryView ? 'bg-surface-page lg:bg-surface-container-low' : 'bg-surface lg:bg-surface-container-low'
      }`}
    >
      <div
        className={`min-h-screen lg:min-h-[calc(100vh-3rem)] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative lg:my-6 lg:rounded-3xl lg:border lg:border-outline-variant lg:shadow-sm lg:overflow-hidden ${
          subView !== 'add-food' || !isLibraryView ? 'bg-surface' : 'bg-surface-page'
        }`}
      >
        {subView === 'quick-add' ? (
          <QuickAddView
            initialSlot={slot ?? 'breakfast'}
            onSlotChange={(nextSlot) => setSlot(nextSlot)}
            onBack={() => setSubView('add-food')}
            targetMealName={
              mealDraftTarget === 'create-meal'
                ? createMealDraft.name || 'New meal'
                : undefined
            }
            onPickItem={
              mealDraftTarget
                ? (picked) => appendItemToDraft(mealDraftTarget, picked)
                : undefined
            }
            onComplete={() => {
              if (mealDraftTarget) return;
              if (mealReturnPage === 'today' && activeTab === 0) {
                closeMealLogger();
              } else {
                setSubView('add-food');
              }
            }}
          />
        ) : subView === 'create-meal' ? (
          <CreateMealView
            draft={createMealDraft}
            onDraftChange={setCreateMealDraft}
            onOpenFoodPicker={(mode) => handleOpenNormalPickerForMeal('create-meal', mode)}
            onBack={() => {
              setMealDraftTarget(null);
              setSubView('add-food');
            }}
            onSaved={handleSaveCreatedMeal}
          />
        ) : (
          <>
            {/* Top Header */}
            <header
              className={`sticky top-0 z-20 lg:rounded-t-3xl px-5 lg:px-8 pt-4 pb-2 flex items-center justify-between gap-2 ${
                isLibraryView ? 'bg-surface-page' : 'bg-surface'
              }`}
            >
              {mealDraftTarget ? (
                <button
                  type="button"
                  onClick={() => {
                    const backTo = mealDraftTarget;
                    setMealDraftTarget(null);
                    setActiveTab(1);
                    setQuery('');
                    setSubView(backTo);
                  }}
                  aria-label="Back to meal"
                  className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
                >
                  <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={closeMealLogger}
                  aria-label="Close"
                  className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              )}

              {mealDraftTarget ? (
                <div className="flex flex-col items-center min-w-0">
                  <span className="font-title text-lg font-semibold text-on-surface truncate">
                    Add to meal
                  </span>
                </div>
              ) : (
                /* Centered Meal Selector Dropdown */
                <div ref={mealMenuRef} className="relative flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => setMealMenuOpen((prev) => !prev)}
                    aria-haspopup="listbox"
                    aria-expanded={mealMenuOpen}
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-full active:scale-95 transition-all duration-100 ${
                      isLibraryView ? 'hover:bg-surface' : 'hover:bg-surface-container-low'
                    }`}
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
              )}

              <div className="w-10 h-10 shrink-0" aria-hidden="true" />
            </header>

            {isLibraryView && activeLibraryMeta ? (
              <>
                {/* Upper Controls Area matching reference HTMLs */}
                <div className="px-5 lg:px-8 pt-1 pb-6 flex flex-col gap-4 shrink-0">
                  {/* Pill Search Input */}
                  <div className="flex items-center gap-2 h-12 px-4 rounded-full bg-surface border border-outline-variant">
                    <Search className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      aria-label={activeLibraryMeta.searchPlaceholder}
                      placeholder={activeLibraryMeta.searchPlaceholder}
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

                  {/* 4 Underline Tabs */}
                  {renderUnderlineTabs()}

                  {/* Tab-Specific Action Cards */}
                  {activeTab === 1 && !mealDraftTarget && (
                    <section aria-label="Meal actions" className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCreateMealDraft(createInitialMealDraft(slot));
                          setSubView('create-meal');
                        }}
                        className="min-h-[80px] rounded-[20px] bg-surface border border-outline-variant px-4 py-4 flex flex-col items-center justify-center gap-1 hover:bg-surface-container-low active:scale-[0.98] transition-all duration-100"
                      >
                        <Plus className="w-5 h-5 text-primary" aria-hidden="true" />
                        <span className="font-label text-sm font-semibold text-on-surface">
                          Create meal
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubView('quick-add')}
                        className="min-h-[80px] rounded-[20px] bg-surface border border-outline-variant px-4 py-4 flex flex-col items-center justify-center gap-1 hover:bg-surface-container-low active:scale-[0.98] transition-all duration-100"
                      >
                        <PlusCircle className="w-5 h-5 text-primary" aria-hidden="true" />
                        <span className="font-label text-sm font-semibold text-on-surface">
                          Quick add
                        </span>
                      </button>
                    </section>
                  )}

                  {activeTab === 2 && (
                    <section aria-label="Recipe actions" className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => setCreateRecipeOpen(true)}
                        className="min-h-[80px] rounded-[20px] bg-surface border border-outline-variant px-2 py-4 flex flex-col items-center justify-center gap-1 hover:bg-surface-container-low active:scale-[0.98] transition-all duration-100"
                      >
                        <Plus className="w-5 h-5 text-primary" aria-hidden="true" />
                        <span className="font-label text-xs font-semibold text-on-surface whitespace-nowrap">
                          Create recipe
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDiscoverRecipesOpen(true)}
                        className="min-h-[80px] rounded-[20px] bg-surface border border-outline-variant px-2 py-4 flex flex-col items-center justify-center gap-1 hover:bg-surface-container-low active:scale-[0.98] transition-all duration-100"
                      >
                        <BookOpen className="w-5 h-5 text-primary" aria-hidden="true" />
                        <span className="font-label text-xs font-semibold text-on-surface whitespace-nowrap">
                          Discover
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setImportRecipeOpen(true)}
                        className="min-h-[80px] rounded-[20px] bg-surface border border-outline-variant px-2 py-4 flex flex-col items-center justify-center gap-1 hover:bg-surface-container-low active:scale-[0.98] transition-all duration-100"
                      >
                        <Download className="w-5 h-5 text-primary" aria-hidden="true" />
                        <span className="font-label text-xs font-semibold text-on-surface whitespace-nowrap">
                          Import
                        </span>
                      </button>
                    </section>
                  )}

                  {activeTab === 3 && (
                    <section aria-label="Custom food actions" className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setCreateFoodOpen(true)}
                        className="min-h-[80px] rounded-[20px] bg-surface border border-outline-variant px-4 py-4 flex flex-col items-center justify-center gap-1 hover:bg-surface-container-low active:scale-[0.98] transition-all duration-100"
                      >
                        <Plus className="w-5 h-5 text-primary" aria-hidden="true" />
                        <span className="font-label text-sm font-semibold text-on-surface">
                          Create a food
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubView('quick-add')}
                        className="min-h-[80px] rounded-[20px] bg-surface border border-outline-variant px-4 py-4 flex flex-col items-center justify-center gap-1 hover:bg-surface-container-low active:scale-[0.98] transition-all duration-100"
                      >
                        <PlusCircle className="w-5 h-5 text-primary" aria-hidden="true" />
                        <span className="font-label text-sm font-semibold text-on-surface">
                          Quick add
                        </span>
                      </button>
                    </section>
                  )}
                </div>

                {/* Curved Bottom Sheet */}
                <main className="flex-1 flex flex-col justify-end pt-1">
                  <div className="relative flex-1 bg-surface rounded-t-[160px_48px] border-t border-outline-variant px-5 lg:px-8 pt-8 pb-24 flex flex-col">
                    {/* Tab 1: My Meals Content */}
                    {activeTab === 1 && (
                      <>
                        {savedMeals.length === 0 ? (
                          <div className="flex-1 flex flex-col items-center justify-start text-center gap-2 pt-2">
                            <img
                              src={activeLibraryMeta.imageSrc}
                              alt={activeLibraryMeta.imageAlt}
                              className="w-32 h-32 object-contain mix-blend-multiply"
                            />
                            <div className="flex flex-col items-center gap-1 max-w-[290px]">
                              <h1 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-on-surface text-balance">
                                {activeLibraryMeta.heading}
                              </h1>
                              <p className="font-body text-sm text-on-surface-variant text-pretty">
                                {activeLibraryMeta.body}
                              </p>
                            </div>
                          </div>
                        ) : filteredSavedMeals.length === 0 ? (
                          <div className="mt-4 rounded-2xl border border-dashed border-surface-container-highest p-6 flex flex-col items-center text-center gap-2">
                            <span className="font-title text-[15px] font-semibold text-on-surface">
                              Nothing found for “{query.trim()}”
                            </span>
                            <button
                              type="button"
                              onClick={() => setQuery('')}
                              className="min-h-[40px] px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold"
                            >
                              Clear search
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-3 pt-1">
                            <div className="flex items-center justify-between px-1">
                              <h2 className="font-headline text-lg font-semibold text-on-surface">
                                {query.trim() ? 'Results' : activeLibraryMeta.sectionTitle}
                              </h2>
                              <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                                {filteredSavedMeals.length}
                              </span>
                            </div>
                            <div className="flex flex-col gap-2">
                              {filteredSavedMeals.map((meal) => {
                                const isJustAdded = justLoggedId === meal.id;
                                const isExpanded = expandedMealId === meal.id;
                                const hasItems = (meal.items?.length ?? 0) > 0;
                                return (
                                  <article
                                    key={meal.id}
                                    className="rounded-2xl bg-surface px-4 py-3 border border-outline-variant flex flex-col transition-all"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          hasItems && setExpandedMealId(isExpanded ? null : meal.id)
                                        }
                                        className="flex flex-col min-w-0 text-left flex-1"
                                      >
                                        <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                                          {meal.name}
                                        </span>
                                        <span className="font-label text-xs text-on-surface-variant tabular-nums">
                                          <strong className="font-mono text-xs font-semibold text-on-surface">
                                            {meal.kcal}
                                          </strong>{' '}
                                          kcal · {meal.protein}g P · {meal.carbs}g C · {meal.fat}g F
                                          {hasItems ? ` · ${meal.items?.length} items` : ''}
                                        </span>
                                      </button>

                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => removeSavedMeal(meal.id)}
                                          aria-label={`Remove ${meal.name}`}
                                          className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:text-brand-coral"
                                        >
                                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleLogSavedMeal(meal)}
                                          aria-label={`Log ${meal.name}`}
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

                                    {isExpanded && meal.items && (
                                      <div className="mt-2.5 pt-2.5 border-t border-outline-variant flex flex-col gap-1">
                                        {meal.items.map((it) => (
                                          <div
                                            key={it.id}
                                            className="flex items-center justify-between gap-2 text-xs text-on-surface-variant"
                                          >
                                            <span className="truncate">
                                              {it.name} ({it.serving})
                                            </span>
                                            <span className="font-mono tabular-nums shrink-0">
                                              {it.kcal} kcal
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    )}

                                    {isJustAdded &&
                                      renderHighlightBanner({
                                        kcal: meal.kcal,
                                        p: meal.protein,
                                        c: meal.carbs,
                                        f: meal.fat,
                                        fibre: meal.fibre,
                                      })}
                                  </article>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </>
                    )}

                    {/* Tab 2: My Recipes Content */}
                    {activeTab === 2 && (
                      <>
                        {savedRecipes.length === 0 ? (
                          <div className="flex-1 flex flex-col items-center justify-start text-center gap-2 pt-2">
                            <img
                              src={activeLibraryMeta.imageSrc}
                              alt={activeLibraryMeta.imageAlt}
                              className="w-32 h-32 object-contain mix-blend-multiply"
                            />
                            <div className="flex flex-col items-center gap-1 max-w-[290px]">
                              <h1 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-on-surface text-balance">
                                {activeLibraryMeta.heading}
                              </h1>
                              <p className="font-body text-sm text-on-surface-variant text-pretty">
                                {activeLibraryMeta.body}
                              </p>
                            </div>
                          </div>
                        ) : filteredSavedRecipes.length === 0 ? (
                          <div className="mt-4 rounded-2xl border border-dashed border-surface-container-highest p-6 flex flex-col items-center text-center gap-2">
                            <span className="font-title text-[15px] font-semibold text-on-surface">
                              Nothing found for “{query.trim()}”
                            </span>
                            <button
                              type="button"
                              onClick={() => setQuery('')}
                              className="min-h-[40px] px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold"
                            >
                              Clear search
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-3 pt-1">
                            <div className="flex items-center justify-between px-1">
                              <h2 className="font-headline text-lg font-semibold text-on-surface">
                                {query.trim() ? 'Results' : activeLibraryMeta.sectionTitle}
                              </h2>
                              <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                                {filteredSavedRecipes.length}
                              </span>
                            </div>
                            <div className="flex flex-col gap-2">
                              {filteredSavedRecipes.map((recipe) => {
                                const isJustAdded = justLoggedId === recipe.id;
                                return (
                                  <article
                                    key={recipe.id}
                                    className="rounded-2xl bg-surface px-4 py-3 border border-outline-variant flex flex-col transition-all"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <button
                                        type="button"
                                        onClick={() => setActiveRecipeDetail(recipe)}
                                        className="flex flex-col min-w-0 text-left flex-1"
                                      >
                                        <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                                          {recipe.name}
                                        </span>
                                        <span className="font-label text-xs text-on-surface-variant tabular-nums">
                                          <strong className="font-mono text-xs font-semibold text-on-surface">
                                            {recipe.kcalPerServing}
                                          </strong>{' '}
                                          kcal / serving · {recipe.proteinPerServing}g P ·{' '}
                                          {recipe.servings}{' '}
                                          {recipe.servings === 1 ? 'serving' : 'servings'}
                                          {recipe.prepMinutes ? ` · ${recipe.prepMinutes} min` : ''}
                                        </span>
                                      </button>

                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => removeSavedRecipe(recipe.id)}
                                          aria-label={`Remove ${recipe.name}`}
                                          className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:text-brand-coral"
                                        >
                                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleLogRecipeServings(recipe, 1)}
                                          aria-label={`Log 1 serving of ${recipe.name}`}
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

                                    {isJustAdded &&
                                      renderHighlightBanner({
                                        kcal: recipe.kcalPerServing,
                                        p: recipe.proteinPerServing,
                                        c: recipe.carbsPerServing,
                                        f: recipe.fatPerServing,
                                        fibre: recipe.fibrePerServing,
                                      })}
                                  </article>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </>
                    )}

                    {/* Tab 3: My Foods Content */}
                    {activeTab === 3 && (
                      <>
                        {customFoods.length === 0 ? (
                          <div className="flex-1 flex flex-col items-center justify-start text-center gap-2 pt-2">
                            <img
                              src={activeLibraryMeta.imageSrc}
                              alt={activeLibraryMeta.imageAlt}
                              className="w-32 h-32 object-contain mix-blend-multiply"
                            />
                            <div className="flex flex-col items-center gap-1 max-w-[290px]">
                              <h1 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-on-surface text-balance">
                                {activeLibraryMeta.heading}
                              </h1>
                              <p className="font-body text-sm text-on-surface-variant text-pretty">
                                {activeLibraryMeta.body}
                              </p>
                            </div>
                          </div>
                        ) : filteredCustomFoods.length === 0 ? (
                          <div className="mt-4 rounded-2xl border border-dashed border-surface-container-highest p-6 flex flex-col items-center text-center gap-2">
                            <span className="font-title text-[15px] font-semibold text-on-surface">
                              Nothing found for “{query.trim()}”
                            </span>
                            <button
                              type="button"
                              onClick={() => setQuery('')}
                              className="min-h-[40px] px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold"
                            >
                              Clear search
                            </button>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-3 pt-1">
                            <div className="flex items-center justify-between px-1">
                              <h2 className="font-headline text-lg font-semibold text-on-surface">
                                {query.trim() ? 'Results' : activeLibraryMeta.sectionTitle}
                              </h2>
                              <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                                {filteredCustomFoods.length}
                              </span>
                            </div>
                            <div className="flex flex-col gap-2">
                              {filteredCustomFoods.map((food) => {
                                const isJustAdded = justLoggedId === food.id;
                                return (
                                  <article
                                    key={food.id}
                                    className="rounded-2xl bg-surface px-4 py-3 border border-outline-variant flex flex-col transition-all"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex flex-col min-w-0">
                                        <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                                          {food.name}
                                          {food.brand ? ` · ${food.brand}` : ''}
                                        </span>
                                        <span className="font-label text-xs text-on-surface-variant tabular-nums">
                                          <strong className="font-mono text-xs font-semibold text-on-surface">
                                            {food.kcal}
                                          </strong>{' '}
                                          kcal · {food.serving} · {food.protein}g P · {food.carbs}g C ·{' '}
                                          {food.fat}g F
                                        </span>
                                      </div>

                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => removeCustomFood(food.id)}
                                          aria-label={`Remove ${food.name}`}
                                          className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:text-brand-coral"
                                        >
                                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleLogCustomFood(food)}
                                          aria-label={`Log ${food.name}`}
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

                                    {isJustAdded &&
                                      renderHighlightBanner({
                                        kcal: food.kcal,
                                        p: food.protein,
                                        c: food.carbs,
                                        f: food.fat,
                                        fibre: food.fibre,
                                      })}
                                  </article>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </main>
              </>
            ) : (
              /* Tab 0: All Foods & Quick Capture View */
              <main className="flex-1 px-5 lg:px-8 pt-1 pb-24 flex flex-col gap-4">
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

                {/* 4 Underline Tabs */}
                {renderUnderlineTabs()}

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

                {/* Describe Meal */}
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
                              {slot ? `Log to ${activeSlotLabel}` : 'Log meal'}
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
                    {query.trim() ? 'Results' : 'Recently logged'}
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

                {/* Food List */}
                {filteredAllItems.length === 0 ? (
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
                    {filteredAllItems.map((item) => {
                      const isJustAdded = justLoggedId === item.id;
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

                            <button
                              type="button"
                              onClick={() =>
                                attemptLog({
                                  feedbackId: item.id,
                                  itemsSummary: item.name,
                                  serving: item.serving,
                                  kcal: item.kcal,
                                  protein: item.p,
                                  carbs: item.c,
                                  fat: item.f,
                                  fibre: item.fibre,
                                })
                              }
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

                          {isJustAdded &&
                            renderHighlightBanner({
                              kcal: item.kcal,
                              p: item.p,
                              c: item.c,
                              f: item.f,
                              fibre: item.fibre,
                            })}
                        </article>
                      );
                    })}
                  </section>
                )}
              </main>
            )}

            {/* Food Logged Banner */}
            {foodLoggedVisible && (
              <div className="fixed bottom-10 left-1/2 lg:left-[calc(50%+8rem)] -translate-x-1/2 z-30">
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

      {/* Pending Slot Picker Dialog when "Select a meal" hasn't been chosen yet */}
      {pendingLog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="choose-meal-slot-title"
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPendingLog(null);
          }}
        >
          <div className="w-full max-w-sm bg-surface rounded-t-3xl sm:rounded-3xl border border-outline-variant shadow-xl p-5 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 id="choose-meal-slot-title" className="font-headline text-lg font-bold text-on-surface">
                  Log to which meal?
                </h2>
                <p className="font-label text-xs text-on-surface-variant truncate mt-0.5">
                  {pendingLog.itemsSummary} · {pendingLog.kcal} kcal
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingLog(null)}
                aria-label="Cancel"
                className="w-9 h-9 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {SLOT_OPTIONS.map((opt) => (
                <button
                  key={opt.slot}
                  type="button"
                  onClick={() => {
                    const payload = pendingLog;
                    setSlot(opt.slot);
                    setPendingLog(null);
                    commitLogToSlot(opt.slot, payload);
                  }}
                  className="min-h-[48px] rounded-2xl border border-outline-variant bg-surface-container-low hover:bg-primary hover:text-on-primary hover:border-primary font-title text-[15px] font-semibold text-on-surface transition-colors"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Action Modals */}
      <CreateRecipeModal
        open={createRecipeOpen}
        customFoods={customFoods}
        onClose={() => setCreateRecipeOpen(false)}
        onSaveRecipe={handleSaveRecipe}
      />

      <DiscoverRecipesModal
        open={discoverRecipesOpen}
        savedRecipeNames={savedRecipes.map((r) => r.name)}
        onClose={() => setDiscoverRecipesOpen(false)}
        onSaveRecipe={(recipe) => addSavedRecipe(recipe)}
        onLogRecipe={handleLogDiscoverRecipe}
      />

      <ImportRecipeModal
        open={importRecipeOpen}
        onClose={() => setImportRecipeOpen(false)}
        onSaveRecipe={handleSaveRecipe}
      />

      <RecipeDetailModal
        recipe={activeRecipeDetail}
        targetSlotLabel={slot ? activeSlotLabel : null}
        onClose={() => setActiveRecipeDetail(null)}
        onLogServings={handleLogRecipeServings}
        onDelete={removeSavedRecipe}
      />

      <CreateFoodModal
        open={createFoodOpen}
        onClose={() => setCreateFoodOpen(false)}
        onSaveFood={handleSaveCustomFood}
      />
    </div>
  );
}
