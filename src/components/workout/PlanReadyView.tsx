import { Check, ChevronRight } from 'lucide-react';
import type { WorkoutPlan, WorkoutPlanDay } from '../../types/calothrix';

interface PlanReadyViewProps {
  plan: WorkoutPlan;
  todayWeekdayIndex: number; // 0 (Sun) - 6 (Sat)
  onSelectDay: (dayIndex: number) => void;
  onGoHome: () => void;
  onOpenMyPlan: () => void;
}

const MON_TO_SUN_INDICES = [1, 2, 3, 4, 5, 6, 0] as const;

export function PlanReadyView({
  plan,
  todayWeekdayIndex,
  onSelectDay,
  onGoHome,
  onOpenMyPlan,
}: PlanReadyViewProps) {
  const orderedActiveDays = MON_TO_SUN_INDICES.map((idx) =>
    plan.days.find((d) => d.dayIndex === idx)
  ).filter((d): d is WorkoutPlanDay => Boolean(d && !d.isRest));

  const todayInPlan = orderedActiveDays.some(
    (d) => d.dayIndex === todayWeekdayIndex
  );
  const highlightedIdx = todayInPlan
    ? todayWeekdayIndex
    : orderedActiveDays[0]?.dayIndex;

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      <div className="min-h-screen w-full max-w-md lg:max-w-3xl mx-auto bg-surface flex flex-col px-5 lg:px-8 pt-14 pb-8 justify-between gap-6">
        <div className="flex flex-col gap-6">
          {/* Checkmark & Title */}
          <div className="flex flex-col items-center text-center gap-2">
            <span className="w-[72px] h-[72px] rounded-full bg-primary text-on-primary flex items-center justify-center">
              <Check className="w-9 h-9" aria-hidden="true" />
            </span>
            <h1 className="font-headline text-[26px] leading-[32px] tracking-[-0.25px] font-bold text-on-surface mt-1">
              Your plan is ready
            </h1>
            <p className="font-body text-sm leading-5 text-on-surface-variant">
              {plan.split} · {plan.daysPerWeek}{' '}
              {plan.daysPerWeek === 1 ? 'day' : 'days'} a week
            </p>
          </div>

          {/* Weekly Schedule Summary (tap any day to build/customize) */}
          <div className="flex flex-col gap-2 mt-1" aria-label="Weekly schedule">
            {orderedActiveDays.map((day) => {
              const isHighlighted = day.dayIndex === highlightedIdx;
              return (
                <button
                  key={day.dayIndex}
                  type="button"
                  onClick={() => onSelectDay(day.dayIndex)}
                  className={`h-[52px] rounded-[20px] bg-surface px-3.5 flex items-center gap-3 text-left hover:bg-surface-container-low active:scale-[0.99] transition-all ${
                    isHighlighted
                      ? 'border-[1.5px] border-primary'
                      : 'border border-outline-variant'
                  }`}
                >
                  <span className="w-8 font-label text-xs font-semibold text-primary shrink-0">
                    {day.dayShort}
                  </span>
                  <span className="font-title text-[15px] font-semibold text-on-surface flex-1 truncate">
                    {day.focus}
                  </span>
                  {isHighlighted && todayInPlan ? (
                    <span className="px-2.5 py-0.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold shrink-0">
                      Today
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-label text-xs text-on-surface-variant shrink-0">
                      <span>{day.exercises.length} lifts</span>
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom CTA */}
        <div className="flex flex-col gap-2 pt-4">
          <button
            type="button"
            onClick={onGoHome}
            className="h-[52px] rounded-full bg-primary text-on-primary font-title text-[15px] font-bold flex items-center justify-center hover:bg-secondary active:scale-[0.98] transition-all"
          >
            Go to home
          </button>
          <button
            type="button"
            onClick={onOpenMyPlan}
            className="min-h-[40px] text-center font-label text-xs font-normal text-on-surface-variant hover:text-on-surface transition-colors"
          >
            You can change anything later from My plan
          </button>
        </div>
      </div>
    </div>
  );
}
