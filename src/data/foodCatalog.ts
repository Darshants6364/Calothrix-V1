import type { RecipeIngredient } from '../types/calothrix';

export interface CatalogFood {
  id: string;
  name: string;
  serving: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  verified: boolean;
  keywords: string[];
}

export type DiscoverCategory = 'All' | 'High protein' | 'Quick' | 'Vegetarian';

export interface DiscoverRecipe {
  id: string;
  name: string;
  category: Exclude<DiscoverCategory, 'All'>;
  servings: number;
  prepMinutes: number;
  kcalPerServing: number;
  proteinPerServing: number;
  carbsPerServing: number;
  fatPerServing: number;
  fibrePerServing: number;
  ingredients: RecipeIngredient[];
  instructions: string;
}

export const COMMON_FOODS: CatalogFood[] = [
  {
    id: 'cat-chicken-breast',
    name: 'Grilled chicken breast',
    serving: '150 g',
    kcal: 248,
    protein: 46,
    carbs: 0,
    fat: 5,
    fibre: 0,
    verified: true,
    keywords: ['chicken', 'chicken breast', 'poultry'],
  },
  {
    id: 'cat-boiled-eggs',
    name: 'Boiled eggs',
    serving: '2 large',
    kcal: 156,
    protein: 13,
    carbs: 1,
    fat: 11,
    fibre: 0,
    verified: true,
    keywords: ['egg', 'eggs', 'boiled egg'],
  },
  {
    id: 'cat-salmon',
    name: 'Atlantic salmon fillet',
    serving: '150 g',
    kcal: 312,
    protein: 34,
    carbs: 0,
    fat: 19,
    fibre: 0,
    verified: true,
    keywords: ['salmon', 'fish'],
  },
  {
    id: 'cat-greek-yogurt',
    name: 'Greek yogurt (2%)',
    serving: '170 g',
    kcal: 130,
    protein: 18,
    carbs: 7,
    fat: 3,
    fibre: 0,
    verified: true,
    keywords: ['yogurt', 'greek yogurt', 'curd', 'dahi'],
  },
  {
    id: 'cat-whey',
    name: 'Whey protein isolate',
    serving: '1 scoop (30 g)',
    kcal: 120,
    protein: 24,
    carbs: 3,
    fat: 1,
    fibre: 0,
    verified: true,
    keywords: ['whey', 'protein powder', 'protein shake'],
  },
  {
    id: 'cat-paneer',
    name: 'Paneer (cottage cheese)',
    serving: '100 g',
    kcal: 265,
    protein: 18,
    carbs: 4,
    fat: 20,
    fibre: 0,
    verified: true,
    keywords: ['paneer', 'cottage cheese'],
  },
  {
    id: 'cat-tofu',
    name: 'Firm tofu',
    serving: '150 g',
    kcal: 180,
    protein: 19,
    carbs: 4,
    fat: 10,
    fibre: 2,
    verified: true,
    keywords: ['tofu', 'bean curd'],
  },
  {
    id: 'cat-soya-chunks',
    name: 'Soya chunks',
    serving: '50 g',
    kcal: 173,
    protein: 26,
    carbs: 16,
    fat: 1,
    fibre: 6,
    verified: false,
    keywords: ['soya', 'soy', 'soya chunks'],
  },
  {
    id: 'cat-oats',
    name: 'Rolled oats',
    serving: '1 cup (80 g)',
    kcal: 307,
    protein: 11,
    carbs: 54,
    fat: 5,
    fibre: 8,
    verified: true,
    keywords: ['oat', 'oats', 'oatmeal'],
  },
  {
    id: 'cat-rice',
    name: 'Cooked basmati rice',
    serving: '1 cup (160 g)',
    kcal: 210,
    protein: 4,
    carbs: 45,
    fat: 1,
    fibre: 1,
    verified: true,
    keywords: ['rice', 'basmati', 'jasmine rice', 'white rice'],
  },
  {
    id: 'cat-quinoa',
    name: 'Cooked quinoa',
    serving: '1 cup (185 g)',
    kcal: 222,
    protein: 8,
    carbs: 39,
    fat: 4,
    fibre: 5,
    verified: true,
    keywords: ['quinoa'],
  },
  {
    id: 'cat-roti',
    name: 'Whole wheat roti',
    serving: '1 medium (40 g)',
    kcal: 110,
    protein: 4,
    carbs: 22,
    fat: 1,
    fibre: 3,
    verified: true,
    keywords: ['roti', 'chapati', 'flatbread'],
  },
  {
    id: 'cat-sourdough',
    name: 'Sourdough toast',
    serving: '1 slice (45 g)',
    kcal: 120,
    protein: 4,
    carbs: 24,
    fat: 1,
    fibre: 2,
    verified: true,
    keywords: ['bread', 'sourdough', 'toast'],
  },
  {
    id: 'cat-potato',
    name: 'Potato, boiled',
    serving: '1 medium (170 g)',
    kcal: 164,
    protein: 4,
    carbs: 37,
    fat: 0,
    fibre: 3,
    verified: true,
    keywords: ['potato', 'potatoes'],
  },
  {
    id: 'cat-ragi',
    name: 'Ragi mudde',
    serving: '65 g',
    kcal: 236,
    protein: 5,
    carbs: 49,
    fat: 1,
    fibre: 4,
    verified: false,
    keywords: ['ragi', 'mudde', 'millet'],
  },
  {
    id: 'cat-banana',
    name: 'Banana',
    serving: '1 medium (118 g)',
    kcal: 105,
    protein: 1,
    carbs: 27,
    fat: 0,
    fibre: 3,
    verified: true,
    keywords: ['banana'],
  },
  {
    id: 'cat-blueberries',
    name: 'Blueberries',
    serving: '100 g',
    kcal: 57,
    protein: 1,
    carbs: 14,
    fat: 0,
    fibre: 2,
    verified: true,
    keywords: ['berry', 'berries', 'blueberries', 'strawberries'],
  },
  {
    id: 'cat-spinach',
    name: 'Baby spinach & greens',
    serving: '100 g',
    kcal: 23,
    protein: 3,
    carbs: 4,
    fat: 0,
    fibre: 2,
    verified: true,
    keywords: ['spinach', 'greens', 'salad', 'lettuce', 'kale'],
  },
  {
    id: 'cat-avocado',
    name: 'Avocado',
    serving: '1/2 medium (75 g)',
    kcal: 120,
    protein: 2,
    carbs: 6,
    fat: 11,
    fibre: 5,
    verified: true,
    keywords: ['avocado'],
  },
  {
    id: 'cat-olive-oil',
    name: 'Extra virgin olive oil',
    serving: '1 tbsp (15 ml)',
    kcal: 119,
    protein: 0,
    carbs: 0,
    fat: 14,
    fibre: 0,
    verified: true,
    keywords: ['olive oil', 'oil', 'ghee', 'butter'],
  },
  {
    id: 'cat-peanut-butter',
    name: 'Natural peanut butter',
    serving: '1 tbsp (16 g)',
    kcal: 95,
    protein: 4,
    carbs: 3,
    fat: 8,
    fibre: 1,
    verified: true,
    keywords: ['peanut butter', 'almond butter', 'nut butter'],
  },
  {
    id: 'cat-almonds',
    name: 'Roasted almonds',
    serving: '28 g',
    kcal: 164,
    protein: 6,
    carbs: 6,
    fat: 14,
    fibre: 4,
    verified: true,
    keywords: ['almond', 'almonds', 'nuts', 'walnuts'],
  },
  {
    id: 'cat-milk',
    name: 'Milk, whole',
    serving: '1 cup (240 ml)',
    kcal: 149,
    protein: 8,
    carbs: 12,
    fat: 8,
    fibre: 0,
    verified: true,
    keywords: ['milk', 'whole milk', 'skim milk'],
  },
  {
    id: 'cat-banana-milkshake',
    name: 'Banana milkshake',
    serving: '1 regular',
    kcal: 390,
    protein: 12,
    carbs: 64,
    fat: 9,
    fibre: 3,
    verified: true,
    keywords: ['milkshake', 'smoothie'],
  },
];

export const DISCOVER_RECIPES: DiscoverRecipe[] = [
  {
    id: 'disc-protein-pancakes',
    name: 'Oat & whey protein pancakes',
    category: 'High protein',
    servings: 2,
    prepMinutes: 15,
    kcalPerServing: 315,
    proteinPerServing: 28,
    carbsPerServing: 36,
    fatPerServing: 6,
    fibrePerServing: 5,
    ingredients: [
      { id: 'dp-1', name: 'Rolled oats', amount: '1 cup (80 g)', kcal: 307, protein: 11, carbs: 54, fat: 5, fibre: 8 },
      { id: 'dp-2', name: 'Whey protein isolate', amount: '1.5 scoops', kcal: 180, protein: 36, carbs: 4, fat: 2, fibre: 0 },
      { id: 'dp-3', name: 'Egg whites & 1 whole egg', amount: '2 eggs', kcal: 95, protein: 11, carbs: 1, fat: 5, fibre: 0 },
      { id: 'dp-4', name: 'Banana, mashed', amount: '1/2 medium', kcal: 52, protein: 0, carbs: 14, fat: 0, fibre: 2 },
    ],
    instructions: 'Blend oats, whey, eggs, and mashed banana until smooth, then cook 2 minutes per side on a non-stick pan.',
  },
  {
    id: 'disc-chicken-quinoa-bowl',
    name: 'Herb chicken & quinoa power bowl',
    category: 'High protein',
    servings: 2,
    prepMinutes: 25,
    kcalPerServing: 495,
    proteinPerServing: 48,
    carbsPerServing: 44,
    fatPerServing: 14,
    fibrePerServing: 8,
    ingredients: [
      { id: 'cq-1', name: 'Grilled chicken breast', amount: '300 g', kcal: 496, protein: 92, carbs: 0, fat: 10, fibre: 0 },
      { id: 'cq-2', name: 'Cooked quinoa', amount: '2 cups', kcal: 444, protein: 16, carbs: 78, fat: 8, fibre: 10 },
      { id: 'cq-3', name: 'Avocado', amount: '1/2 medium', kcal: 120, protein: 2, carbs: 6, fat: 11, fibre: 5 },
      { id: 'cq-4', name: 'Baby spinach & lemon', amount: '100 g', kcal: 24, protein: 3, carbs: 4, fat: 0, fibre: 2 },
    ],
    instructions: 'Toss warm quinoa with spinach and lemon juice, then top with sliced grilled chicken and avocado.',
  },
  {
    id: 'disc-paneer-bhurji',
    name: 'Spiced paneer bhurji scramble',
    category: 'Vegetarian',
    servings: 2,
    prepMinutes: 15,
    kcalPerServing: 345,
    proteinPerServing: 21,
    carbsPerServing: 10,
    fatPerServing: 24,
    fibrePerServing: 3,
    ingredients: [
      { id: 'pb-1', name: 'Crumbled paneer', amount: '200 g', kcal: 530, protein: 36, carbs: 8, fat: 40, fibre: 0 },
      { id: 'pb-2', name: 'Onion, tomato & bell pepper', amount: '180 g', kcal: 68, protein: 2, carbs: 14, fat: 0, fibre: 4 },
      { id: 'pb-3', name: 'Olive oil & spices', amount: '2 tsp', kcal: 90, protein: 0, carbs: 0, fat: 10, fibre: 1 },
    ],
    instructions: 'Saute onions, tomatoes, turmeric, and cumin in oil for 4 minutes, then fold in crumbled paneer until warm.',
  },
  {
    id: 'disc-overnight-oats',
    name: 'Berry chia overnight oats',
    category: 'Quick',
    servings: 1,
    prepMinutes: 5,
    kcalPerServing: 385,
    proteinPerServing: 22,
    carbsPerServing: 52,
    fatPerServing: 9,
    fibrePerServing: 10,
    ingredients: [
      { id: 'oo-1', name: 'Rolled oats', amount: '50 g', kcal: 192, protein: 7, carbs: 34, fat: 3, fibre: 5 },
      { id: 'oo-2', name: 'Greek yogurt (2%)', amount: '120 g', kcal: 92, protein: 13, carbs: 5, fat: 2, fibre: 0 },
      { id: 'oo-3', name: 'Blueberries & chia seeds', amount: '80 g', kcal: 101, protein: 2, carbs: 13, fat: 4, fibre: 5 },
    ],
    instructions: 'Stir oats, Greek yogurt, and a splash of milk in a jar, top with blueberries and chia, and chill overnight.',
  },
  {
    id: 'disc-salmon-rice',
    name: 'Sesame seared salmon & rice',
    category: 'High protein',
    servings: 2,
    prepMinutes: 20,
    kcalPerServing: 535,
    proteinPerServing: 39,
    carbsPerServing: 48,
    fatPerServing: 20,
    fibrePerServing: 3,
    ingredients: [
      { id: 'sr-1', name: 'Atlantic salmon fillet', amount: '300 g', kcal: 624, protein: 68, carbs: 0, fat: 38, fibre: 0 },
      { id: 'sr-2', name: 'Cooked basmati rice', amount: '2 cups', kcal: 420, protein: 8, carbs: 90, fat: 2, fibre: 2 },
      { id: 'sr-3', name: 'Cucumber, soy & sesame', amount: '120 g', kcal: 46, protein: 2, carbs: 6, fat: 2, fibre: 3 },
    ],
    instructions: 'Sear salmon skin-side down for 4 minutes per side, glaze with soy, and serve over warm basmati rice.',
  },
  {
    id: 'disc-veg-khichdi',
    name: 'Comfort moong dal & veg khichdi',
    category: 'Vegetarian',
    servings: 3,
    prepMinutes: 25,
    kcalPerServing: 360,
    proteinPerServing: 14,
    carbsPerServing: 58,
    fatPerServing: 7,
    fibrePerServing: 8,
    ingredients: [
      { id: 'vk-1', name: 'Rice & yellow moong dal', amount: '220 g dry', kcal: 780, protein: 34, carbs: 148, fat: 3, fibre: 16 },
      { id: 'vk-2', name: 'Mixed carrots, peas & spinach', amount: '200 g', kcal: 110, protein: 7, carbs: 20, fat: 1, fibre: 8 },
      { id: 'vk-3', name: 'Ghee & cumin tempering', amount: '1.5 tbsp', kcal: 190, protein: 0, carbs: 0, fat: 18, fibre: 0 },
    ],
    instructions: 'Pressure cook washed rice, moong dal, and diced veggies with turmeric for 3 whistles, then finish with cumin ghee.',
  },
  {
    id: 'disc-tofu-stirfry',
    name: 'Crispy garlic tofu stir-fry',
    category: 'Vegetarian',
    servings: 2,
    prepMinutes: 18,
    kcalPerServing: 350,
    proteinPerServing: 23,
    carbsPerServing: 34,
    fatPerServing: 13,
    fibrePerServing: 6,
    ingredients: [
      { id: 'tf-1', name: 'Firm tofu, cubed', amount: '300 g', kcal: 360, protein: 38, carbs: 8, fat: 20, fibre: 4 },
      { id: 'tf-2', name: 'Cooked rice & broccoli', amount: '280 g', kcal: 245, protein: 8, carbs: 56, fat: 1, fibre: 7 },
      { id: 'tf-3', name: 'Sesame oil & garlic soy glaze', amount: '1 tbsp', kcal: 105, protein: 1, carbs: 4, fat: 9, fibre: 0 },
    ],
    instructions: 'Pan-crisp pressed tofu cubes, toss with steamed broccoli and garlic soy glaze, and serve alongside rice.',
  },
  {
    id: 'disc-egg-avo-toast',
    name: 'Sourdough avocado & soft-boiled eggs',
    category: 'Quick',
    servings: 1,
    prepMinutes: 10,
    kcalPerServing: 410,
    proteinPerServing: 19,
    carbsPerServing: 32,
    fatPerServing: 22,
    fibrePerServing: 7,
    ingredients: [
      { id: 'ea-1', name: 'Sourdough toast', amount: '1 slice (45 g)', kcal: 120, protein: 4, carbs: 24, fat: 1, fibre: 2 },
      { id: 'ea-2', name: 'Boiled eggs', amount: '2 large', kcal: 156, protein: 13, carbs: 1, fat: 11, fibre: 0 },
      { id: 'ea-3', name: 'Avocado, mashed with chili flakes', amount: '1/2 medium', kcal: 120, protein: 2, carbs: 6, fat: 11, fibre: 5 },
    ],
    instructions: 'Toast sourdough until golden, spread mashed avocado with lemon and chili flakes, and top with halved 7-minute eggs.',
  },
];

export const IMPORT_SAMPLE_RECIPES: Array<{
  label: string;
  url: string;
  servings: number;
  ingredientsText: string;
}> = [
  {
    label: 'High-protein paneer bowl',
    url: 'https://calothrix.recipes/high-protein-paneer-rice-bowl',
    servings: 2,
    ingredientsText: '200g paneer\n2 cups cooked basmati rice\n100g baby spinach\n1 tbsp olive oil',
  },
  {
    label: 'Post-workout oat smoothie',
    url: 'https://calothrix.recipes/banana-whey-oat-smoothie',
    servings: 1,
    ingredientsText: '1 cup rolled oats\n1 scoop whey protein\n1 banana\n1 cup whole milk\n1 tbsp peanut butter',
  },
];

function extractNumericQuantity(line: string): { multiplier: number; amountLabel: string; remainder: string } {
  const gramMatch = line.match(/^(\d+(?:\.\d+)?)\s*(g|gram|grams|ml)\b\s*(?:of\s+)?(.+)$/i);
  if (gramMatch) {
    const qty = parseFloat(gramMatch[1]);
    const unit = gramMatch[2].toLowerCase();
    return {
      multiplier: Math.max(0.25, Math.min(6, qty / 100)),
      amountLabel: `${qty} ${unit === 'ml' ? 'ml' : 'g'}`,
      remainder: gramMatch[3].trim(),
    };
  }

  const unitMatch = line.match(
    /^(\d+(?:\.\d+)?|1\/2|1\/4|3\/4)\s*(cups?|tbsp|tsp|scoops?|slices?|eggs?|medium|large|pcs?)?\s*(?:of\s+)?(.+)$/i
  );
  if (unitMatch) {
    const rawNum = unitMatch[1];
    const parsedNum =
      rawNum === '1/2'
        ? 0.5
        : rawNum === '1/4'
        ? 0.25
        : rawNum === '3/4'
        ? 0.75
        : parseFloat(rawNum) || 1;
    const unit = unitMatch[2]?.trim() ?? '';
    return {
      multiplier: Math.max(0.25, Math.min(6, parsedNum)),
      amountLabel: unit ? `${rawNum} ${unit}` : `${rawNum} serving`,
      remainder: unitMatch[3].trim(),
    };
  }

  return {
    multiplier: 1,
    amountLabel: '1 serving',
    remainder: line.trim(),
  };
}

function deriveTitleFromUrl(urlRaw: string): string {
  const trimmed = urlRaw.trim();
  if (!trimmed) return '';
  if (!trimmed.includes('/') && !trimmed.includes('.')) {
    return trimmed;
  }
  try {
    const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProto);
    const segments = parsed.pathname.split('/').filter(Boolean);
    const lastSeg = segments[segments.length - 1] ?? parsed.hostname;
    const cleaned = lastSeg
      .replace(/\.(html?|php|aspx)$/i, '')
      .replace(/[-_]+/g, ' ')
      .trim();
    if (!cleaned) return '';
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  } catch {
    return trimmed.replace(/https?:\/\//i, '').split('/')[0] ?? '';
  }
}

export function parseImportedRecipe(input: {
  urlOrTitle?: string;
  rawIngredients: string;
  servings?: number;
}): {
  title: string;
  servings: number;
  ingredients: RecipeIngredient[];
} {
  const derivedTitle = deriveTitleFromUrl(input.urlOrTitle ?? '');
  const lines = input.rawIngredients
    .split(/[\n,;]+/)
    .map((line) => line.replace(/^[-*•\d.)]+\s*/, '').trim())
    .filter(Boolean);

  const ingredients: RecipeIngredient[] = lines.map((line, index) => {
    const { multiplier, amountLabel, remainder } = extractNumericQuantity(line);
    const lowerLine = line.toLowerCase();
    const matched = COMMON_FOODS.find((food) =>
      food.keywords.some((kw) => lowerLine.includes(kw))
    );

    if (matched) {
      // If user wrote e.g. "200g paneer" and base serving is 100g, multiplier is ~2
      const scale =
        amountLabel.endsWith(' g') || amountLabel.endsWith(' ml')
          ? Math.max(0.3, Math.min(5, multiplier))
          : Math.max(0.4, Math.min(4, multiplier));
      return {
        id: `imp-${Date.now()}-${index}`,
        name: remainder ? remainder.charAt(0).toUpperCase() + remainder.slice(1) : matched.name,
        amount: amountLabel,
        kcal: Math.round(matched.kcal * scale),
        protein: Math.round(matched.protein * scale),
        carbs: Math.round(matched.carbs * scale),
        fat: Math.round(matched.fat * scale),
        fibre: Math.round(matched.fibre * scale),
      };
    }

    const cleanName = (remainder || line).trim();
    return {
      id: `imp-${Date.now()}-${index}`,
      name: cleanName.charAt(0).toUpperCase() + cleanName.slice(1),
      amount: amountLabel,
      kcal: Math.round(110 * multiplier),
      protein: Math.round(5 * multiplier),
      carbs: Math.round(14 * multiplier),
      fat: Math.round(4 * multiplier),
      fibre: Math.round(2 * multiplier),
    };
  });

  const fallbackTitle =
    derivedTitle ||
    (ingredients[0] ? `${ingredients[0].name} recipe` : 'Imported homemade recipe');

  return {
    title: fallbackTitle,
    servings: Math.max(1, input.servings ?? 2),
    ingredients,
  };
}
