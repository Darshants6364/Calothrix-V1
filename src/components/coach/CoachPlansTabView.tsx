import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Check,
  ChevronRight,
  Clock,
  Dumbbell,
  Plus,
  Search,
  Sparkles,
  UserPlus,
  Utensils,
  X,
} from 'lucide-react';
import { BreakfastIcon, LunchIcon, SnacksIcon } from '../Icons';
import type { MealSlot } from '../../types/calothrix';
import type {
  CoachClient,
  CoachPlanTemplate,
  CoachRecipeCategory,
  CoachRecipeItem,
} from '../../types/coach';

export type CoachPlansSubView = 'hub' | 'workout-plans' | 'meal-plans' | 'coach-recipes';

interface CoachPlansTabViewProps {
  subView: CoachPlansSubView;
  onChangeSubView: (view: CoachPlansSubView) => void;
  plans: CoachPlanTemplate[];
  recipes: CoachRecipeItem[];
  clients: CoachClient[];
  onSelectPlan: (planId: string) => void;
  onCreatePlan: (mode: 'workout' | 'meal') => void;
  onCreateRecipe: () => void;
  onAssignRecipeToClient: (
    recipe: CoachRecipeItem,
    clientId: string,
    slot: MealSlot
  ) => void;
}

const RECIPE_TONE_BG: Record<CoachRecipeItem['accentTone'], string> = {
  lime: 'bg-surface-container-low border-outline-variant',
  sky: 'bg-water-tint border-brand-sky/40',
  coral: 'bg-brand-coral/12 border-brand-coral/35',
  green: 'bg-brand-green/10 border-brand-green/30',
};

const CATEGORY_LABEL: Record<CoachRecipeCategory, string> = {
  breakfast: 'Breakfast',
  'lunch-dinner': 'Mains',
  snack: 'Snacks',
};

const SLOT_OPTIONS: Array<{ value: MealSlot; label: string }> = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'dinner', label: 'Dinner' },
  { value: 'snack', label: 'Snacks' },
];

export function CoachPlansTabView({
  subView,
  onChangeSubView,
  plans,
  recipes,
  clients,
  onSelectPlan,
  onCreatePlan,
  onCreateRecipe,
  onAssignRecipeToClient,
}: CoachPlansTabViewProps) {
  const [recipeSearch, setRecipeSearch] = useState('');
  const [recipeFilter, setRecipeFilter] = useState<'all' | CoachRecipeCategory>('all');
  const [planSearch, setPlanSearch] = useState('');
  const [planCategoryFilter, setPlanCategoryFilter] = useState<'all' | CoachPlanTemplate['category']>('all');
  const [activeRecipe, setActiveRecipe] = useState<CoachRecipeItem | null>(null);
  const [assignClientId, setAssignClientId] = useState<string>(clients[0]?.id ?? 'c-live-user');
  const [assignSlot, setAssignSlot] = useState<MealSlot>('lunch');

  const activeClientCount = useMemo(() => {
    const ids = new Set<string>();
    for (const p of plans) {
      for (const id of p.assignedClientIds) ids.add(id);
    }
    return ids.size;
  }, [plans]);

  const recipeCounts = useMemo(() => {
    return {
      all: recipes.length,
      breakfast: recipes.filter((r) => r.category === 'breakfast').length,
      'lunch-dinner': recipes.filter((r) => r.category === 'lunch-dinner').length,
      snack: recipes.filter((r) => r.category === 'snack').length,
    };
  }, [recipes]);

  const filteredPlans = useMemo(() => {
    const q = planSearch.trim().toLowerCase();
    return plans.filter((p) => {
      const matchesCat = planCategoryFilter === 'all' || p.category === planCategoryFilter;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.split.toLowerCase().includes(q) ||
        p.equipment.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [plans, planSearch, planCategoryFilter]);

  const filteredRecipes = useMemo(() => {
    const q = recipeSearch.trim().toLowerCase();
    return recipes.filter((r) => {
      const matchesCat = recipeFilter === 'all' || r.category === recipeFilter;
      const matchesSearch =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.ingredientsSummary.toLowerCase().includes(q) ||
        r.coachNote.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [recipes, recipeFilter, recipeSearch]);

  const openRecipeDetail = (recipe: CoachRecipeItem) => {
    setActiveRecipe(recipe);
    setAssignClientId(clients[0]?.id ?? 'c-live-user');
    setAssignSlot(
      recipe.category === 'breakfast'
        ? 'breakfast'
        : recipe.category === 'snack'
        ? 'snack'
        : 'lunch'
    );
  };

  // =====================================================================
  // SUB-VIEW: WORKOUT PLANS LIBRARY
  // =====================================================================
  if (subView === 'workout-plans') {
    return (
      <div className="flex-1 flex flex-col">
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-5 lg:px-8 pt-3.5 pb-2.5 flex items-center justify-between gap-2 border-b border-outline-variant/70">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onChangeSubView('hub')}
              aria-label="Back to Plans"
              className="w-11 h-11 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-[11px] font-medium text-on-surface-variant">
                Coach Library
              </span>
              <h1 className="font-headline text-[19px] sm:text-xl font-bold tracking-[-0.2px] text-on-surface truncate">
                Workout Plans
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onCreatePlan('workout')}
            aria-label="Create new workout plan"
            className="w-11 h-11 rounded-full bg-primary text-on-primary shadow-sm flex items-center justify-center hover:bg-secondary active:scale-95 transition-all shrink-0"
          >
            <Plus className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        <main className="flex-1 px-5 lg:px-8 pt-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] flex flex-col gap-3">
          <div className="relative flex items-center">
            <Search
              className="w-[18px] h-[18px] text-on-surface-variant absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={planSearch}
              onChange={(e) => setPlanSearch(e.target.value)}
              placeholder="Search workout plans or equipment..."
              aria-label="Search workout plans"
              className={`w-full min-h-11 pl-10 ${planSearch ? 'pr-10' : 'pr-4'} rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] font-body text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary outline-none`}
            />
            {planSearch && (
              <button
                type="button"
                onClick={() => setPlanSearch('')}
                aria-label="Clear search"
                className="absolute right-1.5 w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {(['all', 'Fat Loss', 'Muscle Gain', 'Balanced'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setPlanCategoryFilter(cat)}
                className={`min-h-9 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 whitespace-nowrap transition-colors ${
                  planCategoryFilter === cat
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface border border-outline-variant/80 text-on-surface-variant hover:bg-surface-container-low'
                }`}
              >
                {cat === 'all' ? 'All Plans' : cat}
              </button>
            ))}
          </div>

          {filteredPlans.length === 0 ? (
            <div className="rounded-3xl bg-surface border border-outline-variant/80 p-6 text-center flex flex-col items-center gap-3">
              <p className="font-title text-sm font-semibold text-on-surface">
                No matching workout plans
              </p>
              <button
                type="button"
                onClick={() => {
                  setPlanSearch('');
                  setPlanCategoryFilter('all');
                }}
                className="min-h-10 px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold"
              >
                Clear filters
              </button>
            </div>
          ) : (
            filteredPlans.map((plan) => {
              const activeDays = plan.weeklySchedule.filter((d) => !d.isRest);
              const avgMin =
                activeDays.length > 0
                  ? Math.round(
                      activeDays.reduce((s, d) => s + (d.durationMin || 45), 0) /
                        activeDays.length
                    )
                  : 45;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => onSelectPlan(plan.id)}
                  className="w-full text-left rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex items-center justify-between gap-3 hover:bg-surface-container-low/60 active:scale-[0.995] transition-all"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div className="w-11 h-11 rounded-2xl bg-surface-container flex items-center justify-center text-primary shrink-0">
                      <Dumbbell className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-[16px] font-semibold text-on-surface leading-tight truncate">
                        {plan.split}
                      </span>
                      <span className="font-label text-xs text-on-surface-variant tabular-nums truncate mt-0.5">
                        {plan.assignedClientIds.length} clients assigned · {plan.daysPerWeek}{' '}
                        days/wk · {avgMin} min
                      </span>
                      <span className="font-label text-[11px] font-medium text-on-surface-variant/80 truncate mt-0.5">
                        {plan.name} · {plan.equipment}
                      </span>
                    </div>
                  </div>
                  <ChevronRight
                    className="w-4 h-4 text-on-surface-variant shrink-0"
                    aria-hidden="true"
                  />
                </button>
              );
            })
          )}
        </main>
      </div>
    );
  }

  // =====================================================================
  // SUB-VIEW: MEAL PLANS LIBRARY
  // =====================================================================
  if (subView === 'meal-plans') {
    return (
      <div className="flex-1 flex flex-col">
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-5 lg:px-8 pt-3.5 pb-2.5 flex items-center justify-between gap-2 border-b border-outline-variant/70">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onChangeSubView('hub')}
              aria-label="Back to Plans"
              className="w-11 h-11 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-[11px] font-medium text-on-surface-variant">
                Coach Library
              </span>
              <h1 className="font-headline text-[19px] sm:text-xl font-bold tracking-[-0.2px] text-on-surface truncate">
                Meal Plans
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onCreatePlan('meal')}
            aria-label="Create new meal plan"
            className="w-11 h-11 rounded-full bg-primary text-on-primary shadow-sm flex items-center justify-center hover:bg-secondary active:scale-95 transition-all shrink-0"
          >
            <Plus className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        <main className="flex-1 px-5 lg:px-8 pt-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] flex flex-col gap-3">
          <div className="relative flex items-center">
            <Search
              className="w-[18px] h-[18px] text-on-surface-variant absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={planSearch}
              onChange={(e) => setPlanSearch(e.target.value)}
              placeholder="Search meal plans..."
              aria-label="Search meal plans"
              className={`w-full min-h-11 pl-10 ${planSearch ? 'pr-10' : 'pr-4'} rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] font-body text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary outline-none`}
            />
            {planSearch && (
              <button
                type="button"
                onClick={() => setPlanSearch('')}
                aria-label="Clear search"
                className="absolute right-1.5 w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {(['all', 'Fat Loss', 'Muscle Gain', 'Balanced'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setPlanCategoryFilter(cat)}
                className={`min-h-9 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 whitespace-nowrap transition-colors ${
                  planCategoryFilter === cat
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface border border-outline-variant/80 text-on-surface-variant hover:bg-surface-container-low'
                }`}
              >
                {cat === 'all' ? 'All Plans' : cat}
              </button>
            ))}
          </div>

          {filteredPlans.length === 0 ? (
            <div className="rounded-3xl bg-surface border border-outline-variant/80 p-6 text-center flex flex-col items-center gap-3">
              <p className="font-title text-sm font-semibold text-on-surface">
                No matching meal plans
              </p>
              <button
                type="button"
                onClick={() => {
                  setPlanSearch('');
                  setPlanCategoryFilter('all');
                }}
                className="min-h-10 px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold"
              >
                Clear filters
              </button>
            </div>
          ) : (
            filteredPlans.map((plan) => {
              const pKcal = plan.protein * 4;
              const cKcal = plan.carbs * 4;
              const fKcal = plan.fat * 9;
              const macroTotal = Math.max(1, pKcal + cKcal + fKcal);
              const pPct = Math.round((pKcal / macroTotal) * 100);
              const cPct = Math.round((cKcal / macroTotal) * 100);
              const fPct = Math.max(10, 100 - pPct - cPct);

              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => onSelectPlan(plan.id)}
                  className="w-full text-left rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3 hover:bg-surface-container-low/60 active:scale-[0.995] transition-all"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-[16px] font-semibold text-on-surface truncate">
                        {plan.name}
                      </span>
                      <span className="font-label text-xs text-on-surface-variant tabular-nums mt-0.5">
                        {plan.kcal.toLocaleString()} kcal · {plan.assignedClientIds.length} clients
                        assigned
                      </span>
                    </div>
                    <ChevronRight
                      className="w-4 h-4 text-on-surface-variant shrink-0 mt-1"
                      aria-hidden="true"
                    />
                  </div>

                  {/* Macro Split Bar */}
                  <div className="flex items-center gap-1 h-2 rounded-full overflow-hidden bg-surface-container-low">
                    <span
                      className="h-full bg-brand-green rounded-l-full"
                      style={{ width: `${pPct}%` }}
                    />
                    <span className="h-full bg-brand-coral" style={{ width: `${cPct}%` }} />
                    <span
                      className="h-full bg-brand-sky rounded-r-full"
                      style={{ width: `${fPct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-3 text-[11px] font-label font-medium text-on-surface-variant tabular-nums">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-brand-green" aria-hidden="true" />
                        {plan.protein}g P
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-brand-coral" aria-hidden="true" />
                        {plan.carbs}g C
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-brand-sky" aria-hidden="true" />
                        {plan.fat}g F
                      </span>
                    </div>
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      {plan.prescribedMeals.length} meals/day
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </main>
      </div>
    );
  }

  // =====================================================================
  // SUB-VIEW: COACH RECIPES LIBRARY
  // =====================================================================
  if (subView === 'coach-recipes') {
    return (
      <div className="flex-1 flex flex-col">
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-5 lg:px-8 pt-3.5 pb-2.5 flex items-center justify-between gap-2 border-b border-outline-variant/70">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onChangeSubView('hub')}
              aria-label="Back to Plans"
              className="w-11 h-11 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-[11px] font-medium text-on-surface-variant">
                Coach Library
              </span>
              <h1 className="font-headline text-[19px] sm:text-xl font-bold tracking-[-0.2px] text-on-surface truncate">
                Coach Recipes
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={onCreateRecipe}
            aria-label="Create new coach recipe"
            className="w-11 h-11 rounded-full bg-primary text-on-primary shadow-sm flex items-center justify-center hover:bg-secondary active:scale-95 transition-all shrink-0"
          >
            <Plus className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        <main className="flex-1 px-5 lg:px-8 pt-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] flex flex-col gap-3">
          {/* Search Input */}
          <div className="relative flex items-center">
            <Search
              className="w-[18px] h-[18px] text-on-surface-variant absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={recipeSearch}
              onChange={(e) => setRecipeSearch(e.target.value)}
              placeholder="Search recipes or ingredients..."
              aria-label="Search coach recipes"
              className={`w-full min-h-11 pl-10 ${recipeSearch ? 'pr-10' : 'pr-4'} rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] font-body text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors`}
            />
            {recipeSearch && (
              <button
                type="button"
                onClick={() => setRecipeSearch('')}
                aria-label="Clear recipe search"
                className="absolute right-1.5 w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Category Filter Tabs */}
          <div
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
            role="tablist"
            aria-label="Recipe category filter"
          >
            {(
              [
                { id: 'all', label: `All (${recipeCounts.all})` },
                { id: 'breakfast', label: `Breakfast (${recipeCounts.breakfast})` },
                { id: 'lunch-dinner', label: `Mains (${recipeCounts['lunch-dinner']})` },
                { id: 'snack', label: `Snacks (${recipeCounts.snack})` },
              ] as const
            ).map((tab) => {
              const selected = recipeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setRecipeFilter(tab.id)}
                  className={`min-h-9 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 whitespace-nowrap transition-colors ${
                    selected
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface border border-outline-variant/80 text-on-surface-variant hover:bg-surface-container-low'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Recipe Cards */}
          {filteredRecipes.length === 0 ? (
            <div className="rounded-3xl bg-surface border border-outline-variant/80 p-6 text-center flex flex-col items-center gap-3">
              <div className="flex flex-col gap-1">
                <p className="font-title text-sm font-semibold text-on-surface">
                  No matching recipes
                </p>
                <p className="font-body text-xs text-on-surface-variant">
                  Try clearing your search or tap + to add a new coach recipe.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap justify-center">
                {(recipeSearch || recipeFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={() => {
                      setRecipeSearch('');
                      setRecipeFilter('all');
                    }}
                    className="min-h-10 px-4 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface"
                  >
                    Reset filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={onCreateRecipe}
                  className="min-h-10 px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold"
                >
                  Create Recipe
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2">
              {filteredRecipes.map((recipe) => (
                <button
                  key={recipe.id}
                  type="button"
                  onClick={() => openRecipeDetail(recipe)}
                  className="w-full text-left rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex items-center justify-between gap-3 hover:bg-surface-container-low/60 active:scale-[0.995] transition-all"
                >
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    <div
                      className={`w-14 h-14 rounded-2xl border flex items-center justify-center shrink-0 ${
                        RECIPE_TONE_BG[recipe.accentTone]
                      }`}
                    >
                      {recipe.category === 'breakfast' ? (
                        <BreakfastIcon className="w-7 h-7 text-primary" />
                      ) : recipe.category === 'snack' ? (
                        <SnacksIcon className="w-7 h-7 text-primary" />
                      ) : (
                        <LunchIcon className="w-7 h-7 text-primary" />
                      )}
                    </div>

                    <div className="flex flex-col min-w-0 flex-1">
                      <span className="font-title text-[15px] font-semibold text-on-surface leading-tight truncate">
                        {recipe.name}
                      </span>
                      <span className="font-label text-xs text-on-surface-variant tabular-nums truncate mt-0.5">
                        {recipe.kcal} kcal · {recipe.prepMinutes} min ·{' '}
                        {recipe.assignedClientIds.length} clients
                      </span>
                      <div className="flex items-center gap-2.5 text-[11px] font-label font-medium text-on-surface-variant tabular-nums mt-1.5">
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-brand-green" aria-hidden="true" />
                          {recipe.protein}g P
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-brand-coral" aria-hidden="true" />
                          {recipe.carbs}g C
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2 h-2 rounded-full bg-brand-sky" aria-hidden="true" />
                          {recipe.fat}g F
                        </span>
                      </div>
                    </div>
                  </div>
                  <ChevronRight
                    className="w-4 h-4 text-on-surface-variant shrink-0"
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          )}
        </main>

        {/* Recipe Detail & Assign Modal */}
        {activeRecipe && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeRecipe.name}
            className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setActiveRecipe(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[90svh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface border-t sm:border border-outline-variant px-5 pt-3.5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl flex flex-col gap-4"
            >
              <span
                aria-hidden="true"
                className="w-10 h-1 rounded-full bg-surface-container-highest mx-auto sm:hidden"
              />
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-12 h-12 rounded-2xl border flex items-center justify-center shrink-0 ${
                      RECIPE_TONE_BG[activeRecipe.accentTone]
                    }`}
                  >
                    {activeRecipe.category === 'breakfast' ? (
                      <BreakfastIcon className="w-6 h-6 text-primary" />
                    ) : activeRecipe.category === 'snack' ? (
                      <SnacksIcon className="w-6 h-6 text-primary" />
                    ) : (
                      <LunchIcon className="w-6 h-6 text-primary" />
                    )}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-[11px] font-semibold text-brand-green">
                      {CATEGORY_LABEL[activeRecipe.category]} · {activeRecipe.serving}
                    </span>
                    <h2 className="font-title text-lg font-semibold text-on-surface leading-tight">
                      {activeRecipe.name}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveRecipe(null)}
                  aria-label="Close"
                  className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* Macros Strip */}
              <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
                <div className="rounded-2xl bg-surface-container-low py-2.5 px-1">
                  <div className="font-mono text-sm font-semibold text-on-surface">
                    {activeRecipe.kcal}
                  </div>
                  <div className="font-label text-[10px] text-on-surface-variant">kcal</div>
                </div>
                <div className="rounded-2xl bg-surface-container-low py-2.5 px-1">
                  <div className="font-mono text-sm font-semibold text-on-surface">
                    {activeRecipe.protein}g
                  </div>
                  <div className="font-label text-[10px] font-medium text-brand-green">
                    Protein
                  </div>
                </div>
                <div className="rounded-2xl bg-surface-container-low py-2.5 px-1">
                  <div className="font-mono text-sm font-semibold text-on-surface">
                    {activeRecipe.carbs}g
                  </div>
                  <div className="font-label text-[10px] font-medium text-brand-coral">
                    Carbs
                  </div>
                </div>
                <div className="rounded-2xl bg-surface-container-low py-2.5 px-1">
                  <div className="font-mono text-sm font-semibold text-on-surface">
                    {activeRecipe.fat}g
                  </div>
                  <div className="font-label text-[10px] font-medium text-brand-blue">
                    Fat
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-surface-container-low p-3.5 flex flex-col gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-label font-semibold text-on-surface">Ingredients</span>
                  <span className="inline-flex items-center gap-1 font-label text-on-surface-variant">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    {activeRecipe.prepMinutes} min prep
                  </span>
                </div>
                <p className="font-body text-xs text-on-surface-variant leading-relaxed">
                  {activeRecipe.ingredientsSummary}
                </p>
                {activeRecipe.prepSteps && activeRecipe.prepSteps.length > 0 && (
                  <ol className="flex flex-col gap-1 pt-1 border-t border-outline-variant/60 list-decimal list-inside font-body text-xs text-on-surface-variant leading-relaxed">
                    {activeRecipe.prepSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                )}
                <p className="font-body text-xs text-on-surface font-medium pt-1 border-t border-outline-variant/60">
                  {activeRecipe.coachNote}
                </p>
              </div>

              {/* Assign to Client */}
              <div className="flex flex-col gap-2.5 pt-1 border-t border-outline-variant/60">
                <span className="font-label text-xs font-semibold text-on-surface flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  Assign to Client Meal Plan
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Select client"
                    value={assignClientId}
                    onChange={(e) => setAssignClientId(e.target.value)}
                    className="min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-body text-xs text-on-surface outline-none focus:border-primary"
                  >
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Select meal slot"
                    value={assignSlot}
                    onChange={(e) => setAssignSlot(e.target.value as MealSlot)}
                    className="min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-body text-xs text-on-surface outline-none focus:border-primary"
                  >
                    {SLOT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onAssignRecipeToClient(activeRecipe, assignClientId, assignSlot);
                    setActiveRecipe(null);
                  }}
                  className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.99] transition-all"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>Assign Recipe to Client</span>
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    );
  }

  // =====================================================================
  // MAIN HUB: PLANS TAB (matches calothrix_coach_plans_1b86c82b.html)
  // =====================================================================
  return (
    <main className="flex-1 px-5 lg:px-8 pt-4 pb-[calc(7.25rem+env(safe-area-inset-bottom))] lg:pb-10 flex flex-col gap-5">
      {/* Quick Create */}
      <section aria-label="Quick create plans" className="flex flex-col gap-2.5">
        <h2 className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant px-0.5">
          Quick Create
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onCreatePlan('workout')}
            className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col items-start gap-2.5 text-left hover:bg-surface-container-low/60 active:scale-[0.98] transition-all min-h-[112px]"
          >
            <div className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center">
              <Plus className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <span className="font-title text-[15px] font-semibold text-on-surface leading-tight">
                New Workout
              </span>
              <span className="font-label text-[11px] text-on-surface-variant mt-0.5">
                Build 7-day split
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onCreatePlan('meal')}
            className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col items-start gap-2.5 text-left hover:bg-surface-container-low/60 active:scale-[0.98] transition-all min-h-[112px]"
          >
            <div className="w-10 h-10 rounded-full bg-surface-container-low border border-outline-variant text-primary flex items-center justify-center">
              <Sparkles className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="flex flex-col">
              <span className="font-title text-[15px] font-semibold text-on-surface leading-tight">
                New Meal
              </span>
              <span className="font-label text-[11px] text-on-surface-variant mt-0.5">
                AI or custom macros
              </span>
            </div>
          </button>
        </div>
      </section>

      {/* Libraries */}
      <section aria-label="Coach libraries" className="flex flex-col gap-2.5">
        <h2 className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant px-0.5">
          Libraries
        </h2>

        <div className="flex flex-col gap-2.5">
          {/* Workout Plans */}
          <button
            type="button"
            onClick={() => onChangeSubView('workout-plans')}
            className="w-full text-left rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex items-center justify-between gap-3 hover:bg-surface-container-low/60 active:scale-[0.99] transition-all min-h-[76px]"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-surface-container flex items-center justify-center text-primary shrink-0">
                <Dumbbell className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-title text-[16px] font-semibold text-on-surface leading-tight">
                  Workout Plans
                </span>
                <span className="font-label text-xs text-on-surface-variant tabular-nums truncate mt-0.5">
                  {plans.length} templates · {activeClientCount} clients active
                </span>
              </div>
            </div>
            <ChevronRight
              className="w-4 h-4 text-on-surface-variant shrink-0"
              aria-hidden="true"
            />
          </button>

          {/* Meal Plans */}
          <button
            type="button"
            onClick={() => onChangeSubView('meal-plans')}
            className="w-full text-left rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex items-center justify-between gap-3 hover:bg-surface-container-low/60 active:scale-[0.99] transition-all min-h-[76px]"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-water-tint flex items-center justify-center text-brand-blue shrink-0">
                <Utensils className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-title text-[16px] font-semibold text-on-surface leading-tight">
                  Meal Plans
                </span>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="font-label text-xs text-on-surface-variant tabular-nums">
                    {plans.length} templates
                  </span>
                  <span className="inline-flex items-center gap-1" aria-hidden="true">
                    <span className="w-1.5 h-1.5 rounded-full bg-brand-green" />
                    <span className="w-1.5 h-1.5 rounded-full bg-brand-coral" />
                    <span className="w-1.5 h-1.5 rounded-full bg-brand-sky" />
                  </span>
                </div>
              </div>
            </div>
            <ChevronRight
              className="w-4 h-4 text-on-surface-variant shrink-0"
              aria-hidden="true"
            />
          </button>

          {/* Coach Recipes */}
          <button
            type="button"
            onClick={() => onChangeSubView('coach-recipes')}
            className="w-full text-left rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex items-center justify-between gap-3 hover:bg-surface-container-low/60 active:scale-[0.99] transition-all min-h-[76px]"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-brand-green/10 border border-brand-green/20 text-brand-green flex items-center justify-center shrink-0">
                <BookOpen className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-title text-[16px] font-semibold text-on-surface leading-tight">
                  Coach Recipes
                </span>
                <span className="font-label text-xs text-on-surface-variant tabular-nums truncate mt-0.5">
                  {recipes.length} high-protein recipes
                </span>
              </div>
            </div>
            <ChevronRight
              className="w-4 h-4 text-on-surface-variant shrink-0"
              aria-hidden="true"
            />
          </button>
        </div>
      </section>

      {/* Active Templates Preview */}
      <section aria-label="Ready-to-assign templates" className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between px-0.5">
          <h2 className="font-label text-xs font-semibold uppercase tracking-wider text-on-surface-variant">
            Sample &amp; Active Templates
          </h2>
          <button
            type="button"
            onClick={() => onChangeSubView('meal-plans')}
            className="font-label text-xs font-semibold text-primary hover:underline"
          >
            View all
          </button>
        </div>

        <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2">
          {plans.slice(0, 4).map((plan) => {
            const workoutDayCount = plan.weeklySchedule.filter((d) => !d.isRest).length;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => onSelectPlan(plan.id)}
                className="w-full text-left rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-2.5 hover:bg-surface-container-low/60 active:scale-[0.995] transition-all"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                      {plan.name}
                    </span>
                    <span className="font-label text-xs text-on-surface-variant truncate">
                      {plan.split} · {workoutDayCount} workouts · {plan.prescribedMeals.length} meals
                    </span>
                  </div>
                  <span className="font-label text-xs font-semibold text-on-surface-variant tabular-nums shrink-0">
                    {plan.assignedClientIds.length} clients
                  </span>
                </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant/60 text-[11px] font-label font-medium text-on-surface-variant tabular-nums">
                <span className="font-mono font-semibold text-on-surface">
                  {plan.kcal} kcal
                </span>
                <div className="flex items-center gap-2.5">
                  <span className="text-brand-green font-semibold">{plan.protein}g P</span>
                  <span className="text-brand-coral font-semibold">{plan.carbs}g C</span>
                  <span className="text-brand-blue font-semibold">{plan.fat}g F</span>
                </div>
              </div>
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
}
