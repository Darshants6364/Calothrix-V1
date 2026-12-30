import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Dumbbell,
  Flag,
  Flame,
  Footprints,
  Gauge,
  Gem,
  History,
  Scale,
  Timer,
  User,
  UserPlus,
} from 'lucide-react';
import { ConnectTrainerView } from '../components/food-library/ConnectTrainerView';
import { CarbsIcon, FatIcon, ProteinIcon } from '../components/Icons';
import { MealsSection } from '../components/MealsSection';
import { TrainerAvatar } from '../components/TrainerAvatar';
import { WeekStreakStrip } from '../components/WeekStreakStrip';
import {
  isPendingUserApprovalStatus,
  listCoachingInquiries,
  PUBLIC_CATALOG_EVENT,
} from '../services/publicCatalogService';
import type { PublicCoachingInquiry } from '../types/coach';
import {
  formatDatedSectionTitle,
  formatRelativeDateLabel,
  parseISODate,
  toISODate,
  useAndroidBackHandler,
  useCalothrix,
} from '../context/CalothrixContext';
import { WeightGaugeCard } from '../components/WeightGaugeCard';
import {
  formatWeight,
  formatWeightValue,
  getWeightUnit,
  kmToMiles,
  mlToFlOz,
} from '../utils/units';
import {
  estimateStepsForSession,
  formatOutdoorDurationCompact,
  formatSpeedWithUnit,
  getDynamicOutdoorLabel,
  parseHeightCm,
} from '../utils/outdoorMetrics';

export function TodayPage() {
  const {
    todayDate,
    todayISO,
    weekPages,
    diaryDays,
    selectedDateISO,
    setSelectedDateISO,
    goals,
    nutritionTotals,
    activeWaterDay,
    latestWeight,
    workoutMinutesByDate,
    caloriesBurnedByDate,
    completedWorkoutsByDate,
    todayExercises,
    outdoorSessions,
    completedWorkoutDays,
    streakDays,
    navigateTo,
    todaySlide,
    setTodaySlide,
    workoutPlan,
    setProModalOpen,
    trainerConnected,
    trainerProfile,
    trainerRecipes,
    trainerWorkoutPlan,
    connectTrainer,
    approveTrainer,
    declineTrainerInvite,
    todayTrainerOpen,
    setTodayTrainerOpen,
    userId,
    userProfile,
  } = useCalothrix();

  const weightUnit = getWeightUnit(userProfile.units);
  const currentMemberId = userId || userProfile.email?.trim().toLowerCase() || 'member-local';

  const [coachingInquiries, setCoachingInquiries] = useState<PublicCoachingInquiry[]>([]);
  const [approvingCoachId, setApprovingCoachId] = useState<string | null>(null);
  const [switchConfirmTarget, setSwitchConfirmTarget] = useState<PublicCoachingInquiry | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const list = await listCoachingInquiries(currentMemberId, 'user');
      if (active) setCoachingInquiries(list);
    };
    void load();
    const intervalId = window.setInterval(() => void load(), 10000);
    const onCatalog = () => void load();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    window.addEventListener(PUBLIC_CATALOG_EVENT, onCatalog);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener(PUBLIC_CATALOG_EVENT, onCatalog);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [currentMemberId, trainerConnected]);

  const pendingUserApprovals = useMemo(
    () =>
      coachingInquiries.filter(
        (inq) =>
          isPendingUserApprovalStatus(inq.status) &&
          (!trainerConnected || trainerProfile.id !== inq.coachId)
      ),
    [coachingInquiries, trainerConnected, trainerProfile.id]
  );

  const pendingCoachRequest = useMemo(
    () => coachingInquiries.find((inq) => inq.status === 'pending_coach') ?? null,
    [coachingInquiries]
  );

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calViewMode, setCalViewMode] = useState<'days' | 'monthYear'>('days');
  const [calYearPageEnd, setCalYearPageEnd] = useState(() => todayDate.getFullYear());
  const [calMonthDate, setCalMonthDate] = useState(
    () => new Date(todayDate.getFullYear(), todayDate.getMonth(), 1)
  );
  const carouselRef = useRef<HTMLDivElement>(null);
  const hasRestoredSlideRef = useRef(false);
  const programmaticTargetRef = useRef<number | null>(null);
  const programmaticTimerRef = useRef<number | null>(null);

  const restoreSlideInstantly = (slideIdx: number) => {
    const el = carouselRef.current;
    if (!el || !el.clientWidth) return false;
    programmaticTargetRef.current = slideIdx;
    el.scrollLeft = slideIdx * el.clientWidth;
    window.requestAnimationFrame(() => {
      if (carouselRef.current && carouselRef.current.clientWidth) {
        carouselRef.current.scrollLeft = slideIdx * carouselRef.current.clientWidth;
      }
      programmaticTargetRef.current = null;
    });
    return true;
  };

  // Restore exact active widget slide instantly on mount (when returning from sub-pages)
  useLayoutEffect(() => {
    if (restoreSlideInstantly(todaySlide)) {
      hasRestoredSlideRef.current = true;
      return;
    }
    const raf = window.requestAnimationFrame(() => {
      restoreSlideInstantly(todaySlide);
      hasRestoredSlideRef.current = true;
    });
    return () => window.cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync carousel scroll position when todaySlide changes externally (e.g. from PlusActionSheet)
  useEffect(() => {
    if (!hasRestoredSlideRef.current) return;
    const el = carouselRef.current;
    if (!el || !el.clientWidth) return;
    const targetLeft = todaySlide * el.clientWidth;
    if (Math.abs(el.scrollLeft - targetLeft) > 8) {
      programmaticTargetRef.current = todaySlide;
      if (programmaticTimerRef.current) window.clearTimeout(programmaticTimerRef.current);
      el.scrollTo({ left: targetLeft, behavior: 'smooth' });
      programmaticTimerRef.current = window.setTimeout(() => {
        programmaticTargetRef.current = null;
      }, 450);
    }
  }, [todaySlide]);

  useEffect(() => {
    return () => {
      if (programmaticTimerRef.current) window.clearTimeout(programmaticTimerRef.current);
    };
  }, []);

  useAndroidBackHandler(calendarOpen, () => setCalendarOpen(false));

  useEffect(() => {
    if (!calendarOpen && !todayTrainerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCalendarOpen(false);
        setTodayTrainerOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [calendarOpen, todayTrainerOpen, setTodayTrainerOpen]);

  const safeKcalGoal = Math.max(1, goals.kcal);
  const safeProteinGoal = Math.max(1, goals.protein);
  const safeCarbsGoal = Math.max(1, goals.carbs);
  const safeFatGoal = Math.max(1, goals.fat);
  const safeWeeklyWorkoutDays = Math.max(1, goals.weeklyWorkoutDays);
  const safeWorkoutMinutes = Math.max(1, goals.workoutMinutes);
  const safeWorkoutBurnKcal = Math.max(1, goals.workoutBurnKcal);
  const safeWaterGoalMl = Math.max(1, goals.waterGoalMl);

  const kcalPct = Math.min(100, Math.round((nutritionTotals.kcal / safeKcalGoal) * 100));
  const kcalRemaining = Math.max(0, goals.kcal - nutritionTotals.kcal);
  const kcalDash = (247.84 * Math.min(1, nutritionTotals.kcal / safeKcalGoal)).toFixed(2);

  const proteinPct = Math.min(100, Math.round((nutritionTotals.protein / safeProteinGoal) * 100));
  const carbsPct = Math.min(100, Math.round((nutritionTotals.carbs / safeCarbsGoal) * 100));
  const fatPct = Math.min(100, Math.round((nutritionTotals.fat / safeFatGoal) * 100));

  const heightCm = useMemo(() => parseHeightCm(userProfile.height), [userProfile.height]);
  const todayMins = workoutMinutesByDate[selectedDateISO] ?? 0;
  const todayBurn = caloriesBurnedByDate[selectedDateISO] ?? 0;
  const todayOutdoorList = useMemo(
    () => outdoorSessions.filter((s) => s.dateISO === selectedDateISO),
    [outdoorSessions, selectedDateISO]
  );
  const todayOutdoorDistanceKm = todayOutdoorList.reduce((acc, s) => acc + s.distanceKm, 0);
  const todayOutdoorSeconds = todayOutdoorList.reduce((acc, s) => acc + s.durationSeconds, 0);
  const todayOutdoorLoggedMins = todayOutdoorList.reduce(
    (acc, s) => acc + Math.max(1, Math.round(s.durationSeconds / 60)),
    0
  );
  const todayOutdoorCalories = todayOutdoorList.reduce((acc, s) => acc + s.caloriesBurned, 0);
  const todayOutdoorSteps = todayOutdoorList.reduce(
    (acc, s) => acc + estimateStepsForSession(s, heightCm),
    0
  );
  const hasOnlyCyclingToday =
    todayOutdoorList.length > 0 && todayOutdoorList.every((s) => s.type === 'cycling');
  const todayOutdoorAvgSpeedKmh =
    todayOutdoorSeconds > 0 ? todayOutdoorDistanceKm / (todayOutdoorSeconds / 3600) : 0;
  const outdoorInfo = useMemo(() => getDynamicOutdoorLabel(todayOutdoorList), [todayOutdoorList]);

  const gymMins = Math.max(0, todayMins - todayOutdoorLoggedMins);
  const gymBurn = Math.max(0, todayBurn - todayOutdoorCalories);

  const isImperialUnits = userProfile.units === 'imperial';
  const todayOutdoorDistText = isImperialUnits
    ? `${kmToMiles(todayOutdoorDistanceKm).toFixed(1)} mi`
    : `${todayOutdoorDistanceKm.toFixed(1)} km`;
  const outdoorHabitSubtitle =
    todayOutdoorList.length > 0
      ? hasOnlyCyclingToday
        ? `${todayOutdoorDistText} · ${formatOutdoorDurationCompact(todayOutdoorSeconds)} · ${todayOutdoorCalories} kcal`
        : `${todayOutdoorDistText} · ${todayOutdoorSteps.toLocaleString()} steps · ${todayOutdoorCalories} kcal`
      : 'Walk, jog, run & cycle';
  const workoutPct = Math.min(100, Math.round((completedWorkoutDays / safeWeeklyWorkoutDays) * 100));
  const workoutRingOffset = (314.16 * (1 - Math.min(1, completedWorkoutDays / safeWeeklyWorkoutDays))).toFixed(2);

  const useOz = goals.hydrationUnit
    ? goals.hydrationUnit === 'Fluid ounces (oz)'
    : userProfile.units === 'imperial';
  const waterRatio = Math.min(1, activeWaterDay.ml / safeWaterGoalMl);
  const waterPct = Math.round(waterRatio * 100);
  const waterLiters = (activeWaterDay.ml / 1000).toFixed(2);
  const waterGoalLiters = (goals.waterGoalMl / 1000).toFixed(1);
  const waterLeftLiters = (Math.max(0, goals.waterGoalMl - activeWaterDay.ml) / 1000).toFixed(1);
  const waterDisplayValue = useOz ? String(mlToFlOz(activeWaterDay.ml)) : waterLiters;
  const waterDisplayUnit = useOz ? 'oz' : 'L';
  const waterGoalDisplay = useOz ? `${mlToFlOz(goals.waterGoalMl)} oz` : `${waterGoalLiters} L`;
  const waterLeftDisplay = useOz
    ? `${mlToFlOz(Math.max(0, goals.waterGoalMl - activeWaterDay.ml))} oz`
    : `${waterLeftLiters} L`;
  const waveY = Math.round(112 - waterRatio * 96);

  const weightStartKg = goals.weightStartKg;
  const weightGoalKg = goals.weightGoalKg;
  const weightIsGainGoal =
    weightStartKg !== null && weightGoalKg !== null && weightGoalKg > weightStartKg;
  const weightIsMaintainGoal =
    weightStartKg !== null && weightGoalKg !== null && Math.abs(weightGoalKg - weightStartKg) < 0.05;
  const weightTotalDelta =
    weightStartKg !== null && weightGoalKg !== null
      ? Math.max(0.1, Math.abs(weightGoalKg - weightStartKg))
      : null;
  const weightMoved =
    weightStartKg !== null && latestWeight !== null
      ? weightIsGainGoal
        ? latestWeight - weightStartKg
        : weightStartKg - latestWeight
      : null;
  const weightProgressPct =
    weightStartKg !== null && weightGoalKg !== null && latestWeight !== null && weightTotalDelta !== null
      ? weightIsMaintainGoal
        ? Math.abs(latestWeight - weightGoalKg) <= 0.5
          ? 100
          : 0
        : Math.max(0, Math.min(100, Math.round(((weightMoved ?? 0) / weightTotalDelta) * 100)))
      : 0;

  const nutritionTitle = formatDatedSectionTitle(selectedDateISO, 'Nutrition', todayDate);
  const workoutTitle = formatDatedSectionTitle(selectedDateISO, 'Activities', todayDate);
  const weightTitle = formatDatedSectionTitle(selectedDateISO, 'Weight', todayDate);
  const waterTitle = formatDatedSectionTitle(selectedDateISO, 'Water', todayDate);

  const slideMeta = useMemo(() => {
    if (todaySlide === 1) return { title: workoutTitle, pct: `${workoutPct}% of goal` };
    if (todaySlide === 2) return { title: weightTitle, pct: `${weightProgressPct}% of goal` };
    if (todaySlide === 3) return { title: waterTitle, pct: `${waterPct}% of goal` };
    return { title: nutritionTitle, pct: `${kcalPct}% of goal` };
  }, [
    todaySlide,
    nutritionTitle,
    workoutTitle,
    weightTitle,
    waterTitle,
    workoutPct,
    weightProgressPct,
    waterPct,
    kcalPct,
  ]);

  const headerDayLabel = formatRelativeDateLabel(selectedDateISO, todayDate, 'short');

  const handleScrollCarousel = () => {
    const el = carouselRef.current;
    if (!el || !el.clientWidth) return;
    if (programmaticTargetRef.current !== null) {
      const targetLeft = programmaticTargetRef.current * el.clientWidth;
      if (Math.abs(el.scrollLeft - targetLeft) < 4) {
        programmaticTargetRef.current = null;
      }
      return;
    }
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== todaySlide) setTodaySlide(idx);
  };

  const scrollToSlide = (idx: number) => {
    programmaticTargetRef.current = idx;
    if (programmaticTimerRef.current) window.clearTimeout(programmaticTimerRef.current);
    setTodaySlide(idx);
    const el = carouselRef.current;
    if (el && el.clientWidth) {
      el.scrollTo({ left: idx * el.clientWidth, behavior: 'smooth' });
      programmaticTimerRef.current = window.setTimeout(() => {
        programmaticTargetRef.current = null;
      }, 450);
    }
  };

  const NutritionCard = (
    <div className="grid grid-cols-2 gap-2.5 items-stretch h-full">
      {/* Left: Tall Calories Ring Card */}
      <button
        type="button"
        onClick={() => navigateTo('nutrition', { nutritionTab: 'all', todaySlide: 0 })}
        className="rounded-3xl bg-surface p-3 min-[380px]:p-4 border border-outline-variant flex flex-col justify-between gap-2 h-full text-left hover:border-outline/50 active:scale-[0.98] transition-all duration-100"
      >
        <div className="flex items-center justify-between gap-1 w-full">
          <span className="font-title text-[15px] font-semibold text-on-surface">Calories</span>
          <Flame className="w-4 h-4 text-primary fill-primary shrink-0" aria-hidden="true" />
        </div>

        <div className="relative w-28 h-28 min-[380px]:w-32 min-[380px]:h-32 mx-auto my-auto flex items-center justify-center">
          <svg
            viewBox="0 0 120 120"
            className="w-28 h-28 min-[380px]:w-32 min-[380px]:h-32"
            style={{ transform: 'rotate(38deg)' }}
            aria-hidden="true"
          >
            <circle
              cx="60"
              cy="60"
              r="50"
              fill="none"
              stroke="#E2E4E9"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray="247.84 314.16"
            />
            <circle
              cx="60"
              cy="60"
              r="50"
              fill="none"
              stroke="#C6F24E"
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={`${kcalDash} 314.16`}
              className="transition-all duration-300"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="font-headline text-xl font-bold text-on-surface tabular-nums leading-none">
              {nutritionTotals.kcal.toLocaleString()}
            </span>
            <span className="font-label text-[11px] font-medium text-on-surface-variant tabular-nums mt-1">
              {goals.kcal.toLocaleString()} kcal
            </span>
            <span className="font-label text-[11px] font-medium text-on-surface-variant tabular-nums">
              {kcalRemaining.toLocaleString()} left
            </span>
          </div>
        </div>
      </button>

      {/* Right: 3 Stacked Macro Cards */}
      <div className="flex flex-col gap-2 justify-between h-full">
        <button
          type="button"
          onClick={() => navigateTo('nutrition', { nutritionTab: 'protein', todaySlide: 0 })}
          className="rounded-2xl bg-surface px-3.5 py-2.5 border border-outline-variant flex flex-col gap-1 text-left hover:border-outline/50 active:scale-[0.98] transition-all duration-100"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="font-title text-[15px] font-semibold text-on-surface">Protein</span>
            <ProteinIcon className="w-[18px] h-[18px] shrink-0" colorClass="bg-macro-protein" />
          </div>
          <div className="flex items-baseline justify-end gap-1">
            <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
              {nutritionTotals.protein}
            </span>
            <span className="font-label text-[11px] text-on-surface-variant tabular-nums">
              / {goals.protein}g
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
            <div
              className="h-full rounded-full bg-macro-protein transition-all duration-200"
              style={{ width: `${proteinPct}%` }}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigateTo('nutrition', { nutritionTab: 'carbs', todaySlide: 0 })}
          className="rounded-2xl bg-surface px-3.5 py-2.5 border border-outline-variant flex flex-col gap-1 text-left hover:border-outline/50 active:scale-[0.98] transition-all duration-100"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="font-title text-[15px] font-semibold text-on-surface">Carbs</span>
            <CarbsIcon className="w-[18px] h-[18px] shrink-0" colorClass="bg-macro-carbs" />
          </div>
          <div className="flex items-baseline justify-end gap-1">
            <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
              {nutritionTotals.carbs}
            </span>
            <span className="font-label text-[11px] text-on-surface-variant tabular-nums">
              / {goals.carbs}g
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
            <div
              className="h-full rounded-full bg-macro-carbs transition-all duration-200"
              style={{ width: `${carbsPct}%` }}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => navigateTo('nutrition', { nutritionTab: 'fat', todaySlide: 0 })}
          className="rounded-2xl bg-surface px-3.5 py-2.5 border border-outline-variant flex flex-col gap-1 text-left hover:border-outline/50 active:scale-[0.98] transition-all duration-100"
        >
          <div className="flex items-center justify-between gap-1">
            <span className="font-title text-[15px] font-semibold text-on-surface">Fat</span>
            <FatIcon className="w-[18px] h-[18px] shrink-0" colorClass="bg-macro-fat" />
          </div>
          <div className="flex items-baseline justify-end gap-1">
            <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
              {nutritionTotals.fat}
            </span>
            <span className="font-label text-[11px] text-on-surface-variant tabular-nums">
              / {goals.fat}g
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
            <div
              className="h-full rounded-full bg-macro-fat transition-all duration-200"
              style={{ width: `${fatPct}%` }}
            />
          </div>
        </button>
      </div>
    </div>
  );

  const selectedWeekday = parseISODate(selectedDateISO).getDay();
  const plannedToday = workoutPlan?.days.find((d) => d.dayIndex === selectedWeekday);
  const completedTodayWorkout = completedWorkoutsByDate[selectedDateISO];
  const todayGymExercises =
    selectedDateISO === todayISO
      ? todayExercises.filter((e) => e.muscleGroup !== 'Outdoor Cardio')
      : [];

  const workoutFocusTitle = completedTodayWorkout?.focusHeadline
    ? completedTodayWorkout.focusHeadline
    : todayGymExercises.length > 0
      ? todayGymExercises[0].muscleGroup
      : plannedToday
        ? plannedToday.isRest
          ? 'Rest day'
          : plannedToday.focus
        : 'Strength';

  const workoutSplitSubtitle =
    workoutPlan?.split ?? goals.preferredSplit ?? 'Push / pull / legs';

  const WorkoutCard = (
    <article className="rounded-3xl bg-surface p-4 min-[380px]:p-5 border border-outline-variant flex flex-col justify-between gap-3.5 h-full">
      {/* Top Row: Combined active summary + Open activity */}
      <div className="flex items-center justify-between gap-2">
        <span className="font-headline text-[15px] min-[380px]:text-base font-bold text-on-surface tabular-nums truncate">
          {todayMins} min active, {todayBurn} kcal
        </span>
        <button
          type="button"
          onClick={() => navigateTo('activity', { activityTab: 'outdoor', todaySlide: 1 })}
          className="min-h-[36px] px-2 -mr-2 rounded-full inline-flex items-center font-label text-xs font-semibold text-on-surface-variant hover:text-on-surface shrink-0 whitespace-nowrap"
        >
          Open activity
        </button>
      </div>

      {/* Middle Row: Gym Workout summary + Weekly days ring */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigateTo('activity', { activityTab: 'exercises', todaySlide: 1 })}
          className="flex flex-col items-start text-left min-w-0 flex-1 active:scale-[0.98] transition-transform duration-100"
        >
          <span className="font-label text-xs font-medium text-on-surface-variant">
            Workout
          </span>
          <span className="font-headline text-[26px] min-[380px]:text-[30px] leading-tight font-bold text-on-surface tracking-[-0.02em] truncate max-w-full mt-0.5">
            {workoutFocusTitle}
          </span>
          <span className="font-body text-xs text-on-surface-variant truncate max-w-full mt-0.5">
            {workoutSplitSubtitle}
          </span>
          <span className="font-title text-sm font-bold text-on-surface tabular-nums mt-1.5">
            {gymMins} min, {gymBurn} kcal
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigateTo('activity', { activityTab: 'time', todaySlide: 1 })}
          aria-label="View workout days progress"
          className="relative w-24 h-24 min-[380px]:w-28 min-[380px]:h-28 flex items-center justify-center shrink-0 active:scale-[0.98] transition-transform duration-100"
        >
          <svg
            viewBox="0 0 120 120"
            className="w-24 h-24 min-[380px]:w-28 min-[380px]:h-28 -rotate-90"
            aria-hidden="true"
          >
            <circle cx="60" cy="60" r="50" fill="none" stroke="#E2E4E9" strokeWidth="11" />
            <circle
              cx="60"
              cy="60"
              r="50"
              fill="none"
              stroke="#C6F24E"
              strokeWidth="11"
              strokeLinecap="butt"
              strokeDasharray="314.16"
              strokeDashoffset={workoutRingOffset}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span className="font-headline text-[19px] font-bold text-on-surface tabular-nums leading-none">
              {completedWorkoutDays} / {goals.weeklyWorkoutDays}
            </span>
            <span className="font-label text-[11px] text-on-surface-variant mt-1 leading-tight">
              days
              <br />
              done
            </span>
          </div>
        </button>
      </div>

      {/* Hairline divider separating Gym Workout from Outdoor Activity */}
      <div className="border-t border-outline-variant/80" />

      {/* Bottom Row: Dynamic Outdoor Activity (Walking / Jogging / Running / Cycling) */}
      <button
        type="button"
        onClick={() =>
          todayOutdoorList.length > 0
            ? navigateTo('activity', { activityTab: 'outdoor', todaySlide: 1 })
            : navigateTo('outdoor', { returnTo: 'today' })
        }
        className="w-full flex flex-col gap-3 text-left active:scale-[0.99] transition-transform duration-100"
      >
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-title text-[15px] font-semibold text-on-surface truncate">
            {outdoorInfo.label}
          </span>
          {todayOutdoorList.length > 0 ? (
            <span className="font-headline text-2xl font-bold text-on-surface tabular-nums tracking-[-0.02em] shrink-0">
              {todayOutdoorDistText}
            </span>
          ) : (
            <span className="font-label text-xs font-semibold text-brand-green shrink-0">
              Start tracking
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {/* Metric 1: Steps (or Avg Speed when only Cycling) */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-9 h-9 rounded-full bg-[#FCEEE7] flex items-center justify-center shrink-0">
              {hasOnlyCyclingToday ? (
                <Gauge className="w-[18px] h-[18px] text-on-surface" strokeWidth={1.9} aria-hidden="true" />
              ) : (
                <Footprints className="w-[18px] h-[18px] text-on-surface" strokeWidth={1.9} aria-hidden="true" />
              )}
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-[11px] text-on-surface-variant leading-tight">
                {hasOnlyCyclingToday ? 'Speed' : 'Steps'}
              </span>
              <span className="font-headline text-[14px] min-[380px]:text-[15px] font-bold text-on-surface tabular-nums leading-tight truncate">
                {hasOnlyCyclingToday
                  ? formatSpeedWithUnit(todayOutdoorAvgSpeedKmh, isImperialUnits)
                  : todayOutdoorSteps.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Metric 2: Outdoor Time */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-9 h-9 rounded-full bg-[#FCEEE7] flex items-center justify-center shrink-0">
              <Timer className="w-[18px] h-[18px] text-on-surface" strokeWidth={1.9} aria-hidden="true" />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-[11px] text-on-surface-variant leading-tight">
                Time
              </span>
              <span className="font-headline text-[14px] min-[380px]:text-[15px] font-bold text-on-surface tabular-nums leading-tight truncate">
                {formatOutdoorDurationCompact(todayOutdoorSeconds)}
              </span>
            </div>
          </div>

          {/* Metric 3: Outdoor Calories */}
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-9 h-9 rounded-full bg-[#FCEEE7] flex items-center justify-center shrink-0">
              <Flame className="w-[18px] h-[18px] text-on-surface" strokeWidth={1.9} aria-hidden="true" />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-[11px] text-on-surface-variant leading-tight">
                Calories
              </span>
              <span className="font-headline text-[14px] min-[380px]:text-[15px] font-bold text-on-surface tabular-nums leading-tight truncate">
                {todayOutdoorCalories}
              </span>
            </div>
          </div>
        </div>
      </button>
    </article>
  );

  const WeightCard = (
    <WeightGaugeCard
      latestWeightKg={latestWeight}
      weightStartKg={weightStartKg}
      weightGoalKg={weightGoalKg}
      weightUnit={weightUnit}
      progressPct={weightProgressPct}
      isGainGoal={weightIsGainGoal}
      isMaintainGoal={weightIsMaintainGoal}
      onClick={() => navigateTo('weight', { todaySlide: 2, returnTo: 'today' })}
    />
  );

  const WaterCard = (
    <button
      type="button"
      onClick={() => navigateTo('water', { todaySlide: 3 })}
      aria-label="Open water tracker"
      className="w-full h-full rounded-3xl bg-surface p-4 min-[380px]:p-5 border border-outline-variant flex items-center justify-center text-left hover:border-outline/50 active:scale-[0.98] transition-all duration-100"
    >
      <div className="flex items-center justify-center gap-3 min-[380px]:gap-5 sm:gap-7 max-w-full min-w-0">
        <div className="relative w-28 h-28 min-[380px]:w-36 min-[380px]:h-36 sm:w-40 sm:h-40 rounded-full bg-water-tint overflow-hidden flex items-center justify-center shrink-0">
          <svg
            viewBox="0 0 120 120"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="waterWaveGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#54BEF7" />
                <stop offset="100%" stopColor="#2FA6EB" />
              </linearGradient>
            </defs>
            <path
              d={`M0,${waveY} Q30,${waveY - 8} 60,${waveY} T120,${waveY} L120,120 L0,120 Z`}
              fill="url(#waterWaveGrad)"
            />
          </svg>
          <span className="relative z-10 px-2.5 py-0.5 rounded-full bg-surface/85 backdrop-blur-xs shadow-xs font-headline text-xl min-[380px]:text-2xl font-bold text-on-surface tabular-nums">
            {waterPct}%
          </span>
        </div>

        <div className="flex flex-col items-start min-w-0">
          <span className="font-label text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
            Water Intake
          </span>
          <div className="flex items-baseline gap-1.5 mt-1.5 flex-wrap min-w-0">
            <span className="font-display text-3xl min-[380px]:text-4xl font-bold text-on-surface tabular-nums leading-none">
              {waterDisplayValue}
            </span>
            <span className="font-title text-lg font-semibold text-on-surface-variant">
              {waterDisplayUnit}
            </span>
          </div>
          <span className="font-body text-sm text-on-surface-variant tabular-nums mt-2">
            of {waterGoalDisplay} daily goal
          </span>
          <span className="font-body text-sm text-on-surface-variant tabular-nums mt-0.5">
            {activeWaterDay.ml < goals.waterGoalMl
              ? `${waterLeftDisplay} to go`
              : 'Daily goal reached'}
          </span>
        </div>
      </div>
    </button>
  );

  if (todayTrainerOpen) {
    return (
      <div className="fixed inset-0 z-30 h-[100dvh] overflow-hidden bg-surface-page flex flex-col text-on-surface lg:static lg:inset-auto lg:z-auto lg:h-auto lg:min-h-[100dvh] lg:bg-surface-container-low">
        <div className="h-full lg:h-auto lg:min-h-[calc(100dvh-3rem)] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative lg:my-6 lg:rounded-3xl lg:border lg:border-outline-variant lg:shadow-sm lg:overflow-hidden bg-surface-page">
          <ConnectTrainerView
            onBack={() => setTodayTrainerOpen(false)}
            onSkip={() => setTodayTrainerOpen(false)}
            onConnect={async (code) => {
              if (!(await connectTrainer(code))) return;
              setTodayTrainerOpen(false);
            }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface-page text-on-surface flex flex-col">
      {/* Top Header */}
      <header className="sticky top-0 z-20 bg-surface-page/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => {
              if (!calendarOpen) {
                const baseDate = parseISODate(selectedDateISO);
                setCalMonthDate(new Date(baseDate.getFullYear(), baseDate.getMonth(), 1));
                setCalViewMode('days');
                setCalYearPageEnd(
                  Math.max(todayDate.getFullYear(), baseDate.getFullYear())
                );
                setCalendarOpen(true);
              } else {
                setCalendarOpen(false);
              }
            }}
            aria-haspopup="dialog"
            aria-expanded={calendarOpen}
            className="inline-flex items-center gap-1 max-w-full min-w-0 text-on-surface active:scale-95 transition-transform duration-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded-lg py-1"
          >
            <h1 className="font-headline text-[22px] sm:text-2xl leading-tight font-bold text-on-surface tracking-tight whitespace-nowrap truncate">
              {headerDayLabel}
            </h1>
            <ChevronDown
              className={`w-5 h-5 shrink-0 text-on-surface transition-transform duration-200 ${
                calendarOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setProModalOpen(true)}
            aria-label="Calothrix Pro subscription"
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-full bg-surface text-primary border border-outline-variant hover:bg-surface-container-low active:scale-95 transition-all duration-100 font-label text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <Gem className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            <span>Pro</span>
          </button>

          <button
            type="button"
            onClick={() => navigateTo('profile')}
            aria-label="Open profile"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface text-on-surface border border-outline-variant hover:bg-surface-container-low active:scale-95 transition-all duration-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <User className="w-6 h-6" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-1 pb-[calc(6.75rem+env(safe-area-inset-bottom))] lg:pb-10 flex flex-col gap-4 lg:gap-5 max-w-5xl w-full mx-auto">
        {/* Scrollable Sunday-to-Saturday Streak Strip */}
        <section
          aria-label="Weekly progress strip"
          className="flex items-center justify-between gap-2 py-1 lg:bg-surface lg:px-5 lg:py-3 lg:rounded-2xl lg:border lg:border-outline-variant"
        >
          <WeekStreakStrip />

          <div
            aria-label={`${streakDays} day streak`}
            className="pl-3 border-l border-outline-variant flex flex-col items-center justify-center shrink-0"
          >
            <Flame
              className={`w-7 h-7 transition-colors ${
                streakDays > 0
                  ? 'text-[#EAB308] fill-[#EAB308]'
                  : 'text-on-surface-variant/40 fill-on-surface-variant/15'
              }`}
              aria-hidden="true"
            />
            <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
              {streakDays}
            </span>
          </div>
        </section>

        {/* Mobile Carousel (< lg) */}
        <section aria-label="Daily trackers" className="lg:hidden flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="font-title text-base sm:text-lg font-semibold text-on-surface truncate min-w-0">
              {slideMeta.title}
            </h2>
            <span className="font-label text-[11px] font-medium text-on-surface-variant tabular-nums shrink-0">
              {slideMeta.pct}
            </span>
          </div>

          <div
            ref={carouselRef}
            onScroll={handleScrollCarousel}
            className="w-full flex overflow-x-auto snap-x snap-mandatory no-scrollbar"
          >
            <div className="w-full shrink-0 snap-center">{NutritionCard}</div>
            <div className="w-full shrink-0 snap-center">{WorkoutCard}</div>
            <div className="w-full shrink-0 snap-center">{WeightCard}</div>
            <div className="w-full shrink-0 snap-center">{WaterCard}</div>
          </div>

          {/* Swipable Pagination Dots */}
          <div
            role="tablist"
            aria-label="Daily tracker views"
            className="flex items-center justify-center gap-0.5"
          >
            {[
              nutritionTitle,
              workoutTitle,
              weightTitle,
              waterTitle,
            ].map((label, idx) => {
              const isActive = todaySlide === idx;
              return (
                <button
                  key={idx}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-label={label}
                  onClick={() => scrollToSlide(idx)}
                  className="min-h-[44px] min-w-[36px] px-1.5 flex items-center justify-center"
                >
                  <span
                    className={`h-2 rounded-full transition-all duration-150 ${
                      isActive
                        ? 'w-5 bg-primary'
                        : 'w-2 bg-surface-container-highest hover:bg-outline'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </section>

        {/* Desktop 2x2 Grid (lg+) */}
        <section aria-label="Daily trackers grid" className="hidden lg:grid grid-cols-2 gap-5">
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-title text-base font-semibold text-on-surface">{nutritionTitle}</h2>
              <span className="font-label text-xs text-on-surface-variant tabular-nums shrink-0">{kcalPct}% of goal</span>
            </div>
            <div className="flex-1">{NutritionCard}</div>
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-title text-base font-semibold text-on-surface">{workoutTitle}</h2>
              <span className="font-label text-xs text-on-surface-variant tabular-nums shrink-0">{workoutPct}% of goal</span>
            </div>
            <div className="flex-1">{WorkoutCard}</div>
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-title text-base font-semibold text-on-surface">{weightTitle}</h2>
              <span className="font-label text-xs text-on-surface-variant tabular-nums shrink-0">{weightProgressPct}% to goal</span>
            </div>
            <div className="flex-1">{WeightCard}</div>
          </div>
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-title text-base font-semibold text-on-surface">{waterTitle}</h2>
              <span className="font-label text-xs text-on-surface-variant tabular-nums shrink-0">{waterPct}% of goal</span>
            </div>
            <div className="flex-1">{WaterCard}</div>
          </div>
        </section>

        {/* Today's Meals */}
        <MealsSection />

        {/* Healthy Habits */}
        <section aria-label="Healthy habits" className="flex flex-col gap-2.5">
          <h2 className="font-title text-lg font-semibold text-on-surface">Healthy Habits</h2>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => navigateTo('water', { todaySlide: 3 })}
              className="w-full rounded-2xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/60 active:scale-[0.99] transition-all duration-100"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-water-tint border border-brand-sky/40 flex items-center justify-center shrink-0">
                  <Droplets className="w-5 h-5 text-brand-blue" aria-hidden="true" />
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="font-title text-[16px] font-semibold text-on-surface leading-tight">
                    Water
                  </span>
                  <span className="font-body text-xs text-on-surface-variant truncate mt-0.5 tabular-nums">
                    {waterDisplayValue} / {waterGoalDisplay} · {waterPct}% of goal
                  </span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => navigateTo('workout')}
              className="w-full rounded-2xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/60 active:scale-[0.99] transition-all duration-100"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#F0F1F4] border border-outline-variant/80 flex items-center justify-center shrink-0">
                  <Dumbbell className="w-5 h-5 text-primary" aria-hidden="true" />
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="font-title text-[16px] font-semibold text-on-surface leading-tight">
                    Exercise
                  </span>
                  <span className="font-body text-xs text-on-surface-variant truncate mt-0.5 tabular-nums">
                    {gymMins} / {goals.workoutMinutes} min · {gymBurn} kcal burned
                  </span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => navigateTo('outdoor', { returnTo: 'today' })}
              className="w-full rounded-2xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/60 active:scale-[0.99] transition-all duration-100"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-[#141619] border border-[#2C3038] flex items-center justify-center shrink-0">
                  <Footprints className="w-5 h-5 text-brand-lime" aria-hidden="true" />
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="font-title text-[16px] font-semibold text-on-surface leading-tight">
                    Outdoor Activity
                  </span>
                  <span className="font-body text-xs text-on-surface-variant truncate mt-0.5 tabular-nums">
                    {outdoorHabitSubtitle}
                  </span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => navigateTo('weight', { returnTo: 'today' })}
              className="w-full rounded-2xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/60 active:scale-[0.99] transition-all duration-100"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-brand-lime/20 border border-brand-lime/50 flex items-center justify-center shrink-0">
                  <Scale className="w-5 h-5 text-brand-green" aria-hidden="true" />
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="font-title text-[16px] font-semibold text-on-surface leading-tight">
                    Weight
                  </span>
                  <span className="font-body text-xs text-on-surface-variant truncate mt-0.5 tabular-nums">
                    {latestWeight !== null ? formatWeight(latestWeight, weightUnit) : 'Not set'} · Target{' '}
                    {weightGoalKg !== null ? formatWeight(weightGoalKg, weightUnit) : 'Not set'}
                  </span>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* Trainer */}
        <section aria-label="Trainer" className="flex flex-col gap-2.5">
          <h2 className="font-title text-lg font-semibold text-on-surface">Trainer</h2>

          {pendingUserApprovals.map((inq) => {
            const coachLabel = inq.coachName.replace(/^Coach\s+/i, '').trim() || inq.coachName;
            const busy = approvingCoachId === inq.coachId;
            return (
              <div
                key={inq.id}
                className="w-full rounded-2xl bg-surface border border-primary/25 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
              >
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-[11px] font-semibold text-primary">
                    Ready for your approval
                  </span>
                  <span className="font-title text-[15px] font-bold text-on-surface">
                    {coachLabel} accepted your request
                  </span>
                  <span className="font-body text-xs text-on-surface-variant">
                    {trainerConnected
                      ? `Approve to switch your active coach from ${trainerProfile.name}.`
                      : 'Approve to connect and sync personalized plans.'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setApprovingCoachId(inq.coachId);
                      try {
                        await declineTrainerInvite(inq.coachId, inq.coachName);
                      } finally {
                        setApprovingCoachId(null);
                      }
                    }}
                    className="min-h-10 px-4 rounded-full border border-outline-variant bg-surface-container-low font-label text-xs font-semibold text-on-surface hover:bg-surface-container disabled:opacity-50"
                  >
                    Decline
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      if (trainerConnected) {
                        setSwitchConfirmTarget(inq);
                        return;
                      }
                      setApprovingCoachId(inq.coachId);
                      try {
                        await approveTrainer(inq.coachId, inq.coachName);
                      } finally {
                        setApprovingCoachId(null);
                      }
                    }}
                    className="flex-1 min-h-10 px-4 rounded-full bg-primary text-brand-lime font-label text-xs font-semibold hover:bg-secondary disabled:opacity-50"
                  >
                    {busy
                      ? 'Approving…'
                      : trainerConnected
                      ? 'Approve & Switch'
                      : 'Approve & Connect'}
                  </button>
                </div>
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => {
              if (trainerConnected) {
                navigateTo('trainer');
              } else {
                setTodayTrainerOpen(true);
                window.scrollTo({ top: 0, behavior: 'auto' });
              }
            }}
            className="w-full rounded-2xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/60 active:scale-[0.99] transition-all duration-100"
          >
            <div className="flex items-center gap-3 min-w-0">
              {trainerConnected ? (
                <TrainerAvatar
                  name={trainerProfile.name}
                  initials={trainerProfile.initials}
                  avatarUrl={trainerProfile.avatarUrl}
                  className="w-10 h-10 rounded-xl"
                  textClassName="font-label text-xs font-semibold"
                />
              ) : (
                <span className="w-10 h-10 rounded-xl bg-surface-container-low border border-outline-variant/80 flex items-center justify-center shrink-0">
                  <UserPlus className="w-5 h-5 text-on-surface" aria-hidden="true" />
                </span>
              )}

              <div className="flex flex-col min-w-0">
                <span className="font-title text-[16px] font-semibold text-on-surface leading-tight truncate">
                  {trainerConnected
                    ? trainerProfile.name
                    : pendingCoachRequest
                    ? `Request sent to ${pendingCoachRequest.coachName}`
                    : 'Connect with trainer'}
                </span>
                <span className="font-body text-xs text-on-surface-variant truncate mt-0.5">
                  {trainerConnected
                    ? `${trainerProfile.program} · ${
                        trainerWorkoutPlan.days.filter((d) => !d.isRest && d.exercises.length > 0).length
                      } workouts · ${trainerRecipes.length} ${trainerRecipes.length === 1 ? 'recipe' : 'recipes'}`
                    : pendingCoachRequest
                    ? 'Waiting for trainer to accept before you approve'
                    : 'Enter your coach code to send a request'}
                </span>
              </div>
            </div>

            <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
          </button>

          {switchConfirmTarget && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="today-switch-coach-title"
              className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
              onClick={(e) => {
                if (e.target === e.currentTarget && !approvingCoachId) {
                  setSwitchConfirmTarget(null);
                }
              }}
            >
              <div className="w-full max-w-sm bg-surface rounded-t-3xl sm:rounded-3xl border border-outline-variant shadow-xl p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <h2
                    id="today-switch-coach-title"
                    className="font-headline text-lg font-bold text-on-surface"
                  >
                    Switch to {switchConfirmTarget.coachName}?
                  </h2>
                  <p className="font-body text-sm text-on-surface-variant leading-relaxed">
                    Your active meal and workout plans will switch from {trainerProfile.name} to{' '}
                    {switchConfirmTarget.coachName}. Your food logs, workouts, and past chats stay saved.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={Boolean(approvingCoachId)}
                    onClick={() => setSwitchConfirmTarget(null)}
                    className="flex-1 min-h-[44px] rounded-full border border-outline-variant bg-surface-container-low font-label text-sm font-semibold text-on-surface hover:bg-surface-container disabled:opacity-50"
                  >
                    Keep current
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(approvingCoachId)}
                    onClick={async () => {
                      const target = switchConfirmTarget;
                      setApprovingCoachId(target.coachId);
                      try {
                        await approveTrainer(target.coachId, target.coachName);
                        setSwitchConfirmTarget(null);
                      } finally {
                        setApprovingCoachId(null);
                      }
                    }}
                    className="flex-1 min-h-[44px] rounded-full bg-primary text-brand-lime font-label text-sm font-semibold hover:bg-secondary disabled:opacity-50"
                  >
                    {approvingCoachId ? 'Switching…' : 'Approve & Switch'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Frosted Glass Monthly Calendar Popover */}
      {calendarOpen && (() => {
        const isAtCurrentMonth =
          calMonthDate.getFullYear() > todayDate.getFullYear() ||
          (calMonthDate.getFullYear() === todayDate.getFullYear() &&
            calMonthDate.getMonth() >= todayDate.getMonth());
        const showTodayJump =
          selectedDateISO !== todayISO ||
          calMonthDate.getFullYear() !== todayDate.getFullYear() ||
          calMonthDate.getMonth() !== todayDate.getMonth();
        const yearChoices = Array.from({ length: 8 }, (_, idx) => calYearPageEnd - 7 + idx);
        const monthShortNames = [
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

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="calendar-modal-title"
            className="fixed inset-0 z-30 bg-black/15 flex items-start justify-center lg:justify-start lg:pl-72 px-5 pt-[max(4rem,env(safe-area-inset-top))]"
            onClick={() => setCalendarOpen(false)}
          >
            <div
              className="relative w-full max-w-sm max-h-[80dvh] overflow-y-auto rounded-3xl bg-surface/95 backdrop-blur-xl p-4 flex flex-col gap-3 border border-outline-variant shadow-[0_16px_40px_rgba(20,22,25,0.12)]"
              onClick={(e) => e.stopPropagation()}
            >
              <span
                aria-hidden="true"
                className="hidden lg:block absolute -top-2 left-8 w-4 h-4 rotate-45 bg-surface/95 border-l border-t border-outline-variant"
              />

              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setCalViewMode((prev) => {
                      const next = prev === 'days' ? 'monthYear' : 'days';
                      if (next === 'monthYear') {
                        const viewedYear = calMonthDate.getFullYear();
                        const maxYr = todayDate.getFullYear();
                        if (viewedYear > calYearPageEnd || viewedYear < calYearPageEnd - 7) {
                          setCalYearPageEnd(Math.min(maxYr, Math.max(viewedYear + 3, 1977)));
                        }
                      }
                      return next;
                    });
                  }}
                  aria-expanded={calViewMode === 'monthYear'}
                  aria-label={
                    calViewMode === 'monthYear'
                      ? 'Back to calendar days'
                      : 'Choose month and year'
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1 -ml-2 hover:bg-surface-container-low active:scale-95 transition-all"
                >
                  <h2 id="calendar-modal-title" className="font-title text-lg font-semibold text-on-surface">
                    {calMonthDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                  </h2>
                  <ChevronRight
                    className={`w-4 h-4 text-brand-blue transition-transform duration-200 ${
                      calViewMode === 'monthYear' ? 'rotate-90' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {calViewMode === 'days' ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setCalMonthDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                      }
                      aria-label="Previous month"
                      className="inline-flex items-center justify-center w-10 h-10 rounded-full text-on-surface hover:bg-surface-container-low"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={isAtCurrentMonth}
                      onClick={() => {
                        if (isAtCurrentMonth) return;
                        setCalMonthDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
                      }}
                      aria-label="Next month"
                      className={`inline-flex items-center justify-center w-10 h-10 rounded-full transition-colors ${
                        isAtCurrentMonth
                          ? 'text-on-surface-variant/30 cursor-default'
                          : 'text-on-surface hover:bg-surface-container-low'
                      }`}
                    >
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCalViewMode('days')}
                    className="min-h-10 px-3.5 rounded-full bg-surface-container-low hover:bg-surface-container font-label text-xs font-semibold text-brand-blue active:scale-95 transition-all"
                  >
                    Done
                  </button>
                )}
              </div>

              {calViewMode === 'monthYear' ? (
                <div className="flex flex-col gap-3.5 py-1">
                  {/* Year Selector */}
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="font-label text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                        Year
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setCalYearPageEnd((y) => Math.max(1977, y - 8))}
                          aria-label="Earlier years"
                          className="inline-flex items-center justify-center w-10 h-10 rounded-full text-on-surface hover:bg-surface-container-low"
                        >
                          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={calYearPageEnd >= todayDate.getFullYear()}
                          onClick={() =>
                            setCalYearPageEnd((y) => Math.min(todayDate.getFullYear(), y + 8))
                          }
                          aria-label="Later years"
                          className={`inline-flex items-center justify-center w-10 h-10 rounded-full transition-colors ${
                            calYearPageEnd >= todayDate.getFullYear()
                              ? 'text-on-surface-variant/30 cursor-default'
                              : 'text-on-surface hover:bg-surface-container-low'
                          }`}
                        >
                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5">
                      {yearChoices.map((yr) => {
                        const isFutureYear = yr > todayDate.getFullYear();
                        const isSelectedYear = yr === calMonthDate.getFullYear();
                        const isCurrentYear = yr === todayDate.getFullYear();
                        return (
                          <button
                            key={yr}
                            type="button"
                            disabled={isFutureYear}
                            onClick={() => {
                              if (isFutureYear) return;
                              const maxMonth =
                                yr === todayDate.getFullYear() ? todayDate.getMonth() : 11;
                              const clampedMonth = Math.min(calMonthDate.getMonth(), maxMonth);
                              setCalMonthDate(new Date(yr, clampedMonth, 1));
                            }}
                            className={`min-h-10 rounded-xl text-sm tabular-nums transition-all ${
                              isSelectedYear
                                ? 'bg-brand-blue text-on-primary font-semibold'
                                : isFutureYear
                                ? 'text-on-surface-variant/35 cursor-default'
                                : isCurrentYear
                                ? 'border border-brand-blue text-brand-blue font-semibold hover:bg-surface-container-low'
                                : 'bg-surface-container-low/70 text-on-surface hover:bg-surface-container font-medium'
                            }`}
                          >
                            {yr}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Month Selector */}
                  <div className="flex flex-col gap-2">
                    <span className="font-label text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                      Month · {calMonthDate.getFullYear()}
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {monthShortNames.map((mLabel, mIdx) => {
                        const isFutureMonth =
                          calMonthDate.getFullYear() > todayDate.getFullYear() ||
                          (calMonthDate.getFullYear() === todayDate.getFullYear() &&
                            mIdx > todayDate.getMonth());
                        const isSelectedMonth = mIdx === calMonthDate.getMonth();
                        const isCurrentRealMonth =
                          calMonthDate.getFullYear() === todayDate.getFullYear() &&
                          mIdx === todayDate.getMonth();
                        return (
                          <button
                            key={mLabel}
                            type="button"
                            disabled={isFutureMonth}
                            onClick={() => {
                              if (isFutureMonth) return;
                              setCalMonthDate(new Date(calMonthDate.getFullYear(), mIdx, 1));
                              setCalViewMode('days');
                            }}
                            className={`h-10 rounded-xl text-sm transition-all ${
                              isSelectedMonth
                                ? 'bg-brand-blue text-on-primary font-semibold'
                                : isFutureMonth
                                ? 'text-on-surface-variant/35 cursor-default'
                                : isCurrentRealMonth
                                ? 'border border-brand-blue text-brand-blue font-semibold hover:bg-surface-container-low'
                                : 'bg-surface-container-low/70 text-on-surface hover:bg-surface-container font-medium'
                            }`}
                          >
                            {mLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-7 gap-y-1 text-center py-1">
                  {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map((wd) => (
                    <span
                      key={wd}
                      className="font-label text-[11px] font-medium text-on-surface-variant py-1"
                    >
                      {wd}
                    </span>
                  ))}
                  {Array.from({
                    length: new Date(calMonthDate.getFullYear(), calMonthDate.getMonth(), 1).getDay(),
                  }).map((_, i) => (
                    <span key={`empty-${i}`} />
                  ))}
                  {Array.from(
                    {
                      length: new Date(
                        calMonthDate.getFullYear(),
                        calMonthDate.getMonth() + 1,
                        0
                      ).getDate(),
                    },
                    (_, i) => i + 1
                  ).map((dayNum) => {
                    const cellISO = toISODate(
                      new Date(calMonthDate.getFullYear(), calMonthDate.getMonth(), dayNum)
                    );
                    const isFutureCell = cellISO > todayISO;
                    const isTodayCell = cellISO === todayISO;
                    const isSelected = cellISO === selectedDateISO;
                    const inWeekRange =
                      !isFutureCell &&
                      (weekPages.some((wk) => wk.some((d) => d.dateISO === cellISO)) ||
                        diaryDays.some((d) => d.dateISO === cellISO));
                    return (
                      <button
                        key={dayNum}
                        type="button"
                        disabled={isFutureCell}
                        onClick={() => {
                          if (isFutureCell) return;
                          setSelectedDateISO(cellISO);
                          setCalendarOpen(false);
                        }}
                        className={`w-10 h-10 mx-auto rounded-full flex items-center justify-center text-sm tabular-nums transition-colors ${
                          isSelected
                            ? 'bg-brand-blue text-on-primary font-semibold'
                            : isFutureCell
                            ? 'text-on-surface-variant/35 cursor-default'
                            : isTodayCell
                            ? 'border border-brand-blue text-brand-blue font-semibold'
                            : inWeekRange
                            ? 'text-on-surface hover:bg-surface-container-low font-medium'
                            : 'text-on-surface-variant/65 hover:bg-surface-container-low'
                        }`}
                      >
                        {dayNum}
                      </button>
                    );
                  })}
                </div>
              )}

              {showTodayJump && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDateISO(todayISO);
                    setCalMonthDate(new Date(todayDate.getFullYear(), todayDate.getMonth(), 1));
                    setCalViewMode('days');
                    setCalendarOpen(false);
                  }}
                  className="w-full min-h-10 rounded-xl bg-surface-container-low hover:bg-surface-container text-brand-blue font-label text-xs font-semibold active:scale-[0.98] transition-all"
                >
                  Jump to Today
                </button>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
