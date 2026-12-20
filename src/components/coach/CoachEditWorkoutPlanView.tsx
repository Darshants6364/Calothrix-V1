import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Loader2,
  Minus,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { analyzeClientWithAI } from '../../services/coachAiService';
import type { WorkoutPlanDay, WorkoutPlanExercise } from '../../types/calothrix';
import type { CoachClient } from '../../types/coach';
import {
  EXERCISE_CATALOG,
  MUSCLE_CATEGORIES,
  type MuscleCategory,
} from '../workout/exerciseCatalog';

interface EditableExercise {
  id: string;
  name: string;
  muscleGroup: string;
  sets: number;
  reps: number;
  weightKg: number;
}

interface EditableSplitDay {
  dayIndex: number;
  dayShort: string;
  dayName: string;
  isRest: boolean;
  focus: string;
  exercises: EditableExercise[];
}

const QUICK_ADD_EXERCISES: Array<{
  name: string;
  muscleGroup: string;
  sets: number;
  reps: number;
  weightKg: number;
}> = [
  { name: 'Cable Chest Fly', muscleGroup: 'Chest', sets: 3, reps: 12, weightKg: 15 },
  { name: 'Lat Pulldown', muscleGroup: 'Back', sets: 4, reps: 10, weightKg: 55 },
  { name: 'Bulgarian Split Squat', muscleGroup: 'Legs', sets: 3, reps: 10, weightKg: 20 },
  { name: 'Rope Triceps Pushdown', muscleGroup: 'Arms', sets: 3, reps: 12, weightKg: 22.5 },
];

function parseSetsReps(setsReps: string): { sets: number; reps: number } {
  const nums = setsReps.match(/\d+/g);
  if (nums && nums.length >= 2) {
    return {
      sets: Math.max(1, Number(nums[0]) || 3),
      reps: Math.max(1, Number(nums[1]) || 10),
    };
  }
  if (nums && nums.length === 1) {
    return { sets: Math.max(1, Number(nums[0]) || 3), reps: 10 };
  }
  return { sets: 3, reps: 10 };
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

function buildEditableSchedule(schedule: WorkoutPlanDay[]): EditableSplitDay[] {
  return schedule.map((day) => ({
    dayIndex: day.dayIndex,
    dayShort: day.dayShort,
    dayName: day.dayName,
    isRest: day.isRest,
    focus: day.focus,
    exercises: day.exercises.map((ex) => {
      const parsed = parseSetsReps(ex.setsReps);
      return {
        id: ex.id,
        name: ex.name,
        muscleGroup: ex.muscleGroup,
        sets: parsed.sets,
        reps: parsed.reps,
        weightKg: ex.weightKg ?? defaultLoadForExercise(ex.name),
      };
    }),
  }));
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
  const [planName, setPlanName] = useState(
    client.planName.includes('·')
      ? client.planName.split('·').slice(1).join('·').trim()
      : client.planName
  );
  const [days, setDays] = useState<EditableSplitDay[]>(() =>
    buildEditableSchedule(client.weeklySchedule)
  );
  const [activeDayIndex, setActiveDayIndex] = useState<number>(() => {
    const firstActive = client.weeklySchedule.find((d) => !d.isRest);
    return firstActive ? firstActive.dayIndex : 1;
  });
  const [coachNote, setCoachNote] = useState(client.coachNote);

  // Add Exercise modal
  const [addExOpen, setAddExOpen] = useState(false);
  const [pickerMuscle, setPickerMuscle] = useState<'All' | MuscleCategory>('All');
  const [exerciseSearch, setExerciseSearch] = useState('');
  const [customExName, setCustomExName] = useState('');
  const [customExSets, setCustomExSets] = useState('3');

  // AI Adjust loading
  const [aiLoading, setAiLoading] = useState(false);

  const activeDaysCount = useMemo(
    () => days.filter((d) => !d.isRest).length,
    [days]
  );

  const trainingDays = useMemo(
    () => days.filter((d) => !d.isRest),
    [days]
  );

  const activeDay = useMemo(
    () =>
      days.find((d) => d.dayIndex === activeDayIndex) ??
      trainingDays[0] ??
      days[0],
    [days, activeDayIndex, trainingDays]
  );

  const dayStats = useMemo(() => {
    const totalSets = activeDay.exercises.reduce((s, e) => s + e.sets, 0);
    const estMin = activeDay.isRest ? 0 : Math.max(25, totalSets * 3 + 4);
    return { totalSets, estMin };
  }, [activeDay]);

  const catalogFiltered = useMemo(() => {
    const q = exerciseSearch.trim().toLowerCase();
    return EXERCISE_CATALOG.filter((ex) => {
      const matchesCat = pickerMuscle === 'All' || ex.category === pickerMuscle;
      const matchesQuery =
        !q ||
        ex.name.toLowerCase().includes(q) ||
        ex.subMuscle.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [pickerMuscle, exerciseSearch]);

  const handleSetDaysPerWeek = (targetCount: 3 | 4 | 5 | 6) => {
    const preferredOrder = [1, 2, 4, 5, 3, 6, 0];
    const activeIndices = new Set(preferredOrder.slice(0, targetCount));

    setDays((prev) =>
      prev.map((d) => {
        const shouldBeActive = activeIndices.has(d.dayIndex);
        if (!shouldBeActive) {
          return { ...d, isRest: true };
        }
        if (d.isRest) {
          return {
            ...d,
            isRest: false,
            focus: d.focus === 'Rest Day' || d.focus.startsWith('Rest') ? 'Upper & Core' : d.focus,
            exercises:
              d.exercises.length > 0
                ? d.exercises
                : [
                    {
                      id: `auto-${d.dayIndex}-1`,
                      name: 'Incline Dumbbell Press',
                      muscleGroup: 'Chest',
                      sets: 3,
                      reps: 10,
                      weightKg: 25,
                    },
                    {
                      id: `auto-${d.dayIndex}-2`,
                      name: 'Lat Pulldown',
                      muscleGroup: 'Back',
                      sets: 3,
                      reps: 10,
                      weightKg: 55,
                    },
                  ],
          };
        }
        return d;
      })
    );

    if (!activeIndices.has(activeDayIndex)) {
      setActiveDayIndex(preferredOrder[0]);
    }
  };

  const handleStepExercise = (
    exIdx: number,
    field: 'sets' | 'reps' | 'weightKg',
    delta: number
  ) => {
    setDays((prev) =>
      prev.map((day) => {
        if (day.dayIndex !== activeDay.dayIndex) return day;
        return {
          ...day,
          exercises: day.exercises.map((ex, idx) => {
            if (idx !== exIdx) return ex;
            const minVal = field === 'weightKg' ? 0 : 1;
            const nextVal = Math.max(
              minVal,
              Number((ex[field] + delta).toFixed(1))
            );
            return { ...ex, [field]: nextVal };
          }),
        };
      })
    );
  };

  const handleRemoveExercise = (exIdx: number) => {
    setDays((prev) =>
      prev.map((day) =>
        day.dayIndex === activeDay.dayIndex
          ? { ...day, exercises: day.exercises.filter((_, i) => i !== exIdx) }
          : day
      )
    );
  };

  const handleAddExercise = (ex: Omit<EditableExercise, 'id'>) => {
    setDays((prev) =>
      prev.map((day) =>
        day.dayIndex === activeDay.dayIndex
          ? {
              ...day,
              isRest: false,
              exercises: [
                ...day.exercises,
                {
                  id: `coach-ex-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                  ...ex,
                },
              ],
            }
          : day
      )
    );
    setAddExOpen(false);
    onShowToast(`Added ${ex.name}`);
  };

  const handleCustomExerciseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = customExName.trim();
    if (!name) return;
    handleAddExercise({
      name,
      muscleGroup: 'Custom',
      sets: Math.max(1, Number(customExSets) || 3),
      reps: 10,
      weightKg: 20,
    });
    setCustomExName('');
  };

  const handleAiAdjust = async () => {
    setAiLoading(true);
    try {
      const analysis = await analyzeClientWithAI(client, 'workout');
      setDays((prev) =>
        prev.map((day) =>
          day.dayIndex === activeDay.dayIndex
            ? {
                ...day,
                exercises: day.exercises.map((ex) => ({
                  ...ex,
                  weightKg: Number((ex.weightKg + 2.5).toFixed(1)),
                })),
              }
            : day
        )
      );
      if (analysis.workoutInsights?.[0]) {
        setCoachNote(analysis.workoutInsights[0]);
      }
      onShowToast(`AI applied +2.5 kg progression on ${activeDay.focus}`);
    } catch {
      setDays((prev) =>
        prev.map((day) =>
          day.dayIndex === activeDay.dayIndex
            ? {
                ...day,
                exercises: day.exercises.map((ex) => ({
                  ...ex,
                  weightKg: Number((ex.weightKg + 2.5).toFixed(1)),
                })),
              }
            : day
        )
      );
      onShowToast('Applied +2.5 kg progressive overload');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSave = () => {
    const weeklySchedule: WorkoutPlanDay[] = days.map((d) => {
      const totalSets = d.exercises.reduce((s, e) => s + e.sets, 0);
      const exercises: WorkoutPlanExercise[] = d.exercises.map((e) => ({
        id: e.id,
        name: e.name,
        muscleGroup: e.muscleGroup,
        setsReps: `${e.sets} × ${e.reps}`,
        weightKg: e.weightKg,
      }));
      return {
        dayIndex: d.dayIndex,
        dayShort: d.dayShort,
        dayName: d.dayName,
        isRest: d.isRest,
        focus: d.focus,
        durationMin: d.isRest ? 0 : Math.max(25, totalSets * 3 + 4),
        exercises,
      };
    });

    const prefix = client.planName.includes('·')
      ? `${client.planName.split('·')[0].trim()} · `
      : '';

    onSave({
      planName: `${prefix}${planName.trim() || `${activeDaysCount}-Day Split`}`,
      weeklySchedule,
      coachNote: coachNote.trim() || client.coachNote,
    });
  };

  return (
    <div className="min-h-[100svh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col">
      <div className="w-full max-w-md lg:max-w-4xl mx-auto flex-1 flex flex-col">
        {/* Contextual Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-5 lg:px-8 pt-3.5 pb-3 grid grid-cols-[auto_1fr_auto] items-center gap-2 border-b border-outline-variant/70">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to client"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <div className="flex flex-col items-center text-center min-w-0">
            <h1 className="font-title text-[17px] font-semibold text-on-surface truncate">
              Edit Workout Plan
            </h1>
            <span className="font-label text-xs text-on-surface-variant truncate">
              {client.name} · {client.weekLabel || 'Week 4'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleAiAdjust}
            disabled={aiLoading}
            className="inline-flex items-center gap-1.5 min-h-10 px-3.5 py-1.5 rounded-full bg-surface border border-outline-variant shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface font-label text-xs font-semibold hover:bg-surface-container-low active:scale-95 transition-all shrink-0 disabled:opacity-60"
          >
            {aiLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            )}
            <span>{aiLoading ? 'Tuning' : 'AI Adjust'}</span>
          </button>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-5 lg:px-8 pt-4 pb-8 flex flex-col gap-3.5">
          {/* Plan Name & Days Per Week */}
          <section
            aria-label="Plan details"
            className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
          >
            <div className="flex flex-col gap-1.5">
              <label htmlFor="coach-wo-plan-name" className="font-label text-xs font-semibold text-on-surface">
                Plan Name
              </label>
              <input
                id="coach-wo-plan-name"
                type="text"
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                className="w-full min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-on-surface font-body text-sm focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="font-label text-xs font-medium text-on-surface-variant">
                Days per week
              </span>
              <div
                className="inline-flex rounded-full bg-surface-container-low p-0.5 border border-outline-variant"
                role="group"
                aria-label="Days per week"
              >
                {([3, 4, 5, 6] as const).map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => handleSetDaysPerWeek(cnt)}
                    className={`min-h-8 px-3 py-1 rounded-full font-label text-xs font-semibold transition-colors ${
                      activeDaysCount === cnt
                        ? 'bg-primary text-on-primary'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {cnt}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Split Day Selector */}
          <section aria-label="Training split days" className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-[16px] font-semibold text-on-surface">
                Training Split
              </h2>
              <span className="font-label text-xs text-on-surface-variant tabular-nums">
                {dayStats.totalSets} sets · ~{dayStats.estMin} min
              </span>
            </div>

            <div
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
              role="tablist"
              aria-label="Split days"
            >
              {trainingDays.map((day) => {
                const isSelected = day.dayIndex === activeDay.dayIndex;
                const shortTitle = day.focus.split(/[—(·]/)[0].trim().split(' ')[0];
                return (
                  <button
                    key={day.dayIndex}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setActiveDayIndex(day.dayIndex)}
                    className={`flex-1 min-w-[74px] min-h-11 py-2 px-2.5 rounded-2xl flex flex-col items-center justify-center transition-colors ${
                      isSelected
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface border border-outline-variant/80 text-on-surface-variant hover:bg-surface-container-low'
                    }`}
                  >
                    <span className="font-label text-[10px] opacity-75">
                      {day.dayShort}
                    </span>
                    <span className="font-label text-xs font-semibold truncate max-w-full">
                      {shortTitle}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Selected Day Exercises */}
          <section aria-label="Day exercises" className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col min-w-0 flex-1">
                <input
                  type="text"
                  aria-label="Training day focus title"
                  value={activeDay.focus}
                  onChange={(e) => {
                    const nextFocus = e.target.value;
                    setDays((prev) =>
                      prev.map((d) =>
                        d.dayIndex === activeDay.dayIndex ? { ...d, focus: nextFocus } : d
                      )
                    );
                  }}
                  className="font-title text-[16px] font-semibold text-on-surface bg-transparent border-b border-transparent focus:border-primary outline-none py-0.5 truncate"
                />
                <span className="font-label text-xs text-on-surface-variant">
                  Tap +/- to adjust sets, reps, or load
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2">
              {activeDay.exercises.map((ex, exIdx) => (
                <div
                  key={ex.id}
                  className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                        {ex.name}
                      </span>
                      <span className="font-label text-xs text-on-surface-variant">
                        {ex.muscleGroup}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveExercise(exIdx)}
                      aria-label={`Remove ${ex.name}`}
                      className="w-10 h-10 -mr-1 -mt-1 rounded-full flex items-center justify-center text-on-surface-variant hover:text-brand-coral hover:bg-brand-coral/10 transition-colors shrink-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <div className="flex items-center justify-between bg-surface-container-low rounded-xl border border-outline-variant/70 px-1.5 py-1.5 min-h-11">
                      <button
                        type="button"
                        onClick={() => handleStepExercise(exIdx, 'sets', -1)}
                        aria-label={`Decrease sets for ${ex.name}`}
                        className="w-9 h-9 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface active:scale-95"
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                        {ex.sets}s
                      </span>
                      <button
                        type="button"
                        onClick={() => handleStepExercise(exIdx, 'sets', 1)}
                        aria-label={`Increase sets for ${ex.name}`}
                        className="w-9 h-9 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface active:scale-95"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between bg-surface-container-low rounded-xl border border-outline-variant/70 px-1.5 py-1.5 min-h-11">
                      <button
                        type="button"
                        onClick={() => handleStepExercise(exIdx, 'reps', -1)}
                        aria-label={`Decrease reps for ${ex.name}`}
                        className="w-9 h-9 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface active:scale-95"
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                        {ex.reps}r
                      </span>
                      <button
                        type="button"
                        onClick={() => handleStepExercise(exIdx, 'reps', 1)}
                        aria-label={`Increase reps for ${ex.name}`}
                        className="w-9 h-9 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface active:scale-95"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="col-span-2 sm:col-span-1 flex items-center justify-between bg-surface-container-low rounded-xl border border-outline-variant/70 px-1.5 py-1.5 min-h-11">
                      <button
                        type="button"
                        onClick={() => handleStepExercise(exIdx, 'weightKg', -2.5)}
                        aria-label={`Decrease weight for ${ex.name}`}
                        className="w-9 h-9 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface active:scale-95"
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                        {ex.weightKg} kg
                      </span>
                      <button
                        type="button"
                        onClick={() => handleStepExercise(exIdx, 'weightKg', 2.5)}
                        aria-label={`Increase weight for ${ex.name}`}
                        className="w-9 h-9 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface active:scale-95"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setAddExOpen(true)}
              className="w-full min-h-11 rounded-2xl border border-dashed border-outline-variant bg-surface font-label text-xs font-semibold text-on-surface hover:bg-surface-container-low transition-colors flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Exercise</span>
            </button>
          </section>

          {/* Coach Notes */}
          <section aria-label="Coach notes" className="flex flex-col gap-1.5">
            <label htmlFor="coach-wo-notes" className="font-title text-[16px] font-semibold text-on-surface">
              Coach Notes
            </label>
            <textarea
              id="coach-wo-notes"
              rows={2}
              value={coachNote}
              onChange={(e) => setCoachNote(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-2xl bg-surface border border-outline-variant/80 text-on-surface font-body text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none resize-none"
            />
          </section>
        </main>

        {/* Sticky Save Bar */}
        <div className="sticky bottom-0 z-20 bg-surface/95 backdrop-blur-md border-t border-outline-variant/80 px-5 lg:px-8 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="px-5 min-h-12 rounded-full bg-surface-container-low border border-outline-variant font-label text-sm font-semibold text-on-surface flex items-center justify-center hover:bg-surface-container transition-colors shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.99] transition-all flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>Save Plan</span>
          </button>
        </div>
      </div>

      {/* Add Exercise Modal */}
      {addExOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ex-modal-title"
          className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setAddExOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-surface px-5 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-3.5 border-t sm:border border-outline-variant shadow-xl max-h-[85svh] overflow-y-auto"
          >
            <span
              aria-hidden="true"
              className="w-10 h-1 rounded-full bg-surface-container-highest mx-auto sm:hidden"
            />
            <div className="flex items-center justify-between gap-2">
              <h2 id="ex-modal-title" className="font-title text-lg font-semibold text-on-surface">
                Add Exercise
              </h2>
              <button
                type="button"
                onClick={() => setAddExOpen(false)}
                aria-label="Close"
                className="w-10 h-10 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-label text-xs font-medium text-on-surface-variant">
                Quick Add
              </span>
              <div className="grid grid-cols-2 gap-2">
                {QUICK_ADD_EXERCISES.map((item) => (
                  <button
                    key={item.name}
                    type="button"
                    onClick={() => handleAddExercise(item)}
                    className="text-left p-2.5 rounded-2xl bg-surface-container-low border border-outline-variant/80 hover:bg-surface-container transition-colors"
                  >
                    <div className="font-label text-xs font-semibold text-on-surface truncate">
                      {item.name}
                    </div>
                    <div className="font-label text-[11px] text-on-surface-variant mt-0.5">
                      {item.muscleGroup} · {item.sets} × {item.reps}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant/70">
              <span className="font-label text-xs font-medium text-on-surface-variant">
                Browse Exercise Library
              </span>
              <div className="relative flex items-center">
                <Search
                  className="w-4 h-4 text-on-surface-variant absolute left-3 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={exerciseSearch}
                  onChange={(e) => setExerciseSearch(e.target.value)}
                  placeholder="Search exercises..."
                  aria-label="Search exercise library"
                  className="w-full min-h-10 pl-9 pr-9 rounded-full bg-surface-container-low border border-outline-variant text-xs text-on-surface outline-none focus:border-primary"
                />
                {exerciseSearch && (
                  <button
                    type="button"
                    onClick={() => setExerciseSearch('')}
                    aria-label="Clear exercise search"
                    className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface absolute right-1"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {(['All', ...MUSCLE_CATEGORIES] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setPickerMuscle(cat)}
                    className={`min-h-8 px-3 rounded-full font-label text-xs font-semibold shrink-0 whitespace-nowrap transition-colors ${
                      pickerMuscle === cat
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low border border-outline-variant text-on-surface-variant'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="max-h-36 overflow-y-auto flex flex-col gap-1.5 pr-1">
                {catalogFiltered.length === 0 ? (
                  <div className="rounded-xl bg-surface-container-low p-3 text-center text-xs text-on-surface-variant">
                    No exercises match &ldquo;{exerciseSearch}&rdquo;.
                  </div>
                ) : (
                  catalogFiltered.slice(0, 12).map((item) => {
                    const parsed = parseSetsReps(item.defaultSetsReps);
                    return (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() =>
                          handleAddExercise({
                            name: item.name,
                            muscleGroup: item.subMuscle,
                            sets: parsed.sets,
                            reps: parsed.reps,
                            weightKg: defaultLoadForExercise(item.name),
                          })
                        }
                        className="w-full rounded-xl bg-surface-container-low border border-outline-variant/70 px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-surface-container transition-colors"
                      >
                        <span className="font-body text-xs font-semibold text-on-surface truncate">
                          {item.name}
                        </span>
                        <span className="font-mono text-[11px] text-on-surface-variant shrink-0">
                          {item.subMuscle} · {item.defaultSetsReps}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            <form
              onSubmit={handleCustomExerciseSubmit}
              className="flex flex-col gap-2 pt-2 border-t border-outline-variant/70"
            >
              <span className="font-label text-xs font-medium text-on-surface-variant">
                Or enter custom exercise
              </span>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customExName}
                  onChange={(e) => setCustomExName(e.target.value)}
                  placeholder="e.g., Face Pulls"
                  className="flex-1 min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-body text-sm text-on-surface outline-none focus:border-primary"
                />
                <input
                  type="number"
                  min={1}
                  max={10}
                  aria-label="Sets"
                  value={customExSets}
                  onChange={(e) => setCustomExSets(e.target.value)}
                  className="w-16 min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm text-on-surface tabular-nums outline-none focus:border-primary"
                />
              </div>
              <button
                type="submit"
                className="w-full min-h-11 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary transition-colors"
              >
                Add to Day
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
