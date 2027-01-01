import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Camera,
  Check,
  ChevronRight,
  Clock,
  Droplets,
  Dumbbell,
  ImagePlus,
  Loader2,
  Pencil,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Users,
  Utensils,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useCatalogExercises } from '../../services/appCatalogService';
import { generateOrAssistRecipeWithAI } from '../../services/coachAiService';
import { useAndroidBackHandler } from '../../context/CalothrixContext';
import type { MealSlot, WorkoutPlanDay, WorkoutPlanExercise } from '../../types/calothrix';
import type {
  CoachClient,
  CoachPlanTemplate,
  CoachPrescribedMeal,
  CoachRecipeCategory,
  CoachRecipeItem,
} from '../../types/coach';
import {
  compressRecipeImageFile,
  normalizeCoachRecipeCategory,
  normalizeExternalHttpUrl,
  RECIPE_GALLERY_OPTIONS,
  resolvePrescribedMealWithRecipe,
  slotToRecipeCategory,
} from '../../utils/recipeMedia';
import { CoachRecipeDetailView } from './CoachRecipeDetailView';
import { CoachEmptyState } from './CoachEmptyState';
import {
  EQUIPMENT_FILTERS,
  formatMuscleBreakdown,
  type CatalogExercise,
  type EquipmentFilter,
} from '../workout/exerciseCatalog';
import {
  BODY_MUSCLE_META,
  WorkoutBodyMap,
  filterCatalogByBodyMuscles,
  focusToBodyMuscles,
  getCoveredBodyMuscles,
  suggestExercisesForBodyMuscles,
  type BodyMuscleId,
} from './WorkoutBodyMap';
import {
  WorkoutPlanSetupCard,
  applyDaysPerWeekNonDestructive,
  inferSessionDuration,
  inferWorkoutGoal,
} from './WorkoutPlanSetupCard';
import { ExerciseGuideView } from '../workout/ExerciseGuideView';
import { BreakfastIcon, DinnerIcon, LunchIcon, SnacksIcon } from '../Icons';

type PlanScreen =
  | 'overview'
  | 'nutrition-targets'
  | 'meals'
  | 'meal-detail'
  | 'add-meal'
  | 'workouts'
  | 'add-exercise'
  | 'exercise-guide'
  | 'clients';

const SLOT_OPTIONS: Array<{ slot: MealSlot; label: string; Icon: typeof BreakfastIcon }> = [
  { slot: 'breakfast', label: 'Breakfast', Icon: BreakfastIcon },
  { slot: 'lunch', label: 'Lunch', Icon: LunchIcon },
  { slot: 'dinner', label: 'Dinner', Icon: DinnerIcon },
  { slot: 'snack', label: 'Snacks', Icon: SnacksIcon },
];

const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

function classifyPlanKind(p: CoachPlanTemplate): 'workout' | 'meal' | 'combined' {
  const hasMeals = p.prescribedMeals.length > 0;
  const hasWorkouts = p.weeklySchedule.some((d) => !d.isRest && d.exercises.length > 0);
  if (p.id.startsWith('plan-w-') && !hasMeals) return 'workout';
  if (p.id.startsWith('p-mp-')) return 'meal';
  if (p.id.startsWith('p-prog-')) return 'combined';
  if (hasWorkouts && !hasMeals) return 'workout';
  if (!hasWorkouts && hasMeals) return 'meal';
  return 'combined';
}

interface CoachPlanDetailViewProps {
  plan: CoachPlanTemplate;
  clients: CoachClient[];
  recipes?: CoachRecipeItem[];
  onBack: () => void;
  onUpdatePlan: (updated: CoachPlanTemplate) => void;
  onAssignPlanToClient: (plan: CoachPlanTemplate, clientId: string) => Promise<boolean> | boolean | void;
  onShowToast: (msg: string) => void;
}

export function CoachPlanDetailView({
  plan,
  clients,
  recipes = [],
  onBack,
  onUpdatePlan,
  onAssignPlanToClient,
  onShowToast,
}: CoachPlanDetailViewProps) {
  const { exercises: exerciseCatalog } = useCatalogExercises();
  const [screen, setScreen] = useState<PlanScreen>(() => {
    const initialKind = classifyPlanKind(plan);
    if (initialKind === 'workout') return 'workouts';
    if (initialKind === 'meal') return 'meals';
    return 'overview';
  });
  const [draft, setDraft] = useState<CoachPlanTemplate>(() => ({
    ...plan,
    prescribedMeals: plan.prescribedMeals.map((m) => ({ ...m })),
    weeklySchedule: plan.weeklySchedule.map((d) => ({
      ...d,
      exercises: d.exercises.map((e) => ({ ...e })),
    })),
  }));

  // Add / edit / inspect meal state
  const mealPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedMealId, setSelectedMealId] = useState<string | null>(null);
  const [mealFormReturnTo, setMealFormReturnTo] = useState<'meals' | 'meal-detail'>('meals');
  const [brokenImgIds, setBrokenImgIds] = useState<Record<string, boolean>>({});
  const [editingMealId, setEditingMealId] = useState<string | null>(null);
  const [newMealRecipeId, setNewMealRecipeId] = useState<string | undefined>(undefined);
  const [newMealSlot, setNewMealSlot] = useState<MealSlot>('lunch');
  const [newMealTitle, setNewMealTitle] = useState('');
  const [newMealItems, setNewMealItems] = useState('');
  const [newMealKcal, setNewMealKcal] = useState('480');
  const [newMealProtein, setNewMealProtein] = useState('40');
  const [newMealCarbs, setNewMealCarbs] = useState('45');
  const [newMealFat, setNewMealFat] = useState('14');
  const [newMealFibre, setNewMealFibre] = useState('6');
  const [newMealServing, setNewMealServing] = useState('1 meal');
  const [newMealPrepMinutes, setNewMealPrepMinutes] = useState('15');
  const [newMealImageUrl, setNewMealImageUrl] = useState('');
  const [newMealImageError, setNewMealImageError] = useState(false);
  const [newMealShowGallery, setNewMealShowGallery] = useState(false);
  const [newMealUploadingPhoto, setNewMealUploadingPhoto] = useState(false);
  const [newMealYoutubeUrl, setNewMealYoutubeUrl] = useState('');
  const [newMealPrepStepsText, setNewMealPrepStepsText] = useState('');
  const [newMealAiLoading, setNewMealAiLoading] = useState(false);
  const [newMealTip, setNewMealTip] = useState('');
  const [recipeSearch, setRecipeSearch] = useState('');
  const [recipeCategoryFilter, setRecipeCategoryFilter] = useState<'all' | CoachRecipeCategory>('all');
  const [showCustomMealForm, setShowCustomMealForm] = useState(false);

  // Workout split editor state
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(() => {
    const firstActive = plan.weeklySchedule.find((d) => !d.isRest);
    return firstActive ? firstActive.dayIndex : 1;
  });
  const [selectedMuscles, setSelectedMuscles] = useState<BodyMuscleId[]>(() =>
    focusToBodyMuscles(plan.weeklySchedule.find((d) => !d.isRest)?.focus ?? '')
  );
  const [equipmentFilter, setEquipmentFilter] = useState<EquipmentFilter>('All');
  const [exerciseSearch, setExerciseSearch] = useState('');
  const [clientSearch, setClientSearch] = useState('');
  const [assigningClientId, setAssigningClientId] = useState<string | null>(null);
  const [syncedClientId, setSyncedClientId] = useState<string | null>(null);
  const [assignErrors, setAssignErrors] = useState<Record<string, string>>({});
  const syncedTimerRef = useRef<number | null>(null);
  const [editingExId, setEditingExId] = useState<string | null>(null);
  const [editingSetsReps, setEditingSetsReps] = useState('');

  useEffect(() => {
    setDraft((prev) => {
      if (prev.id !== plan.id) return prev;
      const same =
        prev.assignedClientIds.length === plan.assignedClientIds.length &&
        prev.assignedClientIds.every((id) => plan.assignedClientIds.includes(id));
      return same ? prev : { ...prev, assignedClientIds: plan.assignedClientIds };
    });
  }, [plan.id, plan.assignedClientIds]);

  useEffect(() => {
    return () => {
      if (syncedTimerRef.current) window.clearTimeout(syncedTimerRef.current);
    };
  }, []);
  const [inspectedExercise, setInspectedExercise] = useState<{
    name: string;
    setsReps?: string;
    muscleGroup?: string;
    returnTo: 'workouts' | 'add-exercise';
  } | null>(null);

  const macroPct = useMemo(() => {
    const total = Math.max(1, draft.protein * 4 + draft.carbs * 4 + draft.fat * 9);
    const p = Math.round(((draft.protein * 4) / total) * 100);
    const c = Math.round(((draft.carbs * 4) / total) * 100);
    const f = Math.max(0, 100 - p - c);
    return { p, c, f };
  }, [draft.protein, draft.carbs, draft.fat]);

  const prescribedTotalKcal = useMemo(() => {
    const slots: MealSlot[] = ['breakfast', 'lunch', 'snack', 'dinner'];
    return slots.reduce((sum, s) => {
      const list = draft.prescribedMeals.filter((m) => m.slot === s);
      if (list.length === 0) return sum;
      return sum + Math.round(list.reduce((acc, m) => acc + m.kcal, 0) / list.length);
    }, 0);
  }, [draft.prescribedMeals]);

  const activeDay = useMemo(
    () =>
      draft.weeklySchedule.find((d) => d.dayIndex === selectedDayIdx) ??
      draft.weeklySchedule[0],
    [draft.weeklySchedule, selectedDayIdx]
  );

  const coveredBodyMuscles = useMemo(
    () => getCoveredBodyMuscles(activeDay?.exercises ?? [], exerciseCatalog),
    [activeDay?.exercises, exerciseCatalog]
  );

  const activeDayExerciseNames = useMemo(
    () => new Set((activeDay?.exercises ?? []).map((e) => e.name.toLowerCase())),
    [activeDay?.exercises]
  );

  const totalWeeklyExercises = useMemo(
    () => draft.weeklySchedule.reduce((s, d) => s + d.exercises.length, 0),
    [draft.weeklySchedule]
  );

  const overviewMuscleSummary = useMemo(() => {
    const allEx = draft.weeklySchedule.flatMap((d) => d.exercises);
    return formatMuscleBreakdown(allEx);
  }, [draft.weeklySchedule]);

  const catalogFiltered = useMemo(
    () =>
      filterCatalogByBodyMuscles(
        exerciseCatalog,
        exerciseSearch.trim() ? [] : selectedMuscles,
        equipmentFilter,
        exerciseSearch
      ),
    [exerciseCatalog, selectedMuscles, equipmentFilter, exerciseSearch]
  );

  const suggestedBodyLifts = useMemo(
    () =>
      suggestExercisesForBodyMuscles(
        selectedMuscles,
        (activeDay?.exercises ?? []).map((e) => e.name),
        equipmentFilter,
        exerciseCatalog
      ),
    [selectedMuscles, activeDay?.exercises, equipmentFilter, exerciseCatalog]
  );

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

  const planKind = useMemo<'workout' | 'meal' | 'combined'>(
    () => classifyPlanKind(draft),
    [draft]
  );

  const hasInnerPlanScreen =
    screen !== (planKind === 'workout' ? 'workouts' : planKind === 'meal' ? 'meals' : 'overview');

  useAndroidBackHandler(Boolean(editingExId), () => {
    setEditingExId(null);
    return true;
  }, 10);

  useAndroidBackHandler(hasInnerPlanScreen && screen !== 'exercise-guide', () => {
    if (screen === 'add-exercise') {
      setScreen('workouts');
      return true;
    }
    if (screen === 'add-meal') {
      if (!editingMealId && showCustomMealForm) {
        setShowCustomMealForm(false);
        return true;
      }
      const backTarget =
        editingMealId && mealFormReturnTo === 'meal-detail' && selectedMealId === editingMealId
          ? 'meal-detail'
          : 'meals';
      setEditingMealId(null);
      setShowCustomMealForm(false);
      setScreen(backTarget);
      return true;
    }
    if (screen === 'meal-detail') {
      setSelectedMealId(null);
      setScreen('meals');
      return true;
    }
    if (screen === 'nutrition-targets') {
      setScreen(planKind === 'meal' ? 'meals' : 'overview');
      return true;
    }
    if (screen === 'clients') {
      setScreen(
        planKind === 'workout' ? 'workouts' : planKind === 'meal' ? 'meals' : 'overview'
      );
      return true;
    }
    if (screen === 'meals' && planKind !== 'meal') {
      setScreen('overview');
      return true;
    }
    if (screen === 'workouts' && planKind !== 'workout') {
      setScreen('overview');
      return true;
    }
    return false;
  }, 0);

  const filteredRecipes = useMemo(() => {
    const q = recipeSearch.trim().toLowerCase();
    return recipes.filter((r) => {
      const cat = normalizeCoachRecipeCategory(r.category, `${r.name} ${r.coachNote}`);
      const matchesCat =
        recipeCategoryFilter === 'all' || cat === recipeCategoryFilter;
      const matchesQuery =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.ingredientsSummary.toLowerCase().includes(q) ||
        r.coachNote.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [recipes, recipeSearch, recipeCategoryFilter]);

  const recipeCounts = useMemo(
    () => ({
      all: recipes.length,
      breakfast: recipes.filter(
        (r) => normalizeCoachRecipeCategory(r.category, `${r.name} ${r.coachNote}`) === 'breakfast'
      ).length,
      lunch: recipes.filter(
        (r) => normalizeCoachRecipeCategory(r.category, `${r.name} ${r.coachNote}`) === 'lunch'
      ).length,
      dinner: recipes.filter(
        (r) => normalizeCoachRecipeCategory(r.category, `${r.name} ${r.coachNote}`) === 'dinner'
      ).length,
      snack: recipes.filter(
        (r) => normalizeCoachRecipeCategory(r.category, `${r.name} ${r.coachNote}`) === 'snack'
      ).length,
    }),
    [recipes]
  );

  const persistDraft = (next: CoachPlanTemplate, toastMsg?: string) => {
    setDraft(next);
    onUpdatePlan(next);
    if (toastMsg) onShowToast(toastMsg);
  };

  const openMealForm = (
    meal?: CoachPrescribedMeal,
    slot?: MealSlot,
    returnTo: 'meals' | 'meal-detail' = 'meals'
  ) => {
    setRecipeSearch('');
    setRecipeCategoryFilter('all');
    setMealFormReturnTo(returnTo);
    setNewMealImageError(false);
    setNewMealShowGallery(false);
    if (meal) {
      const resolved = resolvePrescribedMealWithRecipe(meal, recipes);
      setEditingMealId(resolved.id);
      setNewMealRecipeId(resolved.recipeId);
      setShowCustomMealForm(true);
      setNewMealSlot(resolved.slot);
      setNewMealTitle(resolved.title);
      setNewMealItems(resolved.itemsSummary);
      setNewMealKcal(String(resolved.kcal));
      setNewMealProtein(String(resolved.protein));
      setNewMealCarbs(String(resolved.carbs));
      setNewMealFat(String(resolved.fat));
      setNewMealFibre(String(resolved.fibre ?? 6));
      setNewMealServing(resolved.serving ?? '1 meal');
      setNewMealPrepMinutes(String(resolved.prepMinutes ?? 15));
      setNewMealImageUrl(resolved.imageUrl ?? '');
      setNewMealYoutubeUrl(resolved.youtubeUrl ?? '');
      setNewMealPrepStepsText((resolved.prepSteps ?? []).join('\n'));
      setNewMealTip(resolved.coachTip ?? '');
    } else {
      setEditingMealId(null);
      setNewMealRecipeId(undefined);
      setShowCustomMealForm(false);
      setNewMealSlot(slot ?? 'lunch');
      setNewMealTitle('');
      setNewMealItems('');
      setNewMealKcal('480');
      setNewMealProtein('40');
      setNewMealCarbs('45');
      setNewMealFat('14');
      setNewMealFibre('6');
      setNewMealServing('1 meal');
      setNewMealPrepMinutes('15');
      setNewMealImageUrl('');
      setNewMealYoutubeUrl('');
      setNewMealPrepStepsText('');
      setNewMealTip('');
    }
    setScreen('add-meal');
  };

  const handleMealFormPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setNewMealUploadingPhoto(true);
    try {
      const dataUrl = await compressRecipeImageFile(file);
      setNewMealImageError(false);
      setNewMealImageUrl(dataUrl);
      onShowToast('Photo attached to meal');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to upload photo');
    } finally {
      setNewMealUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleMealFormAiFill = async () => {
    if (!newMealTitle.trim() && !newMealItems.trim()) {
      onShowToast('Enter a meal name first for AI to write ingredients & prep');
      return;
    }
    setNewMealAiLoading(true);
    try {
      const result = await generateOrAssistRecipeWithAI({
        mode: 'ingredients-and-prep',
        name: newMealTitle.trim() || 'Balanced Meal',
        category: slotToRecipeCategory(newMealSlot),
        serving: newMealServing.trim() || '1 meal',
        prepMinutes: Math.max(2, Number(newMealPrepMinutes) || 15),
        kcal: Number(newMealKcal) || undefined,
        protein: Number(newMealProtein) || undefined,
        carbs: Number(newMealCarbs) || undefined,
        fat: Number(newMealFat) || undefined,
        fibre: Number(newMealFibre) || undefined,
        ingredients: newMealItems
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        prepSteps: newMealPrepStepsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        coachNote: newMealTip.trim() || undefined,
      });
      if (result.ingredients?.length) {
        setNewMealItems(result.ingredients.join(', '));
      }
      if (result.prepSteps?.length) {
        setNewMealPrepStepsText(result.prepSteps.join('\n'));
      }
      if (result.coachNote) {
        setNewMealTip(result.coachNote);
      }
      if (result.kcal) setNewMealKcal(String(result.kcal));
      if (result.protein) setNewMealProtein(String(result.protein));
      if (result.carbs) setNewMealCarbs(String(result.carbs));
      if (result.fat) setNewMealFat(String(result.fat));
      onShowToast('AI filled ingredients & preparation steps');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to reach AI writer');
    } finally {
      setNewMealAiLoading(false);
    }
  };

  const handleSaveNutritionProtocol = (e: React.FormEvent) => {
    e.preventDefault();
    persistDraft(draft, `Saved nutrition targets for ${draft.name}`);
    setScreen(planKind === 'meal' ? 'meals' : 'overview');
  };

  const handleAddMeal = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newMealTitle.trim();
    if (!title) return;
    const parsedSteps = newMealPrepStepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const rawYoutube = newMealYoutubeUrl.trim();
    const cleanedYoutube = rawYoutube ? normalizeExternalHttpUrl(rawYoutube) : undefined;
    if (rawYoutube && !cleanedYoutube) {
      onShowToast('Enter a valid YouTube or video URL');
      return;
    }
    const cleanedImage = newMealImageUrl.trim() || '';
    const parseNonNeg = (raw: string, fallback: number, min = 0) => {
      const n = Number(raw);
      return raw.trim() !== '' && Number.isFinite(n) ? Math.max(min, n) : fallback;
    };
    const parsedPrepMin = Math.max(2, parseNonNeg(newMealPrepMinutes, 15, 2));
    const parsedServing = newMealServing.trim() || '1 meal';
    const parsedKcal = parseNonNeg(newMealKcal, 400);
    const parsedProtein = parseNonNeg(newMealProtein, 30);
    const parsedCarbs = parseNonNeg(newMealCarbs, 40);
    const parsedFat = parseNonNeg(newMealFat, 12);
    const parsedFibre = parseNonNeg(newMealFibre, 6);

    if (editingMealId) {
      const updatedMeals = draft.prescribedMeals.map((m) =>
        m.id === editingMealId
          ? {
              ...m,
              recipeId: newMealRecipeId ?? m.recipeId,
              slot: newMealSlot,
              title,
              itemsSummary: newMealItems.trim() || 'Balanced whole-food portion',
              imageUrl: cleanedImage,
              youtubeUrl: cleanedYoutube ?? undefined,
              prepMinutes: parsedPrepMin,
              serving: parsedServing,
              prepSteps: parsedSteps.length > 0 ? parsedSteps : undefined,
              kcal: parsedKcal,
              protein: parsedProtein,
              carbs: parsedCarbs,
              fat: parsedFat,
              fibre: parsedFibre,
              coachTip: newMealTip.trim() || undefined,
            }
          : m
      );
      persistDraft({ ...draft, prescribedMeals: updatedMeals }, `Updated ${title}`);
    } else {
      const meal: CoachPrescribedMeal = {
        id: `pm-${Date.now()}`,
        recipeId: newMealRecipeId,
        slot: newMealSlot,
        title,
        itemsSummary: newMealItems.trim() || 'Balanced whole-food portion',
        imageUrl: cleanedImage,
        youtubeUrl: cleanedYoutube ?? undefined,
        prepMinutes: parsedPrepMin,
        serving: parsedServing,
        prepSteps: parsedSteps.length > 0 ? parsedSteps : undefined,
        kcal: parsedKcal,
        protein: parsedProtein,
        carbs: parsedCarbs,
        fat: parsedFat,
        fibre: parsedFibre,
        coachTip: newMealTip.trim() || undefined,
      };
      const next = { ...draft, prescribedMeals: [...draft.prescribedMeals, meal] };
      persistDraft(next, `Added ${title} to ${draft.name}`);
    }
    const targetAfterSave =
      editingMealId && mealFormReturnTo === 'meal-detail' && selectedMealId === editingMealId
        ? 'meal-detail'
        : 'meals';
    setEditingMealId(null);
    setNewMealTitle('');
    setNewMealItems('');
    setNewMealTip('');
    setScreen(targetAfterSave);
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
    const activeTrainingDays = nextSchedule.filter((d) => !d.isRest && d.exercises.length > 0).length;
    const next: CoachPlanTemplate = {
      ...draft,
      daysPerWeek: activeTrainingDays,
      weeklySchedule: nextSchedule,
    };
    persistDraft(next);
  };

  const handleToggleExerciseFromCatalog = (item: CatalogExercise) => {
    const alreadyIn = activeDayExerciseNames.has(item.name.toLowerCase());
    if (alreadyIn) {
      updateDaySchedule((day) => {
        const remaining = day.exercises.filter(
          (e) => e.name.toLowerCase() !== item.name.toLowerCase()
        );
        return {
          ...day,
          isRest: remaining.length === 0 ? true : day.isRest,
          focus: remaining.length === 0 ? 'Rest' : day.focus,
          durationMin: remaining.length === 0 ? 0 : day.durationMin,
          exercises: remaining,
        };
      });
      onShowToast(`Removed ${item.name}`);
      return;
    }

    const sessionMins = inferSessionDuration(draft.weeklySchedule);
    const ex: WorkoutPlanExercise = {
      id: `plan-ex-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: item.name,
      muscleGroup: item.subMuscle,
      setsReps: item.defaultSetsReps,
    };
    updateDaySchedule((day) => ({
      ...day,
      isRest: false,
      focus: day.isRest ? item.category : day.focus,
      durationMin: day.durationMin > 0 ? day.durationMin : sessionMins,
      exercises: [...day.exercises, ex],
    }));
    onShowToast(`Added ${item.name}`);
  };

  const handleAutoAddBodyLifts = () => {
    if (suggestedBodyLifts.length === 0) return;
    const sessionMins = inferSessionDuration(draft.weeklySchedule);
    const addedItems: WorkoutPlanExercise[] = suggestedBodyLifts.map((item, idx) => ({
      id: `plan-bm-${Date.now()}-${idx}`,
      name: item.name,
      muscleGroup: item.subMuscle,
      setsReps: item.defaultSetsReps,
    }));
    updateDaySchedule((day) => ({
      ...day,
      isRest: false,
      focus: day.isRest
        ? selectedMuscles.map((id) => BODY_MUSCLE_META[id].label).slice(0, 2).join(' & ') || 'Strength Day'
        : day.focus,
      durationMin: day.durationMin > 0 ? day.durationMin : sessionMins,
      exercises: [...day.exercises, ...addedItems],
    }));
    onShowToast(`Added ${addedItems.length} ${addedItems.length === 1 ? 'lift' : 'lifts'}`);
  };

  // SCREEN: EDIT NUTRITION TARGETS
  if (screen === 'nutrition-targets') {
    return (
      <PlanShell
        title="Nutrition Targets"
        subtitle={draft.name}
        onBack={() => setScreen(planKind === 'meal' ? 'meals' : 'overview')}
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
              <div className="h-full bg-macro-protein" style={{ width: `${macroPct.p}%` }} />
              <div className="h-full bg-macro-carbs" style={{ width: `${macroPct.c}%` }} />
              <div className="h-full bg-macro-fat" style={{ width: `${macroPct.f}%` }} />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <div className="min-w-0 flex flex-col gap-1">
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
                  className="w-full min-w-0 min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums outline-none focus:bg-surface focus:border-primary"
                />
              </div>
              <div className="min-w-0 flex flex-col gap-1">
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
                  className="w-full min-w-0 min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums outline-none focus:bg-surface focus:border-primary"
                />
              </div>
              <div className="min-w-0 flex flex-col gap-1">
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
                  className="w-full min-w-0 min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums outline-none focus:bg-surface focus:border-primary"
                />
              </div>
              <div className="min-w-0 flex flex-col gap-1">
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
                  className="w-full min-w-0 min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums outline-none focus:bg-surface focus:border-primary"
                />
              </div>
              <div className="min-w-0 flex flex-col gap-1">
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
                  className="w-full min-w-0 min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums outline-none focus:bg-surface focus:border-primary"
                />
              </div>
              <div className="min-w-0 flex flex-col gap-1">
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
                  className="w-full min-w-0 min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums outline-none focus:bg-surface focus:border-primary"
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
                className="w-full min-w-0 px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary resize-none"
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

  // SCREEN: PRESCRIBED MEALS LIST (GROUPED BY TIME SLOT WITH MULTIPLE OPTIONS)
  if (screen === 'meals') {
    return (
      <PlanShell
        title={planKind === 'meal' ? draft.name || 'Meal Plan' : 'Assigned Meal Picks'}
        subtitle={
          planKind === 'meal'
            ? `${draft.kcal.toLocaleString()} kcal · ${draft.prescribedMeals.length} ${draft.prescribedMeals.length === 1 ? 'meal' : 'meals'}`
            : `~${prescribedTotalKcal.toLocaleString()} kcal/day avg · ${draft.prescribedMeals.length} meals`
        }
        onBack={() => (planKind === 'meal' ? onBack() : setScreen('overview'))}
        rightSlot={
          <div className="flex items-center gap-1.5 shrink-0">
            {planKind === 'meal' && (
              <button
                type="button"
                onClick={() => setScreen('clients')}
                className="min-h-11 px-2.5 sm:px-3 rounded-full bg-surface border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container-low active:scale-95 transition-all whitespace-nowrap shrink-0"
              >
                Assign ({draft.assignedClientIds.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => openMealForm(undefined, 'lunch')}
              className="inline-flex items-center gap-1 min-h-11 px-3 sm:px-3.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Add Meal</span>
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          {planKind === 'meal' && (
            <section className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3">
              <div className="flex items-end justify-between gap-2 flex-wrap">
                <div className="flex flex-col flex-1 min-w-[160px] gap-1">
                  <label
                    htmlFor="mp-detail-name"
                    className="font-label text-[11px] font-semibold text-on-surface-variant"
                  >
                    Meal Plan Name
                  </label>
                  <input
                    id="mp-detail-name"
                    type="text"
                    value={draft.name}
                    onChange={(e) => persistDraft({ ...draft, name: e.target.value })}
                    className="w-full min-w-0 min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant/80 font-title text-base sm:text-sm font-semibold text-on-surface outline-none focus:bg-surface focus:border-primary"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setScreen('nutrition-targets')}
                  className="min-h-11 px-3.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container shrink-0 whitespace-nowrap"
                >
                  Edit Macros
                </button>
              </div>

              <div className="w-full h-2 rounded-full bg-surface-container-high overflow-hidden flex">
                <div className="h-full bg-macro-protein" style={{ width: `${macroPct.p}%` }} />
                <div className="h-full bg-macro-carbs" style={{ width: `${macroPct.c}%` }} />
                <div className="h-full bg-macro-fat" style={{ width: `${macroPct.f}%` }} />
              </div>

              <div className="flex items-center justify-between gap-2 flex-wrap text-xs font-label tabular-nums text-on-surface-variant">
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-macro-protein-text">{draft.protein}g P</span>
                  <span className="font-semibold text-macro-carbs-text">{draft.carbs}g C</span>
                  <span className="font-semibold text-macro-fat-text">{draft.fat}g F</span>
                </div>
                <span className="font-mono font-semibold text-on-surface">
                  {draft.kcal.toLocaleString()} kcal target
                </span>
              </div>
            </section>
          )}

          {planKind !== 'meal' && (
            <div className="rounded-2xl bg-water-tint/60 border border-brand-sky/35 px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="font-body text-xs text-on-surface">
                Suggest 2–4 recipes per meal time so clients can pick what to eat and log in 1 tap.
              </span>
            </div>
          )}

          {SLOT_OPTIONS.map(({ slot, label, Icon }) => {
            const slotMeals = draft.prescribedMeals.filter((m) => m.slot === slot);
            return (
              <section
                key={slot}
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-6 h-6 shrink-0" />
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-[15px] font-semibold text-on-surface">
                        {label}
                      </span>
                      <span className="font-label text-[11px] font-medium text-on-surface-variant">
                        {slotMeals.length > 0
                          ? `${slotMeals.length} ${slotMeals.length === 1 ? 'meal' : 'meals'}`
                          : 'No meals added yet'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openMealForm(undefined, slot)}
                    className="min-h-11 px-3 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container inline-flex items-center gap-1 shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Add</span>
                  </button>
                </div>

                {slotMeals.length > 0 && (
                  <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant/60">
                    {slotMeals.map((rawMeal) => {
                      const meal = resolvePrescribedMealWithRecipe(rawMeal, recipes);
                      const hasPhoto = Boolean(meal.imageUrl && !brokenImgIds[meal.id]);
                      const safeYoutubeUrl = normalizeExternalHttpUrl(meal.youtubeUrl);
                      return (
                        <div
                          key={meal.id}
                          className="rounded-2xl bg-surface-container-low px-3 sm:px-3.5 py-2.5 flex items-center justify-between gap-2 sm:gap-2.5"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMealId(meal.id);
                              setScreen('meal-detail');
                            }}
                            className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 text-left group"
                          >
                            {hasPhoto ? (
                              <img
                                src={meal.imageUrl}
                                alt={meal.title}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setBrokenImgIds((prev) => ({ ...prev, [meal.id]: true }))
                                }
                                className="w-11 h-11 min-[360px]:w-14 min-[360px]:h-14 rounded-2xl object-cover border border-outline-variant/70 shrink-0"
                              />
                            ) : (
                              <span className="w-11 h-11 min-[360px]:w-14 min-[360px]:h-14 rounded-2xl bg-surface border border-outline-variant/70 flex items-center justify-center shrink-0">
                                <Icon className="w-5 h-5 min-[360px]:w-6 min-[360px]:h-6 text-primary" />
                              </span>
                            )}

                            <div className="flex flex-col min-w-0 flex-1">
                              <span className="font-title text-sm font-semibold text-on-surface truncate group-hover:text-primary transition-colors">
                                {meal.title}
                              </span>
                              <span className="font-body text-xs text-on-surface-variant mt-0.5 line-clamp-1">
                                {meal.itemsSummary}
                              </span>
                              <div className="flex items-center gap-2 text-[11px] font-mono text-on-surface-variant tabular-nums mt-0.5 flex-wrap">
                                <span className="font-semibold text-on-surface">{meal.kcal} kcal</span>
                                <span>{meal.protein}P · {meal.carbs}C · {meal.fat}F</span>
                                {safeYoutubeUrl && (
                                  <span className="inline-flex items-center gap-1 font-label font-semibold text-brand-coral">
                                    <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                                    <span>Video</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openMealForm(meal, undefined, 'meals')}
                              aria-label={`Edit ${meal.title}`}
                              className="w-11 h-11 rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-surface-container flex items-center justify-center transition-colors"
                            >
                              <Pencil className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveMeal(meal.id)}
                              aria-label={`Remove ${meal.title}`}
                              className="w-11 h-11 rounded-xl text-on-surface-variant hover:text-brand-coral hover:bg-brand-coral/10 flex items-center justify-center transition-colors"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </PlanShell>
    );
  }

  // SCREEN: FULL-PAGE MEAL DETAIL VIEW (SAME RICH EXPERIENCE AS COACH RECIPES)
  if (screen === 'meal-detail' && selectedMealId) {
    const foundMeal = draft.prescribedMeals.find((m) => m.id === selectedMealId);
    if (foundMeal) {
      const resolvedMeal = resolvePrescribedMealWithRecipe(foundMeal, recipes);
      const slotLabel =
        SLOT_OPTIONS.find((s) => s.slot === resolvedMeal.slot)?.label ?? 'Meal';
      const asRecipeItem: CoachRecipeItem = {
        id: resolvedMeal.recipeId ?? resolvedMeal.id,
        name: resolvedMeal.title,
        category: slotToRecipeCategory(resolvedMeal.slot),
        prepMinutes: resolvedMeal.prepMinutes ?? 15,
        serving: resolvedMeal.serving ?? '1 meal',
        ingredientsSummary: resolvedMeal.itemsSummary,
        prepSteps: resolvedMeal.prepSteps,
        coachNote:
          resolvedMeal.coachTip ??
          'Balanced whole-food meal aligned with daily macro targets.',
        imageUrl: resolvedMeal.imageUrl,
        youtubeUrl: resolvedMeal.youtubeUrl,
        kcal: resolvedMeal.kcal,
        protein: resolvedMeal.protein,
        carbs: resolvedMeal.carbs,
        fat: resolvedMeal.fat,
        fibre: resolvedMeal.fibre,
        assignedClientIds: draft.assignedClientIds,
        accentTone: 'green',
      };

      return (
        <CoachRecipeDetailView
          key={resolvedMeal.id}
          recipe={asRecipeItem}
          backLabel="Back to meals"
          subtitleOverride={`${slotLabel} · ${draft.name}`}
          editButtonLabel="Edit Meal"
          onBack={() => {
            setSelectedMealId(null);
            setScreen('meals');
          }}
          onEdit={() => openMealForm(resolvedMeal, undefined, 'meal-detail')}
          onUpdateRecipe={(updatedItem) => {
            const updatedMeals = draft.prescribedMeals.map((m) =>
              m.id === resolvedMeal.id
                ? {
                    ...m,
                    recipeId: resolvedMeal.recipeId,
                    title: updatedItem.name,
                    itemsSummary: updatedItem.ingredientsSummary,
                    prepSteps: updatedItem.prepSteps,
                    imageUrl: updatedItem.imageUrl,
                    youtubeUrl: updatedItem.youtubeUrl,
                    prepMinutes: updatedItem.prepMinutes,
                    serving: updatedItem.serving,
                    coachTip: updatedItem.coachNote,
                    kcal: updatedItem.kcal,
                    protein: updatedItem.protein,
                    carbs: updatedItem.carbs,
                    fat: updatedItem.fat,
                    fibre: updatedItem.fibre,
                  }
                : m
            );
            persistDraft({ ...draft, prescribedMeals: updatedMeals });
          }}
          onShowToast={onShowToast}
        />
      );
    }
  }

  // SCREEN: ADD / EDIT PRESCRIBED MEAL (RECIPES-FIRST WHEN ADDING)
  if (screen === 'add-meal') {
    const slotLabel =
      SLOT_OPTIONS.find((s) => s.slot === newMealSlot)?.label ?? 'Meal';

    const isRecipeAddedToSlot = (recipe: CoachRecipeItem) =>
      draft.prescribedMeals.some(
        (m) =>
          m.slot === newMealSlot &&
          (m.recipeId === recipe.id ||
            m.title.trim().toLowerCase() === recipe.name.trim().toLowerCase())
      );

    const handleToggleRecipeForSlot = (recipe: CoachRecipeItem) => {
      if (editingMealId) {
        setNewMealRecipeId(recipe.id);
        setNewMealTitle(recipe.name);
        setNewMealItems(recipe.ingredientsSummary);
        setNewMealKcal(String(recipe.kcal));
        setNewMealProtein(String(recipe.protein));
        setNewMealCarbs(String(recipe.carbs));
        setNewMealFat(String(recipe.fat));
        setNewMealFibre(String(recipe.fibre));
        setNewMealServing(recipe.serving);
        setNewMealPrepMinutes(String(recipe.prepMinutes));
        setNewMealImageUrl(recipe.imageUrl ?? '');
        setNewMealImageError(false);
        setNewMealYoutubeUrl(recipe.youtubeUrl ?? '');
        setNewMealPrepStepsText((recipe.prepSteps ?? []).join('\n'));
        setNewMealTip(recipe.coachNote);
        onShowToast(`Loaded “${recipe.name}”`);
        return;
      }

      if (isRecipeAddedToSlot(recipe)) {
        const nextMeals = draft.prescribedMeals.filter(
          (m) =>
            !(
              m.slot === newMealSlot &&
              (m.recipeId === recipe.id ||
                m.title.trim().toLowerCase() === recipe.name.trim().toLowerCase())
            )
        );
        persistDraft(
          { ...draft, prescribedMeals: nextMeals },
          `Removed ${recipe.name} from ${slotLabel}`
        );
        return;
      }

      const meal: CoachPrescribedMeal = {
        id: `pm-${recipe.id}-${Date.now()}`,
        recipeId: recipe.id,
        slot: newMealSlot,
        title: recipe.name,
        itemsSummary: recipe.ingredientsSummary,
        imageUrl: recipe.imageUrl,
        prepMinutes: recipe.prepMinutes,
        serving: recipe.serving,
        prepSteps: recipe.prepSteps,
        youtubeUrl: recipe.youtubeUrl,
        kcal: recipe.kcal,
        protein: recipe.protein,
        carbs: recipe.carbs,
        fat: recipe.fat,
        fibre: recipe.fibre,
        coachTip: recipe.coachNote,
      };
      const next = { ...draft, prescribedMeals: [...draft.prescribedMeals, meal] };
      persistDraft(next, `Added ${recipe.name} to ${slotLabel}`);
    };

    if (!editingMealId && !showCustomMealForm) {
      return (
        <PlanShell
          title="Add Meal"
          subtitle={`${slotLabel} · ${draft.name}`}
          onBack={() => {
            setEditingMealId(null);
            setShowCustomMealForm(false);
            setScreen('meals');
          }}
          rightSlot={
            <button
              type="button"
              onClick={() => {
                setShowCustomMealForm(false);
                setScreen('meals');
              }}
              className="min-h-11 px-4 py-1.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all whitespace-nowrap shrink-0"
            >
              Done ({draft.prescribedMeals.length})
            </button>
          }
        >
          <div className="flex flex-col gap-3.5">
            {/* Target Meal Slot Picker */}
            <section className="rounded-3xl bg-surface border border-outline-variant/80 p-3.5 flex flex-col gap-2 shadow-[0_1px_3px_rgba(20,22,25,0.04)]">
              <div className="flex items-center justify-between px-0.5">
                <span className="font-label text-xs font-semibold text-on-surface-variant">
                  Adding to Meal Slot
                </span>
                <span className="font-label text-[11px] text-on-surface-variant tabular-nums">
                  {draft.prescribedMeals.filter((m) => m.slot === newMealSlot).length} selected in {slotLabel}
                </span>
              </div>
              <div className="grid grid-cols-2 min-[380px]:grid-cols-4 gap-1.5">
                {SLOT_OPTIONS.map((opt) => {
                  const active = newMealSlot === opt.slot;
                  const slotCount = draft.prescribedMeals.filter((m) => m.slot === opt.slot).length;
                  return (
                    <button
                      key={opt.slot}
                      type="button"
                      onClick={() => setNewMealSlot(opt.slot)}
                      className={`min-w-0 min-h-11 px-2 py-1.5 rounded-2xl border font-label text-xs font-semibold flex flex-col items-center justify-center transition-colors ${
                        active
                          ? 'bg-primary text-on-primary border-primary shadow-xs'
                          : 'bg-surface-container-low border-outline-variant/70 text-on-surface hover:bg-surface-container'
                      }`}
                    >
                      <span>{opt.label}</span>
                      <span
                        className={`text-[10px] font-medium tabular-nums ${
                          active ? 'text-on-primary/80' : 'text-on-surface-variant'
                        }`}
                      >
                        {slotCount} {slotCount === 1 ? 'meal' : 'meals'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Coach Recipes Library Selector */}
            <section className="rounded-3xl bg-surface border border-outline-variant/80 p-4 flex flex-col gap-3 shadow-[0_1px_3px_rgba(20,22,25,0.04)]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-brand-green/10 border border-brand-green/25 flex items-center justify-center text-brand-green shrink-0">
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col">
                    <h2 className="font-title text-sm font-semibold text-on-surface leading-tight">
                      Coach Recipes
                    </h2>
                    <span className="font-label text-[11px] text-on-surface-variant">
                      Tap recipes to add to {slotLabel}
                    </span>
                  </div>
                </div>
                <span className="font-mono text-xs font-semibold text-on-surface-variant tabular-nums">
                  {filteredRecipes.length}
                </span>
              </div>

              <div className="relative flex items-center">
                <Search
                  className="w-4 h-4 text-on-surface-variant absolute left-3.5 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={recipeSearch}
                  onChange={(e) => setRecipeSearch(e.target.value)}
                  placeholder="Search recipes or ingredients..."
                  aria-label="Search coach recipes"
                  className={`w-full min-h-11 pl-10 ${recipeSearch ? 'pr-11' : 'pr-4'} rounded-full bg-surface-container-low border border-outline-variant/80 text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:bg-surface focus:border-primary outline-none`}
                />
                {recipeSearch && (
                  <button
                    type="button"
                    onClick={() => setRecipeSearch('')}
                    aria-label="Clear recipe search"
                    className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface absolute right-0.5"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {(
                  [
                    { id: 'all', label: `All (${recipeCounts.all})` },
                    { id: 'breakfast', label: `Breakfast (${recipeCounts.breakfast})` },
                    { id: 'lunch', label: `Lunch (${recipeCounts.lunch})` },
                    { id: 'dinner', label: `Dinner (${recipeCounts.dinner})` },
                    { id: 'snack', label: `Snacks (${recipeCounts.snack})` },
                  ] as const
                ).map((tab) => {
                  const active = recipeCategoryFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setRecipeCategoryFilter(tab.id)}
                      className={`min-h-11 px-3 rounded-full font-label text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-low border border-outline-variant/80 text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-col gap-2">
                {filteredRecipes.length === 0 ? (
                  <CoachEmptyState
                    compact
                    variant="inset"
                    kind="recipe"
                    title={
                      recipes.length === 0
                        ? 'No saved recipes yet.'
                        : 'No matching recipes.'
                    }
                    description={
                      recipes.length === 0
                        ? 'Create a recipe or switch to Add Custom Meal to build this meal time.'
                        : 'Try clearing your search or switching recipe categories.'
                    }
                    primaryActionLabel={recipes.length > 0 ? 'Reset filters' : undefined}
                    onPrimaryAction={
                      recipes.length > 0
                        ? () => {
                            setRecipeSearch('');
                            setRecipeCategoryFilter('all');
                          }
                        : undefined
                    }
                  />
                ) : (
                  filteredRecipes.map((recipe) => {
                    const added = isRecipeAddedToSlot(recipe);
                    const cat = normalizeCoachRecipeCategory(
                      recipe.category,
                      `${recipe.name} ${recipe.coachNote}`
                    );
                    const RecipeIcon =
                      cat === 'breakfast'
                        ? BreakfastIcon
                        : cat === 'dinner'
                        ? DinnerIcon
                        : cat === 'snack'
                        ? SnacksIcon
                        : LunchIcon;
                    const hasThumb = Boolean(recipe.imageUrl && !brokenImgIds[recipe.id]);
                    const hasVideo = Boolean(normalizeExternalHttpUrl(recipe.youtubeUrl));
                    return (
                      <button
                        key={recipe.id}
                        type="button"
                        onClick={() => handleToggleRecipeForSlot(recipe)}
                        className={`w-full rounded-2xl border px-3.5 py-3 flex items-center justify-between gap-3 text-left transition-all ${
                          added
                            ? 'bg-surface-container-low border-primary/60'
                            : 'bg-surface-container-low/50 border-outline-variant/75 hover:bg-surface-container-low'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {hasThumb ? (
                            <img
                              src={recipe.imageUrl}
                              alt={recipe.name}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setBrokenImgIds((prev) => ({ ...prev, [recipe.id]: true }))
                              }
                              className="w-12 h-12 rounded-xl object-cover border border-outline-variant/70 shrink-0"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-xl bg-surface border border-outline-variant/70 flex items-center justify-center shrink-0">
                              <RecipeIcon className="w-5 h-5 text-primary" />
                            </div>
                          )}
                          <div className="flex flex-col min-w-0 flex-1">
                            <span className="font-title text-sm font-semibold text-on-surface truncate">
                              {recipe.name}
                            </span>
                            <span className="font-body text-[11px] text-on-surface-variant truncate">
                              {recipe.ingredientsSummary}
                            </span>
                            <div className="flex items-center gap-2 text-[11px] font-mono text-on-surface-variant tabular-nums mt-0.5 flex-wrap">
                              <span className="font-semibold text-on-surface">{recipe.kcal} kcal</span>
                              <span className="text-macro-protein-text font-semibold">{recipe.protein}P</span>
                              <span className="text-macro-carbs-text font-semibold">{recipe.carbs}C</span>
                              <span className="text-macro-fat-text font-semibold">{recipe.fat}F</span>
                              <span className="inline-flex items-center gap-0.5 text-on-surface-variant">
                                <Clock className="w-3 h-3" aria-hidden="true" />
                                {recipe.prepMinutes}m
                              </span>
                              {hasVideo && (
                                <span className="inline-flex items-center gap-0.5 font-label font-semibold text-brand-coral">
                                  <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                                  Video
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 min-h-9 px-2.5 rounded-full font-label text-[11px] font-semibold shrink-0 ${
                            added
                              ? 'bg-primary text-on-primary'
                              : 'bg-surface border border-outline-variant text-on-surface'
                          }`}
                        >
                          {added ? (
                            <>
                              <Check className="w-3 h-3" aria-hidden="true" />
                              <span>Added</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3 h-3" aria-hidden="true" />
                              <span>Add</span>
                            </>
                          )}
                        </span>
                      </button>
                    );
                  })
                )}
              </div>
            </section>

            <button
              type="button"
              onClick={() => setShowCustomMealForm(true)}
              className="w-full min-h-11 rounded-2xl border border-dashed border-outline-variant bg-surface px-4 py-2.5 font-label text-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low flex items-center justify-center gap-1.5 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Or Add Custom Meal Manually</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowCustomMealForm(false);
                setScreen('meals');
              }}
              className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.99] transition-all"
            >
              Done ({draft.prescribedMeals.length}{' '}
              {draft.prescribedMeals.length === 1 ? 'meal' : 'meals'})
            </button>
          </div>
        </PlanShell>
      );
    }

    return (
      <PlanShell
        title={editingMealId ? 'Edit Meal' : 'Custom Meal'}
        subtitle={draft.name}
        onBack={() => {
          if (!editingMealId && showCustomMealForm) {
            setShowCustomMealForm(false);
            return;
          }
          const backTarget =
            editingMealId && mealFormReturnTo === 'meal-detail' && selectedMealId === editingMealId
              ? 'meal-detail'
              : 'meals';
          setEditingMealId(null);
          setShowCustomMealForm(false);
          setScreen(backTarget);
        }}
      >
        <div className="flex flex-col gap-4">
          {editingMealId && recipes.length > 0 && (
            <section className="rounded-3xl bg-surface border border-outline-variant/80 p-4 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-title text-sm font-semibold text-on-surface">
                  Swap with Coach Recipe
                </span>
                <span className="font-label text-[11px] text-on-surface-variant">
                  Loads into editor
                </span>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {recipes.map((recipe) => (
                  <button
                    key={recipe.id}
                    type="button"
                    onClick={() => handleToggleRecipeForSlot(recipe)}
                    className="min-h-11 px-3 py-1.5 rounded-full bg-water-tint border border-brand-sky/40 font-label text-xs font-semibold text-brand-blue-dark hover:bg-brand-sky/20 shrink-0 whitespace-nowrap"
                  >
                    {recipe.name} · {recipe.kcal} kcal
                  </button>
                ))}
              </div>
            </section>
          )}

          <form onSubmit={handleAddMeal} className="flex flex-col gap-4">
            {/* Optional Meal Photo Card */}
            <section className="rounded-3xl bg-surface border border-outline-variant/80 p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-label text-xs font-semibold text-on-surface-variant">
                  Meal Photo (Optional)
                </span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <input
                    ref={mealPhotoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleMealFormPhotoUpload}
                    className="sr-only"
                    aria-label="Upload meal photo"
                  />
                  <button
                    type="button"
                    disabled={newMealUploadingPhoto}
                    onClick={() => mealPhotoInputRef.current?.click()}
                    className="min-h-11 px-3 rounded-full bg-surface-container-low border border-outline-variant font-label text-[11px] font-semibold text-on-surface inline-flex items-center gap-1 hover:bg-surface-container"
                  >
                    {newMealUploadingPhoto ? (
                      <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                    ) : (
                      <Camera className="w-3 h-3" aria-hidden="true" />
                    )}
                    <span>{newMealImageUrl ? 'Upload New' : 'Upload Photo'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewMealShowGallery((v) => !v)}
                    className="min-h-11 px-3 rounded-full bg-surface-container-low border border-outline-variant font-label text-[11px] font-semibold text-on-surface inline-flex items-center gap-1 hover:bg-surface-container"
                  >
                    <ImagePlus className="w-3 h-3" aria-hidden="true" />
                    <span>Gallery</span>
                  </button>
                  {newMealImageUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setNewMealImageUrl('');
                        setNewMealImageError(false);
                      }}
                      className="min-h-11 px-2.5 rounded-full text-brand-coral font-label text-[11px] font-semibold hover:bg-brand-coral/10"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {newMealImageUrl && !newMealImageError ? (
                <div className="aspect-[16/9] w-full rounded-2xl overflow-hidden bg-surface-container-low border border-outline-variant/60">
                  <img
                    src={newMealImageUrl}
                    alt={newMealTitle || 'Meal preview'}
                    referrerPolicy="no-referrer"
                    onError={() => setNewMealImageError(true)}
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="rounded-2xl bg-surface-container-low py-4 px-3 flex items-center justify-center gap-2 text-xs text-on-surface-variant">
                  <UtensilsCrossed className="w-4 h-4" aria-hidden="true" />
                  <span>No photo selected (optional)</span>
                </div>
              )}

              {newMealShowGallery && (
                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  {RECIPE_GALLERY_OPTIONS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setNewMealImageError(false);
                        setNewMealImageUrl(item.url);
                        setNewMealShowGallery(false);
                      }}
                      className={`rounded-xl overflow-hidden border aspect-[4/3] ${
                        newMealImageUrl === item.url
                          ? 'border-primary ring-2 ring-primary/30'
                          : 'border-outline-variant'
                      }`}
                    >
                      <img
                        src={item.url}
                        alt={item.label}
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </section>

            <div className="rounded-3xl bg-surface border border-outline-variant/80 p-4 flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <span className="font-label text-xs font-semibold text-on-surface-variant">
                  Meal Slot
                </span>
                <div className="grid grid-cols-2 min-[380px]:grid-cols-4 gap-1.5">
                  {SLOT_OPTIONS.map((opt) => {
                    const active = newMealSlot === opt.slot;
                    return (
                      <button
                        key={opt.slot}
                        type="button"
                        onClick={() => setNewMealSlot(opt.slot)}
                        className={`min-w-0 min-h-11 px-2 rounded-xl border font-label text-xs font-semibold transition-colors ${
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
                  className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                />
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="m-items" className="font-label text-xs font-semibold text-on-surface-variant">
                    Ingredients (comma-separated)
                  </label>
                  <button
                    type="button"
                    disabled={newMealAiLoading}
                    onClick={handleMealFormAiFill}
                    className="min-h-11 px-2.5 -mr-2 rounded-lg inline-flex items-center gap-1 font-label text-[11px] font-semibold text-primary hover:underline disabled:opacity-60"
                  >
                    {newMealAiLoading ? (
                      <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                    ) : (
                      <Sparkles className="w-3 h-3" aria-hidden="true" />
                    )}
                    <span>{newMealAiLoading ? 'Writing...' : 'Write with AI'}</span>
                  </button>
                </div>
                <input
                  id="m-items"
                  type="text"
                  placeholder="e.g. 150g paneer, 120g cooked quinoa, cucumber salad"
                  value={newMealItems}
                  onChange={(e) => setNewMealItems(e.target.value)}
                  className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="m-prep" className="font-label text-xs font-semibold text-on-surface-variant">
                  Preparation Steps (1 step per line)
                </label>
                <textarea
                  id="m-prep"
                  rows={3}
                  placeholder="1. Season and grill protein until golden..."
                  value={newMealPrepStepsText}
                  onChange={(e) => setNewMealPrepStepsText(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary resize-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="m-yt" className="font-label text-xs font-semibold text-on-surface-variant">
                  YouTube Recipe Link (optional)
                </label>
                <input
                  id="m-yt"
                  type="url"
                  placeholder="https://www.youtube.com/watch?v=..."
                  value={newMealYoutubeUrl}
                  onChange={(e) => setNewMealYoutubeUrl(e.target.value)}
                  className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="min-w-0 flex flex-col gap-1">
                  <label htmlFor="m-kcal" className="font-label text-[11px] text-on-surface-variant">
                    kcal
                  </label>
                  <input
                    id="m-kcal"
                    type="number"
                    inputMode="numeric"
                    value={newMealKcal}
                    onChange={(e) => setNewMealKcal(e.target.value)}
                    className="w-full min-w-0 min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums"
                  />
                </div>
                <div className="min-w-0 flex flex-col gap-1">
                  <label htmlFor="m-p" className="font-label text-[11px] text-on-surface-variant">
                    Protein
                  </label>
                  <input
                    id="m-p"
                    type="number"
                    inputMode="numeric"
                    value={newMealProtein}
                    onChange={(e) => setNewMealProtein(e.target.value)}
                    className="w-full min-w-0 min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums"
                  />
                </div>
                <div className="min-w-0 flex flex-col gap-1">
                  <label htmlFor="m-c" className="font-label text-[11px] text-on-surface-variant">
                    Carbs
                  </label>
                  <input
                    id="m-c"
                    type="number"
                    inputMode="numeric"
                    value={newMealCarbs}
                    onChange={(e) => setNewMealCarbs(e.target.value)}
                    className="w-full min-w-0 min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums"
                  />
                </div>
                <div className="min-w-0 flex flex-col gap-1">
                  <label htmlFor="m-f" className="font-label text-[11px] text-on-surface-variant">
                    Fat
                  </label>
                  <input
                    id="m-f"
                    type="number"
                    inputMode="numeric"
                    value={newMealFat}
                    onChange={(e) => setNewMealFat(e.target.value)}
                    className="w-full min-w-0 min-h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm tabular-nums"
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
                  className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.99] transition-all"
            >
              {editingMealId ? 'Save Meal Changes' : 'Add Meal to Plan'}
            </button>
          </form>
        </div>
      </PlanShell>
    );
  }

  // SCREEN: WORKOUT SPLIT PAGE
  if (screen === 'workouts') {
    return (
      <PlanShell
        title={planKind === 'workout' ? draft.name || 'Workout Plan' : 'Weekly Workout Split'}
        subtitle={`${draft.daysPerWeek} days/wk · ${totalWeeklyExercises} exercises · ${draft.equipment}`}
        onBack={() => (planKind === 'workout' ? onBack() : setScreen('overview'))}
        rightSlot={
          planKind === 'workout' ? (
            <button
              type="button"
              onClick={() => setScreen('clients')}
              className="min-h-11 px-4 py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all whitespace-nowrap shrink-0"
            >
              Assign ({draft.assignedClientIds.length})
            </button>
          ) : undefined
        }
      >
        <div className="flex flex-col gap-3.5">
          <WorkoutPlanSetupCard
            idPrefix="wp-detail"
            planName={draft.name}
            onPlanNameChange={(value) => persistDraft({ ...draft, name: value })}
            goal={inferWorkoutGoal(draft.category)}
            onGoalChange={(g) => persistDraft({ ...draft, category: g })}
            daysPerWeek={draft.weeklySchedule.filter((d) => !d.isRest && d.exercises.length > 0).length}
            onDaysPerWeekChange={(count) => {
              const duration = inferSessionDuration(draft.weeklySchedule);
              const nextSchedule = applyDaysPerWeekNonDestructive(
                draft.weeklySchedule,
                count,
                duration
              );
              persistDraft({
                ...draft,
                daysPerWeek: nextSchedule.filter((d) => !d.isRest && d.exercises.length > 0).length,
                weeklySchedule: nextSchedule,
              });
            }}
            equipment={draft.equipment}
            onEquipmentChange={(eq) => persistDraft({ ...draft, equipment: eq })}
            sessionMinutes={inferSessionDuration(draft.weeklySchedule)}
            onSessionMinutesChange={(mins) => {
              const nextSchedule = draft.weeklySchedule.map((d) =>
                d.isRest ? d : { ...d, durationMin: mins }
              );
              persistDraft({ ...draft, weeklySchedule: nextSchedule });
            }}
          />

          {/* Unified Mon–Sun Day Rail */}
          <div className="grid grid-cols-7 gap-1 min-w-0">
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
                    setSelectedMuscles(focusToBodyMuscles(dayObj?.focus ?? ''));
                  }}
                  className={`min-w-0 w-full min-h-11 px-0.5 py-1 rounded-xl border flex flex-col items-center justify-center gap-0.5 overflow-hidden transition-colors ${
                    active
                      ? 'bg-primary text-on-primary border-primary shadow-sm'
                      : 'bg-surface border-outline-variant/80 text-on-surface hover:bg-surface-container-low'
                  }`}
                >
                  <span className="font-label text-[10px] sm:text-[11px] leading-tight font-semibold whitespace-nowrap">
                    {dayObj?.dayShort ?? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dayIdx]}
                  </span>
                  <span
                    className={`text-[10px] leading-tight font-medium whitespace-nowrap ${
                      active
                        ? 'text-on-primary/80'
                        : dayObj?.isRest
                        ? 'text-on-surface-variant'
                        : 'text-brand-blue-dark'
                    }`}
                  >
                    {dayObj?.isRest ? 'Rest' : `${dayObj?.exercises.length ?? 0} ex`}
                  </span>
                </button>
              );
            })}
          </div>

          {activeDay && (
            <section className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3.5">
              {/* Day Header */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex-1 min-w-[160px]">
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
                    {activeDay.dayName} · {activeDay.isRest ? 'Recovery day' : `${activeDay.durationMin} min · ${activeDay.exercises.length} exercises`}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    updateDaySchedule((d) => ({
                      ...d,
                      isRest: !d.isRest,
                      focus: !d.isRest ? 'Rest & Recovery' : 'Strength Day',
                      durationMin: !d.isRest ? 0 : inferSessionDuration(draft.weeklySchedule),
                      exercises: !d.isRest ? [] : d.exercises,
                    }))
                  }
                  className="min-h-11 px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container whitespace-nowrap shrink-0"
                >
                  {activeDay.isRest ? 'Make Training Day' : 'Make Rest Day'}
                </button>
              </div>

              {activeDay.isRest ? (
                <div className="rounded-2xl bg-surface-container-low p-5 text-center flex flex-col items-center gap-2.5">
                  <p className="font-body text-xs text-on-surface-variant">
                    Scheduled as an active recovery &amp; step goal day.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setExerciseSearch('');
                      setSelectedMuscles(focusToBodyMuscles(activeDay.focus));
                      setScreen('add-exercise');
                    }}
                    className="min-h-11 px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold"
                  >
                    Add Exercise to {activeDay.dayShort}
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {coveredBodyMuscles.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap pb-1">
                      <span className="font-label text-[11px] text-on-surface-variant">
                        Muscles hit:
                      </span>
                      {coveredBodyMuscles.map((id) => (
                        <span
                          key={id}
                          className="px-2 py-0.5 rounded-md bg-brand-green/10 border border-brand-green/25 font-label text-[10px] font-semibold text-brand-green"
                        >
                          {BODY_MUSCLE_META[id].label}
                        </span>
                      ))}
                    </div>
                  )}

                  {activeDay.exercises.length === 0 ? (
                    <CoachEmptyState
                      compact
                      variant="inset"
                      kind="workout"
                      title={`No exercises for ${activeDay.dayName} yet.`}
                      description="Tap Browse Exercises below to pick movements from your library."
                    />
                  ) : (
                    activeDay.exercises.map((ex) => (
                      <div
                        key={ex.id}
                        className="rounded-2xl bg-surface-container-low px-3 sm:px-3.5 py-3 flex flex-col gap-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setInspectedExercise({
                                name: ex.name,
                                setsReps: ex.setsReps,
                                muscleGroup: ex.muscleGroup,
                                returnTo: 'workouts',
                              });
                              setScreen('exercise-guide');
                            }}
                            aria-label={`Open exercise guide for ${ex.name}`}
                            className="flex-1 min-w-0 text-left group flex items-center gap-2 rounded-xl -mx-1.5 px-1.5 py-0.5 hover:bg-surface/70 transition-colors"
                          >
                            <div className="flex flex-col min-w-0 flex-1">
                              <span className="font-title text-sm font-semibold text-on-surface group-hover:text-brand-green transition-colors truncate">
                                {ex.name}
                              </span>
                              <span className="font-body text-xs text-on-surface-variant truncate">
                                {ex.muscleGroup} · View guide
                              </span>
                            </div>
                            <ChevronRight
                              className="w-4 h-4 text-on-surface-variant/70 group-hover:text-brand-green shrink-0 transition-colors"
                              aria-hidden="true"
                            />
                          </button>

                          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                            {editingExId === ex.id ? (
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  value={editingSetsReps}
                                  onChange={(e) => setEditingSetsReps(e.target.value)}
                                  className="w-16 sm:w-20 min-h-11 px-2 rounded-lg bg-surface border border-outline-variant font-mono text-base sm:text-xs"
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
                                  className="w-11 h-11 rounded-lg bg-primary text-on-primary flex items-center justify-center"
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
                                className="min-h-11 px-2.5 py-1 rounded-lg bg-surface border border-outline-variant/70 font-mono text-xs font-semibold text-on-surface hover:bg-surface-container"
                              >
                                {ex.setsReps}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                updateDaySchedule((day) => {
                                  const remaining = day.exercises.filter((item) => item.id !== ex.id);
                                  return {
                                    ...day,
                                    isRest: remaining.length === 0 ? true : day.isRest,
                                    focus: remaining.length === 0 ? 'Rest' : day.focus,
                                    durationMin: remaining.length === 0 ? 0 : day.durationMin,
                                    exercises: remaining,
                                  };
                                })
                              }
                              aria-label={`Remove ${ex.name}`}
                              className="w-11 h-11 rounded-lg text-on-surface-variant hover:text-brand-coral hover:bg-brand-coral/10 flex items-center justify-center transition-colors"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {editingExId === ex.id && (
                          <div className="pt-2 border-t border-outline-variant/60 flex items-center gap-1.5 flex-wrap">
                            {['3 × 8', '3 × 10', '3 × 12', '4 × 8', '4 × 10', '4 × 12', '3 × 15'].map((preset) => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => {
                                  updateDaySchedule((day) => ({
                                    ...day,
                                    exercises: day.exercises.map((item) =>
                                      item.id === ex.id ? { ...item, setsReps: preset } : item
                                    ),
                                  }));
                                  setEditingExId(null);
                                }}
                                className={`min-h-11 px-3 py-1 rounded-full font-mono text-xs font-semibold tabular-nums ${
                                  ex.setsReps === preset
                                    ? 'bg-primary text-on-primary'
                                    : 'bg-surface border border-outline-variant/80 text-on-surface'
                                }`}
                              >
                                {preset}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    ))
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setExerciseSearch('');
                      setSelectedMuscles(focusToBodyMuscles(activeDay.focus));
                      setScreen('add-exercise');
                    }}
                    className="min-h-11 rounded-2xl border border-dashed border-outline-variant bg-surface-container-low/60 px-3 py-2 font-label text-xs font-semibold text-on-surface flex items-center justify-center gap-1.5 hover:bg-surface-container mt-1 transition-colors"
                  >
                    <Plus className="w-4 h-4 text-primary" aria-hidden="true" />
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

  // SCREEN: DEDICATED ADD EXERCISE PAGE
  if (screen === 'add-exercise') {
    return (
      <PlanShell
        title="Add Exercise"
        subtitle={activeDay ? `${activeDay.dayName} · ${activeDay.focus}` : draft.name}
        onBack={() => setScreen('workouts')}
        rightSlot={
          <button
            type="button"
            onClick={() => setScreen('workouts')}
            className="min-h-11 px-4 py-1.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all whitespace-nowrap shrink-0"
          >
            Done ({activeDay?.exercises.length ?? 0})
          </button>
        }
      >
        <div className="flex flex-col gap-3.5">
          <WorkoutBodyMap
            selectedMuscles={selectedMuscles}
            onToggleMuscle={(id) => {
              setExerciseSearch('');
              setSelectedMuscles((prev) =>
                prev.includes(id) ? prev.filter((m) => m !== id) : [...prev, id]
              );
            }}
            onReset={() => setSelectedMuscles([])}
            coveredMuscles={coveredBodyMuscles}
            onAutoAddSelected={handleAutoAddBodyLifts}
            autoAddCount={suggestedBodyLifts.length}
          />

          <div className="rounded-3xl bg-surface border border-outline-variant/80 p-4 flex flex-col gap-3 shadow-[0_1px_3px_rgba(20,22,25,0.04)]">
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
                className={`w-full min-h-11 pl-10 ${exerciseSearch ? 'pr-11' : 'pr-4'} rounded-full bg-surface-container-low border border-outline-variant/80 text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:bg-surface focus:border-primary outline-none`}
              />
              {exerciseSearch && (
                <button
                  type="button"
                  onClick={() => setExerciseSearch('')}
                  aria-label="Clear exercise search"
                  className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface absolute right-0.5"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {EQUIPMENT_FILTERS.map((eq) => {
                const active = equipmentFilter === eq;
                return (
                  <button
                    key={eq}
                    type="button"
                    onClick={() => setEquipmentFilter(eq)}
                    className={`min-h-11 px-3 rounded-full font-label text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low border border-outline-variant/80 text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {eq}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col gap-1.5">
              {catalogFiltered.length === 0 ? (
                <div className="rounded-2xl bg-surface-container-low p-4 text-center flex flex-col items-center gap-2">
                  <span className="font-body text-xs text-on-surface-variant">
                    No matching exercises found.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setExerciseSearch('');
                      setEquipmentFilter('All');
                      setSelectedMuscles([]);
                    }}
                    className="min-h-11 px-3.5 rounded-full bg-surface border border-outline-variant font-label text-xs font-semibold text-on-surface"
                  >
                    Reset filters
                  </button>
                </div>
              ) : (
                catalogFiltered.map((item) => {
                  const isAdded = activeDayExerciseNames.has(item.name.toLowerCase());
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleToggleExerciseFromCatalog(item)}
                      className={`w-full rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-all ${
                        isAdded
                          ? 'bg-surface-container-low border-primary/60'
                          : 'bg-surface-container-low/50 border-outline-variant/70 hover:bg-surface-container-low'
                      }`}
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-sm font-semibold text-on-surface truncate">
                          {item.name}
                        </span>
                        <span className="font-body text-[11px] text-on-surface-variant truncate">
                          {item.subMuscle} · {item.equipment} · {item.defaultSetsReps}
                        </span>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 min-h-8 px-2.5 rounded-full font-label text-[11px] font-semibold shrink-0 ${
                          isAdded
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface border border-outline-variant text-on-surface'
                        }`}
                      >
                        {isAdded ? (
                          <>
                            <Check className="w-3 h-3" aria-hidden="true" />
                            <span>Added</span>
                          </>
                        ) : (
                          <>
                            <Plus className="w-3 h-3" aria-hidden="true" />
                            <span>Add</span>
                          </>
                        )}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setScreen('workouts')}
            className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.99] transition-all"
          >
            Done ({activeDay?.exercises.length ?? 0} exercises)
          </button>
        </div>
      </PlanShell>
    );
  }

  // SCREEN: FULL-PAGE EXERCISE GUIDE
  if (screen === 'exercise-guide' && inspectedExercise) {
    return (
      <ExerciseGuideView
        initialExerciseName={inspectedExercise.name}
        setsRepsOverride={inspectedExercise.setsReps}
        muscleGroupOverride={inspectedExercise.muscleGroup}
        dayExercises={activeDay?.exercises}
        contextLabel={activeDay ? `${activeDay.dayName} · ${activeDay.focus || 'Workout'}` : draft.name}
        onBack={() => setScreen(inspectedExercise.returnTo)}
        onShowToast={onShowToast}
      />
    );
  }

  // SCREEN: ASSIGN CLIENTS PAGE
  if (screen === 'clients') {
    const assignSubtitle =
      planKind === 'workout'
        ? `${draft.daysPerWeek}-day split · ${draft.equipment}`
        : planKind === 'meal'
        ? `${draft.kcal.toLocaleString()} kcal · ${draft.prescribedMeals.length} meal picks`
        : `${draft.kcal.toLocaleString()} kcal · ${draft.daysPerWeek}-day split`;
    const assignHelperText =
      planKind === 'workout'
        ? "Assigning immediately updates the client's weekly workout split."
        : planKind === 'meal'
        ? "Assigning immediately updates the client's daily nutrition targets and meal picks."
        : "Assigning immediately updates the client's daily nutrition targets, meal picks, and training split.";

    return (
      <PlanShell
        title="Assign & Sync Plan"
        subtitle={assignSubtitle}
        onBack={() =>
          setScreen(
            planKind === 'workout'
              ? 'workouts'
              : planKind === 'meal'
              ? 'meals'
              : 'overview'
          )
        }
      >
        <div className="flex flex-col gap-3">
          <p className="font-body text-xs text-on-surface-variant px-0.5">
            {assignHelperText}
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
                className={`w-full min-h-11 pl-10 ${clientSearch ? 'pr-11' : 'pr-4'} rounded-full bg-surface border border-outline-variant/80 text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant/70 focus:border-primary outline-none`}
              />
              {clientSearch && (
                <button
                  type="button"
                  onClick={() => setClientSearch('')}
                  aria-label="Clear client search"
                  className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface absolute right-0.5"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {filteredClients.length === 0 ? (
            <div className="rounded-3xl bg-surface border border-outline-variant/80 p-5 text-center flex flex-col items-center gap-2">
              <span className="font-body text-xs text-on-surface-variant">
                {clients.length === 0
                  ? 'No connected clients yet. Share your invite code from the home tab to link a client.'
                  : 'No matching clients found.'}
              </span>
              {clientSearch && (
                <button
                  type="button"
                  onClick={() => setClientSearch('')}
                  className="min-h-11 px-4 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface"
                >
                  Clear search
                </button>
              )}
            </div>
          ) : (
            filteredClients.map((client) => {
              const isAssigned = draft.assignedClientIds.includes(client.id);
              const isBusy = assigningClientId === client.id;
              const isJustSynced = syncedClientId === client.id;
              const rowError = assignErrors[client.id];
              return (
                <div
                  key={client.id}
                  className="rounded-3xl bg-surface border border-outline-variant/80 px-4 py-3.5 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-3">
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
                      disabled={Boolean(assigningClientId)}
                      onClick={async () => {
                        setAssigningClientId(client.id);
                        setAssignErrors((prev) => {
                          if (!(client.id in prev)) return prev;
                          const next = { ...prev };
                          delete next[client.id];
                          return next;
                        });
                        try {
                          const ok = await onAssignPlanToClient(draft, client.id);
                          if (ok === false) {
                            setAssignErrors((prev) => ({
                              ...prev,
                              [client.id]: 'Could not sync plan — tap to retry.',
                            }));
                            return;
                          }
                          setDraft((prev) =>
                            prev.assignedClientIds.includes(client.id)
                              ? prev
                              : {
                                  ...prev,
                                  assignedClientIds: [...prev.assignedClientIds, client.id],
                                }
                          );
                          setSyncedClientId(client.id);
                          if (syncedTimerRef.current) window.clearTimeout(syncedTimerRef.current);
                          syncedTimerRef.current = window.setTimeout(() => {
                            setSyncedClientId((cur) => (cur === client.id ? null : cur));
                          }, 2200);
                        } catch {
                          setAssignErrors((prev) => ({
                            ...prev,
                            [client.id]: 'Could not sync plan — tap to retry.',
                          }));
                        } finally {
                          setAssigningClientId(null);
                        }
                      }}
                      className={`min-h-11 px-4 py-1.5 rounded-full font-label text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors disabled:opacity-60 ${
                        isJustSynced
                          ? 'bg-brand-green/15 text-brand-green border border-brand-green/40'
                          : isAssigned
                          ? 'bg-surface-container-low text-on-surface border border-outline-variant hover:bg-surface-container'
                          : 'bg-primary text-on-primary hover:bg-secondary'
                      }`}
                    >
                      {isBusy ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          <span>Syncing…</span>
                        </>
                      ) : isJustSynced ? (
                        <>
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Synced</span>
                        </>
                      ) : isAssigned ? (
                        'Re-Sync Plan'
                      ) : (
                        'Assign Plan'
                      )}
                    </button>
                  </div>
                  {rowError && (
                    <p role="alert" className="font-body text-xs text-accent-coral px-0.5">{rowError}</p>
                  )}
                </div>
              );
            })
          )}
        </div>
      </PlanShell>
    );
  }

  // SCREEN: PLAN OVERVIEW
  const hasMeals = draft.prescribedMeals.length > 0;

  const workoutOverviewCard = (
    <button
      key="workout-card"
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
            <span className="font-body text-xs text-on-surface-variant tabular-nums">
              {draft.daysPerWeek} training days · {totalWeeklyExercises} exercises · {draft.equipment}
            </span>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
      </div>

      {overviewMuscleSummary && (
        <span className="font-body text-xs text-on-surface-variant truncate">
          Focus: {overviewMuscleSummary}
        </span>
      )}

      <div className="grid grid-cols-7 gap-1 pt-0.5 min-w-0">
        {WEEKDAY_ORDER.map((dayIdx) => {
          const dayObj = draft.weeklySchedule.find((d) => d.dayIndex === dayIdx);
          return (
            <div
              key={dayIdx}
              className={`min-w-0 rounded-xl py-1 px-0.5 text-center overflow-hidden ${
                dayObj?.isRest
                  ? 'bg-surface-container-low text-on-surface-variant'
                  : 'bg-primary text-on-primary'
              }`}
            >
              <div className="font-label text-[10px] leading-tight font-semibold whitespace-nowrap">
                {dayObj?.dayShort ?? ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dayIdx]}
              </div>
              <div className="text-[10px] leading-tight font-medium whitespace-nowrap">
                {dayObj?.isRest ? 'Rest' : `${dayObj?.exercises.length ?? 0} ex`}
              </div>
            </div>
          );
        })}
      </div>
    </button>
  );

  const nutritionOverviewCard = (
    <button
      key="nutrition-card"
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
        <div className="h-full bg-macro-protein" style={{ width: `${macroPct.p}%` }} />
        <div className="h-full bg-macro-carbs" style={{ width: `${macroPct.c}%` }} />
        <div className="h-full bg-macro-fat" style={{ width: `${macroPct.f}%` }} />
      </div>

      <div className="grid grid-cols-3 gap-1.5 sm:gap-2 tabular-nums">
        <div className="min-w-0 rounded-2xl bg-surface-container-low py-2 px-2 sm:px-3 flex flex-col">
          <span className="font-mono text-sm font-semibold text-on-surface">
            {draft.protein}g
          </span>
          <span className="font-label text-[10.5px] sm:text-[11px] text-macro-protein-text font-medium truncate">
            Protein ({macroPct.p}%)
          </span>
        </div>
        <div className="min-w-0 rounded-2xl bg-surface-container-low py-2 px-2 sm:px-3 flex flex-col">
          <span className="font-mono text-sm font-semibold text-on-surface">
            {draft.carbs}g
          </span>
          <span className="font-label text-[10.5px] sm:text-[11px] text-macro-carbs-text font-medium truncate">
            Carbs ({macroPct.c}%)
          </span>
        </div>
        <div className="min-w-0 rounded-2xl bg-surface-container-low py-2 px-2 sm:px-3 flex flex-col">
          <span className="font-mono text-sm font-semibold text-on-surface">
            {draft.fat}g
          </span>
          <span className="font-label text-[10.5px] sm:text-[11px] text-macro-fat-text font-medium truncate">
            Fat ({macroPct.f}%)
          </span>
        </div>
      </div>
    </button>
  );

  const prescribedMealsOverviewCard = (
    <button
      key="meals-card"
      type="button"
      onClick={() => (hasMeals ? setScreen('meals') : openMealForm(undefined, 'lunch'))}
      className="w-full rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 text-left flex flex-col gap-3 hover:bg-surface-container-low/50 active:scale-[0.995] transition-all"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-water-tint border border-brand-sky/45 flex items-center justify-center text-brand-blue shrink-0">
            <Droplets className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="flex flex-col">
            <span className="font-title text-[16px] font-semibold text-on-surface">
              {hasMeals ? 'Assigned Meal Picks' : 'Add Meal Picks (Optional)'}
            </span>
            <span className="font-body text-xs text-on-surface-variant tabular-nums">
              {hasMeals
                ? `${draft.prescribedMeals.length} suggested meals · ~${prescribedTotalKcal.toLocaleString()} kcal/day avg`
                : 'Suggest multiple meals per time slot so clients can choose'}
            </span>
          </div>
        </div>
        <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
      </div>

      {hasMeals && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-1 border-t border-outline-variant/60">
          {SLOT_OPTIONS.map(({ slot, label }) => {
            const count = draft.prescribedMeals.filter((m) => m.slot === slot).length;
            return (
              <div
                key={slot}
                className="rounded-xl bg-surface-container-low px-2.5 py-1.5 flex items-center justify-between gap-1 text-xs"
              >
                <span className="font-medium text-on-surface truncate">{label}</span>
                <span className="font-mono text-[11px] font-semibold text-brand-blue-dark tabular-nums shrink-0">
                  {count} {count === 1 ? 'meal' : 'meals'}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </button>
  );

  const clientsOverviewCard = (
    <button
      key="clients-card"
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
  );

  return (
    <PlanShell
      title={draft.name}
      subtitle={
        planKind === 'meal'
          ? `${draft.category} · ${draft.kcal.toLocaleString()} kcal`
          : `${draft.category} · ${draft.split}`
      }
      onBack={onBack}
      rightSlot={
        planKind === 'combined' ? (
          <button
            type="button"
            onClick={() => setScreen('clients')}
            className="min-h-11 px-4 py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all whitespace-nowrap shrink-0"
          >
            Assign ({draft.assignedClientIds.length})
          </button>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-3.5">
        {planKind !== 'workout' && nutritionOverviewCard}
        {planKind !== 'workout' && prescribedMealsOverviewCard}
        {planKind !== 'meal' && workoutOverviewCard}
        {planKind === 'combined' && clientsOverviewCard}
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
    <div className="min-h-[100dvh] overflow-x-clip bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col">
      <div className="w-full max-w-md lg:max-w-5xl mx-auto flex-1 flex flex-col">
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 border-b border-outline-variant/70 flex items-center justify-between gap-2 flex-wrap gap-y-2">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-[140px] flex-1">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant/80 text-on-surface shadow-[0_1px_3px_rgba(20,22,25,0.04)] hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex flex-col min-w-0">
              <h1 className="font-headline text-lg sm:text-xl font-bold text-on-surface truncate leading-tight">
                {title}
              </h1>
              <p className="font-body text-xs text-on-surface-variant truncate">{subtitle}</p>
            </div>
          </div>

          {rightSlot}
        </header>

        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.75rem,env(safe-area-inset-bottom))] flex flex-col gap-4">{children}</main>
      </div>
    </div>
  );
}
