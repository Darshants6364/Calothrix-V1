import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { matchSeedRecipeImage, RECIPE_IMAGES, slotToRecipeCategory } from '../utils/recipeMedia';
import type {
  ActivityTab,
  AppPage,
  BodyMeasurement,
  CalothrixGoals,
  CompletedWorkoutSummary,
  CustomFood,
  DaySummary,
  FavoriteFood,
  FoodLibraryTab,
  MealEntry,
  MealSlot,
  NutritionTab,
  ProgressTab,
  QuickActionMode,
  SavedMeal,
  SavedRecipe,
  StreakCircleStatus,
  TimeframeRange,
  TrackedExercise,
  TrainerProfile,
  TrainerRecipe,
  UserProfile,
  WaterDay,
  WeightEntry,
  WeightRange,
  WorkoutExerciseLog,
  WorkoutPlan,
} from '../types/calothrix';

export interface DayStreakInfo {
  status: StreakCircleStatus;
  progress: number;
  kcal: number;
}

export interface CoachCertification {
  id: string;
  title: string;
  issuer: string;
  credentialId: string;
  validity: string;
  status: 'Verified' | 'Pending';
  icon?: 'verified' | 'nutrition' | 'medical' | 'award';
  fileName?: string;
}

export interface CoachProfileInfo {
  inviteCode: string;
  specialties: string[];
  clientVolume: string;
  certIssuer?: string;
  certLicense?: string;
  certFileName?: string;
  title?: string;
  experience?: string;
  location?: string;
  phone?: string;
  bio?: string;
  certifications?: CoachCertification[];
}

interface CalothrixStoreState {
  lastTodayISO?: string;
  selectedDateISO?: string;
  selectedDay: number;
  goals: CalothrixGoals;
  mealsByDate?: Record<string, MealEntry[]>;
  mealsByDay: Record<number, MealEntry[]>;
  savedMeals: SavedMeal[];
  savedRecipes?: SavedRecipe[];
  customFoods?: CustomFood[];
  trainerConnected?: boolean;
  trainerProfile?: TrainerProfile;
  trainerRecipes?: TrainerRecipe[];
  trainerWorkoutPlan?: WorkoutPlan | null;
  trainerWorkoutNote?: string;
  favoriteFoods?: FavoriteFood[];
  waterDays: WaterDay[];
  weightEntries: WeightEntry[];
  measurements?: BodyMeasurement[];
  trackedExercises: TrackedExercise[];
  todayExercises: WorkoutExerciseLog[];
  workoutMinutesByDate?: Record<string, number>;
  caloriesBurnedByDate?: Record<string, number>;
  workoutMinutesByDay: Record<number, number>;
  caloriesBurnedByDay: Record<number, number>;
  completedWorkoutDays: number;
  streakDays: number;
  workoutPlan?: WorkoutPlan | null;
  completedWorkoutsByDate?: Record<string, CompletedWorkoutSummary>;
  userProfile?: UserProfile;
  authCompleted?: boolean;
  accountRole?: 'client' | 'coach';
  coachInfo?: CoachProfileInfo;
  isFreshClientAccount?: boolean;
  isNewCoachWorkspace?: boolean;
}

export type AuthFlowStep =
  | 'welcome'
  | 'signup'
  | 'login'
  | 'trainer-login'
  | 'trainer-signup'
  | 'trainer-create-account'
  | 'trainer-onboarding-specialty'
  | 'trainer-onboarding-clients'
  | 'trainer-onboarding-certification'
  | 'trainer-onboarding-code'
  | 'onboarding-name'
  | 'onboarding-goals'
  | 'onboarding-activity'
  | 'onboarding-training'
  | 'onboarding-trainer'
  | 'onboarding-about'
  | 'onboarding-metrics'
  | 'onboarding-plan'
  | 'onboarding-account';

const DEFAULT_MEASUREMENTS: BodyMeasurement[] = [
  { id: 'm-waist', label: 'Waist', value: 86.0, unit: 'cm', delta: -2.5 },
  { id: 'm-chest', label: 'Chest', value: 98.5, unit: 'cm', delta: 1.0 },
  { id: 'm-arms', label: 'Arms', value: 33.0, unit: 'cm', delta: 0.5 },
  { id: 'm-bodyfat', label: 'Body fat', value: 19.2, unit: '%', delta: -1.4 },
];

const STORAGE_KEY = 'calothrix_frontend_state_v1';
const CLIENT_ACCOUNTS_KEY = 'calothrix_client_accounts_by_email_v1';
const COACH_PROFILES_KEY = 'calothrix_coach_profiles_by_email_v1';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAY_SHORT_1 = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const WEEKDAY_SHORT_3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const SAMPLE_WORKOUT_MINS_BY_WEEKDAY = [38, 45, 0, 41, 34, 36, 32];
const SAMPLE_WORKOUT_BURN_BY_WEEKDAY = [295, 360, 0, 340, 310, 305, 280];
const SAMPLE_WATER_ML_BY_WEEKDAY = [2100, 2550, 1950, 2600, 2500, 2350, 1800];

const DEFAULT_USER_PROFILE: UserProfile = {
  name: 'Arjun Mehta',
  handle: '@arjun.lifts',
  since: 'Jan 2026',
  memberSinceFull: 'January 2026',
  email: 'arjun@calothrix.app',
  gender: 'Male',
  dob: '14 Aug 1996',
  height: '178 cm',
  activityLevel: 'Active (4–5x / wk)',
  plan: 'Calothrix Pro',
  avatarUrl: '',
  units: 'metric',
  energyUnit: 'kcal',
  appearance: 'Light',
  startOfWeek: 'Sunday',
  restTimerSound: true,
  autoFillRecentMeals: true,
  shareNutritionWithTrainer: true,
  shareWorkoutActivity: true,
  profileVisibility: 'Private',
  usageAnalytics: false,
};

const DEFAULT_TRAINER_PROFILE: TrainerProfile = {
  id: 'trainer-mp',
  name: 'Coach Maya Patel',
  initials: 'MP',
  program: 'Lean Cut',
};

const DEFAULT_TRAINER_RECIPES: TrainerRecipe[] = [
  {
    id: 'tr-b-1',
    slot: 'breakfast',
    tag: 'Breakfast · High protein',
    name: 'Greek Yogurt & Chia Crunch Bowl',
    coachNote: '200g 0% Greek yogurt, berries, 10g chia seeds',
    ingredientsSummary: '200g 0% Greek yogurt, mixed berries, 10g chia seeds & honey',
    prepSteps: [
      'Spoon chilled 0% Greek yogurt into a wide bowl.',
      'Top with mixed berries and chia seeds.',
    ],
    imageUrl: RECIPE_IMAGES.yogurtBerry,
    serving: '1 bowl',
    kcal: 340,
    protein: 32,
    carbs: 29,
    fat: 9,
    fibre: 8,
  },
  {
    id: 'tr-b-2',
    slot: 'breakfast',
    tag: 'Breakfast · Energy & protein',
    name: 'Egg White & Oats Protein Bowl',
    coachNote: '4 egg whites + 1 whole egg, 45g rolled oats, berries',
    ingredientsSummary: '4 egg whites, 1 whole egg, 45g rolled oats, berries',
    imageUrl: RECIPE_IMAGES.bananaOat,
    serving: '1 bowl',
    kcal: 390,
    protein: 34,
    carbs: 42,
    fat: 9,
    fibre: 7,
  },
  {
    id: 'tr-b-3',
    slot: 'breakfast',
    tag: 'Breakfast · Savory protein',
    name: 'Paneer Bhurji & Multigrain Toast',
    coachNote: '130g low-fat paneer scramble, 2 multigrain toast, herbs',
    ingredientsSummary: '130g low-fat paneer crumble, 2 multigrain toast, herbs',
    imageUrl: RECIPE_IMAGES.avocadoEgg,
    serving: '1 plate',
    kcal: 430,
    protein: 29,
    carbs: 38,
    fat: 16,
    fibre: 6,
  },
  {
    id: 'tr-1',
    slot: 'lunch',
    tag: 'Lunch · High protein',
    name: 'Peri-Peri Chicken & Sweet Potato',
    coachNote: '170g grilled chicken breast, 160g baked sweet potato, greens',
    ingredientsSummary: '170g grilled peri-peri chicken, 160g baked sweet potato & greens',
    imageUrl: RECIPE_IMAGES.chickenBowl,
    serving: '1 meal',
    kcal: 540,
    protein: 48,
    carbs: 56,
    fat: 12,
    fibre: 7,
  },
  {
    id: 'tr-l-2',
    slot: 'lunch',
    tag: 'Lunch · Balanced bowl',
    name: 'Mediterranean Chicken Quinoa Bowl',
    coachNote: '160g grilled chicken, 140g cooked quinoa, cucumber, feta',
    ingredientsSummary: '160g grilled chicken, 140g quinoa, cucumber & greens',
    imageUrl: RECIPE_IMAGES.chickenBowl,
    serving: '1 bowl',
    kcal: 560,
    protein: 46,
    carbs: 54,
    fat: 15,
    fibre: 8,
  },
  {
    id: 'tr-4',
    slot: 'snack',
    tag: 'Snack · Light & crisp',
    name: 'Turkey & Avocado Rice Cakes',
    coachNote: '110g sliced turkey, 2 rice cakes, 1/4 avocado',
    ingredientsSummary: '110g smoked turkey, 2 rice cakes, 1/4 avocado',
    imageUrl: RECIPE_IMAGES.avocadoEgg,
    serving: '1 serving',
    kcal: 265,
    protein: 24,
    carbs: 22,
    fat: 8,
    fibre: 4,
  },
  {
    id: 'tr-s-2',
    slot: 'snack',
    tag: 'Snack · Fast protein',
    name: 'Whey Isolate & Banana Shake',
    coachNote: '1 scoop whey isolate, 1 medium banana, cold water',
    ingredientsSummary: '1 scoop whey isolate, 1 medium banana, cold water',
    imageUrl: RECIPE_IMAGES.bananaOat,
    serving: '1 shake',
    kcal: 235,
    protein: 27,
    carbs: 28,
    fat: 2,
    fibre: 3,
  },
  {
    id: 'tr-2',
    slot: 'dinner',
    tag: 'Dinner · Omega-rich',
    name: 'Miso Glazed Salmon & Greens',
    coachNote: '160g roasted salmon, sautéed bok choy, steamed broccoli',
    ingredientsSummary: '160g roasted Atlantic salmon, broccolini & steamed greens',
    imageUrl: RECIPE_IMAGES.salmonGreens,
    serving: '1 meal',
    kcal: 490,
    protein: 42,
    carbs: 24,
    fat: 22,
    fibre: 6,
  },
];

const DEFAULT_TRAINER_WORKOUT_NOTE =
  'Focus on controlled 2-second eccentrics, 90s rest on compounds, and leaving 1–2 reps in reserve.';

const DEFAULT_TRAINER_WORKOUT_PLAN: WorkoutPlan = {
  id: 'wp-trainer-lean-cut',
  level: 'Intermediate',
  goal: 'Lose fat',
  split: 'Push / Pull / Legs',
  equipment: 'Full gym',
  daysPerWeek: 5,
  sessionMinutes: 45,
  updatedAtISO: '2026-12-01T08:00:00.000Z',
  days: [
    {
      dayIndex: 0,
      dayShort: 'Sun',
      dayName: 'Sunday',
      isRest: true,
      focus: 'Active recovery & walk',
      durationMin: 0,
      exercises: [],
    },
    {
      dayIndex: 1,
      dayShort: 'Mon',
      dayName: 'Monday',
      isRest: false,
      focus: 'Push · Chest & Shoulders',
      durationMin: 48,
      exercises: [
        { id: 'tw-1-1', name: 'Barbell bench press', muscleGroup: 'Chest', setsReps: '4 × 8', weightKg: 80 },
        { id: 'tw-1-2', name: 'Incline barbell bench press', muscleGroup: 'Chest', setsReps: '3 × 8', weightKg: 65 },
        { id: 'tw-1-3', name: 'Overhead press', muscleGroup: 'Shoulders', setsReps: '3 × 10', weightKg: 45 },
        { id: 'tw-1-4', name: 'Cable lateral raise', muscleGroup: 'Shoulders', setsReps: '3 × 14', weightKg: 10 },
        { id: 'tw-1-5', name: 'Triceps pushdown', muscleGroup: 'Triceps', setsReps: '3 × 12', weightKg: 25 },
      ],
    },
    {
      dayIndex: 2,
      dayShort: 'Tue',
      dayName: 'Tuesday',
      isRest: false,
      focus: 'Pull · Back & Biceps',
      durationMin: 46,
      exercises: [
        { id: 'tw-2-1', name: 'Weighted pull-ups', muscleGroup: 'Back', setsReps: '4 × 8' },
        { id: 'tw-2-2', name: 'Barbell bent-over row', muscleGroup: 'Back', setsReps: '4 × 8', weightKg: 70 },
        { id: 'tw-2-3', name: 'Seated cable row', muscleGroup: 'Back', setsReps: '3 × 12', weightKg: 55 },
        { id: 'tw-2-4', name: 'Face pulls', muscleGroup: 'Shoulders', setsReps: '3 × 15', weightKg: 20 },
        { id: 'tw-2-5', name: 'Incline dumbbell curl', muscleGroup: 'Biceps', setsReps: '3 × 12', weightKg: 14 },
      ],
    },
    {
      dayIndex: 3,
      dayShort: 'Wed',
      dayName: 'Wednesday',
      isRest: false,
      focus: 'Legs & Core',
      durationMin: 50,
      exercises: [
        { id: 'tw-3-1', name: 'Back squat', muscleGroup: 'Legs', setsReps: '4 × 8', weightKg: 100 },
        { id: 'tw-3-2', name: 'Romanian deadlift', muscleGroup: 'Legs', setsReps: '3 × 10', weightKg: 90 },
        { id: 'tw-3-3', name: 'Bulgarian split squat', muscleGroup: 'Legs', setsReps: '3 × 10', weightKg: 20 },
        { id: 'tw-3-4', name: 'Standing calf raise', muscleGroup: 'Legs', setsReps: '4 × 15', weightKg: 60 },
        { id: 'tw-3-5', name: 'Hanging leg raise', muscleGroup: 'Core', setsReps: '3 × 12' },
      ],
    },
    {
      dayIndex: 4,
      dayShort: 'Thu',
      dayName: 'Thursday',
      isRest: false,
      focus: 'Upper Body · Lean Hypertrophy',
      durationMin: 45,
      exercises: [
        { id: 'tw-4-1', name: 'Incline barbell bench press', muscleGroup: 'Chest', setsReps: '4 × 8', weightKg: 65 },
        { id: 'tw-4-2', name: 'Lat pulldown', muscleGroup: 'Back', setsReps: '3 × 10', weightKg: 60 },
        { id: 'tw-4-3', name: 'Seated dumbbell shoulder press', muscleGroup: 'Shoulders', setsReps: '3 × 10', weightKg: 22 },
        { id: 'tw-4-4', name: 'High cable fly', muscleGroup: 'Chest', setsReps: '3 × 12', weightKg: 15 },
        { id: 'tw-4-5', name: 'Hammer curl', muscleGroup: 'Biceps', setsReps: '3 × 12', weightKg: 16 },
      ],
    },
    {
      dayIndex: 5,
      dayShort: 'Fri',
      dayName: 'Friday',
      isRest: false,
      focus: 'Lower Body & Conditioning',
      durationMin: 44,
      exercises: [
        { id: 'tw-5-1', name: 'Deadlift', muscleGroup: 'Legs', setsReps: '3 × 5', weightKg: 130 },
        { id: 'tw-5-2', name: 'Leg press', muscleGroup: 'Legs', setsReps: '3 × 12', weightKg: 160 },
        { id: 'tw-5-3', name: 'Seated leg curl', muscleGroup: 'Legs', setsReps: '3 × 12', weightKg: 45 },
        { id: 'tw-5-4', name: 'Hip thrust', muscleGroup: 'Glutes', setsReps: '3 × 10', weightKg: 100 },
        { id: 'tw-5-5', name: 'Cable crunch', muscleGroup: 'Core', setsReps: '3 × 15', weightKg: 35 },
      ],
    },
    {
      dayIndex: 6,
      dayShort: 'Sat',
      dayName: 'Saturday',
      isRest: true,
      focus: 'Rest & Steps Target',
      durationMin: 0,
      exercises: [],
    },
  ],
};

const DEFAULT_FAVORITE_FOODS: FavoriteFood[] = [
  {
    id: 'fav-1',
    name: 'Avocado Toast & Eggs',
    serving: '1 serving · 240 g',
    kcal: 420,
    protein: 18,
    carbs: 34,
    fat: 24,
    fibre: 6,
  },
  {
    id: 'fav-2',
    name: 'Seared Salmon & Quinoa',
    serving: '1 bowl · 320 g',
    kcal: 510,
    protein: 40,
    carbs: 36,
    fat: 22,
    fibre: 5,
  },
  {
    id: 'fav-3',
    name: 'Greek Yogurt & Berries',
    serving: '1 bowl · 220 g',
    kcal: 290,
    protein: 24,
    carbs: 32,
    fat: 6,
    fibre: 4,
  },
  {
    id: 'fav-4',
    name: 'Grilled Chicken Rice Bowl',
    serving: '1 bowl · 350 g',
    kcal: 480,
    protein: 46,
    carbs: 52,
    fat: 8,
    fibre: 5,
  },
];

export const WEEK_OFFSETS = [-4, -3, -2, -1, 0, 1] as const;

export function getLocalTodayDate(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return getLocalTodayDate();
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, delta: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + delta);
}

export function getSundayOfWeek(d: Date): Date {
  return addDays(d, -d.getDay());
}

const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function formatOrdinalDay(day: number): string {
  const mod100 = day % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

export function formatRelativeDateLabel(
  dateISO: string,
  today: Date = getLocalTodayDate(),
  variant: 'short' | 'long' = 'short'
): string {
  const todayISO = toISODate(today);
  const yesterdayISO = toISODate(addDays(today, -1));
  if (dateISO === todayISO) return 'Today';
  if (dateISO === yesterdayISO) return 'Yesterday';
  const d = parseISODate(dateISO);
  const monthName = variant === 'long' ? MONTHS_LONG[d.getMonth()] : MONTHS_SHORT[d.getMonth()];
  return `${d.getDate()} ${monthName} ${d.getFullYear()}`;
}

export function formatDatedSectionTitle(
  dateISO: string,
  subject: string,
  today: Date = getLocalTodayDate()
): string {
  const todayISO = toISODate(today);
  const yesterdayISO = toISODate(addDays(today, -1));
  if (dateISO === todayISO) return `Today's ${subject}`;
  if (dateISO === yesterdayISO) return `Yesterday's ${subject}`;
  const d = parseISODate(dateISO);
  return `${d.getDate()} ${MONTHS_LONG[d.getMonth()]} ${subject}`;
}

export function formatRelativeDayLabel(dayNum: number, dateISO?: string): string {
  if (dateISO) return formatRelativeDateLabel(dateISO);
  const today = getLocalTodayDate();
  const todayISO = toISODate(today);
  const yesterdayISO = toISODate(addDays(today, -1));
  if (dayNum === today.getDate()) return 'Today';
  if (dayNum === addDays(today, -1).getDate()) return 'Yesterday';
  // Check surrounding 21 days for matching dayNum
  for (let offset = -14; offset <= 7; offset += 1) {
    const d = addDays(today, offset);
    if (d.getDate() === dayNum) {
      const iso = toISODate(d);
      if (iso === todayISO) return 'Today';
      if (iso === yesterdayISO) return 'Yesterday';
      return `${MONTHS_SHORT[d.getMonth()]} ${dayNum}`;
    }
  }
  return `${MONTHS_SHORT[today.getMonth()]} ${dayNum}`;
}

export function buildWeekDays(weekSunday: Date, today: Date): DaySummary[] {
  const todayISO = toISODate(today);
  return Array.from({ length: 7 }, (_, weekdayIdx) => {
    const date = addDays(weekSunday, weekdayIdx);
    const iso = toISODate(date);
    const dayNum = date.getDate();
    const isFuture = iso > todayISO;
    return {
      dayNum,
      dateISO: iso,
      monthIndex: date.getMonth(),
      year: date.getFullYear(),
      weekdayShort: WEEKDAY_SHORT_1[weekdayIdx],
      label: formatRelativeDateLabel(iso, today),
      workoutMinutes: isFuture ? 0 : SAMPLE_WORKOUT_MINS_BY_WEEKDAY[weekdayIdx] ?? 0,
      caloriesBurned: isFuture ? 0 : SAMPLE_WORKOUT_BURN_BY_WEEKDAY[weekdayIdx] ?? 0,
      kcalTarget: 2200,
    };
  });
}

function buildSeedWeightEntries(today: Date): WeightEntry[] {
  const weights = [68.5, 68.8, 69.4, 70.1, 70.9, 72.0];
  const photos = [true, false, true, false, true, false];
  return weights.map((weight, idx) => {
    const d = addDays(today, -idx * 7);
    return {
      id: `w-${idx + 1}`,
      dateISO: toISODate(d),
      dateLabel: d.toLocaleDateString('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }),
      shortDate: `${d.getDate()}/${d.getMonth() + 1}`,
      weight,
      hasPhoto: photos[idx],
    };
  });
}

function buildSeedMealsForToday(dateISO: string): MealEntry[] {
  return [
    {
      id: `m-${dateISO}-breakfast`,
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
      id: `m-${dateISO}-lunch`,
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
      id: `m-${dateISO}-snack`,
      slot: 'snack',
      title: 'Snack',
      itemsSummary: 'Almonds & iced protein latte',
      kcal: 340,
      protein: 24,
      carbs: 32,
      fat: 18,
      fibre: 4,
    },
  ];
}

function buildSeedMealPatternForWeekday(dateISO: string, weekdayIdx: number): MealEntry[] {
  // Sun(0), Mon(1), Tue(2), Thu(4): goal hit (~2020-2140 kcal -> solid check)
  // Wed(3): over target (~2480 kcal -> coral ring)
  // Fri(5): partial (~1540 kcal -> dark progress ring)
  // Sat(6): partial (~1890 kcal -> dark progress ring, also Yesterday when Today is Sun)
  if (weekdayIdx === 3) {
    return [
      {
        id: `m-${dateISO}-1`,
        slot: 'breakfast',
        title: 'Breakfast',
        itemsSummary: '3 eggs, avocado toast & latte',
        kcal: 640,
        protein: 34,
        carbs: 54,
        fat: 30,
        fibre: 8,
      },
      {
        id: `m-${dateISO}-2`,
        slot: 'lunch',
        title: 'Lunch',
        itemsSummary: 'Butter chicken rice bowl',
        kcal: 920,
        protein: 52,
        carbs: 98,
        fat: 34,
        fibre: 7,
      },
      {
        id: `m-${dateISO}-3`,
        slot: 'dinner',
        title: 'Dinner',
        itemsSummary: 'Loaded pasta & garlic bread',
        kcal: 920,
        protein: 38,
        carbs: 104,
        fat: 36,
        fibre: 6,
      },
    ];
  }
  if (weekdayIdx === 5) {
    return [
      {
        id: `m-${dateISO}-1`,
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
        id: `m-${dateISO}-2`,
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
        id: `m-${dateISO}-3`,
        slot: 'snack',
        title: 'Snack',
        itemsSummary: 'Greek yogurt & honey',
        kcal: 380,
        protein: 24,
        carbs: 42,
        fat: 12,
        fibre: 2,
      },
    ];
  }
  if (weekdayIdx === 6) {
    return [
      {
        id: `m-${dateISO}-1`,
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
        id: `m-${dateISO}-2`,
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
        id: `m-${dateISO}-3`,
        slot: 'dinner',
        title: 'Dinner',
        itemsSummary: 'Chicken stir-fry & veggies',
        kcal: 730,
        protein: 56,
        carbs: 64,
        fat: 22,
        fibre: 11,
      },
    ];
  }
  // Sun, Mon, Tue, Thu -> goal-hitting ~2040-2120 kcal
  const mains = [
    ['Paneer bhurji & roti', 620, 40, 56, 22, 8],
    ['Steak, sweet potato & greens', 780, 58, 66, 26, 9],
    ['Seared salmon & roasted potatoes', 720, 52, 64, 24, 9],
  ] as const;
  return [
    {
      id: `m-${dateISO}-1`,
      slot: 'breakfast',
      title: 'Breakfast',
      itemsSummary: 'Scrambled eggs & sourdough',
      kcal: 540,
      protein: 38,
      carbs: 48,
      fat: 20,
      fibre: 6,
    },
    {
      id: `m-${dateISO}-2`,
      slot: 'lunch',
      title: 'Lunch',
      itemsSummary: 'Turkey avocado wrap & whey',
      kcal: mains[weekdayIdx % 3][1] + 180,
      protein: mains[weekdayIdx % 3][2] + 14,
      carbs: mains[weekdayIdx % 3][3],
      fat: mains[weekdayIdx % 3][4],
      fibre: mains[weekdayIdx % 3][5],
    },
    {
      id: `m-${dateISO}-3`,
      slot: 'dinner',
      title: 'Dinner',
      itemsSummary: mains[(weekdayIdx + 1) % 3][0],
      kcal: mains[(weekdayIdx + 1) % 3][1],
      protein: mains[(weekdayIdx + 1) % 3][2],
      carbs: mains[(weekdayIdx + 1) % 3][3],
      fat: mains[(weekdayIdx + 1) % 3][4],
      fibre: mains[(weekdayIdx + 1) % 3][5],
    },
  ];
}

function buildSeedHistoryMaps(today: Date): {
  mealsByDate: Record<string, MealEntry[]>;
  workoutMinutesByDate: Record<string, number>;
  caloriesBurnedByDate: Record<string, number>;
} {
  const todayISO = toISODate(today);
  const currentSunday = getSundayOfWeek(today);
  const mealsByDate: Record<string, MealEntry[]> = {};
  const workoutMinutesByDate: Record<string, number> = {};
  const caloriesBurnedByDate: Record<string, number> = {};

  // Populate past 2 weeks (Sun-Sat) + up to Today in current week
  for (let weekOffset = -2; weekOffset <= 0; weekOffset += 1) {
    const weekSun = addDays(currentSunday, weekOffset * 7);
    for (let wd = 0; wd < 7; wd += 1) {
      const d = addDays(weekSun, wd);
      const iso = toISODate(d);
      if (iso > todayISO) continue;

      workoutMinutesByDate[iso] = SAMPLE_WORKOUT_MINS_BY_WEEKDAY[wd] ?? 0;
      caloriesBurnedByDate[iso] = SAMPLE_WORKOUT_BURN_BY_WEEKDAY[wd] ?? 0;

      if (iso === todayISO) {
        mealsByDate[iso] = buildSeedMealsForToday(iso);
      } else if (weekOffset >= -1) {
        mealsByDate[iso] = buildSeedMealPatternForWeekday(iso, wd);
      }
    }
  }

  return { mealsByDate, workoutMinutesByDate, caloriesBurnedByDate };
}

function buildWaterDaysForWeek(
  weekSunday: Date,
  today: Date,
  existingWater: WaterDay[],
  isInitial: boolean
): WaterDay[] {
  const todayISO = toISODate(today);
  return Array.from({ length: 7 }, (_, wd) => {
    const d = addDays(weekSunday, wd);
    const iso = toISODate(d);
    const dayNum = d.getDate();
    const prev = existingWater.find((w) => w.dateISO === iso);
    const isFuture = iso > todayISO;
    const defaultMl = isFuture ? 0 : isInitial ? SAMPLE_WATER_ML_BY_WEEKDAY[wd] ?? 1800 : 0;
    return {
      dayNum,
      dateISO: iso,
      short: WEEKDAY_SHORT_3[wd],
      label: formatRelativeDateLabel(iso, today),
      dateSub: `${MONTHS_SHORT[d.getMonth()]} ${dayNum}`,
      ml: prev ? prev.ml : defaultMl,
      lastAddedMl: prev ? prev.lastAddedMl : iso === todayISO && isInitial ? 250 : 0,
      isToday: iso === todayISO,
    };
  });
}

function buildInitialState(today: Date = getLocalTodayDate()): CalothrixStoreState {
  const todayISO = toISODate(today);
  const currentSunday = getSundayOfWeek(today);
  const { mealsByDate, workoutMinutesByDate, caloriesBurnedByDate } = buildSeedHistoryMaps(today);

  const waterDays = [
    ...buildWaterDaysForWeek(addDays(currentSunday, -7), today, [], true),
    ...buildWaterDaysForWeek(currentSunday, today, [], true),
  ];

  const mealsByDay: Record<number, MealEntry[]> = {};
  const workoutMinutesByDay: Record<number, number> = {};
  const caloriesBurnedByDay: Record<number, number> = {};
  for (const [iso, meals] of Object.entries(mealsByDate)) {
    mealsByDay[parseISODate(iso).getDate()] = meals;
  }
  for (const [iso, mins] of Object.entries(workoutMinutesByDate)) {
    workoutMinutesByDay[parseISODate(iso).getDate()] = mins;
  }
  for (const [iso, cals] of Object.entries(caloriesBurnedByDate)) {
    caloriesBurnedByDay[parseISODate(iso).getDate()] = cals;
  }

  return {
    lastTodayISO: todayISO,
    selectedDateISO: todayISO,
    selectedDay: today.getDate(),
    goals: {
      kcal: 2200,
      protein: 160,
      carbs: 220,
      fat: 70,
      fibre: 38,
      calorieGoalType: 'Fat loss',
      activityBonus: 'Include workout burn',
      workoutMinutes: 45,
      workoutBurnKcal: 400,
      weeklyWorkoutDays: 5,
      preferredSplit: 'Push / Pull / Legs',
      trainingDays: [false, true, true, true, true, true, false],
      weightStartKg: 72.0,
      weightGoalKg: 65.0,
      weightGoalType: 'Lose weight',
      weeklyPace: '0.5 kg / week',
      waterGoalMl: 2500,
      cupSizeMl: 250,
      hydrationUnit: 'Milliliters (ml)',
      workoutDayBoostMl: 500,
    },
    mealsByDate,
    mealsByDay,
    savedMeals: [],
    savedRecipes: [],
    customFoods: [],
    trainerConnected: true,
    trainerProfile: DEFAULT_TRAINER_PROFILE,
    trainerRecipes: DEFAULT_TRAINER_RECIPES,
    trainerWorkoutPlan: DEFAULT_TRAINER_WORKOUT_PLAN,
    trainerWorkoutNote: DEFAULT_TRAINER_WORKOUT_NOTE,
    favoriteFoods: DEFAULT_FAVORITE_FOODS,
    waterDays,
    weightEntries: buildSeedWeightEntries(today),
    measurements: DEFAULT_MEASUREMENTS,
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
    workoutMinutesByDate,
    caloriesBurnedByDate,
    workoutMinutesByDay,
    caloriesBurnedByDay,
    completedWorkoutDays: 6,
    streakDays: 7,
    userProfile: DEFAULT_USER_PROFILE,
    authCompleted: false,
  };
}

function buildFreshClientState(today: Date = getLocalTodayDate()): CalothrixStoreState {
  const todayISO = toISODate(today);
  const currentSunday = getSundayOfWeek(today);
  const waterDays = [
    ...buildWaterDaysForWeek(addDays(currentSunday, -7), today, [], false),
    ...buildWaterDaysForWeek(currentSunday, today, [], false),
  ];

  return {
    lastTodayISO: todayISO,
    selectedDateISO: todayISO,
    selectedDay: today.getDate(),
    goals: {
      kcal: 2200,
      protein: 160,
      carbs: 220,
      fat: 70,
      fibre: 32,
      calorieGoalType: 'Maintenance',
      activityBonus: 'Include workout burn',
      workoutMinutes: 45,
      workoutBurnKcal: 350,
      weeklyWorkoutDays: 4,
      preferredSplit: 'Full body',
      trainingDays: [false, true, true, false, true, true, false],
      weightStartKg: 72.0,
      weightGoalKg: 72.0,
      weightGoalType: 'Maintain weight',
      weeklyPace: '0.5 kg / week',
      waterGoalMl: 2500,
      cupSizeMl: 250,
      hydrationUnit: 'Milliliters (ml)',
      workoutDayBoostMl: 400,
    },
    mealsByDate: {},
    mealsByDay: {},
    savedMeals: [],
    savedRecipes: [],
    customFoods: [],
    trainerConnected: false,
    trainerProfile: DEFAULT_TRAINER_PROFILE,
    trainerRecipes: [],
    favoriteFoods: [],
    waterDays,
    weightEntries: [],
    measurements: [],
    trackedExercises: [],
    todayExercises: [],
    workoutMinutesByDate: {},
    caloriesBurnedByDate: {},
    workoutMinutesByDay: {},
    caloriesBurnedByDay: {},
    completedWorkoutDays: 0,
    streakDays: 0,
    workoutPlan: null,
    completedWorkoutsByDate: {},
    userProfile: {
      ...DEFAULT_USER_PROFILE,
      name: 'New Member',
      handle: '@member',
      email: '',
      plan: 'Calothrix Free',
      avatarUrl: '',
    },
    authCompleted: false,
    accountRole: 'client',
    isFreshClientAccount: true,
  };
}

function deriveNameFromEmail(email: string, fallback: string): string {
  const local = (email.split('@')[0] ?? '').trim();
  if (!local) return fallback;
  const formatted = local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((seg) => seg.charAt(0).toUpperCase() + seg.slice(1).toLowerCase())
    .join(' ');
  return formatted || fallback;
}

function rollStoreToToday(
  parsed: Partial<CalothrixStoreState>,
  today: Date
): CalothrixStoreState {
  const isFresh = Boolean(parsed.isFreshClientAccount);
  const seed = isFresh ? buildFreshClientState(today) : buildInitialState(today);
  const todayISO = toISODate(today);
  const isSameCalendarDay = parsed.lastTodayISO === todayISO;
  const hasISOMigration = !!parsed.mealsByDate || isFresh;

  // Migrate mealsByDate from seed + existing mealsByDate or legacy mealsByDay
  const mealsByDate: Record<string, MealEntry[]> = {
    ...(isFresh ? {} : seed.mealsByDate ?? {}),
    ...(parsed.mealsByDate ?? {}),
  };

  if (!hasISOMigration && parsed.mealsByDay) {
    // Map legacy dayNums (6..13) into their real dates in current/prev week
    for (let offset = -14; offset <= 0; offset += 1) {
      const d = addDays(today, offset);
      const iso = toISODate(d);
      const legacy = parsed.mealsByDay[d.getDate()];
      if (legacy && legacy.length > 0) {
        mealsByDate[iso] = legacy;
      }
    }
  }

  const workoutMinutesByDate: Record<string, number> = {
    ...(isFresh ? {} : seed.workoutMinutesByDate ?? {}),
    ...(parsed.workoutMinutesByDate ?? {}),
  };
  const caloriesBurnedByDate: Record<string, number> = {
    ...(isFresh ? {} : seed.caloriesBurnedByDate ?? {}),
    ...(parsed.caloriesBurnedByDate ?? {}),
  };

  // Preserve waterDays across last week + current week + any extra ISO entries
  const prevWaterList = parsed.waterDays ?? [];
  const currentSunday = getSundayOfWeek(today);
  const baseWaterDays = [
    ...buildWaterDaysForWeek(addDays(currentSunday, -7), today, prevWaterList, !isFresh && !hasISOMigration),
    ...buildWaterDaysForWeek(currentSunday, today, prevWaterList, !isFresh && !hasISOMigration),
  ];
  // Merge any extra water days outside the 2-week range if user logged them
  const seenWaterISO = new Set(baseWaterDays.map((w) => w.dateISO));
  const extraWaterDays = prevWaterList
    .filter((w) => w.dateISO && !seenWaterISO.has(w.dateISO))
    .map((w) => ({
      ...w,
      label: formatRelativeDateLabel(w.dateISO, today),
      isToday: w.dateISO === todayISO,
    }));

  // Update legacy default weight entry dates if user hasn't logged custom weights
  let weightEntries = parsed.weightEntries ?? seed.weightEntries;
  if (
    !isFresh &&
    !hasISOMigration &&
    weightEntries.length === 6 &&
    weightEntries[0]?.id === 'w-1' &&
    weightEntries[0]?.dateISO === '2026-12-12'
  ) {
    weightEntries = seed.weightEntries;
  }

  const resolvedSelectedDateISO =
    isSameCalendarDay && parsed.selectedDateISO && parsed.selectedDateISO <= todayISO
      ? parsed.selectedDateISO
      : todayISO;
  const resolvedSelectedDay = parseISODate(resolvedSelectedDateISO).getDate();

  return {
    ...seed,
    ...parsed,
    lastTodayISO: todayISO,
    selectedDateISO: resolvedSelectedDateISO,
    selectedDay: resolvedSelectedDay,
    mealsByDate,
    waterDays: [...baseWaterDays, ...extraWaterDays],
    weightEntries,
    workoutMinutesByDate,
    caloriesBurnedByDate,
    trainerConnected: parsed.trainerConnected ?? seed.trainerConnected,
    trainerProfile: parsed.trainerProfile ?? seed.trainerProfile,
    trainerRecipes: parsed.trainerRecipes ?? seed.trainerRecipes,
    trainerWorkoutPlan: parsed.trainerWorkoutPlan ?? seed.trainerWorkoutPlan,
    trainerWorkoutNote: parsed.trainerWorkoutNote ?? seed.trainerWorkoutNote,
    favoriteFoods: parsed.favoriteFoods ?? seed.favoriteFoods,
    userProfile: (() => {
      const merged = { ...DEFAULT_USER_PROFILE, ...(parsed.userProfile || {}) };
      if (merged.avatarUrl && merged.avatarUrl.includes('lh3.googleusercontent.com/aida/')) {
        merged.avatarUrl = '';
      }
      return merged;
    })(),
    goals: { ...seed.goals, ...(parsed.goals || {}) },
    authCompleted: parsed.authCompleted ?? false,
    accountRole: parsed.accountRole ?? 'client',
    coachInfo: parsed.coachInfo,
    isFreshClientAccount: isFresh,
    isNewCoachWorkspace: parsed.isNewCoachWorkspace,
  };
}

function normalizeLegacyTerms(state: CalothrixStoreState): CalothrixStoreState {
  const swap = (s: string) =>
    s.replace(/\bHypertrophy\b/g, 'Muscle Gain').replace(/\bhypertrophy\b/g, 'muscle gain');

  return {
    ...state,
    coachInfo: state.coachInfo
      ? {
          ...state.coachInfo,
          specialties: state.coachInfo.specialties.map(swap),
        }
      : state.coachInfo,
    trainerRecipes: (state.trainerRecipes ?? DEFAULT_TRAINER_RECIPES).map((tr) => ({
      ...tr,
      imageUrl:
        tr.imageUrl ??
        matchSeedRecipeImage(
          `${tr.id} ${tr.name}`,
          tr.slot === 'breakfast' ? 'breakfast' : tr.slot === 'snack' ? 'snack' : 'lunch-dinner'
        ),
    })),
    workoutPlan: state.workoutPlan
      ? {
          ...state.workoutPlan,
          days: state.workoutPlan.days.map((d) => ({
            ...d,
            focus: swap(d.focus),
          })),
        }
      : state.workoutPlan,
  };
}

function loadStoredState(): CalothrixStoreState {
  const today = getLocalTodayDate();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return buildInitialState(today);
    const parsed = JSON.parse(raw) as Partial<CalothrixStoreState>;
    return normalizeLegacyTerms(rollStoreToToday(parsed, today));
  } catch {
    return buildInitialState(today);
  }
}

interface NavigationOptions {
  nutritionTab?: NutritionTab;
  activityTab?: ActivityTab;
  progressTab?: ProgressTab;
  timeframe?: TimeframeRange;
  todaySlide?: number;
  diarySlot?: MealSlot;
  libraryTab?: FoodLibraryTab;
  mealSlot?: MealSlot | null;
  returnTo?: AppPage;
}

interface CalothrixContextValue {
  activePage: AppPage;
  activityReturnPage: AppPage;
  nutritionReturnPage: AppPage;
  weightReturnPage: AppPage;
  logWeightReturnPage: AppPage;
  navigateTo: (page: AppPage, options?: NavigationOptions) => void;
  progressTab: ProgressTab;
  setProgressTab: (tab: ProgressTab) => void;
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

  todayDate: Date;
  todayISO: string;
  weekPages: DaySummary[][];
  days: DaySummary[];
  diaryDays: DaySummary[];
  selectedDateISO: string;
  setSelectedDateISO: (dateISO: string) => void;
  selectedDay: number;
  setSelectedDay: (day: number) => void;
  getDayStreakInfo: (dateISO: string) => DayStreakInfo;
  goals: CalothrixGoals;
  updateGoals: (patch: Partial<CalothrixGoals>) => void;

  // Nutrition
  mealsByDate: Record<string, MealEntry[]>;
  mealsByDay: Record<number, MealEntry[]>;
  currentDayMeals: MealEntry[];
  nutritionTotals: {
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
    fibre: number;
  };
  logMeal: (
    meal: Omit<MealEntry, 'id'>,
    options?: { silent?: boolean; dateISO?: string }
  ) => string;
  removeMeal: (mealId: string) => void;
  repeatPreviousDaySlot: (slot: MealSlot) => void;
  clearMealSlot: (slot: MealSlot) => void;
  savedMeals: SavedMeal[];
  addSavedMeal: (meal: Omit<SavedMeal, 'id'>) => SavedMeal;
  saveMealSlot: (slot: MealSlot) => void;
  saveSelectedMeals: (items: MealEntry[]) => void;
  removeSavedMeal: (id: string) => void;
  savedRecipes: SavedRecipe[];
  addSavedRecipe: (recipe: Omit<SavedRecipe, 'id'>) => SavedRecipe;
  removeSavedRecipe: (id: string) => void;
  customFoods: CustomFood[];
  addCustomFood: (food: Omit<CustomFood, 'id'>) => CustomFood;
  removeCustomFood: (id: string) => void;
  trainerConnected: boolean;
  trainerProfile: TrainerProfile;
  trainerRecipes: TrainerRecipe[];
  trainerWorkoutPlan: WorkoutPlan;
  trainerWorkoutNote: string;
  connectTrainer: (inviteCode?: string) => void;
  disconnectTrainer: () => void;
  syncTrainerWorkoutPlan: (plan: WorkoutPlan, coachNote?: string) => void;
  addTrainerRecipe: (recipe: Omit<TrainerRecipe, 'id'>) => void;
  syncPrescribedMealsToClient: (
    meals: Array<{
      id: string;
      recipeId?: string;
      slot: MealSlot;
      title: string;
      itemsSummary: string;
      imageUrl?: string;
      prepMinutes?: number;
      serving?: string;
      prepSteps?: string[];
      youtubeUrl?: string;
      kcal: number;
      protein: number;
      carbs: number;
      fat: number;
      fibre: number;
      coachTip?: string;
    }>
  ) => void;
  favoriteFoods: FavoriteFood[];
  toggleFavoriteFood: (food: Omit<FavoriteFood, 'id'>) => void;
  removeFavoriteFood: (id: string) => void;
  isFoodFavorited: (name: string) => boolean;

  // Water
  waterDays: WaterDay[];
  activeWaterDay: WaterDay;
  addWater: (ml: number, dayNum?: number) => void;
  undoWater: (dayNum?: number) => void;

  // Weight & Measurements
  weightEntries: WeightEntry[];
  latestWeight: number;
  addWeightEntry: (weight: number, dateISO: string, photoDataUrl?: string) => void;
  toggleWeightPhoto: (id: string) => void;
  attachWeightPhoto: (id: string, photoDataUrl: string) => void;
  measurements: BodyMeasurement[];
  updateMeasurement: (id: string, value: number) => void;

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
    dateISO?: string;
    completedSummary?: CompletedWorkoutSummary;
  }) => void;
  completedWorkoutsByDate: Record<string, CompletedWorkoutSummary>;
  workoutMinutesByDate: Record<string, number>;
  caloriesBurnedByDate: Record<string, number>;
  workoutMinutesByDay: Record<number, number>;
  caloriesBurnedByDay: Record<number, number>;
  completedWorkoutDays: number;
  streakDays: number;
  workoutPlan: WorkoutPlan | null;
  saveWorkoutPlan: (plan: WorkoutPlan, options?: { silent?: boolean }) => void;
  workoutSubView: 'setup' | 'ask-ai' | 'connect-trainer' | 'active-session';
  setWorkoutSubView: (view: 'setup' | 'ask-ai' | 'connect-trainer' | 'active-session') => void;
  todayTrainerOpen: boolean;
  setTodayTrainerOpen: (open: boolean) => void;

  // Global overlays & feedback
  plusSheetOpen: boolean;
  setPlusSheetOpen: (open: boolean) => void;
  mealModalTitle: string;
  mealModalSlot: MealSlot | null;
  mealModalMode: QuickActionMode;
  mealModalTab: FoodLibraryTab;
  mealReturnPage: AppPage;
  openMealLogger: (options?: {
    title?: string;
    slot?: MealSlot | null;
    mode?: QuickActionMode;
    tab?: FoodLibraryTab;
  }) => void;
  closeMealLogger: () => void;
  profileOpen: boolean;
  setProfileOpen: (open: boolean) => void;
  proModalOpen: boolean;
  setProModalOpen: (open: boolean) => void;
  userProfile: UserProfile;
  updateUserProfile: (patch: Partial<UserProfile>) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  resetDemoData: () => void;

  // Onboarding & Auth gate
  isAuthenticated: boolean;
  accountRole: 'client' | 'coach';
  coachInfo: CoachProfileInfo;
  isNewCoachWorkspace: boolean;
  clearNewCoachWorkspaceFlag: () => void;
  updateCoachInfo: (patch: Partial<CoachProfileInfo>) => void;
  authStep: AuthFlowStep;
  setAuthStep: (step: AuthFlowStep) => void;
  completeAuth: (options?: {
    isNewAccount?: boolean;
    name?: string;
    email?: string;
    avatarUrl?: string;
    plan?: string;
    role?: 'client' | 'coach';
    coachInfo?: Partial<CoachProfileInfo>;
    gender?: UserProfile['gender'];
    height?: string;
    units?: UserProfile['units'];
    activityLevel?: string;
    weightKg?: number;
    trainerCode?: string;
    goalsPatch?: Partial<CalothrixGoals>;
    toast?: string;
  }) => void;
  signOut: () => void;
}

const CalothrixContext = createContext<CalothrixContextValue | null>(null);

export function CalothrixProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<CalothrixStoreState>(loadStoredState);
  const [activePage, setActivePage] = useState<AppPage>('today');
  const [activityReturnPage, setActivityReturnPage] = useState<AppPage>('workout');
  const [nutritionReturnPage, setNutritionReturnPage] = useState<AppPage>('today');
  const [weightReturnPage, setWeightReturnPage] = useState<AppPage>('today');
  const [logWeightReturnPage, setLogWeightReturnPage] = useState<AppPage>('progress');
  const [workoutSubView, setWorkoutSubView] = useState<'setup' | 'ask-ai' | 'connect-trainer' | 'active-session'>('setup');
  const [todayTrainerOpen, setTodayTrainerOpen] = useState(false);
  const [progressTab, setProgressTab] = useState<ProgressTab>('overview');
  const [nutritionTab, setNutritionTab] = useState<NutritionTab>('all');
  const [activityTab, setActivityTab] = useState<ActivityTab>('volume');
  const [todaySlide, setTodaySlide] = useState<number>(0);
  const [diaryFocusSlot, setDiaryFocusSlot] = useState<MealSlot | null>(null);
  const [timeframe, setTimeframe] = useState<TimeframeRange>('day');
  const [weightRange, setWeightRange] = useState<WeightRange>('1 Month');

  const [plusSheetOpen, setPlusSheetOpen] = useState(false);
  const [mealModalTitle, setMealModalTitle] = useState('Add food');
  const [mealModalSlot, setMealModalSlot] = useState<MealSlot | null>('breakfast');
  const [mealModalMode, setMealModalMode] = useState<QuickActionMode>('log-food');
  const [mealModalTab, setMealModalTab] = useState<FoodLibraryTab>(0);
  const [mealReturnPage, setMealReturnPage] = useState<AppPage>('nutrition');
  const [profileOpen, setProfileOpen] = useState(false);
  const [proModalOpen, setProModalOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [authStep, setAuthStep] = useState<AuthFlowStep>('welcome');

  const todayDate = useMemo(() => {
    const iso = store.lastTodayISO;
    if (iso) {
      const [y, m, d] = iso.split('-').map(Number);
      if (y && m && d) return new Date(y, m - 1, d);
    }
    return getLocalTodayDate();
  }, [store.lastTodayISO]);

  const todayISO = useMemo(() => toISODate(todayDate), [todayDate]);
  const selectedDateISO =
    store.selectedDateISO && store.selectedDateISO <= todayISO ? store.selectedDateISO : todayISO;

  // All 6 Sunday-to-Saturday weeks (4 past weeks, current week, next week)
  const weekPages = useMemo(() => {
    const currentSunday = getSundayOfWeek(todayDate);
    return WEEK_OFFSETS.map((offset) =>
      buildWeekDays(addDays(currentSunday, offset * 7), todayDate)
    );
  }, [todayDate]);

  // Active Sunday-to-Saturday week containing selectedDateISO
  const activeWeekDays = useMemo(() => {
    const selSun = getSundayOfWeek(parseISODate(selectedDateISO));
    return buildWeekDays(selSun, todayDate);
  }, [selectedDateISO, todayDate]);

  // Extended day list for DailyDiaryPage so swiping left from Sunday crosses cleanly into last week's Saturday
  const diaryDays = useMemo(() => {
    const currentSunday = getSundayOfWeek(todayDate);
    const startOffset = -2;
    const endOffset = 0;
    const result: DaySummary[] = [];
    for (let w = startOffset; w <= endOffset; w += 1) {
      result.push(...buildWeekDays(addDays(currentSunday, w * 7), todayDate));
    }
    // Include days only up to Today (unless selectedDateISO is in the future)
    const maxISO = selectedDateISO > todayISO ? selectedDateISO : todayISO;
    const filtered = result.filter((d) => d.dateISO <= maxISO);
    // If user selected a day even earlier than 2 weeks ago, prepend its week
    if (!filtered.some((d) => d.dateISO === selectedDateISO)) {
      return [...activeWeekDays, ...filtered];
    }
    return filtered;
  }, [todayDate, todayISO, selectedDateISO, activeWeekDays]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
      if (store.authCompleted && store.userProfile?.email) {
        const emailKey = store.userProfile.email.trim().toLowerCase();
        if (emailKey) {
          if (store.accountRole === 'coach') {
            const rawCoaches = window.localStorage.getItem(COACH_PROFILES_KEY);
            const coachMap = rawCoaches ? (JSON.parse(rawCoaches) as Record<string, unknown>) : {};
            coachMap[emailKey] = {
              userProfile: store.userProfile,
              coachInfo: store.coachInfo,
            };
            window.localStorage.setItem(COACH_PROFILES_KEY, JSON.stringify(coachMap));
          } else {
            const rawClients = window.localStorage.getItem(CLIENT_ACCOUNTS_KEY);
            const clientMap = rawClients ? (JSON.parse(rawClients) as Record<string, unknown>) : {};
            clientMap[emailKey] = store;
            window.localStorage.setItem(CLIENT_ACCOUNTS_KEY, JSON.stringify(clientMap));
          }
        }
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [store]);

  // Automatically advance to the new day at midnight or when tab regains focus
  useEffect(() => {
    const checkDateRollover = () => {
      const nowToday = getLocalTodayDate();
      const nowISO = toISODate(nowToday);
      setStore((prev) => {
        if (prev.lastTodayISO === nowISO) return prev;
        return rollStoreToToday(prev, nowToday);
      });
    };

    const timer = window.setInterval(checkDateRollover, 30000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') checkDateRollover();
    };
    window.addEventListener('focus', checkDateRollover);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', checkDateRollover);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const showToast = (msg: string) => setToastMessage(msg);

  const navigateTo = (page: AppPage, options?: NavigationOptions) => {
    setTodayTrainerOpen(false);
    if (options?.nutritionTab) setNutritionTab(options.nutritionTab);
    if (options?.activityTab) setActivityTab(options.activityTab);
    if (options?.progressTab) setProgressTab(options.progressTab);
    if (options?.timeframe) setTimeframe(options.timeframe);
    if (typeof options?.todaySlide === 'number') setTodaySlide(options.todaySlide);
    if (page === 'diary') {
      setDiaryFocusSlot(options?.diarySlot ?? null);
    }
    if (page === 'nutrition') {
      if (options?.returnTo) {
        setNutritionReturnPage(options.returnTo);
      } else if (activePage === 'progress' || activePage === 'today' || activePage === 'diary') {
        setNutritionReturnPage(activePage);
      } else if (activePage !== 'nutrition') {
        setNutritionReturnPage('today');
      }
    }
    if (page === 'add-food') {
      setMealModalSlot(options?.mealSlot ?? 'breakfast');
      setMealModalMode('log-food');
      setMealModalTitle('Add food');
      setMealModalTab(options?.libraryTab ?? 0);
      setMealReturnPage('today');
    }
    if (page === 'workout') {
      setWorkoutSubView('setup');
    }
    if (page === 'activity') {
      if (options?.returnTo) {
        setActivityReturnPage(options.returnTo);
      } else if (activePage === 'workout' || activePage === 'today' || activePage === 'progress') {
        setActivityReturnPage(activePage);
      }
    }
    if (page === 'weight') {
      if (options?.returnTo && options.returnTo !== 'weight' && options.returnTo !== 'log-weight') {
        setWeightReturnPage(options.returnTo);
      } else if (activePage === 'progress' || activePage === 'today') {
        setWeightReturnPage(activePage);
      } else if (activePage !== 'weight' && activePage !== 'log-weight') {
        setWeightReturnPage('today');
      }
    }
    if (page === 'log-weight') {
      if (options?.returnTo) {
        setLogWeightReturnPage(options.returnTo);
      } else if (activePage !== 'log-weight') {
        setLogWeightReturnPage(activePage);
      }
    }
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const setSelectedDateISO = (dateISO: string) => {
    if (dateISO > todayISO) return;
    const d = parseISODate(dateISO);
    setStore((prev) => ({
      ...prev,
      selectedDateISO: dateISO,
      selectedDay: d.getDate(),
    }));
  };

  const setSelectedDay = (day: number) => {
    // Prefer match inside activeWeekDays, then all weekPages, then current month
    const matchInActive = activeWeekDays.find((d) => d.dayNum === day);
    const matchInAnyWeek = weekPages.flat().find((d) => d.dayNum === day);
    const targetISO =
      matchInActive?.dateISO ??
      matchInAnyWeek?.dateISO ??
      toISODate(new Date(todayDate.getFullYear(), todayDate.getMonth(), day));
    setSelectedDateISO(targetISO);
  };

  const updateGoals = (patch: Partial<CalothrixGoals>) => {
    setStore((prev) => ({
      ...prev,
      goals: { ...prev.goals, ...patch },
    }));
  };

  const mealsByDate = store.mealsByDate ?? {};

  // Backward-compatible dayNum map scoped to activeWeekDays
  const mealsByDay = useMemo(() => {
    const map: Record<number, MealEntry[]> = { ...store.mealsByDay };
    for (const d of weekPages.flat()) {
      if (mealsByDate[d.dateISO]) {
        map[d.dayNum] = mealsByDate[d.dateISO];
      }
    }
    return map;
  }, [store.mealsByDay, weekPages, mealsByDate]);

  const workoutMinutesByDate = store.workoutMinutesByDate ?? {};
  const caloriesBurnedByDate = store.caloriesBurnedByDate ?? {};

  const workoutMinutesByDay = useMemo(() => {
    const map: Record<number, number> = { ...store.workoutMinutesByDay };
    for (const d of activeWeekDays) {
      map[d.dayNum] = workoutMinutesByDate[d.dateISO] ?? d.workoutMinutes ?? 0;
    }
    return map;
  }, [store.workoutMinutesByDay, activeWeekDays, workoutMinutesByDate]);

  const caloriesBurnedByDay = useMemo(() => {
    const map: Record<number, number> = { ...store.caloriesBurnedByDay };
    for (const d of activeWeekDays) {
      map[d.dayNum] = caloriesBurnedByDate[d.dateISO] ?? d.caloriesBurned ?? 0;
    }
    return map;
  }, [store.caloriesBurnedByDay, activeWeekDays, caloriesBurnedByDate]);

  const currentDayMeals = useMemo(() => {
    return mealsByDate[selectedDateISO] ?? [];
  }, [mealsByDate, selectedDateISO]);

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

  const getDayStreakInfo = (dateISO: string): DayStreakInfo => {
    if (dateISO > todayISO) {
      return { status: 'empty', progress: 0, kcal: 0 };
    }
    const meals = mealsByDate[dateISO] ?? [];
    const kcal = meals.reduce((sum, m) => sum + m.kcal, 0);
    if (kcal <= 0) {
      return { status: 'empty', progress: 0, kcal: 0 };
    }
    const goal = Math.max(1, store.goals.kcal);
    if (kcal >= goal * 0.8) {
      return { status: 'complete', progress: 1, kcal };
    }
    return {
      status: 'partial',
      progress: Math.max(0.14, Math.min(0.79, kcal / goal)),
      kcal,
    };
  };

  const logMeal = (
    meal: Omit<MealEntry, 'id'>,
    options?: { silent?: boolean; dateISO?: string }
  ): string => {
    const newEntry: MealEntry = {
      ...meal,
      id: `meal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setStore((prev) => {
      const targetISO = options?.dateISO ?? prev.selectedDateISO ?? todayISO;
      const existing = prev.mealsByDate?.[targetISO] ?? [];
      const updated = [...existing, newEntry];
      return {
        ...prev,
        mealsByDate: {
          ...(prev.mealsByDate ?? {}),
          [targetISO]: updated,
        },
        mealsByDay: {
          ...prev.mealsByDay,
          [parseISODate(targetISO).getDate()]: updated,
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
      const targetISO = prev.selectedDateISO ?? todayISO;
      const existing = prev.mealsByDate?.[targetISO] ?? [];
      const updated = existing.filter((m) => m.id !== mealId);
      return {
        ...prev,
        mealsByDate: {
          ...(prev.mealsByDate ?? {}),
          [targetISO]: updated,
        },
        mealsByDay: {
          ...prev.mealsByDay,
          [parseISODate(targetISO).getDate()]: updated,
        },
      };
    });
  };

  const repeatPreviousDaySlot = (slot: MealSlot) => {
    const prevISO = toISODate(addDays(parseISODate(selectedDateISO), -1));
    const prevMeals = (mealsByDate[prevISO] ?? []).filter((m) => m.slot === slot);
    if (prevMeals.length === 0) return;

    const copied: MealEntry[] = prevMeals.map((m, idx) => ({
      ...m,
      id: `meal-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    }));

    setStore((prev) => {
      const targetISO = prev.selectedDateISO ?? todayISO;
      const existing = prev.mealsByDate?.[targetISO] ?? [];
      const updated = [...existing, ...copied];
      return {
        ...prev,
        mealsByDate: {
          ...(prev.mealsByDate ?? {}),
          [targetISO]: updated,
        },
        mealsByDay: {
          ...prev.mealsByDay,
          [parseISODate(targetISO).getDate()]: updated,
        },
      };
    });

    const totalKcal = copied.reduce((sum, m) => sum + m.kcal, 0);
    const slotLabel = slot === 'snack' ? 'Snacks' : slot.charAt(0).toUpperCase() + slot.slice(1);
    showToast(`Logged yesterday's ${slotLabel} (+${totalKcal} cal)`);
  };

  const clearMealSlot = (slot: MealSlot) => {
    setStore((prev) => {
      const targetISO = prev.selectedDateISO ?? todayISO;
      const existing = prev.mealsByDate?.[targetISO] ?? [];
      const updated = existing.filter((m) => m.slot !== slot);
      return {
        ...prev,
        mealsByDate: {
          ...(prev.mealsByDate ?? {}),
          [targetISO]: updated,
        },
        mealsByDay: {
          ...prev.mealsByDay,
          [parseISODate(targetISO).getDate()]: updated,
        },
      };
    });
    const slotLabel = slot === 'snack' ? 'Snacks' : slot.charAt(0).toUpperCase() + slot.slice(1);
    showToast(`Cleared ${slotLabel}`);
  };

  const saveMealSlot = (slot: MealSlot) => {
    const slotMeals = (mealsByDate[selectedDateISO] ?? []).filter((m) => m.slot === slot);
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

  const addSavedMeal = (meal: Omit<SavedMeal, 'id'>): SavedMeal => {
    const entry: SavedMeal = {
      ...meal,
      id: `saved-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setStore((prev) => ({
      ...prev,
      savedMeals: [entry, ...(prev.savedMeals ?? [])],
    }));
    showToast(`Saved “${entry.name}” to My meals`);
    return entry;
  };

  const removeSavedMeal = (id: string) => {
    setStore((prev) => ({
      ...prev,
      savedMeals: (prev.savedMeals ?? []).filter((s) => s.id !== id),
    }));
    showToast('Removed from My meals');
  };

  const addSavedRecipe = (recipe: Omit<SavedRecipe, 'id'>): SavedRecipe => {
    const entry: SavedRecipe = {
      ...recipe,
      id: `recipe-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setStore((prev) => ({
      ...prev,
      savedRecipes: [entry, ...(prev.savedRecipes ?? [])],
    }));
    showToast(`Saved “${entry.name}” to My recipes`);
    return entry;
  };

  const removeSavedRecipe = (id: string) => {
    setStore((prev) => ({
      ...prev,
      savedRecipes: (prev.savedRecipes ?? []).filter((r) => r.id !== id),
    }));
    showToast('Removed from My recipes');
  };

  const addCustomFood = (food: Omit<CustomFood, 'id'>): CustomFood => {
    const entry: CustomFood = {
      ...food,
      id: `food-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setStore((prev) => ({
      ...prev,
      customFoods: [entry, ...(prev.customFoods ?? [])],
    }));
    showToast(`Saved “${entry.name}” to My foods`);
    return entry;
  };

  const removeCustomFood = (id: string) => {
    setStore((prev) => ({
      ...prev,
      customFoods: (prev.customFoods ?? []).filter((f) => f.id !== id),
    }));
    showToast('Removed from My foods');
  };

  const userProfile = store.userProfile ?? DEFAULT_USER_PROFILE;

  const updateUserProfile = (patch: Partial<UserProfile>) => {
    setStore((prev) => ({
      ...prev,
      userProfile: {
        ...(prev.userProfile ?? DEFAULT_USER_PROFILE),
        ...patch,
      },
    }));
  };

  const trainerConnected = store.trainerConnected ?? true;
  const trainerProfile = store.trainerProfile ?? DEFAULT_TRAINER_PROFILE;
  const trainerRecipes = store.trainerRecipes ?? DEFAULT_TRAINER_RECIPES;
  const trainerWorkoutPlan = store.trainerWorkoutPlan ?? DEFAULT_TRAINER_WORKOUT_PLAN;
  const trainerWorkoutNote = store.trainerWorkoutNote ?? DEFAULT_TRAINER_WORKOUT_NOTE;
  const favoriteFoods = store.favoriteFoods ?? DEFAULT_FAVORITE_FOODS;

  const connectTrainer = (inviteCode?: string) => {
    const normalized = inviteCode?.trim().toUpperCase();
    setStore((prev) => ({
      ...prev,
      trainerConnected: true,
      trainerProfile: prev.trainerProfile ?? DEFAULT_TRAINER_PROFILE,
      trainerRecipes:
        prev.trainerRecipes && prev.trainerRecipes.length > 0
          ? prev.trainerRecipes
          : DEFAULT_TRAINER_RECIPES,
      trainerWorkoutPlan: prev.trainerWorkoutPlan ?? DEFAULT_TRAINER_WORKOUT_PLAN,
      trainerWorkoutNote: prev.trainerWorkoutNote ?? DEFAULT_TRAINER_WORKOUT_NOTE,
    }));
    showToast(
      normalized
        ? `Connected with trainer code ${normalized}`
        : `Connected with ${trainerProfile.name}`
    );
  };

  const disconnectTrainer = () => {
    setStore((prev) => ({
      ...prev,
      trainerConnected: false,
    }));
    showToast('Disconnected from trainer');
  };

  const syncTrainerWorkoutPlan = (plan: WorkoutPlan, coachNote?: string) => {
    setStore((prev) => ({
      ...prev,
      trainerConnected: true,
      trainerProfile: prev.trainerProfile ?? DEFAULT_TRAINER_PROFILE,
      trainerWorkoutPlan: plan,
      trainerWorkoutNote:
        coachNote !== undefined ? coachNote : prev.trainerWorkoutNote ?? DEFAULT_TRAINER_WORKOUT_NOTE,
    }));
  };

  const addTrainerRecipe = (recipe: Omit<TrainerRecipe, 'id'>) => {
    setStore((prev) => {
      const current = prev.trainerRecipes ?? DEFAULT_TRAINER_RECIPES;
      const existingIdx = current.findIndex(
        (r) => r.name.trim().toLowerCase() === recipe.name.trim().toLowerCase()
      );
      if (existingIdx >= 0) {
        const updated = current.map((r, i) =>
          i === existingIdx ? { ...r, ...recipe } : r
        );
        return {
          ...prev,
          trainerConnected: true,
          trainerProfile: prev.trainerProfile ?? DEFAULT_TRAINER_PROFILE,
          trainerRecipes: updated,
        };
      }
      const newItem: TrainerRecipe = {
        ...recipe,
        id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      };
      return {
        ...prev,
        trainerConnected: true,
        trainerProfile: prev.trainerProfile ?? DEFAULT_TRAINER_PROFILE,
        trainerRecipes: [newItem, ...current],
      };
    });
  };

  const syncPrescribedMealsToClient = (
    meals: Array<{
      id: string;
      recipeId?: string;
      slot: MealSlot;
      title: string;
      itemsSummary: string;
      imageUrl?: string;
      prepMinutes?: number;
      serving?: string;
      prepSteps?: string[];
      youtubeUrl?: string;
      kcal: number;
      protein: number;
      carbs: number;
      fat: number;
      fibre: number;
      coachTip?: string;
    }>
  ) => {
    const nextRecipes: TrainerRecipe[] = meals.map((m, idx) => {
      const slotName = m.slot.charAt(0).toUpperCase() + m.slot.slice(1);
      const proteinRatio = (m.protein * 4) / Math.max(1, m.kcal);
      const macroFocus =
        m.protein >= 28 || proteinRatio >= 0.28
          ? 'High protein'
          : m.kcal <= 290
          ? 'Light & crisp'
          : m.carbs >= 45
          ? 'Energy & protein'
          : 'Balanced meal';
      const resolvedImage =
        m.imageUrl !== undefined
          ? m.imageUrl
          : matchSeedRecipeImage(`${m.recipeId ?? ''} ${m.title}`);
      return {
        id: m.id || `tr-${m.slot}-${idx + 1}-${Date.now()}`,
        slot: m.slot,
        tag: `${slotName} · ${macroFocus}`,
        name: m.title,
        coachNote: m.coachTip ? `${m.itemsSummary} · ${m.coachTip}` : m.itemsSummary,
        serving: m.serving || '1 meal',
        imageUrl: resolvedImage,
        ingredientsSummary: m.itemsSummary,
        prepSteps: m.prepSteps,
        youtubeUrl: m.youtubeUrl,
        kcal: m.kcal,
        protein: m.protein,
        carbs: m.carbs,
        fat: m.fat,
        fibre: m.fibre,
      };
    });
    setStore((prev) => ({
      ...prev,
      trainerConnected: true,
      trainerProfile: prev.trainerProfile ?? DEFAULT_TRAINER_PROFILE,
      trainerRecipes: nextRecipes,
    }));
  };

  const isFoodFavorited = (name: string) => {
    const normalized = name.trim().toLowerCase();
    return favoriteFoods.some((f) => f.name.trim().toLowerCase() === normalized);
  };

  const toggleFavoriteFood = (food: Omit<FavoriteFood, 'id'>) => {
    const normalized = food.name.trim().toLowerCase();
    const existing = favoriteFoods.find((f) => f.name.trim().toLowerCase() === normalized);
    if (existing) {
      setStore((prev) => ({
        ...prev,
        favoriteFoods: (prev.favoriteFoods ?? DEFAULT_FAVORITE_FOODS).filter(
          (f) => f.id !== existing.id
        ),
      }));
      showToast(`Removed “${food.name}” from My favorite`);
      return;
    }

    const entry: FavoriteFood = {
      ...food,
      id: `fav-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setStore((prev) => ({
      ...prev,
      favoriteFoods: [entry, ...(prev.favoriteFoods ?? DEFAULT_FAVORITE_FOODS)],
    }));
    showToast(`Saved “${food.name}” to My favorite`);
  };

  const removeFavoriteFood = (id: string) => {
    const target = favoriteFoods.find((f) => f.id === id);
    setStore((prev) => ({
      ...prev,
      favoriteFoods: (prev.favoriteFoods ?? DEFAULT_FAVORITE_FOODS).filter((f) => f.id !== id),
    }));
    showToast(target ? `Removed “${target.name}” from My favorite` : 'Removed from My favorite');
  };

  const activeWeekWaterDays = useMemo(() => {
    return buildWaterDaysForWeek(
      getSundayOfWeek(parseISODate(selectedDateISO)),
      todayDate,
      store.waterDays,
      false
    );
  }, [selectedDateISO, todayDate, store.waterDays]);

  const activeWaterDay = useMemo(() => {
    return (
      activeWeekWaterDays.find((d) => d.dateISO === selectedDateISO) ??
      activeWeekWaterDays.find((d) => d.isToday) ??
      activeWeekWaterDays[activeWeekWaterDays.length - 1]
    );
  }, [activeWeekWaterDays, selectedDateISO]);

  const addWater = (ml: number, dayNum?: number) => {
    const targetISO =
      dayNum !== undefined
        ? activeWeekWaterDays.find((d) => d.dayNum === dayNum)?.dateISO ?? selectedDateISO
        : activeWaterDay.dateISO;
    setStore((prev) => {
      const exists = prev.waterDays.some((d) => d.dateISO === targetISO);
      if (exists) {
        return {
          ...prev,
          waterDays: prev.waterDays.map((d) =>
            d.dateISO === targetISO ? { ...d, ml: d.ml + ml, lastAddedMl: ml } : d
          ),
        };
      }
      const dObj = parseISODate(targetISO);
      const newEntry: WaterDay = {
        dayNum: dObj.getDate(),
        dateISO: targetISO,
        short: WEEKDAY_SHORT_3[dObj.getDay()],
        label: formatRelativeDateLabel(targetISO, todayDate),
        dateSub: `${MONTHS_SHORT[dObj.getMonth()]} ${dObj.getDate()}`,
        ml,
        lastAddedMl: ml,
        isToday: targetISO === todayISO,
      };
      return {
        ...prev,
        waterDays: [...prev.waterDays, newEntry],
      };
    });
  };

  const undoWater = (dayNum?: number) => {
    const targetISO =
      dayNum !== undefined
        ? activeWeekWaterDays.find((d) => d.dayNum === dayNum)?.dateISO ?? selectedDateISO
        : activeWaterDay.dateISO;
    setStore((prev) => ({
      ...prev,
      waterDays: prev.waterDays.map((d) => {
        if (d.dateISO !== targetISO || d.lastAddedMl <= 0) return d;
        return { ...d, ml: Math.max(0, d.ml - d.lastAddedMl), lastAddedMl: 0 };
      }),
    }));
  };

  const latestWeight = useMemo(() => {
    const sorted = [...store.weightEntries].sort((a, b) => (a.dateISO < b.dateISO ? 1 : -1));
    return sorted[0]?.weight ?? 68.5;
  }, [store.weightEntries]);

  const addWeightEntry = (weight: number, dateISO: string, photoDataUrl?: string) => {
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
      hasPhoto: Boolean(photoDataUrl),
      photoDataUrl,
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

  const attachWeightPhoto = (id: string, photoDataUrl: string) => {
    setStore((prev) => ({
      ...prev,
      weightEntries: prev.weightEntries.map((item) =>
        item.id === id ? { ...item, hasPhoto: true, photoDataUrl } : item
      ),
    }));
    showToast('Check-in photo saved');
  };

  const measurements = store.measurements ?? DEFAULT_MEASUREMENTS;

  const updateMeasurement = (id: string, value: number) => {
    setStore((prev) => ({
      ...prev,
      measurements: (prev.measurements ?? DEFAULT_MEASUREMENTS).map((m) =>
        m.id === id
          ? {
              ...m,
              delta: Number((m.delta + (value - m.value)).toFixed(1)),
              value: Number(value.toFixed(1)),
            }
          : m
      ),
    }));
    showToast('Measurement updated');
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
    dateISO?: string;
    completedSummary?: CompletedWorkoutSummary;
  }) => {
    setStore((prev) => {
      const targetISO = input.dateISO ?? prev.selectedDateISO ?? todayISO;
      const day = parseISODate(targetISO).getDate();
      const prevMins = prev.workoutMinutesByDate?.[targetISO] ?? prev.workoutMinutesByDay[day] ?? 0;
      const prevCals = prev.caloriesBurnedByDate?.[targetISO] ?? prev.caloriesBurnedByDay[day] ?? 0;
      const wasZero = prevMins === 0;
      return {
        ...prev,
        completedWorkoutsByDate: input.completedSummary
          ? {
              ...(prev.completedWorkoutsByDate ?? {}),
              [targetISO]: {
                ...input.completedSummary,
                dateISO: targetISO,
              },
            }
          : prev.completedWorkoutsByDate,
        workoutMinutesByDate: {
          ...(prev.workoutMinutesByDate ?? {}),
          [targetISO]: prevMins + input.minutes,
        },
        caloriesBurnedByDate: {
          ...(prev.caloriesBurnedByDate ?? {}),
          [targetISO]: prevCals + input.caloriesBurned,
        },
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

  const saveWorkoutPlan = (plan: WorkoutPlan, options?: { silent?: boolean }) => {
    // WeeklyWorkoutGoalView and plan.days both use Sun..Sat [0..6]
    const trainingDaysSunSat = [0, 1, 2, 3, 4, 5, 6].map((sunIdx) => {
      const found = plan.days.find((d) => d.dayIndex === sunIdx);
      return found ? !found.isRest : false;
    });
    const activeCount = Math.max(1, plan.days.filter((d) => !d.isRest).length);

    setStore((prev) => ({
      ...prev,
      workoutPlan: plan,
      goals: {
        ...prev.goals,
        weeklyWorkoutDays: activeCount,
        workoutMinutes: plan.sessionMinutes,
        preferredSplit: plan.split,
        trainingDays: trainingDaysSunSat,
      },
    }));
    if (!options?.silent) {
      showToast(`Saved ${plan.split} training week (${activeCount} days/wk)`);
    }
  };

  const openMealLogger = (options?: {
    title?: string;
    slot?: MealSlot | null;
    mode?: QuickActionMode;
    tab?: FoodLibraryTab;
  }) => {
    setMealModalTitle(options?.title ?? 'Add food');
    setMealModalSlot(options?.slot ?? 'breakfast');
    setMealModalMode(options?.mode ?? 'log-food');
    setMealModalTab(options?.tab ?? 0);
    setMealReturnPage(activePage === 'add-food' ? mealReturnPage : activePage);
    setActivePage('add-food');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const closeMealLogger = () => {
    setActivePage(mealReturnPage);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const resetDemoData = () => {
    setStore({ ...buildInitialState(getLocalTodayDate()), authCompleted: true });
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
    showToast('Reset to sample day');
  };

  const isAuthenticated = Boolean(store.authCompleted);
  const accountRole: 'client' | 'coach' = store.accountRole ?? 'client';
  const isNewCoachWorkspace = Boolean(store.isNewCoachWorkspace);
  const coachInfo: CoachProfileInfo = store.coachInfo ?? {
    inviteCode: 'COACH-AR26',
    specialties: ['Strength & Muscle Gain', 'Fat Loss & Nutrition'],
    clientVolume: 'Growing roster',
  };

  const clearNewCoachWorkspaceFlag = () => {
    setStore((prev) => (prev.isNewCoachWorkspace ? { ...prev, isNewCoachWorkspace: false } : prev));
  };

  const updateCoachInfo = (patch: Partial<CoachProfileInfo>) => {
    setStore((prev) => ({
      ...prev,
      coachInfo: {
        ...(prev.coachInfo ?? {
          inviteCode: 'COACH-AR26',
          specialties: ['Strength & Muscle Gain', 'Fat Loss & Nutrition'],
          clientVolume: 'Growing roster',
        }),
        ...patch,
      },
    }));
  };

  const completeAuth = (options?: {
    isNewAccount?: boolean;
    name?: string;
    email?: string;
    avatarUrl?: string;
    plan?: string;
    role?: 'client' | 'coach';
    coachInfo?: Partial<CoachProfileInfo>;
    gender?: UserProfile['gender'];
    height?: string;
    units?: UserProfile['units'];
    activityLevel?: string;
    weightKg?: number;
    trainerCode?: string;
    goalsPatch?: Partial<CalothrixGoals>;
    toast?: string;
  }) => {
    setStore((prev) => {
      const nextRole: 'client' | 'coach' = options?.role ?? 'client';
      const trimmedEmail = options?.email?.trim();
      const emailKey = trimmedEmail?.toLowerCase() ?? '';
      const trimmedName = options?.name?.trim();
      const trimmedTrainer = options?.trainerCode?.trim().toUpperCase();
      const today = getLocalTodayDate();

      if (nextRole === 'coach') {
        const isCoachSignup = Boolean(options?.isNewAccount);
        let savedCoachRecord: {
          userProfile?: Partial<UserProfile>;
          coachInfo?: Partial<CoachProfileInfo>;
        } | null = null;

        if (!isCoachSignup && emailKey) {
          try {
            const raw = window.localStorage.getItem(COACH_PROFILES_KEY);
            const map = raw
              ? (JSON.parse(raw) as Record<
                  string,
                  { userProfile?: Partial<UserProfile>; coachInfo?: Partial<CoachProfileInfo> }
                >)
              : {};
            savedCoachRecord = map[emailKey] ?? null;
          } catch {
            savedCoachRecord = null;
          }
        }

        const isDemoCoach = !isCoachSignup && (!emailKey || emailKey === 'coach@calothrix.app');
        const resolvedCoachName =
          trimmedName ||
          (!isCoachSignup ? savedCoachRecord?.userProfile?.name : undefined) ||
          (isDemoCoach ? 'Alex Rivera' : deriveNameFromEmail(trimmedEmail || '', 'Coach'));
        const resolvedEmail =
          trimmedEmail ||
          (!isCoachSignup ? savedCoachRecord?.userProfile?.email : undefined) ||
          'coach@calothrix.app';
        const handleSlug = `@${resolvedCoachName.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '') || 'coach'}`;

        const certIssuer = options?.coachInfo?.certIssuer?.trim();
        const certLicense = options?.coachInfo?.certLicense?.trim();
        const builtCerts: CoachCertification[] | undefined =
          certIssuer
            ? [
                {
                  id: `cert-${Date.now()}`,
                  title: certIssuer,
                  issuer: certIssuer,
                  credentialId: certLicense || 'Pending Verification',
                  validity: 'Active',
                  status: 'Pending',
                  icon: 'verified',
                  fileName: options?.coachInfo?.certFileName,
                },
              ]
            : undefined;

        const baseCoachInfo: CoachProfileInfo = isCoachSignup
          ? {
              inviteCode: options?.coachInfo?.inviteCode ?? 'COACH-NEW',
              specialties: options?.coachInfo?.specialties ?? ['Strength & Muscle Gain'],
              clientVolume: options?.coachInfo?.clientVolume ?? 'Just getting started',
              certIssuer,
              certLicense,
              certFileName: options?.coachInfo?.certFileName,
              certifications: builtCerts,
            }
          : savedCoachRecord?.coachInfo
          ? {
              inviteCode: savedCoachRecord.coachInfo.inviteCode ?? 'COACH-AR26',
              specialties: savedCoachRecord.coachInfo.specialties ?? ['Strength & Muscle Gain', 'Fat Loss & Nutrition'],
              clientVolume: savedCoachRecord.coachInfo.clientVolume ?? 'Growing roster',
              ...savedCoachRecord.coachInfo,
            }
          : isDemoCoach
          ? {
              inviteCode: prev.coachInfo?.inviteCode ?? 'COACH-AR26',
              specialties: prev.coachInfo?.specialties ?? ['Strength & Muscle Gain', 'Fat Loss & Nutrition'],
              clientVolume: prev.coachInfo?.clientVolume ?? 'Growing roster',
              ...(prev.coachInfo ?? {}),
            }
          : {
              inviteCode: options?.coachInfo?.inviteCode ?? 'COACH-NEW',
              specialties: options?.coachInfo?.specialties ?? ['Strength & Muscle Gain'],
              clientVolume: options?.coachInfo?.clientVolume ?? 'Just getting started',
            };

        const shouldBeFreshCoach = isCoachSignup || (!savedCoachRecord && !isDemoCoach);
        const resolvedAvatar =
          options?.avatarUrl !== undefined
            ? options.avatarUrl
            : isCoachSignup
            ? ''
            : savedCoachRecord?.userProfile?.avatarUrl ?? prev.userProfile?.avatarUrl ?? '';

        return {
          ...prev,
          authCompleted: true,
          accountRole: 'coach',
          isNewCoachWorkspace: shouldBeFreshCoach,
          coachInfo: baseCoachInfo,
          userProfile: {
            ...(prev.userProfile ?? DEFAULT_USER_PROFILE),
            ...(isCoachSignup ? savedCoachRecord?.userProfile : savedCoachRecord?.userProfile ?? {}),
            name: resolvedCoachName,
            handle: handleSlug,
            email: resolvedEmail,
            avatarUrl: resolvedAvatar,
            plan: options?.plan ?? 'Calothrix Coach',
            activityLevel:
              options?.activityLevel ??
              savedCoachRecord?.userProfile?.activityLevel ??
              `${baseCoachInfo.specialties[0] ?? 'Coaching'} · ${baseCoachInfo.clientVolume}`,
          },
        };
      }

      // Client login or signup
      const isExplicitNewClient = Boolean(options?.isNewAccount);
      let restoredClient: Partial<CalothrixStoreState> | null = null;
      if (!isExplicitNewClient && emailKey) {
        try {
          const raw = window.localStorage.getItem(CLIENT_ACCOUNTS_KEY);
          const map = raw ? (JSON.parse(raw) as Record<string, Partial<CalothrixStoreState>>) : {};
          if (map[emailKey]) {
            restoredClient = map[emailKey];
          }
        } catch {
          restoredClient = null;
        }
      }

      const prevEmailKey = (prev.userProfile?.email || '').trim().toLowerCase();
      const isDemoClientEmail = !emailKey || emailKey === 'arjun@calothrix.app';
      const isDifferentNonDemoLogin =
        !isExplicitNewClient &&
        !restoredClient &&
        Boolean(emailKey) &&
        !isDemoClientEmail &&
        emailKey !== prevEmailKey;

      const baseStore: CalothrixStoreState = restoredClient
        ? normalizeLegacyTerms(rollStoreToToday(restoredClient, today))
        : isExplicitNewClient || isDifferentNonDemoLogin
        ? buildFreshClientState(today)
        : prev.isFreshClientAccount && isDemoClientEmail
        ? buildInitialState(today)
        : prev;

      const baseProfile = baseStore.userProfile ?? DEFAULT_USER_PROFILE;
      const resolvedName =
        trimmedName ||
        (restoredClient?.userProfile?.name
          ? restoredClient.userProfile.name
          : isExplicitNewClient || isDifferentNonDemoLogin
          ? deriveNameFromEmail(trimmedEmail || '', 'New Member')
          : baseProfile.name);
      const handleSlug = `@${resolvedName.toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.+|\.+$/g, '') || 'member'}`;

      let nextWeightEntries = baseStore.weightEntries;
      if (typeof options?.weightKg === 'number' && options.weightKg > 20) {
        const rounded = Number(options.weightKg.toFixed(1));
        const iso = toISODate(today);
        const existingToday = baseStore.weightEntries.find((w) => w.dateISO === iso);
        if (existingToday) {
          nextWeightEntries = baseStore.weightEntries.map((w) =>
            w.dateISO === iso ? { ...w, weight: rounded } : w
          );
        } else {
          nextWeightEntries = [
            {
              id: `w-${Date.now()}`,
              dateISO: iso,
              dateLabel: today.toLocaleDateString('en-GB', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              }),
              shortDate: `${today.getDate()}/${today.getMonth() + 1}`,
              weight: rounded,
              hasPhoto: false,
            },
            ...baseStore.weightEntries,
          ];
        }
      }

      const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const sinceShort = `${shortMonths[today.getMonth()]} ${today.getFullYear()}`;
      const sinceFull = `${monthNames[today.getMonth()]} ${today.getFullYear()}`;

      let linkedTrainerProfile: TrainerProfile = baseStore.trainerProfile ?? DEFAULT_TRAINER_PROFILE;
      if (trimmedTrainer) {
        try {
          const rawCoaches = window.localStorage.getItem(COACH_PROFILES_KEY);
          const map = rawCoaches
            ? (JSON.parse(rawCoaches) as Record<
                string,
                { userProfile?: Partial<UserProfile>; coachInfo?: Partial<CoachProfileInfo> }
              >)
            : {};
          const matchedCoach = Object.values(map).find(
            (entry) => (entry.coachInfo?.inviteCode || '').toUpperCase() === trimmedTrainer
          );
          if (matchedCoach?.userProfile?.name) {
            const cName = matchedCoach.userProfile.name;
            const cParts = cName.trim().split(/\s+/);
            const cInitials =
              cParts.length >= 2
                ? `${cParts[0][0]}${cParts[1][0]}`.toUpperCase()
                : cName.slice(0, 2).toUpperCase();
            linkedTrainerProfile = {
              id: `tr-${trimmedTrainer.toLowerCase()}`,
              name: cName,
              initials: cInitials,
              program: matchedCoach.coachInfo?.specialties?.[0] || 'Personal Coaching',
            };
          } else {
            linkedTrainerProfile = {
              ...linkedTrainerProfile,
              program: `Code ${trimmedTrainer}`,
            };
          }
        } catch {
          // Ignore parse failure
        }
      }

      return {
        ...baseStore,
        authCompleted: true,
        accountRole: 'client',
        isNewCoachWorkspace: false,
        trainerConnected: isExplicitNewClient
          ? Boolean(trimmedTrainer)
          : trimmedTrainer
          ? true
          : baseStore.trainerConnected,
        trainerProfile: trimmedTrainer ? linkedTrainerProfile : baseStore.trainerProfile,
        trainerRecipes:
          isExplicitNewClient && !trimmedTrainer
            ? []
            : baseStore.trainerRecipes && baseStore.trainerRecipes.length > 0
            ? baseStore.trainerRecipes
            : isExplicitNewClient
            ? []
            : DEFAULT_TRAINER_RECIPES,
        weightEntries: nextWeightEntries,
        goals: {
          ...baseStore.goals,
          ...(options?.goalsPatch ?? {}),
        },
        userProfile: {
          ...baseProfile,
          name: resolvedName,
          handle: handleSlug,
          ...(trimmedEmail ? { email: trimmedEmail } : {}),
          ...(isExplicitNewClient ? { since: sinceShort, memberSinceFull: sinceFull, avatarUrl: options?.avatarUrl ?? '' } : {}),
          ...(options?.avatarUrl !== undefined && !isExplicitNewClient ? { avatarUrl: options.avatarUrl } : {}),
          ...(options?.plan ? { plan: options.plan } : {}),
          ...(options?.gender ? { gender: options.gender } : {}),
          ...(options?.height ? { height: options.height } : {}),
          ...(options?.units ? { units: options.units } : {}),
          ...(options?.activityLevel ? { activityLevel: options.activityLevel } : {}),
        },
      };
    });
    setActivePage('today');
    setAuthStep('welcome');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    if (options?.toast) {
      showToast(options.toast);
    }
  };

  const signOut = () => {
    setStore((prev) => ({
      ...prev,
      authCompleted: false,
      accountRole: 'client',
      isNewCoachWorkspace: false,
    }));
    setAuthStep('welcome');
    setActivePage('today');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    showToast('Signed out of Calothrix');
  };

  const value: CalothrixContextValue = {
    activePage,
    activityReturnPage,
    nutritionReturnPage,
    weightReturnPage,
    logWeightReturnPage,
    navigateTo,
    progressTab,
    setProgressTab,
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
    todayDate,
    todayISO,
    weekPages,
    days: activeWeekDays,
    diaryDays,
    selectedDateISO,
    setSelectedDateISO,
    selectedDay: parseISODate(selectedDateISO).getDate(),
    setSelectedDay,
    getDayStreakInfo,
    goals: store.goals,
    updateGoals,
    mealsByDate,
    mealsByDay,
    currentDayMeals,
    nutritionTotals,
    logMeal,
    removeMeal,
    repeatPreviousDaySlot,
    clearMealSlot,
    savedMeals: store.savedMeals ?? [],
    addSavedMeal,
    saveMealSlot,
    saveSelectedMeals,
    removeSavedMeal,
    savedRecipes: store.savedRecipes ?? [],
    addSavedRecipe,
    removeSavedRecipe,
    customFoods: store.customFoods ?? [],
    addCustomFood,
    removeCustomFood,
    trainerConnected,
    trainerProfile,
    trainerRecipes,
    trainerWorkoutPlan,
    trainerWorkoutNote,
    connectTrainer,
    disconnectTrainer,
    syncTrainerWorkoutPlan,
    addTrainerRecipe,
    syncPrescribedMealsToClient,
    favoriteFoods,
    toggleFavoriteFood,
    removeFavoriteFood,
    isFoodFavorited,
    waterDays: activeWeekWaterDays,
    activeWaterDay,
    addWater,
    undoWater,
    weightEntries: store.weightEntries,
    latestWeight,
    addWeightEntry,
    toggleWeightPhoto,
    attachWeightPhoto,
    measurements,
    updateMeasurement,
    trackedExercises: store.trackedExercises,
    addTrackedExercise,
    todayExercises: store.todayExercises,
    logWorkoutSession,
    completedWorkoutsByDate: store.completedWorkoutsByDate ?? {},
    workoutMinutesByDate,
    caloriesBurnedByDate,
    workoutMinutesByDay,
    caloriesBurnedByDay,
    completedWorkoutDays: store.completedWorkoutDays,
    streakDays: store.streakDays,
    workoutPlan: store.workoutPlan ?? null,
    saveWorkoutPlan,
    workoutSubView,
    setWorkoutSubView,
    todayTrainerOpen,
    setTodayTrainerOpen,
    plusSheetOpen,
    setPlusSheetOpen,
    mealModalTitle,
    mealModalSlot,
    mealModalMode,
    mealModalTab,
    mealReturnPage,
    openMealLogger,
    closeMealLogger,
    profileOpen,
    setProfileOpen,
    proModalOpen,
    setProModalOpen,
    userProfile,
    updateUserProfile,
    toastMessage,
    showToast,
    resetDemoData,
    isAuthenticated,
    accountRole,
    coachInfo,
    isNewCoachWorkspace,
    clearNewCoachWorkspaceFlag,
    updateCoachInfo,
    authStep,
    setAuthStep,
    completeAuth,
    signOut,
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
