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
  app.use(express.json({ limit: '2mb' }));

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
      if (!clientSummary) {
        return res.status(400).json({ error: 'clientSummary payload is required.' });
      }

      const systemInstruction = [
        'You are an experienced sports dietitian and certified strength & conditioning coach inside Calothrix Coach Portal.',
        'Analyze the client\'s past 7 days of real nutrition logs, macros, hydration, weight trend, and workout sessions.',
        'Be concise, practical, evidence-based, and encouraging. Never invent medical diagnoses.',
        'Keep macro math consistent: protein = 4 kcal/g, carbs = 4 kcal/g, fat = 9 kcal/g.',
        focusArea ? `Prioritize analysis on: ${String(focusArea)}.` : '',
      ]
        .filter(Boolean)
        .join(' ');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemInstruction,
        input: `Analyze this client's past 7-day nutrition and workout data and return practical coaching recommendations:\n${JSON.stringify(
          clientSummary
        )}`,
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
      if (!message || typeof message !== 'string') {
        return res.status(400).json({ error: 'message is required.' });
      }

      const systemInstruction = [
        'You are the Calothrix AI Dietitian & Strength Coach Copilot assisting a personal trainer.',
        'Base every answer on the client\'s actual 7-day nutrition logs, macro adherence, hydration, weight trend, and workout sessions provided below.',
        'Keep answers concise, structured with short bullet points when helpful, and actionable for a coach.',
        clientContext ? `Client context JSON:\n${JSON.stringify(clientContext)}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      const transcript = Array.isArray(history)
        ? history
            .slice(-6)
            .map((m: { role?: string; text?: string }) => `${m.role === 'coach' ? 'Coach' : 'AI'}: ${m.text || ''}`)
            .join('\n')
        : '';

      const input = transcript ? `${transcript}\nCoach: ${message}` : message;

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
