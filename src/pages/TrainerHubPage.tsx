import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Clock,
  Dumbbell,
  ExternalLink,
  Moon,
  Play,
  Plus,
  Sparkles,
  UserMinus,
  Utensils,
} from 'lucide-react';
import { ConnectTrainerView } from '../components/food-library/ConnectTrainerView';
import { FoodDetailView, type FoodDetailItem } from '../components/food-library/FoodDetailView';
import { ExerciseGuideView } from '../components/workout/ExerciseGuideView';
import { parseSetsCount } from '../components/workout/exerciseCatalog';
import { useCalothrix } from '../context/CalothrixContext';
import { resolveExerciseGuide } from '../data/exerciseGuideData';
import type { MealSlot, TrainerRecipe, WorkoutPlanExercise } from '../types/calothrix';
import { normalizeExternalHttpUrl } from '../utils/recipeMedia';

type TrainerHubTab = 'workouts' | 'recipes';

const SLOT_OPTIONS: Array<{ slot: MealSlot; label: string }> = [
  { slot: 'breakfast', label: 'Breakfast' },
  { slot: 'lunch', label: 'Lunch' },
  { slot: 'snack', label: 'Snacks' },
  { slot: 'dinner', label: 'Dinner' },
];

function inferRecipeSlot(recipe: TrainerRecipe): MealSlot {
  if (recipe.slot) return recipe.slot;
  const tagLower = recipe.tag.toLowerCase();
  if (tagLower.includes('breakfast')) return 'breakfast';
  if (tagLower.includes('lunch')) return 'lunch';
  if (tagLower.includes('dinner')) return 'dinner';
  if (tagLower.includes('snack')) return 'snack';
  return 'lunch';
}

function getSlotLabel(slot: MealSlot): string {
  if (slot === 'snack') return 'Snacks';
  return slot.charAt(0).toUpperCase() + slot.slice(1);
}

export function TrainerHubPage() {
  const {
    todayDate,
    navigateTo,
    trainerConnected,
    trainerProfile,
    trainerRecipes,
    trainerWorkoutPlan,
    trainerWorkoutNote,
    connectTrainer,
    disconnectTrainer,
    workoutPlan,
    saveWorkoutPlan,
    setWorkoutSubView,
    logMeal,
    userProfile,
    showToast,
  } = useCalothrix();

  const [activeTab, setActiveTab] = useState<TrainerHubTab>('workouts');

  // Pick today's index if it's a training day, otherwise first scheduled training day
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(() => {
    const todayIdx = todayDate.getDay();
    const todayEntry = trainerWorkoutPlan.days.find((d) => d.dayIndex === todayIdx);
    if (todayEntry && !todayEntry.isRest && todayEntry.exercises.length > 0) {
      return todayIdx;
    }
    const firstActive = trainerWorkoutPlan.days.find(
      (d) => !d.isRest && d.exercises.length > 0
    );
    return firstActive ? firstActive.dayIndex : todayIdx;
  });

  // Sub-views inside Trainer Hub
  const [activeExerciseGuide, setActiveExerciseGuide] = useState<{
    exercise: WorkoutPlanExercise;
    dayFocus: string;
    dayExercises: WorkoutPlanExercise[];
  } | null>(null);
  const [detailFood, setDetailFood] = useState<{
    item: FoodDetailItem;
    slot: MealSlot;
  } | null>(null);

  // Recipes filter & quick-log feedback
  const [slotFilter, setSlotFilter] = useState<'all' | MealSlot>('all');
  const [justLoggedId, setJustLoggedId] = useState<string | null>(null);
  const justLoggedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (justLoggedTimerRef.current) {
        window.clearTimeout(justLoggedTimerRef.current);
      }
    };
  }, []);

  const scheduledDays = useMemo(
    () =>
      trainerWorkoutPlan.days.filter(
        (d) => !d.isRest && d.exercises.length > 0
      ),
    [trainerWorkoutPlan.days]
  );

  const selectedPlanDay = useMemo(
    () =>
      trainerWorkoutPlan.days.find((d) => d.dayIndex === selectedDayIdx) ??
      trainerWorkoutPlan.days[0],
    [trainerWorkoutPlan.days, selectedDayIdx]
  );

  const selectedDaySets = useMemo(() => {
    if (!selectedPlanDay || selectedPlanDay.isRest) return 0;
    return selectedPlanDay.exercises.reduce(
      (sum, ex) => sum + parseSetsCount(ex.setsReps),
      0
    );
  }, [selectedPlanDay]);

  const selectedDayMuscles = useMemo(() => {
    if (!selectedPlanDay || selectedPlanDay.isRest) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    for (const ex of selectedPlanDay.exercises) {
      if (ex.muscleGroup && !seen.has(ex.muscleGroup)) {
        seen.add(ex.muscleGroup);
        list.push(ex.muscleGroup);
      }
    }
    return list;
  }, [selectedPlanDay]);

  const isPlanApplied = useMemo(() => {
    if (!workoutPlan) return false;
    return (
      workoutPlan.id === trainerWorkoutPlan.id &&
      workoutPlan.updatedAtISO === trainerWorkoutPlan.updatedAtISO
    );
  }, [workoutPlan, trainerWorkoutPlan]);

  const filteredRecipes = useMemo(() => {
    if (slotFilter === 'all') return trainerRecipes;
    return trainerRecipes.filter((r) => inferRecipeSlot(r) === slotFilter);
  }, [trainerRecipes, slotFilter]);

  const handleApplyWorkoutPlan = () => {
    saveWorkoutPlan({
      ...trainerWorkoutPlan,
      updatedAtISO: trainerWorkoutPlan.updatedAtISO,
    });
  };

  const handleOpenInWorkout = () => {
    if (!isPlanApplied) {
      saveWorkoutPlan(trainerWorkoutPlan, { silent: true });
    }
    setWorkoutSubView('setup');
    navigateTo('workout');
  };

  const handleQuickLogRecipe = (recipe: TrainerRecipe) => {
    const slot = inferRecipeSlot(recipe);
    logMeal({
      slot,
      title: getSlotLabel(slot),
      itemsSummary: recipe.name,
      kcal: recipe.kcal,
      protein: recipe.protein,
      carbs: recipe.carbs,
      fat: recipe.fat,
      fibre: recipe.fibre,
    });
    setJustLoggedId(recipe.id);
    if (justLoggedTimerRef.current) {
      window.clearTimeout(justLoggedTimerRef.current);
    }
    justLoggedTimerRef.current = window.setTimeout(() => {
      setJustLoggedId(null);
    }, 1200);
  };

  if (!trainerConnected) {
    return (
      <div className="min-h-screen bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
        <div className="min-h-screen lg:min-h-[calc(100vh-3rem)] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative lg:my-6 lg:rounded-3xl lg:border lg:border-outline-variant lg:shadow-sm lg:overflow-hidden bg-surface-page">
          <ConnectTrainerView
            onBack={() => navigateTo('today')}
            onSkip={() => navigateTo('today')}
            onConnect={(code) => {
              connectTrainer(code);
            }}
          />
        </div>
      </div>
    );
  }

  if (activeExerciseGuide) {
    return (
      <div className="min-h-screen bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
        <div className="min-h-screen lg:min-h-[calc(100vh-3rem)] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative lg:my-6 lg:rounded-3xl lg:border lg:border-outline-variant lg:shadow-sm lg:overflow-hidden bg-surface">
          <ExerciseGuideView
            initialExerciseName={activeExerciseGuide.exercise.name}
            setsRepsOverride={activeExerciseGuide.exercise.setsReps}
            muscleGroupOverride={activeExerciseGuide.exercise.muscleGroup}
            dayExercises={activeExerciseGuide.dayExercises.map((ex) => ({
              name: ex.name,
              setsReps: ex.setsReps,
              muscleGroup: ex.muscleGroup,
            }))}
            contextLabel={`${trainerProfile.name} · ${activeExerciseGuide.dayFocus}`}
            onBack={() => setActiveExerciseGuide(null)}
            onShowToast={showToast}
          />
        </div>
      </div>
    );
  }

  if (detailFood) {
    return (
      <div className="min-h-screen bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
        <div className="min-h-screen lg:min-h-[calc(100vh-3rem)] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative lg:my-6 lg:rounded-3xl lg:border lg:border-outline-variant lg:shadow-sm lg:overflow-hidden bg-surface-page">
          <FoodDetailView
            food={detailFood.item}
            initialSlot={detailFood.slot}
            targetMealName={getSlotLabel(detailFood.slot)}
            onBack={() => setDetailFood(null)}
            onLogFoods={(targetSlot, items) => {
              const summary = items.map((i) => `${i.name} (${i.serving})`).join(' + ');
              const totals = items.reduce(
                (acc, item) => ({
                  kcal: acc.kcal + item.kcal,
                  protein: acc.protein + item.protein,
                  carbs: acc.carbs + item.carbs,
                  fat: acc.fat + item.fat,
                  fibre: acc.fibre + item.fibre,
                }),
                { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }
              );
              logMeal({
                slot: targetSlot,
                title: getSlotLabel(targetSlot),
                itemsSummary: summary,
                ...totals,
              });
              setDetailFood(null);
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
      <div className="min-h-screen w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative">
        {/* Sticky Header */}
        <header className="sticky top-0 z-20 bg-surface/95 lg:bg-surface-container-low/95 backdrop-blur-md px-5 lg:px-8 pt-4 pb-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => navigateTo('today')}
              aria-label="Back to Today"
              className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex flex-col min-w-0">
              <h1 className="font-headline text-[22px] leading-[28px] tracking-[-0.2px] font-bold text-on-surface truncate">
                Your Trainer
              </h1>
              <span className="font-label text-xs text-on-surface-variant truncate">
                Suggested workouts &amp; recipes
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 px-5 lg:px-8 pt-1 pb-12 flex flex-col gap-4">
          {/* Coach Identity & Overview Card */}
          <section
            aria-label="Connected trainer"
            className="rounded-[22px] bg-surface border border-outline-variant p-4 shadow-[0_1px_3px_rgba(20,22,25,0.04)] flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-11 h-11 rounded-2xl bg-primary text-on-primary flex items-center justify-center shrink-0 font-label text-sm font-bold">
                  {trainerProfile.initials}
                </span>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <h2 className="font-title text-[16px] font-semibold text-on-surface truncate">
                      {trainerProfile.name}
                    </h2>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brand-green-soft text-brand-green font-label text-[11px] font-semibold shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-brand-green" aria-hidden="true" />
                      Synced
                    </span>
                  </div>
                  <span className="font-body text-xs text-on-surface-variant truncate mt-0.5">
                    {trainerProfile.program} program · {scheduledDays.length} workout days ·{' '}
                    {trainerRecipes.length} recipes
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  disconnectTrainer();
                  navigateTo('today');
                }}
                aria-label="Disconnect trainer"
                title="Disconnect trainer"
                className="w-9 h-9 rounded-full border border-outline-variant bg-surface-container-low/70 flex items-center justify-center text-on-surface-variant hover:text-error hover:border-error/40 active:scale-95 transition-colors shrink-0"
              >
                <UserMinus className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Segmented Tab Switcher: Workouts vs Recipes */}
            <div
              role="tablist"
              aria-label="Trainer suggestions"
              className="grid grid-cols-2 gap-1 p-1 rounded-full bg-surface-container-low border border-outline-variant"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'workouts'}
                onClick={() => setActiveTab('workouts')}
                className={`min-h-[40px] px-3 rounded-full font-label text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  activeTab === 'workouts'
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <Dumbbell className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Workouts</span>
                <span
                  className={`font-mono text-[11px] px-1.5 py-0.5 rounded-full ${
                    activeTab === 'workouts'
                      ? 'bg-white/15 text-on-primary'
                      : 'bg-surface border border-outline-variant text-on-surface-variant'
                  }`}
                >
                  {scheduledDays.length}
                </span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'recipes'}
                onClick={() => setActiveTab('recipes')}
                className={`min-h-[40px] px-3 rounded-full font-label text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 transition-all ${
                  activeTab === 'recipes'
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <Utensils className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Recipes</span>
                <span
                  className={`font-mono text-[11px] px-1.5 py-0.5 rounded-full ${
                    activeTab === 'recipes'
                      ? 'bg-white/15 text-on-primary'
                      : 'bg-surface border border-outline-variant text-on-surface-variant'
                  }`}
                >
                  {trainerRecipes.length}
                </span>
              </button>
            </div>
          </section>

          {/* WORKOUTS TAB */}
          {activeTab === 'workouts' && (
            <div role="tabpanel" aria-label="Suggested workouts" className="flex flex-col gap-4">
              {/* Program Summary & Apply CTA */}
              <section className="rounded-[22px] bg-surface border border-outline-variant p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-label text-[11px] font-semibold uppercase tracking-wide text-on-surface-variant">
                      Coach suggested split
                    </span>
                    <h3 className="font-headline text-[20px] leading-[26px] font-bold text-on-surface">
                      {trainerWorkoutPlan.split}
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-label text-xs text-on-surface-variant mt-0.5">
                      <span>{trainerWorkoutPlan.goal}</span>
                      <span aria-hidden="true">·</span>
                      <span>{scheduledDays.length} days/wk</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        ~{trainerWorkoutPlan.sessionMinutes} min
                      </span>
                    </div>
                  </div>

                  {isPlanApplied && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-green-soft text-brand-green font-label text-[11px] font-semibold shrink-0">
                      <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" />
                      Active
                    </span>
                  )}
                </div>

                {trainerWorkoutNote && (
                  <div className="rounded-2xl bg-surface-container-low px-3.5 py-2.5 flex items-start gap-2.5">
                    <Sparkles
                      className="w-4 h-4 text-on-surface-variant shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <p className="font-body text-xs text-on-surface-variant leading-relaxed">
                      {trainerWorkoutNote}
                    </p>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  {!isPlanApplied ? (
                    <button
                      type="button"
                      onClick={handleApplyWorkoutPlan}
                      className="flex-1 h-11 rounded-full bg-primary text-on-primary font-label text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-secondary active:scale-[0.98] transition-all"
                    >
                      <Check className="w-4 h-4" aria-hidden="true" />
                      <span>Use this workout plan</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleOpenInWorkout}
                      className="flex-1 h-11 rounded-full bg-primary text-on-primary font-label text-xs sm:text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-secondary active:scale-[0.98] transition-all"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <span>Open in Workout</span>
                    </button>
                  )}

                  {!isPlanApplied && (
                    <button
                      type="button"
                      onClick={handleOpenInWorkout}
                      className="h-11 px-4 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-xs sm:text-sm font-semibold flex items-center justify-center gap-1 hover:bg-surface-container-low active:scale-[0.98] transition-all shrink-0"
                    >
                      <span>Open Workout</span>
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </section>

              {/* 7-Day Selector */}
              <section
                aria-label="Weekly training schedule"
                className="grid grid-cols-7 gap-1 text-center bg-surface px-3 py-3 rounded-2xl border border-outline-variant"
              >
                {trainerWorkoutPlan.days.map((day) => {
                  const hasExercises = !day.isRest && day.exercises.length > 0;
                  const isSelected = day.dayIndex === selectedPlanDay.dayIndex;
                  const isToday = day.dayIndex === todayDate.getDay();

                  return (
                    <button
                      key={day.dayIndex}
                      type="button"
                      onClick={() => setSelectedDayIdx(day.dayIndex)}
                      aria-pressed={isSelected}
                      aria-label={`${day.dayName}: ${
                        hasExercises ? day.focus : 'Rest day'
                      }`}
                      className="flex flex-col items-center gap-1 py-0.5 group"
                    >
                      <span
                        className={`font-label text-[11px] leading-[14px] ${
                          isSelected
                            ? 'font-semibold text-primary'
                            : 'font-medium text-on-surface-variant'
                        }`}
                      >
                        {day.dayShort}
                      </span>
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center font-label text-xs font-semibold transition-colors ${
                          isSelected
                            ? 'bg-primary text-on-primary'
                            : hasExercises
                            ? 'border border-outline-variant bg-surface text-on-surface group-hover:bg-surface-container-low'
                            : 'bg-surface-container-low text-on-surface-variant group-hover:bg-surface-container'
                        }`}
                      >
                        {hasExercises ? day.exercises.length : 'R'}
                      </span>
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isToday
                            ? 'bg-brand-lime ring-1 ring-primary/30'
                            : hasExercises
                            ? 'bg-primary/40'
                            : 'bg-transparent'
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                  );
                })}
              </section>

              {/* Selected Day Exercises */}
              {selectedPlanDay.isRest || selectedPlanDay.exercises.length === 0 ? (
                <section className="rounded-[22px] border border-dashed border-outline-variant bg-surface-container-low/70 p-6 text-center flex flex-col items-center gap-2.5">
                  <span className="w-11 h-11 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface">
                    <Moon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="font-title text-[15px] font-semibold text-on-surface">
                      {selectedPlanDay.dayName} · Rest &amp; Recovery
                    </p>
                    <p className="font-body text-xs text-on-surface-variant mt-1 max-w-[260px]">
                      {selectedPlanDay.focus || 'Light walk, stretching, and hydration focus.'}
                    </p>
                  </div>
                </section>
              ) : (
                <section aria-label="Selected day exercises" className="flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-3 px-0.5">
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-label text-xs text-on-surface-variant">
                        {selectedPlanDay.dayName}
                        {selectedPlanDay.dayIndex === todayDate.getDay() ? ' · Today' : ''}
                      </span>
                      <h3 className="font-headline text-[20px] leading-[26px] font-bold text-on-surface">
                        {selectedPlanDay.focus}
                      </h3>
                      <span className="font-label text-xs text-on-surface-variant">
                        {selectedPlanDay.exercises.length}{' '}
                        {selectedPlanDay.exercises.length === 1 ? 'exercise' : 'exercises'} ·{' '}
                        {selectedDaySets} sets · ~
                        {selectedPlanDay.durationMin > 0
                          ? selectedPlanDay.durationMin
                          : trainerWorkoutPlan.sessionMinutes}{' '}
                        min
                      </span>
                    </div>
                  </div>

                  {selectedDayMuscles.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {selectedDayMuscles.map((muscle) => (
                        <span
                          key={muscle}
                          className="px-2.5 py-0.5 rounded-full bg-brand-green-soft text-brand-green font-label text-[11px] font-semibold"
                        >
                          {muscle}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-col gap-2 mt-0.5">
                    {selectedPlanDay.exercises.map((ex, idx) => {
                      const guide = resolveExerciseGuide(ex.name);
                      const thumbUrl =
                        userProfile.gender === 'Female'
                          ? guide.female?.start ?? guide.male?.start
                          : guide.male?.start ?? guide.female?.start;
                      return (
                        <button
                          key={ex.id}
                          type="button"
                          onClick={() =>
                            setActiveExerciseGuide({
                              exercise: ex,
                              dayFocus: selectedPlanDay.focus,
                              dayExercises: selectedPlanDay.exercises,
                            })
                          }
                          className="w-full rounded-[20px] border border-outline-variant bg-surface px-3.5 py-3 flex items-center gap-3 text-left hover:bg-surface-container-low active:scale-[0.99] transition-all"
                        >
                          {thumbUrl ? (
                            <img
                              src={thumbUrl}
                              alt={ex.name}
                              className="w-12 h-12 rounded-xl object-cover border border-outline-variant/80 shrink-0 bg-surface-container-low"
                            />
                          ) : (
                            <span className="w-12 h-12 rounded-xl bg-surface-container-low border border-outline-variant/80 flex items-center justify-center shrink-0 font-mono text-xs font-semibold text-on-surface-variant">
                              {idx + 1}
                            </span>
                          )}

                          <div className="flex-1 min-w-0">
                            <p className="font-title text-[15px] leading-5 font-semibold text-on-surface truncate">
                              {ex.name}
                            </p>
                            <p className="font-label text-xs text-on-surface-variant truncate mt-0.5">
                              {ex.muscleGroup} · {ex.setsReps}
                              {ex.weightKg ? ` · ${ex.weightKg} kg` : ''}
                            </p>
                          </div>

                          <ChevronRight
                            className="w-4 h-4 text-on-surface-variant shrink-0"
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* RECIPES TAB */}
          {activeTab === 'recipes' && (
            <div role="tabpanel" aria-label="Suggested recipes" className="flex flex-col gap-3">
              {/* Slot Filter Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                <button
                  type="button"
                  onClick={() => setSlotFilter('all')}
                  className={`min-h-8 px-3 rounded-full font-label text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    slotFilter === 'all'
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface border border-outline-variant text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  All ({trainerRecipes.length})
                </button>
                {SLOT_OPTIONS.map((opt) => {
                  const count = trainerRecipes.filter(
                    (r) => inferRecipeSlot(r) === opt.slot
                  ).length;
                  if (count === 0) return null;
                  const active = slotFilter === opt.slot;
                  return (
                    <button
                      key={opt.slot}
                      type="button"
                      onClick={() => setSlotFilter(opt.slot)}
                      className={`min-h-8 px-3 rounded-full font-label text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface border border-outline-variant text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {opt.label} ({count})
                    </button>
                  );
                })}
              </div>

              <div className="flex items-baseline justify-between gap-2 px-0.5">
                <h3 className="font-title text-[15px] font-semibold text-on-surface">
                  {slotFilter === 'all'
                    ? 'Suggested meals & recipes'
                    : `${getSlotLabel(slotFilter)} suggestions`}
                </h3>
                <span className="font-label text-xs font-semibold text-on-surface-variant tabular-nums">
                  {filteredRecipes.length} {filteredRecipes.length === 1 ? 'recipe' : 'recipes'}
                </span>
              </div>

              {filteredRecipes.length === 0 ? (
                <div className="rounded-[20px] border border-dashed border-outline-variant bg-surface-container-low/60 p-6 text-center">
                  <p className="font-body text-sm text-on-surface-variant">
                    No recipes suggested for this meal slot yet.
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {filteredRecipes.map((recipe) => {
                    const isJustAdded = justLoggedId === recipe.id;
                    const safeYoutubeUrl = normalizeExternalHttpUrl(recipe.youtubeUrl);
                    const slot = inferRecipeSlot(recipe);

                    return (
                      <article
                        key={recipe.id}
                        className="rounded-[20px] bg-surface border border-outline-variant p-4 flex flex-col gap-2.5 transition-all"
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              setDetailFood({
                                slot,
                                item: {
                                  id: recipe.id,
                                  name: recipe.name,
                                  serving: recipe.serving,
                                  kcal: recipe.kcal,
                                  protein: recipe.protein,
                                  carbs: recipe.carbs,
                                  fat: recipe.fat,
                                  fibre: recipe.fibre,
                                  verified: true,
                                  brand: `${trainerProfile.name} · Recipe`,
                                  imageUrl: recipe.imageUrl,
                                  ingredientsSummary: recipe.ingredientsSummary,
                                  prepSteps: recipe.prepSteps,
                                  youtubeUrl: recipe.youtubeUrl,
                                },
                              })
                            }
                            className="flex items-start gap-3 min-w-0 flex-1 text-left rounded-xl hover:opacity-85 active:scale-[0.99] transition-all duration-100"
                          >
                            {recipe.imageUrl && (
                              <img
                                src={recipe.imageUrl}
                                alt={recipe.name}
                                referrerPolicy="no-referrer"
                                className="w-16 h-16 rounded-2xl object-cover border border-outline-variant/80 shrink-0"
                              />
                            )}
                            <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                              <span className="font-label text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">
                                {recipe.tag}
                              </span>
                              <h4 className="font-title text-[15px] font-semibold text-on-surface truncate">
                                {recipe.name}
                              </h4>
                              <p className="font-body text-xs sm:text-sm text-on-surface-variant line-clamp-2">
                                {recipe.coachNote}
                              </p>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleQuickLogRecipe(recipe)}
                            aria-label={`Log ${recipe.name} to ${getSlotLabel(slot)}`}
                            className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 active:scale-95 transition-colors duration-100 ${
                              isJustAdded
                                ? 'bg-primary text-brand-lime'
                                : 'bg-surface-container-low text-on-surface hover:bg-primary hover:text-on-primary'
                            }`}
                          >
                            {isJustAdded ? (
                              <Check className="w-4 h-4" aria-hidden="true" />
                            ) : (
                              <Plus className="w-4 h-4" aria-hidden="true" />
                            )}
                          </button>
                        </div>

                        {safeYoutubeUrl && (
                          <a
                            href={safeYoutubeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 font-label text-xs font-semibold text-brand-blue-dark hover:underline w-fit"
                          >
                            <Play className="w-3.5 h-3.5 text-brand-coral fill-current" aria-hidden="true" />
                            <span>Watch recipe video</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}

                        <div className="pt-2 border-t border-outline-variant flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 font-mono text-xs tabular-nums flex-wrap">
                            <span className="font-semibold text-on-surface">
                              {recipe.kcal} kcal
                            </span>
                            <span className="text-on-surface-variant">·</span>
                            <span className="text-on-surface-variant">
                              P {recipe.protein}g
                            </span>
                            <span className="text-on-surface-variant">
                              C {recipe.carbs}g
                            </span>
                            <span className="text-on-surface-variant">
                              F {recipe.fat}g
                            </span>
                            <span className="text-on-surface-variant">
                              Fibre {recipe.fibre}g
                            </span>
                          </div>
                          <span className="font-label text-[11px] font-medium text-on-surface-variant">
                            Tap card for steps
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
