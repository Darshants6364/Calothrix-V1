import type { ReactNode } from 'react';
import type { WorkoutPlanDay } from '../../types/calothrix';
import { createExercisesForSplit } from '../workout/exerciseCatalog';

export const WORKOUT_GOAL_OPTIONS = ['Muscle Gain', 'Strength', 'Fat Loss', 'Athletic'] as const;
export const WORKOUT_DAYS_OPTIONS = [3, 4, 5, 6] as const;
export const WORKOUT_EQUIPMENT_OPTIONS: Array<'Full gym' | 'Dumbbells only' | 'Bodyweight'> = [
  'Full gym',
  'Dumbbells only',
  'Bodyweight',
];
export const WORKOUT_DURATION_OPTIONS = [30, 45, 60, 75] as const;

export type WorkoutGoalOption = (typeof WORKOUT_GOAL_OPTIONS)[number];
export type WorkoutEquipmentOption = (typeof WORKOUT_EQUIPMENT_OPTIONS)[number];

export function inferWorkoutGoal(raw?: string): WorkoutGoalOption {
  const lower = (raw ?? '').toLowerCase();
  if (lower.includes('fat') || lower.includes('cut') || lower.includes('lean')) return 'Fat Loss';
  if (lower.includes('strength') || lower.includes('power')) return 'Strength';
  if (lower.includes('athlet') || lower.includes('condition') || lower.includes('endurance')) {
    return 'Athletic';
  }
  return 'Muscle Gain';
}

export function inferSessionDuration(schedule: WorkoutPlanDay[]): number {
  const active = schedule.filter((d) => !d.isRest && d.durationMin > 0);
  if (active.length === 0) return 45;
  const avg = active.reduce((sum, d) => sum + d.durationMin, 0) / active.length;
  return WORKOUT_DURATION_OPTIONS.reduce((best, curr) =>
    Math.abs(curr - avg) < Math.abs(best - avg) ? curr : best
  );
}

const PREFERRED_DAY_ORDER = [1, 2, 4, 5, 3, 6, 0];
const DEFAULT_DAY_FOCUSES: Record<number, 'Upper' | 'Lower' | 'Push' | 'Pull' | 'Full body'> = {
  1: 'Upper',
  2: 'Lower',
  3: 'Full body',
  4: 'Push',
  5: 'Pull',
  6: 'Lower',
  0: 'Full body',
};

export function applyDaysPerWeekNonDestructive(
  weekDays: WorkoutPlanDay[],
  targetCount: number,
  durationMin: number
): WorkoutPlanDay[] {
  const currentActive = weekDays.filter((d) => !d.isRest && d.exercises.length > 0);
  const keepIndices = new Set(currentActive.map((d) => d.dayIndex));

  if (keepIndices.size > targetCount) {
    // Keep the first targetCount active days in Mon->Sun order
    const ordered = PREFERRED_DAY_ORDER.filter((idx) => keepIndices.has(idx));
    const trimmed = new Set(ordered.slice(0, targetCount));
    return weekDays.map((d) =>
      trimmed.has(d.dayIndex)
        ? d
        : { ...d, isRest: true, focus: 'Rest', durationMin: 0 }
    );
  }

  // Turn on additional days up to targetCount without touching existing training days
  for (const idx of PREFERRED_DAY_ORDER) {
    if (keepIndices.size >= targetCount) break;
    keepIndices.add(idx);
  }

  return weekDays.map((d) => {
    if (!keepIndices.has(d.dayIndex)) {
      return { ...d, isRest: true, focus: 'Rest', durationMin: 0 };
    }
    if (!d.isRest && d.exercises.length > 0) {
      return d;
    }
    if (d.exercises.length > 0) {
      return {
        ...d,
        isRest: false,
        focus: d.focus === 'Rest' || d.focus.startsWith('Rest') ? DEFAULT_DAY_FOCUSES[d.dayIndex] ?? 'Upper' : d.focus,
        durationMin: d.durationMin || durationMin,
      };
    }
    const split = DEFAULT_DAY_FOCUSES[d.dayIndex] ?? 'Upper';
    return {
      ...d,
      isRest: false,
      focus: split,
      durationMin,
      exercises: createExercisesForSplit(split, `auto-${d.dayIndex}-${Date.now()}`),
    };
  });
}

interface WorkoutPlanSetupCardProps {
  idPrefix: string;
  planName: string;
  onPlanNameChange: (value: string) => void;
  planNamePlaceholder?: string;
  contextLabel?: string;
  goal: string;
  onGoalChange: (goal: WorkoutGoalOption) => void;
  daysPerWeek: number;
  onDaysPerWeekChange: (days: number) => void;
  equipment: WorkoutEquipmentOption;
  onEquipmentChange: (eq: WorkoutEquipmentOption) => void;
  sessionMinutes: number;
  onSessionMinutesChange: (mins: number) => void;
  children?: ReactNode;
}

export function WorkoutPlanSetupCard({
  idPrefix,
  planName,
  onPlanNameChange,
  planNamePlaceholder = 'e.g. Custom Push / Pull / Legs',
  contextLabel,
  goal,
  onGoalChange,
  daysPerWeek,
  onDaysPerWeekChange,
  equipment,
  onEquipmentChange,
  sessionMinutes,
  onSessionMinutesChange,
  children,
}: WorkoutPlanSetupCardProps) {
  const inputId = `${idPrefix}-plan-title`;

  return (
    <section
      aria-label="Workout plan setup"
      className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-3.5 sm:p-4 flex flex-col gap-3"
    >
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor={inputId}
            className="font-label text-xs font-semibold text-on-surface-variant"
          >
            Plan Name
          </label>
          {contextLabel && (
            <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
              {contextLabel}
            </span>
          )}
        </div>
        <input
          id={inputId}
          type="text"
          value={planName}
          onChange={(e) => onPlanNameChange(e.target.value)}
          placeholder={planNamePlaceholder}
          className="w-full min-w-0 min-h-10 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-body text-base sm:text-sm font-medium text-on-surface outline-none focus:bg-surface focus:border-primary"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="font-label text-xs font-semibold text-on-surface-variant">
          Goal
        </span>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {WORKOUT_GOAL_OPTIONS.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => onGoalChange(g)}
              className={`min-h-10 px-3 rounded-full font-label text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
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

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
        <span className="font-label text-xs font-semibold text-on-surface-variant">
          Days / Week
        </span>
        <div className="flex items-center gap-1.5">
          {WORKOUT_DAYS_OPTIONS.map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => onDaysPerWeekChange(d)}
              className={`w-10 h-10 rounded-full font-mono text-xs font-semibold tabular-nums transition-colors ${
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
          {WORKOUT_EQUIPMENT_OPTIONS.map((eq) => (
            <button
              key={eq}
              type="button"
              onClick={() => onEquipmentChange(eq)}
              className={`min-w-0 min-h-10 px-1.5 sm:px-2 rounded-xl font-label text-[10.5px] min-[360px]:text-xs font-semibold whitespace-nowrap truncate transition-colors ${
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
          {WORKOUT_DURATION_OPTIONS.map((mins) => (
            <button
              key={mins}
              type="button"
              onClick={() => onSessionMinutesChange(mins)}
              className={`min-w-0 min-h-10 px-1.5 rounded-xl font-mono text-[11px] sm:text-xs font-semibold tabular-nums whitespace-nowrap transition-colors ${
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

      {children}
    </section>
  );
}
