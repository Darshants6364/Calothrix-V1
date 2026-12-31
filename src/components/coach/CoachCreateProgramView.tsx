import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Dumbbell,
  Search,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { toISODate, useAndroidBackHandler } from '../../context/CalothrixContext';
import { formatMuscleBreakdown } from '../workout/exerciseCatalog';
import type { WorkoutPlanDay } from '../../types/calothrix';
import type {
  CoachClient,
  CoachPlanTemplate,
  CoachPrescribedMeal,
  CoachRecipeItem,
} from '../../types/coach';
import { resolvePrescribedMealWithRecipe } from '../../utils/recipeMedia';
import { CoachEmptyState } from './CoachEmptyState';

type BuilderScreen = 'overview' | 'pick-workout' | 'pick-meal' | 'edit-nutrition' | 'pick-clients';

interface CoachCreateProgramViewProps {
  existingPlans: CoachPlanTemplate[];
  clients: CoachClient[];
  recipes?: CoachRecipeItem[];
  onBack: () => void;
  onSaveProgram: (plan: CoachPlanTemplate, assignClientIds: string[]) => void;
  onCreateWorkoutPlan?: () => void;
  onCreateMealPlan?: () => void;
  onShowToast?: (msg: string) => void;
}

const PRESET_CATEGORIES = [
  'Fat Loss',
  'Muscle Gain',
  'Recomposition',
  'Athletic',
] as const;

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

function cloneScheduleWithPrefix(
  schedule: WorkoutPlanDay[],
  prefix: string
): WorkoutPlanDay[] {
  return schedule.map((day) => ({
    ...day,
    exercises: day.exercises.map((ex, idx) => ({
      ...ex,
      id: `${prefix}-d${day.dayIndex}-e${idx}-${Math.random().toString(36).slice(2, 5)}`,
    })),
  }));
}

function cloneMealsWithPrefix(
  meals: CoachPrescribedMeal[],
  prefix: string
): CoachPrescribedMeal[] {
  return meals.map((m, idx) => ({
    ...m,
    id: `${prefix}-m${idx}-${Math.random().toString(36).slice(2, 5)}`,
  }));
}

function makeBlankSchedule(): WorkoutPlanDay[] {
  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const shorts = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return Array.from({ length: 7 }, (_, dayIndex) => ({
    dayIndex,
    dayShort: shorts[dayIndex],
    dayName: names[dayIndex],
    isRest: true,
    focus: 'Rest & Recovery',
    durationMin: 0,
    exercises: [],
  }));
}

export function CoachCreateProgramView({
  existingPlans,
  clients,
  recipes = [],
  onBack,
  onSaveProgram,
  onCreateWorkoutPlan,
  onCreateMealPlan,
  onShowToast,
}: CoachCreateProgramViewProps) {
  const [screen, setScreen] = useState<BuilderScreen>('overview');

  useAndroidBackHandler(
    screen !== 'overview',
    () => {
      setScreen('overview');
      return true;
    },
    5
  );

  // Template identity
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('Fat Loss');
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [customCategoryText, setCustomCategoryText] = useState('');

  // Linked workout & meal plans
  const [selectedWorkoutPlanId, setSelectedWorkoutPlanId] = useState<string | null>(null);
  const [selectedMealPlanId, setSelectedMealPlanId] = useState<string | null>(null);

  // Nutrition targets
  const [nutritionCustomized, setNutritionCustomized] = useState(false);
  const [kcal, setKcal] = useState(2000);
  const [protein, setProtein] = useState(160);
  const [carbs, setCarbs] = useState(200);
  const [fat, setFat] = useState(62);
  const [fibre, setFibre] = useState(30);
  const [waterGoalMl, setWaterGoalMl] = useState(3000);
  const [dietaryNotes, setDietaryNotes] = useState(
    'Hit daily protein target across assigned meals and stay hydrated.'
  );

  // Assigned clients
  const [selectedClientIds, setSelectedClientIds] = useState<string[]>([]);

  // Sub-screen search states
  const [workoutSearch, setWorkoutSearch] = useState('');
  const [mealSearch, setMealSearch] = useState('');
  const [clientSearch, setClientSearch] = useState('');

  const workoutSourcePlans = useMemo(() => {
    const pureWorkouts = existingPlans.filter((p) => {
      const hasW = p.weeklySchedule.some((d) => !d.isRest && d.exercises.length > 0);
      const hasM = p.prescribedMeals.length > 0;
      return (p.id.startsWith('plan-w-') && !hasM) || (hasW && !hasM);
    });
    if (pureWorkouts.length > 0) return pureWorkouts;
    return existingPlans.filter((p) =>
      p.weeklySchedule.some((d) => !d.isRest && d.exercises.length > 0)
    );
  }, [existingPlans]);

  const mealSourcePlans = useMemo(() => {
    const pureMeals = existingPlans.filter((p) => {
      const hasW = p.weeklySchedule.some((d) => !d.isRest && d.exercises.length > 0);
      return p.id.startsWith('p-mp-') || (!hasW && p.prescribedMeals.length > 0);
    });
    if (pureMeals.length > 0) return pureMeals;
    return existingPlans.filter(
      (p) => p.prescribedMeals.length > 0 || p.id.startsWith('p-mp-')
    );
  }, [existingPlans]);

  const selectedWorkoutPlan = useMemo(
    () => workoutSourcePlans.find((p) => p.id === selectedWorkoutPlanId) ?? null,
    [workoutSourcePlans, selectedWorkoutPlanId]
  );

  const selectedMealPlan = useMemo(
    () => mealSourcePlans.find((p) => p.id === selectedMealPlanId) ?? null,
    [mealSourcePlans, selectedMealPlanId]
  );

  const selectedClientsList = useMemo(
    () => clients.filter((c) => selectedClientIds.includes(c.id)),
    [clients, selectedClientIds]
  );

  const macroPct = useMemo(() => {
    const total = Math.max(1, protein * 4 + carbs * 4 + fat * 9);
    const p = Math.round(((protein * 4) / total) * 100);
    const c = Math.round(((carbs * 4) / total) * 100);
    const f = Math.max(0, 100 - p - c);
    return { p, c, f };
  }, [protein, carbs, fat]);

  const resolvedCategory = isCustomCategory
    ? customCategoryText.trim() || 'Custom'
    : selectedCategory;

  const filteredWorkoutPlans = useMemo(() => {
    const q = workoutSearch.trim().toLowerCase();
    if (!q) return workoutSourcePlans;
    return workoutSourcePlans.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.split.toLowerCase().includes(q) ||
        p.equipment.toLowerCase().includes(q)
    );
  }, [workoutSourcePlans, workoutSearch]);

  const filteredMealPlans = useMemo(() => {
    const q = mealSearch.trim().toLowerCase();
    if (!q) return mealSourcePlans;
    return mealSourcePlans.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
    );
  }, [mealSourcePlans, mealSearch]);

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.goalLabel.toLowerCase().includes(q) ||
        c.planName.toLowerCase().includes(q)
    );
  }, [clients, clientSearch]);

  const handlePickWorkoutPlan = (plan: CoachPlanTemplate) => {
    setSelectedWorkoutPlanId((prev) => (prev === plan.id ? null : plan.id));
  };

  const handlePickMealPlan = (plan: CoachPlanTemplate) => {
    if (selectedMealPlanId === plan.id) {
      setSelectedMealPlanId(null);
      return;
    }
    setSelectedMealPlanId(plan.id);
    if (!nutritionCustomized) {
      setKcal(plan.kcal);
      setProtein(plan.protein);
      setCarbs(plan.carbs);
      setFat(plan.fat);
      setFibre(plan.fibre);
      setWaterGoalMl(plan.waterGoalMl);
      setDietaryNotes(plan.dietaryNotes);
    }
  };

  const handleToggleClient = (clientId: string) => {
    setSelectedClientIds((prev) =>
      prev.includes(clientId)
        ? prev.filter((id) => id !== clientId)
        : [...prev, clientId]
    );
  };

  const handleCreateTemplate = () => {
    const trimmedName = name.trim();
    if (!trimmedName) {
      setNameError(true);
      onShowToast?.('Enter a template name');
      return;
    }

    const planId = `p-prog-${Date.now()}`;
    const schedule = selectedWorkoutPlan
      ? cloneScheduleWithPrefix(selectedWorkoutPlan.weeklySchedule, planId)
      : makeBlankSchedule();
    const activeDays = schedule.filter((d) => !d.isRest && d.exercises.length > 0).length;
    const meals = selectedMealPlan
      ? cloneMealsWithPrefix(
          selectedMealPlan.prescribedMeals.map((m) =>
            resolvePrescribedMealWithRecipe(m, recipes)
          ),
          planId
        )
      : [];

    const newTemplate: CoachPlanTemplate = {
      id: planId,
      name: trimmedName,
      category: resolvedCategory,
      split:
        selectedWorkoutPlan?.split ||
        (activeDays > 0 ? `${activeDays}-Day Split` : 'Nutrition & Meals'),
      equipment: selectedWorkoutPlan?.equipment || 'Full gym',
      daysPerWeek: activeDays,
      kcal: Math.max(800, Number.isFinite(kcal) && kcal > 0 ? kcal : 2000),
      protein: Math.max(20, Number.isFinite(protein) && protein > 0 ? protein : 150),
      carbs: Math.max(10, Number.isFinite(carbs) && carbs > 0 ? carbs : 180),
      fat: Math.max(10, Number.isFinite(fat) && fat > 0 ? fat : 55),
      fibre: Math.max(0, Number.isFinite(fibre) ? fibre : 28),
      waterGoalMl: Math.max(500, Number.isFinite(waterGoalMl) && waterGoalMl > 0 ? waterGoalMl : 3000),
      dietaryNotes:
        dietaryNotes.trim() ||
        'Follow assigned meal picks and daily nutrition & training goals.',
      prescribedMeals: meals,
      weeklySchedule: schedule,
      assignedClientIds: [...selectedClientIds],
      createdAtISO: toISODate(new Date()),
    };

    onSaveProgram(newTemplate, selectedClientIds);
  };

  // =====================================================================
  // SUB-SCREEN 1: SELECT EXISTING WORKOUT PLAN
  // =====================================================================
  if (screen === 'pick-workout') {
    return (
      <BuilderShell
        title="Select Workout Plan"
        subtitle="Choose from your workout library"
        onBack={() => setScreen('overview')}
        flushBottom={filteredWorkoutPlans.length === 0}
        rightSlot={
          workoutSourcePlans.length > 0 ? (
            <button
              type="button"
              onClick={() => setScreen('overview')}
              className="min-h-[44px] px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all whitespace-nowrap shrink-0"
            >
              Done
            </button>
          ) : undefined
        }
      >
        <div className="flex-1 flex flex-col gap-3">
          {workoutSourcePlans.length > 3 && (
            <div className="relative flex items-center">
              <Search
                className="w-4 h-4 text-on-surface-variant absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={workoutSearch}
                onChange={(e) => setWorkoutSearch(e.target.value)}
                placeholder="Search workout plans..."
                aria-label="Search workout plans"
                className="w-full min-h-11 pl-10 pr-10 rounded-full bg-surface border border-outline-variant/80 text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary outline-none"
              />
              {workoutSearch && (
                <button
                  type="button"
                  onClick={() => setWorkoutSearch('')}
                  aria-label="Clear search"
                  className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant absolute right-0.5"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {filteredWorkoutPlans.length === 0 ? (
            <CoachEmptyState
              compact
              kind="workout"
              title="No workout plans ready."
              description={
                workoutSearch.trim()
                  ? 'No splits match your search. Clear it to browse all workout templates.'
                  : 'Please create a workout plan first so you can add it to this program.'
              }
              primaryActionLabel={
                workoutSearch.trim()
                  ? 'Clear search'
                  : onCreateWorkoutPlan
                  ? 'Create Workout Plan'
                  : undefined
              }
              onPrimaryAction={
                workoutSearch.trim()
                  ? () => setWorkoutSearch('')
                  : onCreateWorkoutPlan
              }
            />
          ) : (
            <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2">
              {filteredWorkoutPlans.map((wp) => {
                const isSelected = selectedWorkoutPlanId === wp.id;
                const activeDays = wp.weeklySchedule.filter(
                  (d) => !d.isRest && d.exercises.length > 0
                ).length;
                const totalLifts = wp.weeklySchedule.reduce(
                  (s, d) => s + (d.isRest ? 0 : d.exercises.length),
                  0
                );
                const muscles = formatMuscleBreakdown(
                  wp.weeklySchedule.flatMap((d) => (d.isRest ? [] : d.exercises))
                );

                return (
                  <button
                    key={wp.id}
                    type="button"
                    onClick={() => handlePickWorkoutPlan(wp)}
                    className={`w-full text-left rounded-3xl border p-4 flex flex-col gap-3 transition-all ${
                      isSelected
                        ? 'bg-surface border-primary ring-2 ring-primary/15 shadow-xs'
                        : 'bg-surface border-outline-variant/80 hover:bg-surface-container-low/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'bg-primary text-on-primary'
                              : 'bg-surface-container-low border border-outline-variant text-primary'
                          }`}
                        >
                          <Dumbbell className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div className="flex flex-col min-w-0">
                          <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                            {wp.name}
                          </span>
                          <span className="font-label text-xs text-on-surface-variant truncate tabular-nums">
                            {activeDays} days/wk · {totalLifts} lifts · {wp.equipment}
                          </span>
                        </div>
                      </div>

                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-primary text-on-primary'
                            : 'border border-outline-variant bg-surface-container-low'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                      </span>
                    </div>

                    <div className="grid grid-cols-7 gap-1">
                      {WEEKDAY_ORDER.map((dayIdx) => {
                        const d = wp.weeklySchedule.find((item) => item.dayIndex === dayIdx);
                        const isRest = !d || d.isRest || d.exercises.length === 0;
                        return (
                          <div
                            key={dayIdx}
                            className={`rounded-lg py-1 text-center font-label text-[10px] font-semibold ${
                              isRest
                                ? 'bg-surface-container-low text-on-surface-variant/75'
                                : 'bg-primary text-on-primary'
                            }`}
                          >
                            {d?.dayShort ?? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dayIdx]}
                          </div>
                        );
                      })}
                    </div>

                    {muscles && (
                      <span className="font-label text-[11px] text-on-surface-variant truncate">
                        {muscles}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {workoutSourcePlans.length > 0 && (
            <button
              type="button"
              onClick={() => setScreen('overview')}
              className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.99] transition-all mt-1"
            >
              Done
            </button>
          )}
        </div>
      </BuilderShell>
    );
  }

  // =====================================================================
  // SUB-SCREEN 2: SELECT EXISTING MEAL PLAN
  // =====================================================================
  if (screen === 'pick-meal') {
    return (
      <BuilderShell
        title="Select Meal Plan"
        subtitle="Choose from your meal plans"
        onBack={() => setScreen('overview')}
        flushBottom={filteredMealPlans.length === 0}
        rightSlot={
          mealSourcePlans.length > 0 ? (
            <button
              type="button"
              onClick={() => setScreen('overview')}
              className="min-h-[44px] px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all whitespace-nowrap shrink-0"
            >
              Done
            </button>
          ) : undefined
        }
      >
        <div className="flex-1 flex flex-col gap-3">
          {mealSourcePlans.length > 3 && (
            <div className="relative flex items-center">
              <Search
                className="w-4 h-4 text-on-surface-variant absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={mealSearch}
                onChange={(e) => setMealSearch(e.target.value)}
                placeholder="Search meal plans..."
                aria-label="Search meal plans"
                className="w-full min-h-11 pl-10 pr-10 rounded-full bg-surface border border-outline-variant/80 text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary outline-none"
              />
              {mealSearch && (
                <button
                  type="button"
                  onClick={() => setMealSearch('')}
                  aria-label="Clear search"
                  className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant absolute right-0.5"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {filteredMealPlans.length === 0 ? (
            <CoachEmptyState
              compact
              kind="meal-plan"
              title="No meal plans ready."
              description={
                mealSearch.trim()
                  ? 'No meal plans match your search. Clear it to view saved meal templates.'
                  : 'Please create a meal plan first so you can add it to this program.'
              }
              primaryActionLabel={
                mealSearch.trim()
                  ? 'Clear search'
                  : onCreateMealPlan
                  ? 'Create Meal Plan'
                  : undefined
              }
              onPrimaryAction={
                mealSearch.trim()
                  ? () => setMealSearch('')
                  : onCreateMealPlan
              }
            />
          ) : (
            <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2">
              {filteredMealPlans.map((mp) => {
                const isSelected = selectedMealPlanId === mp.id;
                const totalMacro = Math.max(1, mp.protein * 4 + mp.carbs * 4 + mp.fat * 9);
                const pPct = Math.round(((mp.protein * 4) / totalMacro) * 100);
                const cPct = Math.round(((mp.carbs * 4) / totalMacro) * 100);
                const fPct = Math.max(0, 100 - pPct - cPct);

                return (
                  <button
                    key={mp.id}
                    type="button"
                    onClick={() => handlePickMealPlan(mp)}
                    className={`w-full text-left rounded-3xl border p-4 flex flex-col gap-3 transition-all ${
                      isSelected
                        ? 'bg-surface border-primary ring-2 ring-primary/15 shadow-xs'
                        : 'bg-surface border-outline-variant/80 hover:bg-surface-container-low/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'bg-primary text-on-primary'
                              : 'bg-water-tint border border-brand-sky/35 text-brand-blue-dark'
                          }`}
                        >
                          <Utensils className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div className="flex flex-col min-w-0">
                          <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                            {mp.name}
                          </span>
                          <span className="font-label text-xs text-on-surface-variant truncate tabular-nums">
                            {mp.kcal.toLocaleString()} kcal · {mp.prescribedMeals.length} meal picks
                          </span>
                        </div>
                      </div>

                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-primary text-on-primary'
                            : 'border border-outline-variant bg-surface-container-low'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                      </span>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center gap-1 h-1.5 rounded-full overflow-hidden bg-surface-container-low">
                        <span className="h-full bg-macro-protein" style={{ width: `${pPct}%` }} />
                        <span className="h-full bg-macro-carbs" style={{ width: `${cPct}%` }} />
                        <span className="h-full bg-macro-fat" style={{ width: `${fPct}%` }} />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-label font-medium text-on-surface-variant tabular-nums">
                        <div className="flex items-center gap-2.5">
                          <span className="text-macro-protein-text font-semibold">{mp.protein}g P</span>
                          <span className="text-macro-carbs-text font-semibold">{mp.carbs}g C</span>
                          <span className="text-macro-fat-text font-semibold">{mp.fat}g F</span>
                        </div>
                        <span>{mp.category}</span>
                      </div>
                    </div>

                    {mp.prescribedMeals.length > 0 && (
                      <div className="flex items-center gap-1.5 pt-1 border-t border-outline-variant/60 overflow-hidden">
                        {mp.prescribedMeals.slice(0, 4).map((rawM) => {
                          const resolvedM = resolvePrescribedMealWithRecipe(rawM, recipes);
                          return resolvedM.imageUrl ? (
                            <img
                              key={resolvedM.id}
                              src={resolvedM.imageUrl}
                              alt={resolvedM.title}
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                              className="w-8 h-8 rounded-lg object-cover border border-outline-variant/70 shrink-0"
                            />
                          ) : null;
                        })}
                        <span className="font-body text-[11px] text-on-surface-variant truncate">
                          {mp.prescribedMeals.map((m) => m.title).join(', ')}
                        </span>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {mealSourcePlans.length > 0 && (
            <button
              type="button"
              onClick={() => setScreen('overview')}
              className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.99] transition-all mt-1"
            >
              Done
            </button>
          )}
        </div>
      </BuilderShell>
    );
  }

  // =====================================================================
  // SUB-SCREEN 3: DAILY NUTRITION TARGETS
  // =====================================================================
  if (screen === 'edit-nutrition') {
    return (
      <BuilderShell
        title="Nutrition Targets"
        subtitle={name.trim() || 'New Template'}
        onBack={() => setScreen('overview')}
      >
        <div className="flex flex-col gap-4">
          <div className="rounded-3xl bg-surface border border-outline-variant/80 p-4 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-surface-container-low border border-outline-variant flex items-center justify-center text-primary">
                  <Utensils className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="flex flex-col">
                  <h2 className="font-title text-base font-semibold text-on-surface">
                    Daily Macro Targets
                  </h2>
                  <span className="font-body text-xs text-on-surface-variant tabular-nums">
                    {macroPct.p}% P · {macroPct.c}% C · {macroPct.f}% F
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setKcal(protein * 4 + carbs * 4 + fat * 9);
                  setNutritionCustomized(true);
                }}
                className="min-h-[44px] px-3 rounded-full bg-surface-container-low border border-outline-variant font-label text-[11px] font-semibold text-on-surface hover:bg-surface-container whitespace-nowrap shrink-0"
              >
                Auto kcal
              </button>
            </div>

            <div className="w-full h-2.5 rounded-full bg-surface-container-high overflow-hidden flex">
              <div className="h-full bg-macro-protein" style={{ width: `${macroPct.p}%` }} />
              <div className="h-full bg-macro-carbs" style={{ width: `${macroPct.c}%` }} />
              <div className="h-full bg-macro-fat" style={{ width: `${macroPct.f}%` }} />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="flex flex-col gap-1 min-w-0">
                <label htmlFor="nt-kcal" className="font-label text-xs text-on-surface-variant">
                  Calories (kcal)
                </label>
                <input
                  id="nt-kcal"
                  type="number"
                  inputMode="numeric"
                  value={kcal}
                  onChange={(e) => {
                    setKcal(Math.max(0, Number(e.target.value) || 0));
                    setNutritionCustomized(true);
                  }}
                  className="w-full min-w-0 min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums outline-none focus:bg-surface focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <label htmlFor="nt-pro" className="font-label text-xs text-on-surface-variant">
                  Protein (g)
                </label>
                <input
                  id="nt-pro"
                  type="number"
                  inputMode="numeric"
                  value={protein}
                  onChange={(e) => {
                    setProtein(Math.max(0, Number(e.target.value) || 0));
                    setNutritionCustomized(true);
                  }}
                  className="w-full min-w-0 min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums outline-none focus:bg-surface focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <label htmlFor="nt-carbs" className="font-label text-xs text-on-surface-variant">
                  Carbs (g)
                </label>
                <input
                  id="nt-carbs"
                  type="number"
                  inputMode="numeric"
                  value={carbs}
                  onChange={(e) => {
                    setCarbs(Math.max(0, Number(e.target.value) || 0));
                    setNutritionCustomized(true);
                  }}
                  className="w-full min-w-0 min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums outline-none focus:bg-surface focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <label htmlFor="nt-fat" className="font-label text-xs text-on-surface-variant">
                  Fat (g)
                </label>
                <input
                  id="nt-fat"
                  type="number"
                  inputMode="numeric"
                  value={fat}
                  onChange={(e) => {
                    setFat(Math.max(0, Number(e.target.value) || 0));
                    setNutritionCustomized(true);
                  }}
                  className="w-full min-w-0 min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums outline-none focus:bg-surface focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <label htmlFor="nt-fibre" className="font-label text-xs text-on-surface-variant">
                  Fibre (g)
                </label>
                <input
                  id="nt-fibre"
                  type="number"
                  inputMode="numeric"
                  value={fibre}
                  onChange={(e) => {
                    setFibre(Math.max(0, Number(e.target.value) || 0));
                    setNutritionCustomized(true);
                  }}
                  className="w-full min-w-0 min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums outline-none focus:bg-surface focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <label htmlFor="nt-water" className="font-label text-xs text-on-surface-variant">
                  Water (ml)
                </label>
                <input
                  id="nt-water"
                  type="number"
                  inputMode="numeric"
                  value={waterGoalMl}
                  onChange={(e) => {
                    setWaterGoalMl(Math.max(0, Number(e.target.value) || 0));
                    setNutritionCustomized(true);
                  }}
                  className="w-full min-w-0 min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums outline-none focus:bg-surface focus:border-primary"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="nt-notes" className="font-label text-xs text-on-surface-variant">
                Coach Guidance &amp; Timing Notes
              </label>
              <textarea
                id="nt-notes"
                rows={3}
                value={dietaryNotes}
                onChange={(e) => {
                  setDietaryNotes(e.target.value);
                  setNutritionCustomized(true);
                }}
                className="px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary resize-none"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setNutritionCustomized(true);
              setScreen('overview');
            }}
            className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.99] transition-all"
          >
            Done
          </button>
        </div>
      </BuilderShell>
    );
  }

  // =====================================================================
  // SUB-SCREEN 4: ASSIGN CLIENTS
  // =====================================================================
  if (screen === 'pick-clients') {
    return (
      <BuilderShell
        title="Assign Clients"
        subtitle={`${selectedClientIds.length} selected`}
        onBack={() => setScreen('overview')}
        flushBottom={filteredClients.length === 0}
        rightSlot={
          clients.length > 0 ? (
            <button
              type="button"
              onClick={() => setScreen('overview')}
              className="min-h-[44px] px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all whitespace-nowrap shrink-0"
            >
              Done
            </button>
          ) : undefined
        }
      >
        <div className="flex-1 flex flex-col gap-3">
          {clients.length > 4 && (
            <div className="relative flex items-center">
              <Search
                className="w-4 h-4 text-on-surface-variant absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                placeholder="Search clients..."
                aria-label="Search clients"
                className="w-full min-h-11 pl-10 pr-10 rounded-full bg-surface border border-outline-variant/80 text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary outline-none"
              />
              {clientSearch && (
                <button
                  type="button"
                  onClick={() => setClientSearch('')}
                  aria-label="Clear client search"
                  className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant absolute right-0.5"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {filteredClients.length === 0 ? (
            <CoachEmptyState
              compact
              kind="clients"
              title={clients.length === 0 ? 'No clients yet.' : 'No matching clients.'}
              description={
                clients.length === 0
                  ? 'Invite your first client from the Clients tab or create this template first.'
                  : 'Try another search term to find your client.'
              }
              primaryActionLabel={clientSearch.trim() ? 'Clear search' : undefined}
              onPrimaryAction={clientSearch.trim() ? () => setClientSearch('') : undefined}
            />
          ) : (
            <div className="flex flex-col gap-2">
              {filteredClients.map((client) => {
                const checked = selectedClientIds.includes(client.id);
                return (
                  <button
                    key={client.id}
                    type="button"
                    onClick={() => handleToggleClient(client.id)}
                    className={`rounded-3xl border px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-all ${
                      checked
                        ? 'bg-surface border-primary ring-2 ring-primary/15'
                        : 'bg-surface border-outline-variant/80 hover:bg-surface-container-low/50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center font-title text-xs font-semibold text-primary shrink-0">
                        {client.initials}
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-sm font-semibold text-on-surface truncate">
                          {client.name}
                        </span>
                        <span className="font-body text-xs text-on-surface-variant truncate tabular-nums">
                          {client.kcalTarget} kcal · {client.planName}
                        </span>
                      </div>
                    </div>
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                        checked
                          ? 'bg-primary text-on-primary'
                          : 'border border-outline-variant bg-surface-container-low'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {clients.length > 0 && (
            <button
              type="button"
              onClick={() => setScreen('overview')}
              className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.99] transition-all mt-1"
            >
              Done
            </button>
          )}
        </div>
      </BuilderShell>
    );
  }

  // =====================================================================
  // MAIN OVERVIEW SCREEN (CLEAN 4-CARD ARCHITECTURE)
  // =====================================================================
  const workoutActiveDays = selectedWorkoutPlan
    ? selectedWorkoutPlan.weeklySchedule.filter((d) => !d.isRest && d.exercises.length > 0).length
    : 0;
  const workoutTotalLifts = selectedWorkoutPlan
    ? selectedWorkoutPlan.weeklySchedule.reduce(
        (s, d) => s + (d.isRest ? 0 : d.exercises.length),
        0
      )
    : 0;

  return (
    <BuilderShell
      title="New Template"
      subtitle="Combine workout, meal plan & targets"
      onBack={onBack}
    >
      <div className="flex flex-col gap-3.5">
        {/* Card 1: Template Name & Category */}
        <section className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="tpl-name" className="font-label text-xs font-semibold text-on-surface-variant">
              Template Name
            </label>
            <input
              id="tpl-name"
              type="text"
              placeholder="e.g. Lean Recomp Protocol"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (nameError) setNameError(false);
              }}
              className={`min-h-11 px-3.5 rounded-xl bg-surface-container-low border text-base sm:text-sm text-on-surface outline-none focus:bg-surface ${
                nameError
                  ? 'border-brand-coral focus:border-brand-coral'
                  : 'border-outline-variant focus:border-primary'
              }`}
            />
            {nameError && (
              <span role="alert" className="font-label text-xs text-brand-coral">
                Please enter a template name.
              </span>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="font-label text-xs font-semibold text-on-surface-variant">
              Category
            </span>
            <div className="flex items-center gap-1.5 flex-wrap">
              {PRESET_CATEGORIES.map((cat) => {
                const active = !isCustomCategory && selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setIsCustomCategory(false);
                      setSelectedCategory(cat);
                    }}
                    className={`min-h-[44px] px-3 py-1.5 rounded-full font-label text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low border border-outline-variant/80 text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setIsCustomCategory(true)}
                className={`min-h-[44px] px-3 py-1.5 rounded-full font-label text-xs font-semibold transition-colors ${
                  isCustomCategory
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-low border border-outline-variant/80 text-on-surface-variant hover:text-on-surface'
                }`}
              >
                + Custom
              </button>
            </div>

            {isCustomCategory && (
              <input
                type="text"
                placeholder="Type your category (e.g. Contest Prep)"
                aria-label="Custom category name"
                value={customCategoryText}
                onChange={(e) => setCustomCategoryText(e.target.value)}
                className="min-h-[44px] px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary mt-0.5"
              />
            )}
          </div>
        </section>

        {/* Card 2: Workout Plan Box */}
        <button
          type="button"
          onClick={() => {
            setWorkoutSearch('');
            setScreen('pick-workout');
          }}
          className="w-full rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 text-left flex flex-col gap-3 hover:bg-surface-container-low/50 active:scale-[0.995] transition-all"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-brand-coral/15 border border-brand-coral/35 flex items-center justify-center text-brand-coral shrink-0">
                <Dumbbell className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-title text-[16px] font-semibold text-on-surface truncate">
                  {selectedWorkoutPlan ? selectedWorkoutPlan.name : 'Workout Split'}
                </span>
                <span className="font-body text-xs text-on-surface-variant truncate tabular-nums">
                  {selectedWorkoutPlan
                    ? `${workoutActiveDays} training days · ${workoutTotalLifts} exercises · ${selectedWorkoutPlan.equipment}`
                    : 'Tap to choose an existing workout plan'}
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
          </div>

          {selectedWorkoutPlan && (
            <div className="grid grid-cols-7 gap-1 pt-0.5 min-w-0">
              {WEEKDAY_ORDER.map((dayIdx) => {
                const dayObj = selectedWorkoutPlan.weeklySchedule.find((d) => d.dayIndex === dayIdx);
                const isRest = !dayObj || dayObj.isRest || dayObj.exercises.length === 0;
                return (
                  <div
                    key={dayIdx}
                    className={`min-w-0 rounded-xl py-1.5 px-0.5 text-center overflow-hidden ${
                      isRest
                        ? 'bg-surface-container-low text-on-surface-variant'
                        : 'bg-primary text-on-primary'
                    }`}
                  >
                    <div className="font-label text-[10px] font-semibold truncate">
                      {dayObj?.dayShort ?? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dayIdx]}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </button>

        {/* Card 3: Meal Plan Box */}
        <button
          type="button"
          onClick={() => {
            setMealSearch('');
            setScreen('pick-meal');
          }}
          className="w-full rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 text-left flex items-center justify-between gap-3 hover:bg-surface-container-low/50 active:scale-[0.995] transition-all"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-water-tint border border-brand-sky/45 flex items-center justify-center text-brand-blue shrink-0">
              <Utensils className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-[16px] font-semibold text-on-surface truncate">
                {selectedMealPlan ? selectedMealPlan.name : 'Meal Plan'}
              </span>
              <span className="font-body text-xs text-on-surface-variant truncate tabular-nums">
                {selectedMealPlan
                  ? `${selectedMealPlan.prescribedMeals.length} meal picks · ${selectedMealPlan.kcal.toLocaleString()} kcal baseline`
                  : 'Tap to choose an existing meal plan'}
              </span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
        </button>

        {/* Card 4: Daily Nutrition Targets Box */}
        <button
          type="button"
          onClick={() => setScreen('edit-nutrition')}
          className="w-full rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 text-left flex flex-col gap-3 hover:bg-surface-container-low/50 active:scale-[0.995] transition-all"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-col">
              <span className="font-title text-[16px] font-semibold text-on-surface">
                Daily Nutrition Targets
              </span>
              <span className="font-body text-xs text-on-surface-variant tabular-nums">
                {kcal.toLocaleString()} kcal · {(waterGoalMl / 1000).toFixed(1)} L water · {fibre}g fibre
              </span>
            </div>
            <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
          </div>

          <div className="w-full h-2 rounded-full bg-surface-container-high overflow-hidden flex">
            <div className="h-full bg-macro-protein" style={{ width: `${macroPct.p}%` }} />
            <div className="h-full bg-macro-carbs" style={{ width: `${macroPct.c}%` }} />
            <div className="h-full bg-macro-fat" style={{ width: `${macroPct.f}%` }} />
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:gap-2 tabular-nums">
            <div className="min-w-0 rounded-2xl bg-surface-container-low py-2 px-2 sm:px-3 flex flex-col">
              <span className="font-mono text-sm font-semibold text-on-surface">{protein}g</span>
              <span className="font-label text-[10.5px] sm:text-[11px] text-macro-protein-text font-medium truncate">
                Protein ({macroPct.p}%)
              </span>
            </div>
            <div className="min-w-0 rounded-2xl bg-surface-container-low py-2 px-2 sm:px-3 flex flex-col">
              <span className="font-mono text-sm font-semibold text-on-surface">{carbs}g</span>
              <span className="font-label text-[10.5px] sm:text-[11px] text-macro-carbs-text font-medium truncate">
                Carbs ({macroPct.c}%)
              </span>
            </div>
            <div className="min-w-0 rounded-2xl bg-surface-container-low py-2 px-2 sm:px-3 flex flex-col">
              <span className="font-mono text-sm font-semibold text-on-surface">{fat}g</span>
              <span className="font-label text-[10.5px] sm:text-[11px] text-macro-fat-text font-medium truncate">
                Fat ({macroPct.f}%)
              </span>
            </div>
          </div>
        </button>

        {/* Card 5: Assign Clients Box */}
        <button
          type="button"
          onClick={() => {
            setClientSearch('');
            setScreen('pick-clients');
          }}
          className="w-full rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 text-left flex items-center justify-between gap-3 hover:bg-surface-container-low/50 active:scale-[0.995] transition-all"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#F0F1F4] border border-outline-variant/80 flex items-center justify-center text-primary shrink-0">
              <Users className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-[16px] font-semibold text-on-surface">
                Assigned Clients ({selectedClientsList.length})
              </span>
              <span className="font-body text-xs text-on-surface-variant truncate">
                {selectedClientsList.length > 0
                  ? selectedClientsList.map((c) => c.name.split(' ')[0]).join(', ')
                  : 'Optional · Tap to assign clients'}
              </span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
        </button>

        {/* Primary CTA */}
        <button
          type="button"
          onClick={handleCreateTemplate}
          className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.99] transition-all shadow-sm mt-1"
        >
          Create Template
        </button>
      </div>
    </BuilderShell>
  );
}

function BuilderShell({
  title,
  subtitle,
  onBack,
  rightSlot,
  flushBottom = false,
  children,
}: {
  title: string;
  subtitle: string;
  onBack: () => void;
  rightSlot?: React.ReactNode;
  flushBottom?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-[100dvh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col overflow-x-clip">
      <div className="w-full max-w-md lg:max-w-5xl mx-auto flex-1 flex flex-col">
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 border-b border-outline-variant/70 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant/80 text-on-surface shadow-[0_1px_3px_rgba(20,22,25,0.04)] hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex flex-col min-w-0">
              <h1 className="font-headline text-lg sm:text-xl font-bold text-on-surface truncate leading-tight">
                {title}
              </h1>
              <p className="font-body text-xs text-on-surface-variant truncate">{subtitle}</p>
            </div>
          </div>

          {rightSlot}
        </header>

        <main
          className={`flex-1 px-4 sm:px-5 lg:px-8 pt-4 flex flex-col gap-4 ${
            flushBottom ? 'pb-0' : 'pb-[max(1.75rem,env(safe-area-inset-bottom))]'
          }`}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
