import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Dumbbell,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { toISODate, useAndroidBackHandler } from '../../context/CalothrixContext';
import { createScheduleFromPreset } from '../../data/coachSeedData';
import { generateCoachPlanWithAI } from '../../services/coachAiService';
import type { CoachClient, CoachPlanTemplate } from '../../types/coach';

interface CoachPlanBuilderPageProps {
  initialMode: 'ai' | 'manual';
  clients: CoachClient[];
  onBack: () => void;
  onSavePlan: (plan: CoachPlanTemplate, assignClientId?: string) => void;
}

const PLAN_PRESETS = [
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
] as const;

export function CoachPlanBuilderPage({
  initialMode,
  clients,
  onBack,
  onSavePlan,
}: CoachPlanBuilderPageProps) {
  const [screen, setScreen] = useState<'form' | 'ai-helper'>(
    initialMode === 'ai' ? 'ai-helper' : 'form'
  );

  useAndroidBackHandler(initialMode !== 'ai' && screen === 'ai-helper', () => {
    setScreen('form');
    return true;
  });

  // AI prompt fields (only shown on 'ai-helper' page if coach requests AI)
  const [aiGoal, setAiGoal] = useState('Lean fat loss while preserving muscle');
  const [aiDiet, setAiDiet] = useState('High-protein balanced meals');
  const [aiEquipment, setAiEquipment] = useState<'Full gym' | 'Dumbbells only' | 'Bodyweight'>(
    'Full gym'
  );
  const [aiDaysPerWeek, setAiDaysPerWeek] = useState(4);
  const [aiTargetKcal, setAiTargetKcal] = useState('1950');
  const [aiNotes, setAiNotes] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Clean manual / AI-filled form state
  const [planName, setPlanName] = useState('');
  const [planCategory, setPlanCategory] = useState('Fat Loss');
  const [planSplit, setPlanSplit] = useState('4x Upper / Lower');
  const [planKcal, setPlanKcal] = useState('2000');
  const [planProtein, setPlanProtein] = useState('165');
  const [planCarbs, setPlanCarbs] = useState('195');
  const [planFat, setPlanFat] = useState('60');
  const [planFibre, setPlanFibre] = useState('30');
  const [planWater, setPlanWater] = useState('2800');
  const [planDietNotes, setPlanDietNotes] = useState(
    'Anchor every meal around 35–45g lean protein, hydrate consistently, and hit 8,000+ daily steps.'
  );
  const [assignClientId, setAssignClientId] = useState<string>('');
  const [generatedPreview, setGeneratedPreview] = useState<CoachPlanTemplate | null>(null);

  const applyQuickPreset = (presetId: (typeof PLAN_PRESETS)[number]['id']) => {
    const p = PLAN_PRESETS.find((item) => item.id === presetId);
    if (!p) return;
    setPlanCategory(p.category);
    setPlanSplit(p.split);
    setPlanKcal(p.kcal);
    setPlanProtein(p.protein);
    setPlanCarbs(p.carbs);
    setPlanFat(p.fat);
    setPlanFibre(p.fibre);
    setPlanWater(p.water);
    if (!planName.trim()) {
      setPlanName(`${p.label} Protocol`);
    }
  };

  const handleGenerateWithAI = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiLoading(true);
    setAiError(null);
    try {
      const generated = await generateCoachPlanWithAI({
        goal: aiGoal,
        dietPreference: aiDiet,
        equipment: aiEquipment,
        daysPerWeek: aiDaysPerWeek,
        targetKcal: Number(aiTargetKcal) || undefined,
        notes: aiNotes.trim() || undefined,
      });

      const prefix = `ai-${Date.now()}`;
      const built: CoachPlanTemplate = {
        id: `p-${Date.now()}`,
        name: generated.name || 'Custom Coaching Plan',
        category: generated.category || 'Custom',
        split: generated.split || `${aiDaysPerWeek}x Split`,
        equipment: aiEquipment,
        daysPerWeek: aiDaysPerWeek,
        kcal: generated.kcal || 2000,
        protein: generated.protein || 160,
        carbs: generated.carbs || 200,
        fat: generated.fat || 60,
        fibre: generated.fibre || 30,
        waterGoalMl: generated.waterGoalMl || 2800,
        dietaryNotes: generated.dietaryNotes || planDietNotes,
        prescribedMeals: (generated.prescribedMeals || []).map((m, idx) => ({
          id: `${prefix}-meal-${idx}`,
          slot: m.slot,
          title: m.title,
          itemsSummary: m.itemsSummary,
          kcal: m.kcal,
          protein: m.protein,
          carbs: m.carbs,
          fat: m.fat,
          fibre: m.fibre,
          coachTip: m.coachTip,
        })),
        weeklySchedule: createScheduleFromPreset(generated.weeklySchedule || [], prefix),
        assignedClientIds: assignClientId ? [assignClientId] : [],
        createdAtISO: toISODate(new Date()),
      };

      setGeneratedPreview(built);
      setPlanName(built.name);
      setPlanCategory(built.category);
      setPlanSplit(built.split);
      setPlanKcal(String(built.kcal));
      setPlanProtein(String(built.protein));
      setPlanCarbs(String(built.carbs));
      setPlanFat(String(built.fat));
      setPlanFibre(String(built.fibre));
      setPlanWater(String(built.waterGoalMl));
      setPlanDietNotes(built.dietaryNotes);
      setScreen('form');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to draft plan right now.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveManualOrGenerated = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedName = planName.trim() || 'Custom Nutrition & Training Plan';
    const parsePositiveOr = (raw: string, min: number, fallback: number) => {
      const n = Number(raw);
      return raw.trim() !== '' && Number.isFinite(n) ? Math.max(min, n) : fallback;
    };
    const kcal = parsePositiveOr(planKcal, 1200, 2000);
    const protein = parsePositiveOr(planProtein, 50, 160);
    const carbs = parsePositiveOr(planCarbs, 40, 195);
    const fat = parsePositiveOr(planFat, 25, 60);
    const fibre = parsePositiveOr(planFibre, 0, 30);
    const waterGoalMl = parsePositiveOr(planWater, 1000, 2800);

    const finalPlan: CoachPlanTemplate = generatedPreview
      ? {
          ...generatedPreview,
          name: resolvedName,
          category: planCategory.trim() || generatedPreview.category,
          split: planSplit.trim() || generatedPreview.split,
          kcal,
          protein,
          carbs,
          fat,
          fibre,
          waterGoalMl,
          dietaryNotes: planDietNotes.trim(),
          assignedClientIds: assignClientId ? [assignClientId] : [],
        }
      : {
          id: `p-${Date.now()}`,
          name: resolvedName,
          category: planCategory.trim() || 'Custom',
          split: planSplit.trim() || `${aiDaysPerWeek}x Structured Split`,
          equipment: aiEquipment,
          daysPerWeek: aiDaysPerWeek,
          kcal,
          protein,
          carbs,
          fat,
          fibre,
          waterGoalMl,
          dietaryNotes: planDietNotes.trim(),
          prescribedMeals: [
            {
              id: `pm-${Date.now()}-1`,
              slot: 'breakfast',
              title: 'High-Protein Breakfast Base',
              itemsSummary: 'Eggs or Greek yogurt, oats, berries',
              kcal: Math.round(kcal * 0.24),
              protein: Math.round(protein * 0.24),
              carbs: Math.round(carbs * 0.26),
              fat: Math.round(fat * 0.22),
              fibre: 7,
            },
            {
              id: `pm-${Date.now()}-2`,
              slot: 'lunch',
              title: 'Balanced Protein & Grain Bowl',
              itemsSummary: 'Lean protein, rice/quinoa, mixed greens',
              kcal: Math.round(kcal * 0.32),
              protein: Math.round(protein * 0.33),
              carbs: Math.round(carbs * 0.34),
              fat: Math.round(fat * 0.26),
              fibre: 9,
            },
            {
              id: `pm-${Date.now()}-3`,
              slot: 'snack',
              title: 'Afternoon Protein Snack',
              itemsSummary: 'Whey or yogurt + fruit / almonds',
              kcal: Math.round(kcal * 0.14),
              protein: Math.round(protein * 0.16),
              carbs: Math.round(carbs * 0.12),
              fat: Math.round(fat * 0.16),
              fibre: 4,
            },
            {
              id: `pm-${Date.now()}-4`,
              slot: 'dinner',
              title: 'Recovery Whole-Food Dinner',
              itemsSummary: 'Fish/chicken/paneer, potatoes or roti, fibrous greens',
              kcal: Math.round(kcal * 0.3),
              protein: Math.round(protein * 0.27),
              carbs: Math.round(carbs * 0.28),
              fat: Math.round(fat * 0.36),
              fibre: 10,
            },
          ],
          weeklySchedule: createScheduleFromPreset(
            [
              { dayIndex: 0, isRest: true, focus: 'Rest & Steps', durationMin: 0, exercises: [] },
              {
                dayIndex: 1,
                isRest: false,
                focus: 'Upper Body Strength',
                durationMin: 45,
                exercises: [
                  { name: 'Barbell bench press', muscleGroup: 'Chest', setsReps: '4 × 8' },
                  { name: 'Lat pulldown', muscleGroup: 'Back', setsReps: '4 × 10' },
                  { name: 'Overhead press', muscleGroup: 'Shoulders', setsReps: '3 × 10' },
                ],
              },
              {
                dayIndex: 2,
                isRest: false,
                focus: 'Lower Body Strength',
                durationMin: 45,
                exercises: [
                  { name: 'Back squat', muscleGroup: 'Legs', setsReps: '4 × 8' },
                  { name: 'Romanian deadlift', muscleGroup: 'Hamstrings', setsReps: '3 × 10' },
                  { name: 'Standing calf raise', muscleGroup: 'Calves', setsReps: '4 × 15' },
                ],
              },
              { dayIndex: 3, isRest: true, focus: 'Active Recovery', durationMin: 0, exercises: [] },
              {
                dayIndex: 4,
                isRest: false,
                focus: 'Upper Muscle Gain',
                durationMin: 45,
                exercises: [
                  { name: 'Incline dumbbell press', muscleGroup: 'Chest', setsReps: '3 × 10' },
                  { name: 'Seated cable row', muscleGroup: 'Back', setsReps: '3 × 12' },
                  { name: 'Cable lateral raise', muscleGroup: 'Shoulders', setsReps: '3 × 14' },
                ],
              },
              {
                dayIndex: 5,
                isRest: false,
                focus: 'Lower & Core Conditioning',
                durationMin: 45,
                exercises: [
                  { name: 'Hip thrust', muscleGroup: 'Glutes', setsReps: '4 × 10' },
                  { name: 'Bulgarian split squat', muscleGroup: 'Legs', setsReps: '3 × 10' },
                  { name: 'Hanging leg raise', muscleGroup: 'Core', setsReps: '3 × 12' },
                ],
              },
              { dayIndex: 6, isRest: true, focus: 'Rest & Mobility', durationMin: 0, exercises: [] },
            ],
            `manual-${Date.now()}`
          ),
          assignedClientIds: assignClientId ? [assignClientId] : [],
          createdAtISO: toISODate(new Date()),
        };

    onSavePlan(finalPlan, assignClientId || undefined);
  };

  // SCREEN: OPTIONAL AI HELPER PAGE (Only if user tapped AI Draft)
  if (screen === 'ai-helper') {
    return (
      <div className="min-h-[100dvh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col overflow-x-clip">
        <div className="w-full max-w-md lg:max-w-4xl mx-auto flex-1 flex flex-col">
          <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 border-b border-outline-variant/70 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <button
                type="button"
                onClick={() => (initialMode === 'ai' ? onBack() : setScreen('form'))}
                aria-label="Back"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant/80 text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <div className="flex flex-col min-w-0">
                <h1 className="font-headline text-lg sm:text-xl font-bold text-on-surface truncate">
                  AI Plan Helper
                </h1>
                <p className="font-body text-xs text-on-surface-variant truncate">
                  Draft meals, macros &amp; weekly exercises in one tap
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setScreen('form')}
              className="min-h-10 px-3.5 rounded-full bg-surface border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container-low whitespace-nowrap shrink-0"
            >
              Skip to Manual
            </button>
          </header>

          <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.75rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
            <form
              onSubmit={handleGenerateWithAI}
              className="rounded-3xl bg-surface border border-outline-variant/80 p-4 flex flex-col gap-3.5"
            >
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-surface-container-low border border-outline-variant flex items-center justify-center text-primary">
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="flex flex-col">
                  <h2 className="font-title text-base font-semibold text-on-surface">
                    Client Brief
                  </h2>
                  <span className="font-body text-xs text-on-surface-variant">
                    You can edit every macro, meal &amp; exercise right after
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="ai-goal" className="font-label text-xs font-semibold text-on-surface-variant">
                  Goal
                </label>
                <input
                  id="ai-goal"
                  type="text"
                  value={aiGoal}
                  onChange={(e) => setAiGoal(e.target.value)}
                  className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="ai-diet" className="font-label text-xs font-semibold text-on-surface-variant">
                  Diet Preference
                </label>
                <input
                  id="ai-diet"
                  type="text"
                  value={aiDiet}
                  onChange={(e) => setAiDiet(e.target.value)}
                  className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div className="flex flex-col gap-1 col-span-2 sm:col-span-1 min-w-0">
                  <label htmlFor="ai-equip" className="font-label text-xs font-semibold text-on-surface-variant">
                    Equipment
                  </label>
                  <select
                    id="ai-equip"
                    value={aiEquipment}
                    onChange={(e) =>
                      setAiEquipment(e.target.value as 'Full gym' | 'Dumbbells only' | 'Bodyweight')
                    }
                    className="w-full min-w-0 min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant text-base sm:text-xs text-on-surface outline-none"
                  >
                    <option value="Full gym">Full gym</option>
                    <option value="Dumbbells only">Dumbbells</option>
                    <option value="Bodyweight">Bodyweight</option>
                  </select>
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <label htmlFor="ai-days" className="font-label text-xs font-semibold text-on-surface-variant">
                    Days / Wk
                  </label>
                  <select
                    id="ai-days"
                    value={aiDaysPerWeek}
                    onChange={(e) => setAiDaysPerWeek(Number(e.target.value))}
                    className="w-full min-w-0 min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-xs"
                  >
                    {[3, 4, 5, 6].map((n) => (
                      <option key={n} value={n}>
                        {n} days
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <label htmlFor="ai-kcal" className="font-label text-xs font-semibold text-on-surface-variant">
                    Target kcal
                  </label>
                  <input
                    id="ai-kcal"
                    type="number"
                    inputMode="numeric"
                    value={aiTargetKcal}
                    onChange={(e) => setAiTargetKcal(e.target.value)}
                    className="w-full min-w-0 min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-xs tabular-nums"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="ai-notes" className="font-label text-xs font-semibold text-on-surface-variant">
                  Extra Notes (optional)
                </label>
                <input
                  id="ai-notes"
                  type="text"
                  placeholder="e.g. Vegetarian options, avoid heavy deadlifts"
                  value={aiNotes}
                  onChange={(e) => setAiNotes(e.target.value)}
                  className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                />
              </div>

              {aiError && (
                <div className="rounded-2xl bg-brand-coral/10 border border-brand-coral/40 px-3.5 py-2.5 text-xs text-on-surface">
                  {aiError}
                </div>
              )}

              <button
                type="submit"
                disabled={aiLoading}
                className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary disabled:opacity-60 transition-colors"
              >
                {aiLoading ? 'Drafting Nutrition & Workout Plan...' : 'Draft Plan with AI'}
              </button>
            </form>
          </main>
        </div>
      </div>
    );
  }

  // SCREEN: CLEAN SIMPLE NEW PLAN FORM (Default App Screen)
  return (
    <div className="min-h-[100dvh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col overflow-x-clip">
      <div className="w-full max-w-md lg:max-w-4xl mx-auto flex-1 flex flex-col">
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 border-b border-outline-variant/70 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to plans"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant/80 text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex flex-col min-w-0">
              <h1 className="font-headline text-lg sm:text-xl font-bold text-on-surface truncate">
                New Coaching Plan
              </h1>
              <p className="font-body text-xs text-on-surface-variant truncate">
                Set daily targets &amp; training split
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setScreen('ai-helper')}
            className="inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-full bg-surface border border-outline-variant shadow-[0_1px_3px_rgba(20,22,25,0.04)] font-label text-xs font-semibold text-on-surface hover:bg-surface-container-low whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            <span>AI Draft</span>
          </button>
        </header>

        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.75rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
          <form onSubmit={handleSaveManualOrGenerated} className="flex flex-col gap-4">
            <div className="rounded-3xl bg-surface border border-outline-variant/80 p-4 flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-base font-semibold text-on-surface">
                  {generatedPreview ? 'AI Draft Ready to Save' : 'Quick Start Presets'}
                </h2>
                {generatedPreview && (
                  <span className="inline-flex items-center gap-1 font-label text-xs font-semibold text-brand-green">
                    <Check className="w-4 h-4" aria-hidden="true" />
                    Ready
                  </span>
                )}
              </div>

              {!generatedPreview && (
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  {PLAN_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyQuickPreset(preset.id)}
                      className="min-h-10 px-1.5 rounded-xl bg-surface-container-low border border-outline-variant/70 font-label text-[11px] sm:text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex flex-col gap-1">
                <label htmlFor="b-name" className="font-label text-xs font-semibold text-on-surface-variant">
                  Plan Name
                </label>
                <input
                  id="b-name"
                  type="text"
                  required
                  placeholder="e.g. Summer Recomp 4x"
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="b-split" className="font-label text-xs font-semibold text-on-surface-variant">
                  Training Split
                </label>
                <input
                  id="b-split"
                  type="text"
                  value={planSplit}
                  onChange={(e) => setPlanSplit(e.target.value)}
                  className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <div className="flex flex-col gap-1 min-w-0">
                  <label htmlFor="b-kcal" className="font-label text-[11px] text-on-surface-variant">
                    Calories
                  </label>
                  <input
                    id="b-kcal"
                    type="number"
                    inputMode="numeric"
                    value={planKcal}
                    onChange={(e) => setPlanKcal(e.target.value)}
                    className="w-full min-w-0 min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums"
                  />
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <label htmlFor="b-pro" className="font-label text-[11px] text-on-surface-variant">
                    Protein (g)
                  </label>
                  <input
                    id="b-pro"
                    type="number"
                    inputMode="numeric"
                    value={planProtein}
                    onChange={(e) => setPlanProtein(e.target.value)}
                    className="w-full min-w-0 min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums"
                  />
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <label htmlFor="b-carbs" className="font-label text-[11px] text-on-surface-variant">
                    Carbs (g)
                  </label>
                  <input
                    id="b-carbs"
                    type="number"
                    inputMode="numeric"
                    value={planCarbs}
                    onChange={(e) => setPlanCarbs(e.target.value)}
                    className="w-full min-w-0 min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums"
                  />
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <label htmlFor="b-fat" className="font-label text-[11px] text-on-surface-variant">
                    Fat (g)
                  </label>
                  <input
                    id="b-fat"
                    type="number"
                    inputMode="numeric"
                    value={planFat}
                    onChange={(e) => setPlanFat(e.target.value)}
                    className="w-full min-w-0 min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums"
                  />
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <label htmlFor="b-fibre" className="font-label text-[11px] text-on-surface-variant">
                    Fibre (g)
                  </label>
                  <input
                    id="b-fibre"
                    type="number"
                    inputMode="numeric"
                    value={planFibre}
                    onChange={(e) => setPlanFibre(e.target.value)}
                    className="w-full min-w-0 min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums"
                  />
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <label htmlFor="b-water" className="font-label text-[11px] text-on-surface-variant">
                    Water (ml)
                  </label>
                  <input
                    id="b-water"
                    type="number"
                    inputMode="numeric"
                    value={planWater}
                    onChange={(e) => setPlanWater(e.target.value)}
                    className="w-full min-w-0 min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums"
                  />
                </div>
              </div>

              {generatedPreview && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-outline-variant/60">
                  <div className="rounded-2xl bg-surface-container-low p-3 flex flex-col gap-1.5">
                    <span className="font-label text-xs font-semibold text-on-surface flex items-center gap-1.5">
                      <Utensils className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                      Meals ({generatedPreview.prescribedMeals.length})
                    </span>
                    {generatedPreview.prescribedMeals.map((m) => (
                      <div key={m.id} className="text-xs flex items-center justify-between gap-2">
                        <span className="truncate font-medium text-on-surface">{m.title}</span>
                        <span className="font-mono text-on-surface-variant shrink-0 tabular-nums">
                          {m.kcal} kcal
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-2xl bg-surface-container-low p-3 flex flex-col gap-1.5">
                    <span className="font-label text-xs font-semibold text-on-surface flex items-center gap-1.5">
                      <Dumbbell className="w-3.5 h-3.5 text-brand-coral" aria-hidden="true" />
                      7-Day Split
                    </span>
                    {generatedPreview.weeklySchedule.map((d) => (
                      <div key={d.dayIndex} className="text-xs flex items-center justify-between gap-2">
                        <span className="font-medium text-on-surface">
                          {d.dayShort}: {d.focus}
                        </span>
                        <span className="font-mono text-on-surface-variant shrink-0">
                          {d.isRest ? 'Rest' : `${d.exercises.length} ex`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-col gap-1">
                <label htmlFor="b-assign" className="font-label text-xs font-semibold text-on-surface-variant">
                  Assign to Client (optional)
                </label>
                <select
                  id="b-assign"
                  value={assignClientId}
                  onChange={(e) => setAssignClientId(e.target.value)}
                  className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface outline-none"
                >
                  <option value="">Save to Plans library only</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.goalLabel})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.99] transition-all"
            >
              Save Plan &amp; Edit Meals / Workouts
            </button>
          </form>
        </main>
      </div>
    </div>
  );
}
