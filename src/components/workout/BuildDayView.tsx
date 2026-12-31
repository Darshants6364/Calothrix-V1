import { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Moon, Plus, Search } from 'lucide-react';
import type { WorkoutPlanDay, WorkoutPlanExercise } from '../../types/calothrix';
import { ExerciseGuideView } from './ExerciseGuideView';
import {
  BODY_MUSCLE_META,
  WorkoutBodyMap,
  filterCatalogByBodyMuscles,
  focusToBodyMuscles,
  getCoveredBodyMuscles,
  suggestExercisesForBodyMuscles,
  type BodyMuscleId,
} from '../coach/WorkoutBodyMap';
import {
  SPLIT_PILL_OPTIONS,
  formatMuscleBreakdown,
  resolveSplitPill,
  type SplitPillOption,
} from './exerciseCatalog';
import { useAndroidBackHandler } from '../../context/CalothrixContext';
import { useCatalogExercises } from '../../services/appCatalogService';

interface BuildDayViewProps {
  day: WorkoutPlanDay;
  onBack: () => void;
  onUpdateDay: (updated: WorkoutPlanDay) => void;
  onBrowseAll: (split: SplitPillOption, selectedMuscles?: BodyMuscleId[]) => void;
  onDone: () => void;
}

export function BuildDayView({
  day,
  onBack,
  onUpdateDay,
  onBrowseAll,
  onDone,
}: BuildDayViewProps) {
  const [activeSplit, setActiveSplit] = useState<SplitPillOption>(() =>
    resolveSplitPill(day.focus)
  );
  const [selectedMuscles, setSelectedMuscles] = useState<BodyMuscleId[]>(() =>
    focusToBodyMuscles(day.focus)
  );
  const { exercises: catalogExercises, suggestedBySplit } = useCatalogExercises();
  const [inspectedExercise, setInspectedExercise] = useState<{
    name: string;
    setsReps?: string;
    muscleGroup?: string;
  } | null>(null);

  useAndroidBackHandler(
    !inspectedExercise,
    () => {
      onBack();
      return true;
    },
    0
  );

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

  const suggestions = useMemo(() => {
    if (selectedMuscles.length > 0) {
      return filterCatalogByBodyMuscles(catalogExercises, selectedMuscles, 'All', '')
        .slice(0, 8)
        .map((ex) => ({
          name: ex.name,
          muscle: ex.subMuscle,
          setsReps: ex.defaultSetsReps,
        }));
    }
    return suggestedBySplit[activeSplit] ?? [];
  }, [activeSplit, catalogExercises, selectedMuscles, suggestedBySplit]);

  const isExerciseAdded = (name: string) => {
    const norm = name.trim().toLowerCase();
    return day.exercises.some((ex) => ex.name.trim().toLowerCase() === norm);
  };

  const handleSelectSplit = (split: SplitPillOption) => {
    setActiveSplit(split);
    setSelectedMuscles(split === 'Custom' ? [] : focusToBodyMuscles(split));
    onUpdateDay({
      ...day,
      isRest: false,
      focus: split === 'Custom' ? (day.focus === 'Rest' ? 'Custom' : day.focus || 'Custom') : split,
    });
  };

  const handleToggleBodyMuscle = (muscleId: BodyMuscleId) => {
    setSelectedMuscles((prev) =>
      prev.includes(muscleId) ? prev.filter((m) => m !== muscleId) : [...prev, muscleId]
    );
  };

  const handleAutoAddBodyLifts = () => {
    if (suggestedBodyLifts.length === 0) return;
    const existingNames = new Set(
      day.exercises.map((ex) => ex.name.trim().toLowerCase())
    );
    const additions: WorkoutPlanExercise[] = suggestedBodyLifts
      .filter((ex) => !existingNames.has(ex.name.trim().toLowerCase()))
      .map((ex, idx) => ({
        id: `build-bm-${ex.id}-${Date.now()}-${idx}`,
        name: ex.name,
        muscleGroup: ex.subMuscle,
        setsReps: ex.defaultSetsReps,
      }));
    if (additions.length === 0) return;
    const focusLabel =
      day.isRest || day.focus === 'Rest'
        ? selectedMuscles.map((id) => BODY_MUSCLE_META[id].label).slice(0, 2).join(' & ')
        : activeSplit === 'Custom'
        ? day.focus || 'Custom'
        : activeSplit;
    onUpdateDay({
      ...day,
      isRest: false,
      focus: focusLabel || 'Custom',
      exercises: [...day.exercises, ...additions],
    });
  };

  const handleSetRestDay = () => {
    setSelectedMuscles([]);
    onUpdateDay({
      ...day,
      isRest: true,
      focus: 'Rest',
      durationMin: 0,
      exercises: [],
    });
  };

  const handleToggleSuggestion = (item: {
    name: string;
    muscle: string;
    setsReps: string;
  }) => {
    const norm = item.name.trim().toLowerCase();
    const exists = day.exercises.some(
      (ex) => ex.name.trim().toLowerCase() === norm
    );

    if (exists) {
      onUpdateDay({
        ...day,
        exercises: day.exercises.filter(
          (ex) => ex.name.trim().toLowerCase() !== norm
        ),
      });
      return;
    }

    const newExercise: WorkoutPlanExercise = {
      id: `build-ex-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: item.name,
      muscleGroup: item.muscle,
      setsReps: item.setsReps,
    };

    onUpdateDay({
      ...day,
      isRest: false,
      focus: activeSplit === 'Custom' ? day.focus || 'Custom' : activeSplit,
      exercises: [...day.exercises, newExercise],
    });
  };

  const handleAddAll = () => {
    const existingNames = new Set(
      day.exercises.map((ex) => ex.name.trim().toLowerCase())
    );
    const additions: WorkoutPlanExercise[] = suggestions
      .filter((item) => !existingNames.has(item.name.trim().toLowerCase()))
      .map((item, idx) => ({
        id: `build-all-${Date.now()}-${idx}`,
        name: item.name,
        muscleGroup: item.muscle,
        setsReps: item.setsReps,
      }));

    if (additions.length === 0) return;

    onUpdateDay({
      ...day,
      isRest: false,
      focus: activeSplit === 'Custom' ? day.focus || 'Custom' : activeSplit,
      exercises: [...day.exercises, ...additions],
    });
  };

  const addedCount = day.exercises.length;
  const isRestDay = day.isRest && addedCount === 0;

  if (inspectedExercise) {
    return (
      <ExerciseGuideView
        initialExerciseName={inspectedExercise.name}
        setsRepsOverride={inspectedExercise.setsReps}
        muscleGroupOverride={inspectedExercise.muscleGroup}
        dayExercises={day.exercises}
        contextLabel={`${day.dayName} · ${day.focus || activeSplit}`}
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
            className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <h1 className="font-headline text-xl leading-[26px] font-semibold text-on-surface flex-1 truncate">
            {day.dayName}
          </h1>
        </header>

        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-1 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-3.5">
            {/* Split Filter Pills */}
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
                    className={`px-3.5 min-h-[44px] py-2 rounded-full font-label text-xs font-semibold shrink-0 inline-flex items-center transition-colors ${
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
                className={`px-3.5 min-h-[44px] py-2 rounded-full font-label text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                  isRestDay
                    ? 'bg-primary text-on-primary'
                    : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                }`}
              >
                <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Rest day</span>
              </button>
            </div>

            {isRestDay && (
              <div className="rounded-[24px] border border-dashed border-outline-variant bg-surface-container-low/70 p-6 text-center flex flex-col items-center gap-2.5">
                <span className="w-14 h-14 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface">
                  <Moon className="w-6 h-6" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-headline text-base font-semibold text-on-surface">
                    Rest day
                  </h2>
                  <p className="font-body text-xs text-on-surface-variant mt-1 max-w-[260px]">
                    {day.dayName} is set for recovery &amp; mobility. Tap any split or add an exercise below if you want to train.
                  </p>
                </div>
              </div>
            )}

            {/* Interactive 3D Body Map */}
            <WorkoutBodyMap
              compact
              selectedMuscles={selectedMuscles}
              onToggleMuscle={handleToggleBodyMuscle}
              onReset={() => setSelectedMuscles([])}
              coveredMuscles={coveredBodyMuscles}
              onAutoAddSelected={handleAutoAddBodyLifts}
              autoAddCount={suggestedBodyLifts.length}
            />

            {/* Section Header */}
            <div className="flex items-center justify-between gap-2">
              <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                {selectedMuscles.length > 0
                  ? `${selectedMuscles.map((id) => BODY_MUSCLE_META[id].label).join(' + ')} (${suggestions.length})`
                  : `Suggested for ${activeSplit}`}
              </span>
              <button
                type="button"
                onClick={handleAddAll}
                className="px-3.5 py-1.5 min-h-[44px] rounded-full border border-outline-variant bg-surface font-label text-xs font-semibold text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
              >
                Add all {suggestions.length}
              </button>
            </div>

            {/* Suggested Exercises */}
            <div className="flex flex-col gap-2">
              {suggestions.map((item) => {
                const added = isExerciseAdded(item.name);
                return (
                  <div
                    key={item.name}
                    className={`min-h-[58px] rounded-[20px] border bg-surface px-3.5 py-2 flex items-center gap-2.5 transition-colors ${
                      added ? 'border-primary/45 bg-surface-container-low/40' : 'border-outline-variant'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setInspectedExercise({
                          name: item.name,
                          setsReps: item.setsReps,
                          muscleGroup: item.muscle,
                        })
                      }
                      aria-label={`Open exercise guide for ${item.name}`}
                      className="flex-1 min-w-0 text-left group flex items-center gap-2 rounded-lg py-0.5 hover:bg-surface-container-low/70 transition-colors"
                    >
                      <div className="flex-1 min-w-0">
                        <p className="font-title text-[15px] font-semibold text-on-surface group-hover:text-brand-green transition-colors truncate">
                          {item.name}
                        </p>
                        <p className="font-label text-xs text-on-surface-variant font-normal truncate">
                          {item.muscle} · {item.setsReps} · View guide
                        </p>
                      </div>
                      <ChevronRight
                        className="w-4 h-4 text-on-surface-variant/70 group-hover:text-brand-green shrink-0 transition-colors"
                        aria-hidden="true"
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleSuggestion(item)}
                      aria-label={
                        added ? `Remove ${item.name}` : `Add ${item.name}`
                      }
                      className={`min-h-[44px] px-3.5 rounded-full inline-flex items-center justify-center gap-1 font-label text-xs font-semibold shrink-0 active:scale-95 transition-all ${
                        added
                          ? 'bg-primary text-on-primary'
                          : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                      }`}
                    >
                      {added ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Added</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Add</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Browse All CTA */}
            <button
              type="button"
              onClick={() => onBrowseAll(activeSplit, selectedMuscles)}
              className="h-[52px] rounded-full border border-outline-variant bg-surface font-label text-sm font-semibold text-on-surface flex items-center justify-center gap-2 hover:bg-surface-container-low active:scale-[0.98] transition-all"
            >
              <Search className="w-[18px] h-[18px]" aria-hidden="true" />
              <span>
                {selectedMuscles.length > 0
                  ? 'Browse matching exercises'
                  : 'Browse all exercises'}
              </span>
            </button>
          </div>

          {/* Bottom Status + Done */}
          <div className="flex items-center gap-2.5 pt-2">
            <div className="flex-1 min-w-0">
              <p className="font-label text-xs text-on-surface font-semibold tabular-nums">
                {addedCount} {addedCount === 1 ? 'exercise' : 'exercises'} added
              </p>
              {addedCount > 0 && (
                <p className="font-label text-[11px] text-on-surface-variant truncate">
                  {formatMuscleBreakdown(day.exercises)}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onDone}
              className="h-12 px-7 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary active:scale-95 transition-all shrink-0"
            >
              Done
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
