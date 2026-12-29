import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Camera,
  ChevronRight,
  Share,
  User,
  X,
} from 'lucide-react';
import { addDays, toISODate, useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import type { ProgressTab } from '../types/calothrix';
import { copyTextToClipboard } from '../utils/clipboard';
import { isAllowedImageFile } from '../utils/recipeMedia';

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

async function compressCheckInImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Empty image data'));
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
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
    todayISO,
    goals,
    userProfile,
    mealsByDate,
    workoutMinutesByDate,
    weightEntries,
    latestWeight,
    attachWeightPhoto,
    addWeightEntry,
    progressTab,
    setProgressTab,
    navigateTo,
    setProfileOpen,
    showToast,
  } = useCalothrix();

  const weightUnit = userProfile.units === 'imperial' ? 'lb' : 'kg';
  const fmtWt = (kg: number) =>
    `${(weightUnit === 'lb' ? kg * 2.20462 : kg).toFixed(1)} ${weightUnit}`;

  const [comparePos, setComparePos] = useState<number>(50);
  const [selectedCheckInId, setSelectedCheckInId] = useState<string | null>(null);
  const [failedPhotoUrls, setFailedPhotoUrls] = useState<Record<string, true>>({});

  useAndroidBackHandler(Boolean(selectedCheckInId), () => setSelectedCheckInId(null));

  useEffect(() => {
    if (!selectedCheckInId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedCheckInId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedCheckInId]);

  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const targetEntryIdForPhotoRef = useRef<string | null>(null);

  const activeSection: 'overview' | 'photos' =
    progressTab === 'photos' ? 'photos' : 'overview';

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

  const checkInEntries = useMemo(() => {
    const withPhotos = sortedWeightsDesc.filter((w) => w.hasPhoto || w.photoDataUrl);
    if (withPhotos.length > 0) return withPhotos;
    return sortedWeightsDesc.slice(0, 3);
  }, [sortedWeightsDesc]);

  const compareBefore = checkInEntries[checkInEntries.length - 1];
  const compareAfter = checkInEntries[0];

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

  const handleOpenPhotoPicker = (entryId?: string) => {
    targetEntryIdForPhotoRef.current = entryId ?? null;
    if (photoInputRef.current) {
      photoInputRef.current.value = '';
      photoInputRef.current.click();
    }
  };

  const handleCheckInFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isAllowedImageFile(file)) {
      showToast('Please choose an image file');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('Photo must be 10 MB or less');
      return;
    }
    try {
      const compressed = await compressCheckInImage(file);
      const targetId = targetEntryIdForPhotoRef.current;
      if (targetId) {
        attachWeightPhoto(targetId, compressed);
      } else if (latestWeightEntry && latestWeightEntry.dateISO === todayISO) {
        attachWeightPhoto(latestWeightEntry.id, compressed);
      } else if (latestWeight !== null) {
        addWeightEntry(latestWeight, todayISO, compressed);
      } else {
        showToast('Log a weight first to attach a check-in photo');
      }
    } catch {
      showToast('Could not load selected photo');
    } finally {
      targetEntryIdForPhotoRef.current = null;
    }
  };

  const LogWeightStrip = (
    <button
      type="button"
      onClick={() => navigateTo('log-weight', { returnTo: 'progress' })}
      className="w-full flex items-center justify-between px-4 py-3.5 bg-brand-lime/25 border-t border-brand-lime/60 font-label text-sm font-semibold text-on-surface hover:bg-brand-lime/35 active:bg-brand-lime/45 transition-colors text-left"
    >
      <span>Log my weight</span>
      <ChevronRight className="w-[18px] h-[18px] text-on-surface" aria-hidden="true" />
    </button>
  );

  const selectedCheckIn =
    selectedCheckInId ? checkInEntries.find((c) => c.id === selectedCheckInId) ?? null : null;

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
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container active:scale-95 transition-all duration-100"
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
              const selected = activeSection === tab.id;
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
        {/* OVERVIEW TAB */}
        {activeSection === 'overview' && (
          <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:gap-4 items-start">
            {/* Calories Summary Card */}
            <article className="w-full rounded-[20px] bg-surface border border-outline-variant p-4 overflow-hidden">
              <button
                type="button"
                onClick={() => selectTab('calories')}
                className="w-full flex items-center justify-between mb-4 text-left group"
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
                  className="w-full flex items-center justify-between mb-4 text-left group"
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
                className="w-full flex items-center justify-between mb-4 text-left group"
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
                  className="w-full flex items-center justify-between mb-3 text-left group"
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
        )}

        {/* PHOTOS TAB */}
        {activeSection === 'photos' && (
          <div className="flex flex-col gap-3 max-w-md lg:max-w-2xl mx-auto">
            <article className="rounded-[20px] bg-surface border border-outline-variant p-4 overflow-hidden">
              <div className="flex items-baseline justify-between mb-4">
                <h2 className="font-title text-lg font-semibold text-on-surface">Compare</h2>
                <span className="font-label text-[11px] font-medium text-on-surface-variant">
                  {checkInEntries.length >= 2 ? 'Drag to compare' : 'Need 2 check-ins'}
                </span>
              </div>

              {checkInEntries.length < 2 ? (
                <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-low/60 px-4 py-8 text-center flex flex-col items-center gap-2">
                  <Camera className="w-7 h-7 text-on-surface-variant" aria-hidden="true" />
                  <p className="font-title text-sm font-semibold text-on-surface">
                    Add another check-in to compare
                  </p>
                  <p className="font-body text-xs text-on-surface-variant max-w-xs">
                    Log a second weight entry or upload check-in photos to unlock the side-by-side comparison slider.
                  </p>
                </div>
              ) : (
              <div className="relative aspect-[4/4.3] max-h-[42dvh] rounded-2xl overflow-hidden border border-outline-variant select-none">
                <svg
                  viewBox="0 0 400 500"
                  className="w-full h-full block"
                  preserveAspectRatio="xMidYMid slice"
                  role="img"
                  aria-label="Before and after comparison"
                >
                  <defs>
                    <linearGradient id="progressBeforeGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#D4D7DF" />
                      <stop offset="100%" stopColor="#E2E4E9" />
                    </linearGradient>
                    <linearGradient id="progressAfterGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#d9ee8f" />
                      <stop offset="100%" stopColor="#C6F24E" />
                    </linearGradient>
                    <clipPath id="progressAfterClip">
                      <rect x={comparePos * 4} y={0} width={400 - comparePos * 4} height={500} />
                    </clipPath>
                  </defs>

                  {/* Before layer */}
                  {compareBefore?.photoDataUrl ? (
                    <image
                      href={compareBefore.photoDataUrl}
                      x={0}
                      y={0}
                      width={400}
                      height={500}
                      preserveAspectRatio="xMidYMid slice"
                    />
                  ) : (
                    <g>
                      <rect x={0} y={0} width={400} height={500} fill="url(#progressBeforeGrad)" />
                      <circle cx={200} cy={175} r={34} fill="#525660" opacity="0.4" />
                      <path
                        d="M142 365 C142 260 258 260 258 365 L258 500 L142 500 Z"
                        fill="#525660"
                        opacity="0.35"
                      />
                    </g>
                  )}

                  {/* After layer clipped to slider */}
                  <g clipPath="url(#progressAfterClip)">
                    {compareAfter?.photoDataUrl ? (
                      <image
                        href={compareAfter.photoDataUrl}
                        x={0}
                        y={0}
                        width={400}
                        height={500}
                        preserveAspectRatio="xMidYMid slice"
                      />
                    ) : (
                      <g>
                        <rect x={0} y={0} width={400} height={500} fill="url(#progressAfterGrad)" />
                        <circle cx={200} cy={175} r={34} fill="#141619" opacity="0.38" />
                        <path
                          d="M148 365 C148 260 252 260 252 365 L252 500 L148 500 Z"
                          fill="#141619"
                          opacity="0.34"
                        />
                      </g>
                    )}
                  </g>

                  {/* Divider line */}
                  <line
                    x1={comparePos * 4}
                    x2={comparePos * 4}
                    y1={0}
                    y2={500}
                    stroke="#FFFFFF"
                    strokeWidth="3"
                  />
                  <circle
                    cx={comparePos * 4}
                    cy={250}
                    r={14}
                    fill="#FFFFFF"
                    stroke="#1E2025"
                    strokeWidth="2"
                  />
                </svg>

                <span className="absolute top-2.5 left-2.5 max-w-[44%] truncate px-2.5 py-0.5 rounded-full bg-surface text-on-surface font-mono text-xs font-semibold shadow-sm pointer-events-none">
                  {compareBefore
                    ? `${formatShortDayMonth(compareBefore.dateISO)} · ${fmtWt(compareBefore.weight)}`
                    : startWeightKg !== null
                    ? fmtWt(startWeightKg)
                    : 'Not set'}
                </span>
                <span className="absolute top-2.5 right-2.5 max-w-[44%] truncate px-2.5 py-0.5 rounded-full bg-on-surface text-surface font-mono text-xs font-semibold shadow-sm pointer-events-none">
                  {compareAfter
                    ? `${compareAfter.dateISO === todayISO ? 'Today' : formatShortDayMonth(compareAfter.dateISO)} · ${fmtWt(compareAfter.weight)}`
                    : latestWeight !== null
                    ? `Today · ${fmtWt(latestWeight)}`
                    : 'Not set'}
                </span>

                <input
                  type="range"
                  min={0}
                  max={100}
                  value={comparePos}
                  onChange={(e) => setComparePos(Number(e.target.value))}
                  aria-label="Compare before and after"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
                />
              </div>
              )}
            </article>

            <div className="flex items-baseline justify-between pt-2">
              <h2 className="font-title text-lg font-semibold text-on-surface">Check-ins</h2>
              <span className="font-label text-xs font-medium text-on-surface-variant tabular-nums">
                {checkInEntries.length} {checkInEntries.length === 1 ? 'photo' : 'photos'}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {checkInEntries.map((entry, idx) => {
                const bgClass =
                  idx % 3 === 0
                    ? 'bg-water-tint'
                    : idx % 3 === 1
                    ? 'bg-surface-page'
                    : 'bg-surface-container';
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => setSelectedCheckInId(entry.id)}
                    aria-label={`Check-in ${formatShortDayMonth(entry.dateISO)}`}
                    className={`relative aspect-[3/4] rounded-2xl border border-outline-variant overflow-hidden flex items-end justify-center ${bgClass} hover:opacity-95 transition-opacity`}
                  >
                    {entry.photoDataUrl && !failedPhotoUrls[entry.photoDataUrl] ? (
                      <img
                        src={entry.photoDataUrl}
                        alt={`Check-in ${formatShortDayMonth(entry.dateISO)}`}
                        onError={() =>
                          setFailedPhotoUrls((prev) =>
                            prev[entry.photoDataUrl!] ? prev : { ...prev, [entry.photoDataUrl!]: true }
                          )
                        }
                        className="absolute inset-0 w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-16 h-16 text-on-surface-variant/45 mb-2" aria-hidden="true" />
                    )}
                    <span className="relative z-10 mb-1.5 ml-1.5 mr-auto px-2 py-0.5 rounded-full bg-surface text-on-surface font-mono text-[11px] font-semibold shadow-sm">
                      {formatShortDayMonth(entry.dateISO)}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => handleOpenPhotoPicker()}
              className="w-full min-h-[44px] rounded-full bg-primary text-on-primary font-label text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.99] transition-all"
            >
              <Camera className="w-[18px] h-[18px]" aria-hidden="true" />
              <span>Add check-in photo</span>
            </button>
          </div>
        )}
      </main>

      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        onChange={handleCheckInFileChange}
        className="hidden"
        aria-label="Upload check-in photo"
      />

      {/* Check-in Inspection Modal */}
      {selectedCheckIn && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="checkin-detail-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSelectedCheckInId(null)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface border border-outline-variant p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2
                  id="checkin-detail-title"
                  className="font-headline text-xl font-bold text-on-surface"
                >
                  {formatShortDayMonth(selectedCheckIn.dateISO)} Check-in
                </h2>
                <p className="font-mono text-sm font-semibold text-on-surface-variant tabular-nums">
                  {fmtWt(selectedCheckIn.weight)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCheckInId(null)}
                aria-label="Close"
                className="w-10 h-10 rounded-full border border-outline-variant flex items-center justify-center text-on-surface"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="aspect-[4/5] max-h-[48dvh] rounded-2xl bg-surface-container-low border border-outline-variant overflow-hidden flex items-center justify-center">
              {selectedCheckIn.photoDataUrl && !failedPhotoUrls[selectedCheckIn.photoDataUrl] ? (
                <img
                  src={selectedCheckIn.photoDataUrl}
                  alt={`Check-in ${selectedCheckIn.dateISO}`}
                  onError={() =>
                    setFailedPhotoUrls((prev) =>
                      prev[selectedCheckIn.photoDataUrl!]
                        ? prev
                        : { ...prev, [selectedCheckIn.photoDataUrl!]: true }
                    )
                  }
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-on-surface-variant">
                  <User className="w-20 h-20 opacity-45" aria-hidden="true" />
                  <span className="font-label text-xs font-medium">No photo uploaded yet</span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                const targetId = selectedCheckIn.id;
                setSelectedCheckInId(null);
                handleOpenPhotoPicker(targetId);
              }}
              className="w-full rounded-full bg-primary text-on-primary py-3 font-label text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              <span>{selectedCheckIn.photoDataUrl ? 'Replace photo' : 'Upload photo'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
