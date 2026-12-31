import chickenBowlImg from '../assets/images/recipe_chicken_bowl_1797873043672.jpg';
import yogurtBerryImg from '../assets/images/recipe_yogurt_berry_1797873044354.jpg';
import salmonGreensImg from '../assets/images/recipe_salmon_greens_1797873044479.jpg';
import avocadoEggImg from '../assets/images/recipe_avocado_egg_1797873045552.jpg';
import beefTacosImg from '../assets/images/recipe_beef_tacos_1797873043822.jpg';
import bananaOatImg from '../assets/images/recipe_banana_oat_1797873044616.jpg';
import type { CoachRecipeCategory } from '../types/coach';
import type { MealSlot } from '../types/calothrix';

export const RECIPE_IMAGES = {
  chickenBowl: chickenBowlImg,
  yogurtBerry: yogurtBerryImg,
  salmonGreens: salmonGreensImg,
  avocadoEgg: avocadoEggImg,
  beefTacos: beefTacosImg,
  bananaOat: bananaOatImg,
} as const;

export const RECIPE_GALLERY_OPTIONS: Array<{
  id: string;
  label: string;
  url: string;
}> = [
  { id: 'chicken-bowl', label: 'Chicken Bowl', url: chickenBowlImg },
  { id: 'yogurt-berry', label: 'Yogurt Bowl', url: yogurtBerryImg },
  { id: 'salmon-greens', label: 'Salmon Plate', url: salmonGreensImg },
  { id: 'avocado-egg', label: 'Eggs & Toast', url: avocadoEggImg },
  { id: 'beef-tacos', label: 'Protein Tacos', url: beefTacosImg },
  { id: 'banana-oat', label: 'Oat Loaf', url: bananaOatImg },
];

export const COACH_RECIPE_CATEGORIES: ReadonlyArray<{
  id: CoachRecipeCategory;
  label: string;
}> = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'dinner', label: 'Dinner' },
  { id: 'snack', label: 'Snacks' },
];

export const COACH_RECIPE_CATEGORY_LABEL: Record<CoachRecipeCategory, string> = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
  snack: 'Snacks',
};

export function normalizeCoachRecipeCategory(
  raw: unknown,
  hintText?: string
): CoachRecipeCategory {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (val === 'breakfast') return 'breakfast';
  if (val === 'lunch') return 'lunch';
  if (val === 'dinner') return 'dinner';
  if (val === 'snack' || val === 'snacks') return 'snack';
  const hint = (hintText ?? '').toLowerCase();
  if (hint.includes('dinner') || hint.includes('supper')) return 'dinner';
  if (hint.includes('breakfast') || hint.includes('morning')) return 'breakfast';
  if (hint.includes('snack')) return 'snack';
  return 'lunch';
}

export function matchSeedRecipeImage(
  idOrName?: string,
  category?: CoachRecipeCategory | 'lunch-dinner'
): string | undefined {
  const key = (idOrName ?? '').toLowerCase();
  if (key.includes('cr-1') || key.includes('chicken') || key.includes('peri-peri')) {
    return chickenBowlImg;
  }
  if (key.includes('cr-2') || key.includes('yogurt') || key.includes('berry') || key.includes('tr-b-1')) {
    return yogurtBerryImg;
  }
  if (key.includes('cr-3') || key.includes('salmon') || key.includes('fish')) {
    return salmonGreensImg;
  }
  if (
    key.includes('cr-4') ||
    key.includes('cr-8') ||
    key.includes('avocado') ||
    key.includes('egg') ||
    key.includes('sourdough') ||
    key.includes('toast') ||
    key.includes('rice cake') ||
    key.includes('tr-4') ||
    key.includes('tr-b-3')
  ) {
    return avocadoEggImg;
  }
  if (key.includes('cr-5') || key.includes('beef') || key.includes('taco') || key.includes('wrap')) {
    return beefTacosImg;
  }
  if (
    key.includes('cr-6') ||
    key.includes('banana') ||
    key.includes('oat') ||
    key.includes('loaf') ||
    key.includes('tr-b-2')
  ) {
    return bananaOatImg;
  }
  if (category === 'breakfast') return yogurtBerryImg;
  if (category === 'snack') return bananaOatImg;
  if (category === 'dinner') return salmonGreensImg;
  if (category === 'lunch' || category === 'lunch-dinner') return chickenBowlImg;
  return undefined;
}

export function normalizeExternalHttpUrl(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withProtocol = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : trimmed.includes('.')
    ? `https://${trimmed}`
    : '';
  if (!withProtocol) return null;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function extractYouTubeVideoId(raw?: string): string | null {
  const normalized = normalizeExternalHttpUrl(raw);
  if (!normalized) return null;
  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
    if (host === 'youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0];
      return seg || null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname === '/watch') {
        return parsed.searchParams.get('v');
      }
      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts[0] === 'shorts' || parts[0] === 'embed' || parts[0] === 'live') {
        return parts[1] || null;
      }
    }
    return null;
  } catch {
    return null;
  }
}

const ALLOWED_IMAGE_EXT_RE = /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp)$/i;
const ALLOWED_CERT_EXT_RE = /\.(pdf|jpe?g|png|webp|gif|heic|heif|avif)$/i;

export function isAllowedImageFile(file: Pick<File, 'type' | 'name'>): boolean {
  const type = (file.type || '').trim().toLowerCase();
  if (type.startsWith('image/')) return true;
  if (!type || type === 'application/octet-stream') {
    return ALLOWED_IMAGE_EXT_RE.test((file.name || '').trim());
  }
  return false;
}

export function isAllowedCertificateFile(file: Pick<File, 'type' | 'name'>): boolean {
  const type = (file.type || '').trim().toLowerCase();
  if (type === 'application/pdf' || type.startsWith('image/')) return true;
  if (!type || type === 'application/octet-stream') {
    return ALLOWED_CERT_EXT_RE.test((file.name || '').trim());
  }
  return false;
}

export function compressRecipeImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!isAllowedImageFile(file)) {
      reject(new Error('Please choose a valid image file.'));
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      reject(new Error('Choose an image under 12 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Empty image data.'));
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported image format.'));
      img.onload = () => {
        const maxSide = 900;
        let width = img.width;
        let height = img.height;
        if (width > maxSide || height > maxSide) {
          if (width >= height) {
            height = Math.round((height * maxSide) / width);
            width = maxSide;
          } else {
            width = Math.round((width * maxSide) / height);
            height = maxSide;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export function slotToRecipeCategory(slot: MealSlot): CoachRecipeCategory {
  if (slot === 'breakfast') return 'breakfast';
  if (slot === 'lunch') return 'lunch';
  if (slot === 'dinner') return 'dinner';
  return 'snack';
}

export function recipeCategoryToSlot(
  category: CoachRecipeCategory | string | undefined,
  hintText?: string
): MealSlot {
  const norm = normalizeCoachRecipeCategory(category, hintText);
  if (norm === 'breakfast') return 'breakfast';
  if (norm === 'lunch') return 'lunch';
  if (norm === 'dinner') return 'dinner';
  return 'snack';
}

export function resolvePrescribedMealWithRecipe<
  TMeal extends {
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
  },
  TRecipe extends {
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
  },
>(meal: TMeal, recipes: TRecipe[] = []): TMeal {
  const normTitle = meal.title.trim().toLowerCase();
  const matched =
    (meal.recipeId ? recipes.find((r) => r.id === meal.recipeId) : undefined) ??
    recipes.find((r) => r.name.trim().toLowerCase() === normTitle);

  const fallbackCategory = matched?.category ?? slotToRecipeCategory(meal.slot);
  const isSeedEntry =
    meal.id.startsWith('pm-cut-') ||
    meal.id.startsWith('pm-bulk-') ||
    meal.id.startsWith('pm-maint-') ||
    Boolean(meal.recipeId?.startsWith('cr-')) ||
    Boolean(matched?.id.startsWith('cr-'));
  const resolvedImage =
    meal.imageUrl !== undefined
      ? meal.imageUrl
      : matched?.imageUrl !== undefined
      ? matched.imageUrl
      : matchSeedRecipeImage(
          `${meal.recipeId ?? ''} ${meal.title}`,
          isSeedEntry ? fallbackCategory : undefined
        );

  return {
    ...meal,
    recipeId: meal.recipeId ?? matched?.id,
    imageUrl: resolvedImage,
    prepMinutes: meal.prepMinutes ?? matched?.prepMinutes ?? 15,
    serving: meal.serving ?? matched?.serving ?? '1 meal',
    prepSteps:
      meal.prepSteps && meal.prepSteps.length > 0
        ? meal.prepSteps
        : matched?.prepSteps,
    youtubeUrl: meal.youtubeUrl ?? matched?.youtubeUrl,
    coachTip: meal.coachTip ?? matched?.coachNote,
  };
}

