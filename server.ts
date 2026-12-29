import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import {
  deriveDisplayNameFromEmail,
  evaluateSubscriptionEntitlement,
  formatSupabaseApiError,
  getDefaultSubscriptionSummary,
  isPlaceholderDisplayName,
  normalizeRoles,
  normalizeTrainerStatus,
  type AccountRole,
  type TrainerStatus,
  type VerifiedAccountContext,
  type VerifiedCoachProfileSummary,
} from './src/utils/authArchitecture.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const GROQ_CHAT_URL = 'https://api.groq.com/openai/v1/chat/completions';
const GROQ_TRANSCRIBE_URL = 'https://api.groq.com/openai/v1/audio/transcriptions';
const GROQ_MODELS_URL = 'https://api.groq.com/openai/v1/models';

const PREFERRED_CHAT_MODELS = [
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'qwen/qwen3.8-27b',
  'qwen/qwen3-32b',
];

const PREFERRED_WHISPER_MODELS = [
  'whisper-large-v3-turbo',
  'whisper-large-v3',
];

const PREFERRED_VISION_MODELS = [
  'qwen/qwen3.8-27b',
  'meta-models/muse-spark-open',
];

const NON_CHAT_MODEL_RE = /whisper|tts|playai|orpheus|guard|safeguard|moderation|embed/i;
const VISION_MODEL_RE = /qwen3\.8|qwen\/qwen3\.[689]|qwen.*vl|muse-spark|vision|multimodal|llama-4|scout|maverick/i;
const REASONING_NONE_MODEL_RE = /qwen3\.[689]|muse-spark/i;

let cachedModels: { apiKey: string; fetchedAt: number; ids: string[] } | null = null;
const MODELS_CACHE_TTL_MS = 10 * 60 * 1000;

function isModelUnavailableError(err: unknown, isVision = false): boolean {
  if (err instanceof GroqApiError) {
    const code = (err.code || '').toLowerCase();
    const msg = err.message.toLowerCase();
    if (
      err.status === 404 ||
      code === 'model_not_found' ||
      code === 'model_decommissioned' ||
      msg.includes('model_not_found') ||
      msg.includes('model not found') ||
      msg.includes('does not exist') ||
      msg.includes('decommissioned') ||
      msg.includes('no longer supported')
    ) {
      return true;
    }
    if (
      isVision &&
      err.status === 400 &&
      (msg.includes('image') || msg.includes('vision') || msg.includes('multimodal')) &&
      (msg.includes('not support') || msg.includes('unsupported') || msg.includes('expected type'))
    ) {
      return true;
    }
  }
  return false;
}

async function fetchActiveGroqModels(apiKey: string, forceRefresh = false): Promise<string[]> {
  const now = Date.now();
  if (
    !forceRefresh &&
    cachedModels &&
    cachedModels.apiKey === apiKey &&
    now - cachedModels.fetchedAt < MODELS_CACHE_TTL_MS &&
    cachedModels.ids.length > 0
  ) {
    return cachedModels.ids;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(GROQ_MODELS_URL, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
    });

    const payload = (await response.json().catch(() => ({}))) as {
      data?: Array<{ id?: string; active?: boolean }>;
      error?: { message?: string; code?: string };
    };

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new GroqApiError(
          payload?.error?.message || 'Groq API key is missing or invalid.',
          response.status,
          payload?.error?.code
        );
      }
      return [];
    }

    const ids = (Array.isArray(payload?.data) ? payload.data : [])
      .filter((m) => m && typeof m.id === 'string' && m.id.trim().length > 0 && m.active !== false)
      .map((m) => m.id!.trim());

    if (ids.length > 0) {
      cachedModels = { apiKey, fetchedAt: now, ids };
    }
    return ids;
  } catch (err) {
    if (err instanceof GroqApiError && (err.status === 401 || err.status === 403)) {
      throw err;
    }
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function rankModels(availableIds: string[], preferred: string[], filterFn: (id: string) => boolean): string[] {
  const filtered = availableIds.filter(filterFn);
  if (filtered.length === 0) {
    return [...preferred];
  }
  const availableSet = new Set(filtered);
  const ordered: string[] = [];
  for (const modelId of preferred) {
    if (availableSet.has(modelId)) {
      ordered.push(modelId);
    }
  }
  for (const modelId of filtered) {
    if (!ordered.includes(modelId)) {
      ordered.push(modelId);
    }
  }
  return ordered;
}

async function getAutoChatModels(apiKey: string, forceRefresh = false): Promise<string[]> {
  const ids = await fetchActiveGroqModels(apiKey, forceRefresh);
  return rankModels(ids, PREFERRED_CHAT_MODELS, (id) => !NON_CHAT_MODEL_RE.test(id));
}

async function getAutoWhisperModels(apiKey: string, forceRefresh = false): Promise<string[]> {
  const ids = await fetchActiveGroqModels(apiKey, forceRefresh);
  return rankModels(ids, PREFERRED_WHISPER_MODELS, (id) => /whisper/i.test(id));
}

async function getAutoVisionModels(apiKey: string, forceRefresh = false): Promise<string[]> {
  const ids = await fetchActiveGroqModels(apiKey, forceRefresh);
  return rankModels(
    ids,
    PREFERRED_VISION_MODELS,
    (id) => !NON_CHAT_MODEL_RE.test(id) && VISION_MODEL_RE.test(id)
  );
}

class GroqApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'GroqApiError';
    this.status = status;
    this.code = code;
  }
}

function getGroqApiKey(): string | null {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  return apiKey || null;
}

function handleGroqError(res: express.Response, err: unknown) {
  if (err instanceof GroqApiError) {
    if (err.status === 401 || err.status === 403) {
      return res.status(403).json({
        error: 'Groq API key is missing or invalid. Please check GROQ_API_KEY in Settings > Secrets.',
      });
    }
    if (err.status === 429) {
      return res.status(429).json({
        error: 'Groq AI rate limit reached for now. Please try again in a moment.',
      });
    }
    return res.status(err.status >= 400 && err.status < 600 ? err.status : 500).json({
      error: err.message,
    });
  }

  const message =
    err instanceof Error ? err.message : 'Unable to reach Groq AI assistant right now.';
  const lower = message.toLowerCase();
  if (lower.includes('invalid_api_key') || lower.includes('unauthorized') || lower.includes('401')) {
    return res.status(403).json({
      error: 'Groq API key is missing or invalid. Please check GROQ_API_KEY in Settings > Secrets.',
    });
  }
  if (lower.includes('rate_limit') || lower.includes('429')) {
    return res.status(429).json({
      error: 'Groq AI rate limit reached for now. Please try again in a moment.',
    });
  }
  return res.status(500).json({ error: message });
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const withoutThinking = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const withoutFences = withoutThinking
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(withoutFences);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Fall through to brace extraction
  }

  const firstBrace = withoutFences.indexOf('{');
  const lastBrace = withoutFences.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const sliced = withoutFences.slice(firstBrace, lastBrace + 1);
    const parsed = JSON.parse(sliced);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  }

  throw new Error('AI returned an unexpected response format. Please try again.');
}

type GroqMessageContent =
  | string
  | Array<
      | { type: 'text'; text: string }
      | { type: 'image_url'; image_url: { url: string } }
    >;

interface GroqMessage {
  role: 'system' | 'user' | 'assistant';
  content: GroqMessageContent;
}

async function callGroqChat(params: {
  apiKey: string;
  messages: GroqMessage[];
  jsonMode?: boolean;
  temperature?: number;
  maxTokens?: number;
  modelSelector?: 'chat' | 'vision';
}): Promise<string> {
  const isVision = params.modelSelector === 'vision';

  const runRequest = async (
    modelId: string,
    useJsonFormat: boolean,
    useReasoningNone: boolean
  ): Promise<string> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 45_000);
    try {
      const response = await fetch(GROQ_CHAT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${params.apiKey}`,
        },
        body: JSON.stringify({
          model: modelId,
          messages: params.messages,
          temperature: params.temperature ?? 0.35,
          max_tokens: params.maxTokens ?? 4096,
          ...(useJsonFormat ? { response_format: { type: 'json_object' } } : {}),
          ...(useReasoningNone && REASONING_NONE_MODEL_RE.test(modelId)
            ? { reasoning_effort: 'none' }
            : {}),
        }),
        signal: controller.signal,
      });

      const payload = (await response.json().catch(() => ({}))) as {
        choices?: Array<{ message?: { content?: string | null; reasoning?: string | null } }>;
        error?: { message?: string; code?: string };
      };

      if (!response.ok) {
        const msg = payload?.error?.message || `Groq request failed (${response.status})`;
        const code = payload?.error?.code;
        throw new GroqApiError(msg, response.status, code);
      }

      const content =
        payload?.choices?.[0]?.message?.content?.trim() ||
        payload?.choices?.[0]?.message?.reasoning?.trim();
      if (!content) {
        throw new GroqApiError('Groq returned an empty response. Please try again.', 502);
      }
      return content;
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new GroqApiError('AI request timed out. Please try again.', 504);
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  };

  const executeWithModelFallback = async (modelId: string): Promise<string> => {
    try {
      return await runRequest(modelId, Boolean(params.jsonMode), true);
    } catch (err) {
      if (
        err instanceof GroqApiError &&
        err.status === 400 &&
        !isModelUnavailableError(err, isVision)
      ) {
        const lowerMsg = err.message.toLowerCase();
        const isReasoningParamErr = lowerMsg.includes('reasoning_effort');
        const isJsonParamErr =
          Boolean(params.jsonMode) &&
          (err.code === 'json_validate_failed' || lowerMsg.includes('json') || lowerMsg.includes('response_format'));

        if (isReasoningParamErr || isJsonParamErr) {
          return await runRequest(
            modelId,
            Boolean(params.jsonMode) && !isJsonParamErr,
            !isReasoningParamErr
          );
        }
      }
      throw err;
    }
  };

  const selectCandidates = (forceRefresh = false) =>
    isVision
      ? getAutoVisionModels(params.apiKey, forceRefresh)
      : getAutoChatModels(params.apiKey, forceRefresh);

  const candidates = await selectCandidates(false);
  const tried = new Set<string>();
  let lastError: unknown;

  for (const modelId of candidates.slice(0, 5)) {
    tried.add(modelId);
    try {
      return await executeWithModelFallback(modelId);
    } catch (err) {
      lastError = err;
      if (isModelUnavailableError(err, isVision)) {
        cachedModels = null;
        continue;
      }
      throw err;
    }
  }

  // Force refresh from Groq API once in case cache held stale model IDs
  const refreshed = await selectCandidates(true);
  for (const modelId of refreshed) {
    if (tried.has(modelId)) continue;
    try {
      return await executeWithModelFallback(modelId);
    } catch (err) {
      lastError = err;
      if (!isModelUnavailableError(err, isVision)) {
        throw err;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new GroqApiError('No active Groq chat model is currently available.', 503);
}

function toCleanStringArray(value: unknown, options?: { stripNumbers?: boolean }): string[] {
  let items: string[] = [];
  if (Array.isArray(value)) {
    items = value.map((item) => String(item ?? '').trim());
  } else if (typeof value === 'string' && value.trim()) {
    items = value
      .split(/\r?\n/)
      .map((line) => line.trim());
  }

  return items
    .map((item) => {
      let cleaned = item.replace(/^[-•*]\s+/, '').trim();
      if (options?.stripNumbers) {
        cleaned = cleaned.replace(/^(?:step\s*\d+\s*[:.)-]|\d+\s*[.):-])\s*/i, '').trim();
      }
      return cleaned;
    })
    .filter(Boolean);
}

function toInt(value: unknown, fallback: number, min = 0, max = 50_000): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

function toStr(value: unknown, fallback = ''): string {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function normalizeWorkoutSchedule(rawSchedule: unknown, fallbackDuration: number) {
  const source = Array.isArray(rawSchedule) ? rawSchedule : [];
  const byDay = new Map<number, Record<string, unknown>>();
  for (const item of source) {
    if (item && typeof item === 'object') {
      const rec = item as Record<string, unknown>;
      const idx = toInt(rec.dayIndex, -1, -1, 6);
      if (idx >= 0 && idx <= 6) {
        byDay.set(idx, rec);
      }
    }
  }

  return [0, 1, 2, 3, 4, 5, 6].map((dayIndex) => {
    const entry = byDay.get(dayIndex);
    const rawExercises = Array.isArray(entry?.exercises) ? entry.exercises : [];
    const exercises = rawExercises
      .filter((ex): ex is Record<string, unknown> => Boolean(ex && typeof ex === 'object'))
      .map((ex) => ({
        name: toStr(ex.name, 'Strength Exercise'),
        muscleGroup: toStr(ex.muscleGroup, 'Strength'),
        setsReps: toStr(ex.setsReps, '3 × 10'),
      }))
      .filter((ex) => ex.name.length > 0);

    const isRest = Boolean(entry?.isRest) || exercises.length === 0;
    return {
      dayIndex,
      isRest,
      focus: isRest ? 'Rest' : toStr(entry?.focus, 'Training'),
      durationMin: isRest ? 0 : toInt(entry?.durationMin, fallbackDuration, 15, 180),
      exercises: isRest ? [] : exercises,
    };
  });
}

const MIME_EXT_MAP: Record<string, string> = {
  'audio/webm': 'webm',
  'audio/mp4': 'mp4',
  'audio/m4a': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/aac': 'aac',
  'audio/flac': 'flac',
};

function normalizeImageDataUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 9_500_000) return null;
  if (/^data:image\/(?:jpeg|jpg|png|webp|gif|heic|heif|avif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^[A-Za-z0-9+/=]{100,}$/.test(trimmed)) {
    return `data:image/jpeg;base64,${trimmed}`;
  }
  return null;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

interface NormalizedFoodScanItem {
  name: string;
  serving: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
}

interface NormalizedFoodScanMeal {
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

async function fetchOpenFoodFactsProduct(rawBarcode: string): Promise<{
  barcode: string;
  meal: NormalizedFoodScanMeal;
  productImageUrl?: string;
} | null> {
  const digits = rawBarcode.replace(/[^\d]/g, '');
  if (digits.length < 6 || digits.length > 18) return null;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 7_500);
  try {
    const response = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(digits)}.json`,
      {
        headers: {
          'User-Agent': 'Calothrix/1.0 (Nutrition Scanner)',
        },
        signal: controller.signal,
      }
    );
    if (!response.ok) return null;
    const data = (await response.json().catch(() => null)) as {
      status?: number;
      product?: Record<string, unknown>;
    } | null;
    if (!data || data.status !== 1 || !data.product) return null;

    const p = data.product;
    const n = (p.nutriments && typeof p.nutriments === 'object'
      ? (p.nutriments as Record<string, unknown>)
      : {}) as Record<string, unknown>;

    const name =
      toStr(p.product_name_en) ||
      toStr(p.product_name) ||
      toStr(p.generic_name) ||
      '';
    if (!name) return null;

    const brandRaw = toStr(p.brands, 'Packaged food');
    const brand = brandRaw.split(',')[0]?.trim() || 'Packaged food';

    const kcalServing =
      toFiniteNumber(n['energy-kcal_serving']) ??
      (toFiniteNumber(n['energy_serving']) !== null
        ? Number(n['energy_serving']) / 4.184
        : null);

    let serving = toStr(p.serving_size, '');
    let kcal: number | null = kcalServing;
    let protein = toFiniteNumber(n['proteins_serving']);
    let carbs = toFiniteNumber(n['carbohydrates_serving']);
    let fat = toFiniteNumber(n['fat_serving']);
    let fibre = toFiniteNumber(n['fiber_serving']);

    if (kcal === null && protein === null && carbs === null && fat === null) {
      const sq = toFiniteNumber(p.serving_quantity);
      const scale = sq !== null && sq > 0 && sq <= 1000 ? sq / 100 : 1;
      if (!serving) {
        serving = scale !== 1 ? `${Math.round(sq!)} g` : '100 g';
      }
      const kcal100 =
        toFiniteNumber(n['energy-kcal_100g']) ??
        (toFiniteNumber(n['energy_100g']) !== null
          ? Number(n['energy_100g']) / 4.184
          : null);
      kcal = kcal100 !== null ? kcal100 * scale : null;
      protein = toFiniteNumber(n['proteins_100g']) !== null ? Number(n['proteins_100g']) * scale : null;
      carbs = toFiniteNumber(n['carbohydrates_100g']) !== null ? Number(n['carbohydrates_100g']) * scale : null;
      fat = toFiniteNumber(n['fat_100g']) !== null ? Number(n['fat_100g']) * scale : null;
      fibre = toFiniteNumber(n['fiber_100g']) !== null ? Number(n['fiber_100g']) * scale : null;
    }

    const safeP = Math.max(0, Math.round(protein ?? 0));
    const safeC = Math.max(0, Math.round(carbs ?? 0));
    const safeF = Math.max(0, Math.round(fat ?? 0));
    const safeFib = Math.max(0, Math.round(fibre ?? 0));
    const computedKcal = safeP * 4 + safeC * 4 + safeF * 9;
    const safeKcal = Math.max(0, Math.round(kcal ?? computedKcal));

    if (safeKcal === 0 && safeP === 0 && safeC === 0 && safeF === 0) {
      return null;
    }

    const safeServing = serving || '1 serving';
    const ingredientsSummary = toStr(p.ingredients_text_en) || toStr(p.ingredients_text) || '';
    const productImageUrl =
      toStr(p.image_front_small_url) || toStr(p.image_front_url) || undefined;

    return {
      barcode: digits,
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
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function normalizeVisionMeal(parsed: Record<string, unknown>, fallbackBrand: string): NormalizedFoodScanMeal {
  const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
  const items: NormalizedFoodScanItem[] = rawItems
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const p = toInt(item.protein, 0, 0, 300);
      const c = toInt(item.carbs, 0, 0, 500);
      const f = toInt(item.fat, 0, 0, 250);
      const fib = toInt(item.fibre, 0, 0, 120);
      const macroKcal = p * 4 + c * 4 + f * 9;
      return {
        name: toStr(item.name, 'Food item'),
        serving: toStr(item.serving, '1 serving'),
        kcal: toInt(item.kcal, macroKcal, 0, 5000),
        protein: p,
        carbs: c,
        fat: f,
        fibre: fib,
      };
    })
    .filter((it) => it.name.length > 0);

  const sumP = items.reduce((s, it) => s + it.protein, 0);
  const sumC = items.reduce((s, it) => s + it.carbs, 0);
  const sumF = items.reduce((s, it) => s + it.fat, 0);
  const sumFib = items.reduce((s, it) => s + it.fibre, 0);
  const sumKcal = items.reduce((s, it) => s + it.kcal, 0);

  const protein = toInt(parsed.protein, sumP, 0, 400);
  const carbs = toInt(parsed.carbs, sumC, 0, 700);
  const fat = toInt(parsed.fat, sumF, 0, 300);
  const fibre = toInt(parsed.fibre, sumFib, 0, 150);
  const macroKcal = protein * 4 + carbs * 4 + fat * 9;
  const kcal = toInt(parsed.kcal, sumKcal || macroKcal, 0, 6000);
  const name = toStr(parsed.name, items[0]?.name || 'Scanned Meal');
  const serving = toStr(parsed.serving, items[0]?.serving || '1 serving');
  const brand = toStr(parsed.brand, fallbackBrand);
  const ingredientsFromItems =
    items.length > 1
      ? items.map((it) => `${it.name} (${it.serving})`).join(', ')
      : '';
  const ingredientsSummary = toStr(parsed.ingredientsSummary, ingredientsFromItems);

  const finalItems =
    items.length > 0
      ? items
      : [{ name, serving, kcal, protein, carbs, fat, fibre }];

  return {
    name,
    brand,
    serving,
    kcal,
    protein,
    carbs,
    fat,
    fibre,
    ingredientsSummary,
    items: finalItems,
  };
}

const NATIVE_API_ORIGINS = new Set([
  'capacitor://localhost',
  'ionic://localhost',
  'http://localhost',
  'https://localhost',
]);

let cachedSupabaseAdmin: { key: string; client: SupabaseClient } | null = null;

function getSupabaseAdmin(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !serviceKey) return null;
  const cacheKey = `${url}::${serviceKey}`;
  if (!cachedSupabaseAdmin || cachedSupabaseAdmin.key !== cacheKey) {
    cachedSupabaseAdmin = {
      key: cacheKey,
      client: createClient(url, serviceKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }),
    };
  }
  return cachedSupabaseAdmin.client;
}

function getBearerToken(req: express.Request): string | null {
  const header = req.get('Authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() || null;
}

async function verifyBearerUser(
  admin: SupabaseClient,
  req: express.Request
): Promise<User | null> {
  const token = getBearerToken(req);
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

async function fetchVerifiedAccountContext(
  admin: SupabaseClient,
  user: User
): Promise<VerifiedAccountContext> {
  const email = (user.email || '').trim().toLowerCase();
  const [accountRes, rolesRes, subRes, legacyClientStateRes] = await Promise.all([
    admin.from('calothrix_accounts').select('*').eq('user_id', user.id).maybeSingle(),
    admin.from('calothrix_user_roles').select('role').eq('user_id', user.id),
    admin.from('calothrix_subscriptions').select('*').eq('user_id', user.id).maybeSingle(),
    admin
      .from('calothrix_state')
      .select('payload')
      .eq('user_id', user.id)
      .eq('section', 'client')
      .maybeSingle(),
  ]);

  if (accountRes.error) throw accountRes.error;
  if (rolesRes.error) throw rolesRes.error;
  if (subRes.error) throw subRes.error;

  const account = accountRes.data as Record<string, any> | null;
  let roles = normalizeRoles((rolesRes.data ?? []).map((r: any) => r.role));

  // Backward-compatible sync if legacy account row exists without calothrix_user_roles row yet
  if (roles.length === 0 && account && (account.role === 'client' || account.role === 'coach')) {
    const legacyRole: AccountRole = account.role;
    await admin
      .from('calothrix_user_roles')
      .upsert({ user_id: user.id, role: legacyRole }, { onConflict: 'user_id,role' });
    roles = [legacyRole];
  }

  let trainerStatus: TrainerStatus = normalizeTrainerStatus(account?.trainer_status);
  if (trainerStatus === 'none' && roles.includes('coach')) {
    trainerStatus = 'approved';
  }

  const legacyClientPayload = (legacyClientStateRes.data?.payload ?? null) as Record<string, any> | null;
  const legacyCoachInfo =
    legacyClientPayload?.coachInfo && typeof legacyClientPayload.coachInfo === 'object'
      ? (legacyClientPayload.coachInfo as Record<string, any>)
      : null;

  let subscription = subRes.data
    ? evaluateSubscriptionEntitlement(subRes.data as Record<string, any>)
    : getDefaultSubscriptionSummary();

  // Backward-compatible migration for existing Pro members whose state pre-dated calothrix_subscriptions
  if (!subRes.data && roles.includes('client')) {
    const legacyPlan = String(legacyClientPayload?.userProfile?.plan ?? '');
    if (legacyPlan.toLowerCase().includes('pro')) {
      const inferredPlanId = legacyPlan.toLowerCase().includes('annual') ? 'annual' : 'monthly';
      const migratedRow = {
        user_id: user.id,
        status: 'active',
        plan_id: inferredPlanId,
        plan_label: legacyPlan,
        provider: 'legacy',
        updated_at: new Date().toISOString(),
      };
      await admin
        .from('calothrix_subscriptions')
        .upsert(migratedRow, { onConflict: 'user_id' });
      subscription = evaluateSubscriptionEntitlement(migratedRow);
    }
  }

  const metaName =
    typeof user.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name.trim()
      : typeof user.user_metadata?.name === 'string'
      ? user.user_metadata.name.trim()
      : '';
  const storedClientName =
    typeof legacyClientPayload?.userProfile?.name === 'string'
      ? legacyClientPayload.userProfile.name.trim()
      : '';
  const accountDisplayName =
    typeof account?.display_name === 'string' ? account.display_name.trim() : '';

  const nonPlaceholder = (candidate: string) =>
    !isPlaceholderDisplayName(candidate) ? candidate : '';

  const displayName =
    nonPlaceholder(accountDisplayName) ||
    nonPlaceholder(metaName) ||
    nonPlaceholder(storedClientName) ||
    deriveDisplayNameFromEmail(
      email,
      roles.includes('coach') && !roles.includes('client') ? 'Coach' : 'Member'
    );

  // Self-heal accounts previously stamped with placeholder 'New Member'/'New Coach'
  if (account && isPlaceholderDisplayName(accountDisplayName) && !isPlaceholderDisplayName(displayName)) {
    await admin
      .from('calothrix_accounts')
      .update({ display_name: displayName, updated_at: new Date().toISOString() })
      .eq('user_id', user.id);
  }

  const oauthAvatar =
    typeof user.user_metadata?.avatar_url === 'string'
      ? user.user_metadata.avatar_url
      : typeof user.user_metadata?.picture === 'string'
      ? user.user_metadata.picture
      : '';
  const avatarUrl =
    (typeof account?.avatar_url === 'string' && account.avatar_url.trim()) ||
    (typeof legacyClientPayload?.userProfile?.avatarUrl === 'string'
      ? legacyClientPayload.userProfile.avatarUrl.trim()
      : '') ||
    oauthAvatar;

  let coachProfile: VerifiedCoachProfileSummary | null = null;
  if (roles.includes('coach') || trainerStatus !== 'none' || account?.invite_code) {
    const specialtiesRaw = Array.isArray(account?.trainer_specialties)
      ? account.trainer_specialties
      : Array.isArray(legacyCoachInfo?.specialties)
      ? legacyCoachInfo.specialties
      : [];
    coachProfile = {
      inviteCode: String(account?.invite_code || legacyCoachInfo?.inviteCode || ''),
      specialties: specialtiesRaw
        .filter((s: unknown): s is string => typeof s === 'string' && s.trim().length > 0)
        .slice(0, 5),
      clientVolume: String(
        account?.trainer_client_volume || legacyCoachInfo?.clientVolume || 'Just getting started'
      ),
      certIssuer: account?.trainer_cert_issuer || legacyCoachInfo?.certIssuer || undefined,
      certLicense: account?.trainer_cert_license || legacyCoachInfo?.certLicense || undefined,
      certFileName: account?.trainer_cert_file_name || legacyCoachInfo?.certFileName || undefined,
      certificatePath: account?.trainer_cert_path || legacyCoachInfo?.certificatePath || undefined,
    };
  }

  return {
    userId: user.id,
    email,
    displayName,
    avatarUrl,
    roles,
    trainerStatus,
    coachProfile,
    subscription,
  };
}

function makeCandidateInviteCode(preferred?: string): string {
  if (preferred) {
    const normalized = preferred.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 16);
    if (normalized.length >= 6) return normalized;
  }
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

function sanitizeOptionalShortText(val: unknown, maxLen = 160): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim().slice(0, maxLen);
  return trimmed || null;
}

function sanitizeAvatarUrl(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > 350_000) return null;
  if (
    trimmed.startsWith('calothrix-media:') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    /^data:image\/(jpeg|jpg|png|webp|gif);base64,/.test(trimmed)
  ) {
    return trimmed;
  }
  return null;
}

async function requireBackendAccess(
  req: express.Request,
  res: express.Response,
  policy: 'coach' | 'food' | 'transcribe'
): Promise<boolean> {
  const admin = getSupabaseAdmin();
  if (!admin) return true;

  const user = await verifyBearerUser(admin, req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in again.' });
    return false;
  }

  try {
    const ctx = await fetchVerifiedAccountContext(admin, user);
    const isCoach = ctx.roles.includes('coach') && ctx.trainerStatus === 'approved';
    const isPaidClient = ctx.roles.includes('client') && ctx.subscription.isActive;

    if (policy === 'coach' && !isCoach) {
      res.status(403).json({ error: 'Verified Trainer access is required for coach tools.' });
      return false;
    }
    if (policy === 'food' && !isPaidClient) {
      res.status(403).json({ error: 'An active Calothrix Member subscription is required for AI food tools.' });
      return false;
    }
    if (policy === 'transcribe' && !isCoach && !isPaidClient) {
      res.status(403).json({ error: 'An active Member subscription or verified Trainer role is required for voice transcription.' });
      return false;
    }
    return true;
  } catch (err) {
    console.error('[requireBackendAccess]', err);
    res.status(500).json({ error: formatSupabaseApiError(err, 'Unable to verify account permissions.') });
    return false;
  }
}

async function startServer() {
  const app = express();
  app.use('/api', (req, res, next) => {
    res.vary('Origin');
    const origin = req.get('Origin');
    if (!origin || !NATIVE_API_ORIGINS.has(origin)) return next();

    res.set('Access-Control-Allow-Origin', origin);
    if (req.method === 'OPTIONS') {
      res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      return res.sendStatus(204);
    }
    next();
  });
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(getGroqApiKey()),
      accountServiceConfigured: Boolean(getSupabaseAdmin()),
      provider: 'groq',
    });
  });

  app.get('/api/public-config', (_req, res) => {
    const googleMapsApiKey = (
      process.env.VITE_GOOGLE_MAPS_API_KEY ||
      process.env.GOOGLE_MAPS_API_KEY ||
      ''
    ).trim();
    const googleMapsMapId = (process.env.VITE_GOOGLE_MAPS_MAP_ID || '').trim();
    res.set('Cache-Control', 'no-store');
    res.json({
      googleMapsApiKey,
      ...(googleMapsMapId ? { googleMapsMapId } : {}),
    });
  });

  // Trusted Multi-Role Account, Trainer Approval & Subscription Verification Endpoints
  app.get('/api/account/context', async (req, res) => {
    const admin = getSupabaseAdmin();
    if (!admin) {
      return res.status(503).json({
        error: 'SUPABASE_SERVICE_ROLE_KEY is not configured on the backend.',
      });
    }
    const user = await verifyBearerUser(admin, req);
    if (!user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    try {
      const ctx = await fetchVerifiedAccountContext(admin, user);
      return res.json(ctx);
    } catch (err) {
      console.error('[/api/account/context]', err);
      return res.status(500).json({
        error: formatSupabaseApiError(err, 'Could not load account context.'),
      });
    }
  });

  app.post('/api/account/activate-member', async (req, res) => {
    const admin = getSupabaseAdmin();
    if (!admin) {
      return res.status(503).json({
        error: 'SUPABASE_SERVICE_ROLE_KEY is not configured on the backend.',
      });
    }
    const user = await verifyBearerUser(admin, req);
    if (!user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const requestedName = sanitizeOptionalShortText(body.displayName, 100);
      const requestedAvatar = sanitizeAvatarUrl(body.avatarUrl);
      const email = (user.email || '').trim().toLowerCase();

      const existingAccRes = await admin
        .from('calothrix_accounts')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();
      if (existingAccRes.error) throw existingAccRes.error;

      const metaName =
        typeof user.user_metadata?.full_name === 'string'
          ? user.user_metadata.full_name.trim()
          : typeof user.user_metadata?.name === 'string'
          ? user.user_metadata.name.trim()
          : '';
      const cleanReqName =
        requestedName && !isPlaceholderDisplayName(requestedName) ? requestedName : null;
      const existingAccName =
        typeof existingAccRes.data?.display_name === 'string' &&
        !isPlaceholderDisplayName(existingAccRes.data.display_name)
          ? existingAccRes.data.display_name.trim()
          : '';
      const resolvedName =
        cleanReqName ||
        existingAccName ||
        (!isPlaceholderDisplayName(metaName) ? metaName : '') ||
        deriveDisplayNameFromEmail(email, 'Member');

      if (!existingAccRes.data) {
        const { error: insertAccErr } = await admin.from('calothrix_accounts').insert({
          user_id: user.id,
          role: 'client',
          display_name: resolvedName,
          invite_code: null,
          avatar_url: requestedAvatar,
          trainer_status: 'none',
          updated_at: new Date().toISOString(),
        });
        if (insertAccErr) throw insertAccErr;
      } else {
        const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
        if (
          (cleanReqName && !existingAccName) ||
          (isPlaceholderDisplayName(existingAccRes.data.display_name) && !isPlaceholderDisplayName(resolvedName))
        ) {
          patch.display_name = cleanReqName || resolvedName;
        }
        if (requestedAvatar && !existingAccRes.data.avatar_url) {
          patch.avatar_url = requestedAvatar;
        }
        if (Object.keys(patch).length > 1) {
          const { error: updateAccErr } = await admin
            .from('calothrix_accounts')
            .update(patch)
            .eq('user_id', user.id);
          if (updateAccErr) throw updateAccErr;
        }
      }

      const { error: roleErr } = await admin
        .from('calothrix_user_roles')
        .upsert({ user_id: user.id, role: 'client' }, { onConflict: 'user_id,role' });
      if (roleErr) throw roleErr;

      const existingSubRes = await admin
        .from('calothrix_subscriptions')
        .select('user_id')
        .eq('user_id', user.id)
        .maybeSingle();
      if (existingSubRes.error) throw existingSubRes.error;

      if (!existingSubRes.data) {
        const { error: subInsertErr } = await admin.from('calothrix_subscriptions').insert({
          user_id: user.id,
          status: 'inactive',
          plan_id: 'free',
          plan_label: 'Calothrix Free',
          provider: 'none',
          updated_at: new Date().toISOString(),
        });
        if (subInsertErr && subInsertErr.code !== '23505') throw subInsertErr;
      }

      const ctx = await fetchVerifiedAccountContext(admin, user);
      return res.json(ctx);
    } catch (err) {
      console.error('[/api/account/activate-member]', err);
      return res.status(500).json({
        error: formatSupabaseApiError(err, 'Could not activate Member access.'),
      });
    }
  });

  app.post('/api/account/trainer-apply', async (req, res) => {
    const admin = getSupabaseAdmin();
    if (!admin) {
      return res.status(503).json({
        error: 'SUPABASE_SERVICE_ROLE_KEY is not configured on the backend.',
      });
    }
    const user = await verifyBearerUser(admin, req);
    if (!user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    try {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const email = (user.email || '').trim().toLowerCase();
      const requestedName = sanitizeOptionalShortText(body.displayName, 100);
      const requestedAvatar = sanitizeAvatarUrl(body.avatarUrl);
      const rawSpecialties = Array.isArray(body.specialties) ? body.specialties : [];
      const specialties = rawSpecialties
        .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
        .map((item) => item.trim().slice(0, 80))
        .slice(0, 5);
      const clientVolume = sanitizeOptionalShortText(body.clientVolume, 80) || 'Just getting started';
      const certIssuer = sanitizeOptionalShortText(body.certIssuer, 120);
      const certLicense = sanitizeOptionalShortText(body.certLicense, 120);
      const certFileName = sanitizeOptionalShortText(body.certFileName, 160);
      const certificatePath = sanitizeOptionalShortText(body.certificatePath, 260);
      const preferredInviteCode = sanitizeOptionalShortText(body.preferredInviteCode, 40) ?? undefined;

      const existingAccRes = await admin
        .from('calothrix_accounts')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();
      if (existingAccRes.error) throw existingAccRes.error;

      const existingAcc = existingAccRes.data as Record<string, any> | null;
      const requireManualApproval = process.env.TRAINER_REQUIRE_ADMIN_APPROVAL === 'true';
      const alreadyApproved = existingAcc?.trainer_status === 'approved';
      const nextTrainerStatus: TrainerStatus =
        alreadyApproved || !requireManualApproval ? 'approved' : 'pending';

      const metaName =
        typeof user.user_metadata?.full_name === 'string'
          ? user.user_metadata.full_name.trim()
          : typeof user.user_metadata?.name === 'string'
          ? user.user_metadata.name.trim()
          : '';
      const existingCoachName =
        typeof existingAcc?.display_name === 'string' && !isPlaceholderDisplayName(existingAcc.display_name)
          ? existingAcc.display_name.trim()
          : '';
      const cleanRequestedName =
        requestedName && !isPlaceholderDisplayName(requestedName) ? requestedName : '';
      const resolvedName =
        existingCoachName ||
        cleanRequestedName ||
        (!isPlaceholderDisplayName(metaName) ? metaName : '') ||
        deriveDisplayNameFromEmail(email, 'Coach');

      let inviteCode =
        typeof existingAcc?.invite_code === 'string' && existingAcc.invite_code.trim()
          ? existingAcc.invite_code.trim().toUpperCase()
          : makeCandidateInviteCode(preferredInviteCode);

      let currentExistingAcc = existingAcc;
      let lastConflictError: unknown = null;
      let accountSaved = false;

      for (let attempt = 0; attempt < 5; attempt++) {
        const nowISO = new Date().toISOString();
        if (!currentExistingAcc) {
          const { error: insertErr } = await admin.from('calothrix_accounts').insert({
            user_id: user.id,
            role: 'coach',
            display_name: resolvedName,
            invite_code: inviteCode,
            avatar_url: requestedAvatar,
            trainer_status: nextTrainerStatus,
            trainer_specialties: specialties,
            trainer_client_volume: clientVolume,
            trainer_cert_issuer: certIssuer,
            trainer_cert_license: certLicense,
            trainer_cert_file_name: certFileName,
            trainer_cert_path: certificatePath,
            trainer_approved_at: nextTrainerStatus === 'approved' ? nowISO : null,
            updated_at: nowISO,
          });
          if (!insertErr) {
            accountSaved = true;
            break;
          }
          if (insertErr.code === '23505') {
            lastConflictError = insertErr;
            const conflictDetail = `${insertErr.message || ''} ${insertErr.details || ''}`.toLowerCase();
            if (conflictDetail.includes('user_id') || conflictDetail.includes('pkey')) {
              const refetch = await admin
                .from('calothrix_accounts')
                .select('*')
                .eq('user_id', user.id)
                .maybeSingle();
              if (refetch.data) {
                currentExistingAcc = refetch.data as Record<string, any>;
                continue;
              }
            }
            inviteCode = makeCandidateInviteCode();
            continue;
          }
          throw insertErr;
        } else {
          const { error: updateErr } = await admin
            .from('calothrix_accounts')
            .update({
              display_name: !isPlaceholderDisplayName(currentExistingAcc.display_name)
                ? currentExistingAcc.display_name
                : resolvedName,
              invite_code: inviteCode,
              avatar_url: currentExistingAcc.avatar_url || requestedAvatar,
              trainer_status: nextTrainerStatus,
              trainer_specialties: specialties.length > 0 ? specialties : currentExistingAcc.trainer_specialties ?? [],
              trainer_client_volume: clientVolume,
              trainer_cert_issuer: certIssuer ?? currentExistingAcc.trainer_cert_issuer ?? null,
              trainer_cert_license: certLicense ?? currentExistingAcc.trainer_cert_license ?? null,
              trainer_cert_file_name: certFileName ?? currentExistingAcc.trainer_cert_file_name ?? null,
              trainer_cert_path: certificatePath ?? currentExistingAcc.trainer_cert_path ?? null,
              trainer_approved_at:
                nextTrainerStatus === 'approved'
                  ? currentExistingAcc.trainer_approved_at || nowISO
                  : currentExistingAcc.trainer_approved_at || null,
              updated_at: nowISO,
            })
            .eq('user_id', user.id);
          if (!updateErr) {
            accountSaved = true;
            break;
          }
          if (updateErr.code === '23505') {
            lastConflictError = updateErr;
            inviteCode = makeCandidateInviteCode();
            continue;
          }
          throw updateErr;
        }
      }

      if (!accountSaved && lastConflictError) {
        throw lastConflictError;
      }

      if (nextTrainerStatus === 'approved') {
        const { error: roleErr } = await admin
          .from('calothrix_user_roles')
          .upsert({ user_id: user.id, role: 'coach' }, { onConflict: 'user_id,role' });
        if (roleErr) throw roleErr;
      }

      const ctx = await fetchVerifiedAccountContext(admin, user);
      return res.json(ctx);
    } catch (err) {
      console.error('[/api/account/trainer-apply]', err);
      return res.status(500).json({
        error: formatSupabaseApiError(err, 'Could not complete trainer verification.'),
      });
    }
  });

  app.post('/api/account/subscription/start-trial', async (req, res) => {
    const admin = getSupabaseAdmin();
    if (!admin) {
      return res.status(503).json({
        error: 'SUPABASE_SERVICE_ROLE_KEY is not configured on the backend.',
      });
    }
    const user = await verifyBearerUser(admin, req);
    if (!user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    try {
      const ctxBefore = await fetchVerifiedAccountContext(admin, user);
      if (!ctxBefore.roles.includes('client')) {
        return res.status(403).json({
          error: 'Activate Member access before starting a Member subscription.',
        });
      }

      const { planId } = (req.body ?? {}) as { planId?: unknown };
      if (planId !== 'annual' && planId !== 'monthly') {
        return res.status(400).json({ error: 'Valid planId (annual or monthly) is required.' });
      }

      if (ctxBefore.subscription.status === 'active') {
        return res.json(ctxBefore);
      }

      if (ctxBefore.subscription.trialEndsAt && ctxBefore.subscription.status !== 'trialing') {
        return res.status(409).json({
          error: 'Your 7-day free trial has already been used. Subscribe to continue.',
        });
      }

      const now = Date.now();
      const trialEndsAt =
        ctxBefore.subscription.status === 'trialing' && ctxBefore.subscription.trialEndsAt
          ? ctxBefore.subscription.trialEndsAt
          : new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString();

      const planLabel = planId === 'annual' ? 'Calothrix Pro · Annual' : 'Calothrix Pro · Monthly';

      const { error: subErr } = await admin.from('calothrix_subscriptions').upsert(
        {
          user_id: user.id,
          status: 'trialing',
          plan_id: planId,
          plan_label: planLabel,
          provider: 'trial',
          trial_ends_at: trialEndsAt,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
      if (subErr) throw subErr;

      const ctxAfter = await fetchVerifiedAccountContext(admin, user);
      return res.json(ctxAfter);
    } catch (err) {
      console.error('[/api/account/subscription/start-trial]', err);
      return res.status(500).json({
        error: formatSupabaseApiError(err, 'Could not verify subscription trial.'),
      });
    }
  });

  app.post('/api/account/delete', async (req, res) => {
    const admin = getSupabaseAdmin();
    if (!admin) {
      return res.status(503).json({
        error: 'SUPABASE_SERVICE_ROLE_KEY is not configured on the backend.',
      });
    }
    const user = await verifyBearerUser(admin, req);
    if (!user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    try {
      // Remove private storage uploads owned by this user first so no orphaned objects remain
      try {
        const listed = await admin.storage.from('calothrix-private').list(user.id, { limit: 1000 });
        const paths = (listed.data ?? [])
          .filter((item) => item?.name)
          .map((item) => `${user.id}/${item.name}`);
        if (paths.length > 0) {
          await admin.storage.from('calothrix-private').remove(paths);
        }
      } catch {
        // Ignore storage cleanup errors if bucket has no files
      }

      await admin
        .from('calothrix_messages')
        .delete()
        .or(`client_id.eq.${user.id},coach_id.eq.${user.id},sender_id.eq.${user.id}`);
      await admin
        .from('calothrix_assignments')
        .delete()
        .or(`client_id.eq.${user.id},coach_id.eq.${user.id}`);
      await admin
        .from('calothrix_links')
        .delete()
        .or(`client_id.eq.${user.id},coach_id.eq.${user.id}`);
      await admin.from('calothrix_state').delete().eq('user_id', user.id);
      await admin.from('calothrix_subscriptions').delete().eq('user_id', user.id);
      await admin.from('calothrix_user_roles').delete().eq('user_id', user.id);
      await admin.from('calothrix_accounts').delete().eq('user_id', user.id);

      const { error: deleteErr } = await admin.auth.admin.deleteUser(user.id);
      if (deleteErr) throw deleteErr;

      return res.json({ ok: true });
    } catch (err) {
      console.error('[/api/account/delete]', err);
      return res.status(500).json({
        error: formatSupabaseApiError(err, 'Could not delete account right now.'),
      });
    }
  });

  app.post('/api/account/admin/trainer-decision', async (req, res) => {
    const adminSecret = (process.env.TRAINER_ADMIN_SECRET || '').trim();
    const provided = (req.get('X-Admin-Secret') || '').trim();
    if (!adminSecret || !provided) {
      return res.status(403).json({ error: 'Forbidden.' });
    }
    const expectedBuf = Buffer.from(adminSecret);
    const providedBuf = Buffer.from(provided);
    if (
      expectedBuf.length !== providedBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, providedBuf)
    ) {
      return res.status(403).json({ error: 'Forbidden.' });
    }

    const admin = getSupabaseAdmin();
    if (!admin) {
      return res.status(503).json({ error: 'SUPABASE_SERVICE_ROLE_KEY is not configured.' });
    }

    const { userId, decision } = (req.body ?? {}) as { userId?: unknown; decision?: unknown };
    if (
      typeof userId !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId) ||
      (decision !== 'approved' && decision !== 'rejected')
    ) {
      return res.status(400).json({ error: 'Valid userId and decision (approved|rejected) are required.' });
    }

    try {
      const nowISO = new Date().toISOString();
      const { error: accErr } = await admin
        .from('calothrix_accounts')
        .update({
          trainer_status: decision,
          trainer_approved_at: decision === 'approved' ? nowISO : null,
          updated_at: nowISO,
        })
        .eq('user_id', userId);
      if (accErr) throw accErr;

      if (decision === 'approved') {
        const { error: roleErr } = await admin
          .from('calothrix_user_roles')
          .upsert({ user_id: userId, role: 'coach' }, { onConflict: 'user_id,role' });
        if (roleErr) throw roleErr;
      } else {
        const { error: delErr } = await admin
          .from('calothrix_user_roles')
          .delete()
          .eq('user_id', userId)
          .eq('role', 'coach');
        if (delErr) throw delErr;
      }

      return res.json({ ok: true, userId, decision });
    } catch (err) {
      console.error('[/api/account/admin/trainer-decision]', err);
      return res.status(500).json({
        error: formatSupabaseApiError(err, 'Could not update trainer decision.'),
      });
    }
  });

  app.post('/api/coach/analyze-client', async (req, res) => {
    if (!(await requireBackendAccess(req, res, 'coach'))) return;
    const apiKey = getGroqApiKey();
    if (!apiKey) {
      return res.status(503).json({
        error: 'GROQ_API_KEY is not configured in server secrets. Add it in Settings > Secrets to enable AI Coaching.',
      });
    }

    try {
      const { clientSummary, focusArea } = req.body ?? {};
      if (!clientSummary || typeof clientSummary !== 'object' || Array.isArray(clientSummary)) {
        return res.status(400).json({ error: 'clientSummary payload is required.' });
      }
      const serializedSummary = JSON.stringify(clientSummary);
      if (serializedSummary.length > 60_000) {
        return res.status(413).json({ error: 'clientSummary payload is too large.' });
      }
      const safeFocusArea =
        focusArea === 'nutrition' || focusArea === 'workout' || focusArea === 'both'
          ? focusArea
          : '';

      const systemPrompt = [
        'You are an experienced sports dietitian and certified strength & conditioning coach inside Calothrix Coach Portal.',
        "Analyze the client's past 7 days of real nutrition logs, macros, hydration, weight trend, and workout sessions.",
        'Be concise, practical, evidence-based, and encouraging. Never invent medical diagnoses.',
        'Keep macro math consistent: protein * 4 + carbs * 4 + fat * 9 approx equals kcal.',
        safeFocusArea ? `Prioritize analysis on: ${safeFocusArea}.` : '',
        'Respond ONLY with a valid JSON object matching this exact schema:',
        '{',
        '  "summary": "2-3 sentence coaching summary",',
        '  "nutritionInsights": ["2-3 concrete nutrition/macro/hydration observations"],',
        '  "workoutInsights": ["2-3 concrete workout volume/adherence/recovery observations"],',
        '  "recommendedTargets": {',
        '    "kcal": 2000,',
        '    "protein": 160,',
        '    "carbs": 200,',
        '    "fat": 60,',
        '    "fibre": 30,',
        '    "waterMl": 2800,',
        '    "rationale": "1-2 sentence explanation"',
        '  },',
        '  "actionSteps": ["3 specific next-week coach action steps"]',
        '}',
      ]
        .filter(Boolean)
        .join('\n');

      const raw = await callGroqChat({
        apiKey,
        jsonMode: true,
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: `Analyze this client's past 7-day nutrition and workout data and return JSON:\n${serializedSummary}`,
          },
        ],
      });

      const parsed = extractJsonObject(raw);
      const rec =
        parsed.recommendedTargets && typeof parsed.recommendedTargets === 'object'
          ? (parsed.recommendedTargets as Record<string, unknown>)
          : {};

      const protein = toInt(rec.protein, 150, 40, 450);
      const carbs = toInt(rec.carbs, 190, 20, 800);
      const fat = toInt(rec.fat, 60, 15, 250);
      const computedKcal = protein * 4 + carbs * 4 + fat * 9;

      return res.json({
        summary: toStr(parsed.summary, 'Steady adherence across the past 7 days with clear room to fine-tune recovery and protein consistency.'),
        nutritionInsights: toCleanStringArray(parsed.nutritionInsights),
        workoutInsights: toCleanStringArray(parsed.workoutInsights),
        recommendedTargets: {
          kcal: toInt(rec.kcal, computedKcal, 900, 6500),
          protein,
          carbs,
          fat,
          fibre: toInt(rec.fibre, 30, 10, 100),
          waterMl: toInt(rec.waterMl, 2800, 1000, 6000),
          rationale: toStr(rec.rationale, 'Targets aligned with recent intake, training volume, and body composition goals.'),
        },
        actionSteps: toCleanStringArray(parsed.actionSteps),
      });
    } catch (err) {
      return handleGroqError(res, err);
    }
  });

  app.post('/api/coach/generate-plan', async (req, res) => {
    if (!(await requireBackendAccess(req, res, 'coach'))) return;
    const apiKey = getGroqApiKey();
    if (!apiKey) {
      return res.status(503).json({
        error: 'GROQ_API_KEY is not configured in server secrets. Add it in Settings > Secrets to generate AI plans.',
      });
    }

    try {
      const { goal, dietPreference, equipment, daysPerWeek, targetKcal, notes } = req.body ?? {};
      const safeDays = toInt(daysPerWeek, 4, 1, 7);
      const safeGoal = toStr(goal, 'Lean fat loss & strength retention').slice(0, 500);
      const safeDiet = toStr(dietPreference, 'Balanced high-protein').slice(0, 300);
      const safeEquipment = toStr(equipment, 'Full gym').slice(0, 120);
      const safeKcal = targetKcal ? toInt(targetKcal, 2000, 1000, 6000) : null;
      const safeNotes = toStr(notes, '').slice(0, 1500);

      const systemPrompt = [
        'You are a registered sports dietitian and strength coach creating a complete 7-day nutrition + workout template for Calothrix.',
        'Return realistic daily meals across breakfast, lunch, snack, dinner and a complete 7-day schedule (dayIndex 0=Sun through 6=Sat) matching the requested training days per week.',
        'Ensure protein * 4 + carbs * 4 + fat * 9 roughly equals kcal, and prescribe safe, balanced exercises.',
        'Respond ONLY with a valid JSON object matching this exact schema:',
        '{',
        '  "name": "Plan Name",',
        '  "category": "Fat Loss | Muscle Gain | Recomp | Conditioning",',
        '  "split": "e.g. 4x Upper / Lower",',
        '  "kcal": 2000,',
        '  "protein": 165,',
        '  "carbs": 195,',
        '  "fat": 60,',
        '  "fibre": 30,',
        '  "waterGoalMl": 2800,',
        '  "dietaryNotes": "Short coaching guidance",',
        '  "prescribedMeals": [',
        '    {',
        '      "slot": "breakfast | lunch | snack | dinner",',
        '      "title": "Meal Title",',
        '      "itemsSummary": "Measured ingredients summary",',
        '      "kcal": 500,',
        '      "protein": 40,',
        '      "carbs": 50,',
        '      "fat": 15,',
        '      "fibre": 7,',
        '      "coachTip": "Optional swap or prep note"',
        '    }',
        '  ],',
        '  "weeklySchedule": [',
        '    {',
        '      "dayIndex": 0,',
        '      "isRest": true,',
        '      "focus": "Rest",',
        '      "durationMin": 0,',
        '      "exercises": [{ "name": "Exercise", "muscleGroup": "Muscle", "setsReps": "3 × 10" }]',
        '    }',
        '  ]',
        '}',
      ].join('\n');

      const userPrompt = [
        `Goal: ${safeGoal}`,
        `Diet preference: ${safeDiet}`,
        `Equipment: ${safeEquipment}`,
        `Training days per week: ${safeDays}`,
        safeKcal ? `Target daily calories: ${safeKcal} kcal` : 'Choose appropriate calories for the goal',
        safeNotes ? `Additional coach notes: ${safeNotes}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const raw = await callGroqChat({
        apiKey,
        jsonMode: true,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      });

      const parsed = extractJsonObject(raw);
      const validSlots = new Set(['breakfast', 'lunch', 'snack', 'dinner']);
      const rawMeals = Array.isArray(parsed.prescribedMeals) ? parsed.prescribedMeals : [];
      const prescribedMeals = rawMeals
        .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
        .map((m) => {
          const slotRaw = toStr(m.slot, 'lunch').toLowerCase();
          const slot = validSlots.has(slotRaw) ? slotRaw : 'lunch';
          return {
            slot,
            title: toStr(m.title, 'Balanced Meal'),
            itemsSummary: toStr(m.itemsSummary, 'High-protein balanced meal ingredients'),
            kcal: toInt(m.kcal, 450, 50, 2500),
            protein: toInt(m.protein, 35, 0, 200),
            carbs: toInt(m.carbs, 45, 0, 300),
            fat: toInt(m.fat, 14, 0, 150),
            fibre: toInt(m.fibre, 6, 0, 60),
            coachTip: toStr(m.coachTip, ''),
          };
        });

      const protein = toInt(parsed.protein, 160, 40, 450);
      const carbs = toInt(parsed.carbs, 195, 20, 800);
      const fat = toInt(parsed.fat, 60, 15, 250);
      const computedKcal = protein * 4 + carbs * 4 + fat * 9;

      return res.json({
        name: toStr(parsed.name, `${safeGoal.slice(0, 32)} Plan`),
        category: toStr(parsed.category, 'Recomp'),
        split: toStr(parsed.split, `${safeDays}x Custom Split`),
        kcal: toInt(parsed.kcal, safeKcal ?? computedKcal, 900, 6500),
        protein,
        carbs,
        fat,
        fibre: toInt(parsed.fibre, 30, 10, 100),
        waterGoalMl: toInt(parsed.waterGoalMl, 2800, 1000, 6000),
        dietaryNotes: toStr(parsed.dietaryNotes, 'Prioritize protein consistency and hydration around training.'),
        prescribedMeals,
        weeklySchedule: normalizeWorkoutSchedule(parsed.weeklySchedule, 45),
      });
    } catch (err) {
      return handleGroqError(res, err);
    }
  });

  app.post('/api/coach/chat', async (req, res) => {
    if (!(await requireBackendAccess(req, res, 'coach'))) return;
    const apiKey = getGroqApiKey();
    if (!apiKey) {
      return res.status(503).json({
        error: 'GROQ_API_KEY is not configured in server secrets. Add it in Settings > Secrets to chat with AI Coach.',
      });
    }

    try {
      const { message, clientContext, history } = req.body ?? {};
      if (!message || typeof message !== 'string' || !message.trim()) {
        return res.status(400).json({ error: 'message is required.' });
      }
      const trimmedMessage = message.trim();
      if (trimmedMessage.length > 4000) {
        return res.status(400).json({ error: 'Message is too long (max 4,000 characters).' });
      }
      const serializedContext =
        clientContext && typeof clientContext === 'object' && !Array.isArray(clientContext)
          ? JSON.stringify(clientContext)
          : '';
      if (serializedContext.length > 60_000) {
        return res.status(413).json({ error: 'clientContext payload is too large.' });
      }

      const systemInstruction = [
        'You are the Calothrix AI Dietitian & Strength Coach Copilot assisting a personal trainer.',
        "Base every answer on the client's actual 7-day nutrition logs, macro adherence, hydration, weight trend, and workout sessions provided below.",
        'Keep answers concise, structured with short bullet points when helpful, and actionable for a coach.',
        serializedContext ? `Client context JSON:\n${serializedContext}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const historyMessages: GroqMessage[] = Array.isArray(history)
        ? history
            .slice(-6)
            .filter(
              (m): m is { role?: string; text?: string } =>
                Boolean(m && typeof m === 'object' && typeof m.text === 'string' && m.text.trim())
            )
            .map((m) => ({
              role: m.role === 'coach' ? ('user' as const) : ('assistant' as const),
              content: String(m.text).slice(0, 1500),
            }))
        : [];

      const reply = await callGroqChat({
        apiKey,
        jsonMode: false,
        messages: [
          { role: 'system', content: systemInstruction },
          ...historyMessages,
          { role: 'user', content: trimmedMessage },
        ],
      });

      return res.json({
        reply: reply || 'No response returned. Please try rephrasing your question.',
      });
    } catch (err) {
      return handleGroqError(res, err);
    }
  });

  app.post('/api/coach/workout-ai', async (req, res) => {
    if (!(await requireBackendAccess(req, res, 'coach'))) return;
    const apiKey = getGroqApiKey();
    if (!apiKey) {
      return res.status(503).json({
        error: 'GROQ_API_KEY is not configured in server secrets. Add it in Settings > Secrets to use AI Workout Copilot.',
      });
    }

    try {
      const {
        mode = 'generate',
        prompt,
        goal,
        equipment,
        daysPerWeek,
        sessionMinutes,
        splitStyle,
        currentSchedule,
        targetDayIndex,
        clientSummary,
      } = req.body ?? {};

      if ((!prompt || typeof prompt !== 'string' || !prompt.trim()) && mode === 'modify') {
        return res.status(400).json({ error: 'Please describe what you want AI to change.' });
      }
      if (typeof prompt === 'string' && prompt.length > 4000) {
        return res.status(400).json({ error: 'Prompt is too long (max 4,000 characters).' });
      }

      const safeDays = toInt(daysPerWeek, 4, 1, 7);
      const safeSessionMin = toInt(sessionMinutes, 45, 15, 180);

      const systemPrompt = [
        'You are an NSCA-certified strength & conditioning coach inside Calothrix Coach Portal.',
        'Always return a complete 7-day weeklySchedule covering ALL 7 days: dayIndex 0 (Sunday) through 6 (Saturday) with zero missing dayIndex values.',
        'Format setsReps concisely like "4 × 8", "3 × 10", or "3 × 45s" using the " × " character.',
        'Use clean muscleGroup labels like Chest, Upper chest, Back, Lats, Mid back, Shoulders, Side delts, Rear delts, Biceps, Triceps, Quads · Glutes, Hamstrings, Calves, Glutes, Core, Abs.',
        'For rest days set isRest: true, focus: "Rest", durationMin: 0, exercises: [].',
        'For training days set isRest: false, realistic durationMin (e.g. 30-75), and 4-6 balanced exercises matching the requested equipment.',
        'In changedDayIndices, list the exact dayIndex integers (0-6) that were newly created or modified.',
        mode === 'modify'
          ? 'Preserve all unmodified days from currentSchedule unless the coach asks to rebuild the entire week.'
          : mode === 'suggest-day'
          ? `Focus specifically on upgrading or building dayIndex ${Number(targetDayIndex ?? 1)} while preserving all other days from currentSchedule.`
          : 'Design a safe, progressive weekly split aligned with the coach prompt, goal, equipment, and daysPerWeek.',
        'Respond ONLY with a valid JSON object matching this exact schema:',
        '{',
        '  "planName": "Concise workout plan title",',
        '  "splitLabel": "e.g. Upper / Lower · 4d",',
        '  "summary": "1-2 concise coaching sentences explaining the split or changes made",',
        '  "changedDayIndices": [1, 2, 4, 5],',
        '  "weeklySchedule": [',
        '    {',
        '      "dayIndex": 0,',
        '      "isRest": true,',
        '      "focus": "Rest",',
        '      "durationMin": 0,',
        '      "exercises": [{ "name": "Exercise name", "muscleGroup": "Muscle", "setsReps": "3 × 10" }]',
        '    }',
        '  ]',
        '}',
      ].join('\n');

      const userPrompt = [
        `Mode: ${String(mode).slice(0, 40)}`,
        prompt ? `Coach prompt: ${String(prompt).slice(0, 4000)}` : '',
        goal ? `Training goal: ${String(goal).slice(0, 200)}` : '',
        equipment ? `Available equipment: ${String(equipment).slice(0, 120)}` : '',
        `Target training days per week: ${safeDays}`,
        `Target session duration: ${safeSessionMin} min`,
        splitStyle ? `Preferred split style: ${String(splitStyle).slice(0, 160)}` : '',
        typeof targetDayIndex === 'number' ? `Target dayIndex: ${targetDayIndex}` : '',
        clientSummary ? `Target client context:\n${JSON.stringify(clientSummary).slice(0, 20_000)}` : '',
        Array.isArray(currentSchedule)
          ? `Current 7-day schedule:\n${JSON.stringify(currentSchedule).slice(0, 20_000)}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      const raw = await callGroqChat({
        apiKey,
        jsonMode: true,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      });

      const parsed = extractJsonObject(raw);
      const weeklySchedule = normalizeWorkoutSchedule(parsed.weeklySchedule, safeSessionMin);
      const changedRaw = Array.isArray(parsed.changedDayIndices) ? parsed.changedDayIndices : [];
      const changedDayIndices = Array.from(
        new Set(
          changedRaw
            .map((d) => Number(d))
            .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
        )
      );

      return res.json({
        planName: toStr(parsed.planName, `${safeDays}-Day Training Plan`),
        splitLabel: toStr(parsed.splitLabel, `${safeDays}d Split`),
        summary: toStr(parsed.summary, 'Updated weekly training split.'),
        changedDayIndices,
        weeklySchedule,
      });
    } catch (err) {
      return handleGroqError(res, err);
    }
  });

  app.post('/api/coach/recipe-ai', async (req, res) => {
    if (!(await requireBackendAccess(req, res, 'coach'))) return;
    const apiKey = getGroqApiKey();
    if (!apiKey) {
      return res.status(503).json({
        error: 'GROQ_API_KEY is not configured in server secrets. Add it in Settings > Secrets to use AI Recipe Writer.',
      });
    }

    try {
      const {
        mode = 'full',
        prompt,
        name,
        category,
        serving,
        prepMinutes,
        protein,
        carbs,
        fat,
        fibre,
        kcal,
        ingredients,
        prepSteps,
        coachNote,
      } = req.body ?? {};

      const safeMode =
        mode === 'ingredients' ||
        mode === 'prep' ||
        mode === 'ingredients-and-prep' ||
        mode === 'full'
          ? mode
          : 'full';

      const existingIngredients = toCleanStringArray(ingredients);
      const existingSteps = toCleanStringArray(prepSteps, { stripNumbers: true });

      const systemPrompt = [
        'You are a sports culinary nutritionist helping a fitness coach write practical, appetizing, macro-accurate recipes.',
        'Always provide clear metric measurements in ingredients (e.g., "175g chicken breast, trimmed", "140g cooked jasmine rice").',
        'Write concise, clear preparation steps (1-2 sentences per step, 3-6 steps total, WITHOUT leading numbers like "1." or "Step 1:").',
        'Keep macro math consistent: protein * 4 + carbs * 4 + fat * 9 approx equals kcal.',
        safeMode === 'ingredients'
          ? 'TASK: Turn the coach\'s written or spoken description (Coach request) into a clean, accurately measured metric "ingredients" array tailored to the recipe name and macros. Always return at least 2 concrete items in "ingredients". Do not invent unrelated dishes if the coach specified what they used.'
          : safeMode === 'prep'
          ? 'TASK: Turn the coach\'s written or spoken description (Coach request) of what they did into 3-6 clear, logical, step-wise instructions in "prepSteps" (without leading numbers like "1."). Always return a non-empty "prepSteps" array.'
          : safeMode === 'ingredients-and-prep'
          ? 'TASK: Write cohesive, practical measured "ingredients" and step-by-step "prepSteps" for the given recipe.'
          : 'TASK: Draft a complete recipe including name, category, serving size, prepMinutes, macros, ingredients list, preparation steps, and a practical coachNote.',
        'Respond ONLY with a valid JSON object matching this exact schema:',
        '{',
        '  "name": "Recipe Title",',
        '  "category": "breakfast | lunch-dinner | snack",',
        '  "prepMinutes": 15,',
        '  "serving": "1 bowl · 360 g",',
        '  "kcal": 480,',
        '  "protein": 38,',
        '  "carbs": 48,',
        '  "fat": 14,',
        '  "fibre": 7,',
        '  "ingredients": ["175g chicken breast, trimmed", "150g cooked jasmine rice"],',
        '  "prepSteps": ["Season chicken and sear 5-6 minutes per side until cooked through.", "Slice and serve warm over rice with greens."],',
        '  "coachNote": "Optional swap or meal prep tip"',
        '}',
      ].join('\n');

      const inputParts = [
        `Mode: ${safeMode}`,
        prompt ? `Coach request: ${String(prompt).slice(0, 4000)}` : '',
        name ? `Recipe title: ${String(name).slice(0, 200)}` : '',
        category ? `Category: ${String(category).slice(0, 40)}` : '',
        serving ? `Serving size: ${String(serving).slice(0, 120)}` : '',
        prepMinutes ? `Prep time: ${Math.max(0, Math.min(600, Number(prepMinutes) || 0))} min` : '',
        kcal || protein || carbs || fat
          ? `Current nutrition targets: ${Number(kcal ?? 0)} kcal, ${Number(protein ?? 0)}g P, ${Number(carbs ?? 0)}g C, ${Number(fat ?? 0)}g F, ${Number(fibre ?? 0)}g fibre`
          : '',
        existingIngredients.length > 0
          ? `Current ingredients:\n${existingIngredients.slice(0, 60).map((i) => `- ${i.slice(0, 240)}`).join('\n')}`
          : '',
        existingSteps.length > 0
          ? `Current steps:\n${existingSteps.slice(0, 30).map((s, i) => `${i + 1}. ${s.slice(0, 400)}`).join('\n')}`
          : '',
        coachNote ? `Coach note: ${String(coachNote).slice(0, 1000)}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const raw = await callGroqChat({
        apiKey,
        jsonMode: true,
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: inputParts || 'Create a high-protein balanced meal bowl recipe in JSON.',
          },
        ],
      });

      const parsed = extractJsonObject(raw);
      const validCategories = new Set(['breakfast', 'lunch-dinner', 'snack']);
      const rawCat = toStr(parsed.category, toStr(category, 'lunch-dinner')).toLowerCase();
      const safeCategory = validCategories.has(rawCat) ? rawCat : 'lunch-dinner';

      const parsedProtein = toInt(parsed.protein, toInt(protein, 32, 0, 250), 0, 250);
      const parsedCarbs = toInt(parsed.carbs, toInt(carbs, 45, 0, 400), 0, 400);
      const parsedFat = toInt(parsed.fat, toInt(fat, 12, 0, 200), 0, 200);
      const computedKcal = parsedProtein * 4 + parsedCarbs * 4 + parsedFat * 9;

      const normalizedIngredients = toCleanStringArray(parsed.ingredients);
      const normalizedSteps = toCleanStringArray(parsed.prepSteps, { stripNumbers: true });

      return res.json({
        name: toStr(parsed.name, toStr(name, 'Coach High-Protein Recipe')),
        category: safeCategory,
        prepMinutes: toInt(parsed.prepMinutes, toInt(prepMinutes, 15, 1, 240), 1, 240),
        serving: toStr(parsed.serving, toStr(serving, '1 serving')),
        kcal: toInt(parsed.kcal, computedKcal || toInt(kcal, 420, 0, 3000), 0, 3000),
        protein: parsedProtein,
        carbs: parsedCarbs,
        fat: parsedFat,
        fibre: toInt(parsed.fibre, toInt(fibre, 6, 0, 100), 0, 100),
        ingredients: normalizedIngredients.length > 0 ? normalizedIngredients : existingIngredients,
        prepSteps: normalizedSteps.length > 0 ? normalizedSteps : existingSteps,
        coachNote: toStr(parsed.coachNote, toStr(coachNote, '')),
      });
    } catch (err) {
      return handleGroqError(res, err);
    }
  });

  app.post('/api/coach/transcribe-audio', async (req, res) => {
    if (!(await requireBackendAccess(req, res, 'transcribe'))) return;
    const apiKey = getGroqApiKey();
    if (!apiKey) {
      return res.status(503).json({
        error: 'GROQ_API_KEY is not configured in server secrets. Add it in Settings > Secrets to enable voice transcription.',
      });
    }

    try {
      const { audioBase64, mimeType, context } = req.body ?? {};
      if (!audioBase64 || typeof audioBase64 !== 'string') {
        return res.status(400).json({ error: 'Audio recording data is required.' });
      }
      if (audioBase64.length > 10 * 1024 * 1024) {
        return res.status(413).json({ error: 'Audio recording is too large (max ~7 MB).' });
      }

      const rawMime =
        typeof mimeType === 'string' && mimeType.trim()
          ? mimeType.split(';')[0].trim().toLowerCase()
          : 'audio/webm';
      const cleanMime = MIME_EXT_MAP[rawMime] ? rawMime : 'audio/webm';
      const ext = MIME_EXT_MAP[cleanMime] || 'webm';

      const audioBuffer = Buffer.from(audioBase64, 'base64');
      if (audioBuffer.byteLength < 64) {
        return res.status(400).json({ error: 'Audio recording was empty. Please speak and try again.' });
      }

      const promptContext =
        context === 'ingredients'
          ? 'The speaker is listing recipe ingredients and food measurements.'
          : context === 'prep'
          ? 'The speaker is explaining cooking and recipe preparation steps.'
          : context === 'meal'
          ? 'The speaker is describing meals or foods they ate with quantities.'
          : 'The speaker is describing a nutrition recipe.';

      const runTranscribe = async (whisperModel: string): Promise<string> => {
        const formData = new FormData();
        formData.append('file', new Blob([audioBuffer], { type: cleanMime }), `voice-note.${ext}`);
        formData.append('model', whisperModel);
        formData.append('prompt', promptContext);
        formData.append('response_format', 'json');

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 30_000);
        try {
          const response = await fetch(GROQ_TRANSCRIBE_URL, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${apiKey}`,
            },
            body: formData,
            signal: controller.signal,
          });

          const data = (await response.json().catch(() => ({}))) as {
            text?: string;
            error?: { message?: string; code?: string };
          };

          if (!response.ok) {
            throw new GroqApiError(
              data?.error?.message || `Transcription failed (${response.status})`,
              response.status,
              data?.error?.code
            );
          }

          return typeof data?.text === 'string' ? data.text.trim() : '';
        } catch (err) {
          if (err instanceof Error && err.name === 'AbortError') {
            throw new GroqApiError('Voice transcription timed out. Please try again.', 504);
          }
          throw err;
        } finally {
          clearTimeout(timer);
        }
      };

      const whisperModels = await getAutoWhisperModels(apiKey);
      let transcript = '';
      let lastErr: unknown;
      let succeeded = false;
      for (const modelId of whisperModels.slice(0, 3)) {
        try {
          transcript = await runTranscribe(modelId);
          succeeded = true;
          break;
        } catch (err) {
          lastErr = err;
          if (isModelUnavailableError(err)) {
            cachedModels = null;
            continue;
          }
          throw err;
        }
      }
      if (!succeeded) {
        throw lastErr instanceof Error
          ? lastErr
          : new GroqApiError('No active Groq speech model is currently available.', 503);
      }

      return res.json({ transcript });
    } catch (err) {
      return handleGroqError(res, err);
    }
  });

  app.post('/api/food/analyze-text', async (req, res) => {
    if (!(await requireBackendAccess(req, res, 'food'))) return;
    const apiKey = getGroqApiKey();
    if (!apiKey) {
      return res.status(503).json({
        error: 'GROQ_API_KEY is not configured in server secrets. Add it in Settings > Secrets to use AI Voice & Meal Analysis.',
      });
    }

    try {
      const { text } = req.body ?? {};
      if (!text || typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ error: 'Describe what you ate first.' });
      }
      const trimmed = text.trim();
      if (trimmed.length > 2000) {
        return res.status(400).json({ error: 'Description is too long (max 2,000 characters).' });
      }

      const systemPrompt = [
        'You are a registered sports dietitian analyzing a user\'s spoken or typed meal description.',
        'Break the description into individual food items with realistic portion sizes and accurate calories, protein, carbs, fat, and fibre.',
        'Support Indian, Mediterranean, Western, Asian, and home-cooked dishes accurately.',
        'Keep macro math consistent: protein * 4 + carbs * 4 + fat * 9 approx equals kcal.',
        'Respond ONLY with a valid JSON object matching this exact schema:',
        '{',
        '  "summaryName": "Short meal title (2-6 words)",',
        '  "serving": "Overall portion e.g. 1 meal",',
        '  "ingredientsSummary": "Comma-separated summary of items with portions",',
        '  "items": [',
        '    {',
        '      "name": "Specific food item",',
        '      "serving": "2 large (100 g)",',
        '      "kcal": 156,',
        '      "protein": 13,',
        '      "carbs": 1,',
        '      "fat": 11,',
        '      "fibre": 0',
        '    }',
        '  ]',
        '}',
      ].join('\n');

      const raw = await callGroqChat({
        apiKey,
        jsonMode: true,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: `Analyze this meal and return JSON:\n${trimmed}` },
        ],
      });

      const parsed = extractJsonObject(raw);
      const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
      const items: NormalizedFoodScanItem[] = rawItems
        .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === 'object'))
        .map((it) => {
          const protein = toInt(it.protein, 0, 0, 300);
          const carbs = toInt(it.carbs, 0, 0, 500);
          const fat = toInt(it.fat, 0, 0, 250);
          const fibre = toInt(it.fibre, 0, 0, 120);
          const computed = protein * 4 + carbs * 4 + fat * 9;
          return {
            name: toStr(it.name, 'Food item'),
            serving: toStr(it.serving, '1 serving'),
            kcal: toInt(it.kcal, computed, 0, 4000),
            protein,
            carbs,
            fat,
            fibre,
          };
        })
        .filter((it) => it.name.length > 0);

      if (items.length === 0) {
        return res.status(422).json({
          error: 'Could not identify specific food items from that description. Try adding portions or food names.',
        });
      }

      const totals = items.reduce(
        (acc, it) => ({
          kcal: acc.kcal + it.kcal,
          protein: acc.protein + it.protein,
          carbs: acc.carbs + it.carbs,
          fat: acc.fat + it.fat,
          fibre: acc.fibre + it.fibre,
        }),
        { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }
      );

      const fallbackTitle = items.map((it) => it.name).join(' + ').slice(0, 80);
      const fallbackSummary = items.map((it) => `${it.name} (${it.serving})`).join(', ');

      return res.json({
        summaryName: toStr(parsed.summaryName, fallbackTitle),
        serving: toStr(parsed.serving, items.length === 1 ? items[0].serving : '1 meal'),
        ingredientsSummary: toStr(parsed.ingredientsSummary, fallbackSummary),
        totals,
        items,
      });
    } catch (err) {
      return handleGroqError(res, err);
    }
  });

  app.post('/api/food/scan', async (req, res) => {
    if (!(await requireBackendAccess(req, res, 'food'))) return;
    try {
      const { mode = 'food', imageBase64, barcode } = req.body ?? {};
      const safeMode = mode === 'label' || mode === 'barcode' ? mode : 'food';
      const imageDataUrl = normalizeImageDataUrl(imageBase64);
      const rawBarcode = typeof barcode === 'string' ? barcode.replace(/[^\d]/g, '') : '';

      if (safeMode === 'barcode') {
        if (!rawBarcode && !imageDataUrl) {
          return res.status(400).json({
            error: 'Capture a barcode photo or enter the barcode digits.',
          });
        }

        let resolvedCode = rawBarcode;
        let visionParsed: Record<string, unknown> | null = null;

        if (!resolvedCode && imageDataUrl) {
          const apiKey = getGroqApiKey();
          if (apiKey) {
            try {
              const raw = await callGroqChat({
                apiKey,
                modelSelector: 'vision',
                jsonMode: true,
                messages: [
                  {
                    role: 'system',
                    content: [
                      'You are a nutrition & barcode scanner assistant.',
                      'Look at the photo and extract any printed barcode digits (EAN-13, UPC-A, EAN-8, etc.) AND any visible product name or nutrition facts.',
                      'If neither a readable barcode nor visible nutrition/product info is present, set unreadable: true.',
                      'Respond ONLY with JSON:',
                      '{',
                      '  "unreadable": false,',
                      '  "reason": "",',
                      '  "barcode": "digits only or empty string",',
                      '  "name": "Product name if visible",',
                      '  "brand": "Brand name if visible",',
                      '  "serving": "Serving size if visible e.g. 1 pack (200 ml)",',
                      '  "kcal": 0,',
                      '  "protein": 0,',
                      '  "carbs": 0,',
                      '  "fat": 0,',
                      '  "fibre": 0,',
                      '  "ingredientsSummary": "Visible ingredients if any"',
                      '}',
                    ].join('\n'),
                  },
                  {
                    role: 'user',
                    content: [
                      { type: 'text', text: 'Read the barcode digits and any visible product or nutrition info from this image.' },
                      { type: 'image_url', image_url: { url: imageDataUrl } },
                    ],
                  },
                ],
              });
              visionParsed = extractJsonObject(raw);
              const extractedCode = toStr(visionParsed.barcode, '').replace(/[^\d]/g, '');
              if (extractedCode.length >= 6 && extractedCode.length <= 18) {
                resolvedCode = extractedCode;
              }
            } catch {
              // Proceed to Open Food Facts check or clear error below
            }
          }
        }

        if (resolvedCode.length >= 6 && resolvedCode.length <= 18) {
          const offResult = await fetchOpenFoodFactsProduct(resolvedCode);
          if (offResult) {
            return res.json({
              source: 'openfoodfacts',
              barcode: offResult.barcode,
              productImageUrl: offResult.productImageUrl,
              meal: offResult.meal,
            });
          }
        }

        if (visionParsed && visionParsed.unreadable !== true) {
          const normalized = normalizeVisionMeal(visionParsed, 'Barcode Scan');
          if (
            normalized.name !== 'Scanned Meal' &&
            (normalized.kcal > 0 || normalized.protein > 0 || normalized.carbs > 0 || normalized.fat > 0)
          ) {
            return res.json({
              source: 'groq-vision',
              barcode: resolvedCode || undefined,
              meal: normalized,
            });
          }
        }

        return res.status(422).json({
          error: resolvedCode
            ? `Product for barcode ${resolvedCode} was not found in Open Food Facts. Try scanning the nutrition facts label instead.`
            : 'Could not read a barcode in this photo. Align the numbers clearly, type the barcode digits, or switch to Label mode.',
        });
      }

      if (!imageDataUrl) {
        return res.status(400).json({ error: 'A meal or label image is required to scan.' });
      }

      const apiKey = getGroqApiKey();
      if (!apiKey) {
        return res.status(503).json({
          error: 'GROQ_API_KEY is not configured in server secrets. Add it in Settings > Secrets to enable AI Scanning.',
        });
      }

      const systemPrompt =
        safeMode === 'label'
          ? [
              'You are a precision nutrition facts label reader.',
              'Read the nutrition facts panel in the image accurately per listed serving size.',
              'If the image is blurry, blank, or does not show a nutrition label or food packaging, set unreadable: true with a brief reason.',
              'Respond ONLY with a valid JSON object matching this exact schema:',
              '{',
              '  "unreadable": false,',
              '  "reason": "",',
              '  "name": "Product name (or Nutrition Label Item)",',
              '  "brand": "Brand name if visible else Nutrition Label",',
              '  "serving": "Listed serving size e.g. 1 cup (170 g)",',
              '  "kcal": 140,',
              '  "protein": 18,',
              '  "carbs": 7,',
              '  "fat": 4,',
              '  "fibre": 0,',
              '  "ingredientsSummary": "Comma-separated ingredients if visible else empty string",',
              '  "items": [{ "name": "Item", "serving": "1 cup (170 g)", "kcal": 140, "protein": 18, "carbs": 7, "fat": 4, "fibre": 0 }]',
              '}',
            ].join('\n')
          : [
              'You are a sports dietitian analyzing a photo of a meal or food.',
              'Identify the dish and each visible component, estimate realistic serving size and weight, and calculate accurate calories, protein, carbs, fat, and fibre.',
              'Keep macro math consistent: protein * 4 + carbs * 4 + fat * 9 approx equals kcal.',
              'If there is no identifiable food or beverage in the photo, set unreadable: true with a brief helpful reason.',
              'Respond ONLY with a valid JSON object matching this exact schema:',
              '{',
              '  "unreadable": false,',
              '  "reason": "",',
              '  "name": "Concise appetizing meal title",',
              '  "brand": "AI Food Scan",',
              '  "serving": "1 bowl (380 g)",',
              '  "kcal": 540,',
              '  "protein": 42,',
              '  "carbs": 52,',
              '  "fat": 16,',
              '  "fibre": 6,',
              '  "ingredientsSummary": "Comma-separated visible foods with estimated weights",',
              '  "items": [',
              '    { "name": "Component food", "serving": "180 g", "kcal": 290, "protein": 36, "carbs": 0, "fat": 12, "fibre": 0 }',
              '  ]',
              '}',
            ].join('\n');

      const raw = await callGroqChat({
        apiKey,
        modelSelector: 'vision',
        jsonMode: true,
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text:
                  safeMode === 'label'
                    ? 'Read this nutrition label accurately and return JSON.'
                    : 'Identify this meal, estimate portions and macros, and return JSON.',
              },
              { type: 'image_url', image_url: { url: imageDataUrl } },
            ],
          },
        ],
      });

      const parsed = extractJsonObject(raw);
      if (parsed.unreadable === true) {
        return res.status(422).json({
          error: toStr(
            parsed.reason,
            safeMode === 'label'
              ? 'Could not read a nutrition facts label clearly. Hold the camera closer in good light.'
              : 'No food or meal could be clearly identified in that photo. Please try again.'
          ),
        });
      }

      const meal = normalizeVisionMeal(
        parsed,
        safeMode === 'label' ? 'Nutrition Label' : 'AI Food Scan'
      );

      return res.json({
        source: 'groq-vision',
        meal,
      });
    } catch (err) {
      return handleGroqError(res, err);
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Calothrix server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Calothrix server:', err);
  process.exit(1);
});
