import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronDown, Dumbbell, Flame, Plus, Timer, Trophy, X } from 'lucide-react';
import { TrackerHeader } from '../components/TrackerHeader';
import { WeekStreakStrip } from '../components/WeekStreakStrip';
import { addDays, formatDatedSectionTitle, getSundayOfWeek, toISODate, useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import type { ActivityTab, TimeframeRange } from '../types/calothrix';

const ACTIVITY_TABS: Array<{ id: ActivityTab; label: string }> = [
  { id: 'volume', label: 'Best & PRs' },
  { id: 'time', label: 'Workout time' },
  { id: 'calories', label: 'Calories' },
  { id: 'exercises', label: 'Exercises' },
];

const RANGE_OPTIONS: Array<{ id: TimeframeRange; label: string }> = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
];

const QUICK_TRACK_LIFTS = [
  'Barbell row',
  'Overhead press',
  'Romanian deadlift',
  'Weighted pull-up',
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
    completedWorkoutDays,
    activityReturnPage,
    navigateTo,
    userProfile,
  } = useCalothrix();

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [trackModalOpen, setTrackModalOpen] = useState(false);
  const [customExName, setCustomExName] = useState('');
  const [customExBest, setCustomExBest] = useState('');

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logName, setLogName] = useState('');
  const [logMuscle, setLogMuscle] = useState('Chest');
  const [logSetsReps, setLogSetsReps] = useState('');
  const [logMinutes, setLogMinutes] = useState('25');
  const [logBurn, setLogBurn] = useState('210');
  const [selectedWeekIdx, setSelectedWeekIdx] = useState(3);
  const [selectedMonthIdx, setSelectedMonthIdx] = useState(5);

  useAndroidBackHandler(Boolean(calendarOpen || trackModalOpen || logModalOpen), () => {
    setCalendarOpen(false);
    setTrackModalOpen(false);
    setLogModalOpen(false);
  });

  useEffect(() => {
    if (!calendarOpen && !trackModalOpen && !logModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCalendarOpen(false);
        setTrackModalOpen(false);
        setLogModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [calendarOpen, trackModalOpen, logModalOpen]);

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

  const activeDurationSplit = Math.round(displayMins * 0.75);
  const restDurationSplit = Math.max(0, displayMins - activeDurationSplit);
  const liftingBurnSplit = Math.round(displayBurn * 0.76);
  const warmupBurnSplit = Math.max(0, displayBurn - liftingBurnSplit);

  const displayedExercises = useMemo(() => {
    if (selectedDateISO === todayISO) {
      if (todayExercises.length > 0) return todayExercises;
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

  const prCount = displayedExercises.filter((e) => e.isPr).length;
  const totalSetsEst =
    selectedDateISO !== todayISO && completedWorkoutsByDate[selectedDateISO]
      ? completedWorkoutsByDate[selectedDateISO].setsCount
      : displayedExercises.length * 3 + (prCount > 0 ? 1 : 0);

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
    timeframe === 'day'
      ? formatDatedSectionTitle(selectedDateISO, 'workout', todayDate)
      : timeframe === 'week'
      ? 'Weekly avg'
      : 'Monthly avg';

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
    logWorkoutSession({
      name: n,
      muscleGroup: logMuscle,
      setsReps: logSetsReps.trim() || '3 sets × 10',
      minutes: mins,
      caloriesBurned: kcal,
      dateISO: selectedDateISO,
    });
    setLogName('');
    setLogModalOpen(false);
  };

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
              className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary active:scale-95 transition-all duration-100"
            >
              <Plus className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setCalendarOpen(true)}
              aria-label="Pick a day"
              className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100"
            >
              <Calendar className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          </div>
        }
      />

      <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:pb-10 flex flex-col gap-4 max-w-md lg:max-w-4xl w-full mx-auto">
        {/* Timeframe-Aware Top Strip (Days / Weeks / Months) */}
        {timeframe === 'day' && (
          <section
            aria-label="Day selector"
            className="flex pt-1 lg:bg-surface lg:px-5 lg:py-3 lg:rounded-2xl lg:border lg:border-outline-variant"
          >
            <WeekStreakStrip />
          </section>
        )}

        {timeframe === 'week' && (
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
                    className={`w-full h-9 px-2 rounded-full flex items-center justify-center font-label text-xs font-semibold whitespace-nowrap transition-colors ${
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

        {timeframe === 'month' && (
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
                    className={`w-full h-9 rounded-full flex items-center justify-center font-label text-xs font-semibold transition-colors ${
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
                className={`px-4 min-h-[38px] py-2 rounded-full font-label text-xs font-semibold shrink-0 inline-flex items-center active:scale-95 transition-all duration-100 ${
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

        {/* Section Heading + Day / Week / Month Switcher */}
        <div className="flex items-center justify-between gap-2 flex-nowrap">
          <h2 className="font-title text-base sm:text-lg font-semibold text-on-surface truncate min-w-0">
            {sectionHeading}
          </h2>
          <div role="group" aria-label="Timeframe" className="flex items-center gap-1 shrink-0 whitespace-nowrap">
            {RANGE_OPTIONS.map((opt) => {
              const isActive = timeframe === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTimeframe(opt.id)}
                  className={`px-2.5 sm:px-3 min-h-[38px] py-1.5 rounded-full font-label text-xs font-semibold whitespace-nowrap inline-flex items-center active:scale-95 transition-all duration-100 ${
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
        </div>

        {/* BEST & PRs PANEL */}
        {activityTab === 'volume' && (
          <section className="flex flex-col gap-4">
            <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-title text-[15px] font-semibold text-on-surface">Best performance</h3>
                  <p className="font-label text-xs text-on-surface-variant">Your top tracked exercises</p>
                </div>
                <button
                  type="button"
                  onClick={() => setTrackModalOpen(true)}
                  className="inline-flex items-center gap-1 px-3.5 min-h-[38px] py-1.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all duration-100 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 pt-1">
                {trackedExercises.map((ex) => (
                  <div
                    key={ex.id}
                    className="rounded-2xl bg-surface-container-low p-3 flex items-center gap-3 border border-outline-variant/60"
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
                      <p className="font-title text-[15px] font-semibold text-on-surface truncate">{ex.name}</p>
                      <p className="font-label text-xs text-on-surface-variant truncate">{ex.bestText}</p>
                    </div>
                    <span className="font-mono text-xs font-semibold text-on-surface tabular-nums shrink-0">
                      {ex.rmText}
                    </span>
                  </div>
                ))}
              </div>
            </article>

            {/* Muscle Recovery */}
            <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="font-title text-[15px] font-semibold text-on-surface">Muscle recovery</h3>
                <span className="font-label text-xs text-on-surface-variant">Readiness</span>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                {muscleRecovery.map((item) => (
                  <div
                    key={item.muscle}
                    className="rounded-2xl bg-surface-container-low px-3.5 py-2.5 flex items-center justify-between border border-outline-variant/50"
                  >
                    <span className="font-label text-xs font-semibold text-on-surface">{item.muscle}</span>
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
                    <span className="font-label text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                      Workout time
                    </span>
                    <div className="flex items-baseline gap-1.5 mt-1">
                      <span className="font-display text-[32px] font-bold text-on-surface tabular-nums leading-none">
                        {displayMins}
                      </span>
                      <span className="font-title text-[15px] font-semibold text-on-surface-variant tabular-nums">
                        / {displayMinsGoal} min
                      </span>
                    </div>
                  </div>
                  <span className="w-10 h-10 rounded-full bg-brand-lime/25 text-on-surface flex items-center justify-center shrink-0">
                    <Timer className="w-5 h-5" aria-hidden="true" />
                  </span>
                </div>

                <div className="w-full h-2.5 rounded-full bg-surface-container-low overflow-hidden">
                  <div
                    className="h-full rounded-full bg-brand-lime transition-all duration-300"
                    style={{ width: `${minsPct}%` }}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-outline-variant">
                  <div className="flex flex-col">
                    <span className="font-label text-[11px] text-on-surface-variant">Active</span>
                    <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
                      {activeDurationSplit} min
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-label text-[11px] text-on-surface-variant">Rest</span>
                    <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
                      {restDurationSplit} min
                    </span>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-label text-[11px] text-on-surface-variant">Weekly avg</span>
                    <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
                      {weeklyMinsAvg} min
                    </span>
                  </div>
                </div>
              </article>

              {/* Weekly Duration Bars */}
              <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col justify-between gap-4">
                <div className="flex items-baseline justify-between">
                  <h3 className="font-title text-[15px] font-semibold text-on-surface">This week</h3>
                  <span className="font-label text-xs text-on-surface-variant tabular-nums">
                    {weeklyMinsTotal} min total
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
                  {days.map((d) => {
                    const m = workoutMinutesByDate[d.dateISO] ?? 0;
                    const isSelected = d.dateISO === selectedDateISO;
                    const pct = m === 0 ? 10 : Math.max(18, Math.min(100, Math.round((m / Math.max(1, goals.workoutMinutes)) * 100)));
                    return (
                      <button
                        key={d.dateISO}
                        type="button"
                        onClick={() => setSelectedDateISO(d.dateISO)}
                        className="flex flex-col items-center gap-1.5 h-full justify-end"
                      >
                        <div
                          className={`w-full max-w-[24px] rounded-t-md transition-all duration-200 ${
                            m === 0
                              ? 'bg-surface-container'
                              : isSelected
                              ? 'bg-primary'
                              : 'bg-brand-lime'
                          }`}
                          style={{ height: `${pct}%` }}
                        />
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

            {/* Weekly Consistency Card */}
            <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex items-center justify-between gap-3">
              <div>
                <p className="font-title text-[15px] font-semibold text-on-surface">Weekly consistency</p>
                <p className="font-label text-xs text-on-surface-variant tabular-nums">
                  {completedWorkoutDays} of {goals.weeklyWorkoutDays} planned days completed
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivityTab('exercises')}
                className="px-4 min-h-10 py-2 rounded-full bg-surface-container-low text-on-surface font-label text-xs font-semibold hover:bg-surface-container transition-colors shrink-0"
              >
                View plan
              </button>
            </article>
          </section>
        )}

        {/* CALORIES BURNED PANEL */}
        {activityTab === 'calories' && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-label text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                    Calories burned
                  </span>
                  <div className="flex items-baseline gap-1.5 mt-1">
                    <span className="font-display text-[32px] font-bold text-on-surface tabular-nums leading-none">
                      {displayBurn}
                    </span>
                    <span className="font-title text-[15px] font-semibold text-on-surface-variant tabular-nums">
                      / {displayBurnGoal} kcal
                    </span>
                  </div>
                </div>
                <span className="w-10 h-10 rounded-full bg-macro-calories/25 text-macro-carbs-text flex items-center justify-center shrink-0">
                  <Flame className="w-5 h-5 fill-macro-calories text-macro-carbs-text" aria-hidden="true" />
                </span>
              </div>

              <div className="w-full h-2.5 rounded-full bg-surface-container-low overflow-hidden">
                <div
                  className="h-full rounded-full bg-macro-calories transition-all duration-300"
                  style={{ width: `${burnPct}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-outline-variant">
                <div className="flex flex-col">
                  <span className="font-label text-[11px] text-on-surface-variant">Lifting</span>
                  <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
                    {liftingBurnSplit} kcal
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="font-label text-[11px] text-on-surface-variant">Warm-up</span>
                  <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
                    {warmupBurnSplit} kcal
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="font-label text-[11px] text-on-surface-variant">Weekly avg</span>
                  <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
                    {weeklyBurnAvg} kcal
                  </span>
                </div>
              </div>
            </article>

            {/* Daily Burn Bars */}
            <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col justify-between gap-4">
              <div className="flex items-baseline justify-between">
                <h3 className="font-title text-[15px] font-semibold text-on-surface">Daily burn</h3>
                <span className="font-label text-xs text-on-surface-variant tabular-nums">
                  {weeklyBurnTotal.toLocaleString()} kcal week
                </span>
              </div>
              <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
                {days.map((d) => {
                  const c = caloriesBurnedByDate[d.dateISO] ?? 0;
                  const isSelected = d.dateISO === selectedDateISO;
                  const pct = c === 0 ? 10 : Math.max(18, Math.min(100, Math.round((c / Math.max(1, goals.workoutBurnKcal)) * 100)));
                  return (
                    <button
                      key={d.dateISO}
                      type="button"
                      onClick={() => setSelectedDateISO(d.dateISO)}
                      className="flex flex-col items-center gap-1.5 h-full justify-end"
                    >
                      <div
                        className={`w-full max-w-[24px] rounded-t-md transition-all duration-200 ${
                          c === 0
                            ? 'bg-surface-container'
                            : isSelected
                            ? 'bg-primary'
                            : 'bg-macro-calories'
                        }`}
                        style={{ height: `${pct}%` }}
                      />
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
          </section>
        )}

        {/* EXERCISES PANEL */}
        {activityTab === 'exercises' && (
          <section className="flex flex-col gap-4">
            <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-label text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                    Exercises completed
                  </span>
                  <div className="flex items-baseline gap-1.5 mt-1">
                    <span className="font-display text-[32px] font-bold text-on-surface tabular-nums leading-none">
                      {displayedExercises.length}
                    </span>
                    <span className="font-title text-[15px] font-semibold text-on-surface-variant tabular-nums">
                      exercises · {totalSetsEst} sets
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setLogModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 min-h-10 py-2 rounded-full bg-brand-sky/20 text-brand-blue font-label text-xs font-semibold hover:bg-brand-sky/30 transition-colors shrink-0"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>Log exercise</span>
                </button>
              </div>

              <div className="w-full h-2.5 rounded-full bg-surface-container-low overflow-hidden">
                <div
                  className="h-full rounded-full bg-brand-sky transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.round((displayedExercises.length / 6) * 100))}%` }}
                />
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-outline-variant">
                <div className="flex flex-col">
                  <span className="font-label text-[11px] text-on-surface-variant">Total sets</span>
                  <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
                    {totalSetsEst}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="font-label text-[11px] text-on-surface-variant">Weekly days</span>
                  <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
                    {completedWorkoutDays} / {goals.weeklyWorkoutDays}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="font-label text-[11px] text-on-surface-variant">New PRs</span>
                  <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
                    {prCount}
                  </span>
                </div>
              </div>
            </article>

            {/* Exercise Breakdown List */}
            {displayedExercises.length === 0 ? (
              <article className="rounded-3xl bg-surface p-5 border border-dashed border-outline-variant flex items-center justify-between gap-3">
                <p className="font-body text-sm text-on-surface-variant">
                  No exercises logged on this day yet.
                </p>
                <button
                  type="button"
                  onClick={() => setLogModalOpen(true)}
                  className="px-4 min-h-10 py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold shrink-0"
                >
                  Log exercise
                </button>
              </article>
            ) : (
              <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col divide-y divide-outline-variant">
                {displayedExercises.map((item) => (
                  <div key={item.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-title text-[15px] font-semibold text-on-surface truncate">{item.name}</p>
                      <p className="font-label text-xs text-on-surface-variant truncate">
                        {item.muscleGroup} · {item.setsReps}
                      </p>
                    </div>
                    {item.isPr ? (
                      <span className="px-2.5 py-0.5 rounded-full bg-primary text-on-primary font-label text-[11px] font-semibold shrink-0">
                        PR
                      </span>
                    ) : (
                      <span className="font-mono text-xs text-on-surface-variant tabular-nums shrink-0">
                        {item.volumeText}
                      </span>
                    )}
                  </div>
                ))}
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
                className="w-10 h-10 rounded-full bg-surface-container-low text-on-surface flex items-center justify-center"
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
                className="w-10 h-10 rounded-full border border-outline-variant flex items-center justify-center text-on-surface"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-label text-xs font-semibold text-on-surface-variant">Quick lifts</span>
              <div className="grid grid-cols-2 gap-2">
                {QUICK_TRACK_LIFTS.map((liftName) => (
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
                className="w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-sm text-on-surface focus:outline-none focus:border-primary"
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
                className="w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-sm text-on-surface focus:outline-none focus:border-primary"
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
                className="w-10 h-10 rounded-full border border-outline-variant flex items-center justify-center text-on-surface"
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
                  className="w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5 text-sm text-on-surface focus:outline-none focus:border-primary"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1 min-w-0">
                  <span className="font-label text-xs font-semibold text-on-surface-variant">Muscle group</span>
                  <div className="relative">
                    <select
                      value={logMuscle}
                      onChange={(e) => setLogMuscle(e.target.value)}
                      className="appearance-none w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-3 pr-9 py-2.5 text-sm text-on-surface focus:outline-none focus:border-primary cursor-pointer"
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
                    className="w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2.5 text-sm text-on-surface focus:outline-none focus:border-primary"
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
                    className="w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5 font-mono text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
                  />
                </label>

                <label className="flex flex-col gap-1 min-w-0">
                  <span className="font-label text-xs font-semibold text-on-surface-variant">Calories burned</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={10}
                    max={2000}
                    value={logBurn}
                    onChange={(e) => setLogBurn(e.target.value)}
                    required
                    className="w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2.5 font-mono text-sm text-on-surface tabular-nums focus:outline-none focus:border-primary"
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
    </div>
  );
}
