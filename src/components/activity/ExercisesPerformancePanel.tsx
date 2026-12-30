import { useMemo } from 'react';
import {
  ChevronRight,
  Droplets,
  Dumbbell,
  Flame,
  Play,
  Plus,
  Trophy,
} from 'lucide-react';
import type {
  CalothrixGoals,
  CompletedWorkoutSummary,
  DaySummary,
  WaterDay,
  WorkoutExerciseLog,
  WorkoutPlan,
} from '../../types/calothrix';
import { parseISODate } from '../../context/CalothrixContext';
import { getWeightUnit, kgToUnit, mlToFlOz } from '../../utils/units';

interface ExercisesPerformancePanelProps {
  selectedDateISO: string;
  todayISO: string;
  days: DaySummary[];
  goals: CalothrixGoals;
  units: 'metric' | 'imperial';
  workoutPlan: WorkoutPlan | null;
  completedWorkout?: CompletedWorkoutSummary;
  completedWorkoutsByDate: Record<string, CompletedWorkoutSummary>;
  workoutMinutesByDate: Record<string, number>;
  outdoorMinsByDate?: Record<string, number>;
  exercises: WorkoutExerciseLog[];
  gymDurationMins: number;
  gymBurnKcal: number;
  completedWorkoutDays: number;
  latestWeightKg: number | null;
  nutritionProtein: number;
  nutritionCarbs: number;
  activeWaterDay: WaterDay;
  selectedDayOutdoorCount: number;
  onLogExercise: () => void;
  onStartWorkout: () => void;
  onViewOutdoor: () => void;
  onSelectDate: (dateISO: string) => void;
}

function parseSetsFromText(setsReps: string): number {
  const match = setsReps.match(/(\d+)\s*(?:sets?|x|×)/i);
  if (match) {
    const n = parseInt(match[1], 10);
    if (Number.isFinite(n) && n > 0 && n <= 30) return n;
  }
  return 3;
}

function parseVolumeKgFromText(volumeText: string): number {
  if (!volumeText) return 0;
  const cleaned = volumeText.replace(/,/g, '');
  const kgMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*kg/i);
  if (kgMatch) return Number(kgMatch[1]) || 0;
  const lbMatch = cleaned.match(/(\d+(?:\.\d+)?)\s*lbs?/i);
  if (lbMatch) return (Number(lbMatch[1]) || 0) / 2.20462;
  return 0;
}

export function ExercisesPerformancePanel({
  selectedDateISO,
  todayISO,
  days,
  goals,
  units,
  workoutPlan,
  completedWorkout,
  completedWorkoutsByDate,
  workoutMinutesByDate,
  outdoorMinsByDate,
  exercises,
  gymDurationMins,
  gymBurnKcal,
  completedWorkoutDays,
  latestWeightKg,
  nutritionProtein,
  nutritionCarbs,
  activeWaterDay,
  selectedDayOutdoorCount,
  onLogExercise,
  onStartWorkout,
  onViewOutdoor,
  onSelectDate,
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

  // Total sets & volume load (prefers recorded completedWorkout summary, falls back to logged exercises)
  const totalSets = useMemo(() => {
    if (completedWorkout?.setsCount && completedWorkout.setsCount > 0) {
      return completedWorkout.setsCount;
    }
    if (exercises.length === 0) return 0;
    return exercises.reduce((sum, item) => sum + parseSetsFromText(item.setsReps), 0);
  }, [completedWorkout, exercises]);

  const totalVolumeKg = useMemo(() => {
    if (completedWorkout?.totalVolumeKg && completedWorkout.totalVolumeKg > 0) {
      return completedWorkout.totalVolumeKg;
    }
    return exercises.reduce((sum, item) => sum + parseVolumeKgFromText(item.volumeText), 0);
  }, [completedWorkout, exercises]);

  const prCount = useMemo(() => exercises.filter((e) => e.isPr).length, [exercises]);

  // Stimulus grouped by muscle group
  const muscleGroups = useMemo(() => {
    if (completedWorkout && completedWorkout.muscleSummaries.length > 0 && exercises.length === 0) {
      return completedWorkout.muscleSummaries.map((ms) => ({
        muscle: ms.muscle,
        exercisesCount: ms.completedCount || ms.totalCount || 1,
        setsCount: Math.max(1, (ms.completedCount || 1) * 3),
        sharePct: 0,
      }));
    }

    const map = new Map<string, { muscle: string; exercisesCount: number; setsCount: number }>();
    for (const ex of exercises) {
      const key = (ex.muscleGroup || 'General').trim();
      const prev = map.get(key) ?? { muscle: key, exercisesCount: 0, setsCount: 0 };
      prev.exercisesCount += 1;
      prev.setsCount += parseSetsFromText(ex.setsReps);
      map.set(key, prev);
    }

    const list = Array.from(map.values()).sort((a, b) => b.setsCount - a.setsCount);
    const maxSets = Math.max(1, ...list.map((g) => g.setsCount));
    return list.map((g) => ({
      ...g,
      sharePct: Math.round((g.setsCount / maxSets) * 100),
    }));
  }, [completedWorkout, exercises]);

  const maxMuscleSets = Math.max(1, ...muscleGroups.map((g) => g.setsCount));
  const hasLoggedSession = exercises.length > 0 || Boolean(completedWorkout);

  const sessionHeadline = completedWorkout?.focusHeadline
    ? completedWorkout.focusHeadline
    : exercises.length > 0
      ? Array.from(new Set(exercises.map((e) => e.muscleGroup))).slice(0, 2).join(' & ')
      : plannedToday
        ? plannedToday.isRest
          ? 'Recovery day'
          : plannedToday.focus
        : 'Strength training';

  const splitSubtitle = workoutPlan?.split ?? goals.preferredSplit ?? 'Training plan';
  const sessionStatus = completedWorkout
    ? 'Completed'
    : exercises.length > 0
      ? 'Logged'
      : plannedToday?.isRest
        ? 'Rest day'
        : plannedToday
          ? 'Scheduled'
          : 'Ready';

  // Sports nutritionist fueling metrics (100% live from real backend data)
  const proteinGoal = Math.max(1, goals.protein);
  const carbsGoal = Math.max(1, goals.carbs);
  const waterGoalMl = Math.max(1, goals.waterGoalMl);

  const proteinPct = Math.min(100, Math.round((nutritionProtein / proteinGoal) * 100));
  const carbsPct = Math.min(100, Math.round((nutritionCarbs / carbsGoal) * 100));
  const waterPct = Math.min(100, Math.round((activeWaterDay.ml / waterGoalMl) * 100));

  const proteinPerKg =
    latestWeightKg && latestWeightKg > 25 ? nutritionProtein / latestWeightKg : null;
  const proteinRemaining = Math.max(0, goals.protein - nutritionProtein);
  const carbsRemaining = Math.max(0, goals.carbs - nutritionCarbs);

  const waterNowText = useOz
    ? `${mlToFlOz(activeWaterDay.ml)} oz`
    : `${(activeWaterDay.ml / 1000).toFixed(1)} L`;
  const waterGoalText = useOz
    ? `${mlToFlOz(goals.waterGoalMl)} oz`
    : `${(goals.waterGoalMl / 1000).toFixed(1)} L`;

  const coachNote = useMemo(() => {
    if (!hasLoggedSession && plannedToday?.isRest) {
      return `Focus on recovery today: stay hydrated and hit ${goals.protein}g protein to repair muscle tissue.`;
    }
    if (proteinRemaining <= 10 && waterPct >= 80) {
      return 'Solid recovery day — protein and hydration are right on track for muscle repair.';
    }
    if (hasLoggedSession && proteinRemaining > 20) {
      return `Post-workout priority: ${proteinRemaining}g protein left today${
        carbsRemaining > 20 ? ` and ${carbsRemaining}g carbs to refill glycogen` : ''
      }.`;
    }
    if (!hasLoggedSession && plannedToday && plannedToday.exercises.length > 0) {
      return `${plannedToday.focus} is lined up (${plannedToday.durationMin} min). Fuel with carbs 60–90 min before lifting.`;
    }
    if (proteinPerKg !== null && proteinPerKg < 1.6) {
      return `Aim for 1.6–2.2 g/kg protein on lifting days (currently ${proteinPerKg.toFixed(1)} g/kg).`;
    }
    return 'Consistent weekly sets and adequate protein drive steady strength and hypertrophy progress.';
  }, [
    carbsRemaining,
    goals.protein,
    hasLoggedSession,
    plannedToday,
    proteinPerKg,
    proteinRemaining,
    waterPct,
  ]);

  const formattedVolume =
    totalVolumeKg > 0
      ? `${Math.round(kgToUnit(totalVolumeKg, weightUnit)).toLocaleString()} ${weightUnit}`
      : '—';

  const isToday = selectedDateISO === todayISO;

  return (
    <section className="flex flex-col gap-4">
      {/* 1. SESSION OVERVIEW — The Bodybuilder / Strength Coach Headline */}
      <article className="rounded-3xl bg-surface p-4 sm:p-5 border border-outline-variant flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex flex-col gap-0.5">
            <div className="flex items-center gap-2 font-label text-xs font-medium text-on-surface-variant">
              <span>{sessionStatus}</span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{splitSubtitle}</span>
            </div>
            <h3 className="font-headline text-2xl sm:text-[26px] leading-tight font-bold text-on-surface tracking-[-0.02em] truncate">
              {sessionHeadline}
            </h3>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onStartWorkout}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all"
            >
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>Start</span>
            </button>
            <button
              type="button"
              onClick={onLogExercise}
              aria-label="Log exercise"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 4 Core Training Metrics (hairline separated, zero card soup) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 pt-3.5 border-t border-outline-variant">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-label text-[11px] font-medium text-on-surface-variant">
              Volume load
            </span>
            <span className="font-headline text-lg sm:text-xl font-bold text-on-surface tabular-nums truncate">
              {formattedVolume}
            </span>
          </div>

          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-label text-[11px] font-medium text-on-surface-variant">
              Working sets
            </span>
            <span className="font-headline text-lg sm:text-xl font-bold text-on-surface tabular-nums truncate">
              {totalSets > 0 ? totalSets : '—'}
              {prCount > 0 && (
                <span className="ml-1.5 font-label text-xs font-semibold text-brand-green">
                  · {prCount} PR
                </span>
              )}
            </span>
          </div>

          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-label text-[11px] font-medium text-on-surface-variant">
              Duration
            </span>
            <span className="font-headline text-lg sm:text-xl font-bold text-on-surface tabular-nums truncate">
              {gymDurationMins > 0 ? `${gymDurationMins} min` : '—'}
            </span>
          </div>

          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-label text-[11px] font-medium text-on-surface-variant">
              Est. burn
            </span>
            <span className="font-headline text-lg sm:text-xl font-bold text-on-surface tabular-nums truncate">
              {gymBurnKcal > 0 ? `${gymBurnKcal} kcal` : '—'}
            </span>
          </div>
        </div>
      </article>

      {/* 2. MUSCLE STIMULUS & WEEKLY CONSISTENCY */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Muscle Group Stimulus Breakdown */}
        <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-title text-[15px] font-semibold text-on-surface">
              Muscle stimulus
            </h3>
            <span className="font-label text-xs text-on-surface-variant tabular-nums">
              {muscleGroups.length > 0
                ? `${exercises.length} exercises`
                : 'No sets logged'}
            </span>
          </div>

          {muscleGroups.length === 0 ? (
            <p className="font-body text-sm text-on-surface-variant py-1">
              Log a lift or complete a guided session to see sets per muscle group.
            </p>
          ) : (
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
          )}
        </article>

        {/* Weekly Split Consistency */}
        <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col justify-between gap-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-title text-[15px] font-semibold text-on-surface">
              Weekly consistency
            </h3>
            <span className="font-label text-xs font-semibold text-on-surface tabular-nums">
              {completedWorkoutDays} / {goals.weeklyWorkoutDays} days
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2 items-center pt-1">
            {days.map((d) => {
              const gymDayMins = Math.max(
                0,
                (workoutMinutesByDate[d.dateISO] ?? 0) - (outdoorMinsByDate?.[d.dateISO] ?? 0)
              );
              const hasWorkout =
                Boolean(completedWorkoutsByDate[d.dateISO]) || gymDayMins > 0;
              const isSelected = d.dateISO === selectedDateISO;
              return (
                <button
                  key={d.dateISO}
                  type="button"
                  onClick={() => onSelectDate(d.dateISO)}
                  className="flex flex-col items-center gap-1.5"
                >
                  <span
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                      isSelected
                        ? 'bg-primary text-on-primary'
                        : hasWorkout
                          ? 'bg-brand-lime text-[#121316]'
                          : 'bg-surface-container-low text-on-surface-variant'
                    }`}
                  >
                    <Dumbbell className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                  <span
                    className={`font-label text-[11px] ${
                      isSelected ? 'text-on-surface font-semibold' : 'text-on-surface-variant'
                    }`}
                  >
                    {d.weekdayShort}
                  </span>
                </button>
              );
            })}
          </div>
        </article>
      </div>

      {/* 3. EXERCISE BREAKDOWN OR PLANNED SESSION PREVIEW */}
      {hasLoggedSession && exercises.length > 0 ? (
        <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 pb-1">
            <h3 className="font-title text-[15px] font-semibold text-on-surface">
              Performed exercises ({exercises.length})
            </h3>
            <button
              type="button"
              onClick={onLogExercise}
              className="font-label text-xs font-semibold text-on-surface-variant hover:text-on-surface inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add lift</span>
            </button>
          </div>

          <div className="flex flex-col divide-y divide-outline-variant">
            {exercises.map((item) => (
              <div
                key={item.id}
                className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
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
                    <p className="font-label text-xs text-on-surface-variant truncate">
                      {item.muscleGroup} · {item.setsReps}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-end shrink-0">
                  <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                    {item.volumeText}
                  </span>
                  {item.isPr && (
                    <span className="font-label text-[10px] font-bold uppercase tracking-wider text-brand-green">
                      New PR
                    </span>
                  )}
                </div>
              </div>
            ))}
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
              className="px-4 min-h-10 py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold shrink-0 hover:bg-secondary transition-colors"
            >
              Start
            </button>
          </div>
          <div className="flex flex-col divide-y divide-outline-variant">
            {plannedToday.exercises.slice(0, 6).map((ex) => (
              <div
                key={ex.id}
                className="py-2.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-title text-sm font-semibold text-on-surface truncate">
                    {ex.name}
                  </p>
                  <p className="font-label text-xs text-on-surface-variant truncate">
                    {ex.muscleGroup}
                  </p>
                </div>
                <span className="font-mono text-xs text-on-surface-variant tabular-nums shrink-0">
                  {ex.setsReps}
                </span>
              </div>
            ))}
          </div>
        </article>
      ) : (
        <article className="rounded-3xl bg-surface p-5 border border-dashed border-outline-variant flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-title text-sm font-semibold text-on-surface">
              {plannedToday?.isRest ? 'Scheduled recovery day' : 'No exercises logged yet'}
            </p>
            <p className="font-body text-xs text-on-surface-variant mt-0.5">
              {plannedToday?.isRest
                ? 'Active mobility or light walking pairs well with rest days.'
                : 'Start your guided workout or log a lift manually.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogExercise}
            className="px-4 min-h-10 py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold shrink-0"
          >
            Log lift
          </button>
        </article>
      )}

      {/* 4. RECOVERY & FUELING — Sports Nutritionist View */}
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
                className="h-full rounded-full bg-macro-protein transition-all duration-300"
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
                className="h-full rounded-full bg-macro-carbs transition-all duration-300"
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
                className="h-full rounded-full bg-brand-sky transition-all duration-300"
                style={{ width: `${waterPct}%` }}
              />
            </div>
          </div>
        </div>

        <p className="font-body text-xs text-on-surface-variant leading-relaxed pt-2 border-t border-outline-variant">
          {coachNote}
        </p>
      </article>

      {/* Cross-link to Outdoor when both strength & outdoor happened on the same day */}
      {selectedDayOutdoorCount > 0 && (
        <button
          type="button"
          onClick={onViewOutdoor}
          className="rounded-2xl bg-surface px-4 py-3 border border-outline-variant flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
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
