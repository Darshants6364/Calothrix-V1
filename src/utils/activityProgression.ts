import type {
  CompletedWorkoutSummary,
  OutdoorActivitySession,
  OutdoorActivityType,
  TimeframeRange,
  WorkoutExerciseLog,
  WorkoutPlan,
  WorkoutPlanDay,
} from '../types/calothrix';
import { estimateStepsForSession } from './outdoorMetrics';
import { kgToUnit, unitToKg, type WeightUnit } from './units';

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function addDays(d: Date, delta: number): Date {
  const copy = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  copy.setDate(copy.getDate() + delta);
  return copy;
}

function getSundayOfWeek(d: Date): Date {
  return addDays(d, -d.getDay());
}

export interface DateRangeBounds {
  startISO: string;
  endISO: string;
  label: string;
  shortLabel: string;
}

export interface RangeDay {
  dateISO: string;
  dayNum: number;
  weekdayShort: string;
  shortDate: string;
}

export function getRangeBounds(
  timeframe: TimeframeRange,
  selectedDateISO: string,
  todayDate: Date,
  selectedWeekIdx: number,
  selectedMonthIdx: number
): DateRangeBounds {
  if (timeframe === 'day') {
    const d = parseISODate(selectedDateISO);
    const shortLabel = `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;
    return {
      startISO: selectedDateISO,
      endISO: selectedDateISO,
      label: `${WEEKDAYS_SHORT[d.getDay()]}, ${shortLabel}`,
      shortLabel,
    };
  }

  if (timeframe === 'week') {
    const thisSunday = getSundayOfWeek(todayDate);
    const deltaDays = (selectedWeekIdx - 3) * 7;
    const start = addDays(thisSunday, deltaDays);
    const end = addDays(start, 6);
    const startLabel = `${MONTHS_SHORT[start.getMonth()]} ${start.getDate()}`;
    const endLabel =
      start.getMonth() === end.getMonth()
        ? `${end.getDate()}`
        : `${MONTHS_SHORT[end.getMonth()]} ${end.getDate()}`;
    return {
      startISO: toISODate(start),
      endISO: toISODate(end),
      label: `${startLabel} – ${endLabel}`,
      shortLabel: selectedWeekIdx === 3 ? 'This week' : `${startLabel}–${endLabel}`,
    };
  }

  const monthOffset = selectedMonthIdx - 5;
  const start = new Date(todayDate.getFullYear(), todayDate.getMonth() + monthOffset, 1);
  const end = new Date(todayDate.getFullYear(), todayDate.getMonth() + monthOffset + 1, 0);
  const label = `${MONTHS_SHORT[start.getMonth()]} ${start.getFullYear()}`;
  return {
    startISO: toISODate(start),
    endISO: toISODate(end),
    label,
    shortLabel: label,
  };
}

export function getPreviousEquivalentBounds(
  timeframe: TimeframeRange,
  selectedDateISO: string,
  todayDate: Date,
  selectedWeekIdx: number,
  selectedMonthIdx: number
): DateRangeBounds {
  if (timeframe === 'day') {
    const prev = addDays(parseISODate(selectedDateISO), -1);
    const iso = toISODate(prev);
    const shortLabel = `${MONTHS_SHORT[prev.getMonth()]} ${prev.getDate()}`;
    return {
      startISO: iso,
      endISO: iso,
      label: `Prev day (${shortLabel})`,
      shortLabel,
    };
  }

  if (timeframe === 'week') {
    const thisSunday = getSundayOfWeek(todayDate);
    const deltaDays = (selectedWeekIdx - 4) * 7;
    const start = addDays(thisSunday, deltaDays);
    const end = addDays(start, 6);
    const startLabel = `${MONTHS_SHORT[start.getMonth()]} ${start.getDate()}`;
    const endLabel =
      start.getMonth() === end.getMonth()
        ? `${end.getDate()}`
        : `${MONTHS_SHORT[end.getMonth()]} ${end.getDate()}`;
    return {
      startISO: toISODate(start),
      endISO: toISODate(end),
      label: `Prev week (${startLabel}–${endLabel})`,
      shortLabel: `${startLabel}–${endLabel}`,
    };
  }

  const monthOffset = selectedMonthIdx - 6;
  const start = new Date(todayDate.getFullYear(), todayDate.getMonth() + monthOffset, 1);
  const end = new Date(todayDate.getFullYear(), todayDate.getMonth() + monthOffset + 1, 0);
  const label = `${MONTHS_SHORT[start.getMonth()]} ${start.getFullYear()}`;
  return {
    startISO: toISODate(start),
    endISO: toISODate(end),
    label: `Prev month (${label})`,
    shortLabel: label,
  };
}

export function getDaysInRange(startISO: string, endISO: string): RangeDay[] {
  const result: RangeDay[] = [];
  let cursor = parseISODate(startISO);
  const end = parseISODate(endISO);
  let guard = 0;
  while (cursor.getTime() <= end.getTime() && guard < 62) {
    const iso = toISODate(cursor);
    result.push({
      dateISO: iso,
      dayNum: cursor.getDate(),
      weekdayShort: WEEKDAYS_SHORT[cursor.getDay()],
      shortDate: `${MONTHS_SHORT[cursor.getMonth()]} ${cursor.getDate()}`,
    });
    cursor = addDays(cursor, 1);
    guard += 1;
  }
  return result;
}

export type ConsistencyDayStatus = 'completed' | 'missed' | 'scheduled' | 'rest' | 'open';

export interface WeeklyConsistencyDay {
  dateISO: string;
  dayNum: number;
  weekdayShort: string;
  status: ConsistencyDayStatus;
  splitFocus: string;
  isRest: boolean;
  gymMinutes: number;
  completedSummary?: CompletedWorkoutSummary;
}

export interface WeeklyConsistencySummary {
  splitName: string;
  days: WeeklyConsistencyDay[];
  plannedCount: number;
  completedCount: number;
  missedCount: number;
  scheduledCount: number;
  restCount: number;
}

export function buildWeeklyPlanConsistency(params: {
  weekStartISO: string;
  weekEndISO: string;
  todayISO: string;
  workoutPlan: WorkoutPlan | null;
  completedWorkoutsByDate: Record<string, CompletedWorkoutSummary>;
  workoutMinutesByDate: Record<string, number>;
  outdoorMinsByDate: Record<string, number>;
  fallbackPlannedDays: number;
}): WeeklyConsistencySummary {
  const {
    weekStartISO,
    weekEndISO,
    todayISO,
    workoutPlan,
    completedWorkoutsByDate,
    workoutMinutesByDate,
    outdoorMinsByDate,
    fallbackPlannedDays,
  } = params;

  const rangeDays = getDaysInRange(weekStartISO, weekEndISO);
  const planByDayIndex = new Map<number, WorkoutPlanDay>();
  if (workoutPlan?.days) {
    for (const d of workoutPlan.days) {
      planByDayIndex.set(d.dayIndex, d);
    }
  }

  let plannedCount = 0;
  let completedCount = 0;
  let missedCount = 0;
  let scheduledCount = 0;
  let restCount = 0;

  const days: WeeklyConsistencyDay[] = rangeDays.map((rd) => {
    const dayIndex = parseISODate(rd.dateISO).getDay();
    const planDay = planByDayIndex.get(dayIndex);
    const completedSummary = completedWorkoutsByDate[rd.dateISO];
    const totalMins = workoutMinutesByDate[rd.dateISO] ?? 0;
    const outdoorMins = outdoorMinsByDate[rd.dateISO] ?? 0;
    const gymMinutes = Math.max(0, totalMins - outdoorMins);
    const isCompleted = Boolean(completedSummary) || gymMinutes > 0;
    const isRest = Boolean(planDay?.isRest);

    let status: ConsistencyDayStatus;
    if (isCompleted) {
      status = 'completed';
      completedCount += 1;
      if (planDay && !isRest) {
        plannedCount += 1;
      }
    } else if (isRest) {
      status = 'rest';
      restCount += 1;
    } else if (planDay) {
      plannedCount += 1;
      if (rd.dateISO < todayISO) {
        status = 'missed';
        missedCount += 1;
      } else {
        status = 'scheduled';
        scheduledCount += 1;
      }
    } else {
      status = 'open';
    }

    const splitFocus = completedSummary?.focusHeadline
      ? completedSummary.focusHeadline
      : planDay
        ? isRest
          ? 'Rest'
          : planDay.focus
        : isCompleted
          ? 'Gym session'
          : 'Unplanned';

    return {
      dateISO: rd.dateISO,
      dayNum: rd.dayNum,
      weekdayShort: rd.weekdayShort,
      status,
      splitFocus,
      isRest,
      gymMinutes,
      completedSummary,
    };
  });

  if (!workoutPlan) {
    plannedCount = fallbackPlannedDays;
  }

  return {
    splitName: workoutPlan?.split ?? 'Strength plan',
    days,
    plannedCount,
    completedCount,
    missedCount,
    scheduledCount,
    restCount,
  };
}

export interface ParsedExerciseMetrics {
  sets: number | null;
  reps: number | null;
  weightKg: number | null;
  volumeKg: number;
  hasWeight: boolean;
  displaySetsReps: string;
}

export function parseExerciseEntry(
  entry: WorkoutExerciseLog,
  fallbackUnit: WeightUnit = 'kg'
): ParsedExerciseMetrics {
  const sr = (entry.setsReps || '').trim();
  const vt = (entry.volumeText || '').trim().replace(/,/g, '');

  let sets: number | null = null;
  let reps: number | null = null;
  let weightKg: number | null = null;

  // Match "3 sets × 10 @ 60 kg" or "3x10 60kg" or "3 sets x 8"
  const setsRepsMatch = sr.match(/(\d+)\s*(?:sets?|×|x)\s*(\d+)/i);
  if (setsRepsMatch) {
    const s = parseInt(setsRepsMatch[1], 10);
    const r = parseInt(setsRepsMatch[2], 10);
    if (s > 0 && s <= 30) sets = s;
    if (r > 0 && r <= 200) reps = r;
  } else {
    const onlySets = sr.match(/(\d+)\s*sets?/i);
    if (onlySets) {
      const s = parseInt(onlySets[1], 10);
      if (s > 0 && s <= 30) sets = s;
    }
  }

  // Match weight in setsReps (e.g. "60 kg × 8", "@ 60 kg", "135 lb")
  const srWeightMatch = sr.match(/(\d+(?:\.\d+)?)\s*(kg|lbs?)\b/i);
  if (srWeightMatch) {
    const rawVal = Number(srWeightMatch[1]);
    const matchedUnit: WeightUnit = srWeightMatch[2].toLowerCase().startsWith('lb') ? 'lb' : 'kg';
    if (Number.isFinite(rawVal) && rawVal > 0 && rawVal < 1500) {
      weightKg = unitToKg(rawVal, matchedUnit);
    }
    // Check "60 kg × 8" where reps follow weight
    if (reps === null) {
      const afterWeightReps = sr.match(/(?:kg|lbs?)\s*[×x]\s*(\d+)/i);
      if (afterWeightReps) {
        const r = parseInt(afterWeightReps[1], 10);
        if (r > 0 && r <= 200) reps = r;
      }
    }
  }

  // Parse volumeText ONLY when expressed in kg/lb (never kcal or min)
  let explicitVolumeKg = 0;
  const volKgMatch = vt.match(/^(\d+(?:\.\d+)?)\s*kg$/i) || vt.match(/(\d+(?:\.\d+)?)\s*kg\b/i);
  const volLbMatch = vt.match(/^(\d+(?:\.\d+)?)\s*lbs?$/i) || vt.match(/(\d+(?:\.\d+)?)\s*lbs?\b/i);
  if (volKgMatch) {
    explicitVolumeKg = Number(volKgMatch[1]) || 0;
  } else if (volLbMatch) {
    explicitVolumeKg = unitToKg(Number(volLbMatch[1]) || 0, 'lb');
  }

  let volumeKg = explicitVolumeKg;
  if (volumeKg <= 0 && weightKg !== null && reps !== null) {
    const workingSets = sets ?? 1;
    volumeKg = workingSets * reps * weightKg;
  } else if (weightKg === null && explicitVolumeKg > 0 && sets !== null && reps !== null) {
    // Infer per-rep weight only when sets & reps are explicitly known
    const inferred = explicitVolumeKg / (sets * reps);
    if (Number.isFinite(inferred) && inferred > 0 && inferred < 1000) {
      weightKg = inferred;
    }
  }

  const hasWeight = weightKg !== null && weightKg > 0;
  const unitVal = hasWeight ? Math.round(kgToUnit(weightKg!, fallbackUnit) * 10) / 10 : null;
  const displaySetsReps =
    unitVal !== null && reps !== null && sets !== null
      ? `${sets} × ${reps} @ ${unitVal} ${fallbackUnit}`
      : unitVal !== null && reps !== null
        ? `${unitVal} ${fallbackUnit} × ${reps}`
        : sr || (sets !== null ? `${sets} sets` : 'Logged');

  return {
    sets,
    reps,
    weightKg,
    volumeKg,
    hasWeight,
    displaySetsReps,
  };
}

export interface ExerciseSessionRecord {
  id: string;
  exerciseName: string;
  muscleGroup: string;
  dateISO: string;
  sets: number | null;
  reps: number | null;
  weightKg: number | null;
  volumeKg: number;
  setsRepsRaw: string;
  volumeTextRaw: string;
}

export type OverloadVerdict =
  | 'weight_up'
  | 'reps_up'
  | 'volume_up'
  | 'extra_sets_only'
  | 'unchanged'
  | 'decreased'
  | 'single_session';

export interface OverloadComparison {
  verdict: OverloadVerdict;
  isImproved: boolean;
  label: string;
  detail: string;
  previousLabel: string;
  latestLabel: string;
  volumeDeltaKg: number;
  volumeDeltaPct: number | null;
}

export function formatLoadReps(
  record: { sets: number | null; reps: number | null; weightKg: number | null; volumeKg: number; setsRepsRaw: string },
  unit: WeightUnit
): string {
  if (record.weightKg !== null && record.weightKg > 0 && record.reps !== null) {
    const w = Math.round(kgToUnit(record.weightKg, unit) * 10) / 10;
    const prefix = record.sets !== null ? `${record.sets} sets · ` : '';
    return `${prefix}${w} ${unit} × ${record.reps} reps`;
  }
  if (record.volumeKg > 0) {
    const v = Math.round(kgToUnit(record.volumeKg, unit));
    const setsPart = record.sets !== null ? `${record.sets} sets · ` : '';
    return `${setsPart}${v.toLocaleString()} ${unit} vol`;
  }
  return record.setsRepsRaw || 'Logged session';
}

export function compareExerciseSessions(
  latest: ExerciseSessionRecord,
  previous: ExerciseSessionRecord | null,
  unit: WeightUnit
): OverloadComparison {
  const latestLabel = formatLoadReps(latest, unit);
  if (!previous) {
    return {
      verdict: 'single_session',
      isImproved: false,
      label: 'Baseline recorded',
      detail: 'Log another session of this exercise to compare progress.',
      previousLabel: 'No previous session',
      latestLabel,
      volumeDeltaKg: 0,
      volumeDeltaPct: null,
    };
  }

  const previousLabel = formatLoadReps(previous, unit);
  const volumeDeltaKg = latest.volumeKg - previous.volumeKg;
  const volumeDeltaPct =
    previous.volumeKg > 0 ? Math.round((volumeDeltaKg / previous.volumeKg) * 100) : null;

  const eps = 0.25; // kg tolerance for rounding across kg/lb conversions
  const hasComparableLoad =
    latest.weightKg !== null &&
    latest.weightKg > 0 &&
    previous.weightKg !== null &&
    previous.weightKg > 0;
  const hasComparableReps = latest.reps !== null && previous.reps !== null;

  // 1. Increased weight with same or higher reps
  if (
    hasComparableLoad &&
    hasComparableReps &&
    latest.weightKg! > previous.weightKg! + eps &&
    latest.reps! >= previous.reps!
  ) {
    const diff = Math.round(kgToUnit(latest.weightKg! - previous.weightKg!, unit) * 10) / 10;
    return {
      verdict: 'weight_up',
      isImproved: true,
      label: 'Weight increased',
      detail: `+${diff} ${unit} at ${latest.reps} reps compared with previous session.`,
      previousLabel,
      latestLabel,
      volumeDeltaKg,
      volumeDeltaPct,
    };
  }

  // 2. Increased repetitions at the same weight
  if (
    hasComparableLoad &&
    hasComparableReps &&
    Math.abs(latest.weightKg! - previous.weightKg!) <= eps &&
    latest.reps! > previous.reps!
  ) {
    const repDiff = latest.reps! - previous.reps!;
    return {
      verdict: 'reps_up',
      isImproved: true,
      label: 'Reps increased',
      detail: `+${repDiff} ${repDiff === 1 ? 'rep' : 'reps'} at the same working weight.`,
      previousLabel,
      latestLabel,
      volumeDeltaKg,
      volumeDeltaPct,
    };
  }

  // 3. Same weight & same reps, only added sets -> do NOT treat as definite strength improvement
  if (
    hasComparableLoad &&
    hasComparableReps &&
    Math.abs(latest.weightKg! - previous.weightKg!) <= eps &&
    latest.reps! === previous.reps! &&
    (latest.sets ?? 0) > (previous.sets ?? 0)
  ) {
    return {
      verdict: 'extra_sets_only',
      isImproved: false,
      label: 'Added volume via sets',
      detail: 'More working sets at the same weight and reps.',
      previousLabel,
      latestLabel,
      volumeDeltaKg,
      volumeDeltaPct,
    };
  }

  // 4. Increased total working volume (not purely extra sets at equal/lower load)
  if (latest.volumeKg > previous.volumeKg + 5 && previous.volumeKg > 0) {
    const onlyExtraSets =
      hasComparableLoad &&
      latest.weightKg! <= previous.weightKg! + eps &&
      (!hasComparableReps || latest.reps! <= previous.reps!) &&
      (latest.sets ?? 0) > (previous.sets ?? 0);
    if (onlyExtraSets) {
      return {
        verdict: 'extra_sets_only',
        isImproved: false,
        label: 'Added volume via sets',
        detail: 'Total volume rose from additional sets rather than higher load or reps.',
        previousLabel,
        latestLabel,
        volumeDeltaKg,
        volumeDeltaPct,
      };
    }
    const volDiff = Math.round(kgToUnit(volumeDeltaKg, unit));
    return {
      verdict: 'volume_up',
      isImproved: true,
      label: 'Volume increased',
      detail: `+${volDiff.toLocaleString()} ${unit} total working volume${
        volumeDeltaPct !== null ? ` (+${volumeDeltaPct}%)` : ''
      }.`,
      previousLabel,
      latestLabel,
      volumeDeltaKg,
      volumeDeltaPct,
    };
  }

  // 5. Lower load, reps, or volume
  if (
    (hasComparableLoad && latest.weightKg! < previous.weightKg! - eps) ||
    (hasComparableLoad &&
      hasComparableReps &&
      Math.abs(latest.weightKg! - previous.weightKg!) <= eps &&
      latest.reps! < previous.reps!) ||
    (previous.volumeKg > 0 && latest.volumeKg < previous.volumeKg - 5)
  ) {
    return {
      verdict: 'decreased',
      isImproved: false,
      label: 'Below previous session',
      detail: 'Normal across training blocks — focus on steady recovery and form.',
      previousLabel,
      latestLabel,
      volumeDeltaKg,
      volumeDeltaPct,
    };
  }

  return {
    verdict: 'unchanged',
    isImproved: false,
    label: 'Matched previous session',
    detail: 'Same recorded effort as your previous session.',
    previousLabel,
    latestLabel,
    volumeDeltaKg,
    volumeDeltaPct,
  };
}

export interface FocusProgressionComparison {
  focus: string;
  latest: CompletedWorkoutSummary;
  previous: CompletedWorkoutSummary | null;
  volumeDeltaKg: number;
  volumeDeltaPct: number | null;
  setsDelta: number;
  status: 'improved' | 'matched' | 'below' | 'baseline';
  summaryText: string;
}

export function compareCompletedSessionsByFocus(
  completedWorkoutsByDate: Record<string, CompletedWorkoutSummary>,
  unit: WeightUnit
): FocusProgressionComparison[] {
  const byFocus = new Map<string, CompletedWorkoutSummary[]>();
  const all = Object.values(completedWorkoutsByDate).sort((a, b) =>
    b.dateISO.localeCompare(a.dateISO)
  );

  for (const session of all) {
    const key = (session.focusHeadline || 'Workout').trim();
    const list = byFocus.get(key) ?? [];
    list.push(session);
    byFocus.set(key, list);
  }

  const results: FocusProgressionComparison[] = [];
  for (const [focus, sessions] of byFocus.entries()) {
    const latest = sessions[0];
    const previous = sessions[1] ?? null;

    if (!previous) {
      results.push({
        focus,
        latest,
        previous: null,
        volumeDeltaKg: 0,
        volumeDeltaPct: null,
        setsDelta: 0,
        status: 'baseline',
        summaryText: 'Log one more session of this split to compare progress.',
      });
      continue;
    }

    const volumeDeltaKg = latest.totalVolumeKg - previous.totalVolumeKg;
    const volumeDeltaPct =
      previous.totalVolumeKg > 0
        ? Math.round((volumeDeltaKg / previous.totalVolumeKg) * 100)
        : null;
    const setsDelta = latest.setsCount - previous.setsCount;
    const volPerSetLatest =
      latest.setsCount > 0 ? latest.totalVolumeKg / latest.setsCount : 0;
    const volPerSetPrev =
      previous.setsCount > 0 ? previous.totalVolumeKg / previous.setsCount : 0;

    let status: FocusProgressionComparison['status'];
    let summaryText: string;

    if (volumeDeltaKg > 5 && volPerSetLatest >= volPerSetPrev - 1) {
      const disp = Math.round(kgToUnit(volumeDeltaKg, unit));
      status = 'improved';
      summaryText = `Working volume up +${disp.toLocaleString()} ${unit}${
        volumeDeltaPct !== null ? ` (+${volumeDeltaPct}%)` : ''
      } vs previous ${focus} session.`;
    } else if (volumeDeltaKg > 5 && setsDelta > 0) {
      status = 'matched';
      summaryText = `Higher total volume via +${setsDelta} extra ${
        setsDelta === 1 ? 'set' : 'sets'
      }.`;
    } else if (volumeDeltaKg < -5) {
      const disp = Math.round(kgToUnit(Math.abs(volumeDeltaKg), unit));
      status = 'below';
      summaryText = `-${disp.toLocaleString()} ${unit} below your previous ${focus} session.`;
    } else {
      status = 'matched';
      summaryText = `Matched your previous ${focus} session volume.`;
    }

    results.push({
      focus,
      latest,
      previous,
      volumeDeltaKg,
      volumeDeltaPct,
      setsDelta,
      status,
      summaryText,
    });
  }

  return results.sort((a, b) => b.latest.dateISO.localeCompare(a.latest.dateISO));
}

export function buildExerciseHistoryMap(params: {
  todayISO: string;
  todayExercises: WorkoutExerciseLog[];
  completedWorkoutsByDate: Record<string, CompletedWorkoutSummary>;
  unit: WeightUnit;
}): Map<string, ExerciseSessionRecord[]> {
  const { todayISO, todayExercises, unit } = params;
  const map = new Map<string, ExerciseSessionRecord[]>();

  // Extract real exercise logs from todayExercises (non-outdoor)
  for (const ex of todayExercises) {
    if (ex.muscleGroup === 'Outdoor Cardio') continue;
    const parsed = parseExerciseEntry(ex, unit);
    const key = ex.name.trim().toLowerCase();
    const list = map.get(key) ?? [];
    list.push({
      id: ex.id,
      exerciseName: ex.name.trim(),
      muscleGroup: ex.muscleGroup,
      dateISO: todayISO,
      sets: parsed.sets,
      reps: parsed.reps,
      weightKg: parsed.weightKg,
      volumeKg: parsed.volumeKg,
      setsRepsRaw: ex.setsReps,
      volumeTextRaw: ex.volumeText,
    });
    map.set(key, list);
  }

  // Sort each exercise newest-first
  for (const [key, list] of map.entries()) {
    list.sort((a, b) => b.dateISO.localeCompare(a.dateISO) || b.id.localeCompare(a.id));
    map.set(key, list);
  }

  return map;
}

export interface StrengthPeriodSummary {
  workoutsCompleted: number;
  exercisesPerformed: number;
  workingSets: number;
  totalVolumeKg: number;
  gymMinutes: number;
  gymCalories: number;
  improvedCount: number;
  previousVolumeKg: number;
  previousWorkouts: number;
}

export function computeStrengthPeriodSummary(params: {
  startISO: string;
  endISO: string;
  prevStartISO: string;
  prevEndISO: string;
  todayISO: string;
  todayExercises: WorkoutExerciseLog[];
  completedWorkoutsByDate: Record<string, CompletedWorkoutSummary>;
  workoutMinutesByDate: Record<string, number>;
  caloriesBurnedByDate: Record<string, number>;
  outdoorMinsByDate: Record<string, number>;
  outdoorBurnByDate: Record<string, number>;
  focusComparisons: FocusProgressionComparison[];
  unit: WeightUnit;
}): StrengthPeriodSummary {
  const {
    startISO,
    endISO,
    prevStartISO,
    prevEndISO,
    todayISO,
    todayExercises,
    completedWorkoutsByDate,
    workoutMinutesByDate,
    caloriesBurnedByDate,
    outdoorMinsByDate,
    outdoorBurnByDate,
    focusComparisons,
    unit,
  } = params;

  const daysInRange = getDaysInRange(startISO, endISO);
  const gymToday = todayExercises.filter((e) => e.muscleGroup !== 'Outdoor Cardio');

  let workoutsCompleted = 0;
  let exercisesPerformed = 0;
  let workingSets = 0;
  let totalVolumeKg = 0;
  let gymMinutes = 0;
  let gymCalories = 0;

  for (const d of daysInRange) {
    const completed = completedWorkoutsByDate[d.dateISO];
    const dayGymMins = Math.max(
      0,
      (workoutMinutesByDate[d.dateISO] ?? 0) - (outdoorMinsByDate[d.dateISO] ?? 0)
    );
    const dayGymBurn = Math.max(
      0,
      (caloriesBurnedByDate[d.dateISO] ?? 0) - (outdoorBurnByDate[d.dateISO] ?? 0)
    );

    gymMinutes += dayGymMins;
    gymCalories += dayGymBurn;

    if (completed) {
      workoutsCompleted += 1;
      exercisesPerformed += completed.exercisesCount;
      workingSets += completed.setsCount;
      totalVolumeKg += completed.totalVolumeKg;
    } else if (d.dateISO === todayISO && gymToday.length > 0) {
      workoutsCompleted += 1;
      exercisesPerformed += gymToday.length;
      for (const ex of gymToday) {
        const parsed = parseExerciseEntry(ex, unit);
        workingSets += parsed.sets ?? 3;
        totalVolumeKg += parsed.volumeKg;
      }
    } else if (dayGymMins > 0) {
      workoutsCompleted += 1;
    }
  }

  let previousVolumeKg = 0;
  let previousWorkouts = 0;
  for (const d of getDaysInRange(prevStartISO, prevEndISO)) {
    const completed = completedWorkoutsByDate[d.dateISO];
    const dayGymMins = Math.max(
      0,
      (workoutMinutesByDate[d.dateISO] ?? 0) - (outdoorMinsByDate[d.dateISO] ?? 0)
    );
    if (completed) {
      previousWorkouts += 1;
      previousVolumeKg += completed.totalVolumeKg;
    } else if (dayGymMins > 0) {
      previousWorkouts += 1;
    }
  }

  const improvedCount = focusComparisons.filter(
    (fc) => fc.status === 'improved' && fc.latest.dateISO >= startISO && fc.latest.dateISO <= endISO
  ).length;

  return {
    workoutsCompleted,
    exercisesPerformed,
    workingSets,
    totalVolumeKg,
    gymMinutes,
    gymCalories,
    improvedCount,
    previousVolumeKg,
    previousWorkouts,
  };
}

export type OutdoorTrendMetric = 'distance' | 'duration' | 'pace' | 'speed' | 'steps';

export interface OutdoorMetricPoint {
  label: string;
  dateISO: string;
  value: number;
  secondaryLabel?: string;
}

export function isPaceActivity(type: OutdoorActivityType): boolean {
  return type === 'running' || type === 'jogging';
}

export function isSpeedActivity(type: OutdoorActivityType): boolean {
  return type === 'walking' || type === 'cycling';
}

export function buildOutdoorTrendSeries(params: {
  timeframe: TimeframeRange;
  range: DateRangeBounds;
  sessions: OutdoorActivitySession[];
  filter: 'all' | OutdoorActivityType;
  metric: OutdoorTrendMetric;
  heightCm: number | null;
  isImperial: boolean;
}): OutdoorMetricPoint[] {
  const { timeframe, range, sessions, filter, metric, heightCm, isImperial } = params;

  const filterMatches = (s: OutdoorActivitySession) => {
    if (filter !== 'all' && s.type !== filter) return false;
    // Never mix running/jogging pace with walking/cycling speed
    if (metric === 'pace' && !isPaceActivity(s.type)) return false;
    if (metric === 'speed' && !isSpeedActivity(s.type)) return false;
    if (metric === 'steps' && s.type === 'cycling') return false;
    return true;
  };

  const inRange = sessions.filter(
    (s) => s.dateISO >= range.startISO && s.dateISO <= range.endISO && filterMatches(s)
  );

  const computeBucketValue = (list: OutdoorActivitySession[]): number => {
    if (list.length === 0) return 0;
    const distKm = list.reduce((sum, s) => sum + s.distanceKm, 0);
    const sec = list.reduce((sum, s) => sum + s.durationSeconds, 0);
    if (metric === 'distance') return isImperial ? distKm * 0.621371 : distKm;
    if (metric === 'duration') return Math.round((sec / 60) * 10) / 10;
    if (metric === 'steps') {
      return list.reduce((sum, s) => sum + estimateStepsForSession(s, heightCm), 0);
    }
    if (metric === 'speed') {
      if (sec <= 0 || distKm <= 0) return 0;
      const kmh = distKm / (sec / 3600);
      return isImperial ? kmh * 0.621371 : kmh;
    }
    // pace (min/km or min/mi) — lower is faster
    if (sec <= 0 || distKm <= 0) return 0;
    const distUnit = isImperial ? distKm * 0.621371 : distKm;
    const minPerUnit = sec / 60 / distUnit;
    return minPerUnit <= 30 ? Math.round(minPerUnit * 100) / 100 : 0;
  };

  if (timeframe === 'month') {
    const days = getDaysInRange(range.startISO, range.endISO);
    const buckets: OutdoorMetricPoint[] = [];
    for (let i = 0; i < days.length; i += 7) {
      const slice = days.slice(i, i + 7);
      const start = slice[0].dateISO;
      const end = slice[slice.length - 1].dateISO;
      const bucketSessions = inRange.filter((s) => s.dateISO >= start && s.dateISO <= end);
      buckets.push({
        label: `W${Math.floor(i / 7) + 1}`,
        dateISO: start,
        value: computeBucketValue(bucketSessions),
        secondaryLabel: `${slice[0].shortDate}–${slice[slice.length - 1].dayNum}`,
      });
    }
    return buckets;
  }

  // Week (7 days) or Day (show surrounding 7-day window anchored on selected week)
  const targetDays =
    timeframe === 'week'
      ? getDaysInRange(range.startISO, range.endISO)
      : getDaysInRange(
          toISODate(getSundayOfWeek(parseISODate(range.startISO))),
          toISODate(addDays(getSundayOfWeek(parseISODate(range.startISO)), 6))
        );

  return targetDays.map((d) => {
    const list = sessions.filter((s) => s.dateISO === d.dateISO && filterMatches(s));
    return {
      label: d.weekdayShort,
      dateISO: d.dateISO,
      value: computeBucketValue(list),
      secondaryLabel: d.shortDate,
    };
  });
}

export interface ActivitySpecificOutdoorPR {
  id: string;
  category: 'Running' | 'Walking' | 'Cycling' | 'Jogging';
  title: string;
  valueText: string;
  subtitle: string;
  session: OutdoorActivitySession;
}

export function computeActivitySpecificOutdoorPRs(
  sessions: OutdoorActivitySession[],
  heightCm: number | null,
  isImperial: boolean
): ActivitySpecificOutdoorPR[] {
  const records: ActivitySpecificOutdoorPR[] = [];
  const distUnit = isImperial ? 'mi' : 'km';
  const speedUnit = isImperial ? 'mph' : 'km/h';
  const paceUnit = isImperial ? 'min/mi' : 'min/km';

  const formatDist = (km: number) =>
    `${(isImperial ? km * 0.621371 : km).toFixed(2)} ${distUnit}`;

  const formatPaceFromSession = (s: OutdoorActivitySession) => {
    if (s.distanceKm <= 0 || s.durationSeconds <= 0) return '--';
    const d = isImperial ? s.distanceKm * 0.621371 : s.distanceKm;
    const minPerUnit = s.durationSeconds / 60 / d;
    if (!Number.isFinite(minPerUnit) || minPerUnit > 59) return '--';
    const mins = Math.floor(minPerUnit);
    let secs = Math.round((minPerUnit - mins) * 60);
    const adjMins = secs === 60 ? mins + 1 : mins;
    if (secs === 60) secs = 0;
    return `${adjMins}:${String(secs).padStart(2, '0')} ${paceUnit}`;
  };

  // Running records (only from real recorded running sessions)
  const runs = sessions.filter((s) => s.type === 'running' && s.distanceKm > 0 && s.durationSeconds > 0);
  if (runs.length > 0) {
    const fastest1k = [...runs]
      .filter((s) => s.distanceKm >= 1.0)
      .sort((a, b) => a.durationSeconds / a.distanceKm - b.durationSeconds / b.distanceKm)[0];
    if (fastest1k) {
      records.push({
        id: 'run-1k',
        category: 'Running',
        title: 'Fastest 1 km pace',
        valueText: formatPaceFromSession(fastest1k),
        subtitle: `Best session avg over ${formatDist(fastest1k.distanceKm)}`,
        session: fastest1k,
      });
    }

    const fastest5k = [...runs]
      .filter((s) => s.distanceKm >= 5.0)
      .sort((a, b) => a.durationSeconds / a.distanceKm - b.durationSeconds / b.distanceKm)[0];
    if (fastest5k) {
      const est5kSec = (fastest5k.durationSeconds / fastest5k.distanceKm) * 5;
      const m = Math.floor(est5kSec / 60);
      const sec = Math.round(est5kSec % 60);
      records.push({
        id: 'run-5k',
        category: 'Running',
        title: 'Fastest 5 km pace',
        valueText: `${m}:${String(sec).padStart(2, '0')}`,
        subtitle: `From ${formatDist(fastest5k.distanceKm)} run (${formatPaceFromSession(fastest5k)})`,
        session: fastest5k,
      });
    }

    const longestRun = [...runs].sort((a, b) => b.distanceKm - a.distanceKm)[0];
    records.push({
      id: 'run-longest',
      category: 'Running',
      title: 'Longest run',
      valueText: formatDist(longestRun.distanceKm),
      subtitle: `${formatPaceFromSession(longestRun)} · ${longestRun.dateISO}`,
      session: longestRun,
    });
  }

  // Jogging records (only if recorded)
  const jogs = sessions.filter((s) => s.type === 'jogging' && s.distanceKm > 0 && s.durationSeconds > 0);
  if (jogs.length > 0) {
    const longestJog = [...jogs].sort((a, b) => b.distanceKm - a.distanceKm)[0];
    records.push({
      id: 'jog-longest',
      category: 'Jogging',
      title: 'Longest jog',
      valueText: formatDist(longestJog.distanceKm),
      subtitle: `${formatPaceFromSession(longestJog)} · ${longestJog.dateISO}`,
      session: longestJog,
    });
  }

  // Walking records
  const walks = sessions.filter((s) => s.type === 'walking' && s.distanceKm > 0);
  if (walks.length > 0) {
    const longestWalk = [...walks].sort((a, b) => b.distanceKm - a.distanceKm)[0];
    records.push({
      id: 'walk-longest',
      category: 'Walking',
      title: 'Longest walk',
      valueText: formatDist(longestWalk.distanceKm),
      subtitle: `${longestWalk.dateISO}`,
      session: longestWalk,
    });

    const mostStepsWalk = [...walks].sort(
      (a, b) => estimateStepsForSession(b, heightCm) - estimateStepsForSession(a, heightCm)
    )[0];
    const stepCount = estimateStepsForSession(mostStepsWalk, heightCm);
    if (stepCount > 0) {
      records.push({
        id: 'walk-steps',
        category: 'Walking',
        title: 'Highest steps',
        valueText: `${stepCount.toLocaleString()} steps`,
        subtitle: `Est. by stride · ${mostStepsWalk.dateISO}`,
        session: mostStepsWalk,
      });
    }
  }

  // Cycling records
  const rides = sessions.filter((s) => s.type === 'cycling' && s.distanceKm > 0);
  if (rides.length > 0) {
    const longestRide = [...rides].sort((a, b) => b.distanceKm - a.distanceKm)[0];
    records.push({
      id: 'cycle-longest',
      category: 'Cycling',
      title: 'Longest ride',
      valueText: formatDist(longestRide.distanceKm),
      subtitle: `${longestRide.dateISO}`,
      session: longestRide,
    });

    const fastestRide = [...rides].sort((a, b) => b.avgSpeedKmh - a.avgSpeedKmh)[0];
    if (fastestRide.avgSpeedKmh > 0) {
      const spd = isImperial ? fastestRide.avgSpeedKmh * 0.621371 : fastestRide.avgSpeedKmh;
      records.push({
        id: 'cycle-speed',
        category: 'Cycling',
        title: 'Fastest avg speed',
        valueText: `${spd.toFixed(1)} ${speedUnit}`,
        subtitle: `${formatDist(fastestRide.distanceKm)} · ${fastestRide.dateISO}`,
        session: fastestRide,
      });
    }
  }

  return records;
}

export interface TimeCaloriesBucket {
  label: string;
  dateISO: string;
  gymMinutes: number;
  outdoorMinutes: number;
  totalMinutes: number;
  gymCalories: number;
  outdoorCalories: number;
  totalCalories: number;
}

export function buildTimeCaloriesSeries(params: {
  timeframe: TimeframeRange;
  range: DateRangeBounds;
  workoutMinutesByDate: Record<string, number>;
  caloriesBurnedByDate: Record<string, number>;
  outdoorMinsByDate: Record<string, number>;
  outdoorBurnByDate: Record<string, number>;
}): TimeCaloriesBucket[] {
  const {
    timeframe,
    range,
    workoutMinutesByDate,
    caloriesBurnedByDate,
    outdoorMinsByDate,
    outdoorBurnByDate,
  } = params;

  const makeDayBucket = (dateISO: string, label: string): TimeCaloriesBucket => {
    const totalM = workoutMinutesByDate[dateISO] ?? 0;
    const outM = Math.min(totalM, outdoorMinsByDate[dateISO] ?? 0);
    const totalC = caloriesBurnedByDate[dateISO] ?? 0;
    const outC = Math.min(totalC, outdoorBurnByDate[dateISO] ?? 0);
    return {
      label,
      dateISO,
      gymMinutes: Math.max(0, totalM - outM),
      outdoorMinutes: outM,
      totalMinutes: totalM,
      gymCalories: Math.max(0, totalC - outC),
      outdoorCalories: outC,
      totalCalories: totalC,
    };
  };

  if (timeframe === 'month') {
    const days = getDaysInRange(range.startISO, range.endISO);
    const buckets: TimeCaloriesBucket[] = [];
    for (let i = 0; i < days.length; i += 7) {
      const slice = days.slice(i, i + 7);
      const dayBuckets = slice.map((d) => makeDayBucket(d.dateISO, d.weekdayShort));
      buckets.push({
        label: `W${Math.floor(i / 7) + 1}`,
        dateISO: slice[0].dateISO,
        gymMinutes: dayBuckets.reduce((s, b) => s + b.gymMinutes, 0),
        outdoorMinutes: dayBuckets.reduce((s, b) => s + b.outdoorMinutes, 0),
        totalMinutes: dayBuckets.reduce((s, b) => s + b.totalMinutes, 0),
        gymCalories: dayBuckets.reduce((s, b) => s + b.gymCalories, 0),
        outdoorCalories: dayBuckets.reduce((s, b) => s + b.outdoorCalories, 0),
        totalCalories: dayBuckets.reduce((s, b) => s + b.totalCalories, 0),
      });
    }
    return buckets;
  }

  const targetDays =
    timeframe === 'week'
      ? getDaysInRange(range.startISO, range.endISO)
      : getDaysInRange(
          toISODate(getSundayOfWeek(parseISODate(range.startISO))),
          toISODate(addDays(getSundayOfWeek(parseISODate(range.startISO)), 6))
        );

  return targetDays.map((d) => makeDayBucket(d.dateISO, d.weekdayShort));
}
