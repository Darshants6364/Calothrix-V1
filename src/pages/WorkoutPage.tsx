import { useMemo, useState } from 'react';
import {
  Check,
  ChevronRight,
  Moon,
  Pencil,
  Play,
  Share,
  SlidersHorizontal,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { ConnectTrainerView } from '../components/food-library/ConnectTrainerView';
import { ShareOutdoorModal } from '../components/outdoor/ShareOutdoorModal';
import { ActiveSessionView } from '../components/workout/ActiveSessionView';
import { AskAIWorkoutView } from '../components/workout/AskAIWorkoutView';
import {
  CompletedOutdoorShowcase,
  OutdoorActivitiesLauncherCard,
} from '../components/workout/OutdoorWorkoutCard';
import { ShareWorkoutModal } from '../components/workout/ShareWorkoutModal';
import {
  groupExercisesByMuscle,
  parseSetsCount,
} from '../components/workout/exerciseCatalog';
import { OutdoorSummaryPage } from './OutdoorSummaryPage';
import { parseISODate, useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import type { OutdoorActivitySession, OutdoorActivityType } from '../types/calothrix';
import { estimateStepsForSession, parseHeightCm } from '../utils/outdoorMetrics';
import { formatWeight, getWeightUnit } from '../utils/units';
import { WorkoutIllustrationSVG } from '../components/coach/CoachEmptyState';

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function formatFocusHeadline(focus: string): string {
  const trimmed = focus.trim();
  if (!trimmed) return 'Workout day';
  const lower = trimmed.toLowerCase();
  if (
    lower.includes('day') ||
    lower === 'full body' ||
    lower === 'core & cardio' ||
    lower === 'cardio & core'
  ) {
    return trimmed;
  }
  return `${trimmed} day`;
}

function formatDurationMMSS(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function WorkoutPage() {
  const {
    days,
    todayDate,
    todayISO,
    navigateTo,
    connectTrainer,
    trainerConnected,
    trainerProfile,
    trainerWorkoutPlan,
    workoutPlan,
    workoutSubView,
    setWorkoutSubView,
    logWorkoutSession,
    completedWorkoutsByDate,
    outdoorSessions,
    deleteOutdoorSession,
    trackedExercises,
    goals,
    userProfile,
    openOutdoorGoalsSettings,
    showToast,
  } = useCalothrix();

  const weightUnit = getWeightUnit(userProfile.units);
  const isImperial = userProfile.units === 'imperial';
  const heightCm = parseHeightCm(userProfile.height);
  const dailyStepsGoal = goals.dailyStepsGoal ?? 8000;

  const [selectedWeekdayIdx, setSelectedWeekdayIdx] = useState<number>(() =>
    todayDate.getDay()
  );

  const [selectedAiDayIdx, setSelectedAiDayIdx] = useState<number | undefined>(
    undefined
  );
  const [selectedAiMode, setSelectedAiMode] = useState<
    | 'chat'
    | 'plan-ready'
    | 'build-day'
    | 'customize'
    | 'edit-day'
    | 'browse-exercises'
    | undefined
  >(undefined);
  const [shareCompletedOpen, setShareCompletedOpen] = useState(false);
  const [selectedOutdoorSession, setSelectedOutdoorSession] =
    useState<OutdoorActivitySession | null>(null);
  const [shareOutdoorSession, setShareOutdoorSession] =
    useState<OutdoorActivitySession | null>(null);

  useAndroidBackHandler(
    shareCompletedOpen || Boolean(shareOutdoorSession),
    () => {
      if (shareOutdoorSession) {
        setShareOutdoorSession(null);
        return true;
      }
      if (shareCompletedOpen) {
        setShareCompletedOpen(false);
        return true;
      }
      return false;
    },
    0
  );

  useAndroidBackHandler(
    Boolean(selectedOutdoorSession) || workoutSubView === 'connect-trainer',
    () => {
      if (selectedOutdoorSession) {
        setSelectedOutdoorSession(null);
        return true;
      }
      if (workoutSubView === 'connect-trainer') {
        setWorkoutSubView('setup');
        return true;
      }
      return false;
    },
    -10
  );

  const outdoorSessionsByDate = useMemo(() => {
    const map: Record<string, OutdoorActivitySession[]> = {};
    for (const s of outdoorSessions) {
      const list = map[s.dateISO] ?? [];
      list.push(s);
      map[s.dateISO] = list;
    }
    for (const key of Object.keys(map)) {
      map[key].sort((a, b) => b.completedAtISO.localeCompare(a.completedAtISO));
    }
    return map;
  }, [outdoorSessions]);

  const latestOutdoorSession = useMemo(() => {
    if (outdoorSessions.length === 0) return null;
    return [...outdoorSessions].sort((a, b) =>
      b.completedAtISO.localeCompare(a.completedAtISO)
    )[0];
  }, [outdoorSessions]);

  const todayOutdoorSessions = useMemo(
    () => outdoorSessionsByDate[todayISO] ?? [],
    [outdoorSessionsByDate, todayISO]
  );

  const todayOutdoorSteps = useMemo(
    () => todayOutdoorSessions.reduce((sum, s) => sum + estimateStepsForSession(s, heightCm), 0),
    [todayOutdoorSessions, heightCm]
  );

  const activeWorkoutPlan = useMemo(() => {
    if (workoutPlan) return workoutPlan;
    if (trainerConnected && trainerWorkoutPlan.days.length > 0) {
      return trainerWorkoutPlan;
    }
    return null;
  }, [workoutPlan, trainerConnected, trainerWorkoutPlan]);

  const selectedDaySummary =
    days[selectedWeekdayIdx] ?? days[todayDate.getDay()] ?? days[0];

  const selectedPlanDay = useMemo(() => {
    if (!activeWorkoutPlan) return null;
    return (
      activeWorkoutPlan.days.find((pd) => pd.dayIndex === selectedWeekdayIdx) ??
      activeWorkoutPlan.days[0] ??
      null
    );
  }, [activeWorkoutPlan, selectedWeekdayIdx]);

  const muscleGroups = useMemo(() => {
    if (!selectedPlanDay || selectedPlanDay.isRest) return [];
    return groupExercisesByMuscle(selectedPlanDay.exercises);
  }, [selectedPlanDay]);

  const totalSets = useMemo(() => {
    if (!selectedPlanDay || selectedPlanDay.isRest) return 0;
    return selectedPlanDay.exercises.reduce(
      (sum, ex) => sum + parseSetsCount(ex.setsReps),
      0
    );
  }, [selectedPlanDay]);

  if (workoutSubView === 'connect-trainer') {
    return (
      <div className="fixed inset-0 z-30 h-[100dvh] overflow-hidden bg-surface-page flex flex-col text-on-surface lg:static lg:inset-auto lg:z-auto lg:h-auto lg:min-h-[100dvh] lg:bg-surface-container-low">
        <div className="h-full lg:h-auto lg:min-h-[calc(100dvh-3rem)] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative lg:my-6 lg:rounded-3xl lg:border lg:border-outline-variant lg:shadow-sm lg:overflow-hidden bg-surface-page">
          <ConnectTrainerView
            onBack={() => setWorkoutSubView('setup')}
            onSkip={() => setWorkoutSubView('setup')}
            onConnect={(code) => connectTrainer(code)}
          />
        </div>
      </div>
    );
  }

  if (workoutSubView === 'ask-ai') {
    return (
      <AskAIWorkoutView
        initialDayIndex={selectedAiDayIdx}
        initialMode={selectedAiMode}
        onBack={() => {
          setSelectedAiDayIdx(undefined);
          setSelectedAiMode(undefined);
          setWorkoutSubView('setup');
        }}
        onSaved={() => {
          setSelectedAiDayIdx(undefined);
          setSelectedAiMode(undefined);
          setSelectedWeekdayIdx(todayDate.getDay());
          setWorkoutSubView('setup');
        }}
      />
    );
  }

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

  if (
    workoutSubView === 'active-session' &&
    selectedPlanDay &&
    !selectedPlanDay.isRest
  ) {
    const selDateObj = selectedDaySummary
      ? parseISODate(selectedDaySummary.dateISO)
      : todayDate;
    const sessionDateLabel = `${selectedPlanDay.dayName}, ${selDateObj.getDate()} ${MONTHS_SHORT[selDateObj.getMonth()]}`;
    const shortDateUpper = `${selDateObj.getDate()} ${MONTHS_SHORT[selDateObj.getMonth()].toUpperCase()}`;
    const focusHeadline = formatFocusHeadline(selectedPlanDay.focus);

    return (
      <ActiveSessionView
        day={selectedPlanDay}
        dateLabel={sessionDateLabel}
        shortDateUpper={shortDateUpper}
        focusHeadline={focusHeadline}
        trackedExercises={trackedExercises}
        userGender={userProfile.gender}
        weightUnit={weightUnit}
        onBack={() => setWorkoutSubView('setup')}
        onFinish={(summary) => {
          logWorkoutSession({
            ...summary,
            dateISO: selectedDaySummary?.dateISO,
          });
          setWorkoutSubView('setup');
        }}
      />
    );
  }

  // POST-PLANNING HOME: Today's Workout or Workout Done view
  if (activeWorkoutPlan && selectedPlanDay) {
    const isRestDay =
      selectedPlanDay.isRest || selectedPlanDay.exercises.length === 0;
    const selDateObj = selectedDaySummary
      ? parseISODate(selectedDaySummary.dateISO)
      : todayDate;
    const isToday = selectedWeekdayIdx === todayDate.getDay();
    const dateLabel = `${isToday ? 'Today · ' : ''}${
      selectedPlanDay.dayName
    }, ${selDateObj.getDate()} ${MONTHS_SHORT[selDateObj.getMonth()]}`;
    const estMinutes =
      selectedPlanDay.durationMin > 0
        ? selectedPlanDay.durationMin
        : activeWorkoutPlan.sessionMinutes || 45;

    const completedRecord =
      !isRestDay && selectedDaySummary
        ? completedWorkoutsByDate[selectedDaySummary.dateISO]
        : undefined;
    const selectedDayOutdoorSessions = selectedDaySummary
      ? outdoorSessionsByDate[selectedDaySummary.dateISO] ?? []
      : [];
    const selectedDaySteps = selectedDayOutdoorSessions.reduce(
      (sum, s) => sum + estimateStepsForSession(s, heightCm),
      0
    );

    // Find next scheduled workout day after selectedWeekdayIdx
    let nextWorkoutOffset: number | null = null;
    for (let offset = 1; offset <= 6; offset += 1) {
      const candidateIdx = (selectedWeekdayIdx + offset) % 7;
      const candidatePlan = activeWorkoutPlan.days.find(
        (pd) => pd.dayIndex === candidateIdx
      );
      if (
        candidatePlan &&
        !candidatePlan.isRest &&
        candidatePlan.exercises.length > 0
      ) {
        nextWorkoutOffset = offset;
        break;
      }
    }
    const nextPlanDay =
      nextWorkoutOffset !== null
        ? activeWorkoutPlan.days.find(
            (pd) => pd.dayIndex === (selectedWeekdayIdx + nextWorkoutOffset) % 7
          ) ?? null
        : null;
    const nextTotalSets = nextPlanDay
      ? nextPlanDay.exercises.reduce(
          (sum, ex) => sum + parseSetsCount(ex.setsReps),
          0
        )
      : 0;
    const nextEstMin = nextPlanDay
      ? nextPlanDay.durationMin > 0
        ? nextPlanDay.durationMin
        : activeWorkoutPlan.sessionMinutes || 45
      : 45;

    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
        <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative">
          {/* Header */}
          <header className="sticky top-0 z-20 bg-surface/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between gap-2">
            <h1 className="font-headline text-[28px] leading-[34px] tracking-[-0.25px] font-bold text-on-surface">
              Workout
            </h1>
            <button
              type="button"
              onClick={() => {
                setSelectedAiDayIdx(selectedWeekdayIdx);
                setSelectedAiMode('customize');
                setWorkoutSubView('ask-ai');
              }}
              className="inline-flex items-center gap-1 px-3.5 py-2 min-h-[44px] rounded-full border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low active:scale-95 transition-all font-label text-xs font-semibold"
            >
              <span>My plan</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </header>

          {/* Main Content */}
          <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-1 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-12 flex flex-col gap-4">
            {/* Week Calendar Strip (Sun–Sat) */}
            <section
              aria-label="Weekly schedule"
              className="grid grid-cols-7 gap-1 text-center lg:bg-surface lg:px-5 lg:py-3.5 lg:rounded-2xl lg:border lg:border-outline-variant"
            >
              {days.map((d, idx) => {
                const planDay = activeWorkoutPlan.days.find(
                  (pd) => pd.dayIndex === idx
                );
                const isScheduled = Boolean(
                  planDay && !planDay.isRest && planDay.exercises.length > 0
                );
                const isLogged = Boolean(completedWorkoutsByDate[d.dateISO]);
                const hasOutdoor = (outdoorSessionsByDate[d.dateISO]?.length ?? 0) > 0;
                const isSelected = idx === selectedWeekdayIdx;

                return (
                  <button
                    key={d.dateISO}
                    type="button"
                    onClick={() => setSelectedWeekdayIdx(idx)}
                    aria-pressed={isSelected}
                    aria-label={`${d.weekdayShort} ${d.dayNum}${
                      isScheduled && planDay ? `, ${planDay.focus}` : ', Rest day'
                    }${hasOutdoor ? ', outdoor activity logged' : ''}`}
                    className="flex flex-col items-center justify-center gap-1 min-h-[44px] py-1 group"
                  >
                    <span
                      className={`font-label text-[11px] leading-[14px] ${
                        isSelected
                          ? 'font-semibold text-primary'
                          : 'font-medium text-on-surface-variant'
                      }`}
                    >
                      {d.weekdayShort.charAt(0)}
                    </span>
                    <span
                      className={`w-9 h-9 rounded-full flex items-center justify-center font-mono text-xs font-semibold tabular-nums transition-colors ${
                        isSelected
                          ? 'bg-primary text-on-primary'
                          : 'border border-outline-variant bg-surface text-on-surface group-hover:bg-surface-container-low'
                      }`}
                    >
                      {d.dayNum}
                    </span>
                    <span className="h-1.5 flex items-center justify-center gap-0.5" aria-hidden="true">
                      {isScheduled && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            isLogged ? 'bg-primary' : 'border-[1.5px] border-primary'
                          }`}
                        />
                      )}
                      {hasOutdoor && (
                        <span className="w-1.5 h-1.5 rounded-full bg-brand-green" />
                      )}
                    </span>
                  </button>
                );
              })}
            </section>

            {completedRecord ? (
              <>
                {/* Completed Workout Card */}
                <section className="rounded-[22px] border border-outline-variant bg-surface p-4 flex flex-col gap-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-label text-xs text-on-surface-variant font-normal">
                        {dateLabel}
                      </span>
                      <h2 className="font-headline text-[20px] leading-[26px] tracking-[-0.15px] font-bold text-on-surface">
                        {completedRecord.focusHeadline}
                      </h2>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-primary text-on-primary font-label text-[11px] font-semibold shrink-0">
                      <Check
                        className="w-3.5 h-3.5"
                        strokeWidth={2.5}
                        aria-hidden="true"
                      />
                      <span>Completed</span>
                    </span>
                  </div>

                  {/* Big Duration Hero */}
                  <div className="rounded-2xl bg-surface-container-low px-4 py-3.5 flex items-end justify-between gap-3">
                    <div className="flex flex-col">
                      <span className="font-label text-[11px] font-medium text-on-surface-variant uppercase tracking-wider">
                        Workout duration
                      </span>
                      <div className="flex items-baseline gap-1.5 mt-1">
                        <span className="font-headline text-[36px] min-[380px]:text-[42px] leading-none font-bold tracking-tight text-on-surface tabular-nums">
                          {completedRecord.durationMinutes}
                        </span>
                        <span className="font-title text-[18px] font-semibold text-on-surface-variant">
                          min
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end text-right gap-0.5">
                      <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                        {completedRecord.exercisesCount}{' '}
                        {completedRecord.exercisesCount === 1
                          ? 'exercise'
                          : 'exercises'}
                      </span>
                      <span className="font-label text-xs text-on-surface-variant font-normal tabular-nums">
                        {completedRecord.setsCount} sets ·{' '}
                        {formatWeight(completedRecord.totalVolumeKg, weightUnit, 0)}
                      </span>
                    </div>
                  </div>

                  {/* Completed Exercises Summary */}
                  <div className="flex flex-col gap-2 pt-1 border-t border-outline-variant">
                    {completedRecord.muscleSummaries.map((m, idx) => (
                      <div
                        key={m.muscle}
                        className={`flex items-center justify-between gap-2.5 ${
                          idx === 0 ? 'pt-1' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-5 h-5 rounded-full bg-brand-green/15 text-brand-green flex items-center justify-center shrink-0">
                            <Check
                              className="w-3.5 h-3.5"
                              strokeWidth={2.5}
                              aria-hidden="true"
                            />
                          </span>
                          <div className="min-w-0">
                            <p className="font-title text-sm font-semibold text-on-surface">
                              {m.muscle}
                            </p>
                            <p className="font-label text-xs text-on-surface-variant font-normal truncate">
                              {m.exerciseNames}
                            </p>
                          </div>
                        </div>
                        <span className="font-mono text-xs font-semibold text-on-surface-variant shrink-0 tabular-nums">
                          {m.completedCount}/{m.totalCount}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Share Workout Action */}
                  <button
                    type="button"
                    onClick={() => setShareCompletedOpen(true)}
                    className="mt-0.5 h-11 w-full rounded-full bg-primary text-on-primary font-title text-sm font-bold flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all"
                  >
                    <Share className="w-4 h-4" aria-hidden="true" />
                    <span>Share workout</span>
                  </button>
                </section>

                {/* Up Next Section */}
                {nextPlanDay && nextWorkoutOffset !== null && (
                  <section className="flex flex-col gap-2">
                    <span className="font-label text-xs text-on-surface-variant font-normal">
                      Up next
                    </span>
                    <div className="rounded-2xl bg-surface-container-low p-4 flex flex-col gap-1">
                      <span className="font-label text-xs text-on-surface-variant font-normal">
                        {nextWorkoutOffset === 1
                          ? `Tomorrow · ${nextPlanDay.dayName}`
                          : nextPlanDay.dayName}
                      </span>
                      <h3 className="font-headline text-[22px] leading-[28px] font-bold text-on-surface">
                        {formatFocusHeadline(nextPlanDay.focus)}
                      </h3>
                      <span className="font-label text-xs text-on-surface-variant font-normal">
                        {nextPlanDay.exercises.length}{' '}
                        {nextPlanDay.exercises.length === 1
                          ? 'exercise'
                          : 'exercises'}{' '}
                        · {nextTotalSets} sets · about {nextEstMin} min
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedWeekdayIdx(nextPlanDay.dayIndex);
                        setWorkoutSubView('active-session');
                      }}
                      className="h-[52px] rounded-full border border-surface-container-highest bg-surface text-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-surface-container-low active:scale-[0.98] transition-all"
                    >
                      Start early
                    </button>
                  </section>
                )}
              </>
            ) : (
              <>
                {/* Selected Day Summary */}
                <section className="flex items-start justify-between gap-3 pt-1">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-label text-xs text-on-surface-variant font-normal">
                      {dateLabel}
                    </span>
                    <h2 className="font-headline text-[28px] leading-[34px] tracking-[-0.25px] font-bold text-on-surface">
                      {isRestDay
                        ? 'Rest day'
                        : formatFocusHeadline(selectedPlanDay.focus)}
                    </h2>
                    <span className="font-label text-xs text-on-surface-variant font-normal">
                      {isRestDay
                        ? 'Recovery & light mobility'
                        : `${selectedPlanDay.exercises.length} ${
                            selectedPlanDay.exercises.length === 1
                              ? 'exercise'
                              : 'exercises'
                          } · ${totalSets} sets · about ${estMinutes} min`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAiDayIdx(selectedWeekdayIdx);
                      setSelectedAiMode('edit-day');
                      setWorkoutSubView('ask-ai');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 min-h-[44px] rounded-full border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low active:scale-95 transition-all font-label text-xs font-semibold shrink-0 mt-1"
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                </section>

                {/* Muscle Groups or Rest Day Card */}
                {isRestDay ? (
                  <section
                    aria-label="Rest day recovery"
                    className="rounded-[20px] border border-dashed border-outline-variant bg-surface-container-low/70 p-6 text-center flex flex-col items-center gap-2.5"
                  >
                    <span className="w-12 h-12 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface">
                      <Moon className="w-5 h-5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-title text-[15px] font-semibold text-on-surface">
                        Rest &amp; recovery
                      </p>
                      <p className="font-body text-xs text-on-surface-variant mt-1 max-w-[260px]">
                        {selectedPlanDay.dayName} is scheduled as a rest day. Tap Design workout if you want to add exercises.
                      </p>
                    </div>
                  </section>
                ) : (
                  <section
                    aria-label="Muscle groups"
                    className="flex flex-col gap-2"
                  >
                    {muscleGroups.map((group) => (
                      <button
                        key={group.muscle}
                        type="button"
                        onClick={() => {
                          setSelectedAiDayIdx(selectedWeekdayIdx);
                          setSelectedAiMode('edit-day');
                          setWorkoutSubView('ask-ai');
                        }}
                        className="rounded-[20px] border border-outline-variant bg-surface px-3.5 py-3 flex items-center gap-3 text-left hover:bg-surface-container-low active:scale-[0.99] transition-all"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="font-title text-[15px] leading-5 font-semibold text-on-surface">
                            {group.muscle}
                          </p>
                          <p className="font-label text-xs leading-4 text-on-surface-variant font-normal truncate">
                            {group.exercises.map((ex) => ex.name).join(', ')}
                          </p>
                        </div>
                        <span className="font-mono text-[13px] font-semibold text-on-surface-variant shrink-0 tabular-nums">
                          {group.exercises.length}{' '}
                          {group.exercises.length === 1 ? 'exercise' : 'exercises'}
                        </span>
                        <ChevronRight
                          className="w-[18px] h-[18px] text-on-surface-variant shrink-0"
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </section>
                )}

                {/* Session Actions */}
                <div className="flex flex-col gap-2 mt-1">
                  {!isRestDay && (
                    <button
                      type="button"
                      onClick={() => setWorkoutSubView('active-session')}
                      className="h-14 rounded-full bg-primary text-on-primary font-title text-base font-bold flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all"
                    >
                      <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                      <span>Start workout</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAiDayIdx(selectedWeekdayIdx);
                      setSelectedAiMode('browse-exercises');
                      setWorkoutSubView('ask-ai');
                    }}
                    className={`h-12 rounded-full font-label text-sm font-semibold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all ${
                      isRestDay
                        ? 'bg-primary text-on-primary hover:bg-secondary'
                        : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
                    <span>Design workout</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      navigateTo('activity', {
                        activityTab: 'volume',
                        returnTo: 'workout',
                      })
                    }
                    className="min-h-[44px] flex items-center justify-center text-center font-label text-xs font-medium text-on-surface-variant hover:text-on-surface transition-colors"
                  >
                    View weekly activity &amp; volume
                  </button>
                </div>
              </>
            )}

            {/* Outdoor Activities — Always below Workout / Up Next / Rest */}
            {selectedDayOutdoorSessions.length > 0 ? (
              <CompletedOutdoorShowcase
                sessions={selectedDayOutdoorSessions}
                dateLabel={dateLabel}
                isImperial={isImperial}
                dailyStepsGoal={dailyStepsGoal}
                daySteps={selectedDaySteps}
                onEditGoals={openOutdoorGoalsSettings}
                onShare={(session) => setShareOutdoorSession(session)}
                onViewSummary={(session) => setSelectedOutdoorSession(session)}
                onTrackMore={(type?: OutdoorActivityType) =>
                  navigateTo('outdoor', { returnTo: 'workout', outdoorActivityType: type })
                }
                onOpenTimeline={() => navigateTo('outdoor-history')}
              />
            ) : (
              <OutdoorActivitiesLauncherCard
                latestSession={latestOutdoorSession}
                todayISO={todayISO}
                isImperial={isImperial}
                dailyStepsGoal={dailyStepsGoal}
                daySteps={selectedDaySteps}
                onEditGoals={openOutdoorGoalsSettings}
                onStartOutdoor={(type?: OutdoorActivityType) =>
                  navigateTo('outdoor', { returnTo: 'workout', outdoorActivityType: type })
                }
                onViewSession={(session) => setSelectedOutdoorSession(session)}
                onOpenTimeline={() => navigateTo('outdoor-history')}
              />
            )}
          </main>
        </div>

        {shareCompletedOpen && completedRecord && (
          <ShareWorkoutModal
            focusHeadline={completedRecord.focusHeadline}
            dateLabel={`${selectedPlanDay.dayName}, ${selDateObj.getDate()} ${MONTHS_SHORT[selDateObj.getMonth()]}`}
            caloriesBurned={completedRecord.caloriesBurned}
            durationDisplay={formatDurationMMSS(
              completedRecord.durationSeconds ??
                completedRecord.durationMinutes * 60
            )}
            totalVolumeKg={completedRecord.totalVolumeKg}
            weightUnit={weightUnit}
            exercisesCount={completedRecord.exercisesCount}
            setsCount={completedRecord.setsCount}
            onClose={() => setShareCompletedOpen(false)}
          />
        )}

        {shareOutdoorSession && (
          <ShareOutdoorModal
            session={shareOutdoorSession}
            isImperial={isImperial}
            onClose={() => setShareOutdoorSession(null)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative">
        {/* Header */}
        <header className="sticky top-0 z-20 bg-surface/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between gap-2">
          <h1 className="font-headline text-[28px] leading-[34px] tracking-[-0.25px] font-bold text-on-surface">
            Workout
          </h1>
          <button
            type="button"
            onClick={() =>
              navigateTo('activity', {
                activityTab: 'volume',
                returnTo: 'workout',
              })
            }
            className="inline-flex items-center gap-1 px-3.5 py-2 min-h-[44px] rounded-full border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low active:scale-95 transition-all font-label text-xs font-semibold"
          >
            <span>Activity</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-1 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-12 flex flex-col gap-4">
          {/* Week Strip */}
          <section
            aria-label="Unscheduled week"
            className="grid grid-cols-7 gap-1 text-center lg:bg-surface lg:px-5 lg:py-3.5 lg:rounded-2xl lg:border lg:border-outline-variant"
          >
            {days.map((d) => {
              const hasOutdoor = (outdoorSessionsByDate[d.dateISO]?.length ?? 0) > 0;
              return (
                <button
                  key={d.dateISO}
                  type="button"
                  onClick={() => {
                    setSelectedAiDayIdx(undefined);
                    setSelectedAiMode('chat');
                    setWorkoutSubView('ask-ai');
                  }}
                  aria-label={`${d.weekdayShort} ${d.dayNum}${
                    hasOutdoor ? ', outdoor activity logged' : ''
                  }`}
                  className="flex flex-col items-center justify-center gap-1 min-h-[44px] py-1 group"
                >
                  <span className="font-label text-[11px] font-medium leading-[14px] text-on-surface-variant">
                    {d.weekdayShort.charAt(0)}
                  </span>
                  <span className="w-9 h-9 rounded-full flex items-center justify-center font-mono text-xs font-semibold tabular-nums transition-colors border border-dashed border-surface-container-highest text-on-surface-variant/60 group-hover:border-outline-variant group-hover:text-on-surface">
                    {d.dayNum}
                  </span>
                  <span className="h-1.5 flex items-center justify-center" aria-hidden="true">
                    {hasOutdoor && (
                      <span className="w-1.5 h-1.5 rounded-full bg-brand-green" />
                    )}
                  </span>
                </button>
              );
            })}
          </section>

          {/* Hero Prompt */}
          <section
            aria-label="Setup prompt"
            className="flex flex-col items-center text-center gap-2 pt-2 pb-1"
          >
            <WorkoutIllustrationSVG className="w-24 h-24 sm:w-28 sm:h-28" />
            <h2 className="font-headline text-[22px] leading-[28px] tracking-[-0.2px] font-bold text-on-surface text-balance">
              Set up your training week.
            </h2>
            <p className="font-body text-sm leading-5 text-on-surface-variant max-w-[280px] text-pretty">
              AI builds a flexible plan you can customize anytime, or connect directly with your coach.
            </p>
          </section>

          {/* Setup Choices */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Primary Setup Choice: Ask AI */}
            <button
              type="button"
              onClick={() => {
                setSelectedAiDayIdx(undefined);
                setSelectedAiMode('chat');
                setWorkoutSubView('ask-ai');
              }}
              className="rounded-[20px] bg-primary text-on-primary p-5 flex items-center gap-4 text-left hover:bg-secondary active:scale-[0.99] transition-all min-h-[88px]"
            >
              <span className="w-11 h-11 rounded-full bg-secondary text-on-primary flex items-center justify-center shrink-0">
                <Sparkles className="w-[22px] h-[22px]" aria-hidden="true" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-title text-[15px] leading-5 font-semibold text-on-primary">
                  Ask AI
                </p>
                <p className="font-label text-xs leading-4 text-on-primary/75 font-normal mt-0.5">
                  Tell it your goal and days. Edit or add exercises in any session.
                </p>
              </div>
              <ChevronRight
                className="w-5 h-5 text-on-primary/80 shrink-0"
                aria-hidden="true"
              />
            </button>

            {/* Secondary Setup Choice: Connect with trainer */}
            <button
              type="button"
              onClick={() => setWorkoutSubView('connect-trainer')}
              className="rounded-[20px] bg-surface border border-outline-variant p-5 flex items-center gap-4 text-left hover:bg-surface-container-low active:scale-[0.99] transition-all min-h-[88px]"
            >
              <span className="w-11 h-11 rounded-full bg-surface-container-low text-on-surface flex items-center justify-center shrink-0">
                <UserPlus className="w-[22px] h-[22px]" aria-hidden="true" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-title text-[15px] leading-5 font-semibold text-on-surface">
                  Connect with trainer
                </p>
                <p className="font-label text-xs leading-4 text-on-surface-variant font-normal mt-0.5">
                  {trainerConnected
                    ? `${trainerProfile.name} linked · Enter a new coach code anytime.`
                    : "Use your coach's code to load your plan."}
                </p>
              </div>
              <ChevronRight
                className="w-5 h-5 text-on-surface-variant shrink-0"
                aria-hidden="true"
              />
            </button>

            {/* Standalone Outdoor Activities Box (always below Setup choices) */}
            {todayOutdoorSessions.length > 0 ? (
              <div className="lg:col-span-2">
                <CompletedOutdoorShowcase
                  sessions={todayOutdoorSessions}
                  dateLabel={`Today · ${todayDate.getDate()} ${MONTHS_SHORT[todayDate.getMonth()]}`}
                  isImperial={isImperial}
                  dailyStepsGoal={dailyStepsGoal}
                  daySteps={todayOutdoorSteps}
                  onEditGoals={openOutdoorGoalsSettings}
                  onShare={(session) => setShareOutdoorSession(session)}
                  onViewSummary={(session) => setSelectedOutdoorSession(session)}
                  onTrackMore={(type?: OutdoorActivityType) =>
                    navigateTo('outdoor', { returnTo: 'workout', outdoorActivityType: type })
                  }
                  onOpenTimeline={() => navigateTo('outdoor-history')}
                />
              </div>
            ) : (
              <OutdoorActivitiesLauncherCard
                latestSession={latestOutdoorSession}
                todayISO={todayISO}
                isImperial={isImperial}
                dailyStepsGoal={dailyStepsGoal}
                daySteps={todayOutdoorSteps}
                className="lg:col-span-2"
                onEditGoals={openOutdoorGoalsSettings}
                onStartOutdoor={(type?: OutdoorActivityType) =>
                  navigateTo('outdoor', { returnTo: 'workout', outdoorActivityType: type })
                }
                onViewSession={(session) => setSelectedOutdoorSession(session)}
                onOpenTimeline={() => navigateTo('outdoor-history')}
              />
            )}
          </div>
        </main>
      </div>

      {shareOutdoorSession && (
        <ShareOutdoorModal
          session={shareOutdoorSession}
          isImperial={isImperial}
          onClose={() => setShareOutdoorSession(null)}
        />
      )}
    </div>
  );
}
