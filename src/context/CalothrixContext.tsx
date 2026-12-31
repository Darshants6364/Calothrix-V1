import { rememberOnboarding, restoreOnboarding, clearOnboarding } from '../services/pendingOnboarding';
import { backend, clearMediaCache, supabase, errorText, flushState, getNetwork, loadState, saveState, sendMessage, unpackMedia, uploadPrivate, useRemoteList } from '../services/supabase';
import {
  clearPendingOutdoorQueue,
  deleteOutdoorActivityFromSupabase,
  flushPendingOutdoorActivities,
  loadOutdoorActivitiesFromSupabase,
  mergeOutdoorActivitySessions,
  saveOutdoorActivityToSupabase,
} from '../services/outdoorActivityService';
import {
  approveCoachInvitation,
  clearUserInquiriesCache,
  clearUserLocalCatalogData,
  declineCoachInvitation,
  getInitialsFromName,
  isPendingUserApprovalStatus,
  resetInquiryStatusOnDisconnect,
  upsertLocalCoachingInquiry,
} from '../services/publicCatalogService';
import { clearActiveOutdoorDraft } from '../utils/outdoorMetrics';
import { encodeActivityMessage, isUuid, type ActivityEventPayload } from '../utils/activityFeed';
import { formatShortDateNoComma, formatWeight, getWeightUnit } from '../utils/units';
import { safeRandomUUID } from '../utils/uuid';
import {
  activateMemberRole,
  clearPortalIntent,
  deleteMyAccount,
  fetchVerifiedAccountContext,
  readLastPortalPreference,
  readPortalIntent,
  saveLastPortalPreference,
  savePortalIntent,
  startMemberSubscriptionTrial,
  submitTrainerApplication,
} from '../services/accountService';
import {
  clearOAuthRedirectPending,
  extractOAuthCallbackError,
  getDefaultSubscriptionSummary,
  hasOAuthCallbackParams,
  isPlaceholderDisplayName,
  markBootSplashShown,
  markOAuthRedirectPending,
  readOAuthRedirectPending,
  resolvePortalAccess,
  shouldAllowClientStateAutoSave,
  shouldAllowCoachWorkspaceSync,
  type AccountRole,
  type MemberSubscriptionStatus,
  type PortalIntentKind,
  type PortalKind,
  type TrainerStatus,
  type VerifiedAccountContext,
  type VerifiedSubscriptionSummary,
} from '../utils/authArchitecture';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import { NativeOAuth } from '../plugins/nativeOAuth';
import { matchSeedRecipeImage, RECIPE_IMAGES, slotToRecipeCategory } from '../utils/recipeMedia';
import { oauthRedirectUrl, publicAppOrigin } from '../utils/apiUrl';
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
  OutdoorActivitySession,
  OutdoorActivityType,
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
  displayName?: string;
  avatarUrl?: string;
  certIssuer?: string;
  certLicense?: string;
  certFileName?: string;
  certificatePath?: string;
  title?: string;
  experience?: string;
  location?: string;
  phone?: string;
  bio?: string;
  certifications?: CoachCertification[];
}

interface CalothrixStoreState {
  lastTodayISO?: string;
  coachNutritionRevision?: string;
  coachWorkoutRevision?: string;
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
  outdoorSessions?: OutdoorActivitySession[];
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

const VALID_OAUTH_RETURN_STEPS = new Set<AuthFlowStep>([
  'welcome',
  'signup',
  'login',
  'trainer-login',
  'trainer-signup',
  'trainer-create-account',
  'trainer-onboarding-specialty',
  'trainer-onboarding-clients',
  'trainer-onboarding-certification',
  'trainer-onboarding-code',
  'onboarding-name',
  'onboarding-goals',
  'onboarding-activity',
  'onboarding-training',
  'onboarding-trainer',
  'onboarding-about',
  'onboarding-metrics',
  'onboarding-plan',
  'onboarding-account',
]);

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
  name: '',
  handle: '',
  since: '',
  memberSinceFull: '',
  email: '',
  gender: 'Other',
  dob: '',
  height: '',
  activityLevel: '',
  plan: 'Free Plan',
  avatarUrl: '',
  units: 'metric',
  energyUnit: 'kcal',
  appearance: 'Light',
  startOfWeek: 'Sunday',
  restTimerSound: true,
  autoFillRecentMeals: true,
  shareNutritionWithTrainer: true,
  shareWorkoutActivity: true,
  profileVisibility: 'Trainer only',
  usageAnalytics: false,
};

const DEFAULT_TRAINER_PROFILE: TrainerProfile = {
  id: '',
  name: '',
  initials: '',
  program: '',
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
  return `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${subject}`;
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

const WEEKDAYS_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function formatWeightDateLabel(d: Date): string {
  return `${WEEKDAYS_LONG[d.getDay()]} ${d.getDate()} ${MONTHS_SHORT[d.getMonth()]} ${d.getFullYear()}`;
}

function buildSeedWeightEntries(today: Date): WeightEntry[] {
  const weights = [68.5, 68.8, 69.4, 70.1, 70.9, 72.0];
  const photos = [true, false, true, false, true, false];
  return weights.map((weight, idx) => {
    const d = addDays(today, -idx * 7);
    return {
      id: `w-${idx + 1}`,
      dateISO: toISODate(d),
      dateLabel: formatWeightDateLabel(d),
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
      dailyStepsGoal: 8000,
      dailyDistanceGoalKm: 5,
      weeklyOutdoorDays: 4,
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
    outdoorSessions: [],
    userProfile: DEFAULT_USER_PROFILE,
    authCompleted: false,
  };
}

const EMPTY_TRAINER_WORKOUT_PLAN: WorkoutPlan = { ...DEFAULT_TRAINER_WORKOUT_PLAN, id: 'no-trainer-workout', daysPerWeek: 0, sessionMinutes: 0, days: [] };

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
      weightStartKg: null,
      weightGoalKg: null,
      weightGoalType: 'Maintain weight',
      weeklyPace: '0.5 kg / week',
      waterGoalMl: 2500,
      cupSizeMl: 250,
      hydrationUnit: 'Milliliters (ml)',
      workoutDayBoostMl: 400,
      dailyStepsGoal: 8000,
      dailyDistanceGoalKm: 5,
      weeklyOutdoorDays: 4,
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
    outdoorSessions: [],
    userProfile: {
      ...DEFAULT_USER_PROFILE,
      name: '',
      handle: '',
      since: `${MONTHS_SHORT[today.getMonth()]} ${today.getFullYear()}`,
      memberSinceFull: today.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      email: '',
      dob: '',
      height: '',
      activityLevel: '',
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
    outdoorSessions: parsed.outdoorSessions ?? seed.outdoorSessions ?? [],
    todayExercises: isSameCalendarDay ? parsed.todayExercises ?? seed.todayExercises : [],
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
    trainerRecipes: (state.trainerRecipes ?? []).map((tr) => ({
      ...tr,
      imageUrl:
        tr.imageUrl ??
        matchSeedRecipeImage(
          `${tr.id} ${tr.name}`,
          tr.slot === 'breakfast'
            ? 'breakfast'
            : tr.slot === 'dinner'
            ? 'dinner'
            : tr.slot === 'snack'
            ? 'snack'
            : 'lunch'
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
  outdoorActivityType?: OutdoorActivityType;
}

interface CalothrixContextValue {
  activePage: AppPage;
  activityReturnPage: AppPage;
  nutritionReturnPage: AppPage;
  weightReturnPage: AppPage;
  photosReturnPage: AppPage;
  logWeightReturnPage: AppPage;
  outdoorReturnPage: AppPage;
  preferredOutdoorActivity: OutdoorActivityType;
  setPreferredOutdoorActivity: (type: OutdoorActivityType) => void;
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
  updateMeal: (
    mealId: string,
    patch: Partial<Omit<MealEntry, 'id'>>,
    options?: { dateISO?: string; silent?: boolean }
  ) => void;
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
  connectTrainer: (inviteCode?: string) => Promise<boolean>;
  disconnectTrainer: () => Promise<boolean>;
  approveTrainer: (coachId: string, coachName?: string) => Promise<boolean>;
  declineTrainerInvite: (coachId: string, coachName?: string) => Promise<boolean>;
  switchTrainer: (coachId: string, coachName?: string) => Promise<boolean>;
  pendingTrainerConsent: boolean;
  resolveTrainerConsent: (prefs: {
    allowSharing: boolean;
    shareNutrition: boolean;
    shareWorkouts: boolean;
  }) => Promise<void>;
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
  latestWeight: number | null;
  addWeightEntry: (weight: number, dateISO: string, photoDataUrl?: string) => void;
  toggleWeightPhoto: (id: string) => void;
  attachWeightPhoto: (id: string, photoDataUrl: string) => void;
  removeWeightPhoto: (id: string) => void;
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
  outdoorSessions: OutdoorActivitySession[];
  logOutdoorSession: (session: OutdoorActivitySession) => void;
  deleteOutdoorSession: (sessionId: string) => void;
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
  registerBackHandler: (handler: () => boolean) => () => void;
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
  authReady: boolean;
  isOAuthReturning: boolean;
  oauthReturningProvider: 'Google' | 'Apple' | null;
  oauthPendingProvider: 'Google' | 'Apple' | null;
  cancelOAuthPending: () => void;
  isPasswordRecovery: boolean;
  sendPasswordReset: (email: string) => Promise<void>;
  completePasswordRecovery: (newPassword: string) => Promise<void>;
  cancelPasswordRecovery: () => void;
  isAuthenticated: boolean;
  isOAuthOnboarding: boolean;
  accountRole: 'client' | 'coach';
  accountRoles: AccountRole[];
  activePortal: PortalKind;
  trainerStatus: TrainerStatus;
  memberSubscriptionStatus: MemberSubscriptionStatus;
  memberSubscription: VerifiedSubscriptionSummary;
  isMemberSubscribed: boolean;
  portalMismatch: {
    requestedPortal: PortalKind;
    reason: 'missing-coach' | 'coach-pending' | 'coach-rejected';
    email: string;
  } | null;
  coachInfo: CoachProfileInfo;
  isNewCoachWorkspace: boolean;
  clearNewCoachWorkspaceFlag: () => void;
  updateCoachInfo: (patch: Partial<CoachProfileInfo>) => void;
  authStep: AuthFlowStep;
  setAuthStep: (step: AuthFlowStep) => void;
  userId: string | null;
  completeAuth: (options: AuthOptions) => Promise<void>;
  finishPendingOnboarding: (options: AuthOptions) => Promise<void>;
  cancelPendingOnboarding: (nextStep?: AuthFlowStep) => Promise<void>;
  oauth: (provider: 'Google' | 'Apple', role?: 'coach' | 'client', options?: AuthOptions, intent?: PortalIntentKind) => Promise<void>;
  switchPortal: (portal: PortalKind) => Promise<boolean>;
  startUpgradeToTrainer: () => void;
  clearPortalMismatch: (nextStep?: AuthFlowStep) => Promise<void>;
  activateMemberTrial: (planId: 'annual' | 'monthly') => Promise<void>;
  refreshAccountContext: () => Promise<void>;
  signOut: () => void;
  deleteAccount: () => Promise<void>;
}

type AuthOptions = {
  isNewAccount?: boolean;
  name?: string;
  email?: string;
  avatarUrl?: string;
  plan?: string;
  role?: 'client' | 'coach';
  portal?: PortalKind;
  intent?: PortalIntentKind;
  coachInfo?: Partial<CoachProfileInfo>;
  country?: string;
  gender?: UserProfile['gender'];
  height?: string;
  units?: UserProfile['units'];
  activityLevel?: string;
  weightKg?: number;
  trainerCode?: string;
  goalsPatch?: Partial<CalothrixGoals>;
  toast?: string;
  password?: string;
  certificate?: File | null;
  onboardingCompleted?: boolean;
};

const CalothrixContext = createContext<CalothrixContextValue | null>(null);

export function CalothrixProvider({ children }: { children: React.ReactNode }) {
  const [store, setStore] = useState<CalothrixStoreState>(() => buildFreshClientState());
  const [userId, setUserId] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(() => !supabase?.auth);
  const [oauthPendingProvider, setOauthPendingProvider] = useState<'Google' | 'Apple' | null>(null);
  const [isOAuthReturning, setIsOAuthReturning] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      hasOAuthCallbackParams(window.location.search, window.location.hash) ||
      Boolean(readOAuthRedirectPending())
    );
  });
  const [oauthReturningProvider, setOauthReturningProvider] = useState<'Google' | 'Apple' | null>(() => {
    return readOAuthRedirectPending()?.provider ?? null;
  });
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);
  const passwordRecoveryActiveRef = useRef(false);
  const [networkVersion, setNetworkVersion] = useState(0);
  const authBusy = useRef(false);
  const oauthExchangeInFlightRef = useRef(false);
  const nativeAuthInFlightRef = useRef(false);
  const nativeAuthSessionActiveRef = useRef(false);
  const nativeAuthUrlHandlerRef = useRef<
    ((incomingUrl: string, skipBrowserClose?: boolean) => Promise<void>) | null
  >(null);
  const currentId = useRef<string | null>(null);
  const signedOutGeneration = useRef(0);
  const skipNextClientSaveRef = useRef<string | null>(null);
  const latestClientStoreRef = useRef(store);
  latestClientStoreRef.current = store;
  const lastSyncedDisplayNameRef = useRef<string>('');
  const [activePage, setActivePage] = useState<AppPage>('today');
  const [activityReturnPage, setActivityReturnPage] = useState<AppPage>('workout');
  const [nutritionReturnPage, setNutritionReturnPage] = useState<AppPage>('today');
  const [weightReturnPage, setWeightReturnPage] = useState<AppPage>('today');
  const [photosReturnPage, setPhotosReturnPage] = useState<AppPage>('progress');
  const [logWeightReturnPage, setLogWeightReturnPage] = useState<AppPage>('progress');
  const [outdoorReturnPage, setOutdoorReturnPage] = useState<AppPage>('today');
  const [preferredOutdoorActivity, setPreferredOutdoorActivity] = useState<OutdoorActivityType>('walking');
  const [workoutSubView, setWorkoutSubView] = useState<'setup' | 'ask-ai' | 'connect-trainer' | 'active-session'>('setup');
  const [todayTrainerOpen, setTodayTrainerOpen] = useState(false);
  const [pendingTrainerConsent, setPendingTrainerConsent] = useState(false);
  const [progressTab, setProgressTab] = useState<ProgressTab>('overview');
  const [nutritionTab, setNutritionTab] = useState<NutritionTab>('all');
  const [activityTab, setActivityTab] = useState<ActivityTab>('outdoor');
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
  const [authStep, setAuthStep] = useState<AuthFlowStep>(() => {
    if (typeof window === 'undefined') return 'welcome';
    const pending = readOAuthRedirectPending();
    if (
      pending?.returnStep &&
      VALID_OAUTH_RETURN_STEPS.has(pending.returnStep as AuthFlowStep)
    ) {
      return pending.returnStep as AuthFlowStep;
    }
    if (hasOAuthCallbackParams(window.location.search, window.location.hash)) {
      const intent = readPortalIntent();
      if (intent?.portal === 'coach') {
        return intent.flow === 'signup' ? 'trainer-signup' : 'trainer-login';
      }
      return intent?.flow === 'signup' ? 'signup' : 'login';
    }
    return 'welcome';
  });
  const [accountRoles, setAccountRoles] = useState<AccountRole[]>([]);
  const [activePortal, setActivePortal] = useState<PortalKind>('client');
  const [trainerStatus, setTrainerStatus] = useState<TrainerStatus>('none');
  const [memberSubscription, setMemberSubscription] = useState<VerifiedSubscriptionSummary>(() =>
    getDefaultSubscriptionSummary()
  );
  const [verifiedIdentity, setVerifiedIdentity] = useState<{
    email: string;
    displayName: string;
    avatarUrl: string;
  }>({ email: '', displayName: '', avatarUrl: '' });
  const [coachProfileState, setCoachProfileState] = useState<CoachProfileInfo>({
    inviteCode: '',
    specialties: [],
    clientVolume: '',
  });
  const [portalMismatch, setPortalMismatch] = useState<{
    requestedPortal: PortalKind;
    reason: 'missing-coach' | 'coach-pending' | 'coach-rejected';
    email: string;
  } | null>(null);
  const [pendingRoleOnboarding, setPendingRoleOnboarding] = useState<PortalKind | null>(null);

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
    if (
      !shouldAllowClientStateAutoSave({
        userId,
        activePortal,
        accountRoles,
        authCompleted: store.authCompleted,
      })
    ) {
      return;
    }
    if (skipNextClientSaveRef.current === userId) {
      skipNextClientSaveRef.current = null;
      return;
    }
    const savingUserId = userId!;
    const timer = window.setTimeout(() => {
      void saveState(savingUserId, 'client', latestClientStoreRef.current).catch((error) => setToastMessage(errorText(error)));
    }, 450);
    const syncNow = () => {
      window.clearTimeout(timer);
      void saveState(savingUserId, 'client', latestClientStoreRef.current).catch((error) => setToastMessage(errorText(error)));
      void flushPendingOutdoorActivities(savingUserId);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') syncNow();
    };
    window.addEventListener('online', syncNow);
    window.addEventListener('pagehide', syncNow);
    document.addEventListener('visibilitychange', handleVisibility);
    const nativeAppSubPromise = Capacitor.isNativePlatform()
      ? CapacitorApp.addListener('appStateChange', ({ isActive }) => {
          if (!isActive) syncNow();
        })
      : null;
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('online', syncNow);
      window.removeEventListener('pagehide', syncNow);
      document.removeEventListener('visibilitychange', handleVisibility);
      void nativeAppSubPromise?.then((handle) => handle.remove()).catch(() => {});
    };
  }, [store, userId, activePortal, accountRoles]);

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
    const durationMs = toastMessage.length > 48 ? 5200 : toastMessage.length > 28 ? 3600 : 2400;
    const timer = window.setTimeout(() => setToastMessage(null), durationMs);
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
      } else if (activePage === 'progress' || activePage === 'today' || activePage === 'photos') {
        setWeightReturnPage(activePage);
      } else if (activePage !== 'weight' && activePage !== 'log-weight') {
        setWeightReturnPage('today');
      }
    }
    if (page === 'photos') {
      if (options?.returnTo && options.returnTo !== 'photos' && options.returnTo !== 'log-weight') {
        setPhotosReturnPage(options.returnTo);
      } else if (activePage === 'progress' || activePage === 'today' || activePage === 'weight') {
        setPhotosReturnPage(activePage);
      } else if (activePage !== 'photos' && activePage !== 'log-weight') {
        setPhotosReturnPage('progress');
      }
    }
    if (page === 'log-weight') {
      if (options?.returnTo) {
        setLogWeightReturnPage(options.returnTo);
      } else if (activePage !== 'log-weight') {
        setLogWeightReturnPage(activePage);
      }
    }
    if (page === 'outdoor') {
      if (
        options?.returnTo &&
        options.returnTo !== 'outdoor' &&
        options.returnTo !== 'outdoor-history'
      ) {
        setOutdoorReturnPage(options.returnTo);
      } else if (activePage !== 'outdoor' && activePage !== 'outdoor-history') {
        setOutdoorReturnPage(activePage);
      }
      if (options?.outdoorActivityType) {
        setPreferredOutdoorActivity(options.outdoorActivityType);
      }
    }
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'auto' });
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

  const completedWorkoutDays = useMemo(() => {
    const completedMap = store.completedWorkoutsByDate ?? {};
    return activeWeekDays.reduce((count, d) => {
      const mins = workoutMinutesByDate[d.dateISO] ?? 0;
      const done = mins > 0 || Boolean(completedMap[d.dateISO]);
      return count + (done ? 1 : 0);
    }, 0);
  }, [activeWeekDays, workoutMinutesByDate, store.completedWorkoutsByDate]);

  const streakDays = useMemo(() => {
    const completedMap = store.completedWorkoutsByDate ?? {};
    const hasActivity = (iso: string): boolean => {
      const kcal = (mealsByDate[iso] ?? []).reduce((sum, m) => sum + m.kcal, 0);
      if (kcal > 0) return true;
      if ((workoutMinutesByDate[iso] ?? 0) > 0) return true;
      return Boolean(completedMap[iso]);
    };

    const startOffset = hasActivity(todayISO) ? 0 : -1;
    let count = 0;
    for (let i = startOffset; i >= -3650; i -= 1) {
      const iso = toISODate(addDays(todayDate, i));
      if (!hasActivity(iso)) break;
      count += 1;
    }
    return count;
  }, [mealsByDate, workoutMinutesByDate, store.completedWorkoutsByDate, todayISO, todayDate]);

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

  const updateMeal = (
    mealId: string,
    patch: Partial<Omit<MealEntry, 'id'>>,
    options?: { dateISO?: string; silent?: boolean }
  ) => {
    setStore((prev) => {
      const targetISO = options?.dateISO ?? prev.selectedDateISO ?? todayISO;
      const existing = prev.mealsByDate?.[targetISO] ?? [];
      const updated = existing.map((m) => (m.id === mealId ? { ...m, ...patch } : m));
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
      showToast('Updated logged meal');
    }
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

  const notifyLinkedCoach = (
    event: ActivityEventPayload,
    category: 'nutrition' | 'workout'
  ) => {
    const coachId = store.trainerProfile?.id;
    if (!userId || !store.trainerConnected || !coachId || !isUuid(userId) || !isUuid(coachId)) {
      return;
    }
    if (store.userProfile?.profileVisibility === 'Private') return;
    if (category === 'nutrition' && store.userProfile?.shareNutritionWithTrainer === false) return;
    if (category === 'workout' && store.userProfile?.shareWorkoutActivity === false) return;
    void sendMessage(userId, coachId, encodeActivityMessage(event)).catch(() => {});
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
    notifyLinkedCoach(
      {
        kind: 'client-recipe',
        action: 'added',
        title: entry.name,
        meta: `${entry.kcalPerServing} kcal · ${entry.proteinPerServing}g P · ${entry.carbsPerServing}g C · ${entry.fatPerServing}g F`,
        body: `${entry.servings} serving${entry.servings === 1 ? '' : 's'} per batch`,
      },
      'nutrition'
    );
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

  const rawUserProfile = store.userProfile ?? DEFAULT_USER_PROFILE;
  const userProfile: UserProfile = useMemo(() => {
    const rawName = rawUserProfile.name?.trim() ?? '';
    const verifiedName = verifiedIdentity.displayName?.trim() ?? '';
    const effectiveEmail = rawUserProfile.email || verifiedIdentity.email || '';
    const realRawName = !isPlaceholderDisplayName(rawName) ? rawName : '';
    const realVerifiedName = !isPlaceholderDisplayName(verifiedName) ? verifiedName : '';
    const derivedName = effectiveEmail
      ? deriveNameFromEmail(effectiveEmail, activePortal === 'coach' ? 'Coach' : 'Member')
      : '';
    const resolvedName =
      activePortal === 'coach'
        ? realVerifiedName || realRawName || derivedName
        : realRawName || realVerifiedName || derivedName;

    const rawHandle = rawUserProfile.handle?.trim() ?? '';
    const isPlaceholderHandle =
      !rawHandle || rawHandle === '@member' || rawHandle === '@new.member' || rawHandle === '@new.coach';
    const resolvedHandle =
      !isPlaceholderHandle
        ? rawHandle
        : resolvedName
        ? `@${resolvedName.toLowerCase().replace(/[^a-z0-9]+/g, '.')}`
        : '';

    return {
      ...rawUserProfile,
      name: resolvedName,
      handle: resolvedHandle,
      email: effectiveEmail,
      avatarUrl: rawUserProfile.avatarUrl || verifiedIdentity.avatarUrl || '',
      plan: memberSubscription.isActive
        ? memberSubscription.planLabel
        : activePortal === 'coach'
        ? 'Calothrix Coach'
        : 'Calothrix Free',
    };
  }, [rawUserProfile, verifiedIdentity, memberSubscription, activePortal]);

  const updateUserProfile = (patch: Partial<UserProfile>) => {
    const { plan: _ignoredPlan, ...safePatch } = patch;
    // Never allow Member profile edits to mutate Coach state or cross-portal identity
    if (activePortal !== 'client') return;
    const trimmedPatchName =
      typeof safePatch.name === 'string' ? safePatch.name.trim() : undefined;
    const isSingleRoleClient =
      accountRoles.includes('client') && !accountRoles.includes('coach');
    if (isSingleRoleClient) {
      if (
        (typeof trimmedPatchName === 'string' && !isPlaceholderDisplayName(trimmedPatchName)) ||
        typeof safePatch.avatarUrl === 'string'
      ) {
        setVerifiedIdentity((prev) => ({
          ...prev,
          displayName:
            typeof trimmedPatchName === 'string' && !isPlaceholderDisplayName(trimmedPatchName)
              ? trimmedPatchName
              : prev.displayName,
          avatarUrl: typeof safePatch.avatarUrl === 'string' ? safePatch.avatarUrl : prev.avatarUrl,
        }));
      }
      if (trimmedPatchName && !isPlaceholderDisplayName(trimmedPatchName) && userId) {
        const syncKey = `${userId}:${trimmedPatchName}`;
        if (lastSyncedDisplayNameRef.current !== syncKey) {
          void backend()
            .from('calothrix_accounts')
            .update({ display_name: trimmedPatchName })
            .eq('user_id', userId)
            .then(({ error }) => {
              if (error) {
                setToastMessage(errorText(error));
                return;
              }
              lastSyncedDisplayNameRef.current = syncKey;
            });
        }
      }
    }
    setStore((prev) => ({
      ...prev,
      userProfile: {
        ...(prev.userProfile ?? DEFAULT_USER_PROFILE),
        ...safePatch,
      },
    }));
  };

  const clientRemoteIdentity =
    userId && activePortal === 'client' && accountRoles.includes('client') ? userId : null;
  const network = useRemoteList(clientRemoteIdentity, getNetwork, networkVersion);
  const clientLink = network.find((link) => link.client_id === userId);
  const trainerConnected = Boolean(clientLink);
  const trainerProfile: TrainerProfile = clientLink ? {
    id: clientLink.coach_id, name: clientLink.coach_name,
    initials: clientLink.coach_name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('') || 'C',
    program: 'Calothrix Coach',
    avatarUrl: clientLink.coach_avatar || undefined,
  } : DEFAULT_TRAINER_PROFILE;
  const favoriteFoods = store.favoriteFoods ?? [];
  const assignments = useRemoteList(
    clientRemoteIdentity && clientLink?.coach_id ? `${userId}/${clientLink.coach_id}` : null,
    async () => {
      const { data, error } = await backend().from('calothrix_assignments').select('*').eq('client_id', userId!);
      if (error) throw error;
      return unpackMedia(data ?? []);
    },
    networkVersion
  );
  const nutritionAssignment = assignments.find((row) => row.kind === 'nutrition');
  const workoutAssignment = assignments.find((row) => row.kind === 'workout');
  const trainerRecipes: TrainerRecipe[] = useMemo(() => {
    const combined = [
      ...(nutritionAssignment?.payload?.recipes ?? []),
      ...(assignments.find((row) => row.kind === 'recipes')?.payload?.recipes ?? []),
    ] as TrainerRecipe[];
    const seenIds = new Set<string>();
    const seenNames = new Set<string>();
    return combined.filter((recipe) => {
      if (!recipe) return false;
      const idKey = recipe.id?.trim();
      const nameKey = recipe.name?.trim().toLowerCase();
      if (idKey && seenIds.has(idKey)) return false;
      if (nameKey && seenNames.has(nameKey)) return false;
      if (idKey) seenIds.add(idKey);
      if (nameKey) seenNames.add(nameKey);
      return true;
    });
  }, [nutritionAssignment, assignments]);
  const trainerWorkoutPlan: WorkoutPlan = workoutAssignment?.payload?.workout ?? EMPTY_TRAINER_WORKOUT_PLAN;
  const trainerWorkoutNote: string = workoutAssignment?.payload?.note ?? '';
  const assignmentApplied = useRef('');
  const workoutAssignmentApplied = useRef('');
  useEffect(() => {
    const revision = nutritionAssignment?.updated_at;
    if (!revision || assignmentApplied.current === `${userId}/${revision}`) return;
    assignmentApplied.current = `${userId}/${revision}`;
    const goals = nutritionAssignment?.payload?.goals as Record<string, unknown> | undefined;
    if (goals && typeof goals === 'object') {
      setStore((prev) => {
        if (prev.coachNutritionRevision === revision) return prev;
        const patch: Record<string, unknown> = { ...goals };
        for (const key of ['kcal', 'protein', 'carbs', 'fat', 'fibre', 'waterGoalMl'] as const) {
          if (key in goals) {
            const val = Number(goals[key]);
            if (!Number.isFinite(val) || val <= 0) {
              delete patch[key];
            }
          }
        }
        const stepsRaw = Number(goals.dailyStepsGoal);
        if (!('dailyStepsGoal' in goals) || !Number.isFinite(stepsRaw) || stepsRaw < 1000) {
          delete patch.dailyStepsGoal;
        } else {
          patch.dailyStepsGoal = Math.round(Math.min(50000, Math.max(1000, stepsRaw)));
        }
        const distRaw = Number(goals.dailyDistanceGoalKm);
        if (!('dailyDistanceGoalKm' in goals) || !Number.isFinite(distRaw) || distRaw < 0.5) {
          delete patch.dailyDistanceGoalKm;
        } else {
          patch.dailyDistanceGoalKm = Number(Math.min(100, Math.max(0.5, distRaw)).toFixed(1));
        }
        const daysRaw = Number(goals.weeklyOutdoorDays);
        if (!('weeklyOutdoorDays' in goals) || !Number.isFinite(daysRaw) || daysRaw < 1) {
          delete patch.weeklyOutdoorDays;
        } else {
          patch.weeklyOutdoorDays = Math.round(Math.min(7, Math.max(1, daysRaw)));
        }
        return {
          ...prev,
          coachNutritionRevision: revision,
          goals: { ...prev.goals, ...patch },
        };
      });
    }
  }, [nutritionAssignment?.updated_at, userId]);

  useEffect(() => {
    const workout = workoutAssignment?.payload?.workout as WorkoutPlan | undefined;
    const hasDays = Boolean(workout && Array.isArray(workout.days) && workout.days.length > 0);
    const revision =
      workoutAssignment?.updated_at ??
      (workout ? `${workout.id}|${workout.updatedAtISO}` : undefined);
    if (!trainerConnected || !hasDays || !workout || !revision) return;
    if (workoutAssignmentApplied.current === `${userId}/${revision}`) return;
    workoutAssignmentApplied.current = `${userId}/${revision}`;
    const trainingDaysSunSat = [0, 1, 2, 3, 4, 5, 6].map((sunIdx) => {
      const found = workout.days.find((d) => d.dayIndex === sunIdx);
      return found ? !found.isRest : false;
    });
    const activeCount = Math.max(1, workout.days.filter((d) => !d.isRest).length);
    setStore((prev) =>
      prev.coachWorkoutRevision === revision
        ? prev
        : {
            ...prev,
            coachWorkoutRevision: revision,
            workoutPlan: workout,
            goals: {
              ...prev.goals,
              weeklyWorkoutDays: activeCount,
              workoutMinutes: workout.sessionMinutes || prev.goals.workoutMinutes,
              preferredSplit: workout.split,
              trainingDays: trainingDaysSunSat,
            },
          }
    );
  }, [trainerConnected, workoutAssignment?.updated_at, workoutAssignment?.payload, userId]);

  const recordConnectRpcRequest = (
    rpcData: unknown,
    fallbackUserId: string
  ): { status: string; coachName: string } => {
    const payload =
      rpcData && typeof rpcData === 'object' ? (rpcData as Record<string, unknown>) : null;
    const status = typeof payload?.status === 'string' ? payload.status : 'pending_coach';
    const coachIdVal = typeof payload?.coach_id === 'string' ? payload.coach_id : '';
    const coachName =
      typeof payload?.coach_name === 'string' && payload.coach_name.trim()
        ? payload.coach_name.trim()
        : 'your trainer';
    const targetUid =
      (typeof payload?.user_id === 'string' && payload.user_id) || fallbackUserId;
    const memberName =
      typeof payload?.user_name === 'string' && payload.user_name.trim()
        ? payload.user_name.trim()
        : latestClientStoreRef.current.userProfile?.name?.trim() || 'Member';
    const memberInitials =
      typeof payload?.user_initials === 'string' && payload.user_initials.trim()
        ? payload.user_initials.trim()
        : getInitialsFromName(memberName);

    if (coachIdVal && targetUid) {
      const normalizedStatus =
        status === 'already_connected'
          ? 'connected'
          : isPendingUserApprovalStatus(status)
          ? 'pending_user'
          : 'pending_coach';
      upsertLocalCoachingInquiry({
        id:
          typeof payload?.inquiry_id === 'string' && payload.inquiry_id
            ? payload.inquiry_id
            : `invite-${coachIdVal}-${targetUid}`,
        coachId: coachIdVal,
        coachName,
        userId: targetUid,
        userName: memberName,
        userInitials: memberInitials,
        goalSummary:
          typeof payload?.goal_summary === 'string' ? payload.goal_summary : undefined,
        source: 'invite_code',
        status: normalizedStatus,
        updatedAtISO:
          typeof payload?.updated_at === 'string' && payload.updated_at
            ? payload.updated_at
            : new Date().toISOString(),
        messages: [],
      });
    }
    return { status, coachName };
  };

  const connectTrainer = async (inviteCode?: string) => {
    const code = inviteCode?.trim().toUpperCase();
    if (!code) { showToast('Enter your trainer’s invite code.'); return false; }
    try {
      const { data, error } = await backend().rpc('calothrix_connect', { code });
      if (error) throw error;
      const targetUserId = userId || store.userProfile?.email?.trim().toLowerCase() || 'member-local';
      const payload =
        data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
      const payloadCoachId =
        typeof payload?.coach_id === 'string' ? payload.coach_id : '';
      if (!payloadCoachId) {
        setNetworkVersion((v) => v + 1);
        showToast('Trainer invite processed');
        return true;
      }
      const { status, coachName } = recordConnectRpcRequest(data, targetUserId);
      if (
        supabase &&
        isUuid(payloadCoachId) &&
        isUuid(targetUserId) &&
        status !== 'already_connected'
      ) {
        void supabase
          .from('calothrix_coaching_inquiries')
          .update({ client_removed_at: null })
          .eq('coach_id', payloadCoachId)
          .eq('user_id', targetUserId);
      }
      if (status === 'already_connected') {
        setNetworkVersion((v) => v + 1);
        showToast(`Already connected to ${coachName}`);
      } else if (isPendingUserApprovalStatus(status)) {
        showToast(`${coachName} accepted your request — tap Approve to connect`);
      } else {
        showToast(`Invite sent to ${coachName}`);
      }
      return true;
    } catch (error) { showToast(errorText(error)); return false; }
  };
  const disconnectTrainer = async (): Promise<boolean> => {
    if (!clientLink) return false;
    const prevCoachId = clientLink.coach_id;
    try {
      const { error } = await backend().from('calothrix_links').delete().eq('client_id', clientLink.client_id).eq('coach_id', prevCoachId);
      if (error) throw error;
      assignmentApplied.current = '';
      workoutAssignmentApplied.current = '';
      clearMediaCache();
      setPendingTrainerConsent(false);
      setStore((prev) => ({
        ...prev,
        coachNutritionRevision: undefined,
        coachWorkoutRevision: undefined,
        workoutPlan:
          prev.workoutPlan?.id && prev.workoutPlan.id === trainerWorkoutPlan.id
            ? null
            : prev.workoutPlan,
      }));
      const targetUid = userId || store.userProfile?.email?.trim().toLowerCase() || 'member-local';
      const displayName = store.userProfile?.name?.trim() || 'Client';
      await resetInquiryStatusOnDisconnect(targetUid, prevCoachId, {
        userName: displayName,
        userInitials: getInitialsFromName(displayName),
        avatarUrl: store.userProfile?.avatarUrl || undefined,
      });
      setNetworkVersion((v) => v + 1);
      showToast('Disconnected from trainer');
      return true;
    } catch (error) {
      showToast(errorText(error));
      return false;
    }
  };
  const approveTrainer = async (coachId: string, coachName?: string): Promise<boolean> => {
    const cleanCoachId = coachId.trim();
    if (!cleanCoachId) return false;
    try {
      const targetUserId = userId || store.userProfile?.email?.trim().toLowerCase() || 'member-local';
      await approveCoachInvitation(cleanCoachId, targetUserId);
      assignmentApplied.current = '';
      workoutAssignmentApplied.current = '';
      clearMediaCache();
      setStore((prev) => ({
        ...prev,
        coachNutritionRevision: undefined,
        coachWorkoutRevision: undefined,
        workoutPlan:
          prev.workoutPlan?.id && prev.workoutPlan.id === trainerWorkoutPlan.id
            ? null
            : prev.workoutPlan,
      }));
      setNetworkVersion((v) => v + 1);
      setPendingTrainerConsent(true);
      showToast(coachName ? `Approved & connected to ${coachName}` : 'Approved & connected to trainer');
      return true;
    } catch (error) {
      showToast(errorText(error));
      return false;
    }
  };
  const declineTrainerInvite = async (coachId: string, coachName?: string): Promise<boolean> => {
    const cleanCoachId = coachId.trim();
    if (!cleanCoachId) return false;
    try {
      const targetUserId = userId || store.userProfile?.email?.trim().toLowerCase() || 'member-local';
      await declineCoachInvitation(cleanCoachId, targetUserId);
      showToast(coachName ? `Declined invite from ${coachName}` : 'Declined coach invite');
      return true;
    } catch (error) {
      showToast(errorText(error));
      return false;
    }
  };
  const switchTrainer = (coachId: string, coachName?: string): Promise<boolean> =>
    approveTrainer(coachId, coachName);
  const resolveTrainerConsent = async (prefs: {
    allowSharing: boolean;
    shareNutrition: boolean;
    shareWorkouts: boolean;
  }) => {
    const patch: Partial<UserProfile> = {
      profileVisibility: prefs.allowSharing ? 'Trainer only' : 'Private',
      shareNutritionWithTrainer: prefs.allowSharing && prefs.shareNutrition,
      shareWorkoutActivity: prefs.allowSharing && prefs.shareWorkouts,
    };
    const prevStore = latestClientStoreRef.current;
    const nextStore: CalothrixStoreState = {
      ...prevStore,
      userProfile: { ...(prevStore.userProfile ?? DEFAULT_USER_PROFILE), ...patch },
    };
    latestClientStoreRef.current = nextStore;
    setStore(nextStore);
    setPendingTrainerConsent(false);
    if (userId) {
      skipNextClientSaveRef.current = userId;
      try {
        await saveState(userId, 'client', nextStore);
        showToast(
          prefs.allowSharing
            ? 'Sharing enabled with your trainer'
            : 'Tracking kept private (change anytime in Privacy)'
        );
      } catch (error) {
        showToast(errorText(error));
      }
    }
  };

  const syncTrainerWorkoutPlan = (plan: WorkoutPlan, coachNote?: string) => {
    setStore((prev) => ({
      ...prev,
      trainerConnected: true,
      trainerProfile: prev.trainerProfile ?? DEFAULT_TRAINER_PROFILE,
      trainerWorkoutPlan: plan,
      workoutPlan: plan.days.length > 0 ? plan : prev.workoutPlan,
      trainerWorkoutNote:
        coachNote !== undefined ? coachNote : prev.trainerWorkoutNote ?? '',
    }));
  };

  const addTrainerRecipe = (recipe: Omit<TrainerRecipe, 'id'>) => {
    setStore((prev) => {
      const current = prev.trainerRecipes ?? [];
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
      const slotName =
        m.slot === 'snack'
          ? 'Snacks'
          : m.slot.charAt(0).toUpperCase() + m.slot.slice(1);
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
        favoriteFoods: (prev.favoriteFoods ?? []).filter(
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
      favoriteFoods: [entry, ...(prev.favoriteFoods ?? [])],
    }));
    showToast(`Saved “${food.name}” to My favorite`);
  };

  const removeFavoriteFood = (id: string) => {
    const target = favoriteFoods.find((f) => f.id === id);
    setStore((prev) => ({
      ...prev,
      favoriteFoods: (prev.favoriteFoods ?? []).filter((f) => f.id !== id),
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
    if (!Number.isFinite(ml) || ml <= 0) return;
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
    const sorted = [...store.weightEntries].sort((a, b) =>
      a.dateISO === b.dateISO ? 0 : a.dateISO < b.dateISO ? 1 : -1
    );
    return sorted[0]?.weight ?? null;
  }, [store.weightEntries]);

  const addWeightEntry = (weight: number, dateISO: string, photoDataUrl?: string) => {
    const dObj = parseISODate(dateISO);
    const dateLabel = formatWeightDateLabel(dObj);
    const shortDate = `${dObj.getDate()}/${dObj.getMonth() + 1}`;
    const entry: WeightEntry = {
      id: `w-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
      goals:
        prev.goals.weightStartKg === null && prev.weightEntries.length === 0
          ? { ...prev.goals, weightStartKg: weight }
          : prev.goals,
    }));
    const weightText = formatWeight(weight, getWeightUnit(store.userProfile?.units));
    notifyLinkedCoach(
      {
        kind: 'client-weight',
        action: 'logged',
        title: weightText,
        meta: dateLabel,
      },
      'nutrition'
    );
    showToast(`Logged ${weightText}`);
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

  const removeWeightPhoto = (id: string) => {
    setStore((prev) => ({
      ...prev,
      weightEntries: prev.weightEntries.map((item) =>
        item.id === id ? { ...item, hasPhoto: false, photoDataUrl: undefined } : item
      ),
    }));
    showToast('Check-in photo removed');
  };

  const measurements = store.measurements ?? [];

  const updateMeasurement = (id: string, value: number) => {
    setStore((prev) => ({
      ...prev,
      measurements: (prev.measurements ?? []).map((m) =>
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
          id: `ex-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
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
      const prevMins = prev.workoutMinutesByDate?.[targetISO] ?? 0;
      const prevCals = prev.caloriesBurnedByDate?.[targetISO] ?? 0;
      const isTodayTarget = targetISO === todayISO;
      const nextExercises = isTodayTarget
        ? [
            {
              id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: input.name,
              muscleGroup: input.muscleGroup,
              setsReps: input.setsReps,
              volumeText: `${input.caloriesBurned} kcal`,
            },
            ...prev.todayExercises,
          ]
        : prev.todayExercises;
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
        todayExercises: nextExercises,
      };
    });
    notifyLinkedCoach(
      {
        kind: 'client-workout',
        action: 'logged',
        title: input.name,
        meta: `${input.minutes} min · ${input.caloriesBurned} kcal`,
        body: [input.muscleGroup, input.setsReps].filter(Boolean).join(' · ') || undefined,
      },
      'workout'
    );
    showToast(`Logged ${input.name} (+${input.minutes} min)`);
  };

  const logOutdoorSession = (session: OutdoorActivitySession) => {
    const labelMap: Record<OutdoorActivitySession['type'], string> = {
      walking: 'Walking',
      jogging: 'Jogging',
      running: 'Running',
      cycling: 'Cycling',
    };
    const mins = Math.max(1, Math.round(session.durationSeconds / 60));
    const targetISO = session.dateISO || todayISO;
    const day = parseISODate(targetISO).getDate();
    const isTodayTarget = targetISO === todayISO;
    const label = labelMap[session.type];
    const unitDist =
      userProfile.units === 'imperial'
        ? `${(session.distanceKm * 0.621371).toFixed(2)} mi`
        : `${session.distanceKm.toFixed(2)} km`;

    setStore((prev) => {
      const prevMins = prev.workoutMinutesByDate?.[targetISO] ?? 0;
      const prevCals = prev.caloriesBurnedByDate?.[targetISO] ?? 0;
      const nextExercises = isTodayTarget
        ? [
            {
              id: session.id,
              name: `${label} · ${unitDist}`,
              muscleGroup: 'Outdoor Cardio',
              setsReps: `${mins} min · ${session.caloriesBurned} kcal`,
              volumeText: unitDist,
            },
            ...prev.todayExercises,
          ]
        : prev.todayExercises;

      return {
        ...prev,
        outdoorSessions: [
          session,
          ...(prev.outdoorSessions ?? []).filter((existing) => existing.id !== session.id),
        ],
        workoutMinutesByDate: {
          ...(prev.workoutMinutesByDate ?? {}),
          [targetISO]: prevMins + mins,
        },
        caloriesBurnedByDate: {
          ...(prev.caloriesBurnedByDate ?? {}),
          [targetISO]: prevCals + session.caloriesBurned,
        },
        workoutMinutesByDay: {
          ...prev.workoutMinutesByDay,
          [day]: prevMins + mins,
        },
        caloriesBurnedByDay: {
          ...prev.caloriesBurnedByDay,
          [day]: prevCals + session.caloriesBurned,
        },
        todayExercises: nextExercises,
      };
    });

    const activeUid = currentId.current || userId;
    if (activeUid) {
      void saveOutdoorActivityToSupabase(activeUid, session);
    }

    notifyLinkedCoach(
      {
        kind: 'client-workout',
        action: 'logged',
        title: `Outdoor ${label}`,
        meta: `${unitDist} · ${mins} min · ${session.caloriesBurned} kcal`,
      },
      'workout'
    );
  };

  const deleteOutdoorSession = (sessionId: string) => {
    setStore((prev) => {
      const target = (prev.outdoorSessions ?? []).find((s) => s.id === sessionId);
      if (!target) return prev;
      const mins = Math.max(1, Math.round(target.durationSeconds / 60));
      const targetISO = target.dateISO || todayISO;
      const day = parseISODate(targetISO).getDate();
      const nextMins = Math.max(0, (prev.workoutMinutesByDate?.[targetISO] ?? 0) - mins);
      const nextCals = Math.max(0, (prev.caloriesBurnedByDate?.[targetISO] ?? 0) - target.caloriesBurned);
      return {
        ...prev,
        outdoorSessions: (prev.outdoorSessions ?? []).filter((s) => s.id !== sessionId),
        workoutMinutesByDate: {
          ...(prev.workoutMinutesByDate ?? {}),
          [targetISO]: nextMins,
        },
        caloriesBurnedByDate: {
          ...(prev.caloriesBurnedByDate ?? {}),
          [targetISO]: nextCals,
        },
        workoutMinutesByDay: {
          ...prev.workoutMinutesByDay,
          [day]: Math.max(0, (prev.workoutMinutesByDay[day] ?? 0) - mins),
        },
        caloriesBurnedByDay: {
          ...prev.caloriesBurnedByDay,
          [day]: Math.max(0, (prev.caloriesBurnedByDay[day] ?? 0) - target.caloriesBurned),
        },
        todayExercises: prev.todayExercises.filter((ex) => ex.id !== sessionId),
      };
    });

    const activeUid = currentId.current || userId;
    if (activeUid) {
      void deleteOutdoorActivityFromSupabase(activeUid, sessionId);
    }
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
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const closeMealLogger = () => {
    setActivePage(mealReturnPage);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const resetDemoData = () => showToast('Sample data is not available in a synced account');
  const isAuthenticated = Boolean(
    userId &&
      !portalMismatch &&
      pendingRoleOnboarding === null &&
      ((activePortal === 'coach' && accountRoles.includes('coach') && trainerStatus === 'approved') ||
        (activePortal === 'client' && accountRoles.includes('client') && store.authCompleted))
  );
  const isOAuthOnboarding = Boolean(userId && pendingRoleOnboarding !== null);
  const accountRole: 'client' | 'coach' = activePortal;
  const memberSubscriptionStatus: MemberSubscriptionStatus = memberSubscription.status;
  const isMemberSubscribed = memberSubscription.isActive;
  const isNewCoachWorkspace = Boolean(store.isNewCoachWorkspace);
  const coachInfo: CoachProfileInfo = coachProfileState.inviteCode
    ? coachProfileState
    : store.coachInfo ?? coachProfileState;

  const clearNewCoachWorkspaceFlag = () => {
    setStore((prev) => (prev.isNewCoachWorkspace ? { ...prev, isNewCoachWorkspace: false } : prev));
  };

  const updateCoachInfo = (patch: Partial<CoachProfileInfo>) => {
    setCoachProfileState((prev) => {
      const next: CoachProfileInfo = {
        ...prev,
        ...patch,
      };
      if (
        shouldAllowCoachWorkspaceSync({
          userId,
          activePortal,
          accountRoles,
          trainerStatus,
        })
      ) {
        void loadState<Record<string, any>>(userId!, 'workspace')
          .then((existingWs) => {
            const wsPayload = {
              ...(existingWs && typeof existingWs === 'object' ? existingWs : {}),
              coachInfo: next,
            };
            return saveState(userId!, 'workspace', wsPayload);
          })
          .catch(() => {});
      }
      return next;
    });
  };

  const pendingKey = 'calothrix_pending_onboarding_v2';
  const PENDING_TTL_MS = 10 * 60 * 1000;
  const writePending = (draft: AuthOptions) => {
    const payload = JSON.stringify({ ...draft, _savedAt: Date.now() });
    try { sessionStorage.setItem(pendingKey, payload); } catch { /* Ignore storage quota errors before OAuth redirect. */ }
    try { localStorage.setItem(pendingKey, payload); } catch { /* Ignore storage quota errors before OAuth redirect. */ }
  };
  const clearPending = () => {
    try { sessionStorage.removeItem(pendingKey); } catch { /* Restricted storage */ }
    try { localStorage.removeItem(pendingKey); } catch { /* Restricted storage */ }
  };
  const readPending = (email: string): AuthOptions => {
    const parse = (raw: string | null): AuthOptions | null => {
      if (!raw) return null;
      try {
        const pending = JSON.parse(raw) as AuthOptions & { _savedAt?: unknown };
        if (!pending || typeof pending !== 'object') return null;
        if (typeof pending._savedAt === 'number' && Date.now() - pending._savedAt > PENDING_TTL_MS) {
          return null;
        }
        const normalized = email.trim().toLowerCase();
        if (pending.email && normalized && String(pending.email).trim().toLowerCase() !== normalized) {
          return null;
        }
        const { _savedAt: _ignored, password: _pw, certificate: _cert, ...safe } = pending;
        return safe;
      } catch {
        return null;
      }
    };
    try {
      const fromSession = parse(sessionStorage.getItem(pendingKey));
      if (fromSession) return fromSession;
    } catch { /* Restricted storage */ }
    try {
      const fromLocal = parse(localStorage.getItem(pendingKey));
      if (fromLocal) return fromLocal;
    } catch { /* Restricted storage */ }
    return {};
  };

  const applyVerifiedContext = (ctx: VerifiedAccountContext) => {
    setAccountRoles(ctx.roles);
    setTrainerStatus(ctx.trainerStatus);
    setMemberSubscription(ctx.subscription);
    setVerifiedIdentity({
      email: ctx.email,
      displayName: ctx.displayName,
      avatarUrl: ctx.avatarUrl,
    });
    if (ctx.coachProfile) {
      setCoachProfileState((prev) => ({
        ...prev,
        ...ctx.coachProfile,
      }));
    }
  };

  const hydrateClientPortalState = async (
    user: { id: string; email?: string; user_metadata?: Record<string, any> },
    ctx: VerifiedAccountContext,
    options: AuthOptions
  ) => {
    const saved = await loadState<CalothrixStoreState>(user.id, 'client');
    const base = buildFreshClientState();
    const email = ctx.email || user.email || '';
    const optName = options.name?.trim() && !isPlaceholderDisplayName(options.name) ? options.name.trim() : '';
    const ctxName = !isPlaceholderDisplayName(ctx.displayName) ? ctx.displayName.trim() : '';
    const name = optName || ctxName || deriveNameFromEmail(email, 'Member');
    const oauthAvatar =
      typeof user.user_metadata?.avatar_url === 'string'
        ? user.user_metadata.avatar_url
        : typeof user.user_metadata?.picture === 'string'
        ? user.user_metadata.picture
        : '';

    const fresh: CalothrixStoreState = {
      ...base,
      goals: { ...base.goals, ...options.goalsPatch },
      weightEntries:
        typeof options.weightKg === 'number' && Number.isFinite(options.weightKg) && options.weightKg > 0
          ? (() => {
              const now = new Date();
              return [
                {
                  id: safeRandomUUID(),
                  dateISO: base.lastTodayISO!,
                  dateLabel: formatShortDateNoComma(now),
                  shortDate: `${now.getDate()} ${MONTHS_SHORT[now.getMonth()]}`,
                  weight: options.weightKg,
                  hasPhoto: false,
                },
              ];
            })()
          : [],
      userProfile: {
        ...base.userProfile!,
        email,
        name,
        handle: `@${name.toLowerCase().replace(/[^a-z0-9]+/g, '.')}`,
        ...(options.country ? { country: options.country } : {}),
        ...(options.gender ? { gender: options.gender } : {}),
        ...(options.units ? { units: options.units } : {}),
        ...(options.height ? { height: options.height } : {}),
        ...(options.activityLevel ? { activityLevel: options.activityLevel } : {}),
        plan: ctx.subscription.isActive ? ctx.subscription.planLabel : 'Calothrix Free',
        avatarUrl: options.avatarUrl || ctx.avatarUrl || oauthAvatar || '',
      },
      authCompleted: true,
    };

    const hydratedBase = saved
      ? rollStoreToToday({ ...saved, isFreshClientAccount: true }, getLocalTodayDate())
      : fresh;
    const isAlreadyOnboarded = Boolean(saved && saved.authCompleted !== false);
    const shouldRequireOnboarding = !options.onboardingCompleted && !isAlreadyOnboarded && !saved;
      const hydratedSavedName =
        hydratedBase.userProfile?.name && !isPlaceholderDisplayName(hydratedBase.userProfile.name)
          ? hydratedBase.userProfile.name.trim()
          : '';
      const resolvedHydratedName = optName || ctxName || hydratedSavedName || name;
      const hydratedSavedHandle = hydratedBase.userProfile?.handle?.trim() ?? '';
      const resolvedHydratedHandle =
        hydratedSavedHandle &&
        hydratedSavedHandle !== '@member' &&
        hydratedSavedHandle !== '@new.member'
          ? hydratedSavedHandle
          : `@${resolvedHydratedName.toLowerCase().replace(/[^a-z0-9]+/g, '.')}`;

    await flushPendingOutdoorActivities(user.id).catch(() => {});
    const remoteOutdoorSessions = await loadOutdoorActivitiesFromSupabase(user.id).catch(() => null);
    const mergedOutdoorSessions = remoteOutdoorSessions
      ? mergeOutdoorActivitySessions(remoteOutdoorSessions, hydratedBase.outdoorSessions ?? [])
      : (hydratedBase.outdoorSessions ?? []);

      const next: CalothrixStoreState = {
      ...hydratedBase,
      outdoorSessions: mergedOutdoorSessions,
      userProfile: {
        ...hydratedBase.userProfile!,
        email: hydratedBase.userProfile?.email || email,
        name: resolvedHydratedName,
        handle: resolvedHydratedHandle,
        avatarUrl:
          options.avatarUrl ||
          hydratedBase.userProfile?.avatarUrl ||
          ctx.avatarUrl ||
          oauthAvatar ||
          '',
        plan: ctx.subscription.isActive ? ctx.subscription.planLabel : 'Calothrix Free',
      },
      authCompleted: !shouldRequireOnboarding,
      accountRole: 'client',
      isNewCoachWorkspace: false,
    };

    if (!saved) {
      await saveState(user.id, 'client', next);
    }
    if (!saved && !shouldRequireOnboarding && options.trainerCode) {
      const { data: rpcData, error } = await backend().rpc('calothrix_connect', { code: options.trainerCode });
      if (error) {
        showToast(errorText(error));
      } else {
        const { coachName } = recordConnectRpcRequest(rpcData, user.id);
        showToast(`Request sent to ${coachName} — waiting for trainer acceptance`);
      }
    }

    skipNextClientSaveRef.current = user.id;
    latestClientStoreRef.current = next;
    lastSyncedDisplayNameRef.current = `${user.id}:${next.userProfile?.name || name}`;
    setStore(next);
    return { shouldRequireOnboarding };
  };

  const activateAccount = async (
    user: { id: string; email?: string; user_metadata?: Record<string, any> },
    options: AuthOptions,
    accessToken?: string
  ) => {
    const generation = signedOutGeneration.current;
    const email = (user.email ?? '').trim().toLowerCase();
    const cached = await restoreOnboarding<AuthOptions>(user.id).catch(() => undefined);
    options = { ...cached, ...options };
    if (generation !== signedOutGeneration.current) return;

    const storedIntent = readPortalIntent();
    const savedPortalPref = readLastPortalPreference(user.id);
    let ctx = await fetchVerifiedAccountContext(accessToken);
    if (generation !== signedOutGeneration.current) return;

    // Upload onboarding coach certificate only if a pending File exists and isn't uploaded yet
    let uploadedCertPath: string | undefined;
    if (options.certificate) {
      uploadedCertPath = await uploadPrivate(options.certificate, user.id);
      if (generation !== signedOutGeneration.current) return;
    }

    const requestedPortal: PortalKind =
      options.portal ??
      options.role ??
      storedIntent?.portal ??
      (savedPortalPref && ctx.roles.includes(savedPortalPref)
        ? savedPortalPref
        : ctx.roles.includes('coach') && !ctx.roles.includes('client')
        ? 'coach'
        : 'client');

    const intent: PortalIntentKind =
      options.intent ??
      (options.isNewAccount ? 'signup' : storedIntent?.flow) ??
      'login';

    // If user just completed trainer onboarding steps with email/password or OAuth, submit application now
    // Never auto-resubmit accounts that are already pending review or were rejected.
    if (
      requestedPortal === 'coach' &&
      options.onboardingCompleted &&
      ctx.trainerStatus !== 'pending' &&
      ctx.trainerStatus !== 'rejected' &&
      (!ctx.roles.includes('coach') || ctx.trainerStatus !== 'approved')
    ) {
      ctx = await submitTrainerApplication({
        displayName: options.name || ctx.displayName,
        avatarUrl: options.avatarUrl || ctx.avatarUrl || undefined,
        specialties: options.coachInfo?.specialties,
        clientVolume: options.coachInfo?.clientVolume,
        certIssuer: options.coachInfo?.certIssuer,
        certLicense: options.coachInfo?.certLicense,
        certFileName: options.coachInfo?.certFileName,
        certificatePath: uploadedCertPath ?? options.coachInfo?.certificatePath,
        preferredInviteCode: options.coachInfo?.inviteCode,
        accessToken,
      });
    }

    // If user just completed Member onboarding steps with email/password, activate client role now
    if (
      requestedPortal === 'client' &&
      options.onboardingCompleted &&
      !ctx.roles.includes('client')
    ) {
      ctx = await activateMemberRole({
        displayName: options.name || ctx.displayName,
        avatarUrl: options.avatarUrl || ctx.avatarUrl || undefined,
        accessToken,
      });
    }

    let decision = resolvePortalAccess({
      requestedPortal,
      intent,
      roles: ctx.roles,
      trainerStatus: ctx.trainerStatus,
      subscription: ctx.subscription,
    });

    // Execute trusted role-activation transitions when approved by RBAC policy
    if (
      decision.action === 'activate-member-for-coach' ||
      decision.action === 'activate-member-and-check-sub'
    ) {
      ctx = await activateMemberRole({
        displayName: options.name || ctx.displayName,
        avatarUrl: options.avatarUrl || ctx.avatarUrl || undefined,
        accessToken,
      });
      decision = resolvePortalAccess({
        requestedPortal: 'client',
        intent,
        roles: ctx.roles,
        trainerStatus: ctx.trainerStatus,
        subscription: ctx.subscription,
      });
    }

    if (generation !== signedOutGeneration.current) return;

    applyVerifiedContext(ctx);
    currentId.current = user.id;
    setUserId(user.id);

    // Handle Coach Portal outcomes
    if (decision.action === 'allow-coach') {
      clearPortalIntent();
      setPortalMismatch(null);
      setPendingRoleOnboarding(null);
      setActivePortal('coach');
      saveLastPortalPreference(user.id, 'coach');

      // Hydrate coachInfo from workspace if available (completely independent from client section)
      const ws = await loadState<Record<string, any>>(user.id, 'workspace').catch(() => null);
      if (ws?.coachInfo && typeof ws.coachInfo === 'object') {
        setCoachProfileState((prev) => ({ ...prev, ...ws.coachInfo }));
      }
      await clearOnboarding(user.id).catch(() => {});
      clearPending();
      setAuthStep('welcome');
      if (options.toast) showToast(options.toast);
      return;
    }

    if (decision.action === 'coach-pending' || decision.action === 'coach-rejected' || decision.action === 'mismatch-missing-coach') {
      clearPortalIntent();
      setActivePortal('coach');
      setPendingRoleOnboarding(null);
      setPortalMismatch({
        requestedPortal: 'coach',
        reason:
          decision.action === 'coach-pending'
            ? 'coach-pending'
            : decision.action === 'coach-rejected'
            ? 'coach-rejected'
            : 'missing-coach',
        email,
      });
      setAuthStep('trainer-login');
      return;
    }

    if (decision.action === 'start-trainer-onboarding') {
      // Keep portal intent as 'coach' so a reload or OS file-picker return never drops the user into Member onboarding.
      savePortalIntent('coach', 'signup');
      setActivePortal('coach');
      setPortalMismatch(null);
      setCoachProfileState({ inviteCode: '', specialties: [], clientVolume: '' });
      setPendingRoleOnboarding('coach');
      setAuthStep('trainer-onboarding-specialty');
      return;
    }

    // Handle Member Portal outcomes
    if (decision.action === 'start-member-onboarding') {
      savePortalIntent('client', 'signup');
      setActivePortal('client');
      setPortalMismatch(null);
      setPendingRoleOnboarding('client');
      setAuthStep('onboarding-name');
      return;
    }

    clearPortalIntent();

    // allow-member-tracker or require-member-subscription
    setPortalMismatch(null);
    setActivePortal('client');
    saveLastPortalPreference(user.id, 'client');

    const { shouldRequireOnboarding } = await hydrateClientPortalState(
      user,
      ctx,
      options.onboardingCompleted ? options : { ...options, onboardingCompleted: true }
    );
    if (generation !== signedOutGeneration.current) return;

    await clearOnboarding(user.id).catch(() => {});
    clearPending();

    if (shouldRequireOnboarding) {
      setPendingRoleOnboarding('client');
      setAuthStep('onboarding-name');
    } else {
      setPendingRoleOnboarding(null);
      setAuthStep('welcome');
      setActivePage('today');
      if (options.toast) showToast(options.toast);
    }
  };

  const stripOAuthParamsFromUrl = () => {
    if (typeof window === 'undefined') return;
    try {
      const url = new URL(window.location.href);
      const keysToRemove = ['code', 'state', 'error', 'error_code', 'error_description'];
      let changed = false;
      for (const k of keysToRemove) {
        if (url.searchParams.has(k)) {
          url.searchParams.delete(k);
          changed = true;
        }
      }
      if (
        url.hash &&
        /(^|[&#])(access_token|refresh_token|provider_token|expires_in|token_type|error|error_description)=/.test(
          url.hash
        )
      ) {
        url.hash = '';
        changed = true;
      }
      if (changed) {
        window.history.replaceState({}, document.title, `${url.pathname}${url.search}${url.hash}`);
      }
    } catch {
      // Ignore malformed URL edge cases
    }
  };

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted && !hasOAuthCallbackParams(window.location.search, window.location.hash)) {
        oauthExchangeInFlightRef.current = false;
        nativeAuthInFlightRef.current = false;
        clearOAuthRedirectPending();
        setOauthPendingProvider(null);
        setOauthReturningProvider(null);
        setIsOAuthReturning(false);
      }
    };
    const onWindowFocus = () => {
      if (
        !hasOAuthCallbackParams(window.location.search, window.location.hash) &&
        !oauthExchangeInFlightRef.current &&
        !nativeAuthInFlightRef.current &&
        !authBusy.current &&
        !readOAuthRedirectPending()
      ) {
        setOauthPendingProvider(null);
      }
    };
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('focus', onWindowFocus);
    return () => {
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('focus', onWindowFocus);
    };
  }, []);

  useEffect(() => {
    const auth = supabase?.auth;
    const oauthCallbackErr =
      typeof window !== 'undefined'
        ? extractOAuthCallbackError(window.location.search, window.location.hash)
        : null;
    if (oauthCallbackErr) {
      showToast(oauthCallbackErr);
      stripOAuthParamsFromUrl();
      clearOAuthRedirectPending();
      clearPortalIntent();
      oauthExchangeInFlightRef.current = false;
      nativeAuthInFlightRef.current = false;
      setIsOAuthReturning(false);
      setOauthPendingProvider(null);
      setOauthReturningProvider(null);
    }

    if (!auth) {
      setAuthReady(true);
      setIsOAuthReturning(false);
      setOauthReturningProvider(null);
      return;
    }

    const safetyTimer = window.setTimeout(() => {
      if (!authBusy.current && !oauthExchangeInFlightRef.current && !nativeAuthInFlightRef.current) {
        clearOAuthRedirectPending();
        setIsOAuthReturning(false);
        setOauthPendingProvider(null);
        setOauthReturningProvider(null);
        setAuthReady(true);
      }
    }, 8000);
    const hardFailsafeTimer = window.setTimeout(() => {
      oauthExchangeInFlightRef.current = false;
      nativeAuthInFlightRef.current = false;
      clearOAuthRedirectPending();
      setIsOAuthReturning(false);
      setOauthPendingProvider(null);
      setOauthReturningProvider(null);
      setAuthReady(true);
    }, 18000);

    const isRecoveryUrl = (search: string, hash: string) => {
      const s = search.startsWith('?') ? search.slice(1) : search;
      const h = hash.startsWith('#') ? hash.slice(1) : hash;
      return (
        new URLSearchParams(s).get('type') === 'recovery' ||
        new URLSearchParams(h).get('type') === 'recovery'
      );
    };

    if (typeof window !== 'undefined' && isRecoveryUrl(window.location.search, window.location.hash)) {
      passwordRecoveryActiveRef.current = true;
      setIsPasswordRecovery(true);
    }

    const { data } = auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        passwordRecoveryActiveRef.current = true;
        oauthExchangeInFlightRef.current = false;
        nativeAuthInFlightRef.current = false;
        clearOAuthRedirectPending();
        setIsOAuthReturning(false);
        setOauthPendingProvider(null);
        setOauthReturningProvider(null);
        setIsPasswordRecovery(true);
        setAuthReady(true);
        return;
      }
      if (event === 'SIGNED_OUT') {
        signedOutGeneration.current++;
        currentId.current = null;
        passwordRecoveryActiveRef.current = false;
        skipNextClientSaveRef.current = null;
        lastSyncedDisplayNameRef.current = '';
        assignmentApplied.current = '';
        workoutAssignmentApplied.current = '';
        oauthExchangeInFlightRef.current = false;
        nativeAuthInFlightRef.current = false;
        clearMediaCache();
        clearOAuthRedirectPending();
        setPendingTrainerConsent(false);
        setUserId(null);
        setAccountRoles([]);
        setTrainerStatus('none');
        setMemberSubscription(getDefaultSubscriptionSummary());
        setVerifiedIdentity({ email: '', displayName: '', avatarUrl: '' });
        setCoachProfileState({ inviteCode: '', specialties: [], clientVolume: '' });
        setPortalMismatch(null);
        setPendingRoleOnboarding(null);
        setActivePortal('client');
        setStore(buildFreshClientState());
        setOauthPendingProvider(null);
        setOauthReturningProvider(null);
        setIsOAuthReturning(false);
        setAuthReady(true);
        return;
      }
      if ((event === 'INITIAL_SESSION' || event === 'SIGNED_IN') && session?.user) {
        if (passwordRecoveryActiveRef.current) {
          oauthExchangeInFlightRef.current = false;
          setIsOAuthReturning(false);
          setOauthPendingProvider(null);
          setOauthReturningProvider(null);
          setAuthReady(true);
          return;
        }
        oauthExchangeInFlightRef.current = true;
        setTimeout(async () => {
          if (
            passwordRecoveryActiveRef.current ||
            authBusy.current ||
            currentId.current === session.user.id
          ) {
            oauthExchangeInFlightRef.current = false;
            stripOAuthParamsFromUrl();
            clearOAuthRedirectPending();
            setIsOAuthReturning(false);
            setOauthPendingProvider(null);
            setOauthReturningProvider(null);
            setAuthReady(true);
            return;
          }
          const { data } = await auth.getSession();
          if (
            passwordRecoveryActiveRef.current ||
            authBusy.current ||
            currentId.current === session.user.id ||
            data.session?.user.id !== session.user.id
          ) {
            oauthExchangeInFlightRef.current = false;
            stripOAuthParamsFromUrl();
            clearOAuthRedirectPending();
            setIsOAuthReturning(false);
            setOauthPendingProvider(null);
            setOauthReturningProvider(null);
            setAuthReady(true);
            return;
          }
          authBusy.current = true;
          void activateAccount(
            data.session.user,
            readPending(data.session.user.email ?? ''),
            data.session.access_token
          )
            .catch(async (error) => {
              showToast(errorText(error));
              clearPortalIntent();
              clearPending();
              const isOnlineNow = typeof navigator === 'undefined' ? true : navigator.onLine;
              if (!currentId.current && isOnlineNow) {
                try {
                  await auth.signOut({ scope: 'local' });
                } catch {
                  // Ignore local sign-out failure after failed activation
                }
              }
            })
            .finally(() => {
              authBusy.current = false;
              oauthExchangeInFlightRef.current = false;
              stripOAuthParamsFromUrl();
              clearOAuthRedirectPending();
              setIsOAuthReturning(false);
              setOauthPendingProvider(null);
              setOauthReturningProvider(null);
              setAuthReady(true);
            });
        }, 0);
      } else if (event === 'INITIAL_SESSION') {
        oauthExchangeInFlightRef.current = false;
        stripOAuthParamsFromUrl();
        clearOAuthRedirectPending();
        setIsOAuthReturning(false);
        setOauthPendingProvider(null);
        setOauthReturningProvider(null);
        setAuthReady(true);
      }
    });

    const handledNativeUrls = new Set<string>();

    const handleNativeAuthUrl = async (incomingUrl: string, skipBrowserClose = false) => {
      if (!incomingUrl) return;
      let parsed: URL;
      try {
        parsed = new URL(incomingUrl);
      } catch {
        return;
      }
      if (parsed.protocol !== 'com.calothrix.app:' || parsed.hostname !== 'auth') return;
      if (handledNativeUrls.has(incomingUrl)) return;
      handledNativeUrls.add(incomingUrl);
      nativeAuthInFlightRef.current = true;
      oauthExchangeInFlightRef.current = true;
      nativeAuthSessionActiveRef.current = false;
      try {
        setOauthReturningProvider((prev) => prev ?? readOAuthRedirectPending()?.provider ?? 'Google');
        setIsOAuthReturning(true);
        if (!skipBrowserClose) {
          await Browser.close().catch(() => {});
        }
        const callbackErr = extractOAuthCallbackError(parsed.search, parsed.hash);
        if (callbackErr) {
          oauthExchangeInFlightRef.current = false;
          clearOAuthRedirectPending();
          clearPortalIntent();
          setIsOAuthReturning(false);
          setOauthPendingProvider(null);
          setOauthReturningProvider(null);
          setAuthReady(true);
          showToast(callbackErr);
          return;
        }

        if (isRecoveryUrl(parsed.search, parsed.hash)) {
          passwordRecoveryActiveRef.current = true;
          setIsPasswordRecovery(true);
        }

        const code = parsed.searchParams.get('code');
        if (code) {
          const { error: exchangeErr } = await auth.exchangeCodeForSession(code);
          if (exchangeErr) throw exchangeErr;
          return;
        }

        const hashParams = new URLSearchParams(
          parsed.hash.startsWith('#') ? parsed.hash.slice(1) : parsed.hash
        );
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');
        if (accessToken && refreshToken) {
          const { error: sessionErr } = await auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (sessionErr) throw sessionErr;
          return;
        }

        oauthExchangeInFlightRef.current = false;
        clearOAuthRedirectPending();
        setIsOAuthReturning(false);
        setOauthPendingProvider(null);
        setOauthReturningProvider(null);
        setAuthReady(true);
      } catch (err) {
        oauthExchangeInFlightRef.current = false;
        clearOAuthRedirectPending();
        clearPortalIntent();
        setIsOAuthReturning(false);
        setOauthPendingProvider(null);
        setOauthReturningProvider(null);
        setAuthReady(true);
        showToast(errorText(err));
      } finally {
        nativeAuthInFlightRef.current = false;
      }
    };

    nativeAuthUrlHandlerRef.current = handleNativeAuthUrl;

    const nativeUrlListener = Capacitor.isNativePlatform()
      ? CapacitorApp.addListener('appUrlOpen', ({ url }) => {
          void handleNativeAuthUrl(url);
        })
      : null;

    const nativeBrowserFinishedListener = Capacitor.isNativePlatform()
      ? Browser.addListener('browserFinished', () => {
          if (nativeAuthSessionActiveRef.current) return;
          window.setTimeout(() => {
            if (!authBusy.current && !nativeAuthInFlightRef.current && !oauthExchangeInFlightRef.current) {
              clearOAuthRedirectPending();
              setOauthPendingProvider(null);
              setIsOAuthReturning(false);
              setOauthReturningProvider(null);
            }
          }, 1200);
        })
      : null;

    if (Capacitor.isNativePlatform()) {
      void CapacitorApp.getLaunchUrl()
        .then((res) => {
          if (res?.url) void handleNativeAuthUrl(res.url);
        })
        .catch(() => {});
    }

    return () => {
      nativeAuthUrlHandlerRef.current = null;
      window.clearTimeout(safetyTimer);
      window.clearTimeout(hardFailsafeTimer);
      data.subscription.unsubscribe();
      void nativeUrlListener?.then((h) => h.remove()).catch(() => {});
      void nativeBrowserFinishedListener?.then((h) => h.remove()).catch(() => {});
    };
  }, []);

  const completeAuth = async (options: AuthOptions) => {
    if (authBusy.current) return;
    if (!options.email || !options.password) throw new Error('Email and password are required.');
    const db = backend();
    authBusy.current = true;
    try {
      const email = options.email.trim().toLowerCase();
      const portal: PortalKind = options.portal ?? options.role ?? 'client';
      const intent: PortalIntentKind = options.intent ?? (options.isNewAccount ? 'signup' : 'login');
      savePortalIntent(portal, intent);

      if (options.isNewAccount) {
        const { password, ...draft } = options;
        if (draft.certificate && draft.certificate.size > 10 * 1024 * 1024) {
          throw new Error('Your certificate must be 10 MB or less.');
        }

        const { data, error } = await db.auth.signUp({
          email,
          password: password!,
          options: {
            data: { full_name: options.name },
            emailRedirectTo: publicAppOrigin(),
          },
        });

        const isDuplicateEmail =
          (error && /already registered|already exists/i.test(error.message)) ||
          (!error && data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0);

        if (isDuplicateEmail) {
          // Existing Supabase identity adding a second role (e.g., Member -> Trainer or Trainer -> Member)
          const signInRes = await db.auth.signInWithPassword({ email, password: password! });
          if (signInRes.error || !signInRes.data.user || !signInRes.data.session) {
            throw new Error(
              `An account with ${email} already exists. Enter your existing password or continue with Google/Apple to add ${
                portal === 'coach' ? 'Trainer' : 'Member'
              } access.`
            );
          }
          await activateAccount(
            signInRes.data.user,
            { ...options, portal, intent, isNewAccount: false },
            signInRes.data.session.access_token
          );
          return;
        }

        if (error) throw error;

        if (!data.session || !data.user) {
          let draftStored = false;
          if (data.user) {
            draftStored = await rememberOnboarding(data.user.id, {
              ...draft,
              portal,
              intent,
            }).then(() => true, () => false);
          }
          showToast(
            draftStored
              ? 'Check your email to confirm your account in this browser.'
              : 'Check your email to confirm. This browser could not save your setup details.'
          );
          setAuthStep(portal === 'coach' ? 'trainer-login' : 'login');
          return;
        }

        await activateAccount(
          data.user,
          { ...options, portal, intent },
          data.session.access_token
        );
      } else {
        const { data, error } = await db.auth.signInWithPassword({ email, password: options.password });
        if (error) throw error;
        await activateAccount(
          data.user,
          { ...readPending(email), ...options, portal, intent, toast: options.toast },
          data.session.access_token
        );
      }
    } catch (error) {
      clearPortalIntent();
      if (!currentId.current) await db.auth.signOut({ scope: 'local' });
      throw error;
    } finally {
      authBusy.current = false;
    }
  };

  const finishPendingOnboarding = async (options: AuthOptions) => {
    if (!userId) throw new Error('Your sign-in session expired. Please sign in again.');
    const generation = signedOutGeneration.current;
    const db = backend();
    const portal: PortalKind = options.portal ?? options.role ?? activePortal ?? 'client';
    const { data: sessionData } = await db.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) throw new Error('Your sign-in session expired. Please sign in again.');

    const current = latestClientStoreRef.current;
    const cleanOptName =
      options.name?.trim() && !isPlaceholderDisplayName(options.name) ? options.name.trim() : '';
    const cleanVerifiedName =
      verifiedIdentity.displayName && !isPlaceholderDisplayName(verifiedIdentity.displayName)
        ? verifiedIdentity.displayName.trim()
        : '';
    const cleanStoredName =
      current.userProfile?.name && !isPlaceholderDisplayName(current.userProfile.name)
        ? current.userProfile.name.trim()
        : '';
    const fallbackEmail = options.email || verifiedIdentity.email || current.userProfile?.email || '';
    const resolvedName =
      cleanOptName ||
      cleanVerifiedName ||
      cleanStoredName ||
      (fallbackEmail ? deriveNameFromEmail(fallbackEmail, portal === 'coach' ? 'Coach' : 'Member') : '') ||
      (portal === 'coach' ? 'Coach' : 'Member');

    if (portal === 'coach') {
      let certificatePath = coachProfileState.certificatePath;
      if (options.certificate) {
        if (options.certificate.size > 10 * 1024 * 1024) {
          throw new Error('Your certificate must be 10 MB or less.');
        }
        certificatePath = await uploadPrivate(options.certificate, userId);
      }
      if (generation !== signedOutGeneration.current) return;

      const ctx = await submitTrainerApplication({
        displayName: resolvedName,
        avatarUrl: options.avatarUrl || verifiedIdentity.avatarUrl || undefined,
        specialties: options.coachInfo?.specialties,
        clientVolume: options.coachInfo?.clientVolume,
        certIssuer: options.coachInfo?.certIssuer,
        certLicense: options.coachInfo?.certLicense,
        certFileName: options.coachInfo?.certFileName,
        certificatePath,
        preferredInviteCode: options.coachInfo?.inviteCode,
        accessToken,
      });
      if (generation !== signedOutGeneration.current) return;

      applyVerifiedContext(ctx);
      lastSyncedDisplayNameRef.current = `${userId}:${ctx.displayName || resolvedName}`;
      await clearOnboarding(userId).catch(() => {});
      clearPending();

      if (ctx.trainerStatus === 'approved' && ctx.roles.includes('coach')) {
        const nextCoachInfo: CoachProfileInfo = {
          inviteCode: ctx.coachProfile?.inviteCode || options.coachInfo?.inviteCode || '',
          specialties: ctx.coachProfile?.specialties ?? options.coachInfo?.specialties ?? [],
          clientVolume:
            ctx.coachProfile?.clientVolume || options.coachInfo?.clientVolume || 'Just getting started',
          displayName: resolvedName,
          avatarUrl: options.avatarUrl || ctx.avatarUrl || undefined,
          certIssuer: ctx.coachProfile?.certIssuer ?? options.coachInfo?.certIssuer,
          certLicense: ctx.coachProfile?.certLicense ?? options.coachInfo?.certLicense,
          certFileName: ctx.coachProfile?.certFileName ?? options.coachInfo?.certFileName,
          certificatePath: ctx.coachProfile?.certificatePath ?? certificatePath,
        };
        setCoachProfileState((prev) => ({ ...prev, ...nextCoachInfo }));
        const existingWs = await loadState<Record<string, any>>(userId, 'workspace').catch(() => null);
        await saveState(userId, 'workspace', {
          ...(existingWs && typeof existingWs === 'object' ? existingWs : {}),
          coachInfo: {
            ...(existingWs?.coachInfo && typeof existingWs.coachInfo === 'object'
              ? existingWs.coachInfo
              : {}),
            ...nextCoachInfo,
          },
        }).catch(() => {});

        setPortalMismatch(null);
        setPendingRoleOnboarding(null);
        setActivePortal('coach');
        saveLastPortalPreference(userId, 'coach');
        setAuthStep('welcome');
        if (options.toast) showToast(options.toast);
      } else {
        setActivePortal('coach');
        setPendingRoleOnboarding(null);
        setPortalMismatch({
          requestedPortal: 'coach',
          reason: ctx.trainerStatus === 'rejected' ? 'coach-rejected' : 'coach-pending',
          email: ctx.email,
        });
        setAuthStep('trainer-login');
      }
      return;
    }

    // Member onboarding completion
    const ctx = await activateMemberRole({
      displayName: resolvedName,
      avatarUrl: options.avatarUrl || verifiedIdentity.avatarUrl || undefined,
      accessToken,
    });
    if (generation !== signedOutGeneration.current) return;

    const email = ctx.email || current.userProfile?.email || options.email || '';
    const baseWeightEntries =
      typeof options.weightKg === 'number' && Number.isFinite(options.weightKg) && options.weightKg > 0
        ? (() => {
            const now = new Date();
            return [
              {
                id: safeRandomUUID(),
                dateISO: current.lastTodayISO ?? todayISO,
                dateLabel: formatShortDateNoComma(now),
                shortDate: `${now.getDate()} ${MONTHS_SHORT[now.getMonth()]}`,
                weight: options.weightKg,
                hasPhoto: false,
              },
            ];
          })()
        : current.weightEntries;

    const next: CalothrixStoreState = {
      ...current,
      goals: { ...current.goals, ...options.goalsPatch },
      weightEntries: baseWeightEntries,
      userProfile: {
        ...current.userProfile!,
        email,
        name: resolvedName,
        handle: `@${resolvedName.toLowerCase().replace(/[^a-z0-9]+/g, '.')}`,
        ...(options.country ? { country: options.country } : {}),
        ...(options.gender ? { gender: options.gender } : {}),
        ...(options.units ? { units: options.units } : {}),
        ...(options.height ? { height: options.height } : {}),
        ...(options.activityLevel ? { activityLevel: options.activityLevel } : {}),
        ...(options.avatarUrl ? { avatarUrl: options.avatarUrl } : {}),
        plan: ctx.subscription.isActive ? ctx.subscription.planLabel : 'Calothrix Free',
      },
      authCompleted: true,
      accountRole: 'client',
      isNewCoachWorkspace: false,
    };

    if (!isPlaceholderDisplayName(resolvedName) && !ctx.roles.includes('coach')) {
      const { error: accountError } = await db
        .from('calothrix_accounts')
        .update({ display_name: resolvedName })
        .eq('user_id', userId);
      if (accountError) throw accountError;
    }

    await saveState(userId, 'client', next);
    if (options.trainerCode) {
      const { data: rpcData, error } = await db.rpc('calothrix_connect', { code: options.trainerCode });
      if (error) {
        showToast(errorText(error));
      } else {
        const { coachName } = recordConnectRpcRequest(rpcData, userId);
        if (!options.toast) {
          showToast(`Request sent to ${coachName} — waiting for trainer acceptance`);
        }
      }
    }
    if (generation !== signedOutGeneration.current) return;

    applyVerifiedContext(ctx);
    await clearOnboarding(userId).catch(() => {});
    clearPending();
    skipNextClientSaveRef.current = userId;
    latestClientStoreRef.current = next;
    lastSyncedDisplayNameRef.current = `${userId}:${resolvedName}`;
    setStore(next);
    setPortalMismatch(null);
    setPendingRoleOnboarding(null);
    setActivePortal('client');
    saveLastPortalPreference(userId, 'client');
    setAuthStep('welcome');
    setActivePage('today');
    if (options.toast) showToast(options.toast);
  };

  const cancelPendingOnboarding = async (nextStep: AuthFlowStep = 'signup') => {
    try {
      clearMediaCache();
      clearPortalIntent();
      clearOAuthRedirectPending();
      clearPending();
      setPendingRoleOnboarding(null);
      setPortalMismatch(null);
      if (supabase?.auth) {
        const { error } = await supabase.auth.signOut({ scope: 'local' });
        if (error) throw error;
      }
      setAuthStep(nextStep);
      setActivePage('today');
    } catch (error) {
      showToast(errorText(error));
    }
  };

  const startUpgradeToTrainer = () => {
    setPortalMismatch(null);
    setPendingRoleOnboarding('coach');
    setActivePortal('coach');
    setAuthStep('trainer-onboarding-specialty');
  };

  const clearPortalMismatch = async (nextStep: AuthFlowStep = 'trainer-login') => {
    await cancelPendingOnboarding(nextStep);
  };

  const switchPortal = async (portal: PortalKind): Promise<boolean> => {
    if (!userId) return false;
    try {
      if (
        portal === 'coach' &&
        shouldAllowClientStateAutoSave({
          userId,
          activePortal,
          accountRoles,
          authCompleted: latestClientStoreRef.current.authCompleted,
        })
      ) {
        await saveState(userId, 'client', latestClientStoreRef.current).catch(() => {});
        await flushState(userId).catch(() => {});
      }

      const ctx = await fetchVerifiedAccountContext();
      applyVerifiedContext(ctx);

      if (portal === 'coach') {
        if (!ctx.roles.includes('coach') || ctx.trainerStatus !== 'approved') {
          showToast(
            ctx.trainerStatus === 'pending'
              ? 'Your trainer application is awaiting approval.'
              : 'Trainer access is not active on this account.'
          );
          return false;
        }
        const ws = await loadState<Record<string, any>>(userId, 'workspace').catch(() => null);
        if (ws?.coachInfo && typeof ws.coachInfo === 'object') {
          setCoachProfileState((prev) => ({ ...prev, ...ws.coachInfo }));
        }
        setPortalMismatch(null);
        setPendingRoleOnboarding(null);
        setActivePortal('coach');
        saveLastPortalPreference(userId, 'coach');
        return true;
      }

      // portal === 'client'
      const targetCtx = !ctx.roles.includes('client')
        ? await activateMemberRole({
            displayName: ctx.displayName,
            avatarUrl: ctx.avatarUrl || undefined,
          })
        : ctx;
      if (targetCtx !== ctx) {
        applyVerifiedContext(targetCtx);
      }
      const authUser = (await backend().auth.getUser()).data.user;
      if (authUser) {
        await hydrateClientPortalState(authUser, targetCtx, { onboardingCompleted: true });
      }
      setPortalMismatch(null);
      setPendingRoleOnboarding(null);
      setActivePortal('client');
      saveLastPortalPreference(userId, 'client');
      setActivePage('today');
      return true;
    } catch (error) {
      showToast(errorText(error));
      return false;
    }
  };

  const activateMemberTrial = async (planId: 'annual' | 'monthly') => {
    const ctx = await startMemberSubscriptionTrial(planId);
    applyVerifiedContext(ctx);
    setStore((prev) => ({
      ...prev,
      userProfile: prev.userProfile
        ? { ...prev.userProfile, plan: ctx.subscription.planLabel }
        : prev.userProfile,
    }));
  };

  const refreshAccountContext = async () => {
    if (!userId) return;
    const ctx = await fetchVerifiedAccountContext();
    applyVerifiedContext(ctx);
  };

  const cancelOAuthPending = () => {
    if (Capacitor.isNativePlatform() && nativeAuthSessionActiveRef.current) {
      nativeAuthSessionActiveRef.current = false;
      void NativeOAuth.cancelAuthSession().catch(() => {});
    }
    stripOAuthParamsFromUrl();
    clearOAuthRedirectPending();
    clearPortalIntent();
    clearPending();
    oauthExchangeInFlightRef.current = false;
    nativeAuthInFlightRef.current = false;
    setIsOAuthReturning(false);
    setOauthPendingProvider(null);
    setOauthReturningProvider(null);
    setAuthReady(true);
  };

  const sendPasswordReset = async (email: string) => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@')) {
      throw new Error('Enter a valid email address first.');
    }
    const { error } = await backend().auth.resetPasswordForEmail(trimmed, {
      redirectTo: oauthRedirectUrl(),
    });
    if (error) throw error;
  };

  const completePasswordRecovery = async (newPassword: string) => {
    if (newPassword.length < 10) {
      throw new Error('Password must be at least 10 characters.');
    }
    const { error } = await backend().auth.updateUser({ password: newPassword });
    if (error) throw error;
    passwordRecoveryActiveRef.current = false;
    setIsPasswordRecovery(false);
    stripOAuthParamsFromUrl();
    showToast('Password updated');
  };

  const cancelPasswordRecovery = () => {
    passwordRecoveryActiveRef.current = false;
    setIsPasswordRecovery(false);
    stripOAuthParamsFromUrl();
  };

  const backHandlersRef = useRef<Array<() => boolean>>([]);
  const registerBackHandler = useCallback((handler: () => boolean) => {
    backHandlersRef.current.push(handler);
    return () => {
      const idx = backHandlersRef.current.lastIndexOf(handler);
      if (idx !== -1) {
        backHandlersRef.current.splice(idx, 1);
      }
    };
  }, []);

  const backStateRef = useRef({
    plusSheetOpen,
    profileOpen,
    proModalOpen,
    pendingTrainerConsent,
    isPasswordRecovery,
    todayTrainerOpen,
    activePage,
    workoutSubView,
    isAuthenticated,
    authStep,
    activityReturnPage,
    nutritionReturnPage,
    weightReturnPage,
    photosReturnPage,
    logWeightReturnPage,
    outdoorReturnPage,
    mealReturnPage,
  });
  backStateRef.current = {
    plusSheetOpen,
    profileOpen,
    proModalOpen,
    pendingTrainerConsent,
    isPasswordRecovery,
    todayTrainerOpen,
    activePage,
    workoutSubView,
    isAuthenticated,
    authStep,
    activityReturnPage,
    nutritionReturnPage,
    weightReturnPage,
    photosReturnPage,
    logWeightReturnPage,
    outdoorReturnPage,
    mealReturnPage,
  };

  const performInAppBack = useCallback((): boolean => {
    const s = backStateRef.current;
    if (s.isPasswordRecovery) {
      setIsPasswordRecovery(false);
      return true;
    }
    if (s.pendingTrainerConsent) {
      return true;
    }
    if (s.plusSheetOpen) {
      setPlusSheetOpen(false);
      return true;
    }
    for (let i = backHandlersRef.current.length - 1; i >= 0; i -= 1) {
      if (backHandlersRef.current[i]()) {
        return true;
      }
    }
    if (s.proModalOpen) {
      setProModalOpen(false);
      return true;
    }
    if (s.profileOpen) {
      setProfileOpen(false);
      return true;
    }
    if (!s.isAuthenticated) {
      if (s.authStep === 'login' || s.authStep === 'signup' || s.authStep === 'trainer-login') {
        setAuthStep('welcome');
        return true;
      }
      if (s.authStep === 'trainer-signup' || s.authStep === 'trainer-create-account') {
        setAuthStep('trainer-login');
        return true;
      }
      if (s.authStep.startsWith('trainer-onboarding-')) {
        setAuthStep('trainer-signup');
        return true;
      }
      if (s.authStep.startsWith('onboarding-')) {
        setAuthStep('signup');
        return true;
      }
      return false;
    }
    if (s.activePage === 'today' && s.todayTrainerOpen) {
      setTodayTrainerOpen(false);
      return true;
    }
    if (s.activePage === 'workout' && s.workoutSubView !== 'setup') {
      setWorkoutSubView('setup');
      return true;
    }
    if (s.activePage === 'add-food') {
      setActivePage(s.mealReturnPage);
      return true;
    }
    if (s.activePage === 'activity') {
      setActivePage(s.activityReturnPage);
      return true;
    }
    if (s.activePage === 'nutrition') {
      setActivePage(s.nutritionReturnPage);
      return true;
    }
    if (s.activePage === 'weight') {
      setActivePage(s.weightReturnPage);
      return true;
    }
    if (s.activePage === 'photos') {
      setActivePage(s.photosReturnPage);
      return true;
    }
    if (s.activePage === 'log-weight') {
      setActivePage(s.logWeightReturnPage);
      return true;
    }
    if (s.activePage === 'outdoor') {
      const safeReturn =
        s.outdoorReturnPage === 'outdoor' || s.outdoorReturnPage === 'outdoor-history'
          ? 'today'
          : s.outdoorReturnPage;
      setActivePage(safeReturn);
      return true;
    }
    if (s.activePage === 'outdoor-history') {
      setActivePage('outdoor');
      return true;
    }
    if (s.activePage !== 'today') {
      setActivePage('today');
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const listener = CapacitorApp.addListener('backButton', () => {
      if (!performInAppBack()) {
        void CapacitorApp.exitApp();
      }
    });
    return () => {
      void listener.then((h) => h.remove()).catch(() => {});
    };
  }, [performInAppBack]);

  const isAtBackRoot =
    !isPasswordRecovery &&
    !plusSheetOpen &&
    !proModalOpen &&
    !profileOpen &&
    (!isAuthenticated
      ? authStep === 'welcome'
      : activePage === 'today' && !todayTrainerOpen);

  useEffect(() => {
    if (Capacitor.isNativePlatform() || typeof window === 'undefined') return;
    if (!authReady || isOAuthReturning || isAtBackRoot) return;
    if (hasOAuthCallbackParams(window.location.search, window.location.hash)) return;
    try {
      const state = window.history.state as { calothrixNavGuard?: boolean } | null;
      if (!state?.calothrixNavGuard) {
        window.history.pushState({ calothrixNavGuard: true }, '');
      }
    } catch {
      // Ignore sandboxed history restrictions
    }
  }, [authReady, isOAuthReturning, isAtBackRoot, activePage, workoutSubView, authStep]);

  useEffect(() => {
    if (Capacitor.isNativePlatform() || typeof window === 'undefined') return;
    const onPopState = () => {
      if (hasOAuthCallbackParams(window.location.search, window.location.hash)) return;
      performInAppBack();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [performInAppBack]);

  const oauth = async (
    provider: 'Google' | 'Apple',
    role: 'client' | 'coach' = 'client',
    options?: AuthOptions,
    intent?: PortalIntentKind
  ) => {
    if (oauthPendingProvider) return;
    setOauthPendingProvider(provider);
    setOauthReturningProvider(provider);
    try {
      const resolvedIntent: PortalIntentKind =
        intent ?? options?.intent ?? (options?.isNewAccount ? 'signup' : 'login');
      savePortalIntent(role, resolvedIntent);
      markBootSplashShown();
      markOAuthRedirectPending(provider, authStep);

      const { password: _password, certificate: _certificate, ...safeOptions } = options ?? {};
      const storableOptions = {
        ...safeOptions,
        role,
        portal: role,
        intent: resolvedIntent,
        avatarUrl:
          safeOptions.avatarUrl && safeOptions.avatarUrl.length < 100_000
            ? safeOptions.avatarUrl
            : undefined,
      };
      writePending(storableOptions);
      const isNative = Capacitor.isNativePlatform();
      const { data, error } = await backend().auth.signInWithOAuth({
        provider: provider.toLowerCase() as 'google' | 'apple',
        options: {
          redirectTo: oauthRedirectUrl(),
          skipBrowserRedirect: isNative,
          queryParams:
            provider === 'Google'
              ? { prompt: 'select_account' }
              : undefined,
        },
      });
      if (error) throw error;
      if (isNative) {
        if (!data?.url) {
          throw new Error(`Could not start ${provider} sign-in.`);
        }
        let parsedAuthUrl: URL;
        try {
          parsedAuthUrl = new URL(data.url);
        } catch {
          throw new Error(`Could not start ${provider} sign-in.`);
        }
        if (parsedAuthUrl.protocol !== 'https:') {
          throw new Error(`Could not start ${provider} sign-in.`);
        }

        const isNativePluginAvailable = Capacitor.isPluginAvailable('NativeOAuth');
        if (isNativePluginAvailable) {
          nativeAuthSessionActiveRef.current = true;
          try {
            const result = await NativeOAuth.startAuthSession({
              url: data.url,
              callbackScheme: 'com.calothrix.app',
              prefersEphemeralWebBrowserSession: false,
            });
            nativeAuthSessionActiveRef.current = false;
            if (result.canceled || !result.url) {
              cancelOAuthPending();
              return;
            }
            if (nativeAuthUrlHandlerRef.current) {
              await nativeAuthUrlHandlerRef.current(result.url, true);
            }
            return;
          } catch (nativeErr) {
            nativeAuthSessionActiveRef.current = false;
            const code =
              nativeErr && typeof nativeErr === 'object' && 'code' in nativeErr
                ? String((nativeErr as { code?: unknown }).code)
                : '';
            const msg = errorText(nativeErr);
            if (code !== 'UNIMPLEMENTED' && !/not implemented|unimplemented/i.test(msg)) {
              throw nativeErr;
            }
          }
        }

        await Browser.open({
          url: data.url,
          windowName: '_self',
          presentationStyle: 'fullscreen',
          toolbarColor: '#FFFFFF',
        });
      }
    } catch (error) {
      nativeAuthSessionActiveRef.current = false;
      clearOAuthRedirectPending();
      clearPortalIntent();
      setOauthPendingProvider(null);
      setOauthReturningProvider(null);
      showToast(errorText(error));
    }
  };

  const signOut = async () => {
    try {
      let synced = true;
      if (
        shouldAllowClientStateAutoSave({
          userId,
          activePortal,
          accountRoles,
          authCompleted: store.authCompleted,
        })
      ) {
        await saveState(userId!, 'client', latestClientStoreRef.current).catch(() => { synced = false; });
        const flushed = await flushState(userId!);
        synced = synced && flushed;
      }
      clearMediaCache();
      clearPortalIntent();
      clearOAuthRedirectPending();
      if (userId) {
        clearUserInquiriesCache(userId);
      }
      clearPending();
      const { error } = await backend().auth.signOut({ scope: 'local' });
      if (error) throw error;
      setPortalMismatch(null);
      setPendingRoleOnboarding(null);
      setAuthStep('welcome');
      setActivePage('today');
      showToast(synced ? 'Signed out of Calothrix' : 'Signed out (some latest changes may not have synced)');
    } catch (error) { showToast(errorText(error)); }
  };

  const deleteAccount = async () => {
    const deletingUid = currentId.current || userId;
    await deleteMyAccount();
    clearMediaCache();
    clearPortalIntent();
    clearOAuthRedirectPending();
    clearActiveOutdoorDraft();
    if (deletingUid) {
      clearUserLocalCatalogData(deletingUid);
      clearPendingOutdoorQueue(deletingUid);
      try {
        localStorage.removeItem(`calothrix_last_portal_v1_${deletingUid}`);
      } catch {
        /* Restricted browser storage. */
      }
    }
    clearPending();
    try { await backend().auth.signOut({ scope: 'local' }); } catch { /* Account was already deleted remotely. */ }
    setPortalMismatch(null);
    setPendingRoleOnboarding(null);
    setAuthStep('welcome');
    setActivePage('today');
    showToast('Your account and data have been permanently deleted');
  };

  const value: CalothrixContextValue = {
    activePage,
    activityReturnPage,
    nutritionReturnPage,
    weightReturnPage,
    photosReturnPage,
    logWeightReturnPage,
    outdoorReturnPage,
    preferredOutdoorActivity,
    setPreferredOutdoorActivity,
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
    updateMeal,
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
    approveTrainer,
    declineTrainerInvite,
    switchTrainer,
    pendingTrainerConsent,
    resolveTrainerConsent,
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
    removeWeightPhoto,
    measurements,
    updateMeasurement,
    trackedExercises: store.trackedExercises,
    addTrackedExercise,
    todayExercises: store.todayExercises,
    logWorkoutSession,
    completedWorkoutsByDate: store.completedWorkoutsByDate ?? {},
    outdoorSessions: store.outdoorSessions ?? [],
    logOutdoorSession,
    deleteOutdoorSession,
    workoutMinutesByDate,
    caloriesBurnedByDate,
    workoutMinutesByDay,
    caloriesBurnedByDay,
    completedWorkoutDays,
    streakDays,
    workoutPlan: store.workoutPlan ?? null,
    saveWorkoutPlan,
    workoutSubView,
    setWorkoutSubView,
    todayTrainerOpen,
    setTodayTrainerOpen,
    plusSheetOpen,
    setPlusSheetOpen,
    registerBackHandler,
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
    authReady,
    isOAuthReturning,
    oauthReturningProvider,
    oauthPendingProvider,
    cancelOAuthPending,
    isPasswordRecovery,
    sendPasswordReset,
    completePasswordRecovery,
    cancelPasswordRecovery,
    isAuthenticated,
    isOAuthOnboarding,
    accountRole,
    accountRoles,
    activePortal,
    trainerStatus,
    memberSubscriptionStatus,
    memberSubscription,
    isMemberSubscribed,
    portalMismatch,
    coachInfo,
    isNewCoachWorkspace,
    clearNewCoachWorkspaceFlag,
    updateCoachInfo,
    authStep,
    setAuthStep,
    completeAuth,
    finishPendingOnboarding,
    cancelPendingOnboarding,
    oauth,
    switchPortal,
    startUpgradeToTrainer,
    clearPortalMismatch,
    activateMemberTrial,
    refreshAccountContext,
    userId,
    signOut,
    deleteAccount,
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

export function useAndroidBackHandler(enabled: boolean, onBack: () => boolean | void) {
  const { registerBackHandler } = useCalothrix();
  const onBackRef = useRef(onBack);
  onBackRef.current = onBack;

  useEffect(() => {
    if (!enabled) return;
    return registerBackHandler(() => onBackRef.current() !== false);
  }, [enabled, registerBackHandler]);
}
