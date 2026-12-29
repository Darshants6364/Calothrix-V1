export type AppPage =
  | 'today'
  | 'nutrition'
  | 'add-food'
  | 'diary'
  | 'workout'
  | 'activity'
  | 'progress'
  | 'log-weight'
  | 'weight'
  | 'water'
  | 'outdoor'
  | 'outdoor-history'
  | 'profile'
  | 'trainer';

export type ProgressTab = 'overview' | 'calories' | 'macros' | 'workouts' | 'weight' | 'photos';
export type NutritionTab = 'all' | 'protein' | 'carbs' | 'fat' | 'fibre';
export type ActivityTab = 'volume' | 'time' | 'calories' | 'exercises';
export type TimeframeRange = 'day' | 'week' | 'month';
export type WeightRange = '1 Week' | '1 Month' | '3 Months' | '1 Year' | 'All';
export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';
export type QuickActionMode = 'log-food' | 'barcode-scan' | 'voice-log' | 'meal-scan';
export type FoodLibraryTab = 0 | 1 | 2 | 3;

export interface MealEntry {
  id: string;
  slot: MealSlot;
  title: string;
  itemsSummary: string;
  serving?: string;
  brand?: string;
  imageUrl?: string;
  ingredientsSummary?: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
}

export interface MealComponentItem {
  id: string;
  name: string;
  serving: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
}

export interface SavedMeal {
  id: string;
  slot: MealSlot;
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  servings?: number;
  directions?: string;
  photoDataUrl?: string;
  items?: MealComponentItem[];
}

export interface RecipeIngredient {
  id: string;
  name: string;
  amount: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
}

export interface SavedRecipe {
  id: string;
  name: string;
  servings: number;
  prepMinutes?: number;
  ingredients: RecipeIngredient[];
  kcalPerServing: number;
  proteinPerServing: number;
  carbsPerServing: number;
  fatPerServing: number;
  fibrePerServing: number;
  instructions?: string;
  sourceUrl?: string;
}

export interface CustomFood {
  id: string;
  name: string;
  brand?: string;
  serving: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
}

export interface UserProfile {
  name: string;
  handle: string;
  since: string;
  memberSinceFull: string;
  email: string;
  country?: string;
  gender: 'Male' | 'Female' | 'Other';
  dob: string;
  height: string;
  activityLevel: string;
  plan: string;
  avatarUrl: string;
  units: 'metric' | 'imperial';
  energyUnit?: 'kcal' | 'kJ';
  appearance?: 'Light' | 'Dark' | 'System';
  startOfWeek?: 'Monday' | 'Sunday';
  restTimerSound?: boolean;
  autoFillRecentMeals?: boolean;
  shareNutritionWithTrainer?: boolean;
  shareWorkoutActivity?: boolean;
  profileVisibility?: 'Private' | 'Trainer only';
  usageAnalytics?: boolean;
}

export interface TrainerProfile {
  id: string;
  name: string;
  initials: string;
  program: string;
  avatarUrl?: string;
}

export interface TrainerRecipe {
  id: string;
  slot?: MealSlot;
  tag: string;
  name: string;
  coachNote: string;
  serving: string;
  imageUrl?: string;
  ingredientsSummary?: string;
  prepSteps?: string[];
  youtubeUrl?: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
}

export interface FavoriteFood {
  id: string;
  name: string;
  serving: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
}

export interface WeightEntry {
  id: string;
  dateISO: string;
  dateLabel: string;
  shortDate: string;
  weight: number;
  hasPhoto: boolean;
  photoDataUrl?: string;
}

export interface BodyMeasurement {
  id: string;
  label: string;
  value: number;
  unit: string;
  delta: number;
}

export interface TrackedExercise {
  id: string;
  name: string;
  bestText: string;
  rmText: string;
  isTopPr?: boolean;
}

export interface WorkoutExerciseLog {
  id: string;
  name: string;
  muscleGroup: string;
  setsReps: string;
  volumeText: string;
  isPr?: boolean;
}

export interface WorkoutPlanExercise {
  id: string;
  name: string;
  setsReps: string;
  muscleGroup: string;
  weightKg?: number;
}

export interface CompletedMuscleGroupSummary {
  muscle: string;
  exerciseNames: string;
  completedCount: number;
  totalCount: number;
}

export interface CompletedWorkoutSummary {
  dateISO: string;
  focusHeadline: string;
  durationMinutes: number;
  durationSeconds?: number;
  caloriesBurned: number;
  totalVolumeKg: number;
  setsCount: number;
  exercisesCount: number;
  muscleSummaries: CompletedMuscleGroupSummary[];
  completedAtISO: string;
}

export interface WorkoutPlanDay {
  dayIndex: number; // 0 (Sun) - 6 (Sat)
  dayShort: string;
  dayName: string;
  isRest: boolean;
  focus: string;
  durationMin: number;
  exercises: WorkoutPlanExercise[];
}

export interface WorkoutPlan {
  id: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  goal: 'Build muscle' | 'Lose fat' | 'Get stronger' | 'Athletic conditioning';
  split:
    | 'AI Hybrid Split'
    | 'Push / Pull / Legs'
    | 'Upper / Lower'
    | 'Full body'
    | 'One muscle a day';
  equipment: 'Full gym' | 'Dumbbells only' | 'Bodyweight';
  daysPerWeek: number;
  sessionMinutes: number;
  days: WorkoutPlanDay[];
  updatedAtISO: string;
}

export interface WaterDay {
  dayNum: number;
  dateISO: string;
  short: string;
  label: string;
  dateSub: string;
  ml: number;
  lastAddedMl: number;
  isToday?: boolean;
}

export interface CalothrixGoals {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  calorieGoalType?: 'Fat loss' | 'Maintenance' | 'Muscle gain';
  activityBonus?: 'Include workout burn' | 'Fixed daily target';
  workoutMinutes: number;
  workoutBurnKcal: number;
  weeklyWorkoutDays: number;
  preferredSplit?:
    | 'AI Hybrid Split'
    | 'Push / Pull / Legs'
    | 'Upper / Lower'
    | 'Full body'
    | 'One muscle a day';
  trainingDays?: boolean[];
  weightStartKg: number | null;
  weightGoalKg: number | null;
  weightGoalType?: 'Lose weight' | 'Maintain weight' | 'Gain weight';
  weeklyPace?: '0.25 kg / week' | '0.5 kg / week' | '0.75 kg / week' | '1.0 kg / week';
  waterGoalMl: number;
  cupSizeMl?: number;
  hydrationUnit?: 'Milliliters (ml)' | 'Fluid ounces (oz)';
  workoutDayBoostMl?: number;
}

export interface DaySummary {
  dayNum: number;
  dateISO: string;
  monthIndex: number;
  year: number;
  weekdayShort: string;
  label: string;
  workoutMinutes: number;
  caloriesBurned: number;
  kcalTarget: number;
}

export type StreakCircleStatus = 'complete' | 'over' | 'partial' | 'empty';

export type OutdoorActivityType = 'walking' | 'jogging' | 'running';

export interface OutdoorLatLng {
  lat: number;
  lng: number;
}

export interface OutdoorTelemetrySample {
  elapsedSec: number;
  distanceKm: number;
  speedKmh: number;
  elevationM?: number;
}

export interface OutdoorActivitySession {
  id: string;
  dateISO: string;
  type: OutdoorActivityType;
  distanceKm: number;
  durationSeconds: number;
  avgSpeedKmh: number;
  maxSpeedKmh?: number;
  elevationGainM?: number;
  stepsEstimate?: number;
  caloriesBurned: number;
  gpsMode: 'gps' | 'indoor' | 'simulated';
  routePoints?: OutdoorLatLng[];
  telemetrySamples?: OutdoorTelemetrySample[];
  startedAtISO?: string;
  completedAtISO: string;
}
