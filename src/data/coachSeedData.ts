import week1Photo from '../assets/images/client_progress_week1_1797754611245.jpg';
import week4Photo from '../assets/images/client_progress_week4_1797754609387.jpg';
import { addDays, toISODate } from '../context/CalothrixContext';
import { RECIPE_IMAGES } from '../utils/recipeMedia';
import type {
  CalothrixGoals,
  CompletedWorkoutSummary,
  MealEntry,
  TrackedExercise,
  WaterDay,
  WeightEntry,
  WorkoutExerciseLog,
  WorkoutPlan,
  WorkoutPlanDay,
} from '../types/calothrix';
import type {
  CoachClient,
  CoachClientDayLog,
  CoachClientRequest,
  CoachPlanTemplate,
  CoachRecipeItem,
} from '../types/coach';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAY_3 = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function formatShortDate(d: Date): string {
  return `${MONTHS_SHORT[d.getMonth()]} ${d.getDate()}`;
}

export function createScheduleFromPreset(
  preset: Array<{
    dayIndex: number;
    isRest: boolean;
    focus: string;
    durationMin: number;
    exercises: Array<{ name: string; muscleGroup: string; setsReps: string }>;
  }>,
  idPrefix: string
): WorkoutPlanDay[] {
  return Array.from({ length: 7 }, (_, dayIndex) => {
    const match = preset.find((p) => p.dayIndex === dayIndex);
    return {
      dayIndex,
      dayShort: WEEKDAY_3[dayIndex],
      dayName: WEEKDAY_FULL[dayIndex],
      isRest: match ? match.isRest : true,
      focus: match ? match.focus : 'Rest & Recovery',
      durationMin: match ? match.durationMin : 0,
      exercises: match
        ? match.exercises.map((ex, idx) => ({
            id: `${idPrefix}-d${dayIndex}-e${idx}`,
            name: ex.name,
            muscleGroup: ex.muscleGroup,
            setsReps: ex.setsReps,
          }))
        : [],
    };
  });
}

export function createInitialCoachRecipes(): CoachRecipeItem[] {
  return [
    {
      id: 'cr-1',
      name: 'Herb Chicken Rice Bowl',
      category: 'lunch',
      prepMinutes: 20,
      serving: '1 bowl · 380 g',
      ingredientsSummary: '175g grilled herb chicken breast, 160g jasmine rice, cucumber & greens',
      prepSteps: [
        'Season chicken breast with rosemary, lemon zest, garlic powder, salt, and pepper, then grill 5–6 min per side until cooked through.',
        'Steam jasmine rice until fluffy and spoon into a stoneware bowl.',
        'Slice chicken breast over rice and arrange crisp cucumber ribbons and baby greens on the side.',
      ],
      coachNote: 'High-protein post-workout lunch staple for fat loss & lean recomp',
      imageUrl: RECIPE_IMAGES.chickenBowl,
      kcal: 520,
      protein: 46,
      carbs: 54,
      fat: 12,
      fibre: 6,
      assignedClientIds: ['c-darshan', 'c-jordan'],
      accentTone: 'lime',
    },
    {
      id: 'cr-2',
      name: 'Greek Yogurt Berry Bowl',
      category: 'breakfast',
      prepMinutes: 5,
      serving: '1 bowl · 240 g',
      ingredientsSummary: '200g 0% Greek yogurt, mixed berries, 10g chia seeds & honey',
      prepSteps: [
        'Spoon chilled 0% Greek yogurt into a wide ceramic bowl.',
        'Top with fresh blueberries, raspberries, and chia seeds, then finish with a light drizzle of honey.',
      ],
      coachNote: '5-minute high-protein morning base for busy clients',
      imageUrl: RECIPE_IMAGES.yogurtBerry,
      kcal: 340,
      protein: 32,
      carbs: 36,
      fat: 7,
      fibre: 8,
      assignedClientIds: ['c-darshan', 'c-maya', 'c-priya'],
      accentTone: 'sky',
    },
    {
      id: 'cr-3',
      name: 'Grilled Salmon & Greens',
      category: 'dinner',
      prepMinutes: 18,
      serving: '1 plate · 340 g',
      ingredientsSummary: '180g Atlantic salmon fillet, charred broccolini, lemon & olive oil',
      prepSteps: [
        'Pat salmon dry, season skin with sea salt, and sear skin-side down for 4 min until crisp, then flip for 2–3 min.',
        'Char trimmed broccolini in the same pan with a brush of olive oil and garlic.',
        'Plate salmon beside broccolini with fresh lemon wedges and herbs.',
      ],
      coachNote: 'Omega-3 rich low-carb dinner for rest days and late shifts',
      imageUrl: RECIPE_IMAGES.salmonGreens,
      kcal: 490,
      protein: 40,
      carbs: 14,
      fat: 28,
      fibre: 6,
      assignedClientIds: ['c-maya', 'c-priya'],
      accentTone: 'coral',
    },
    {
      id: 'cr-4',
      name: 'Avocado & Egg Sourdough',
      category: 'breakfast',
      prepMinutes: 10,
      serving: '1 serving · 250 g',
      ingredientsSummary: '2 sourdough slices, 2 poached eggs, 1/2 smashed avocado & chili flakes',
      prepSteps: [
        'Toast sourdough slices until golden and crisp.',
        'Mash ripe avocado with lemon juice and a pinch of flaky salt and spread evenly over toast.',
        'Top each slice with a gently poached egg, cracked pepper, and red chili flakes.',
      ],
      coachNote: 'Balanced healthy fats & sustained morning energy',
      imageUrl: RECIPE_IMAGES.avocadoEgg,
      kcal: 390,
      protein: 22,
      carbs: 30,
      fat: 19,
      fibre: 7,
      assignedClientIds: ['c-maya', 'c-priya'],
      accentTone: 'green',
    },
    {
      id: 'cr-5',
      name: 'Lean Beef Protein Tacos',
      category: 'dinner',
      prepMinutes: 15,
      serving: '3 tacos',
      ingredientsSummary: '160g 95% lean beef mince, 3 corn tortillas, salsa & shredded lettuce',
      prepSteps: [
        'Brown lean beef mince with cumin, smoked paprika, garlic, and salt until deeply savory.',
        'Warm corn tortillas on a dry skillet until pliable with lightly charred edges.',
        'Fill with seasoned beef, shredded crisp lettuce, fresh tomato salsa, and a squeeze of lime.',
      ],
      coachNote: 'High-satiety Friday dinner swap that hits protein easily',
      imageUrl: RECIPE_IMAGES.beefTacos,
      kcal: 470,
      protein: 42,
      carbs: 38,
      fat: 15,
      fibre: 6,
      assignedClientIds: ['c-jordan', 'c-darshan'],
      accentTone: 'coral',
    },
    {
      id: 'cr-6',
      name: 'Protein Banana Oat Loaf',
      category: 'snack',
      prepMinutes: 25,
      serving: '2 slices',
      ingredientsSummary: 'Oat flour, 1 ripe banana, vanilla whey isolate & cinnamon',
      prepSteps: [
        'Mash ripe banana and whisk with oat flour, vanilla whey isolate, cinnamon, baking powder, and milk.',
        'Bake in a parchment-lined loaf tin at 180°C for 22–25 min until golden on top, then slice to portion.',
      ],
      coachNote: 'Easy pre-lift or mid-afternoon meal prep snack',
      imageUrl: RECIPE_IMAGES.bananaOat,
      kcal: 260,
      protein: 18,
      carbs: 32,
      fat: 6,
      fibre: 5,
      assignedClientIds: ['c-jordan'],
      accentTone: 'lime',
    },
    {
      id: 'cr-7',
      name: 'Peri-Peri Chicken & Sweet Potato',
      category: 'lunch',
      prepMinutes: 22,
      serving: '1 meal',
      ingredientsSummary: '170g grilled peri-peri chicken, 160g baked sweet potato & greens',
      prepSteps: [
        'Coat chicken breast in peri-peri spice and grill 5–6 min per side.',
        'Roast cubed sweet potato until caramelized and serve alongside steamed greens.',
      ],
      coachNote: 'High-glycogen recovery meal timed around heavy training',
      imageUrl: RECIPE_IMAGES.chickenBowl,
      kcal: 540,
      protein: 48,
      carbs: 56,
      fat: 12,
      fibre: 7,
      assignedClientIds: ['c-darshan'],
      accentTone: 'lime',
    },
    {
      id: 'cr-8',
      name: 'Turkey & Avocado Rice Cakes',
      category: 'snack',
      prepMinutes: 5,
      serving: '1 serving',
      ingredientsSummary: '3 lightly salted rice cakes, 100g smoked turkey & 1/4 avocado',
      prepSteps: [
        'Spread sliced or mashed avocado lightly across crispy rice cakes.',
        'Layer folded smoked turkey breast on top and finish with black pepper.',
      ],
      coachNote: 'Easy digestion 45 minutes pre-workout',
      imageUrl: RECIPE_IMAGES.avocadoEgg,
      kcal: 265,
      protein: 24,
      carbs: 22,
      fat: 8,
      fibre: 4,
      assignedClientIds: ['c-priya'],
      accentTone: 'sky',
    },
  ];
}

export function createInitialPlans(todayDate: Date): CoachPlanTemplate[] {
  const createdAtISO = toISODate(todayDate);

  return [
    {
      id: 'p-cut',
      name: 'Lean Cut Protocol',
      category: 'Fat Loss',
      split: '4x Push / Pull / Legs + Upper',
      equipment: 'Full gym',
      daysPerWeek: 4,
      kcal: 1850,
      protein: 165,
      carbs: 185,
      fat: 55,
      fibre: 30,
      waterGoalMl: 2800,
      dietaryNotes:
        'Anchor every main meal with 35–45g lean protein, keep carbs timed around training, and maintain high-volume fibrous greens at dinner.',
      assignedClientIds: ['c-darshan'],
      createdAtISO,
      prescribedMeals: [
        {
          id: 'pm-cut-1',
          slot: 'breakfast',
          title: 'Egg White & Oats Protein Bowl',
          itemsSummary: '4 egg whites + 1 whole egg, 45g rolled oats, berries',
          kcal: 390,
          protein: 34,
          carbs: 42,
          fat: 9,
          fibre: 7,
          coachTip: 'Keep cinnamon & berries for sweetness without extra syrup.',
        },
        {
          id: 'pm-cut-1b',
          slot: 'breakfast',
          title: 'Greek Yogurt & Chia Crunch',
          itemsSummary: '220g 0% Greek yogurt, berries, 12g chia seeds',
          kcal: 330,
          protein: 31,
          carbs: 28,
          fat: 8,
          fibre: 8,
        },
        {
          id: 'pm-cut-1c',
          slot: 'breakfast',
          title: 'Paneer Bhurji & Multigrain Toast',
          itemsSummary: '130g low-fat paneer scramble, 2 multigrain toast',
          kcal: 420,
          protein: 29,
          carbs: 36,
          fat: 15,
          fibre: 6,
        },
        {
          id: 'pm-cut-2',
          slot: 'lunch',
          title: 'Peri-Peri Chicken & Sweet Potato',
          itemsSummary: '170g grilled chicken breast, 160g baked sweet potato, greens',
          kcal: 540,
          protein: 48,
          carbs: 56,
          fat: 12,
          fibre: 7,
          coachTip: 'Ideal post-workout glycogen recovery meal.',
        },
        {
          id: 'pm-cut-2b',
          slot: 'lunch',
          title: 'Mediterranean Chicken Quinoa Bowl',
          itemsSummary: '160g grilled chicken, 140g quinoa, cucumber & feta',
          kcal: 560,
          protein: 46,
          carbs: 54,
          fat: 15,
          fibre: 8,
        },
        {
          id: 'pm-cut-3',
          slot: 'snack',
          title: 'Greek Yogurt & Chia Crunch',
          itemsSummary: '200g 0% Greek yogurt, 10g chia seeds, sliced apple',
          kcal: 290,
          protein: 28,
          carbs: 28,
          fat: 6,
          fibre: 8,
        },
        {
          id: 'pm-cut-4',
          slot: 'dinner',
          title: 'Herb Paneer & Quinoa Stir-Fry',
          itemsSummary: '150g low-fat paneer/tofu, 110g cooked quinoa, broccoli & peppers',
          kcal: 610,
          protein: 52,
          carbs: 58,
          fat: 18,
          fibre: 9,
        },
      ],
      weeklySchedule: createScheduleFromPreset(
        [
          { dayIndex: 0, isRest: true, focus: 'Rest & 9k Steps', durationMin: 0, exercises: [] },
          {
            dayIndex: 1,
            isRest: false,
            focus: 'Push (Chest & Shoulders)',
            durationMin: 48,
            exercises: [
              { name: 'Barbell bench press', muscleGroup: 'Chest', setsReps: '4 × 8' },
              { name: 'Incline dumbbell press', muscleGroup: 'Upper chest', setsReps: '3 × 10' },
              { name: 'Cable lateral raise', muscleGroup: 'Side delts', setsReps: '3 × 14' },
              { name: 'Triceps pushdown', muscleGroup: 'Triceps', setsReps: '3 × 12' },
            ],
          },
          {
            dayIndex: 2,
            isRest: false,
            focus: 'Pull (Back & Biceps)',
            durationMin: 45,
            exercises: [
              { name: 'Lat pulldown', muscleGroup: 'Lats', setsReps: '4 × 10' },
              { name: 'Seated cable row', muscleGroup: 'Mid back', setsReps: '3 × 12' },
              { name: 'Face pulls', muscleGroup: 'Rear delts', setsReps: '3 × 15' },
              { name: 'Incline dumbbell curl', muscleGroup: 'Biceps', setsReps: '3 × 12' },
            ],
          },
          { dayIndex: 3, isRest: true, focus: 'Active Recovery Walk', durationMin: 0, exercises: [] },
          {
            dayIndex: 4,
            isRest: false,
            focus: 'Legs & Core',
            durationMin: 50,
            exercises: [
              { name: 'Back squat', muscleGroup: 'Quads · Glutes', setsReps: '4 × 8' },
              { name: 'Romanian deadlift', muscleGroup: 'Hamstrings', setsReps: '3 × 10' },
              { name: 'Seated leg curl', muscleGroup: 'Hamstrings', setsReps: '3 × 12' },
              { name: 'Hanging leg raise', muscleGroup: 'Abs', setsReps: '3 × 12' },
            ],
          },
          {
            dayIndex: 5,
            isRest: false,
            focus: 'Upper Pump & Conditioning',
            durationMin: 42,
            exercises: [
              { name: 'Overhead press', muscleGroup: 'Shoulders', setsReps: '3 × 10' },
              { name: 'Chest-supported dumbbell row', muscleGroup: 'Mid back', setsReps: '3 × 12' },
              { name: 'High cable fly', muscleGroup: 'Chest', setsReps: '3 × 12' },
              { name: 'Hammer curl', muscleGroup: 'Brachialis', setsReps: '3 × 12' },
            ],
          },
          { dayIndex: 6, isRest: true, focus: 'Rest & Mobility', durationMin: 0, exercises: [] },
        ],
        'cut'
      ),
    },
    {
      id: 'p-bulk',
      name: 'Muscle Gain Bulk',
      category: 'Muscle Gain',
      split: '5x Upper / Lower Split',
      equipment: 'Full gym',
      daysPerWeek: 5,
      kcal: 2850,
      protein: 205,
      carbs: 340,
      fat: 75,
      fibre: 36,
      waterGoalMl: 3400,
      dietaryNotes:
        'Clean 300 kcal surplus. Prioritize easy-digesting rice/oats around heavy compound lifts and hit 35g+ protein across 5 feedings.',
      assignedClientIds: ['c-jordan'],
      createdAtISO,
      prescribedMeals: [
        {
          id: 'pm-bulk-1',
          slot: 'breakfast',
          title: 'Loaded Whey Oats & Banana',
          itemsSummary: '85g oats, 1.5 scoops whey, 1 banana, 20g peanut butter',
          kcal: 690,
          protein: 46,
          carbs: 84,
          fat: 18,
          fibre: 10,
        },
        {
          id: 'pm-bulk-2',
          slot: 'lunch',
          title: 'Double Chicken Jasmine Rice Bowl',
          itemsSummary: '220g chicken thigh/breast mix, 240g jasmine rice, avocado',
          kcal: 820,
          protein: 62,
          carbs: 92,
          fat: 21,
          fibre: 8,
        },
        {
          id: 'pm-bulk-3',
          slot: 'snack',
          title: 'Bagel, Turkey & Honey Pre-Lift',
          itemsSummary: '1 whole bagel, 110g sliced turkey, 15g honey',
          kcal: 510,
          protein: 36,
          carbs: 74,
          fat: 7,
          fibre: 5,
          coachTip: 'Eat 60 min before heavy Lower or Upper sessions.',
        },
        {
          id: 'pm-bulk-4',
          slot: 'dinner',
          title: 'Salmon, Roasted Potatoes & Asparagus',
          itemsSummary: '200g salmon fillet, 280g roasted potatoes, olive oil',
          kcal: 810,
          protein: 56,
          carbs: 78,
          fat: 28,
          fibre: 9,
        },
      ],
      weeklySchedule: createScheduleFromPreset(
        [
          { dayIndex: 0, isRest: true, focus: 'Rest & Recovery', durationMin: 0, exercises: [] },
          {
            dayIndex: 1,
            isRest: false,
            focus: 'Upper Strength',
            durationMin: 58,
            exercises: [
              { name: 'Incline barbell bench press', muscleGroup: 'Upper chest', setsReps: '4 × 8' },
              { name: 'Barbell bent-over row', muscleGroup: 'Mid back', setsReps: '4 × 8' },
              { name: 'Overhead press', muscleGroup: 'Shoulders', setsReps: '3 × 10' },
              { name: 'Barbell bicep curl', muscleGroup: 'Biceps', setsReps: '3 × 10' },
            ],
          },
          {
            dayIndex: 2,
            isRest: false,
            focus: 'Lower Strength',
            durationMin: 55,
            exercises: [
              { name: 'Back squat', muscleGroup: 'Quads · Glutes', setsReps: '4 × 8' },
              { name: 'Romanian deadlift', muscleGroup: 'Hamstrings', setsReps: '3 × 10' },
              { name: 'Leg press', muscleGroup: 'Quads', setsReps: '3 × 12' },
              { name: 'Standing calf raise', muscleGroup: 'Calves', setsReps: '4 × 15' },
            ],
          },
          { dayIndex: 3, isRest: true, focus: 'Rest & Foam Roll', durationMin: 0, exercises: [] },
          {
            dayIndex: 4,
            isRest: false,
            focus: 'Push Muscle Gain',
            durationMin: 52,
            exercises: [
              { name: 'Flat dumbbell press', muscleGroup: 'Chest', setsReps: '4 × 10' },
              { name: 'Seated dumbbell shoulder press', muscleGroup: 'Front delts', setsReps: '3 × 10' },
              { name: 'High cable fly', muscleGroup: 'Chest', setsReps: '3 × 12' },
              { name: 'Overhead rope extension', muscleGroup: 'Long head', setsReps: '3 × 12' },
            ],
          },
          {
            dayIndex: 5,
            isRest: false,
            focus: 'Pull Muscle Gain',
            durationMin: 50,
            exercises: [
              { name: 'Weighted pull-ups', muscleGroup: 'Back', setsReps: '4 × 8' },
              { name: 'Single-arm dumbbell row', muscleGroup: 'Lats', setsReps: '3 × 10' },
              { name: 'Face pulls', muscleGroup: 'Rear delts', setsReps: '3 × 15' },
              { name: 'Preacher curl machine', muscleGroup: 'Biceps', setsReps: '3 × 12' },
            ],
          },
          {
            dayIndex: 6,
            isRest: false,
            focus: 'Lower Muscle Gain & Glutes',
            durationMin: 52,
            exercises: [
              { name: 'Hip thrust', muscleGroup: 'Glutes', setsReps: '4 × 10' },
              { name: 'Bulgarian split squat', muscleGroup: 'Quads · Glutes', setsReps: '3 × 10' },
              { name: 'Seated leg curl', muscleGroup: 'Hamstrings', setsReps: '3 × 12' },
              { name: 'Cable crunch', muscleGroup: 'Abs', setsReps: '3 × 15' },
            ],
          },
        ],
        'bulk'
      ),
    },
    {
      id: 'p-maint',
      name: 'Balanced Maintenance',
      category: 'Lifestyle & Recomp',
      split: '3x Full Body',
      equipment: 'Full gym',
      daysPerWeek: 3,
      kcal: 2100,
      protein: 150,
      carbs: 230,
      fat: 65,
      fibre: 30,
      waterGoalMl: 2500,
      dietaryNotes:
        'Flexible 80/20 eating window suited for shift schedules. Prioritize protein at lunch and a high-satiety whole-food dinner.',
      assignedClientIds: ['c-maya'],
      createdAtISO,
      prescribedMeals: [
        {
          id: 'pm-maint-1',
          slot: 'breakfast',
          title: 'Avocado Toast & Eggs',
          itemsSummary: '2 sourdough slices, 2 poached eggs, 1/2 avocado',
          kcal: 450,
          protein: 22,
          carbs: 38,
          fat: 22,
          fibre: 7,
        },
        {
          id: 'pm-maint-2',
          slot: 'lunch',
          title: 'Mediterranean Chicken & Quinoa Salad',
          itemsSummary: '150g chicken, 140g quinoa, feta, cucumber & olive oil',
          kcal: 620,
          protein: 46,
          carbs: 58,
          fat: 20,
          fibre: 9,
        },
        {
          id: 'pm-maint-3',
          slot: 'snack',
          title: 'Edamame & Whey Shake',
          itemsSummary: '1 scoop whey isolate, 120g steamed edamame',
          kcal: 310,
          protein: 36,
          carbs: 18,
          fat: 8,
          fibre: 6,
        },
        {
          id: 'pm-maint-4',
          slot: 'dinner',
          title: 'Miso Glazed Salmon & Greens',
          itemsSummary: '165g salmon, 180g jasmine rice, charred broccolini',
          kcal: 690,
          protein: 44,
          carbs: 86,
          fat: 18,
          fibre: 7,
          coachTip: 'Quick 15-minute air-fryer dinner option for late shifts.',
        },
      ],
      weeklySchedule: createScheduleFromPreset(
        [
          { dayIndex: 0, isRest: true, focus: 'Rest & Recovery', durationMin: 0, exercises: [] },
          {
            dayIndex: 1,
            isRest: false,
            focus: 'Full Body A',
            durationMin: 42,
            exercises: [
              { name: 'Dumbbell goblet squat', muscleGroup: 'Quads', setsReps: '4 × 10' },
              { name: 'Flat dumbbell press', muscleGroup: 'Chest', setsReps: '3 × 10' },
              { name: 'Lat pulldown', muscleGroup: 'Lats', setsReps: '3 × 12' },
              { name: 'Plank hold', muscleGroup: 'Core', setsReps: '3 × 45s' },
            ],
          },
          { dayIndex: 2, isRest: true, focus: 'Light Steps (8,000+)', durationMin: 0, exercises: [] },
          {
            dayIndex: 3,
            isRest: false,
            focus: 'Full Body B',
            durationMin: 42,
            exercises: [
              { name: 'Dumbbell Romanian deadlift', muscleGroup: 'Hamstrings', setsReps: '4 × 10' },
              { name: 'Seated dumbbell shoulder press', muscleGroup: 'Front delts', setsReps: '3 × 10' },
              { name: 'Seated cable row', muscleGroup: 'Mid back', setsReps: '3 × 12' },
              { name: 'Hammer curl', muscleGroup: 'Brachialis', setsReps: '3 × 12' },
            ],
          },
          { dayIndex: 4, isRest: true, focus: 'Rest & Recovery', durationMin: 0, exercises: [] },
          {
            dayIndex: 5,
            isRest: false,
            focus: 'Full Body C',
            durationMin: 40,
            exercises: [
              { name: 'Hip thrust', muscleGroup: 'Glutes', setsReps: '3 × 12' },
              { name: 'Incline dumbbell press', muscleGroup: 'Upper chest', setsReps: '3 × 10' },
              { name: 'Single-arm dumbbell row', muscleGroup: 'Lats', setsReps: '3 × 10' },
              { name: 'Pallof press', muscleGroup: 'Obliques', setsReps: '3 × 12' },
            ],
          },
          { dayIndex: 6, isRest: true, focus: 'Rest & Mobility', durationMin: 0, exercises: [] },
        ],
        'maint'
      ),
    },
    {
      id: 'p-athletic',
      name: 'Athletic Conditioning',
      category: 'Performance',
      split: '4x Hybrid Strength & Engine',
      equipment: 'Full gym',
      daysPerWeek: 4,
      kcal: 2250,
      protein: 165,
      carbs: 245,
      fat: 65,
      fibre: 32,
      waterGoalMl: 3000,
      dietaryNotes:
        'Carb-supported energy around hybrid conditioning days with balanced electrolyte hydration.',
      assignedClientIds: ['c-priya'],
      createdAtISO,
      prescribedMeals: [
        {
          id: 'pm-ath-1',
          slot: 'breakfast',
          title: 'Overnight Protein Oats & Almond Butter',
          itemsSummary: '60g oats, 1 scoop whey, chia seeds, almond butter',
          kcal: 490,
          protein: 34,
          carbs: 54,
          fat: 14,
          fibre: 9,
        },
        {
          id: 'pm-ath-2',
          slot: 'lunch',
          title: 'Grilled Fish Burrito Bowl',
          itemsSummary: '180g white fish, black beans, brown rice, salsa',
          kcal: 640,
          protein: 48,
          carbs: 72,
          fat: 15,
          fibre: 11,
        },
        {
          id: 'pm-ath-3',
          slot: 'snack',
          title: 'Greek Yogurt, Berries & Granola',
          itemsSummary: '180g Greek yogurt, mixed berries, 25g granola',
          kcal: 330,
          protein: 24,
          carbs: 38,
          fat: 8,
          fibre: 5,
        },
        {
          id: 'pm-ath-4',
          slot: 'dinner',
          title: 'Tandoori Chicken & Basmati Rice',
          itemsSummary: '180g chicken skewers, 160g basmati rice, mint yogurt & slaw',
          kcal: 740,
          protein: 56,
          carbs: 78,
          fat: 20,
          fibre: 7,
        },
      ],
      weeklySchedule: createScheduleFromPreset(
        [
          { dayIndex: 0, isRest: true, focus: 'Active Recovery', durationMin: 0, exercises: [] },
          {
            dayIndex: 1,
            isRest: false,
            focus: 'Lower Power & Core',
            durationMin: 46,
            exercises: [
              { name: 'Back squat', muscleGroup: 'Quads · Glutes', setsReps: '4 × 6' },
              { name: 'Bulgarian split squat', muscleGroup: 'Quads · Glutes', setsReps: '3 × 10' },
              { name: 'Hanging leg raise', muscleGroup: 'Abs', setsReps: '3 × 12' },
            ],
          },
          {
            dayIndex: 2,
            isRest: false,
            focus: 'Upper Push & Pull',
            durationMin: 44,
            exercises: [
              { name: 'Overhead press', muscleGroup: 'Shoulders', setsReps: '4 × 8' },
              { name: 'Weighted pull-ups', muscleGroup: 'Back', setsReps: '4 × 8' },
              { name: 'Face pulls', muscleGroup: 'Rear delts', setsReps: '3 × 15' },
            ],
          },
          { dayIndex: 3, isRest: true, focus: 'Zone 2 Run / Mobility', durationMin: 0, exercises: [] },
          {
            dayIndex: 4,
            isRest: false,
            focus: 'Posterior Chain & Engine',
            durationMin: 48,
            exercises: [
              { name: 'Deadlift', muscleGroup: 'Posterior chain', setsReps: '3 × 5' },
              { name: 'Hip thrust', muscleGroup: 'Glutes', setsReps: '3 × 10' },
              { name: 'Mountain climbers', muscleGroup: 'Core', setsReps: '3 × 30s' },
            ],
          },
          {
            dayIndex: 5,
            isRest: false,
            focus: 'Upper Conditioning',
            durationMin: 40,
            exercises: [
              { name: 'Incline dumbbell press', muscleGroup: 'Upper chest', setsReps: '3 × 10' },
              { name: 'Single-arm dumbbell row', muscleGroup: 'Lats', setsReps: '3 × 12' },
              { name: 'Lateral raise', muscleGroup: 'Side delts', setsReps: '3 × 15' },
            ],
          },
          { dayIndex: 6, isRest: true, focus: 'Rest Day', durationMin: 0, exercises: [] },
        ],
        'ath'
      ),
    },
    // ===================================================================
    // STANDALONE WORKOUT PLANS (Workouts Library)
    // ===================================================================
    {
      id: 'plan-w-ppl',
      name: 'Push / Pull / Legs',
      category: 'Muscle Gain',
      split: '6-Day Push / Pull / Legs',
      equipment: 'Full gym',
      daysPerWeek: 6,
      kcal: 2200,
      protein: 170,
      carbs: 235,
      fat: 65,
      fibre: 30,
      waterGoalMl: 3000,
      dietaryNotes: 'Standalone 6-day muscle gain training split.',
      assignedClientIds: [],
      createdAtISO,
      prescribedMeals: [],
      weeklySchedule: createScheduleFromPreset(
        [
          {
            dayIndex: 1,
            isRest: false,
            focus: 'Push (Chest, Shoulders & Triceps)',
            durationMin: 55,
            exercises: [
              { name: 'Barbell bench press', muscleGroup: 'Chest', setsReps: '4 × 8' },
              { name: 'Incline dumbbell press', muscleGroup: 'Upper chest', setsReps: '3 × 10' },
              { name: 'Overhead press', muscleGroup: 'Shoulders', setsReps: '3 × 10' },
              { name: 'Cable lateral raise', muscleGroup: 'Side delts', setsReps: '4 × 14' },
              { name: 'Triceps pushdown', muscleGroup: 'Triceps', setsReps: '3 × 12' },
            ],
          },
          {
            dayIndex: 2,
            isRest: false,
            focus: 'Pull (Back & Biceps)',
            durationMin: 55,
            exercises: [
              { name: 'Weighted pull-ups', muscleGroup: 'Back', setsReps: '4 × 8' },
              { name: 'Barbell bent-over row', muscleGroup: 'Mid back', setsReps: '4 × 8' },
              { name: 'Seated cable row', muscleGroup: 'Mid back', setsReps: '3 × 12' },
              { name: 'Face pulls', muscleGroup: 'Rear delts', setsReps: '3 × 15' },
              { name: 'Incline dumbbell curl', muscleGroup: 'Biceps', setsReps: '3 × 12' },
            ],
          },
          {
            dayIndex: 3,
            isRest: false,
            focus: 'Legs (Quads, Hamstrings & Calves)',
            durationMin: 55,
            exercises: [
              { name: 'Back squat', muscleGroup: 'Quads · Glutes', setsReps: '4 × 8' },
              { name: 'Romanian deadlift', muscleGroup: 'Hamstrings', setsReps: '3 × 10' },
              { name: 'Leg press', muscleGroup: 'Quads', setsReps: '3 × 12' },
              { name: 'Seated leg curl', muscleGroup: 'Hamstrings', setsReps: '3 × 12' },
              { name: 'Standing calf raise', muscleGroup: 'Calves', setsReps: '4 × 15' },
            ],
          },
          {
            dayIndex: 4,
            isRest: false,
            focus: 'Push Muscle Gain',
            durationMin: 50,
            exercises: [
              { name: 'Flat dumbbell press', muscleGroup: 'Chest', setsReps: '4 × 10' },
              { name: 'High cable fly', muscleGroup: 'Chest', setsReps: '3 × 12' },
              { name: 'Seated dumbbell shoulder press', muscleGroup: 'Front delts', setsReps: '3 × 10' },
              { name: 'Lateral raise', muscleGroup: 'Side delts', setsReps: '3 × 15' },
              { name: 'Overhead rope extension', muscleGroup: 'Long head', setsReps: '3 × 12' },
            ],
          },
          {
            dayIndex: 5,
            isRest: false,
            focus: 'Pull Muscle Gain',
            durationMin: 50,
            exercises: [
              { name: 'Lat pulldown', muscleGroup: 'Lats', setsReps: '4 × 10' },
              { name: 'Single-arm dumbbell row', muscleGroup: 'Lats', setsReps: '3 × 10' },
              { name: 'Chest-supported dumbbell row', muscleGroup: 'Mid back', setsReps: '3 × 12' },
              { name: 'Hammer curl', muscleGroup: 'Brachialis', setsReps: '3 × 12' },
            ],
          },
          {
            dayIndex: 6,
            isRest: false,
            focus: 'Legs & Core',
            durationMin: 50,
            exercises: [
              { name: 'Bulgarian split squat', muscleGroup: 'Quads · Glutes', setsReps: '3 × 10' },
              { name: 'Hip thrust', muscleGroup: 'Glutes', setsReps: '4 × 10' },
              { name: 'Seated calf raise', muscleGroup: 'Calves', setsReps: '4 × 15' },
              { name: 'Hanging leg raise', muscleGroup: 'Abs', setsReps: '3 × 12' },
            ],
          },
          { dayIndex: 0, isRest: true, focus: 'Rest & Recovery', durationMin: 0, exercises: [] },
        ],
        'wppl'
      ),
    },
    {
      id: 'plan-w-ul',
      name: 'Upper / Lower',
      category: 'Strength',
      split: '4-Day Upper / Lower',
      equipment: 'Full gym',
      daysPerWeek: 4,
      kcal: 2200,
      protein: 170,
      carbs: 235,
      fat: 65,
      fibre: 30,
      waterGoalMl: 3000,
      dietaryNotes: 'Standalone 4-day Upper / Lower strength split.',
      assignedClientIds: [],
      createdAtISO,
      prescribedMeals: [],
      weeklySchedule: createScheduleFromPreset(
        [
          {
            dayIndex: 1,
            isRest: false,
            focus: 'Upper Strength',
            durationMin: 50,
            exercises: [
              { name: 'Barbell bench press', muscleGroup: 'Chest', setsReps: '4 × 8' },
              { name: 'Barbell bent-over row', muscleGroup: 'Mid back', setsReps: '4 × 8' },
              { name: 'Overhead press', muscleGroup: 'Shoulders', setsReps: '3 × 10' },
              { name: 'Lat pulldown', muscleGroup: 'Lats', setsReps: '3 × 10' },
              { name: 'Hammer curl', muscleGroup: 'Biceps', setsReps: '3 × 12' },
            ],
          },
          {
            dayIndex: 2,
            isRest: false,
            focus: 'Lower Strength',
            durationMin: 50,
            exercises: [
              { name: 'Back squat', muscleGroup: 'Quads · Glutes', setsReps: '4 × 8' },
              { name: 'Romanian deadlift', muscleGroup: 'Hamstrings', setsReps: '3 × 10' },
              { name: 'Hip thrust', muscleGroup: 'Glutes', setsReps: '4 × 10' },
              { name: 'Standing calf raise', muscleGroup: 'Calves', setsReps: '4 × 15' },
            ],
          },
          { dayIndex: 3, isRest: true, focus: 'Rest & Recovery', durationMin: 0, exercises: [] },
          {
            dayIndex: 4,
            isRest: false,
            focus: 'Upper Muscle Gain',
            durationMin: 48,
            exercises: [
              { name: 'Incline dumbbell press', muscleGroup: 'Upper chest', setsReps: '4 × 10' },
              { name: 'Chest-supported machine row', muscleGroup: 'Mid back', setsReps: '3 × 12' },
              { name: 'Cable lateral raise', muscleGroup: 'Side delts', setsReps: '3 × 14' },
              { name: 'Triceps pushdown', muscleGroup: 'Triceps', setsReps: '3 × 12' },
            ],
          },
          {
            dayIndex: 5,
            isRest: false,
            focus: 'Lower & Core',
            durationMin: 48,
            exercises: [
              { name: 'Leg press', muscleGroup: 'Quads', setsReps: '4 × 12' },
              { name: 'Bulgarian split squat', muscleGroup: 'Quads · Glutes', setsReps: '3 × 10' },
              { name: 'Seated leg curl', muscleGroup: 'Hamstrings', setsReps: '3 × 12' },
              { name: 'Cable crunch', muscleGroup: 'Abs', setsReps: '3 × 15' },
            ],
          },
          { dayIndex: 6, isRest: true, focus: 'Active Recovery', durationMin: 0, exercises: [] },
          { dayIndex: 0, isRest: true, focus: 'Rest Day', durationMin: 0, exercises: [] },
        ],
        'wul'
      ),
    },
    {
      id: 'plan-w-bro',
      name: 'Classic Bro Split',
      category: 'Muscle Gain',
      split: '5-Day Bodypart Split',
      equipment: 'Full gym',
      daysPerWeek: 5,
      kcal: 2400,
      protein: 180,
      carbs: 260,
      fat: 70,
      fibre: 30,
      waterGoalMl: 3000,
      dietaryNotes: 'Dedicated Chest, Back, Shoulders, Arms & Legs sessions.',
      assignedClientIds: [],
      createdAtISO,
      prescribedMeals: [],
      weeklySchedule: createScheduleFromPreset(
        [
          {
            dayIndex: 1,
            isRest: false,
            focus: 'Chest Day',
            durationMin: 45,
            exercises: [
              { name: 'Barbell bench press', muscleGroup: 'Chest', setsReps: '4 × 8' },
              { name: 'Incline dumbbell press', muscleGroup: 'Upper chest', setsReps: '4 × 10' },
              { name: 'High cable fly', muscleGroup: 'Chest', setsReps: '3 × 12' },
              { name: 'Chest dips', muscleGroup: 'Lower chest', setsReps: '3 × 12' },
            ],
          },
          {
            dayIndex: 2,
            isRest: false,
            focus: 'Back Day',
            durationMin: 48,
            exercises: [
              { name: 'Weighted pull-ups', muscleGroup: 'Back', setsReps: '4 × 8' },
              { name: 'Barbell bent-over row', muscleGroup: 'Mid back', setsReps: '4 × 8' },
              { name: 'Lat pulldown', muscleGroup: 'Lats', setsReps: '3 × 10' },
              { name: 'Seated cable row', muscleGroup: 'Mid back', setsReps: '3 × 12' },
            ],
          },
          {
            dayIndex: 3,
            isRest: false,
            focus: 'Shoulders & Traps',
            durationMin: 42,
            exercises: [
              { name: 'Overhead press', muscleGroup: 'Shoulders', setsReps: '4 × 8' },
              { name: 'Lateral raise', muscleGroup: 'Side delts', setsReps: '4 × 15' },
              { name: 'Face pulls', muscleGroup: 'Rear delts', setsReps: '3 × 15' },
              { name: 'Dumbbell shrugs', muscleGroup: 'Traps', setsReps: '3 × 15' },
            ],
          },
          {
            dayIndex: 4,
            isRest: false,
            focus: 'Arms (Biceps & Triceps)',
            durationMin: 42,
            exercises: [
              { name: 'Barbell bicep curl', muscleGroup: 'Biceps', setsReps: '4 × 10' },
              { name: 'Incline dumbbell curl', muscleGroup: 'Biceps', setsReps: '3 × 12' },
              { name: 'Skullcrushers', muscleGroup: 'Triceps', setsReps: '4 × 10' },
              { name: 'Triceps pushdown', muscleGroup: 'Triceps', setsReps: '3 × 12' },
            ],
          },
          {
            dayIndex: 5,
            isRest: false,
            focus: 'Legs & Core',
            durationMin: 52,
            exercises: [
              { name: 'Back squat', muscleGroup: 'Quads · Glutes', setsReps: '4 × 8' },
              { name: 'Romanian deadlift', muscleGroup: 'Hamstrings', setsReps: '3 × 10' },
              { name: 'Leg press', muscleGroup: 'Quads', setsReps: '3 × 12' },
              { name: 'Standing calf raise', muscleGroup: 'Calves', setsReps: '4 × 15' },
            ],
          },
          { dayIndex: 6, isRest: true, focus: 'Rest & Steps', durationMin: 0, exercises: [] },
          { dayIndex: 0, isRest: true, focus: 'Rest & Mobility', durationMin: 0, exercises: [] },
        ],
        'wbro'
      ),
    },
    {
      id: 'plan-w-full',
      name: 'Full Body Foundations',
      category: 'Lifestyle',
      split: '3-Day Full Body',
      equipment: 'Dumbbells only',
      daysPerWeek: 3,
      kcal: 2050,
      protein: 150,
      carbs: 215,
      fat: 62,
      fibre: 28,
      waterGoalMl: 2600,
      dietaryNotes: '3x/week efficient full-body split for busy schedules.',
      assignedClientIds: [],
      createdAtISO,
      prescribedMeals: [],
      weeklySchedule: createScheduleFromPreset(
        [
          {
            dayIndex: 1,
            isRest: false,
            focus: 'Full Body A',
            durationMin: 40,
            exercises: [
              { name: 'Dumbbell goblet squat', muscleGroup: 'Quads', setsReps: '4 × 10' },
              { name: 'Flat dumbbell press', muscleGroup: 'Chest', setsReps: '3 × 10' },
              { name: 'Single-arm dumbbell row', muscleGroup: 'Lats', setsReps: '3 × 10' },
              { name: 'Plank hold', muscleGroup: 'Core', setsReps: '3 × 45s' },
            ],
          },
          { dayIndex: 2, isRest: true, focus: 'Active Recovery', durationMin: 0, exercises: [] },
          {
            dayIndex: 3,
            isRest: false,
            focus: 'Full Body B',
            durationMin: 40,
            exercises: [
              { name: 'Dumbbell Romanian deadlift', muscleGroup: 'Hamstrings', setsReps: '4 × 10' },
              { name: 'Seated dumbbell shoulder press', muscleGroup: 'Front delts', setsReps: '3 × 10' },
              { name: 'Chest-supported dumbbell row', muscleGroup: 'Mid back', setsReps: '3 × 12' },
              { name: 'Hammer curl', muscleGroup: 'Biceps', setsReps: '3 × 12' },
            ],
          },
          { dayIndex: 4, isRest: true, focus: 'Rest & Steps', durationMin: 0, exercises: [] },
          {
            dayIndex: 5,
            isRest: false,
            focus: 'Full Body C',
            durationMin: 40,
            exercises: [
              { name: 'Bulgarian split squat', muscleGroup: 'Quads · Glutes', setsReps: '3 × 10' },
              { name: 'Incline dumbbell press', muscleGroup: 'Upper chest', setsReps: '3 × 10' },
              { name: 'Lateral raise', muscleGroup: 'Side delts', setsReps: '3 × 14' },
              { name: 'Weighted Russian twist', muscleGroup: 'Obliques', setsReps: '3 × 20' },
            ],
          },
          { dayIndex: 6, isRest: true, focus: 'Rest Day', durationMin: 0, exercises: [] },
          { dayIndex: 0, isRest: true, focus: 'Rest Day', durationMin: 0, exercises: [] },
        ],
        'wfull'
      ),
    },
    // ===================================================================
    // STANDALONE MEAL PLANS (Meal Plans Library)
    // ===================================================================
    {
      id: 'p-mp-cut',
      name: 'High-Protein Fat Loss Menu',
      category: 'Fat Loss',
      split: 'Meal Plan',
      equipment: 'Full gym',
      daysPerWeek: 0,
      kcal: 1850,
      protein: 165,
      carbs: 180,
      fat: 52,
      fibre: 30,
      waterGoalMl: 2800,
      dietaryNotes: 'High-satiety deficit meals keeping protein 160g+ across 4 slots.',
      assignedClientIds: [],
      createdAtISO,
      weeklySchedule: [],
      prescribedMeals: [
        {
          id: 'pm-mp-cut-b1',
          slot: 'breakfast',
          title: 'Greek Yogurt Berry Bowl',
          itemsSummary: '200g 0% Greek yogurt, mixed berries, 10g chia seeds & honey',
          kcal: 340,
          protein: 32,
          carbs: 36,
          fat: 7,
          fibre: 8,
        },
        {
          id: 'pm-mp-cut-b2',
          slot: 'breakfast',
          title: 'Egg White & Oats Protein Bowl',
          itemsSummary: '4 egg whites + 1 whole egg, 45g rolled oats, berries',
          kcal: 390,
          protein: 34,
          carbs: 42,
          fat: 9,
          fibre: 7,
        },
        {
          id: 'pm-mp-cut-l1',
          slot: 'lunch',
          title: 'Herb Chicken Rice Bowl',
          itemsSummary: '175g grilled herb chicken breast, 160g jasmine rice, greens',
          kcal: 520,
          protein: 46,
          carbs: 54,
          fat: 12,
          fibre: 6,
        },
        {
          id: 'pm-mp-cut-s1',
          slot: 'snack',
          title: 'Turkey & Avocado Rice Cakes',
          itemsSummary: '3 lightly salted rice cakes, 100g smoked turkey & 1/4 avocado',
          kcal: 265,
          protein: 24,
          carbs: 22,
          fat: 8,
          fibre: 4,
        },
        {
          id: 'pm-mp-cut-d1',
          slot: 'dinner',
          title: 'Grilled Salmon & Greens',
          itemsSummary: '180g Atlantic salmon fillet, charred broccolini, lemon & olive oil',
          kcal: 490,
          protein: 40,
          carbs: 14,
          fat: 28,
          fibre: 6,
        },
      ],
    },
    {
      id: 'p-mp-bulk',
      name: 'Clean Muscle Fuel Plan',
      category: 'Muscle Gain',
      split: 'Meal Plan',
      equipment: 'Full gym',
      daysPerWeek: 0,
      kcal: 2850,
      protein: 200,
      carbs: 345,
      fat: 75,
      fibre: 35,
      waterGoalMl: 3400,
      dietaryNotes: 'Surplus meal picks centered on rice, oats, and lean meats around lifts.',
      assignedClientIds: [],
      createdAtISO,
      weeklySchedule: [],
      prescribedMeals: [
        {
          id: 'pm-mp-bulk-b1',
          slot: 'breakfast',
          title: 'Loaded Whey Oats & Banana',
          itemsSummary: '85g oats, 1.5 scoops whey, 1 banana, 20g peanut butter',
          kcal: 690,
          protein: 46,
          carbs: 84,
          fat: 18,
          fibre: 10,
        },
        {
          id: 'pm-mp-bulk-l1',
          slot: 'lunch',
          title: 'Peri-Peri Chicken & Sweet Potato',
          itemsSummary: '170g grilled peri-peri chicken, 220g baked sweet potato & greens',
          kcal: 640,
          protein: 52,
          carbs: 76,
          fat: 14,
          fibre: 8,
        },
        {
          id: 'pm-mp-bulk-s1',
          slot: 'snack',
          title: 'Protein Banana Oat Loaf',
          itemsSummary: 'Oat flour, 1 ripe banana, vanilla whey isolate & Greek yogurt',
          kcal: 420,
          protein: 32,
          carbs: 54,
          fat: 8,
          fibre: 6,
        },
        {
          id: 'pm-mp-bulk-d1',
          slot: 'dinner',
          title: 'Lean Beef Protein Tacos',
          itemsSummary: '200g 95% lean beef mince, 4 corn tortillas, rice & salsa',
          kcal: 760,
          protein: 58,
          carbs: 78,
          fat: 22,
          fibre: 8,
        },
      ],
    },
    {
      id: 'p-mp-recomp',
      name: 'Lean Recomp Meal Plan',
      category: 'Recomposition',
      split: 'Meal Plan',
      equipment: 'Full gym',
      daysPerWeek: 0,
      kcal: 2200,
      protein: 170,
      carbs: 235,
      fat: 65,
      fibre: 32,
      waterGoalMl: 3000,
      dietaryNotes: 'Balanced whole-food meal picks for steady body recomposition.',
      assignedClientIds: [],
      createdAtISO,
      weeklySchedule: [],
      prescribedMeals: [
        {
          id: 'pm-mp-rec-b1',
          slot: 'breakfast',
          title: 'Avocado & Egg Sourdough',
          itemsSummary: '2 sourdough slices, 2 poached eggs, 1/2 avocado & chili flakes',
          kcal: 390,
          protein: 22,
          carbs: 30,
          fat: 19,
          fibre: 7,
        },
        {
          id: 'pm-mp-rec-l1',
          slot: 'lunch',
          title: 'Herb Chicken Rice Bowl',
          itemsSummary: '175g grilled chicken, 180g jasmine rice, cucumber & greens',
          kcal: 540,
          protein: 46,
          carbs: 58,
          fat: 12,
          fibre: 6,
        },
        {
          id: 'pm-mp-rec-s1',
          slot: 'snack',
          title: 'Greek Yogurt Berry Bowl',
          itemsSummary: '200g 0% Greek yogurt, berries & 10g chia seeds',
          kcal: 340,
          protein: 32,
          carbs: 36,
          fat: 7,
          fibre: 8,
        },
        {
          id: 'pm-mp-rec-d1',
          slot: 'dinner',
          title: 'Grilled Salmon & Greens',
          itemsSummary: '180g salmon fillet, quinoa & charred broccolini',
          kcal: 590,
          protein: 46,
          carbs: 42,
          fat: 24,
          fibre: 7,
        },
      ],
    },
  ];
}

function makePastDates(todayDate: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => addDays(todayDate, i - 6));
}

function buildDayMeals(
  prefix: string,
  dayOffset: number,
  kcalScale: number,
  proteinBias = 1
): MealEntry[] {
  const bKcal = Math.round(380 * kcalScale);
  const lKcal = Math.round(560 * kcalScale);
  const sKcal = Math.round(240 * kcalScale);
  const dKcal = Math.round(590 * kcalScale);

  const mealSets: MealEntry[] = [
    {
      id: `${prefix}-${dayOffset}-b`,
      slot: 'breakfast',
      title: dayOffset % 2 === 0 ? 'Protein Oats & Berries' : 'Eggs & Sourdough Toast',
      itemsSummary:
        dayOffset % 2 === 0
          ? '50g oats, 1 scoop whey, blueberries'
          : '3 eggs, 2 sourdough slices, spinach',
      kcal: bKcal,
      protein: Math.round(31 * proteinBias),
      carbs: Math.round((bKcal * 0.44) / 4),
      fat: Math.round((bKcal * 0.23) / 9),
      fibre: 6,
    },
    {
      id: `${prefix}-${dayOffset}-l`,
      slot: 'lunch',
      title: dayOffset % 2 === 0 ? 'Grilled Chicken Rice Bowl' : 'Paneer & Quinoa Power Bowl',
      itemsSummary:
        dayOffset % 2 === 0
          ? '170g chicken breast, basmati rice, cucumbers'
          : '150g grilled paneer, quinoa, roasted peppers',
      kcal: lKcal,
      protein: Math.round(46 * proteinBias),
      carbs: Math.round((lKcal * 0.42) / 4),
      fat: Math.round((lKcal * 0.22) / 9),
      fibre: 8,
    },
    {
      id: `${prefix}-${dayOffset}-s`,
      slot: 'snack',
      title: 'Greek Yogurt & Almonds',
      itemsSummary: '180g Greek yogurt, 12g almonds, chia',
      kcal: sKcal,
      protein: Math.round(22 * proteinBias),
      carbs: Math.round((sKcal * 0.34) / 4),
      fat: Math.round((sKcal * 0.28) / 9),
      fibre: 4,
    },
    {
      id: `${prefix}-${dayOffset}-d`,
      slot: 'dinner',
      title: dayOffset % 3 === 0 ? 'Seared Salmon & Sweet Potato' : 'Herb Turkey & Veggie Stir-Fry',
      itemsSummary:
        dayOffset % 3 === 0
          ? '160g salmon, 170g sweet potato, green beans'
          : '175g lean turkey mince, rice noodles, bok choy',
      kcal: dKcal,
      protein: Math.round(44 * proteinBias),
      carbs: Math.round((dKcal * 0.36) / 4),
      fat: Math.round((dKcal * 0.28) / 9),
      fibre: 8,
    },
  ];

  return mealSets;
}

export function createInitialClients(
  todayDate: Date,
  plans: CoachPlanTemplate[]
): CoachClient[] {
  const dates = makePastDates(todayDate);
  const cutPlan = plans.find((p) => p.id === 'p-cut') ?? plans[0];
  const bulkPlan = plans.find((p) => p.id === 'p-bulk') ?? plans[0];
  const maintPlan = plans.find((p) => p.id === 'p-maint') ?? plans[0];
  const athPlan = plans.find((p) => p.id === 'p-athletic') ?? plans[0];

  const makeDaysForClient = (
    prefix: string,
    kcalScales: number[],
    waterVals: number[],
    weights: number[],
    workoutsByOffset: Record<
      number,
      { focus: string; min: number; burn: number; vol: number; exercises: WorkoutExerciseLog[] }
    >
  ): CoachClientDayLog[] =>
    dates.map((d, idx) => {
      const dateISO = toISODate(d);
      const w = workoutsByOffset[idx];
      return {
        dateISO,
        weekdayShort: WEEKDAY_3[d.getDay()],
        shortDate: formatShortDate(d),
        meals: buildDayMeals(prefix, idx, kcalScales[idx] ?? 1),
        waterMl: waterVals[idx] ?? 2400,
        weightKg: weights[idx],
        workout: w
          ? {
              focusHeadline: w.focus,
              durationMinutes: w.min,
              caloriesBurned: w.burn,
              totalVolumeKg: w.vol,
              exercises: w.exercises,
            }
          : null,
      };
    });

  return [
    {
      id: 'c-darshan',
      name: 'Darshan Patel',
      initials: 'DP',
      avatarTone: 'lime',
      avatarUrl: week4Photo,
      goalLabel: 'Lean fat loss · −0.5 kg/wk',
      dietPreference: 'High-Protein Flex',
      status: 'ontrack',
      statusLabel: 'On Track',
      weekLabel: 'Week 4',
      totalWeeks: 12,
      streakDays: 7,
      startWeightKg: 75.8,
      kcalTarget: 1850,
      proteinTarget: 165,
      carbsTarget: 185,
      fatTarget: 55,
      fibreTarget: 30,
      waterTargetMl: 2800,
      mealsPerDay: 4,
      currentWeightKg: 71.8,
      targetWeightKg: 68.0,
      weightHistory7d: dates.map((d, i) => ({
        dateISO: toISODate(d),
        label: formatShortDate(d),
        weightKg: Number((72.4 - i * 0.1).toFixed(1)),
      })),
      planId: cutPlan.id,
      planName: `${cutPlan.name} · ${cutPlan.split}`,
      lastCheckIn: 'Logged lunch & morning weigh-in (71.8 kg) · Energy feels strong',
      coachNote: 'Keep protein above 160g on training days and hit 8k steps on rest days.',
      prescribedMeals: cutPlan.prescribedMeals.map((m) => ({ ...m })),
      progressPhotos: [
        {
          id: 'dp-wk1',
          label: 'Week 1',
          imageUrl: week1Photo,
          weightKg: 75.8,
          dateLabel: '4 weeks ago',
        },
        {
          id: 'dp-wk4',
          label: 'Week 4',
          imageUrl: week4Photo,
          weightKg: 71.8,
          dateLabel: 'Today',
        },
      ],
      days7: makeDaysForClient(
        'dp',
        [1.02, 0.98, 1.04, 0.96, 1.01, 1.0, 0.94],
        [2600, 2850, 2400, 2900, 2750, 2800, 2300],
        [72.4, 72.3, 72.2, 72.1, 72.0, 71.9, 71.8],
        {
          0: {
            focus: 'Upper Pump',
            min: 44,
            burn: 325,
            vol: 4820,
            exercises: [
              { id: 'dp-0-1', name: 'Overhead press', muscleGroup: 'Shoulders', setsReps: '3 × 10', volumeText: '1,350 kg' },
              { id: 'dp-0-2', name: 'Chest-supported dumbbell row', muscleGroup: 'Back', setsReps: '3 × 12', volumeText: '1,680 kg' },
            ],
          },
          2: {
            focus: 'Push Day',
            min: 49,
            burn: 360,
            vol: 5640,
            exercises: [
              { id: 'dp-2-1', name: 'Barbell bench press', muscleGroup: 'Chest', setsReps: '4 × 8', volumeText: '2,400 kg', isPr: true },
              { id: 'dp-2-2', name: 'Incline dumbbell press', muscleGroup: 'Chest', setsReps: '3 × 10', volumeText: '1,560 kg' },
              { id: 'dp-2-3', name: 'Triceps pushdown', muscleGroup: 'Triceps', setsReps: '3 × 12', volumeText: '980 kg' },
            ],
          },
          4: {
            focus: 'Pull Day',
            min: 46,
            burn: 340,
            vol: 5190,
            exercises: [
              { id: 'dp-4-1', name: 'Lat pulldown', muscleGroup: 'Back', setsReps: '4 × 10', volumeText: '2,200 kg' },
              { id: 'dp-4-2', name: 'Seated cable row', muscleGroup: 'Back', setsReps: '3 × 12', volumeText: '1,800 kg' },
            ],
          },
          6: {
            focus: 'Legs & Core',
            min: 52,
            burn: 410,
            vol: 6840,
            exercises: [
              { id: 'dp-6-1', name: 'Back squat', muscleGroup: 'Legs', setsReps: '4 × 8', volumeText: '3,200 kg', isPr: true },
              { id: 'dp-6-2', name: 'Romanian deadlift', muscleGroup: 'Legs', setsReps: '3 × 10', volumeText: '2,400 kg' },
            ],
          },
        }
      ),
      weeklySchedule: cutPlan.weeklySchedule.map((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e })) })),
      trackedPrs: [
        { id: 'pr-dp-1', name: 'Barbell bench press', bestText: '77.5 kg × 8', rmText: 'Est. 1RM 98 kg', isTopPr: true },
        { id: 'pr-dp-2', name: 'Back squat', bestText: '100 kg × 8', rmText: 'Est. 1RM 127 kg' },
      ],
      messages: [
        { id: 'm-dp-2', sender: 'coach', text: 'Great drop on the weekly average. Keep water near 2.8L.', timeLabel: 'Yesterday · 6:15 PM' },
        { id: 'm-dp-1', sender: 'client', text: 'Hit 71.8 kg this morning and felt solid on squats.', timeLabel: 'Today · 8:40 AM' },
      ],
    },
    {
      id: 'c-maya',
      name: 'Maya Lin',
      initials: 'ML',
      avatarTone: 'coral',
      goalLabel: 'Body Recomp · Busy shift schedule',
      dietPreference: 'Pescatarian / Flexible',
      status: 'review',
      statusLabel: 'Check-in',
      weekLabel: 'Week 3',
      totalWeeks: 10,
      streakDays: 5,
      startWeightKg: 63.8,
      kcalTarget: 2100,
      proteinTarget: 150,
      carbsTarget: 230,
      fatTarget: 65,
      fibreTarget: 30,
      waterTargetMl: 2500,
      mealsPerDay: 4,
      currentWeightKg: 62.4,
      targetWeightKg: 61.0,
      weightHistory7d: dates.map((d, i) => ({
        dateISO: toISODate(d),
        label: formatShortDate(d),
        weightKg: Number((62.7 - i * 0.05).toFixed(1)),
      })),
      planId: maintPlan.id,
      planName: `${maintPlan.name} · ${maintPlan.split}`,
      lastCheckIn: 'Requested lighter dinner swaps for late hospital shifts; protein ran low Tue/Thu',
      coachNote: 'Review evening meal flexibility & push high-protein snacks on shift days.',
      prescribedMeals: maintPlan.prescribedMeals.map((m) => ({ ...m })),
      days7: makeDaysForClient(
        'ml',
        [0.92, 0.85, 1.05, 0.88, 1.12, 0.96, 0.82],
        [1900, 1750, 2200, 1850, 2400, 2100, 1650],
        [62.7, 62.6, 62.6, 62.5, 62.5, 62.4, 62.4],
        {
          1: {
            focus: 'Full Body A',
            min: 41,
            burn: 290,
            vol: 3920,
            exercises: [
              { id: 'ml-1-1', name: 'Dumbbell goblet squat', muscleGroup: 'Legs', setsReps: '4 × 10', volumeText: '1,280 kg' },
              { id: 'ml-1-2', name: 'Lat pulldown', muscleGroup: 'Back', setsReps: '3 × 12', volumeText: '1,440 kg' },
            ],
          },
          4: {
            focus: 'Full Body B',
            min: 43,
            burn: 310,
            vol: 4180,
            exercises: [
              { id: 'ml-4-1', name: 'Dumbbell Romanian deadlift', muscleGroup: 'Legs', setsReps: '4 × 10', volumeText: '1,600 kg' },
              { id: 'ml-4-2', name: 'Seated dumbbell shoulder press', muscleGroup: 'Shoulders', setsReps: '3 × 10', volumeText: '840 kg' },
            ],
          },
        }
      ),
      weeklySchedule: maintPlan.weeklySchedule.map((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e })) })),
      trackedPrs: [
        { id: 'pr-ml-1', name: 'Hip thrust', bestText: '85 kg × 12', rmText: 'Est. 1RM 119 kg', isTopPr: true },
        { id: 'pr-ml-2', name: 'Dumbbell goblet squat', bestText: '32 kg × 10', rmText: 'Est. 1RM 43 kg' },
      ],
      messages: [
        { id: 'm-ml-1', sender: 'client', text: 'Had two 12-hour shifts this week so dinner was rushed. Any 10-min high-protein dinner ideas?', timeLabel: 'Today · 10:12 AM' },
      ],
    },
    {
      id: 'c-jordan',
      name: 'Jordan Brooks',
      initials: 'JB',
      avatarTone: 'sky',
      goalLabel: 'Muscle gain · +0.25 kg/wk',
      dietPreference: 'High-Carb Performance',
      status: 'ontrack',
      statusLabel: 'On Track',
      weekLabel: 'Week 6',
      totalWeeks: 16,
      streakDays: 12,
      startWeightKg: 79.4,
      kcalTarget: 2850,
      proteinTarget: 205,
      carbsTarget: 340,
      fatTarget: 75,
      fibreTarget: 36,
      waterTargetMl: 3400,
      mealsPerDay: 5,
      currentWeightKg: 81.2,
      targetWeightKg: 84.0,
      weightHistory7d: dates.map((d, i) => ({
        dateISO: toISODate(d),
        label: formatShortDate(d),
        weightKg: Number((80.9 + i * 0.05).toFixed(1)),
      })),
      planId: bulkPlan.id,
      planName: `${bulkPlan.name} · ${bulkPlan.split}`,
      lastCheckIn: 'Hit PR on incline dumbbell press (36 kg × 8) · Appetite feeling great',
      coachNote: 'Progressive overload right on pace. Add 15g carbs if morning weight stalls.',
      prescribedMeals: bulkPlan.prescribedMeals.map((m) => ({ ...m })),
      days7: makeDaysForClient(
        'jb',
        [1.52, 1.58, 1.55, 1.48, 1.61, 1.56, 1.51],
        [3200, 3450, 3300, 3100, 3550, 3400, 3050],
        [80.9, 81.0, 81.0, 81.1, 81.1, 81.2, 81.2],
        {
          0: {
            focus: 'Lower Muscle Gain',
            min: 54,
            burn: 440,
            vol: 8920,
            exercises: [
              { id: 'jb-0-1', name: 'Hip thrust', muscleGroup: 'Glutes', setsReps: '4 × 10', volumeText: '4,800 kg' },
              { id: 'jb-0-2', name: 'Bulgarian split squat', muscleGroup: 'Legs', setsReps: '3 × 10', volumeText: '1,920 kg' },
            ],
          },
          1: {
            focus: 'Upper Strength',
            min: 58,
            burn: 430,
            vol: 7450,
            exercises: [
              { id: 'jb-1-1', name: 'Incline barbell bench press', muscleGroup: 'Chest', setsReps: '4 × 8', volumeText: '2,880 kg', isPr: true },
              { id: 'jb-1-2', name: 'Barbell bent-over row', muscleGroup: 'Back', setsReps: '4 × 8', volumeText: '2,720 kg' },
            ],
          },
          3: {
            focus: 'Push Muscle Gain',
            min: 52,
            burn: 395,
            vol: 6810,
            exercises: [
              { id: 'jb-3-1', name: 'Flat dumbbell press', muscleGroup: 'Chest', setsReps: '4 × 10', volumeText: '2,880 kg' },
              { id: 'jb-3-2', name: 'Overhead rope extension', muscleGroup: 'Triceps', setsReps: '3 × 12', volumeText: '1,260 kg' },
            ],
          },
          5: {
            focus: 'Pull Muscle Gain',
            min: 51,
            burn: 380,
            vol: 6690,
            exercises: [
              { id: 'jb-5-1', name: 'Weighted pull-ups', muscleGroup: 'Back', setsReps: '4 × 8', volumeText: '2,650 kg' },
              { id: 'jb-5-2', name: 'Single-arm dumbbell row', muscleGroup: 'Back', setsReps: '3 × 10', volumeText: '1,980 kg' },
            ],
          },
        }
      ),
      weeklySchedule: bulkPlan.weeklySchedule.map((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e })) })),
      trackedPrs: [
        { id: 'pr-jb-1', name: 'Incline dumbbell press', bestText: '36 kg × 8', rmText: 'Est. 1RM 45 kg', isTopPr: true },
        { id: 'pr-jb-2', name: 'Back squat', bestText: '130 kg × 8', rmText: 'Est. 1RM 165 kg' },
      ],
      messages: [
        { id: 'm-jb-1', sender: 'client', text: '36s moved clean for 8 reps on incline! Should I bump to 38s next week?', timeLabel: 'Yesterday · 7:45 PM' },
      ],
    },
    {
      id: 'c-priya',
      name: 'Priya Nair',
      initials: 'PN',
      avatarTone: 'neutral',
      goalLabel: 'Athletic conditioning · Half marathon prep',
      dietPreference: 'Pescatarian + High Fibre',
      status: 'rest',
      statusLabel: 'Rest Day',
      weekLabel: 'Week 5',
      totalWeeks: 12,
      streakDays: 9,
      startWeightKg: 59.4,
      kcalTarget: 2250,
      proteinTarget: 165,
      carbsTarget: 245,
      fatTarget: 65,
      fibreTarget: 32,
      waterTargetMl: 3000,
      mealsPerDay: 4,
      currentWeightKg: 58.6,
      targetWeightKg: 58.5,
      weightHistory7d: dates.map((d, i) => ({
        dateISO: toISODate(d),
        label: formatShortDate(d),
        weightKg: Number((58.8 - (i % 3) * 0.1).toFixed(1)),
      })),
      planId: athPlan.id,
      planName: `${athPlan.name} · ${athPlan.split}`,
      lastCheckIn: 'Active recovery walk · 8,400 steps · Hydration on point',
      coachNote: 'Solid recovery day adherence. Prioritize carbs tonight before tomorrow’s run.',
      prescribedMeals: athPlan.prescribedMeals.map((m) => ({ ...m })),
      days7: makeDaysForClient(
        'pn',
        [1.18, 1.24, 1.21, 1.15, 1.26, 1.22, 1.1],
        [2700, 3000, 2900, 2650, 3100, 2950, 2850],
        [58.8, 58.7, 58.7, 58.6, 58.6, 58.7, 58.6],
        {
          1: {
            focus: 'Lower Power',
            min: 46,
            burn: 365,
            vol: 5410,
            exercises: [
              { id: 'pn-1-1', name: 'Back squat', muscleGroup: 'Legs', setsReps: '4 × 6', volumeText: '2,160 kg' },
              { id: 'pn-1-2', name: 'Bulgarian split squat', muscleGroup: 'Legs', setsReps: '3 × 10', volumeText: '1,320 kg' },
            ],
          },
          3: {
            focus: 'Upper Push & Pull',
            min: 43,
            burn: 320,
            vol: 4290,
            exercises: [
              { id: 'pn-3-1', name: 'Overhead press', muscleGroup: 'Shoulders', setsReps: '4 × 8', volumeText: '1,120 kg' },
              { id: 'pn-3-2', name: 'Weighted pull-ups', muscleGroup: 'Back', setsReps: '4 × 8', volumeText: '1,840 kg' },
            ],
          },
          5: {
            focus: 'Posterior Chain & Engine',
            min: 48,
            burn: 390,
            vol: 5980,
            exercises: [
              { id: 'pn-5-1', name: 'Deadlift', muscleGroup: 'Legs', setsReps: '3 × 5', volumeText: '1,650 kg', isPr: true },
              { id: 'pn-5-2', name: 'Hip thrust', muscleGroup: 'Glutes', setsReps: '3 × 10', volumeText: '2,400 kg' },
            ],
          },
        }
      ),
      weeklySchedule: athPlan.weeklySchedule.map((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e })) })),
      trackedPrs: [
        { id: 'pr-pn-1', name: 'Deadlift', bestText: '110 kg × 5', rmText: 'Est. 1RM 124 kg', isTopPr: true },
      ],
      messages: [
        { id: 'm-pn-1', sender: 'client', text: 'Legs feel fresh on rest day. Kept steps around 8.4k.', timeLabel: 'Today · 1:20 PM' },
      ],
    },
  ];
}

/**
 * Projects actual user-side CalothrixContext tracking data (mealsByDate, workouts, water, weights, goals, workoutPlan)
 * into a live CoachClient record so trainers see every entry made from the user side across the past 7 days.
 */
export function buildLiveUserClient(params: {
  todayDate: Date;
  goals: CalothrixGoals;
  mealsByDate: Record<string, MealEntry[]>;
  waterDays: WaterDay[];
  weightEntries: WeightEntry[];
  completedWorkoutsByDate: Record<string, CompletedWorkoutSummary>;
  workoutMinutesByDate: Record<string, number>;
  caloriesBurnedByDate: Record<string, number>;
  todayExercises: WorkoutExerciseLog[];
  workoutPlan: WorkoutPlan | null;
  trackedExercises: TrackedExercise[];
  clientDisplayName: string;
  coachNote?: string;
  includeSeedMeals?: boolean;
}): CoachClient {
  const {
    todayDate,
    goals,
    mealsByDate,
    waterDays,
    weightEntries,
    completedWorkoutsByDate,
    workoutMinutesByDate,
    caloriesBurnedByDate,
    todayExercises,
    workoutPlan,
    trackedExercises,
    clientDisplayName,
    coachNote,
    includeSeedMeals = true,
  } = params;

  const dates = makePastDates(todayDate);
  const todayISO = toISODate(todayDate);
  const sortedWeightsAsc = [...weightEntries].sort((a, b) => (a.dateISO > b.dateISO ? 1 : -1));
  const latestWeight = sortedWeightsAsc[sortedWeightsAsc.length - 1]?.weight ?? goals.weightStartKg ?? 0;

  const waterByDate = new Map(waterDays.map((w) => [w.dateISO, w.ml]));
  const weightByDate = new Map(weightEntries.map((w) => [w.dateISO, w.weight]));

  const days7: CoachClientDayLog[] = dates.map((d) => {
    const dateISO = toISODate(d);
    const meals = mealsByDate[dateISO] ?? [];
    const completed = completedWorkoutsByDate[dateISO];
    const mins = workoutMinutesByDate[dateISO] ?? 0;
    const burn = caloriesBurnedByDate[dateISO] ?? 0;
    const planDay = workoutPlan?.days.find((pd) => pd.dayIndex === d.getDay());

    let workout: CoachClient['days7'][number]['workout'] = null;
    if (completed) {
      const exercises: WorkoutExerciseLog[] =
        dateISO === todayISO && todayExercises.length > 0
          ? todayExercises
          : completed.muscleSummaries.map((ms, idx) => ({
              id: `live-ex-${dateISO}-${idx}`,
              name: ms.exerciseNames || `${ms.muscle} compound`,
              muscleGroup: ms.muscle,
              setsReps: `${ms.completedCount} exercises`,
              volumeText: `${Math.round(completed.totalVolumeKg / Math.max(1, completed.muscleSummaries.length)).toLocaleString()} kg`,
            }));
      workout = {
        focusHeadline: completed.focusHeadline,
        durationMinutes: completed.durationMinutes,
        caloriesBurned: completed.caloriesBurned,
        totalVolumeKg: completed.totalVolumeKg,
        exercises,
      };
    } else if (dateISO === todayISO && todayExercises.length > 0) {
      const parsedVolumeKg = todayExercises.reduce((sum, ex) => {
        const volMatch = (ex.volumeText || '').replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(kg|lb)/i);
        if (!volMatch) return sum;
        const val = Number(volMatch[1]);
        if (!Number.isFinite(val)) return sum;
        return sum + (volMatch[2].toLowerCase() === 'lb' ? val * 0.453592 : val);
      }, 0);
      workout = {
        focusHeadline: planDay && !planDay.isRest ? planDay.focus : 'Today Session',
        durationMinutes: mins,
        caloriesBurned: burn,
        totalVolumeKg: Math.round(parsedVolumeKg),
        exercises: todayExercises,
      };
    } else if (mins > 0 || burn > 0) {
      workout = {
        focusHeadline: planDay && !planDay.isRest ? planDay.focus : 'Strength & Conditioning',
        durationMinutes: mins,
        caloriesBurned: burn,
        totalVolumeKg: 0,
        exercises:
          planDay?.exercises.map((ex, idx) => ({
            id: `live-plan-${dateISO}-${idx}`,
            name: ex.name,
            muscleGroup: ex.muscleGroup,
            setsReps: ex.setsReps,
            volumeText: 'Logged',
          })) ?? [],
      };
    }

    return {
      dateISO,
      weekdayShort: WEEKDAY_3[d.getDay()],
      shortDate: formatShortDate(d),
      meals,
      waterMl: waterByDate.get(dateISO) ?? 0,
      weightKg: weightByDate.get(dateISO),
      workout,
    };
  });

  const weightHistory7d = dates.map((d) => {
    const iso = toISODate(d);
    const exact = weightByDate.get(iso);
    const closestPrior = [...sortedWeightsAsc].reverse().find((w) => w.dateISO <= iso)?.weight;
    return {
      dateISO: iso,
      label: formatShortDate(d),
      weightKg: exact ?? closestPrior ?? latestWeight,
    };
  });

  const todayMeals = mealsByDate[todayISO] ?? [];
  const todayKcal = todayMeals.reduce((sum, m) => sum + m.kcal, 0);
  const todayPlanDay = workoutPlan?.days.find((pd) => pd.dayIndex === todayDate.getDay());
  const isTodayRest = Boolean(todayPlanDay?.isRest && todayKcal === 0);

  const initials = clientDisplayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'AM';

  return {
    id: 'c-live-user',
    name: clientDisplayName,
    initials,
    avatarTone: 'lime',
    isLiveUserSync: true,
    goalLabel: (() => {
      const type = goals.calorieGoalType || goals.weightGoalType;
      const pace = goals.weeklyPace;
      if (type && pace) return `${type} · ${pace}`;
      if (type) return type;
      return includeSeedMeals ? 'Body Recomp · 0.5 kg / week' : 'No goal set yet';
    })(),
    dietPreference: 'User App Live Sync',
    status: isTodayRest ? 'rest' : todayKcal > 0 ? 'ontrack' : 'review',
    statusLabel: isTodayRest ? 'Rest Day' : todayKcal > 0 ? 'Live Sync' : 'Check-in',
    weekLabel: includeSeedMeals ? 'Week 2' : '',
    totalWeeks: includeSeedMeals ? 12 : 0,
    streakDays: (() => {
      const hasActivity = (iso: string): boolean => {
        const kcal = (mealsByDate[iso] ?? []).reduce((s, m) => s + m.kcal, 0);
        if (kcal > 0) return true;
        if ((workoutMinutesByDate[iso] ?? 0) > 0) return true;
        return Boolean(completedWorkoutsByDate[iso]);
      };
      const startOffset = hasActivity(todayISO) ? 0 : -1;
      let count = 0;
      for (let i = startOffset; i >= -3650; i -= 1) {
        const d = new Date(todayDate);
        d.setDate(d.getDate() + i);
        if (!hasActivity(toISODate(d))) break;
        count += 1;
      }
      return count;
    })(),
    startWeightKg: goals.weightStartKg ?? undefined,
    kcalTarget: goals.kcal,
    proteinTarget: goals.protein,
    carbsTarget: goals.carbs,
    fatTarget: goals.fat,
    fibreTarget: goals.fibre,
    waterTargetMl: goals.waterGoalMl,
    dailyStepsGoal: goals.dailyStepsGoal,
    dailyDistanceGoalKm: goals.dailyDistanceGoalKm,
    weeklyOutdoorDays: goals.weeklyOutdoorDays,
    mealsPerDay: includeSeedMeals ? 4 : undefined,
    currentWeightKg: latestWeight,
    targetWeightKg: goals.weightGoalKg ?? 0,
    weightHistory7d,
    planName: workoutPlan ? `${workoutPlan.goal} · ${workoutPlan.split}` : 'No plan assigned',
    lastCheckIn:
      todayMeals.length > 0 || Boolean(completedWorkoutsByDate[todayISO])
        ? `Synced ${todayMeals.length} meal${todayMeals.length === 1 ? '' : 's'} today (${todayKcal.toLocaleString()} kcal) · ${Math.round(waterByDate.get(todayISO) ?? 0)} ml water${completedWorkoutsByDate[todayISO] ? ' · Workout logged' : ''}`
        : 'Connected · Waiting for today’s logs',
    coachNote:
      coachNote ||
      (includeSeedMeals
        ? 'Synced directly with the client app. Target updates appear on the client side.'
        : ''),
    prescribedMeals: !includeSeedMeals ? [] : [
      {
        id: 'pm-live-b1',
        slot: 'breakfast',
        title: 'Greek Yogurt & Chia Crunch Bowl',
        itemsSummary: '200g 0% Greek yogurt, berries, 10g chia seeds',
        kcal: 340,
        protein: 32,
        carbs: 29,
        fat: 9,
        fibre: 8,
      },
      {
        id: 'pm-live-b2',
        slot: 'breakfast',
        title: 'Egg White & Oats Protein Bowl',
        itemsSummary: '4 egg whites + 1 whole egg, 45g rolled oats, berries',
        kcal: 390,
        protein: 34,
        carbs: 42,
        fat: 9,
        fibre: 7,
      },
      {
        id: 'pm-live-b3',
        slot: 'breakfast',
        title: 'Paneer Bhurji & Multigrain Toast',
        itemsSummary: '130g low-fat paneer scramble, 2 multigrain toast, herbs',
        kcal: 430,
        protein: 29,
        carbs: 38,
        fat: 16,
        fibre: 6,
      },
      {
        id: 'pm-live-l1',
        slot: 'lunch',
        title: 'Peri-Peri Chicken & Sweet Potato',
        itemsSummary: '170g grilled chicken breast, 160g baked sweet potato, greens',
        kcal: 540,
        protein: 48,
        carbs: 56,
        fat: 12,
        fibre: 7,
      },
      {
        id: 'pm-live-l2',
        slot: 'lunch',
        title: 'Mediterranean Chicken Quinoa Bowl',
        itemsSummary: '160g grilled chicken, 140g cooked quinoa, cucumber, feta',
        kcal: 560,
        protein: 46,
        carbs: 54,
        fat: 15,
        fibre: 8,
      },
      {
        id: 'pm-live-s1',
        slot: 'snack',
        title: 'Turkey & Avocado Rice Cakes',
        itemsSummary: '110g sliced turkey, 2 rice cakes, 1/4 avocado',
        kcal: 265,
        protein: 24,
        carbs: 22,
        fat: 8,
        fibre: 4,
      },
      {
        id: 'pm-live-s2',
        slot: 'snack',
        title: 'Whey Isolate & Banana Shake',
        itemsSummary: '1 scoop whey isolate, 1 medium banana, cold water',
        kcal: 235,
        protein: 27,
        carbs: 28,
        fat: 2,
        fibre: 3,
      },
      {
        id: 'pm-live-d1',
        slot: 'dinner',
        title: 'Miso Glazed Salmon & Greens',
        itemsSummary: '160g roasted salmon, sautéed bok choy, steamed broccoli',
        kcal: 490,
        protein: 42,
        carbs: 24,
        fat: 22,
        fibre: 6,
      },
    ],
    progressPhotos: includeSeedMeals
      ? [
          {
            id: 'live-wk1',
            label: 'Week 1',
            imageUrl: week1Photo,
            weightKg: goals.weightStartKg ?? 0,
            dateLabel: 'Start',
          },
          {
            id: 'live-wk2',
            label: 'Current',
            imageUrl: week4Photo,
            weightKg: latestWeight,
            dateLabel: 'Today',
          },
        ]
      : [],
    days7,
    weeklySchedule:
      workoutPlan?.days ??
      (includeSeedMeals ? createScheduleFromPreset([], 'live') : []),
    trackedPrs: trackedExercises,
    messages: includeSeedMeals
      ? [
          {
            id: 'm-live-1',
            sender: 'client',
            text: 'My meals, macros, water, weight, and workouts are synced live with your Coach Hub.',
            timeLabel: 'Live',
          },
        ]
      : [],
  };
}

export function createInitialClientRequests(): CoachClientRequest[] {
  return [
    {
      id: 'req-rohan',
      name: 'Rohan Kulkarni',
      initials: 'RK',
      avatarTone: 'sky',
      goalLabel: 'Fat Loss · Cut',
      dietPreference: 'Eggetarian',
      requestedAtLabel: '2h ago',
      sourceLabel: 'Invite code',
      note: 'Looking to drop 8 kg over the next 4 months while training 4 days a week before work.',
      currentWeightKg: 84.5,
      targetWeightKg: 76.5,
      kcalTarget: 1950,
      proteinTarget: 155,
      carbsTarget: 195,
      fatTarget: 60,
      fibreTarget: 30,
      waterTargetMl: 2800,
    },
    {
      id: 'req-elena',
      name: 'Elena Alvarez',
      initials: 'EA',
      avatarTone: 'coral',
      goalLabel: 'Lean Muscle Gain',
      dietPreference: 'Omnivore',
      requestedAtLabel: 'Yesterday',
      sourceLabel: 'Coach directory',
      note: 'Consistent with strength training 3x/week—want structured meal targets and weekly check-ins.',
      currentWeightKg: 58.2,
      targetWeightKg: 61.0,
      kcalTarget: 2250,
      proteinTarget: 135,
      carbsTarget: 270,
      fatTarget: 68,
      fibreTarget: 28,
      waterTargetMl: 2500,
    },
    {
      id: 'req-vikram',
      name: 'Vikram Nair',
      initials: 'VN',
      avatarTone: 'lime',
      goalLabel: 'Strength & Recomp',
      dietPreference: 'Vegetarian',
      requestedAtLabel: '2d ago',
      sourceLabel: 'Invite link',
      note: 'Want to stay around 74 kg while building upper-body strength with high-protein vegetarian meals.',
      currentWeightKg: 74.8,
      targetWeightKg: 74.0,
      kcalTarget: 2150,
      proteinTarget: 145,
      carbsTarget: 240,
      fatTarget: 65,
      fibreTarget: 32,
      waterTargetMl: 3000,
    },
  ];
}

export function createClientFromRequest(
  request: CoachClientRequest,
  todayDate: Date
): CoachClient {
  const dates = makePastDates(todayDate);
  const days7: CoachClientDayLog[] = dates.map((d) => ({
    dateISO: toISODate(d),
    weekdayShort: WEEKDAY_3[d.getDay()],
    shortDate: formatShortDate(d),
    meals: [],
    waterMl: 0,
    workout: null,
  }));

  const weightHistory7d = dates.map((d) => ({
    dateISO: toISODate(d),
    label: formatShortDate(d),
    weightKg: request.currentWeightKg,
  }));

  return {
    id: `c-${request.id}`,
    name: request.name,
    initials: request.initials,
    avatarTone: request.avatarTone,
    goalLabel: request.goalLabel,
    dietPreference: request.dietPreference,
    status: 'ontrack',
    statusLabel: 'On Track',
    weekLabel: 'Week 1',
    totalWeeks: 12,
    streakDays: 0,
    startWeightKg: request.currentWeightKg,
    kcalTarget: request.kcalTarget,
    proteinTarget: request.proteinTarget,
    carbsTarget: request.carbsTarget,
    fatTarget: request.fatTarget,
    fibreTarget: request.fibreTarget,
    waterTargetMl: request.waterTargetMl,
    mealsPerDay: 4,
    currentWeightKg: request.currentWeightKg,
    targetWeightKg: request.targetWeightKg,
    weightHistory7d,
    planName: 'Onboarding · Pending Plan',
    lastCheckIn: `Accepted request · ${request.note}`,
    coachNote: 'New client accepted from Check-ins. Assign a starter meal and workout plan.',
    prescribedMeals: [],
    days7,
    weeklySchedule: createScheduleFromPreset([], request.id),
    trackedPrs: [],
    messages: [
      {
        id: `m-${request.id}-intro`,
        sender: 'client',
        text: request.note,
        timeLabel: request.requestedAtLabel,
      },
    ],
  };
}
