import type { WorkoutPlanExercise } from '../../types/calothrix';

export type MuscleCategory =
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Biceps'
  | 'Triceps'
  | 'Legs'
  | 'Glutes'
  | 'Core';

export type EquipmentFilter =
  | 'All'
  | 'Barbell'
  | 'Dumbbell'
  | 'Machine'
  | 'Cable'
  | 'Bodyweight';

export type SplitPillOption =
  | 'Push'
  | 'Pull'
  | 'Legs'
  | 'Upper'
  | 'Lower'
  | 'Full body'
  | 'Chest'
  | 'Back'
  | 'Shoulders'
  | 'Arms'
  | 'Custom';

export interface CatalogExercise {
  id: string;
  name: string;
  shortName: string;
  category: MuscleCategory;
  subMuscle: string;
  equipment: Exclude<EquipmentFilter, 'All'>;
  defaultSetsReps: string;
}

export const MUSCLE_CATEGORIES: MuscleCategory[] = [
  'Chest',
  'Back',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Legs',
  'Glutes',
  'Core',
];

export const EQUIPMENT_FILTERS: EquipmentFilter[] = [
  'All',
  'Barbell',
  'Dumbbell',
  'Machine',
  'Cable',
  'Bodyweight',
];

export const SPLIT_PILL_OPTIONS: SplitPillOption[] = [
  'Push',
  'Pull',
  'Legs',
  'Upper',
  'Lower',
  'Full body',
  'Chest',
  'Back',
  'Shoulders',
  'Arms',
  'Custom',
];

export const EXERCISE_CATALOG: CatalogExercise[] = [
  // Chest
  { id: 'cat-ch-1', name: 'Barbell bench press', shortName: 'Bench press', category: 'Chest', subMuscle: 'Chest', equipment: 'Barbell', defaultSetsReps: '4 × 8' },
  { id: 'cat-ch-2', name: 'Incline dumbbell press', shortName: 'Incline press', category: 'Chest', subMuscle: 'Upper chest', equipment: 'Dumbbell', defaultSetsReps: '3 × 10' },
  { id: 'cat-ch-3a', name: 'High cable fly', shortName: 'High cable fly', category: 'Chest', subMuscle: 'Lower chest', equipment: 'Cable', defaultSetsReps: '3 × 12' },
  { id: 'cat-ch-3b', name: 'Low cable fly', shortName: 'Low cable fly', category: 'Chest', subMuscle: 'Upper chest', equipment: 'Cable', defaultSetsReps: '3 × 12' },
  { id: 'cat-ch-4', name: 'Pec deck', shortName: 'Pec deck', category: 'Chest', subMuscle: 'Chest', equipment: 'Machine', defaultSetsReps: '3 × 12' },
  { id: 'cat-ch-5', name: 'Incline barbell bench press', shortName: 'Incline bench', category: 'Chest', subMuscle: 'Upper chest', equipment: 'Barbell', defaultSetsReps: '4 × 8' },
  { id: 'cat-ch-6', name: 'Flat dumbbell press', shortName: 'DB bench', category: 'Chest', subMuscle: 'Chest', equipment: 'Dumbbell', defaultSetsReps: '3 × 10' },
  { id: 'cat-ch-7', name: 'Incline dumbbell fly', shortName: 'DB fly', category: 'Chest', subMuscle: 'Upper chest', equipment: 'Dumbbell', defaultSetsReps: '3 × 12' },
  { id: 'cat-ch-8', name: 'Chest dips', shortName: 'Chest dips', category: 'Chest', subMuscle: 'Lower chest', equipment: 'Bodyweight', defaultSetsReps: '3 × 12' },
  { id: 'cat-ch-9', name: 'Push-ups', shortName: 'Push-ups', category: 'Chest', subMuscle: 'Chest', equipment: 'Bodyweight', defaultSetsReps: '3 × 15' },
  { id: 'cat-ch-10', name: 'Decline push-ups', shortName: 'Decline push-up', category: 'Chest', subMuscle: 'Upper chest', equipment: 'Bodyweight', defaultSetsReps: '3 × 12' },
  { id: 'cat-ch-11', name: 'Machine chest press', shortName: 'Machine press', category: 'Chest', subMuscle: 'Chest', equipment: 'Machine', defaultSetsReps: '3 × 10' },
  { id: 'cat-ch-12', name: 'Machine incline press', shortName: 'Machine incline', category: 'Chest', subMuscle: 'Upper chest', equipment: 'Machine', defaultSetsReps: '3 × 10' },
  { id: 'cat-ch-13', name: 'Smith machine incline press', shortName: 'Smith incline', category: 'Chest', subMuscle: 'Upper chest', equipment: 'Machine', defaultSetsReps: '3 × 10' },

  // Back
  { id: 'cat-bk-1', name: 'Weighted pull-ups', shortName: 'Pull-ups', category: 'Back', subMuscle: 'Back', equipment: 'Bodyweight', defaultSetsReps: '4 × 8' },
  { id: 'cat-bk-2', name: 'Barbell bent-over row', shortName: 'Barbell row', category: 'Back', subMuscle: 'Mid back', equipment: 'Barbell', defaultSetsReps: '4 × 8' },
  { id: 'cat-bk-3', name: 'Lat pulldown', shortName: 'Lat pulldown', category: 'Back', subMuscle: 'Lats', equipment: 'Cable', defaultSetsReps: '3 × 10' },
  { id: 'cat-bk-4', name: 'Seated cable row', shortName: 'Cable row', category: 'Back', subMuscle: 'Mid back', equipment: 'Cable', defaultSetsReps: '3 × 12' },
  { id: 'cat-bk-5', name: 'Single-arm dumbbell row', shortName: 'DB row', category: 'Back', subMuscle: 'Lats', equipment: 'Dumbbell', defaultSetsReps: '3 × 10' },
  { id: 'cat-bk-6', name: 'Chest-supported machine row', shortName: 'Machine row', category: 'Back', subMuscle: 'Mid back', equipment: 'Machine', defaultSetsReps: '3 × 12' },
  { id: 'cat-bk-7', name: 'Chest-supported dumbbell row', shortName: 'DB chest row', category: 'Back', subMuscle: 'Mid back', equipment: 'Dumbbell', defaultSetsReps: '3 × 12' },
  { id: 'cat-bk-8', name: 'Inverted rows', shortName: 'Inverted rows', category: 'Back', subMuscle: 'Back', equipment: 'Bodyweight', defaultSetsReps: '4 × 10' },
  { id: 'cat-bk-9', name: 'Dumbbell pullover', shortName: 'DB pullover', category: 'Back', subMuscle: 'Lats', equipment: 'Dumbbell', defaultSetsReps: '3 × 12' },
  { id: 'cat-bk-10', name: 'Barbell shrugs', shortName: 'Barbell shrugs', category: 'Back', subMuscle: 'Traps', equipment: 'Barbell', defaultSetsReps: '4 × 12' },
  { id: 'cat-bk-11', name: 'Dumbbell shrugs', shortName: 'DB shrugs', category: 'Back', subMuscle: 'Traps', equipment: 'Dumbbell', defaultSetsReps: '3 × 15' },
  { id: 'cat-bk-12', name: 'Back extension', shortName: 'Back extension', category: 'Back', subMuscle: 'Lower back', equipment: 'Bodyweight', defaultSetsReps: '3 × 15' },

  // Shoulders
  { id: 'cat-sh-1', name: 'Overhead press', shortName: 'Overhead press', category: 'Shoulders', subMuscle: 'Shoulders', equipment: 'Barbell', defaultSetsReps: '3 × 10' },
  { id: 'cat-sh-2', name: 'Lateral raise', shortName: 'Lateral raise', category: 'Shoulders', subMuscle: 'Side delts', equipment: 'Dumbbell', defaultSetsReps: '3 × 12' },
  { id: 'cat-sh-3', name: 'Seated dumbbell shoulder press', shortName: 'DB OHP', category: 'Shoulders', subMuscle: 'Front delts', equipment: 'Dumbbell', defaultSetsReps: '3 × 10' },
  { id: 'cat-sh-4', name: 'Face pulls', shortName: 'Face pulls', category: 'Shoulders', subMuscle: 'Rear delts · Traps', equipment: 'Cable', defaultSetsReps: '3 × 15' },
  { id: 'cat-sh-5', name: 'Cable lateral raise', shortName: 'Cable lateral', category: 'Shoulders', subMuscle: 'Side delts', equipment: 'Cable', defaultSetsReps: '3 × 14' },
  { id: 'cat-sh-6', name: 'Machine shoulder press', shortName: 'Machine OHP', category: 'Shoulders', subMuscle: 'Shoulders', equipment: 'Machine', defaultSetsReps: '3 × 10' },
  { id: 'cat-sh-7', name: 'Arnold press', shortName: 'Arnold press', category: 'Shoulders', subMuscle: 'Shoulders', equipment: 'Dumbbell', defaultSetsReps: '3 × 10' },
  { id: 'cat-sh-8', name: 'Dumbbell rear delt fly', shortName: 'Rear delt fly', category: 'Shoulders', subMuscle: 'Rear delts', equipment: 'Dumbbell', defaultSetsReps: '3 × 15' },
  { id: 'cat-sh-9', name: 'Pike push-ups', shortName: 'Pike push-ups', category: 'Shoulders', subMuscle: 'Shoulders', equipment: 'Bodyweight', defaultSetsReps: '3 × 10' },

  // Biceps
  { id: 'cat-bi-1', name: 'Incline dumbbell curl', shortName: 'Incline curl', category: 'Biceps', subMuscle: 'Biceps', equipment: 'Dumbbell', defaultSetsReps: '3 × 12' },
  { id: 'cat-bi-2', name: 'Barbell bicep curl', shortName: 'Barbell curl', category: 'Biceps', subMuscle: 'Biceps', equipment: 'Barbell', defaultSetsReps: '3 × 10' },
  { id: 'cat-bi-3', name: 'Hammer curl', shortName: 'Hammer curl', category: 'Biceps', subMuscle: 'Brachialis · Forearms', equipment: 'Dumbbell', defaultSetsReps: '3 × 12' },
  { id: 'cat-bi-4', name: 'Cable rope curl', shortName: 'Cable curl', category: 'Biceps', subMuscle: 'Biceps', equipment: 'Cable', defaultSetsReps: '3 × 12' },
  { id: 'cat-bi-5', name: 'Preacher curl machine', shortName: 'Preacher curl', category: 'Biceps', subMuscle: 'Biceps', equipment: 'Machine', defaultSetsReps: '3 × 12' },
  { id: 'cat-bi-6', name: 'Chin-ups', shortName: 'Chin-ups', category: 'Biceps', subMuscle: 'Biceps', equipment: 'Bodyweight', defaultSetsReps: '4 × 8' },
  { id: 'cat-bi-7', name: 'Farmer’s carry', shortName: 'Farmer carry', category: 'Biceps', subMuscle: 'Forearms · Traps', equipment: 'Dumbbell', defaultSetsReps: '3 × 40m' },
  { id: 'cat-bi-8', name: 'Reverse barbell curl', shortName: 'Reverse curl', category: 'Biceps', subMuscle: 'Forearms', equipment: 'Barbell', defaultSetsReps: '3 × 12' },

  // Triceps
  { id: 'cat-tr-1', name: 'Triceps pushdown', shortName: 'Pushdown', category: 'Triceps', subMuscle: 'Triceps', equipment: 'Cable', defaultSetsReps: '3 × 12' },
  { id: 'cat-tr-2', name: 'Overhead rope extension', shortName: 'Rope ext', category: 'Triceps', subMuscle: 'Long head', equipment: 'Cable', defaultSetsReps: '3 × 12' },
  { id: 'cat-tr-3', name: 'Skullcrushers', shortName: 'Skullcrushers', category: 'Triceps', subMuscle: 'Triceps', equipment: 'Barbell', defaultSetsReps: '3 × 10' },
  { id: 'cat-tr-4', name: 'Dumbbell overhead extension', shortName: 'DB tricep ext', category: 'Triceps', subMuscle: 'Triceps', equipment: 'Dumbbell', defaultSetsReps: '3 × 12' },
  { id: 'cat-tr-5', name: 'Bench dips', shortName: 'Bench dips', category: 'Triceps', subMuscle: 'Triceps', equipment: 'Bodyweight', defaultSetsReps: '3 × 15' },
  { id: 'cat-tr-6', name: 'Diamond push-ups', shortName: 'Diamond push-up', category: 'Triceps', subMuscle: 'Triceps', equipment: 'Bodyweight', defaultSetsReps: '4 × 12' },

  // Legs
  { id: 'cat-lg-1', name: 'Back squat', shortName: 'Back squat', category: 'Legs', subMuscle: 'Quads · Glutes', equipment: 'Barbell', defaultSetsReps: '4 × 8' },
  { id: 'cat-lg-2', name: 'Romanian deadlift', shortName: 'RDL', category: 'Legs', subMuscle: 'Hamstrings', equipment: 'Barbell', defaultSetsReps: '3 × 10' },
  { id: 'cat-lg-3', name: 'Deadlift', shortName: 'Deadlift', category: 'Legs', subMuscle: 'Posterior chain · Lower back', equipment: 'Barbell', defaultSetsReps: '3 × 5' },
  { id: 'cat-lg-4', name: 'Leg press', shortName: 'Leg press', category: 'Legs', subMuscle: 'Quads', equipment: 'Machine', defaultSetsReps: '3 × 12' },
  { id: 'cat-lg-5', name: 'Seated leg curl', shortName: 'Leg curl', category: 'Legs', subMuscle: 'Hamstrings', equipment: 'Machine', defaultSetsReps: '3 × 12' },
  { id: 'cat-lg-6', name: 'Bulgarian split squat', shortName: 'Split squat', category: 'Legs', subMuscle: 'Quads · Glutes', equipment: 'Dumbbell', defaultSetsReps: '3 × 10' },
  { id: 'cat-lg-7', name: 'Dumbbell goblet squat', shortName: 'Goblet squat', category: 'Legs', subMuscle: 'Quads', equipment: 'Dumbbell', defaultSetsReps: '4 × 10' },
  { id: 'cat-lg-8', name: 'Dumbbell Romanian deadlift', shortName: 'DB RDL', category: 'Legs', subMuscle: 'Hamstrings', equipment: 'Dumbbell', defaultSetsReps: '4 × 10' },
  { id: 'cat-lg-9', name: 'Standing calf raise', shortName: 'Calf raise', category: 'Legs', subMuscle: 'Calves', equipment: 'Machine', defaultSetsReps: '4 × 15' },
  { id: 'cat-lg-12', name: 'Seated calf raise', shortName: 'Seated calf', category: 'Legs', subMuscle: 'Calves', equipment: 'Machine', defaultSetsReps: '4 × 15' },
  { id: 'cat-lg-10', name: 'Walking lunges', shortName: 'Lunges', category: 'Legs', subMuscle: 'Quads', equipment: 'Bodyweight', defaultSetsReps: '3 × 12' },
  { id: 'cat-lg-11', name: 'Bodyweight squats', shortName: 'BW squats', category: 'Legs', subMuscle: 'Quads', equipment: 'Bodyweight', defaultSetsReps: '4 × 15' },

  // Glutes
  { id: 'cat-gl-1', name: 'Hip thrust', shortName: 'Hip thrust', category: 'Glutes', subMuscle: 'Glutes', equipment: 'Barbell', defaultSetsReps: '4 × 10' },
  { id: 'cat-gl-2', name: 'Cable glute kickback', shortName: 'Glute kickback', category: 'Glutes', subMuscle: 'Glutes', equipment: 'Cable', defaultSetsReps: '3 × 15' },
  { id: 'cat-gl-3', name: 'Dumbbell step-ups', shortName: 'Step-ups', category: 'Glutes', subMuscle: 'Glutes · Quads', equipment: 'Dumbbell', defaultSetsReps: '3 × 12' },
  { id: 'cat-gl-4', name: 'Glute bridge', shortName: 'Glute bridge', category: 'Glutes', subMuscle: 'Glutes', equipment: 'Bodyweight', defaultSetsReps: '3 × 15' },

  // Core
  { id: 'cat-cr-1', name: 'Hanging leg raise', shortName: 'Leg raise', category: 'Core', subMuscle: 'Abs', equipment: 'Bodyweight', defaultSetsReps: '3 × 12' },
  { id: 'cat-cr-2', name: 'Cable crunch', shortName: 'Cable crunch', category: 'Core', subMuscle: 'Abs', equipment: 'Cable', defaultSetsReps: '3 × 15' },
  { id: 'cat-cr-3', name: 'Plank hold', shortName: 'Plank', category: 'Core', subMuscle: 'Core', equipment: 'Bodyweight', defaultSetsReps: '3 × 45s' },
  { id: 'cat-cr-4', name: 'Pallof press', shortName: 'Pallof press', category: 'Core', subMuscle: 'Obliques', equipment: 'Cable', defaultSetsReps: '3 × 12' },
  { id: 'cat-cr-5', name: 'Weighted Russian twist', shortName: 'Russian twist', category: 'Core', subMuscle: 'Obliques', equipment: 'Dumbbell', defaultSetsReps: '3 × 20' },
  { id: 'cat-cr-6', name: 'Mountain climbers', shortName: 'Climbers', category: 'Core', subMuscle: 'Core', equipment: 'Bodyweight', defaultSetsReps: '3 × 30s' },
];

export const SUGGESTED_EXERCISES_BY_SPLIT: Record<
  SplitPillOption,
  Array<{ name: string; muscle: string; setsReps: string }>
> = {
  Push: [
    { name: 'Barbell bench press', muscle: 'Chest', setsReps: '4 × 8' },
    { name: 'Incline dumbbell press', muscle: 'Upper chest', setsReps: '3 × 10' },
    { name: 'Overhead press', muscle: 'Shoulders', setsReps: '3 × 10' },
    { name: 'Cable lateral raise', muscle: 'Side delts', setsReps: '3 × 14' },
    { name: 'Triceps pushdown', muscle: 'Triceps', setsReps: '3 × 12' },
  ],
  Pull: [
    { name: 'Weighted pull-ups', muscle: 'Back', setsReps: '4 × 8' },
    { name: 'Barbell bent-over row', muscle: 'Mid back', setsReps: '4 × 8' },
    { name: 'Seated cable row', muscle: 'Mid back', setsReps: '3 × 12' },
    { name: 'Face pulls', muscle: 'Rear delts', setsReps: '3 × 15' },
    { name: 'Incline dumbbell curl', muscle: 'Biceps', setsReps: '3 × 12' },
  ],
  Legs: [
    { name: 'Back squat', muscle: 'Quads · Glutes', setsReps: '4 × 8' },
    { name: 'Romanian deadlift', muscle: 'Hamstrings', setsReps: '3 × 10' },
    { name: 'Leg press', muscle: 'Quads', setsReps: '3 × 12' },
    { name: 'Seated leg curl', muscle: 'Hamstrings', setsReps: '3 × 12' },
    { name: 'Standing calf raise', muscle: 'Calves', setsReps: '4 × 15' },
  ],
  Upper: [
    { name: 'Barbell bench press', muscle: 'Chest', setsReps: '4 × 8' },
    { name: 'Chest-supported machine row', muscle: 'Mid back', setsReps: '3 × 12' },
    { name: 'Seated dumbbell shoulder press', muscle: 'Front delts', setsReps: '3 × 10' },
    { name: 'Lat pulldown', muscle: 'Lats', setsReps: '3 × 10' },
    { name: 'Hammer curl', muscle: 'Biceps', setsReps: '3 × 12' },
  ],
  Lower: [
    { name: 'Back squat', muscle: 'Quads · Glutes', setsReps: '4 × 8' },
    { name: 'Deadlift', muscle: 'Posterior chain', setsReps: '3 × 5' },
    { name: 'Hip thrust', muscle: 'Glutes', setsReps: '4 × 10' },
    { name: 'Walking lunges', muscle: 'Quads', setsReps: '3 × 12' },
    { name: 'Cable crunch', muscle: 'Abs', setsReps: '3 × 15' },
  ],
  'Full body': [
    { name: 'Back squat', muscle: 'Quads · Glutes', setsReps: '4 × 8' },
    { name: 'Flat dumbbell press', muscle: 'Chest', setsReps: '3 × 10' },
    { name: 'Lat pulldown', muscle: 'Lats', setsReps: '3 × 10' },
    { name: 'Romanian deadlift', muscle: 'Hamstrings', setsReps: '3 × 10' },
    { name: 'Plank hold', muscle: 'Core', setsReps: '3 × 45s' },
  ],
  Chest: [
    { name: 'Barbell bench press', muscle: 'Chest', setsReps: '4 × 8' },
    { name: 'Incline dumbbell press', muscle: 'Upper chest', setsReps: '4 × 10' },
    { name: 'High cable fly', muscle: 'Lower chest', setsReps: '3 × 12' },
    { name: 'Low cable fly', muscle: 'Upper chest', setsReps: '3 × 12' },
    { name: 'Chest dips', muscle: 'Lower chest', setsReps: '3 × 12' },
  ],
  Back: [
    { name: 'Weighted pull-ups', muscle: 'Back', setsReps: '4 × 8' },
    { name: 'Barbell bent-over row', muscle: 'Mid back', setsReps: '4 × 8' },
    { name: 'Lat pulldown', muscle: 'Lats', setsReps: '3 × 10' },
    { name: 'Seated cable row', muscle: 'Mid back', setsReps: '3 × 12' },
  ],
  Shoulders: [
    { name: 'Overhead press', muscle: 'Shoulders', setsReps: '4 × 8' },
    { name: 'Lateral raise', muscle: 'Side delts', setsReps: '4 × 15' },
    { name: 'Face pulls', muscle: 'Rear delts', setsReps: '3 × 15' },
    { name: 'Dumbbell shrugs', muscle: 'Traps', setsReps: '3 × 15' },
  ],
  Arms: [
    { name: 'Barbell bicep curl', muscle: 'Biceps', setsReps: '4 × 10' },
    { name: 'Incline dumbbell curl', muscle: 'Biceps', setsReps: '3 × 12' },
    { name: 'Skullcrushers', muscle: 'Triceps', setsReps: '4 × 10' },
    { name: 'Triceps pushdown', muscle: 'Triceps', setsReps: '3 × 12' },
  ],
  Custom: [
    { name: 'Barbell bench press', muscle: 'Chest', setsReps: '4 × 8' },
    { name: 'Lat pulldown', muscle: 'Lats', setsReps: '3 × 10' },
    { name: 'Back squat', muscle: 'Quads · Glutes', setsReps: '4 × 8' },
    { name: 'Lateral raise', muscle: 'Side delts', setsReps: '3 × 12' },
    { name: 'Plank hold', muscle: 'Core', setsReps: '3 × 45s' },
  ],
};

export function resolveSplitPill(focus: string): SplitPillOption {
  const lower = focus.toLowerCase();
  if (lower.includes('push')) return 'Push';
  if (lower.includes('pull')) return 'Pull';
  if (lower.includes('leg')) return 'Legs';
  if (lower.includes('upper')) return 'Upper';
  if (lower.includes('lower')) return 'Lower';
  if (lower.includes('full')) return 'Full body';
  if (lower.includes('chest')) return 'Chest';
  if (lower.includes('back')) return 'Back';
  if (lower.includes('shoulder') || lower.includes('delt')) return 'Shoulders';
  if (lower.includes('arm') || lower.includes('bicep') || lower.includes('tricep')) return 'Arms';
  return 'Custom';
}

export function createExercisesForSplit(
  split: Exclude<SplitPillOption, 'Custom'>,
  seedTag = 'split'
): WorkoutPlanExercise[] {
  return SUGGESTED_EXERCISES_BY_SPLIT[split].map((item, idx) => ({
    id: `split-${seedTag}-${idx}-${Date.now()}`,
    name: item.name,
    muscleGroup: item.muscle,
    setsReps: item.setsReps,
  }));
}

export function getPrimaryMuscleCategory(
  name: string,
  fallbackMuscleGroup?: string
): MuscleCategory {
  const norm = name.trim().toLowerCase();
  const catMatch = EXERCISE_CATALOG.find(
    (c) => c.name.trim().toLowerCase() === norm
  );
  if (catMatch) return catMatch.category;

  const raw = (fallbackMuscleGroup ?? '').toLowerCase();
  if (raw.includes('chest') || raw.includes('pec')) return 'Chest';
  if (raw.includes('back') || raw.includes('lat')) return 'Back';
  if (raw.includes('shoulder') || raw.includes('delt')) return 'Shoulders';
  if (raw.includes('bicep') || raw.includes('brach')) return 'Biceps';
  if (raw.includes('tricep')) return 'Triceps';
  if (raw.includes('glute')) return 'Glutes';
  if (
    raw.includes('leg') ||
    raw.includes('quad') ||
    raw.includes('ham') ||
    raw.includes('calf') ||
    raw.includes('calves') ||
    raw.includes('posterior')
  ) {
    return 'Legs';
  }
  if (raw.includes('core') || raw.includes('ab') || raw.includes('oblique')) {
    return 'Core';
  }
  if (raw.includes('arm')) return 'Biceps';
  return 'Chest';
}

export function summarizeMuscleGroups(
  exercises: Array<{ name: string; muscleGroup?: string; muscle?: string }>
): Array<{ muscle: MuscleCategory; count: number }> {
  const counts = new Map<MuscleCategory, number>();
  for (const ex of exercises) {
    const primary = getPrimaryMuscleCategory(
      ex.name,
      ex.muscleGroup ?? ex.muscle
    );
    counts.set(primary, (counts.get(primary) ?? 0) + 1);
  }
  return Array.from(counts.entries()).map(([muscle, count]) => ({
    muscle,
    count,
  }));
}

export function formatMuscleBreakdown(
  exercises: Array<{ name: string; muscleGroup?: string; muscle?: string }>
): string {
  const groups = summarizeMuscleGroups(exercises);
  if (groups.length === 0) return 'No exercises yet';
  return groups.map((g) => `${g.count} ${g.muscle}`).join(' · ');
}

export function parseSetsCount(setsReps: string): number {
  const match = setsReps.match(/(\d+)/);
  const parsed = match ? Number(match[1]) : 3;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 3;
}

export function groupExercisesByMuscle(
  exercises: WorkoutPlanExercise[]
): Array<{ muscle: MuscleCategory; exercises: WorkoutPlanExercise[] }> {
  const grouped = new Map<MuscleCategory, WorkoutPlanExercise[]>();
  for (const ex of exercises) {
    const primary = getPrimaryMuscleCategory(ex.name, ex.muscleGroup);
    const list = grouped.get(primary);
    if (list) list.push(ex);
    else grouped.set(primary, [ex]);
  }
  return Array.from(grouped.entries()).map(([muscle, list]) => ({
    muscle,
    exercises: list,
  }));
}
