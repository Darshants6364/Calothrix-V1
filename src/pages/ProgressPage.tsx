import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowDownRight,
  ArrowUp,
  ArrowUpRight,
  Camera,
  ChevronRight,
  Dumbbell,
  Percent,
  Ruler,
  Share,
  Trophy,
  User,
  X,
} from 'lucide-react';
import { addDays, toISODate, useCalothrix } from '../context/CalothrixContext';
import type { BodyMeasurement, ProgressTab } from '../types/calothrix';

type ProgressWeightRange = '1W' | '1M' | '3M' | '1Y';

const TABS: Array<{ id: ProgressTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'calories', label: 'Calories' },
  { id: 'macros', label: 'Macros' },
  { id: 'workouts', label: 'Workouts' },
  { id: 'weight', label: 'Weight' },
  { id: 'photos', label: 'Photos' },
];

const WEIGHT_RANGES: ProgressWeightRange[] = ['1W', '1M', '3M', '1Y'];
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
  goalKg: number;
  width: number;
  height: number;
}

function WeightSparkline({ values, goalKg, width, height }: WeightSparklineProps) {
  const safeValues = values.length > 0 ? values : [goalKg];
  const min = Math.min(...safeValues, goalKg) - 0.5;
  const max = Math.max(...safeValues, goalKg) + 0.5;
  const span = Math.max(1, max - min);

  const points = safeValues.map((val, idx) => {
    const x =
      safeValues.length === 1 ? width / 2 : (idx / (safeValues.length - 1)) * width;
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
  const goalY = height - ((goalKg - min) / span) * height;
  const last = points[points.length - 1];

  return (
    <svg
      viewBox={`-4 -8 ${width + 12} ${height + 16}`}
      className="w-full"
      role="img"
      aria-label="Weight trend"
    >
      {areaD && <path d={areaD} fill="#1E2025" fillOpacity="0.07" />}
      <line
        x1={0}
        x2={width}
        y1={goalY}
        y2={goalY}
        stroke="#686D78"
        strokeDasharray="4 4"
      />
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
    mealsByDate,
    workoutMinutesByDate,
    caloriesBurnedByDate,
    completedWorkoutsByDate,
    trackedExercises,
    weightEntries,
    latestWeight,
    measurements,
    updateMeasurement,
    attachWeightPhoto,
    addWeightEntry,
    progressTab,
    setProgressTab,
    navigateTo,
    setProfileOpen,
    showToast,
  } = useCalothrix();

  const [weightRangeChip, setWeightRangeChip] = useState<ProgressWeightRange>('3M');
  const [comparePos, setComparePos] = useState<number>(50);
  const [editingMeasurement, setEditingMeasurement] = useState<BodyMeasurement | null>(null);
  const [measurementDraft, setMeasurementDraft] = useState<string>('');
  const [selectedCheckInId, setSelectedCheckInId] = useState<string | null>(null);

  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const targetEntryIdForPhotoRef = useRef<string | null>(null);

  const selectTab = (tab: ProgressTab) => {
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
    const workoutCalories: number[] = [];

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
      workoutCalories.push(caloriesBurnedByDate[iso] ?? 0);
    }

    const avg = (arr: number[]) =>
      arr.length > 0 ? arr.reduce((sum, x) => sum + x, 0) / arr.length : 0;

    const onTarget = (arr: number[], goal: number) =>
      arr.filter((x) => x > 0 && x >= goal * 0.85 && x <= goal * 1.15).length;

    const activeWorkoutsCount = dates.filter((d) => {
      const iso = toISODate(d);
      return (workoutMinutesByDate[iso] ?? 0) > 0 || Boolean(completedWorkoutsByDate[iso]);
    }).length;

    const completedSessions = Object.values(completedWorkoutsByDate);
    const totalVolumeKg = completedSessions.reduce((sum, s) => sum + s.totalVolumeKg, 0);

    return {
      dates,
      dayLabels,
      calories,
      carbs,
      fat,
      protein,
      workoutMinutes,
      workoutCalories,
      avgCal: avg(calories),
      avgCarbs: avg(carbs),
      avgFat: avg(fat),
      avgProtein: avg(protein),
      avgWorkMin: avg(workoutMinutes),
      totalWorkKcal: workoutCalories.reduce((sum, x) => sum + x, 0),
      totalWorkMin: workoutMinutes.reduce((sum, x) => sum + x, 0),
      activeWorkoutsCount,
      totalVolumeKg,
      calOnTarget: onTarget(calories, goals.kcal),
      carbsOnTarget: onTarget(carbs, goals.carbs),
      fatOnTarget: onTarget(fat, goals.fat),
      proteinOnTarget: onTarget(protein, goals.protein),
    };
  }, [
    todayDate,
    mealsByDate,
    workoutMinutesByDate,
    caloriesBurnedByDate,
    completedWorkoutsByDate,
    goals,
  ]);

  const sortedWeightsAsc = useMemo(
    () => [...weightEntries].sort((a, b) => (a.dateISO > b.dateISO ? 1 : -1)),
    [weightEntries]
  );

  const sortedWeightsDesc = useMemo(
    () => [...weightEntries].sort((a, b) => (a.dateISO < b.dateISO ? 1 : -1)),
    [weightEntries]
  );

  const filteredWeightSeries = useMemo(() => {
    const daysByRange: Record<ProgressWeightRange, number> = {
      '1W': 7,
      '1M': 30,
      '3M': 90,
      '1Y': 365,
    };
    const cutoffISO = toISODate(addDays(todayDate, -daysByRange[weightRangeChip]));
    const inRange = sortedWeightsAsc.filter((w) => w.dateISO >= cutoffISO);
    const list =
      inRange.length >= 2
        ? inRange
        : sortedWeightsAsc.slice(-Math.min(2, sortedWeightsAsc.length));
    return list;
  }, [sortedWeightsAsc, todayDate, weightRangeChip]);

  const overviewWeightSeries = useMemo(() => {
    const cutoffISO = toISODate(addDays(todayDate, -90));
    const inRange = sortedWeightsAsc.filter((w) => w.dateISO >= cutoffISO);
    return inRange.length >= 2 ? inRange : sortedWeightsAsc;
  }, [sortedWeightsAsc, todayDate]);

  const latestWeightEntry = sortedWeightsDesc[0];
  const latestWeightDateText = latestWeightEntry
    ? formatShortDayMonth(latestWeightEntry.dateISO)
    : 'Today';
  const startWeightKg = goals.weightStartKg;
  const overviewDelta = latestWeight - startWeightKg;

  const weightTabStart = filteredWeightSeries[0]?.weight ?? startWeightKg;
  const weightTabEnd =
    filteredWeightSeries[filteredWeightSeries.length - 1]?.weight ?? latestWeight;
  const weightTabDelta = weightTabEnd - weightTabStart;
  const toGoKg = Math.max(0, latestWeight - goals.weightGoalKg);

  const checkInEntries = useMemo(() => {
    const withPhotos = sortedWeightsDesc.filter((w) => w.hasPhoto || w.photoDataUrl);
    if (withPhotos.length > 0) return withPhotos;
    return sortedWeightsDesc.slice(0, 3);
  }, [sortedWeightsDesc]);

  const compareBefore = checkInEntries[checkInEntries.length - 1];
  const compareAfter = checkInEntries[0];

  const handleShareProgress = async () => {
    const summary = `Calothrix Progress · Weight: ${latestWeight.toFixed(1)} kg · 7-day avg: ${Math.round(
      sevenDaySeries.avgCal
    )} cal/day`;
    try {
      if (typeof navigator.share === 'function') {
        await navigator.share({ title: 'Calothrix Progress', text: summary });
        return;
      }
    } catch {
      // Fall back to clipboard
    }
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(summary).catch(() => {});
    }
    showToast('Progress summary copied');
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
    if (!file) return;
    try {
      const compressed = await compressCheckInImage(file);
      const targetId = targetEntryIdForPhotoRef.current;
      if (targetId) {
        attachWeightPhoto(targetId, compressed);
      } else if (latestWeightEntry && latestWeightEntry.dateISO === todayISO) {
        attachWeightPhoto(latestWeightEntry.id, compressed);
      } else {
        addWeightEntry(latestWeight, todayISO, compressed);
      }
    } catch {
      showToast('Could not load selected photo');
    } finally {
      targetEntryIdForPhotoRef.current = null;
    }
  };

  const handleSaveMeasurement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMeasurement) return;
    const parsed = parseFloat(measurementDraft);
    if (Number.isNaN(parsed) || parsed <= 0) return;
    updateMeasurement(editingMeasurement.id, parsed);
    setEditingMeasurement(null);
  };

  const LogWeightStrip = (
    <button
      type="button"
      onClick={() => navigateTo('log-weight', { returnTo: 'progress' })}
      className="-mx-4 -mb-4 mt-4 w-[calc(100%+2rem)] flex items-center justify-between px-4 py-4 bg-brand-lime/25 border-t border-brand-lime/60 font-label text-sm font-semibold text-on-surface hover:bg-brand-lime/35 active:bg-brand-lime/45 transition-colors text-left"
    >
      <span>Log my weight</span>
      <ChevronRight className="w-[18px] h-[18px] text-on-surface" aria-hidden="true" />
    </button>
  );

  const selectedCheckIn =
    selectedCheckInId ? checkInEntries.find((c) => c.id === selectedCheckInId) ?? null : null;

  const measurementIcon = (id: string) => {
    if (id === 'm-waist') return Ruler;
    if (id === 'm-chest') return User;
    if (id === 'm-arms') return Dumbbell;
    return Percent;
  };

  return (
    <div className="min-h-screen bg-surface-page text-on-surface flex flex-col">
      {/* Sticky Header + Section Tabs */}
      <div className="sticky top-0 z-20 bg-surface border-b border-outline-variant">
        <div className="max-w-md lg:max-w-5xl mx-auto">
          <header className="px-5 lg:px-8 pt-4 pb-2 flex items-center justify-between">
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
            className="flex gap-6 overflow-x-auto no-scrollbar px-5 lg:px-8"
          >
            {TABS.map((tab) => {
              const selected = progressTab === tab.id;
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
                  className={`py-2.5 border-b-2 font-label text-sm font-semibold whitespace-nowrap transition-colors ${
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
      <main className="flex-1 w-full max-w-md lg:max-w-5xl mx-auto px-5 lg:px-8 pt-4 pb-32 lg:pb-12">
        {/* OVERVIEW TAB */}
        {progressTab === 'overview' && (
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
              <div className="flex items-center gap-4">
                <div className="w-24 shrink-0">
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
                  color="#C2E846"
                  barHeight={96}
                />
              </div>
            </article>

            {/* Weight Summary Card + Log my weight strip */}
            <article className="w-full rounded-[20px] bg-surface border border-outline-variant p-4 overflow-hidden">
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
              <div className="flex items-center gap-4">
                <div className="flex flex-col gap-2 shrink-0">
                  <div>
                    <div className="font-label text-[11px] font-medium text-on-surface-variant">
                      Start
                    </div>
                    <div className="font-title text-[15px] font-semibold tabular-nums text-on-surface">
                      {startWeightKg.toFixed(1)} kg
                    </div>
                  </div>
                  <div>
                    <div className="font-label text-[11px] font-medium text-on-surface-variant">
                      Current ({latestWeightDateText})
                    </div>
                    <div className="font-title text-[15px] font-semibold tabular-nums text-on-surface">
                      {latestWeight.toFixed(1)} kg
                    </div>
                  </div>
                  <div>
                    <div className="font-label text-[11px] font-medium text-on-surface-variant">
                      Change
                    </div>
                    <div
                      className={`font-title text-[15px] font-semibold tabular-nums flex items-center gap-1 ${
                        overviewDelta <= 0 ? 'text-brand-green' : 'text-brand-coral'
                      }`}
                    >
                      {overviewDelta <= 0 ? (
                        <ArrowDownRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>{Math.abs(overviewDelta).toFixed(1)} kg</span>
                    </div>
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
              <div className="flex items-center gap-4">
                <div className="w-24 shrink-0">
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
                  color="#C2E846"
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
              {[
                {
                  key: 'carbs',
                  name: 'Carbs',
                  dotClass: 'bg-brand-sky',
                  color: '#54BEF7',
                  values: sevenDaySeries.carbs,
                  avg: sevenDaySeries.avgCarbs,
                  goal: goals.carbs,
                },
                {
                  key: 'fat',
                  name: 'Fat',
                  dotClass: 'bg-brand-coral',
                  color: '#FC7059',
                  values: sevenDaySeries.fat,
                  avg: sevenDaySeries.avgFat,
                  goal: goals.fat,
                },
                {
                  key: 'protein',
                  name: 'Protein',
                  dotClass: 'bg-brand-lime',
                  color: '#C2E846',
                  values: sevenDaySeries.protein,
                  avg: sevenDaySeries.avgProtein,
                  goal: goals.protein,
                },
              ].map((m, idx) => (
                <div
                  key={m.key}
                  className={`px-4 py-4 flex items-center gap-4 ${
                    idx > 0 ? 'border-t border-outline-variant' : ''
                  }`}
                >
                  <div className="w-24 shrink-0">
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
                </div>
              ))}
            </article>

            {/* Manage my goals + Reports */}
            <div className="w-full lg:col-span-2 flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setProfileOpen(true)}
                className="py-3 font-label text-sm font-semibold text-[#0062CC] text-center hover:underline"
              >
                Manage my goals
              </button>

              <article className="rounded-[20px] bg-surface border border-outline-variant p-4">
                <h2 className="font-title text-lg font-semibold text-on-surface mb-2">Reports</h2>
                <button
                  type="button"
                  onClick={() => selectTab('calories')}
                  className="w-full flex items-center justify-between py-1.5 text-left hover:opacity-80 transition-opacity"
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

        {/* CALORIES TAB */}
        {progressTab === 'calories' && (
          <div className="flex flex-col gap-3 max-w-md lg:max-w-2xl mx-auto">
            <article className="rounded-[20px] bg-surface border border-outline-variant p-4 overflow-hidden">
              <h2 className="font-title text-lg font-semibold text-on-surface mb-4">Calories</h2>
              <div className="flex items-center gap-4">
                <div className="w-24 shrink-0">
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
                  color="#C2E846"
                  barHeight={150}
                  showValues
                />
              </div>

              <div className="grid grid-cols-3 border-t border-outline-variant pt-4 mt-4 text-center">
                <div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-on-surface">
                    {goals.kcal.toLocaleString()}
                  </div>
                  <div className="font-label text-[11px] text-on-surface-variant">Daily goal</div>
                </div>
                <div className="border-x border-outline-variant">
                  <div className="font-mono text-sm font-semibold tabular-nums text-on-surface">
                    {sevenDaySeries.calOnTarget} of 7
                  </div>
                  <div className="font-label text-[11px] text-on-surface-variant">Days on target</div>
                </div>
                <div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-on-surface">
                    {Math.round(goals.kcal - sevenDaySeries.avgCal).toLocaleString()}
                  </div>
                  <div className="font-label text-[11px] text-on-surface-variant">Avg left / day</div>
                </div>
              </div>
            </article>

            <button
              type="button"
              onClick={() => navigateTo('add-food')}
              className="w-full min-h-[44px] rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.99] transition-all"
            >
              Log a meal
            </button>
          </div>
        )}

        {/* MACROS TAB */}
        {progressTab === 'macros' && (
          <div className="max-w-md lg:max-w-2xl mx-auto">
            <article className="rounded-[20px] bg-surface border border-outline-variant overflow-hidden">
              {[
                {
                  key: 'carbs',
                  name: 'Carbs',
                  dotClass: 'bg-brand-sky',
                  color: '#54BEF7',
                  values: sevenDaySeries.carbs,
                  avg: sevenDaySeries.avgCarbs,
                  goal: goals.carbs,
                  onTargetCount: sevenDaySeries.carbsOnTarget,
                },
                {
                  key: 'fat',
                  name: 'Fat',
                  dotClass: 'bg-brand-coral',
                  color: '#FC7059',
                  values: sevenDaySeries.fat,
                  avg: sevenDaySeries.avgFat,
                  goal: goals.fat,
                  onTargetCount: sevenDaySeries.fatOnTarget,
                },
                {
                  key: 'protein',
                  name: 'Protein',
                  dotClass: 'bg-brand-lime',
                  color: '#C2E846',
                  values: sevenDaySeries.protein,
                  avg: sevenDaySeries.avgProtein,
                  goal: goals.protein,
                  onTargetCount: sevenDaySeries.proteinOnTarget,
                },
              ].map((m, idx) => (
                <div
                  key={m.key}
                  className={`p-4 ${idx > 0 ? 'border-t border-outline-variant' : ''}`}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-24 shrink-0">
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
                      barHeight={110}
                      showValues
                    />
                  </div>
                  <div className="font-label text-[11px] font-medium text-on-surface-variant mt-2">
                    Goal {m.goal} g · {m.onTargetCount} of 7 days on target
                  </div>
                </div>
              ))}
            </article>
          </div>
        )}

        {/* WORKOUTS TAB */}
        {progressTab === 'workouts' && (
          <div className="flex flex-col gap-3 max-w-md lg:max-w-2xl mx-auto">
            <article className="rounded-[20px] bg-surface border border-outline-variant p-4 overflow-hidden">
              <h2 className="font-title text-lg font-semibold text-on-surface mb-4">
                Active minutes
              </h2>
              <div className="flex items-center gap-4">
                <div className="w-24 shrink-0">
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
                  color="#C2E846"
                  barHeight={150}
                  showValues
                />
              </div>

              <div className="grid grid-cols-3 border-t border-outline-variant pt-4 mt-4 text-center">
                <div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-on-surface">
                    {sevenDaySeries.activeWorkoutsCount}
                  </div>
                  <div className="font-label text-[11px] text-on-surface-variant">Workouts</div>
                </div>
                <div className="border-x border-outline-variant">
                  <div className="font-mono text-sm font-semibold tabular-nums text-on-surface">
                    {sevenDaySeries.totalVolumeKg > 0
                      ? `${sevenDaySeries.totalVolumeKg.toLocaleString()} kg`
                      : `${sevenDaySeries.totalWorkMin} min`}
                  </div>
                  <div className="font-label text-[11px] text-on-surface-variant">
                    {sevenDaySeries.totalVolumeKg > 0 ? 'Volume' : 'Active time'}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-on-surface">
                    {sevenDaySeries.totalWorkKcal.toLocaleString()}
                  </div>
                  <div className="font-label text-[11px] text-on-surface-variant">kcal burned</div>
                </div>
              </div>
            </article>

            <div className="flex items-center justify-between pt-2">
              <h2 className="font-title text-lg font-semibold text-on-surface">Personal records</h2>
              <button
                type="button"
                onClick={() =>
                  navigateTo('activity', { activityTab: 'exercises', returnTo: 'progress' })
                }
                className="font-label text-xs font-semibold text-[#0062CC] hover:underline"
              >
                All lifts
              </button>
            </div>

            {trackedExercises.map((pr) => (
              <button
                key={pr.id}
                type="button"
                onClick={() =>
                  navigateTo('activity', { activityTab: 'exercises', returnTo: 'progress' })
                }
                className="w-full rounded-[20px] bg-surface border border-outline-variant px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-lg bg-surface-container-low border border-outline-variant flex items-center justify-center shrink-0">
                    <Trophy className="w-[18px] h-[18px] text-on-surface" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-title text-[15px] font-semibold text-on-surface truncate">
                      {pr.name}
                    </div>
                    <div className="font-label text-[11px] text-on-surface-variant truncate">
                      {pr.bestText}
                    </div>
                  </div>
                </div>
                <span className="font-mono text-sm font-semibold tabular-nums text-on-surface shrink-0">
                  {pr.rmText}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* WEIGHT TAB */}
        {progressTab === 'weight' && (
          <div className="flex flex-col gap-3 max-w-md lg:max-w-2xl mx-auto">
            <div className="flex gap-2" role="group" aria-label="Time range">
              {WEIGHT_RANGES.map((r) => {
                const pressed = r === weightRangeChip;
                return (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={pressed}
                    onClick={() => setWeightRangeChip(r)}
                    className={`px-3.5 py-1.5 rounded-full border font-label text-xs font-semibold transition-colors ${
                      pressed
                        ? 'bg-brand-lime border-outline-variant text-on-surface'
                        : 'bg-surface-container-low border-outline-variant text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {r}
                  </button>
                );
              })}
            </div>

            <article className="rounded-[20px] bg-surface border border-outline-variant p-4 overflow-hidden">
              <div className="font-label text-[11px] font-medium text-on-surface-variant">
                Weight
              </div>
              <div className="flex items-baseline justify-between mb-4">
                <div className="flex items-baseline gap-1">
                  <span className="font-headline text-[32px] leading-[36px] tracking-[-0.5px] font-bold tabular-nums text-on-surface">
                    {latestWeight.toFixed(1)}
                  </span>
                  <span className="font-label text-xs font-semibold text-on-surface-variant">
                    kg
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-brand-lime/25 border border-brand-lime/60 text-brand-green font-mono text-xs font-semibold tabular-nums">
                  {weightTabDelta <= 0 ? (
                    <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{Math.abs(weightTabDelta).toFixed(1)} kg</span>
                </span>
              </div>

              <WeightSparkline
                values={filteredWeightSeries.map((w) => w.weight)}
                goalKg={goals.weightGoalKg}
                width={300}
                height={120}
              />

              <div className="flex justify-between font-label text-[11px] font-medium text-on-surface-variant mt-1">
                {filteredWeightSeries.map((entry) => (
                  <span key={entry.id}>{entry.shortDate}</span>
                ))}
              </div>

              <div className="grid grid-cols-3 border-t border-outline-variant pt-4 mt-4 text-center">
                <div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-on-surface">
                    {weightTabStart.toFixed(1)}
                  </div>
                  <div className="font-label text-[11px] text-on-surface-variant">Start</div>
                </div>
                <div className="border-x border-outline-variant">
                  <div className="font-mono text-sm font-semibold tabular-nums text-on-surface">
                    {goals.weightGoalKg.toFixed(1)}
                  </div>
                  <div className="font-label text-[11px] text-on-surface-variant">Goal</div>
                </div>
                <div>
                  <div className="font-mono text-sm font-semibold tabular-nums text-on-surface">
                    {toGoKg.toFixed(1)}
                  </div>
                  <div className="font-label text-[11px] text-on-surface-variant">To go</div>
                </div>
              </div>

              {LogWeightStrip}
            </article>

            <h2 className="font-title text-lg font-semibold text-on-surface pt-2">Measurements</h2>
            {measurements.map((m) => {
              const Icon = measurementIcon(m.id);
              const deltaSign = m.delta > 0 ? '+' : '';
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setEditingMeasurement(m);
                    setMeasurementDraft(m.value.toFixed(1));
                  }}
                  className="w-full rounded-[20px] bg-surface border border-outline-variant px-4 py-3 flex items-center justify-between hover:bg-surface-container-low transition-colors text-left"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-lg bg-surface-container-low border border-outline-variant flex items-center justify-center">
                      <Icon className="w-[18px] h-[18px] text-on-surface" aria-hidden="true" />
                    </span>
                    <span className="font-title text-[15px] font-semibold text-on-surface">
                      {m.label}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-2.5">
                    <span
                      className={`font-label text-xs font-semibold tabular-nums ${
                        m.delta <= 0 ? 'text-brand-green' : 'text-on-surface-variant'
                      }`}
                    >
                      {deltaSign}
                      {m.delta.toFixed(1)}
                    </span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-on-surface">
                      {m.value.toFixed(1)} {m.unit}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* PHOTOS TAB */}
        {progressTab === 'photos' && (
          <div className="flex flex-col gap-3 max-w-md lg:max-w-2xl mx-auto">
            <article className="rounded-[20px] bg-surface border border-outline-variant p-4 overflow-hidden">
              <div className="flex items-baseline justify-between mb-4">
                <h2 className="font-title text-lg font-semibold text-on-surface">Compare</h2>
                <span className="font-label text-[11px] font-medium text-on-surface-variant">
                  Drag to compare
                </span>
              </div>

              <div className="relative aspect-[4/5] rounded-2xl overflow-hidden border border-outline-variant select-none">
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
                      <stop offset="100%" stopColor="#C2E846" />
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

                <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-surface text-on-surface font-mono text-xs font-semibold shadow-sm pointer-events-none">
                  {compareBefore
                    ? `${formatShortDayMonth(compareBefore.dateISO)} · ${compareBefore.weight.toFixed(1)} kg`
                    : `${startWeightKg.toFixed(1)} kg`}
                </span>
                <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-on-surface text-surface font-mono text-xs font-semibold shadow-sm pointer-events-none">
                  {compareAfter
                    ? `${compareAfter.dateISO === todayISO ? 'Today' : formatShortDayMonth(compareAfter.dateISO)} · ${compareAfter.weight.toFixed(1)} kg`
                    : `Today · ${latestWeight.toFixed(1)} kg`}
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
                    {entry.photoDataUrl ? (
                      <img
                        src={entry.photoDataUrl}
                        alt={`Check-in ${formatShortDayMonth(entry.dateISO)}`}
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

      {/* Measurement Quick Edit Modal */}
      {editingMeasurement && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-measurement-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setEditingMeasurement(null)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-surface border border-outline-variant p-6 flex flex-col gap-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="edit-measurement-title"
                className="font-headline text-xl font-bold text-on-surface"
              >
                Update {editingMeasurement.label}
              </h2>
              <button
                type="button"
                onClick={() => setEditingMeasurement(null)}
                aria-label="Close"
                className="w-9 h-9 rounded-full border border-outline-variant flex items-center justify-center text-on-surface"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSaveMeasurement} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-xs font-semibold text-on-surface-variant">
                  Value ({editingMeasurement.unit})
                </span>
                <input
                  type="number"
                  step="0.1"
                  min={1}
                  max={300}
                  value={measurementDraft}
                  onChange={(e) => setMeasurementDraft(e.target.value)}
                  required
                  className="w-full rounded-xl border border-outline-variant bg-surface-container-low px-4 py-2.5 font-mono text-lg font-semibold text-on-surface tabular-nums focus:outline-none focus:border-primary"
                />
              </label>
              <button
                type="submit"
                className="w-full rounded-full bg-primary text-on-primary py-3 font-label text-sm font-semibold hover:bg-secondary active:scale-[0.98] transition-all"
              >
                Save {editingMeasurement.label.toLowerCase()}
              </button>
            </form>
          </div>
        </div>
      )}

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
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-surface border border-outline-variant p-6 flex flex-col gap-4 shadow-2xl"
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
                  {selectedCheckIn.weight.toFixed(1)} kg
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCheckInId(null)}
                aria-label="Close"
                className="w-9 h-9 rounded-full border border-outline-variant flex items-center justify-center text-on-surface"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="aspect-[4/5] rounded-2xl bg-surface-container-low border border-outline-variant overflow-hidden flex items-center justify-center">
              {selectedCheckIn.photoDataUrl ? (
                <img
                  src={selectedCheckIn.photoDataUrl}
                  alt={`Check-in ${selectedCheckIn.dateISO}`}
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
