import type {
  CoachAIClientAnalysis,
  CoachAIGeneratedPlan,
  CoachAIRecipeResponse,
  CoachAIWorkoutResponse,
  CoachClient,
  CoachRecipeCategory,
} from '../types/coach';
import { apiUrl, isNativeApiMissing } from '../utils/apiUrl';
import { getAuthHeaders } from './accountService';
import type { WorkoutPlanDay } from '../types/calothrix';

async function postJson<T>(url: string, body: unknown): Promise<T> {
  if (isNativeApiMissing()) {
    throw new Error('Native API URL is missing. Rebuild the app with VITE_API_BASE_URL set to your hosted backend.');
  }
  const headers = await getAuthHeaders();
  const res = await fetch(apiUrl(url), {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof data?.error === 'string' && data.error
        ? data.error
        : `Request failed with status ${res.status}`
    );
  }
  return data as T;
}

export function summarizeClientForAI(client: CoachClient) {
  const days = client.days7.map((d) => {
    const totals = d.meals.reduce(
      (acc, m) => ({
        kcal: acc.kcal + m.kcal,
        protein: acc.protein + m.protein,
        carbs: acc.carbs + m.carbs,
        fat: acc.fat + m.fat,
        fibre: acc.fibre + m.fibre,
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }
    );
    return {
      dateISO: d.dateISO,
      day: d.weekdayShort,
      nutrition: totals,
      mealsLoggedCount: d.meals.length,
      mealTitles: d.meals.map((m) => `${m.slot}: ${m.title} (${m.kcal} kcal, ${m.protein}g P)`),
      waterMl: d.waterMl,
      weightKg: d.weightKg ?? null,
      workout: d.workout
        ? {
            focus: d.workout.focusHeadline,
            durationMinutes: d.workout.durationMinutes,
            volumeKg: d.workout.totalVolumeKg,
            caloriesBurned: d.workout.caloriesBurned,
            exercisesCount: d.workout.exercises.length,
          }
        : null,
    };
  });

  return {
    name: client.name,
    goal: client.goalLabel,
    dietPreference: client.dietPreference,
    currentPlan: client.planName,
    targets: {
      kcal: client.kcalTarget,
      protein: client.proteinTarget,
      carbs: client.carbsTarget,
      fat: client.fatTarget,
      fibre: client.fibreTarget,
      waterTargetMl: client.waterTargetMl,
    },
    currentWeightKg: client.currentWeightKg,
    targetWeightKg: client.targetWeightKg,
    lastCheckIn: client.lastCheckIn,
    past7Days: days,
    weeklySplit: client.weeklySchedule.map((s) => ({
      day: s.dayName,
      isRest: s.isRest,
      focus: s.focus,
      exercises: s.exercises.map((e) => `${e.name} (${e.setsReps})`),
    })),
  };
}

export async function analyzeClientWithAI(
  client: CoachClient,
  focusArea?: 'nutrition' | 'workout' | 'both'
): Promise<CoachAIClientAnalysis> {
  return postJson<CoachAIClientAnalysis>('/api/coach/analyze-client', {
    clientSummary: summarizeClientForAI(client),
    focusArea: focusArea ?? 'both',
  });
}

export async function generateCoachPlanWithAI(params: {
  goal: string;
  dietPreference: string;
  equipment: 'Full gym' | 'Dumbbells only' | 'Bodyweight';
  daysPerWeek: number;
  targetKcal?: number;
  notes?: string;
}): Promise<CoachAIGeneratedPlan> {
  return postJson<CoachAIGeneratedPlan>('/api/coach/generate-plan', params);
}

export async function chatWithCoachAI(params: {
  message: string;
  client?: CoachClient;
  history?: Array<{ role: 'coach' | 'ai'; text: string }>;
}): Promise<{ reply: string }> {
  return postJson<{ reply: string }>('/api/coach/chat', {
    message: params.message,
    clientContext: params.client ? summarizeClientForAI(params.client) : undefined,
    history: params.history ?? [],
  });
}

export async function generateOrRefineWorkoutWithAI(params: {
  mode: 'generate' | 'modify' | 'suggest-day';
  prompt: string;
  goal: string;
  equipment: 'Full gym' | 'Dumbbells only' | 'Bodyweight';
  daysPerWeek: number;
  sessionMinutes: number;
  splitStyle?: string;
  targetDayIndex?: number;
  currentSchedule?: WorkoutPlanDay[];
  client?: CoachClient;
}): Promise<CoachAIWorkoutResponse> {
  return postJson<CoachAIWorkoutResponse>('/api/coach/workout-ai', {
    mode: params.mode,
    prompt: params.prompt,
    goal: params.goal,
    equipment: params.equipment,
    daysPerWeek: params.daysPerWeek,
    sessionMinutes: params.sessionMinutes,
    splitStyle: params.splitStyle,
    targetDayIndex: params.targetDayIndex,
    currentSchedule: params.currentSchedule?.map((d) => ({
      dayIndex: d.dayIndex,
      dayName: d.dayName,
      isRest: d.isRest,
      focus: d.focus,
      durationMin: d.durationMin,
      exercises: d.exercises.map((e) => ({
        name: e.name,
        muscleGroup: e.muscleGroup,
        setsReps: e.setsReps,
      })),
    })),
    clientSummary: params.client ? summarizeClientForAI(params.client) : undefined,
  });
}

export async function generateOrAssistRecipeWithAI(params: {
  mode: 'full' | 'ingredients-and-prep' | 'ingredients' | 'prep';
  prompt?: string;
  name?: string;
  category?: CoachRecipeCategory;
  serving?: string;
  prepMinutes?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  fibre?: number;
  kcal?: number;
  ingredients?: string[];
  prepSteps?: string[];
  coachNote?: string;
}): Promise<CoachAIRecipeResponse> {
  return postJson<CoachAIRecipeResponse>('/api/coach/recipe-ai', params);
}

export async function transcribeCoachVoiceNote(params: {
  audioBase64: string;
  mimeType: string;
  context?: 'ingredients' | 'prep';
}): Promise<{ transcript: string }> {
  return postJson<{ transcript: string }>('/api/coach/transcribe-audio', params);
}
