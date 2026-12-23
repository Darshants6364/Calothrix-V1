import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const audioAiKey = process.env.GEMINI_API_KEY?.trim();
// Audio transcription requires v1beta on @google/genai.
const audioAi = audioAiKey
  ? new GoogleGenAI({
      apiKey: audioAiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

function handleGeminiError(res: express.Response, err: unknown) {
  const message =
    err instanceof Error ? err.message : 'Unable to reach Gemini coaching assistant.';
  const lower = message.toLowerCase();
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return res.status(403).json({
      error: 'Gemini API key is missing or invalid. Please check Settings > Secrets.',
    });
  }
  if (lower.includes('resource_exhausted') || lower.includes('429')) {
    return res.status(429).json({
      error: 'AI quota reached for now. Please try again in a moment.',
    });
  }
  return res.status(500).json({ error: message });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()) });
  });

  app.post('/api/coach/analyze-client', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in server secrets. Add it in Settings > Secrets to enable AI Coaching.',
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

      const systemInstruction = [
        'You are an experienced sports dietitian and certified strength & conditioning coach inside Calothrix Coach Portal.',
        'Analyze the client\'s past 7 days of real nutrition logs, macros, hydration, weight trend, and workout sessions.',
        'Be concise, practical, evidence-based, and encouraging. Never invent medical diagnoses.',
        'Keep macro math consistent: protein = 4 kcal/g, carbs = 4 kcal/g, fat = 9 kcal/g.',
        safeFocusArea ? `Prioritize analysis on: ${safeFocusArea}.` : '',
      ]
        .filter(Boolean)
        .join(' ');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: `Analyze this client's past 7-day nutrition and workout data and return practical coaching recommendations:\n${serializedSummary}`,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: {
                type: 'string',
                description: '2-3 sentence clinical/coaching summary of the past 7 days.',
              },
              nutritionInsights: {
                type: 'array',
                items: { type: 'string' },
                description: '2-3 concrete nutrition, macro, fibre, or hydration observations.',
              },
              workoutInsights: {
                type: 'array',
                items: { type: 'string' },
                description: '2-3 concrete training volume, adherence, recovery, or progression observations.',
              },
              recommendedTargets: {
                type: 'object',
                properties: {
                  kcal: { type: 'integer' },
                  protein: { type: 'integer' },
                  carbs: { type: 'integer' },
                  fat: { type: 'integer' },
                  fibre: { type: 'integer' },
                  waterMl: { type: 'integer' },
                  rationale: { type: 'string' },
                },
                required: ['kcal', 'protein', 'carbs', 'fat', 'fibre', 'waterMl', 'rationale'],
              },
              actionSteps: {
                type: 'array',
                items: { type: 'string' },
                description: '3 specific coach action steps or meal/exercise swaps for next week.',
              },
            },
            required: [
              'summary',
              'nutritionInsights',
              'workoutInsights',
              'recommendedTargets',
              'actionSteps',
            ],
          },
        },
      });

      const raw = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(raw);
      return res.json(parsed);
    } catch (err) {
      return handleGeminiError(res, err);
    }
  });

  app.post('/api/coach/generate-plan', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in server secrets. Add it in Settings > Secrets to generate AI plans.',
      });
    }

    try {
      const { goal, dietPreference, equipment, daysPerWeek, targetKcal, notes } = req.body ?? {};

      const systemInstruction = [
        'You are a registered sports dietitian and strength coach creating a complete 7-day nutrition + workout template for Calothrix.',
        'Return realistic daily meals across breakfast, lunch, snack, dinner and a complete 7-day schedule (dayIndex 0=Sun through 6=Sat) matching the requested training days per week.',
        'Ensure protein * 4 + carbs * 4 + fat * 9 roughly equals kcal, and prescribe safe, balanced exercises.',
      ].join(' ');

      const prompt = [
        `Goal: ${goal || 'Lean fat loss & strength retention'}`,
        `Diet preference: ${dietPreference || 'Balanced high-protein'}`,
        `Equipment: ${equipment || 'Full gym'}`,
        `Training days per week: ${daysPerWeek || 4}`,
        targetKcal ? `Target daily calories: ${targetKcal} kcal` : 'Choose appropriate calories for the goal',
        notes ? `Additional coach notes: ${notes}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              category: {
                type: 'string',
                description: 'Short label like Fat Loss, Muscle Gain, Recomp, or Conditioning',
              },
              split: { type: 'string' },
              kcal: { type: 'integer' },
              protein: { type: 'integer' },
              carbs: { type: 'integer' },
              fat: { type: 'integer' },
              fibre: { type: 'integer' },
              waterGoalMl: { type: 'integer' },
              dietaryNotes: { type: 'string' },
              prescribedMeals: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    slot: { type: 'string', enum: ['breakfast', 'lunch', 'snack', 'dinner'] },
                    title: { type: 'string' },
                    itemsSummary: { type: 'string' },
                    kcal: { type: 'integer' },
                    protein: { type: 'integer' },
                    carbs: { type: 'integer' },
                    fat: { type: 'integer' },
                    fibre: { type: 'integer' },
                    coachTip: { type: 'string' },
                  },
                  required: ['slot', 'title', 'itemsSummary', 'kcal', 'protein', 'carbs', 'fat', 'fibre'],
                },
              },
              weeklySchedule: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    dayIndex: { type: 'integer' },
                    isRest: { type: 'boolean' },
                    focus: { type: 'string' },
                    durationMin: { type: 'integer' },
                    exercises: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          name: { type: 'string' },
                          muscleGroup: { type: 'string' },
                          setsReps: { type: 'string' },
                        },
                        required: ['name', 'muscleGroup', 'setsReps'],
                      },
                    },
                  },
                  required: ['dayIndex', 'isRest', 'focus', 'durationMin', 'exercises'],
                },
              },
            },
            required: [
              'name',
              'category',
              'split',
              'kcal',
              'protein',
              'carbs',
              'fat',
              'fibre',
              'waterGoalMl',
              'dietaryNotes',
              'prescribedMeals',
              'weeklySchedule',
            ],
          },
        },
      });

      const raw = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(raw);
      return res.json(parsed);
    } catch (err) {
      return handleGeminiError(res, err);
    }
  });

  app.post('/api/coach/chat', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in server secrets. Add it in Settings > Secrets to chat with AI Coach.',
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
        'Base every answer on the client\'s actual 7-day nutrition logs, macro adherence, hydration, weight trend, and workout sessions provided below.',
        'Keep answers concise, structured with short bullet points when helpful, and actionable for a coach.',
        serializedContext ? `Client context JSON:\n${serializedContext}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const transcript = Array.isArray(history)
        ? history
            .slice(-6)
            .map((m: { role?: string; text?: string }) =>
              `${m?.role === 'coach' ? 'Coach' : 'AI'}: ${String(m?.text || '').slice(0, 1500)}`
            )
            .join('\n')
        : '';

      const input = transcript ? `${transcript}\nCoach: ${trimmedMessage}` : trimmedMessage;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input,
        store: false,
      });

      return res.json({
        reply: interaction.output_text?.trim() || 'No response returned. Please try rephrasing your question.',
      });
    } catch (err) {
      return handleGeminiError(res, err);
    }
  });

  app.post('/api/coach/workout-ai', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in server secrets. Add it in Settings > Secrets to use AI Workout Copilot.',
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

      const systemInstruction = [
        'You are an NSCA-certified strength & conditioning coach inside Calothrix Coach Portal.',
        'Always return a complete 7-day weeklySchedule covering dayIndex 0 (Sunday) through 6 (Saturday) with zero missing dayIndex values.',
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
      ].join(' ');

      const inputParts = [
        `Mode: ${mode}`,
        prompt ? `Coach prompt: ${String(prompt)}` : '',
        goal ? `Training goal: ${String(goal)}` : '',
        equipment ? `Available equipment: ${String(equipment)}` : '',
        daysPerWeek ? `Target training days per week: ${Number(daysPerWeek)}` : '',
        sessionMinutes ? `Target session duration: ${Number(sessionMinutes)} min` : '',
        splitStyle ? `Preferred split style: ${String(splitStyle)}` : '',
        typeof targetDayIndex === 'number' ? `Target dayIndex: ${targetDayIndex}` : '',
        clientSummary ? `Target client context:\n${JSON.stringify(clientSummary)}` : '',
        Array.isArray(currentSchedule)
          ? `Current 7-day schedule:\n${JSON.stringify(currentSchedule)}`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: inputParts,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              planName: {
                type: 'string',
                description: 'Concise workout plan title, e.g. "4-Day Knee-Friendly Muscle Gain"',
              },
              splitLabel: {
                type: 'string',
                description: 'Short split summary, e.g. "Upper / Lower · 4d"',
              },
              summary: {
                type: 'string',
                description: '1-2 concise coaching sentences explaining the split or changes made.',
              },
              changedDayIndices: {
                type: 'array',
                items: { type: 'integer' },
              },
              weeklySchedule: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    dayIndex: { type: 'integer' },
                    isRest: { type: 'boolean' },
                    focus: { type: 'string' },
                    durationMin: { type: 'integer' },
                    exercises: {
                      type: 'array',
                      items: {
                        type: 'object',
                        properties: {
                          name: { type: 'string' },
                          muscleGroup: { type: 'string' },
                          setsReps: { type: 'string' },
                        },
                        required: ['name', 'muscleGroup', 'setsReps'],
                      },
                    },
                  },
                  required: ['dayIndex', 'isRest', 'focus', 'durationMin', 'exercises'],
                },
              },
            },
            required: ['planName', 'splitLabel', 'summary', 'changedDayIndices', 'weeklySchedule'],
          },
        },
      });

      const raw = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(raw);
      return res.json(parsed);
    } catch (err) {
      return handleGeminiError(res, err);
    }
  });

  app.post('/api/coach/recipe-ai', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in server secrets. Add it in Settings > Secrets to use AI Recipe Writer.',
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

      const systemInstruction = [
        'You are a sports culinary nutritionist helping a fitness coach write practical, appetizing, macro-accurate recipes.',
        'Always provide metric measurements in ingredients (e.g., "175g chicken breast, trimmed", "140g cooked jasmine rice").',
        'Write concise, clear, numbered-ready preparation steps (1-2 sentences per step, 3-5 steps total).',
        'Keep macro math consistent: protein * 4 + carbs * 4 + fat * 9 approx equals kcal.',
        mode === 'ingredients'
          ? 'Turn the coach\'s written or spoken description (Coach request) into a clean, accurately measured metric ingredients list tailored to the recipe name and macros. Do not invent unnecessary extra ingredients if the coach already specified what they used.'
          : mode === 'prep'
          ? 'Turn the coach\'s written or spoken description (Coach request) of what they did into clear, logical, step-wise preparation instructions (3-6 concise sequential steps, 1-2 sentences each, without leading numbers like "1."). Use the recipe name and current ingredients as context.'
          : mode === 'ingredients-and-prep'
          ? 'Write cohesive, practical measured ingredients and step-by-step preparation instructions for the given recipe.'
          : 'Draft a complete recipe including name, category, serving size, prepMinutes, macros, ingredients list, preparation steps, and a practical coach swap tip.',
      ].join(' ');

      const inputParts = [
        `Mode: ${String(mode).slice(0, 40)}`,
        prompt ? `Coach request: ${String(prompt).slice(0, 4000)}` : '',
        name ? `Recipe title: ${String(name).slice(0, 200)}` : '',
        category ? `Category: ${String(category).slice(0, 40)}` : '',
        serving ? `Serving size: ${String(serving).slice(0, 120)}` : '',
        prepMinutes ? `Prep time: ${Math.max(0, Math.min(600, Number(prepMinutes) || 0))} min` : '',
        kcal || protein || carbs || fat
          ? `Current nutrition targets: ${Number(kcal ?? 0)} kcal, ${Number(protein ?? 0)}g P, ${Number(carbs ?? 0)}g C, ${Number(fat ?? 0)}g F, ${Number(fibre ?? 0)}g fibre`
          : '',
        Array.isArray(ingredients) && ingredients.length > 0
          ? `Current ingredients:\n${ingredients.slice(0, 60).map((i) => `- ${String(i).slice(0, 240)}`).join('\n')}`
          : '',
        Array.isArray(prepSteps) && prepSteps.length > 0
          ? `Current steps:\n${prepSteps.slice(0, 30).map((s, i) => `${i + 1}. ${String(s).slice(0, 400)}`).join('\n')}`
          : '',
        coachNote ? `Coach note: ${String(coachNote).slice(0, 1000)}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: inputParts || 'Create a high-protein balanced meal bowl recipe.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              category: { type: 'string', enum: ['breakfast', 'lunch-dinner', 'snack'] },
              prepMinutes: { type: 'integer' },
              serving: { type: 'string' },
              kcal: { type: 'integer' },
              protein: { type: 'integer' },
              carbs: { type: 'integer' },
              fat: { type: 'integer' },
              fibre: { type: 'integer' },
              ingredients: {
                type: 'array',
                items: { type: 'string' },
              },
              prepSteps: {
                type: 'array',
                items: { type: 'string' },
              },
              coachNote: { type: 'string' },
            },
            required: [
              'name',
              'category',
              'prepMinutes',
              'serving',
              'kcal',
              'protein',
              'carbs',
              'fat',
              'fibre',
              'ingredients',
              'prepSteps',
              'coachNote',
            ],
          },
        },
      });

      const raw = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(raw);
      return res.json(parsed);
    } catch (err) {
      return handleGeminiError(res, err);
    }
  });

  app.post('/api/coach/transcribe-audio', async (req, res) => {
    const activeAudioAi =
      audioAi ??
      (process.env.GEMINI_API_KEY?.trim()
        ? new GoogleGenAI({
            apiKey: process.env.GEMINI_API_KEY.trim(),
            apiVersion: 'v1beta',
            httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
          })
        : null);

    if (!activeAudioAi) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in server secrets. Add it in Settings > Secrets to enable voice transcription.',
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

      const ALLOWED_AUDIO_MIMES = new Set([
        'audio/webm',
        'audio/mp4',
        'audio/m4a',
        'audio/x-m4a',
        'audio/mpeg',
        'audio/mp3',
        'audio/ogg',
        'audio/wav',
        'audio/aac',
        'audio/flac',
      ]);
      const rawMime =
        typeof mimeType === 'string' && mimeType.trim()
          ? mimeType.split(';')[0].trim().toLowerCase()
          : 'audio/webm';
      const cleanMime = ALLOWED_AUDIO_MIMES.has(rawMime) ? rawMime : 'audio/webm';

      const promptContext =
        context === 'ingredients'
          ? 'The speaker is describing recipe ingredients and quantities.'
          : context === 'prep'
          ? 'The speaker is describing how they cooked or prepared a recipe.'
          : 'The speaker is describing a recipe.';

      const interaction = await activeAudioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        input: [
          {
            type: 'audio',
            data: audioBase64,
            mime_type: cleanMime,
          },
          {
            type: 'text',
            text: `Transcribe this voice note accurately into clean, natural plain text. ${promptContext} Output only the transcribed words without commentary.`,
          },
        ],
        store: false,
      });

      return res.json({
        transcript: interaction.output_text?.trim() || '',
      });
    } catch (err) {
      return handleGeminiError(res, err);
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
