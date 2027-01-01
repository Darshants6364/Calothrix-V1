import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  Droplets,
  Dumbbell,
  Edit3,
  FilePenLine,
  Footprints,
  Loader2,
  Lock,
  MessageSquare,
  Play,
  Plus,
  PlusCircle,
  RefreshCw,
  Scale,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Trophy,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { activityBadgeLabel, parseActivityMessage } from '../../utils/activityFeed';
import { useAndroidBackHandler } from '../../context/CalothrixContext';
import type { MealSlot, WorkoutPlanDay, WorkoutPlanExercise } from '../../types/calothrix';
import type {
  CoachAIClientAnalysis,
  CoachClient,
  CoachPrescribedMeal,
  CoachRecipeItem,
} from '../../types/coach';
import { analyzeClientWithAI, chatWithCoachAI } from '../../services/coachAiService';
import { useCatalogExercises } from '../../services/appCatalogService';
import type { CatalogExercise } from '../workout/exerciseCatalog';
import {
  BODY_MUSCLE_META,
  WorkoutBodyMap,
  filterCatalogByBodyMuscles,
  focusToBodyMuscles,
  getCoveredBodyMuscles,
  suggestExercisesForBodyMuscles,
  type BodyMuscleId,
} from './WorkoutBodyMap';
import { inferSessionDuration } from './WorkoutPlanSetupCard';
import {
  normalizeExternalHttpUrl,
  resolvePrescribedMealWithRecipe,
  slotToRecipeCategory,
} from '../../utils/recipeMedia';
import { BreakfastIcon, DinnerIcon, LunchIcon, SnacksIcon } from '../Icons';
import { MacroConcentricRings } from './CoachCharts';
import { CoachClientProgressView } from './CoachClientProgressView';
import { CoachEditNutritionPlanView } from './CoachEditNutritionPlanView';
import { CoachEditOutdoorGoalsView } from './CoachEditOutdoorGoalsView';
import { CoachEditWorkoutPlanView } from './CoachEditWorkoutPlanView';
import { CoachRecipeDetailView } from './CoachRecipeDetailView';
import { ExerciseGuideView } from '../workout/ExerciseGuideView';

type ClientPageScreen =
  | 'overview'
  | 'progress'
  | 'edit-nutrition'
  | 'edit-outdoor'
  | 'edit-workout'
  | 'nutrition'
  | 'meal-detail'
  | 'workouts'
  | 'add-exercise'
  | 'exercise-guide'
  | 'messages'
  | 'ai';

const MEAL_SLOT_META: Array<{
  slot: MealSlot;
  label: string;
  Icon: typeof BreakfastIcon;
}> = [
  { slot: 'breakfast', label: 'Breakfast', Icon: BreakfastIcon },
  { slot: 'lunch', label: 'Lunch', Icon: LunchIcon },
  { slot: 'dinner', label: 'Dinner', Icon: DinnerIcon },
  { slot: 'snack', label: 'Snacks', Icon: SnacksIcon },
];

const WEEKDAY_ORDER = [0, 1, 2, 3, 4, 5, 6] as const;

const AVATAR_TONE_CLASSES: Record<CoachClient['avatarTone'], string> = {
  lime: 'bg-[#F0F1F4] border-outline-variant/80 text-primary',
  coral: 'bg-brand-coral/15 border-brand-coral/40 text-on-surface',
  sky: 'bg-water-tint border-brand-sky/45 text-brand-blue',
  neutral: 'bg-[#F0F1F4] border-outline-variant/80 text-primary',
};

interface CoachClientDetailViewProps {
  client: CoachClient;
  coachName: string;
  coachAvatarUrl?: string;
  coachRecipes?: CoachRecipeItem[];
  initialScreen?: ClientPageScreen;
  onBack: () => void;
  onMarkReviewed: (clientId: string) => void;
  onRequestPhoto: (clientId: string) => void;
  onSaveNutritionPlan: (
    clientId: string,
    updates: {
      planName: string;
      mealsPerDay: 3 | 4 | 5;
      kcalTarget: number;
      proteinTarget: number;
      carbsTarget: number;
      fatTarget: number;
      fibreTarget: number;
      waterTargetMl: number;
      dailyStepsGoal?: number;
      dailyDistanceGoalKm?: number;
      weeklyOutdoorDays?: number;
      coachNote: string;
      prescribedMeals: CoachPrescribedMeal[];
    }
  ) => void;
  onSaveOutdoorGoals: (
    clientId: string,
    updates: {
      dailyStepsGoal: number;
      dailyDistanceGoalKm: number;
      weeklyOutdoorDays: number;
      coachNote: string;
    }
  ) => void;
  onSaveWorkoutPlan: (
    clientId: string,
    updates: {
      planName: string;
      weeklySchedule: WorkoutPlanDay[];
      coachNote: string;
    }
  ) => void;
  onUpdateDayComment: (clientId: string, dateISO: string, comment: string) => void;
  onUpdateWeeklySchedule: (clientId: string, schedule: WorkoutPlanDay[]) => void;
  onSendMessage: (clientId: string, text: string) => Promise<void>;
  onShowToast: (msg: string) => void;
}

export function CoachClientDetailView({
  client,
  coachName,
  coachAvatarUrl,
  coachRecipes = [],
  initialScreen = 'overview',
  onBack,
  onMarkReviewed,
  onRequestPhoto,
  onSaveNutritionPlan,
  onSaveOutdoorGoals,
  onSaveWorkoutPlan,
  onUpdateDayComment,
  onUpdateWeeklySchedule,
  onSendMessage,
  onShowToast,
}: CoachClientDetailViewProps) {
  const { exercises: exerciseCatalog } = useCatalogExercises();
  const [screen, setScreen] = useState<ClientPageScreen>(initialScreen);
  const [outdoorReturnScreen, setOutdoorReturnScreen] = useState<'overview' | 'progress'>('overview');
  const [editingExId, setEditingExId] = useState<string | null>(null);

  useAndroidBackHandler(
    Boolean(editingExId),
    () => {
      if (editingExId) {
        setEditingExId(null);
        return true;
      }
      return false;
    },
    10
  );

  useAndroidBackHandler(
    screen !== 'overview' && screen !== 'exercise-guide',
    () => {
      if (screen === 'meal-detail') {
        setSelectedNutritionMealId(null);
        setScreen('nutrition');
        return true;
      }
      if (screen === 'add-exercise') {
        setScreen('workouts');
        return true;
      }
      if (screen === 'edit-outdoor') {
        setScreen(outdoorReturnScreen);
        return true;
      }
      setScreen('overview');
      return true;
    },
    0
  );
  const [avatarFailed, setAvatarFailed] = useState(false);
  useEffect(() => {
    setAvatarFailed(false);
  }, [client.avatarUrl]);
  const [selectedNutritionMealId, setSelectedNutritionMealId] = useState<string | null>(null);
  const [brokenMealImgs, setBrokenMealImgs] = useState<Record<string, boolean>>({});
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(
    Math.max(0, client.days7.length - 1)
  );
  const [selectedSplitDayIdx, setSelectedSplitDayIdx] = useState<number>(() =>
    new Date().getDay()
  );

  const selectedDay = client.days7[selectedDayIdx] ?? client.days7[client.days7.length - 1];
  const [dayCommentDraft, setDayCommentDraft] = useState(selectedDay?.coachDayComment ?? '');
  const [messageDraft, setMessageDraft] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);

  // Workout exercise picker & inline edit state
  const [selectedMuscles, setSelectedMuscles] = useState<BodyMuscleId[]>([]);
  const [pickerSearch, setPickerSearch] = useState('');
  const [customExName, setCustomExName] = useState('');
  const [editingSetsReps, setEditingSetsReps] = useState('');
  const [inspectedExercise, setInspectedExercise] = useState<{
    name: string;
    setsReps?: string;
    muscleGroup?: string;
    returnTo: 'workouts' | 'add-exercise';
  } | null>(null);

  // AI Summary / AI Coach state
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<CoachAIClientAnalysis | null>(null);
  const [aiRefreshedLabel, setAiRefreshedLabel] = useState('Live log snapshot');
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const [chatHistory, setChatHistory] = useState<Array<{ role: 'coach' | 'ai'; text: string }>>([]);

  const handleSelectDay = (idx: number) => {
    setSelectedDayIdx(idx);
    const nextDay = client.days7[idx];
    setDayCommentDraft(nextDay?.coachDayComment ?? '');
  };

  const overviewStats = useMemo(() => {
    const todayLog = client.days7[client.days7.length - 1];
    const todayTotals = (todayLog?.meals ?? []).reduce(
      (acc, m) => ({
        kcal: acc.kcal + m.kcal,
        protein: acc.protein + m.protein,
        carbs: acc.carbs + m.carbs,
        fat: acc.fat + m.fat,
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0 }
    );

    const avgWaterMl = Math.round(
      client.days7.reduce((sum, d) => sum + d.waterMl, 0) / Math.max(1, client.days7.length)
    );
    const displayWaterL = ((todayLog?.waterMl || avgWaterMl) / 1000).toFixed(1);
    const targetWaterL = (client.waterTargetMl / 1000).toFixed(1);

    const startKg =
      client.startWeightKg ??
      client.weightHistory7d[0]?.weightKg ??
      client.currentWeightKg;
    const weightDelta = Number((client.currentWeightKg - startKg).toFixed(1));
    const weightDeltaStr =
      weightDelta > 0
        ? `+${weightDelta.toFixed(1)} kg`
        : `${weightDelta.toFixed(1)} kg`;

    // Latest completed workout in 7 days or today's planned training session
    const latestCompletedDay = client.days7
      .slice()
      .reverse()
      .find((d) => Boolean(d.workout));
    const todayWeekday = new Date().getDay();
    const todayScheduled = client.weeklySchedule.find((d) => d.dayIndex === todayWeekday);

    const trainingDays = client.weeklySchedule.filter((d) => !d.isRest);
    const completedDayWeekdays = new Set(
      client.days7
        .filter((d) => Boolean(d.workout))
        .map((d) => {
          const parsed = new Date(`${d.dateISO}T12:00:00`);
          return Number.isNaN(parsed.getTime()) ? -1 : parsed.getDay();
        })
    );
    const usedCompletedIndices = new Set<number>();
    const completedLogs = client.days7.filter((d) => Boolean(d.workout));

    const splitTiles = trainingDays.slice(0, 6).map((td) => {
      const shortTitle = td.focus.split(/[\s—–(-]+/)[0] || td.dayShort;
      const focusToken = shortTitle.toLowerCase();
      let done = completedDayWeekdays.has(td.dayIndex);
      if (!done) {
        const matchIdx = completedLogs.findIndex(
          (log, idx) =>
            !usedCompletedIndices.has(idx) &&
            ((log.workout?.focusHeadline ?? '').toLowerCase().includes(focusToken) ||
              log.weekdayShort.toLowerCase() === td.dayShort.toLowerCase())
        );
        if (matchIdx >= 0) {
          usedCompletedIndices.add(matchIdx);
          done = true;
        }
      }
      return {
        key: `${td.dayIndex}-${td.focus}`,
        dayIndex: td.dayIndex,
        dayShort: td.dayShort,
        label: shortTitle,
        done,
      };
    });

    const latestPr = client.trackedPrs[0];
    const remainingKcal = Math.max(0, client.kcalTarget - todayTotals.kcal);

    const nutritionTitle = client.planName.includes('·')
      ? client.planName.split('·')[0].trim()
      : client.planName;
    const workoutTitle = client.planName.includes('·')
      ? client.planName.split('·').slice(1).join('·').trim()
      : trainingDays.length > 0
      ? `${trainingDays.length}-Day Split`
      : 'No split assigned';

    const prescribedList = client.prescribedMeals ?? [];
    const slotCounts = (
      [
        ['breakfast', 'Breakfast'],
        ['lunch', 'Lunch'],
        ['dinner', 'Dinner'],
        ['snack', 'Snacks'],
      ] as const
    )
      .map(([slot, label]) => {
        const count = prescribedList.filter((m) => m.slot === slot).length;
        return count > 0 ? `${label} (${count})` : null;
      })
      .filter((item): item is string => Boolean(item));

    const assignedSlotsText =
      slotCounts.length > 0 ? slotCounts.join(' · ') : 'None assigned yet';

    return {
      todayLog,
      todayTotals,
      displayWaterL,
      targetWaterL,
      weightDeltaStr,
      latestCompletedDay,
      todayScheduled,
      splitTiles,
      latestPr,
      remainingKcal,
      nutritionTitle,
      workoutTitle,
      assignedSlotsText,
      mealsPerDay: client.mealsPerDay ?? 0,
    };
  }, [client]);

  const selectedDayTotals = useMemo(() => {
    if (!selectedDay) {
      return { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 };
    }
    return selectedDay.meals.reduce(
      (acc, m) => ({
        kcal: acc.kcal + m.kcal,
        protein: acc.protein + m.protein,
        carbs: acc.carbs + m.carbs,
        fat: acc.fat + m.fat,
        fibre: acc.fibre + m.fibre,
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }
    );
  }, [selectedDay]);

  const activeSplitDay = useMemo(
    () =>
      client.weeklySchedule.find((d) => d.dayIndex === selectedSplitDayIdx) ??
      client.weeklySchedule[0],
    [client.weeklySchedule, selectedSplitDayIdx]
  );

  const coveredBodyMuscles = useMemo(
    () => getCoveredBodyMuscles(activeSplitDay?.exercises ?? [], exerciseCatalog),
    [activeSplitDay?.exercises, exerciseCatalog]
  );

  const catalogFiltered = useMemo(
    () =>
      filterCatalogByBodyMuscles(
        exerciseCatalog,
        pickerSearch.trim() ? [] : selectedMuscles,
        'All',
        pickerSearch
      ),
    [exerciseCatalog, selectedMuscles, pickerSearch]
  );

  const suggestedBodyLifts = useMemo(
    () =>
      suggestExercisesForBodyMuscles(
        selectedMuscles,
        (activeSplitDay?.exercises ?? []).map((e) => e.name),
        'All',
        exerciseCatalog
      ),
    [selectedMuscles, activeSplitDay?.exercises, exerciseCatalog]
  );

  const completedSessions7d = useMemo(
    () =>
      client.days7
        .filter((d) => Boolean(d.workout))
        .slice()
        .reverse(),
    [client.days7]
  );

  const handleRunAIAnalysis = async () => {
    setAiLoading(true);
    setAiError(null);
    setAiRefreshedLabel('Refreshing…');
    try {
      const result = await analyzeClientWithAI(client, 'both');
      setAiAnalysis(result);
      setAiRefreshedLabel('AI refreshed just now');
      onShowToast('AI summary refreshed');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not analyze client data.');
      setAiRefreshedLabel('Update paused');
    } finally {
      setAiLoading(false);
    }
  };

  const handleApplyAITargets = () => {
    if (!aiAnalysis) return;
    const rec = aiAnalysis.recommendedTargets;
    onSaveNutritionPlan(client.id, {
      planName: overviewStats.nutritionTitle,
      mealsPerDay: (client.mealsPerDay ?? 4) as 3 | 4 | 5,
      kcalTarget: rec.kcal,
      proteinTarget: rec.protein,
      carbsTarget: rec.carbs,
      fatTarget: rec.fat,
      fibreTarget: rec.fibre,
      waterTargetMl: rec.waterMl,
      dailyStepsGoal: client.dailyStepsGoal,
      dailyDistanceGoalKm: client.dailyDistanceGoalKm,
      weeklyOutdoorDays: client.weeklyOutdoorDays,
      coachNote: rec.rationale || client.coachNote,
      prescribedMeals: client.prescribedMeals ?? [],
    });
  };

  const handleSendCoachChat = async (promptOverride?: string) => {
    const text = (promptOverride ?? chatInput).trim();
    if (!text || chatLoading) return;
    const nextHistory = [...chatHistory, { role: 'coach' as const, text }];
    setChatHistory(nextHistory);
    if (!promptOverride) setChatInput('');
    setChatError(null);
    setChatLoading(true);
    try {
      const { reply } = await chatWithCoachAI({
        message: text,
        client,
        history: nextHistory,
      });
      setChatHistory((prev) => [...prev, { role: 'ai', text: reply }]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to reach AI Coach.');
    } finally {
      setChatLoading(false);
    }
  };

  const updateActiveSplitDay = (updater: (day: WorkoutPlanDay) => WorkoutPlanDay) => {
    const updated = client.weeklySchedule.map((day) =>
      day.dayIndex === selectedSplitDayIdx ? updater(day) : day
    );
    onUpdateWeeklySchedule(client.id, updated);
  };

  const handleAddExerciseToDay = (item: CatalogExercise) => {
    const newEx: WorkoutPlanExercise = {
      id: `coach-ex-${Date.now()}`,
      name: item.name,
      muscleGroup: item.subMuscle,
      setsReps: item.defaultSetsReps,
    };
    const sessionMins = inferSessionDuration(client.weeklySchedule);
    updateActiveSplitDay((day) => ({
      ...day,
      isRest: false,
      focus: day.isRest ? item.category : day.focus,
      durationMin: day.durationMin > 0 ? day.durationMin : sessionMins,
      exercises: [...day.exercises, newEx],
    }));
    setScreen('workouts');
    onShowToast(`Added ${item.name}`);
  };

  const handleAutoAddBodyLifts = () => {
    if (suggestedBodyLifts.length === 0) return;
    const sessionMins = inferSessionDuration(client.weeklySchedule);
    const items: WorkoutPlanExercise[] = suggestedBodyLifts.map((item, idx) => ({
      id: `coach-bm-${Date.now()}-${idx}`,
      name: item.name,
      muscleGroup: item.subMuscle,
      setsReps: item.defaultSetsReps,
    }));
    updateActiveSplitDay((day) => ({
      ...day,
      isRest: false,
      focus: day.isRest
        ? selectedMuscles.map((id) => BODY_MUSCLE_META[id].label).slice(0, 2).join(' & ') || 'Strength'
        : day.focus,
      durationMin: day.durationMin > 0 ? day.durationMin : sessionMins,
      exercises: [...day.exercises, ...items],
    }));
    setScreen('workouts');
    onShowToast(`Added ${items.length} ${items.length === 1 ? 'lift' : 'lifts'} to ${activeSplitDay?.dayShort}`);
  };

  const handleSendDirectMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = messageDraft.trim();
    if (!trimmed || sendingMessage) return;
    setSendingMessage(true);
    try {
      await onSendMessage(client.id, trimmed);
      setMessageDraft((current) => current.trim() === trimmed ? '' : current);
    } catch {
      /* The persisted-send handler reports the error; leave the draft in place. */
    } finally {
      setSendingMessage(false);
    }
  };

  const DaySelectorStrip = (
    <div className="grid grid-cols-7 gap-1 min-w-0 py-0.5">
      {client.days7.map((d, idx) => {
        const isSelected = idx === selectedDayIdx;
        const isToday = idx === client.days7.length - 1;
        const dayKcal = d.meals.reduce((s, m) => s + m.kcal, 0);
        const pct = Math.min(1, dayKcal / Math.max(1, client.kcalTarget));
        return (
          <button
            key={d.dateISO}
            type="button"
            onClick={() => handleSelectDay(idx)}
            className={`min-w-0 w-full min-h-[44px] py-1.5 px-0.5 rounded-2xl flex flex-col items-center justify-center gap-1 transition-colors ${
              isSelected
                ? 'bg-primary text-on-primary'
                : 'bg-surface border border-outline-variant/80 text-on-surface hover:bg-surface-container-low'
            }`}
          >
            <span
              className={`font-label text-[10px] font-medium ${
                isSelected ? 'text-on-primary/75' : 'text-on-surface-variant'
              }`}
            >
              {isToday ? 'Today' : d.weekdayShort[0]}
            </span>
            <span className="font-mono text-xs font-semibold tabular-nums">
              {d.shortDate.split(' ')[1] || d.shortDate}
            </span>
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                pct >= 0.8
                  ? 'bg-brand-green'
                  : dayKcal > 0
                  ? 'bg-brand-coral'
                  : 'bg-outline-variant'
              }`}
              aria-hidden="true"
            />
          </button>
        );
      })}
    </div>
  );

  // =========================================================================
  // SUB-PAGE: CLIENT PROGRESS (Screen 3)
  // =========================================================================
  if (screen === 'progress') {
    return (
      <CoachClientProgressView
        client={client}
        coachName={coachName}
        coachAvatarUrl={coachAvatarUrl}
        onBack={() => setScreen('overview')}
        onOpenWorkoutLog={() => setScreen('workouts')}
        onEditOutdoorGoals={() => {
          setOutdoorReturnScreen('progress');
          setScreen('edit-outdoor');
        }}
        onMarkReviewed={onMarkReviewed}
        onRequestPhoto={onRequestPhoto}
        onShowToast={onShowToast}
      />
    );
  }

  // =========================================================================
  // SUB-PAGE: EDIT NUTRITION PLAN (Screen 4)
  // =========================================================================
  if (screen === 'edit-nutrition') {
    return (
      <CoachEditNutritionPlanView
        client={client}
        coachRecipes={coachRecipes}
        onBack={() => setScreen('overview')}
        onSave={(updates) => {
          onSaveNutritionPlan(client.id, updates);
          setScreen('overview');
        }}
        onShowToast={onShowToast}
      />
    );
  }

  // =========================================================================
  // SUB-PAGE: EDIT OUTDOOR GOALS
  // =========================================================================
  if (screen === 'edit-outdoor') {
    return (
      <CoachEditOutdoorGoalsView
        client={client}
        onBack={() => setScreen(outdoorReturnScreen)}
        onSave={(updates) => {
          onSaveOutdoorGoals(client.id, updates);
          setScreen(outdoorReturnScreen);
        }}
      />
    );
  }

  // =========================================================================
  // SUB-PAGE: EDIT WORKOUT PLAN (Screen 5)
  // =========================================================================
  if (screen === 'edit-workout') {
    return (
      <CoachEditWorkoutPlanView
        client={client}
        onBack={() => setScreen('overview')}
        onSave={(updates) => {
          onSaveWorkoutPlan(client.id, updates);
          setScreen('overview');
        }}
        onShowToast={onShowToast}
      />
    );
  }

  // =========================================================================
  // SUB-PAGE: CLIENT ASSIGNED MEAL RECIPE DETAIL
  // =========================================================================
  if (screen === 'meal-detail' && selectedNutritionMealId) {
    const rawMeal = (client.prescribedMeals ?? []).find(
      (m) => m.id === selectedNutritionMealId
    );
    if (rawMeal) {
      const resolved = resolvePrescribedMealWithRecipe(rawMeal, coachRecipes);
      const slotMeta = MEAL_SLOT_META.find((s) => s.slot === resolved.slot);
      const recipeItem: CoachRecipeItem = {
        id: resolved.recipeId ?? resolved.id,
        name: resolved.title,
        category: slotToRecipeCategory(resolved.slot),
        prepMinutes: resolved.prepMinutes ?? 15,
        serving: resolved.serving ?? '1 serving',
        kcal: resolved.kcal,
        protein: resolved.protein,
        carbs: resolved.carbs,
        fat: resolved.fat,
        fibre: resolved.fibre,
        ingredientsSummary: resolved.itemsSummary,
        prepSteps: resolved.prepSteps,
        youtubeUrl: resolved.youtubeUrl,
        imageUrl: resolved.imageUrl,
        coachNote: resolved.coachTip || client.coachNote || '',
        accentTone: 'lime',
        assignedClientIds: [client.id],
      };

      return (
        <CoachRecipeDetailView
          key={`${resolved.id}-${resolved.imageUrl ?? 'no-img'}`}
          recipe={recipeItem}
          backLabel="Back to Nutrition Log"
          subtitleOverride={`${client.name} · ${slotMeta?.label ?? 'Meal'}`}
          editButtonLabel="Edit Plan"
          onBack={() => {
            setSelectedNutritionMealId(null);
            setScreen('nutrition');
          }}
          onEdit={() => {
            setSelectedNutritionMealId(null);
            setScreen('edit-nutrition');
          }}
          onUpdateRecipe={(updatedRecipe) => {
            const nextMeals = (client.prescribedMeals ?? []).map((m) =>
              m.id === rawMeal.id
                ? {
                    ...m,
                    recipeId: updatedRecipe.id,
                    title: updatedRecipe.name,
                    itemsSummary: updatedRecipe.ingredientsSummary,
                    prepMinutes: updatedRecipe.prepMinutes,
                    serving: updatedRecipe.serving,
                    prepSteps: updatedRecipe.prepSteps,
                    youtubeUrl: updatedRecipe.youtubeUrl,
                    imageUrl: updatedRecipe.imageUrl,
                    kcal: updatedRecipe.kcal,
                    protein: updatedRecipe.protein,
                    carbs: updatedRecipe.carbs,
                    fat: updatedRecipe.fat,
                    fibre: updatedRecipe.fibre,
                    coachTip: updatedRecipe.coachNote,
                  }
                : m
            );
            onSaveNutritionPlan(client.id, {
              planName: overviewStats.nutritionTitle,
              mealsPerDay: (client.mealsPerDay ?? 4) as 3 | 4 | 5,
              kcalTarget: client.kcalTarget,
              proteinTarget: client.proteinTarget,
              carbsTarget: client.carbsTarget,
              fatTarget: client.fatTarget,
              fibreTarget: client.fibreTarget,
              waterTargetMl: client.waterTargetMl,
              dailyStepsGoal: client.dailyStepsGoal,
              dailyDistanceGoalKm: client.dailyDistanceGoalKm,
              weeklyOutdoorDays: client.weeklyOutdoorDays,
              coachNote: client.coachNote,
              prescribedMeals: nextMeals,
            });
          }}
          onShowToast={onShowToast}
        />
      );
    }
  }

  // =========================================================================
  // PAGE 1: CLIENT DETAIL OVERVIEW (Screen 2)
  // =========================================================================
  if (screen === 'overview') {
    const showPhoto = Boolean(client.avatarUrl) && !avatarFailed;
    const weekSuffix = client.weekLabel ? ` · ${client.weekLabel}` : '';
    const latestW = overviewStats.latestCompletedDay?.workout;
    const isLatestToday =
      overviewStats.latestCompletedDay?.dateISO === overviewStats.todayLog?.dateISO;

    const statusToneClass =
      client.status === 'review'
        ? 'text-brand-coral'
        : client.status === 'ontrack'
        ? 'text-brand-green'
        : 'text-on-surface-variant';

    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col">
        <div className="w-full max-w-md lg:max-w-4xl mx-auto flex-1 flex flex-col">
          {/* Contextual Header */}
          <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 border-b border-outline-variant/70 flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to clients"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant/80 text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <div className="flex flex-col min-w-0">
                <h1 className="font-headline text-lg sm:text-xl font-bold text-on-surface truncate leading-tight">
                  {client.name}
                </h1>
                <span className={`font-label text-xs font-semibold ${statusToneClass} truncate`}>
                  {client.isLiveUserSync ? `Live App Sync · ${client.statusLabel}` : client.statusLabel}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {client.status === 'review' && (
                <button
                  type="button"
                  onClick={() => onMarkReviewed(client.id)}
                  className="min-h-11 px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all whitespace-nowrap"
                >
                  Reviewed
                </button>
              )}
              <button
                type="button"
                onClick={() => setScreen('messages')}
                aria-label="Client messages"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant/80 text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
              >
                <MessageSquare className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            </div>
          </header>

          {/* Main Content */}
          <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.75rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
            {client.hasSharedData === false && (
              <div className="rounded-2xl bg-surface-container-low border border-outline-variant/80 px-4 py-3 flex items-start gap-3">
                <span className="w-8 h-8 rounded-full bg-surface border border-outline-variant flex items-center justify-center shrink-0 mt-0.5">
                  <Lock className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                </span>
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-title text-sm font-semibold text-on-surface">
                    Client hasn’t shared tracking data yet
                  </span>
                  <span className="font-body text-xs text-on-surface-variant leading-relaxed">
                    {client.name.split(' ')[0]} can enable sharing from Profile → Privacy. You can still assign nutrition plans, workout splits, and send messages anytime.
                  </span>
                </div>
              </div>
            )}
            {/* Client Snapshot Card (Taps -> Progress Page) */}
            <button
              type="button"
              onClick={() => setScreen('progress')}
              className="w-full rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/50 active:scale-[0.995] transition-all"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                {showPhoto ? (
                  <img
                    src={client.avatarUrl}
                    alt={client.name}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-14 h-14 rounded-full object-cover shrink-0 border border-outline-variant/80"
                  />
                ) : (
                  <div
                    className={`w-14 h-14 rounded-full border ${AVATAR_TONE_CLASSES[client.avatarTone]} font-title text-base font-bold flex items-center justify-center shrink-0`}
                  >
                    {client.initials}
                  </div>
                )}
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                    {client.goalLabel}
                    {!client.goalLabel.includes('Week') && weekSuffix ? weekSuffix : ''}
                  </span>
                  <span className="font-body text-sm text-on-surface-variant tabular-nums truncate">
                    {client.currentWeightKg > 0
                      ? `${client.currentWeightKg.toFixed(1)} kg (${overviewStats.weightDeltaStr})`
                      : 'Weight not set'}{' '}
                    · {overviewStats.displayWaterL} / {overviewStats.targetWaterL} L
                  </span>
                  <span className="font-label text-xs text-on-surface-variant truncate">
                    {client.dietPreference} · {client.streakDays ?? 0}-day streak
                  </span>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
            </button>

            <div className="flex flex-col gap-4 lg:grid lg:grid-cols-2 lg:items-start">
              {/* Assigned Nutrition Plan Card */}
              <section
                aria-label="Assigned nutrition plan"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-col min-w-0">
                    <h2 className="font-title text-[15px] font-semibold text-on-surface">
                      Nutrition Plan
                    </h2>
                    <span className="font-label text-xs text-on-surface-variant truncate">
                      {overviewStats.nutritionTitle}
                      {overviewStats.mealsPerDay > 0
                        ? ` · ${overviewStats.mealsPerDay} meals/day`
                        : ' · No meals assigned'}
                      {weekSuffix}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setScreen('edit-nutrition')}
                    className="inline-flex items-center gap-1 min-h-11 px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors shrink-0"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit Plan</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setScreen('nutrition')}
                  className="grid grid-cols-[auto_1fr] items-center gap-4 text-left group"
                >
                  <MacroConcentricRings
                    protein={overviewStats.todayTotals.protein}
                    proteinGoal={client.proteinTarget}
                    carbs={overviewStats.todayTotals.carbs}
                    carbsGoal={client.carbsTarget}
                    fat={overviewStats.todayTotals.fat}
                    fatGoal={client.fatTarget}
                    kcal={overviewStats.todayTotals.kcal}
                    kcalGoal={client.kcalTarget}
                  />

                  <div className="flex flex-col gap-2 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-macro-carbs shrink-0" />
                        <span className="font-label text-xs font-semibold text-on-surface">
                          Carbs
                        </span>
                      </span>
                      <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                        {overviewStats.todayTotals.carbs} / {client.carbsTarget}g
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-macro-protein shrink-0" />
                        <span className="font-label text-xs font-semibold text-on-surface">
                          Protein
                        </span>
                      </span>
                      <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                        {overviewStats.todayTotals.protein} / {client.proteinTarget}g
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-macro-fat shrink-0" />
                        <span className="font-label text-xs font-semibold text-on-surface">
                          Fat
                        </span>
                      </span>
                      <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                        {overviewStats.todayTotals.fat} / {client.fatTarget}g
                      </span>
                    </div>
                  </div>
                </button>

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-outline-variant/60">
                  <span className="font-label text-xs text-on-surface-variant truncate">
                    Assigned: {overviewStats.assignedSlotsText}
                  </span>
                  <button
                    type="button"
                    onClick={() => setScreen('nutrition')}
                    className="min-h-11 px-2 -mr-2 inline-flex items-center gap-0.5 font-label text-xs font-semibold text-on-surface hover:underline shrink-0"
                  >
                    <span>Meals</span>
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </section>

              {/* Assigned Workout Plan Card */}
              <section
                aria-label="Assigned workout plan"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-col min-w-0">
                    <h2 className="font-title text-[15px] font-semibold text-on-surface">
                      Workout Plan
                    </h2>
                    <span className="font-label text-xs text-on-surface-variant truncate">
                      {overviewStats.workoutTitle}
                      {weekSuffix}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setScreen('edit-workout')}
                    className="inline-flex items-center gap-1 min-h-11 px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors shrink-0"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit Plan</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setScreen('workouts')}
                  className="w-full flex items-center justify-between gap-2 text-left rounded-2xl bg-surface-container-low border border-outline-variant/60 px-3 py-2.5 hover:bg-surface-container transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {latestW ? (
                      <span className="w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                        <Check className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
                      </span>
                    ) : (
                      <span className="w-7 h-7 rounded-full bg-surface border border-outline-variant text-on-surface-variant flex items-center justify-center shrink-0">
                        <Dumbbell className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    )}
                    <div className="flex flex-col min-w-0">
                      <span className="font-body text-sm font-medium text-on-surface truncate">
                        {latestW
                          ? latestW.focusHeadline
                          : overviewStats.todayScheduled && !overviewStats.todayScheduled.isRest
                          ? `${overviewStats.todayScheduled.dayName} — ${overviewStats.todayScheduled.focus}`
                          : client.weeklySchedule.length === 0
                          ? 'No workout plan assigned yet'
                          : 'Rest & Active Recovery'}
                      </span>
                      <span className="font-label text-xs text-on-surface-variant tabular-nums truncate">
                        {latestW
                          ? `${isLatestToday ? 'Completed today' : overviewStats.latestCompletedDay?.shortDate} · ${latestW.durationMinutes} min · ${latestW.exercises.length} exercises`
                          : client.weeklySchedule.length === 0
                          ? 'Tap Edit Plan to assign a workout split'
                          : 'Tap to inspect 7-day log & split'}
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                </button>

                {overviewStats.splitTiles.length > 0 && (
                  <div
                    className={`grid gap-1.5 pt-2.5 border-t border-outline-variant/60 ${
                      overviewStats.splitTiles.length === 1
                        ? 'grid-cols-1'
                        : overviewStats.splitTiles.length === 2
                        ? 'grid-cols-2'
                        : overviewStats.splitTiles.length === 3
                        ? 'grid-cols-3'
                        : overviewStats.splitTiles.length >= 5
                        ? 'grid-cols-3 sm:grid-cols-6'
                        : 'grid-cols-2 min-[380px]:grid-cols-4'
                    }`}
                  >
                    {overviewStats.splitTiles.map((tile) => (
                      <button
                        key={tile.key}
                        type="button"
                        onClick={() => {
                          setSelectedSplitDayIdx(tile.dayIndex);
                          setScreen('workouts');
                        }}
                        className={`min-w-0 min-h-11 overflow-hidden inline-flex flex-col items-center justify-center py-1.5 px-2 rounded-xl font-label transition-colors active:scale-95 ${
                          tile.done
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                        }`}
                      >
                        <span className="text-[10px] opacity-75 leading-none">{tile.dayShort}</span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold truncate max-w-full mt-0.5">
                          <span className="truncate">{tile.label}</span>
                          {tile.done && <Check className="w-3 h-3 shrink-0" aria-hidden="true" />}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Outdoor Activity Goals Card */}
            <section
              aria-label="Outdoor goals"
              className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-full bg-brand-green/15 text-brand-green flex items-center justify-center shrink-0">
                    <Footprints className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col min-w-0">
                    <h2 className="font-title text-[15px] font-semibold text-on-surface leading-tight">
                      Outdoor Goals
                    </h2>
                    <span className="font-label text-xs text-on-surface-variant truncate">
                      Daily steps, distance &amp; weekly target
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setOutdoorReturnScreen('overview');
                    setScreen('edit-outdoor');
                  }}
                  className="inline-flex items-center gap-1 min-h-11 px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors shrink-0"
                >
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Edit Goals</span>
                </button>
              </div>

              <div className="grid grid-cols-3 divide-x divide-outline-variant/70 pt-2.5 border-t border-outline-variant/60">
                <div className="pr-2 min-w-0">
                  <div className="font-label text-[11px] font-medium text-on-surface-variant">
                    Daily steps
                  </div>
                  <div className="font-mono text-sm font-semibold text-on-surface tabular-nums truncate mt-0.5">
                    {(client.dailyStepsGoal && client.dailyStepsGoal >= 1000
                      ? client.dailyStepsGoal
                      : 8000
                    ).toLocaleString()}
                  </div>
                </div>
                <div className="px-2.5 min-w-0">
                  <div className="font-label text-[11px] font-medium text-on-surface-variant">
                    Daily dist
                  </div>
                  <div className="font-mono text-sm font-semibold text-on-surface tabular-nums truncate mt-0.5">
                    {(client.dailyDistanceGoalKm && client.dailyDistanceGoalKm >= 0.5
                      ? client.dailyDistanceGoalKm
                      : 5
                    ).toFixed(1)}{' '}
                    km
                  </div>
                </div>
                <div className="pl-2.5 min-w-0">
                  <div className="font-label text-[11px] font-medium text-on-surface-variant">
                    Outdoor days
                  </div>
                  <div className="font-mono text-sm font-semibold text-brand-green tabular-nums truncate mt-0.5">
                    {client.weeklyOutdoorDays && client.weeklyOutdoorDays >= 1
                      ? Math.min(7, client.weeklyOutdoorDays)
                      : 4}{' '}
                    d/wk
                  </div>
                </div>
              </div>

              {client.sharedWorkouts && (() => {
                const weekDates = new Set(client.days7.map((d) => d.dateISO));
                const todayISO = client.days7[client.days7.length - 1]?.dateISO ?? '';
                const weekOutdoor = (client.outdoorSessions ?? []).filter((s) => weekDates.has(s.dateISO));
                const todayDist = weekOutdoor
                  .filter((s) => s.dateISO === todayISO)
                  .reduce((sum, s) => sum + s.distanceKm, 0);
                const activeDays = new Set(weekOutdoor.map((s) => s.dateISO)).size;
                const weeklyTarget =
                  client.weeklyOutdoorDays && client.weeklyOutdoorDays >= 1
                    ? Math.min(7, client.weeklyOutdoorDays)
                    : 4;
                return (
                  <button
                    type="button"
                    onClick={() => setScreen('progress')}
                    className="pt-2 border-t border-outline-variant/60 flex items-center justify-between gap-2 text-left hover:opacity-80 transition-opacity"
                  >
                    <span className="font-label text-xs text-on-surface-variant tabular-nums truncate">
                      {weekOutdoor.length > 0
                        ? `Today ${todayDist.toFixed(1)} km · ${activeDays}/${weeklyTarget} active days this week`
                        : 'No outdoor sessions logged this week yet'}
                    </span>
                    <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                  </button>
                );
              })()}
            </section>

            {/* AI Summary Card */}
            <section
              aria-label="AI client summary"
              className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col">
                    <h2 className="font-title text-[15px] font-semibold text-on-surface leading-tight">
                      AI Summary
                    </h2>
                    <span className="font-label text-xs text-on-surface-variant">
                      {aiRefreshedLabel}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={aiLoading}
                    onClick={handleRunAIAnalysis}
                    aria-label="Refresh AI summary"
                    className="inline-flex items-center gap-1 min-h-11 px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors disabled:opacity-60 shrink-0"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${aiLoading ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{aiLoading ? 'Refreshing' : 'Refresh'}</span>
                  </button>
                </div>
              </div>

              {aiError && (
                <p className="rounded-2xl bg-brand-coral/10 border border-brand-coral/35 px-3 py-2 text-xs text-on-surface">
                  {aiError}
                </p>
              )}

              <ul className="flex flex-col gap-2 pt-2.5 border-t border-outline-variant/60">
                <li className="flex items-start gap-2">
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-brand-green mt-2 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="font-body text-sm text-on-surface-variant">
                    <strong className="text-on-surface font-semibold">Nutrition:</strong>{' '}
                    {aiAnalysis?.nutritionInsights[0] ??
                      (client.proteinTarget > 0 || client.kcalTarget > 0
                        ? `${overviewStats.todayTotals.protein} / ${client.proteinTarget}g protein logged with ${overviewStats.remainingKcal.toLocaleString()} kcal remaining today.`
                        : 'No nutrition targets set yet.')}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-primary mt-2 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="font-body text-sm text-on-surface-variant">
                    <strong className="text-on-surface font-semibold">Training:</strong>{' '}
                    {aiAnalysis?.workoutInsights[0] ??
                      ((client.streakDays ?? 0) > 0 || latestW
                        ? `${client.streakDays ?? 0}-day streak active${
                            latestW ? `; ${latestW.focusHeadline} finished in ${latestW.durationMinutes} min` : ''
                          }${overviewStats.latestPr ? ` (${overviewStats.latestPr.bestText})` : ''}.`
                        : 'No workouts logged yet.')}
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-brand-sky mt-2 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="font-body text-sm text-on-surface-variant">
                    <strong className="text-on-surface font-semibold">Next step:</strong>{' '}
                    {aiAnalysis?.recommendedTargets.rationale ??
                      (client.coachNote || 'Tap Edit Plan to assign targets or meals.')}
                  </span>
                </li>
              </ul>

              <div className="flex items-center justify-between gap-2 flex-wrap pt-2 border-t border-outline-variant/60">
                <button
                  type="button"
                  onClick={() => setScreen('ai')}
                  className="min-h-11 px-1.5 -ml-1.5 rounded-lg inline-flex items-center gap-1.5 font-label text-xs font-semibold text-primary hover:underline"
                >
                  <Sparkles className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  <span>Open AI Coach Chat</span>
                </button>
                {aiAnalysis && (
                  <button
                    type="button"
                    onClick={handleApplyAITargets}
                    className="min-h-11 px-3.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary shrink-0"
                  >
                    Apply AI Targets
                  </button>
                )}
              </div>
            </section>
          </main>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PAGE 2: CLIENT NUTRITION & DIARY (7-day meals diary)
  // =========================================================================
  if (screen === 'nutrition' && selectedDay) {
    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col">
        <div className="w-full max-w-md lg:max-w-4xl mx-auto flex-1 flex flex-col">
          <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 border-b border-outline-variant/70 flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setScreen('overview')}
                aria-label="Back to client overview"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant/80 text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <div className="flex flex-col min-w-0">
                <h1 className="font-headline text-lg sm:text-xl font-bold text-on-surface truncate leading-tight">
                  Nutrition Log
                </h1>
                <p className="font-body text-xs text-on-surface-variant truncate">
                  {client.name} · {selectedDay.weekdayShort}, {selectedDay.shortDate}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setScreen('edit-nutrition')}
              className="min-h-11 px-4 py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary whitespace-nowrap shrink-0"
            >
              Edit Plan
            </button>
          </header>

          <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.75rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
            {client.sharedNutrition === false && (
              <div className="rounded-2xl bg-surface-container-low border border-outline-variant/80 px-3.5 py-2.5 flex items-center gap-2.5">
                <Lock className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                <span className="font-body text-xs text-on-surface-variant">
                  Nutrition and body logs are currently private for this client.
                </span>
              </div>
            )}
            {DaySelectorStrip}

            {/* Concentric Rings + Progress Bars */}
            <section className="rounded-3xl bg-surface border border-outline-variant/80 p-4 flex items-center gap-3 sm:gap-4 flex-wrap min-[350px]:flex-nowrap">
              <MacroConcentricRings
                protein={selectedDayTotals.protein}
                proteinGoal={client.proteinTarget}
                carbs={selectedDayTotals.carbs}
                carbsGoal={client.carbsTarget}
                fat={selectedDayTotals.fat}
                fatGoal={client.fatTarget}
                kcal={selectedDayTotals.kcal}
                kcalGoal={client.kcalTarget}
              />

              <div className="flex-1 flex flex-col gap-2.5 tabular-nums min-w-0">
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-label font-semibold text-on-surface">Protein</span>
                    <span className="font-mono text-on-surface-variant">
                      {selectedDayTotals.protein} / {client.proteinTarget} g
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-surface-container-high overflow-hidden">
                    <div
                      className="h-full rounded-full bg-macro-protein"
                      style={{
                        width: `${Math.min(100, Math.round((selectedDayTotals.protein / Math.max(1, client.proteinTarget)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-label font-semibold text-on-surface">Carbs</span>
                    <span className="font-mono text-on-surface-variant">
                      {selectedDayTotals.carbs} / {client.carbsTarget} g
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-surface-container-high overflow-hidden">
                    <div
                      className="h-full rounded-full bg-macro-carbs"
                      style={{
                        width: `${Math.min(100, Math.round((selectedDayTotals.carbs / Math.max(1, client.carbsTarget)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-label font-semibold text-on-surface">Fat</span>
                    <span className="font-mono text-on-surface-variant">
                      {selectedDayTotals.fat} / {client.fatTarget} g
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-surface-container-high overflow-hidden">
                    <div
                      className="h-full rounded-full bg-macro-fat"
                      style={{
                        width: `${Math.min(100, Math.round((selectedDayTotals.fat / Math.max(1, client.fatTarget)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-on-surface-variant pt-0.5">
                  <span>Fibre: {selectedDayTotals.fibre}/{client.fibreTarget}g</span>
                  <span className="inline-flex items-center gap-1 text-brand-blue font-semibold">
                    <Droplets className="w-3.5 h-3.5" aria-hidden="true" />
                    {(selectedDay.waterMl / 1000).toFixed(1)}/{(client.waterTargetMl / 1000).toFixed(1)}L
                  </span>
                </div>
              </div>
            </section>

            {/* Client Logged Food Diary */}
            <section className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-base font-semibold text-on-surface">
                  Meals Logged
                </h2>
                <span className="font-label text-xs text-on-surface-variant tabular-nums">
                  {selectedDay.meals.length} entries
                </span>
              </div>

              {MEAL_SLOT_META.map(({ slot, label, Icon }) => {
                const slotMeals = selectedDay.meals.filter((m) => m.slot === slot);
                const slotKcal = slotMeals.reduce((s, m) => s + m.kcal, 0);
                const slotOptions = (client.prescribedMeals ?? []).filter((m) => m.slot === slot);
                return (
                  <div
                    key={slot}
                    className="rounded-3xl bg-surface border border-outline-variant/80 p-4 flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <Icon className="w-6 h-6" />
                        <span className="font-title text-[15px] font-semibold text-on-surface">
                          {label}
                        </span>
                      </div>
                      <span className="font-mono text-xs font-semibold text-on-surface-variant tabular-nums">
                        {slotKcal > 0 ? `${slotKcal} kcal` : 'Not logged'}
                      </span>
                    </div>

                    {slotMeals.map((meal) => (
                      <div
                        key={meal.id}
                        className="rounded-2xl bg-surface-container-low px-3.5 py-2.5 flex items-start justify-between gap-3"
                      >
                        <div className="flex flex-col min-w-0">
                          <span className="font-title text-sm font-semibold text-on-surface truncate">
                            {meal.title}
                          </span>
                          <span className="font-body text-xs text-on-surface-variant">
                            {meal.itemsSummary}
                          </span>
                        </div>
                        <div className="flex flex-col items-end shrink-0 tabular-nums">
                          <span className="font-mono text-xs font-bold text-on-surface">
                            {meal.kcal} kcal
                          </span>
                          <span className="font-mono text-[11px] text-on-surface-variant">
                            {meal.protein}P · {meal.carbs}C · {meal.fat}F
                          </span>
                        </div>
                      </div>
                    ))}

                    {slotOptions.length > 0 && (
                      <div className="pt-2.5 border-t border-outline-variant/60 flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-label text-[11px] font-semibold text-brand-blue-dark">
                            Coach picks for client ({slotOptions.length} · tap to view)
                          </span>
                          <button
                            type="button"
                            onClick={() => setScreen('edit-nutrition')}
                            className="min-h-11 px-2.5 -mr-2.5 rounded-lg font-label text-[11px] font-semibold text-on-surface-variant hover:text-on-surface shrink-0"
                          >
                            Edit
                          </button>
                        </div>
                        <div className="flex flex-col gap-1.5">
                          {slotOptions.map((opt) => {
                            const resolved = resolvePrescribedMealWithRecipe(opt, coachRecipes);
                            const hasVideo = Boolean(normalizeExternalHttpUrl(resolved.youtubeUrl));
                            const showThumb = Boolean(resolved.imageUrl) && !brokenMealImgs[opt.id];
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  setSelectedNutritionMealId(opt.id);
                                  setScreen('meal-detail');
                                }}
                                className="w-full rounded-2xl bg-water-tint/45 border border-brand-sky/30 px-3 py-2 flex items-center justify-between gap-3 text-left hover:bg-water-tint/70 active:scale-[0.99] transition-all"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {showThumb ? (
                                    <img
                                      src={resolved.imageUrl}
                                      alt={resolved.title}
                                      referrerPolicy="no-referrer"
                                      onError={() =>
                                        setBrokenMealImgs((prev) => ({ ...prev, [opt.id]: true }))
                                      }
                                      className="w-10 h-10 rounded-xl object-cover border border-outline-variant/60 shrink-0"
                                    />
                                  ) : (
                                    <div className="w-10 h-10 rounded-xl bg-surface border border-outline-variant/70 flex items-center justify-center text-on-surface-variant shrink-0">
                                      <UtensilsCrossed className="w-4 h-4" aria-hidden="true" />
                                    </div>
                                  )}
                                  <div className="flex flex-col min-w-0">
                                    <span className="font-title text-[13px] font-semibold text-on-surface truncate">
                                      {resolved.title}
                                    </span>
                                    <span className="font-mono text-[11px] text-on-surface-variant tabular-nums truncate">
                                      {resolved.kcal} kcal · {resolved.protein}P · {resolved.carbs}C ·{' '}
                                      {resolved.fat}F
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  {hasVideo && (
                                    <span className="inline-flex items-center gap-1 font-label text-[11px] font-semibold text-brand-coral">
                                      <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                                      <span>Video</span>
                                    </span>
                                  )}
                                  <ChevronRight
                                    className="w-4 h-4 text-on-surface-variant"
                                    aria-hidden="true"
                                  />
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </section>

            {/* Dietitian Note for Day */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                onUpdateDayComment(client.id, selectedDay.dateISO, dayCommentDraft);
              }}
              className="rounded-3xl bg-surface border border-outline-variant/80 p-4 flex flex-col gap-2"
            >
              <label
                htmlFor="day-dietitian-note"
                className="font-title text-sm font-semibold text-on-surface"
              >
                Coach Note for {selectedDay.shortDate}
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="day-dietitian-note"
                  type="text"
                  value={dayCommentDraft}
                  onChange={(e) => setDayCommentDraft(e.target.value)}
                  placeholder="Leave feedback on today's meals or macros..."
                  className="flex-1 min-w-0 min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                />
                <button
                  type="submit"
                  className="min-h-11 px-4 rounded-xl bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary whitespace-nowrap"
                >
                  Save
                </button>
              </div>
            </form>

            <button
              type="button"
              onClick={() => setScreen('ai')}
              className="w-full min-h-12 rounded-full bg-surface border border-outline-variant font-label text-sm font-semibold text-on-surface flex items-center justify-center gap-2 hover:bg-surface-container-low"
            >
              <Sparkles className="w-4 h-4 text-primary" aria-hidden="true" />
              <span>Ask AI Dietitian about {client.name}</span>
            </button>
          </main>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PAGE 4: CLIENT WORKOUTS & WEEKLY SPLIT
  // =========================================================================
  if (screen === 'workouts') {
    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col">
        <div className="w-full max-w-md lg:max-w-4xl mx-auto flex-1 flex flex-col">
          <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 border-b border-outline-variant/70 flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setScreen('overview')}
                aria-label="Back to client overview"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant/80 text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <div className="flex flex-col min-w-0">
                <h1 className="font-headline text-lg sm:text-xl font-bold text-on-surface truncate">
                  Workouts &amp; Log
                </h1>
                <p className="font-body text-xs text-on-surface-variant truncate">
                  {client.name} · {client.planName}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setScreen('edit-workout')}
              className="min-h-11 px-4 py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary whitespace-nowrap shrink-0"
            >
              Edit Plan
            </button>
          </header>

          <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.75rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
            {client.sharedWorkouts === false && (
              <div className="rounded-2xl bg-surface-container-low border border-outline-variant/80 px-3.5 py-2.5 flex items-center gap-2.5">
                <Lock className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                <span className="font-body text-xs text-on-surface-variant">
                  Completed workouts and exercise progress are currently private for this client.
                </span>
              </div>
            )}
            {/* Weekly Program Strip */}
            <section className="rounded-3xl bg-surface border border-outline-variant/80 p-4 flex flex-col gap-3.5">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-base font-semibold text-on-surface">
                  Weekly Split
                </h2>
                <span className="font-label text-xs text-on-surface-variant">
                  Tap day to inspect
                </span>
              </div>

              <div className="grid grid-cols-7 gap-1 min-w-0">
                {WEEKDAY_ORDER.map((dayIdx) => {
                  const dayObj = client.weeklySchedule.find((d) => d.dayIndex === dayIdx);
                  const active = selectedSplitDayIdx === dayIdx;
                  return (
                    <button
                      key={dayIdx}
                      type="button"
                      onClick={() => setSelectedSplitDayIdx(dayIdx)}
                      className={`min-w-0 w-full min-h-11 px-0.5 py-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 overflow-hidden transition-colors ${
                        active
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-surface-container-low border-outline-variant/70 text-on-surface hover:bg-surface-container'
                      }`}
                    >
                      <span className="font-label text-[10px] sm:text-[11px] leading-tight font-semibold whitespace-nowrap">
                        {dayObj?.dayShort ?? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dayIdx]}
                      </span>
                      <span
                        className={`text-[10px] leading-tight font-medium whitespace-nowrap ${
                          active
                            ? 'text-on-primary/80'
                            : dayObj?.isRest
                            ? 'text-on-surface-variant'
                            : 'text-primary'
                        }`}
                      >
                        {!dayObj ? '—' : dayObj.isRest ? 'Rest' : `${dayObj.exercises.length} ex`}
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeSplitDay ? (
                <div className="rounded-2xl bg-surface-container-low p-3.5 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-sm font-semibold text-on-surface truncate">
                        {activeSplitDay.dayName} · {activeSplitDay.focus}
                      </span>
                      <span className="font-body text-xs text-on-surface-variant tabular-nums">
                        {activeSplitDay.isRest
                          ? 'Rest & recovery'
                          : `${activeSplitDay.durationMin} min · ${activeSplitDay.exercises.length} exercises`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveSplitDay((day) => ({
                          ...day,
                          isRest: !day.isRest,
                          focus: !day.isRest ? 'Rest & Recovery' : 'Strength Session',
                          durationMin: !day.isRest ? 0 : 45,
                        }))
                      }
                      className="min-h-11 px-3 py-1.5 rounded-full bg-surface border border-outline-variant font-label text-xs font-semibold text-on-surface whitespace-nowrap shrink-0"
                    >
                      {activeSplitDay.isRest ? 'Set Training' : 'Set Rest'}
                    </button>
                  </div>

                  {!activeSplitDay.isRest && (
                    <div className="flex flex-col gap-2">
                      {activeSplitDay.exercises.map((ex) => (
                        <div
                          key={ex.id}
                          className="rounded-xl bg-surface border border-outline-variant/70 px-3 py-2.5 flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setInspectedExercise({
                                name: ex.name,
                                setsReps: ex.setsReps,
                                muscleGroup: ex.muscleGroup,
                                returnTo: 'workouts',
                              });
                              setScreen('exercise-guide');
                            }}
                            aria-label={`Open exercise guide for ${ex.name}`}
                            className="flex-1 min-w-0 min-h-11 text-left group flex items-center gap-2 rounded-lg -mx-1 px-1.5 py-0.5 hover:bg-surface-container-low/70 transition-colors"
                          >
                            <div className="flex flex-col min-w-0 flex-1">
                              <span className="font-title text-sm font-semibold text-on-surface group-hover:text-brand-green transition-colors truncate">
                                {ex.name}
                              </span>
                              <span className="font-body text-xs text-on-surface-variant truncate">
                                {ex.muscleGroup} · View guide
                              </span>
                            </div>
                            <ChevronRight
                              className="w-4 h-4 text-on-surface-variant/70 group-hover:text-brand-green shrink-0 transition-colors"
                              aria-hidden="true"
                            />
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {editingExId === ex.id ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  value={editingSetsReps}
                                  onChange={(e) => setEditingSetsReps(e.target.value)}
                                  className="w-16 sm:w-20 min-w-0 min-h-11 px-2 rounded-lg bg-surface-container-low border border-outline-variant font-mono text-base sm:text-xs"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateActiveSplitDay((day) => ({
                                      ...day,
                                      exercises: day.exercises.map((item) =>
                                        item.id === ex.id
                                          ? { ...item, setsReps: editingSetsReps.trim() || item.setsReps }
                                          : item
                                      ),
                                    }));
                                    setEditingExId(null);
                                  }}
                                  aria-label="Save sets and reps"
                                  className="w-11 h-11 rounded-xl bg-primary text-on-primary flex items-center justify-center"
                                >
                                  <Check className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingExId(ex.id);
                                  setEditingSetsReps(ex.setsReps);
                                }}
                                className="min-h-11 px-3 py-1 rounded-xl bg-surface-container-low font-mono text-xs font-semibold text-on-surface"
                              >
                                {ex.setsReps}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                updateActiveSplitDay((day) => ({
                                  ...day,
                                  exercises: day.exercises.filter((item) => item.id !== ex.id),
                                }))
                              }
                              aria-label={`Remove ${ex.name}`}
                              className="w-11 h-11 rounded-xl text-on-surface-variant hover:text-brand-coral hover:bg-brand-coral/10 flex items-center justify-center"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      ))}

                      <button
                        type="button"
                        onClick={() => {
                          setPickerSearch('');
                          setSelectedMuscles(focusToBodyMuscles(activeSplitDay.focus));
                          setScreen('add-exercise');
                        }}
                        className="min-h-11 rounded-xl border border-dashed border-brand-blue/45 bg-water-tint/40 px-3 py-2 font-label text-xs font-semibold text-on-surface flex items-center justify-center gap-1.5 hover:bg-water-tint/75"
                      >
                        <Sparkles className="w-4 h-4 text-brand-blue-dark" aria-hidden="true" />
                        <span>Add Exercise via Body Map</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl bg-surface-container-low border border-dashed border-outline-variant p-4 text-center flex flex-col items-center gap-1">
                  <span className="font-title text-sm font-semibold text-on-surface">
                    No workout split assigned yet
                  </span>
                  <span className="font-body text-xs text-on-surface-variant">
                    Tap Edit Plan above to build a weekly workout split for {client.name.split(' ')[0]}.
                  </span>
                </div>
              )}
            </section>

            {/* Completed Sessions Past 7 Days */}
            <section className="rounded-3xl bg-surface border border-outline-variant/80 p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-base font-semibold text-on-surface">
                  Completed Past 7 Days
                </h2>
                <span className="font-mono text-xs font-semibold text-on-surface-variant tabular-nums">
                  {completedSessions7d.length} logged
                </span>
              </div>

              {completedSessions7d.length === 0 ? (
                <p className="rounded-2xl bg-surface-container-low p-4 text-center text-xs text-on-surface-variant">
                  No completed workout sessions logged in the past 7 days.
                </p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {completedSessions7d.map((day) => {
                    const w = day.workout!;
                    return (
                      <article
                        key={day.dateISO}
                        className="rounded-2xl bg-surface-container-low p-3.5 flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex flex-col min-w-0">
                            <span className="font-title text-sm font-semibold text-on-surface">
                              {w.focusHeadline}
                            </span>
                            <span className="font-body text-xs text-on-surface-variant">
                              {day.weekdayShort}, {day.shortDate}
                            </span>
                          </div>
                          <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                            {w.durationMinutes}m · {w.totalVolumeKg.toLocaleString()} kg
                          </span>
                        </div>
                        {w.exercises.length > 0 && (
                          <div className="flex flex-col gap-1 pt-2 border-t border-outline-variant/60">
                            {w.exercises.map((ex) => (
                              <button
                                key={ex.id}
                                type="button"
                                onClick={() => {
                                  setInspectedExercise({
                                    name: ex.name,
                                    setsReps: ex.setsReps,
                                    returnTo: 'workouts',
                                  });
                                  setScreen('exercise-guide');
                                }}
                                className="w-full min-h-11 text-left flex items-center justify-between text-xs gap-2 py-1.5 rounded-lg hover:bg-surface/70 px-1 -mx-1 transition-colors group"
                              >
                                <span className="font-body text-on-surface group-hover:text-brand-green transition-colors truncate">
                                  {ex.name}
                                  {ex.isPr ? (
                                    <span className="font-label font-semibold text-brand-green"> · PR</span>
                                  ) : null}
                                </span>
                                <span className="font-mono text-on-surface-variant shrink-0 tabular-nums">
                                  {ex.setsReps}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {client.trackedPrs.length > 0 && (
              <section className="rounded-3xl bg-surface border border-outline-variant/80 p-4 flex flex-col gap-2.5">
                <div className="flex items-center gap-2">
                  <Trophy className="w-4 h-4 text-brand-green" aria-hidden="true" />
                  <h2 className="font-title text-base font-semibold text-on-surface">
                    Personal Records
                  </h2>
                </div>
                <div className="flex flex-col gap-2">
                  {client.trackedPrs.map((pr) => (
                    <div
                      key={pr.id}
                      className="rounded-2xl bg-surface-container-low px-3.5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-xs font-semibold text-on-surface truncate">
                          {pr.name}
                        </span>
                        <span className="font-body text-[11px] text-on-surface-variant truncate">
                          {pr.rmText}
                        </span>
                      </div>
                      <span className="font-mono text-xs font-bold text-on-surface tabular-nums shrink-0">
                        {pr.bestText}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </main>
        </div>
      </div>
    );
  }

  // =========================================================================
  // FULL-PAGE EXERCISE GUIDE
  // =========================================================================
  if (screen === 'exercise-guide' && inspectedExercise) {
    return (
      <ExerciseGuideView
        initialExerciseName={inspectedExercise.name}
        setsRepsOverride={inspectedExercise.setsReps}
        muscleGroupOverride={inspectedExercise.muscleGroup}
        dayExercises={activeSplitDay?.exercises}
        contextLabel={
          activeSplitDay ? `${activeSplitDay.dayName} · ${activeSplitDay.focus}` : client.planName
        }
        onBack={() => setScreen(inspectedExercise.returnTo)}
        onShowToast={onShowToast}
      />
    );
  }

  // =========================================================================
  // PAGE 5: ADD EXERCISE LIBRARY PAGE
  // =========================================================================
  if (screen === 'add-exercise') {
    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col">
        <div className="w-full max-w-md lg:max-w-3xl mx-auto flex-1 flex flex-col">
          <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 border-b border-outline-variant/70 flex items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setScreen('workouts')}
              aria-label="Back to workouts"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant/80 text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex flex-col min-w-0">
              <h1 className="font-headline text-lg sm:text-xl font-bold text-on-surface truncate">
                Add Exercise
              </h1>
              <p className="font-body text-xs text-on-surface-variant truncate">
                Adding to {activeSplitDay?.dayName}
              </p>
            </div>
          </header>

          <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.75rem,env(safe-area-inset-bottom))] flex flex-col gap-3">
            <WorkoutBodyMap
              selectedMuscles={selectedMuscles}
              onToggleMuscle={(id) => {
                setPickerSearch('');
                setSelectedMuscles((prev) =>
                  prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
                );
              }}
              onReset={() => setSelectedMuscles([])}
              coveredMuscles={coveredBodyMuscles}
              onAutoAddSelected={handleAutoAddBodyLifts}
              autoAddCount={suggestedBodyLifts.length}
            />

            <div className="relative flex items-center">
              <Search
                className="w-[18px] h-[18px] text-on-surface-variant absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Search exercises or muscle..."
                aria-label="Search exercises"
                className={`w-full min-h-11 pl-10 ${pickerSearch ? 'pr-10' : 'pr-4'} rounded-full bg-surface border border-outline-variant/80 text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary outline-none`}
              />
              {pickerSearch && (
                <button
                  type="button"
                  onClick={() => setPickerSearch('')}
                  aria-label="Clear search"
                  className="absolute right-0.5 w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = customExName.trim();
                if (!trimmed) return;
                const firstMuscleLabel =
                  selectedMuscles.length > 0
                    ? BODY_MUSCLE_META[selectedMuscles[0]].label
                    : 'Custom';
                const newEx: WorkoutPlanExercise = {
                  id: `coach-ex-${Date.now()}`,
                  name: trimmed,
                  muscleGroup: firstMuscleLabel,
                  setsReps: '3 × 10',
                };
                updateActiveSplitDay((day) => ({
                  ...day,
                  isRest: false,
                  focus: day.isRest ? newEx.muscleGroup : day.focus,
                  durationMin: day.durationMin > 0 ? day.durationMin : 45,
                  exercises: [...day.exercises, newEx],
                }));
                setCustomExName('');
                setScreen('workouts');
                onShowToast(`Added ${trimmed}`);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={customExName}
                onChange={(e) => setCustomExName(e.target.value)}
                placeholder="Or add custom exercise..."
                className="flex-1 min-w-0 min-h-11 px-3.5 rounded-2xl bg-surface border border-outline-variant/80 text-base sm:text-sm text-on-surface outline-none focus:border-primary"
              />
              <button
                type="submit"
                disabled={!customExName.trim()}
                className="min-h-11 px-4 rounded-2xl bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary disabled:opacity-45 shrink-0"
              >
                Add
              </button>
            </form>

            <div className="flex flex-col gap-2">
              {catalogFiltered.length === 0 ? (
                <div className="rounded-2xl bg-surface border border-outline-variant/80 p-5 text-center text-xs text-on-surface-variant">
                  No matching exercises found. Try clearing search or add a custom exercise above.
                </div>
              ) : (
                catalogFiltered.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleAddExerciseToDay(item)}
                    className="w-full rounded-2xl bg-surface border border-outline-variant/80 px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low active:scale-[0.99] transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-surface-container-low flex items-center justify-center text-primary shrink-0">
                        <Dumbbell className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-sm font-semibold text-on-surface truncate">
                          {item.name}
                        </span>
                        <span className="font-body text-xs text-on-surface-variant">
                          {item.subMuscle} · {item.equipment}
                        </span>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold text-primary shrink-0">
                      + {item.defaultSetsReps}
                    </span>
                  </button>
                ))
              )}
            </div>
          </main>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PAGE 6: CHECK-IN & MESSAGES PAGE
  // =========================================================================
  if (screen === 'messages') {
    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col">
        <div className="w-full max-w-md lg:max-w-3xl mx-auto flex-1 flex flex-col">
          <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 border-b border-outline-variant/70 flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setScreen('overview')}
                aria-label="Back to client overview"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant/80 text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <div className="flex flex-col min-w-0">
                <h1 className="font-headline text-lg sm:text-xl font-bold text-on-surface truncate">
                  Check-in &amp; Chat
                </h1>
                <p className="font-body text-xs text-on-surface-variant truncate">
                  {client.name}
                </p>
              </div>
            </div>
            {client.status === 'review' && (
              <button
                type="button"
                onClick={() => onMarkReviewed(client.id)}
                className="min-h-11 px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold whitespace-nowrap shrink-0"
              >
                Mark Reviewed
              </button>
            )}
          </header>

          <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-4 flex flex-col gap-3">
            <div className="rounded-2xl bg-surface border border-outline-variant/80 p-3.5">
              <span className="font-label text-[11px] font-semibold text-on-surface-variant">
                Latest Check-in Note
              </span>
              <p className="font-body text-sm text-on-surface mt-0.5">{client.lastCheckIn}</p>
            </div>

            <div className="flex flex-col gap-2.5">
              {client.messages.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-outline-variant bg-surface/70 p-6 text-center">
                  <p className="font-body text-sm text-on-surface-variant">
                    No messages or updates yet. Recipes, plans, and client logs will appear here.
                  </p>
                </div>
              ) : (
                client.messages.map((msg) => {
                  const event = parseActivityMessage(msg.text);
                  if (event) {
                    const isCoachEvent = msg.sender === 'coach';
                    const isRecipe = event.kind === 'recipe' || event.kind === 'client-recipe';
                    const isNutrition = event.kind === 'nutrition';
                    const isOutdoor = event.kind === 'outdoor';
                    const isSchedule = event.kind === 'schedule';
                    const isWorkout = event.kind === 'workout' || event.kind === 'client-workout';
                    const isWeight = event.kind === 'client-weight';
                    const isPhotoRequest = event.kind === 'photo-request';
                    const isPhotoAccess = event.kind === 'photo-access';
                    const toneClass = isRecipe || isOutdoor || isPhotoAccess
                      ? 'text-accent-emerald'
                      : isSchedule || isNutrition || isWeight || isPhotoRequest
                      ? 'text-primary'
                      : 'text-accent-coral';

                    return (
                      <article
                        key={msg.id}
                        className={`rounded-2xl bg-surface border border-outline-variant/80 p-3.5 flex flex-col gap-1.5 w-full max-w-[92%] ${
                          isCoachEvent ? 'self-end' : 'self-start'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1.5 font-label text-[11px] font-semibold uppercase tracking-wider ${toneClass}`}
                          >
                            {isRecipe ? (
                              <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : isOutdoor ? (
                              <Footprints className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : isNutrition ? (
                              <UtensilsCrossed className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : isSchedule ? (
                              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : isWeight ? (
                              <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : isPhotoRequest ? (
                              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : isPhotoAccess ? (
                              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : event.kind === 'client-workout' ? (
                              <Dumbbell className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : isWorkout ? (
                              <FilePenLine className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : null}
                            <span>
                              {isCoachEvent ? 'You · ' : `${client.name.split(' ')[0]} · `}
                              {activityBadgeLabel(event)}
                            </span>
                          </span>
                          <span className="font-mono text-[10px] font-medium text-on-surface-variant tabular-nums shrink-0">
                            {msg.timeLabel}
                          </span>
                        </div>
                        <h3 className="font-title text-[15px] leading-5 font-semibold text-on-surface min-w-0 break-words">
                          {event.title}
                        </h3>
                        {event.meta && (
                          <span className="font-mono text-xs font-medium text-on-surface-variant tabular-nums min-w-0 break-words">
                            {event.meta}
                          </span>
                        )}
                        {event.body && (
                          <p className="font-body text-xs text-on-surface-variant leading-4 min-w-0 break-words">
                            {event.body}
                          </p>
                        )}
                      </article>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      className={`rounded-2xl px-4 py-3 flex flex-col gap-0.5 ${
                        msg.sender === 'coach'
                          ? 'bg-primary text-on-primary self-end max-w-[85%]'
                          : 'bg-surface border border-outline-variant/80 text-on-surface self-start max-w-[85%]'
                      }`}
                    >
                      <span className="font-body text-sm min-w-0 break-words">{msg.text}</span>
                      <span
                        className={`font-label text-[10px] ${
                          msg.sender === 'coach' ? 'text-on-primary/70' : 'text-on-surface-variant'
                        }`}
                      >
                        {msg.sender === 'coach' ? 'You' : client.name} · {msg.timeLabel}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </main>

          <form
            onSubmit={handleSendDirectMessage}
            className="sticky bottom-0 bg-surface/95 backdrop-blur-md border-t border-outline-variant px-4 sm:px-5 lg:px-8 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center gap-2"
          >
            <input
              type="text"
              value={messageDraft}
              onChange={(e) => setMessageDraft(e.target.value)}
              placeholder={`Message ${client.name}...`}
              className="flex-1 min-w-0 min-h-11 px-4 rounded-full bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
            />
            <button
              type="submit"
              disabled={sendingMessage || !messageDraft.trim()}
              aria-label="Send message"
              className="w-11 h-11 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 hover:bg-secondary disabled:opacity-50"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  // =========================================================================
  // PAGE 7: AI COACH COPILOT
  // =========================================================================
  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col">
      <div className="w-full max-w-md lg:max-w-3xl mx-auto flex-1 flex flex-col">
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 border-b border-outline-variant/70 flex items-center justify-between gap-2 sm:gap-3">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setScreen('overview')}
              aria-label="Back to client overview"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant/80 text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex flex-col min-w-0">
              <h1 className="font-headline text-lg sm:text-xl font-bold text-on-surface truncate">
                AI Coach Assistant
              </h1>
              <p className="font-body text-xs text-on-surface-variant truncate">
                {client.name} · 7-day nutrition &amp; training context
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={aiLoading}
            onClick={handleRunAIAnalysis}
            className="min-h-11 px-3.5 sm:px-4 py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {aiLoading ? 'Analyzing...' : 'Audit 7 Days'}
          </button>
        </header>

        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-4 flex flex-col gap-4">
          {(aiError || chatError) && (
            <div className="rounded-2xl bg-brand-coral/10 border border-brand-coral/40 px-4 py-3 text-xs text-on-surface">
              {aiError || chatError}
            </div>
          )}

          {aiAnalysis && (
            <section className="rounded-3xl bg-surface border border-outline-variant/80 p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h2 className="font-title text-sm font-semibold text-on-surface">
                  7-Day Coaching Review
                </h2>
                <button
                  type="button"
                  onClick={handleApplyAITargets}
                  className="min-h-11 px-3.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary shrink-0"
                >
                  Apply Targets
                </button>
              </div>
              <p className="font-body text-xs text-on-surface">{aiAnalysis.summary}</p>
              <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant/60 text-xs">
                <div>
                  <span className="font-label font-semibold text-on-surface">Nutrition</span>
                  <ul className="mt-1 flex flex-col gap-1 text-on-surface-variant list-disc pl-4">
                    {aiAnalysis.nutritionInsights.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <span className="font-label font-semibold text-on-surface">Workouts &amp; Next Steps</span>
                  <ul className="mt-1 flex flex-col gap-1 text-on-surface-variant list-disc pl-4">
                    {aiAnalysis.workoutInsights.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          )}

          <div className="flex flex-wrap gap-2">
            {[
              'Audit protein & calorie consistency this week',
              'Suggest 2 simple meal swaps for their goal',
              'How should I adjust their training volume?',
            ].map((promptText) => (
              <button
                key={promptText}
                type="button"
                disabled={chatLoading}
                onClick={() => handleSendCoachChat(promptText)}
                className="min-h-11 px-3.5 py-2 rounded-2xl bg-surface border border-outline-variant text-left font-body text-xs text-on-surface hover:bg-surface-container-low"
              >
                {promptText}
              </button>
            ))}
          </div>

          {(chatHistory.length > 0 || chatLoading) && (
            <div className="flex flex-col gap-2.5">
              {chatHistory.map((item, idx) => (
                <div
                  key={idx}
                  className={`rounded-2xl px-4 py-3 text-xs whitespace-pre-wrap break-words ${
                    item.role === 'coach'
                      ? 'bg-primary text-on-primary self-end max-w-[85%]'
                      : 'bg-surface border border-outline-variant/80 text-on-surface self-start max-w-[92%]'
                  }`}
                >
                  {item.text}
                </div>
              ))}
              {chatLoading && (
                <div className="rounded-2xl px-4 py-3 text-xs bg-surface border border-outline-variant/80 text-on-surface-variant self-start inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" aria-hidden="true" />
                  <span>Analyzing {client.name.split(' ')[0]}&apos;s logs…</span>
                </div>
              )}
            </div>
          )}
        </main>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendCoachChat();
          }}
          className="sticky bottom-0 bg-surface/95 backdrop-blur-md border-t border-outline-variant px-4 sm:px-5 lg:px-8 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center gap-2"
        >
          <input
            type="text"
            value={chatInput}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Ask AI about this client..."
            className="flex-1 min-w-0 min-h-11 px-4 rounded-full bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
          />
          <button
            type="submit"
            disabled={chatLoading || !chatInput.trim()}
            aria-label="Send question"
            className="w-11 h-11 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 hover:bg-secondary disabled:opacity-50"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
