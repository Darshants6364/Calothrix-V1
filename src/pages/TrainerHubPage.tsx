import { useEffect, useMemo, useRef, useState, type TouchEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { openExternalUrlOnNative } from '../utils/openExternalUrl';
import {
  ArrowLeft,
  BadgeCheck,
  Check,
  ChevronRight,
  Dumbbell,
  ExternalLink,
  MessageSquare,
  Play,
  Plus,
  Sparkles,
  UserMinus,
  Utensils,
} from 'lucide-react';
import { ConnectTrainerView } from '../components/food-library/ConnectTrainerView';
import { FoodDetailView, type FoodDetailItem } from '../components/food-library/FoodDetailView';
import { CoachMessagesView } from '../components/trainer/CoachMessagesView';
import { TrainerAvatar } from '../components/TrainerAvatar';
import { ActiveSessionView } from '../components/workout/ActiveSessionView';
import { ExerciseGuideView } from '../components/workout/ExerciseGuideView';
import { parseSetsCount } from '../components/workout/exerciseCatalog';
import { useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import type { MealSlot, TrainerRecipe, WorkoutPlanExercise } from '../types/calothrix';
import { normalizeExternalHttpUrl } from '../utils/recipeMedia';
import { getWeightUnit, kgToUnit } from '../utils/units';

type TrainerHubTab = 'workouts' | 'recipes';

const MONTHS_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const SLOT_OPTIONS: Array<{ slot: MealSlot; label: string }> = [
  { slot: 'breakfast', label: 'Breakfast' },
  { slot: 'lunch', label: 'Lunch' },
  { slot: 'dinner', label: 'Dinner' },
  { slot: 'snack', label: 'Snacks' },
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

function getDisplayCoachName(fullName: string): string {
  const cleaned = fullName.replace(/^Coach\s+/i, '').trim();
  return cleaned || fullName;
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
    logWorkoutSession,
    trackedExercises,
    logMeal,
    goals,
    userProfile,
    showToast,
  } = useCalothrix();

  const [activeTab, setActiveTab] = useState<TrainerHubTab>('workouts');
  const [showMessages, setShowMessages] = useState(false);
  const [hasUnreadMessages, setHasUnreadMessages] = useState(false);
  const [activeSessionOpen, setActiveSessionOpen] = useState(false);
  const [showDisconnectConfirm, setShowDisconnectConfirm] = useState(false);
  const [disconnectBusy, setDisconnectBusy] = useState(false);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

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
  const syncedPlanKeyRef = useRef('');
  useEffect(() => {
    const planKey = `${trainerWorkoutPlan.id}|${trainerWorkoutPlan.updatedAtISO}`;
    if (!trainerWorkoutPlan.days.some((d) => !d.isRest && d.exercises.length > 0)) return;
    if (syncedPlanKeyRef.current === planKey) return;
    syncedPlanKeyRef.current = planKey;
    const todayIdx = todayDate.getDay();
    const todayEntry = trainerWorkoutPlan.days.find((d) => d.dayIndex === todayIdx);
    if (todayEntry && !todayEntry.isRest && todayEntry.exercises.length > 0) {
      setSelectedDayIdx(todayIdx);
      return;
    }
    const firstActive = trainerWorkoutPlan.days.find(
      (d) => !d.isRest && d.exercises.length > 0
    );
    if (firstActive) setSelectedDayIdx(firstActive.dayIndex);
  }, [trainerWorkoutPlan.id, trainerWorkoutPlan.updatedAtISO, trainerWorkoutPlan.days, todayDate]);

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

  useAndroidBackHandler(
    showDisconnectConfirm,
    () => {
      if (!disconnectBusy) setShowDisconnectConfirm(false);
      return true;
    },
    10
  );

  useAndroidBackHandler(
    Boolean(activeExerciseGuide || detailFood || activeSessionOpen || showMessages),
    () => {
      if (activeExerciseGuide) {
        setActiveExerciseGuide(null);
        return true;
      }
      if (detailFood) {
        setDetailFood(null);
        return true;
      }
      if (activeSessionOpen) {
        setActiveSessionOpen(false);
        return true;
      }
      if (showMessages) {
        setShowMessages(false);
        return true;
      }
      return false;
    },
    -10
  );

  useEffect(() => {
    if (!showDisconnectConfirm) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !disconnectBusy) setShowDisconnectConfirm(false);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [showDisconnectConfirm, disconnectBusy]);

  const scheduledDays = useMemo(
    () =>
      trainerWorkoutPlan.days.filter(
        (d) => !d.isRest && d.exercises.length > 0
      ),
    [trainerWorkoutPlan.days]
  );

  const restDaysCount = useMemo(
    () => Math.max(0, trainerWorkoutPlan.days.length - scheduledDays.length),
    [trainerWorkoutPlan.days.length, scheduledDays.length]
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

  const displayCoachName = getDisplayCoachName(trainerProfile.name);

  const goToTab = (tab: TrainerHubTab) => {
    setActiveTab(tab);
  };

  const handleTouchStart = (event: TouchEvent<HTMLElement>) => {
    const touch = event.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;
    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    if (dx < 0 && activeTab === 'workouts') {
      setActiveTab('recipes');
    } else if (dx > 0 && activeTab === 'recipes') {
      setActiveTab('workouts');
    }
  };

  const handleStartWorkout = () => {
    if (!selectedPlanDay || selectedPlanDay.isRest) return;
    if (!isPlanApplied) {
      saveWorkoutPlan(trainerWorkoutPlan, { silent: true });
    }
    setActiveSessionOpen(true);
    showToast('Workout session started');
  };

  const handleQuickLogRecipe = (recipe: TrainerRecipe) => {
    const slot = inferRecipeSlot(recipe);
    logMeal({
      slot,
      title: getSlotLabel(slot),
      itemsSummary: recipe.name,
      kcal: recipe.kcal ?? 0,
      protein: recipe.protein ?? 0,
      carbs: recipe.carbs ?? 0,
      fat: recipe.fat ?? 0,
      fibre: recipe.fibre ?? 0,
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
      <div className="min-h-[100dvh] overflow-x-clip bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
        <div className="min-h-[100dvh] lg:min-h-[calc(100dvh-3rem)] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative lg:my-6 lg:rounded-3xl lg:border lg:border-outline-variant lg:shadow-sm lg:overflow-hidden bg-surface">
          <ConnectTrainerView
            onBack={() => navigateTo('today')}
            onSkip={() => navigateTo('today')}
            onConnect={(code) => connectTrainer(code)}
          />
        </div>
      </div>
    );
  }

  if (showMessages) {
    return (
      <CoachMessagesView
        trainerProfile={trainerProfile}
        trainerRecipes={trainerRecipes}
        trainerWorkoutPlan={trainerWorkoutPlan}
        trainerWorkoutNote={trainerWorkoutNote}
        onBack={() => setShowMessages(false)}
        onViewPlan={(options) => {
          setShowMessages(false);
          if (typeof options?.dayIndex === 'number') {
            setSelectedDayIdx(options.dayIndex);
          }
          if (options?.tab) {
            setActiveTab(options.tab);
          }
        }}
      />
    );
  }

  if (activeSessionOpen && selectedPlanDay && !selectedPlanDay.isRest) {
    const sessionDateLabel = `${selectedPlanDay.dayName}, ${todayDate.getDate()} ${MONTHS_SHORT[todayDate.getMonth()]}`;
    const shortDateUpper = `${todayDate.getDate()} ${MONTHS_SHORT[todayDate.getMonth()].toUpperCase()}`;
    return (
      <ActiveSessionView
        day={selectedPlanDay}
        dateLabel={sessionDateLabel}
        shortDateUpper={shortDateUpper}
        focusHeadline={selectedPlanDay.focus}
        trackedExercises={trackedExercises}
        userGender={userProfile.gender}
        weightUnit={getWeightUnit(userProfile.units)}
        onBack={() => setActiveSessionOpen(false)}
        onFinish={(summary) => {
          logWorkoutSession(summary);
          setActiveSessionOpen(false);
        }}
      />
    );
  }

  if (activeExerciseGuide) {
    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
        <div className="min-h-[100dvh] lg:min-h-[calc(100dvh-3rem)] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative lg:my-6 lg:rounded-3xl lg:border lg:border-outline-variant lg:shadow-sm lg:overflow-hidden bg-surface">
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
      <div className="min-h-[100dvh] overflow-x-clip bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
        <div className="min-h-[100dvh] lg:min-h-[calc(100dvh-3rem)] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative lg:my-6 lg:rounded-3xl lg:border lg:border-outline-variant lg:shadow-sm lg:overflow-hidden bg-surface">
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
                serving: items[0]?.serving,
                brand: items[0]?.brand,
                imageUrl: items[0]?.imageUrl,
                ingredientsSummary: items[0]?.ingredientsSummary,
                ...totals,
              });
              setDetailFood(null);
            }}
          />
        </div>
      </div>
    );
  }

  const selectedDuration =
    selectedPlanDay && selectedPlanDay.durationMin > 0
      ? selectedPlanDay.durationMin
      : trainerWorkoutPlan.sessionMinutes;

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
      <div className="min-h-[100dvh] lg:min-h-[calc(100dvh-3rem)] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative bg-surface lg:my-6 lg:rounded-3xl lg:border lg:border-outline-variant lg:shadow-sm lg:overflow-hidden">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-surface px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => navigateTo('today')}
              aria-label="Back to Today"
              className="w-11 h-11 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface active:scale-95 transition-transform duration-100 shrink-0 hover:bg-surface-container"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <h1 className="font-headline text-[24px] leading-[30px] tracking-[-0.25px] font-bold text-on-surface truncate">
              Your Trainer
            </h1>
          </div>

          <button
            type="button"
            onClick={() => {
              setHasUnreadMessages(false);
              setShowMessages(true);
            }}
            aria-label={`Message ${trainerProfile.name}`}
            className="relative w-11 h-11 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface active:scale-95 transition-transform duration-100 shrink-0 hover:bg-surface-container"
          >
            <MessageSquare className="w-[19px] h-[19px]" aria-hidden="true" />
            {hasUnreadMessages && (
              <span
                className="absolute top-2 right-2 w-2 h-2 rounded-full bg-accent-coral"
                aria-hidden="true"
              />
            )}
          </button>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-1 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
          {/* Highlighted Connected Coach Card */}
          <section
            aria-label="Connected trainer"
            className="bg-surface-container-low rounded-[24px] p-4 flex flex-col gap-4 border border-outline-variant"
          >
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                <TrainerAvatar
                  name={displayCoachName}
                  initials={trainerProfile.initials}
                  avatarUrl={trainerProfile.avatarUrl}
                  className="w-14 h-14 rounded-full"
                  textClassName="font-headline text-[20px] font-bold"
                />
                <span
                  className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-surface flex items-center justify-center"
                  aria-hidden="true"
                >
                  <BadgeCheck className="w-3.5 h-3.5 text-primary" />
                </span>
              </div>

              <div className="flex flex-col min-w-0 flex-1">
                <span className="font-label text-[11px] font-medium uppercase tracking-wider text-primary">
                  Connected Coach
                </span>
                <h2 className="font-title text-[18px] leading-6 font-semibold text-on-surface truncate">
                  {displayCoachName}
                </h2>
                <p className="font-body text-sm text-on-surface-variant truncate">
                  {trainerProfile.program} · {scheduledDays.length} workout days ·{' '}
                  {trainerRecipes.length} recipes
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowDisconnectConfirm(true)}
                aria-label="Disconnect trainer"
                title="Disconnect trainer"
                className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface-variant shrink-0 active:scale-95 transition-transform duration-100 hover:text-accent-coral hover:border-accent-coral/40"
              >
                <UserMinus className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            </div>

            {/* Inline Program Metrics */}
            <div className="grid grid-cols-3 divide-x divide-outline-variant pt-2.5 border-t border-outline-variant">
              <div className="pr-2 flex flex-col">
                <span className="font-label text-[11px] font-medium text-on-surface-variant">
                  Split
                </span>
                <span className="font-mono text-xs font-medium text-primary tabular-nums">
                  {scheduledDays.length > 0 ? `${scheduledDays.length} days/wk` : 'Not set'}
                </span>
              </div>
              <div className="px-2 flex flex-col">
                <span className="font-label text-[11px] font-medium text-on-surface-variant">
                  Session
                </span>
                <span className="font-mono text-xs font-medium text-accent-coral tabular-nums">
                  {trainerWorkoutPlan.sessionMinutes > 0
                    ? `~${trainerWorkoutPlan.sessionMinutes} min`
                    : '—'}
                </span>
              </div>
              <div className="pl-2 flex flex-col">
                <span className="font-label text-[11px] font-medium text-on-surface-variant">
                  Goal
                </span>
                <span className="font-mono text-xs font-medium text-accent-emerald tabular-nums truncate">
                  {scheduledDays.length > 0 ? trainerWorkoutPlan.goal : 'Custom'}
                </span>
              </div>
            </div>

            {typeof goals.dailyStepsGoal === 'number' && goals.dailyStepsGoal >= 1000 && (
              <button
                type="button"
                onClick={() => navigateTo('outdoor', { returnTo: 'trainer' })}
                className="w-full pt-2.5 border-t border-outline-variant flex items-center justify-between gap-2 text-left hover:opacity-80 transition-opacity"
              >
                <span className="font-label text-xs text-on-surface-variant">
                  Outdoor target
                </span>
                <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-on-surface tabular-nums">
                  {goals.dailyStepsGoal.toLocaleString()} steps/day
                  <ChevronRight className="w-3.5 h-3.5 text-on-surface-variant" aria-hidden="true" />
                </span>
              </button>
            )}
          </section>

          {/* Plan View Switcher */}
          <nav aria-label="Plan view switcher" className="flex flex-col items-center gap-2">
            <div className="w-full grid grid-cols-2 gap-1 bg-surface-container-low p-1 rounded-full border border-outline-variant">
              <button
                type="button"
                aria-pressed={activeTab === 'workouts'}
                onClick={() => goToTab('workouts')}
                className={`min-h-[44px] py-2 px-3 rounded-full font-label text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors duration-100 ${
                  activeTab === 'workouts'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <Dumbbell className="w-[15px] h-[15px]" aria-hidden="true" />
                <span>Workout Plan</span>
              </button>
              <button
                type="button"
                aria-pressed={activeTab === 'recipes'}
                onClick={() => goToTab('recipes')}
                className={`min-h-[44px] py-2 px-3 rounded-full font-label text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors duration-100 ${
                  activeTab === 'recipes'
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                <Utensils className="w-[15px] h-[15px]" aria-hidden="true" />
                <span>Recipe Plan</span>
              </button>
            </div>
          </nav>

          {/* Weekly Schedule Strip Card (Workout tab only) */}
          {activeTab === 'workouts' && trainerWorkoutPlan.days.length > 0 && selectedPlanDay && (
            <section
              aria-label="Weekly schedule"
              className="bg-surface-container-low/70 rounded-[24px] p-4 border border-outline-variant flex flex-col gap-3"
            >
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-label text-[11px] font-medium uppercase tracking-wider text-on-surface-variant">
                    Weekly Schedule
                  </span>
                  {trainerWorkoutPlan.split && (
                    <h3 className="font-title text-[15px] leading-5 font-semibold text-on-surface truncate">
                      {trainerWorkoutPlan.split}
                    </h3>
                  )}
                </div>
                <div className="flex flex-col items-end gap-0.5 shrink-0">
                  <span className="font-mono text-xs font-medium text-on-surface-variant tabular-nums">
                    {scheduledDays.length} training · {restDaysCount} rest
                  </span>
                </div>
              </div>

              <div
                className="grid grid-cols-7 gap-1 text-center"
                role="group"
                aria-label="Select workout day"
              >
                {trainerWorkoutPlan.days.map((day) => {
                  const isRestDay = day.isRest || day.exercises.length === 0;
                  const isActive = day.dayIndex === selectedPlanDay.dayIndex;
                  return (
                    <button
                      key={day.dayIndex}
                      type="button"
                      onClick={() => setSelectedDayIdx(day.dayIndex)}
                      aria-pressed={isActive}
                      aria-label={`${day.dayName}: ${isRestDay ? 'Rest day' : day.focus}`}
                      className={`py-2 min-h-[48px] rounded-[16px] flex flex-col items-center justify-center gap-1 transition-colors duration-100 ${
                        isActive
                          ? 'bg-primary text-on-primary'
                          : isRestDay
                          ? 'text-on-surface-variant hover:bg-surface'
                          : 'text-on-surface hover:bg-surface'
                      }`}
                    >
                      <span
                        className={`font-label text-[11px] font-medium ${
                          isActive
                            ? 'text-on-primary'
                            : isRestDay
                            ? ''
                            : 'text-on-surface-variant'
                        }`}
                      >
                        {day.dayShort}
                      </span>
                      <span className="font-mono text-xs font-medium tabular-nums">
                        {isRestDay ? 'R' : day.exercises.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Swipeable Plan Details: Workout Plan & Recipe Plan */}
          <section
            aria-label="Plan details"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="overflow-x-clip"
          >
            <AnimatePresence mode="wait" initial={false}>
              {activeTab === 'workouts' ? (
              <motion.div
                key="workouts"
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 16 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                className="w-full flex flex-col gap-2"
              >
                {!selectedPlanDay || trainerWorkoutPlan.days.length === 0 ? (
                  <div className="rounded-[24px] border border-dashed border-outline-variant bg-surface-container-low/60 p-6 flex flex-col items-center text-center gap-3">
                    <div className="w-11 h-11 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface-variant">
                      <Dumbbell className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="flex flex-col gap-1">
                      <h3 className="font-title text-[16px] font-semibold text-on-surface">
                        No workout plan assigned yet
                      </h3>
                      <p className="font-body text-sm text-on-surface-variant max-w-xs">
                        {displayCoachName} hasn&apos;t sent a workout schedule yet. Once assigned,
                        your weekly plan will appear here.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap justify-center pt-1">
                      {trainerRecipes.length > 0 && (
                        <button
                          type="button"
                          onClick={() => goToTab('recipes')}
                          className="min-h-[44px] px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary transition-colors"
                        >
                          View recipes ({trainerRecipes.length})
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowMessages(true)}
                        className="min-h-[44px] px-4 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-xs font-semibold hover:bg-surface-container-low transition-colors"
                      >
                        Message {displayCoachName}
                      </button>
                    </div>
                  </div>
                ) : (
                <div className="bg-surface-container-low/70 rounded-[24px] p-4 border border-outline-variant flex flex-col">
                  <div className="flex items-start justify-between gap-2 pb-1">
                    <div className="flex flex-col gap-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 ${
                            selectedPlanDay.isRest || selectedPlanDay.exercises.length === 0
                              ? 'bg-accent-emerald'
                              : 'bg-accent-coral'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="font-label text-[11px] font-medium uppercase tracking-wider text-primary truncate">
                          {selectedPlanDay.isRest || selectedPlanDay.exercises.length === 0
                            ? `Rest Day · ${selectedPlanDay.dayName}`
                            : `Workout Plan · ${selectedPlanDay.dayName}`}
                        </span>
                      </div>
                      <h3 className="font-headline text-[20px] leading-[26px] tracking-[-0.15px] font-semibold text-on-surface">
                        {selectedPlanDay.isRest || selectedPlanDay.exercises.length === 0
                          ? 'Rest & Recovery'
                          : selectedPlanDay.focus}
                      </h3>
                      <p className="font-body text-sm text-on-surface-variant tabular-nums">
                        {selectedPlanDay.isRest || selectedPlanDay.exercises.length === 0
                          ? selectedPlanDay.focus || 'Active recovery · 8–10k steps'
                          : `${selectedPlanDay.exercises.length} ${
                              selectedPlanDay.exercises.length === 1 ? 'exercise' : 'exercises'
                            } · ${selectedDaySets} sets · ~${selectedDuration} min`}
                      </p>
                    </div>

                    {!selectedPlanDay.isRest && selectedPlanDay.exercises.length > 0 && (
                      <button
                        type="button"
                        onClick={handleStartWorkout}
                        className="px-4 py-2 min-h-[44px] rounded-full bg-primary text-on-primary font-label text-xs font-semibold flex items-center gap-1.5 shrink-0 active:scale-95 transition-transform duration-100 hover:bg-secondary"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                        <span>Start</span>
                      </button>
                    )}
                  </div>

                  {selectedPlanDay.isRest || selectedPlanDay.exercises.length === 0 ? (
                    <div className="mt-3 pt-3 border-t border-outline-variant flex items-start gap-3">
                      <Sparkles
                        className="w-[18px] h-[18px] text-accent-emerald pt-0.5 shrink-0"
                        aria-hidden="true"
                      />
                      <p className="font-body text-sm text-on-surface-variant">
                        Rest day — focus on hydration, light stretching, and 8–10k steps.
                      </p>
                    </div>
                  ) : (
                    <div className="mt-3 border-t border-outline-variant divide-y divide-outline-variant">
                      {selectedPlanDay.exercises.map((ex, idx) => (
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
                          className="w-full py-3 last:pb-1 flex items-center justify-between gap-2 text-left hover:opacity-80 active:scale-[0.99] transition-all duration-100"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <span className="font-mono text-xs font-medium text-on-surface-variant tabular-nums pt-0.5 w-5 shrink-0">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <div className="flex flex-col min-w-0">
                              <span className="font-title text-[15px] leading-5 font-semibold text-on-surface truncate">
                                {ex.name}
                              </span>
                              <span className="font-body text-sm text-on-surface-variant truncate">
                                {ex.muscleGroup}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-0.5 shrink-0">
                            <span className="font-mono text-xs font-medium text-primary tabular-nums">
                              {ex.setsReps}
                            </span>
                            <span className="font-mono text-xs font-medium text-on-surface-variant tabular-nums">
                              {ex.weightKg
                                ? (() => {
                                    const u = getWeightUnit(userProfile.units);
                                    const val = u === 'lb' ? Math.round(kgToUnit(ex.weightKg, 'lb')) : ex.weightKg;
                                    return `${val} ${u}`;
                                  })()
                                : 'BW'}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                )}
              </motion.div>
              ) : (
              <motion.div
                key="recipes"
                initial={{ opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -16 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                className="w-full flex flex-col gap-4"
              >
                {/* Category Filter Pills */}
                <div
                  className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
                  role="group"
                  aria-label="Recipe categories"
                >
                  <button
                    type="button"
                    aria-pressed={slotFilter === 'all'}
                    onClick={() => setSlotFilter('all')}
                    className={`min-h-[44px] px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 transition-colors duration-100 ${
                      slotFilter === 'all'
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    All ({trainerRecipes.length})
                  </button>
                  {SLOT_OPTIONS.map((opt) => {
                    const count = trainerRecipes.filter(
                      (r) => inferRecipeSlot(r) === opt.slot
                    ).length;
                    const isSelected = slotFilter === opt.slot;
                    return (
                      <button
                        key={opt.slot}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSlotFilter(opt.slot)}
                        className={`min-h-[44px] px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 transition-colors duration-100 ${
                          isSelected
                            ? 'bg-primary text-on-primary'
                            : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                        }`}
                      >
                        {opt.label} ({count})
                      </button>
                    );
                  })}
                </div>

                {/* Section Header */}
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-title text-[18px] leading-6 font-semibold text-on-surface">
                    Suggested meals &amp; recipes
                  </h3>
                  <span className="font-body text-sm text-on-surface-variant tabular-nums shrink-0">
                    {filteredRecipes.length}{' '}
                    {filteredRecipes.length === 1 ? 'recipe' : 'recipes'}
                  </span>
                </div>

                {/* Recipe Cards */}
                {filteredRecipes.length === 0 ? (
                  <div className="rounded-[24px] border border-dashed border-outline-variant bg-surface-container-low/60 p-6 text-center">
                    <p className="font-body text-sm text-on-surface-variant">
                      No recipes suggested for this meal slot yet.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {filteredRecipes.map((recipe) => {
                      const isJustAdded = justLoggedId === recipe.id;
                      const safeYoutubeUrl = normalizeExternalHttpUrl(recipe.youtubeUrl);
                      const slot = inferRecipeSlot(recipe);

                      const openDetail = () =>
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
                        });

                      return (
                        <article
                          key={recipe.id}
                          className="bg-surface border border-outline-variant rounded-[24px] p-4 flex flex-col gap-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={openDetail}
                              className="flex items-center gap-3 min-w-0 flex-1 text-left hover:opacity-85 active:scale-[0.99] transition-all duration-100"
                            >
                              {recipe.imageUrl && (
                                <img
                                  src={recipe.imageUrl}
                                  alt={recipe.name}
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                  }}
                                  className="w-14 h-14 rounded-[16px] object-cover shrink-0 bg-surface-container-low"
                                />
                              )}
                              <div className="flex flex-col min-w-0 gap-0.5">
                                <span className="font-label text-[11px] font-medium uppercase tracking-wider text-on-surface-variant truncate">
                                  {recipe.tag}
                                </span>
                                <h4 className="font-title text-[15px] leading-5 font-semibold text-on-surface truncate">
                                  {recipe.name}
                                </h4>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleQuickLogRecipe(recipe)}
                              aria-label={`Add ${recipe.name} to ${getSlotLabel(slot)}`}
                              className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 active:scale-95 transition-colors duration-100 ${
                                isJustAdded
                                  ? 'bg-primary text-on-primary border border-primary'
                                  : 'bg-surface-container-low border border-outline-variant text-on-surface hover:bg-primary hover:text-on-primary hover:border-primary'
                              }`}
                            >
                              {isJustAdded ? (
                                <Check className="w-[18px] h-[18px]" aria-hidden="true" />
                              ) : (
                                <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
                              )}
                            </button>
                          </div>

                          {safeYoutubeUrl && (
                            <a
                              href={safeYoutubeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => openExternalUrlOnNative(e, safeYoutubeUrl)}
                              className="inline-flex items-center gap-1.5 font-label text-xs font-semibold text-brand-blue-dark hover:underline w-fit"
                            >
                              <Play className="w-3.5 h-3.5 text-brand-coral fill-current" aria-hidden="true" />
                              <span>Watch recipe video</span>
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </a>
                          )}

                          <button
                            type="button"
                            onClick={openDetail}
                            className="pt-2.5 border-t border-outline-variant flex flex-col gap-1.5 text-left w-full hover:opacity-80 transition-opacity duration-100"
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                                {recipe.kcal ?? 0} kcal
                              </span>
                              <span className="font-mono text-xs font-medium text-on-surface-variant tabular-nums">
                                P {recipe.protein ?? 0}g · C {recipe.carbs ?? 0}g · F {recipe.fat ?? 0}g · Fibre{' '}
                                {recipe.fibre ?? 0}g
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-on-surface-variant w-full">
                              <span className="font-body text-sm">Tap card for steps</span>
                              <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                            </div>
                          </button>
                        </article>
                      );
                    })}
                  </div>
                )}
              </motion.div>
              )}
            </AnimatePresence>
          </section>
        </main>
      </div>

      {/* Disconnect Trainer Confirmation Modal */}
      <AnimatePresence>
        {showDisconnectConfirm && (
          <motion.div
            key="disconnect-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="disconnect-trainer-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => {
              if (!disconnectBusy) setShowDisconnectConfirm(false);
            }}
            className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-5"
          >
            <motion.div
              key="disconnect-modal-card"
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-[24px] bg-surface border border-outline-variant p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl flex flex-col gap-4"
            >
              <div className="flex flex-col gap-2">
                <div className="w-11 h-11 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-accent-coral">
                  <UserMinus className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2
                  id="disconnect-trainer-title"
                  className="font-headline text-[20px] leading-[26px] font-bold text-on-surface"
                >
                  Disconnect from {displayCoachName}?
                </h2>
                <p className="font-body text-sm leading-5 text-on-surface-variant">
                  Are you sure you want to exit? You won&apos;t see {displayCoachName}&apos;s
                  workout plan, recipes, or updates anymore until you reconnect.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={disconnectBusy}
                  onClick={() => setShowDisconnectConfirm(false)}
                  className="h-11 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-sm font-semibold active:scale-[0.98] transition-all hover:bg-surface-container-low disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={disconnectBusy}
                  onClick={async () => {
                    if (disconnectBusy) return;
                    setDisconnectBusy(true);
                    try {
                      const disconnected = await disconnectTrainer();
                      setShowDisconnectConfirm(false);
                      if (disconnected) navigateTo('today');
                    } finally {
                      setDisconnectBusy(false);
                    }
                  }}
                  className="h-11 rounded-full bg-primary text-on-primary font-label text-sm font-semibold active:scale-[0.98] transition-all hover:bg-secondary disabled:opacity-60"
                >
                  {disconnectBusy ? 'Disconnecting…' : 'Yes, exit'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
