export type AppPage = 'today' | 'nutrition' | 'add-food' | 'diary' | 'activity' | 'weight' | 'water';

export type NutritionTab = 'all' | 'protein' | 'carbs' | 'fat' | 'fibre';
export type ActivityTab = 'volume' | 'time' | 'calories' | 'exercises';
export type TimeframeRange = 'day' | 'week' | 'month';
export type WeightRange = '1 Week' | '1 Month' | '3 Months' | '1 Year' | 'All';
export type MealSlot = 'breakfast' | 'lunch' | 'snack' | 'dinner';
export type QuickActionMode = 'log-food' | 'barcode-scan' | 'voice-log' | 'meal-scan';

export interface MealEntry {
  id: string;
  slot: MealSlot;
  title: string;
  itemsSummary: string;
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
}

export interface WeightEntry {
  id: string;
  dateISO: string;
  dateLabel: string;
  shortDate: string;
  weight: number;
  hasPhoto: boolean;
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
  workoutMinutes: number;
  workoutBurnKcal: number;
  weeklyWorkoutDays: number;
  weightStartKg: number;
  weightGoalKg: number;
  waterGoalMl: number;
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
