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
  createExercisesForSplit,
  formatMuscleBreakdown,
  getPrimaryMuscleCategory,
  type CatalogExercise,
  type EquipmentFilter,
  type MuscleCategory,
  type SplitPillOption,
} from '../workout/exerciseCatalog';
import {
  BODY_MUSCLE_META,
  WorkoutBodyMap,
  filterCatalogByBodyMuscles,
  focusToBodyMuscles,
  getCoveredBodyMuscles,
  suggestExercisesForBodyMuscles,
  type BodyMuscleId,
} from './WorkoutBodyMap';
import { generateOrRefineWorkoutWithAI } from '../../services/coachAiService';
import type { WorkoutPlanDay, WorkoutPlanExercise } from '../../types/calothrix';
import type { CoachClient, CoachPlanTemplate } from '../../types/coach';

interface CoachCreateWorkoutViewProps {
  clients?: CoachClient[];
  onBack: () => void;
  onSaveWorkoutPlan: (plan: CoachPlanTemplate, assignClientId?: string) => void;
  onCommitWorkoutPlan?: (plan: CoachPlanTemplate, assignClientId?: string) => void;
  onFinishToPlans?: () => void;
  onFinishToClient?: (clientId: string) => void;
  onShowToast?: (msg: string) => void;
}

type BuilderStep = 'overview' | 'browse-exercises' | 'plan-ready';

const GOAL_OPTIONS = ['Muscle Gain', 'Strength', 'Fat Loss', 'Athletic'] as const;
const DAYS_OPTIONS = [3, 4, 5, 6] as const;
const EQUIPMENT_OPTIONS: Array<'Full gym' | 'Dumbbells only' | 'Bodyweight'> = [
  'Full gym',
  'Dumbbells only',
  'Bodyweight',
];
const DURATION_OPTIONS = [30, 45, 60, 75] as const;
const SETS_REPS_PRESETS = ['3 × 8', '3 × 10', '3 × 12', '4 × 8', '4 × 10', '4 × 12', '3 × 15'];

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

export function CoachCreateWorkoutView({
  onBack,
  onSaveWorkoutPlan,
  onCommitWorkoutPlan,
  onFinishToPlans,
  onShowToast,
}: CoachCreateWorkoutViewProps) {
  const [step, setStep] = useState<BuilderStep>('overview');

  // Plan Metadata
  const [planName, setPlanName] = useState('4-Day Muscle Gain Plan');
  const [hasEditedPlanName, setHasEditedPlanName] = useState(false);
  const [goal, setGoal] = useState<(typeof GOAL_OPTIONS)[number]>('Muscle Gain');
  const [daysPerWeek, setDaysPerWeek] = useState<number>(4);
  const [equipment, setEquipment] = useState<'Full gym' | 'Dumbbells only' | 'Bodyweight'>(
    'Full gym'
  );
  const [sessionMinutes, setSessionMinutes] = useState<number>(45);

  // Weekly 7-day plan state
  const [weekDays, setWeekDays] = useState<WorkoutPlanDay[]>(() =>
    buildWeekDaysFromPattern(DEFAULT_SPLITS_BY_COUNT[4], 45)
  );
  const [activeDayIndex, setActiveDayIndex] = useState<number>(1);
  const [changedDayIndices, setChangedDayIndices] = useState<number[]>([]);

  // Ask AI Assistant state
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSummary, setAiSummary] = useState<string | null>(null);

  // Browse Exercises & 3D Body Map filter state
  const [selectedMuscles, setSelectedMuscles] = useState<BodyMuscleId[]>(() =>
    focusToBodyMuscles('Upper')
  );
  const [browseCategory, setBrowseCategory] = useState<'All' | MuscleCategory>('All');
  const [browseQuery, setBrowseQuery] = useState('');
  const [browseEq, setBrowseEq] = useState<EquipmentFilter>('All');

  // Inline sets editor + undo toast
  const [editingSetsId, setEditingSetsId] = useState<string | null>(null);
  const [customSetsDraft, setCustomSetsDraft] = useState('');
  const [lastRemovedEx, setLastRemovedEx] = useState<{
    dayIndex: number;
    item: WorkoutPlanExercise;
    index: number;
  } | null>(null);

  // Custom Exercise Modal
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customMuscle, setCustomMuscle] = useState<MuscleCategory>('Back');
  const [customSets, setCustomSets] = useState('3');
  const [customReps, setCustomReps] = useState('12');

  // Saved confirmation state
  const [savedPlan, setSavedPlan] = useState<CoachPlanTemplate | null>(null);

  useEffect(() => {
    if (!lastRemovedEx) return;
    const t = window.setTimeout(() => setLastRemovedEx(null), 5000);
    return () => window.clearTimeout(t);
  }, [lastRemovedEx]);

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

  const splitSummaryLabel = useMemo(() => {
    if (activeTrainingDays.length === 0) return 'Custom Rest Plan';
    const focuses = Array.from(new Set(activeTrainingDays.map((d) => d.focus)));
    return `${focuses.slice(0, 3).join(' / ')} · ${activeTrainingDays.length}d`;
  }, [activeTrainingDays]);

  const totalExercisesCount = useMemo(
    () => activeTrainingDays.reduce((sum, d) => sum + d.exercises.length, 0),
    [activeTrainingDays]
  );

  const coveredBodyMuscles = useMemo(
    () => getCoveredBodyMuscles(activeDay.exercises),
    [activeDay.exercises]
  );

  const filteredCatalog = useMemo(() => {
    const base = filterCatalogByBodyMuscles(
      EXERCISE_CATALOG,
      browseQuery.trim() || browseCategory !== 'All' ? [] : selectedMuscles,
      browseEq,
      browseQuery
    );
    if (browseCategory === 'All') return base;
    return base.filter((ex) => ex.category === browseCategory);
  }, [browseQuery, browseCategory, selectedMuscles, browseEq]);

  const suggestedBodyLifts = useMemo(
    () =>
      suggestExercisesForBodyMuscles(
        selectedMuscles,
        activeDay.exercises.map((e) => e.name),
        browseEq
      ),
    [selectedMuscles, activeDay.exercises, browseEq]
  );

  const updateDay = (updated: WorkoutPlanDay) => {
    setWeekDays((prev) => prev.map((d) => (d.dayIndex === updated.dayIndex ? updated : d)));
  };

  const handleSelectDay = (day: WorkoutPlanDay) => {
    setActiveDayIndex(day.dayIndex);
    setEditingSetsId(null);
    setSelectedMuscles(focusToBodyMuscles(day.focus));
  };

  const openBrowsePage = () => {
    setBrowseQuery('');
    setBrowseCategory('All');
    setSelectedMuscles(focusToBodyMuscles(activeDay.focus));
    setStep('browse-exercises');
  };

  const handleChangeDaysPerWeek = (count: number) => {
    const pattern = DEFAULT_SPLITS_BY_COUNT[count] ?? DEFAULT_SPLITS_BY_COUNT[4];
    setDaysPerWeek(count);
    const nextDays = buildWeekDaysFromPattern(pattern, sessionMinutes);
    setWeekDays(nextDays);
    setChangedDayIndices([]);
    setAiSummary(null);
    if (!hasEditedPlanName) {
      setPlanName(`${count}-Day ${goal} Plan`);
    }
    const currentAfter = nextDays.find((d) => d.dayIndex === activeDayIndex);
    if (currentAfter) {
      setSelectedMuscles(focusToBodyMuscles(currentAfter.focus));
    }
  };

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
          `Design a ${daysPerWeek}-day ${goal} workout plan for ${equipment}, ${sessionMinutes} min per session.`,
        goal,
        equipment,
        daysPerWeek,
        sessionMinutes,
        splitStyle: planName.trim() || `${daysPerWeek}-Day Custom Split`,
        targetDayIndex: targetDayIdx,
        currentSchedule: mode === 'generate' ? undefined : weekDays,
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
        if (response.planName && mode === 'generate' && !hasEditedPlanName) {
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
            ? `AI upgraded ${activeDay.dayName}`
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

  const handleToggleDayRest = () => {
    const becomingTraining = activeDay.isRest;
    if (!becomingTraining) {
      updateDay({ ...activeDay, isRest: true, focus: 'Rest', durationMin: 0, exercises: [] });
      setSelectedMuscles([]);
      return;
    }
    const defaultLabel = 'Strength Day';
    updateDay({
      ...activeDay,
      isRest: false,
      focus: defaultLabel,
      durationMin: sessionMinutes,
      exercises: activeDay.exercises,
    });
    setSelectedMuscles([]);
  };

  const handleToggleBodyMuscle = (muscleId: BodyMuscleId) => {
    setBrowseQuery('');
    setBrowseCategory('All');
    setSelectedMuscles((prev) =>
      prev.includes(muscleId) ? prev.filter((m) => m !== muscleId) : [...prev, muscleId]
    );
  };

  const handleAutoAddBodyLifts = () => {
    if (suggestedBodyLifts.length === 0) return;
    const focusLabel =
      activeDay.isRest || activeDay.focus === 'Rest'
        ? selectedMuscles.map((id) => BODY_MUSCLE_META[id].label).slice(0, 2).join(' & ')
        : activeDay.focus;
    const addedItems: WorkoutPlanExercise[] = suggestedBodyLifts.map((ex, idx) => ({
      id: `coach-bm-${ex.id}-${Date.now()}-${idx}`,
      name: ex.name,
      muscleGroup: ex.subMuscle,
      setsReps: ex.defaultSetsReps,
    }));
    updateDay({
      ...activeDay,
      isRest: false,
      focus: focusLabel || 'Custom',
      durationMin: activeDay.durationMin || sessionMinutes,
      exercises: [...activeDay.exercises, ...addedItems],
    });
    onShowToast?.(
      `Added ${addedItems.length} ${addedItems.length === 1 ? 'lift' : 'lifts'} to ${activeDay.dayShort}`
    );
  };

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
      onShowToast?.(`Removed ${ex.name}`);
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
    onShowToast?.(`Added ${ex.name} to ${activeDay.dayShort}`);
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
    onShowToast?.(`Added ${trimmed} to ${activeDay.dayShort}`);
  };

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
      assignedClientIds: [],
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
    if (onCommitWorkoutPlan) {
      onCommitWorkoutPlan(nextTemplate);
      setStep('plan-ready');
    } else {
      onSaveWorkoutPlan(nextTemplate);
    }
  };

  const activeIsRest = activeDay.isRest || activeDay.exercises.length === 0;

  const customExerciseModal = customModalOpen ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Add custom exercise"
      className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={() => setCustomModalOpen(false)}
    >
      <form
        onSubmit={handleAddCustomExercise}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md max-h-[90svh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface border border-outline-variant p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl flex flex-col gap-3.5"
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

        <div className="flex flex-col gap-1.5">
          <span className="font-label text-xs font-semibold text-on-surface">
            Muscle Group
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            {MUSCLE_CATEGORIES.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setCustomMuscle(m)}
                className={`min-h-8 px-3 py-1 rounded-full font-label text-xs font-semibold transition-colors ${
                  customMuscle === m
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-low border border-outline-variant text-on-surface'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="cw-ex-sets" className="font-label text-xs font-semibold text-on-surface">
              Sets
            </label>
            <div className="flex items-center gap-1 flex-wrap">
              {['2', '3', '4', '5'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setCustomSets(s)}
                  className={`min-h-9 min-w-9 px-2.5 rounded-full font-mono text-xs font-semibold tabular-nums ${
                    customSets === s
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low border border-outline-variant text-on-surface'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <input
              id="cw-ex-sets"
              type="number"
              min={1}
              max={10}
              value={customSets}
              onChange={(e) => setCustomSets(e.target.value)}
              className="min-h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm tabular-nums text-on-surface outline-none"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="cw-ex-reps" className="font-label text-xs font-semibold text-on-surface">
              Reps / Time
            </label>
            <div className="flex items-center gap-1 flex-wrap">
              {['8', '10', '12', '15', '45s'].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setCustomReps(r)}
                  className={`min-h-9 px-2.5 rounded-full font-mono text-xs font-semibold tabular-nums ${
                    customReps === r
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low border border-outline-variant text-on-surface'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <input
              id="cw-ex-reps"
              type="text"
              value={customReps}
              onChange={(e) => setCustomReps(e.target.value)}
              placeholder="12 or 45s"
              className="min-h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm tabular-nums text-on-surface outline-none"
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
  ) : null;

  // =========================================================================
  // STEP 3: PLAN READY CONFIRMATION
  // =========================================================================
  if (step === 'plan-ready' && savedPlan) {
    const restCount = 7 - activeTrainingDays.length;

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
              </p>
            </div>

            <div className="flex flex-col gap-1.5" aria-label="Weekly schedule recap">
              {orderedDays.map((day) => {
                const isRestDay = day.isRest || day.exercises.length === 0;
                return (
                  <button
                    key={day.dayIndex}
                    type="button"
                    onClick={() => {
                      handleSelectDay(day);
                      setStep('overview');
                    }}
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
            <button
              type="button"
              onClick={() => (onFinishToPlans ? onFinishToPlans() : onBack())}
              className="h-12 rounded-full bg-primary text-on-primary font-title text-[15px] font-bold flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all"
            >
              <span>View Workout Plans</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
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
  // STEP 2: ADD EXERCISE / EXERCISE LIBRARY PAGE (With Mon–Sun Switcher & 3D Body Map)
  // =========================================================================
  if (step === 'browse-exercises') {
    return (
      <div className="min-h-[100svh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col overflow-x-clip">
        <div className="w-full max-w-md lg:max-w-3xl mx-auto flex-1 flex flex-col">
          <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-5 lg:px-8 pt-3.5 pb-3 flex items-center justify-between gap-2 border-b border-outline-variant/80">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setStep('overview')}
                aria-label="Back to workout builder"
                className="w-10 h-10 rounded-full bg-surface border border-outline-variant/80 flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <h1 className="font-headline text-lg font-bold text-on-surface truncate">
                  Add Exercise
                </h1>
                <p className="font-label text-[11px] text-on-surface-variant truncate tabular-nums">
                  {activeDay.dayName} · {activeIsRest ? 'Rest Day' : activeDay.focus}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStep('overview')}
              className="min-h-10 px-4 py-1.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all whitespace-nowrap shrink-0"
            >
              Done ({activeDay.exercises.length})
            </button>
          </header>

          <main className="flex-1 px-5 lg:px-8 pt-4 pb-28 flex flex-col gap-3.5">
            {/* Mon-Sun Quick Day Switcher right inside the Library */}
            <div className="grid grid-cols-7 gap-1" aria-label="Switch workout day">
              {orderedDays.map((dayObj) => {
                const active = activeDay.dayIndex === dayObj.dayIndex;
                const isRest = dayObj.isRest || dayObj.exercises.length === 0;
                return (
                  <button
                    key={dayObj.dayIndex}
                    type="button"
                    onClick={() => handleSelectDay(dayObj)}
                    className={`min-h-12 rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition-colors ${
                      active
                        ? 'bg-primary text-on-primary border-primary shadow-sm'
                        : 'bg-surface border-outline-variant/80 text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    <span className="font-label text-[11px] font-semibold">
                      {dayObj.dayShort}
                    </span>
                    <span
                      className={`text-[9px] font-medium ${
                        active
                          ? 'text-on-primary/80'
                          : isRest
                          ? 'text-on-surface-variant'
                          : 'text-brand-blue-dark'
                      }`}
                    >
                      {isRest ? 'Rest' : `${dayObj.exercises.length} ex`}
                    </span>
                  </button>
                );
              })}
            </div>

            <WorkoutBodyMap
              selectedMuscles={selectedMuscles}
              onToggleMuscle={handleToggleBodyMuscle}
              onReset={() => setSelectedMuscles([])}
              coveredMuscles={coveredBodyMuscles}
              onAutoAddSelected={handleAutoAddBodyLifts}
              autoAddCount={suggestedBodyLifts.length}
            />

            <div className="rounded-3xl bg-surface border border-outline-variant/80 p-3.5 flex flex-col gap-2.5 shadow-[0_1px_3px_rgba(20,22,25,0.04)]">
              <div className="flex items-center gap-2">
                <div className="flex-1 min-w-0 h-11 rounded-full bg-surface-container-low px-3.5 flex items-center gap-2 border border-outline-variant/70 focus-within:border-primary">
                  <Search className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                  <input
                    type="text"
                    value={browseQuery}
                    onChange={(e) => setBrowseQuery(e.target.value)}
                    placeholder="Search exercises, muscle, pull..."
                    className="flex-1 min-w-0 bg-transparent text-sm text-on-surface placeholder:text-on-surface-variant outline-none"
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

                <button
                  type="button"
                  onClick={() => setCustomModalOpen(true)}
                  className="inline-flex items-center gap-1 h-11 px-3.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Custom</span>
                </button>
              </div>

              <div
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
                role="group"
                aria-label="Muscle categories"
              >
                {(['All', ...MUSCLE_CATEGORIES] as const).map((cat) => {
                  const active = browseCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setBrowseCategory(cat)}
                      className={`px-3 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 transition-colors ${
                        active
                          ? 'bg-primary text-on-primary'
                          : 'border border-outline-variant bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              <div
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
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
                      className={`px-3 py-1 rounded-full font-label text-[11px] font-semibold shrink-0 transition-colors ${
                        active
                          ? 'bg-primary text-on-primary'
                          : 'border border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {eq}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2 px-0.5 pt-0.5">
                <span className="font-label text-xs font-semibold text-on-surface-variant truncate">
                  {browseQuery.trim()
                    ? `${filteredCatalog.length} search results`
                    : browseCategory !== 'All'
                    ? `${browseCategory} · ${filteredCatalog.length} lifts`
                    : selectedMuscles.length > 0
                    ? `${selectedMuscles.map((id) => BODY_MUSCLE_META[id].label).join(' + ')} · ${filteredCatalog.length} lifts`
                    : `All muscles · ${filteredCatalog.length} lifts`}
                </span>
                {(selectedMuscles.length > 0 || browseCategory !== 'All' || browseEq !== 'All') && (
                  <button
                    type="button"
                    onClick={() => {
                      setBrowseQuery('');
                      setBrowseCategory('All');
                      setBrowseEq('All');
                      setSelectedMuscles([]);
                    }}
                    className="font-label text-[11px] font-semibold text-primary hover:underline shrink-0"
                  >
                    Show all
                  </button>
                )}
              </div>

              <div className="flex flex-col gap-2">
                {filteredCatalog.length === 0 ? (
                  <div className="rounded-2xl bg-surface-container-low p-4 text-center flex flex-col items-center gap-2">
                    <p className="font-body text-xs text-on-surface-variant">
                      No matching lifts found.
                    </p>
                    <div className="flex items-center gap-2 flex-wrap justify-center">
                      <button
                        type="button"
                        onClick={() => {
                          setBrowseQuery('');
                          setBrowseCategory('All');
                          setBrowseEq('All');
                          setSelectedMuscles([]);
                        }}
                        className="px-3.5 py-2 rounded-full bg-surface border border-outline-variant font-label text-xs font-semibold text-on-surface"
                      >
                        Reset filters
                      </button>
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
                  </div>
                ) : (
                  filteredCatalog.map((ex) => {
                    const selected = isCatalogSelected(ex.name);
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => handleToggleCatalogItem(ex)}
                        className={`w-full text-left min-h-[54px] rounded-2xl border px-3.5 py-2 flex items-center justify-between gap-2.5 transition-colors ${
                          selected
                            ? 'border-primary/60 bg-surface-container-low'
                            : 'border-outline-variant/80 bg-surface-container-low/50 hover:bg-surface-container-low'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-title text-[14px] font-semibold text-on-surface truncate">
                            {ex.name}
                          </p>
                          <p className="font-label text-[11px] text-on-surface-variant truncate">
                            {ex.subMuscle} · {ex.equipment} · {ex.defaultSetsReps}
                          </p>
                        </div>
                        <span
                          className={`inline-flex items-center gap-1 min-h-8 px-2.5 rounded-full font-label text-[11px] font-semibold shrink-0 transition-all ${
                            selected
                              ? 'bg-primary text-on-primary'
                              : 'border border-outline-variant bg-surface text-on-surface'
                          }`}
                        >
                          {selected ? (
                            <>
                              <Check className="w-3 h-3" aria-hidden="true" />
                              <span>Added</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3 h-3" aria-hidden="true" />
                              <span>Add</span>
                            </>
                          )}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </main>

          <footer className="sticky bottom-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md border-t border-outline-variant px-5 lg:px-8 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => setStep('overview')}
              className="w-full h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.98] transition-all"
            >
              Done ({activeDay.exercises.length} exercises)
            </button>
          </footer>
        </div>
        {customExerciseModal}
      </div>
    );
  }

  // =========================================================================
  // STEP 1: NEW WORKOUT BUILDER (Mon–Sun Top Rail + Direct Day Editor)
  // =========================================================================
  return (
    <div className="min-h-[100svh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col overflow-x-clip">
      <div className="w-full max-w-md lg:max-w-4xl mx-auto flex-1 flex flex-col">
        {/* Sticky App Header */}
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
              <p className="font-label text-[11px] text-on-surface-variant truncate tabular-nums">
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

        <main className="flex-1 px-5 lg:px-8 pt-4 pb-28 flex flex-col gap-3.5">
          {/* AI Workout Copilot Drawer */}
          {aiPanelOpen && (
            <section
              aria-label="AI workout copilot"
              className="rounded-3xl bg-surface border border-primary/25 p-4 flex flex-col gap-3 shadow-[0_2px_10px_rgba(20,22,25,0.06)]"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-[15px] font-semibold text-on-surface">
                      Build with AI Coach
                    </span>
                    <span className="font-label text-[11px] text-on-surface-variant truncate">
                      Generate a full split or refine any day
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAiPanelOpen(false)}
                  aria-label="Close AI panel"
                  className="w-8 h-8 rounded-full bg-surface-container-low text-on-surface-variant hover:text-on-surface flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {[
                  {
                    label: '4-Day Upper/Lower',
                    mode: 'generate' as const,
                    prompt: '4-day Upper/Lower muscle gain program, 45 min.',
                  },
                  {
                    label: '3-Day Full Body',
                    mode: 'generate' as const,
                    prompt: '3-day Full Body strength & fat loss program, 45 min.',
                  },
                  {
                    label: '5-Day PPL',
                    mode: 'generate' as const,
                    prompt: '5-day Push/Pull/Legs muscle gain program, 60 min.',
                  },
                  {
                    label: `Upgrade ${activeDay.dayShort}`,
                    mode: 'suggest-day' as const,
                    prompt: `Design or upgrade ${activeDay.dayName} (${
                      activeIsRest ? 'convert to balanced strength session' : activeDay.focus
                    }) for ${goal} using ${equipment}.`,
                    targetIdx: activeDay.dayIndex,
                  },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={aiLoading}
                    onClick={() => runWorkoutAI(chip.mode, chip.prompt, chip.targetIdx)}
                    className="px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant/80 font-label text-[11px] font-semibold text-on-surface hover:bg-surface-container shrink-0 disabled:opacity-50"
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
                className="flex items-center gap-2 rounded-2xl bg-surface-container-low border border-outline-variant pl-3.5 pr-1.5 py-1.5 focus-within:bg-surface focus-within:border-primary"
              >
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="e.g., 4-day muscle gain, dumbbells & cables, 60 min"
                  className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-on-surface placeholder:text-on-surface-variant/65 outline-none"
                />
                <button
                  type="submit"
                  disabled={aiLoading}
                  aria-label="Run AI prompt"
                  className="min-h-9 px-3.5 rounded-xl bg-primary text-on-primary font-label text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-secondary active:scale-95 transition-all shrink-0 disabled:opacity-60"
                >
                  {aiLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <>
                      <span>Generate</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>

              {aiSummary && (
                <p className="font-body text-xs text-on-surface leading-relaxed bg-surface-container-low border border-outline-variant/70 rounded-xl px-3 py-2">
                  {aiSummary}
                </p>
              )}

              {aiError && (
                <div
                  role="alert"
                  className="rounded-xl bg-brand-coral/10 border border-brand-coral/35 px-3 py-2 text-xs text-on-surface flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-brand-coral shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{aiError}</span>
                </div>
              )}
            </section>
          )}

          {/* Plan Setup Card (Compact 1-Line Controls: Plan Name, Goal, Days/Week, Equipment, Session Duration) */}
          <section className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-3.5 sm:p-4 flex flex-col gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="nw-title" className="font-label text-xs font-semibold text-on-surface-variant">
                Plan Name
              </label>
              <input
                id="nw-title"
                type="text"
                value={planName}
                onChange={(e) => {
                  setHasEditedPlanName(true);
                  setPlanName(e.target.value);
                }}
                placeholder="e.g. Custom Push / Pull / Legs"
                className="min-h-10 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-body text-sm font-medium text-on-surface outline-none focus:bg-surface focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Goal
              </span>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {GOAL_OPTIONS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => {
                      setGoal(g);
                      if (!hasEditedPlanName) {
                        setPlanName(`${daysPerWeek}-Day ${g} Plan`);
                      }
                    }}
                    className={`min-h-8 px-3 rounded-full font-label text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      goal === g
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Days / Week
              </span>
              <div className="flex items-center gap-1.5">
                {DAYS_OPTIONS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleChangeDaysPerWeek(d)}
                    className={`w-9 h-9 rounded-full font-mono text-xs font-semibold tabular-nums transition-colors ${
                      daysPerWeek === d
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Equipment
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {EQUIPMENT_OPTIONS.map((eq) => (
                  <button
                    key={eq}
                    type="button"
                    onClick={() => setEquipment(eq)}
                    className={`min-h-9 px-2 rounded-xl font-label text-[11px] sm:text-xs font-semibold whitespace-nowrap truncate transition-colors ${
                      equipment === eq
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    {eq}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Session Duration
              </span>
              <div className="grid grid-cols-4 gap-1.5">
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
                    className={`min-h-9 px-1.5 rounded-xl font-mono text-[11px] sm:text-xs font-semibold tabular-nums whitespace-nowrap transition-colors ${
                      sessionMinutes === mins
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    {mins} min
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Unified Mon–Sun Day Rail at Top */}
          <div className="grid grid-cols-7 gap-1" aria-label="Select workout day">
            {orderedDays.map((dayObj) => {
              const active = activeDay.dayIndex === dayObj.dayIndex;
              const isRest = dayObj.isRest || dayObj.exercises.length === 0;
              const isAiUpdated = changedDayIndices.includes(dayObj.dayIndex);
              return (
                <button
                  key={dayObj.dayIndex}
                  type="button"
                  onClick={() => handleSelectDay(dayObj)}
                  className={`relative min-h-12 rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    active
                      ? 'bg-primary text-on-primary border-primary shadow-sm'
                      : 'bg-surface border-outline-variant/80 text-on-surface hover:bg-surface-container-low'
                  }`}
                >
                  {isAiUpdated && (
                    <span
                      className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-brand-sky"
                      aria-label="Updated by AI"
                    />
                  )}
                  <span className="font-label text-[11px] font-semibold">
                    {dayObj.dayShort}
                  </span>
                  <span
                    className={`text-[9px] font-medium ${
                      active
                        ? 'text-on-primary/80'
                        : isRest
                        ? 'text-on-surface-variant'
                        : 'text-brand-blue-dark'
                    }`}
                  >
                    {isRest ? 'Rest' : `${dayObj.exercises.length} ex`}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Day Exercises Card (Editable Focus + Exercise Library Access) */}
          <section
            aria-label="Selected day workout"
            className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3.5"
          >
            {/* Day Focus Header (Trainer can type custom day focus name) */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex-1 min-w-0">
                <input
                  type="text"
                  aria-label="Day workout name"
                  value={activeDay.focus}
                  disabled={activeDay.isRest}
                  placeholder="Type day focus (e.g. Pull Day)..."
                  onChange={(e) => updateDay({ ...activeDay, focus: e.target.value })}
                  className="w-full bg-transparent font-title text-base font-semibold text-on-surface outline-none border-b border-outline-variant/50 focus:border-primary pb-0.5 disabled:opacity-65"
                />
                <span className="font-body text-xs text-on-surface-variant tabular-nums mt-0.5 block">
                  {activeDay.dayName} ·{' '}
                  {activeIsRest
                    ? 'Recovery day'
                    : `${activeDay.durationMin || sessionMinutes} min · ${activeDay.exercises.length} ${
                        activeDay.exercises.length === 1 ? 'exercise' : 'exercises'
                      }`}
                </span>
              </div>

              <button
                type="button"
                onClick={handleToggleDayRest}
                className={`min-h-9 px-3 py-1.5 rounded-full border font-label text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
                  activeDay.isRest
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-surface-container-low border-outline-variant text-on-surface hover:bg-surface-container'
                }`}
              >
                {activeDay.isRest ? (
                  <>
                    <Dumbbell className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Make Training Day</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Make Rest Day</span>
                  </>
                )}
              </button>
            </div>

            {activeIsRest ? (
              <div className="rounded-2xl bg-surface-container-low p-5 text-center flex flex-col items-center gap-2.5">
                <p className="font-body text-xs text-on-surface-variant">
                  {activeDay.isRest
                    ? 'Scheduled as an active recovery & step goal day.'
                    : `No exercises added for ${activeDay.dayName} yet.`}
                </p>
                <button
                  type="button"
                  onClick={openBrowsePage}
                  className="min-h-10 px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-secondary active:scale-95 transition-all"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add Exercise to {activeDay.dayShort}</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {coveredBodyMuscles.length > 0 && (
                  <div className="flex items-center gap-1.5 flex-wrap pb-1">
                    <span className="font-label text-[11px] text-on-surface-variant">
                      Muscles hit:
                    </span>
                    {coveredBodyMuscles.map((id) => (
                      <span
                        key={id}
                        className="px-2 py-0.5 rounded-full bg-brand-green/10 border border-brand-green/25 font-label text-[10px] font-semibold text-brand-green"
                      >
                        {BODY_MUSCLE_META[id].label}
                      </span>
                    ))}
                  </div>
                )}

                {activeDay.exercises.map((ex, idx) => {
                  const isEditingSets = editingSetsId === ex.id;
                  const primaryMuscle = getPrimaryMuscleCategory(ex.name, ex.muscleGroup);
                  return (
                    <div
                      key={ex.id}
                      className="rounded-2xl bg-surface-container-low px-3.5 py-2.5 flex flex-col gap-2"
                    >
                      <div className="flex items-center gap-2">
                        <div className="flex flex-col shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveExercise(idx, -1)}
                            aria-label={`Move ${ex.name} up`}
                            className="w-6 h-4 flex items-center justify-center text-on-surface-variant hover:text-on-surface disabled:opacity-25"
                          >
                            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === activeDay.exercises.length - 1}
                            onClick={() => handleMoveExercise(idx, 1)}
                            aria-label={`Move ${ex.name} down`}
                            className="w-6 h-4 flex items-center justify-center text-on-surface-variant hover:text-on-surface disabled:opacity-25"
                          >
                            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <div className="flex-1 min-w-0">
                          <p className="font-title text-sm font-semibold text-on-surface truncate">
                            {ex.name}
                          </p>
                          <p className="font-body text-xs text-on-surface-variant truncate">
                            {primaryMuscle} · {ex.muscleGroup}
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
                          className={`min-h-9 px-2.5 py-1 rounded-lg border font-mono text-xs font-semibold tabular-nums shrink-0 transition-colors ${
                            isEditingSets
                              ? 'border-primary bg-primary text-on-primary'
                              : 'border-outline-variant/70 bg-surface text-on-surface hover:bg-surface-container'
                          }`}
                        >
                          {formatCompactSets(ex.setsReps)}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleRemoveExercise(ex.id)}
                          aria-label={`Remove ${ex.name}`}
                          className="w-9 h-9 rounded-lg text-on-surface-variant hover:text-brand-coral hover:bg-brand-coral/10 flex items-center justify-center shrink-0 transition-colors"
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
                                className={`min-h-8 px-2.5 py-1 rounded-full font-mono text-xs font-semibold tabular-nums ${
                                  formatCompactSets(ex.setsReps) === preset
                                    ? 'bg-primary text-on-primary'
                                    : 'bg-surface border border-outline-variant/80 text-on-surface'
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
                              className="flex-1 min-w-0 rounded-xl border border-outline-variant bg-surface px-3 py-1.5 font-mono text-xs text-on-surface focus:outline-none focus:border-primary"
                            />
                            <button
                              type="submit"
                              className="px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold"
                            >
                              Apply
                            </button>
                          </form>
                        </div>
                      )}
                    </div>
                  );
                })}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={openBrowsePage}
                    className="sm:col-span-2 min-h-11 rounded-2xl border border-dashed border-outline-variant bg-surface-container-low/60 px-3 py-2 font-label text-xs font-semibold text-on-surface flex items-center justify-center gap-1.5 hover:bg-surface-container transition-colors"
                  >
                    <Plus className="w-4 h-4 text-primary" aria-hidden="true" />
                    <span>Add Exercise to {activeDay.dayShort}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCustomModalOpen(true)}
                    className="min-h-11 rounded-2xl border border-outline-variant bg-surface px-3 py-2 font-label text-xs font-semibold text-on-surface flex items-center justify-center gap-1.5 hover:bg-surface-container-low transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Custom</span>
                  </button>
                </div>
              </div>
            )}
          </section>
        </main>

        {lastRemovedEx && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-20 left-1/2 lg:left-[calc(50%+8rem)] -translate-x-1/2 w-[calc(100%-40px)] max-w-[340px] h-11 rounded-full bg-primary text-on-primary px-4 flex items-center justify-between shadow-lg z-30"
          >
            <span className="font-body text-xs truncate pr-3">
              Removed {lastRemovedEx.item.name}
            </span>
            <button
              type="button"
              onClick={handleUndoRemove}
              className="font-label text-xs font-semibold text-brand-sky underline underline-offset-4 shrink-0"
            >
              Undo
            </button>
          </div>
        )}

        {/* Sticky Bottom Save Bar */}
        <footer className="sticky bottom-0 z-20 bg-surface/95 backdrop-blur-md border-t border-outline-variant px-5 lg:px-8 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={handleSaveAndShowReady}
            className="w-full h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>Save Workout Plan</span>
          </button>
        </footer>
      </div>

      {customExerciseModal}
    </div>
  );
}
