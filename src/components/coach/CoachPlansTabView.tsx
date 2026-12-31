import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Dumbbell,
  Play,
  Plus,
  Search,
  Utensils,
  X,
} from 'lucide-react';
import { BreakfastIcon, DinnerIcon, LunchIcon, SnacksIcon } from '../Icons';
import type {
  CoachClient,
  CoachPlanTemplate,
  CoachRecipeCategory,
  CoachRecipeItem,
} from '../../types/coach';
import {
  COACH_RECIPE_CATEGORY_LABEL,
  normalizeCoachRecipeCategory,
} from '../../utils/recipeMedia';
import { formatMuscleBreakdown } from '../workout/exerciseCatalog';
import { CoachEmptyState } from './CoachEmptyState';

export type CoachPlansSubView = 'hub' | 'workout-plans' | 'meal-plans' | 'coach-recipes';

interface CoachPlansTabViewProps {
  subView: CoachPlansSubView;
  onChangeSubView: (view: CoachPlansSubView) => void;
  plans: CoachPlanTemplate[];
  recipes: CoachRecipeItem[];
  clients?: CoachClient[];
  onSelectPlan: (planId: string) => void;
  onSelectRecipe: (recipeId: string) => void;
  onCreatePlan: (mode: 'workout' | 'meal' | 'program') => void;
  onCreateRecipe: () => void;
  onEditRecipe: (recipe: CoachRecipeItem) => void;
}

const RECIPE_TONE_BG: Record<CoachRecipeItem['accentTone'], string> = {
  lime: 'bg-surface-container-low border-outline-variant',
  sky: 'bg-water-tint border-brand-sky/40',
  coral: 'bg-brand-coral/12 border-brand-coral/35',
  green: 'bg-brand-green/10 border-brand-green/30',
};

const CATEGORY_LABEL = COACH_RECIPE_CATEGORY_LABEL;

type PlanKind = 'workout' | 'meal' | 'combined';

function classifyPlanKind(plan: CoachPlanTemplate): PlanKind {
  const hasWorkouts = plan.weeklySchedule.some((d) => !d.isRest && d.exercises.length > 0);
  const hasMeals = plan.prescribedMeals.length > 0;
  if (plan.id.startsWith('plan-w-') && !hasMeals) return 'workout';
  if (plan.id.startsWith('p-mp-')) return 'meal';
  if (plan.id.startsWith('p-prog-')) return 'combined';
  if (hasWorkouts && !hasMeals) return 'workout';
  if (!hasWorkouts && hasMeals) return 'meal';
  return 'combined';
}

function summarizePlanMuscles(plan: CoachPlanTemplate): string {
  const allEx = plan.weeklySchedule.flatMap((d) => (d.isRest ? [] : d.exercises));
  if (allEx.length === 0) return 'Custom split';
  return formatMuscleBreakdown(allEx);
}

export function CoachPlansTabView({
  subView,
  onChangeSubView,
  plans,
  recipes,
  onSelectPlan,
  onSelectRecipe,
  onCreatePlan,
  onCreateRecipe,
}: CoachPlansTabViewProps) {
  const [recipeSearch, setRecipeSearch] = useState('');
  const [recipeFilter, setRecipeFilter] = useState<'all' | CoachRecipeCategory>('all');
  const [planSearch, setPlanSearch] = useState('');
  const [planCategoryFilter, setPlanCategoryFilter] = useState<'all' | CoachPlanTemplate['category']>('all');

  useEffect(() => {
    setPlanSearch('');
    setPlanCategoryFilter('all');
    setRecipeSearch('');
    setRecipeFilter('all');
  }, [subView]);

  const workoutPlans = useMemo(
    () => plans.filter((p) => classifyPlanKind(p) === 'workout'),
    [plans]
  );

  const mealPlans = useMemo(
    () => plans.filter((p) => classifyPlanKind(p) === 'meal'),
    [plans]
  );

  const activeCombinedPlans = useMemo(
    () => plans.filter((p) => classifyPlanKind(p) === 'combined'),
    [plans]
  );

  const recipeCounts = useMemo(
    () => ({
      all: recipes.length,
      breakfast: recipes.filter(
        (r) => normalizeCoachRecipeCategory(r.category, `${r.name} ${r.coachNote}`) === 'breakfast'
      ).length,
      lunch: recipes.filter(
        (r) => normalizeCoachRecipeCategory(r.category, `${r.name} ${r.coachNote}`) === 'lunch'
      ).length,
      dinner: recipes.filter(
        (r) => normalizeCoachRecipeCategory(r.category, `${r.name} ${r.coachNote}`) === 'dinner'
      ).length,
      snack: recipes.filter(
        (r) => normalizeCoachRecipeCategory(r.category, `${r.name} ${r.coachNote}`) === 'snack'
      ).length,
    }),
    [recipes]
  );

  const planCategories = useMemo(() => {
    const source =
      subView === 'workout-plans'
        ? workoutPlans
        : subView === 'meal-plans'
        ? mealPlans
        : plans;
    const unique = Array.from(new Set(source.map((p) => p.category).filter(Boolean)));
    return ['all', ...unique];
  }, [subView, plans, workoutPlans, mealPlans]);

  const filteredSubPlans = useMemo(() => {
    const source = subView === 'workout-plans' ? workoutPlans : mealPlans;
    const q = planSearch.trim().toLowerCase();
    return source.filter((p) => {
      const matchesCat = planCategoryFilter === 'all' || p.category === planCategoryFilter;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.split.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.equipment.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [subView, workoutPlans, mealPlans, planSearch, planCategoryFilter]);

  const filteredRecipes = useMemo(() => {
    const q = recipeSearch.trim().toLowerCase();
    return recipes.filter((r) => {
      const cat = normalizeCoachRecipeCategory(r.category, `${r.name} ${r.coachNote}`);
      const matchesCat = recipeFilter === 'all' || cat === recipeFilter;
      const matchesSearch =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.ingredientsSummary.toLowerCase().includes(q) ||
        r.coachNote.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [recipes, recipeFilter, recipeSearch]);

  const workoutSplitCount = workoutPlans.length;

  const openRecipeDetail = (recipe: CoachRecipeItem) => {
    onSelectRecipe(recipe.id);
  };

  const renderPlanCard = (plan: CoachPlanTemplate, modeHint?: 'workout' | 'meal') => {
    const kind = modeHint ?? classifyPlanKind(plan);
    const activeDays = plan.weeklySchedule.filter((d) => !d.isRest && d.exercises.length > 0);
    const totalLifts = activeDays.reduce((sum, d) => sum + d.exercises.length, 0);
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
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div
              className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                kind === 'meal'
                  ? 'bg-water-tint text-brand-blue-dark border border-brand-sky/35'
                  : kind === 'workout'
                  ? 'bg-surface-container text-primary border border-outline-variant/70'
                  : 'bg-brand-green/10 text-brand-green border border-brand-green/25'
              }`}
            >
              {kind === 'meal' ? (
                <Utensils className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Dumbbell className="w-5 h-5" aria-hidden="true" />
              )}
            </div>

            <div className="flex flex-col min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                  {plan.name}
                </span>
              </div>
              <span className="font-label text-xs text-on-surface-variant truncate mt-0.5 tabular-nums">
                {kind === 'workout'
                  ? `${activeDays.length} days/wk · ${totalLifts} lifts · ${plan.equipment}`
                  : kind === 'meal'
                  ? `${plan.kcal.toLocaleString()} kcal · ${plan.prescribedMeals.length} meals/day`
                  : `${plan.split} · ${plan.kcal.toLocaleString()} kcal`}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
            <span className="font-label text-[11px] font-semibold text-on-surface-variant tabular-nums">
              {kind === 'combined'
                ? `${plan.assignedClientIds.length} ${plan.assignedClientIds.length === 1 ? 'client' : 'clients'}`
                : kind === 'workout'
                ? plan.category
                : `${plan.prescribedMeals.length} ${plan.prescribedMeals.length === 1 ? 'meal' : 'meals'}`}
            </span>
            <ChevronRight className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
          </div>
        </div>

        {/* Workout Split Strip (for Workout & Combined plans) */}
        {kind !== 'meal' && (
          <div className="flex flex-col gap-1.5 pt-2 border-t border-outline-variant/60">
            <div className="grid grid-cols-7 gap-1">
              {[1, 2, 3, 4, 5, 6, 0].map((dayIdx) => {
                const day = plan.weeklySchedule.find((d) => d.dayIndex === dayIdx);
                const isRest = !day || day.isRest || day.exercises.length === 0;
                return (
                  <div
                    key={dayIdx}
                    className={`rounded-lg py-1 text-center ${
                      isRest
                        ? 'bg-surface-container-low text-on-surface-variant/75'
                        : 'bg-primary text-on-primary'
                    }`}
                  >
                    <div className="font-label text-[10px] font-semibold leading-tight">
                      {day?.dayShort ?? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dayIdx]}
                    </div>
                  </div>
                );
              })}
            </div>
            <span className="font-label text-[11px] text-on-surface-variant truncate">
              {summarizePlanMuscles(plan)}
            </span>
          </div>
        )}

        {/* Macro Bar (for Meal & Combined plans) */}
        {kind !== 'workout' && (
          <div className="flex flex-col gap-1.5 pt-2 border-t border-outline-variant/60">
            <div className="flex items-center gap-1 h-1.5 rounded-full overflow-hidden bg-surface-container-low">
              <span className="h-full bg-macro-protein rounded-l-full" style={{ width: `${pPct}%` }} />
              <span className="h-full bg-macro-carbs" style={{ width: `${cPct}%` }} />
              <span className="h-full bg-macro-fat rounded-r-full" style={{ width: `${fPct}%` }} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-label font-medium text-on-surface-variant tabular-nums">
              <div className="flex items-center gap-2.5">
                <span className="text-macro-protein-text font-semibold">{plan.protein}g P</span>
                <span className="text-macro-carbs-text font-semibold">{plan.carbs}g C</span>
                <span className="text-macro-fat-text font-semibold">{plan.fat}g F</span>
              </div>
              <span>{plan.category}</span>
            </div>
          </div>
        )}
      </button>
    );
  };



  // =====================================================================
  // DEDICATED SUB-VIEWS (Used when navigated via deep-link / post-create)
  // =====================================================================
  if (subView === 'workout-plans' || subView === 'meal-plans') {
    const isWorkouts = subView === 'workout-plans';
    return (
      <div className="flex-1 flex flex-col overflow-x-clip">
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-2.5 flex items-center justify-between gap-2 border-b border-outline-variant/70">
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
                {isWorkouts ? 'Workout Plans' : 'Meal Plans'}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onCreatePlan(isWorkouts ? 'workout' : 'meal')}
            aria-label={isWorkouts ? 'Create new workout plan' : 'Create new meal plan'}
            className="w-11 h-11 rounded-full bg-primary text-on-primary shadow-sm flex items-center justify-center hover:bg-secondary active:scale-95 transition-all shrink-0"
          >
            <Plus className="w-5 h-5" aria-hidden="true" />
          </button>
        </header>

        <main
          className={`flex-1 px-4 sm:px-5 lg:px-8 pt-4 flex flex-col gap-3 ${
            filteredSubPlans.length === 0
              ? 'pb-0'
              : 'pb-[max(1.75rem,env(safe-area-inset-bottom))]'
          }`}
        >
          <div className="relative flex items-center">
            <Search
              className="w-[18px] h-[18px] text-on-surface-variant absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={planSearch}
              onChange={(e) => setPlanSearch(e.target.value)}
              placeholder={isWorkouts ? 'Search workout splits or equipment...' : 'Search meal plans...'}
              aria-label="Search plans"
              className={`w-full min-h-11 pl-10 ${planSearch ? 'pr-11' : 'pr-4'} rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] font-body text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary outline-none`}
            />
            {planSearch && (
              <button
                type="button"
                onClick={() => setPlanSearch('')}
                aria-label="Clear search"
                className="absolute right-0.5 w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            {planCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setPlanCategoryFilter(cat)}
                className={`min-h-11 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 whitespace-nowrap transition-colors ${
                  planCategoryFilter === cat
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface border border-outline-variant/80 text-on-surface-variant hover:bg-surface-container-low'
                }`}
              >
                {cat === 'all' ? 'All' : cat}
              </button>
            ))}
          </div>

          {filteredSubPlans.length === 0 ? (
            (() => {
              const baseCount = isWorkouts ? workoutPlans.length : mealPlans.length;
              const isTrueEmpty = baseCount === 0;
              return (
                <CoachEmptyState
                  kind={isWorkouts ? 'workout' : 'meal-plan'}
                  title={
                    isTrueEmpty
                      ? isWorkouts
                        ? 'Build your workout library.'
                        : 'Design go-to meal plans.'
                      : `No matching ${isWorkouts ? 'workout' : 'meal'} plans.`
                  }
                  description={
                    isTrueEmpty
                      ? isWorkouts
                        ? 'Create weekly training splits with sets, reps, and video cues for your clients.'
                        : 'Set daily calorie targets and repeatable meal options clients can pick in one tap.'
                      : 'Try clearing your search or category filter, or start a fresh plan.'
                  }
                  primaryActionLabel={isWorkouts ? 'Create Workout Plan' : 'Create Meal Plan'}
                  onPrimaryAction={() => onCreatePlan(isWorkouts ? 'workout' : 'meal')}
                  secondaryActionLabel={!isTrueEmpty ? 'Clear filters' : undefined}
                  onSecondaryAction={
                    !isTrueEmpty
                      ? () => {
                          setPlanSearch('');
                          setPlanCategoryFilter('all');
                        }
                      : undefined
                  }
                />
              );
            })()
          ) : (
            <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2">
              {filteredSubPlans.map((plan) =>
                renderPlanCard(plan, isWorkouts ? 'workout' : 'meal')
              )}
            </div>
          )}
        </main>
      </div>
    );
  }

  if (subView === 'coach-recipes') {
    return (
      <div className="flex-1 flex flex-col overflow-x-clip">
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-2.5 flex items-center justify-between gap-2 border-b border-outline-variant/70">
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

        <main
          className={`flex-1 px-4 sm:px-5 lg:px-8 pt-4 flex flex-col gap-3 ${
            filteredRecipes.length === 0
              ? 'pb-0'
              : 'pb-[max(1.75rem,env(safe-area-inset-bottom))]'
          }`}
        >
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
              className={`w-full min-h-11 pl-10 ${recipeSearch ? 'pr-11' : 'pr-4'} rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] font-body text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary outline-none`}
            />
            {recipeSearch && (
              <button
                type="button"
                onClick={() => setRecipeSearch('')}
                aria-label="Clear recipe search"
                className="absolute right-0.5 w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
            role="tablist"
            aria-label="Recipe category filter"
          >
            {(
              [
                { id: 'all', label: `All (${recipeCounts.all})` },
                { id: 'breakfast', label: `Breakfast (${recipeCounts.breakfast})` },
                { id: 'lunch', label: `Lunch (${recipeCounts.lunch})` },
                { id: 'dinner', label: `Dinner (${recipeCounts.dinner})` },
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
                  className={`min-h-11 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 whitespace-nowrap transition-colors ${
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

          {filteredRecipes.length === 0 ? (
            <CoachEmptyState
              kind="recipe"
              title={
                recipes.length === 0
                  ? 'Save your signature recipes.'
                  : 'No matching recipes.'
              }
              description={
                recipes.length === 0
                  ? 'Add ingredients, macros, prep steps, and video guides to drop into any meal plan.'
                  : 'Try switching categories or clearing your search to view saved recipes.'
              }
              primaryActionLabel="Create Recipe"
              onPrimaryAction={onCreateRecipe}
              secondaryActionLabel={recipes.length > 0 ? 'Clear filters' : undefined}
              onSecondaryAction={
                recipes.length > 0
                  ? () => {
                      setRecipeSearch('');
                      setRecipeFilter('all');
                    }
                  : undefined
              }
            />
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
                    <RecipeListThumb recipe={recipe} />

                    <div className="flex flex-col min-w-0 flex-1">
                      <span className="font-title text-[15px] font-semibold text-on-surface leading-tight truncate">
                        {recipe.name}
                      </span>
                      <span className="font-label text-xs text-on-surface-variant tabular-nums truncate mt-0.5">
                        {recipe.kcal} kcal · {recipe.prepMinutes} min ·{' '}
                        {CATEGORY_LABEL[normalizeCoachRecipeCategory(recipe.category, `${recipe.name} ${recipe.coachNote}`)]}
                        {recipe.youtubeUrl ? ' · Video' : ''}
                      </span>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-label font-medium text-on-surface-variant tabular-nums mt-1.5">
                        <span className="text-macro-protein-text font-semibold">{recipe.protein}g P</span>
                        <span className="text-macro-carbs-text font-semibold">{recipe.carbs}g C</span>
                        <span className="text-macro-fat-text font-semibold">{recipe.fat}g F</span>
                        {recipe.publishedToPublic && recipe.publishedToClients !== false ? (
                          <span className="text-brand-green font-semibold">· Clients &amp; Public</span>
                        ) : recipe.publishedToPublic ? (
                          <span className="text-brand-green font-semibold">· Public</span>
                        ) : recipe.publishedToClients !== false ? (
                          <span className="text-on-surface-variant font-medium">· Clients</span>
                        ) : (
                          <span className="text-on-surface-variant/75">· Draft</span>
                        )}
                        {recipe.youtubeUrl && (
                          <span className="inline-flex items-center gap-0.5 text-brand-coral font-semibold">
                            <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                            <span>YouTube</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </main>
      </div>
    );
  }

  // =====================================================================
  // MAIN HUB: 3 CATEGORY BENTO CARDS + TEMPLATES LIST
  // =====================================================================
  return (
    <main
      className={`flex-1 px-4 sm:px-5 lg:px-8 pt-4 flex flex-col gap-4 ${
        activeCombinedPlans.length === 0
          ? 'pb-0'
          : 'pb-[calc(6.75rem+env(safe-area-inset-bottom))] lg:pb-10'
      }`}
    >
      {/* 3-Column Library Categories */}
      <section aria-label="Plan categories" className="grid grid-cols-3 gap-2 sm:gap-2.5">
        <button
          type="button"
          onClick={() => onChangeSubView('workout-plans')}
          className="text-left rounded-[22px] sm:rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_4px_rgba(20,22,25,0.05)] p-2.5 sm:p-3.5 flex flex-col justify-between gap-2.5 sm:gap-3 hover:bg-surface-container-low/60 active:scale-[0.98] transition-all min-w-0"
        >
          <div className="flex items-center justify-between gap-1 w-full">
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-surface-container-low border border-outline-variant/70 flex items-center justify-center text-primary shrink-0">
              <Dumbbell className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-surface-container-low flex items-center justify-center font-mono text-[11px] sm:text-xs font-semibold text-on-surface-variant tabular-nums shrink-0">
              {workoutPlans.length}
            </span>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-title text-[12.5px] sm:text-[14px] font-semibold text-on-surface leading-tight truncate">
              Workouts
            </span>
            <span className="font-label text-[11px] text-on-surface-variant tabular-nums truncate mt-0.5">
              {workoutSplitCount} {workoutSplitCount === 1 ? 'split' : 'splits'}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onChangeSubView('meal-plans')}
          className="text-left rounded-[22px] sm:rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_4px_rgba(20,22,25,0.05)] p-2.5 sm:p-3.5 flex flex-col justify-between gap-2.5 sm:gap-3 hover:bg-surface-container-low/60 active:scale-[0.98] transition-all min-w-0"
        >
          <div className="flex items-center justify-between gap-1 w-full">
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-water-tint border border-brand-sky/40 flex items-center justify-center text-brand-blue-dark shrink-0">
              <Utensils className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-water-tint flex items-center justify-center font-mono text-[11px] sm:text-xs font-semibold text-brand-blue-dark tabular-nums shrink-0">
              {mealPlans.length}
            </span>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-title text-[12.5px] sm:text-[14px] font-semibold text-on-surface leading-tight truncate">
              Meal Plans
            </span>
            <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
              <span className="flex items-center gap-0.5 shrink-0" aria-hidden="true">
                <span className="w-1.5 h-1.5 rounded-full bg-brand-green" />
                <span className="w-1.5 h-1.5 rounded-full bg-brand-coral" />
                <span className="w-1.5 h-1.5 rounded-full bg-brand-sky" />
              </span>
              <span className="font-label text-[11px] text-on-surface-variant truncate">
                Macros
              </span>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onChangeSubView('coach-recipes')}
          className="text-left rounded-[22px] sm:rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_4px_rgba(20,22,25,0.05)] p-2.5 sm:p-3.5 flex flex-col justify-between gap-2.5 sm:gap-3 hover:bg-surface-container-low/60 active:scale-[0.98] transition-all min-w-0"
        >
          <div className="flex items-center justify-between gap-1 w-full">
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-brand-green/10 border border-brand-green/25 flex items-center justify-center text-brand-green shrink-0">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-brand-green/10 flex items-center justify-center font-mono text-[11px] sm:text-xs font-semibold text-brand-green tabular-nums shrink-0">
              {recipes.length}
            </span>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-title text-[12.5px] sm:text-[14px] font-semibold text-on-surface leading-tight truncate">
              Recipes
            </span>
            <span className="font-label text-[11px] text-on-surface-variant truncate mt-0.5">
              High-protein
            </span>
          </div>
        </button>
      </section>

      {/* Active plan */}
      <section aria-label="Active plan" className="flex-1 flex flex-col gap-2.5 pt-1">
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="flex items-baseline gap-2 min-w-0">
            <h2 className="font-title text-[15px] font-semibold text-on-surface truncate">
              Active plan
            </h2>
            <span className="font-label text-xs text-on-surface-variant tabular-nums shrink-0">
              {activeCombinedPlans.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onCreatePlan('program')}
            className="min-h-11 px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-secondary active:scale-95 transition-all whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>New Plan</span>
          </button>
        </div>

        {activeCombinedPlans.length === 0 ? (
          <CoachEmptyState
            kind="active-plan"
            title="Build your signature plans."
            description="Combine workouts and daily meal targets into one client-ready program."
            primaryActionLabel="Create New Plan"
            onPrimaryAction={() => onCreatePlan('program')}
          />
        ) : (
          <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2">
            {activeCombinedPlans.map((plan) => renderPlanCard(plan))}
          </div>
        )}
      </section>
    </main>
  );
}

function RecipeListThumb({ recipe }: { recipe: CoachRecipeItem }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [recipe.imageUrl]);

  if (recipe.imageUrl && !imgError) {
    return (
      <img
        src={recipe.imageUrl}
        alt={recipe.name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className="w-16 h-16 rounded-2xl object-cover border border-outline-variant/70 shrink-0"
      />
    );
  }

  return (
    <div
      className={`w-16 h-16 rounded-2xl border flex items-center justify-center shrink-0 ${
        RECIPE_TONE_BG[recipe.accentTone]
      }`}
    >
      {(() => {
        const cat = normalizeCoachRecipeCategory(
          recipe.category,
          `${recipe.name} ${recipe.coachNote}`
        );
        if (cat === 'breakfast') return <BreakfastIcon className="w-7 h-7 text-primary" />;
        if (cat === 'dinner') return <DinnerIcon className="w-7 h-7 text-primary" />;
        if (cat === 'snack') return <SnacksIcon className="w-7 h-7 text-primary" />;
        return <LunchIcon className="w-7 h-7 text-primary" />;
      })()}
    </div>
  );
}

