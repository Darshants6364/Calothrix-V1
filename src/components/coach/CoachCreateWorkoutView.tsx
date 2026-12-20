import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Dumbbell,
  Loader2,
  Moon,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  EQUIPMENT_FILTERS,
  EXERCISE_CATALOG,
  MUSCLE_CATEGORIES,
  SPLIT_PILL_OPTIONS,
  createExercisesForSplit,
  formatMuscleBreakdown,
  getPrimaryMuscleCategory,
  resolveSplitPill,
  summarizeMuscleGroups,
  type CatalogExercise,
  type EquipmentFilter,
  type MuscleCategory,
  type SplitPillOption,
} from '../workout/exerciseCatalog';
import { generateOrRefineWorkoutWithAI } from '../../services/coachAiService';
import type { WorkoutPlanDay, WorkoutPlanExercise } from '../../types/calothrix';
import type { CoachClient, CoachPlanTemplate } from '../../types/coach';

interface CoachCreateWorkoutViewProps {
  clients: CoachClient[];
  onBack: () => void;
  onSaveWorkoutPlan: (plan: CoachPlanTemplate, assignClientId?: string) => void;
  onCommitWorkoutPlan?: (plan: CoachPlanTemplate, assignClientId?: string) => void;
  onFinishToPlans?: () => void;
  onFinishToClient?: (clientId: string) => void;
  onShowToast?: (msg: string) => void;
}

type BuilderStep = 'overview' | 'edit-day' | 'browse-exercises' | 'plan-ready';

const GOAL_OPTIONS = ['Hypertrophy', 'Strength', 'Fat Loss', 'Athletic'] as const;
const DAYS_OPTIONS = [3, 4, 5, 6] as const;
const EQUIPMENT_OPTIONS: Array<'Full gym' | 'Dumbbells only' | 'Bodyweight'> = [
  'Full gym',
  'Dumbbells only',
  'Bodyweight',
];
const DURATION_OPTIONS = [30, 45, 60] as const;
const SETS_REPS_PRESETS = ['3 × 8', '3 × 10', '3 × 12', '4 × 8', '4 × 10', '4 × 12', '3 × 15'];

const SPLIT_STYLE_OPTIONS = [
  { id: 'AI Hybrid', label: 'AI Design', desc: 'Balanced mix for goal' },
  { id: 'Upper / Lower', label: 'Upper / Lower', desc: '4-day alternating split' },
  { id: 'Push / Pull / Legs', label: 'Push / Pull / Legs', desc: '3–6 day focus rotation' },
  { id: 'Full Body', label: 'Full Body', desc: 'Total-body compound days' },
] as const;

// Mon -> Sun display order with Calothrix Sun=0..Sat=6 dayIndex
const DISPLAY_DAYS: Array<{ dayIndex: number; dayShort: string; dayName: string }> = [
  { dayIndex: 1, dayShort: 'Mon', dayName: 'Monday' },
  { dayIndex: 2, dayShort: 'Tue', dayName: 'Tuesday' },
  { dayIndex: 3, dayShort: 'Wed', dayName: 'Wednesday' },
  { dayIndex: 4, dayShort: 'Thu', dayName: 'Thursday' },
  { dayIndex: 5, dayShort: 'Fri', dayName: 'Friday' },
  { dayIndex: 6, dayShort: 'Sat', dayName: 'Saturday' },
  { dayIndex: 0, dayShort: 'Sun', dayName: 'Sunday' },
];

const DEFAULT_SPLITS_BY_COUNT: Record<number, Array<SplitPillOption | 'Rest'>> = {
  3: ['Full body', 'Rest', 'Full body', 'Rest', 'Full body', 'Rest', 'Rest'],
  4: ['Upper', 'Lower', 'Rest', 'Upper', 'Lower', 'Rest', 'Rest'],
  5: ['Push', 'Pull', 'Legs', 'Rest', 'Upper', 'Lower', 'Rest'],
  6: ['Push', 'Pull', 'Legs', 'Push', 'Pull', 'Legs', 'Rest'],
};

function buildWeekDaysFromPattern(
  pattern: Array<SplitPillOption | 'Rest'>,
  durationMin: number
): WorkoutPlanDay[] {
  return DISPLAY_DAYS.map((d, idx) => {
    const token = pattern[idx] ?? 'Rest';
    if (token === 'Rest') {
      return {
        dayIndex: d.dayIndex,
        dayShort: d.dayShort,
        dayName: d.dayName,
        isRest: true,
        focus: 'Rest',
        durationMin: 0,
        exercises: [],
      };
    }
    const splitForLib = token === 'Custom' ? 'Full body' : token;
    return {
      dayIndex: d.dayIndex,
      dayShort: d.dayShort,
      dayName: d.dayName,
      isRest: false,
      focus: token,
      durationMin,
      exercises: createExercisesForSplit(splitForLib, `coach-${d.dayIndex}`),
    };
  });
}

function formatCompactSets(setsReps: string): string {
  return setsReps.replace(/\s*sets?\s*×\s*/i, ' × ').trim();
}

function getDefaultCategoryForFocus(focus: string): MuscleCategory {
  const lower = focus.toLowerCase();
  if (lower.includes('pull') || lower.includes('back')) return 'Back';
  if (lower.includes('leg') || lower.includes('lower')) return 'Legs';
  if (lower.includes('shoulder')) return 'Shoulders';
  if (lower.includes('bicep') || lower.includes('arm')) return 'Biceps';
  if (lower.includes('tricep')) return 'Triceps';
  if (lower.includes('glute')) return 'Glutes';
  if (lower.includes('core') || lower.includes('cardio')) return 'Core';
  return 'Chest';
}

export function CoachCreateWorkoutView({
  clients,
  onBack,
  onSaveWorkoutPlan,
  onCommitWorkoutPlan,
  onFinishToPlans,
  onFinishToClient,
  onShowToast,
}: CoachCreateWorkoutViewProps) {
  const [step, setStep] = useState<BuilderStep>('overview');

  // Plan Metadata
  const [planName, setPlanName] = useState('4-Day Upper / Lower');
  const [goal, setGoal] = useState<(typeof GOAL_OPTIONS)[number]>('Hypertrophy');
  const [daysPerWeek, setDaysPerWeek] = useState<number>(4);
  const [equipment, setEquipment] = useState<'Full gym' | 'Dumbbells only' | 'Bodyweight'>(
    'Full gym'
  );
  const [sessionMinutes, setSessionMinutes] = useState<number>(45);
  const [splitStyle, setSplitStyle] = useState<string>('Upper / Lower');
  const [assignClientId, setAssignClientId] = useState<string>('');

  // Weekly 7-day plan state (Sun=0..Sat=6, displayed Mon..Sun)
  const [weekDays, setWeekDays] = useState<WorkoutPlanDay[]>(() =>
    buildWeekDaysFromPattern(DEFAULT_SPLITS_BY_COUNT[4], 45)
  );
  const [activeDayIndex, setActiveDayIndex] = useState<number>(1); // Monday by default
  const [changedDayIndices, setChangedDayIndices] = useState<number[]>([]);

  // Ask AI Assistant state
  const [aiPanelOpen, setAiPanelOpen] = useState<boolean>(false);
  const [aiPrompt, setAiPrompt] = useState<string>('');
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSummary, setAiSummary] = useState<string | null>(null);

  // Day editor state
  const [editingSetsId, setEditingSetsId] = useState<string | null>(null);
  const [customSetsDraft, setCustomSetsDraft] = useState<string>('');
  const [lastRemovedEx, setLastRemovedEx] = useState<{
    dayIndex: number;
    item: WorkoutPlanExercise;
    index: number;
  } | null>(null);
  const [lastSplitSnapshot, setLastSplitSnapshot] = useState<{
    dayIndex: number;
    isRest: boolean;
    focus: string;
    durationMin: number;
    exercises: WorkoutPlanExercise[];
  } | null>(null);

  // Browse Exercises state
  const [browseQuery, setBrowseQuery] = useState('');
  const [browseCat, setBrowseCat] = useState<MuscleCategory>('Chest');
  const [browseEq, setBrowseEq] = useState<EquipmentFilter>('All');
  const [browseViewMode, setBrowseViewMode] = useState<'category' | 'selected'>('category');

  // Custom Exercise Modal
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customMuscle, setCustomMuscle] = useState<MuscleCategory>('Back');
  const [customSets, setCustomSets] = useState('3');
  const [customReps, setCustomReps] = useState('12');

  // Saved plan confirmation state
  const [savedPlan, setSavedPlan] = useState<CoachPlanTemplate | null>(null);
  const [savedClientId, setSavedClientId] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (!lastRemovedEx) return;
    const t = window.setTimeout(() => setLastRemovedEx(null), 5000);
    return () => window.clearTimeout(t);
  }, [lastRemovedEx]);

  useEffect(() => {
    if (!lastSplitSnapshot) return;
    const t = window.setTimeout(() => setLastSplitSnapshot(null), 5000);
    return () => window.clearTimeout(t);
  }, [lastSplitSnapshot]);

  const orderedDays = useMemo(
    () =>
      DISPLAY_DAYS.map((meta) => weekDays.find((d) => d.dayIndex === meta.dayIndex)).filter(
        (d): d is WorkoutPlanDay => Boolean(d)
      ),
    [weekDays]
  );

  const activeTrainingDays = useMemo(
    () => orderedDays.filter((d) => !d.isRest && d.exercises.length > 0),
    [orderedDays]
  );

  const activeDay = useMemo(
    () => orderedDays.find((d) => d.dayIndex === activeDayIndex) ?? orderedDays[0],
    [orderedDays, activeDayIndex]
  );

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === assignClientId),
    [clients, assignClientId]
  );

  const splitSummaryLabel = useMemo(() => {
    if (activeTrainingDays.length === 0) return 'Custom Rest Plan';
    const focuses = Array.from(new Set(activeTrainingDays.map((d) => d.focus)));
    return `${focuses.slice(0, 3).join(' / ')} · ${activeTrainingDays.length}d`;
  }, [activeTrainingDays]);

  const totalExercisesCount = useMemo(
    () => activeTrainingDays.reduce((sum, d) => sum + d.exercises.length, 0),
    [activeTrainingDays]
  );

  const applyPatternPreset = (
    count: number,
    style: string,
    customPattern?: Array<SplitPillOption | 'Rest'>,
    titleOverride?: string
  ) => {
    const pattern =
      customPattern ??
      (style === 'Push / Pull / Legs'
        ? count <= 3
          ? (['Push', 'Rest', 'Pull', 'Rest', 'Legs', 'Rest', 'Rest'] as Array<
              SplitPillOption | 'Rest'
            >)
          : count === 4
          ? (['Push', 'Pull', 'Rest', 'Legs', 'Upper', 'Rest', 'Rest'] as Array<
              SplitPillOption | 'Rest'
            >)
          : DEFAULT_SPLITS_BY_COUNT[count]
        : style === 'Full Body'
        ? (['Full body', 'Rest', 'Full body', 'Rest', 'Full body', 'Rest', 'Rest'] as Array<
            SplitPillOption | 'Rest'
          >)
        : DEFAULT_SPLITS_BY_COUNT[count] ?? DEFAULT_SPLITS_BY_COUNT[4]);

    setDaysPerWeek(count);
    setSplitStyle(style);
    setWeekDays(buildWeekDaysFromPattern(pattern, sessionMinutes));
    setChangedDayIndices([]);
    setAiSummary(null);
    if (titleOverride) {
      setPlanName(titleOverride);
    } else if (style === 'Push / Pull / Legs') {
      setPlanName(`${count}-Day Push / Pull / Legs`);
    } else if (style === 'Full Body') {
      setPlanName(`${count}-Day Full Body`);
    } else if (count === 4) {
      setPlanName('4-Day Upper / Lower');
    } else {
      setPlanName(`${count}-Day ${goal} Split`);
    }
  };

  // Real Gemini AI Call (Generate full week, Modify existing week, or Upgrade single day)
  const runWorkoutAI = async (
    mode: 'generate' | 'modify' | 'suggest-day',
    promptText: string,
    targetDayIdx?: number
  ) => {
    const cleanPrompt = promptText.trim();
    if (!cleanPrompt && mode === 'modify') return;
    setAiLoading(true);
    setAiError(null);
    try {
      const response = await generateOrRefineWorkoutWithAI({
        mode,
        prompt:
          cleanPrompt ||
          `Design a ${daysPerWeek}-day ${splitStyle} ${goal} workout plan for ${equipment}, ${sessionMinutes} min per session.`,
        goal,
        equipment,
        daysPerWeek,
        sessionMinutes,
        splitStyle,
        targetDayIndex: targetDayIdx,
        currentSchedule: mode === 'generate' ? undefined : weekDays,
        client: selectedClient,
      });

      if (Array.isArray(response.weeklySchedule) && response.weeklySchedule.length > 0) {
        const byIndex = new Map(response.weeklySchedule.map((d) => [d.dayIndex, d]));
        const nextDays: WorkoutPlanDay[] = DISPLAY_DAYS.map((meta, idx) => {
          const matched = byIndex.get(meta.dayIndex) ?? response.weeklySchedule[idx];
          if (!matched) {
            return {
              dayIndex: meta.dayIndex,
              dayShort: meta.dayShort,
              dayName: meta.dayName,
              isRest: true,
              focus: 'Rest',
              durationMin: 0,
              exercises: [],
            };
          }
          const isRest = Boolean(matched.isRest) || matched.exercises.length === 0;
          return {
            dayIndex: meta.dayIndex,
            dayShort: meta.dayShort,
            dayName: meta.dayName,
            isRest,
            focus: isRest ? 'Rest' : matched.focus || 'Custom',
            durationMin: isRest ? 0 : Math.max(20, Number(matched.durationMin) || sessionMinutes),
            exercises: isRest
              ? []
              : matched.exercises.map((ex, exIdx) => ({
                  id: `ai-w-${meta.dayIndex}-${exIdx}-${Date.now()}`,
                  name: ex.name,
                  muscleGroup: ex.muscleGroup || 'Strength',
                  setsReps: formatCompactSets(ex.setsReps || '3 × 10'),
                })),
          };
        });

        setWeekDays(nextDays);
        if (response.planName && mode === 'generate') {
          setPlanName(response.planName);
        }
        setChangedDayIndices(
          Array.isArray(response.changedDayIndices) && response.changedDayIndices.length > 0
            ? response.changedDayIndices
            : mode === 'suggest-day' && typeof targetDayIdx === 'number'
            ? [targetDayIdx]
            : nextDays.filter((d) => !d.isRest).map((d) => d.dayIndex)
        );
        setAiSummary(response.summary || 'AI updated your weekly training split.');
        if (mode === 'modify') setAiPrompt('');
        onShowToast?.(
          mode === 'suggest-day'
            ? 'AI upgraded exercises for this day'
            : 'AI updated weekly workout plan'
        );
      }
    } catch (err) {
      setAiError(
        err instanceof Error
          ? err.message
          : 'Unable to connect to AI Workout Copilot right now.'
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleToggleDayRest = (dayIdx: number) => {
    setWeekDays((prev) =>
      prev.map((d) => {
        if (d.dayIndex !== dayIdx) return d;
        const becomingTraining = d.isRest || d.exercises.length === 0;
        if (!becomingTraining) {
          return { ...d, isRest: true, focus: 'Rest', durationMin: 0, exercises: [] };
        }
        const defaultSplit: Exclude<SplitPillOption, 'Custom'> =
          dayIdx % 2 === 1 ? 'Upper' : 'Lower';
        return {
          ...d,
          isRest: false,
          focus: defaultSplit,
          durationMin: sessionMinutes,
          exercises: createExercisesForSplit(defaultSplit, `toggle-${dayIdx}`),
        };
      })
    );
  };

  const updateDay = (updated: WorkoutPlanDay) => {
    setWeekDays((prev) => prev.map((d) => (d.dayIndex === updated.dayIndex ? updated : d)));
  };

  const openDayEditor = (dayIdx: number) => {
    setActiveDayIndex(dayIdx);
    setEditingSetsId(null);
    setStep('edit-day');
  };

  const openBrowseForActiveDay = () => {
    setBrowseQuery('');
    setBrowseEq('All');
    setBrowseCat(getDefaultCategoryForFocus(activeDay.focus));
    setBrowseViewMode(activeDay.isRest || activeDay.exercises.length === 0 ? 'selected' : 'category');
    setStep('browse-exercises');
  };

  // Day editor actions
  const handleSelectSplit = (pill: SplitPillOption) => {
    if (pill === 'Custom') {
      updateDay({
        ...activeDay,
        isRest: false,
        focus: activeDay.focus === 'Rest' ? 'Custom' : activeDay.focus || 'Custom',
        durationMin: activeDay.durationMin || sessionMinutes,
      });
      return;
    }
    if (activeDay.focus.toLowerCase() !== pill.toLowerCase() || activeDay.isRest) {
      setLastSplitSnapshot({
        dayIndex: activeDay.dayIndex,
        isRest: activeDay.isRest,
        focus: activeDay.focus,
        durationMin: activeDay.durationMin,
        exercises: activeDay.exercises,
      });
      setLastRemovedEx(null);
      updateDay({
        ...activeDay,
        isRest: false,
        focus: pill,
        durationMin: sessionMinutes,
        exercises: createExercisesForSplit(pill, `coach-${activeDay.dayIndex}`),
      });
    }
  };

  const handleSetRestDay = () => {
    if (activeDay.isRest && activeDay.exercises.length === 0) return;
    setLastSplitSnapshot({
      dayIndex: activeDay.dayIndex,
      isRest: activeDay.isRest,
      focus: activeDay.focus,
      durationMin: activeDay.durationMin,
      exercises: activeDay.exercises,
    });
    setLastRemovedEx(null);
    updateDay({
      ...activeDay,
      isRest: true,
      focus: 'Rest',
      durationMin: 0,
      exercises: [],
    });
  };

  const handleUndoSplit = () => {
    if (!lastSplitSnapshot) return;
    const target = weekDays.find((d) => d.dayIndex === lastSplitSnapshot.dayIndex);
    if (target) {
      updateDay({
        ...target,
        isRest: lastSplitSnapshot.isRest,
        focus: lastSplitSnapshot.focus,
        durationMin: lastSplitSnapshot.durationMin,
        exercises: lastSplitSnapshot.exercises,
      });
    }
    setLastSplitSnapshot(null);
  };

  const handleMoveExercise = (idx: number, direction: -1 | 1) => {
    const targetIdx = idx + direction;
    if (targetIdx < 0 || targetIdx >= activeDay.exercises.length) return;
    const next = [...activeDay.exercises];
    const [moved] = next.splice(idx, 1);
    next.splice(targetIdx, 0, moved);
    updateDay({ ...activeDay, exercises: next });
  };

  const handleRemoveExercise = (exId: string) => {
    const idx = activeDay.exercises.findIndex((e) => e.id === exId);
    if (idx === -1) return;
    const removed = activeDay.exercises[idx];
    setLastSplitSnapshot(null);
    setLastRemovedEx({ dayIndex: activeDay.dayIndex, item: removed, index: idx });
    const remaining = activeDay.exercises.filter((e) => e.id !== exId);
    updateDay({
      ...activeDay,
      isRest: remaining.length === 0 ? true : activeDay.isRest,
      focus: remaining.length === 0 ? 'Rest' : activeDay.focus,
      exercises: remaining,
    });
  };

  const handleUndoRemove = () => {
    if (!lastRemovedEx) return;
    const targetDay = weekDays.find((d) => d.dayIndex === lastRemovedEx.dayIndex);
    if (targetDay) {
      const next = [...targetDay.exercises];
      next.splice(Math.min(lastRemovedEx.index, next.length), 0, lastRemovedEx.item);
      updateDay({
        ...targetDay,
        isRest: false,
        focus: targetDay.focus === 'Rest' ? 'Custom' : targetDay.focus,
        durationMin: targetDay.durationMin || sessionMinutes,
        exercises: next,
      });
    }
    setLastRemovedEx(null);
  };

  const handleSaveSets = (exId: string, nextSets: string) => {
    const clean = nextSets.trim();
    if (!clean) {
      setEditingSetsId(null);
      return;
    }
    updateDay({
      ...activeDay,
      exercises: activeDay.exercises.map((ex) =>
        ex.id === exId ? { ...ex, setsReps: clean } : ex
      ),
    });
    setEditingSetsId(null);
  };

  // Browse Exercises Logic
  const browseCounts = useMemo(() => {
    const totals = new Map<MuscleCategory, number>();
    for (const cat of MUSCLE_CATEGORIES) totals.set(cat, 0);
    for (const ex of EXERCISE_CATALOG) {
      totals.set(ex.category, (totals.get(ex.category) ?? 0) + 1);
    }
    const ticked = new Map<MuscleCategory, number>();
    for (const item of activeDay.exercises) {
      const primary = getPrimaryMuscleCategory(item.name, item.muscleGroup);
      ticked.set(primary, (ticked.get(primary) ?? 0) + 1);
    }
    return { totals, ticked };
  }, [activeDay.exercises]);

  const filteredCatalog = useMemo(() => {
    const q = browseQuery.trim().toLowerCase();
    return EXERCISE_CATALOG.filter((ex) => {
      const matchCat = q ? true : ex.category === browseCat;
      const matchEq = browseEq === 'All' || ex.equipment === browseEq;
      const matchQ =
        !q ||
        ex.name.toLowerCase().includes(q) ||
        ex.category.toLowerCase().includes(q) ||
        ex.subMuscle.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q);
      return matchCat && matchEq && matchQ;
    });
  }, [browseQuery, browseCat, browseEq]);

  const isCatalogSelected = (name: string) =>
    activeDay.exercises.some((e) => e.name.trim().toLowerCase() === name.trim().toLowerCase());

  const handleToggleCatalogItem = (ex: CatalogExercise) => {
    const norm = ex.name.trim().toLowerCase();
    const exists = activeDay.exercises.some((e) => e.name.trim().toLowerCase() === norm);
    if (exists) {
      const next = activeDay.exercises.filter((e) => e.name.trim().toLowerCase() !== norm);
      updateDay({
        ...activeDay,
        exercises: next,
        isRest: next.length === 0,
        focus: next.length === 0 ? 'Rest' : activeDay.focus,
      });
      return;
    }
    updateDay({
      ...activeDay,
      isRest: false,
      focus: activeDay.isRest || activeDay.focus === 'Rest' ? ex.category : activeDay.focus,
      durationMin: activeDay.durationMin || sessionMinutes,
      exercises: [
        ...activeDay.exercises,
        {
          id: `coach-cat-${ex.id}-${Date.now()}`,
          name: ex.name,
          muscleGroup: ex.subMuscle,
          setsReps: ex.defaultSetsReps,
        },
      ],
    });
  };

  const handleAddCustomExercise = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim();
    if (!trimmed) return;
    const setsClean = Math.max(1, Number(customSets) || 3);
    const repsClean = customReps.trim() || '12';
    updateDay({
      ...activeDay,
      isRest: false,
      focus: activeDay.isRest || activeDay.focus === 'Rest' ? customMuscle : activeDay.focus,
      durationMin: activeDay.durationMin || sessionMinutes,
      exercises: [
        ...activeDay.exercises,
        {
          id: `coach-custom-${Date.now()}`,
          name: trimmed,
          muscleGroup: customMuscle,
          setsReps: `${setsClean} × ${repsClean}`,
        },
      ],
    });
    setCustomName('');
    setCustomModalOpen(false);
    onShowToast?.(`Added ${trimmed} to ${activeDay.dayName}`);
  };

  // Save final CoachPlanTemplate
  const buildPlanTemplate = (): CoachPlanTemplate => {
    const cleanName = planName.trim() || `${activeTrainingDays.length || 4}-Day Workout Plan`;
    const schedule = [0, 1, 2, 3, 4, 5, 6].map((idx) => {
      const found = weekDays.find((d) => d.dayIndex === idx);
      if (found) {
        return {
          ...found,
          isRest: found.isRest || found.exercises.length === 0,
          focus: found.isRest || found.exercises.length === 0 ? 'Rest' : found.focus,
          exercises: found.exercises.map((ex) => ({ ...ex })),
        };
      }
      const meta = DISPLAY_DAYS.find((m) => m.dayIndex === idx)!;
      return {
        dayIndex: meta.dayIndex,
        dayShort: meta.dayShort,
        dayName: meta.dayName,
        isRest: true,
        focus: 'Rest',
        durationMin: 0,
        exercises: [],
      };
    });

    return {
      id: savedPlan?.id ?? `plan-w-${Date.now()}`,
      name: cleanName,
      category: goal,
      split: splitSummaryLabel,
      equipment,
      daysPerWeek: Math.max(1, activeTrainingDays.length),
      kcal: 2200,
      protein: 170,
      carbs: 220,
      fat: 70,
      fibre: 30,
      waterGoalMl: 3000,
      dietaryNotes: `Assigned workout split (${cleanName}) · ${goal} (${equipment}).`,
      prescribedMeals: [],
      weeklySchedule: schedule,
      assignedClientIds: assignClientId ? [assignClientId] : [],
      createdAtISO: savedPlan?.createdAtISO ?? new Date().toISOString().slice(0, 10),
    };
  };

  const handleSaveAndShowReady = () => {
    if (activeTrainingDays.length === 0) {
      onShowToast?.('Add exercises to at least 1 training day first.');
      return;
    }
    const nextTemplate = buildPlanTemplate();
    setSavedPlan(nextTemplate);
    setSavedClientId(assignClientId || undefined);
    if (onCommitWorkoutPlan) {
      onCommitWorkoutPlan(nextTemplate, assignClientId || undefined);
      setStep('plan-ready');
    } else {
      onSaveWorkoutPlan(nextTemplate, assignClientId || undefined);
    }
  };

  // =========================================================================
  // VIEW 4: PLAN READY CONFIRMATION (mirrors User PlanReadyView)
  // =========================================================================
  if (step === 'plan-ready' && savedPlan) {
    const restCount = 7 - activeTrainingDays.length;
    const assignedClient = savedClientId ? clients.find((c) => c.id === savedClientId) : undefined;

    return (
      <div className="min-h-[100svh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col overflow-x-clip">
        <div className="min-h-[100svh] w-full max-w-md lg:max-w-3xl mx-auto bg-surface flex flex-col px-5 lg:px-8 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] justify-between gap-5">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col items-center text-center gap-1.5 pt-2">
              <span className="w-14 h-14 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-sm">
                <Check className="w-7 h-7" aria-hidden="true" />
              </span>
              <h1 className="font-headline text-[22px] leading-[28px] tracking-[-0.25px] font-bold text-on-surface mt-1">
                Workout plan is ready
              </h1>
              <p className="font-body text-xs leading-4 text-on-surface-variant">
                {savedPlan.name} · {activeTrainingDays.length} workout{' '}
                {activeTrainingDays.length === 1 ? 'day' : 'days'}
                {restCount > 0 ? ` · ${restCount} rest` : ''}
                {assignedClient ? ` · Assigned to ${assignedClient.name}` : ''}
              </p>
            </div>

            <div className="flex flex-col gap-1.5" aria-label="Weekly schedule recap">
              {orderedDays.map((day) => {
                const isRestDay = day.isRest || day.exercises.length === 0;
                return (
                  <button
                    key={day.dayIndex}
                    type="button"
                    onClick={() => openDayEditor(day.dayIndex)}
                    className={`min-h-[48px] rounded-2xl px-3.5 py-2 flex items-center gap-3 text-left transition-all active:scale-[0.99] ${
                      isRestDay
                        ? 'border border-dashed border-outline-variant bg-surface-container-low/60 hover:bg-surface-container'
                        : 'border border-outline-variant bg-surface hover:bg-surface-container-low'
                    }`}
                  >
                    <span
                      className={`w-8 font-label text-xs font-semibold shrink-0 ${
                        isRestDay ? 'text-on-surface-variant' : 'text-primary'
                      }`}
                    >
                      {day.dayShort}
                    </span>
                    {isRestDay ? (
                      <>
                        <span className="w-6 h-6 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface-variant shrink-0">
                          <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="font-title text-sm font-semibold text-on-surface truncate">
                            Rest day
                          </p>
                          <p className="font-label text-[11px] text-on-surface-variant truncate">
                            Recovery &amp; mobility
                          </p>
                        </div>
                        <span className="font-label text-[11px] font-semibold text-on-surface-variant shrink-0">
                          Edit
                        </span>
                      </>
                    ) : (
                      <>
                        <div className="flex-1 min-w-0">
                          <p className="font-title text-sm font-semibold text-on-surface truncate">
                            {day.focus}
                          </p>
                          <p className="font-label text-[11px] text-on-surface-variant truncate">
                            {formatMuscleBreakdown(day.exercises)}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 font-label text-[11px] font-semibold text-on-surface-variant tabular-nums shrink-0">
                          <span>{day.exercises.length} lifts</span>
                          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-2">
            {assignedClient && onFinishToClient ? (
              <button
                type="button"
                onClick={() => onFinishToClient(assignedClient.id)}
                className="h-12 rounded-full bg-primary text-on-primary font-title text-[15px] font-bold flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all"
              >
                <span>Open {assignedClient.name.split(' ')[0]}’s Profile</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => (onFinishToPlans ? onFinishToPlans() : onBack())}
                className="h-12 rounded-full bg-primary text-on-primary font-title text-[15px] font-bold flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all"
              >
                <span>View Workout Plans</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setStep('overview')}
              className="min-h-10 text-center font-label text-xs font-semibold text-on-surface-variant hover:text-on-surface transition-colors"
            >
              Keep editing this plan
            </button>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: BROWSE EXERCISES (mirrors User BrowseExercisesView)
  // =========================================================================
  if (step === 'browse-exercises') {
    const selectedItems = activeDay.exercises;

    return (
      <div className="min-h-[100svh] bg-surface text-on-surface flex flex-col overflow-x-clip">
        <div className="min-h-[100svh] w-full max-w-md lg:max-w-3xl mx-auto bg-surface flex flex-col relative">
          {/* Header */}
          <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md px-5 lg:px-8 pt-4 pb-2.5 flex items-center justify-between gap-2 border-b border-outline-variant/60">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setStep('edit-day')}
                aria-label="Back to day editor"
                className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <h1 className="font-headline text-lg sm:text-xl leading-6 font-semibold text-on-surface truncate">
                  Add to {activeDay.dayName}
                </h1>
                <p className="font-label text-xs text-on-surface-variant truncate">
                  {activeDay.isRest ? 'Rest day' : activeDay.focus} · {selectedItems.length} selected
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCustomModalOpen(true)}
              className="px-3 h-9 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-xs font-semibold hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
            >
              + Custom
            </button>
          </header>

          <main className="flex-1 px-5 lg:px-8 pt-3 pb-6 flex flex-col gap-3">
            {/* Multi-Day Plan Switcher */}
            <div
              className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
              role="tablist"
              aria-label="Plan days"
            >
              {orderedDays.map((pd) => {
                const isActive = pd.dayIndex === activeDay.dayIndex;
                const pdIsRest = pd.isRest || pd.exercises.length === 0;
                return (
                  <button
                    key={pd.dayIndex}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setActiveDayIndex(pd.dayIndex);
                      setBrowseCat(getDefaultCategoryForFocus(pd.focus));
                    }}
                    className={`px-3 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                      isActive
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    <span>
                      {pd.dayShort} · {pdIsRest ? 'Rest' : pd.focus}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums inline-flex items-center justify-center ${
                        isActive
                          ? 'bg-secondary text-on-primary'
                          : 'bg-surface-container-low text-on-surface-variant'
                      }`}
                    >
                      {pdIsRest ? <Moon className="w-3 h-3" aria-hidden="true" /> : pd.exercises.length}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Search Input */}
            <div className="h-11 rounded-2xl bg-surface-container-low px-3.5 flex items-center gap-2.5 border border-outline-variant/70 focus-within:border-primary transition-colors">
              <Search className="w-[18px] h-[18px] text-on-surface-variant shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={browseQuery}
                onChange={(e) => setBrowseQuery(e.target.value)}
                placeholder="Search exercises by name or muscle"
                className="flex-1 min-w-0 border-0 bg-transparent p-0 font-body text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-0"
              />
              {browseQuery && (
                <button
                  type="button"
                  onClick={() => setBrowseQuery('')}
                  aria-label="Clear search"
                  className="text-on-surface-variant hover:text-on-surface"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* 4x2 Muscle Category Grid */}
            <div className="grid grid-cols-4 gap-2" role="group" aria-label="Muscle categories">
              {MUSCLE_CATEGORIES.map((cat) => {
                const active =
                  browseViewMode === 'category' && browseCat === cat && !browseQuery.trim();
                const total = browseCounts.totals.get(cat) ?? 0;
                const ticked = browseCounts.ticked.get(cat) ?? 0;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setBrowseQuery('');
                      setBrowseViewMode('category');
                      setBrowseCat(cat);
                    }}
                    aria-pressed={active}
                    className={`h-14 rounded-xl flex flex-col items-center justify-center px-1 transition-colors ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    <span className="font-label text-xs font-semibold leading-4 truncate max-w-full">
                      {cat}
                    </span>
                    <span
                      className={`font-label text-[11px] font-medium leading-[14px] tabular-nums mt-0.5 ${
                        active
                          ? 'opacity-85'
                          : ticked > 0
                          ? 'text-primary font-semibold'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      {ticked > 0 ? `${ticked} ✓ · ${total}` : `${total} lifts`}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Equipment Filter Pills */}
            <div
              className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
              role="group"
              aria-label="Equipment filters"
            >
              {EQUIPMENT_FILTERS.map((eq) => {
                const active = browseEq === eq;
                return (
                  <button
                    key={eq}
                    type="button"
                    onClick={() => setBrowseEq(eq)}
                    aria-pressed={active}
                    className={`px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 transition-colors ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    {eq}
                  </button>
                );
              })}
            </div>

            {/* Selected vs Category Exercise List */}
            {browseViewMode === 'selected' && !browseQuery.trim() ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-xs font-semibold text-on-surface-variant">
                    Selected for {activeDay.dayName} ({selectedItems.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setBrowseViewMode('category')}
                    className="font-label text-xs font-semibold text-primary hover:underline"
                  >
                    + Browse all
                  </button>
                </div>

                {selectedItems.length === 0 ? (
                  <div className="rounded-3xl border border-dashed border-outline-variant bg-surface-container-low/70 p-6 text-center flex flex-col items-center gap-2">
                    <p className="font-title text-sm font-semibold text-on-surface">
                      No exercises selected yet
                    </p>
                    <button
                      type="button"
                      onClick={() => setBrowseViewMode('category')}
                      className="px-4 py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold"
                    >
                      Pick exercises
                    </button>
                  </div>
                ) : (
                  selectedItems.map((item) => (
                    <div
                      key={item.id}
                      className="min-h-[56px] rounded-2xl border border-primary/40 bg-surface px-3.5 py-2 flex items-center gap-3"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-title text-[15px] font-semibold text-on-surface truncate">
                          {item.name}
                        </p>
                        <p className="font-label text-xs text-on-surface-variant truncate">
                          {getPrimaryMuscleCategory(item.name, item.muscleGroup)} · {item.setsReps}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveExercise(item.id)}
                        aria-label={`Deselect ${item.name}`}
                        className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 active:scale-95 transition-all"
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-xs font-semibold text-on-surface-variant">
                    {browseQuery.trim()
                      ? `${filteredCatalog.length} results`
                      : `${browseCat} · ${filteredCatalog.length} exercises`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setBrowseQuery('');
                      setBrowseViewMode('selected');
                    }}
                    className="font-label text-xs font-semibold text-primary hover:underline"
                  >
                    Selected ({selectedItems.length})
                  </button>
                </div>

                {filteredCatalog.length === 0 ? (
                  <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4 text-center flex flex-col items-center gap-2">
                    <p className="font-body text-sm text-on-surface-variant">
                      No matching exercises found.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomName(browseQuery.trim());
                        setCustomModalOpen(true);
                      }}
                      className="px-4 py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold"
                    >
                      + Create custom exercise
                    </button>
                  </div>
                ) : (
                  filteredCatalog.map((ex) => {
                    const selected = isCatalogSelected(ex.name);
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => handleToggleCatalogItem(ex)}
                        className={`w-full text-left min-h-[58px] rounded-2xl border px-3.5 py-2 flex items-center gap-3 transition-colors ${
                          selected
                            ? 'border-primary/50 bg-surface-container-low/60'
                            : 'border-outline-variant bg-surface hover:bg-surface-container-low/40'
                        }`}
                      >
                        <div className="flex-1 min-w-0">
                          <p className="font-title text-[15px] font-semibold text-on-surface truncate">
                            {ex.name}
                          </p>
                          <p className="font-label text-xs text-on-surface-variant truncate">
                            {ex.category} · {ex.equipment} · {ex.defaultSetsReps}
                          </p>
                        </div>
                        <span
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all ${
                            selected
                              ? 'bg-primary text-on-primary'
                              : 'border border-outline-variant bg-surface text-on-surface'
                          }`}
                        >
                          {selected ? (
                            <Check className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Plus className="w-4 h-4" aria-hidden="true" />
                          )}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </main>

          {/* Sticky Docked Footer */}
          <footer className="sticky bottom-0 z-20 bg-surface/95 backdrop-blur-md border-t border-outline-variant px-5 lg:px-8 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] flex flex-col gap-2.5">
            {selectedItems.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {selectedItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleRemoveExercise(item.id)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-low border border-outline-variant text-on-surface px-3 py-1 font-label text-xs font-semibold shrink-0 hover:bg-surface-container active:scale-95 transition-all"
                  >
                    <span className="max-w-[140px] truncate">{item.name}</span>
                    <X className="w-3.5 h-3.5 text-on-surface-variant shrink-0" aria-hidden="true" />
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setStep('edit-day')}
              className="w-full h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all"
            >
              <span>
                Done · {selectedItems.length}{' '}
                {selectedItems.length === 1 ? 'exercise' : 'exercises'}
              </span>
            </button>
          </footer>
        </div>

        {/* Custom Exercise Modal (Mobile-safe non-cramped grid) */}
        {customModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Add custom exercise"
            className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
            onClick={() => setCustomModalOpen(false)}
          >
            <form
              onSubmit={handleAddCustomExercise}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[90svh] overflow-y-auto rounded-3xl bg-surface border border-outline-variant p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl flex flex-col gap-3.5"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-title text-lg font-semibold text-on-surface">
                  Add Custom Exercise
                </h2>
                <button
                  type="button"
                  onClick={() => setCustomModalOpen(false)}
                  aria-label="Close"
                  className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="cw-ex-name" className="font-label text-xs font-semibold text-on-surface">
                  Exercise Name
                </label>
                <input
                  id="cw-ex-name"
                  type="text"
                  required
                  placeholder="e.g. Chest-Supported Dumbbell Row"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="cw-ex-muscle" className="font-label text-xs font-semibold text-on-surface">
                  Muscle Group
                </label>
                <select
                  id="cw-ex-muscle"
                  value={customMuscle}
                  onChange={(e) => setCustomMuscle(e.target.value as MuscleCategory)}
                  className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none"
                >
                  {MUSCLE_CATEGORIES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="cw-ex-sets" className="font-label text-xs font-semibold text-on-surface">
                    Sets
                  </label>
                  <input
                    id="cw-ex-sets"
                    type="number"
                    min={1}
                    max={10}
                    value={customSets}
                    onChange={(e) => setCustomSets(e.target.value)}
                    className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm tabular-nums text-on-surface outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="cw-ex-reps" className="font-label text-xs font-semibold text-on-surface">
                    Reps / Time
                  </label>
                  <input
                    id="cw-ex-reps"
                    type="text"
                    value={customReps}
                    onChange={(e) => setCustomReps(e.target.value)}
                    placeholder="12 or 45s"
                    className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm tabular-nums text-on-surface outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary transition-colors"
              >
                Add to {activeDay.dayShort}
              </button>
            </form>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: FOCUSED DAY EDITOR (mirrors User EditDayView)
  // =========================================================================
  if (step === 'edit-day') {
    const isRestDay = activeDay.isRest || activeDay.exercises.length === 0;
    const activeSplit = resolveSplitPill(activeDay.focus);
    const muscleBreakdown = summarizeMuscleGroups(activeDay.exercises);

    return (
      <div className="min-h-[100svh] bg-surface text-on-surface flex flex-col overflow-x-clip">
        <div className="min-h-[100svh] w-full max-w-md lg:max-w-3xl mx-auto bg-surface flex flex-col relative">
          {/* Header */}
          <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md px-5 lg:px-8 pt-4 pb-2.5 flex items-center gap-3 border-b border-outline-variant/60">
            <button
              type="button"
              onClick={() => setStep('overview')}
              aria-label="Back to plan overview"
              className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex-1 min-w-0">
              <h1 className="font-headline text-xl leading-[26px] font-semibold text-on-surface truncate">
                {activeDay.dayName}
              </h1>
              <p className="font-label text-xs text-on-surface-variant truncate">
                {isRestDay
                  ? 'Rest day · Recovery & mobility'
                  : `${activeDay.focus} · ${activeDay.exercises.length} lifts`}
              </p>
            </div>
            <button
              type="button"
              disabled={aiLoading}
              onClick={() =>
                runWorkoutAI(
                  'suggest-day',
                  `Design or upgrade ${activeDay.dayName} (${
                    isRestDay ? 'convert to balanced strength session' : activeDay.focus
                  }) for ${goal} using ${equipment}.`,
                  activeDay.dayIndex
                )
              }
              className="h-10 px-3 rounded-full border border-outline-variant bg-surface-container-low text-on-surface font-label text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-surface-container active:scale-95 transition-all shrink-0 disabled:opacity-60"
            >
              {aiLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>AI Fill</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (savedPlan) {
                  const updatedTemplate = buildPlanTemplate();
                  setSavedPlan(updatedTemplate);
                  onCommitWorkoutPlan?.(updatedTemplate, savedClientId);
                  setStep('plan-ready');
                } else {
                  setStep('overview');
                }
              }}
              className="h-10 px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold flex items-center justify-center hover:bg-secondary active:scale-95 transition-all shrink-0"
            >
              Done
            </button>
          </header>

          <main className="flex-1 px-5 lg:px-8 pt-3 pb-[calc(6rem+env(safe-area-inset-bottom))] flex flex-col gap-3.5">
            {/* Multi-Day Horizontal Switcher */}
            <div
              className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
              role="tablist"
              aria-label="Plan days"
            >
              {orderedDays.map((pd) => {
                const isActive = pd.dayIndex === activeDay.dayIndex;
                const pdIsRest = pd.isRest || pd.exercises.length === 0;
                return (
                  <button
                    key={pd.dayIndex}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      setActiveDayIndex(pd.dayIndex);
                      setEditingSetsId(null);
                    }}
                    className={`px-3 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                      isActive
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    <span>
                      {pd.dayShort} · {pdIsRest ? 'Rest' : pd.focus}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums inline-flex items-center justify-center ${
                        isActive
                          ? 'bg-secondary text-on-primary'
                          : 'bg-surface-container-low text-on-surface-variant'
                      }`}
                    >
                      {pdIsRest ? (
                        <Moon className="w-3 h-3" aria-hidden="true" />
                      ) : (
                        pd.exercises.length
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            {aiError && (
              <div
                role="alert"
                className="rounded-2xl border border-brand-coral/35 bg-brand-coral/10 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-on-surface"
              >
                <AlertCircle className="w-4 h-4 text-brand-coral shrink-0 mt-0.5" aria-hidden="true" />
                <span className="flex-1">{aiError}</span>
              </div>
            )}

            {/* Dynamic Muscle Breakdown */}
            {!isRestDay && (
              <section
                aria-label="Muscle breakdown"
                className="rounded-2xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5 flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-xs font-semibold text-on-surface">
                    {activeDay.dayName} · {activeDay.focus}
                  </span>
                  <span className="font-label text-xs text-on-surface-variant tabular-nums">
                    {activeDay.exercises.length}{' '}
                    {activeDay.exercises.length === 1 ? 'exercise' : 'exercises'}
                  </span>
                </div>
                {muscleBreakdown.length > 0 && (
                  <p className="font-label text-xs text-on-surface-variant tabular-nums">
                    {muscleBreakdown.map((m) => `${m.count} ${m.muscle}`).join(' · ')}
                  </p>
                )}
              </section>
            )}

            {/* Split Focus Pills */}
            <div
              className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
              role="group"
              aria-label="Split focus"
            >
              {SPLIT_PILL_OPTIONS.map((pill) => {
                const active = !isRestDay && activeSplit === pill;
                return (
                  <button
                    key={pill}
                    type="button"
                    onClick={() => handleSelectSplit(pill)}
                    aria-pressed={active}
                    className={`px-3.5 py-2 rounded-full font-label text-xs font-semibold shrink-0 transition-colors ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    {pill}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleSetRestDay}
                aria-pressed={isRestDay}
                className={`px-3.5 py-2 rounded-full font-label text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                  isRestDay
                    ? 'bg-primary text-on-primary'
                    : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                }`}
              >
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Rest day</span>
              </button>
            </div>

            <p className="font-label text-xs text-on-surface-variant">
              {isRestDay
                ? 'Tap a split pill above or Browse library to turn this into a workout day'
                : 'Tap sets badge to customize · use arrows to reorder lifts'}
            </p>

            {/* Exercise Cards or Rest Card */}
            <div className="flex flex-col gap-2">
              {isRestDay ? (
                <div className="rounded-3xl border border-dashed border-outline-variant bg-surface-container-low/70 p-7 text-center flex flex-col items-center gap-3">
                  <span className="w-14 h-14 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface">
                    <Moon className="w-6 h-6" aria-hidden="true" />
                  </span>
                  <div>
                    <h2 className="font-headline text-lg font-semibold text-on-surface">
                      Rest day
                    </h2>
                    <p className="font-body text-xs text-on-surface-variant mt-1 max-w-[260px]">
                      Recovery helps your client rebuild stronger. Pick a split above or add lifts anytime.
                    </p>
                  </div>
                </div>
              ) : (
                activeDay.exercises.map((ex, idx) => {
                  const isEditingSets = editingSetsId === ex.id;
                  const primaryMuscle = getPrimaryMuscleCategory(ex.name, ex.muscleGroup);

                  return (
                    <div
                      key={ex.id}
                      className="rounded-2xl border border-outline-variant bg-surface px-3 py-2.5 flex flex-col gap-2"
                    >
                      <div className="flex items-center gap-2">
                        {/* Mobile-friendly Up/Down Reorder Controls */}
                        <div className="flex flex-col shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveExercise(idx, -1)}
                            aria-label={`Move ${ex.name} up`}
                            className="w-7 h-5 flex items-center justify-center text-on-surface-variant hover:text-on-surface disabled:opacity-25"
                          >
                            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === activeDay.exercises.length - 1}
                            onClick={() => handleMoveExercise(idx, 1)}
                            aria-label={`Move ${ex.name} down`}
                            className="w-7 h-5 flex items-center justify-center text-on-surface-variant hover:text-on-surface disabled:opacity-25"
                          >
                            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="flex-1 min-w-0">
                          <p className="font-title text-[15px] font-semibold text-on-surface truncate">
                            {ex.name}
                          </p>
                          <p className="font-label text-xs text-on-surface-variant truncate">
                            {primaryMuscle}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            if (isEditingSets) {
                              setEditingSetsId(null);
                            } else {
                              setEditingSetsId(ex.id);
                              setCustomSetsDraft(formatCompactSets(ex.setsReps));
                            }
                          }}
                          className={`px-3 py-1.5 rounded-full border font-mono text-xs font-semibold tabular-nums shrink-0 transition-colors ${
                            isEditingSets
                              ? 'border-primary bg-primary text-on-primary'
                              : 'border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                          }`}
                        >
                          {formatCompactSets(ex.setsReps)}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRemoveExercise(ex.id)}
                          aria-label={`Remove ${ex.name}`}
                          className="w-10 h-10 rounded-full text-on-surface-variant hover:text-brand-coral hover:bg-surface-container-low flex items-center justify-center shrink-0 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>

                      {isEditingSets && (
                        <div className="pt-2 border-t border-outline-variant/60 flex flex-col gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {SETS_REPS_PRESETS.map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => handleSaveSets(ex.id, preset)}
                                className={`px-2.5 py-1 rounded-full font-mono text-xs font-semibold tabular-nums transition-colors ${
                                  formatCompactSets(ex.setsReps) === preset
                                    ? 'bg-primary text-on-primary'
                                    : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                                }`}
                              >
                                {preset}
                              </button>
                            ))}
                          </div>
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              handleSaveSets(ex.id, customSetsDraft);
                            }}
                            className="flex items-center gap-2"
                          >
                            <input
                              type="text"
                              value={customSetsDraft}
                              onChange={(e) => setCustomSetsDraft(e.target.value)}
                              placeholder="e.g. 4 × 8"
                              className="flex-1 min-w-0 rounded-xl border border-outline-variant bg-surface-container-low px-3 py-1.5 font-mono text-xs text-on-surface focus:outline-none focus:border-primary"
                            />
                            <button
                              type="submit"
                              className="px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary"
                            >
                              Apply
                            </button>
                          </form>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Add Exercise Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={openBrowseForActiveDay}
                className="h-12 rounded-2xl border border-dashed border-surface-container-highest bg-surface font-label text-sm font-semibold text-on-surface flex items-center justify-center gap-2 hover:bg-surface-container-low active:scale-[0.98] transition-all"
              >
                <Search className="w-4 h-4" aria-hidden="true" />
                <span>Browse Exercise Library</span>
              </button>
              <button
                type="button"
                onClick={() => setCustomModalOpen(true)}
                className="h-12 rounded-2xl border border-outline-variant bg-surface-container-low font-label text-sm font-semibold text-on-surface flex items-center justify-center gap-2 hover:bg-surface-container active:scale-[0.98] transition-all"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Custom Exercise</span>
              </button>
            </div>
          </main>

          {/* Undo Snackbar */}
          {(lastRemovedEx || lastSplitSnapshot) && (
            <div
              role="status"
              aria-live="polite"
              className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 lg:left-[calc(50%+8rem)] -translate-x-1/2 w-[calc(100%-40px)] max-w-[350px] h-12 rounded-full bg-primary text-on-primary px-5 flex items-center justify-between shadow-lg z-30"
            >
              <span className="font-body text-sm truncate pr-3">
                {lastRemovedEx
                  ? `Removed ${lastRemovedEx.item.name}`
                  : `Updated ${activeDay.dayName}`}
              </span>
              <button
                type="button"
                onClick={lastRemovedEx ? handleUndoRemove : handleUndoSplit}
                className="font-label text-sm font-semibold text-on-primary underline underline-offset-4 shrink-0"
              >
                Undo
              </button>
            </div>
          )}
        </div>

        {/* Custom Exercise Modal */}
        {customModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Add custom exercise"
            className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
            onClick={() => setCustomModalOpen(false)}
          >
            <form
              onSubmit={handleAddCustomExercise}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md max-h-[90svh] overflow-y-auto rounded-3xl bg-surface border border-outline-variant p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl flex flex-col gap-3.5"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-title text-lg font-semibold text-on-surface">
                  Add Custom Exercise
                </h2>
                <button
                  type="button"
                  onClick={() => setCustomModalOpen(false)}
                  aria-label="Close"
                  className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="cw-ed-name" className="font-label text-xs font-semibold text-on-surface">
                  Exercise Name
                </label>
                <input
                  id="cw-ed-name"
                  type="text"
                  required
                  placeholder="e.g. Chest-Supported Dumbbell Row"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="cw-ed-muscle" className="font-label text-xs font-semibold text-on-surface">
                  Muscle Group
                </label>
                <select
                  id="cw-ed-muscle"
                  value={customMuscle}
                  onChange={(e) => setCustomMuscle(e.target.value as MuscleCategory)}
                  className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none"
                >
                  {MUSCLE_CATEGORIES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="cw-ed-sets" className="font-label text-xs font-semibold text-on-surface">
                    Sets
                  </label>
                  <input
                    id="cw-ed-sets"
                    type="number"
                    min={1}
                    max={10}
                    value={customSets}
                    onChange={(e) => setCustomSets(e.target.value)}
                    className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm tabular-nums text-on-surface outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="cw-ed-reps" className="font-label text-xs font-semibold text-on-surface">
                    Reps / Time
                  </label>
                  <input
                    id="cw-ed-reps"
                    type="text"
                    value={customReps}
                    onChange={(e) => setCustomReps(e.target.value)}
                    placeholder="12 or 45s"
                    className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm tabular-nums text-on-surface outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary transition-colors"
              >
                Add to {activeDay.dayShort}
              </button>
            </form>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 1: SCHEDULE OVERVIEW + ASK AI COPILOT (mirrors AskAIWorkoutView Customize)
  // =========================================================================
  return (
    <div className="min-h-[100svh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col overflow-x-clip">
      <div className="w-full max-w-md lg:max-w-4xl mx-auto flex-1 flex flex-col">
        {/* Sticky Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-5 lg:px-8 pt-3.5 pb-3 flex items-center justify-between gap-2 border-b border-outline-variant/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="w-10 h-10 rounded-full bg-surface border border-outline-variant/80 flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="font-headline text-lg sm:text-xl font-bold text-on-surface truncate">
                New Workout
              </h1>
              <p className="font-label text-[11px] text-on-surface-variant truncate">
                {activeTrainingDays.length} training days · {totalExercisesCount} exercises
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAiPanelOpen((v) => !v)}
            aria-expanded={aiPanelOpen}
            className={`inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full font-label text-xs font-semibold transition-all shrink-0 ${
              aiPanelOpen
                ? 'bg-primary text-on-primary shadow-sm'
                : 'bg-surface border border-outline-variant text-on-surface hover:bg-surface-container-low'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ask AI</span>
          </button>
        </header>

        <main className="flex-1 px-5 lg:px-8 pt-4 pb-8 flex flex-col gap-4">
          {/* AI Workout Copilot Drawer */}
          {aiPanelOpen && (
            <section
              aria-label="AI workout copilot"
              className="rounded-3xl bg-primary text-on-primary p-4 flex flex-col gap-3 shadow-[0_6px_20px_rgba(20,22,25,0.14)]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-[15px] font-semibold">
                      AI Workout Copilot
                    </span>
                    <span className="font-label text-[11px] text-white/75 truncate">
                      {selectedClient
                        ? `Tailoring to ${selectedClient.name} (${selectedClient.goalLabel})`
                        : 'Generate a full week or request edits below'}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAiPanelOpen(false)}
                  aria-label="Close AI panel"
                  className="w-8 h-8 rounded-full bg-white/12 flex items-center justify-center hover:bg-white/20 shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* Quick AI Prompt Actions */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {[
                  {
                    label: 'Design Full Week',
                    mode: 'generate' as const,
                    prompt: `Design a ${daysPerWeek}-day ${splitStyle} ${goal} program (${equipment}, ${sessionMinutes} min).`,
                  },
                  {
                    label: 'Knee-friendly legs',
                    mode: 'modify' as const,
                    prompt: 'Make leg days knee-friendly using hip hinges, RDLs, and glute bridges.',
                  },
                  {
                    label: 'Swap Mon & Thu',
                    mode: 'modify' as const,
                    prompt: 'Swap Monday and Thursday workouts cleanly.',
                  },
                  {
                    label: 'Add Core finisher',
                    mode: 'modify' as const,
                    prompt: 'Add 1 short core exercise to each upper-body workout day.',
                  },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={aiLoading}
                    onClick={() => runWorkoutAI(chip.mode, chip.prompt)}
                    className="px-3 py-1.5 rounded-full bg-secondary border border-white/15 font-label text-[11px] font-semibold text-on-primary hover:bg-white/20 shrink-0 disabled:opacity-50"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runWorkoutAI(aiPrompt.trim() ? 'modify' : 'generate', aiPrompt);
                }}
                className="flex items-center gap-2 rounded-2xl bg-secondary border border-white/15 pl-3.5 pr-1.5 py-1.5"
              >
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Ask AI: e.g. Make Friday pull & add face pulls..."
                  className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-on-primary placeholder:text-white/55 outline-none"
                />
                <button
                  type="submit"
                  disabled={aiLoading}
                  aria-label="Run AI prompt"
                  className="min-h-9 px-3.5 rounded-xl bg-surface text-primary font-label text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-surface-container active:scale-95 transition-all shrink-0 disabled:opacity-60"
                >
                  {aiLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Building</span>
                    </>
                  ) : (
                    <>
                      <span>Apply</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>

              {aiSummary && (
                <p className="font-body text-xs text-white/85 leading-relaxed bg-white/10 rounded-xl px-3 py-2">
                  {aiSummary}
                </p>
              )}

              {aiError && (
                <div
                  role="alert"
                  className="rounded-xl bg-brand-coral/20 border border-brand-coral/40 px-3 py-2 text-xs text-on-primary flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{aiError}</span>
                </div>
              )}
            </section>
          )}

          {/* Plan Configuration Card */}
          <section className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7 flex flex-col gap-1">
                <label htmlFor="nw-title" className="font-label text-xs font-semibold text-on-surface-variant">
                  Plan Name
                </label>
                <input
                  id="nw-title"
                  type="text"
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  placeholder="e.g. 4-Day Upper / Lower"
                  className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-title text-sm font-semibold text-on-surface outline-none focus:bg-surface focus:border-primary"
                />
              </div>

              <div className="sm:col-span-5 flex flex-col gap-1">
                <label htmlFor="nw-client" className="font-label text-xs font-semibold text-on-surface-variant">
                  Assign to Client (Optional)
                </label>
                <select
                  id="nw-client"
                  value={assignClientId}
                  onChange={(e) => setAssignClientId(e.target.value)}
                  className="min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none"
                >
                  <option value="">Save to library only</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.goalLabel})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Goal + Days + Equipment + Duration Compact Controls */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <span className="font-label text-[11px] font-semibold text-on-surface-variant shrink-0 mr-1">
                  Goal:
                </span>
                {GOAL_OPTIONS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGoal(g)}
                    className={`px-3 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 transition-colors ${
                      goal === g
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <span className="font-label text-[11px] font-semibold text-on-surface-variant shrink-0 mr-1">
                    Days:
                  </span>
                  {DAYS_OPTIONS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => applyPatternPreset(d, splitStyle)}
                      className={`px-3 py-1.5 rounded-full font-mono text-xs font-semibold tabular-nums shrink-0 transition-colors ${
                        daysPerWeek === d
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <span className="font-label text-[11px] font-semibold text-on-surface-variant shrink-0 mr-1">
                    Time:
                  </span>
                  {DURATION_OPTIONS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        setSessionMinutes(mins);
                        setWeekDays((prev) =>
                          prev.map((wd) => (wd.isRest ? wd : { ...wd, durationMin: mins }))
                        );
                      }}
                      className={`px-3 py-1.5 rounded-full font-mono text-xs font-semibold tabular-nums shrink-0 transition-colors ${
                        sessionMinutes === mins
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <span className="font-label text-[11px] font-semibold text-on-surface-variant shrink-0 mr-1">
                  Gear:
                </span>
                {EQUIPMENT_OPTIONS.map((eq) => (
                  <button
                    key={eq}
                    type="button"
                    onClick={() => setEquipment(eq)}
                    className={`px-3 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 transition-colors ${
                      equipment === eq
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {eq}
                  </button>
                ))}
              </div>
            </div>

            {/* Split Preset Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 pt-0.5">
              {SPLIT_STYLE_OPTIONS.map((opt) => {
                const active = splitStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => applyPatternPreset(daysPerWeek, opt.id)}
                    className={`p-2.5 rounded-2xl border text-left transition-all ${
                      active
                        ? 'border-primary bg-surface-container-low/80'
                        : 'border-outline-variant bg-surface hover:bg-surface-container-low/50'
                    }`}
                  >
                    <p className="font-title text-xs font-semibold text-on-surface truncate">
                      {opt.label}
                    </p>
                    <p className="font-label text-[11px] text-on-surface-variant truncate mt-0.5">
                      {opt.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 7-Day Interactive Circle Toggle (mirrors User Workout Customize) */}
          <section className="rounded-3xl border border-outline-variant/80 bg-surface p-4 flex flex-col gap-3 shadow-[0_1px_3px_rgba(20,22,25,0.04)]">
            <div className="flex items-center justify-between gap-2">
              <span className="font-title text-[15px] font-semibold text-on-surface">
                Schedule (Mon–Sun)
              </span>
              <span className="font-label text-xs text-on-surface-variant tabular-nums">
                {activeTrainingDays.length} training days · tap day to toggle Rest
              </span>
            </div>

            <div className="grid grid-cols-7 gap-1.5 text-center">
              {orderedDays.map((day) => {
                const isRest = day.isRest || day.exercises.length === 0;
                return (
                  <button
                    key={day.dayIndex}
                    type="button"
                    onClick={() => handleToggleDayRest(day.dayIndex)}
                    aria-pressed={!isRest}
                    aria-label={`Toggle ${day.dayName} training or rest`}
                    className="flex flex-col items-center gap-1 py-0.5"
                  >
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      {day.dayShort}
                    </span>
                    <span
                      className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-label text-xs font-semibold transition-all active:scale-95 ${
                        isRest
                          ? 'border border-dashed border-surface-container-highest text-on-surface-variant/70 bg-surface-container-low/40'
                          : 'bg-primary text-on-primary shadow-xs'
                      }`}
                    >
                      {isRest ? 'R' : <Dumbbell className="w-3.5 h-3.5" aria-hidden="true" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 7-Day Split List (Tap any row to open full EditDay editor) */}
          <section
            aria-label="Weekly workout days"
            className="rounded-3xl border border-outline-variant/80 bg-surface px-3.5 py-2 flex flex-col divide-y divide-outline-variant/50 shadow-[0_1px_3px_rgba(20,22,25,0.04)]"
          >
            {orderedDays.map((day) => {
              const isRest = day.isRest || day.exercises.length === 0;
              const isChanged = changedDayIndices.includes(day.dayIndex);
              return (
                <button
                  key={day.dayIndex}
                  type="button"
                  onClick={() => openDayEditor(day.dayIndex)}
                  className={`min-h-[54px] px-2 py-2 flex items-center gap-3 text-left rounded-xl transition-colors ${
                    isChanged ? 'bg-surface-container-low/70' : 'hover:bg-surface-container-low'
                  }`}
                >
                  <span className="w-8 font-label text-xs font-semibold text-on-surface shrink-0">
                    {day.dayShort}
                  </span>

                  {isRest ? (
                    <>
                      <span className="w-7 h-7 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface-variant shrink-0">
                        <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="font-title text-[15px] font-medium text-on-surface-variant truncate">
                          Rest day
                        </p>
                        <p className="font-label text-[11px] text-on-surface-variant/80 truncate">
                          Recovery &amp; mobility · Tap to customize
                        </p>
                      </div>
                    </>
                  ) : (
                    <div className="flex-1 min-w-0">
                      <p className="font-title text-[15px] font-semibold text-on-surface truncate">
                        {day.focus}
                      </p>
                      <p className="font-label text-[11px] text-on-surface-variant truncate tabular-nums">
                        {formatMuscleBreakdown(day.exercises)} · {day.exercises.length} lifts
                      </p>
                    </div>
                  )}

                  {isChanged && (
                    <span className="px-2 py-0.5 rounded-full bg-primary text-on-primary font-label text-[10px] font-semibold shrink-0">
                      AI Updated
                    </span>
                  )}

                  <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                </button>
              );
            })}
          </section>
        </main>

        {/* Sticky Bottom Action Bar */}
        <footer className="sticky bottom-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md border-t border-outline-variant px-5 lg:px-8 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => openDayEditor(activeTrainingDays[0]?.dayIndex ?? 1)}
              className="flex-1 h-12 rounded-full border border-outline-variant bg-surface font-label text-sm font-semibold text-on-surface inline-flex items-center justify-center gap-1.5 hover:bg-surface-container-low active:scale-[0.98] transition-all"
            >
              <span>Design Days</span>
            </button>
            <button
              type="button"
              onClick={handleSaveAndShowReady}
              className="flex-[1.6] h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Save Workout Plan</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
