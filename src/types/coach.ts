import type {
  MealEntry,
  MealSlot,
  OutdoorActivityType,
  TrackedExercise,
  WorkoutExerciseLog,
  WorkoutPlanDay,
} from './calothrix';

export interface CoachClientOutdoorSession {
  id: string;
  dateISO: string;
  type: OutdoorActivityType;
  distanceKm: number;
  durationSeconds: number;
  avgSpeedKmh: number;
  caloriesBurned: number;
  completedAt: string;
}

export interface CoachClientDayWorkout {
  focusHeadline: string;
  durationMinutes: number;
  caloriesBurned: number;
  totalVolumeKg: number;
  exercises: WorkoutExerciseLog[];
}

export interface CoachClientDayLog {
  dateISO: string;
  weekdayShort: string;
  shortDate: string;
  meals: MealEntry[];
  waterMl: number;
  weightKg?: number;
  workout?: CoachClientDayWorkout | null;
  coachDayComment?: string;
}

export interface CoachMessage {
  id: string;
  sender: 'client' | 'coach';
  text: string;
  timeLabel: string;
}

export interface CoachClientProgressPhoto {
  id: string;
  label: string;
  imageUrl: string;
  weightKg: number;
  dateLabel: string;
}

export interface CoachClient {
  id: string;
  name: string;
  initials: string;
  avatarTone: 'lime' | 'coral' | 'sky' | 'neutral';
  avatarUrl?: string;
  isLiveUserSync?: boolean;
  goalLabel: string;
  dietPreference: string;
  status: 'ontrack' | 'review' | 'rest';
  statusLabel: string;
  weekLabel?: string;
  totalWeeks?: number;
  streakDays?: number;
  startWeightKg?: number;
  kcalTarget: number;
  proteinTarget: number;
  carbsTarget: number;
  fatTarget: number;
  fibreTarget: number;
  waterTargetMl: number;
  dailyStepsGoal?: number;
  dailyDistanceGoalKm?: number;
  weeklyOutdoorDays?: number;
  mealsPerDay?: 3 | 4 | 5;
  currentWeightKg: number;
  targetWeightKg: number;
  weightHistory7d: Array<{ dateISO: string; label: string; weightKg: number }>;
  planId?: string;
  planName: string;
  lastCheckIn: string;
  coachNote: string;
  prescribedMeals?: CoachPrescribedMeal[];
  progressPhotos?: CoachClientProgressPhoto[];
  photoRequested?: boolean;
  days7: CoachClientDayLog[];
  weeklySchedule: WorkoutPlanDay[];
  trackedPrs: TrackedExercise[];
  outdoorSessions?: CoachClientOutdoorSession[];
  messages: CoachMessage[];
  hasSharedData?: boolean;
  sharedNutrition?: boolean;
  sharedWorkouts?: boolean;
  sharedProgressPhotos?: boolean;
}

export interface CoachClientRequest {
  id: string;
  name: string;
  initials: string;
  avatarTone: CoachClient['avatarTone'];
  goalLabel: string;
  dietPreference: string;
  requestedAtLabel: string;
  note: string;
  currentWeightKg: number;
  targetWeightKg: number;
  kcalTarget: number;
  proteinTarget: number;
  carbsTarget: number;
  fatTarget: number;
  fibreTarget: number;
  waterTargetMl: number;
  sourceLabel?: string;
}

export interface CoachPrescribedMeal {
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
}

export interface CoachPlanTemplate {
  id: string;
  name: string;
  category: string;
  split: string;
  equipment: 'Full gym' | 'Dumbbells only' | 'Bodyweight';
  daysPerWeek: number;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  waterGoalMl: number;
  dietaryNotes: string;
  prescribedMeals: CoachPrescribedMeal[];
  weeklySchedule: WorkoutPlanDay[];
  assignedClientIds: string[];
  createdAtISO: string;
}

export type CoachRecipeCategory = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export interface CoachRecipeItem {
  id: string;
  name: string;
  category: CoachRecipeCategory;
  prepMinutes: number;
  serving: string;
  ingredientsSummary: string;
  prepSteps?: string[];
  coachNote: string;
  imageUrl?: string;
  youtubeUrl?: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  assignedClientIds: string[];
  publishedToClients?: boolean;
  publishedToPublic?: boolean;
  publishedAtISO?: string;
  accentTone: 'lime' | 'coral' | 'sky' | 'green';
}

export interface PublicCoachCertification {
  id: string;
  name: string;
  issuer: string;
  year: string;
  verified: boolean;
}

export interface PublicCoachReview {
  id: string;
  coachId: string;
  rating: number;
  text: string;
  clientFirstName: string;
  monthLabel: string;
}

export interface PublicCoachProfile {
  coachId: string;
  name: string;
  initials: string;
  avatarUrl?: string;
  headline: string;
  location: string;
  onlineCoaching: boolean;
  languages: string;
  specialties: string[];
  yearsCoaching: number | null;
  activeClientsCount: number | null;
  bio: string;
  certifications: PublicCoachCertification[];
  rating: number | null;
  reviewCount: number;
  reviews: PublicCoachReview[];
  updatedAtISO: string;
}

export interface PublicCoachRecipe {
  id: string;
  coachId: string;
  coachName: string;
  coachInitials: string;
  coachAvatarUrl?: string;
  name: string;
  category: CoachRecipeCategory;
  prepMinutes: number;
  serving: string;
  ingredientsSummary: string;
  prepSteps?: string[];
  coachNote: string;
  imageUrl?: string;
  youtubeUrl?: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  publishedAtISO: string;
}

export interface PublicInquiryMessage {
  id: string;
  senderRole: 'user' | 'coach';
  senderName: string;
  body: string;
  createdAtISO: string;
}

export type PublicCoachingInquiryStatus =
  | 'open'
  | 'pending_coach'
  | 'pending_user'
  | 'invited'
  | 'connected'
  | 'closed';

export interface PublicCoachingInquiry {
  id: string;
  coachId: string;
  coachName: string;
  userId: string;
  userName: string;
  userInitials: string;
  recipeId?: string;
  recipeName?: string;
  goalSummary?: string;
  source?: 'inquiry' | 'invite_code';
  status: PublicCoachingInquiryStatus;
  clientRemovedAt?: string;
  updatedAtISO: string;
  messages: PublicInquiryMessage[];
}

export interface CoachAIRecipeResponse {
  name: string;
  category: CoachRecipeCategory;
  prepMinutes: number;
  serving: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  ingredients: string[];
  prepSteps: string[];
  coachNote: string;
}

export interface CoachAIClientAnalysis {
  summary: string;
  nutritionInsights: string[];
  workoutInsights: string[];
  recommendedTargets: {
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
    fibre: number;
    waterMl: number;
    rationale: string;
  };
  actionSteps: string[];
}

export interface CoachAIGeneratedPlan {
  name: string;
  category: string;
  split: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  waterGoalMl: number;
  dietaryNotes: string;
  prescribedMeals: Array<{
    slot: MealSlot;
    title: string;
    itemsSummary: string;
    kcal: number;
    protein: number;
    carbs: number;
    fat: number;
    fibre: number;
    coachTip?: string;
  }>;
  weeklySchedule: Array<{
    dayIndex: number;
    isRest: boolean;
    focus: string;
    durationMin: number;
    exercises: Array<{
      name: string;
      muscleGroup: string;
      setsReps: string;
    }>;
  }>;
}

export interface CoachAIWorkoutResponse {
  planName: string;
  splitLabel: string;
  summary: string;
  changedDayIndices: number[];
  weeklySchedule: Array<{
    dayIndex: number;
    isRest: boolean;
    focus: string;
    durationMin: number;
    exercises: Array<{
      name: string;
      muscleGroup: string;
      setsReps: string;
    }>;
  }>;
}
