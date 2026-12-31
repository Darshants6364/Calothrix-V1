import { useMemo } from 'react';
import {
  Check,
  ChevronRight,
  Droplets,
  Dumbbell,
  Flame,
  Minus,
  Play,
  Plus,
  TrendingDown,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import type {
  CalothrixGoals,
  CompletedWorkoutSummary,
  TimeframeRange,
  WaterDay,
  WorkoutExerciseLog,
  WorkoutPlan,
} from '../../types/calothrix';
import { parseISODate } from '../../context/CalothrixContext';
import {
  compareExerciseSessions,
  parseExerciseEntry,
  type DateRangeBounds,
  type ExerciseSessionRecord,
  type FocusProgressionComparison,
  type StrengthPeriodSummary,
  type WeeklyConsistencySummary,
} from '../../utils/activityProgression';
import { formatShortDateNoComma, getWeightUnit, kgToUnit, mlToFlOz } from '../../utils/units';

interface ExercisesPerformancePanelProps {
  timeframe: TimeframeRange;
  rangeBounds: DateRangeBounds;
  selectedDateISO: string;
  todayISO: string;
  goals: CalothrixGoals;
  units: 'metric' | 'imperial';
  workoutPlan: WorkoutPlan | null;
  completedWorkout?: CompletedWorkoutSummary;
  completedWorkoutsByDate: Record<string, CompletedWorkoutSummary>;
  exercises: WorkoutExerciseLog[];
  exerciseHistoryMap: Map<string, ExerciseSessionRecord[]>;
  focusComparisons: FocusProgressionComparison[];
  consistency: WeeklyConsistencySummary;
  periodSummary: StrengthPeriodSummary;
  gymDurationMins: number;
  gymBurnKcal: number;
  latestWeightKg: number | null;
  nutritionProtein: number;
  nutritionCarbs: number;
  activeWaterDay: WaterDay;
  selectedDayOutdoorCount: number;
  onLogExercise: () => void;
  onStartWorkout: () => void;
  onViewOutdoor: () => void;
  onSelectDate: (dateISO: string) => void;
  onOpenExerciseHistory: (exerciseName: string, muscleGroup?: string) => void;
}

export function ExercisesPerformancePanel({
  timeframe,
  rangeBounds,
  selectedDateISO,
  todayISO,
  goals,
  units,
  workoutPlan,
  completedWorkout,
  completedWorkoutsByDate,
  exercises,
  exerciseHistoryMap,
  focusComparisons,
  consistency,
  periodSummary,
  gymDurationMins,
  gymBurnKcal,
  latestWeightKg,
  nutritionProtein,
  nutritionCarbs,
  activeWaterDay,
  selectedDayOutdoorCount,
  onLogExercise,
  onStartWorkout,
  onViewOutdoor,
  onSelectDate,
  onOpenExerciseHistory,
}: ExercisesPerformancePanelProps) {
  const weightUnit = getWeightUnit(units);
  const useOz = goals.hydrationUnit
    ? goals.hydrationUnit === 'Fluid ounces (oz)'
    : units === 'imperial';

  const selectedWeekday = useMemo(
    () => parseISODate(selectedDateISO).getDay(),
    [selectedDateISO]
  );
  const plannedToday = useMemo(
    () => workoutPlan?.days.find((d) => d.dayIndex === selectedWeekday) ?? null,
    [workoutPlan, selectedWeekday]
  );

  // Completed sessions strictly within the active timeframe
  const sessionsInRange = useMemo(
    () =>
      Object.values(completedWorkoutsByDate)
        .filter((s) => s.dateISO >= rangeBounds.startISO && s.dateISO <= rangeBounds.endISO)
        .sort((a, b) => b.dateISO.localeCompare(a.dateISO)),
    [completedWorkoutsByDate, rangeBounds.endISO, rangeBounds.startISO]
  );

  // Exercise-level progressive overload cards (only real logged records)
  const exerciseComparisons = useMemo(() => {
    const list: Array<{
      name: string;
      muscleGroup: string;
      comparison: ReturnType<typeof compareExerciseSessions>;
      sessionCount: number;
    }> = [];
    for (const records of exerciseHistoryMap.values()) {
      if (records.length === 0) continue;
      const latest = records[0];
      const previous = records[1] ?? null;
      list.push({
        name: latest.exerciseName,
        muscleGroup: latest.muscleGroup,
        comparison: compareExerciseSessions(latest, previous, weightUnit),
        sessionCount: records.length,
      });
    }
    return list;
  }, [exerciseHistoryMap, weightUnit]);

  const exerciseImprovedCount = exerciseComparisons.filter((e) => e.comparison.isImproved).length;
  const totalImprovedCount = Math.max(periodSummary.improvedCount, exerciseImprovedCount);

  // Muscle stimulus breakdown (strictly for Day view from selected day's exercises or completed summary)
  const muscleGroups = useMemo(() => {
    if (timeframe !== 'day') return [];
    if (completedWorkout && completedWorkout.muscleSummaries.length > 0 && exercises.length === 0) {
      const totalExCount = completedWorkout.muscleSummaries.reduce(
        (sum, ms) => sum + (ms.completedCount || ms.totalCount || 0),
        0
      );
      return completedWorkout.muscleSummaries
        .filter((ms) => (ms.completedCount || ms.totalCount || 0) > 0)
        .map((ms) => {
          const exCount = ms.completedCount || ms.totalCount || 0;
          const setsCount =
            completedWorkout.setsCount > 0 && totalExCount > 0
              ? Math.max(0, Math.round((exCount / totalExCount) * completedWorkout.setsCount))
              : 0;
          return {
            muscle: ms.muscle,
            exercisesCount: exCount,
            setsCount,
          };
        });
    }

    const map = new Map<string, { muscle: string; exercisesCount: number; setsCount: number }>();
    for (const ex of exercises) {
      const key = (ex.muscleGroup || 'General').trim();
      const parsed = parseExerciseEntry(ex, weightUnit);
      const prev = map.get(key) ?? { muscle: key, exercisesCount: 0, setsCount: 0 };
      prev.exercisesCount += 1;
      prev.setsCount += parsed.sets ?? 0;
      map.set(key, prev);
    }
    return Array.from(map.values()).sort((a, b) => b.setsCount - a.setsCount || b.exercisesCount - a.exercisesCount);
  }, [completedWorkout, exercises, timeframe, weightUnit]);

  const maxMuscleSets = Math.max(1, ...muscleGroups.map((g) => g.setsCount));

  const dayVolumeKg = useMemo(() => {
    if (completedWorkout?.totalVolumeKg && completedWorkout.totalVolumeKg > 0) {
      return completedWorkout.totalVolumeKg;
    }
    return exercises.reduce((sum, item) => sum + parseExerciseEntry(item, weightUnit).volumeKg, 0);
  }, [completedWorkout, exercises, weightUnit]);

  const daySets = useMemo(() => {
    if (completedWorkout?.setsCount && completedWorkout.setsCount > 0) {
      return completedWorkout.setsCount;
    }
    return exercises.reduce((sum, item) => sum + (parseExerciseEntry(item, weightUnit).sets ?? 0), 0);
  }, [completedWorkout, exercises, weightUnit]);

  const hasLoggedToday = exercises.length > 0 || Boolean(completedWorkout);
  const splitSubtitle = workoutPlan?.split ?? goals.preferredSplit ?? 'Training plan';

  const heroTitle =
    timeframe === 'day'
      ? completedWorkout?.focusHeadline
        ? completedWorkout.focusHeadline
        : exercises.length > 0
          ? Array.from(new Set(exercises.map((e) => e.muscleGroup))).slice(0, 2).join(' & ')
          : plannedToday
            ? plannedToday.isRest
              ? 'Rest day'
              : plannedToday.focus
            : 'Strength training'
      : timeframe === 'week'
        ? 'Weekly strength progress'
        : 'Monthly strength progress';

  const heroStatus =
    timeframe === 'day'
      ? completedWorkout
        ? 'Completed'
        : exercises.length > 0
          ? 'Logged'
          : plannedToday?.isRest
            ? 'Recovery'
            : plannedToday
              ? 'Scheduled'
              : 'Ready'
      : rangeBounds.label;

  const formattedHeroVolume = (volKg: number) =>
    volKg > 0 ? `${Math.round(kgToUnit(volKg, weightUnit)).toLocaleString()} ${weightUnit}` : '—';

  const volumePeriodDeltaPct =
    periodSummary.previousVolumeKg > 0 && periodSummary.totalVolumeKg > 0
      ? Math.round(
          ((periodSummary.totalVolumeKg - periodSummary.previousVolumeKg) /
            periodSummary.previousVolumeKg) *
            100
        )
      : null;

  // Sports nutritionist fueling snapshot (shown on Day view)
  const proteinGoal = Math.max(1, goals.protein);
  const carbsGoal = Math.max(1, goals.carbs);
  const waterGoalMl = Math.max(1, goals.waterGoalMl);
  const proteinPct = Math.min(100, Math.round((nutritionProtein / proteinGoal) * 100));
  const carbsPct = Math.min(100, Math.round((nutritionCarbs / carbsGoal) * 100));
  const waterPct = Math.min(100, Math.round((activeWaterDay.ml / waterGoalMl) * 100));
  const proteinPerKg =
    latestWeightKg && latestWeightKg > 25 ? nutritionProtein / latestWeightKg : null;
  const waterNowText = useOz
    ? `${mlToFlOz(activeWaterDay.ml)} oz`
    : `${(activeWaterDay.ml / 1000).toFixed(1)} L`;
  const waterGoalText = useOz
    ? `${mlToFlOz(goals.waterGoalMl)} oz`
    : `${(goals.waterGoalMl / 1000).toFixed(1)} L`;

  const isToday = selectedDateISO === todayISO;

  return (
    <section className="flex flex-col gap-4">
      {/* SECTION B: STRENGTH PERFORMANCE OVERVIEW */}
      <article className="rounded-3xl bg-surface p-4 sm:p-5 border border-outline-variant flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1 flex flex-col gap-0.5">
            <div className="flex items-center gap-2 font-label text-xs font-medium text-on-surface-variant">
              <span className="shrink-0">{heroStatus}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{splitSubtitle}</span>
            </div>
            <h3 className="font-headline text-[21px] min-[380px]:text-2xl sm:text-[26px] leading-tight font-bold text-on-surface tracking-[-0.02em] truncate">
              {heroTitle}
            </h3>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onStartWorkout}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all"
            >
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>Start</span>
            </button>
            <button
              type="button"
              onClick={onLogExercise}
              aria-label="Log exercise"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Summary KPI Strip — strictly real logged data */}
        {timeframe === 'day' ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 pt-3.5 border-t border-outline-variant">
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-label text-[11px] font-medium text-on-surface-variant">
                Working volume
              </span>
              <span className="font-mono text-lg font-bold text-on-surface tabular-nums truncate">
                {formattedHeroVolume(dayVolumeKg)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-label text-[11px] font-medium text-on-surface-variant">
                Working sets
              </span>
              <span className="font-mono text-lg font-bold text-on-surface tabular-nums truncate">
                {daySets > 0 ? daySets : '—'}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-label text-[11px] font-medium text-on-surface-variant">
                Gym duration
              </span>
              <span className="font-mono text-lg font-bold text-on-surface tabular-nums truncate">
                {gymDurationMins > 0 ? `${gymDurationMins} min` : '—'}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-label text-[11px] font-medium text-on-surface-variant">
                Est. burn
              </span>
              <span className="font-mono text-lg font-bold text-on-surface tabular-nums truncate">
                {gymBurnKcal > 0 ? `${gymBurnKcal} kcal` : '—'}
              </span>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-x-4 gap-y-3 pt-3.5 border-t border-outline-variant">
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-label text-[11px] font-medium text-on-surface-variant">
                Workouts
              </span>
              <span className="font-mono text-lg font-bold text-on-surface tabular-nums truncate">
                {periodSummary.workoutsCompleted}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-label text-[11px] font-medium text-on-surface-variant">
                Exercises
              </span>
              <span className="font-mono text-lg font-bold text-on-surface tabular-nums truncate">
                {periodSummary.exercisesPerformed}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-label text-[11px] font-medium text-on-surface-variant">
                Working sets
              </span>
              <span className="font-mono text-lg font-bold text-on-surface tabular-nums truncate">
                {periodSummary.workingSets}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-label text-[11px] font-medium text-on-surface-variant">
                Total volume
              </span>
              <span className="font-mono text-lg font-bold text-on-surface tabular-nums truncate">
                {formattedHeroVolume(periodSummary.totalVolumeKg)}
              </span>
              {volumePeriodDeltaPct !== null && (
                <span
                  className={`font-label text-[11px] font-semibold tabular-nums ${
                    volumePeriodDeltaPct > 0
                      ? 'text-brand-green'
                      : 'text-on-surface-variant'
                  }`}
                >
                  {volumePeriodDeltaPct > 0 ? '+' : ''}
                  {volumePeriodDeltaPct}% vs prev
                </span>
              )}
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-label text-[11px] font-medium text-on-surface-variant">
                Improving
              </span>
              <span className="font-mono text-lg font-bold text-on-surface tabular-nums truncate">
                {totalImprovedCount}
              </span>
            </div>
          </div>
        )}
      </article>

      {/* SECTION A: WEEKLY WORKOUT CONSISTENCY (from actual WorkoutPlan, rest days excluded from missed) */}
      <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-title text-[15px] font-semibold text-on-surface">
              Weekly consistency
            </h3>
            <p className="font-label text-xs text-on-surface-variant tabular-nums mt-0.5">
              {consistency.completedCount} of {consistency.plannedCount} planned done
              {consistency.missedCount > 0 ? ` · ${consistency.missedCount} missed` : ''}
              {consistency.restCount > 0 ? ` · ${consistency.restCount} rest` : ''}
            </p>
          </div>
          <span className="font-label text-xs font-medium text-on-surface-variant shrink-0">
            {consistency.splitName}
          </span>
        </div>

        <div className="grid grid-cols-7 gap-1.5 sm:gap-2 pt-1">
          {consistency.days.map((d) => {
            const isSelected = d.dateISO === selectedDateISO && timeframe === 'day';
            const badgeStyle =
              d.status === 'completed'
                ? 'bg-brand-lime text-[#121316]'
                : d.status === 'missed'
                  ? 'border border-dashed border-outline text-on-surface-variant bg-surface'
                  : d.status === 'rest'
                    ? 'bg-surface-container-low text-on-surface-variant/75'
                    : d.status === 'scheduled'
                      ? 'border border-outline-variant bg-surface text-on-surface'
                      : 'bg-surface-container-low/60 text-on-surface-variant/60';

            const statusLabel =
              d.status === 'completed'
                ? 'Done'
                : d.status === 'missed'
                  ? 'Missed'
                  : d.status === 'rest'
                    ? 'Rest'
                    : d.status === 'scheduled'
                      ? d.splitFocus.split(' ')[0].slice(0, 6)
                      : '—';

            return (
              <button
                key={d.dateISO}
                type="button"
                onClick={() => onSelectDate(d.dateISO)}
                title={`${d.weekdayShort} ${d.dayNum}: ${d.splitFocus} (${statusLabel})`}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] py-1 rounded-xl transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  isSelected ? 'bg-surface-container-low' : 'hover:bg-surface-container-low/50'
                }`}
              >
                <span
                  className={`font-label text-[11px] ${
                    isSelected ? 'text-on-surface font-semibold' : 'text-on-surface-variant'
                  }`}
                >
                  {d.weekdayShort}
                </span>
                <span
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${badgeStyle} ${
                    isSelected ? 'ring-2 ring-primary ring-offset-1 ring-offset-surface' : ''
                  }`}
                >
                  {d.status === 'completed' ? (
                    <Check className="w-4 h-4" strokeWidth={2.6} aria-hidden="true" />
                  ) : d.status === 'rest' ? (
                    <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <span className="font-mono text-[11px] font-semibold tabular-nums">
                      {d.dayNum}
                    </span>
                  )}
                </span>
                <span
                  className={`font-label text-[10px] leading-tight truncate max-w-full ${
                    d.status === 'completed'
                      ? 'text-brand-green font-semibold'
                      : d.status === 'missed'
                        ? 'text-on-surface-variant font-medium'
                        : 'text-on-surface-variant/80'
                  }`}
                >
                  {statusLabel}
                </span>
              </button>
            );
          })}
        </div>
      </article>

      {/* SECTION C: PROGRESSIVE OVERLOAD */}
      <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-title text-[15px] font-semibold text-on-surface">
              Progressive overload
            </h3>
            <p className="font-label text-xs text-on-surface-variant mt-0.5">
              Latest completed session compared with previous
            </p>
          </div>
          {totalImprovedCount > 0 && (
            <span className="font-label text-xs font-semibold text-brand-green shrink-0">
              {totalImprovedCount} improved
            </span>
          )}
        </div>

        {/* Completed split/focus comparisons (from persisted completedWorkoutsByDate) */}
        {focusComparisons.length === 0 && exerciseComparisons.length === 0 ? (
          <div className="rounded-2xl bg-surface-container-low p-4 flex flex-col gap-1">
            <p className="font-title text-sm font-semibold text-on-surface">
              No completed comparisons yet
            </p>
            <p className="font-body text-xs text-on-surface-variant">
              Complete a workout or log an exercise with weight, sets, and reps to track progressive overload over time.
            </p>
          </div>
        ) : (
          <div className="flex flex-col divide-y divide-outline-variant">
            {focusComparisons.slice(0, 4).map((fc) => {
              const latestVol = formattedHeroVolume(fc.latest.totalVolumeKg);
              const prevVol = fc.previous ? formattedHeroVolume(fc.previous.totalVolumeKg) : '—';
              return (
                <div key={`focus-${fc.focus}`} className="py-3 first:pt-1 last:pb-1 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-title text-sm font-semibold text-on-surface truncate">
                      {fc.focus} session
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-label text-xs font-semibold shrink-0 ${
                        fc.status === 'improved'
                          ? 'text-brand-green'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      {fc.status === 'improved' ? (
                        <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : fc.status === 'below' ? (
                        <TrendingDown className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : null}
                      <span>
                        {fc.status === 'improved'
                          ? 'Improved'
                          : fc.status === 'baseline'
                            ? 'Baseline'
                            : fc.status === 'below'
                              ? 'Slightly lower'
                              : 'Matched'}
                      </span>
                    </span>
                  </div>

                  {fc.previous ? (
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div className="flex flex-col gap-0.5">
                        <span className="font-label text-[11px] text-on-surface-variant">
                          Previous · {formatShortDateNoComma(fc.previous.dateISO)}
                        </span>
                        <span className="font-mono font-medium text-on-surface tabular-nums">
                          {prevVol} · {fc.previous.setsCount} sets
                        </span>
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-label text-[11px] text-on-surface-variant">
                          Latest · {formatShortDateNoComma(fc.latest.dateISO)}
                        </span>
                        <span className="font-mono font-semibold text-on-surface tabular-nums">
                          {latestVol} · {fc.latest.setsCount} sets
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p className="font-mono text-xs text-on-surface tabular-nums">
                      {latestVol} · {fc.latest.setsCount} sets · {formatShortDateNoComma(fc.latest.dateISO)}
                    </p>
                  )}

                  <p className="font-body text-xs text-on-surface-variant">{fc.summaryText}</p>
                </div>
              );
            })}

            {exerciseComparisons.slice(0, 6).map(({ name, muscleGroup, comparison }) => (
              <button
                key={`ex-${name}`}
                type="button"
                onClick={() => onOpenExerciseHistory(name, muscleGroup)}
                className="py-3 first:pt-1 last:pb-1 flex flex-col gap-1.5 text-left hover:bg-surface-container-low/50 rounded-xl px-1.5 -mx-1.5 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-title text-sm font-semibold text-on-surface truncate">
                    {name}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-label text-xs font-semibold shrink-0 ${
                      comparison.isImproved ? 'text-brand-green' : 'text-on-surface-variant'
                    }`}
                  >
                    {comparison.isImproved && (
                      <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{comparison.label}</span>
                    <ChevronRight className="w-3.5 h-3.5 text-on-surface-variant" aria-hidden="true" />
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-[11px] text-on-surface-variant">Previous</span>
                    <span className="font-mono text-on-surface tabular-nums truncate">
                      {comparison.previousLabel}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-[11px] text-on-surface-variant">Latest</span>
                    <span className="font-mono font-semibold text-on-surface tabular-nums truncate">
                      {comparison.latestLabel}
                    </span>
                  </div>
                </div>
                <p className="font-body text-xs text-on-surface-variant">{comparison.detail}</p>
              </button>
            ))}
          </div>
        )}
      </article>

      {/* SECTION E: DAY EXERCISES / PLANNED SESSION / PERIOD WORKOUT HISTORY */}
      {timeframe === 'day' ? (
        hasLoggedToday && exercises.length > 0 ? (
          <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 pb-1">
              <h3 className="font-title text-[15px] font-semibold text-on-surface">
                Performed exercises ({exercises.length})
              </h3>
              <button
                type="button"
                onClick={onLogExercise}
                className="min-h-[44px] px-2.5 -mr-2 font-label text-xs font-semibold text-on-surface-variant hover:text-on-surface inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add lift</span>
              </button>
            </div>

            <div className="flex flex-col divide-y divide-outline-variant">
              {exercises.map((item) => {
                const parsed = parseExerciseEntry(item, weightUnit);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenExerciseHistory(item.name, item.muscleGroup)}
                    className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/50 rounded-xl px-1.5 -mx-1.5 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                          item.isPr
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container-low text-on-surface'
                        }`}
                      >
                        {item.isPr ? (
                          <Trophy className="w-4 h-4" aria-hidden="true" />
                        ) : (
                          <Dumbbell className="w-4 h-4" aria-hidden="true" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="font-title text-[15px] font-semibold text-on-surface truncate">
                          {item.name}
                        </p>
                        <p className="font-label text-xs text-on-surface-variant truncate tabular-nums">
                          {item.muscleGroup} · {parsed.displaySetsReps}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="flex flex-col items-end">
                        <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                          {parsed.volumeKg > 0
                            ? `${Math.round(kgToUnit(parsed.volumeKg, weightUnit)).toLocaleString()} ${weightUnit}`
                            : item.volumeText}
                        </span>
                        {item.isPr && (
                          <span className="font-label text-[10px] font-semibold text-brand-green">
                            Personal best
                          </span>
                        )}
                      </div>
                      <ChevronRight className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                    </div>
                  </button>
                );
              })}
            </div>
          </article>
        ) : plannedToday && !plannedToday.isRest && plannedToday.exercises.length > 0 ? (
          <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-title text-[15px] font-semibold text-on-surface">
                  {isToday ? "Today's plan" : 'Scheduled session'} · {plannedToday.focus}
                </h3>
                <p className="font-label text-xs text-on-surface-variant">
                  {plannedToday.exercises.length} exercises · ~{plannedToday.durationMin} min
                </p>
              </div>
              <button
                type="button"
                onClick={onStartWorkout}
                className="px-4 min-h-[44px] py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold shrink-0 hover:bg-secondary transition-colors"
              >
                Start
              </button>
            </div>
            <div className="flex flex-col divide-y divide-outline-variant">
              {plannedToday.exercises.slice(0, 6).map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => onOpenExerciseHistory(ex.name, ex.muscleGroup)}
                  className="py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/50 rounded-xl px-1.5 -mx-1.5 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-title text-sm font-semibold text-on-surface truncate">
                      {ex.name}
                    </p>
                    <p className="font-label text-xs text-on-surface-variant truncate">
                      {ex.muscleGroup}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                      {ex.setsReps}
                    </span>
                    <ChevronRight className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                  </div>
                </button>
              ))}
            </div>
          </article>
        ) : (
          <article className="rounded-3xl bg-surface p-5 border border-dashed border-outline-variant flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-title text-sm font-semibold text-on-surface">
                {plannedToday?.isRest ? 'Scheduled rest day' : 'No exercises logged yet'}
              </p>
              <p className="font-body text-xs text-on-surface-variant mt-0.5">
                {plannedToday?.isRest
                  ? 'Rest days never count as missed workouts.'
                  : 'Start your guided workout or log a lift manually.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onLogExercise}
              className="px-4 min-h-[44px] py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold shrink-0"
            >
              Log lift
            </button>
          </article>
        )
      ) : (
        <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-title text-[15px] font-semibold text-on-surface">
              Workout history ({sessionsInRange.length})
            </h3>
            <span className="font-label text-xs text-on-surface-variant">
              {rangeBounds.label}
            </span>
          </div>

          {sessionsInRange.length === 0 ? (
            <p className="font-body text-xs text-on-surface-variant py-1">
              No completed gym workouts recorded for {rangeBounds.label.toLowerCase()}.
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-outline-variant">
              {sessionsInRange.map((s) => (
                <button
                  key={`${s.dateISO}-${s.completedAtISO}`}
                  type="button"
                  onClick={() => onSelectDate(s.dateISO)}
                  className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/50 rounded-xl px-1.5 -mx-1.5 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-title text-[15px] font-semibold text-on-surface truncate">
                      {s.focusHeadline}
                    </p>
                    <p className="font-label text-xs text-on-surface-variant tabular-nums">
                      {formatShortDateNoComma(s.dateISO)} · {s.exercisesCount} exercises · {s.setsCount} sets · {s.durationMinutes} min
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                      {formattedHeroVolume(s.totalVolumeKg)}
                    </span>
                    <ChevronRight className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </article>
      )}

      {/* Muscle Stimulus Breakdown & Fueling Snapshot (Day view keeps Week/Month focused) */}
      {timeframe === 'day' && muscleGroups.length > 0 && (
        <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-title text-[15px] font-semibold text-on-surface">
              Muscle stimulus
            </h3>
            <span className="font-label text-xs text-on-surface-variant tabular-nums">
              Sets by muscle group
            </span>
          </div>
          <div className="flex flex-col gap-2.5">
            {muscleGroups.map((group) => {
              const widthPct = Math.max(12, Math.round((group.setsCount / maxMuscleSets) * 100));
              return (
                <div key={group.muscle} className="flex flex-col gap-1">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-label font-semibold text-on-surface">
                      {group.muscle}
                    </span>
                    <span className="font-mono text-on-surface-variant tabular-nums">
                      {group.setsCount} sets · {group.exercisesCount}{' '}
                      {group.exercisesCount === 1 ? 'lift' : 'lifts'}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-surface-container-low overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand-lime transition-all duration-300"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      )}

      {timeframe === 'day' && (
        <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-title text-[15px] font-semibold text-on-surface">
              Recovery &amp; fueling
            </h3>
            {proteinPerKg !== null && (
              <span className="font-mono text-xs font-semibold text-on-surface-variant tabular-nums">
                {proteinPerKg.toFixed(1)} g/kg protein
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="flex flex-col gap-1.5 min-w-0">
              <span className="font-label text-[11px] font-medium text-on-surface-variant">
                Protein
              </span>
              <span className="font-title text-sm font-bold text-on-surface tabular-nums truncate">
                {nutritionProtein} / {goals.protein}g
              </span>
              <div className="w-full h-1.5 rounded-full bg-surface-container-low overflow-hidden">
                <div
                  className="h-full rounded-full bg-macro-protein"
                  style={{ width: `${proteinPct}%` }}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5 min-w-0">
              <span className="font-label text-[11px] font-medium text-on-surface-variant inline-flex items-center gap-1">
                <Flame className="w-3 h-3 text-macro-carbs-text" aria-hidden="true" />
                <span>Carbs</span>
              </span>
              <span className="font-title text-sm font-bold text-on-surface tabular-nums truncate">
                {nutritionCarbs} / {goals.carbs}g
              </span>
              <div className="w-full h-1.5 rounded-full bg-surface-container-low overflow-hidden">
                <div
                  className="h-full rounded-full bg-macro-carbs"
                  style={{ width: `${carbsPct}%` }}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5 min-w-0">
              <span className="font-label text-[11px] font-medium text-on-surface-variant inline-flex items-center gap-1">
                <Droplets className="w-3 h-3 text-brand-blue" aria-hidden="true" />
                <span>Water</span>
              </span>
              <span className="font-title text-sm font-bold text-on-surface tabular-nums truncate">
                {waterNowText} / {waterGoalText}
              </span>
              <div className="w-full h-1.5 rounded-full bg-surface-container-low overflow-hidden">
                <div
                  className="h-full rounded-full bg-brand-sky"
                  style={{ width: `${waterPct}%` }}
                />
              </div>
            </div>
          </div>
        </article>
      )}

      {selectedDayOutdoorCount > 0 && timeframe === 'day' && (
        <button
          type="button"
          onClick={onViewOutdoor}
          className="rounded-2xl bg-surface px-4 py-3 min-h-[44px] border border-outline-variant flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
        >
          <span className="font-label text-xs font-medium text-on-surface-variant">
            {selectedDayOutdoorCount} outdoor{' '}
            {selectedDayOutdoorCount === 1 ? 'session' : 'sessions'} also logged on this day
          </span>
          <span className="inline-flex items-center gap-1 font-label text-xs font-semibold text-on-surface shrink-0">
            <span>View Outdoor</span>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
        </button>
      )}
    </section>
  );
}
