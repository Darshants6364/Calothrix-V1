import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Camera,
  ChevronRight,
  Share,
  User,
} from 'lucide-react';
import { addDays, toISODate, useCalothrix } from '../context/CalothrixContext';
import type { ProgressTab } from '../types/calothrix';
import { copyTextToClipboard } from '../utils/clipboard';

const TABS: Array<{ id: ProgressTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'calories', label: 'Calories' },
  { id: 'macros', label: 'Macros' },
  { id: 'workouts', label: 'Workouts' },
  { id: 'weight', label: 'Weight' },
  { id: 'photos', label: 'Photos' },
];

const WEEKDAY_INITIAL = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatShortDayMonth(dateISO: string): string {
  const parts = dateISO.split('-').map(Number);
  if (parts.length !== 3 || !parts[1] || !parts[2]) return dateISO;
  return `${parts[2]} ${MONTHS_SHORT[parts[1] - 1]}`;
}

interface CapsuleBarChartProps {
  values: number[];
  goal: number;
  dayLabels: string[];
  color: string;
  barHeight: number;
  showValues?: boolean;
}

function CapsuleBarChart({
  values,
  goal,
  dayLabels,
  color,
  barHeight,
  showValues = false,
}: CapsuleBarChartProps) {
  const topOffset = showValues ? 20 : 2;
  const labelY = topOffset + barHeight + 16;
  const totalHeight = labelY + 4;
  const maxGoal = Math.max(1, goal, ...values);

  return (
    <svg
      viewBox={`0 0 280 ${totalHeight}`}
      className="w-full flex-1 min-w-0 overflow-visible"
      role="img"
      aria-label="7 day trend bars"
    >
      {values.map((val, idx) => {
        const colCenterX = idx * 40 + 20;
        const barX = colCenterX - 10;
        const ratio = val > 0 ? Math.min(1, Math.max(0.14, val / maxGoal)) : 0;
        const fillH = ratio * barHeight;
        const fillY = topOffset + (barHeight - fillH);
        const isLatest = idx === values.length - 1;

        return (
          <g key={`${dayLabels[idx]}-${idx}`}>
            {showValues && (
              <text
                x={colCenterX}
                y={topOffset - 6}
                textAnchor="middle"
                fill="#525660"
                fontSize="11"
                fontWeight="600"
                fontFamily="Source Code Pro, monospace"
              >
                {val > 0 ? Math.round(val).toLocaleString() : '–'}
              </text>
            )}
            <rect
              x={barX}
              y={topOffset}
              width={20}
              height={barHeight}
              rx={10}
              fill="#EDEEF2"
            />
            {fillH > 0 && (
              <rect
                x={barX}
                y={fillY}
                width={20}
                height={fillH}
                rx={10}
                fill={color}
              />
            )}
            <text
              x={colCenterX}
              y={labelY}
              textAnchor="middle"
              fill={isLatest ? '#141619' : '#525660'}
              fontSize="11"
              fontWeight={isLatest ? '600' : '500'}
              fontFamily="Instrument Sans, sans-serif"
            >
              {dayLabels[idx]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

interface WeightSparklineProps {
  values: number[];
  goalKg: number | null;
  width: number;
  height: number;
}

function WeightSparkline({ values, goalKg, width, height }: WeightSparklineProps) {
  if (values.length === 0) {
    return (
      <div
        className="w-full flex items-center justify-center rounded-xl border border-dashed border-outline-variant bg-surface-container-low/50 text-on-surface-variant font-label text-xs"
        style={{ height }}
      >
        No logs yet
      </div>
    );
  }
  const safeGoal = goalKg ?? values[values.length - 1];
  const min = Math.min(...values, safeGoal) - 0.5;
  const max = Math.max(...values, safeGoal) + 0.5;
  const span = Math.max(1, max - min);

  const points = values.map((val, idx) => {
    const x = values.length === 1 ? width / 2 : (idx / (values.length - 1)) * width;
    const y = height - ((val - min) / span) * height;
    return [x, y] as const;
  });

  const pathD = points
    .map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ');
  const areaD =
    points.length > 1
      ? `${pathD} L${points[points.length - 1][0].toFixed(1)},${height} L${points[0][0].toFixed(1)},${height} Z`
      : '';
  const goalY = goalKg !== null ? height - ((goalKg - min) / span) * height : null;
  const last = points[points.length - 1];

  return (
    <svg
      viewBox={`-4 -8 ${width + 12} ${height + 16}`}
      className="w-full"
      role="img"
      aria-label="Weight trend"
    >
      {areaD && <path d={areaD} fill="#1E2025" fillOpacity="0.07" />}
      {goalY !== null && (
        <line
          x1={0}
          x2={width}
          y1={goalY}
          y2={goalY}
          stroke="#686D78"
          strokeDasharray="4 4"
        />
      )}
      {points.length > 1 && (
        <path
          d={pathD}
          fill="none"
          stroke="#1E2025"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      <circle
        cx={last[0]}
        cy={last[1]}
        r={5}
        fill="#FFFFFF"
        stroke="#1E2025"
        strokeWidth="2.5"
      />
    </svg>
  );
}

export function ProgressPage() {
  const {
    todayDate,
    goals,
    userProfile,
    mealsByDate,
    workoutMinutesByDate,
    weightEntries,
    latestWeight,
    setProgressTab,
    navigateTo,
    setProfileOpen,
    showToast,
  } = useCalothrix();

  const weightUnit = userProfile.units === 'imperial' ? 'lb' : 'kg';
  const fmtWt = (kg: number) =>
    `${(weightUnit === 'lb' ? kg * 2.20462 : kg).toFixed(1)} ${weightUnit}`;

  const [failedPhotoUrls, setFailedPhotoUrls] = useState<Record<string, true>>({});
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const selectTab = (tab: ProgressTab) => {
    if (tab === 'calories') {
      navigateTo('nutrition', { nutritionTab: 'all', timeframe: 'day', returnTo: 'progress' });
      return;
    }
    if (tab === 'macros') {
      navigateTo('nutrition', { nutritionTab: 'protein', timeframe: 'day', returnTo: 'progress' });
      return;
    }
    if (tab === 'workouts') {
      navigateTo('activity', { activityTab: 'time', returnTo: 'progress' });
      return;
    }
    if (tab === 'weight') {
      navigateTo('weight', { returnTo: 'progress' });
      return;
    }
    if (tab === 'photos') {
      navigateTo('photos', { returnTo: 'progress' });
      return;
    }
    setProgressTab(tab);
    tabRefs.current[tab]?.scrollIntoView({
      inline: 'center',
      block: 'nearest',
      behavior: 'smooth',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Rolling 7-day metrics ending at todayDate
  const sevenDaySeries = useMemo(() => {
    const dates = Array.from({ length: 7 }, (_, i) => addDays(todayDate, i - 6));
    const dayLabels = dates.map((d) => WEEKDAY_INITIAL[d.getDay()]);
    const calories: number[] = [];
    const carbs: number[] = [];
    const fat: number[] = [];
    const protein: number[] = [];
    const workoutMinutes: number[] = [];

    for (const d of dates) {
      const iso = toISODate(d);
      const dayMeals = mealsByDate[iso] ?? [];
      const totals = dayMeals.reduce(
        (acc, m) => ({
          kcal: acc.kcal + m.kcal,
          carbs: acc.carbs + m.carbs,
          fat: acc.fat + m.fat,
          protein: acc.protein + m.protein,
        }),
        { kcal: 0, carbs: 0, fat: 0, protein: 0 }
      );
      calories.push(totals.kcal);
      carbs.push(totals.carbs);
      fat.push(totals.fat);
      protein.push(totals.protein);
      workoutMinutes.push(workoutMinutesByDate[iso] ?? 0);
    }

    const avg = (arr: number[]) =>
      arr.length > 0 ? arr.reduce((sum, x) => sum + x, 0) / arr.length : 0;

    return {
      dayLabels,
      calories,
      carbs,
      fat,
      protein,
      workoutMinutes,
      avgCal: avg(calories),
      avgCarbs: avg(carbs),
      avgFat: avg(fat),
      avgProtein: avg(protein),
      avgWorkMin: avg(workoutMinutes),
    };
  }, [todayDate, mealsByDate, workoutMinutesByDate]);

  const sortedWeightsAsc = useMemo(
    () =>
      [...weightEntries].sort((a, b) =>
        a.dateISO === b.dateISO ? 0 : a.dateISO > b.dateISO ? 1 : -1
      ),
    [weightEntries]
  );

  const sortedWeightsDesc = useMemo(
    () =>
      [...weightEntries].sort((a, b) =>
        a.dateISO === b.dateISO ? 0 : a.dateISO < b.dateISO ? 1 : -1
      ),
    [weightEntries]
  );

  const overviewWeightSeries = useMemo(() => {
    const cutoffISO = toISODate(addDays(todayDate, -90));
    const inRange = sortedWeightsAsc.filter((w) => w.dateISO >= cutoffISO);
    return inRange.length >= 2 ? inRange : sortedWeightsAsc;
  }, [sortedWeightsAsc, todayDate]);

  const latestWeightEntry = sortedWeightsDesc[0];
  const latestWeightDateText = latestWeightEntry
    ? formatShortDayMonth(latestWeightEntry.dateISO)
    : 'Not logged';
  const startWeightKg = goals.weightStartKg;
  const overviewDelta =
    latestWeight !== null && startWeightKg !== null ? latestWeight - startWeightKg : null;

  const photosWithMedia = useMemo(
    () => sortedWeightsDesc.filter((w) => Boolean(w.photoDataUrl)),
    [sortedWeightsDesc]
  );

  const photoPreviewEntries = useMemo(() => {
    if (photosWithMedia.length > 0) return photosWithMedia.slice(0, 3);
    return sortedWeightsDesc.slice(0, 3);
  }, [photosWithMedia, sortedWeightsDesc]);

  const photoDelta =
    photosWithMedia.length >= 2
      ? photosWithMedia[0].weight - photosWithMedia[photosWithMedia.length - 1].weight
      : null;

  const isGainGoal =
    goals.weightGoalType === 'Gain weight' ||
    goals.calorieGoalType === 'Muscle gain' ||
    (goals.weightGoalKg !== null &&
      startWeightKg !== null &&
      goals.weightGoalKg > startWeightKg);

  const handleShareProgress = async () => {
    const weightText = latestWeight !== null ? fmtWt(latestWeight) : 'Not set';
    const summary = `Calothrix Progress · Weight: ${weightText} · 7-day avg: ${Math.round(
      sevenDaySeries.avgCal
    )} cal/day`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Calothrix Progress', text: summary });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }
    const copied = await copyTextToClipboard(summary);
    showToast(copied ? 'Progress summary copied' : 'Could not share progress right now');
  };

  const LogWeightStrip = (
    <button
      type="button"
      onClick={() => navigateTo('log-weight', { returnTo: 'progress' })}
      className="w-full min-h-[44px] flex items-center justify-between px-4 py-3.5 bg-brand-lime/25 border-t border-brand-lime/60 font-label text-sm font-semibold text-on-surface hover:bg-brand-lime/35 active:bg-brand-lime/45 transition-colors text-left"
    >
      <span>Log my weight</span>
      <ChevronRight className="w-[18px] h-[18px] text-on-surface" aria-hidden="true" />
    </button>
  );

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface-page text-on-surface flex flex-col">
      {/* Sticky Header + Section Tabs */}
      <div className="sticky top-0 z-20 bg-surface border-b border-outline-variant">
        <div className="max-w-md lg:max-w-5xl mx-auto">
          <header className="px-4 sm:px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between">
            <h1 className="font-headline text-[24px] leading-[30px] tracking-[-0.25px] font-bold text-on-surface">
              Progress
            </h1>
            <button
              type="button"
              onClick={handleShareProgress}
              aria-label="Share progress"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container active:scale-95 transition-all duration-100"
            >
              <Share className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          </header>

          <div
            role="tablist"
            aria-label="Progress sections"
            className="flex gap-6 overflow-x-auto no-scrollbar px-4 sm:px-5 lg:px-8"
          >
            {TABS.map((tab) => {
              const selected = tab.id === 'overview';
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => selectTab(tab.id)}
                  className={`min-h-[44px] inline-flex items-center py-2.5 border-b-2 font-label text-sm font-semibold whitespace-nowrap transition-colors ${
                    selected
                      ? 'text-on-surface border-primary'
                      : 'text-on-surface-variant border-transparent hover:text-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-md lg:max-w-5xl mx-auto px-4 sm:px-5 lg:px-8 pt-4 pb-[calc(6.75rem+env(safe-area-inset-bottom))] lg:pb-12">
        {/* OVERVIEW */}
        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:gap-4 items-start">
            {/* Calories Summary Card */}
            <article className="w-full rounded-[20px] bg-surface border border-outline-variant p-4 overflow-hidden">
              <button
                type="button"
                onClick={() => selectTab('calories')}
                className="w-full min-h-[44px] flex items-center justify-between mb-3 text-left group"
              >
                <h2 className="font-title text-lg font-semibold text-on-surface">Calories</h2>
                <ChevronRight
                  className="w-[18px] h-[18px] text-on-surface-variant group-hover:text-on-surface transition-colors"
                  aria-hidden="true"
                />
              </button>
              <div className="flex items-center gap-3 sm:gap-4">
                <div className="w-20 sm:w-24 shrink-0">
                  <div className="font-label text-[11px] font-medium text-on-surface-variant">
                    7-day avg
                  </div>
                  <div className="font-headline text-xl font-semibold tabular-nums leading-tight text-on-surface">
                    {Math.round(sevenDaySeries.avgCal).toLocaleString()}{' '}
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      cal
                    </span>
                  </div>
                </div>
                <CapsuleBarChart
                  values={sevenDaySeries.calories}
                  goal={goals.kcal}
                  dayLabels={sevenDaySeries.dayLabels}
                  color="#C6F24E"
                  barHeight={96}
                />
              </div>
            </article>

            {/* Weight Summary Card + Log my weight strip */}
            <article className="w-full rounded-[20px] bg-surface border border-outline-variant overflow-hidden">
              <div className="p-4">
                <button
                  type="button"
                  onClick={() => selectTab('weight')}
                  className="w-full min-h-[44px] flex items-center justify-between mb-3 text-left group"
                >
                  <h2 className="font-title text-lg font-semibold text-on-surface">Weight</h2>
                  <ChevronRight
                    className="w-[18px] h-[18px] text-on-surface-variant group-hover:text-on-surface transition-colors"
                    aria-hidden="true"
                  />
                </button>
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="flex flex-col gap-2 min-w-0 shrink-0">
                    <div>
                      <div className="font-label text-[11px] font-medium text-on-surface-variant">
                        Start
                      </div>
                      <div className="font-title text-[15px] font-semibold tabular-nums text-on-surface">
                        {startWeightKg !== null ? fmtWt(startWeightKg) : 'Not set'}
                      </div>
                    </div>
                    <div>
                      <div className="font-label text-[11px] font-medium text-on-surface-variant">
                        Current ({latestWeightDateText})
                      </div>
                      <div className="font-title text-[15px] font-semibold tabular-nums text-on-surface">
                        {latestWeight !== null ? fmtWt(latestWeight) : 'Not set'}
                      </div>
                    </div>
                    <div>
                      <div className="font-label text-[11px] font-medium text-on-surface-variant">
                        Change
                      </div>
                      {overviewDelta !== null ? (() => {
                        const isGainGoal =
                          goals.weightGoalType === 'Gain weight' ||
                          goals.calorieGoalType === 'Muscle gain' ||
                          (goals.weightGoalKg !== null &&
                            startWeightKg !== null &&
                            goals.weightGoalKg > startWeightKg);
                        const isFavorable = isGainGoal
                          ? overviewDelta >= 0
                          : overviewDelta <= 0;
                        return (
                          <div
                            className={`font-title text-[15px] font-semibold tabular-nums flex items-center gap-1 ${
                              isFavorable ? 'text-brand-green' : 'text-brand-coral'
                            }`}
                          >
                            {overviewDelta <= 0 ? (
                              <ArrowDownRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                            ) : (
                              <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                            )}
                            <span>{fmtWt(Math.abs(overviewDelta))}</span>
                          </div>
                        );
                      })() : (
                        <div className="font-title text-[15px] font-semibold text-on-surface-variant">
                          Not set
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <WeightSparkline
                      values={overviewWeightSeries.map((w) => w.weight)}
                      goalKg={goals.weightGoalKg}
                      width={200}
                      height={90}
                    />
                  </div>
                </div>
              </div>
              {LogWeightStrip}
            </article>

            {/* Workouts Summary Card */}
            <article className="w-full rounded-[20px] bg-surface border border-outline-variant p-4 overflow-hidden">
              <button
                type="button"
                onClick={() => selectTab('workouts')}
                className="w-full min-h-[44px] flex items-center justify-between mb-3 text-left group"
              >
                <h2 className="font-title text-lg font-semibold text-on-surface">Workouts</h2>
                <ChevronRight
                  className="w-[18px] h-[18px] text-on-surface-variant group-hover:text-on-surface transition-colors"
                  aria-hidden="true"
                />
              </button>
              <div className="flex items-center gap-3 sm:gap-4">
                <div className="w-20 sm:w-24 shrink-0">
                  <div className="font-label text-[11px] font-medium text-on-surface-variant">
                    7-day avg
                  </div>
                  <div className="font-headline text-xl font-semibold tabular-nums leading-tight text-on-surface">
                    {Math.round(sevenDaySeries.avgWorkMin)}{' '}
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      min
                    </span>
                  </div>
                </div>
                <CapsuleBarChart
                  values={sevenDaySeries.workoutMinutes}
                  goal={Math.max(45, goals.workoutMinutes)}
                  dayLabels={sevenDaySeries.dayLabels}
                  color="#C6F24E"
                  barHeight={96}
                />
              </div>
            </article>

            {/* Macros Overview Card */}
            <article className="w-full rounded-[20px] bg-surface border border-outline-variant overflow-hidden">
              <div className="p-4 pb-0">
                <button
                  type="button"
                  onClick={() => selectTab('macros')}
                  className="w-full min-h-[44px] flex items-center justify-between mb-2 text-left group"
                >
                  <h2 className="font-title text-lg font-semibold text-on-surface">Macros</h2>
                  <ChevronRight
                    className="w-[18px] h-[18px] text-on-surface-variant group-hover:text-on-surface transition-colors"
                    aria-hidden="true"
                  />
                </button>
              </div>
              {(
                [
                  {
                    key: 'carbs' as const,
                    name: 'Carbs',
                    dotClass: 'bg-macro-carbs',
                    color: '#C6F24E',
                    values: sevenDaySeries.carbs,
                    avg: sevenDaySeries.avgCarbs,
                    goal: goals.carbs,
                  },
                  {
                    key: 'protein' as const,
                    name: 'Protein',
                    dotClass: 'bg-macro-protein',
                    color: '#FF7A66',
                    values: sevenDaySeries.protein,
                    avg: sevenDaySeries.avgProtein,
                    goal: goals.protein,
                  },
                  {
                    key: 'fat' as const,
                    name: 'Fat',
                    dotClass: 'bg-macro-fat',
                    color: '#5BC0FF',
                    values: sevenDaySeries.fat,
                    avg: sevenDaySeries.avgFat,
                    goal: goals.fat,
                  },
                ] as const
              ).map((m, idx) => (
                <button
                  key={m.key}
                  type="button"
                  onClick={() =>
                    navigateTo('nutrition', {
                      nutritionTab: m.key,
                      timeframe: 'day',
                      returnTo: 'progress',
                    })
                  }
                  className={`w-full px-4 py-4 flex items-center gap-3 sm:gap-4 text-left hover:bg-surface-container-low/60 transition-colors ${
                    idx > 0 ? 'border-t border-outline-variant' : ''
                  }`}
                >
                  <div className="w-20 sm:w-24 shrink-0">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className={`w-2.5 h-2.5 rounded-full ${m.dotClass}`} />
                      <span className="font-title text-[15px] font-semibold text-on-surface">
                        {m.name}
                      </span>
                    </div>
                    <div className="font-label text-[11px] font-medium text-on-surface-variant">
                      7-day avg
                    </div>
                    <div className="font-headline text-xl font-semibold tabular-nums leading-tight text-on-surface">
                      {Math.round(m.avg)}{' '}
                      <span className="font-label text-[11px] font-medium text-on-surface-variant">
                        g
                      </span>
                    </div>
                  </div>
                  <CapsuleBarChart
                    values={m.values}
                    goal={m.goal}
                    dayLabels={sevenDaySeries.dayLabels}
                    color={m.color}
                    barHeight={72}
                  />
                </button>
              ))}
            </article>

            {/* Photos Summary Card */}
            <article className="w-full lg:col-span-2 rounded-[20px] bg-surface border border-outline-variant overflow-hidden">
              <button
                type="button"
                onClick={() => selectTab('photos')}
                className="w-full p-4 text-left group hover:bg-surface-container-low/40 transition-colors"
              >
                <div className="flex items-center justify-between mb-3.5">
                  <div>
                    <h2 className="font-title text-lg font-semibold text-on-surface">Photos</h2>
                    <p className="font-label text-xs text-on-surface-variant tabular-nums">
                      {photosWithMedia.length > 0 ? (
                        <>
                          {photosWithMedia.length}{' '}
                          {photosWithMedia.length === 1 ? 'photo' : 'photos'}
                          {' · Latest '}
                          {formatShortDayMonth(photosWithMedia[0].dateISO)}
                          {photoDelta !== null && Math.abs(photoDelta) >= 0.05 && (
                            <>
                              {' · '}
                              <span
                                className={
                                  (isGainGoal ? photoDelta >= 0 : photoDelta <= 0)
                                    ? 'text-brand-green font-semibold'
                                    : 'text-brand-coral font-semibold'
                                }
                              >
                                {photoDelta <= 0 ? '-' : '+'}
                                {fmtWt(Math.abs(photoDelta))}
                              </span>
                            </>
                          )}
                        </>
                      ) : (
                        'Track visual progress alongside your weight check-ins'
                      )}
                    </p>
                  </div>
                  <ChevronRight
                    className="w-[18px] h-[18px] text-on-surface-variant group-hover:text-on-surface transition-colors shrink-0"
                    aria-hidden="true"
                  />
                </div>

                {photosWithMedia.length > 0 ? (
                  <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-2.5">
                    {photoPreviewEntries.map((entry) => {
                      const hasValidUrl =
                        Boolean(entry.photoDataUrl) && !failedPhotoUrls[entry.photoDataUrl!];
                      return (
                        <div
                          key={entry.id}
                          className="relative aspect-[3/4] rounded-2xl border border-outline-variant overflow-hidden bg-surface-container-low flex items-center justify-center"
                        >
                          {hasValidUrl ? (
                            <img
                              src={entry.photoDataUrl}
                              alt={`Check-in ${formatShortDayMonth(entry.dateISO)}`}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedPhotoUrls((prev) =>
                                  prev[entry.photoDataUrl!]
                                    ? prev
                                    : { ...prev, [entry.photoDataUrl!]: true }
                                )
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <User className="w-10 h-10 text-on-surface-variant/45" aria-hidden="true" />
                          )}
                          <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/75 via-black/30 to-transparent flex items-end px-2.5 pb-2">
                            <span className="font-mono text-[11px] font-semibold text-white tabular-nums truncate">
                              {formatShortDayMonth(entry.dateISO)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                    <div className="aspect-[3/4] rounded-2xl border border-dashed border-outline-variant bg-surface-container-low/60 flex flex-col items-center justify-center gap-1.5 text-on-surface-variant group-hover:border-primary/35 transition-colors px-2 text-center">
                      <Camera className="w-5 h-5" aria-hidden="true" />
                      <span className="font-label text-[11px] font-semibold text-on-surface">
                        {photosWithMedia.length >= 2 ? 'Compare' : 'Add photo'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-low/60 px-4 py-6 flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-2xl bg-brand-lime/25 flex items-center justify-center text-on-surface shrink-0">
                      <Camera className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-title text-sm font-semibold text-on-surface">
                        Add your first check-in photo
                      </div>
                      <div className="font-body text-xs text-on-surface-variant">
                        Open your private photo gallery to compare progress over time.
                      </div>
                    </div>
                  </div>
                )}
              </button>

              <button
                type="button"
                onClick={() => selectTab('photos')}
                className="w-full min-h-[44px] flex items-center justify-between px-4 py-3 bg-surface-container-low/70 border-t border-outline-variant font-label text-sm font-semibold text-on-surface hover:bg-surface-container active:bg-surface-container transition-colors text-left"
              >
                <span>{photosWithMedia.length > 0 ? 'Open photo gallery' : 'Add check-in photo'}</span>
                <ChevronRight className="w-[18px] h-[18px] text-on-surface-variant" aria-hidden="true" />
              </button>
            </article>

            {/* Manage my goals + Reports */}
            <div className="w-full lg:col-span-2 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                className="min-h-[44px] inline-flex items-center justify-center py-2.5 font-label text-sm font-semibold text-brand-blue-dark text-center hover:underline"
              >
                Manage my goals
              </button>

              <article className="rounded-[20px] bg-surface border border-outline-variant p-4">
                <h2 className="font-title text-lg font-semibold text-on-surface mb-2">Reports</h2>
                <button
                  type="button"
                  onClick={() =>
                    navigateTo('nutrition', {
                      nutritionTab: 'all',
                      timeframe: 'week',
                      returnTo: 'progress',
                    })
                  }
                  className="w-full min-h-[44px] flex items-center justify-between py-2 text-left hover:opacity-80 transition-opacity"
                >
                  <span className="font-title text-[15px] font-semibold text-on-surface">
                    Weekly digest
                  </span>
                  <ChevronRight className="w-[18px] h-[18px] text-on-surface-variant" aria-hidden="true" />
                </button>
              </article>
            </div>
        </div>
      </main>
    </div>
  );
}
