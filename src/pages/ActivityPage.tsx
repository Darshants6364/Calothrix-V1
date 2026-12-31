import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronRight,
  Dumbbell,
  Flame,
  Footprints,
  Gauge,
  Plus,
  Share2,
  Timer,
  Trophy,
  X,
} from 'lucide-react';
import { OutdoorActivityIcon } from '../components/outdoor/OutdoorActivityIcon';
import { ShareOutdoorModal } from '../components/outdoor/ShareOutdoorModal';
import { TrackerHeader } from '../components/TrackerHeader';
import { WeekStreakStrip } from '../components/WeekStreakStrip';
import {
  addDays,
  formatDatedSectionTitle,
  getSundayOfWeek,
  toISODate,
  useAndroidBackHandler,
  useCalothrix,
} from '../context/CalothrixContext';
import { useCatalogExercises } from '../services/appCatalogService';
import type {
  ActivityTab,
  OutdoorActivitySession,
  OutdoorActivityType,
  TimeframeRange,
} from '../types/calothrix';
import {
  ACTIVITY_ORDER,
  ACTIVITY_PROFILES,
  estimateStepsForSession,
  formatDistanceWithUnit,
  formatOutdoorDurationCompact,
  formatPace,
  formatSpeedWithUnit,
  parseHeightCm,
} from '../utils/outdoorMetrics';
import {
  buildExerciseHistoryMap,
  buildOutdoorTrendSeries,
  buildTimeCaloriesSeries,
  buildWeeklyPlanConsistency,
  compareCompletedSessionsByFocus,
  computeActivitySpecificOutdoorPRs,
  computeStrengthPeriodSummary,
  getDaysInRange,
  getPreviousEquivalentBounds,
  getRangeBounds,
  isPaceActivity,
  isSpeedActivity,
  type OutdoorTrendMetric,
} from '../utils/activityProgression';
import { getWeightUnit } from '../utils/units';
import { ExerciseHistoryModal } from '../components/activity/ExerciseHistoryModal';
import { ExercisesPerformancePanel } from '../components/activity/ExercisesPerformancePanel';
import { SimpleTrendChart } from '../components/activity/SimpleTrendChart';
import { OutdoorSummaryPage } from './OutdoorSummaryPage';

const ACTIVITY_TABS: Array<{ id: ActivityTab; label: string }> = [
  { id: 'outdoor', label: 'Outdoor' },
  { id: 'exercises', label: 'Exercises' },
  { id: 'time', label: 'Workout time' },
  { id: 'calories', label: 'Calories' },
  { id: 'volume', label: 'Best & PRs' },
];

const RANGE_OPTIONS: Array<{ id: TimeframeRange; label: string }> = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
];

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function ActivityPage() {
  const {
    todayDate,
    todayISO,
    days,
    selectedDateISO,
    setSelectedDateISO,
    goals,
    activityTab,
    setActivityTab,
    timeframe,
    setTimeframe,
    trackedExercises,
    addTrackedExercise,
    todayExercises,
    completedWorkoutsByDate,
    logWorkoutSession,
    workoutMinutesByDate,
    caloriesBurnedByDate,
    outdoorSessions,
    deleteOutdoorSession,
    workoutPlan,
    nutritionTotals,
    activeWaterDay,
    latestWeight,
    activityReturnPage,
    navigateTo,
    userProfile,
    showToast,
  } = useCalothrix();

  const exercisesCatalog = useCatalogExercises();
  const quickTrackLifts = exercisesCatalog.quickTrackLifts;
  const isImperial = userProfile.units === 'imperial';
  const heightCm = useMemo(() => parseHeightCm(userProfile.height), [userProfile.height]);

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [trackModalOpen, setTrackModalOpen] = useState(false);
  const [customExName, setCustomExName] = useState('');
  const [customExBest, setCustomExBest] = useState('');

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logName, setLogName] = useState('');
  const [logMuscle, setLogMuscle] = useState('Chest');
  const [logSets, setLogSets] = useState('3');
  const [logReps, setLogReps] = useState('10');
  const [logWeight, setLogWeight] = useState('');
  const [logSetsReps, setLogSetsReps] = useState('');
  const [logMinutes, setLogMinutes] = useState('25');
  const [logBurn, setLogBurn] = useState('210');
  const [selectedWeekIdx, setSelectedWeekIdx] = useState(3);
  const [selectedMonthIdx, setSelectedMonthIdx] = useState(5);
  const [outdoorFilter, setOutdoorFilter] = useState<'all' | OutdoorActivityType>('all');
  const [outdoorTrendMetric, setOutdoorTrendMetric] = useState<OutdoorTrendMetric>('distance');
  const [historyTarget, setHistoryTarget] = useState<{
    name: string;
    muscleGroup?: string;
    referenceBestText?: string;
  } | null>(null);
  const [selectedOutdoorSession, setSelectedOutdoorSession] =
    useState<OutdoorActivitySession | null>(null);
  const [shareOutdoorSession, setShareOutdoorSession] = useState<OutdoorActivitySession | null>(
    null
  );
  const weightUnit = getWeightUnit(userProfile.units);

  useAndroidBackHandler(
    Boolean(calendarOpen || trackModalOpen || logModalOpen || historyTarget || shareOutdoorSession),
    () => {
      if (shareOutdoorSession) {
        setShareOutdoorSession(null);
        return true;
      }
      if (historyTarget) {
        setHistoryTarget(null);
        return true;
      }
      if (calendarOpen || trackModalOpen || logModalOpen) {
        setCalendarOpen(false);
        setTrackModalOpen(false);
        setLogModalOpen(false);
        return true;
      }
      return false;
    },
    0
  );

  useAndroidBackHandler(
    Boolean(selectedOutdoorSession),
    () => {
      setSelectedOutdoorSession(null);
      return true;
    },
    -10
  );

  useEffect(() => {
    if (!calendarOpen && !trackModalOpen && !logModalOpen && !historyTarget) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCalendarOpen(false);
        setTrackModalOpen(false);
        setLogModalOpen(false);
        setHistoryTarget(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [calendarOpen, trackModalOpen, logModalOpen, historyTarget]);

  const selectedDayMins = workoutMinutesByDate[selectedDateISO] ?? 0;
  const selectedDayBurn = caloriesBurnedByDate[selectedDateISO] ?? 0;

  const weeklyMinsTotal = useMemo(
    () => days.reduce((sum, d) => sum + (workoutMinutesByDate[d.dateISO] ?? 0), 0),
    [days, workoutMinutesByDate]
  );
  const weeklyBurnTotal = useMemo(
    () => days.reduce((sum, d) => sum + (caloriesBurnedByDate[d.dateISO] ?? 0), 0),
    [days, caloriesBurnedByDate]
  );

  const computeActivityRangeAvg = (startISO: string, endISO: string) => {
    const activeDates = new Set<string>();
    let totalMins = 0;
    let totalBurn = 0;

    for (const [dateISO, mins] of Object.entries(workoutMinutesByDate)) {
      if (dateISO >= startISO && dateISO <= endISO && mins > 0) {
        activeDates.add(dateISO);
        totalMins += mins;
      }
    }
    for (const [dateISO, burn] of Object.entries(caloriesBurnedByDate)) {
      if (dateISO >= startISO && dateISO <= endISO && burn > 0) {
        activeDates.add(dateISO);
        totalBurn += burn;
      }
    }

    if (activeDates.size === 0) return { avgMins: 0, avgBurn: 0 };
    return {
      avgMins: Math.round(totalMins / activeDates.size),
      avgBurn: Math.round(totalBurn / activeDates.size),
    };
  };

  const activeWorkDays = days.filter(
    (d) => (workoutMinutesByDate[d.dateISO] ?? 0) > 0 || (caloriesBurnedByDate[d.dateISO] ?? 0) > 0
  ).length;
  const weeklyMinsAvg = activeWorkDays > 0 ? Math.round(weeklyMinsTotal / activeWorkDays) : 0;
  const weeklyBurnAvg = activeWorkDays > 0 ? Math.round(weeklyBurnTotal / activeWorkDays) : 0;

  const { avgMins: monthlyMinsAvg, avgBurn: monthlyBurnAvg } = useMemo(() => {
    const start = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
    const end = new Date(todayDate.getFullYear(), todayDate.getMonth() + 1, 0);
    return computeActivityRangeAvg(toISODate(start), toISODate(end));
  }, [caloriesBurnedByDate, todayDate, workoutMinutesByDate]);

  const weekSlots = useMemo(() => {
    const thisSunday = getSundayOfWeek(todayDate);
    const buildSlot = (id: string, short: string, weekDeltaDays: number) => {
      const start = addDays(thisSunday, weekDeltaDays);
      const end = addDays(start, 6);
      const stats =
        weekDeltaDays === 0
          ? { avgMins: weeklyMinsAvg, avgBurn: weeklyBurnAvg }
          : computeActivityRangeAvg(toISODate(start), toISODate(end));
      return {
        id,
        short,
        sub: `${MONTHS_SHORT[start.getMonth()]} ${start.getDate()}`,
        avgMins: stats.avgMins,
        avgBurn: stats.avgBurn,
      };
    };
    return [
      buildSlot('w1', 'Wk 1', -21),
      buildSlot('w2', 'Wk 2', -14),
      buildSlot('w3', 'Wk 3', -7),
      buildSlot('w4', 'This wk', 0),
    ];
  }, [caloriesBurnedByDate, todayDate, weeklyBurnAvg, weeklyMinsAvg, workoutMinutesByDate]);

  const monthSlots = useMemo(() => {
    return [-5, -4, -3, -2, -1, 0].map((offset) => {
      const start = new Date(todayDate.getFullYear(), todayDate.getMonth() + offset, 1);
      const end = new Date(todayDate.getFullYear(), todayDate.getMonth() + offset + 1, 0);
      const short = MONTHS_SHORT[start.getMonth()];
      const sub = `${start.getFullYear()}`;
      const stats =
        offset === 0
          ? { avgMins: monthlyMinsAvg, avgBurn: monthlyBurnAvg }
          : computeActivityRangeAvg(toISODate(start), toISODate(end));
      return {
        id: `${short.toLowerCase()}-${sub}`,
        short,
        sub,
        avgMins: stats.avgMins,
        avgBurn: stats.avgBurn,
      };
    });
  }, [caloriesBurnedByDate, monthlyBurnAvg, monthlyMinsAvg, todayDate, workoutMinutesByDate]);

  const activeWeekSlot = weekSlots[selectedWeekIdx] ?? weekSlots[3];
  const activeMonthSlot = monthSlots[selectedMonthIdx] ?? monthSlots[5];

  const displayMins =
    timeframe === 'day'
      ? selectedDayMins
      : timeframe === 'week'
      ? activeWeekSlot.avgMins
      : activeMonthSlot.avgMins;
  const displayMinsGoal = goals.workoutMinutes;
  const minsPct = Math.min(100, Math.round((displayMins / Math.max(1, displayMinsGoal)) * 100));

  const displayBurn =
    timeframe === 'day'
      ? selectedDayBurn
      : timeframe === 'week'
      ? activeWeekSlot.avgBurn
      : activeMonthSlot.avgBurn;
  const displayBurnGoal = goals.workoutBurnKcal;
  const burnPct = Math.min(100, Math.round((displayBurn / Math.max(1, displayBurnGoal)) * 100));

  const rangeBounds = useMemo(
    () => getRangeBounds(timeframe, selectedDateISO, todayDate, selectedWeekIdx, selectedMonthIdx),
    [selectedDateISO, selectedMonthIdx, selectedWeekIdx, timeframe, todayDate]
  );

  const prevBounds = useMemo(
    () =>
      getPreviousEquivalentBounds(
        timeframe,
        selectedDateISO,
        todayDate,
        selectedWeekIdx,
        selectedMonthIdx
      ),
    [selectedDateISO, selectedMonthIdx, selectedWeekIdx, timeframe, todayDate]
  );

  const outdoorMinsByDate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of outdoorSessions) {
      map[s.dateISO] = (map[s.dateISO] ?? 0) + Math.max(1, Math.round(s.durationSeconds / 60));
    }
    return map;
  }, [outdoorSessions]);

  const outdoorBurnByDate = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of outdoorSessions) {
      map[s.dateISO] = (map[s.dateISO] ?? 0) + s.caloriesBurned;
    }
    return map;
  }, [outdoorSessions]);

  // Real timeframe-accurate totals for active tab (Outdoor / Exercises / Workout time / Calories)
  const outdoorTotalsForRange = useMemo(() => {
    const { startISO, endISO } = rangeBounds;
    const inRange = outdoorSessions
      .filter((s) => s.dateISO >= startISO && s.dateISO <= endISO)
      .sort((a, b) => b.completedAtISO.localeCompare(a.completedAtISO));
    const filtered =
      outdoorFilter === 'all' ? inRange : inRange.filter((s) => s.type === outdoorFilter);

    const activeDates = new Set(inRange.map((s) => s.dateISO));
    const divisor = timeframe === 'day' ? 1 : Math.max(1, activeDates.size);

    const allLoggedMins = inRange.reduce(
      (sum, s) => sum + Math.max(1, Math.round(s.durationSeconds / 60)),
      0
    );
    const allBurn = inRange.reduce((sum, s) => sum + s.caloriesBurned, 0);

    const distanceKm = filtered.reduce((sum, s) => sum + s.distanceKm, 0);
    const seconds = filtered.reduce((sum, s) => sum + s.durationSeconds, 0);
    const calories = filtered.reduce((sum, s) => sum + s.caloriesBurned, 0);
    const steps = filtered.reduce((sum, s) => sum + estimateStepsForSession(s, heightCm), 0);

    // Strictly separate pace (running/jogging) from speed (walking/cycling)
    const paceSessions = filtered.filter((s) => isPaceActivity(s.type));
    const speedSessions = filtered.filter((s) => isSpeedActivity(s.type));

    const paceDistKm = paceSessions.reduce((sum, s) => sum + s.distanceKm, 0);
    const paceSeconds = paceSessions.reduce((sum, s) => sum + s.durationSeconds, 0);
    const avgPaceSpeedKmh = paceSeconds > 0 ? paceDistKm / (paceSeconds / 3600) : 0;

    const speedDistKm = speedSessions.reduce((sum, s) => sum + s.distanceKm, 0);
    const speedSeconds = speedSessions.reduce((sum, s) => sum + s.durationSeconds, 0);
    const avgSpeedKmh = speedSeconds > 0 ? speedDistKm / (speedSeconds / 3600) : 0;

    const isPacePrimary =
      outdoorFilter === 'running' ||
      outdoorFilter === 'jogging' ||
      (outdoorFilter === 'all' &&
        paceSessions.length > 0 &&
        speedSessions.length === 0);

    const isSpeedPrimary =
      outdoorFilter === 'walking' ||
      outdoorFilter === 'cycling' ||
      (outdoorFilter === 'all' &&
        speedSessions.length > 0 &&
        paceSessions.length === 0);

    const prevInRange = outdoorSessions.filter(
      (s) =>
        s.dateISO >= prevBounds.startISO &&
        s.dateISO <= prevBounds.endISO &&
        (outdoorFilter === 'all' || s.type === outdoorFilter)
    );
    const prevDistanceKm = prevInRange.reduce((sum, s) => sum + s.distanceKm, 0);

    return {
      inRange,
      filtered,
      allAvgOutdoorMins: Math.round(allLoggedMins / divisor),
      allAvgOutdoorBurn: Math.round(allBurn / divisor),
      distanceKm,
      seconds,
      calories,
      steps,
      avgPaceSpeedKmh,
      avgSpeedKmh,
      isPacePrimary,
      isSpeedPrimary,
      hasPaceData: paceSessions.length > 0,
      hasSpeedData: speedSessions.length > 0,
      hasStepsData: filtered.some((s) => s.type !== 'cycling'),
      prevDistanceKm,
      hasOnlyCycling:
        filtered.length > 0 && filtered.every((s) => s.type === 'cycling'),
      byType: ACTIVITY_ORDER.map((type) => {
        const list = inRange.filter((s) => s.type === type);
        const typeDist = list.reduce((sum, s) => sum + s.distanceKm, 0);
        const typeSec = list.reduce((sum, s) => sum + s.durationSeconds, 0);
        return {
          type,
          count: list.length,
          distanceKm: typeDist,
          seconds: typeSec,
          avgSpeedKmh: typeSec > 0 ? typeDist / (typeSec / 3600) : 0,
          calories: list.reduce((sum, s) => sum + s.caloriesBurned, 0),
          steps: list.reduce((sum, s) => sum + estimateStepsForSession(s, heightCm), 0),
        };
      }),
    };
  }, [heightCm, outdoorFilter, outdoorSessions, prevBounds, rangeBounds, timeframe]);

  const effectiveOutdoorMetric: OutdoorTrendMetric = useMemo(() => {
    if (outdoorFilter === 'cycling' && (outdoorTrendMetric === 'steps' || outdoorTrendMetric === 'pace')) {
      return 'speed';
    }
    if ((outdoorFilter === 'running' || outdoorFilter === 'jogging') && outdoorTrendMetric === 'speed') {
      return 'pace';
    }
    if (outdoorFilter === 'walking' && outdoorTrendMetric === 'pace') {
      return 'speed';
    }
    return outdoorTrendMetric;
  }, [outdoorFilter, outdoorTrendMetric]);

  const outdoorTrendSeries = useMemo(
    () =>
      buildOutdoorTrendSeries({
        timeframe,
        range: rangeBounds,
        sessions: outdoorSessions,
        filter: outdoorFilter,
        metric: effectiveOutdoorMetric,
        heightCm,
        isImperial,
      }),
    [effectiveOutdoorMetric, heightCm, isImperial, outdoorFilter, outdoorSessions, rangeBounds, timeframe]
  );

  const activitySpecificOutdoorPRs = useMemo(
    () => computeActivitySpecificOutdoorPRs(outdoorSessions, heightCm, isImperial),
    [heightCm, isImperial, outdoorSessions]
  );

  const outdoorPRGroups = useMemo(() => {
    const order: Array<'Running' | 'Jogging' | 'Walking' | 'Cycling'> = [
      'Running',
      'Jogging',
      'Walking',
      'Cycling',
    ];
    return order
      .map((cat) => ({
        category: cat,
        items: activitySpecificOutdoorPRs.filter((r) => r.category === cat),
      }))
      .filter((g) => g.items.length > 0);
  }, [activitySpecificOutdoorPRs]);

  const timeCaloriesSeries = useMemo(
    () =>
      buildTimeCaloriesSeries({
        timeframe,
        range: rangeBounds,
        workoutMinutesByDate,
        caloriesBurnedByDate,
        outdoorMinsByDate,
        outdoorBurnByDate,
      }),
    [
      caloriesBurnedByDate,
      outdoorBurnByDate,
      outdoorMinsByDate,
      rangeBounds,
      timeframe,
      workoutMinutesByDate,
    ]
  );

  const rangeTotals = useMemo(() => {
    const daysInRange = getDaysInRange(rangeBounds.startISO, rangeBounds.endISO);
    const totalMins = daysInRange.reduce((s, d) => s + (workoutMinutesByDate[d.dateISO] ?? 0), 0);
    const totalBurn = daysInRange.reduce((s, d) => s + (caloriesBurnedByDate[d.dateISO] ?? 0), 0);
    const totalOutMins = daysInRange.reduce(
      (s, d) => s + Math.min(workoutMinutesByDate[d.dateISO] ?? 0, outdoorMinsByDate[d.dateISO] ?? 0),
      0
    );
    const totalOutBurn = daysInRange.reduce(
      (s, d) => s + Math.min(caloriesBurnedByDate[d.dateISO] ?? 0, outdoorBurnByDate[d.dateISO] ?? 0),
      0
    );
    return {
      totalMins,
      totalGymMins: Math.max(0, totalMins - totalOutMins),
      totalOutMins,
      totalBurn,
      totalGymBurn: Math.max(0, totalBurn - totalOutBurn),
      totalOutBurn,
    };
  }, [
    caloriesBurnedByDate,
    outdoorBurnByDate,
    outdoorMinsByDate,
    rangeBounds,
    workoutMinutesByDate,
  ]);

  const outdoorDurationSplit = Math.min(displayMins, outdoorTotalsForRange.allAvgOutdoorMins);
  const gymDurationSplit = Math.max(0, displayMins - outdoorDurationSplit);
  const outdoorBurnSplit = Math.min(displayBurn, outdoorTotalsForRange.allAvgOutdoorBurn);
  const gymBurnSplit = Math.max(0, displayBurn - outdoorBurnSplit);

  // Weekly consistency strictly for the selected week (or the week containing the selected day)
  const consistencyWeekRange = useMemo(() => {
    if (timeframe === 'week') {
      return { startISO: rangeBounds.startISO, endISO: rangeBounds.endISO };
    }
    const anchor = timeframe === 'day' ? selectedDateISO : todayISO;
    const sun = getSundayOfWeek(
      new Date(
        Number(anchor.slice(0, 4)),
        Number(anchor.slice(5, 7)) - 1,
        Number(anchor.slice(8, 10))
      )
    );
    return { startISO: toISODate(sun), endISO: toISODate(addDays(sun, 6)) };
  }, [rangeBounds.endISO, rangeBounds.startISO, selectedDateISO, timeframe, todayISO]);

  const weeklyConsistency = useMemo(
    () =>
      buildWeeklyPlanConsistency({
        weekStartISO: consistencyWeekRange.startISO,
        weekEndISO: consistencyWeekRange.endISO,
        todayISO,
        workoutPlan,
        completedWorkoutsByDate,
        workoutMinutesByDate,
        outdoorMinsByDate,
        fallbackPlannedDays: goals.weeklyWorkoutDays,
      }),
    [
      completedWorkoutsByDate,
      consistencyWeekRange.endISO,
      consistencyWeekRange.startISO,
      goals.weeklyWorkoutDays,
      outdoorMinsByDate,
      todayISO,
      workoutMinutesByDate,
      workoutPlan,
    ]
  );

  const focusComparisons = useMemo(
    () => compareCompletedSessionsByFocus(completedWorkoutsByDate, weightUnit),
    [completedWorkoutsByDate, weightUnit]
  );

  const exerciseHistoryMap = useMemo(
    () =>
      buildExerciseHistoryMap({
        todayISO,
        todayExercises,
        completedWorkoutsByDate,
        unit: weightUnit,
      }),
    [completedWorkoutsByDate, todayExercises, todayISO, weightUnit]
  );

  const strengthPeriodSummary = useMemo(
    () =>
      computeStrengthPeriodSummary({
        startISO: rangeBounds.startISO,
        endISO: rangeBounds.endISO,
        prevStartISO: prevBounds.startISO,
        prevEndISO: prevBounds.endISO,
        todayISO,
        todayExercises,
        completedWorkoutsByDate,
        workoutMinutesByDate,
        caloriesBurnedByDate,
        outdoorMinsByDate,
        outdoorBurnByDate,
        focusComparisons,
        unit: weightUnit,
      }),
    [
      caloriesBurnedByDate,
      completedWorkoutsByDate,
      focusComparisons,
      outdoorBurnByDate,
      outdoorMinsByDate,
      prevBounds.endISO,
      prevBounds.startISO,
      rangeBounds.endISO,
      rangeBounds.startISO,
      todayExercises,
      todayISO,
      weightUnit,
      workoutMinutesByDate,
    ]
  );

  const displayedExercises = useMemo(() => {
    if (selectedDateISO === todayISO) {
      if (todayExercises.length > 0) {
        return todayExercises.filter((e) => e.muscleGroup !== 'Outdoor Cardio');
      }
    }
    const completed = completedWorkoutsByDate[selectedDateISO];
    if (completed && completed.muscleSummaries.length > 0) {
      return completed.muscleSummaries.map((ms, idx) => ({
        id: `completed-${selectedDateISO}-${idx}`,
        name: ms.exerciseNames || ms.muscle,
        muscleGroup: ms.muscle,
        setsReps: `${ms.completedCount}/${ms.totalCount} exercises`,
        volumeText: `${completed.durationMinutes} min`,
        isPr: false,
      }));
    }
    return [];
  }, [completedWorkoutsByDate, selectedDateISO, todayExercises, todayISO]);

  const selectedDayOutdoorCount = useMemo(
    () => outdoorSessions.filter((s) => s.dateISO === selectedDateISO).length,
    [outdoorSessions, selectedDateISO]
  );

  // Muscle recovery status dynamically reflects logged exercises on selected date
  const muscleRecovery = useMemo(() => {
    const trainedGroups = new Set(displayedExercises.map((e) => e.muscleGroup.toLowerCase()));
    return [
      { muscle: 'Back', ready: !trainedGroups.has('back') },
      { muscle: 'Legs', ready: !trainedGroups.has('legs') },
      { muscle: 'Chest', ready: !trainedGroups.has('chest') },
      { muscle: 'Shoulders', ready: !trainedGroups.has('shoulders') },
    ];
  }, [displayedExercises]);

  const sectionHeading =
    activityTab === 'volume'
      ? 'All-time records'
      : timeframe === 'day'
        ? formatDatedSectionTitle(
            selectedDateISO,
            activityTab === 'outdoor'
              ? 'Outdoor'
              : activityTab === 'exercises'
                ? 'Strength'
                : 'Activity',
            todayDate
          )
        : timeframe === 'week'
          ? rangeBounds.shortLabel
          : rangeBounds.label;

  const formatTrendMetricValue = (val: number): string => {
    if (val <= 0) return '—';
    if (effectiveOutdoorMetric === 'distance') {
      return `${val.toFixed(2)} ${isImperial ? 'mi' : 'km'}`;
    }
    if (effectiveOutdoorMetric === 'duration') {
      return `${Math.round(val)} min`;
    }
    if (effectiveOutdoorMetric === 'steps') {
      return `${Math.round(val).toLocaleString()} steps`;
    }
    if (effectiveOutdoorMetric === 'speed') {
      return `${val.toFixed(1)} ${isImperial ? 'mph' : 'km/h'}`;
    }
    // pace
    const mins = Math.floor(val);
    let secs = Math.round((val - mins) * 60);
    const adjMins = secs === 60 ? mins + 1 : mins;
    if (secs === 60) secs = 0;
    return `${adjMins}:${String(secs).padStart(2, '0')} ${isImperial ? 'min/mi' : 'min/km'}`;
  };

  const handleTrackCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = customExName.trim();
    if (!n) return;
    const b = customExBest.trim() || 'New tracked lift';
    addTrackedExercise(n, b, 'Tracked');
    setCustomExName('');
    setCustomExBest('');
    setTrackModalOpen(false);
  };

  const handleLogWorkoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = logName.trim();
    if (!n) return;
    const mins = Math.max(5, parseInt(logMinutes, 10) || 20);
    const kcal = Math.max(20, parseInt(logBurn, 10) || 160);
    const parsedSets = parseInt(logSets, 10);
    const parsedReps = parseInt(logReps, 10);
    const parsedWeight = parseFloat(logWeight);

    let formattedSetsReps = logSetsReps.trim();
    if (!formattedSetsReps) {
      if (Number.isFinite(parsedSets) && parsedSets > 0 && Number.isFinite(parsedReps) && parsedReps > 0) {
        formattedSetsReps =
          Number.isFinite(parsedWeight) && parsedWeight > 0
            ? `${parsedSets} × ${parsedReps} @ ${parsedWeight} ${weightUnit}`
            : `${parsedSets} sets × ${parsedReps}`;
      } else {
        formattedSetsReps = '3 sets × 10';
      }
    }

    logWorkoutSession({
      name: n,
      muscleGroup: logMuscle,
      setsReps: formattedSetsReps,
      minutes: mins,
      caloriesBurned: kcal,
      dateISO: selectedDateISO,
    });
    setLogName('');
    setLogWeight('');
    setLogSets('3');
    setLogReps('10');
    setLogSetsReps('');
    setLogModalOpen(false);
  };

  const activeHistorySessions = useMemo(() => {
    if (!historyTarget) return [];
    return exerciseHistoryMap.get(historyTarget.name.trim().toLowerCase()) ?? [];
  }, [exerciseHistoryMap, historyTarget]);

  if (selectedOutdoorSession) {
    return (
      <>
        <OutdoorSummaryPage
          session={selectedOutdoorSession}
          isImperial={isImperial}
          onClose={() => setSelectedOutdoorSession(null)}
          onBackHome={() => {
            setSelectedOutdoorSession(null);
            navigateTo('today');
          }}
          onShare={(session) => setShareOutdoorSession(session)}
          onOpenTimeline={() => {
            setSelectedOutdoorSession(null);
            navigateTo('outdoor-history');
          }}
          onDelete={(session) => {
            deleteOutdoorSession(session.id);
            setSelectedOutdoorSession(null);
            showToast('Activity deleted');
          }}
        />
        {shareOutdoorSession && (
          <ShareOutdoorModal
            session={shareOutdoorSession}
            isImperial={isImperial}
            onClose={() => setShareOutdoorSession(null)}
          />
        )}
      </>
    );
  }

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
      <TrackerHeader
        title="Activity"
        currentPage="activity"
        onBack={() => navigateTo(activityReturnPage)}
        backLabel={
          activityReturnPage === 'workout'
            ? 'Back to Workout'
            : activityReturnPage === 'progress'
            ? 'Back to Progress'
            : 'Back to Today'
        }
        rightSlot={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => navigateTo('workout')}
              aria-label="Go to workout"
              className="w-11 h-11 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary active:scale-95 transition-all duration-100"
            >
              <Plus className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setCalendarOpen(true)}
              aria-label="Pick a day"
              className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100"
            >
              <Calendar className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          </div>
        }
      />

      <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:pb-10 flex flex-col gap-4 max-w-md lg:max-w-4xl w-full mx-auto">
        {/* Timeframe-Aware Top Strip (Days / Weeks / Months) — hidden on all-time Best & PRs */}
        {activityTab !== 'volume' && timeframe === 'day' && (
          <section
            aria-label="Day selector"
            className="flex pt-1 lg:bg-surface lg:px-5 lg:py-3 lg:rounded-2xl lg:border lg:border-outline-variant"
          >
            <WeekStreakStrip />
          </section>
        )}

        {activityTab !== 'volume' && timeframe === 'week' && (
          <section
            aria-label="Week selector"
            className="grid grid-cols-4 gap-2 pt-1 lg:bg-surface lg:px-5 lg:py-3 lg:rounded-2xl lg:border lg:border-outline-variant"
          >
            {weekSlots.map((wk, idx) => {
              const isSelected = idx === selectedWeekIdx;
              return (
                <button
                  key={wk.id}
                  type="button"
                  onClick={() => setSelectedWeekIdx(idx)}
                  aria-pressed={isSelected}
                  className="flex flex-col items-center gap-1 active:scale-95 transition-transform duration-100"
                >
                  <span
                    className={`font-label text-[11px] ${
                      isSelected ? 'text-on-surface font-semibold' : 'text-on-surface-variant font-medium'
                    }`}
                  >
                    {wk.sub}
                  </span>
                  <span
                    className={`w-full min-h-[44px] px-2 rounded-full flex items-center justify-center font-label text-xs font-semibold whitespace-nowrap transition-colors ${
                      isSelected
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface hover:border-outline'
                    }`}
                  >
                    {wk.short}
                  </span>
                </button>
              );
            })}
          </section>
        )}

        {activityTab !== 'volume' && timeframe === 'month' && (
          <section
            aria-label="Month selector"
            className="grid grid-cols-6 gap-1.5 pt-1 lg:bg-surface lg:px-5 lg:py-3 lg:rounded-2xl lg:border lg:border-outline-variant"
          >
            {monthSlots.map((mo, idx) => {
              const isSelected = idx === selectedMonthIdx;
              return (
                <button
                  key={mo.id}
                  type="button"
                  onClick={() => setSelectedMonthIdx(idx)}
                  aria-pressed={isSelected}
                  className="flex flex-col items-center gap-1 active:scale-95 transition-transform duration-100"
                >
                  <span
                    className={`font-label text-[10px] ${
                      isSelected ? 'text-on-surface font-semibold' : 'text-on-surface-variant font-medium'
                    }`}
                  >
                    {mo.sub}
                  </span>
                  <span
                    className={`w-full min-h-[44px] rounded-full flex items-center justify-center font-label text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface hover:border-outline'
                    }`}
                  >
                    {mo.short}
                  </span>
                </button>
              );
            })}
          </section>
        )}

        {/* Activity Category Pills */}
        <nav aria-label="Activity filter" className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
          {ACTIVITY_TABS.map((tab) => {
            const isActive = activityTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActivityTab(tab.id)}
                className={`px-4 min-h-[44px] py-2 rounded-full font-label text-xs font-semibold shrink-0 inline-flex items-center active:scale-95 transition-all duration-100 ${
                  isActive
                    ? 'bg-primary text-on-primary'
                    : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Section Heading + Day / Week / Month Switcher (hidden on all-time Best & PRs) */}
        <div className="flex items-center justify-between gap-2 flex-nowrap">
          <h2 className="font-title text-base sm:text-lg font-semibold text-on-surface truncate min-w-0">
            {sectionHeading}
          </h2>
          {activityTab === 'volume' ? (
            <span className="font-label text-xs text-on-surface-variant shrink-0">
              Strength &amp; outdoor
            </span>
          ) : (
            <div role="group" aria-label="Timeframe" className="flex items-center gap-1 shrink-0 whitespace-nowrap">
              {RANGE_OPTIONS.map((opt) => {
                const isActive = timeframe === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTimeframe(opt.id)}
                    className={`px-2.5 sm:px-3 min-h-[44px] py-1.5 rounded-full font-label text-xs font-semibold whitespace-nowrap inline-flex items-center active:scale-95 transition-all duration-100 ${
                      isActive
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* BEST & PRs PANEL (All-time records) */}
        {activityTab === 'volume' && (
          <section className="flex flex-col gap-4">
            {/* Strength Personal Records */}
            <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-title text-[15px] font-semibold text-on-surface">
                    Strength personal records
                  </h3>
                  <p className="font-label text-xs text-on-surface-variant">
                    Tap any lift to view progression history
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTrackModalOpen(true)}
                  className="inline-flex items-center gap-1 px-3.5 min-h-[44px] py-1.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all duration-100 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 pt-1">
                {trackedExercises.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() =>
                      setHistoryTarget({
                        name: ex.name,
                        referenceBestText: `${ex.bestText} (${ex.rmText})`,
                      })
                    }
                    className="rounded-2xl bg-surface-container-low p-3 flex items-center gap-3 border border-outline-variant/60 text-left hover:border-outline transition-colors"
                  >
                    <span
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        ex.isTopPr
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface border border-outline-variant text-on-surface'
                      }`}
                    >
                      {ex.isTopPr ? (
                        <Trophy className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Dumbbell className="w-4 h-4" aria-hidden="true" />
                      )}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-title text-[15px] font-semibold text-on-surface truncate">
                        {ex.name}
                      </p>
                      <p className="font-label text-xs text-on-surface-variant truncate">
                        {ex.bestText}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                        {ex.rmText}
                      </span>
                      <ChevronRight className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                    </div>
                  </button>
                ))}
              </div>
            </article>

            {/* Activity-Specific Outdoor Personal Records */}
            <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-title text-[15px] font-semibold text-on-surface">
                    Outdoor personal records
                  </h3>
                  <p className="font-label text-xs text-on-surface-variant">
                    Activity-specific records from saved GPS sessions
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    outdoorPRGroups.length > 0
                      ? setActivityTab('outdoor')
                      : navigateTo('outdoor', { returnTo: 'activity' })
                  }
                  className="inline-flex items-center gap-1 px-3.5 min-h-[44px] py-1.5 rounded-full bg-surface-container-low text-on-surface font-label text-xs font-semibold hover:bg-surface-container active:scale-95 transition-all shrink-0"
                >
                  <span>{outdoorPRGroups.length > 0 ? 'View outdoor' : 'Start tracking'}</span>
                </button>
              </div>

              {outdoorPRGroups.length === 0 ? (
                <p className="font-body text-sm text-on-surface-variant">
                  Record a walk, jog, run, or ride to track distance, pace, speed, and step records here.
                </p>
              ) : (
                <div className="flex flex-col gap-4 pt-1">
                  {outdoorPRGroups.map((group) => (
                    <div key={group.category} className="flex flex-col gap-2">
                      <span className="font-label text-xs font-semibold text-on-surface-variant">
                        {group.category}
                      </span>
                      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                        {group.items.map((rec) => (
                          <button
                            key={rec.id}
                            type="button"
                            onClick={() => setSelectedOutdoorSession(rec.session)}
                            className="rounded-2xl bg-surface-container-low p-3 flex items-center gap-3 border border-outline-variant/60 text-left hover:border-outline transition-colors"
                          >
                            <span className="w-9 h-9 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface shrink-0">
                              <OutdoorActivityIcon
                                type={rec.session.type}
                                className="w-[18px] h-[18px]"
                                strokeWidth={2.1}
                              />
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="font-title text-sm font-semibold text-on-surface truncate">
                                {rec.title}
                              </p>
                              <p className="font-label text-[11px] text-on-surface-variant truncate">
                                {rec.subtitle}
                              </p>
                            </div>
                            <span className="font-mono text-xs font-semibold text-on-surface tabular-nums shrink-0">
                              {rec.valueText}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </article>

            {/* Muscle Recovery */}
            <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="font-title text-[15px] font-semibold text-on-surface">
                  Muscle recovery
                </h3>
                <span className="font-label text-xs text-on-surface-variant">
                  Based on {selectedDateISO === todayISO ? 'today' : 'selected day'}
                </span>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                {muscleRecovery.map((item) => (
                  <div
                    key={item.muscle}
                    className="rounded-2xl bg-surface-container-low px-3.5 py-2.5 flex items-center justify-between border border-outline-variant/50"
                  >
                    <span className="font-label text-xs font-semibold text-on-surface">
                      {item.muscle}
                    </span>
                    <span
                      className={`font-label text-[11px] font-semibold ${
                        item.ready ? 'text-brand-green' : 'text-on-surface-variant'
                      }`}
                    >
                      {item.ready ? 'Ready' : 'Recovering'}
                    </span>
                  </div>
                ))}
              </div>
            </article>
          </section>
        )}

        {/* WORKOUT TIME PANEL */}
        {activityTab === 'time' && (
          <section className="flex flex-col gap-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-label text-xs font-medium text-on-surface-variant">
                      {timeframe === 'day'
                        ? 'Active time'
                        : timeframe === 'week'
                          ? 'Total active time · Week'
                          : `Total active time · ${rangeBounds.label}`}
                    </span>
                    <div className="flex items-baseline gap-1.5 mt-1">
                      <span className="font-display text-[32px] font-bold text-on-surface tabular-nums leading-none">
                        {timeframe === 'day' ? displayMins : rangeTotals.totalMins}
                      </span>
                      <span className="font-title text-[15px] font-semibold text-on-surface-variant tabular-nums">
                        {timeframe === 'day' ? `/ ${displayMinsGoal} min` : 'min total'}
                      </span>
                    </div>
                  </div>
                  <span className="w-10 h-10 rounded-full bg-brand-lime/25 text-on-surface flex items-center justify-center shrink-0">
                    <Timer className="w-5 h-5" aria-hidden="true" />
                  </span>
                </div>

                {timeframe === 'day' && (
                  <div className="w-full h-2.5 rounded-full bg-surface-container-low overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand-lime transition-all duration-300"
                      style={{ width: `${minsPct}%` }}
                    />
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-outline-variant">
                  <div className="flex flex-col">
                    <span className="font-label text-[11px] text-on-surface-variant">Gym</span>
                    <span className="font-mono text-[15px] font-semibold text-on-surface tabular-nums">
                      {timeframe === 'day' ? gymDurationSplit : rangeTotals.totalGymMins} min
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-label text-[11px] text-on-surface-variant">Outdoor</span>
                    <span className="font-mono text-[15px] font-semibold text-on-surface tabular-nums">
                      {timeframe === 'day' ? outdoorDurationSplit : rangeTotals.totalOutMins} min
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-label text-[11px] text-on-surface-variant">
                      Daily avg
                    </span>
                    <span className="font-mono text-[15px] font-semibold text-on-surface tabular-nums">
                      {displayMins} min
                    </span>
                  </div>
                </div>
              </article>

              {/* Timeframe-Accurate Active Duration Trend */}
              <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col justify-between gap-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-title text-[15px] font-semibold text-on-surface">
                    {timeframe === 'month' ? `Trend · ${rangeBounds.label}` : `Daily trend · ${rangeBounds.label}`}
                  </h3>
                  <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                    {timeCaloriesSeries.reduce((s, b) => s + b.totalMinutes, 0)} min
                  </span>
                </div>
                <SimpleTrendChart
                  mode="bar"
                  accentColor="#C2E846"
                  activeDateISO={timeframe === 'day' ? selectedDateISO : undefined}
                  ariaLabel="Active workout time trend"
                  points={timeCaloriesSeries.map((b) => ({
                    label: b.label,
                    dateISO: b.dateISO,
                    value: b.totalMinutes,
                    secondaryLabel: `${b.gymMinutes}m gym · ${b.outdoorMinutes}m outdoor`,
                  }))}
                  formatValue={(v) => `${Math.round(v)} min`}
                  onSelectPoint={(pt) => {
                    if (timeframe !== 'month' && pt.dateISO) {
                      setSelectedDateISO(pt.dateISO);
                    }
                  }}
                />
              </article>
            </div>

            {/* Planned Workout Consistency */}
            <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex items-center justify-between gap-3">
              <div>
                <p className="font-title text-[15px] font-semibold text-on-surface">
                  Planned workout consistency
                </p>
                <p className="font-label text-xs text-on-surface-variant tabular-nums">
                  {weeklyConsistency.completedCount} of {weeklyConsistency.plannedCount} planned days completed
                  {weeklyConsistency.restCount > 0 ? ` · ${weeklyConsistency.restCount} rest days` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivityTab('exercises')}
                className="px-4 min-h-[44px] py-2 rounded-full bg-surface-container-low text-on-surface font-label text-xs font-semibold hover:bg-surface-container transition-colors shrink-0"
              >
                View plan
              </button>
            </article>
          </section>
        )}

        {/* CALORIES BURNED PANEL (clearly labeled as estimates) */}
        {activityTab === 'calories' && (
          <section className="flex flex-col gap-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-label text-xs font-medium text-on-surface-variant">
                      {timeframe === 'day'
                        ? 'Est. active calories'
                        : `Est. total active calories · ${rangeBounds.label}`}
                    </span>
                    <div className="flex items-baseline gap-1.5 mt-1">
                      <span className="font-display text-[32px] font-bold text-on-surface tabular-nums leading-none">
                        {(timeframe === 'day' ? displayBurn : rangeTotals.totalBurn).toLocaleString()}
                      </span>
                      <span className="font-title text-[15px] font-semibold text-on-surface-variant tabular-nums">
                        {timeframe === 'day' ? `/ ${displayBurnGoal} kcal` : 'kcal est.'}
                      </span>
                    </div>
                  </div>
                  <span className="w-10 h-10 rounded-full bg-macro-calories/25 text-macro-carbs-text flex items-center justify-center shrink-0">
                    <Flame className="w-5 h-5 fill-macro-calories text-macro-carbs-text" aria-hidden="true" />
                  </span>
                </div>

                {timeframe === 'day' && (
                  <div className="w-full h-2.5 rounded-full bg-surface-container-low overflow-hidden">
                    <div
                      className="h-full rounded-full bg-macro-calories transition-all duration-300"
                      style={{ width: `${burnPct}%` }}
                    />
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-outline-variant">
                  <div className="flex flex-col">
                    <span className="font-label text-[11px] text-on-surface-variant">Est. gym</span>
                    <span className="font-mono text-[15px] font-semibold text-on-surface tabular-nums">
                      {(timeframe === 'day' ? gymBurnSplit : rangeTotals.totalGymBurn).toLocaleString()} kcal
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-label text-[11px] text-on-surface-variant">Est. outdoor</span>
                    <span className="font-mono text-[15px] font-semibold text-on-surface tabular-nums">
                      {(timeframe === 'day' ? outdoorBurnSplit : rangeTotals.totalOutBurn).toLocaleString()} kcal
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-label text-[11px] text-on-surface-variant">Daily avg</span>
                    <span className="font-mono text-[15px] font-semibold text-on-surface tabular-nums">
                      {displayBurn} kcal
                    </span>
                  </div>
                </div>
              </article>

              {/* Timeframe-Accurate Estimated Burn Trend */}
              <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col justify-between gap-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-title text-[15px] font-semibold text-on-surface">
                    {timeframe === 'month' ? `Est. burn · ${rangeBounds.label}` : `Daily est. burn · ${rangeBounds.label}`}
                  </h3>
                  <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                    {timeCaloriesSeries.reduce((s, b) => s + b.totalCalories, 0).toLocaleString()} kcal
                  </span>
                </div>
                <SimpleTrendChart
                  mode="bar"
                  accentColor="#FC7059"
                  activeDateISO={timeframe === 'day' ? selectedDateISO : undefined}
                  ariaLabel="Estimated active calories trend"
                  points={timeCaloriesSeries.map((b) => ({
                    label: b.label,
                    dateISO: b.dateISO,
                    value: b.totalCalories,
                    secondaryLabel: `${b.gymCalories} gym · ${b.outdoorCalories} outdoor`,
                  }))}
                  formatValue={(v) => `${Math.round(v).toLocaleString()} kcal`}
                  onSelectPoint={(pt) => {
                    if (timeframe !== 'month' && pt.dateISO) {
                      setSelectedDateISO(pt.dateISO);
                    }
                  }}
                />
              </article>
            </div>
            <p className="font-body text-xs text-on-surface-variant px-1">
              Calorie values are estimates derived from logged workout duration, activity type, and body weight.
            </p>
          </section>
        )}

        {/* EXERCISES PANEL — Strength Progress Dashboard */}
        {activityTab === 'exercises' && (
          <ExercisesPerformancePanel
            timeframe={timeframe}
            rangeBounds={rangeBounds}
            selectedDateISO={selectedDateISO}
            todayISO={todayISO}
            goals={goals}
            units={userProfile.units}
            workoutPlan={workoutPlan}
            completedWorkout={completedWorkoutsByDate[selectedDateISO]}
            completedWorkoutsByDate={completedWorkoutsByDate}
            exercises={displayedExercises}
            exerciseHistoryMap={exerciseHistoryMap}
            focusComparisons={focusComparisons}
            consistency={weeklyConsistency}
            periodSummary={strengthPeriodSummary}
            gymDurationMins={gymDurationSplit}
            gymBurnKcal={gymBurnSplit}
            latestWeightKg={latestWeight}
            nutritionProtein={nutritionTotals.protein}
            nutritionCarbs={nutritionTotals.carbs}
            activeWaterDay={activeWaterDay}
            selectedDayOutdoorCount={selectedDayOutdoorCount}
            onLogExercise={() => setLogModalOpen(true)}
            onStartWorkout={() => navigateTo('workout')}
            onViewOutdoor={() => setActivityTab('outdoor')}
            onSelectDate={setSelectedDateISO}
            onOpenExerciseHistory={(name, muscleGroup) =>
              setHistoryTarget({ name, muscleGroup })
            }
          />
        )}

        {/* OUTDOOR ACTIVITIES PANEL (separate from gym workouts) */}
        {activityTab === 'outdoor' && (
          <section className="flex flex-col gap-4">
            {/* Sport filter buttons */}
            <div
              role="group"
              aria-label="Filter outdoor sport"
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
            >
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'walking', label: 'Walk' },
                  { id: 'jogging', label: 'Jog' },
                  { id: 'running', label: 'Run' },
                  { id: 'cycling', label: 'Ride' },
                ] as const
              ).map(({ id, label }) => {
                const active = outdoorFilter === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setOutdoorFilter(id)}
                    className={`min-h-[44px] px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {id !== 'all' && (
                      <OutdoorActivityIcon type={id} className="w-3.5 h-3.5" strokeWidth={2.2} />
                    )}
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Section A: Outdoor Summary + Section B: Performance Trends */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col justify-between gap-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-label text-xs font-medium text-on-surface-variant">
                      {outdoorFilter === 'all'
                        ? 'Outdoor distance'
                        : `${ACTIVITY_PROFILES[outdoorFilter].label} distance`}
                      {' · '}
                      {rangeBounds.shortLabel}
                    </span>
                    <div className="flex items-baseline gap-2 mt-1">
                      <span className="font-display text-[32px] font-bold text-on-surface tabular-nums leading-none">
                        {formatDistanceWithUnit(outdoorTotalsForRange.distanceKm, isImperial)}
                      </span>
                      {outdoorTotalsForRange.prevDistanceKm > 0 &&
                        outdoorTotalsForRange.distanceKm > 0 && (
                          <span className="font-label text-xs text-on-surface-variant tabular-nums">
                            vs {formatDistanceWithUnit(outdoorTotalsForRange.prevDistanceKm, isImperial)}
                          </span>
                        )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigateTo('outdoor', { returnTo: 'activity' })}
                    className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all shrink-0"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Track</span>
                  </button>
                </div>

                {/* Metric-correct summary row (Pace for run/jog, Speed for walk/ride) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-outline-variant">
                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-[11px] text-on-surface-variant">Duration</span>
                    <span className="font-mono text-sm font-bold text-on-surface tabular-nums truncate">
                      {formatOutdoorDurationCompact(outdoorTotalsForRange.seconds)}
                    </span>
                  </div>

                  {outdoorTotalsForRange.isPacePrimary ? (
                    <div className="flex flex-col min-w-0">
                      <span className="font-label text-[11px] text-on-surface-variant">Avg pace</span>
                      <span className="font-mono text-sm font-bold text-on-surface tabular-nums truncate">
                        {formatPace(outdoorTotalsForRange.avgPaceSpeedKmh, isImperial)}
                      </span>
                    </div>
                  ) : outdoorTotalsForRange.isSpeedPrimary ? (
                    <div className="flex flex-col min-w-0">
                      <span className="font-label text-[11px] text-on-surface-variant">Avg speed</span>
                      <span className="font-mono text-sm font-bold text-on-surface tabular-nums truncate">
                        {outdoorTotalsForRange.avgSpeedKmh > 0
                          ? formatSpeedWithUnit(outdoorTotalsForRange.avgSpeedKmh, isImperial)
                          : '—'}
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col min-w-0">
                      <span className="font-label text-[11px] text-on-surface-variant">Sessions</span>
                      <span className="font-mono text-sm font-bold text-on-surface tabular-nums truncate">
                        {outdoorTotalsForRange.filtered.length}
                      </span>
                    </div>
                  )}

                  {outdoorFilter === 'cycling' || outdoorTotalsForRange.hasOnlyCycling ? (
                    <div className="flex flex-col min-w-0">
                      <span className="font-label text-[11px] text-on-surface-variant">Sessions</span>
                      <span className="font-mono text-sm font-bold text-on-surface tabular-nums truncate">
                        {outdoorTotalsForRange.filtered.length}
                      </span>
                    </div>
                  ) : (
                    <div className="flex flex-col min-w-0">
                      <span className="font-label text-[11px] text-on-surface-variant">Est. steps</span>
                      <span className="font-mono text-sm font-bold text-on-surface tabular-nums truncate">
                        {outdoorTotalsForRange.steps.toLocaleString()}
                      </span>
                    </div>
                  )}

                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-[11px] text-on-surface-variant">Est. calories</span>
                    <span className="font-mono text-sm font-bold text-on-surface tabular-nums truncate">
                      {outdoorTotalsForRange.calories} kcal
                    </span>
                  </div>
                </div>
              </article>

              {/* Section B: Outdoor Performance Trends */}
              <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col justify-between gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-title text-[15px] font-semibold text-on-surface">
                    Performance trend
                  </h3>
                  <span className="font-label text-xs text-on-surface-variant">
                    {rangeBounds.shortLabel}
                  </span>
                </div>

                {/* Metric switcher (only metrics valid for active sport filter) */}
                <div
                  role="group"
                  aria-label="Outdoor trend metric"
                  className="flex items-center gap-1 overflow-x-auto no-scrollbar"
                >
                  {(
                    [
                      { id: 'distance', label: 'Distance', show: true },
                      { id: 'duration', label: 'Duration', show: true },
                      {
                        id: 'pace',
                        label: 'Pace',
                        show:
                          outdoorFilter === 'all' ||
                          outdoorFilter === 'running' ||
                          outdoorFilter === 'jogging',
                      },
                      {
                        id: 'speed',
                        label: 'Speed',
                        show:
                          outdoorFilter === 'all' ||
                          outdoorFilter === 'walking' ||
                          outdoorFilter === 'cycling',
                      },
                      { id: 'steps', label: 'Steps', show: outdoorFilter !== 'cycling' },
                    ] as const
                  )
                    .filter((m) => m.show)
                    .map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        aria-pressed={effectiveOutdoorMetric === m.id}
                        onClick={() => setOutdoorTrendMetric(m.id)}
                        className={`px-3 min-h-[44px] rounded-full font-label text-[11px] font-semibold shrink-0 transition-colors ${
                          effectiveOutdoorMetric === m.id
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                </div>

                <SimpleTrendChart
                  mode={
                    effectiveOutdoorMetric === 'pace' || effectiveOutdoorMetric === 'speed'
                      ? 'line'
                      : 'bar'
                  }
                  accentColor={
                    effectiveOutdoorMetric === 'pace'
                      ? '#FC7059'
                      : effectiveOutdoorMetric === 'speed'
                        ? '#121316'
                        : '#C2E846'
                  }
                  invertY={effectiveOutdoorMetric === 'pace'}
                  activeDateISO={timeframe === 'day' ? selectedDateISO : undefined}
                  ariaLabel={`Outdoor ${effectiveOutdoorMetric} trend`}
                  points={outdoorTrendSeries}
                  formatValue={formatTrendMetricValue}
                  emptyLabel={
                    effectiveOutdoorMetric === 'pace'
                      ? 'Record a jog or run to plot average pace.'
                      : effectiveOutdoorMetric === 'speed'
                        ? 'Record a walk or ride to plot average speed.'
                        : 'No outdoor sessions in this timeframe.'
                  }
                  onSelectPoint={(pt) => {
                    if (timeframe !== 'month' && pt.dateISO) {
                      setSelectedDateISO(pt.dateISO);
                    }
                  }}
                />
              </article>
            </div>

            {/* Breakdown by Outdoor Activity Type */}
            <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-title text-[15px] font-semibold text-on-surface">
                  By activity type
                </h3>
                <span className="font-label text-xs text-on-surface-variant">
                  Pace for runs · speed for walks &amp; rides
                </span>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                {outdoorTotalsForRange.byType.map((item) => {
                  const prof = ACTIVITY_PROFILES[item.type];
                  return (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() =>
                        setOutdoorFilter((prev) => (prev === item.type ? 'all' : item.type))
                      }
                      className={`rounded-2xl p-3 border text-left flex flex-col gap-1.5 transition-colors ${
                        outdoorFilter === item.type
                          ? 'bg-surface-container-low border-primary'
                          : 'bg-surface-container-low/60 border-outline-variant/60 hover:border-outline'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="inline-flex items-center gap-1.5 font-label text-xs font-semibold text-on-surface">
                          <OutdoorActivityIcon
                            type={item.type}
                            className="w-4 h-4"
                            strokeWidth={2.2}
                          />
                          <span>{prof.label}</span>
                        </span>
                        <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                          {item.count}
                        </span>
                      </div>
                      <span className="font-headline text-base font-bold text-on-surface tabular-nums">
                        {formatDistanceWithUnit(item.distanceKm, isImperial)}
                      </span>
                      <span className="font-label text-[11px] text-on-surface-variant tabular-nums">
                        {item.count === 0
                          ? 'No sessions'
                          : isPaceActivity(item.type)
                            ? `${formatPace(item.avgSpeedKmh, isImperial)} · ${item.calories} kcal`
                            : `${formatSpeedWithUnit(item.avgSpeedKmh, isImperial)} · ${item.calories} kcal`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </article>

            {/* Section D: Activity-Specific Outdoor PRs (only when supported by real sessions) */}
            {outdoorPRGroups.length > 0 && (
              <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-title text-[15px] font-semibold text-on-surface">
                    Outdoor records
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActivityTab('volume')}
                    className="min-h-[44px] px-2 -mr-2 inline-flex items-center font-label text-xs font-semibold text-on-surface-variant hover:text-on-surface"
                  >
                    All PRs
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {activitySpecificOutdoorPRs.slice(0, 6).map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() => setSelectedOutdoorSession(rec.session)}
                      className="rounded-2xl bg-surface-container-low p-3 flex items-center justify-between gap-2.5 border border-outline-variant/60 text-left hover:border-outline transition-colors"
                    >
                      <div className="min-w-0">
                        <span className="font-label text-[11px] text-on-surface-variant block">
                          {rec.category} · {rec.title}
                        </span>
                        <span className="font-mono text-sm font-bold text-on-surface tabular-nums">
                          {rec.valueText}
                        </span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              </article>
            )}

            {/* Section C: Recorded Outdoor Sessions */}
            {outdoorTotalsForRange.filtered.length === 0 ? (
              <article className="rounded-3xl bg-surface p-5 border border-dashed border-outline-variant flex items-center justify-between gap-3">
                <p className="font-body text-sm text-on-surface-variant">
                  No outdoor activities recorded for this timeframe yet.
                </p>
                <button
                  type="button"
                  onClick={() => navigateTo('outdoor', { returnTo: 'activity' })}
                  className="px-4 min-h-[44px] py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold shrink-0"
                >
                  Start activity
                </button>
              </article>
            ) : (
              <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-title text-[15px] font-semibold text-on-surface">
                    Sessions ({outdoorTotalsForRange.filtered.length})
                  </h3>
                  <button
                    type="button"
                    onClick={() => navigateTo('outdoor-history')}
                    className="min-h-[44px] px-2 -mr-2 inline-flex items-center gap-1 font-label text-xs font-semibold text-on-surface-variant hover:text-on-surface"
                  >
                    <span>Full timeline</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex flex-col divide-y divide-outline-variant">
                  {outdoorTotalsForRange.filtered.map((session) => {
                    const prof = ACTIVITY_PROFILES[session.type];
                    const steps = estimateStepsForSession(session, heightCm);
                    return (
                      <div
                        key={session.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedOutdoorSession(session)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedOutdoorSession(session);
                          }
                        }}
                        className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3 cursor-pointer hover:bg-surface-container-low/50 rounded-xl px-1.5 -mx-1.5 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-10 h-10 rounded-full bg-[#FCEEE7] flex items-center justify-center text-on-surface shrink-0">
                            <OutdoorActivityIcon
                              type={session.type}
                              className="w-5 h-5"
                              strokeWidth={2.1}
                            />
                          </span>
                          <div className="flex flex-col min-w-0">
                            <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                              {prof.label} · {formatDistanceWithUnit(session.distanceKm, isImperial)}
                            </span>
                            <span className="font-label text-xs text-on-surface-variant truncate tabular-nums">
                              {isPaceActivity(session.type)
                                ? `${formatPace(session.avgSpeedKmh, isImperial)} · ${formatOutdoorDurationCompact(session.durationSeconds)} · ${steps.toLocaleString()} steps`
                                : session.type === 'cycling'
                                  ? `${formatSpeedWithUnit(session.avgSpeedKmh, isImperial)} · ${formatOutdoorDurationCompact(session.durationSeconds)} · ${session.caloriesBurned} kcal`
                                  : `${formatSpeedWithUnit(session.avgSpeedKmh, isImperial)} · ${steps.toLocaleString()} steps · ${session.caloriesBurned} kcal`}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          aria-label={`Share ${prof.label}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setShareOutdoorSession(session);
                          }}
                          className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface-variant hover:text-on-surface shrink-0"
                        >
                          <Share2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </article>
            )}
          </section>
        )}
      </main>

      {/* Pick a Day Modal */}
      {calendarOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="activity-pick-day-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-0 sm:p-4"
          onClick={() => setCalendarOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface p-6 pb-[max(2rem,env(safe-area-inset-bottom))] flex flex-col gap-4 border border-outline-variant shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 id="activity-pick-day-title" className="font-headline text-xl font-bold text-on-surface">
                Pick a day
              </h2>
              <button
                type="button"
                onClick={() => setCalendarOpen(false)}
                aria-label="Close calendar"
                className="w-11 h-11 rounded-full bg-surface-container-low text-on-surface flex items-center justify-center"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <p className="font-label text-xs font-semibold text-on-surface-variant">
              {todayDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} · Workout time
            </p>

            <div className="grid grid-cols-7 gap-1 text-center">
              {days.map((d) => (
                <span key={d.dateISO} className="font-label text-[11px] text-on-surface-variant">
                  {d.weekdayShort}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {days.map((d) => {
                const m = workoutMinutesByDate[d.dateISO] ?? 0;
                const isSelected = d.dateISO === selectedDateISO;
                const isFuture = d.dateISO > todayISO;
                return (
                  <button
                    key={d.dateISO}
                    type="button"
                    disabled={isFuture}
                    onClick={() => {
                      if (isFuture) return;
                      setSelectedDateISO(d.dateISO);
                      setCalendarOpen(false);
                    }}
                    className={`h-12 rounded-xl flex flex-col items-center justify-center transition-colors ${
                      isSelected
                        ? 'bg-primary text-on-primary'
                        : isFuture
                        ? 'border border-outline-variant/50 bg-surface text-on-surface-variant/40 cursor-default'
                        : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    <span className="font-mono text-xs font-semibold tabular-nums">{d.dayNum}</span>
                    <span className={`font-label text-[10px] ${isSelected ? 'opacity-80' : isFuture ? 'text-on-surface-variant/40' : 'text-on-surface-variant'}`}>
                      {isFuture ? '—' : m > 0 ? `${m}m` : 'Rest'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Track an Exercise Modal */}
      {trackModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="track-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4"
          onClick={() => setTrackModalOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4 border border-outline-variant shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 id="track-modal-title" className="font-headline text-xl font-bold text-on-surface">
                Track an exercise
              </h2>
              <button
                type="button"
                onClick={() => setTrackModalOpen(false)}
                aria-label="Close"
                className="w-11 h-11 rounded-full border border-outline-variant flex items-center justify-center text-on-surface"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-label text-xs font-semibold text-on-surface-variant">Quick lifts</span>
              <div className="grid grid-cols-2 gap-2">
                {quickTrackLifts.map((liftName) => (
                  <button
                    key={liftName}
                    type="button"
                    onClick={() => setCustomExName(liftName)}
                    className={`min-w-0 min-h-[44px] rounded-2xl border px-3.5 py-3 text-left transition-colors ${
                      customExName === liftName
                        ? 'border-primary bg-primary text-on-primary'
                        : 'border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    <p className="font-title text-sm font-semibold truncate">{liftName}</p>
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleTrackCustomSubmit} className="flex flex-col gap-3 pt-2 border-t border-outline-variant">
              <span className="font-label text-xs font-semibold text-on-surface-variant">Custom exercise</span>
              <input
                type="text"
                placeholder="Exercise name (e.g. Bulgarian split squat)"
                value={customExName}
                onChange={(e) => setCustomExName(e.target.value)}
                required
                className="w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-base sm:text-sm text-on-surface focus:outline-none focus:border-primary"
              />
              <input
                type="text"
                placeholder={
                  userProfile.units === 'imperial'
                    ? 'Current best (e.g. 55 lb × 10 reps)'
                    : 'Current best (e.g. 24 kg × 10 reps)'
                }
                value={customExBest}
                onChange={(e) => setCustomExBest(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-base sm:text-sm text-on-surface focus:outline-none focus:border-primary"
              />
              <button
                type="submit"
                className="w-full min-h-[48px] py-3 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.98] transition-all"
              >
                Add to Best & PRs
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Log Workout Session Modal */}
      {logModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="log-workout-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4"
          onClick={() => setLogModalOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4 border border-outline-variant shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 id="log-workout-title" className="font-headline text-xl font-bold text-on-surface">
                Log exercise session
              </h2>
              <button
                type="button"
                onClick={() => setLogModalOpen(false)}
                aria-label="Close"
                className="w-11 h-11 rounded-full border border-outline-variant flex items-center justify-center text-on-surface"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleLogWorkoutSubmit} className="flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className="font-label text-xs font-semibold text-on-surface-variant">Exercise / session</span>
                <input
                  type="text"
                  placeholder="e.g. Lat pulldown or Tempo run"
                  value={logName}
                  onChange={(e) => setLogName(e.target.value)}
                  required
                  className="w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-base sm:text-sm text-on-surface focus:outline-none focus:border-primary"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 min-w-0">
                  <span className="font-label text-xs font-semibold text-on-surface-variant">Muscle group</span>
                  <div className="relative">
                    <select
                      value={logMuscle}
                      onChange={(e) => setLogMuscle(e.target.value)}
                      className="appearance-none w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-3 pr-9 py-2.5 text-base sm:text-sm text-on-surface focus:outline-none focus:border-primary cursor-pointer"
                    >
                      <option value="Chest">Chest</option>
                      <option value="Back">Back</option>
                      <option value="Shoulders">Shoulders</option>
                      <option value="Legs">Legs</option>
                      <option value="Triceps">Triceps</option>
                      <option value="Cardio">Cardio</option>
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                </label>

                <label className="flex flex-col gap-1 min-w-0">
                  <span className="font-label text-xs font-semibold text-on-surface-variant">Sets & load</span>
                  <input
                    type="text"
                    placeholder="e.g. 3 sets × 10"
                    value={logSetsReps}
                    onChange={(e) => setLogSetsReps(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2.5 text-base sm:text-sm text-on-surface focus:outline-none focus:border-primary"
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="flex flex-col gap-1 min-w-0">
                  <span className="font-label text-xs font-semibold text-on-surface-variant">Sets</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={30}
                    value={logSets}
                    onChange={(e) => setLogSets(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2.5 font-mono text-base sm:text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
                  />
                </label>

                <label className="flex flex-col gap-1 min-w-0">
                  <span className="font-label text-xs font-semibold text-on-surface-variant">Reps</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={200}
                    value={logReps}
                    onChange={(e) => setLogReps(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2.5 font-mono text-base sm:text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
                  />
                </label>

                <label className="flex flex-col gap-1 min-w-0">
                  <span className="font-label text-xs font-semibold text-on-surface-variant">
                    Weight ({weightUnit})
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min={0}
                    max={1000}
                    placeholder="Optional"
                    value={logWeight}
                    onChange={(e) => setLogWeight(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2.5 font-mono text-base sm:text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 min-w-0">
                  <span className="font-label text-xs font-semibold text-on-surface-variant">Duration (min)</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={5}
                    max={240}
                    value={logMinutes}
                    onChange={(e) => setLogMinutes(e.target.value)}
                    required
                    className="w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5 font-mono text-base sm:text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
                  />
                </label>

                <label className="flex flex-col gap-1 min-w-0">
                  <span className="font-label text-xs font-semibold text-on-surface-variant">Est. calories</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={10}
                    max={2000}
                    value={logBurn}
                    onChange={(e) => setLogBurn(e.target.value)}
                    required
                    className="w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5 font-mono text-base sm:text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
                  />
                </label>
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] py-3 mt-1 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.98] transition-all"
              >
                Save workout
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Exercise Performance History Drill-down Modal */}
      {historyTarget && (
        <ExerciseHistoryModal
          exerciseName={historyTarget.name}
          muscleGroup={historyTarget.muscleGroup}
          referenceBestText={historyTarget.referenceBestText}
          sessions={activeHistorySessions}
          unit={weightUnit}
          onClose={() => setHistoryTarget(null)}
          onLogExercise={() => {
            setLogName(historyTarget.name);
            if (historyTarget.muscleGroup) setLogMuscle(historyTarget.muscleGroup);
            setLogModalOpen(true);
          }}
        />
      )}
    </div>
  );
}
