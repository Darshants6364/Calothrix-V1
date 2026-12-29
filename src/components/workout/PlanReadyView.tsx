import { Check, ChevronRight, Moon } from 'lucide-react';
import type { WorkoutPlan, WorkoutPlanDay } from '../../types/calothrix';
import { formatMuscleBreakdown } from './exerciseCatalog';

interface PlanReadyViewProps {
  plan: WorkoutPlan;
  todayWeekdayIndex: number; // 0 (Sun) - 6 (Sat)
  onSelectDay: (dayIndex: number) => void;
  onGoHome: () => void;
  onOpenMyPlan: () => void;
}

const SUN_TO_SAT_INDICES = [0, 1, 2, 3, 4, 5, 6] as const;

export function PlanReadyView({
  plan,
  todayWeekdayIndex,
  onSelectDay,
  onGoHome,
  onOpenMyPlan,
}: PlanReadyViewProps) {
  const orderedWeekDays = SUN_TO_SAT_INDICES.map((idx) =>
    plan.days.find((d) => d.dayIndex === idx)
  ).filter((d): d is WorkoutPlanDay => Boolean(d));

  const activeCount = orderedWeekDays.filter(
    (d) => !d.isRest && d.exercises.length > 0
  ).length;
  const restCount = orderedWeekDays.length - activeCount;

  const hasToday = orderedWeekDays.some((d) => d.dayIndex === todayWeekdayIndex);
  const highlightedIdx = hasToday
    ? todayWeekdayIndex
    : orderedWeekDays.find((d) => !d.isRest && d.exercises.length > 0)?.dayIndex;

  return (
    <div className="min-h-[100dvh] bg-surface text-on-surface flex flex-col overflow-x-clip">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto bg-surface flex flex-col px-4 sm:px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] justify-between gap-3">
        <div className="flex flex-col gap-3">
          {/* Checkmark & Title */}
          <div className="flex flex-col items-center text-center gap-1">
            <span className="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center">
              <Check className="w-6 h-6" aria-hidden="true" />
            </span>
            <h1 className="font-headline text-[22px] leading-[28px] tracking-[-0.25px] font-bold text-on-surface mt-0.5">
              Your plan is ready
            </h1>
            <p className="font-body text-xs leading-4 text-on-surface-variant">
              {plan.split} · {activeCount}{' '}
              {activeCount === 1 ? 'workout day' : 'workout days'}
              {restCount > 0
                ? ` · ${restCount} ${restCount === 1 ? 'rest day' : 'rest days'}`
                : ''}
            </p>
          </div>

          {/* Full 7-Day Schedule Summary (Sun–Sat) */}
          <div className="flex flex-col gap-1.5" aria-label="Weekly schedule">
            {orderedWeekDays.map((day) => {
              const isRestDay = day.isRest || day.exercises.length === 0;
              const isHighlighted = day.dayIndex === highlightedIdx;

              if (isRestDay) {
                return (
                  <button
                    key={day.dayIndex}
                    type="button"
                    onClick={() => onSelectDay(day.dayIndex)}
                    className={`min-h-[44px] rounded-2xl px-3 py-1.5 flex items-center gap-2.5 text-left transition-all hover:bg-surface-container active:scale-[0.99] ${
                      isHighlighted
                        ? 'border-[1.5px] border-primary bg-surface-container-low'
                        : 'border border-dashed border-outline-variant bg-surface-container-low/60'
                    }`}
                  >
                    <span className="w-7 font-label text-xs font-semibold text-on-surface-variant shrink-0">
                      {day.dayShort}
                    </span>
                    <span className="w-6 h-6 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface-variant shrink-0">
                      <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-title text-sm leading-tight font-semibold text-on-surface truncate">
                        Rest day
                      </p>
                      <p className="font-label text-[11px] leading-tight text-on-surface-variant truncate">
                        Recovery &amp; light mobility
                      </p>
                    </div>
                    {isHighlighted ? (
                      <span className="px-2 py-0.5 rounded-full bg-primary text-on-primary font-label text-[11px] font-semibold shrink-0">
                        Today
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-surface border border-outline-variant font-label text-[11px] font-semibold text-on-surface-variant shrink-0">
                        Rest
                      </span>
                    )}
                  </button>
                );
              }

              return (
                <button
                  key={day.dayIndex}
                  type="button"
                  onClick={() => onSelectDay(day.dayIndex)}
                  className={`min-h-[44px] rounded-2xl bg-surface px-3 py-1.5 flex items-center gap-2.5 text-left hover:bg-surface-container-low active:scale-[0.99] transition-all ${
                    isHighlighted
                      ? 'border-[1.5px] border-primary'
                      : 'border border-outline-variant'
                  }`}
                >
                  <span className="w-7 font-label text-xs font-semibold text-primary shrink-0">
                    {day.dayShort}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-title text-sm leading-tight font-semibold text-on-surface truncate">
                      {day.focus}
                    </p>
                    <p className="font-label text-[11px] leading-tight text-on-surface-variant truncate">
                      {formatMuscleBreakdown(day.exercises)}
                    </p>
                  </div>
                  {isHighlighted ? (
                    <span className="px-2 py-0.5 rounded-full bg-primary text-on-primary font-label text-[11px] font-semibold shrink-0">
                      Today
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 font-label text-[11px] text-on-surface-variant shrink-0">
                      <span>{day.exercises.length} lifts</span>
                      <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom CTA */}
        <div className="flex flex-col gap-1.5 pt-2">
          <button
            type="button"
            onClick={onGoHome}
            className="h-12 rounded-full bg-primary text-on-primary font-title text-[15px] font-bold flex items-center justify-center hover:bg-secondary active:scale-[0.98] transition-all"
          >
            Go to home
          </button>
          <button
            type="button"
            onClick={onOpenMyPlan}
            className="min-h-[40px] flex items-center justify-center text-center font-label text-xs font-normal text-on-surface-variant hover:text-on-surface transition-colors"
          >
            You can change anything later from My plan
          </button>
        </div>
      </div>
    </div>
  );
}
