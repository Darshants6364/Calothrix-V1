import { useEffect, useState } from 'react';
import { ChevronLeft, GripVertical, Plus, Trash2 } from 'lucide-react';
import type { WorkoutPlanDay, WorkoutPlanExercise } from '../../types/calothrix';
import {
  SPLIT_PILL_OPTIONS,
  resolveSplitPill,
  type SplitPillOption,
} from './exerciseCatalog';

interface EditDayViewProps {
  day: WorkoutPlanDay;
  planDays?: WorkoutPlanDay[];
  onSelectPlanDay?: (dayIndex: number) => void;
  onBack: () => void;
  onDone: () => void;
  onUpdateDay: (updated: WorkoutPlanDay) => void;
  onAddExercise: () => void;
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

  useEffect(() => {
    if (!lastRemoved) return;
    const timer = window.setTimeout(() => setLastRemoved(null), 5000);
    return () => window.clearTimeout(timer);
  }, [lastRemoved]);

  const handleSelectSplit = (pill: SplitPillOption) => {
    setActiveSplit(pill);
    onUpdateDay({
      ...day,
      isRest: false,
      focus: pill === 'Custom' ? day.focus || 'Custom' : pill,
    });
  };

  const handleDeleteExercise = (exId: string) => {
    const idx = day.exercises.findIndex((e) => e.id === exId);
    if (idx === -1) return;
    const removed = day.exercises[idx];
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
          <button
            type="button"
            onClick={onDone}
            className="h-10 px-5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold flex items-center justify-center hover:bg-secondary active:scale-95 transition-all shrink-0"
          >
            Done
          </button>
        </header>

        <main className="flex-1 px-5 lg:px-8 pt-1 pb-24 flex flex-col gap-3.5">
          {/* Multi-Day Switcher (when reviewing full plan) */}
          {planDays && planDays.length > 0 && onSelectPlanDay && (
            <div
              className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
              role="tablist"
              aria-label="Plan days"
            >
              {planDays.map((pd) => {
                const isActive = pd.dayIndex === day.dayIndex;
                return (
                  <button
                    key={pd.dayIndex}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => {
                      if (!isActive) onSelectPlanDay(pd.dayIndex);
                    }}
                    className={`px-3 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                      isActive
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    <span>
                      {pd.dayShort} · {pd.focus}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                        isActive
                          ? 'bg-secondary text-on-primary'
                          : 'bg-surface-container-low text-on-surface-variant'
                      }`}
                    >
                      {pd.exercises.length}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Split Pills */}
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

          {/* Helper Copy */}
          <p className="font-label text-xs text-on-surface-variant font-normal">
            Tap remove to delete · tap sets badge to edit sets
          </p>

          {/* Exercise Rows */}
          <div className="flex flex-col gap-2">
            {day.exercises.length === 0 ? (
              <div className="rounded-[20px] border border-outline-variant bg-surface-container-low p-5 text-center flex flex-col items-center gap-1">
                <p className="font-title text-[15px] font-semibold text-on-surface">
                  No exercises added yet
                </p>
                <p className="font-body text-xs text-on-surface-variant">
                  Tap “Add exercise” below to pick from suggested lifts or browse the full catalog.
                </p>
              </div>
            ) : (
              day.exercises.map((ex) => {
                const isRevealed = revealedDeleteId === ex.id;
                const isEditingSets = editingSetsId === ex.id;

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
                            {ex.muscleGroup}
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
                      <div className="flex-1 min-w-0">
                        <p className="font-title text-[15px] font-semibold text-on-surface truncate">
                          {ex.name}
                        </p>
                        <p className="font-label text-xs text-on-surface-variant font-normal truncate">
                          {ex.muscleGroup}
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
                        onClick={() => setRevealedDeleteId(ex.id)}
                        aria-label={`Remove ${ex.name}`}
                        className="w-9 h-9 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low flex items-center justify-center shrink-0 transition-colors"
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

          {/* Add Exercise Dashed Button */}
          <button
            type="button"
            onClick={onAddExercise}
            className="h-[52px] rounded-2xl border border-dashed border-surface-container-highest bg-surface font-label text-sm font-semibold text-on-surface flex items-center justify-center gap-2 hover:bg-surface-container-low active:scale-[0.98] transition-all"
          >
            <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
            <span>Add exercise</span>
          </button>
        </main>

        {/* Undo Snackbar */}
        {lastRemoved && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-6 left-1/2 lg:left-[calc(50%+8rem)] -translate-x-1/2 w-[calc(100%-40px)] max-w-[350px] h-12 rounded-full bg-primary text-on-primary px-5 flex items-center justify-between shadow-lg z-30"
          >
            <span className="font-body text-sm truncate pr-3">
              Removed {lastRemoved.item.name}
            </span>
            <button
              type="button"
              onClick={handleUndo}
              className="font-label text-sm font-semibold text-on-primary underline underline-offset-4 shrink-0"
            >
              Undo
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
