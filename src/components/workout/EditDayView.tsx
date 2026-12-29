import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  GripVertical,
  Moon,
  Plus,
  Trash2,
} from 'lucide-react';
import type { WorkoutPlanDay, WorkoutPlanExercise } from '../../types/calothrix';
import { ExerciseGuideView } from './ExerciseGuideView';
import {
  BODY_MUSCLE_META,
  WorkoutBodyMap,
  focusToBodyMuscles,
  getCoveredBodyMuscles,
  suggestExercisesForBodyMuscles,
  type BodyMuscleId,
} from '../coach/WorkoutBodyMap';
import {
  SPLIT_PILL_OPTIONS,
  createExercisesForSplit,
  getPrimaryMuscleCategory,
  resolveSplitPill,
  summarizeMuscleGroups,
  type SplitPillOption,
} from './exerciseCatalog';
import { useAndroidBackHandler } from '../../context/CalothrixContext';

interface EditDayViewProps {
  day: WorkoutPlanDay;
  planDays?: WorkoutPlanDay[];
  onSelectPlanDay?: (dayIndex: number) => void;
  onBack: () => void;
  onDone: () => void;
  doneLabel?: string;
  onUpdateDay: (updated: WorkoutPlanDay) => void;
  onAddExercise: (selectedMuscles?: BodyMuscleId[]) => void;
}

const SETS_REPS_PRESETS = [
  '3 × 8',
  '3 × 10',
  '3 × 12',
  '4 × 8',
  '4 × 10',
  '4 × 12',
  '3 × 15',
];

function formatCompactSets(setsReps: string): string {
  return setsReps.replace(/\s*sets?\s*×\s*/i, ' × ').trim();
}

export function EditDayView({
  day,
  planDays,
  onSelectPlanDay,
  onBack,
  onDone,
  doneLabel = 'Done',
  onUpdateDay,
  onAddExercise,
}: EditDayViewProps) {
  const [activeSplit, setActiveSplit] = useState<SplitPillOption>(() =>
    resolveSplitPill(day.focus)
  );
  const [revealedDeleteId, setRevealedDeleteId] = useState<string | null>(null);
  const [editingSetsId, setEditingSetsId] = useState<string | null>(null);
  const [customSetsDraft, setCustomSetsDraft] = useState('');
  const [lastRemoved, setLastRemoved] = useState<{
    item: WorkoutPlanExercise;
    index: number;
  } | null>(null);
  const [lastSplitSnapshot, setLastSplitSnapshot] = useState<{
    focus: string;
    exercises: WorkoutPlanExercise[];
  } | null>(null);
  const [inspectedExercise, setInspectedExercise] = useState<{
    name: string;
    setsReps?: string;
    muscleGroup?: string;
  } | null>(null);
  const [bodyMapOpen, setBodyMapOpen] = useState(false);
  const [selectedMuscles, setSelectedMuscles] = useState<BodyMuscleId[]>(() =>
    focusToBodyMuscles(day.focus)
  );

  useAndroidBackHandler(true, () => {
    if (inspectedExercise) {
      setInspectedExercise(null);
      return true;
    }
    if (editingSetsId) {
      setEditingSetsId(null);
      return true;
    }
    if (revealedDeleteId) {
      setRevealedDeleteId(null);
      return true;
    }
    if (bodyMapOpen) {
      setBodyMapOpen(false);
      return true;
    }
    onBack();
    return true;
  });

  useEffect(() => {
    setActiveSplit(resolveSplitPill(day.focus));
    setSelectedMuscles(focusToBodyMuscles(day.focus));
    setRevealedDeleteId(null);
    setEditingSetsId(null);
  }, [day.dayIndex, day.focus]);

  useEffect(() => {
    if (!lastRemoved) return;
    const timer = window.setTimeout(() => setLastRemoved(null), 5000);
    return () => window.clearTimeout(timer);
  }, [lastRemoved]);

  useEffect(() => {
    if (!lastSplitSnapshot) return;
    const timer = window.setTimeout(() => setLastSplitSnapshot(null), 5000);
    return () => window.clearTimeout(timer);
  }, [lastSplitSnapshot]);

  const handleSelectSplit = (pill: SplitPillOption) => {
    setActiveSplit(pill);
    if (pill === 'Custom') {
      onUpdateDay({
        ...day,
        isRest: false,
        focus: day.focus || 'Custom',
      });
      return;
    }

    if (day.focus.toLowerCase() !== pill.toLowerCase()) {
      setLastSplitSnapshot({
        focus: day.focus,
        exercises: day.exercises,
      });
      setLastRemoved(null);
      onUpdateDay({
        ...day,
        isRest: false,
        focus: pill,
        exercises: createExercisesForSplit(pill, String(day.dayIndex)),
      });
    } else {
      onUpdateDay({
        ...day,
        isRest: false,
        focus: pill,
      });
    }
  };

  const handleUndoSplitChange = () => {
    if (!lastSplitSnapshot) return;
    setActiveSplit(resolveSplitPill(lastSplitSnapshot.focus));
    onUpdateDay({
      ...day,
      isRest: lastSplitSnapshot.exercises.length === 0 && lastSplitSnapshot.focus === 'Rest',
      focus: lastSplitSnapshot.focus,
      exercises: lastSplitSnapshot.exercises,
    });
    setLastSplitSnapshot(null);
  };

  const handleSetRestDay = () => {
    if (day.isRest && day.exercises.length === 0) return;
    setLastSplitSnapshot({
      focus: day.focus,
      exercises: day.exercises,
    });
    setLastRemoved(null);
    onUpdateDay({
      ...day,
      isRest: true,
      focus: 'Rest',
      durationMin: 0,
      exercises: [],
    });
  };

  const handleDeleteExercise = (exId: string) => {
    const idx = day.exercises.findIndex((e) => e.id === exId);
    if (idx === -1) return;
    const removed = day.exercises[idx];
    setLastSplitSnapshot(null);
    setLastRemoved({ item: removed, index: idx });
    setRevealedDeleteId(null);
    onUpdateDay({
      ...day,
      exercises: day.exercises.filter((e) => e.id !== exId),
    });
  };

  const handleUndo = () => {
    if (!lastRemoved) return;
    const next = [...day.exercises];
    const insertAt = Math.min(lastRemoved.index, next.length);
    next.splice(insertAt, 0, lastRemoved.item);
    onUpdateDay({
      ...day,
      isRest: false,
      exercises: next,
    });
    setLastRemoved(null);
  };

  const handleSaveSets = (exId: string, nextSets: string) => {
    const clean = nextSets.trim();
    if (!clean) {
      setEditingSetsId(null);
      return;
    }
    onUpdateDay({
      ...day,
      exercises: day.exercises.map((ex) =>
        ex.id === exId ? { ...ex, setsReps: clean } : ex
      ),
    });
    setEditingSetsId(null);
  };

  const isRestDay = day.isRest || day.exercises.length === 0;
  const muscleBreakdown = summarizeMuscleGroups(day.exercises);

  const coveredBodyMuscles = useMemo(
    () => getCoveredBodyMuscles(day.exercises),
    [day.exercises]
  );

  const suggestedBodyLifts = useMemo(
    () =>
      suggestExercisesForBodyMuscles(
        selectedMuscles,
        day.exercises.map((e) => e.name),
        'All'
      ),
    [selectedMuscles, day.exercises]
  );

  const handleToggleBodyMuscle = (muscleId: BodyMuscleId) => {
    setSelectedMuscles((prev) =>
      prev.includes(muscleId) ? prev.filter((m) => m !== muscleId) : [...prev, muscleId]
    );
  };

  const handleAutoAddBodyLifts = () => {
    if (suggestedBodyLifts.length === 0) return;
    const additions: WorkoutPlanExercise[] = suggestedBodyLifts.map((ex, idx) => ({
      id: `edit-bm-${ex.id}-${Date.now()}-${idx}`,
      name: ex.name,
      muscleGroup: ex.subMuscle,
      setsReps: ex.defaultSetsReps,
    }));
    const focusLabel =
      isRestDay || day.focus === 'Rest'
        ? selectedMuscles.map((id) => BODY_MUSCLE_META[id].label).slice(0, 2).join(' & ')
        : day.focus;
    onUpdateDay({
      ...day,
      isRest: false,
      focus: focusLabel || 'Custom',
      exercises: [...day.exercises, ...additions],
    });
  };

  if (inspectedExercise) {
    return (
      <ExerciseGuideView
        initialExerciseName={inspectedExercise.name}
        setsRepsOverride={inspectedExercise.setsReps}
        muscleGroupOverride={inspectedExercise.muscleGroup}
        dayExercises={day.exercises}
        contextLabel={`${day.dayName} · ${day.focus || 'Workout'}`}
        onBack={() => setInspectedExercise(null)}
      />
    );
  }

  return (
    <div className="min-h-[100dvh] bg-surface text-on-surface flex flex-col overflow-x-clip">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto bg-surface flex flex-col relative">
        {/* Header */}
        <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2 flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="font-headline text-xl leading-[26px] font-semibold text-on-surface truncate">
              {day.dayName}
            </h1>
            <p className="font-label text-xs text-on-surface-variant truncate">
              {isRestDay
                ? 'Rest day · Recovery & mobility'
                : planDays && planDays.length > 0
                ? `Review plan · ${day.focus} (${day.exercises.length})`
                : `${day.focus} · ${day.exercises.length} lifts`}
            </p>
          </div>
          <button
            type="button"
            onClick={onDone}
            className="h-10 px-5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold flex items-center justify-center hover:bg-secondary active:scale-95 transition-all shrink-0"
          >
            {doneLabel}
          </button>
        </header>

        <main
          className={`flex-1 px-4 sm:px-5 lg:px-8 pt-1 flex flex-col gap-3.5 ${
            lastRemoved || lastSplitSnapshot
              ? 'pb-20'
              : 'pb-[max(1.25rem,env(safe-area-inset-bottom))]'
          }`}
        >
          {/* Multi-Day Switcher (when reviewing full plan) */}
          {planDays && planDays.length > 0 && onSelectPlanDay && (
            <div
              className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
              role="tablist"
              aria-label="Plan days"
            >
              {planDays.map((pd) => {
                const isActive = pd.dayIndex === day.dayIndex;
                const pdIsRest = pd.isRest || pd.exercises.length === 0;
                return (
                  <button
                    key={pd.dayIndex}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      if (!isActive) onSelectPlanDay(pd.dayIndex);
                    }}
                    className={`px-3 min-h-[38px] py-1.5 rounded-full font-label text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 transition-colors ${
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
          )}

          {/* Muscle Coverage & Interactive 3D Body Map */}
          <section
            aria-label="Muscle breakdown and 3D body map"
            className="rounded-2xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="font-label text-xs font-semibold text-on-surface block truncate">
                  {isRestDay ? `${day.dayName} · Rest day` : `${day.dayName} · ${day.focus}`}
                </span>
                <span className="font-label text-[11px] text-on-surface-variant tabular-nums">
                  {isRestDay
                    ? 'Tap 3D map to pick muscles'
                    : `${day.exercises.length} ${day.exercises.length === 1 ? 'exercise' : 'exercises'}`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setBodyMapOpen((v) => !v)}
                aria-expanded={bodyMapOpen}
                className={`px-3 min-h-[38px] py-1.5 rounded-full font-label text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors ${
                  bodyMapOpen
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface border border-outline-variant text-on-surface hover:bg-surface-container'
                }`}
              >
                <span>{bodyMapOpen ? 'Hide map' : '3D Body Map'}</span>
                {bodyMapOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
            {!isRestDay && muscleBreakdown.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {muscleBreakdown.map((item) => (
                  <span
                    key={item.muscle}
                    className="px-2.5 py-0.5 rounded-full bg-brand-green/10 border border-brand-green/25 font-label text-[11px] font-semibold text-brand-green tabular-nums"
                  >
                    {item.count} {item.muscle}
                  </span>
                ))}
              </div>
            )}
            {bodyMapOpen && (
              <div className="pt-1 flex flex-col gap-2">
                <WorkoutBodyMap
                  compact
                  selectedMuscles={selectedMuscles}
                  onToggleMuscle={handleToggleBodyMuscle}
                  onReset={() => setSelectedMuscles([])}
                  coveredMuscles={coveredBodyMuscles}
                  onAutoAddSelected={handleAutoAddBodyLifts}
                  autoAddCount={suggestedBodyLifts.length}
                />
                {selectedMuscles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onAddExercise(selectedMuscles)}
                    className="h-10 rounded-full bg-surface border border-outline-variant font-label text-xs font-semibold text-on-surface flex items-center justify-center gap-1.5 hover:bg-surface-container transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                    <span>
                      Browse {selectedMuscles.map((id) => BODY_MUSCLE_META[id].label).slice(0, 2).join(' & ')} lifts
                    </span>
                  </button>
                )}
              </div>
            )}
          </section>

          {/* Split Focus Pills (dynamically switch day focus & preset lifts, or set Rest day) */}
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
                  className={`px-3.5 min-h-[38px] py-2 rounded-full font-label text-xs font-semibold shrink-0 inline-flex items-center transition-colors ${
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
              className={`px-3.5 min-h-[38px] py-2 rounded-full font-label text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                isRestDay
                  ? 'bg-primary text-on-primary'
                  : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
              }`}
            >
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Rest day</span>
            </button>
          </div>

          {/* Helper Copy */}
          <p className="font-label text-xs text-on-surface-variant font-normal">
            {isRestDay
              ? 'Tap a split pill above or Add exercise to turn this into a workout day'
              : 'Tap a split above to swap template · tap sets badge to edit sets'}
          </p>

          {/* Exercise Rows or Rest Day Card */}
          <div className="flex flex-col gap-2">
            {isRestDay ? (
              <div className="rounded-[24px] border border-dashed border-outline-variant bg-surface-container-low/70 p-7 text-center flex flex-col items-center gap-3">
                <span className="w-16 h-16 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface">
                  <Moon className="w-7 h-7" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-headline text-lg font-semibold text-on-surface">
                    Rest day
                  </h2>
                  <p className="font-body text-xs text-on-surface-variant mt-1 max-w-[260px]">
                    Recovery helps your muscles rebuild stronger. Skip lifting on {day.dayName} or add exercises anytime.
                  </p>
                </div>
              </div>
            ) : (
              day.exercises.map((ex) => {
                const isRevealed = revealedDeleteId === ex.id;
                const isEditingSets = editingSetsId === ex.id;
                const primaryMuscle = getPrimaryMuscleCategory(ex.name, ex.muscleGroup);

                if (isRevealed) {
                  return (
                    <div
                      key={ex.id}
                      className="relative h-[60px] overflow-hidden rounded-[20px] border border-outline-variant"
                    >
                      <button
                        type="button"
                        onClick={() => setRevealedDeleteId(null)}
                        className="absolute inset-y-0 left-0 right-[84px] bg-surface px-3 flex items-center gap-2.5 text-left"
                      >
                        <GripVertical
                          className="w-[18px] h-[18px] text-on-surface-variant shrink-0"
                          aria-hidden="true"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="font-title text-[15px] font-semibold text-on-surface truncate">
                            {ex.name}
                          </p>
                          <p className="font-label text-xs text-on-surface-variant font-normal truncate">
                            {primaryMuscle}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteExercise(ex.id)}
                        className="absolute right-0 inset-y-0 w-[84px] bg-primary text-on-primary flex flex-col items-center justify-center gap-0.5 font-label text-[11px] font-medium hover:bg-secondary transition-colors"
                      >
                        <Trash2 className="w-[18px] h-[18px]" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  );
                }

                return (
                  <div
                    key={ex.id}
                    className="rounded-[20px] border border-outline-variant bg-surface px-3 py-2.5 flex flex-col gap-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <GripVertical
                        className="w-[18px] h-[18px] text-on-surface-variant shrink-0"
                        aria-hidden="true"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setInspectedExercise({
                            name: ex.name,
                            setsReps: formatCompactSets(ex.setsReps),
                            muscleGroup: ex.muscleGroup,
                          })
                        }
                        aria-label={`Open exercise guide for ${ex.name}`}
                        className="flex-1 min-w-0 text-left group flex items-center gap-2 rounded-lg py-0.5 hover:bg-surface-container-low/70 transition-colors"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="font-title text-[15px] font-semibold text-on-surface group-hover:text-brand-green transition-colors truncate">
                            {ex.name}
                          </p>
                          <p className="font-label text-xs text-on-surface-variant font-normal truncate">
                            {primaryMuscle} · View guide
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
                          }
                        }}
                        className={`px-3 min-h-[38px] py-1.5 rounded-full border font-mono text-xs font-semibold tabular-nums shrink-0 transition-colors ${
                          isEditingSets
                            ? 'border-primary bg-primary text-on-primary'
                            : 'border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                        }`}
                      >
                        {formatCompactSets(ex.setsReps)}
                      </button>
                      <button
                        type="button"
                        onClick={() => setRevealedDeleteId(ex.id)}
                        aria-label={`Remove ${ex.name}`}
                        className="w-10 h-10 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low flex items-center justify-center shrink-0 transition-colors"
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
                              className={`min-h-[38px] px-3 py-1.5 rounded-full font-mono text-xs font-semibold tabular-nums transition-colors ${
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
                            className="flex-1 min-w-0 min-h-[38px] rounded-xl border border-outline-variant bg-surface-container-low px-3 py-1.5 font-mono text-xs text-on-surface focus:outline-none focus:border-primary"
                          />
                          <button
                            type="submit"
                            className="min-h-[38px] px-4 py-1.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary"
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

          {/* Add Exercise Dashed Button */}
          <button
            type="button"
            onClick={() => onAddExercise(selectedMuscles.length > 0 ? selectedMuscles : undefined)}
            className="h-[52px] rounded-2xl border border-dashed border-surface-container-highest bg-surface font-label text-sm font-semibold text-on-surface flex items-center justify-center gap-2 hover:bg-surface-container-low active:scale-[0.98] transition-all"
          >
            <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
            <span>Add exercise</span>
          </button>
        </main>

        {/* Undo Snackbar */}
        {(lastRemoved || lastSplitSnapshot) && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 lg:left-[calc(50%+8rem)] -translate-x-1/2 w-[calc(100%-40px)] max-w-[350px] h-12 rounded-full bg-primary text-on-primary px-5 flex items-center justify-between shadow-lg z-30"
          >
            <span className="font-body text-sm truncate pr-3">
              {lastRemoved
                ? `Removed ${lastRemoved.item.name}`
                : `Switched to ${day.focus}`}
            </span>
            <button
              type="button"
              onClick={lastRemoved ? handleUndo : handleUndoSplitChange}
              className="min-h-10 inline-flex items-center px-1 font-label text-sm font-semibold text-on-primary underline underline-offset-4 shrink-0"
            >
              Undo
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
