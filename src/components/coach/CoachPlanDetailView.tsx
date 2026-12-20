import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Droplets,
  Dumbbell,
  Plus,
  Search,
  Trash2,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import type { MealSlot, WorkoutPlanDay, WorkoutPlanExercise } from '../../types/calothrix';
import type {
  CoachClient,
  CoachPlanTemplate,
  CoachPrescribedMeal,
} from '../../types/coach';
import {
  EXERCISE_CATALOG,
  MUSCLE_CATEGORIES,
  type MuscleCategory,
} from '../workout/exerciseCatalog';
import { BreakfastIcon, DinnerIcon, LunchIcon, SnacksIcon } from '../Icons';

type PlanScreen =
  | 'overview'
  | 'nutrition-targets'
  | 'meals'
  | 'add-meal'
  | 'workouts'
  | 'add-exercise'
  | 'clients';

const SLOT_OPTIONS: Array<{ slot: MealSlot; label: string; Icon: typeof BreakfastIcon }> = [
  { slot: 'breakfast', label: 'Breakfast', Icon: BreakfastIcon },
  { slot: 'lunch', label: 'Lunch', Icon: LunchIcon },
  { slot: 'snack', label: 'Snack', Icon: SnacksIcon },
  { slot: 'dinner', label: 'Dinner', Icon: DinnerIcon },
];

const WEEKDAY_ORDER = [0, 1, 2, 3, 4, 5, 6] as const;

interface CoachPlanDetailViewProps {
  plan: CoachPlanTemplate;
  clients: CoachClient[];
  onBack: () => void;
  onUpdatePlan: (updated: CoachPlanTemplate) => void;
  onAssignPlanToClient: (plan: CoachPlanTemplate, clientId: string) => void;
  onShowToast: (msg: string) => void;
}

export function CoachPlanDetailView({
  plan,
  clients,
  onBack,
  onUpdatePlan,
  onAssignPlanToClient,
  onShowToast,
}: CoachPlanDetailViewProps) {
  const [screen, setScreen] = useState<PlanScreen>('overview');
  const [draft, setDraft] = useState<CoachPlanTemplate>(() => ({
    ...plan,
    prescribedMeals: plan.prescribedMeals.map((m) => ({ ...m })),
    weeklySchedule: plan.weeklySchedule.map((d) => ({
      ...d,
      exercises: d.exercises.map((e) => ({ ...e })),
    })),
  }));

  // Add meal state
  const [newMealSlot, setNewMealSlot] = useState<MealSlot>('lunch');
  const [newMealTitle, setNewMealTitle] = useState('');
  const [newMealItems, setNewMealItems] = useState('');
  const [newMealKcal, setNewMealKcal] = useState('480');
  const [newMealProtein, setNewMealProtein] = useState('40');
  const [newMealCarbs, setNewMealCarbs] = useState('45');
  const [newMealFat, setNewMealFat] = useState('14');
  const [newMealTip, setNewMealTip] = useState('');

  // Workout split editor state
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(1);
  const [pickerMuscle, setPickerMuscle] = useState<'All' | MuscleCategory>('All');
  const [exerciseSearch, setExerciseSearch] = useState('');
  const [clientSearch, setClientSearch] = useState('');
  const [editingExId, setEditingExId] = useState<string | null>(null);
  const [editingSetsReps, setEditingSetsReps] = useState('');

  const macroPct = useMemo(() => {
    const total = Math.max(1, draft.protein * 4 + draft.carbs * 4 + draft.fat * 9);
    const p = Math.round(((draft.protein * 4) / total) * 100);
    const c = Math.round(((draft.carbs * 4) / total) * 100);
    const f = Math.max(0, 100 - p - c);
    return { p, c, f };
  }, [draft.protein, draft.carbs, draft.fat]);

  const prescribedTotalKcal = useMemo(
    () => draft.prescribedMeals.reduce((s, m) => s + m.kcal, 0),
    [draft.prescribedMeals]
  );

  const activeDay = useMemo(
    () =>
      draft.weeklySchedule.find((d) => d.dayIndex === selectedDayIdx) ??
      draft.weeklySchedule[0],
    [draft.weeklySchedule, selectedDayIdx]
  );

  const catalogFiltered = useMemo(() => {
    const q = exerciseSearch.trim().toLowerCase();
    return EXERCISE_CATALOG.filter((ex) => {
      const matchesCat = pickerMuscle === 'All' || ex.category === pickerMuscle;
      const matchesSearch =
        !q ||
        ex.name.toLowerCase().includes(q) ||
        ex.subMuscle.toLowerCase().includes(q) ||
        ex.equipment.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [pickerMuscle, exerciseSearch]);

  const filteredClients = useMemo(() => {
    const q = clientSearch.trim().toLowerCase();
    if (!q) return clients;
    return clients.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.planName.toLowerCase().includes(q) ||
        c.goalLabel.toLowerCase().includes(q)
    );
  }, [clients, clientSearch]);

  const assignedClientsList = useMemo(
    () => clients.filter((c) => draft.assignedClientIds.includes(c.id)),
    [clients, draft.assignedClientIds]
  );

  const persistDraft = (next: CoachPlanTemplate, toastMsg?: string) => {
    setDraft(next);
    onUpdatePlan(next);
    if (toastMsg) onShowToast(toastMsg);
  };

  const handleSaveNutritionProtocol = (e: React.FormEvent) => {
    e.preventDefault();
    persistDraft(draft, `Saved nutrition targets for ${draft.name}`);
    setScreen('overview');
  };

  const handleAddMeal = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newMealTitle.trim();
    if (!title) return;
    const meal: CoachPrescribedMeal = {
      id: `pm-${Date.now()}`,
      slot: newMealSlot,
      title,
      itemsSummary: newMealItems.trim() || 'Balanced whole-food portion',
      kcal: Math.max(50, Number(newMealKcal) || 400),
      protein: Math.max(0, Number(newMealProtein) || 30),
      carbs: Math.max(0, Number(newMealCarbs) || 40),
      fat: Math.max(0, Number(newMealFat) || 12),
      fibre: 6,
      coachTip: newMealTip.trim() || undefined,
    };
    const next = { ...draft, prescribedMeals: [...draft.prescribedMeals, meal] };
    persistDraft(next, `Added ${title} to ${draft.name}`);
    setNewMealTitle('');
    setNewMealItems('');
    setNewMealTip('');
    setScreen('meals');
  };

  const handleRemoveMeal = (id: string) => {
    const next = {
      ...draft,
      prescribedMeals: draft.prescribedMeals.filter((m) => m.id !== id),
    };
    persistDraft(next);
  };

  const updateDaySchedule = (updater: (day: WorkoutPlanDay) => WorkoutPlanDay) => {
    const nextSchedule = draft.weeklySchedule.map((day) =>
      day.dayIndex === selectedDayIdx ? updater(day) : day
    );
    const activeTrainingDays = nextSchedule.filter((d) => !d.isRest).length;
    const next: CoachPlanTemplate = {
      ...draft,
      daysPerWeek: activeTrainingDays,
      weeklySchedule: nextSchedule,
    };
    persistDraft(next);
  };

  const handleAddExercise = (item: (typeof EXERCISE_CATALOG)[number]) => {
    const ex: WorkoutPlanExercise = {
      id: `plan-ex-${Date.now()}`,
      name: item.name,
      muscleGroup: item.subMuscle,
      setsReps: item.defaultSetsReps,
    };
    updateDaySchedule((day) => ({
      ...day,
      isRest: false,
      focus: day.isRest ? item.category : day.focus,
      durationMin: day.durationMin > 0 ? day.durationMin : 45,
      exercises: [...day.exercises, ex],
    }));
    setScreen('workouts');
    onShowToast(`Added ${item.name}`);
  };

  // SCREEN: EDIT NUTRITION TARGETS
  if (screen === 'nutrition-targets') {
    return (
      <PlanShell
        title="Nutrition Targets"
        subtitle={draft.name}
        onBack={() => setScreen('overview')}
      >
        <form onSubmit={handleSaveNutritionProtocol} className="flex flex-col gap-4">
          <div className="rounded-3xl bg-surface border border-outline-variant/80 p-4 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-surface-container-low border border-outline-variant flex items-center justify-center text-primary">
                  <Utensils className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="flex flex-col">
                  <h2 className="font-title text-base font-semibold text-on-surface">
                    Daily Macro Protocol
                  </h2>
                  <span className="font-body text-xs text-on-surface-variant tabular-nums">
                    {macroPct.p}% P · {macroPct.c}% C · {macroPct.f}% F
                  </span>
                </div>
              </div>
            </div>

            <div className="w-full h-2.5 rounded-full bg-surface-container-high overflow-hidden flex">
              <div className="h-full bg-brand-green" style={{ width: `${macroPct.p}%` }} />
              <div className="h-full bg-brand-coral" style={{ width: `${macroPct.c}%` }} />
              <div className="h-full bg-brand-sky" style={{ width: `${macroPct.f}%` }} />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="flex flex-col gap-1">
                <label htmlFor="p-kcal" className="font-label text-xs text-on-surface-variant">
                  Calories (kcal)
                </label>
                <input
                  id="p-kcal"
                  type="number"
                  inputMode="numeric"
                  value={draft.kcal}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, kcal: Math.max(0, Number(e.target.value) || 0) }))
                  }
                  className="min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm tabular-nums outline-none focus:bg-surface focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="p-pro" className="font-label text-xs text-on-surface-variant">
                  Protein (g)
                </label>
                <input
                  id="p-pro"
                  type="number"
                  inputMode="numeric"
                  value={draft.protein}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, protein: Math.max(0, Number(e.target.value) || 0) }))
                  }
                  className="min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm tabular-nums outline-none focus:bg-surface focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="p-carbs" className="font-label text-xs text-on-surface-variant">
                  Carbs (g)
                </label>
                <input
                  id="p-carbs"
                  type="number"
                  inputMode="numeric"
                  value={draft.carbs}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, carbs: Math.max(0, Number(e.target.value) || 0) }))
                  }
                  className="min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm tabular-nums outline-none focus:bg-surface focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="p-fat" className="font-label text-xs text-on-surface-variant">
                  Fat (g)
                </label>
                <input
                  id="p-fat"
                  type="number"
                  inputMode="numeric"
                  value={draft.fat}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, fat: Math.max(0, Number(e.target.value) || 0) }))
                  }
                  className="min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm tabular-nums outline-none focus:bg-surface focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="p-fibre" className="font-label text-xs text-on-surface-variant">
                  Fibre (g)
                </label>
                <input
                  id="p-fibre"
                  type="number"
                  inputMode="numeric"
                  value={draft.fibre}
                  onChange={(e) =>
                    setDraft((d) => ({ ...d, fibre: Math.max(0, Number(e.target.value) || 0) }))
                  }
                  className="min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm tabular-nums outline-none focus:bg-surface focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="p-water" className="font-label text-xs text-on-surface-variant">
                  Water (ml)
                </label>
                <input
                  id="p-water"
                  type="number"
                  inputMode="numeric"
                  value={draft.waterGoalMl}
                  onChange={(e) =>
                    setDraft((d) => ({
                      ...d,
                      waterGoalMl: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm tabular-nums outline-none focus:bg-surface focus:border-primary"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="p-notes" className="font-label text-xs text-on-surface-variant">
                Dietitian Guidance &amp; Timing Notes
              </label>
              <textarea
                id="p-notes"
                rows={3}
                value={draft.dietaryNotes}
                onChange={(e) => setDraft((d) => ({ ...d, dietaryNotes: e.target.value }))}
                className="px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none focus:bg-surface focus:border-primary resize-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.99] transition-all"
          >
            Save Nutrition Targets
          </button>
        </form>
      </PlanShell>
    );
  }

  // SCREEN: PRESCRIBED MEALS LIST
  if (screen === 'meals') {
    return (
      <PlanShell
        title="Prescribed Meal Plan"
        subtitle={`${prescribedTotalKcal.toLocaleString()} kcal · ${draft.prescribedMeals.length} meals`}
        onBack={() => setScreen('overview')}
        rightSlot={
          <button
            type="button"
            onClick={() => setScreen('add-meal')}
            className="inline-flex items-center gap-1 min-h-10 px-3.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Meal</span>
          </button>
        }
      >
        <div className="flex flex-col gap-3">
          {draft.prescribedMeals.length === 0 ? (
            <div className="rounded-3xl bg-surface border border-outline-variant/80 p-6 text-center flex flex-col items-center gap-3">
              <p className="font-title text-sm font-semibold text-on-surface">
                No prescribed meals yet
              </p>
              <p className="font-body text-xs text-on-surface-variant">
                Add breakfast, lunch, snack, or dinner templates so your client knows exactly what to eat.
              </p>
              <button
                type="button"
                onClick={() => setScreen('add-meal')}
                className="min-h-11 px-5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary"
              >
                + Add First Meal
              </button>
            </div>
          ) : (
            draft.prescribedMeals.map((meal) => {
              const slotMeta = SLOT_OPTIONS.find((s) => s.slot === meal.slot) ?? SLOT_OPTIONS[1];
              const SlotIcon = slotMeta.Icon;
              return (
                <div
                  key={meal.id}
                  className="rounded-3xl bg-surface border border-outline-variant/80 px-4 py-3.5 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <SlotIcon className="w-5 h-5 mt-0.5 shrink-0" />
                    <div className="flex flex-col min-w-0">
                      <span className="font-label text-[11px] font-medium text-on-surface-variant">
                        {slotMeta.label}
                      </span>
                      <span className="font-title text-sm font-semibold text-on-surface">
                        {meal.title}
                      </span>
                      <span className="font-body text-xs text-on-surface-variant mt-0.5">
                        {meal.itemsSummary}
                      </span>
                      {meal.coachTip && (
                        <span className="font-body text-[11px] text-brand-green mt-1">
                          Tip: {meal.coachTip}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right tabular-nums">
                      <div className="font-mono text-xs font-bold text-on-surface">
                        {meal.kcal} kcal
                      </div>
                      <div className="font-mono text-[11px] text-on-surface-variant">
                        {meal.protein}P · {meal.carbs}C · {meal.fat}F
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveMeal(meal.id)}
                      aria-label={`Remove ${meal.title}`}
                      className="w-10 h-10 rounded-xl text-on-surface-variant hover:text-brand-coral hover:bg-brand-coral/10 flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </PlanShell>
    );
  }

  // SCREEN: ADD PRESCRIBED MEAL
  if (screen === 'add-meal') {
    return (
      <PlanShell
        title="Add Prescribed Meal"
        subtitle={draft.name}
        onBack={() => setScreen('meals')}
      >
        <form onSubmit={handleAddMeal} className="flex flex-col gap-4">
          <div className="rounded-3xl bg-surface border border-outline-variant/80 p-4 flex flex-col gap-3.5">
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Meal Slot
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {SLOT_OPTIONS.map((opt) => {
                  const active = newMealSlot === opt.slot;
                  return (
                    <button
                      key={opt.slot}
                      type="button"
                      onClick={() => setNewMealSlot(opt.slot)}
                      className={`min-h-10 px-2 rounded-xl border font-label text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-surface-container-low border-outline-variant/70 text-on-surface'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="m-title" className="font-label text-xs font-semibold text-on-surface-variant">
                Meal Name
              </label>
              <input
                id="m-title"
                type="text"
                required
                placeholder="e.g. Grilled Paneer & Quinoa Bowl"
                value={newMealTitle}
                onChange={(e) => setNewMealTitle(e.target.value)}
                className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="m-items" className="font-label text-xs font-semibold text-on-surface-variant">
                Portion &amp; Ingredients
              </label>
              <input
                id="m-items"
                type="text"
                placeholder="e.g. 150g paneer, 120g cooked quinoa, cucumber salad"
                value={newMealItems}
                onChange={(e) => setNewMealItems(e.target.value)}
                className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="flex flex-col gap-1">
                <label htmlFor="m-kcal" className="font-label text-[11px] text-on-surface-variant">
                  kcal
                </label>
                <input
                  id="m-kcal"
                  type="number"
                  inputMode="numeric"
                  value={newMealKcal}
                  onChange={(e) => setNewMealKcal(e.target.value)}
                  className="min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="m-p" className="font-label text-[11px] text-on-surface-variant">
                  Protein
                </label>
                <input
                  id="m-p"
                  type="number"
                  inputMode="numeric"
                  value={newMealProtein}
                  onChange={(e) => setNewMealProtein(e.target.value)}
                  className="min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="m-c" className="font-label text-[11px] text-on-surface-variant">
                  Carbs
                </label>
                <input
                  id="m-c"
                  type="number"
                  inputMode="numeric"
                  value={newMealCarbs}
                  onChange={(e) => setNewMealCarbs(e.target.value)}
                  className="min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm tabular-nums"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="m-f" className="font-label text-[11px] text-on-surface-variant">
                  Fat
                </label>
                <input
                  id="m-f"
                  type="number"
                  inputMode="numeric"
                  value={newMealFat}
                  onChange={(e) => setNewMealFat(e.target.value)}
                  className="min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="m-tip" className="font-label text-xs font-semibold text-on-surface-variant">
                Coach Swap / Prep Tip (optional)
              </label>
              <input
                id="m-tip"
                type="text"
                placeholder="e.g. Swap paneer for 140g chicken breast if preferred"
                value={newMealTip}
                onChange={(e) => setNewMealTip(e.target.value)}
                className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.99] transition-all"
          >
            Add Meal to Plan
          </button>
        </form>
      </PlanShell>
    );
  }

  // SCREEN: WORKOUT SPLIT PAGE
  if (screen === 'workouts') {
    return (
      <PlanShell
        title="Weekly Workout Split"
        subtitle={`${draft.daysPerWeek} days/wk · ${draft.equipment}`}
        onBack={() => setScreen('overview')}
        rightSlot={
          <button
            type="button"
            onClick={() => setScreen('add-exercise')}
            className="inline-flex items-center gap-1 min-h-10 px-3.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Exercise</span>
          </button>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-7 gap-1">
            {WEEKDAY_ORDER.map((dayIdx) => {
              const dayObj = draft.weeklySchedule.find((d) => d.dayIndex === dayIdx);
              const active = selectedDayIdx === dayIdx;
              return (
                <button
                  key={dayIdx}
                  type="button"
                  onClick={() => {
                    setSelectedDayIdx(dayIdx);
                    setEditingExId(null);
                  }}
                  className={`min-h-12 rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    active
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-surface border-outline-variant/80 text-on-surface hover:bg-surface-container-low'
                  }`}
                >
                  <span className="font-label text-[11px] font-semibold">
                    {dayObj?.dayShort ?? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dayIdx]}
                  </span>
                  <span
                    className={`text-[9px] font-medium ${
                      active
                        ? 'text-on-primary/80'
                        : dayObj?.isRest
                        ? 'text-on-surface-variant'
                        : 'text-primary'
                    }`}
                  >
                    {dayObj?.isRest ? 'Rest' : `${dayObj?.exercises.length ?? 0} ex`}
                  </span>
                </button>
              );
            })}
          </div>

          {activeDay && (
            <section className="rounded-3xl bg-surface border border-outline-variant/80 p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <input
                    type="text"
                    aria-label="Workout day focus"
                    value={activeDay.focus}
                    onChange={(e) =>
                      updateDaySchedule((d) => ({ ...d, focus: e.target.value }))
                    }
                    className="w-full bg-transparent font-title text-base font-semibold text-on-surface outline-none border-b border-transparent focus:border-primary"
                  />
                  <span className="font-body text-xs text-on-surface-variant tabular-nums">
                    {activeDay.dayName} · {activeDay.isRest ? 'Recovery day' : `${activeDay.durationMin} min`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateDaySchedule((d) => ({
                      ...d,
                      isRest: !d.isRest,
                      focus: !d.isRest ? 'Rest & Recovery' : 'Strength Day',
                      durationMin: !d.isRest ? 0 : 45,
                    }))
                  }
                  className="min-h-9 px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container whitespace-nowrap shrink-0"
                >
                  {activeDay.isRest ? 'Make Training Day' : 'Make Rest Day'}
                </button>
              </div>

              {activeDay.isRest ? (
                <div className="rounded-2xl bg-surface-container-low p-5 text-center flex flex-col items-center gap-2">
                  <p className="font-body text-xs text-on-surface-variant">
                    Scheduled as an active recovery &amp; step goal day.
                  </p>
                  <button
                    type="button"
                    onClick={() => setScreen('add-exercise')}
                    className="min-h-10 px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold"
                  >
                    + Add Exercise Anyway
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {activeDay.exercises.length === 0 ? (
                    <p className="rounded-2xl bg-surface-container-low p-4 text-center text-xs text-on-surface-variant">
                      No exercises added for {activeDay.dayName} yet.
                    </p>
                  ) : (
                    activeDay.exercises.map((ex) => (
                      <div
                        key={ex.id}
                        className="rounded-2xl bg-surface-container-low px-3.5 py-3 flex items-center justify-between gap-2"
                      >
                        <div className="flex flex-col min-w-0">
                          <span className="font-title text-sm font-semibold text-on-surface truncate">
                            {ex.name}
                          </span>
                          <span className="font-body text-xs text-on-surface-variant">
                            {ex.muscleGroup}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {editingExId === ex.id ? (
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={editingSetsReps}
                                onChange={(e) => setEditingSetsReps(e.target.value)}
                                className="w-20 min-h-9 px-2 rounded-lg bg-surface border border-outline-variant font-mono text-xs"
                              />
                                <button
                                  type="button"
                                  onClick={() => {
                                    updateDaySchedule((day) => ({
                                      ...day,
                                      exercises: day.exercises.map((item) =>
                                        item.id === ex.id
                                          ? {
                                              ...item,
                                              setsReps: editingSetsReps.trim() || item.setsReps,
                                            }
                                          : item
                                      ),
                                    }));
                                    setEditingExId(null);
                                  }}
                                  aria-label="Save sets and reps"
                                  className="w-10 h-10 rounded-lg bg-primary text-on-primary flex items-center justify-center"
                                >
                                  <Check className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingExId(ex.id);
                                  setEditingSetsReps(ex.setsReps);
                                }}
                                className="min-h-10 px-2.5 py-1 rounded-lg bg-surface border border-outline-variant/70 font-mono text-xs font-semibold text-on-surface hover:bg-surface-container"
                              >
                                {ex.setsReps}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                updateDaySchedule((day) => ({
                                  ...day,
                                  exercises: day.exercises.filter((item) => item.id !== ex.id),
                                }))
                              }
                              aria-label={`Remove ${ex.name}`}
                              className="w-10 h-10 rounded-lg text-on-surface-variant hover:text-brand-coral hover:bg-brand-coral/10 flex items-center justify-center transition-colors"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                        </div>
                      </div>
                    ))
                  )}

                  <button
                    type="button"
                    onClick={() => setScreen('add-exercise')}
                    className="min-h-11 rounded-2xl border border-dashed border-outline-variant bg-surface-container-low/50 px-3 py-2 font-label text-xs font-semibold text-on-surface flex items-center justify-center gap-1.5 hover:bg-surface-container-low mt-1"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Add Exercise to {activeDay.dayShort}</span>
                  </button>
                </div>
              )}
            </section>
          )}
        </div>
      </PlanShell>
    );
  }

  // SCREEN: ADD EXERCISE LIBRARY PAGE
  if (screen === 'add-exercise') {
    return (
      <PlanShell
        title="Add Exercise"
        subtitle={`For ${activeDay?.dayName ?? 'Workout Day'}`}
        onBack={() => setScreen('workouts')}
      >
        <div className="flex flex-col gap-3">
          <div className="relative flex items-center">
            <Search
              className="w-4 h-4 text-on-surface-variant absolute left-3.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={exerciseSearch}
              onChange={(e) => setExerciseSearch(e.target.value)}
              placeholder="Search exercises, muscle, equipment..."
              aria-label="Search exercises"
              className="w-full min-h-11 pl-10 pr-10 rounded-full bg-surface border border-outline-variant/80 text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary outline-none"
            />
            {exerciseSearch && (
              <button
                type="button"
                onClick={() => setExerciseSearch('')}
                aria-label="Clear exercise search"
                className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface absolute right-1"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {(['All', ...MUSCLE_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setPickerMuscle(cat)}
                className={`min-h-9 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  pickerMuscle === cat
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface border border-outline-variant/80 text-on-surface-variant'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-2">
            {catalogFiltered.length === 0 ? (
              <div className="rounded-2xl bg-surface border border-outline-variant/80 p-5 text-center flex flex-col items-center gap-2">
                <span className="font-body text-xs text-on-surface-variant">
                  No matching exercises for &ldquo;{exerciseSearch}&rdquo;
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setExerciseSearch('');
                    setPickerMuscle('All');
                  }}
                  className="min-h-9 px-4 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface"
                >
                  Reset filter
                </button>
              </div>
            ) : (
              catalogFiltered.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleAddExercise(item)}
                  className="w-full rounded-2xl bg-surface border border-outline-variant/80 px-4 py-3 flex items-center justify-between text-left hover:bg-surface-container-low active:scale-[0.99] transition-all"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-sm font-semibold text-on-surface truncate">
                      {item.name}
                    </span>
                    <span className="font-body text-xs text-on-surface-variant truncate">
                      {item.subMuscle} · {item.equipment}
                    </span>
                  </div>
                  <span className="font-mono text-xs font-semibold text-primary shrink-0">
                    + {item.defaultSetsReps}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      </PlanShell>
    );
  }

  // SCREEN: ASSIGN CLIENTS PAGE
  if (screen === 'clients') {
    return (
      <PlanShell
        title="Assign & Sync Plan"
        subtitle={`${draft.kcal} kcal · ${draft.daysPerWeek}-day split`}
        onBack={() => setScreen('overview')}
      >
        <div className="flex flex-col gap-3">
          <p className="font-body text-xs text-on-surface-variant px-0.5">
            Assigning immediately updates the client&apos;s daily nutrition targets and training split.
          </p>

          {clients.length > 4 && (
            <div className="relative flex items-center">
              <Search
                className="w-4 h-4 text-on-surface-variant absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={clientSearch}
                onChange={(e) => setClientSearch(e.target.value)}
                placeholder="Search clients..."
                aria-label="Search clients to assign"
                className="w-full min-h-11 pl-10 pr-10 rounded-full bg-surface border border-outline-variant/80 text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary outline-none"
              />
              {clientSearch && (
                <button
                  type="button"
                  onClick={() => setClientSearch('')}
                  aria-label="Clear client search"
                  className="w-9 h-9 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface absolute right-1"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {filteredClients.length === 0 ? (
            <div className="rounded-3xl bg-surface border border-outline-variant/80 p-5 text-center flex flex-col items-center gap-2">
              <span className="font-body text-xs text-on-surface-variant">
                No matching clients found.
              </span>
              <button
                type="button"
                onClick={() => setClientSearch('')}
                className="min-h-9 px-4 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface"
              >
                Clear search
              </button>
            </div>
          ) : (
            filteredClients.map((client) => {
              const isAssigned = draft.assignedClientIds.includes(client.id);
              return (
                <div
                  key={client.id}
                  className="rounded-3xl bg-surface border border-outline-variant/80 px-4 py-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-sm font-semibold text-on-surface truncate">
                      {client.name}
                    </span>
                    <span className="font-body text-xs text-on-surface-variant truncate tabular-nums">
                      {client.kcalTarget} kcal · {client.planName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!draft.assignedClientIds.includes(client.id)) {
                        const updated = {
                          ...draft,
                          assignedClientIds: [...draft.assignedClientIds, client.id],
                        };
                        setDraft(updated);
                        onUpdatePlan(updated);
                      }
                      onAssignPlanToClient(draft, client.id);
                    }}
                    className={`min-h-10 px-4 py-1.5 rounded-full font-label text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      isAssigned
                        ? 'bg-surface-container-low text-on-surface border border-outline-variant hover:bg-surface-container'
                        : 'bg-primary text-on-primary hover:bg-secondary'
                    }`}
                  >
                    {isAssigned ? 'Re-Sync Plan' : 'Assign Plan'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </PlanShell>
    );
  }

  // SCREEN: PLAN OVERVIEW (Native tappable summary cards — no website tab bars)
  return (
    <PlanShell
      title={draft.name}
      subtitle={`${draft.category} · ${draft.split}`}
      onBack={onBack}
      rightSlot={
        <button
          type="button"
          onClick={() => setScreen('clients')}
          className="min-h-10 px-4 py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all whitespace-nowrap shrink-0"
        >
          Assign ({draft.assignedClientIds.length})
        </button>
      }
    >
      <div className="flex flex-col gap-3.5">
        {/* Tappable Card 1: Daily Nutrition Targets */}
        <button
          type="button"
          onClick={() => setScreen('nutrition-targets')}
          className="w-full rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 text-left flex flex-col gap-3 hover:bg-surface-container-low/50 active:scale-[0.995] transition-all"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-surface-container-low border border-outline-variant flex items-center justify-center text-primary shrink-0">
                <Utensils className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="flex flex-col">
                <span className="font-title text-[16px] font-semibold text-on-surface">
                  Daily Nutrition Targets
                </span>
                <span className="font-body text-xs text-on-surface-variant tabular-nums">
                  {draft.kcal.toLocaleString()} kcal · {(draft.waterGoalMl / 1000).toFixed(1)} L water · {draft.fibre}g fibre
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
          </div>

          <div className="w-full h-2 rounded-full bg-surface-container-high overflow-hidden flex">
            <div className="h-full bg-brand-green" style={{ width: `${macroPct.p}%` }} />
            <div className="h-full bg-brand-coral" style={{ width: `${macroPct.c}%` }} />
            <div className="h-full bg-brand-sky" style={{ width: `${macroPct.f}%` }} />
          </div>

          <div className="grid grid-cols-3 gap-2 tabular-nums">
            <div className="rounded-2xl bg-surface-container-low py-2 px-3 flex flex-col">
              <span className="font-mono text-sm font-semibold text-on-surface">
                {draft.protein}g
              </span>
              <span className="font-label text-[11px] text-brand-green font-medium">
                Protein ({macroPct.p}%)
              </span>
            </div>
            <div className="rounded-2xl bg-surface-container-low py-2 px-3 flex flex-col">
              <span className="font-mono text-sm font-semibold text-on-surface">
                {draft.carbs}g
              </span>
              <span className="font-label text-[11px] text-brand-coral font-medium">
                Carbs ({macroPct.c}%)
              </span>
            </div>
            <div className="rounded-2xl bg-surface-container-low py-2 px-3 flex flex-col">
              <span className="font-mono text-sm font-semibold text-on-surface">
                {draft.fat}g
              </span>
              <span className="font-label text-[11px] text-brand-blue font-medium">
                Fat ({macroPct.f}%)
              </span>
            </div>
          </div>
        </button>

        {/* Tappable Card 2: Prescribed Sample Meals */}
        <button
          type="button"
          onClick={() => setScreen('meals')}
          className="w-full rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 text-left flex flex-col gap-3 hover:bg-surface-container-low/50 active:scale-[0.995] transition-all"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-water-tint border border-brand-sky/45 flex items-center justify-center text-brand-blue shrink-0">
                <Droplets className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="flex flex-col">
                <span className="font-title text-[16px] font-semibold text-on-surface">
                  Prescribed Sample Meals
                </span>
                <span className="font-body text-xs text-on-surface-variant tabular-nums">
                  {draft.prescribedMeals.length} meals · {prescribedTotalKcal.toLocaleString()} kcal total
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
          </div>

          {draft.prescribedMeals.length > 0 && (
            <div className="flex flex-col gap-1.5 pt-1 border-t border-outline-variant/60">
              {draft.prescribedMeals.slice(0, 3).map((m) => (
                <div key={m.id} className="flex items-center justify-between text-xs gap-2">
                  <span className="font-medium text-on-surface truncate">
                    {m.title}
                  </span>
                  <span className="font-mono text-on-surface-variant shrink-0 tabular-nums">
                    {m.kcal} kcal
                  </span>
                </div>
              ))}
              {draft.prescribedMeals.length > 3 && (
                <span className="font-label text-[11px] font-semibold text-primary">
                  +{draft.prescribedMeals.length - 3} more meals · Tap to edit
                </span>
              )}
            </div>
          )}
        </button>

        {/* Tappable Card 3: Weekly Workout Split */}
        <button
          type="button"
          onClick={() => setScreen('workouts')}
          className="w-full rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 text-left flex flex-col gap-3 hover:bg-surface-container-low/50 active:scale-[0.995] transition-all"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-brand-coral/15 border border-brand-coral/35 flex items-center justify-center text-brand-coral shrink-0">
                <Dumbbell className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="flex flex-col">
                <span className="font-title text-[16px] font-semibold text-on-surface">
                  7-Day Workout Split
                </span>
                <span className="font-body text-xs text-on-surface-variant">
                  {draft.daysPerWeek} training days · {draft.equipment}
                </span>
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
          </div>

          <div className="grid grid-cols-7 gap-1 pt-1">
            {WEEKDAY_ORDER.map((dayIdx) => {
              const dayObj = draft.weeklySchedule.find((d) => d.dayIndex === dayIdx);
              return (
                <div
                  key={dayIdx}
                  className={`rounded-xl py-1.5 px-1 text-center ${
                    dayObj?.isRest
                      ? 'bg-surface-container-low text-on-surface-variant'
                      : 'bg-primary text-on-primary'
                  }`}
                >
                  <div className="font-label text-[10px] font-semibold">
                    {dayObj?.dayShort ?? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dayIdx]}
                  </div>
                  <div className="text-[9px] font-medium">
                    {dayObj?.isRest ? 'Rest' : `${dayObj?.exercises.length ?? 0} ex`}
                  </div>
                </div>
              );
            })}
          </div>
        </button>

        {/* Tappable Card 4: Assigned Clients */}
        <button
          type="button"
          onClick={() => setScreen('clients')}
          className="w-full rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 text-left flex items-center justify-between gap-3 hover:bg-surface-container-low/50 active:scale-[0.995] transition-all"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#F0F1F4] border border-outline-variant/80 flex items-center justify-center text-primary shrink-0">
              <Users className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-[16px] font-semibold text-on-surface">
                Assigned Clients ({assignedClientsList.length})
              </span>
              <span className="font-body text-xs text-on-surface-variant truncate">
                {assignedClientsList.length > 0
                  ? assignedClientsList.map((c) => c.name.split(' ')[0]).join(', ')
                  : 'Tap to assign this plan to a client'}
              </span>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
        </button>
      </div>
    </PlanShell>
  );
}

function PlanShell({
  title,
  subtitle,
  onBack,
  rightSlot,
  children,
}: {
  title: string;
  subtitle: string;
  onBack: () => void;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-[100svh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col">
      <div className="w-full max-w-md lg:max-w-5xl mx-auto flex-1 flex flex-col">
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-5 lg:px-8 pt-3.5 pb-3 border-b border-outline-variant/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant/80 text-on-surface shadow-[0_1px_3px_rgba(20,22,25,0.04)] hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex flex-col min-w-0">
              <h1 className="font-headline text-xl font-bold text-on-surface truncate leading-tight">
                {title}
              </h1>
              <p className="font-body text-xs text-on-surface-variant truncate">{subtitle}</p>
            </div>
          </div>

          {rightSlot}
        </header>

        <main className="flex-1 px-5 lg:px-8 pt-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">{children}</main>
      </div>
    </div>
  );
}
