import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Moon,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { toISODate, useAndroidBackHandler, useCalothrix } from '../../context/CalothrixContext';
import type {
  WorkoutPlan,
  WorkoutPlanDay,
  WorkoutPlanExercise,
} from '../../types/calothrix';
import { BrowseExercisesView } from './BrowseExercisesView';
import { BuildDayView } from './BuildDayView';
import { EditDayView } from './EditDayView';
import { PlanReadyView } from './PlanReadyView';
import type { BodyMuscleId } from '../coach/WorkoutBodyMap';
import { formatMuscleBreakdown } from './exerciseCatalog';

interface AskAIWorkoutViewProps {
  onBack: () => void;
  onSaved: () => void;
  initialDayIndex?: number;
  initialMode?:
    | 'chat'
    | 'plan-ready'
    | 'build-day'
    | 'customize'
    | 'edit-day'
    | 'browse-exercises';
}

type ChatStage = 'ask-level' | 'ask-days' | 'ask-style' | 'plan-ready';
type PanelMode =
  | 'chat'
  | 'plan-ready'
  | 'build-day'
  | 'browse-exercises'
  | 'edit-day'
  | 'customize';

interface ChatItem {
  id: string;
  sender: 'ai' | 'user';
  text: string;
}

const LEVEL_OPTIONS: Array<{
  value: WorkoutPlan['level'];
  title: string;
  description: string;
}> = [
  {
    value: 'Beginner',
    title: 'Beginner',
    description: 'New to strength training or restarting after a break',
  },
  {
    value: 'Intermediate',
    title: 'Intermediate',
    description: 'Consistent with compound lifts and weekly splits',
  },
  {
    value: 'Advanced',
    title: 'Advanced',
    description: 'Experienced lifter pushing higher volume and intensity',
  },
];

const DAY_COUNT_OPTIONS = [3, 4, 5, 6] as const;

const STYLE_OPTIONS: Array<{
  value: WorkoutPlan['split'];
  title: string;
  description: string;
}> = [
  {
    value: 'AI Hybrid Split',
    title: 'AI Design for You',
    description: 'Tailored weekly mix for your schedule',
  },
  {
    value: 'Push / Pull / Legs',
    title: 'Push / Pull / Legs',
    description: 'Three focused days, then repeat',
  },
  {
    value: 'Upper / Lower',
    title: 'Upper / Lower',
    description: 'Alternate upper and lower body',
  },
  {
    value: 'One muscle a day',
    title: 'One Body Part ("Bro Split")',
    description: 'Chest, back, legs, shoulders, arms',
  },
];

const WEEKDAYS_SUN_SAT = [
  { index: 0, short: 'Sun', letter: 'S', name: 'Sunday' },
  { index: 1, short: 'Mon', letter: 'M', name: 'Monday' },
  { index: 2, short: 'Tue', letter: 'T', name: 'Tuesday' },
  { index: 3, short: 'Wed', letter: 'W', name: 'Wednesday' },
  { index: 4, short: 'Thu', letter: 'T', name: 'Thursday' },
  { index: 5, short: 'Fri', letter: 'F', name: 'Friday' },
  { index: 6, short: 'Sat', letter: 'S', name: 'Saturday' },
];

const SUN_TO_SAT_INDICES = [0, 1, 2, 3, 4, 5, 6] as const;

const DEFAULT_DAYS_BY_COUNT: Record<number, number[]> = {
  1: [1],
  2: [1, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 4, 5], // Mon, Tue, Wed, Thu, Fri
  6: [1, 2, 3, 4, 5, 6],
  7: [0, 1, 2, 3, 4, 5, 6],
};

type ExerciseTemplate = Omit<WorkoutPlanExercise, 'id'>;

type PoolKey =
  | 'push'
  | 'pull'
  | 'legs'
  | 'upper'
  | 'lower'
  | 'full'
  | 'chest'
  | 'back'
  | 'shoulders'
  | 'arms'
  | 'cardio';

const EXERCISE_LIBRARY: Record<
  WorkoutPlan['equipment'],
  Record<PoolKey, ExerciseTemplate[]>
> = {
  'Full gym': {
    push: [
      { name: 'Barbell bench press', setsReps: '4 × 8', muscleGroup: 'Chest' },
      { name: 'Incline dumbbell press', setsReps: '3 × 10', muscleGroup: 'Upper chest' },
      { name: 'Overhead press', setsReps: '3 × 10', muscleGroup: 'Shoulders' },
      { name: 'Cable lateral raise', setsReps: '3 × 14', muscleGroup: 'Side delts' },
      { name: 'Triceps pushdown', setsReps: '3 × 12', muscleGroup: 'Triceps' },
    ],
    pull: [
      { name: 'Weighted pull-ups', setsReps: '4 × 8', muscleGroup: 'Back' },
      { name: 'Barbell bent-over row', setsReps: '4 × 8', muscleGroup: 'Mid back' },
      { name: 'Seated cable row', setsReps: '3 × 12', muscleGroup: 'Mid back' },
      { name: 'Face pulls', setsReps: '3 × 15', muscleGroup: 'Rear delts' },
      { name: 'Incline dumbbell curl', setsReps: '3 × 12', muscleGroup: 'Biceps' },
    ],
    legs: [
      { name: 'Back squat', setsReps: '4 × 8', muscleGroup: 'Quads · Glutes' },
      { name: 'Romanian deadlift', setsReps: '3 × 10', muscleGroup: 'Hamstrings' },
      { name: 'Leg press', setsReps: '3 × 12', muscleGroup: 'Quads' },
      { name: 'Seated leg curl', setsReps: '3 × 12', muscleGroup: 'Hamstrings' },
      { name: 'Standing calf raise', setsReps: '4 × 15', muscleGroup: 'Calves' },
    ],
    upper: [
      { name: 'Barbell bench press', setsReps: '4 × 8', muscleGroup: 'Chest' },
      { name: 'Chest-supported machine row', setsReps: '3 × 12', muscleGroup: 'Mid back' },
      { name: 'Seated dumbbell shoulder press', setsReps: '3 × 10', muscleGroup: 'Front delts' },
      { name: 'Lat pulldown', setsReps: '3 × 10', muscleGroup: 'Lats' },
      { name: 'Hammer curl', setsReps: '3 × 12', muscleGroup: 'Biceps' },
    ],
    lower: [
      { name: 'Back squat', setsReps: '4 × 8', muscleGroup: 'Quads · Glutes' },
      { name: 'Deadlift', setsReps: '3 × 5', muscleGroup: 'Posterior chain' },
      { name: 'Hip thrust', setsReps: '4 × 10', muscleGroup: 'Glutes' },
      { name: 'Walking lunges', setsReps: '3 × 12', muscleGroup: 'Quads' },
      { name: 'Cable crunch', setsReps: '3 × 15', muscleGroup: 'Abs' },
    ],
    full: [
      { name: 'Back squat', setsReps: '4 × 8', muscleGroup: 'Quads · Glutes' },
      { name: 'Flat dumbbell press', setsReps: '3 × 10', muscleGroup: 'Chest' },
      { name: 'Lat pulldown', setsReps: '3 × 10', muscleGroup: 'Lats' },
      { name: 'Romanian deadlift', setsReps: '3 × 10', muscleGroup: 'Hamstrings' },
      { name: 'Plank hold', setsReps: '3 × 45s', muscleGroup: 'Core' },
    ],
    chest: [
      { name: 'Barbell bench press', setsReps: '4 × 8', muscleGroup: 'Chest' },
      { name: 'Incline dumbbell press', setsReps: '3 × 10', muscleGroup: 'Upper chest' },
      { name: 'High cable fly', setsReps: '3 × 12', muscleGroup: 'Lower chest' },
      { name: 'Low cable fly', setsReps: '3 × 12', muscleGroup: 'Upper chest' },
      { name: 'Pec deck', setsReps: '3 × 12', muscleGroup: 'Chest' },
      { name: 'Chest dips', setsReps: '3 × 12', muscleGroup: 'Lower chest' },
    ],
    back: [
      { name: 'Weighted pull-ups', setsReps: '4 × 8', muscleGroup: 'Back' },
      { name: 'Barbell bent-over row', setsReps: '4 × 8', muscleGroup: 'Mid back' },
      { name: 'Lat pulldown', setsReps: '3 × 10', muscleGroup: 'Lats' },
      { name: 'Seated cable row', setsReps: '3 × 12', muscleGroup: 'Mid back' },
      { name: 'Single-arm dumbbell row', setsReps: '3 × 10', muscleGroup: 'Lats' },
    ],
    shoulders: [
      { name: 'Overhead press', setsReps: '3 × 10', muscleGroup: 'Shoulders' },
      { name: 'Lateral raise', setsReps: '3 × 12', muscleGroup: 'Side delts' },
      { name: 'Face pulls', setsReps: '3 × 15', muscleGroup: 'Rear delts' },
      { name: 'Machine shoulder press', setsReps: '3 × 10', muscleGroup: 'Shoulders' },
      { name: 'Cable lateral raise', setsReps: '3 × 14', muscleGroup: 'Side delts' },
    ],
    arms: [
      { name: 'Barbell bicep curl', setsReps: '3 × 10', muscleGroup: 'Biceps' },
      { name: 'Skullcrushers', setsReps: '3 × 10', muscleGroup: 'Triceps' },
      { name: 'Hammer curl', setsReps: '3 × 12', muscleGroup: 'Brachialis' },
      { name: 'Overhead rope extension', setsReps: '3 × 12', muscleGroup: 'Long head' },
      { name: 'Cable rope curl', setsReps: '3 × 12', muscleGroup: 'Biceps' },
    ],
    cardio: [
      { name: 'Hanging leg raise', setsReps: '3 × 12', muscleGroup: 'Abs' },
      { name: 'Cable crunch', setsReps: '3 × 15', muscleGroup: 'Abs' },
      { name: 'Pallof press', setsReps: '3 × 12', muscleGroup: 'Obliques' },
      { name: 'Plank hold', setsReps: '3 × 45s', muscleGroup: 'Core' },
      { name: 'Mountain climbers', setsReps: '3 × 30s', muscleGroup: 'Core' },
    ],
  },
  'Dumbbells only': {
    push: [
      { name: 'Flat dumbbell press', setsReps: '3 × 10', muscleGroup: 'Chest' },
      { name: 'Incline dumbbell press', setsReps: '3 × 10', muscleGroup: 'Upper chest' },
      { name: 'Seated dumbbell shoulder press', setsReps: '3 × 10', muscleGroup: 'Front delts' },
      { name: 'Lateral raise', setsReps: '3 × 12', muscleGroup: 'Side delts' },
      { name: 'Dumbbell overhead extension', setsReps: '3 × 12', muscleGroup: 'Triceps' },
    ],
    pull: [
      { name: 'Single-arm dumbbell row', setsReps: '3 × 10', muscleGroup: 'Lats' },
      { name: 'Chest-supported dumbbell row', setsReps: '3 × 12', muscleGroup: 'Mid back' },
      { name: 'Dumbbell rear delt fly', setsReps: '3 × 15', muscleGroup: 'Rear delts' },
      { name: 'Incline dumbbell curl', setsReps: '3 × 12', muscleGroup: 'Biceps' },
      { name: 'Hammer curl', setsReps: '3 × 12', muscleGroup: 'Brachialis' },
    ],
    legs: [
      { name: 'Dumbbell goblet squat', setsReps: '4 × 10', muscleGroup: 'Quads' },
      { name: 'Dumbbell Romanian deadlift', setsReps: '4 × 10', muscleGroup: 'Hamstrings' },
      { name: 'Bulgarian split squat', setsReps: '3 × 10', muscleGroup: 'Quads · Glutes' },
      { name: 'Dumbbell step-ups', setsReps: '3 × 12', muscleGroup: 'Glutes · Quads' },
      { name: 'Weighted Russian twist', setsReps: '3 × 20', muscleGroup: 'Obliques' },
    ],
    upper: [
      { name: 'Flat dumbbell press', setsReps: '3 × 10', muscleGroup: 'Chest' },
      { name: 'Single-arm dumbbell row', setsReps: '3 × 10', muscleGroup: 'Lats' },
      { name: 'Arnold press', setsReps: '3 × 10', muscleGroup: 'Shoulders' },
      { name: 'Chest-supported dumbbell row', setsReps: '3 × 12', muscleGroup: 'Mid back' },
      { name: 'Hammer curl', setsReps: '3 × 12', muscleGroup: 'Brachialis' },
    ],
    lower: [
      { name: 'Dumbbell goblet squat', setsReps: '4 × 10', muscleGroup: 'Quads' },
      { name: 'Dumbbell Romanian deadlift', setsReps: '4 × 10', muscleGroup: 'Hamstrings' },
      { name: 'Bulgarian split squat', setsReps: '3 × 10', muscleGroup: 'Quads · Glutes' },
      { name: 'Dumbbell step-ups', setsReps: '3 × 12', muscleGroup: 'Glutes · Quads' },
      { name: 'Weighted Russian twist', setsReps: '3 × 20', muscleGroup: 'Obliques' },
    ],
    full: [
      { name: 'Dumbbell goblet squat', setsReps: '4 × 10', muscleGroup: 'Quads' },
      { name: 'Flat dumbbell press', setsReps: '3 × 10', muscleGroup: 'Chest' },
      { name: 'Single-arm dumbbell row', setsReps: '3 × 10', muscleGroup: 'Lats' },
      { name: 'Dumbbell Romanian deadlift', setsReps: '4 × 10', muscleGroup: 'Hamstrings' },
      { name: 'Arnold press', setsReps: '3 × 10', muscleGroup: 'Shoulders' },
    ],
    chest: [
      { name: 'Flat dumbbell press', setsReps: '3 × 10', muscleGroup: 'Chest' },
      { name: 'Incline dumbbell press', setsReps: '3 × 10', muscleGroup: 'Upper chest' },
      { name: 'Incline dumbbell fly', setsReps: '3 × 12', muscleGroup: 'Upper chest' },
      { name: 'Dumbbell pullover', setsReps: '3 × 12', muscleGroup: 'Lats' },
    ],
    back: [
      { name: 'Single-arm dumbbell row', setsReps: '3 × 10', muscleGroup: 'Lats' },
      { name: 'Chest-supported dumbbell row', setsReps: '3 × 12', muscleGroup: 'Mid back' },
      { name: 'Dumbbell pullover', setsReps: '3 × 12', muscleGroup: 'Lats' },
      { name: 'Dumbbell rear delt fly', setsReps: '3 × 15', muscleGroup: 'Rear delts' },
    ],
    shoulders: [
      { name: 'Seated dumbbell shoulder press', setsReps: '3 × 10', muscleGroup: 'Front delts' },
      { name: 'Arnold press', setsReps: '3 × 10', muscleGroup: 'Shoulders' },
      { name: 'Lateral raise', setsReps: '3 × 12', muscleGroup: 'Side delts' },
      { name: 'Dumbbell rear delt fly', setsReps: '3 × 15', muscleGroup: 'Rear delts' },
    ],
    arms: [
      { name: 'Incline dumbbell curl', setsReps: '3 × 12', muscleGroup: 'Biceps' },
      { name: 'Dumbbell overhead extension', setsReps: '3 × 12', muscleGroup: 'Triceps' },
      { name: 'Hammer curl', setsReps: '3 × 12', muscleGroup: 'Brachialis' },
      { name: 'Bench dips', setsReps: '3 × 15', muscleGroup: 'Triceps' },
    ],
    cardio: [
      { name: 'Weighted Russian twist', setsReps: '3 × 20', muscleGroup: 'Obliques' },
      { name: 'Plank hold', setsReps: '3 × 45s', muscleGroup: 'Core' },
      { name: 'Mountain climbers', setsReps: '3 × 30s', muscleGroup: 'Core' },
    ],
  },
  Bodyweight: {
    push: [
      { name: 'Push-ups', setsReps: '3 × 15', muscleGroup: 'Chest' },
      { name: 'Decline push-ups', setsReps: '3 × 12', muscleGroup: 'Upper chest' },
      { name: 'Pike push-ups', setsReps: '3 × 10', muscleGroup: 'Shoulders' },
      { name: 'Diamond push-ups', setsReps: '4 × 12', muscleGroup: 'Triceps' },
      { name: 'Bench dips', setsReps: '3 × 15', muscleGroup: 'Triceps' },
    ],
    pull: [
      { name: 'Weighted pull-ups', setsReps: '4 × 8', muscleGroup: 'Back' },
      { name: 'Inverted rows', setsReps: '4 × 10', muscleGroup: 'Back' },
      { name: 'Chin-ups', setsReps: '4 × 8', muscleGroup: 'Biceps' },
      { name: 'Hanging leg raise', setsReps: '3 × 12', muscleGroup: 'Abs' },
      { name: 'Plank hold', setsReps: '3 × 45s', muscleGroup: 'Core' },
    ],
    legs: [
      { name: 'Bodyweight squats', setsReps: '4 × 15', muscleGroup: 'Quads' },
      { name: 'Bulgarian split squat', setsReps: '3 × 10', muscleGroup: 'Quads · Glutes' },
      { name: 'Walking lunges', setsReps: '3 × 12', muscleGroup: 'Quads' },
      { name: 'Glute bridge', setsReps: '3 × 15', muscleGroup: 'Glutes' },
      { name: 'Standing calf raise', setsReps: '4 × 15', muscleGroup: 'Calves' },
    ],
    upper: [
      { name: 'Push-ups', setsReps: '3 × 15', muscleGroup: 'Chest' },
      { name: 'Inverted rows', setsReps: '4 × 10', muscleGroup: 'Back' },
      { name: 'Pike push-ups', setsReps: '3 × 10', muscleGroup: 'Shoulders' },
      { name: 'Chin-ups', setsReps: '4 × 8', muscleGroup: 'Biceps' },
      { name: 'Bench dips', setsReps: '3 × 15', muscleGroup: 'Triceps' },
    ],
    lower: [
      { name: 'Bodyweight squats', setsReps: '4 × 15', muscleGroup: 'Quads' },
      { name: 'Walking lunges', setsReps: '3 × 12', muscleGroup: 'Quads' },
      { name: 'Glute bridge', setsReps: '3 × 15', muscleGroup: 'Glutes' },
      { name: 'Hanging leg raise', setsReps: '3 × 12', muscleGroup: 'Abs' },
      { name: 'Plank hold', setsReps: '3 × 45s', muscleGroup: 'Core' },
    ],
    full: [
      { name: 'Bodyweight squats', setsReps: '4 × 15', muscleGroup: 'Quads' },
      { name: 'Push-ups', setsReps: '3 × 15', muscleGroup: 'Chest' },
      { name: 'Inverted rows', setsReps: '4 × 10', muscleGroup: 'Back' },
      { name: 'Glute bridge', setsReps: '3 × 15', muscleGroup: 'Glutes' },
      { name: 'Mountain climbers', setsReps: '3 × 30s', muscleGroup: 'Core' },
    ],
    chest: [
      { name: 'Push-ups', setsReps: '3 × 15', muscleGroup: 'Chest' },
      { name: 'Decline push-ups', setsReps: '3 × 12', muscleGroup: 'Upper chest' },
      { name: 'Chest dips', setsReps: '3 × 12', muscleGroup: 'Lower chest' },
      { name: 'Diamond push-ups', setsReps: '4 × 12', muscleGroup: 'Triceps' },
    ],
    back: [
      { name: 'Weighted pull-ups', setsReps: '4 × 8', muscleGroup: 'Back' },
      { name: 'Inverted rows', setsReps: '4 × 10', muscleGroup: 'Back' },
      { name: 'Chin-ups', setsReps: '4 × 8', muscleGroup: 'Biceps' },
    ],
    shoulders: [
      { name: 'Pike push-ups', setsReps: '3 × 10', muscleGroup: 'Shoulders' },
      { name: 'Decline push-ups', setsReps: '3 × 12', muscleGroup: 'Upper chest' },
      { name: 'Plank hold', setsReps: '3 × 45s', muscleGroup: 'Core' },
    ],
    arms: [
      { name: 'Diamond push-ups', setsReps: '4 × 12', muscleGroup: 'Triceps' },
      { name: 'Chin-ups', setsReps: '4 × 8', muscleGroup: 'Biceps' },
      { name: 'Bench dips', setsReps: '3 × 15', muscleGroup: 'Triceps' },
    ],
    cardio: [
      { name: 'Mountain climbers', setsReps: '3 × 30s', muscleGroup: 'Core' },
      { name: 'Hanging leg raise', setsReps: '3 × 12', muscleGroup: 'Abs' },
      { name: 'Plank hold', setsReps: '3 × 45s', muscleGroup: 'Core' },
    ],
  },
};

function buildExercisesForFocus(
  poolKey: PoolKey,
  equipment: WorkoutPlan['equipment'],
  level: WorkoutPlan['level'],
  sessionMinutes: number,
  seedTag: string
): WorkoutPlanExercise[] {
  const maxExercises = sessionMinutes <= 30 ? 4 : 5;
  return EXERCISE_LIBRARY[equipment][poolKey].slice(0, maxExercises).map((ex, i) => ({
    id: `ai-ex-${seedTag}-${i}-${Date.now()}`,
    name: ex.name,
    muscleGroup: ex.muscleGroup,
    setsReps:
      level === 'Beginner'
        ? ex.setsReps.replace(/^4\s*×/, '3 ×')
        : level === 'Advanced'
        ? ex.setsReps.replace(/^3\s*×/, '4 ×')
        : ex.setsReps,
  }));
}

function generatePlanDays(params: {
  level: WorkoutPlan['level'];
  split: WorkoutPlan['split'];
  equipment: WorkoutPlan['equipment'];
  sessionMinutes: number;
  selectedDayMap: boolean[];
}): WorkoutPlanDay[] {
  const { level, split, equipment, sessionMinutes, selectedDayMap } = params;

  const activeOrder = SUN_TO_SAT_INDICES.filter((idx) => selectedDayMap[idx]);
  const focusBySunSatIdx: Record<number, { focus: string; pool: PoolKey }> = {};

  activeOrder.forEach((sunSatIdx, orderIdx) => {
    if (split === 'AI Hybrid Split') {
      const total = activeOrder.length;
      const hybridPlan: Array<{ focus: string; pool: PoolKey }> =
        total <= 2
          ? total === 2
            ? [
                { focus: 'Upper', pool: 'upper' },
                { focus: 'Lower', pool: 'lower' },
              ]
            : [{ focus: 'Full body', pool: 'full' }]
          : total === 3
          ? [
              { focus: 'Push', pool: 'push' },
              { focus: 'Pull', pool: 'pull' },
              { focus: 'Legs', pool: 'legs' },
            ]
          : total === 4
          ? [
              { focus: 'Upper', pool: 'upper' },
              { focus: 'Lower', pool: 'lower' },
              { focus: 'Push', pool: 'push' },
              { focus: 'Pull', pool: 'pull' },
            ]
          : total === 5
          ? [
              { focus: 'Push', pool: 'push' },
              { focus: 'Pull', pool: 'pull' },
              { focus: 'Legs', pool: 'legs' },
              { focus: 'Upper', pool: 'upper' },
              { focus: 'Lower', pool: 'lower' },
            ]
          : total === 6
          ? [
              { focus: 'Push', pool: 'push' },
              { focus: 'Pull', pool: 'pull' },
              { focus: 'Legs', pool: 'legs' },
              { focus: 'Upper', pool: 'upper' },
              { focus: 'Lower', pool: 'lower' },
              { focus: 'Arms', pool: 'arms' },
            ]
          : [
              { focus: 'Push', pool: 'push' },
              { focus: 'Pull', pool: 'pull' },
              { focus: 'Legs', pool: 'legs' },
              { focus: 'Upper', pool: 'upper' },
              { focus: 'Lower', pool: 'lower' },
              { focus: 'Arms', pool: 'arms' },
              { focus: 'Cardio & Core', pool: 'cardio' },
            ];
      focusBySunSatIdx[sunSatIdx] = hybridPlan[orderIdx % hybridPlan.length];
    } else if (split === 'Push / Pull / Legs') {
      const cycle = [
        { focus: 'Push', pool: 'push' as PoolKey },
        { focus: 'Pull', pool: 'pull' as PoolKey },
        { focus: 'Legs', pool: 'legs' as PoolKey },
      ];
      focusBySunSatIdx[sunSatIdx] = cycle[orderIdx % 3];
    } else if (split === 'Upper / Lower') {
      focusBySunSatIdx[sunSatIdx] =
        orderIdx % 2 === 0
          ? { focus: 'Upper', pool: 'upper' }
          : { focus: 'Lower', pool: 'lower' };
    } else if (split === 'One muscle a day') {
      const broCycle: Array<{ focus: string; pool: PoolKey }> = [
        { focus: 'Chest', pool: 'chest' },
        { focus: 'Back', pool: 'back' },
        { focus: 'Legs', pool: 'legs' },
        { focus: 'Shoulders', pool: 'shoulders' },
        { focus: 'Arms', pool: 'arms' },
        { focus: 'Core & Cardio', pool: 'cardio' },
      ];
      focusBySunSatIdx[sunSatIdx] = broCycle[orderIdx % broCycle.length];
    } else {
      focusBySunSatIdx[sunSatIdx] =
        orderIdx % 3 === 2 && activeOrder.length >= 4
          ? { focus: 'Cardio & Core', pool: 'cardio' }
          : { focus: 'Full body', pool: 'full' };
    }
  });

  return WEEKDAYS_SUN_SAT.map((wd) => {
    const entry = focusBySunSatIdx[wd.index];
    if (!entry) {
      return {
        dayIndex: wd.index,
        dayShort: wd.short,
        dayName: wd.name,
        isRest: true,
        focus: 'Rest',
        durationMin: 0,
        exercises: [],
      };
    }

    return {
      dayIndex: wd.index,
      dayShort: wd.short,
      dayName: wd.name,
      isRest: false,
      focus: entry.focus,
      durationMin: sessionMinutes,
      exercises: buildExercisesForFocus(
        entry.pool,
        equipment,
        level,
        sessionMinutes,
        String(wd.index)
      ),
    };
  });
}

function getDayMapForCount(count: number): boolean[] {
  const clamped = Math.max(1, Math.min(7, count));
  const indices = DEFAULT_DAYS_BY_COUNT[clamped] ?? DEFAULT_DAYS_BY_COUNT[5];
  return WEEKDAYS_SUN_SAT.map((wd) => indices.includes(wd.index));
}

function parseNaturalDayIndex(text: string): number | null {
  const lower = text.toLowerCase();
  if (/\bsun(day)?\b/.test(lower)) return 0;
  if (/\bmon(day)?\b/.test(lower)) return 1;
  if (/\btue(sday)?\b/.test(lower)) return 2;
  if (/\bwed(nesday)?\b/.test(lower)) return 3;
  if (/\bthu(rsday)?\b/.test(lower)) return 4;
  if (/\bfri(day)?\b/.test(lower)) return 5;
  if (/\bsat(urday)?\b/.test(lower)) return 6;
  return null;
}

function parseFocusTarget(text: string): { focus: string; pool: PoolKey } | null {
  const lower = text.toLowerCase();
  if (/\bpush\b/.test(lower)) return { focus: 'Push', pool: 'push' };
  if (/\bpull\b/.test(lower)) return { focus: 'Pull', pool: 'pull' };
  if (/\bleg(s)?\b/.test(lower)) return { focus: 'Legs', pool: 'legs' };
  if (/\bupper\b/.test(lower)) return { focus: 'Upper', pool: 'upper' };
  if (/\blower\b/.test(lower)) return { focus: 'Lower', pool: 'lower' };
  if (/\bfull\s*body\b/.test(lower)) return { focus: 'Full body', pool: 'full' };
  if (/\bchest\b/.test(lower)) return { focus: 'Chest', pool: 'chest' };
  if (/\bback\b/.test(lower)) return { focus: 'Back', pool: 'back' };
  if (/\bshoulder(s)?\b/.test(lower)) return { focus: 'Shoulders', pool: 'shoulders' };
  if (/\barm(s)?\b|\bbicep(s)?\b|\btricep(s)?\b/.test(lower)) return { focus: 'Arms', pool: 'arms' };
  if (/\bcardio\b|\bhiit\b|\bconditioning\b|\bcore\b|\babs\b|\brun\b/.test(lower)) {
    return { focus: 'Cardio & Core', pool: 'cardio' };
  }
  return null;
}

export function AskAIWorkoutView({
  onBack,
  onSaved,
  initialDayIndex,
  initialMode,
}: AskAIWorkoutViewProps) {
  const { workoutPlan, goals, todayDate, saveWorkoutPlan, showToast } = useCalothrix();

  const [panelMode, setPanelMode] = useState<PanelMode>(() => {
    if (initialMode === 'plan-ready' && workoutPlan) return 'plan-ready';
    if (initialMode === 'customize' && workoutPlan) return 'customize';
    if (initialMode === 'edit-day' && workoutPlan) return 'edit-day';
    if (initialMode === 'browse-exercises' && workoutPlan) return 'browse-exercises';
    if ((initialMode === 'build-day' || typeof initialDayIndex === 'number') && workoutPlan) {
      return 'build-day';
    }
    return 'chat';
  });

  const [isPlanFinalized, setIsPlanFinalized] = useState<boolean>(() =>
    Boolean(workoutPlan && (initialMode || typeof initialDayIndex === 'number'))
  );
  const [isCustomizingFlow, setIsCustomizingFlow] = useState<boolean>(false);

  const [dayEditorReturn, setDayEditorReturn] = useState<
    'chat' | 'plan-ready' | 'customize' | 'exit'
  >(() =>
    (initialMode === 'edit-day' || initialMode === 'browse-exercises' || typeof initialDayIndex === 'number') &&
    workoutPlan
      ? 'exit'
      : 'plan-ready'
  );
  const [customizeReturn, setCustomizeReturn] = useState<'chat' | 'plan-ready' | 'exit'>(() =>
    initialMode === 'customize' ? 'exit' : 'chat'
  );
  const [browseReturn, setBrowseReturn] = useState<
    'chat' | 'customize' | 'build-day' | 'edit-day' | 'exit'
  >(() => (initialMode === 'browse-exercises' ? 'exit' : 'build-day'));
  const [buildBackTarget, setBuildBackTarget] = useState<
    'chat' | 'plan-ready' | 'customize' | 'browse-exercises' | 'exit'
  >(() =>
    typeof initialDayIndex === 'number' && workoutPlan ? 'exit' : 'plan-ready'
  );
  const [browseInitialMuscles, setBrowseInitialMuscles] = useState<BodyMuscleId[] | undefined>(
    undefined
  );
  const [editBackTarget, setEditBackTarget] = useState<
    'build-day' | 'browse-exercises' | 'day-return'
  >(() => (initialMode === 'edit-day' ? 'day-return' : 'build-day'));

  const [stage, setStage] = useState<ChatStage>(() =>
    typeof initialDayIndex === 'number' && workoutPlan ? 'plan-ready' : 'ask-level'
  );

  const [level, setLevel] = useState<WorkoutPlan['level']>(
    workoutPlan?.level ?? 'Intermediate'
  );
  const [goal, setGoal] = useState<WorkoutPlan['goal']>(
    workoutPlan?.goal ?? 'Build muscle'
  );
  const [split, setSplit] = useState<WorkoutPlan['split']>(
    workoutPlan?.split ?? goals.preferredSplit ?? 'AI Hybrid Split'
  );
  const [equipment, setEquipment] = useState<WorkoutPlan['equipment']>(
    workoutPlan?.equipment ?? 'Full gym'
  );
  const [sessionMinutes, setSessionMinutes] = useState<number>(
    workoutPlan?.sessionMinutes ?? goals.workoutMinutes ?? 45
  );
  const [daysCount, setDaysCount] = useState<number>(
    workoutPlan?.daysPerWeek ?? goals.weeklyWorkoutDays ?? 5
  );

  const [chatInput, setChatInput] = useState('');
  const [isDesigning, setIsDesigning] = useState(false);

  const [draftDays, setDraftDays] = useState<WorkoutPlanDay[]>(() =>
    workoutPlan
      ? workoutPlan.days
      : generatePlanDays({
          level,
          split,
          equipment,
          sessionMinutes,
          selectedDayMap: getDayMapForCount(daysCount),
        })
  );

  const [changedDayIndices, setChangedDayIndices] = useState<number[]>([]);

  const [messages, setMessages] = useState<ChatItem[]>(() => {
    if (typeof initialDayIndex === 'number' && workoutPlan) {
      return [
        {
          id: 'ai-loaded',
          sender: 'ai',
          text: `Here is your ${workoutPlan.split} week. Ask me to change anything or tap a day to edit exercises.`,
        },
      ];
    }
    return [
      {
        id: 'ai-welcome-level',
        sender: 'ai',
        text: 'Hi! I’ll plan your week. What’s your training level?',
      },
    ];
  });

  const [activeDayIdx, setActiveDayIdx] = useState<number>(
    typeof initialDayIndex === 'number' ? initialDayIndex : 0
  );

  const bottomAnchorRef = useRef<HTMLDivElement>(null);
  const designTimerRef = useRef<number | null>(null);
  const draftDaysRef = useRef<WorkoutPlanDay[]>(draftDays);

  useEffect(() => {
    draftDaysRef.current = draftDays;
  }, [draftDays]);

  useEffect(() => {
    return () => {
      if (designTimerRef.current !== null) {
        window.clearTimeout(designTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (panelMode === 'chat') {
      bottomAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, stage, panelMode, isDesigning]);

  useAndroidBackHandler(
    panelMode === 'chat' || panelMode === 'customize' || panelMode === 'plan-ready',
    () => {
      if (panelMode === 'chat') {
        onBack();
        return true;
      }
      if (panelMode === 'customize') {
        if (customizeReturn === 'exit') onBack();
        else setPanelMode(customizeReturn);
        return true;
      }
      if (panelMode === 'plan-ready') {
        if (isPlanFinalized) onSaved();
        else setPanelMode('chat');
        return true;
      }
      return false;
    },
    0
  );

  const activeDraftDay =
    draftDays.find((d) => d.dayIndex === activeDayIdx) ?? draftDays[0];

  const orderedAllDays = useMemo(() => {
    return SUN_TO_SAT_INDICES.map((idx) =>
      draftDays.find((d) => d.dayIndex === idx)
    ).filter((d): d is WorkoutPlanDay => Boolean(d));
  }, [draftDays]);

  const orderedActiveDays = useMemo(() => {
    return orderedAllDays.filter((d) => !d.isRest && d.exercises.length > 0);
  }, [orderedAllDays]);

  const handleRestartChat = () => {
    if (designTimerRef.current !== null) {
      window.clearTimeout(designTimerRef.current);
      designTimerRef.current = null;
    }
    setIsDesigning(false);
    setStage('ask-level');
    setLevel('Intermediate');
    setDaysCount(5);
    setSplit('AI Hybrid Split');
    setChangedDayIndices([]);
    setChatInput('');
    setMessages([
      {
        id: `ai-welcome-${Date.now()}`,
        sender: 'ai',
        text: 'Hi! I’ll plan your week. What’s your training level?',
      },
    ]);
  };

  // Stage 1: User picks or types Level
  const handleSelectLevel = (chosenLevel: WorkoutPlan['level'], displayText?: string) => {
    setLevel(chosenLevel);
    setMessages((prev) => [
      ...prev,
      { id: `u-lvl-${Date.now()}`, sender: 'user', text: displayText ?? chosenLevel },
      {
        id: `ai-days-${Date.now() + 1}`,
        sender: 'ai',
        text: 'Got it. How many days can you train?',
      },
    ]);
    setStage('ask-days');
  };

  // Stage 2: User picks or types Days count
  const handleSelectDays = (count: number, displayText?: string) => {
    setDaysCount(count);
    setSplit('AI Hybrid Split');
    setMessages((prev) => [
      ...prev,
      { id: `u-days-${Date.now()}`, sender: 'user', text: displayText ?? `${count} days` },
      {
        id: `ai-style-${Date.now() + 1}`,
        sender: 'ai',
        text: 'Great. Any training style you prefer, or should I design the best mix for you?',
      },
    ]);
    setStage('ask-style');
  };

  // Stage 3: User picks or types Style -> AI briefly designs weekly plan right in the chat
  const handleSelectStyle = (
    chosenSplit: WorkoutPlan['split'],
    overrides?: {
      displayText?: string;
      equipment?: WorkoutPlan['equipment'];
      goal?: WorkoutPlan['goal'];
      duration?: number;
      days?: number;
      level?: WorkoutPlan['level'];
    }
  ) => {
    if (designTimerRef.current !== null) {
      window.clearTimeout(designTimerRef.current);
    }

    const finalSplit = chosenSplit;
    const finalEquip = overrides?.equipment ?? equipment;
    const finalGoal = overrides?.goal ?? goal;
    const finalDuration = overrides?.duration ?? sessionMinutes;
    const finalDays = overrides?.days ?? daysCount;
    const finalLevel = overrides?.level ?? level;

    setSplit(finalSplit);
    if (overrides?.equipment) setEquipment(finalEquip);
    if (overrides?.goal) setGoal(finalGoal);
    if (overrides?.duration) setSessionMinutes(finalDuration);
    if (overrides?.days) setDaysCount(finalDays);
    if (overrides?.level) setLevel(finalLevel);

    const userBubbleText =
      overrides?.displayText ??
      (finalSplit === 'AI Hybrid Split'
        ? 'AI Design for You'
        : finalSplit === 'One muscle a day'
        ? 'One Body Part ("Bro Split")'
        : finalSplit);

    setMessages((prev) => [
      ...prev,
      {
        id: `u-style-${Date.now()}`,
        sender: 'user',
        text: userBubbleText,
      },
    ]);
    setIsDesigning(true);

    designTimerRef.current = window.setTimeout(() => {
      designTimerRef.current = null;
      const generated = generatePlanDays({
        level: finalLevel,
        split: finalSplit,
        equipment: finalEquip,
        sessionMinutes: finalDuration,
        selectedDayMap: getDayMapForCount(finalDays),
      });
      setDraftDays(generated);
      setChangedDayIndices([]);

      const activeFocusPreview = SUN_TO_SAT_INDICES.map((idx) =>
        generated.find((d) => d.dayIndex === idx)
      )
        .filter((d): d is WorkoutPlanDay => Boolean(d && !d.isRest))
        .map((d) => `${d.dayShort} ${d.focus}`)
        .join(', ');

      setMessages((prev) => [
        ...prev,
        {
          id: `ai-done-${Date.now() + 1}`,
          sender: 'ai',
          text:
            finalSplit === 'AI Hybrid Split'
              ? `Done. I designed a ${finalDays}-day ${finalLevel.toLowerCase()} mix for you (${activeFocusPreview}). Use this plan or tap Customize to build each day yourself.`
              : `Done. Here is your ${finalDays}-day ${finalSplit} week (${activeFocusPreview}). Use this plan or tap Customize to pick days and exercises.`,
        },
      ]);
      setIsDesigning(false);
      setStage('plan-ready');
    }, 600);
  };

  // Stage 4: Free-form modifications once plan is generated
  const handlePlanEditMessage = (raw: string) => {
    const lower = raw.toLowerCase();
    const userMsg: ChatItem = {
      id: `u-edit-${Date.now()}`,
      sender: 'user',
      text: raw,
    };

    let aiReply = '';
    const nextChanged = new Set(changedDayIndices);

    // 1. Swap two days: "swap mon and fri"
    const allMentionedDays = [
      ...new Set(
        [
          'sunday',
          'sun',
          'monday',
          'mon',
          'tuesday',
          'tue',
          'wednesday',
          'wed',
          'thursday',
          'thu',
          'friday',
          'fri',
          'saturday',
          'sat',
        ]
          .filter((token) => new RegExp(`\\b${token}\\b`).test(lower))
          .map((token) => parseNaturalDayIndex(token))
          .filter((idx): idx is number => idx !== null)
      ),
    ];

    if (
      allMentionedDays.length >= 2 &&
      (lower.includes('swap') || lower.includes('switch'))
    ) {
      const [d1, d2] = allMentionedDays;
      const dayA = draftDays.find((d) => d.dayIndex === d1);
      const dayB = draftDays.find((d) => d.dayIndex === d2);
      if (dayA && dayB) {
        setDraftDays((prev) =>
          prev.map((d) => {
            if (d.dayIndex === d1) {
              return {
                ...d,
                isRest: dayB.isRest,
                focus: dayB.focus,
                durationMin: dayB.durationMin,
                exercises: dayB.exercises,
              };
            }
            if (d.dayIndex === d2) {
              return {
                ...d,
                isRest: dayA.isRest,
                focus: dayA.focus,
                durationMin: dayA.durationMin,
                exercises: dayA.exercises,
              };
            }
            return d;
          })
        );
        nextChanged.add(d1);
        nextChanged.add(d2);
        setChangedDayIndices([...nextChanged]);
        aiReply = `Done. Swapped ${dayA.dayName} (${dayB.isRest ? 'Rest' : dayB.focus}) and ${dayB.dayName} (${dayA.isRest ? 'Rest' : dayA.focus}).`;
      }
    }

    // 2. Change a specific day's focus, set to rest, or add exercise to a day
    if (!aiReply) {
      const targetDayIdx = parseNaturalDayIndex(raw);
      const targetFocus = parseFocusTarget(raw);
      const wantsRest =
        /\brest\b|\boff\b|\bremove\b/.test(lower) && targetDayIdx !== null && !targetFocus;

      if (targetDayIdx !== null && wantsRest) {
        const dayObj = draftDays.find((d) => d.dayIndex === targetDayIdx);
        setDraftDays((prev) =>
          prev.map((d) =>
            d.dayIndex === targetDayIdx ? { ...d, isRest: true, durationMin: 0 } : d
          )
        );
        nextChanged.add(targetDayIdx);
        setChangedDayIndices([...nextChanged]);
        aiReply = `Done. ${dayObj?.dayName ?? 'That day'} is now a rest day.`;
      } else if (targetDayIdx !== null && targetFocus) {
        const dayObj = draftDays.find((d) => d.dayIndex === targetDayIdx);
        setDraftDays((prev) =>
          prev.map((d) =>
            d.dayIndex === targetDayIdx
              ? {
                  ...d,
                  isRest: false,
                  focus: targetFocus.focus,
                  durationMin: sessionMinutes,
                  exercises: buildExercisesForFocus(
                    targetFocus.pool,
                    equipment,
                    level,
                    sessionMinutes,
                    `${targetDayIdx}-chat`
                  ),
                }
              : d
          )
        );
        nextChanged.add(targetDayIdx);
        setChangedDayIndices([...nextChanged]);
        aiReply = `Done. ${dayObj?.dayName ?? 'That day'} is now ${targetFocus.focus.toLowerCase()}, with exercises updated.`;
      } else if (targetDayIdx !== null && lower.includes('add ')) {
        const exerciseName = raw
          .replace(/^(please\s+)?add\s+/i, '')
          .replace(
            /\s+(on|to|for)\s+(sun(day)?|mon(day)?|tue(sday)?|wed(nesday)?|thu(rsday)?|fri(day)?|sat(urday)?).*$/i,
            ''
          )
          .trim();
        if (exerciseName) {
          const dayObj = draftDays.find((d) => d.dayIndex === targetDayIdx);
          const cleanName = exerciseName.charAt(0).toUpperCase() + exerciseName.slice(1);
          setDraftDays((prev) =>
            prev.map((d) =>
              d.dayIndex === targetDayIdx
                ? {
                    ...d,
                    isRest: false,
                    focus: d.isRest ? 'Custom session' : d.focus,
                    durationMin: d.durationMin || sessionMinutes,
                    exercises: [
                      ...d.exercises,
                      {
                        id: `ai-chat-ex-${Date.now()}`,
                        name: cleanName,
                        setsReps: '3 sets × 10–12',
                        muscleGroup: 'Custom',
                      },
                    ],
                  }
                : d
            )
          );
          nextChanged.add(targetDayIdx);
          setChangedDayIndices([...nextChanged]);
          aiReply = `Added ${cleanName} to ${dayObj?.dayName ?? 'your session'}.`;
        }
      }
    }

    // 3. Rebuild based on day count, split style, or equipment
    if (!aiReply) {
      const dayMatch = lower.match(/\b([2-7])\s*(?:day|days|x)\b/);
      let nextDays = daysCount;
      let nextSplit = split;
      let nextEquip = equipment;
      let rebuiltNeeded = false;

      if (dayMatch) {
        nextDays = Number(dayMatch[1]);
        setDaysCount(nextDays);
        rebuiltNeeded = true;
      }
      if (lower.includes('hybrid') || lower.includes('best mix')) {
        nextSplit = 'AI Hybrid Split';
        setSplit(nextSplit);
        rebuiltNeeded = true;
      } else if (lower.includes('push') || lower.includes('pull') || lower.includes('ppl')) {
        nextSplit = 'Push / Pull / Legs';
        setSplit(nextSplit);
        rebuiltNeeded = true;
      } else if (lower.includes('upper') || lower.includes('lower')) {
        nextSplit = 'Upper / Lower';
        setSplit(nextSplit);
        rebuiltNeeded = true;
      } else if (lower.includes('full body')) {
        nextSplit = 'Full body';
        setSplit(nextSplit);
        rebuiltNeeded = true;
      } else if (lower.includes('one muscle')) {
        nextSplit = 'One muscle a day';
        setSplit(nextSplit);
        rebuiltNeeded = true;
      }
      if (lower.includes('dumbbell')) {
        nextEquip = 'Dumbbells only';
        setEquipment(nextEquip);
        rebuiltNeeded = true;
      } else if (lower.includes('bodyweight') || lower.includes('home')) {
        nextEquip = 'Bodyweight';
        setEquipment(nextEquip);
        rebuiltNeeded = true;
      } else if (lower.includes('full gym') || lower.includes('barbell')) {
        nextEquip = 'Full gym';
        setEquipment(nextEquip);
        rebuiltNeeded = true;
      }

      if (rebuiltNeeded) {
        const rebuilt = generatePlanDays({
          level,
          split: nextSplit,
          equipment: nextEquip,
          sessionMinutes,
          selectedDayMap: getDayMapForCount(nextDays),
        });
        setDraftDays(rebuilt);
        setChangedDayIndices(rebuilt.filter((d) => !d.isRest).map((d) => d.dayIndex));
        aiReply = `Done. Updated your plan to ${nextDays} days (${nextSplit}, ${nextEquip.toLowerCase()}).`;
      }
    }

    // 4. Duration or general exercise add
    if (!aiReply) {
      const minMatch = lower.match(/\b(20|25|30|40|45|50|60|75)\s*min/);
      if (minMatch) {
        const mins = Number(minMatch[1]);
        setSessionMinutes(mins);
        setDraftDays((prev) =>
          prev.map((d) => (d.isRest ? d : { ...d, durationMin: mins }))
        );
        aiReply = `Adjusted your session duration target to ${mins} minutes.`;
      } else if (lower.includes('add ') && orderedActiveDays.length > 0) {
        const exerciseName = raw.replace(/^(please\s+)?add\s+/i, '').trim();
        const target = orderedActiveDays[0];
        const cleanName = exerciseName.charAt(0).toUpperCase() + exerciseName.slice(1);
        setDraftDays((prev) =>
          prev.map((d) =>
            d.dayIndex === target.dayIndex
              ? {
                  ...d,
                  exercises: [
                    ...d.exercises,
                    {
                      id: `ai-chat-ex-${Date.now()}`,
                      name: cleanName,
                      setsReps: '3 sets × 10',
                      muscleGroup: 'Custom',
                    },
                  ],
                }
              : d
          )
        );
        nextChanged.add(target.dayIndex);
        setChangedDayIndices([...nextChanged]);
        aiReply = `Added ${cleanName} to ${target.dayName} (${target.focus}).`;
      } else {
        aiReply =
          'Got it — try telling me a change like “Swap Saturday to legs”, “Make Friday pull”, “Change Wed to rest”, or “Switch to 4 days Upper / Lower”. You can also tap any day below to edit exercises.';
      }
    }

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: `ai-edit-${Date.now() + 1}`, sender: 'ai', text: aiReply },
    ]);
  };

  // Unified bottom input handler across ALL stages
  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isDesigning) return;
    const raw = chatInput.trim();

    if (stage === 'ask-level') {
      if (!raw) {
        handleSelectLevel(level);
        return;
      }
      const lower = raw.toLowerCase();
      let detectedLevel: WorkoutPlan['level'] = level;
      if (lower.includes('begin') || lower.includes('new') || lower.includes('start')) {
        detectedLevel = 'Beginner';
      } else if (lower.includes('adv') || lower.includes('exper') || lower.includes('heavy')) {
        detectedLevel = 'Advanced';
      } else if (lower.includes('inter')) {
        detectedLevel = 'Intermediate';
      }

      // If user already typed days AND split in one message, fast-forward cleanly!
      const dayMatch = lower.match(/\b([2-7])\s*(?:day|days|x)\b/);
      const hasSplit =
        lower.includes('hybrid') ||
        lower.includes('best mix') ||
        lower.includes('upper') ||
        lower.includes('lower') ||
        lower.includes('full body') ||
        lower.includes('push') ||
        lower.includes('ppl') ||
        lower.includes('one muscle') ||
        lower.includes('body part') ||
        lower.includes('bro');

      if (dayMatch && hasSplit) {
        let detectedSplit: WorkoutPlan['split'] = 'AI Hybrid Split';
        if (lower.includes('hybrid') || lower.includes('best mix') || lower.includes('ai design')) {
          detectedSplit = 'AI Hybrid Split';
        } else if (lower.includes('push') || lower.includes('pull') || lower.includes('ppl')) {
          detectedSplit = 'Push / Pull / Legs';
        } else if (lower.includes('upper') || lower.includes('lower')) {
          detectedSplit = 'Upper / Lower';
        } else if (lower.includes('full body')) {
          detectedSplit = 'Full body';
        } else if (
          lower.includes('one muscle') ||
          lower.includes('body part') ||
          lower.includes('bro')
        ) {
          detectedSplit = 'One muscle a day';
        }

        let detectedEquip: WorkoutPlan['equipment'] = equipment;
        if (lower.includes('dumbbell')) detectedEquip = 'Dumbbells only';
        else if (lower.includes('bodyweight') || lower.includes('home')) detectedEquip = 'Bodyweight';

        handleSelectStyle(detectedSplit, {
          displayText: raw,
          level: detectedLevel,
          days: Number(dayMatch[1]),
          equipment: detectedEquip,
        });
      } else if (dayMatch) {
        const cnt = Number(dayMatch[1]);
        setLevel(detectedLevel);
        setDaysCount(cnt);
        setSplit('AI Hybrid Split');
        setMessages((prev) => [
          ...prev,
          { id: `u-lvl-${Date.now()}`, sender: 'user', text: raw },
          {
            id: `ai-style-${Date.now() + 1}`,
            sender: 'ai',
            text: `Got it (${detectedLevel}, ${cnt} days). Any training style you prefer, or should I design the best mix for you?`,
          },
        ]);
        setStage('ask-style');
      } else {
        handleSelectLevel(detectedLevel, raw);
      }
      setChatInput('');
      return;
    }

    if (stage === 'ask-days') {
      if (!raw) {
        handleSelectDays(daysCount);
        return;
      }
      const lower = raw.toLowerCase();
      const dayMatch = lower.match(/\b([1-7])\b/);
      const cnt = dayMatch ? Number(dayMatch[1]) : daysCount;
      handleSelectDays(cnt, raw);
      setChatInput('');
      return;
    }

    if (stage === 'ask-style') {
      if (!raw) {
        handleSelectStyle(split);
        return;
      }
      const lower = raw.toLowerCase();
      let detectedSplit: WorkoutPlan['split'] = split;
      if (
        lower.includes('hybrid') ||
        lower.includes('best') ||
        lower.includes('mix') ||
        lower.includes('you pick') ||
        lower.includes('design') ||
        lower.includes('recommend')
      ) {
        detectedSplit = 'AI Hybrid Split';
      } else if (lower.includes('push') || lower.includes('pull') || lower.includes('ppl')) {
        detectedSplit = 'Push / Pull / Legs';
      } else if (lower.includes('upper') || lower.includes('lower')) {
        detectedSplit = 'Upper / Lower';
      } else if (lower.includes('full')) {
        detectedSplit = 'Full body';
      } else if (
        lower.includes('one muscle') ||
        lower.includes('body part') ||
        lower.includes('bro')
      ) {
        detectedSplit = 'One muscle a day';
      }

      let detectedEquip: WorkoutPlan['equipment'] = equipment;
      if (lower.includes('dumbbell')) detectedEquip = 'Dumbbells only';
      else if (lower.includes('bodyweight') || lower.includes('home')) detectedEquip = 'Bodyweight';
      else if (lower.includes('gym')) detectedEquip = 'Full gym';

      const dayMatch = lower.match(/\b([2-7])\s*(?:day|days|x)\b/);
      const minMatch = lower.match(/\b(30|45|60)\s*min/);

      handleSelectStyle(detectedSplit, {
        displayText: raw,
        equipment: detectedEquip,
        days: dayMatch ? Number(dayMatch[1]) : undefined,
        duration: minMatch ? Number(minMatch[1]) : undefined,
      });
      setChatInput('');
      return;
    }

    // stage === 'plan-ready'
    if (!raw) return;
    handlePlanEditMessage(raw);
    setChatInput('');
  };

  const buildPlanSnapshot = (daysSnapshot: WorkoutPlanDay[]): WorkoutPlan => {
    const activeCount = Math.max(1, daysSnapshot.filter((d) => !d.isRest).length);
    return {
      id: workoutPlan?.id ?? `plan-${Date.now()}`,
      level,
      goal,
      split,
      equipment,
      daysPerWeek: activeCount,
      sessionMinutes,
      days: daysSnapshot,
      updatedAtISO: toISODate(new Date()),
    };
  };

  const handleToggleDayRest = (dayIdx: number) => {
    const nextDays = draftDaysRef.current.map((d) => {
      if (d.dayIndex !== dayIdx) return d;
      if (d.isRest) {
        return {
          ...d,
          isRest: false,
          focus: d.focus === 'Rest' ? 'Full body' : d.focus,
          durationMin: sessionMinutes,
          exercises:
            d.exercises.length > 0
              ? d.exercises
              : buildExercisesForFocus('full', equipment, level, sessionMinutes, String(dayIdx)),
        };
      }
      return { ...d, isRest: true, focus: 'Rest', durationMin: 0, exercises: [] };
    });
    draftDaysRef.current = nextDays;
    setDraftDays(nextDays);
    if (isPlanFinalized) {
      saveWorkoutPlan(buildPlanSnapshot(nextDays), { silent: true });
    }
    setChangedDayIndices((prev) => (prev.includes(dayIdx) ? prev : [...prev, dayIdx]));
  };

  const handleUpdateDay = (updated: WorkoutPlanDay) => {
    const nextDays = draftDaysRef.current.map((d) =>
      d.dayIndex === updated.dayIndex ? updated : d
    );
    draftDaysRef.current = nextDays;
    setDraftDays(nextDays);
    if (isPlanFinalized) {
      saveWorkoutPlan(buildPlanSnapshot(nextDays), { silent: true });
    }
    setChangedDayIndices((prev) =>
      prev.includes(updated.dayIndex) ? prev : [...prev, updated.dayIndex]
    );
  };

  const handleUsePlan = () => {
    if (orderedActiveDays.length === 0) {
      showToast('Include at least 1 training day');
      return;
    }
    const plan = buildPlanSnapshot(draftDays);
    saveWorkoutPlan(plan);
    setIsPlanFinalized(true);
    setIsCustomizingFlow(false);
    setPanelMode('plan-ready');
  };

  const handleStartCustomizeDesign = () => {
    if (orderedActiveDays.length === 0) {
      showToast('Include at least 1 training day');
      return;
    }
    setActiveDayIdx((orderedAllDays[0] ?? orderedActiveDays[0]).dayIndex);
    setBrowseReturn('customize');
    setDayEditorReturn('plan-ready');
    setIsCustomizingFlow(true);
    setPanelMode('browse-exercises');
  };

  const inputPlaceholder =
    stage === 'ask-level'
      ? 'Or tell me your level…'
      : stage === 'ask-days'
      ? 'Or tell me how many days…'
      : stage === 'ask-style'
      ? 'Or tell me what you want…'
      : 'Ask AI to change anything…';

  if (panelMode === 'plan-ready') {
    return (
      <PlanReadyView
        plan={buildPlanSnapshot(draftDays)}
        todayWeekdayIndex={todayDate.getDay()}
        onSelectDay={(dayIndex) => {
          setActiveDayIdx(dayIndex);
          setDayEditorReturn('plan-ready');
          setBuildBackTarget('plan-ready');
          setPanelMode('build-day');
        }}
        onGoHome={onSaved}
        onOpenMyPlan={() => {
          setCustomizeReturn('plan-ready');
          setPanelMode('customize');
        }}
      />
    );
  }

  if (panelMode === 'build-day') {
    return (
      <BuildDayView
        key={activeDraftDay.dayIndex}
        day={activeDraftDay}
        onBack={() => {
          if (buildBackTarget === 'exit') onBack();
          else setPanelMode(buildBackTarget);
        }}
        onUpdateDay={handleUpdateDay}
        onBrowseAll={(_split, muscles) => {
          setBrowseInitialMuscles(muscles && muscles.length > 0 ? muscles : undefined);
          setBrowseReturn('build-day');
          setPanelMode('browse-exercises');
        }}
        onDone={() => {
          setEditBackTarget('build-day');
          setPanelMode('edit-day');
        }}
      />
    );
  }

  if (panelMode === 'browse-exercises') {
    const isDesigningPlan = browseReturn === 'chat' || browseReturn === 'customize';
    const commitDayState = (exercises: WorkoutPlanExercise[]): WorkoutPlanDay =>
      exercises.length === 0
        ? {
            ...activeDraftDay,
            isRest: true,
            focus: 'Rest',
            durationMin: 0,
            exercises: [],
          }
        : {
            ...activeDraftDay,
            isRest: false,
            focus:
              activeDraftDay.focus === 'Rest' ? 'Custom' : activeDraftDay.focus,
            durationMin: activeDraftDay.durationMin || sessionMinutes,
            exercises,
          };

    return (
      <BrowseExercisesView
        key={activeDraftDay.dayIndex}
        day={activeDraftDay}
        planDays={orderedAllDays}
        stepByStep={isDesigningPlan}
        initialMuscles={browseInitialMuscles}
        onSelectPlanDay={(nextDayIdx, currentExercises) => {
          handleUpdateDay(commitDayState(currentExercises));
          setBrowseInitialMuscles(undefined);
          setActiveDayIdx(nextDayIdx);
        }}
        onOpenBuildDay={(currentExercises) => {
          handleUpdateDay(commitDayState(currentExercises));
          setBuildBackTarget('browse-exercises');
          setPanelMode('build-day');
        }}
        commitLabel={browseReturn === 'exit' ? 'Save workout' : undefined}
        onClose={() => {
          if (browseReturn === 'exit') onBack();
          else setPanelMode(browseReturn);
        }}
        onCommitExercises={(exercises) => {
          const committedDay = commitDayState(exercises);
          const nextDays = draftDaysRef.current.map((d) =>
            d.dayIndex === committedDay.dayIndex ? committedDay : d
          );
          handleUpdateDay(committedDay);
          if (browseReturn === 'exit') {
            onBack();
            return;
          }
          if (isDesigningPlan) {
            const firstWorkoutDay = SUN_TO_SAT_INDICES.map((idx) =>
              nextDays.find((d) => d.dayIndex === idx)
            ).find((d) => d && !d.isRest && d.exercises.length > 0);
            if (firstWorkoutDay) {
              setActiveDayIdx(firstWorkoutDay.dayIndex);
            }
          }
          setEditBackTarget(
            browseReturn === 'build-day'
              ? 'build-day'
              : isDesigningPlan
              ? 'browse-exercises'
              : 'day-return'
          );
          setPanelMode('edit-day');
        }}
      />
    );
  }

  if (panelMode === 'edit-day') {
    const isFinalizingCustomPlan =
      isCustomizingFlow || editBackTarget === 'browse-exercises';
    return (
      <EditDayView
        key={activeDraftDay.dayIndex}
        day={activeDraftDay}
        planDays={orderedAllDays}
        onSelectPlanDay={(nextDayIdx) => setActiveDayIdx(nextDayIdx)}
        doneLabel={isFinalizingCustomPlan ? 'Create plan' : 'Done'}
        onBack={() => {
          if (editBackTarget === 'build-day') {
            setPanelMode('build-day');
          } else if (editBackTarget === 'browse-exercises') {
            setPanelMode('browse-exercises');
          } else if (dayEditorReturn === 'exit') {
            onBack();
          } else {
            setPanelMode(dayEditorReturn);
          }
        }}
        onDone={() => {
          if (isFinalizingCustomPlan) {
            handleUsePlan();
            return;
          }
          if (isPlanFinalized) {
            saveWorkoutPlan(buildPlanSnapshot(draftDays), { silent: true });
          }
          if (dayEditorReturn === 'exit') onBack();
          else setPanelMode(dayEditorReturn);
        }}
        onUpdateDay={handleUpdateDay}
        onAddExercise={(muscles) => {
          setBrowseInitialMuscles(muscles && muscles.length > 0 ? muscles : undefined);
          setBrowseReturn('edit-day');
          setPanelMode('browse-exercises');
        }}
      />
    );
  }

  return (
    <div className="min-h-[100dvh] bg-surface text-on-surface flex flex-col overflow-x-clip">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto bg-surface flex flex-col relative">
        {/* Header */}
        <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => {
                if (panelMode === 'chat') {
                  onBack();
                } else if (customizeReturn === 'exit') {
                  onBack();
                } else {
                  setPanelMode(customizeReturn);
                }
              }}
              aria-label="Back"
              className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <Sparkles className="w-5 h-5 text-on-surface shrink-0" aria-hidden="true" />
            <h1 className="font-headline text-lg sm:text-xl leading-[24px] sm:leading-[26px] font-semibold text-on-surface truncate">
              {panelMode === 'customize' ? 'My plan' : 'Ask AI'}
            </h1>
          </div>

          {panelMode === 'chat' && messages.length > 1 ? (
            <button
              type="button"
              onClick={handleRestartChat}
              aria-label="Start over"
              className="px-3 min-h-[44px] rounded-full border border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low font-label text-xs font-semibold inline-flex items-center gap-1.5 active:scale-95 transition-all shrink-0 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Start over</span>
            </button>
          ) : panelMode === 'customize' ? (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  handleRestartChat();
                  setPanelMode('chat');
                }}
                className="px-3 min-h-[44px] rounded-full border border-outline-variant bg-surface text-on-surface font-label text-xs font-semibold hover:bg-surface-container-low active:scale-95 transition-all whitespace-nowrap"
              >
                New AI plan
              </button>
              <button
                type="button"
                onClick={handleUsePlan}
                className="px-4 min-h-[44px] rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all"
              >
                Save
              </button>
            </div>
          ) : null}
        </header>

        {/* SINGLE-PAGE CONVERSATIONAL CHAT FLOW */}
        {panelMode === 'chat' && (
          <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-1 pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3">
              {/* Progressive Chat Message History */}
              {messages.map((msg) =>
                msg.sender === 'ai' ? (
                  <div key={msg.id} className="flex justify-start">
                    <div className="max-w-[290px] sm:max-w-md px-3.5 py-2.5 rounded-2xl rounded-bl-lg bg-surface-container-low font-body text-sm leading-5 text-on-surface">
                      {msg.text}
                    </div>
                  </div>
                ) : (
                  <div key={msg.id} className="flex justify-end">
                    <div className="max-w-[290px] sm:max-w-md px-3.5 py-2.5 rounded-2xl rounded-br-lg bg-primary font-body text-sm leading-5 text-on-primary">
                      {msg.text}
                    </div>
                  </div>
                )
              )}

              {/* AI Designing Indicator */}
              {isDesigning && (
                <div className="flex justify-start">
                  <div className="max-w-[290px] sm:max-w-md px-3.5 py-2.5 rounded-2xl rounded-bl-lg bg-surface-container-low font-body text-sm leading-5 text-on-surface-variant inline-flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary animate-pulse shrink-0" aria-hidden="true" />
                    <span>
                      Designing your {daysCount}-day {level.toLowerCase()} plan…
                    </span>
                  </div>
                </div>
              )}

              {/* Active Prompt Options: LEVEL */}
              {!isDesigning && stage === 'ask-level' && (
                <div className="flex flex-col gap-2 pt-1" role="radiogroup" aria-label="Training level">
                  {LEVEL_OPTIONS.map((opt) => {
                    const isDefault = level === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={isDefault}
                        onClick={() => handleSelectLevel(opt.value)}
                        className={`w-full rounded-[20px] bg-surface px-3.5 py-3 flex items-center gap-3 text-left transition-all hover:bg-surface-container-low active:scale-[0.99] min-h-[64px] ${
                          isDefault
                            ? 'border-2 border-primary'
                            : 'border border-outline-variant'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                            isDefault ? 'border-2 border-primary' : 'border border-outline-variant'
                          }`}
                        >
                          {isDefault && <span className="w-2.5 h-2.5 rounded-full bg-primary" />}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="font-title text-[15px] leading-5 font-semibold text-on-surface">
                            {opt.title}
                          </p>
                          <p className="font-label text-xs leading-4 text-on-surface-variant font-normal mt-0.5">
                            {opt.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Active Prompt Options: DAYS PER WEEK */}
              {!isDesigning && stage === 'ask-days' && (
                <div className="flex flex-col gap-2 pt-1" role="group" aria-label="Training days per week">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {DAY_COUNT_OPTIONS.map((cnt) => {
                      const isRecommended = cnt === daysCount;
                      return (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => handleSelectDays(cnt)}
                          className={`min-h-[52px] rounded-[20px] px-4 py-3 flex items-center justify-between gap-2 text-left transition-all hover:bg-surface-container-low active:scale-[0.98] ${
                            isRecommended
                              ? 'border-2 border-primary bg-surface'
                              : 'border border-outline-variant bg-surface'
                          }`}
                        >
                          <span className="font-title text-[15px] font-semibold text-on-surface">
                            {cnt} days
                          </span>
                          <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Active Prompt Options: SPLIT STYLE */}
              {!isDesigning && stage === 'ask-style' && (
                <div className="flex flex-col gap-2 pt-1" role="radiogroup" aria-label="Training split style">
                  {STYLE_OPTIONS.map((opt) => {
                    const isSelected = split === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => handleSelectStyle(opt.value)}
                        className={`w-full rounded-[20px] bg-surface px-3.5 py-3 flex items-center gap-3 text-left transition-all hover:bg-surface-container-low active:scale-[0.99] min-h-[64px] ${
                          isSelected
                            ? 'border-2 border-primary'
                            : 'border border-outline-variant'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                            isSelected ? 'border-2 border-primary' : 'border border-outline-variant'
                          }`}
                        >
                          {isSelected && <span className="w-2.5 h-2.5 rounded-full bg-primary" />}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="font-title text-[15px] leading-5 font-semibold text-on-surface">
                            {opt.title}
                          </p>
                          <p className="font-label text-xs leading-4 text-on-surface-variant font-normal mt-0.5">
                            {opt.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Generated Weekly Summary Card + Action Row */}
              {stage === 'plan-ready' && (
                <div className="flex flex-col gap-3 pt-1">
                  <section
                    aria-label="Generated weekly split"
                    className="rounded-[20px] border border-outline-variant bg-surface px-3 py-2 flex flex-col divide-y divide-outline-variant/40"
                  >
                    {orderedAllDays.map((day) => {
                      const isChanged = changedDayIndices.includes(day.dayIndex);
                      const isRest = day.isRest || day.exercises.length === 0;
                      return (
                        <button
                          key={day.dayIndex}
                          type="button"
                          onClick={() => {
                            setActiveDayIdx(day.dayIndex);
                            setDayEditorReturn('chat');
                            setBuildBackTarget('chat');
                            setPanelMode('build-day');
                          }}
                          className={`h-11 px-1.5 flex items-center gap-3 text-left rounded-lg transition-colors ${
                            isChanged
                              ? 'bg-surface-container-low'
                              : 'hover:bg-surface-container-low'
                          }`}
                        >
                          <span className="w-8 font-label text-xs font-semibold text-on-surface shrink-0">
                            {day.dayShort}
                          </span>
                          {isRest ? (
                            <span className="flex-1 inline-flex items-center gap-1.5 font-title text-sm font-medium text-on-surface-variant truncate">
                              <Moon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>Rest day</span>
                            </span>
                          ) : (
                            <span className="flex-1 font-title text-[15px] font-semibold text-on-surface truncate">
                              {day.focus}
                            </span>
                          )}
                          {isChanged ? (
                            <span className="px-2.5 py-0.5 rounded-md bg-primary text-on-primary font-label text-[11px] font-medium shrink-0">
                              Changed
                            </span>
                          ) : (
                            <ChevronRight
                              className="w-[18px] h-[18px] text-on-surface-variant shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </section>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={handleUsePlan}
                      className="flex-1 h-12 rounded-full border border-outline-variant bg-surface font-label text-sm font-semibold text-on-surface flex items-center justify-center hover:bg-surface-container-low active:scale-[0.98] transition-all"
                    >
                      Use this plan
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomizeReturn('chat');
                        setPanelMode('customize');
                      }}
                      className="flex-[2] h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary active:scale-[0.98] transition-all"
                    >
                      Customize
                    </button>
                  </div>
                </div>
              )}

              <div ref={bottomAnchorRef} />
            </div>

            {/* Persistent Sticky Bottom Input Bar */}
            <form
              onSubmit={handleChatSubmit}
              className="sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-10 flex items-center gap-2 h-[52px] rounded-full border border-outline-variant bg-surface pl-4 pr-1.5 shadow-[0_6px_20px_rgba(17,24,39,0.06)] focus-within:border-primary transition-colors"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={inputPlaceholder}
                className="flex-1 min-w-0 border-0 bg-transparent p-0 font-body text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:ring-0"
              />
              <button
                type="submit"
                aria-label="Send"
                className="w-11 h-11 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary active:scale-95 transition-all shrink-0"
              >
                <ArrowRight className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            </form>
          </main>
        )}

        {/* FULL 7-DAY CUSTOMIZE VIEW */}
        {panelMode === 'customize' && (
          <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3">
              <section className="rounded-[20px] border border-outline-variant bg-surface p-3.5 flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-title text-[15px] font-semibold text-on-surface">
                    Schedule (Sun–Sat)
                  </span>
                  <span className="font-label text-xs text-on-surface-variant">
                    {orderedActiveDays.length} training days
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1 text-center">
                  {SUN_TO_SAT_INDICES.map((sunSatIdx) => {
                    const day = draftDays.find((d) => d.dayIndex === sunSatIdx);
                    if (!day) return null;
                    return (
                      <button
                        key={day.dayIndex}
                        type="button"
                        onClick={() => handleToggleDayRest(day.dayIndex)}
                        aria-pressed={!day.isRest}
                        className="min-h-[44px] flex flex-col items-center justify-center gap-1 py-0.5"
                      >
                        <span className="font-label text-[11px] text-on-surface-variant">
                          {day.dayShort}
                        </span>
                        <span
                          className={`w-8 h-8 min-[380px]:w-9 min-[380px]:h-9 rounded-full flex items-center justify-center font-label text-xs font-semibold transition-colors ${
                            day.isRest
                              ? 'border border-dashed border-surface-container-highest text-on-surface-variant/60'
                              : 'bg-primary text-on-primary'
                          }`}
                        >
                          {day.isRest ? 'R' : <Dumbbell className="w-3.5 h-3.5" aria-hidden="true" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-[20px] border border-outline-variant bg-surface px-3 py-2 flex flex-col divide-y divide-outline-variant/40">
                {orderedAllDays.map((day) => {
                  const isRest = day.isRest || day.exercises.length === 0;
                  return (
                    <button
                      key={day.dayIndex}
                      type="button"
                      onClick={() => {
                        setActiveDayIdx(day.dayIndex);
                        setDayEditorReturn('customize');
                        setBuildBackTarget('customize');
                        setPanelMode('build-day');
                      }}
                      className="h-12 px-1.5 flex items-center gap-3 text-left hover:bg-surface-container-low rounded-lg transition-colors"
                    >
                      <span className="w-8 font-label text-xs font-semibold text-on-surface shrink-0">
                        {day.dayShort}
                      </span>
                      {isRest ? (
                        <>
                          <span className="w-7 h-7 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface-variant shrink-0">
                            <Moon className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                          <div className="flex-1 min-w-0">
                            <p className="font-title text-[15px] font-medium text-on-surface-variant truncate">
                              Rest day
                            </p>
                            <p className="font-label text-[11px] text-on-surface-variant/80 truncate">
                              Recovery &amp; mobility
                            </p>
                          </div>
                        </>
                      ) : (
                        <div className="flex-1 min-w-0">
                          <p className="font-title text-[15px] font-semibold text-on-surface truncate">
                            {day.focus}
                          </p>
                          <p className="font-label text-[11px] text-on-surface-variant truncate">
                            {formatMuscleBreakdown(day.exercises)} · {day.exercises.length} lifts
                          </p>
                        </div>
                      )}
                      <ChevronRight className="w-[18px] h-[18px] text-on-surface-variant shrink-0" aria-hidden="true" />
                    </button>
                  );
                })}
              </section>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 pt-2">
              <button
                type="button"
                onClick={handleUsePlan}
                className="flex-1 min-w-0 h-12 px-3 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap hover:bg-surface-container-low active:scale-[0.98] transition-all"
              >
                <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Create plan</span>
              </button>
              <button
                type="button"
                onClick={handleStartCustomizeDesign}
                className="flex-[1.5] sm:flex-[2] min-w-0 h-12 px-3.5 rounded-full bg-primary text-on-primary font-label text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap hover:bg-secondary active:scale-[0.98] transition-all"
              >
                <span>Design workouts</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </main>
        )}
      </div>
    </div>
  );
}
