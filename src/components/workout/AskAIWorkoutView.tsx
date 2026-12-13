import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { useCalothrix } from '../../context/CalothrixContext';
import type {
  WorkoutPlan,
  WorkoutPlanDay,
  WorkoutPlanExercise,
} from '../../types/calothrix';
import { BrowseExercisesView } from './BrowseExercisesView';
import { BuildDayView } from './BuildDayView';
import { EditDayView } from './EditDayView';
import { PlanReadyView } from './PlanReadyView';

interface AskAIWorkoutViewProps {
  onBack: () => void;
  onSaved: () => void;
  initialDayIndex?: number;
  initialMode?: 'chat' | 'plan-ready' | 'build-day' | 'customize';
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
    value: 'Full body',
    title: 'Full body',
    description: 'Whole body each session',
  },
  {
    value: 'One muscle a day',
    title: 'One muscle a day',
    description: 'Chest day, back day, leg day…',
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

const MON_TO_SUN_INDICES = [1, 2, 3, 4, 5, 6, 0] as const;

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
      { name: 'Barbell bench press', setsReps: '4 sets × 6–8', muscleGroup: 'Chest' },
      { name: 'Incline dumbbell press', setsReps: '3 sets × 10', muscleGroup: 'Chest' },
      { name: 'Overhead shoulder press', setsReps: '3 sets × 8–10', muscleGroup: 'Shoulders' },
      { name: 'Cable lateral raise', setsReps: '3 sets × 14', muscleGroup: 'Shoulders' },
      { name: 'Tricep rope pushdown', setsReps: '3 sets × 12', muscleGroup: 'Triceps' },
    ],
    pull: [
      { name: 'Weighted pull-up / lat pulldown', setsReps: '4 sets × 8', muscleGroup: 'Back' },
      { name: 'Barbell bent-over row', setsReps: '4 sets × 8–10', muscleGroup: 'Back' },
      { name: 'Seated cable row', setsReps: '3 sets × 12', muscleGroup: 'Back' },
      { name: 'Face pull', setsReps: '3 sets × 15', muscleGroup: 'Shoulders' },
      { name: 'Incline dumbbell curl', setsReps: '3 sets × 12', muscleGroup: 'Biceps' },
    ],
    legs: [
      { name: 'Barbell back squat', setsReps: '4 sets × 6–8', muscleGroup: 'Legs' },
      { name: 'Romanian deadlift', setsReps: '3 sets × 8–10', muscleGroup: 'Legs' },
      { name: 'Leg press', setsReps: '3 sets × 12', muscleGroup: 'Legs' },
      { name: 'Seated hamstring curl', setsReps: '3 sets × 12', muscleGroup: 'Legs' },
      { name: 'Standing calf raise', setsReps: '4 sets × 15', muscleGroup: 'Legs' },
    ],
    upper: [
      { name: 'Barbell bench press', setsReps: '4 sets × 8', muscleGroup: 'Chest' },
      { name: 'Chest-supported row', setsReps: '4 sets × 8–10', muscleGroup: 'Back' },
      { name: 'Seated dumbbell shoulder press', setsReps: '3 sets × 10', muscleGroup: 'Shoulders' },
      { name: 'Lat pulldown', setsReps: '3 sets × 12', muscleGroup: 'Back' },
      { name: 'Hammer curl & pushdown superset', setsReps: '3 sets × 12', muscleGroup: 'Arms' },
    ],
    lower: [
      { name: 'Barbell back squat', setsReps: '4 sets × 6–8', muscleGroup: 'Legs' },
      { name: 'Deadlift', setsReps: '3 sets × 5', muscleGroup: 'Legs' },
      { name: 'Walking lunges', setsReps: '3 sets × 12 / leg', muscleGroup: 'Legs' },
      { name: 'Standing calf raise', setsReps: '4 sets × 15', muscleGroup: 'Legs' },
      { name: 'Cable crunch', setsReps: '3 sets × 15', muscleGroup: 'Core' },
    ],
    full: [
      { name: 'Barbell back squat', setsReps: '3 sets × 8', muscleGroup: 'Legs' },
      { name: 'Dumbbell bench press', setsReps: '3 sets × 10', muscleGroup: 'Chest' },
      { name: 'Lat pulldown', setsReps: '3 sets × 10', muscleGroup: 'Back' },
      { name: 'Romanian deadlift', setsReps: '3 sets × 10', muscleGroup: 'Legs' },
      { name: 'Plank hold', setsReps: '3 sets × 45 sec', muscleGroup: 'Core' },
    ],
    chest: [
      { name: 'Flat barbell bench press', setsReps: '4 sets × 6–8', muscleGroup: 'Chest' },
      { name: 'Incline dumbbell press', setsReps: '3 sets × 10', muscleGroup: 'Chest' },
      { name: 'Cable chest fly', setsReps: '3 sets × 12', muscleGroup: 'Chest' },
      { name: 'Weighted chest dips', setsReps: '3 sets × 10', muscleGroup: 'Chest' },
    ],
    back: [
      { name: 'Pull-ups / lat pulldown', setsReps: '4 sets × 8–10', muscleGroup: 'Back' },
      { name: 'Barbell row', setsReps: '4 sets × 8', muscleGroup: 'Back' },
      { name: 'Single-arm cable row', setsReps: '3 sets × 12', muscleGroup: 'Back' },
      { name: 'Back extension', setsReps: '3 sets × 15', muscleGroup: 'Back' },
    ],
    shoulders: [
      { name: 'Seated overhead barbell press', setsReps: '4 sets × 8', muscleGroup: 'Shoulders' },
      { name: 'Dumbbell lateral raise', setsReps: '4 sets × 15', muscleGroup: 'Shoulders' },
      { name: 'Reverse pec deck fly', setsReps: '3 sets × 15', muscleGroup: 'Shoulders' },
      { name: 'Dumbbell shrugs', setsReps: '3 sets × 12', muscleGroup: 'Shoulders' },
    ],
    arms: [
      { name: 'EZ-bar bicep curl', setsReps: '4 sets × 10', muscleGroup: 'Biceps' },
      { name: 'Skullcrushers', setsReps: '4 sets × 10', muscleGroup: 'Triceps' },
      { name: 'Incline hammer curl', setsReps: '3 sets × 12', muscleGroup: 'Biceps' },
      { name: 'Overhead cable tricep extension', setsReps: '3 sets × 12', muscleGroup: 'Triceps' },
    ],
    cardio: [
      { name: 'Incline treadmill walk / run', setsReps: '20 min steady', muscleGroup: 'Cardio' },
      { name: 'Rowing machine intervals', setsReps: '6 × 250m fast', muscleGroup: 'Cardio' },
      { name: 'Hanging leg raises', setsReps: '3 sets × 12', muscleGroup: 'Core' },
      { name: 'Pallof press', setsReps: '3 sets × 12 / side', muscleGroup: 'Core' },
    ],
  },
  'Dumbbells only': {
    push: [
      { name: 'Flat dumbbell bench press', setsReps: '4 sets × 8–10', muscleGroup: 'Chest' },
      { name: 'Incline dumbbell fly', setsReps: '3 sets × 12', muscleGroup: 'Chest' },
      { name: 'Seated dumbbell overhead press', setsReps: '3 sets × 10', muscleGroup: 'Shoulders' },
      { name: 'Dumbbell lateral raise', setsReps: '3 sets × 15', muscleGroup: 'Shoulders' },
      { name: 'Overhead dumbbell tricep extension', setsReps: '3 sets × 12', muscleGroup: 'Triceps' },
    ],
    pull: [
      { name: 'Single-arm dumbbell row', setsReps: '4 sets × 10 / side', muscleGroup: 'Back' },
      { name: 'Chest-supported dumbbell row', setsReps: '3 sets × 12', muscleGroup: 'Back' },
      { name: 'Dumbbell rear delt fly', setsReps: '3 sets × 15', muscleGroup: 'Shoulders' },
      { name: 'Alternating bicep curl', setsReps: '3 sets × 12', muscleGroup: 'Biceps' },
      { name: 'Hammer curl', setsReps: '3 sets × 12', muscleGroup: 'Biceps' },
    ],
    legs: [
      { name: 'Dumbbell goblet squat', setsReps: '4 sets × 10', muscleGroup: 'Legs' },
      { name: 'Dumbbell Romanian deadlift', setsReps: '4 sets × 10', muscleGroup: 'Legs' },
      { name: 'Bulgarian split squat', setsReps: '3 sets × 10 / leg', muscleGroup: 'Legs' },
      { name: 'Single-leg dumbbell calf raise', setsReps: '3 sets × 15', muscleGroup: 'Legs' },
    ],
    upper: [
      { name: 'Dumbbell floor or bench press', setsReps: '4 sets × 10', muscleGroup: 'Chest' },
      { name: 'Bent-over dumbbell row', setsReps: '4 sets × 10', muscleGroup: 'Back' },
      { name: 'Arnold press', setsReps: '3 sets × 10', muscleGroup: 'Shoulders' },
      { name: 'Dumbbell curl to press', setsReps: '3 sets × 12', muscleGroup: 'Arms' },
    ],
    lower: [
      { name: 'Dumbbell front squat', setsReps: '4 sets × 10', muscleGroup: 'Legs' },
      { name: 'Dumbbell RDL', setsReps: '4 sets × 10', muscleGroup: 'Legs' },
      { name: 'Reverse lunges', setsReps: '3 sets × 12 / leg', muscleGroup: 'Legs' },
      { name: 'Dead bug core hold', setsReps: '3 sets × 12', muscleGroup: 'Core' },
    ],
    full: [
      { name: 'Dumbbell goblet squat', setsReps: '3 sets × 12', muscleGroup: 'Legs' },
      { name: 'Dumbbell bench press', setsReps: '3 sets × 10', muscleGroup: 'Chest' },
      { name: 'Single-arm dumbbell row', setsReps: '3 sets × 10 / side', muscleGroup: 'Back' },
      { name: 'Dumbbell RDL', setsReps: '3 sets × 12', muscleGroup: 'Legs' },
    ],
    chest: [
      { name: 'Flat dumbbell press', setsReps: '4 sets × 10', muscleGroup: 'Chest' },
      { name: 'Incline dumbbell press', setsReps: '3 sets × 10', muscleGroup: 'Chest' },
      { name: 'Dumbbell squeeze press', setsReps: '3 sets × 12', muscleGroup: 'Chest' },
      { name: 'Dumbbell fly', setsReps: '3 sets × 12', muscleGroup: 'Chest' },
    ],
    back: [
      { name: 'Single-arm dumbbell row', setsReps: '4 sets × 10 / side', muscleGroup: 'Back' },
      { name: 'Chest-supported dumbbell row', setsReps: '4 sets × 12', muscleGroup: 'Back' },
      { name: 'Dumbbell pullover', setsReps: '3 sets × 12', muscleGroup: 'Back' },
      { name: 'Rear delt raise', setsReps: '3 sets × 15', muscleGroup: 'Shoulders' },
    ],
    shoulders: [
      { name: 'Seated dumbbell press', setsReps: '4 sets × 10', muscleGroup: 'Shoulders' },
      { name: 'Dumbbell lateral raise', setsReps: '4 sets × 15', muscleGroup: 'Shoulders' },
      { name: 'Front raise', setsReps: '3 sets × 12', muscleGroup: 'Shoulders' },
      { name: 'Dumbbell shrugs', setsReps: '3 sets × 15', muscleGroup: 'Shoulders' },
    ],
    arms: [
      { name: 'Standing dumbbell curl', setsReps: '4 sets × 10', muscleGroup: 'Biceps' },
      { name: 'Overhead tricep extension', setsReps: '4 sets × 12', muscleGroup: 'Triceps' },
      { name: 'Hammer curl', setsReps: '3 sets × 12', muscleGroup: 'Biceps' },
      { name: 'Dumbbell kickback', setsReps: '3 sets × 12', muscleGroup: 'Triceps' },
    ],
    cardio: [
      { name: 'Dumbbell thrusters', setsReps: '4 sets × 12', muscleGroup: 'Full body' },
      { name: 'Farmer carries', setsReps: '4 × 40m walks', muscleGroup: 'Core' },
      { name: 'Renegade rows', setsReps: '3 sets × 12', muscleGroup: 'Back' },
    ],
  },
  Bodyweight: {
    push: [
      { name: 'Tempo push-ups', setsReps: '4 sets × 12–15', muscleGroup: 'Chest' },
      { name: 'Pike shoulder push-ups', setsReps: '3 sets × 10', muscleGroup: 'Shoulders' },
      { name: 'Decline push-ups', setsReps: '3 sets × 12', muscleGroup: 'Chest' },
      { name: 'Bench or chair dips', setsReps: '3 sets × 15', muscleGroup: 'Triceps' },
    ],
    pull: [
      { name: 'Pull-ups / inverted table rows', setsReps: '4 sets × 8–10', muscleGroup: 'Back' },
      { name: 'Towel or band face pulls', setsReps: '3 sets × 15', muscleGroup: 'Shoulders' },
      { name: 'Superman back extensions', setsReps: '3 sets × 15', muscleGroup: 'Back' },
      { name: 'Hollow body hold', setsReps: '3 sets × 35 sec', muscleGroup: 'Core' },
    ],
    legs: [
      { name: 'Tempo bodyweight squat', setsReps: '4 sets × 20', muscleGroup: 'Legs' },
      { name: 'Bulgarian split squat', setsReps: '3 sets × 12 / leg', muscleGroup: 'Legs' },
      { name: 'Single-leg glute bridge', setsReps: '3 sets × 15 / leg', muscleGroup: 'Legs' },
      { name: 'Standing calf raises', setsReps: '4 sets × 20', muscleGroup: 'Legs' },
    ],
    upper: [
      { name: 'Push-ups', setsReps: '4 sets × 15', muscleGroup: 'Chest' },
      { name: 'Inverted rows', setsReps: '4 sets × 10', muscleGroup: 'Back' },
      { name: 'Pike push-ups', setsReps: '3 sets × 10', muscleGroup: 'Shoulders' },
      { name: 'Plank shoulder taps', setsReps: '3 sets × 20', muscleGroup: 'Core' },
    ],
    lower: [
      { name: 'Jump or tempo squats', setsReps: '4 sets × 15', muscleGroup: 'Legs' },
      { name: 'Walking lunges', setsReps: '3 sets × 14 / leg', muscleGroup: 'Legs' },
      { name: 'Glute bridge march', setsReps: '3 sets × 16', muscleGroup: 'Legs' },
      { name: 'Side plank', setsReps: '3 sets × 30 sec / side', muscleGroup: 'Core' },
    ],
    full: [
      { name: 'Bodyweight squats', setsReps: '3 sets × 20', muscleGroup: 'Legs' },
      { name: 'Push-ups', setsReps: '3 sets × 12–15', muscleGroup: 'Chest' },
      { name: 'Inverted rows', setsReps: '3 sets × 10', muscleGroup: 'Back' },
      { name: 'Mountain climbers', setsReps: '3 sets × 30 sec', muscleGroup: 'Core' },
    ],
    chest: [
      { name: 'Standard push-ups', setsReps: '4 sets × 15', muscleGroup: 'Chest' },
      { name: 'Wide-grip push-ups', setsReps: '3 sets × 12', muscleGroup: 'Chest' },
      { name: 'Decline push-ups', setsReps: '3 sets × 12', muscleGroup: 'Chest' },
    ],
    back: [
      { name: 'Pull-ups', setsReps: '4 sets × 8', muscleGroup: 'Back' },
      { name: 'Inverted rows', setsReps: '4 sets × 12', muscleGroup: 'Back' },
      { name: 'Prone Y-T-W raises', setsReps: '3 sets × 12', muscleGroup: 'Back' },
    ],
    shoulders: [
      { name: 'Pike push-ups', setsReps: '4 sets × 10', muscleGroup: 'Shoulders' },
      { name: 'Handstand wall hold', setsReps: '3 sets × 30 sec', muscleGroup: 'Shoulders' },
      { name: 'Plank walkouts', setsReps: '3 sets × 10', muscleGroup: 'Shoulders' },
    ],
    arms: [
      { name: 'Diamond push-ups', setsReps: '4 sets × 12', muscleGroup: 'Triceps' },
      { name: 'Chin-ups (underhand)', setsReps: '4 sets × 8', muscleGroup: 'Biceps' },
      { name: 'Bench dips', setsReps: '3 sets × 15', muscleGroup: 'Triceps' },
    ],
    cardio: [
      { name: 'Burpee + high-knee circuit', setsReps: '5 rounds × 45 sec', muscleGroup: 'Cardio' },
      { name: 'Jump lunges', setsReps: '3 sets × 16', muscleGroup: 'Legs' },
      { name: 'Plank to push-up', setsReps: '3 sets × 12', muscleGroup: 'Core' },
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
  const maxExercises = sessionMinutes <= 30 ? 3 : sessionMinutes <= 45 ? 4 : 5;
  return EXERCISE_LIBRARY[equipment][poolKey].slice(0, maxExercises).map((ex, i) => ({
    id: `ai-ex-${seedTag}-${i}-${Date.now()}`,
    name: ex.name,
    muscleGroup: ex.muscleGroup,
    setsReps:
      level === 'Beginner'
        ? ex.setsReps.replace('4 sets', '3 sets')
        : level === 'Advanced'
        ? ex.setsReps.replace('3 sets', '4 sets')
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

  const activeOrder = MON_TO_SUN_INDICES.filter((idx) => selectedDayMap[idx]);
  const focusBySunSatIdx: Record<number, { focus: string; pool: PoolKey }> = {};

  activeOrder.forEach((sunSatIdx, orderIdx) => {
    if (split === 'Push / Pull / Legs') {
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
    if ((initialMode === 'build-day' || typeof initialDayIndex === 'number') && workoutPlan) {
      return 'build-day';
    }
    return 'chat';
  });

  const [isPlanFinalized, setIsPlanFinalized] = useState<boolean>(() =>
    Boolean(workoutPlan && (initialMode || typeof initialDayIndex === 'number'))
  );

  const [dayEditorReturn, setDayEditorReturn] = useState<
    'chat' | 'plan-ready' | 'customize' | 'exit'
  >(() =>
    typeof initialDayIndex === 'number' && workoutPlan ? 'exit' : 'plan-ready'
  );
  const [customizeReturn, setCustomizeReturn] = useState<'chat' | 'plan-ready' | 'exit'>(() =>
    initialMode === 'customize' ? 'exit' : 'chat'
  );
  const [browseReturn, setBrowseReturn] = useState<
    'chat' | 'customize' | 'build-day' | 'edit-day'
  >('build-day');
  const [buildBackTarget, setBuildBackTarget] = useState<
    'chat' | 'plan-ready' | 'customize' | 'browse-exercises' | 'exit'
  >(() =>
    typeof initialDayIndex === 'number' && workoutPlan ? 'exit' : 'plan-ready'
  );
  const [editBackTarget, setEditBackTarget] = useState<
    'build-day' | 'browse-exercises' | 'day-return'
  >('build-day');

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
    workoutPlan?.split ?? goals.preferredSplit ?? 'Push / Pull / Legs'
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
    typeof initialDayIndex === 'number' ? initialDayIndex : 1
  );

  const bottomAnchorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (panelMode === 'chat') {
      bottomAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages.length, stage, panelMode]);

  const activeDraftDay =
    draftDays.find((d) => d.dayIndex === activeDayIdx) ?? draftDays[1];

  const orderedActiveDays = useMemo(() => {
    return MON_TO_SUN_INDICES.map((idx) => draftDays.find((d) => d.dayIndex === idx)).filter(
      (d): d is WorkoutPlanDay => Boolean(d && !d.isRest)
    );
  }, [draftDays]);

  const handleRestartChat = () => {
    setStage('ask-level');
    setLevel('Intermediate');
    setDaysCount(5);
    setSplit('Push / Pull / Legs');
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
    setSplit(
      count >= 5 ? 'Push / Pull / Legs' : count === 4 ? 'Upper / Lower' : 'Full body'
    );
    setMessages((prev) => [
      ...prev,
      { id: `u-days-${Date.now()}`, sender: 'user', text: displayText ?? `${count} days` },
      {
        id: `ai-style-${Date.now() + 1}`,
        sender: 'ai',
        text: 'Great. Which style fits you best?',
      },
    ]);
    setStage('ask-style');
  };

  // Stage 3: User picks or types Style -> builds weekly plan right in the chat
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

    const generated = generatePlanDays({
      level: finalLevel,
      split: finalSplit,
      equipment: finalEquip,
      sessionMinutes: finalDuration,
      selectedDayMap: getDayMapForCount(finalDays),
    });
    setDraftDays(generated);
    setChangedDayIndices([]);

    setMessages((prev) => [
      ...prev,
      {
        id: `u-style-${Date.now()}`,
        sender: 'user',
        text: overrides?.displayText ?? finalSplit,
      },
      {
        id: `ai-done-${Date.now() + 1}`,
        sender: 'ai',
        text: `Done. Here is your ${finalSplit} week.`,
      },
    ]);
    setStage('plan-ready');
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
      if (lower.includes('upper') || lower.includes('lower')) {
        nextSplit = 'Upper / Lower';
        setSplit(nextSplit);
        rebuiltNeeded = true;
      } else if (lower.includes('full body')) {
        nextSplit = 'Full body';
        setSplit(nextSplit);
        rebuiltNeeded = true;
      } else if (lower.includes('push') || lower.includes('pull') || lower.includes('ppl')) {
        nextSplit = 'Push / Pull / Legs';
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
        lower.includes('upper') ||
        lower.includes('lower') ||
        lower.includes('full body') ||
        lower.includes('push') ||
        lower.includes('ppl') ||
        lower.includes('one muscle');

      if (dayMatch && hasSplit) {
        let detectedSplit: WorkoutPlan['split'] = 'Push / Pull / Legs';
        if (lower.includes('push') || lower.includes('pull') || lower.includes('ppl')) {
          detectedSplit = 'Push / Pull / Legs';
        } else if (lower.includes('upper') || lower.includes('lower')) {
          detectedSplit = 'Upper / Lower';
        } else if (lower.includes('full body')) {
          detectedSplit = 'Full body';
        } else if (lower.includes('one muscle')) {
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
        setSplit(
          cnt >= 5 ? 'Push / Pull / Legs' : cnt === 4 ? 'Upper / Lower' : 'Full body'
        );
        setMessages((prev) => [
          ...prev,
          { id: `u-lvl-${Date.now()}`, sender: 'user', text: raw },
          {
            id: `ai-style-${Date.now() + 1}`,
            sender: 'ai',
            text: `Got it (${detectedLevel}, ${cnt} days). Which style fits you best?`,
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
      if (lower.includes('push') || lower.includes('pull') || lower.includes('ppl')) {
        detectedSplit = 'Push / Pull / Legs';
      } else if (lower.includes('upper') || lower.includes('lower')) {
        detectedSplit = 'Upper / Lower';
      } else if (lower.includes('full')) {
        detectedSplit = 'Full body';
      } else if (lower.includes('one muscle') || lower.includes('bro')) {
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
      updatedAtISO: new Date().toISOString().slice(0, 10),
    };
  };

  const handleToggleDayRest = (dayIdx: number) => {
    setDraftDays((prev) => {
      const nextDays = prev.map((d) => {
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
        return { ...d, isRest: true, durationMin: 0 };
      });
      if (isPlanFinalized) {
        saveWorkoutPlan(buildPlanSnapshot(nextDays), { silent: true });
      }
      return nextDays;
    });
    setChangedDayIndices((prev) => (prev.includes(dayIdx) ? prev : [...prev, dayIdx]));
  };

  const handleUpdateDay = (updated: WorkoutPlanDay) => {
    setDraftDays((prev) => {
      const nextDays = prev.map((d) =>
        d.dayIndex === updated.dayIndex ? updated : d
      );
      if (isPlanFinalized) {
        saveWorkoutPlan(buildPlanSnapshot(nextDays), { silent: true });
      }
      return nextDays;
    });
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
    setActiveDayIdx(orderedActiveDays[0].dayIndex);
    setBrowseReturn(panelMode === 'customize' ? 'customize' : 'chat');
    setDayEditorReturn('plan-ready');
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
        onBrowseAll={() => {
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
    return (
      <BrowseExercisesView
        key={activeDraftDay.dayIndex}
        day={activeDraftDay}
        planDays={orderedActiveDays}
        stepByStep={isDesigningPlan}
        onSelectPlanDay={(nextDayIdx, currentExercises) => {
          handleUpdateDay({
            ...activeDraftDay,
            isRest: false,
            durationMin: activeDraftDay.durationMin || sessionMinutes,
            exercises: currentExercises,
          });
          setActiveDayIdx(nextDayIdx);
        }}
        onOpenBuildDay={(currentExercises) => {
          handleUpdateDay({
            ...activeDraftDay,
            isRest: false,
            durationMin: activeDraftDay.durationMin || sessionMinutes,
            exercises: currentExercises,
          });
          setBuildBackTarget('browse-exercises');
          setPanelMode('build-day');
        }}
        onClose={() => setPanelMode(browseReturn)}
        onCommitExercises={(exercises) => {
          handleUpdateDay({
            ...activeDraftDay,
            isRest: false,
            durationMin: activeDraftDay.durationMin || sessionMinutes,
            exercises,
          });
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
    return (
      <EditDayView
        key={activeDraftDay.dayIndex}
        day={activeDraftDay}
        planDays={orderedActiveDays}
        onSelectPlanDay={(nextDayIdx) => setActiveDayIdx(nextDayIdx)}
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
          if (isPlanFinalized) {
            saveWorkoutPlan(buildPlanSnapshot(draftDays), { silent: true });
          }
          if (dayEditorReturn === 'exit') onBack();
          else setPanelMode(dayEditorReturn);
        }}
        onUpdateDay={handleUpdateDay}
        onAddExercise={() => {
          setBrowseReturn('edit-day');
          setPanelMode('browse-exercises');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      <div className="min-h-screen w-full max-w-md lg:max-w-3xl mx-auto bg-surface flex flex-col relative">
        {/* Header */}
        <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md px-5 lg:px-8 pt-4 pb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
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
              className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <Sparkles className="w-5 h-5 text-on-surface shrink-0" aria-hidden="true" />
            <h1 className="font-headline text-xl leading-[26px] font-semibold text-on-surface">
              {panelMode === 'customize' ? 'My plan' : 'Ask AI'}
            </h1>
          </div>

          {panelMode === 'chat' && messages.length > 1 ? (
            <button
              type="button"
              onClick={handleRestartChat}
              aria-label="Start over"
              className="px-3 h-9 rounded-full border border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low font-label text-xs font-semibold inline-flex items-center gap-1.5 active:scale-95 transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Start over</span>
            </button>
          ) : panelMode === 'customize' ? (
            <button
              type="button"
              onClick={handleUsePlan}
              className="px-3.5 h-9 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all"
            >
              Done
            </button>
          ) : null}
        </header>

        {/* SINGLE-PAGE CONVERSATIONAL CHAT FLOW */}
        {panelMode === 'chat' && (
          <main className="flex-1 px-5 lg:px-8 pt-1 pb-6 flex flex-col justify-between gap-4">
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

              {/* Active Prompt Options: LEVEL */}
              {stage === 'ask-level' && (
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
              {stage === 'ask-days' && (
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
              {stage === 'ask-style' && (
                <div className="flex flex-col gap-2 pt-1" role="radiogroup" aria-label="Training split style">
                  {STYLE_OPTIONS.map((opt) => {
                    const isSelected = split === opt.value;
                    const showBestBadge =
                      (opt.value === 'Push / Pull / Legs' && daysCount >= 5) ||
                      (opt.value === 'Upper / Lower' && daysCount === 4) ||
                      (opt.value === 'Full body' && daysCount <= 3);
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
                        {showBestBadge && (
                          <span className="px-2.5 py-0.5 rounded-full bg-primary text-on-primary font-label text-[11px] font-medium shrink-0">
                            Best for {daysCount}
                          </span>
                        )}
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
                    {orderedActiveDays.map((day) => {
                      const isChanged = changedDayIndices.includes(day.dayIndex);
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
                          <span className="flex-1 font-title text-[15px] font-semibold text-on-surface truncate">
                            {day.focus}
                          </span>
                          {isChanged ? (
                            <span className="px-2.5 py-0.5 rounded-full bg-primary text-on-primary font-label text-[11px] font-medium shrink-0">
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
                      onClick={() => {
                        setCustomizeReturn('chat');
                        setPanelMode('customize');
                      }}
                      className="flex-1 h-12 rounded-full border border-outline-variant bg-surface font-label text-sm font-semibold text-on-surface flex items-center justify-center hover:bg-surface-container-low active:scale-[0.98] transition-all"
                    >
                      Customize
                    </button>
                    <button
                      type="button"
                      onClick={handleUsePlan}
                      className="flex-[2] h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary active:scale-[0.98] transition-all"
                    >
                      Use this plan
                    </button>
                  </div>
                </div>
              )}

              <div ref={bottomAnchorRef} />
            </div>

            {/* Persistent Sticky Bottom Input Bar */}
            <form
              onSubmit={handleChatSubmit}
              className="sticky bottom-4 z-10 flex items-center gap-2 h-[52px] rounded-full border border-outline-variant bg-surface pl-4 pr-1.5 shadow-[0_6px_20px_rgba(17,24,39,0.06)] focus-within:border-primary transition-colors"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={inputPlaceholder}
                className="flex-1 min-w-0 border-0 bg-transparent p-0 font-body text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:outline-none focus:ring-0"
              />
              <button
                type="submit"
                aria-label="Send"
                className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary active:scale-95 transition-all shrink-0"
              >
                <ArrowRight className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            </form>
          </main>
        )}

        {/* FULL 7-DAY CUSTOMIZE VIEW */}
        {panelMode === 'customize' && (
          <main className="flex-1 px-5 lg:px-8 pt-2 pb-8 flex flex-col gap-4">
            <section className="rounded-[20px] border border-outline-variant bg-surface p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Schedule (Mon–Sun)
                </span>
                <span className="font-label text-xs text-on-surface-variant">
                  {orderedActiveDays.length} training days
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5 text-center">
                {MON_TO_SUN_INDICES.map((sunSatIdx) => {
                  const day = draftDays.find((d) => d.dayIndex === sunSatIdx);
                  if (!day) return null;
                  return (
                    <button
                      key={day.dayIndex}
                      type="button"
                      onClick={() => handleToggleDayRest(day.dayIndex)}
                      aria-pressed={!day.isRest}
                      className="flex flex-col items-center gap-1 py-1"
                    >
                      <span className="font-label text-[11px] text-on-surface-variant">
                        {day.dayShort}
                      </span>
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center font-label text-xs font-semibold transition-colors ${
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

            <section className="rounded-[20px] border border-outline-variant bg-surface p-4 flex flex-col gap-3">
              <span className="font-title text-[15px] font-semibold text-on-surface">
                Equipment &amp; goal
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(['Full gym', 'Dumbbells only', 'Bodyweight'] as const).map((eq) => (
                  <button
                    key={eq}
                    type="button"
                    onClick={() => setEquipment(eq)}
                    className={`min-h-[40px] px-2.5 rounded-xl font-label text-xs font-semibold transition-colors ${
                      equipment === eq
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    {eq}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                {(['Build muscle', 'Lose fat', 'Get stronger', 'Athletic conditioning'] as const).map(
                  (g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGoal(g)}
                      className={`min-h-[40px] px-3 rounded-xl font-label text-xs font-semibold text-left transition-colors ${
                        goal === g
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                      }`}
                    >
                      {g}
                    </button>
                  )
                )}
              </div>
            </section>

            <section className="rounded-[20px] border border-outline-variant bg-surface px-3 py-2 flex flex-col divide-y divide-outline-variant/40">
              {orderedActiveDays.map((day) => (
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
                  <div className="flex-1 min-w-0">
                    <p className="font-title text-[15px] font-semibold text-on-surface truncate">
                      {day.focus}
                    </p>
                    <p className="font-label text-[11px] text-on-surface-variant truncate">
                      {day.exercises.length} exercises · {day.durationMin} min
                    </p>
                  </div>
                  <ChevronRight className="w-[18px] h-[18px] text-on-surface-variant shrink-0" aria-hidden="true" />
                </button>
              ))}
            </section>

            <button
              type="button"
              onClick={handleUsePlan}
              className="w-full h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Use this plan</span>
            </button>
          </main>
        )}
      </div>
    </div>
  );
}
