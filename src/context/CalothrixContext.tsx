import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type {
  ActivityTab,
  AppPage,
  CalothrixGoals,
  DaySummary,
  MealEntry,
  MealSlot,
  NutritionTab,
  QuickActionMode,
  SavedMeal,
  TimeframeRange,
  TrackedExercise,
  WaterDay,
  WeightEntry,
  WeightRange,
  WorkoutExerciseLog,
} from '../types/calothrix';

interface CalothrixStoreState {
  selectedDay: number;
  goals: CalothrixGoals;
  mealsByDay: Record<number, MealEntry[]>;
  savedMeals: SavedMeal[];
  waterDays: WaterDay[];
  weightEntries: WeightEntry[];
  trackedExercises: TrackedExercise[];
  todayExercises: WorkoutExerciseLog[];
  workoutMinutesByDay: Record<number, number>;
  caloriesBurnedByDay: Record<number, number>;
  completedWorkoutDays: number;
  streakDays: number;
}

const STORAGE_KEY = 'calothrix_frontend_state_v1';

export function formatRelativeDayLabel(dayNum: number): string {
  if (dayNum === 12) return 'Today';
  if (dayNum === 11) return 'Yesterday';
  return `Dec ${dayNum}`;
}

const DEFAULT_DAYS: DaySummary[] = [
  { dayNum: 6, weekdayShort: 'S', label: 'Dec 6', workoutMinutes: 38, caloriesBurned: 295, kcalTarget: 2200 },
  { dayNum: 7, weekdayShort: 'M', label: 'Dec 7', workoutMinutes: 45, caloriesBurned: 360, kcalTarget: 2200 },
  { dayNum: 8, weekdayShort: 'T', label: 'Dec 8', workoutMinutes: 0, caloriesBurned: 0, kcalTarget: 2200 },
  { dayNum: 9, weekdayShort: 'W', label: 'Dec 9', workoutMinutes: 41, caloriesBurned: 340, kcalTarget: 2200 },
  { dayNum: 10, weekdayShort: 'T', label: 'Dec 10', workoutMinutes: 34, caloriesBurned: 310, kcalTarget: 2200 },
  { dayNum: 11, weekdayShort: 'F', label: 'Yesterday', workoutMinutes: 36, caloriesBurned: 305, kcalTarget: 2200 },
  { dayNum: 12, weekdayShort: 'S', label: 'Today', workoutMinutes: 32, caloriesBurned: 280, kcalTarget: 2200 },
];

const INITIAL_STATE: CalothrixStoreState = {
  selectedDay: 12,
  goals: {
    kcal: 2200,
    protein: 160,
    carbs: 220,
    fat: 70,
    fibre: 38,
    workoutMinutes: 45,
    workoutBurnKcal: 400,
    weeklyWorkoutDays: 7,
    weightStartKg: 72.0,
    weightGoalKg: 65.0,
    waterGoalMl: 2500,
  },
  mealsByDay: {
    12: [
      {
        id: 'm-breakfast',
        slot: 'breakfast',
        title: 'Breakfast',
        itemsSummary: 'Greek yogurt, berries, whey',
        kcal: 460,
        protein: 42,
        carbs: 48,
        fat: 10,
        fibre: 7,
      },
      {
        id: 'm-lunch',
        slot: 'lunch',
        title: 'Lunch',
        itemsSummary: 'Grilled chicken quinoa bowl',
        kcal: 680,
        protein: 58,
        carbs: 68,
        fat: 16,
        fibre: 11,
      },
      {
        id: 'm-snack',
        slot: 'snack',
        title: 'Snack',
        itemsSummary: 'Almonds & iced protein latte',
        kcal: 340,
        protein: 24,
        carbs: 32,
        fat: 18,
        fibre: 4,
      },
    ],
    11: [
      {
        id: 'm-11-1',
        slot: 'breakfast',
        title: 'Breakfast',
        itemsSummary: 'Oatmeal, banana & whey',
        kcal: 490,
        protein: 38,
        carbs: 62,
        fat: 9,
        fibre: 8,
      },
      {
        id: 'm-11-2',
        slot: 'lunch',
        title: 'Lunch',
        itemsSummary: 'Salmon & jasmine rice',
        kcal: 670,
        protein: 46,
        carbs: 72,
        fat: 20,
        fibre: 6,
      },
      {
        id: 'm-11-3',
        slot: 'dinner',
        title: 'Dinner',
        itemsSummary: 'Chicken stir-fry & veggies',
        kcal: 730,
        protein: 56,
        carbs: 64,
        fat: 22,
        fibre: 11,
      },
    ],
    10: [
      {
        id: 'm-10-1',
        slot: 'breakfast',
        title: 'Breakfast',
        itemsSummary: 'Scrambled eggs & sourdough',
        kcal: 510,
        protein: 36,
        carbs: 46,
        fat: 18,
        fibre: 6,
      },
      {
        id: 'm-10-2',
        slot: 'lunch',
        title: 'Lunch',
        itemsSummary: 'Turkey avocado wrap',
        kcal: 640,
        protein: 48,
        carbs: 60,
        fat: 20,
        fibre: 9,
      },
      {
        id: 'm-10-3',
        slot: 'dinner',
        title: 'Dinner',
        itemsSummary: 'Seared salmon & roasted potatoes',
        kcal: 740,
        protein: 54,
        carbs: 68,
        fat: 24,
        fibre: 10,
      },
    ],
  },
  savedMeals: [],
  waterDays: [
    { dayNum: 6, short: 'Sun', label: 'Dec 6', dateSub: 'Dec 6', ml: 2100, lastAddedMl: 0 },
    { dayNum: 7, short: 'Mon', label: 'Dec 7', dateSub: 'Dec 7', ml: 2550, lastAddedMl: 0 },
    { dayNum: 8, short: 'Tue', label: 'Dec 8', dateSub: 'Dec 8', ml: 1950, lastAddedMl: 0 },
    { dayNum: 9, short: 'Wed', label: 'Dec 9', dateSub: 'Dec 9', ml: 2600, lastAddedMl: 0 },
    { dayNum: 10, short: 'Thu', label: 'Dec 10', dateSub: 'Dec 10', ml: 2500, lastAddedMl: 0 },
    { dayNum: 11, short: 'Fri', label: 'Yesterday', dateSub: 'Dec 11', ml: 2350, lastAddedMl: 0 },
    { dayNum: 12, short: 'Sat', label: 'Today', dateSub: 'Dec 12', ml: 1800, lastAddedMl: 250, isToday: true },
  ],
  weightEntries: [
    { id: 'w-1', dateISO: '2026-12-12', dateLabel: 'Saturday, 12 December 2026', shortDate: '12/12', weight: 68.5, hasPhoto: true },
    { id: 'w-2', dateISO: '2026-12-05', dateLabel: 'Saturday, 5 December 2026', shortDate: '5/12', weight: 68.8, hasPhoto: false },
    { id: 'w-3', dateISO: '2026-11-28', dateLabel: 'Saturday, 28 November 2026', shortDate: '28/11', weight: 69.4, hasPhoto: true },
    { id: 'w-4', dateISO: '2026-11-21', dateLabel: 'Saturday, 21 November 2026', shortDate: '21/11', weight: 70.1, hasPhoto: false },
    { id: 'w-5', dateISO: '2026-11-14', dateLabel: 'Saturday, 14 November 2026', shortDate: '14/11', weight: 70.9, hasPhoto: true },
    { id: 'w-6', dateISO: '2026-11-07', dateLabel: 'Saturday, 7 November 2026', shortDate: '7/11', weight: 72.0, hasPhoto: false },
  ],
  trackedExercises: [
    { id: 'ex-1', name: 'Barbell bench press', bestText: 'Best: 82.5 kg × 8 reps · +2.5 kg', rmText: '104 kg 1RM', isTopPr: true },
    { id: 'ex-2', name: 'Barbell back squat', bestText: 'Best: 110 kg × 6 reps · +5 kg', rmText: '128 kg 1RM' },
    { id: 'ex-3', name: 'Deadlift', bestText: 'Best: 140 kg × 5 reps · +5 kg', rmText: '158 kg 1RM' },
  ],
  todayExercises: [
    { id: 'log-1', name: 'Barbell bench press', muscleGroup: 'Chest', setsReps: '4 sets × 8 · 82.5 kg', volumeText: 'PR', isPr: true },
    { id: 'log-2', name: 'Incline dumbbell press', muscleGroup: 'Chest', setsReps: '3 sets × 10 · 30 kg', volumeText: '900 kg' },
    { id: 'log-3', name: 'Overhead shoulder press', muscleGroup: 'Shoulders', setsReps: '3 sets × 10 · 45 kg', volumeText: '1,350 kg' },
    { id: 'log-4', name: 'Cable lateral raise', muscleGroup: 'Shoulders', setsReps: '3 sets × 15 · 10 kg', volumeText: '450 kg' },
    { id: 'log-5', name: 'Tricep rope pushdown', muscleGroup: 'Triceps', setsReps: '3 sets × 12 · 25 kg', volumeText: '900 kg' },
  ],
  workoutMinutesByDay: {
    6: 38,
    7: 45,
    8: 0,
    9: 41,
    10: 34,
    11: 36,
    12: 32,
  },
  caloriesBurnedByDay: {
    6: 295,
    7: 360,
    8: 0,
    9: 340,
    10: 310,
    11: 305,
    12: 280,
  },
  completedWorkoutDays: 6,
  streakDays: 7,
};

interface NavigationOptions {
  nutritionTab?: NutritionTab;
  activityTab?: ActivityTab;
  todaySlide?: number;
  diarySlot?: MealSlot;
}

interface CalothrixContextValue {
  activePage: AppPage;
  navigateTo: (page: AppPage, options?: NavigationOptions) => void;
  nutritionTab: NutritionTab;
  setNutritionTab: (tab: NutritionTab) => void;
  activityTab: ActivityTab;
  setActivityTab: (tab: ActivityTab) => void;
  todaySlide: number;
  setTodaySlide: (slide: number) => void;
  diaryFocusSlot: MealSlot | null;
  setDiaryFocusSlot: (slot: MealSlot | null) => void;
  timeframe: TimeframeRange;
  setTimeframe: (range: TimeframeRange) => void;
  weightRange: WeightRange;
  setWeightRange: (range: WeightRange) => void;

  days: DaySummary[];
  selectedDay: number;
  setSelectedDay: (day: number) => void;
  goals: CalothrixGoals;
  updateGoals: (patch: Partial<CalothrixGoals>) => void;

  // Nutrition
  mealsByDay: Record<number, MealEntry[]>;
  currentDayMeals: MealEntry[];
  nutritionTotals: {
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
    fibre: number;
  };
  logMeal: (meal: Omit<MealEntry, 'id'>, options?: { silent?: boolean }) => string;
  removeMeal: (mealId: string) => void;
  repeatPreviousDaySlot: (slot: MealSlot) => void;
  clearMealSlot: (slot: MealSlot) => void;
  savedMeals: SavedMeal[];
  saveMealSlot: (slot: MealSlot) => void;
  saveSelectedMeals: (items: MealEntry[]) => void;
  removeSavedMeal: (id: string) => void;

  // Water
  waterDays: WaterDay[];
  activeWaterDay: WaterDay;
  addWater: (ml: number, dayNum?: number) => void;
  undoWater: (dayNum?: number) => void;

  // Weight
  weightEntries: WeightEntry[];
  latestWeight: number;
  addWeightEntry: (weight: number, dateISO: string) => void;
  toggleWeightPhoto: (id: string) => void;

  // Activity
  trackedExercises: TrackedExercise[];
  addTrackedExercise: (name: string, bestText: string, rmText?: string) => void;
  todayExercises: WorkoutExerciseLog[];
  logWorkoutSession: (input: {
    name: string;
    muscleGroup: string;
    setsReps: string;
    minutes: number;
    caloriesBurned: number;
  }) => void;
  workoutMinutesByDay: Record<number, number>;
  caloriesBurnedByDay: Record<number, number>;
  completedWorkoutDays: number;
  streakDays: number;

  // Global overlays & feedback
  plusSheetOpen: boolean;
  setPlusSheetOpen: (open: boolean) => void;
  mealModalTitle: string;
  mealModalSlot: MealSlot;
  mealModalMode: QuickActionMode;
  mealReturnPage: AppPage;
  openMealLogger: (options?: { title?: string; slot?: MealSlot; mode?: QuickActionMode }) => void;
  closeMealLogger: () => void;
  profileOpen: boolean;
  setProfileOpen: (open: boolean) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  resetDemoData: () => void;
}

const CalothrixContext = createContext<CalothrixContextValue | null>(null);

function loadStoredState(): CalothrixStoreState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<CalothrixStoreState>;
    const mergedMeals = {
      ...INITIAL_STATE.mealsByDay,
      ...(parsed.mealsByDay || {}),
    };
    const mergedWaterDays = (parsed.waterDays && parsed.waterDays.length > 0
      ? parsed.waterDays
      : INITIAL_STATE.waterDays
    ).map((d) => ({
      ...d,
      label: formatRelativeDayLabel(d.dayNum),
      isToday: d.dayNum === 12,
      ml: d.dayNum === 12 && d.ml === 0 && !parsed.mealsByDay?.[12] ? 1800 : d.ml,
    }));

    const workoutMinutesByDay: Record<number, number> = {
      ...INITIAL_STATE.workoutMinutesByDay,
      ...(parsed.workoutMinutesByDay || {}),
    };
    if (workoutMinutesByDay[12] === 0 && !parsed.mealsByDay?.[12]) {
      workoutMinutesByDay[12] = INITIAL_STATE.workoutMinutesByDay[12] ?? 32;
    }

    const caloriesBurnedByDay: Record<number, number> = {
      ...INITIAL_STATE.caloriesBurnedByDay,
      ...(parsed.caloriesBurnedByDay || {}),
    };
    if (caloriesBurnedByDay[12] === 0 && !parsed.mealsByDay?.[12]) {
      caloriesBurnedByDay[12] = INITIAL_STATE.caloriesBurnedByDay[12] ?? 280;
    }

    return {
      ...INITIAL_STATE,
      ...parsed,
      selectedDay:
        parsed.selectedDay === 11 && !parsed.mealsByDay?.[12]
          ? 12
          : parsed.selectedDay ?? INITIAL_STATE.selectedDay,
      mealsByDay: mergedMeals,
      waterDays: mergedWaterDays,
      workoutMinutesByDay,
      caloriesBurnedByDay,
      goals: { ...INITIAL_STATE.goals, ...(parsed.goals || {}) },
    };
  } catch {
    return INITIAL_STATE;
  }
}

export function CalothrixProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<CalothrixStoreState>(loadStoredState);
  const [activePage, setActivePage] = useState<AppPage>('today');
  const [nutritionTab, setNutritionTab] = useState<NutritionTab>('all');
  const [activityTab, setActivityTab] = useState<ActivityTab>('volume');
  const [todaySlide, setTodaySlide] = useState<number>(0);
  const [diaryFocusSlot, setDiaryFocusSlot] = useState<MealSlot | null>(null);
  const [timeframe, setTimeframe] = useState<TimeframeRange>('day');
  const [weightRange, setWeightRange] = useState<WeightRange>('1 Month');

  const [plusSheetOpen, setPlusSheetOpen] = useState(false);
  const [mealModalTitle, setMealModalTitle] = useState('Add food');
  const [mealModalSlot, setMealModalSlot] = useState<MealSlot>('breakfast');
  const [mealModalMode, setMealModalMode] = useState<QuickActionMode>('log-food');
  const [mealReturnPage, setMealReturnPage] = useState<AppPage>('nutrition');
  const [profileOpen, setProfileOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore storage quota errors
    }
  }, [store]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const showToast = (msg: string) => setToastMessage(msg);

  const navigateTo = (page: AppPage, options?: NavigationOptions) => {
    if (options?.nutritionTab) setNutritionTab(options.nutritionTab);
    if (options?.activityTab) setActivityTab(options.activityTab);
    if (typeof options?.todaySlide === 'number') setTodaySlide(options.todaySlide);
    if (page === 'diary') {
      setDiaryFocusSlot(options?.diarySlot ?? null);
    }
    if (page === 'add-food') {
      setMealModalSlot('breakfast');
      setMealModalMode('log-food');
      setMealModalTitle('Add food');
      setMealReturnPage('today');
    }
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const setSelectedDay = (day: number) => {
    setStore((prev) => ({ ...prev, selectedDay: day }));
  };

  const updateGoals = (patch: Partial<CalothrixGoals>) => {
    setStore((prev) => ({
      ...prev,
      goals: { ...prev.goals, ...patch },
    }));
  };

  const currentDayMeals = useMemo(() => {
    return store.mealsByDay[store.selectedDay] ?? [];
  }, [store.mealsByDay, store.selectedDay]);

  const nutritionTotals = useMemo(() => {
    return currentDayMeals.reduce(
      (acc, meal) => ({
        kcal: acc.kcal + meal.kcal,
        protein: acc.protein + meal.protein,
        carbs: acc.carbs + meal.carbs,
        fat: acc.fat + meal.fat,
        fibre: acc.fibre + meal.fibre,
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }
    );
  }, [currentDayMeals]);

  const logMeal = (
    meal: Omit<MealEntry, 'id'>,
    options?: { silent?: boolean }
  ): string => {
    const newEntry: MealEntry = {
      ...meal,
      id: `meal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setStore((prev) => {
      const existing = prev.mealsByDay[prev.selectedDay] ?? [];
      return {
        ...prev,
        mealsByDay: {
          ...prev.mealsByDay,
          [prev.selectedDay]: [...existing, newEntry],
        },
      };
    });
    if (!options?.silent) {
      showToast(`Logged ${meal.itemsSummary} (+${meal.kcal} cal)`);
    }
    return newEntry.id;
  };

  const removeMeal = (mealId: string) => {
    setStore((prev) => {
      const existing = prev.mealsByDay[prev.selectedDay] ?? [];
      return {
        ...prev,
        mealsByDay: {
          ...prev.mealsByDay,
          [prev.selectedDay]: existing.filter((m) => m.id !== mealId),
        },
      };
    });
  };

  const repeatPreviousDaySlot = (slot: MealSlot) => {
    const prevMeals = (store.mealsByDay[store.selectedDay - 1] ?? []).filter((m) => m.slot === slot);
    if (prevMeals.length === 0) return;

    const copied: MealEntry[] = prevMeals.map((m, idx) => ({
      ...m,
      id: `meal-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    }));

    setStore((prev) => {
      const existing = prev.mealsByDay[prev.selectedDay] ?? [];
      return {
        ...prev,
        mealsByDay: {
          ...prev.mealsByDay,
          [prev.selectedDay]: [...existing, ...copied],
        },
      };
    });

    const totalKcal = copied.reduce((sum, m) => sum + m.kcal, 0);
    const slotLabel = slot === 'snack' ? 'Snacks' : slot.charAt(0).toUpperCase() + slot.slice(1);
    showToast(`Logged yesterday's ${slotLabel} (+${totalKcal} cal)`);
  };

  const clearMealSlot = (slot: MealSlot) => {
    setStore((prev) => {
      const existing = prev.mealsByDay[prev.selectedDay] ?? [];
      return {
        ...prev,
        mealsByDay: {
          ...prev.mealsByDay,
          [prev.selectedDay]: existing.filter((m) => m.slot !== slot),
        },
      };
    });
    const slotLabel = slot === 'snack' ? 'Snacks' : slot.charAt(0).toUpperCase() + slot.slice(1);
    showToast(`Cleared ${slotLabel}`);
  };

  const saveMealSlot = (slot: MealSlot) => {
    const slotMeals = (store.mealsByDay[store.selectedDay] ?? []).filter((m) => m.slot === slot);
    const slotLabel = slot === 'snack' ? 'Snacks' : slot.charAt(0).toUpperCase() + slot.slice(1);
    if (slotMeals.length === 0) {
      showToast(`Log food in ${slotLabel} first to save`);
      return;
    }

    const name = slotMeals.map((m) => m.itemsSummary).join(' + ');
    const totals = slotMeals.reduce(
      (acc, m) => ({
        kcal: acc.kcal + m.kcal,
        protein: acc.protein + m.protein,
        carbs: acc.carbs + m.carbs,
        fat: acc.fat + m.fat,
        fibre: acc.fibre + m.fibre,
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }
    );

    setStore((prev) => {
      const alreadyExists = (prev.savedMeals ?? []).some(
        (s) => s.name === name && s.kcal === totals.kcal
      );
      if (alreadyExists) return prev;
      const entry: SavedMeal = {
        id: `saved-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        slot,
        name,
        ...totals,
      };
      return {
        ...prev,
        savedMeals: [entry, ...(prev.savedMeals ?? [])],
      };
    });

    showToast(`Saved ${slotLabel} meal`);
  };

  const saveSelectedMeals = (items: MealEntry[]) => {
    if (items.length === 0) return;
    const name = items.map((m) => m.itemsSummary).join(' + ');
    const totals = items.reduce(
      (acc, m) => ({
        kcal: acc.kcal + m.kcal,
        protein: acc.protein + m.protein,
        carbs: acc.carbs + m.carbs,
        fat: acc.fat + m.fat,
        fibre: acc.fibre + m.fibre,
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }
    );

    setStore((prev) => {
      const alreadyExists = (prev.savedMeals ?? []).some(
        (s) => s.name === name && s.kcal === totals.kcal
      );
      if (alreadyExists) return prev;
      const entry: SavedMeal = {
        id: `saved-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        slot: items[0].slot,
        name,
        ...totals,
      };
      return {
        ...prev,
        savedMeals: [entry, ...(prev.savedMeals ?? [])],
      };
    });

    showToast('Saved to My meals');
  };

  const removeSavedMeal = (id: string) => {
    setStore((prev) => ({
      ...prev,
      savedMeals: (prev.savedMeals ?? []).filter((s) => s.id !== id),
    }));
  };

  const activeWaterDay = useMemo(() => {
    return (
      store.waterDays.find((d) => d.dayNum === store.selectedDay) ??
      store.waterDays.find((d) => d.isToday) ??
      store.waterDays[store.waterDays.length - 1]
    );
  }, [store.waterDays, store.selectedDay]);

  const addWater = (ml: number, dayNum?: number) => {
    const targetDay = dayNum ?? activeWaterDay.dayNum;
    setStore((prev) => ({
      ...prev,
      waterDays: prev.waterDays.map((d) =>
        d.dayNum === targetDay ? { ...d, ml: d.ml + ml, lastAddedMl: ml } : d
      ),
    }));
  };

  const undoWater = (dayNum?: number) => {
    const targetDay = dayNum ?? activeWaterDay.dayNum;
    setStore((prev) => ({
      ...prev,
      waterDays: prev.waterDays.map((d) => {
        if (d.dayNum !== targetDay || d.lastAddedMl <= 0) return d;
        return { ...d, ml: Math.max(0, d.ml - d.lastAddedMl), lastAddedMl: 0 };
      }),
    }));
  };

  const latestWeight = useMemo(() => {
    const sorted = [...store.weightEntries].sort((a, b) => (a.dateISO < b.dateISO ? 1 : -1));
    return sorted[0]?.weight ?? 68.5;
  }, [store.weightEntries]);

  const addWeightEntry = (weight: number, dateISO: string) => {
    const dObj = new Date(`${dateISO}T12:00:00`);
    const dateLabel = dObj.toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const shortDate = `${dObj.getDate()}/${dObj.getMonth() + 1}`;
    const entry: WeightEntry = {
      id: `w-${Date.now()}`,
      dateISO,
      dateLabel,
      shortDate,
      weight,
      hasPhoto: false,
    };
    setStore((prev) => ({
      ...prev,
      weightEntries: [entry, ...prev.weightEntries],
    }));
    showToast(`Logged ${weight.toFixed(1)} kg`);
  };

  const toggleWeightPhoto = (id: string) => {
    setStore((prev) => ({
      ...prev,
      weightEntries: prev.weightEntries.map((item) =>
        item.id === id ? { ...item, hasPhoto: !item.hasPhoto } : item
      ),
    }));
    showToast('Progress photo updated');
  };

  const addTrackedExercise = (name: string, bestText: string, rmText = 'Tracked') => {
    setStore((prev) => ({
      ...prev,
      trackedExercises: [
        ...prev.trackedExercises,
        {
          id: `ex-${Date.now()}`,
          name,
          bestText: bestText.startsWith('Best:') ? bestText : `Best: ${bestText}`,
          rmText,
        },
      ],
    }));
    showToast(`Tracking ${name}`);
  };

  const logWorkoutSession = (input: {
    name: string;
    muscleGroup: string;
    setsReps: string;
    minutes: number;
    caloriesBurned: number;
  }) => {
    setStore((prev) => {
      const day = prev.selectedDay;
      const prevMins = prev.workoutMinutesByDay[day] ?? 0;
      const prevCals = prev.caloriesBurnedByDay[day] ?? 0;
      const wasZero = prevMins === 0;
      return {
        ...prev,
        workoutMinutesByDay: {
          ...prev.workoutMinutesByDay,
          [day]: prevMins + input.minutes,
        },
        caloriesBurnedByDay: {
          ...prev.caloriesBurnedByDay,
          [day]: prevCals + input.caloriesBurned,
        },
        completedWorkoutDays: wasZero
          ? Math.min(7, prev.completedWorkoutDays + 1)
          : prev.completedWorkoutDays,
        todayExercises: [
          {
            id: `log-${Date.now()}`,
            name: input.name,
            muscleGroup: input.muscleGroup,
            setsReps: input.setsReps,
            volumeText: `${input.caloriesBurned} kcal`,
          },
          ...prev.todayExercises,
        ],
      };
    });
    showToast(`Logged ${input.name} (+${input.minutes} min)`);
  };

  const openMealLogger = (options?: {
    title?: string;
    slot?: MealSlot;
    mode?: QuickActionMode;
  }) => {
    setMealModalTitle(options?.title ?? 'Add food');
    setMealModalSlot(options?.slot ?? 'breakfast');
    setMealModalMode(options?.mode ?? 'log-food');
    setMealReturnPage(activePage === 'add-food' ? mealReturnPage : activePage);
    setActivePage('add-food');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const closeMealLogger = () => {
    setActivePage(mealReturnPage);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const resetDemoData = () => {
    setStore(INITIAL_STATE);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    showToast('Reset to sample day');
  };

  const value: CalothrixContextValue = {
    activePage,
    navigateTo,
    nutritionTab,
    setNutritionTab,
    activityTab,
    setActivityTab,
    todaySlide,
    setTodaySlide,
    diaryFocusSlot,
    setDiaryFocusSlot,
    timeframe,
    setTimeframe,
    weightRange,
    setWeightRange,
    days: DEFAULT_DAYS,
    selectedDay: store.selectedDay,
    setSelectedDay,
    goals: store.goals,
    updateGoals,
    mealsByDay: store.mealsByDay,
    currentDayMeals,
    nutritionTotals,
    logMeal,
    removeMeal,
    repeatPreviousDaySlot,
    clearMealSlot,
    savedMeals: store.savedMeals ?? [],
    saveMealSlot,
    saveSelectedMeals,
    removeSavedMeal,
    waterDays: store.waterDays,
    activeWaterDay,
    addWater,
    undoWater,
    weightEntries: store.weightEntries,
    latestWeight,
    addWeightEntry,
    toggleWeightPhoto,
    trackedExercises: store.trackedExercises,
    addTrackedExercise,
    todayExercises: store.todayExercises,
    logWorkoutSession,
    workoutMinutesByDay: store.workoutMinutesByDay,
    caloriesBurnedByDay: store.caloriesBurnedByDay,
    completedWorkoutDays: store.completedWorkoutDays,
    streakDays: store.streakDays,
    plusSheetOpen,
    setPlusSheetOpen,
    mealModalTitle,
    mealModalSlot,
    mealModalMode,
    mealReturnPage,
    openMealLogger,
    closeMealLogger,
    profileOpen,
    setProfileOpen,
    toastMessage,
    showToast,
    resetDemoData,
  };

  return <CalothrixContext.Provider value={value}>{children}</CalothrixContext.Provider>;
}

export function useCalothrix() {
  const ctx = useContext(CalothrixContext);
  if (!ctx) {
    throw new Error('useCalothrix must be used inside CalothrixProvider');
  }
  return ctx;
}
