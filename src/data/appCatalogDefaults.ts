import type { MealSlot } from '../types/calothrix';
import {
  COMMON_FOODS,
  DISCOVER_RECIPES,
  IMPORT_SAMPLE_RECIPES,
  type CatalogFood,
  type DiscoverRecipe,
} from './foodCatalog.ts';
import {
  EXERCISE_CATALOG,
  SUGGESTED_EXERCISES_BY_SPLIT,
  type CatalogExercise,
  type SplitPillOption,
} from '../components/workout/exerciseCatalog.ts';

export interface SubscriptionPlanCatalogItem {
  id: 'annual' | 'monthly';
  name: string;
  planLabel: string;
  badgeText?: string;
  currencySymbol: string;
  priceAmount: number;
  billingCycleLabel: string;
  effectiveMonthlyLabel: string;
  trialDays: number;
}

export interface ProFeatureCatalogItem {
  id: 'barcode' | 'voice' | 'photo';
  title: string;
  subtitle: string;
}

export interface PlansCatalogPayload {
  trialDays: number;
  headline: string;
  plans: SubscriptionPlanCatalogItem[];
  features: ProFeatureCatalogItem[];
}

export interface PairedFoodOption {
  id: string;
  name: string;
  serving: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  verified: boolean;
}

export interface CuratedNutritionOption {
  slot: MealSlot;
  title: string;
  itemsSummary: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
}

export interface FoodsCatalogPayload {
  commonFoods: CatalogFood[];
  discoverRecipes: DiscoverRecipe[];
  importSamples: typeof IMPORT_SAMPLE_RECIPES;
  pairedFoodCandidates: PairedFoodOption[];
  curatedNutritionOptions: CuratedNutritionOption[];
}

export interface ExercisesCatalogPayload {
  exercises: CatalogExercise[];
  suggestedBySplit: Record<
    SplitPillOption,
    Array<{ name: string; muscle: string; setsReps: string }>
  >;
  quickTrackLifts: string[];
}

export interface SupportFaqTopic {
  id: string;
  question: string;
  answer: string;
}

export interface CoachPlanPreset {
  id: 'cut' | 'recomp' | 'bulk';
  label: string;
  category: string;
  split: string;
  kcal: string;
  protein: string;
  carbs: string;
  fat: string;
  fibre: string;
  water: string;
}

export interface AppConfigCatalogPayload {
  supportEmail: string;
  faqTopics: SupportFaqTopic[];
  legalSummary: {
    terms: string;
    privacy: string;
  };
  coachPlanPresets: CoachPlanPreset[];
}

export const PLANS_CATALOG_DEFAULT: PlansCatalogPayload = {
  trialDays: 7,
  headline: 'Stay on it with tools that turn habits into results',
  plans: [
    {
      id: 'annual',
      name: 'Annual Plan',
      planLabel: 'Calothrix Pro · Annual',
      badgeText: 'Save 16%',
      currencySymbol: '₹',
      priceAmount: 999,
      billingCycleLabel: '₹999 billed annually',
      effectiveMonthlyLabel: '₹83.25 / month',
      trialDays: 7,
    },
    {
      id: 'monthly',
      name: 'Monthly Plan',
      planLabel: 'Calothrix Pro · Monthly',
      currencySymbol: '₹',
      priceAmount: 99,
      billingCycleLabel: 'Billed monthly',
      effectiveMonthlyLabel: '₹99 / month',
      trialDays: 7,
    },
  ],
  features: [
    {
      id: 'barcode',
      title: 'Scan a barcode',
      subtitle: 'to log lightning fast',
    },
    {
      id: 'voice',
      title: 'Use your voice',
      subtitle: 'to log just by saying it',
    },
    {
      id: 'photo',
      title: 'Take a photo',
      subtitle: 'to log your entire meal',
    },
  ],
};

export const PAIRED_FOOD_CANDIDATES_DEFAULT: PairedFoodOption[] = [
  {
    id: 'p-soya',
    name: 'Soya Chunks',
    serving: 'Soya Vadi, 50 g',
    kcal: 173,
    protein: 26,
    carbs: 16,
    fat: 1,
    fibre: 6,
    verified: false,
  },
  {
    id: 'p-milkshake',
    name: 'Banana Milkshake',
    serving: '1 regular',
    kcal: 390,
    protein: 12,
    carbs: 64,
    fat: 9,
    fibre: 3,
    verified: true,
  },
  {
    id: 'p-potato',
    name: 'Potato',
    serving: '1 medium boiled',
    kcal: 164,
    protein: 4,
    carbs: 37,
    fat: 0,
    fibre: 3,
    verified: true,
  },
  {
    id: 'p-eggs',
    name: 'Boiled Eggs',
    serving: '2 large',
    kcal: 156,
    protein: 13,
    carbs: 1,
    fat: 11,
    fibre: 0,
    verified: true,
  },
];

export const CURATED_NUTRITION_OPTIONS_DEFAULT: CuratedNutritionOption[] = [
  // Breakfast options
  {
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
    slot: 'breakfast',
    title: 'Moong Dal Chilla & Mint Chutney',
    itemsSummary: '2 protein moong chillas, 80g paneer stuffing, mint chutney',
    kcal: 380,
    protein: 28,
    carbs: 40,
    fat: 10,
    fibre: 7,
  },
  {
    slot: 'breakfast',
    title: 'Avocado Toast & Poached Eggs',
    itemsSummary: '2 sourdough slices, 2 eggs + 2 whites, 1/2 avocado',
    kcal: 440,
    protein: 28,
    carbs: 36,
    fat: 20,
    fibre: 7,
  },
  // Lunch options
  {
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
    slot: 'lunch',
    title: 'Tandoori Paneer, Dal & Jeera Rice',
    itemsSummary: '150g grilled paneer, 150g yellow dal, 130g jeera rice, salad',
    kcal: 590,
    protein: 36,
    carbs: 66,
    fat: 18,
    fibre: 9,
  },
  {
    slot: 'lunch',
    title: 'Turkey Wrap & Roasted Peppers',
    itemsSummary: '150g lean turkey breast, whole-grain tortilla, hummus, greens',
    kcal: 480,
    protein: 42,
    carbs: 48,
    fat: 12,
    fibre: 7,
  },
  // Snack options
  {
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
    slot: 'snack',
    title: 'Roasted Chana & Boiled Eggs',
    itemsSummary: '30g roasted chana, 2 boiled eggs, cucumber',
    kcal: 250,
    protein: 20,
    carbs: 18,
    fat: 11,
    fibre: 5,
  },
  {
    slot: 'snack',
    title: 'Cottage Cheese & Almonds',
    itemsSummary: '180g low-fat cottage cheese, 12 almonds, cinnamon',
    kcal: 260,
    protein: 24,
    carbs: 10,
    fat: 13,
    fibre: 3,
  },
  // Dinner options
  {
    slot: 'dinner',
    title: 'Miso Glazed Salmon & Greens',
    itemsSummary: '160g roasted salmon, sautéed bok choy, steamed broccoli',
    kcal: 490,
    protein: 42,
    carbs: 24,
    fat: 22,
    fibre: 6,
  },
  {
    slot: 'dinner',
    title: 'Herb Paneer & Quinoa Stir-Fry',
    itemsSummary: '150g low-fat paneer/tofu, 110g cooked quinoa, broccoli & peppers',
    kcal: 520,
    protein: 38,
    carbs: 48,
    fat: 17,
    fibre: 8,
  },
  {
    slot: 'dinner',
    title: 'Grilled Chicken Caesar Salad',
    itemsSummary: '170g grilled chicken, romaine, light parmesan dressing, croutons',
    kcal: 470,
    protein: 46,
    carbs: 26,
    fat: 18,
    fibre: 5,
  },
  {
    slot: 'dinner',
    title: 'Lemon Garlic Prawns & Zucchini Noodles',
    itemsSummary: '180g tiger prawns, zucchini noodles, cherry tomatoes, olive oil',
    kcal: 390,
    protein: 40,
    carbs: 18,
    fat: 15,
    fibre: 4,
  },
];

export const FOODS_CATALOG_DEFAULT: FoodsCatalogPayload = {
  commonFoods: COMMON_FOODS,
  discoverRecipes: DISCOVER_RECIPES,
  importSamples: IMPORT_SAMPLE_RECIPES,
  pairedFoodCandidates: PAIRED_FOOD_CANDIDATES_DEFAULT,
  curatedNutritionOptions: CURATED_NUTRITION_OPTIONS_DEFAULT,
};

export const EXERCISES_CATALOG_DEFAULT: ExercisesCatalogPayload = {
  exercises: EXERCISE_CATALOG,
  suggestedBySplit: SUGGESTED_EXERCISES_BY_SPLIT,
  quickTrackLifts: [
    'Barbell bench press',
    'Back squat',
    'Deadlift',
    'Overhead press',
    'Barbell bent-over row',
    'Hip thrust',
  ],
};

export const APP_CONFIG_DEFAULT: AppConfigCatalogPayload = {
  supportEmail: 'support@calothrix.app',
  faqTopics: [
    {
      id: 'calories',
      question: 'How calorie targets are calculated',
      answer:
        'Your daily target uses your age, height, weight, activity level, and selected goal pace to estimate maintenance calories and apply a steady deficit or surplus.',
    },
    {
      id: 'trainer',
      question: 'Connecting with a trainer',
      answer:
        'Enter your coach invite code from the Trainer section in Profile. You can control what they see anytime in Privacy.',
    },
    {
      id: 'export',
      question: 'Exporting your data',
      answer:
        'You can download your profile, targets, meals, hydration, workouts, outdoor activities, weight history, and saved items anytime from Profile → Privacy → Download my data.',
    },
  ],
  legalSummary: {
    terms:
      'Calothrix helps you track nutrition, hydration, workouts, and body weight. Calorie and training targets are informational guidance and are not medical advice.',
    privacy:
      'Calothrix saves your nutrition logs, workout targets, body weight entries, and preferences to your account so you can access them across devices. Manage trainer access anytime in Profile → Privacy.',
  },
  coachPlanPresets: [
    {
      id: 'cut',
      label: 'Fat Loss',
      category: 'Fat Loss',
      split: '4x Upper / Lower',
      kcal: '1900',
      protein: '165',
      carbs: '175',
      fat: '58',
      fibre: '30',
      water: '3000',
    },
    {
      id: 'recomp',
      label: 'Recomp',
      category: 'Recomposition',
      split: '4x Upper / Lower',
      kcal: '2200',
      protein: '175',
      carbs: '230',
      fat: '65',
      fibre: '32',
      water: '3000',
    },
    {
      id: 'bulk',
      label: 'Lean Muscle',
      category: 'Muscle Gain',
      split: '5x Push / Pull / Legs',
      kcal: '2650',
      protein: '185',
      carbs: '315',
      fat: '72',
      fibre: '34',
      water: '3200',
    },
  ],
};
