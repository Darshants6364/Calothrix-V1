import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import { useCalothrix } from '../../context/CalothrixContext';
import type { CalothrixGoals } from '../../types/calothrix';

interface WeeklyWorkoutGoalViewProps {
  onBack: () => void;
}

type SplitOption = NonNullable<CalothrixGoals['preferredSplit']>;

const DAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;
const DAY_FULL_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const DEFAULT_TRAINING_DAYS = [false, true, true, true, true, true, false];

export function WeeklyWorkoutGoalView({ onBack }: WeeklyWorkoutGoalViewProps) {
  const { goals, updateGoals, completedWorkoutDays, showToast } = useCalothrix();

  const [isEditing, setIsEditing] = useState(false);

  const currentSplit: SplitOption = goals.preferredSplit ?? 'Push / Pull / Legs';
  const trainingDays =
    goals.trainingDays && goals.trainingDays.length === 7
      ? goals.trainingDays
      : DEFAULT_TRAINING_DAYS;

  const formatDaysPerWeek = (n: number) => `${n} ${n === 1 ? 'day' : 'days'} / week`;

  const [daysPerWeekInput, setDaysPerWeekInput] = useState(
    formatDaysPerWeek(goals.weeklyWorkoutDays)
  );
  const [durationInput, setDurationInput] = useState(`${goals.workoutMinutes} min`);
  const [burnInput, setBurnInput] = useState(`${goals.workoutBurnKcal} kcal`);
  const [splitInput, setSplitInput] = useState<SplitOption>(currentSplit);

  useEffect(() => {
    if (!isEditing) {
      setDaysPerWeekInput(formatDaysPerWeek(goals.weeklyWorkoutDays));
      setDurationInput(`${goals.workoutMinutes} min`);
      setBurnInput(`${goals.workoutBurnKcal} kcal`);
      setSplitInput(goals.preferredSplit ?? 'Push / Pull / Legs');
    }
  }, [isEditing, goals]);

  const parseNum = (val: string, fallback: number, min: number, max: number) => {
    const match = val.replace(/,/g, '').match(/\d+/);
    if (!match) return fallback;
    const num = Number(match[0]);
    if (!Number.isFinite(num)) return fallback;
    return Math.min(max, Math.max(min, num));
  };

  const handleToggleDay = (index: number) => {
    const nextDays = trainingDays.map((active, i) => (i === index ? !active : active));
    updateGoals({ trainingDays: nextDays });
  };

  const handleToggleEdit = () => {
    if (!isEditing) {
      setIsEditing(true);
      return;
    }

    const nextWeeklyDays = parseNum(daysPerWeekInput, goals.weeklyWorkoutDays, 1, 7);
    const nextDuration = parseNum(durationInput, goals.workoutMinutes, 10, 240);
    const nextBurn = parseNum(burnInput, goals.workoutBurnKcal, 50, 2000);

    updateGoals({
      weeklyWorkoutDays: nextWeeklyDays,
      workoutMinutes: nextDuration,
      workoutBurnKcal: nextBurn,
      preferredSplit: splitInput,
    });

    setIsEditing(false);
    showToast('Weekly workout goal saved');
  };

  const doneCount = Math.min(completedWorkoutDays, goals.weeklyWorkoutDays);

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface-page text-on-surface flex flex-col">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 backdrop-blur-md border-b border-outline-variant px-4 sm:px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2.5 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Profile"
            className="justify-self-start w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <h1 className="justify-self-center font-title text-base sm:text-lg font-semibold text-on-surface truncate max-w-full text-center">
            Weekly workout goal
          </h1>

          <button
            type="button"
            onClick={handleToggleEdit}
            className={`justify-self-end px-4 min-h-[44px] rounded-full font-label text-sm font-semibold active:scale-95 transition-all duration-100 shrink-0 ${
              isEditing
                ? 'bg-primary text-on-primary hover:bg-secondary'
                : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
            }`}
          >
            {isEditing ? 'Save' : 'Edit'}
          </button>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
          {/* Summary Header */}
          <section
            aria-label="Weekly workout summary"
            className="flex flex-col items-center gap-1 py-1 text-center"
          >
            <p className="font-label text-xs font-semibold tracking-[0.2px] text-on-surface-variant">
              Weekly target
            </p>
            <h2 className="font-display text-[32px] leading-[36px] tracking-[-0.5px] font-bold text-on-surface tabular-nums">
              {formatDaysPerWeek(goals.weeklyWorkoutDays)}
            </h2>
            <span className="mt-1 inline-flex items-center px-3.5 py-1.5 rounded-lg bg-surface border border-outline-variant font-title text-[15px] font-semibold text-brand-green tabular-nums">
              {`${doneCount} of ${goals.weeklyWorkoutDays} done`}
            </span>
          </section>

          {/* Session Targets Section */}
          <section aria-label="Workout target" className="flex flex-col gap-1.5">
            <h3 className="font-title text-lg font-semibold text-on-surface">Session targets</h3>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Workouts per week
                </span>
                {isEditing ? (
                  <div className="relative min-w-0 max-w-[55%] shrink-0">
                    <select
                      value={daysPerWeekInput}
                      onChange={(e) => setDaysPerWeekInput(e.target.value)}
                      aria-label="Workouts per week"
                      className="w-full min-h-[44px] appearance-none truncate font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:border-primary cursor-pointer"
                    >
                      <option value="1 day / week">1 day / week</option>
                      <option value="2 days / week">2 days / week</option>
                      <option value="3 days / week">3 days / week</option>
                      <option value="4 days / week">4 days / week</option>
                      <option value="5 days / week">5 days / week</option>
                      <option value="6 days / week">6 days / week</option>
                      <option value="7 days / week">7 days / week</option>
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                    {formatDaysPerWeek(goals.weeklyWorkoutDays)}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Session duration
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    inputMode="numeric"
                    value={durationInput}
                    onChange={(e) => setDurationInput(e.target.value)}
                    aria-label="Session duration"
                    className="w-24 min-h-[44px] shrink-0 text-right font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary"
                  />
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                    {`${goals.workoutMinutes} min`}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Active burn goal
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    inputMode="numeric"
                    value={burnInput}
                    onChange={(e) => setBurnInput(e.target.value)}
                    aria-label="Active burn goal"
                    className="w-24 min-[380px]:w-28 min-h-[44px] shrink-0 text-right font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary"
                  />
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                    {`${goals.workoutBurnKcal} kcal`}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Preferred split
                </span>
                {isEditing ? (
                  <div className="relative min-w-0 max-w-[55%] shrink-0">
                    <select
                      value={splitInput}
                      onChange={(e) => setSplitInput(e.target.value as SplitOption)}
                      aria-label="Preferred split"
                      className="w-full min-h-[44px] appearance-none truncate font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:border-primary cursor-pointer"
                    >
                      <option value="AI Hybrid Split">AI Hybrid Split</option>
                      <option value="Push / Pull / Legs">Push / Pull / Legs</option>
                      <option value="Upper / Lower">Upper / Lower</option>
                      <option value="Full body">Full body</option>
                      <option value="One muscle a day">One muscle a day</option>
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right truncate">
                    {currentSplit}
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Training Days Section */}
          <section aria-label="Training days" className="flex flex-col gap-1.5">
            <h3 className="font-title text-lg font-semibold text-on-surface">Training days</h3>

            <div className="rounded-[20px] bg-surface border border-outline-variant px-2.5 py-2.5 sm:p-4 grid grid-cols-7 gap-1">
              {DAY_LABELS.map((label, idx) => {
                const active = trainingDays[idx];
                return (
                  <button
                    key={DAY_FULL_NAMES[idx]}
                    type="button"
                    onClick={() => handleToggleDay(idx)}
                    aria-label={`Toggle ${DAY_FULL_NAMES[idx]}`}
                    aria-pressed={active}
                    className="min-h-[44px] w-full flex items-center justify-center rounded-xl active:scale-95 transition-transform"
                  >
                    <span
                      className={`w-8 h-8 min-[360px]:w-9 min-[360px]:h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-label text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-low text-on-surface-variant border border-outline-variant hover:text-on-surface'
                      }`}
                    >
                      {label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
