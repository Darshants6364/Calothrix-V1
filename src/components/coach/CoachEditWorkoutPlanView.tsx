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
import { generateOrRefineWorkoutWithAI } from '../../services/coachAiService';
import { ExerciseGuideView } from '../workout/ExerciseGuideView';
import type { WorkoutPlanDay, WorkoutPlanExercise } from '../../types/calothrix';
import type { CoachClient } from '../../types/coach';
import { useAndroidBackHandler } from '../../context/CalothrixContext';
import { useCatalogExercises } from '../../services/appCatalogService';
import {
  EQUIPMENT_FILTERS,
  MUSCLE_CATEGORIES,
  formatMuscleBreakdown,
  getPrimaryMuscleCategory,
  type CatalogExercise,
  type EquipmentFilter,
  type MuscleCategory,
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
import { CoachEmptyState } from './CoachEmptyState';
import {
  WorkoutPlanSetupCard,
  applyDaysPerWeekNonDestructive,
  inferSessionDuration,
  inferWorkoutGoal,
  type WorkoutEquipmentOption,
  type WorkoutGoalOption,
} from './WorkoutPlanSetupCard';

type EditStep = 'overview' | 'browse-exercises' | 'exercise-guide';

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

function formatCompactSets(setsReps: string): string {
  return setsReps.replace(/\s*sets?\s*×\s*/i, ' × ').trim();
}

function defaultLoadForExercise(name: string): number {
  const lower = name.toLowerCase();
  if (lower.includes('squat') || lower.includes('deadlift')) return 90;
  if (lower.includes('leg press')) return 150;
  if (lower.includes('bench')) return 70;
  if (lower.includes('row') || lower.includes('pulldown') || lower.includes('thrust')) return 55;
  if (lower.includes('press')) return 25;
  if (lower.includes('curl') || lower.includes('raise') || lower.includes('fly')) return 12.5;
  return 22.5;
}

function estimateDurationMin(exercises: WorkoutPlanExercise[]): number {
  if (exercises.length === 0) return 0;
  const totalSets = exercises.reduce((sum, ex) => {
    const match = ex.setsReps.match(/(\d+)/);
    return sum + Math.max(1, Number(match?.[1]) || 3);
  }, 0);
  return Math.max(25, totalSets * 3 + 4);
}

function normalizeInitialWeek(schedule: WorkoutPlanDay[]): WorkoutPlanDay[] {
  return DISPLAY_DAYS.map((meta) => {
    const found = schedule.find((d) => d.dayIndex === meta.dayIndex);
    if (!found) {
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
    const isRest = Boolean(found.isRest) || found.exercises.length === 0;
    return {
      dayIndex: meta.dayIndex,
      dayShort: meta.dayShort,
      dayName: meta.dayName,
      isRest,
      focus: isRest ? 'Rest' : found.focus || 'Strength',
      durationMin: isRest ? 0 : found.durationMin || estimateDurationMin(found.exercises),
      exercises: isRest
        ? []
        : found.exercises.map((ex) => ({
            ...ex,
            setsReps: formatCompactSets(ex.setsReps || '3 × 10'),
          })),
    };
  });
}

interface CoachEditWorkoutPlanViewProps {
  client: CoachClient;
  onBack: () => void;
  onSave: (updates: {
    planName: string;
    weeklySchedule: WorkoutPlanDay[];
    coachNote: string;
  }) => void;
  onShowToast: (msg: string) => void;
}

export function CoachEditWorkoutPlanView({
  client,
  onBack,
  onSave,
  onShowToast,
}: CoachEditWorkoutPlanViewProps) {
  const { exercises: exerciseCatalog } = useCatalogExercises();
  const [step, setStep] = useState<EditStep>('overview');

  // Plan details
  const [planName, setPlanName] = useState(
    client.planName && client.planName !== 'No plan assigned'
      ? client.planName.includes('·')
        ? client.planName.split('·').slice(1).join('·').trim()
        : client.planName
      : ''
  );
  const [coachNote, setCoachNote] = useState(client.coachNote);
  const [goal, setGoal] = useState<WorkoutGoalOption>(() => inferWorkoutGoal(client.goalLabel));
  const [equipment, setEquipment] = useState<WorkoutEquipmentOption>('Full gym');
  const [sessionMinutes, setSessionMinutes] = useState<number>(() =>
    inferSessionDuration(client.weeklySchedule)
  );

  // Full 7-day schedule (Mon -> Sun order in UI)
  const [weekDays, setWeekDays] = useState<WorkoutPlanDay[]>(() =>
    normalizeInitialWeek(client.weeklySchedule)
  );
  const [activeDayIndex, setActiveDayIndex] = useState<number>(() => {
    const ordered = normalizeInitialWeek(client.weeklySchedule);
    const firstActive = ordered.find((d) => !d.isRest && d.exercises.length > 0);
    return firstActive ? firstActive.dayIndex : 1;
  });
  const [changedDayIndices, setChangedDayIndices] = useState<number[]>([]);

  // AI Workout Copilot drawer state
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSummary, setAiSummary] = useState<string | null>(null);

  // Browse Exercises & inline 3D Body Map filter state
  const [selectedMuscles, setSelectedMuscles] = useState<BodyMuscleId[]>(() => {
    const ordered = normalizeInitialWeek(client.weeklySchedule);
    const firstActive = ordered.find((d) => !d.isRest && d.exercises.length > 0);
    return focusToBodyMuscles(firstActive?.focus ?? '');
  });
  const [browseCategory, setBrowseCategory] = useState<'All' | MuscleCategory>('All');
  const [browseQuery, setBrowseQuery] = useState('');
  const [browseEq, setBrowseEq] = useState<EquipmentFilter>('All');

  // Inline sets / weight editor + undo toast
  const [editingSetsId, setEditingSetsId] = useState<string | null>(null);
  const [customSetsDraft, setCustomSetsDraft] = useState('');
  const [customWeightDraft, setCustomWeightDraft] = useState('');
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
  const [customWeightKg, setCustomWeightKg] = useState('');
  const [inspectedExercise, setInspectedExercise] = useState<{
    name: string;
    setsReps?: string;
    muscleGroup?: string;
    returnTo: 'overview' | 'browse-exercises';
  } | null>(null);

  useEffect(() => {
    if (!lastRemovedEx) return;
    const t = window.setTimeout(() => setLastRemovedEx(null), 5000);
    return () => window.clearTimeout(t);
  }, [lastRemovedEx]);

  useEffect(() => {
    if (!customModalOpen && !aiPanelOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (customModalOpen) setCustomModalOpen(false);
        else if (aiPanelOpen) setAiPanelOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [customModalOpen, aiPanelOpen]);

  useAndroidBackHandler(
    customModalOpen || aiPanelOpen || Boolean(editingSetsId),
    () => {
      if (customModalOpen) {
        setCustomModalOpen(false);
        return true;
      }
      if (aiPanelOpen) {
        setAiPanelOpen(false);
        return true;
      }
      if (editingSetsId) {
        setEditingSetsId(null);
        return true;
      }
      return false;
    },
    10
  );

  useAndroidBackHandler(
    step === 'browse-exercises',
    () => {
      setStep('overview');
      return true;
    },
    5
  );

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

  const totalExercisesCount = useMemo(
    () => activeTrainingDays.reduce((sum, d) => sum + d.exercises.length, 0),
    [activeTrainingDays]
  );

  const coveredBodyMuscles = useMemo(
    () => getCoveredBodyMuscles(activeDay.exercises, exerciseCatalog),
    [activeDay.exercises, exerciseCatalog]
  );

  const filteredCatalog = useMemo(() => {
    const base = filterCatalogByBodyMuscles(
      exerciseCatalog,
      browseQuery.trim() || browseCategory !== 'All' ? [] : selectedMuscles,
      browseEq,
      browseQuery
    );
    if (browseCategory === 'All') return base;
    return base.filter((ex) => ex.category === browseCategory);
  }, [exerciseCatalog, browseQuery, browseCategory, selectedMuscles, browseEq]);

  const suggestedBodyLifts = useMemo(
    () =>
      suggestExercisesForBodyMuscles(
        selectedMuscles,
        activeDay.exercises.map((e) => e.name),
        browseEq,
        exerciseCatalog
      ),
    [selectedMuscles, activeDay.exercises, browseEq, exerciseCatalog]
  );

  const activeIsRest = activeDay.isRest || activeDay.exercises.length === 0;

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
          `Update ${client.name}'s workout plan (${planName}) tailored to ${goal}, ${equipment}, ${sessionMinutes} min per session.`,
        goal,
        equipment,
        daysPerWeek: Math.max(3, activeTrainingDays.length || 4),
        sessionMinutes,
        splitStyle: planName.trim() || `${activeTrainingDays.length || 4}-Day Custom Split`,
        targetDayIndex: targetDayIdx,
        currentSchedule: mode === 'generate' ? undefined : weekDays,
        client,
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
          const exercises: WorkoutPlanExercise[] = isRest
            ? []
            : matched.exercises.map((ex, exIdx) => ({
                id: `ai-w-${meta.dayIndex}-${exIdx}-${Date.now()}`,
                name: ex.name,
                muscleGroup: ex.muscleGroup || 'Strength',
                setsReps: formatCompactSets(ex.setsReps || '3 × 10'),
                weightKg: defaultLoadForExercise(ex.name),
              }));
          return {
            dayIndex: meta.dayIndex,
            dayShort: meta.dayShort,
            dayName: meta.dayName,
            isRest,
            focus: isRest ? 'Rest' : matched.focus || 'Custom',
            durationMin: isRest ? 0 : Math.max(20, Number(matched.durationMin) || estimateDurationMin(exercises)),
            exercises,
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
        setAiSummary(response.summary || `Updated ${client.name}'s weekly training split.`);
        if (mode === 'modify') setAiPrompt('');
        onShowToast(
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
    updateDay({
      ...activeDay,
      isRest: false,
      focus: 'Strength Day',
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
      weightKg: defaultLoadForExercise(ex.name),
    }));
    const nextExercises = [...activeDay.exercises, ...addedItems];
    updateDay({
      ...activeDay,
      isRest: false,
      focus: focusLabel || 'Custom',
      durationMin: activeDay.durationMin || sessionMinutes,
      exercises: nextExercises,
    });
    onShowToast(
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
        durationMin: next.length === 0 ? 0 : activeDay.durationMin || sessionMinutes,
      });
      onShowToast(`Removed ${ex.name}`);
      return;
    }
    const nextExercises: WorkoutPlanExercise[] = [
      ...activeDay.exercises,
      {
        id: `coach-cat-${ex.id}-${Date.now()}`,
        name: ex.name,
        muscleGroup: ex.subMuscle,
        setsReps: ex.defaultSetsReps,
        weightKg: defaultLoadForExercise(ex.name),
      },
    ];
    updateDay({
      ...activeDay,
      isRest: false,
      focus: activeDay.isRest || activeDay.focus === 'Rest' ? ex.category : activeDay.focus,
      durationMin: activeDay.durationMin || sessionMinutes,
      exercises: nextExercises,
    });
    onShowToast(`Added ${ex.name} to ${activeDay.dayShort}`);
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
      durationMin: remaining.length === 0 ? 0 : activeDay.durationMin,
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

  const handleSaveSets = (exId: string, nextSets: string, nextWeightStr?: string) => {
    const cleanSets = nextSets.trim();
    const parsedWeight =
      nextWeightStr !== undefined && nextWeightStr.trim() !== ''
        ? Math.max(0, Number(nextWeightStr))
        : undefined;
    updateDay({
      ...activeDay,
      exercises: activeDay.exercises.map((ex) => {
        if (ex.id !== exId) return ex;
        return {
          ...ex,
          setsReps: cleanSets || ex.setsReps,
          ...(parsedWeight !== undefined && !Number.isNaN(parsedWeight)
            ? { weightKg: Number(parsedWeight.toFixed(1)) }
            : {}),
        };
      }),
    });
    setEditingSetsId(null);
  };

  const handleAddCustomExercise = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim();
    if (!trimmed) return;
    const setsClean = Math.max(1, Number(customSets) || 3);
    const repsClean = customReps.trim() || '12';
    const parsedWeight = customWeightKg.trim() ? Math.max(0, Number(customWeightKg)) : defaultLoadForExercise(trimmed);
    const nextExercises: WorkoutPlanExercise[] = [
      ...activeDay.exercises,
      {
        id: `coach-custom-${Date.now()}`,
        name: trimmed,
        muscleGroup: customMuscle,
        setsReps: `${setsClean} × ${repsClean}`,
        weightKg: Number.isNaN(parsedWeight) ? defaultLoadForExercise(trimmed) : parsedWeight,
      },
    ];
    updateDay({
      ...activeDay,
      isRest: false,
      focus: activeDay.isRest || activeDay.focus === 'Rest' ? customMuscle : activeDay.focus,
      durationMin: activeDay.durationMin || sessionMinutes,
      exercises: nextExercises,
    });
    setCustomName('');
    setCustomWeightKg('');
    setCustomModalOpen(false);
    onShowToast(`Added ${trimmed} to ${activeDay.dayShort}`);
  };

  const handleSave = () => {
    const schedule = [0, 1, 2, 3, 4, 5, 6].map((idx) => {
      const found = weekDays.find((d) => d.dayIndex === idx);
      if (found) {
        const isRest = found.isRest || found.exercises.length === 0;
        return {
          ...found,
          isRest,
          focus: isRest ? 'Rest' : found.focus,
          durationMin: isRest ? 0 : found.durationMin || estimateDurationMin(found.exercises),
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

    onSave({
      planName: planName.trim() || `${activeTrainingDays.length || 4}-Day Split`,
      weeklySchedule: schedule,
      coachNote: coachNote.trim() || client.coachNote,
    });
  };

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
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface border border-outline-variant p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl flex flex-col gap-3.5"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-title text-lg font-semibold text-on-surface">
            Add Custom Exercise
          </h2>
          <button
            type="button"
            onClick={() => setCustomModalOpen(false)}
            aria-label="Close"
            className="w-11 h-11 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="ew-ex-name" className="font-label text-xs font-semibold text-on-surface">
            Exercise Name
          </label>
          <input
            id="ew-ex-name"
            type="text"
            required
            placeholder="e.g. Chest-Supported Dumbbell Row"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            className="w-full min-w-0 min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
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
                className={`min-h-11 px-3 py-1 rounded-full font-label text-xs font-semibold transition-colors ${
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
          <div className="flex flex-col gap-1.5 min-w-0">
            <label htmlFor="ew-ex-sets" className="font-label text-xs font-semibold text-on-surface">
              Sets
            </label>
            <div className="flex items-center gap-1 flex-wrap">
              {['2', '3', '4', '5'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setCustomSets(s)}
                  className={`min-h-11 min-w-11 px-2.5 rounded-full font-mono text-xs font-semibold tabular-nums ${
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
              id="ew-ex-sets"
              type="number"
              inputMode="numeric"
              min={1}
              max={10}
              value={customSets}
              onChange={(e) => setCustomSets(e.target.value)}
              className="w-full min-w-0 min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums text-on-surface outline-none"
            />
          </div>
          <div className="flex flex-col gap-1.5 min-w-0">
            <label htmlFor="ew-ex-reps" className="font-label text-xs font-semibold text-on-surface">
              Reps / Time
            </label>
            <div className="flex items-center gap-1 flex-wrap">
              {['8', '10', '12', '15', '45s'].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setCustomReps(r)}
                  className={`min-h-11 px-2.5 rounded-full font-mono text-xs font-semibold tabular-nums ${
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
              id="ew-ex-reps"
              type="text"
              value={customReps}
              onChange={(e) => setCustomReps(e.target.value)}
              placeholder="12 or 45s"
              className="w-full min-w-0 min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums text-on-surface outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="ew-ex-weight" className="font-label text-xs font-semibold text-on-surface">
            Target Load (kg, optional)
          </label>
          <input
            id="ew-ex-weight"
            type="number"
            inputMode="decimal"
            min={0}
            step={0.5}
            value={customWeightKg}
            onChange={(e) => setCustomWeightKg(e.target.value)}
            placeholder="e.g. 25"
            className="w-full min-w-0 min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums text-on-surface outline-none focus:bg-surface focus:border-primary"
          />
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
  // STEP 2: FULL-PAGE EXERCISE LIBRARY (Mon–Sun Switcher + Inline 3D Body Map)
  // =========================================================================
  if (step === 'browse-exercises') {
    return (
      <div className="min-h-[100dvh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col overflow-x-clip">
        <div className="w-full max-w-md lg:max-w-3xl mx-auto flex-1 flex flex-col">
          <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 flex items-center justify-between gap-2 border-b border-outline-variant/80">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setStep('overview')}
                aria-label="Back to edit workout plan"
                className="w-11 h-11 rounded-full bg-surface border border-outline-variant/80 flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <h1 className="font-headline text-lg font-bold text-on-surface truncate">
                  Add Exercise
                </h1>
                <p className="font-label text-[11px] text-on-surface-variant truncate tabular-nums">
                  {client.name} · {activeDay.dayName} · {activeIsRest ? 'Rest Day' : activeDay.focus}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setStep('overview')}
              className="min-h-11 px-4 py-1.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all whitespace-nowrap shrink-0"
            >
              Done ({activeDay.exercises.length})
            </button>
          </header>

          <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-4 flex flex-col gap-3.5">
            {/* Mon–Sun Quick Day Switcher right inside the Library */}
            <div className="grid grid-cols-7 gap-1 min-w-0" aria-label="Switch workout day">
              {orderedDays.map((dayObj) => {
                const active = activeDay.dayIndex === dayObj.dayIndex;
                const isRest = dayObj.isRest || dayObj.exercises.length === 0;
                return (
                  <button
                    key={dayObj.dayIndex}
                    type="button"
                    onClick={() => handleSelectDay(dayObj)}
                    className={`min-w-0 w-full min-h-11 px-0.5 py-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 overflow-hidden transition-colors ${
                      active
                        ? 'bg-primary text-on-primary border-primary shadow-sm'
                        : 'bg-surface border-outline-variant/80 text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    <span className="font-label text-[10px] sm:text-[11px] leading-tight font-semibold whitespace-nowrap">
                      {dayObj.dayShort}
                    </span>
                    <span
                      className={`text-[10px] leading-tight font-medium whitespace-nowrap ${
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
                    className="flex-1 min-w-0 bg-transparent text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant outline-none"
                  />
                  {browseQuery && (
                    <button
                      type="button"
                      onClick={() => setBrowseQuery('')}
                      aria-label="Clear search"
                      className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface shrink-0"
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
                      className={`min-h-11 px-3 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 transition-colors ${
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
                      className={`min-h-11 px-3 py-1 rounded-full font-label text-[11px] font-semibold shrink-0 transition-colors ${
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
                    className="min-h-11 px-2 -mr-2 rounded-lg font-label text-[11px] font-semibold text-primary hover:underline shrink-0 inline-flex items-center"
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
                        className="min-h-11 px-3.5 py-2 rounded-full bg-surface border border-outline-variant font-label text-xs font-semibold text-on-surface"
                      >
                        Reset filters
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCustomName(browseQuery.trim());
                          setCustomModalOpen(true);
                        }}
                        className="min-h-11 px-4 py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold"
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

          <footer className="sticky bottom-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md border-t border-outline-variant px-4 sm:px-5 lg:px-8 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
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

  if (step === 'exercise-guide' && inspectedExercise) {
    return (
      <ExerciseGuideView
        initialExerciseName={inspectedExercise.name}
        setsRepsOverride={inspectedExercise.setsReps}
        muscleGroupOverride={inspectedExercise.muscleGroup}
        dayExercises={activeDay.exercises}
        contextLabel={`${activeDay.dayName} · ${activeDay.focus || 'Workout'}`}
        onBack={() => setStep(inspectedExercise.returnTo)}
        onShowToast={onShowToast}
      />
    );
  }

  // =========================================================================
  // STEP 1: EDIT WORKOUT PLAN (Matches Add New Workout UI + Mon–Sun Rail)
  // =========================================================================
  return (
    <div className="min-h-[100dvh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col overflow-x-clip">
      <div className="w-full max-w-md lg:max-w-4xl mx-auto flex-1 flex flex-col">
        {/* Sticky App Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 flex items-center justify-between gap-2 border-b border-outline-variant/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to client"
              className="w-11 h-11 rounded-full bg-surface border border-outline-variant/80 flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="font-headline text-lg sm:text-xl font-bold text-on-surface truncate">
                Edit Workout Plan
              </h1>
              <p className="font-label text-[11px] text-on-surface-variant truncate tabular-nums">
                {client.name} · {activeTrainingDays.length} training days · {totalExercisesCount}{' '}
                exercises
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setAiPanelOpen((v) => !v)}
            aria-expanded={aiPanelOpen}
            className={`inline-flex items-center gap-1.5 min-h-11 px-3.5 rounded-full font-label text-xs font-semibold transition-all shrink-0 ${
              aiPanelOpen
                ? 'bg-primary text-on-primary shadow-sm'
                : 'bg-surface border border-outline-variant text-on-surface hover:bg-surface-container-low'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ask AI</span>
          </button>
        </header>

        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-4 flex flex-col gap-3.5">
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
                      Tune with AI Coach
                    </span>
                    <span className="font-label text-[11px] text-on-surface-variant truncate">
                      Update {client.name}&apos;s split or refine any day
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAiPanelOpen(false)}
                  aria-label="Close AI panel"
                  className="w-11 h-11 rounded-full bg-surface-container-low text-on-surface-variant hover:text-on-surface flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {[
                  {
                    label: `Upgrade ${activeDay.dayShort}`,
                    mode: 'suggest-day' as const,
                    prompt: `Design or upgrade ${activeDay.dayName} (${
                      activeIsRest ? 'convert to balanced strength session' : activeDay.focus
                    }) tailored for ${client.name}'s goal: ${client.goalLabel}.`,
                    targetIdx: activeDay.dayIndex,
                  },
                  {
                    label: '4-Day Upper/Lower',
                    mode: 'generate' as const,
                    prompt: `4-day Upper/Lower program tailored for ${client.goalLabel}, 45 min.`,
                  },
                  {
                    label: '3-Day Full Body',
                    mode: 'generate' as const,
                    prompt: `3-day Full Body program tailored for ${client.goalLabel}, 45 min.`,
                  },
                  {
                    label: '5-Day PPL',
                    mode: 'generate' as const,
                    prompt: `5-day Push/Pull/Legs program tailored for ${client.goalLabel}, 60 min.`,
                  },
                ].map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={aiLoading}
                    onClick={() => runWorkoutAI(chip.mode, chip.prompt, chip.targetIdx)}
                    className="min-h-11 px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant/80 font-label text-[11px] font-semibold text-on-surface hover:bg-surface-container shrink-0 disabled:opacity-50"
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
                  placeholder="e.g., Make leg day knee-friendly or add more back volume"
                  className="flex-1 min-w-0 bg-transparent text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant/65 outline-none"
                />
                <button
                  type="submit"
                  disabled={aiLoading}
                  aria-label="Run AI prompt"
                  className="min-h-11 px-3.5 rounded-xl bg-primary text-on-primary font-label text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-secondary active:scale-95 transition-all shrink-0 disabled:opacity-60"
                >
                  {aiLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <>
                      <span>Update</span>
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

          <WorkoutPlanSetupCard
            idPrefix="ew"
            planName={planName}
            onPlanNameChange={setPlanName}
            planNamePlaceholder="e.g. Upper / Lower Hypertrophy"
            contextLabel={client.weekLabel ? `${client.weekLabel} · ${client.goalLabel}` : client.goalLabel}
            goal={goal}
            onGoalChange={setGoal}
            daysPerWeek={activeTrainingDays.length}
            onDaysPerWeekChange={(count) => {
              const next = applyDaysPerWeekNonDestructive(weekDays, count, sessionMinutes);
              setWeekDays(next);
              const stillValid = next.find((d) => d.dayIndex === activeDayIndex && !d.isRest);
              if (!stillValid) {
                const firstActive = next.find((d) => !d.isRest);
                if (firstActive) setActiveDayIndex(firstActive.dayIndex);
              }
            }}
            equipment={equipment}
            onEquipmentChange={setEquipment}
            sessionMinutes={sessionMinutes}
            onSessionMinutesChange={(mins) => {
              setSessionMinutes(mins);
              setWeekDays((prev) =>
                prev.map((wd) => (wd.isRest ? wd : { ...wd, durationMin: mins }))
              );
            }}
          >
            <div className="flex flex-col gap-1 pt-1 border-t border-outline-variant/60">
              <label htmlFor="ew-notes" className="font-label text-xs font-semibold text-on-surface-variant">
                Coach Notes
              </label>
              <textarea
                id="ew-notes"
                rows={2}
                value={coachNote}
                onChange={(e) => setCoachNote(e.target.value)}
                placeholder="Cue form, progressive overload, or recovery focus..."
                className="w-full px-3.5 py-2 rounded-xl bg-surface-container-low border border-outline-variant font-body text-base sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary resize-none"
              />
            </div>
          </WorkoutPlanSetupCard>

          {/* Unified Mon–Sun Day Rail */}
          <div className="grid grid-cols-7 gap-1 min-w-0" aria-label="Select workout day">
            {orderedDays.map((dayObj) => {
              const active = activeDay.dayIndex === dayObj.dayIndex;
              const isRest = dayObj.isRest || dayObj.exercises.length === 0;
              const isAiUpdated = changedDayIndices.includes(dayObj.dayIndex);
              return (
                <button
                  key={dayObj.dayIndex}
                  type="button"
                  onClick={() => handleSelectDay(dayObj)}
                  className={`relative min-w-0 w-full min-h-11 px-0.5 py-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 overflow-hidden transition-colors ${
                    active
                      ? 'bg-primary text-on-primary border-primary shadow-sm'
                      : 'bg-surface border-outline-variant/80 text-on-surface hover:bg-surface-container-low'
                  }`}
                >
                  {isAiUpdated && (
                    <span
                      className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-brand-sky"
                      aria-label="Updated by AI"
                    />
                  )}
                  <span className="font-label text-[10px] sm:text-[11px] leading-tight font-semibold whitespace-nowrap">
                    {dayObj.dayShort}
                  </span>
                  <span
                    className={`text-[10px] leading-tight font-medium whitespace-nowrap ${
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
            {/* Day Focus Header */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex-1 min-w-[160px]">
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
                    : `${activeDay.durationMin || estimateDurationMin(activeDay.exercises)} min · ${activeDay.exercises.length} ${
                        activeDay.exercises.length === 1 ? 'exercise' : 'exercises'
                      }`}
                </span>
              </div>

              <button
                type="button"
                onClick={handleToggleDayRest}
                className={`min-h-11 px-3 py-1.5 rounded-full border font-label text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors ${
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
              <CoachEmptyState
                compact
                variant="inset"
                kind="workout"
                title={
                  activeDay.isRest
                    ? `${activeDay.dayName} is a Rest Day.`
                    : `Plan ${activeDay.dayName}'s session.`
                }
                description={
                  activeDay.isRest
                    ? 'Scheduled for active recovery and daily steps, or add exercises anytime.'
                    : `Pick lifts from your exercise library to build ${activeDay.dayName}.`
                }
                primaryActionLabel={`Add Exercise to ${activeDay.dayShort}`}
                onPrimaryAction={openBrowsePage}
              />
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
                        className="px-2 py-0.5 rounded-md bg-brand-green/10 border border-brand-green/25 font-label text-[10px] font-semibold text-brand-green"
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
                      className="rounded-2xl bg-surface-container-low px-3 sm:px-3.5 py-2.5 flex flex-col gap-2"
                    >
                      <div className="flex items-center gap-1.5 sm:gap-2">
                        <div className="flex flex-col shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveExercise(idx, -1)}
                            aria-label={`Move ${ex.name} up`}
                            className="w-11 min-h-[44px] flex items-center justify-center text-on-surface-variant hover:text-on-surface disabled:opacity-25"
                          >
                            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === activeDay.exercises.length - 1}
                            onClick={() => handleMoveExercise(idx, 1)}
                            aria-label={`Move ${ex.name} down`}
                            className="w-11 min-h-[44px] flex items-center justify-center text-on-surface-variant hover:text-on-surface disabled:opacity-25"
                          >
                            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setInspectedExercise({
                              name: ex.name,
                              setsReps: formatCompactSets(ex.setsReps),
                              muscleGroup: ex.muscleGroup,
                              returnTo: 'overview',
                            });
                            setStep('exercise-guide');
                          }}
                          aria-label={`Open exercise guide for ${ex.name}`}
                          className="flex-1 min-w-0 text-left group flex items-center gap-1.5 sm:gap-2 rounded-xl -mx-1 px-1.5 py-0.5 hover:bg-surface/70 transition-colors"
                        >
                          <div className="flex-1 min-w-0">
                            <p className="font-title text-sm font-semibold text-on-surface group-hover:text-brand-green transition-colors truncate">
                              {ex.name}
                            </p>
                            <p className="font-body text-xs text-on-surface-variant truncate">
                              {primaryMuscle} · {ex.muscleGroup}
                              {ex.weightKg !== undefined && ex.weightKg > 0 ? ` · ${ex.weightKg} kg` : ''} · View guide
                            </p>
                          </div>
                          <ChevronRight
                            className="w-4 h-4 text-on-surface-variant/70 group-hover:text-brand-green shrink-0 transition-colors"
                            aria-hidden="true"
                          />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (isEditingSets) {
                              setEditingSetsId(null);
                            } else {
                              setEditingSetsId(ex.id);
                              setCustomSetsDraft(formatCompactSets(ex.setsReps));
                              setCustomWeightDraft(
                                ex.weightKg !== undefined ? String(ex.weightKg) : ''
                              );
                            }
                          }}
                          className={`min-h-11 px-2 sm:px-2.5 py-1 rounded-lg border font-mono text-xs font-semibold tabular-nums shrink-0 transition-colors ${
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
                          className="w-11 h-11 rounded-lg text-on-surface-variant hover:text-brand-coral hover:bg-brand-coral/10 flex items-center justify-center shrink-0 transition-colors"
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
                                onClick={() =>
                                  handleSaveSets(ex.id, preset, customWeightDraft)
                                }
                                className={`min-h-11 px-2.5 py-1 rounded-full font-mono text-xs font-semibold tabular-nums ${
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
                              handleSaveSets(ex.id, customSetsDraft, customWeightDraft);
                            }}
                            className="flex items-center gap-2 flex-wrap"
                          >
                            <input
                              type="text"
                              value={customSetsDraft}
                              onChange={(e) => setCustomSetsDraft(e.target.value)}
                              placeholder="e.g. 4 × 8"
                              aria-label="Sets and reps"
                              className="flex-1 min-w-[110px] min-h-11 rounded-xl border border-outline-variant bg-surface px-3 py-1.5 font-mono text-base sm:text-xs text-on-surface focus:outline-none focus:border-primary"
                            />
                            <input
                              type="number"
                              inputMode="decimal"
                              min={0}
                              step={0.5}
                              value={customWeightDraft}
                              onChange={(e) => setCustomWeightDraft(e.target.value)}
                              placeholder="kg"
                              aria-label="Target weight in kg"
                              className="w-16 sm:w-20 min-w-0 min-h-11 rounded-xl border border-outline-variant bg-surface px-2.5 py-1.5 font-mono text-base sm:text-xs tabular-nums text-on-surface focus:outline-none focus:border-primary"
                            />
                            <button
                              type="submit"
                              className="min-h-11 px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold shrink-0"
                            >
                              Apply
                            </button>
                          </form>
                        </div>
                      )}
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={openBrowsePage}
                  className="w-full min-h-11 rounded-2xl border border-dashed border-outline-variant bg-surface-container-low/60 px-3 py-2 font-label text-xs font-semibold text-on-surface flex items-center justify-center gap-1.5 hover:bg-surface-container transition-colors mt-1"
                >
                  <Plus className="w-4 h-4 text-primary" aria-hidden="true" />
                  <span>Add Exercise to {activeDay.dayShort}</span>
                </button>
              </div>
            )}
          </section>

          {/* Compact Weekly Overview Recap */}
          <section
            aria-label="Weekly schedule summary"
            className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-2"
          >
            <span className="font-label text-xs font-semibold text-on-surface-variant">
              Weekly Split Overview
            </span>
            <div className="flex flex-col gap-1.5">
              {orderedDays.map((day) => {
                const isRestDay = day.isRest || day.exercises.length === 0;
                const isSelected = day.dayIndex === activeDay.dayIndex;
                return (
                  <button
                    key={day.dayIndex}
                    type="button"
                    onClick={() => handleSelectDay(day)}
                    className={`min-h-11 rounded-2xl px-3 py-2 flex items-center gap-3 text-left transition-colors ${
                      isSelected
                        ? 'border border-primary/40 bg-surface-container-low'
                        : isRestDay
                        ? 'border border-dashed border-outline-variant/80 bg-surface-container-low/40 hover:bg-surface-container-low'
                        : 'border border-outline-variant/70 bg-surface hover:bg-surface-container-low/60'
                    }`}
                  >
                    <span
                      className={`w-8 font-label text-xs font-semibold shrink-0 ${
                        isRestDay ? 'text-on-surface-variant' : 'text-primary'
                      }`}
                    >
                      {day.dayShort}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-title text-xs sm:text-[13px] font-semibold text-on-surface truncate">
                        {isRestDay ? 'Rest day' : day.focus}
                      </p>
                      <p className="font-label text-[11px] text-on-surface-variant truncate">
                        {isRestDay
                          ? 'Recovery & mobility'
                          : formatMuscleBreakdown(day.exercises)}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-on-surface-variant tabular-nums shrink-0">
                      {isRestDay ? 'Rest' : `${day.exercises.length} lifts`}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </main>

        {lastRemovedEx && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-1/2 lg:left-[calc(50%+8rem)] -translate-x-1/2 w-[calc(100%-40px)] max-w-[340px] h-11 rounded-full bg-primary text-on-primary px-4 flex items-center justify-between shadow-lg z-30"
          >
            <span className="font-body text-xs truncate pr-3">
              Removed {lastRemovedEx.item.name}
            </span>
            <button
              type="button"
              onClick={handleUndoRemove}
              className="min-h-11 px-2.5 -mr-1.5 inline-flex items-center font-label text-xs font-semibold text-brand-sky underline underline-offset-4 shrink-0"
            >
              Undo
            </button>
          </div>
        )}

        {/* Sticky Bottom Save Bar */}
        <footer className="sticky bottom-0 z-20 bg-surface/95 backdrop-blur-md border-t border-outline-variant px-4 sm:px-5 lg:px-8 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="px-5 h-12 rounded-full bg-surface-container-low border border-outline-variant font-label text-sm font-semibold text-on-surface flex items-center justify-center hover:bg-surface-container transition-colors shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all"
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
