import React, { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Plus, X } from 'lucide-react';
import { CarbsIcon, FatIcon, FibreIcon, ProteinIcon } from '../components/Icons';
import { TrackerHeader } from '../components/TrackerHeader';
import { formatRelativeDayLabel, useCalothrix } from '../context/CalothrixContext';
import type { NutritionTab, TimeframeRange } from '../types/calothrix';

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

const WEEKLY_BASELINE_BY_DAY: Record<
  number,
  { kcal: number; protein: number; carbs: number; fat: number; fibre: number }
> = {
  6: { kcal: 1940, protein: 142, carbs: 186, fat: 61, fibre: 27 },
  7: { kcal: 2140, protein: 158, carbs: 204, fat: 65, fibre: 32 },
  8: { kcal: 1780, protein: 132, carbs: 172, fat: 54, fibre: 24 },
  9: { kcal: 2060, protein: 152, carbs: 196, fat: 64, fibre: 30 },
};

export function NutritionPage() {
  const {
    days,
    selectedDay,
    setSelectedDay,
    goals,
    mealsByDay,
    currentDayMeals,
    nutritionTotals,
    nutritionTab,
    setNutritionTab,
    timeframe,
    setTimeframe,
    openMealLogger,
    showToast,
  } = useCalothrix();

  const [calendarOpen, setCalendarOpen] = useState(false);
  const [calMode, setCalMode] = useState<'days' | 'months' | 'years'>('days');
  const [calYear, setCalYear] = useState(2026);
  const [calMonth, setCalMonth] = useState(11); // December (0-indexed)
  const [draftDay, setDraftDay] = useState(selectedDay);
  const [selectedWeekIdx, setSelectedWeekIdx] = useState(3); // 0=Wk 1 .. 3=This wk
  const [selectedMonthIdx, setSelectedMonthIdx] = useState(5); // 0=Jul .. 5=Dec

  // Weekly & monthly daily averages computed from logged meals + weekly history
  const weeklyAvgTotals = useMemo(() => {
    const activeDayNums = [6, 7, 8, 9, 10, 11, 12];
    let countedDays = 0;

    const sum = activeDayNums.reduce(
      (acc, dayNum) => {
        const meals = mealsByDay[dayNum];
        if (meals && meals.length > 0) {
          countedDays += 1;
          for (const m of meals) {
            acc.kcal += m.kcal;
            acc.protein += m.protein;
            acc.carbs += m.carbs;
            acc.fat += m.fat;
            acc.fibre += m.fibre;
          }
          return acc;
        }
        const base = WEEKLY_BASELINE_BY_DAY[dayNum];
        if (base) {
          countedDays += 1;
          acc.kcal += base.kcal;
          acc.protein += base.protein;
          acc.carbs += base.carbs;
          acc.fat += base.fat;
          acc.fibre += base.fibre;
        }
        return acc;
      },
      { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }
    );

    const count = Math.max(1, countedDays);
    return {
      kcal: Math.round(sum.kcal / count),
      protein: Math.round(sum.protein / count),
      carbs: Math.round(sum.carbs / count),
      fat: Math.round(sum.fat / count),
      fibre: Math.round(sum.fibre / count),
    };
  }, [mealsByDay]);

  const monthlyAvgTotals = useMemo(() => {
    // Blend 24 prior-month days with the current week's daily average for realistic 30-day average
    const priorDays = 24;
    const weekDays = 6;
    const totalDays = priorDays + weekDays;
    return {
      kcal: Math.round((1965 * priorDays + weeklyAvgTotals.kcal * weekDays) / totalDays),
      protein: Math.round((146 * priorDays + weeklyAvgTotals.protein * weekDays) / totalDays),
      carbs: Math.round((194 * priorDays + weeklyAvgTotals.carbs * weekDays) / totalDays),
      fat: Math.round((60 * priorDays + weeklyAvgTotals.fat * weekDays) / totalDays),
      fibre: Math.round((29 * priorDays + weeklyAvgTotals.fibre * weekDays) / totalDays),
    };
  }, [weeklyAvgTotals]);

  const weekSlots = useMemo(
    () => [
      { id: 'w1', short: 'Wk 1', sub: 'Nov 16', totals: { kcal: 1890, protein: 141, carbs: 182, fat: 59, fibre: 27 } },
      { id: 'w2', short: 'Wk 2', sub: 'Nov 23', totals: { kcal: 2040, protein: 151, carbs: 198, fat: 63, fibre: 30 } },
      { id: 'w3', short: 'Wk 3', sub: 'Nov 30', totals: { kcal: 1960, protein: 146, carbs: 190, fat: 61, fibre: 28 } },
      { id: 'w4', short: 'This wk', sub: 'Dec 6', totals: weeklyAvgTotals },
    ],
    [weeklyAvgTotals]
  );

  const monthSlots = useMemo(
    () => [
      { id: 'jul', short: 'Jul', sub: '2026', totals: { kcal: 2010, protein: 144, carbs: 202, fat: 64, fibre: 27 } },
      { id: 'aug', short: 'Aug', sub: '2026', totals: { kcal: 1980, protein: 147, carbs: 196, fat: 62, fibre: 28 } },
      { id: 'sep', short: 'Sep', sub: '2026', totals: { kcal: 2050, protein: 150, carbs: 200, fat: 65, fibre: 30 } },
      { id: 'oct', short: 'Oct', sub: '2026', totals: { kcal: 1940, protein: 145, carbs: 191, fat: 59, fibre: 29 } },
      { id: 'nov', short: 'Nov', sub: '2026', totals: { kcal: 1995, protein: 149, carbs: 195, fat: 61, fibre: 29 } },
      { id: 'dec', short: 'Dec', sub: '2026', totals: monthlyAvgTotals },
    ],
    [monthlyAvgTotals]
  );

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

  const proteinArc = (outerArcMax * Math.min(1, displayTotals.protein / Math.max(1, displayGoals.protein))).toFixed(2);
  const carbsArc = (midArcMax * Math.min(1, displayTotals.carbs / Math.max(1, displayGoals.carbs))).toFixed(2);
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
        barClass: 'bg-brand-lime',
        iconBgClass: 'bg-brand-lime/20',
        sourcesTitle: 'Top protein sources',
        baseWeekHeights: [58, 72, 84, 65, 90, 77, 16],
        icon: ProteinIcon,
      },
      carbs: {
        title: 'Carbs',
        current: displayTotals.carbs,
        goal: displayGoals.carbs,
        left: carbsLeft,
        calPct: todayCShare,
        barClass: 'bg-brand-coral',
        iconBgClass: 'bg-brand-coral/15',
        sourcesTitle: 'Top carb sources',
        baseWeekHeights: [64, 70, 58, 78, 82, 67, 16],
        icon: CarbsIcon,
      },
      fat: {
        title: 'Fat',
        current: displayTotals.fat,
        goal: displayGoals.fat,
        left: fatLeft,
        calPct: todayFShare,
        barClass: 'bg-brand-sky',
        iconBgClass: 'bg-brand-sky/15',
        sourcesTitle: 'Top fat sources',
        baseWeekHeights: [52, 61, 68, 54, 72, 63, 16],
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
        baseWeekHeights: [45, 52, 60, 48, 66, 58, 16],
        icon: FibreIcon,
      },
    } as const;

    const cfg = metaMap[nutritionTab];
    const selectedIdx = Math.max(
      0,
      days.findIndex((d) => d.dayNum === selectedDay)
    );
    const livePct = Math.min(100, Math.round((cfg.current / Math.max(1, cfg.goal)) * 100));
    const weekHeights = cfg.baseWeekHeights.map((h, i) => (i === selectedIdx ? Math.max(10, livePct) : h));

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
    selectedDay,
    currentDayMeals,
  ]);

  const sectionHeading =
    nutritionTab === 'all'
      ? timeframe === 'day'
        ? 'Today’s macros'
        : timeframe === 'week'
        ? 'Weekly avg'
        : 'Monthly avg'
      : timeframe === 'day'
      ? singleMacroConfig?.title ?? 'Macros'
      : timeframe === 'week'
      ? `${singleMacroConfig?.title ?? 'Macros'} · Weekly avg`
      : `${singleMacroConfig?.title ?? 'Macros'} · Monthly avg`;

  // Calendar grid computation
  const daysInCalMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const firstDayOffset = new Date(calYear, calMonth, 1).getDay();
  const yearGridStart = Math.floor(calYear / 12) * 12;

  const handleOpenCalendar = () => {
    setDraftDay(selectedDay);
    setCalMonth(11);
    setCalYear(2026);
    setCalMode('days');
    setCalendarOpen(true);
  };

  const handleApplyCalendar = () => {
    if (calYear === 2026 && calMonth === 11 && draftDay >= 6 && draftDay <= 12) {
      setSelectedDay(draftDay);
    } else {
      const clamped = Math.max(6, Math.min(12, draftDay));
      setSelectedDay(clamped);
      showToast(`Showing ${MONTHS_SHORT[calMonth]} ${draftDay}, ${calYear}`);
    }
    setCalendarOpen(false);
  };

  return (
    <div className="min-h-screen bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
      <TrackerHeader
        title="Nutrition"
        currentPage="nutrition"
        rightSlot={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => openMealLogger({ title: 'Add food', slot: 'breakfast', mode: 'log-food' })}
              aria-label="Add food"
              className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary active:scale-95 transition-all duration-100"
            >
              <Plus className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleOpenCalendar}
              aria-label="Pick a day"
              className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100"
            >
              <Calendar className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          </div>
        }
      />

      <main className="flex-1 px-5 lg:px-8 pt-2 pb-28 lg:pb-10 flex flex-col gap-4 max-w-md lg:max-w-4xl w-full mx-auto">
        {/* Timeframe-Aware Top Strip (Days / Weeks / Months) */}
        {timeframe === 'day' && (
          <section
            aria-label="Day selector"
            className="grid grid-cols-7 gap-1 pt-1 lg:bg-surface lg:px-5 lg:py-3 lg:rounded-2xl lg:border lg:border-outline-variant"
          >
            {days.map((d) => {
              const isSelected = d.dayNum === selectedDay;
              return (
                <button
                  key={d.dayNum}
                  type="button"
                  onClick={() => setSelectedDay(d.dayNum)}
                  aria-pressed={isSelected}
                  className="flex flex-col items-center gap-1 active:scale-95 transition-transform duration-100"
                >
                  <span
                    className={`font-label text-[11px] ${
                      isSelected ? 'text-on-surface font-semibold' : 'text-on-surface-variant font-medium'
                    }`}
                  >
                    {d.weekdayShort}
                  </span>
                  <span
                    className={`w-9 h-9 rounded-full flex items-center justify-center font-mono text-xs tabular-nums transition-colors ${
                      isSelected
                        ? 'bg-primary text-on-primary font-semibold'
                        : 'border border-outline-variant bg-surface text-on-surface hover:border-outline'
                    }`}
                  >
                    {d.dayNum}
                  </span>
                </button>
              );
            })}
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
                    className={`w-full h-9 px-2 rounded-full flex items-center justify-center font-label text-xs font-semibold whitespace-nowrap transition-colors ${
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
                    className={`w-full h-9 rounded-full flex items-center justify-center font-label text-xs font-semibold transition-colors ${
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
                className={`px-4 py-2 rounded-full font-label text-xs font-semibold shrink-0 active:scale-95 transition-all duration-100 ${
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
                  className={`px-2.5 sm:px-3 py-1.5 rounded-full font-label text-xs font-semibold whitespace-nowrap active:scale-95 transition-all duration-100 ${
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
              <article className="rounded-3xl bg-surface p-4 border border-outline-variant grid grid-cols-[auto_1fr] items-center gap-4">
                <div className="relative w-36 h-36 flex items-center justify-center shrink-0">
                  <svg viewBox="0 0 120 120" className="w-36 h-36" style={{ transform: 'rotate(38deg)' }} aria-hidden="true">
                    {/* Outer C-Ring: Protein */}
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
                      stroke="#C2E846"
                      strokeWidth="6.5"
                      strokeLinecap="round"
                      strokeDasharray={`${proteinArc} ${outerCirc}`}
                      className="transition-all duration-300"
                    />
                    {/* Middle C-Ring: Carbs */}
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
                      stroke="#FC7059"
                      strokeWidth="6.5"
                      strokeLinecap="round"
                      strokeDasharray={`${carbsArc} ${midCirc}`}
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
                      stroke="#54BEF7"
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

                <div className="flex flex-col gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setNutritionTab('protein')}
                    className="flex items-center justify-between gap-2 text-left hover:opacity-80"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-brand-lime shrink-0" />
                      <span className="font-body text-sm text-on-surface">Protein</span>
                    </div>
                    <span className="font-label text-xs font-semibold text-on-surface tabular-nums">
                      {displayTotals.protein}{' '}
                      <span className="text-on-surface-variant font-normal">/ {displayGoals.protein}g</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNutritionTab('carbs')}
                    className="flex items-center justify-between gap-2 text-left hover:opacity-80"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-brand-coral shrink-0" />
                      <span className="font-body text-sm text-on-surface">Carbs</span>
                    </div>
                    <span className="font-label text-xs font-semibold text-on-surface tabular-nums">
                      {displayTotals.carbs}{' '}
                      <span className="text-on-surface-variant font-normal">/ {displayGoals.carbs}g</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setNutritionTab('fat')}
                    className="flex items-center justify-between gap-2 text-left hover:opacity-80"
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-brand-sky shrink-0" />
                      <span className="font-body text-sm text-on-surface">Fat</span>
                    </div>
                    <span className="font-label text-xs font-semibold text-on-surface tabular-nums">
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
                      {timeframe === 'day' ? formatRelativeDayLabel(selectedDay) : timeframe === 'week' ? 'Weekly avg' : 'Monthly avg'}
                    </span>
                    <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                      {todayPShare}% P · {todayCShare}% C · {todayFShare}% F
                    </span>
                  </div>
                  <div className="w-full h-3 rounded-full bg-surface-container-low overflow-hidden flex gap-0.5">
                    <div className="h-full bg-brand-lime rounded-l-full transition-all duration-300" style={{ width: `${todayPShare}%` }} />
                    <div className="h-full bg-brand-coral transition-all duration-300" style={{ width: `${todayCShare}%` }} />
                    <div className="h-full bg-brand-sky rounded-r-full transition-all duration-300" style={{ width: `${todayFShare}%` }} />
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
                    <div className="h-full bg-brand-lime rounded-l-full" style={{ width: `${goalPShare}%` }} />
                    <div className="h-full bg-brand-coral" style={{ width: `${goalCShare}%` }} />
                    <div className="h-full bg-brand-sky rounded-r-full" style={{ width: `${goalFShare}%` }} />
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
              <div className="grid grid-cols-[1fr_64px_64px_64px] items-center gap-2 pb-1">
                <span />
                <span className="font-label text-[11px] font-medium text-on-surface-variant text-right">
                  {timeframe === 'day' ? 'Total' : 'Avg'}
                </span>
                <span className="font-label text-[11px] font-medium text-on-surface-variant text-right">Goal</span>
                <span className="font-label text-[11px] font-medium text-on-surface-variant text-right">Left</span>
              </div>

              {[
                { key: 'protein' as NutritionTab, label: 'Protein', dot: 'bg-brand-lime', total: displayTotals.protein, goal: displayGoals.protein, left: proteinLeft },
                { key: 'carbs' as NutritionTab, label: 'Carbs', dot: 'bg-brand-coral', total: displayTotals.carbs, goal: displayGoals.carbs, left: carbsLeft },
                { key: 'fat' as NutritionTab, label: 'Fat', dot: 'bg-brand-sky', total: displayTotals.fat, goal: displayGoals.fat, left: fatLeft },
              ].map((row) => (
                <button
                  key={row.key}
                  type="button"
                  onClick={() => setNutritionTab(row.key)}
                  className="grid grid-cols-[1fr_64px_64px_64px] items-center gap-2 py-1.5 rounded-xl hover:bg-surface-container-low px-1 transition-colors text-left"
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
                className="border-t border-dashed border-outline-variant pt-2.5 mt-1 grid grid-cols-[1fr_64px_64px_64px] items-center gap-2 rounded-xl hover:bg-surface-container-low px-1 py-1 transition-colors text-left"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-brand-green shrink-0" />
                  <span className="font-title text-[15px] font-semibold text-on-surface">Fibre</span>
                  <span className="font-label text-[11px] font-medium text-on-surface-variant bg-surface-container-low px-2 py-0.5 rounded-full">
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
                      ? formatRelativeDayLabel(selectedDay)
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
                          const h = singleMacroConfig.weekHeights[idx] ?? 12;
                          return (
                            <button
                              key={d.dayNum}
                              type="button"
                              onClick={() => setSelectedDay(d.dayNum)}
                              className="flex flex-col items-center justify-end gap-1.5 h-full group"
                            >
                              <div
                                className={`w-full rounded-md transition-all duration-200 ${
                                  isSelected ? singleMacroConfig.barClass : 'bg-surface-container-high group-hover:bg-surface-container-highest'
                                }`}
                                style={{ height: `${Math.max(10, h)}%` }}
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
                    className="font-label text-xs font-semibold text-on-surface-variant hover:text-on-surface"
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
                      className="px-4 py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold shrink-0"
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
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-surface p-6 flex flex-col gap-4 border border-outline-variant shadow-2xl"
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
                className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low"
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
                  className={`py-2 rounded-full font-label text-xs font-semibold capitalize transition-colors ${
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
                className="w-9 h-9 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setCalMode(calMode === 'days' ? 'months' : 'days')}
                className="font-title text-[15px] font-semibold text-on-surface text-center px-3 py-1 rounded-full hover:bg-surface-container-low"
              >
                {calMode === 'days'
                  ? `${MONTHS_LONG[calMonth]} ${calYear}`
                  : calMode === 'months'
                  ? `${calYear}`
                  : `${yearGridStart} – ${yearGridStart + 11}`}
              </button>

              <button
                type="button"
                aria-label="Next"
                onClick={() => {
                  if (calMode === 'days') {
                    if (calMonth === 11) {
                      setCalMonth(0);
                      setCalYear((y) => y + 1);
                    } else {
                      setCalMonth((m) => m + 1);
                    }
                  } else if (calMode === 'months') {
                    setCalYear((y) => y + 1);
                  } else {
                    setCalYear((y) => y + 12);
                  }
                }}
                className="w-9 h-9 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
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
                    const isSelected = d === draftDay;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDraftDay(d)}
                        className={`w-9 h-9 mx-auto rounded-full font-mono text-xs tabular-nums flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'bg-primary text-on-primary font-semibold'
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
                {MONTHS_SHORT.map((mName, idx) => (
                  <button
                    key={mName}
                    type="button"
                    onClick={() => {
                      setCalMonth(idx);
                      setCalMode('days');
                    }}
                    className={`py-2.5 rounded-xl font-label text-xs font-semibold transition-colors ${
                      idx === calMonth
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    {mName}
                  </button>
                ))}
              </div>
            )}

            {calMode === 'years' && (
              <div className="grid grid-cols-3 gap-2">
                {Array.from({ length: 12 }, (_, i) => yearGridStart + i).map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => {
                      setCalYear(yr);
                      setCalMode('months');
                    }}
                    className={`py-2.5 rounded-xl font-mono text-xs font-semibold tabular-nums transition-colors ${
                      yr === calYear
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    {yr}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant">
              <span className="font-title text-[15px] font-semibold text-on-surface">
                {MONTHS_SHORT[calMonth]} {draftDay}, {calYear}
              </span>
              <button
                type="button"
                onClick={handleApplyCalendar}
                className="px-6 py-2.5 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-95 transition-all duration-100"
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
