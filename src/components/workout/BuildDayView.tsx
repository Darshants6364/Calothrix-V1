import { useState } from 'react';
import { Check, ChevronLeft, Plus, Search } from 'lucide-react';
import type { WorkoutPlanDay, WorkoutPlanExercise } from '../../types/calothrix';
import {
  SPLIT_PILL_OPTIONS,
  SUGGESTED_EXERCISES_BY_SPLIT,
  resolveSplitPill,
  type SplitPillOption,
} from './exerciseCatalog';

interface BuildDayViewProps {
  day: WorkoutPlanDay;
  onBack: () => void;
  onUpdateDay: (updated: WorkoutPlanDay) => void;
  onBrowseAll: (split: SplitPillOption) => void;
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

  const suggestions = SUGGESTED_EXERCISES_BY_SPLIT[activeSplit];

  const isExerciseAdded = (name: string) => {
    const norm = name.trim().toLowerCase();
    return day.exercises.some((ex) => ex.name.trim().toLowerCase() === norm);
  };

  const handleSelectSplit = (split: SplitPillOption) => {
    setActiveSplit(split);
    onUpdateDay({
      ...day,
      isRest: false,
      focus: split === 'Custom' ? day.focus || 'Custom' : split,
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

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      <div className="min-h-screen w-full max-w-md lg:max-w-3xl mx-auto bg-surface flex flex-col relative">
        {/* Header */}
        <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md px-5 lg:px-8 pt-4 pb-2 flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <h1 className="font-headline text-xl leading-[26px] font-semibold text-on-surface flex-1">
            {day.dayName}
          </h1>
        </header>

        <main className="flex-1 px-5 lg:px-8 pt-1 pb-6 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-3.5">
            {/* Split Filter Pills */}
            <div
              className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
              role="group"
              aria-label="Split focus"
            >
              {SPLIT_PILL_OPTIONS.map((pill) => {
                const active = activeSplit === pill;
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
            </div>

            {/* Section Header */}
            <div className="flex items-center justify-between gap-2">
              <span className="font-title text-[15px] font-semibold text-on-surface">
                Suggested for {activeSplit}
              </span>
              <button
                type="button"
                onClick={handleAddAll}
                className="px-3 py-1.5 min-h-[34px] rounded-full border border-outline-variant bg-surface font-label text-xs font-semibold text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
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
                    className="h-14 rounded-[20px] border border-outline-variant bg-surface px-3.5 flex items-center gap-3"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-title text-[15px] font-semibold text-on-surface truncate">
                        {item.name}
                      </p>
                      <p className="font-label text-xs text-on-surface-variant font-normal truncate">
                        {item.muscle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleSuggestion(item)}
                      aria-label={
                        added ? `Remove ${item.name}` : `Add ${item.name}`
                      }
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 active:scale-95 transition-all ${
                        added
                          ? 'bg-primary text-on-primary'
                          : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                      }`}
                    >
                      {added ? (
                        <Check className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Plus className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Browse All CTA */}
            <button
              type="button"
              onClick={() => onBrowseAll(activeSplit)}
              className="h-[52px] rounded-full border border-outline-variant bg-surface font-label text-sm font-semibold text-on-surface flex items-center justify-center gap-2 hover:bg-surface-container-low active:scale-[0.98] transition-all"
            >
              <Search className="w-[18px] h-[18px]" aria-hidden="true" />
              <span>Browse all 200+ exercises</span>
            </button>
          </div>

          {/* Bottom Status + Done */}
          <div className="flex items-center gap-2.5 pt-2">
            <span className="flex-1 font-label text-xs text-on-surface-variant font-normal tabular-nums">
              {addedCount} {addedCount === 1 ? 'exercise' : 'exercises'} added
            </span>
            <button
              type="button"
              onClick={onDone}
              className="h-12 px-7 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary active:scale-95 transition-all"
            >
              Done
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
