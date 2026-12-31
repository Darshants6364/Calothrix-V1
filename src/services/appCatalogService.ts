import { useEffect, useState } from 'react';
import {
  APP_CONFIG_DEFAULT,
  EXERCISES_CATALOG_DEFAULT,
  FOODS_CATALOG_DEFAULT,
  PLANS_CATALOG_DEFAULT,
  type AppConfigCatalogPayload,
  type ExercisesCatalogPayload,
  type FoodsCatalogPayload,
  type PlansCatalogPayload,
} from '../data/appCatalogDefaults';
import { apiUrl } from '../utils/apiUrl';

const STORAGE_PREFIX = 'calothrix_catalog_cache_v1_';
const CACHE_TTL_MS = 10 * 60 * 1000;

interface CachedEntry<T> {
  fetchedAt: number;
  data: T;
}

const memoryCache: {
  plans?: CachedEntry<PlansCatalogPayload>;
  foods?: CachedEntry<FoodsCatalogPayload>;
  exercises?: CachedEntry<ExercisesCatalogPayload>;
  config?: CachedEntry<AppConfigCatalogPayload>;
} = {};

const inFlight: Partial<Record<'plans' | 'foods' | 'exercises' | 'config', Promise<unknown>>> = {};

function readStoredCatalog<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${key}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as CachedEntry<T>;
    if (parsed && typeof parsed === 'object' && parsed.data) {
      return parsed.data;
    }
  } catch {
    // Ignore storage read errors in restricted WebViews
  }
  return fallback;
}

function writeStoredCatalog<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: CachedEntry<T> = { fetchedAt: Date.now(), data };
    window.localStorage.setItem(`${STORAGE_PREFIX}${key}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

async function fetchCatalogEndpoint<T>(
  key: 'plans' | 'foods' | 'exercises' | 'config',
  endpoint: string,
  fallback: T
): Promise<T> {
  const existing = memoryCache[key] as CachedEntry<T> | undefined;
  if (existing && Date.now() - existing.fetchedAt < CACHE_TTL_MS) {
    return existing.data;
  }

  const running = inFlight[key] as Promise<T> | undefined;
  if (running) return running;

  const task = (async () => {
    try {
      const res = await fetch(apiUrl(endpoint));
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as T;
      if (json && typeof json === 'object') {
        const entry: CachedEntry<T> = { fetchedAt: Date.now(), data: json };
        (memoryCache as Record<string, CachedEntry<unknown>>)[key] = entry;
        writeStoredCatalog(key, json);
        return json;
      }
    } catch {
      // Offline / Capacitor initial fallback
    } finally {
      delete inFlight[key];
    }
    return readStoredCatalog(key, fallback);
  })();

  inFlight[key] = task;
  return task;
}

export function getCachedPlansCatalog(): PlansCatalogPayload {
  return memoryCache.plans?.data ?? readStoredCatalog('plans', PLANS_CATALOG_DEFAULT);
}

export function getCachedFoodsCatalog(): FoodsCatalogPayload {
  return memoryCache.foods?.data ?? readStoredCatalog('foods', FOODS_CATALOG_DEFAULT);
}

export function getCachedExercisesCatalog(): ExercisesCatalogPayload {
  return memoryCache.exercises?.data ?? readStoredCatalog('exercises', EXERCISES_CATALOG_DEFAULT);
}

export function getCachedAppConfigCatalog(): AppConfigCatalogPayload {
  return memoryCache.config?.data ?? readStoredCatalog('config', APP_CONFIG_DEFAULT);
}

export async function fetchPlansCatalog(): Promise<PlansCatalogPayload> {
  return fetchCatalogEndpoint('plans', '/api/catalog/plans', PLANS_CATALOG_DEFAULT);
}

export async function fetchFoodsCatalog(): Promise<FoodsCatalogPayload> {
  return fetchCatalogEndpoint('foods', '/api/catalog/foods', FOODS_CATALOG_DEFAULT);
}

export async function fetchExercisesCatalog(): Promise<ExercisesCatalogPayload> {
  return fetchCatalogEndpoint('exercises', '/api/catalog/exercises', EXERCISES_CATALOG_DEFAULT);
}

export async function fetchAppConfigCatalog(): Promise<AppConfigCatalogPayload> {
  return fetchCatalogEndpoint('config', '/api/catalog/config', APP_CONFIG_DEFAULT);
}

export function prefetchAppCatalogs(): void {
  void Promise.all([
    fetchPlansCatalog(),
    fetchFoodsCatalog(),
    fetchExercisesCatalog(),
    fetchAppConfigCatalog(),
  ]);
}

export function useCatalogPlans(): PlansCatalogPayload {
  const [data, setData] = useState<PlansCatalogPayload>(() => getCachedPlansCatalog());
  useEffect(() => {
    let active = true;
    void fetchPlansCatalog().then((fresh) => {
      if (active) setData(fresh);
    });
    return () => {
      active = false;
    };
  }, []);
  return data;
}

export function useCatalogFoods(): FoodsCatalogPayload {
  const [data, setData] = useState<FoodsCatalogPayload>(() => getCachedFoodsCatalog());
  useEffect(() => {
    let active = true;
    void fetchFoodsCatalog().then((fresh) => {
      if (active) setData(fresh);
    });
    return () => {
      active = false;
    };
  }, []);
  return data;
}

export function useCatalogExercises(): ExercisesCatalogPayload {
  const [data, setData] = useState<ExercisesCatalogPayload>(() => getCachedExercisesCatalog());
  useEffect(() => {
    let active = true;
    void fetchExercisesCatalog().then((fresh) => {
      if (active) setData(fresh);
    });
    return () => {
      active = false;
    };
  }, []);
  return data;
}

export function useCatalogConfig(): AppConfigCatalogPayload {
  const [data, setData] = useState<AppConfigCatalogPayload>(() => getCachedAppConfigCatalog());
  useEffect(() => {
    let active = true;
    void fetchAppConfigCatalog().then((fresh) => {
      if (active) setData(fresh);
    });
    return () => {
      active = false;
    };
  }, []);
  return data;
}
