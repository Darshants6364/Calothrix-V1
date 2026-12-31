import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Plus, UtensilsCrossed, X } from 'lucide-react';
import { CarbsIcon, FatIcon, FibreIcon, ProteinIcon } from '../components/Icons';
import { TrackerHeader } from '../components/TrackerHeader';
import { WeekStreakStrip } from '../components/WeekStreakStrip';
import {
  FoodDetailView,
  type FoodDetailItem,
} from '../components/food-library/FoodDetailView';
import { CoachPublicProfileView } from '../components/nutrition/CoachPublicProfileView';
import {
  PUBLIC_CATALOG_EVENT,
  getPublicCoachProfile,
  listPublicCoachRecipes,
  mapCategoryToMealLabel,
} from '../services/publicCatalogService';
import {
  addDays,
  formatDatedSectionTitle,
  formatRelativeDateLabel,
  getSundayOfWeek,
  parseISODate,
  toISODate,
  useAndroidBackHandler,
  useCalothrix,
} from '../context/CalothrixContext';
import type { MealSlot, NutritionTab, TimeframeRange } from '../types/calothrix';
import type { CoachRecipeCategory, PublicCoachProfile, PublicCoachRecipe } from '../types/coach';
import {
  COACH_RECIPE_CATEGORIES,
  normalizeCoachRecipeCategory,
  recipeCategoryToSlot,
} from '../utils/recipeMedia';

const MACRO_TABS: Array<{ id: NutritionTab; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'protein', label: 'Protein' },
  { id: 'carbs', label: 'Carbs' },
  { id: 'fat', label: 'Fat' },
  { id: 'fibre', label: 'Fibre' },
];

const RANGE_OPTIONS: Array<{ id: TimeframeRange; label: string }> = [
  { id: 'day', label: 'Day' },
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
];

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const EMPTY_NUTRITION_TOTALS = { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 };

function averageMealsForRange(
  mealsByDate: Record<string, Array<{ kcal: number; protein: number; carbs: number; fat: number; fibre: number }>>,
  startISO: string,
  endISO: string
) {
  let countedDays = 0;
  const sum = { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 };

  for (const [dateISO, meals] of Object.entries(mealsByDate)) {
    if (dateISO < startISO || dateISO > endISO) continue;
    if (!meals || meals.length === 0) continue;
    countedDays += 1;
    for (const m of meals) {
      sum.kcal += m.kcal;
      sum.protein += m.protein;
      sum.carbs += m.carbs;
      sum.fat += m.fat;
      sum.fibre += m.fibre;
    }
  }

  if (countedDays === 0) return { ...EMPTY_NUTRITION_TOTALS };
  return {
    kcal: Math.round(sum.kcal / countedDays),
    protein: Math.round(sum.protein / countedDays),
    carbs: Math.round(sum.carbs / countedDays),
    fat: Math.round(sum.fat / countedDays),
    fibre: Math.round(sum.fibre / countedDays),
  };
}

export function NutritionPage() {
  const {
    todayDate,
    todayISO,
    days,
    selectedDateISO,
    setSelectedDateISO,
    goals,
    mealsByDate,
    currentDayMeals,
    nutritionTotals,
    nutritionTab,
    setNutritionTab,
    timeframe,
    setTimeframe,
    nutritionReturnPage,
    navigateTo,
    openMealLogger,
    logMeal,
    trainerConnected,
    showToast,
  } = useCalothrix();

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calMode, setCalMode] = useState<'days' | 'months' | 'years'>('days');
  const [calYear, setCalYear] = useState(() => todayDate.getFullYear());
  const [calMonth, setCalMonth] = useState(() => todayDate.getMonth());
  const [draftDateISO, setDraftDateISO] = useState(selectedDateISO);
  const [selectedWeekIdx, setSelectedWeekIdx] = useState(3); // 0=Wk 1 .. 3=This wk
  const [selectedMonthIdx, setSelectedMonthIdx] = useState(5); // 0..5=current month
  const [publicRecipes, setPublicRecipes] = useState<PublicCoachRecipe[]>([]);
  const [publicRecipeFilter, setPublicRecipeFilter] = useState<'all' | CoachRecipeCategory>('all');
  const [failedRecipeImgIds, setFailedRecipeImgIds] = useState<Record<string, boolean>>({});
  const [selectedPublicRecipe, setSelectedPublicRecipe] = useState<PublicCoachRecipe | null>(null);
  const [viewingCoachState, setViewingCoachState] = useState<{
    profile: PublicCoachProfile;
    recipes: PublicCoachRecipe[];
    sourceRecipe: PublicCoachRecipe | null;
  } | null>(null);

  useAndroidBackHandler(
    calendarOpen,
    () => {
      setCalendarOpen(false);
      return true;
    },
    0
  );
  useAndroidBackHandler(
    Boolean(selectedPublicRecipe) && !viewingCoachState,
    () => {
      setSelectedPublicRecipe(null);
      return true;
    },
    -10
  );

  useEffect(() => {
    let active = true;
    const load = async () => {
      const list = await listPublicCoachRecipes();
      if (active) setPublicRecipes(list);
    };
    void load();
    const onCatalogChange = () => void load();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    const onOnline = () => void load();
    window.addEventListener(PUBLIC_CATALOG_EVENT, onCatalogChange);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      active = false;
      window.removeEventListener(PUBLIC_CATALOG_EVENT, onCatalogChange);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  const toPublicFoodDetailItem = (recipe: PublicCoachRecipe): FoodDetailItem => ({
    id: `pub-cr-${recipe.id}`,
    name: recipe.name,
    serving: recipe.serving,
    kcal: recipe.kcal,
    protein: recipe.protein,
    carbs: recipe.carbs,
    fat: recipe.fat,
    fibre: recipe.fibre,
    verified: true,
    brand: recipe.coachName,
    imageUrl: recipe.imageUrl,
    ingredientsSummary: recipe.ingredientsSummary,
    prepSteps: recipe.prepSteps,
    youtubeUrl: recipe.youtubeUrl,
    coachId: recipe.coachId,
    coachName: recipe.coachName,
    coachInitials: recipe.coachInitials,
    coachAvatarUrl: recipe.coachAvatarUrl,
  });

  const handleOpenCoachFromRecipe = async (recipe: PublicCoachRecipe) => {
    const coachRecipes = publicRecipes.filter((r) => r.coachId === recipe.coachId);
    const profile = await getPublicCoachProfile(recipe.coachId, {
      name: recipe.coachName,
      initials: recipe.coachInitials,
      avatarUrl: recipe.coachAvatarUrl,
    });
    setViewingCoachState({
      profile,
      recipes: coachRecipes,
      sourceRecipe: recipe,
    });
  };

  useEffect(() => {
    if (!calendarOpen && (!selectedPublicRecipe || Boolean(viewingCoachState))) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (calendarOpen) {
        setCalendarOpen(false);
      } else if (selectedPublicRecipe && !viewingCoachState) {
        setSelectedPublicRecipe(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [calendarOpen, selectedPublicRecipe, viewingCoachState]);

  // Weekly & monthly daily averages computed strictly from logged meals
  const weeklyAvgTotals = useMemo(() => {
    let countedDays = 0;

    const sum = days.reduce(
      (acc, d) => {
        const meals = mealsByDate[d.dateISO];
        if (meals && meals.length > 0) {
          countedDays += 1;
          for (const m of meals) {
            acc.kcal += m.kcal;
            acc.protein += m.protein;
            acc.carbs += m.carbs;
            acc.fat += m.fat;
            acc.fibre += m.fibre;
          }
        }
        return acc;
      },
      { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }
    );

    if (countedDays === 0) return { ...EMPTY_NUTRITION_TOTALS };
    return {
      kcal: Math.round(sum.kcal / countedDays),
      protein: Math.round(sum.protein / countedDays),
      carbs: Math.round(sum.carbs / countedDays),
      fat: Math.round(sum.fat / countedDays),
      fibre: Math.round(sum.fibre / countedDays),
    };
  }, [days, mealsByDate]);

  const monthlyAvgTotals = useMemo(() => {
    const start = new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
    const end = new Date(todayDate.getFullYear(), todayDate.getMonth() + 1, 0);
    return averageMealsForRange(mealsByDate, toISODate(start), toISODate(end));
  }, [mealsByDate, todayDate]);

  const weekSlots = useMemo(() => {
    const thisSunday = getSundayOfWeek(todayDate);
    const buildSlot = (id: string, short: string, weekDeltaDays: number) => {
      const start = addDays(thisSunday, weekDeltaDays);
      const end = addDays(start, 6);
      return {
        id,
        short,
        sub: `${MONTHS_SHORT[start.getMonth()]} ${start.getDate()}`,
        totals:
          weekDeltaDays === 0
            ? weeklyAvgTotals
            : averageMealsForRange(mealsByDate, toISODate(start), toISODate(end)),
      };
    };
    return [
      buildSlot('w1', 'Wk 1', -21),
      buildSlot('w2', 'Wk 2', -14),
      buildSlot('w3', 'Wk 3', -7),
      buildSlot('w4', 'This wk', 0),
    ];
  }, [mealsByDate, todayDate, weeklyAvgTotals]);

  const monthSlots = useMemo(() => {
    return [-5, -4, -3, -2, -1, 0].map((offset) => {
      const start = new Date(todayDate.getFullYear(), todayDate.getMonth() + offset, 1);
      const end = new Date(todayDate.getFullYear(), todayDate.getMonth() + offset + 1, 0);
      const short = MONTHS_SHORT[start.getMonth()];
      const sub = `${start.getFullYear()}`;
      return {
        id: `${short.toLowerCase()}-${sub}`,
        short,
        sub,
        totals:
          offset === 0
            ? monthlyAvgTotals
            : averageMealsForRange(mealsByDate, toISODate(start), toISODate(end)),
      };
    });
  }, [mealsByDate, todayDate, monthlyAvgTotals]);

  const activeWeekSlot = weekSlots[selectedWeekIdx] ?? weekSlots[3];
  const activeMonthSlot = monthSlots[selectedMonthIdx] ?? monthSlots[5];

  const displayTotals =
    timeframe === 'day'
      ? nutritionTotals
      : timeframe === 'week'
      ? activeWeekSlot.totals
      : activeMonthSlot.totals;

  const displayGoals = goals;

  // Concentric C-rings geometry (~284 deg arc = 78.88% of circumference)
  const outerArcMax = 267.66;
  const outerCirc = 339.29;
  const midArcMax = 218.1;
  const midCirc = 276.46;
  const innerArcMax = 168.53;
  const innerCirc = 213.63;

  const carbsArc = (outerArcMax * Math.min(1, displayTotals.carbs / Math.max(1, displayGoals.carbs))).toFixed(2);
  const proteinArc = (midArcMax * Math.min(1, displayTotals.protein / Math.max(1, displayGoals.protein))).toFixed(2);
  const fatArc = (innerArcMax * Math.min(1, displayTotals.fat / Math.max(1, displayGoals.fat))).toFixed(2);

  // Calorie balance percentages
  const macroKcalSum = Math.max(
    1,
    displayTotals.protein * 4 + displayTotals.carbs * 4 + displayTotals.fat * 9
  );
  const todayPShare = Math.round(((displayTotals.protein * 4) / macroKcalSum) * 100);
  const todayCShare = Math.round(((displayTotals.carbs * 4) / macroKcalSum) * 100);
  const todayFShare = Math.max(0, 100 - todayPShare - todayCShare);

  const goalKcalSum = Math.max(1, goals.protein * 4 + goals.carbs * 4 + goals.fat * 9);
  const goalPShare = Math.round(((goals.protein * 4) / goalKcalSum) * 100);
  const goalCShare = Math.round(((goals.carbs * 4) / goalKcalSum) * 100);
  const goalFShare = Math.max(0, 100 - goalPShare - goalCShare);

  const proteinLeft = Math.max(0, displayGoals.protein - displayTotals.protein);
  const carbsLeft = Math.max(0, displayGoals.carbs - displayTotals.carbs);
  const fatLeft = Math.max(0, displayGoals.fat - displayTotals.fat);
  const fibreLeft = Math.max(0, displayGoals.fibre - displayTotals.fibre);

  const singleMacroConfig = useMemo(() => {
    if (nutritionTab === 'all') return null;

    const metaMap = {
      protein: {
        title: 'Protein',
        current: displayTotals.protein,
        goal: displayGoals.protein,
        left: proteinLeft,
        calPct: todayPShare,
        barClass: 'bg-macro-protein',
        iconBgClass: 'bg-macro-protein/15',
        sourcesTitle: 'Top protein sources',
        icon: ProteinIcon,
      },
      carbs: {
        title: 'Carbs',
        current: displayTotals.carbs,
        goal: displayGoals.carbs,
        left: carbsLeft,
        calPct: todayCShare,
        barClass: 'bg-macro-carbs',
        iconBgClass: 'bg-macro-carbs/20',
        sourcesTitle: 'Top carb sources',
        icon: CarbsIcon,
      },
      fat: {
        title: 'Fat',
        current: displayTotals.fat,
        goal: displayGoals.fat,
        left: fatLeft,
        calPct: todayFShare,
        barClass: 'bg-macro-fat',
        iconBgClass: 'bg-macro-fat/15',
        sourcesTitle: 'Top fat sources',
        icon: FatIcon,
      },
      fibre: {
        title: 'Fibre',
        current: displayTotals.fibre,
        goal: displayGoals.fibre,
        left: fibreLeft,
        calPct: Math.min(18, Math.round((displayTotals.fibre * 2 * 100) / Math.max(1, displayTotals.kcal))),
        barClass: 'bg-brand-green',
        iconBgClass: 'bg-brand-green/15',
        sourcesTitle: 'Top fibre sources',
        icon: FibreIcon,
      },
    } as const;

    const cfg = metaMap[nutritionTab];
    const selectedIdx = Math.max(
      0,
      days.findIndex((d) => d.dateISO === selectedDateISO)
    );
    const livePct = Math.min(100, Math.round((cfg.current / Math.max(1, cfg.goal)) * 100));
    const weekHeights = days.map((d) => {
      const dayMeals = mealsByDate[d.dateISO] ?? [];
      const daySum = dayMeals.reduce((acc, m) => acc + (m[nutritionTab] ?? 0), 0);
      if (daySum <= 0) return 0;
      return Math.min(100, Math.round((daySum / Math.max(1, cfg.goal)) * 100));
    });

    const sortedMeals = [...currentDayMeals]
      .filter((m) => m[nutritionTab] > 0)
      .sort((a, b) => b[nutritionTab] - a[nutritionTab]);

    return {
      ...cfg,
      pct: livePct,
      weekHeights,
      selectedIdx,
      sources: sortedMeals,
    };
  }, [
    nutritionTab,
    displayTotals,
    displayGoals,
    proteinLeft,
    carbsLeft,
    fatLeft,
    fibreLeft,
    todayPShare,
    todayCShare,
    todayFShare,
    days,
    mealsByDate,
    selectedDateISO,
    currentDayMeals,
  ]);

  const sectionHeading =
    nutritionTab === 'all'
      ? timeframe === 'day'
        ? formatDatedSectionTitle(selectedDateISO, 'macros', todayDate)
        : timeframe === 'week'
        ? 'Weekly avg'
        : 'Monthly avg'
      : timeframe === 'day'
      ? formatDatedSectionTitle(selectedDateISO, singleMacroConfig?.title ?? 'Macros', todayDate)
      : timeframe === 'week'
      ? `${singleMacroConfig?.title ?? 'Macros'} · Weekly avg`
      : `${singleMacroConfig?.title ?? 'Macros'} · Monthly avg`;

  // Calendar grid computation
  const daysInCalMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const firstDayOffset = new Date(calYear, calMonth, 1).getDay();
  const yearGridStart = Math.floor(calYear / 12) * 12;

  const handleOpenCalendar = () => {
    const sel = parseISODate(selectedDateISO);
    setDraftDateISO(selectedDateISO);
    setCalMonth(sel.getMonth());
    setCalYear(sel.getFullYear());
    setCalMode('days');
    setCalendarOpen(true);
  };

  const handleApplyCalendar = () => {
    setSelectedDateISO(draftDateISO);
    const dObj = parseISODate(draftDateISO);
    if (!days.some((d) => d.dateISO === draftDateISO)) {
      showToast(`Showing ${dObj.getDate()} ${MONTHS_SHORT[dObj.getMonth()]} ${dObj.getFullYear()}`);
    }
    setCalendarOpen(false);
  };

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
      <TrackerHeader
        title="Nutrition"
        currentPage="nutrition"
        onBack={() => navigateTo(nutritionReturnPage)}
        backLabel={nutritionReturnPage === 'progress' ? 'Back to Progress' : 'Back to Today'}
        rightSlot={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openMealLogger({ title: 'Add food', slot: 'breakfast', mode: 'log-food' })}
              aria-label="Add food"
              className="w-11 h-11 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary active:scale-95 transition-all duration-100"
            >
              <Plus className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleOpenCalendar}
              aria-label="Pick a day"
              className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100"
            >
              <Calendar className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          </div>
        }
      />

      <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:pb-10 flex flex-col gap-4 max-w-md lg:max-w-4xl w-full mx-auto">
        {/* Timeframe-Aware Top Strip (Days / Weeks / Months) */}
        {timeframe === 'day' && (
          <section
            aria-label="Day selector"
            className="flex pt-1 lg:bg-surface lg:px-5 lg:py-3 lg:rounded-2xl lg:border lg:border-outline-variant"
          >
            <WeekStreakStrip />
          </section>
        )}

        {timeframe === 'week' && (
          <section
            aria-label="Week selector"
            className="grid grid-cols-4 gap-2 pt-1 lg:bg-surface lg:px-5 lg:py-3 lg:rounded-2xl lg:border lg:border-outline-variant"
          >
            {weekSlots.map((wk, idx) => {
              const isSelected = idx === selectedWeekIdx;
              return (
                <button
                  key={wk.id}
                  type="button"
                  onClick={() => setSelectedWeekIdx(idx)}
                  aria-pressed={isSelected}
                  className="flex flex-col items-center gap-1 active:scale-95 transition-transform duration-100"
                >
                  <span
                    className={`font-label text-[11px] ${
                      isSelected ? 'text-on-surface font-semibold' : 'text-on-surface-variant font-medium'
                    }`}
                  >
                    {wk.sub}
                  </span>
                  <span
                    className={`w-full min-h-[44px] px-2 rounded-full flex items-center justify-center font-label text-xs font-semibold whitespace-nowrap transition-colors ${
                      isSelected
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface hover:border-outline'
                    }`}
                  >
                    {wk.short}
                  </span>
                </button>
              );
            })}
          </section>
        )}

        {timeframe === 'month' && (
          <section
            aria-label="Month selector"
            className="grid grid-cols-6 gap-1.5 pt-1 lg:bg-surface lg:px-5 lg:py-3 lg:rounded-2xl lg:border lg:border-outline-variant"
          >
            {monthSlots.map((mo, idx) => {
              const isSelected = idx === selectedMonthIdx;
              return (
                <button
                  key={mo.id}
                  type="button"
                  onClick={() => setSelectedMonthIdx(idx)}
                  aria-pressed={isSelected}
                  className="flex flex-col items-center gap-1 active:scale-95 transition-transform duration-100"
                >
                  <span
                    className={`font-label text-[10px] ${
                      isSelected ? 'text-on-surface font-semibold' : 'text-on-surface-variant font-medium'
                    }`}
                  >
                    {mo.sub}
                  </span>
                  <span
                    className={`w-full min-h-[44px] rounded-full flex items-center justify-center font-label text-xs font-semibold transition-colors ${
                      isSelected
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface hover:border-outline'
                    }`}
                  >
                    {mo.short}
                  </span>
                </button>
              );
            })}
          </section>
        )}

        {/* Macro Category Pills */}
        <nav aria-label="Nutrient filter" className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
          {MACRO_TABS.map((tab) => {
            const isActive = nutritionTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setNutritionTab(tab.id)}
                className={`px-4 min-h-[44px] py-2 rounded-full font-label text-xs font-semibold shrink-0 inline-flex items-center active:scale-95 transition-all duration-100 ${
                  isActive
                    ? 'bg-primary text-on-primary'
                    : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Section Heading + Day / Week / Month Switcher */}
        <div className="flex items-center justify-between gap-2 flex-nowrap">
          <h2 className="font-title text-base sm:text-lg font-semibold text-on-surface truncate min-w-0">
            {sectionHeading}
          </h2>
          <div role="group" aria-label="Timeframe" className="flex items-center gap-1 shrink-0 whitespace-nowrap">
            {RANGE_OPTIONS.map((opt) => {
              const isActive = timeframe === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTimeframe(opt.id)}
                  className={`px-2.5 sm:px-3 min-h-[44px] py-1.5 rounded-full font-label text-xs font-semibold whitespace-nowrap inline-flex items-center active:scale-95 transition-all duration-100 ${
                    isActive
                      ? 'bg-primary text-on-primary'
                      : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* ALL TAB PANEL */}
        {nutritionTab === 'all' ? (
          <section className="flex flex-col gap-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Concentric Macro Rings Card */}
              <article className="rounded-3xl bg-surface p-4 border border-outline-variant grid grid-cols-[auto_1fr] items-center gap-3 min-[380px]:gap-4">
                <div className="relative w-28 h-28 min-[360px]:w-32 min-[360px]:h-32 min-[390px]:w-36 min-[390px]:h-36 flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 120 120" className="w-28 h-28 min-[360px]:w-32 min-[360px]:h-32 min-[390px]:w-36 min-[390px]:h-36" style={{ transform: 'rotate(38deg)' }} aria-hidden="true">
                    {/* Outer C-Ring: Carbs */}
                    <circle
                      cx="60"
                      cy="60"
                      r="54"
                      fill="none"
                      stroke="#EDEEF2"
                      strokeWidth="6.5"
                      strokeLinecap="round"
                      strokeDasharray={`${outerArcMax} ${outerCirc}`}
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r="54"
                      fill="none"
                      stroke="#C6F24E"
                      strokeWidth="6.5"
                      strokeLinecap="round"
                      strokeDasharray={`${carbsArc} ${outerCirc}`}
                      className="transition-all duration-300"
                    />
                    {/* Middle C-Ring: Protein */}
                    <circle
                      cx="60"
                      cy="60"
                      r="44"
                      fill="none"
                      stroke="#EDEEF2"
                      strokeWidth="6.5"
                      strokeLinecap="round"
                      strokeDasharray={`${midArcMax} ${midCirc}`}
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r="44"
                      fill="none"
                      stroke="#FF7A66"
                      strokeWidth="6.5"
                      strokeLinecap="round"
                      strokeDasharray={`${proteinArc} ${midCirc}`}
                      className="transition-all duration-300"
                    />
                    {/* Inner C-Ring: Fat */}
                    <circle
                      cx="60"
                      cy="60"
                      r="34"
                      fill="none"
                      stroke="#EDEEF2"
                      strokeWidth="6.5"
                      strokeLinecap="round"
                      strokeDasharray={`${innerArcMax} ${innerCirc}`}
                    />
                    <circle
                      cx="60"
                      cy="60"
                      r="34"
                      fill="none"
                      stroke="#5BC0FF"
                      strokeWidth="6.5"
                      strokeLinecap="round"
                      strokeDasharray={`${fatArc} ${innerCirc}`}
                      className="transition-all duration-300"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
                    <span className="font-headline text-xl font-bold text-on-surface tabular-nums leading-none">
                      {displayTotals.kcal.toLocaleString()}
                    </span>
                    <span className="font-label text-[11px] text-on-surface-variant tabular-nums mt-1 leading-tight">
                      {displayGoals.kcal.toLocaleString()} kcal
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => setNutritionTab('carbs')}
                    className="min-h-[44px] flex items-center justify-between gap-2 text-left hover:opacity-80"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full bg-macro-carbs shrink-0" />
                      <span className="font-body text-xs sm:text-sm text-on-surface truncate">Carbs</span>
                    </div>
                    <span className="font-label text-xs font-semibold text-on-surface tabular-nums whitespace-nowrap shrink-0">
                      {displayTotals.carbs}{' '}
                      <span className="text-on-surface-variant font-normal">/ {displayGoals.carbs}g</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNutritionTab('protein')}
                    className="min-h-[44px] flex items-center justify-between gap-2 text-left hover:opacity-80"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full bg-macro-protein shrink-0" />
                      <span className="font-body text-xs sm:text-sm text-on-surface truncate">Protein</span>
                    </div>
                    <span className="font-label text-xs font-semibold text-on-surface tabular-nums whitespace-nowrap shrink-0">
                      {displayTotals.protein}{' '}
                      <span className="text-on-surface-variant font-normal">/ {displayGoals.protein}g</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNutritionTab('fat')}
                    className="min-h-[44px] flex items-center justify-between gap-2 text-left hover:opacity-80"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full bg-macro-fat shrink-0" />
                      <span className="font-body text-xs sm:text-sm text-on-surface truncate">Fat</span>
                    </div>
                    <span className="font-label text-xs font-semibold text-on-surface tabular-nums whitespace-nowrap shrink-0">
                      {displayTotals.fat}{' '}
                      <span className="text-on-surface-variant font-normal">/ {displayGoals.fat}g</span>
                    </span>
                  </button>
                </div>
              </article>

              {/* Calorie Balance Card */}
              <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col justify-between gap-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-title text-[15px] font-semibold text-on-surface">Calorie balance</h3>
                  <span className="font-label text-[11px] text-on-surface-variant">% of kcal</span>
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-[11px] text-on-surface-variant">
                      {timeframe === 'day'
                        ? formatRelativeDateLabel(selectedDateISO, todayDate)
                        : timeframe === 'week'
                        ? 'Weekly avg'
                        : 'Monthly avg'}
                    </span>
                    <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                      {todayPShare}% P · {todayCShare}% C · {todayFShare}% F
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-surface-container-low overflow-hidden flex gap-0.5">
                    <div className="h-full bg-macro-protein rounded-l-full transition-all duration-300" style={{ width: `${todayPShare}%` }} />
                    <div className="h-full bg-macro-carbs transition-all duration-300" style={{ width: `${todayCShare}%` }} />
                    <div className="h-full bg-macro-fat rounded-r-full transition-all duration-300" style={{ width: `${todayFShare}%` }} />
                  </div>
                </div>

                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-[11px] text-on-surface-variant">Your goal</span>
                    <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                      {goalPShare}% P · {goalCShare}% C · {goalFShare}% F
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-surface-container-low overflow-hidden flex gap-0.5">
                    <div className="h-full bg-macro-protein rounded-l-full" style={{ width: `${goalPShare}%` }} />
                    <div className="h-full bg-macro-carbs" style={{ width: `${goalCShare}%` }} />
                    <div className="h-full bg-macro-fat rounded-r-full" style={{ width: `${goalFShare}%` }} />
                  </div>
                </div>

                <p className="font-label text-sm font-semibold text-on-surface text-balance">
                  {displayTotals.kcal === 0
                    ? 'No meals logged for this day yet. Tap + to log your first meal.'
                    : proteinLeft > 0 || carbsLeft > 0
                    ? `Balanced so far. ${carbsLeft}g of carbs and ${proteinLeft}g of protein to go.`
                    : 'Daily macro targets reached!'}
                </p>
              </article>
            </div>

            {/* Total / Goal / Left Breakdown Table */}
            <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-2">
              <div className="grid grid-cols-[1fr_48px_48px_48px] sm:grid-cols-[1fr_64px_64px_64px] items-center gap-2 pb-1">
                <span />
                <span className="font-label text-[11px] font-medium text-on-surface-variant text-right">
                  {timeframe === 'day' ? 'Total' : 'Avg'}
                </span>
                <span className="font-label text-[11px] font-medium text-on-surface-variant text-right">Goal</span>
                <span className="font-label text-[11px] font-medium text-on-surface-variant text-right">Left</span>
              </div>

              {[
                { key: 'protein' as NutritionTab, label: 'Protein', dot: 'bg-macro-protein', total: displayTotals.protein, goal: displayGoals.protein, left: proteinLeft },
                { key: 'carbs' as NutritionTab, label: 'Carbs', dot: 'bg-macro-carbs', total: displayTotals.carbs, goal: displayGoals.carbs, left: carbsLeft },
                { key: 'fat' as NutritionTab, label: 'Fat', dot: 'bg-macro-fat', total: displayTotals.fat, goal: displayGoals.fat, left: fatLeft },
              ].map((row) => (
                <button
                  key={row.key}
                  type="button"
                  onClick={() => setNutritionTab(row.key)}
                  className="min-h-[44px] grid grid-cols-[1fr_48px_48px_48px] sm:grid-cols-[1fr_64px_64px_64px] items-center gap-2 py-2 rounded-xl hover:bg-surface-container-low px-1 transition-colors text-left"
                >
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${row.dot} shrink-0`} />
                    <span className="font-title text-[15px] font-semibold text-on-surface">{row.label}</span>
                  </div>
                  <span className="font-label text-sm font-semibold text-on-surface text-right tabular-nums">{row.total}</span>
                  <span className="font-label text-sm font-semibold text-on-surface-variant text-right tabular-nums">{row.goal}</span>
                  <span className="font-label text-sm font-semibold text-on-surface text-right tabular-nums">{row.left}</span>
                </button>
              ))}

              <button
                type="button"
                onClick={() => setNutritionTab('fibre')}
                className="min-h-[44px] border-t border-dashed border-outline-variant pt-2.5 mt-1 grid grid-cols-[1fr_48px_48px_48px] sm:grid-cols-[1fr_64px_64px_64px] items-center gap-2 rounded-xl hover:bg-surface-container-low px-1 py-2 transition-colors text-left"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-brand-green shrink-0" />
                  <span className="font-title text-[15px] font-semibold text-on-surface">Fibre</span>
                  <span className="font-label text-[11px] font-medium text-on-surface-variant bg-surface-container-low px-2 py-0.5 rounded-md">
                    Extra
                  </span>
                </div>
                <span className="font-label text-sm font-semibold text-on-surface text-right tabular-nums">{displayTotals.fibre}</span>
                <span className="font-label text-sm font-semibold text-on-surface-variant text-right tabular-nums">{displayGoals.fibre}</span>
                <span className="font-label text-sm font-semibold text-on-surface text-right tabular-nums">{fibreLeft}</span>
              </button>
            </article>
          </section>
        ) : (
          /* SINGLE-MACRO DETAIL PANEL */
          singleMacroConfig && (
            <section className="flex flex-col gap-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Progress Card */}
                <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col justify-between gap-2.5">
                  <span className="font-label text-xs font-semibold text-on-surface-variant">
                    {timeframe === 'day'
                      ? formatRelativeDateLabel(selectedDateISO, todayDate)
                      : timeframe === 'week'
                      ? 'Weekly avg (per day)'
                      : 'Monthly avg (per day)'}
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="font-display text-[32px] font-bold text-on-surface tabular-nums leading-none">
                      {singleMacroConfig.current}g
                    </span>
                    <span className="font-body text-sm text-on-surface-variant tabular-nums">
                      of {singleMacroConfig.goal}g
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-container-low overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${singleMacroConfig.barClass}`}
                      style={{ width: `${singleMacroConfig.pct}%` }}
                    />
                  </div>
                  <span className="font-label text-xs font-semibold text-on-surface-variant tabular-nums">
                    {singleMacroConfig.left}g left · {singleMacroConfig.calPct}% of your calories
                  </span>
                </article>

                {/* Trend Bar Chart Card */}
                <article className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-title text-[15px] font-semibold text-on-surface">
                      {timeframe === 'day'
                        ? 'This week'
                        : timeframe === 'week'
                        ? 'Weekly trend'
                        : 'Monthly trend'}
                    </h3>
                    <span className="font-label text-xs font-semibold text-on-surface-variant tabular-nums">
                      Goal {goals[nutritionTab]}g
                    </span>
                  </div>
                  <div className="relative pt-2">
                    <div className="border-t border-dashed border-outline-variant w-full mb-3" />
                    {timeframe === 'day' && (
                      <div className="grid grid-cols-7 items-end gap-2 h-28 pt-1">
                        {days.map((d, idx) => {
                          const isSelected = idx === singleMacroConfig.selectedIdx;
                          const h = singleMacroConfig.weekHeights[idx] ?? 0;
                          const barPct = h === 0 ? 8 : Math.max(12, h);
                          return (
                            <button
                              key={d.dateISO}
                              type="button"
                              onClick={() => setSelectedDateISO(d.dateISO)}
                              className="flex flex-col items-center justify-end gap-1.5 h-full group"
                            >
                              <div
                                className={`w-full rounded-md transition-all duration-200 ${
                                  h === 0
                                    ? isSelected
                                      ? 'bg-surface-container-high'
                                      : 'bg-surface-container'
                                    : isSelected
                                    ? singleMacroConfig.barClass
                                    : 'bg-surface-container-high group-hover:bg-surface-container-highest'
                                }`}
                                style={{ height: `${barPct}%` }}
                              />
                              <span
                                className={`font-label text-[11px] ${
                                  isSelected ? 'text-on-surface font-semibold' : 'text-on-surface-variant'
                                }`}
                              >
                                {d.weekdayShort}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {timeframe === 'week' && (
                      <div className="grid grid-cols-4 items-end gap-3 h-28 pt-1">
                        {weekSlots.map((wk, idx) => {
                          const isSelected = idx === selectedWeekIdx;
                          const val = wk.totals[nutritionTab];
                          const h = Math.min(100, Math.round((val / Math.max(1, goals[nutritionTab])) * 100));
                          return (
                            <button
                              key={wk.id}
                              type="button"
                              onClick={() => setSelectedWeekIdx(idx)}
                              className="flex flex-col items-center justify-end gap-1.5 h-full group"
                            >
                              <div
                                className={`w-full max-w-[36px] rounded-md transition-all duration-200 ${
                                  isSelected ? singleMacroConfig.barClass : 'bg-surface-container-high group-hover:bg-surface-container-highest'
                                }`}
                                style={{ height: `${Math.max(12, h)}%` }}
                              />
                              <span
                                className={`font-label text-[11px] whitespace-nowrap ${
                                  isSelected ? 'text-on-surface font-semibold' : 'text-on-surface-variant'
                                }`}
                              >
                                {wk.short}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {timeframe === 'month' && (
                      <div className="grid grid-cols-6 items-end gap-2 h-28 pt-1">
                        {monthSlots.map((mo, idx) => {
                          const isSelected = idx === selectedMonthIdx;
                          const val = mo.totals[nutritionTab];
                          const h = Math.min(100, Math.round((val / Math.max(1, goals[nutritionTab])) * 100));
                          return (
                            <button
                              key={mo.id}
                              type="button"
                              onClick={() => setSelectedMonthIdx(idx)}
                              className="flex flex-col items-center justify-end gap-1.5 h-full group"
                            >
                              <div
                                className={`w-full max-w-[28px] rounded-md transition-all duration-200 ${
                                  isSelected ? singleMacroConfig.barClass : 'bg-surface-container-high group-hover:bg-surface-container-highest'
                                }`}
                                style={{ height: `${Math.max(12, h)}%` }}
                              />
                              <span
                                className={`font-label text-[11px] ${
                                  isSelected ? 'text-on-surface font-semibold' : 'text-on-surface-variant'
                                }`}
                              >
                                {mo.short}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </article>
              </div>

              {/* Top Sources List */}
              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-title text-[15px] font-semibold text-on-surface">
                    {singleMacroConfig.sourcesTitle}
                  </h3>
                  <button
                    type="button"
                    onClick={() => openMealLogger({ title: 'Log food', slot: 'dinner', mode: 'log-food' })}
                    className="min-h-[44px] px-2 -mr-2 inline-flex items-center font-label text-xs font-semibold text-on-surface-variant hover:text-on-surface"
                  >
                    + Add meal
                  </button>
                </div>

                {singleMacroConfig.sources.length === 0 ? (
                  <div className="rounded-2xl bg-surface border border-outline-variant p-5 flex items-center justify-between gap-3">
                    <p className="font-body text-sm text-on-surface-variant">
                      No {singleMacroConfig.title.toLowerCase()} sources logged on this day yet.
                    </p>
                    <button
                      type="button"
                      onClick={() => openMealLogger({ title: 'Log food', slot: 'breakfast', mode: 'log-food' })}
                      className="px-4 min-h-[44px] py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold shrink-0"
                    >
                      Log meal
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                    {singleMacroConfig.sources.map((src) => {
                      const MacroIcon = singleMacroConfig.icon;
                      const macroVal = src[nutritionTab];
                      return (
                        <article
                          key={src.id}
                          className="rounded-2xl bg-surface p-3.5 border border-outline-variant flex items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className={`w-11 h-11 rounded-xl ${singleMacroConfig.iconBgClass} flex items-center justify-center shrink-0`}>
                              <MacroIcon className="w-[22px] h-[22px]" />
                            </div>
                            <div className="flex flex-col min-w-0">
                              <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                                {src.itemsSummary}
                              </span>
                              <span className="font-body text-xs text-on-surface-variant truncate tabular-nums">
                                {src.title} · {macroVal}g
                              </span>
                            </div>
                          </div>
                          <span className="font-label text-sm font-semibold text-on-surface tabular-nums shrink-0">
                            {macroVal} g
                          </span>
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )
        )}

        {/* Discover Coaches & Public Recipes (visible for unconnected/normal users) */}
        {!trainerConnected && (
          <section
            aria-label="Trainer recipes"
            className="rounded-3xl bg-surface p-4 border border-outline-variant flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-title text-[15px] font-semibold text-on-surface truncate">
                  Trainer recipes
                </h2>
                <p className="font-label text-xs text-on-surface-variant">
                  {publicRecipes.length > 0
                    ? 'Tap a recipe to view the coach profile'
                    : 'Public recipes from Calothrix coaches appear here'}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  openMealLogger({ title: 'Add food', slot: 'breakfast', mode: 'log-food' })
                }
                className="min-h-[44px] px-3.5 rounded-full border border-outline-variant bg-surface font-label text-xs font-semibold text-on-surface hover:bg-surface-container-low shrink-0"
              >
                Explore
              </button>
            </div>

            {publicRecipes.length > 0 && (
              <>
                <div
                  className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
                  role="tablist"
                  aria-label="Trainer recipe categories"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={publicRecipeFilter === 'all'}
                    onClick={() => setPublicRecipeFilter('all')}
                    className={`min-h-[44px] px-3.5 rounded-full font-label text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                      publicRecipeFilter === 'all'
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface border border-outline-variant text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    All ({publicRecipes.length})
                  </button>
                  {COACH_RECIPE_CATEGORIES.map((cat) => {
                    const count = publicRecipes.filter(
                      (r) => normalizeCoachRecipeCategory(r.category, `${r.name} ${r.coachNote}`) === cat.id
                    ).length;
                    const active = publicRecipeFilter === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setPublicRecipeFilter(cat.id)}
                        className={`min-h-[44px] px-3.5 rounded-full font-label text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          active
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface border border-outline-variant text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        {cat.label} ({count})
                      </button>
                    );
                  })}
                </div>
                {(() => {
                  const filteredPublic =
                    publicRecipeFilter === 'all'
                      ? publicRecipes
                      : publicRecipes.filter(
                          (r) =>
                            normalizeCoachRecipeCategory(r.category, `${r.name} ${r.coachNote}`) ===
                            publicRecipeFilter
                        );
                  if (filteredPublic.length === 0) {
                    return (
                      <p className="font-body text-xs text-on-surface-variant py-3 text-center">
                        No {mapCategoryToMealLabel(publicRecipeFilter).toLowerCase()} recipes published yet.
                      </p>
                    );
                  }
                  return (
                    <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
                      {filteredPublic.slice(0, 10).map((recipe) => (
                        <button
                          key={recipe.id}
                          type="button"
                          onClick={() => setSelectedPublicRecipe(recipe)}
                          className="w-44 shrink-0 rounded-2xl border border-outline-variant bg-surface overflow-hidden text-left flex flex-col hover:bg-surface-container-low active:scale-[0.98] transition-all"
                        >
                          <div className="w-full h-24 bg-surface-container-low flex items-center justify-center overflow-hidden">
                            {recipe.imageUrl && !failedRecipeImgIds[recipe.id] ? (
                              <img
                                src={recipe.imageUrl}
                                alt={recipe.name}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setFailedRecipeImgIds((prev) => ({ ...prev, [recipe.id]: true }))
                                }
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <UtensilsCrossed
                                className="w-6 h-6 text-on-surface-variant/60"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <div className="p-2.5 flex flex-col gap-1 min-w-0 flex-1">
                            <span className="font-title text-[13px] font-semibold text-on-surface truncate">
                              {recipe.name}
                            </span>
                            <span className="font-label text-[11px] text-on-surface-variant tabular-nums truncate">
                              {mapCategoryToMealLabel(recipe.category)} · {recipe.kcal} kcal
                            </span>
                            <div className="flex items-center gap-1.5 pt-1 mt-auto min-w-0">
                              <span className="w-5 h-5 rounded-full bg-brand-lime text-primary font-label text-[10px] font-bold flex items-center justify-center shrink-0">
                                {recipe.coachInitials}
                              </span>
                              <span className="font-label text-[11px] font-medium text-on-surface truncate">
                                {recipe.coachName}
                              </span>
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  );
                })()}
              </>
            )}
          </section>
        )}

        {/* Primary Add Food CTA */}
        <button
          type="button"
          onClick={() => openMealLogger({ title: 'Add food', slot: 'breakfast', mode: 'log-food' })}
          className="w-full py-3.5 px-6 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all duration-100 shadow-sm"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add food</span>
        </button>
      </main>

      {/* Public Recipe Detail Overlay */}
      {selectedPublicRecipe && (
        <div className="fixed inset-0 z-40 bg-surface-page overflow-y-auto">
          <div className="w-full max-w-md lg:max-w-3xl mx-auto min-h-[100dvh] bg-surface">
            <FoodDetailView
              food={toPublicFoodDetailItem(selectedPublicRecipe)}
              initialSlot={recipeCategoryToSlot(
                selectedPublicRecipe.category,
                `${selectedPublicRecipe.name} ${selectedPublicRecipe.coachNote}`
              )}
              onBack={() => setSelectedPublicRecipe(null)}
              onOpenCoachProfile={() => void handleOpenCoachFromRecipe(selectedPublicRecipe)}
              onLogFoods={(targetSlot: MealSlot, items) => {
                let totalKcal = 0;
                const slotTitle =
                  targetSlot === 'breakfast'
                    ? 'Breakfast'
                    : targetSlot === 'lunch'
                    ? 'Lunch'
                    : targetSlot === 'dinner'
                    ? 'Dinner'
                    : 'Snacks';
                items.forEach((it) => {
                  totalKcal += it.kcal;
                  logMeal(
                    {
                      slot: targetSlot,
                      title: slotTitle,
                      itemsSummary: it.name,
                      serving: it.serving,
                      brand: it.brand,
                      imageUrl: it.imageUrl,
                      ingredientsSummary: it.ingredientsSummary,
                      kcal: it.kcal,
                      protein: it.protein,
                      carbs: it.carbs,
                      fat: it.fat,
                      fibre: it.fibre,
                    },
                    { silent: true }
                  );
                });
                showToast(`Logged ${totalKcal} kcal to ${slotTitle}`);
                setSelectedPublicRecipe(null);
              }}
            />
          </div>
        </div>
      )}

      {/* Coach Public Profile Overlay */}
      {viewingCoachState && (
        <CoachPublicProfileView
          profile={viewingCoachState.profile}
          recipes={viewingCoachState.recipes}
          sourceRecipe={viewingCoachState.sourceRecipe}
          onBack={() => setViewingCoachState(null)}
          onSelectRecipe={(recipe) => {
            setViewingCoachState(null);
            setSelectedPublicRecipe(recipe);
          }}
        />
      )}

      {/* Pick a Day Bottom Sheet Modal */}
      {calendarOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pick-day-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4"
          onClick={() => setCalendarOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4 border border-outline-variant shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="pick-day-title" className="font-headline text-xl font-bold text-on-surface">
                Pick a day
              </h2>
              <button
                type="button"
                onClick={() => setCalendarOpen(false)}
                aria-label="Close calendar"
                className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Days / Months / Years */}
            <div className="grid grid-cols-3 gap-2">
              {(['days', 'months', 'years'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCalMode(m)}
                  className={`min-h-[44px] py-2 rounded-full font-label text-xs font-semibold capitalize transition-colors ${
                    calMode === m
                      ? 'bg-primary text-on-primary'
                      : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            {/* Period Navigation Header */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Previous"
                onClick={() => {
                  if (calMode === 'days') {
                    if (calMonth === 0) {
                      setCalMonth(11);
                      setCalYear((y) => y - 1);
                    } else {
                      setCalMonth((m) => m - 1);
                    }
                  } else if (calMode === 'months') {
                    setCalYear((y) => y - 1);
                  } else {
                    setCalYear((y) => y - 12);
                  }
                }}
                className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() =>
                  setCalMode((prev) =>
                    prev === 'days' ? 'months' : prev === 'months' ? 'years' : 'days'
                  )
                }
                className="min-h-[44px] font-title text-[15px] font-semibold text-on-surface text-center px-3 py-1 rounded-full hover:bg-surface-container-low"
              >
                {calMode === 'days'
                  ? `${MONTHS_LONG[calMonth]} ${calYear}`
                  : calMode === 'months'
                  ? `${calYear}`
                  : `${yearGridStart} – ${yearGridStart + 11}`}
              </button>

              {(() => {
                const isNextDisabled =
                  calMode === 'days'
                    ? calYear > todayDate.getFullYear() ||
                      (calYear === todayDate.getFullYear() && calMonth >= todayDate.getMonth())
                    : calMode === 'months'
                    ? calYear >= todayDate.getFullYear()
                    : yearGridStart + 11 >= todayDate.getFullYear();
                return (
                  <button
                    type="button"
                    aria-label="Next"
                    disabled={isNextDisabled}
                    onClick={() => {
                      if (isNextDisabled) return;
                      if (calMode === 'days') {
                        if (calMonth === 11) {
                          setCalMonth(0);
                          setCalYear((y) => y + 1);
                        } else {
                          setCalMonth((m) => m + 1);
                        }
                      } else if (calMode === 'months') {
                        setCalYear((y) => Math.min(todayDate.getFullYear(), y + 1));
                      } else {
                        setCalYear((y) => Math.min(todayDate.getFullYear(), y + 12));
                      }
                    }}
                    className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low disabled:opacity-35 disabled:pointer-events-none"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                );
              })()}
            </div>

            {calMode === 'days' && (
              <div className="flex flex-col gap-1">
                <div className="grid grid-cols-7 gap-1 text-center">
                  {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((wd, idx) => (
                    <span key={idx} className="font-label text-[11px] font-medium text-on-surface-variant py-1">
                      {wd}
                    </span>
                  ))}
                </div>
                <div className="grid grid-cols-7 gap-1 text-center">
                  {Array.from({ length: firstDayOffset }, (_, i) => (
                    <span key={`empty-${i}`} />
                  ))}
                  {Array.from({ length: daysInCalMonth }, (_, i) => i + 1).map((d) => {
                    const cellISO = toISODate(new Date(calYear, calMonth, d));
                    const isFutureCell = cellISO > todayISO;
                    const isSelected = cellISO === draftDateISO;
                    return (
                      <button
                        key={d}
                        type="button"
                        disabled={isFutureCell}
                        onClick={() => {
                          if (!isFutureCell) setDraftDateISO(cellISO);
                        }}
                        className={`w-11 h-11 mx-auto rounded-full font-mono text-xs tabular-nums flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'bg-primary text-on-primary font-semibold'
                            : isFutureCell
                            ? 'text-on-surface-variant/35 cursor-default'
                            : 'text-on-surface hover:bg-surface-container-low'
                        }`}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {calMode === 'months' && (
              <div className="grid grid-cols-3 gap-2">
                {MONTHS_SHORT.map((mName, idx) => {
                  const isFutureMonth =
                    calYear > todayDate.getFullYear() ||
                    (calYear === todayDate.getFullYear() && idx > todayDate.getMonth());
                  return (
                    <button
                      key={mName}
                      type="button"
                      disabled={isFutureMonth}
                      onClick={() => {
                        if (isFutureMonth) return;
                        setCalMonth(idx);
                        setCalMode('days');
                      }}
                      className={`min-h-[44px] py-2.5 rounded-xl font-label text-xs font-semibold transition-colors ${
                        idx === calMonth
                          ? 'bg-primary text-on-primary'
                          : isFutureMonth
                          ? 'border border-outline-variant/50 bg-surface text-on-surface-variant/35 cursor-default'
                          : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                      }`}
                    >
                      {mName}
                    </button>
                  );
                })}
              </div>
            )}

            {calMode === 'years' && (
              <div className="grid grid-cols-3 gap-2">
                {Array.from({ length: 12 }, (_, i) => yearGridStart + i).map((yr) => {
                  const isFutureYear = yr > todayDate.getFullYear();
                  return (
                    <button
                      key={yr}
                      type="button"
                      disabled={isFutureYear}
                      onClick={() => {
                        if (isFutureYear) return;
                        setCalYear(yr);
                        if (yr === todayDate.getFullYear() && calMonth > todayDate.getMonth()) {
                          setCalMonth(todayDate.getMonth());
                        }
                        setCalMode('months');
                      }}
                      className={`min-h-[44px] py-2.5 rounded-xl font-mono text-xs font-semibold tabular-nums transition-colors ${
                        yr === calYear
                          ? 'bg-primary text-on-primary'
                          : isFutureYear
                          ? 'border border-outline-variant/50 bg-surface text-on-surface-variant/35 cursor-default'
                          : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                      }`}
                    >
                      {yr}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant">
              <span className="font-title text-[15px] font-semibold text-on-surface">
                {(() => {
                  const sel = parseISODate(draftDateISO);
                  return `${sel.getDate()} ${MONTHS_SHORT[sel.getMonth()]} ${sel.getFullYear()}`;
                })()}
              </span>
              <button
                type="button"
                onClick={handleApplyCalendar}
                className="px-6 min-h-[44px] py-2.5 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-95 transition-all duration-100"
              >
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
