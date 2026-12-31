export interface NormalizedFoodScanItem {
  name: string;
  serving: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
}

export interface NormalizedFoodScanMeal {
  name: string;
  brand: string;
  serving: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  ingredientsSummary: string;
  items: NormalizedFoodScanItem[];
}

export interface OpenFoodFactsLookupResult {
  barcode: string;
  meal: NormalizedFoodScanMeal;
  productImageUrl?: string;
}

function toStr(value: unknown, fallback = ''): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed || fallback;
  }
  return fallback;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function parseServingQuantityFromText(serving: string): number | null {
  if (!serving) return null;
  const parenMatch = serving.match(/\((\d+(?:\.\d+)?)\s*(?:g|gr|ml)\b/i);
  if (parenMatch) {
    const val = Number(parenMatch[1]);
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  const directMatch = serving.match(/\b(\d+(?:\.\d+)?)\s*(?:g|gr|ml)\b/i);
  if (directMatch) {
    const val = Number(directMatch[1]);
    return Number.isFinite(val) && val > 0 ? val : null;
  }
  return null;
}

export function getBarcodeLookupCandidates(rawBarcode: string): string[] {
  const digits = rawBarcode.replace(/[^\d]/g, '');
  if (digits.length < 6 || digits.length > 18) return [];
  const candidates = [digits];
  if (digits.length === 12) {
    candidates.push(`0${digits}`);
  } else if (digits.length === 13 && digits.startsWith('0')) {
    candidates.push(digits.slice(1));
  }
  return candidates;
}

export function parseOpenFoodFactsProduct(
  product: Record<string, unknown>,
  barcode: string
): OpenFoodFactsLookupResult | null {
  const n = (product.nutriments && typeof product.nutriments === 'object'
    ? (product.nutriments as Record<string, unknown>)
    : {}) as Record<string, unknown>;

  const name =
    toStr(product.product_name_en) ||
    toStr(product.product_name) ||
    toStr(product.generic_name) ||
    '';
  if (!name) return null;

  const brandRaw = toStr(product.brands, 'Packaged food');
  const brand = brandRaw.split(',')[0]?.trim() || 'Packaged food';

  let serving = toStr(product.serving_size, '');
  const rawSq = toFiniteNumber(product.serving_quantity);
  const parsedSq = parseServingQuantityFromText(serving);
  const effectiveQty = rawSq ?? parsedSq;
  const scale = effectiveQty !== null && effectiveQty > 0 && effectiveQty <= 2000 ? effectiveQty / 100 : 1;

  if (!serving) {
    serving =
      effectiveQty !== null && effectiveQty > 0 && effectiveQty <= 2000
        ? `${Math.round(effectiveQty)} g`
        : '100 g';
  }

  const kcalServing =
    toFiniteNumber(n['energy-kcal_serving']) ??
    (toFiniteNumber(n['energy-kj_serving']) !== null
      ? Number(n['energy-kj_serving']) / 4.184
      : null) ??
    (toFiniteNumber(n['energy_serving']) !== null
      ? Number(n['energy_serving']) / 4.184
      : null);

  const kcal100 =
    toFiniteNumber(n['energy-kcal_100g']) ??
    (toFiniteNumber(n['energy-kj_100g']) !== null
      ? Number(n['energy-kj_100g']) / 4.184
      : null) ??
    (toFiniteNumber(n['energy_100g']) !== null
      ? Number(n['energy_100g']) / 4.184
      : null);

  const protein100Raw = toFiniteNumber(n['proteins_100g']);
  const carbs100Raw = toFiniteNumber(n['carbohydrates_100g']);
  const fat100Raw = toFiniteNumber(n['fat_100g']);
  const fibre100Raw = toFiniteNumber(n['fiber_100g']);

  const kcal = kcalServing ?? (kcal100 !== null ? kcal100 * scale : null);
  const protein =
    toFiniteNumber(n['proteins_serving']) ??
    (protein100Raw !== null ? protein100Raw * scale : null);
  const carbs =
    toFiniteNumber(n['carbohydrates_serving']) ??
    (carbs100Raw !== null ? carbs100Raw * scale : null);
  const fat =
    toFiniteNumber(n['fat_serving']) ??
    (fat100Raw !== null ? fat100Raw * scale : null);
  const fibre =
    toFiniteNumber(n['fiber_serving']) ??
    (fibre100Raw !== null ? fibre100Raw * scale : null);

  if (kcal === null && protein === null && carbs === null && fat === null) {
    return null;
  }

  const safeP = Math.max(0, Math.round(protein ?? 0));
  const safeC = Math.max(0, Math.round(carbs ?? 0));
  const safeF = Math.max(0, Math.round(fat ?? 0));
  const safeFib = Math.max(0, Math.round(fibre ?? 0));
  const computedKcal = safeP * 4 + safeC * 4 + safeF * 9;
  const safeKcal = Math.max(0, Math.round(kcal ?? computedKcal));

  const safeServing = serving || '1 serving';
  const ingredientsSummary =
    toStr(product.ingredients_text_en) || toStr(product.ingredients_text) || '';
  const rawImg =
    toStr(product.image_front_small_url) || toStr(product.image_front_url) || '';
  const productImageUrl = /^https?:\/\//i.test(rawImg) ? rawImg : undefined;

  return {
    barcode,
    productImageUrl,
    meal: {
      name,
      brand,
      serving: safeServing,
      kcal: safeKcal,
      protein: safeP,
      carbs: safeC,
      fat: safeF,
      fibre: safeFib,
      ingredientsSummary,
      items: [
        {
          name,
          serving: safeServing,
          kcal: safeKcal,
          protein: safeP,
          carbs: safeC,
          fat: safeF,
          fibre: safeFib,
        },
      ],
    },
  };
}

export async function fetchOpenFoodFactsProductFromApi(
  rawBarcode: string
): Promise<OpenFoodFactsLookupResult | null> {
  const candidates = getBarcodeLookupCandidates(rawBarcode);
  if (candidates.length === 0) return null;

  for (const candidate of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7_500);
    try {
      const response = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(candidate)}.json`,
        {
          headers: {
            'User-Agent': 'Calothrix/1.0 (Nutrition Scanner)',
          },
          signal: controller.signal,
        }
      );
      if (!response.ok) continue;
      const data = (await response.json().catch(() => null)) as {
        status?: number;
        product?: Record<string, unknown>;
      } | null;
      if (!data || data.status !== 1 || !data.product) continue;

      const parsed = parseOpenFoodFactsProduct(data.product, candidate);
      if (parsed) return parsed;
    } catch {
      // Try next barcode candidate (e.g. UPC-A -> 0-prefixed EAN-13)
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}
