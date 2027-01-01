import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  Footprints,
  Lock,
  Share2,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import type { CoachClient } from '../../types/coach';
import { estimateStepsForSession } from '../../utils/outdoorMetrics';
import { CoachShareProgressModal } from './CoachShareProgressModal';

type WeightRangeKey = '7d' | '30d' | '90d';
type NutritionTrendKey = 'protein' | 'kcal' | 'water';

interface CoachClientProgressViewProps {
  client: CoachClient;
  coachName: string;
  coachAvatarUrl?: string;
  onBack: () => void;
  onOpenWorkoutLog: () => void;
  onMarkReviewed: (clientId: string) => void;
  onRequestPhoto: (clientId: string) => void;
  onShowToast: (msg: string) => void;
}

export function CoachClientProgressView({
  client,
  coachName,
  coachAvatarUrl,
  onBack,
  onOpenWorkoutLog,
  onMarkReviewed,
  onRequestPhoto,
  onShowToast,
}: CoachClientProgressViewProps) {
  const [range, setRange] = useState<WeightRangeKey>('7d');
  const [trendMetric, setTrendMetric] = useState<NutritionTrendKey>('protein');
  const [selectedTrendIdx, setSelectedTrendIdx] = useState<number | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [failedPhotoUrls, setFailedPhotoUrls] = useState<Record<string, boolean>>({});

  const stats = useMemo(() => {
    const startKg =
      client.startWeightKg ??
      client.weightHistory7d[0]?.weightKg ??
      client.currentWeightKg;
    const isGain = client.targetWeightKg > startKg;
    const totalDiff = Math.abs(startKg - client.targetWeightKg);
    const achievedDiff = isGain
      ? Math.max(0, client.currentWeightKg - startKg)
      : Math.max(0, startKg - client.currentWeightKg);
    const hasWeight = client.currentWeightKg > 0 && client.targetWeightKg > 0;
    const pctToGoal = hasWeight
      ? totalDiff > 0.1
        ? achievedDiff > 0
          ? Math.min(100, Math.max(4, Math.round((achievedDiff / totalDiff) * 100)))
          : 0
        : 100
      : 0;
    const remainingKg = hasWeight
      ? Math.max(0, Math.abs(client.currentWeightKg - client.targetWeightKg))
      : 0;

    const loggedDays = client.days7.filter((d) => d.meals.some((m) => m.kcal > 0));
    const denom = Math.max(1, loggedDays.length);
    const avgKcal = Math.round(
      loggedDays.reduce((s, d) => s + d.meals.reduce((ms, m) => ms + m.kcal, 0), 0) / denom
    );
    const avgProtein = Math.round(
      loggedDays.reduce((s, d) => s + d.meals.reduce((ms, m) => ms + m.protein, 0), 0) / denom
    );
    const avgCarbs = Math.round(
      loggedDays.reduce((s, d) => s + d.meals.reduce((ms, m) => ms + m.carbs, 0), 0) / denom
    );
    const avgFat = Math.round(
      loggedDays.reduce((s, d) => s + d.meals.reduce((ms, m) => ms + m.fat, 0), 0) / denom
    );
    const avgFibre = Math.round(
      loggedDays.reduce((s, d) => s + d.meals.reduce((ms, m) => ms + (m.fibre ?? 0), 0), 0) / denom
    );
    const waterLoggedDays = client.days7.filter((d) => d.waterMl > 0);
    const avgWaterL = (
      waterLoggedDays.reduce((s, d) => s + d.waterMl, 0) /
      Math.max(1, waterLoggedDays.length) /
      1000
    ).toFixed(1);

    const dailyNutrition7 = client.days7.map((d) => {
      const kcal = d.meals.reduce((ms, m) => ms + m.kcal, 0);
      const protein = d.meals.reduce((ms, m) => ms + m.protein, 0);
      const carbs = d.meals.reduce((ms, m) => ms + m.carbs, 0);
      const fat = d.meals.reduce((ms, m) => ms + m.fat, 0);
      const fibre = d.meals.reduce((ms, m) => ms + (m.fibre ?? 0), 0);
      const waterMl = d.waterMl ?? 0;
      const logged = kcal > 0;
      const proteinHit =
        logged &&
        client.proteinTarget > 0 &&
        protein >= Math.round(client.proteinTarget * 0.9);
      const kcalHit =
        logged &&
        client.kcalTarget > 0 &&
        kcal >= Math.round(client.kcalTarget * 0.85) &&
        kcal <= Math.round(client.kcalTarget * 1.1);
      const waterHit =
        waterMl > 0 &&
        client.waterTargetMl > 0 &&
        waterMl >= Math.round(client.waterTargetMl * 0.85);
      return {
        dateISO: d.dateISO,
        shortDate: d.shortDate,
        weekdayInitial: d.weekdayShort[0],
        logged,
        kcal,
        protein,
        carbs,
        fat,
        fibre,
        waterMl,
        proteinHit,
        kcalHit,
        waterHit,
      };
    });
    const proteinHitDays = dailyNutrition7.filter((d) => d.proteinHit).length;
    const kcalHitDays = dailyNutrition7.filter((d) => d.kcalHit).length;
    const waterHitDays = dailyNutrition7.filter((d) => d.waterHit).length;

    const workoutsDone = client.days7.filter((d) => Boolean(d.workout)).length;
    const plannedWorkouts = client.weeklySchedule.filter((s) => !s.isRest).length;
    const weeklyVolKg = client.days7.reduce(
      (s, d) => s + (d.workout?.totalVolumeKg ?? 0),
      0
    );
    const totalWorkoutMin = client.days7.reduce(
      (s, d) => s + (d.workout?.durationMinutes ?? 0),
      0
    );
    const totalWorkoutKcal = client.days7.reduce(
      (s, d) => s + (d.workout?.caloriesBurned ?? 0),
      0
    );

    const topPrs = [
      ...client.trackedPrs.filter((p) => p.isTopPr),
      ...client.trackedPrs.filter((p) => !p.isTopPr),
    ].slice(0, 3);

    const stepsGoal =
      typeof client.dailyStepsGoal === 'number' && client.dailyStepsGoal >= 1000
        ? client.dailyStepsGoal
        : 8000;
    const distanceGoalKm =
      typeof client.dailyDistanceGoalKm === 'number' && client.dailyDistanceGoalKm >= 0.5
        ? client.dailyDistanceGoalKm
        : 5;
    const weeklyOutdoorGoal =
      typeof client.weeklyOutdoorDays === 'number' && client.weeklyOutdoorDays >= 1
        ? Math.min(7, client.weeklyOutdoorDays)
        : 4;

    const todayISO = client.days7[client.days7.length - 1]?.dateISO ?? '';
    const weekDates = new Set(client.days7.map((d) => d.dateISO));
    const outdoorList = client.outdoorSessions ?? [];
    const weekOutdoorSessions = outdoorList.filter((s) => weekDates.has(s.dateISO));
    const todayOutdoorSessions = weekOutdoorSessions.filter((s) => s.dateISO === todayISO);

    const todaySteps = todayOutdoorSessions.reduce(
      (sum, s) => sum + estimateStepsForSession(s, null),
      0
    );
    const todayDistanceKm = todayOutdoorSessions.reduce((sum, s) => sum + s.distanceKm, 0);
    const weekSteps = weekOutdoorSessions.reduce(
      (sum, s) => sum + estimateStepsForSession(s, null),
      0
    );
    const weekDistanceKm = weekOutdoorSessions.reduce((sum, s) => sum + s.distanceKm, 0);
    const weekOutdoorCalories = weekOutdoorSessions.reduce(
      (sum, s) => sum + s.caloriesBurned,
      0
    );
    const weekOutdoorMin = Math.round(
      weekOutdoorSessions.reduce((sum, s) => sum + s.durationSeconds, 0) / 60
    );
    const totalActiveMin = totalWorkoutMin + weekOutdoorMin;
    const totalActiveKcal = totalWorkoutKcal + weekOutdoorCalories;
    const activeOutdoorDateSet = new Set(weekOutdoorSessions.map((s) => s.dateISO));
    const activeOutdoorDays = activeOutdoorDateSet.size;
    const avgDailySteps7d = Math.round(weekSteps / Math.max(1, client.days7.length));
    const avgDailyDist7d = weekDistanceKm / Math.max(1, client.days7.length);
    const outdoorByDay = client.days7.map((d) => {
      const daySessions = weekOutdoorSessions.filter((s) => s.dateISO === d.dateISO);
      const daySteps = daySessions.reduce(
        (sum, s) => sum + estimateStepsForSession(s, null),
        0
      );
      const dayDistKm = daySessions.reduce((sum, s) => sum + s.distanceKm, 0);
      return {
        dateISO: d.dateISO,
        weekdayInitial: d.weekdayShort[0],
        active: daySessions.length > 0,
        hitGoal: daySteps >= stepsGoal || dayDistKm >= distanceGoalKm,
        steps: daySteps,
        distanceKm: dayDistKm,
      };
    });

    return {
      hasWeight,
      startKg,
      isGain,
      achievedDiff,
      remainingKg,
      pctToGoal,
      loggedDaysCount: loggedDays.length,
      waterLoggedDaysCount: waterLoggedDays.length,
      avgKcal,
      avgProtein,
      avgCarbs,
      avgFat,
      avgFibre,
      avgWaterL,
      dailyNutrition7,
      proteinHitDays,
      kcalHitDays,
      waterHitDays,
      workoutsDone,
      plannedWorkouts,
      weeklyVolKg,
      totalWorkoutMin,
      totalWorkoutKcal,
      totalActiveMin,
      totalActiveKcal,
      topPrs,
      outdoor: {
        stepsGoal,
        distanceGoalKm,
        weeklyOutdoorGoal,
        todaySteps,
        todayDistanceKm,
        weekDistanceKm,
        weekOutdoorCalories,
        weekOutdoorMin,
        activeOutdoorDays,
        avgDailySteps7d,
        avgDailyDist7d,
        sessionsCount: weekOutdoorSessions.length,
        outdoorByDay,
      },
    };
  }, [client]);

  const weightChart = useMemo(() => {
    const valid7 = client.weightHistory7d.filter(
      (w) => Number.isFinite(w.weightKg) && w.weightKg > 0
    );

    if (range !== '7d') {
      return {
        hasEnoughData: false,
        emptyTitle: `${range.toUpperCase()} trend history not synced yet`,
        emptyBody:
          'Only the last 7 days of weight check-ins are currently synced for this client.',
        delta: 0,
        labels: [] as string[],
        coords: [] as Array<readonly [number, number]>,
        lineD: '',
        areaD: '',
        lastCoord: [0, 0] as const,
      };
    }

    if (valid7.length < 2) {
      return {
        hasEnoughData: false,
        emptyTitle:
          valid7.length === 1 || client.currentWeightKg > 0
            ? 'More weight entries needed'
            : 'No weight entries yet',
        emptyBody: `Trend chart appears after ${client.name.split(' ')[0]} logs at least 2 weight check-ins in the last 7 days.`,
        delta: 0,
        labels: [] as string[],
        coords: [] as Array<readonly [number, number]>,
        lineD: '',
        areaD: '',
        lastCoord: [0, 0] as const,
      };
    }

    const series = valid7.map((w) => w.weightKg);
    const labels = valid7.map((w, idx) =>
      idx === valid7.length - 1 ? 'Latest' : w.label || w.dateISO.slice(5)
    );

    const delta = Number((series[series.length - 1] - series[0]).toFixed(1));
    const width = 320;
    const topY = 14;
    const bottomY = 78;
    const minVal = Math.min(...series) - 0.4;
    const maxVal = Math.max(...series) + 0.4;
    const span = Math.max(0.8, maxVal - minVal);

    const coords = series.map((val, idx) => {
      const x = 8 + (idx / (series.length - 1)) * (width - 16);
      const y = bottomY - ((val - minVal) / span) * (bottomY - topY);
      return [x, y] as const;
    });

    const lineD = coords
      .map(([x, y], idx) => `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`)
      .join(' ');
    const areaD = `${lineD} L ${coords[coords.length - 1][0].toFixed(1)} 88 L ${coords[0][0].toFixed(1)} 88 Z`;
    const lastCoord = coords[coords.length - 1];

    return {
      hasEnoughData: true,
      emptyTitle: '',
      emptyBody: '',
      delta,
      labels,
      coords,
      lineD,
      areaD,
      lastCoord,
    };
  }, [client.currentWeightKg, client.name, client.weightHistory7d, range]);

  const photos = client.progressPhotos ?? [];
  const weekText = client.weekLabel || '';
  const totalWeeks = client.totalWeeks || 0;

  const activeTrend = useMemo(() => {
    const isWater = trendMetric === 'water';
    const isKcal = trendMetric === 'kcal';
    const target = isWater
      ? client.waterTargetMl
      : isKcal
      ? client.kcalTarget
      : client.proteinTarget;
    const hitCount = isWater
      ? stats.waterHitDays
      : isKcal
      ? stats.kcalHitDays
      : stats.proteinHitDays;
    const loggedCount = isWater ? stats.waterLoggedDaysCount : stats.loggedDaysCount;
    const values = stats.dailyNutrition7.map((d) =>
      isWater ? d.waterMl : isKcal ? d.kcal : d.protein
    );
    const maxVal = Math.max(...values, 0);
    const scaleMax = Math.max(target > 0 ? target * 1.18 : 0, maxVal * 1.12, 1);
    const targetPct =
      target > 0 ? Math.min(90, Math.max(8, (target / scaleMax) * 100)) : null;

    const formatVal = (v: number) => {
      if (isWater) return `${(v / 1000).toFixed(1)} L`;
      if (isKcal) return `${Math.round(v).toLocaleString()} kcal`;
      return `${Math.round(v)}g`;
    };

    const avgLabel = isWater
      ? `${stats.avgWaterL} L`
      : isKcal
      ? `${stats.avgKcal.toLocaleString()} kcal`
      : `${stats.avgProtein}g`;

    const hitBarClass = isWater
      ? 'bg-brand-blue'
      : isKcal
      ? 'bg-brand-green'
      : 'bg-macro-protein';
    const partialBarClass = isWater
      ? 'bg-brand-sky/55'
      : isKcal
      ? 'bg-brand-coral/60'
      : 'bg-macro-protein/45';

    return {
      isWater,
      isKcal,
      target,
      hitCount,
      loggedCount,
      scaleMax,
      targetPct,
      formatVal,
      avgLabel,
      hitBarClass,
      partialBarClass,
      days: stats.dailyNutrition7.map((d, idx) => {
        const val = values[idx];
        const hit = isWater ? d.waterHit : isKcal ? d.kcalHit : d.proteinHit;
        const hasEntry = isWater ? d.waterMl > 0 : d.logged;
        const pct = hasEntry ? Math.max(8, Math.min(100, (val / scaleMax) * 100)) : 0;
        return {
          ...d,
          val,
          hit,
          hasEntry,
          pct,
        };
      }),
    };
  }, [client.kcalTarget, client.proteinTarget, client.waterTargetMl, stats, trendMetric]);

  const selectedTrendDay =
    selectedTrendIdx !== null ? activeTrend.days[selectedTrendIdx] ?? null : null;

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col">
      <div className="w-full max-w-md lg:max-w-4xl mx-auto flex-1 flex flex-col">
        {/* Contextual Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-outline-variant/70">
          <div className="justify-self-start min-w-11">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to client detail"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="justify-self-center flex flex-col items-center text-center min-w-0 max-w-full">
            <h1 className="font-title text-[17px] font-semibold text-on-surface truncate leading-tight max-w-full">
              Client Progress
            </h1>
            <span className="font-label text-xs font-medium text-on-surface-variant truncate max-w-full">
              {client.name}
            </span>
          </div>

          <span
            className={`justify-self-end text-right font-label text-xs font-semibold whitespace-nowrap max-w-[96px] truncate ${
              client.status === 'review'
                ? 'text-brand-coral'
                : client.status === 'ontrack'
                ? 'text-brand-green'
                : 'text-on-surface-variant'
            }`}
          >
            {client.statusLabel}
          </span>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.75rem,env(safe-area-inset-bottom))] flex flex-col gap-3.5">
          {/* Goal & Phase Summary Card */}
          <section
            aria-label="Client fitness goal"
            className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                  {client.goalLabel.split('·')[0].trim()}
                </span>
                {weekText && (
                  <>
                    <span className="text-on-surface-variant/40">·</span>
                    <span className="font-label text-xs text-on-surface-variant whitespace-nowrap">
                      {totalWeeks > 0 ? `${weekText} of ${totalWeeks}` : weekText}
                    </span>
                  </>
                )}
              </div>
              <span className="font-mono text-xs font-semibold text-primary tabular-nums shrink-0">
                {stats.hasWeight ? `${stats.pctToGoal}% to goal` : 'No weight logged'}
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="w-full h-2 rounded-full bg-surface-container-high overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${stats.pctToGoal}%` }}
                />
              </div>
              <div className="flex items-center justify-between font-label text-xs text-on-surface-variant tabular-nums">
                <span>
                  {stats.hasWeight
                    ? `${stats.achievedDiff.toFixed(1)} kg ${stats.isGain ? 'gained' : 'lost'}`
                    : '—'}
                </span>
                <span>
                  {stats.hasWeight
                    ? `${stats.remainingKg.toFixed(1)} kg remaining`
                    : 'Waiting for weight entry'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-3 border-t border-outline-variant/60">
              <div className="flex flex-col">
                <span className="font-label text-[11px] text-on-surface-variant">Start</span>
                <span className="font-mono text-[15px] font-semibold text-on-surface tabular-nums">
                  {stats.startKg > 0 ? `${stats.startKg.toFixed(1)} kg` : 'Not set'}
                </span>
              </div>
              <div className="flex flex-col items-center">
                <span className="font-label text-[11px] text-on-surface-variant">Current</span>
                <span className="font-mono text-[15px] font-semibold text-brand-green tabular-nums">
                  {client.currentWeightKg > 0
                    ? `${client.currentWeightKg.toFixed(1)} kg`
                    : 'Not set'}
                </span>
              </div>
              <div className="flex flex-col items-end">
                <span className="font-label text-[11px] text-on-surface-variant">Target</span>
                <span className="font-mono text-[15px] font-semibold text-on-surface tabular-nums">
                  {client.targetWeightKg > 0
                    ? `${client.targetWeightKg.toFixed(1)} kg`
                    : 'Not set'}
                </span>
              </div>
            </div>
          </section>

          {/* Weight Trend Chart Card */}
          <section
            aria-label="Weight trend"
            className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-xs font-medium text-on-surface-variant">
                  Weight Tracking
                </span>
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="font-headline text-xl font-bold text-on-surface tabular-nums">
                    {client.currentWeightKg > 0
                      ? `${client.currentWeightKg.toFixed(1)} kg`
                      : 'Not set'}
                  </span>
                  {weightChart.hasEnoughData && (
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        (stats.isGain ? weightChart.delta >= 0 : weightChart.delta <= 0)
                          ? 'text-brand-green'
                          : 'text-brand-coral'
                      }`}
                    >
                      {weightChart.delta > 0 ? '+' : ''}
                      {weightChart.delta.toFixed(1)} kg / 7d
                    </span>
                  )}
                </div>
              </div>

              <div
                className="inline-flex rounded-full bg-surface-container-low p-0.5 border border-outline-variant/70 shrink-0"
                role="group"
                aria-label="Weight timeframe"
              >
                {(['7d', '30d', '90d'] as const).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setRange(key)}
                    className={`min-h-[44px] px-2.5 sm:px-3 py-1 rounded-full font-label text-xs font-semibold uppercase transition-colors ${
                      range === key
                        ? 'bg-primary text-on-primary'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {key}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 border-t border-outline-variant/60">
              {weightChart.hasEnoughData ? (
                <>
                  <svg
                    viewBox="0 0 320 92"
                    className="w-full h-24 overflow-visible"
                    role="img"
                    aria-label="Body weight trend chart"
                  >
                    <defs>
                      <linearGradient id="coachWeightFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#15803D" stopOpacity="0.18" />
                        <stop offset="100%" stopColor="#15803D" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>
                    <line
                      x1="0"
                      y1="24"
                      x2="320"
                      y2="24"
                      stroke="#E2E4E9"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                    <line
                      x1="0"
                      y1="56"
                      x2="320"
                      y2="56"
                      stroke="#E2E4E9"
                      strokeDasharray="4 4"
                      strokeWidth="1"
                    />
                    <path d={weightChart.areaD} fill="url(#coachWeightFill)" />
                    <path
                      d={weightChart.lineD}
                      fill="none"
                      stroke="#15803D"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {weightChart.coords.map(([cx, cy], idx) => (
                      <circle
                        key={idx}
                        cx={cx}
                        cy={cy}
                        r={idx === weightChart.coords.length - 1 ? 4.5 : 2.5}
                        fill={idx === weightChart.coords.length - 1 ? '#15803D' : '#FFFFFF'}
                        stroke="#15803D"
                        strokeWidth={idx === weightChart.coords.length - 1 ? 2 : 1.5}
                      />
                    ))}
                  </svg>

                  <div className="flex items-center justify-between text-on-surface-variant font-label text-[11px] pt-1">
                    {weightChart.labels.map((lbl, idx) => (
                      <span
                        key={`${lbl}-${idx}`}
                        className={
                          idx === weightChart.labels.length - 1
                            ? 'text-on-surface font-semibold'
                            : undefined
                        }
                      >
                        {lbl}
                      </span>
                    ))}
                  </div>
                </>
              ) : (
                <div className="rounded-2xl bg-surface-container-low border border-dashed border-outline-variant py-6 px-4 text-center flex flex-col items-center gap-1">
                  <span className="font-title text-sm font-semibold text-on-surface">
                    {weightChart.emptyTitle}
                  </span>
                  <span className="font-body text-xs text-on-surface-variant">
                    {weightChart.emptyBody}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* Daily Average Intake & Outdoor Goals Progress (Above Progress Photos) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 items-start">
            {/* Daily Average Intake + 7-Day Weekly Trend */}
            <section
              aria-label="Weekly macro averages and trends"
              className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex flex-col min-w-0">
                  <h2 className="font-title text-[16px] font-semibold text-on-surface leading-tight">
                    Daily Average Intake
                  </h2>
                  {client.sharedNutrition && (
                    <span className="font-label text-[11px] text-on-surface-variant tabular-nums">
                      7-day avg across {stats.loggedDaysCount} logged{' '}
                      {stats.loggedDaysCount === 1 ? 'day' : 'days'}
                    </span>
                  )}
                </div>
                {client.sharedNutrition && (
                  <span className="font-mono text-xs font-semibold text-on-surface-variant tabular-nums shrink-0 text-right">
                    {client.kcalTarget > 0
                      ? `${stats.avgKcal.toLocaleString()} / ${client.kcalTarget.toLocaleString()} kcal`
                      : `${stats.avgKcal.toLocaleString()} kcal`}
                  </span>
                )}
              </div>

              {!client.sharedNutrition ? (
                <div className="rounded-2xl bg-surface-container-low border border-dashed border-outline-variant p-4 text-center flex flex-col items-center gap-1">
                  <Lock className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                  <span className="font-title text-xs font-semibold text-on-surface">
                    Nutrition data is private
                  </span>
                  <span className="font-body text-[11px] text-on-surface-variant">
                    {client.name.split(' ')[0]} hasn&apos;t enabled nutrition log sharing yet.
                  </span>
                </div>
              ) : (
                <>
                  <div className="flex flex-col gap-2.5">
                    {[
                      {
                        label: 'Protein',
                        val: stats.avgProtein,
                        target: client.proteinTarget,
                        barClass: 'bg-macro-protein',
                      },
                      {
                        label: 'Carbs',
                        val: stats.avgCarbs,
                        target: client.carbsTarget,
                        barClass: 'bg-macro-carbs',
                      },
                      {
                        label: 'Fat',
                        val: stats.avgFat,
                        target: client.fatTarget,
                        barClass: 'bg-macro-fat',
                      },
                      {
                        label: 'Fibre',
                        val: stats.avgFibre,
                        target: client.fibreTarget,
                        barClass: 'bg-brand-green',
                      },
                    ].map((macro) => {
                      const pct =
                        macro.target > 0
                          ? Math.min(100, Math.round((macro.val / macro.target) * 100))
                          : 0;
                      return (
                        <div key={macro.label} className="flex flex-col gap-1">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className={`w-2.5 h-2.5 rounded-full ${macro.barClass} shrink-0`} />
                              <span className="font-label text-xs font-semibold text-on-surface">
                                {macro.label}
                              </span>
                            </div>
                            <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                              {macro.target > 0 ? `${macro.val}g / ${macro.target}g` : `${macro.val}g`}
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                            <div
                              className={`h-full rounded-full ${macro.barClass} transition-all duration-300`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Interactive 7-day trend */}
                  <div className="pt-3 border-t border-outline-variant/60 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="font-label text-xs font-semibold text-on-surface">
                        7-Day Trend
                      </span>
                      <div
                        className="inline-flex rounded-full bg-surface-container-low p-0.5 border border-outline-variant/70"
                        role="group"
                        aria-label="Weekly intake metric"
                      >
                        {(
                          [
                            ['protein', 'Protein'],
                            ['kcal', 'Calories'],
                            ['water', 'Water'],
                          ] as const
                        ).map(([key, label]) => (
                          <button
                            key={key}
                            type="button"
                            onClick={() => {
                              setTrendMetric(key);
                              setSelectedTrendIdx(null);
                            }}
                            className={`min-h-[44px] px-2.5 rounded-full font-label text-[11px] font-semibold transition-colors whitespace-nowrap ${
                              trendMetric === key
                                ? 'bg-primary text-on-primary'
                                : 'text-on-surface-variant hover:text-on-surface'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px] font-label tabular-nums">
                      <span className="text-on-surface-variant truncate">
                        {selectedTrendDay ? (
                          <>
                            <strong className="text-on-surface font-semibold">
                              {selectedTrendDay.shortDate}
                            </strong>
                            {' · '}
                            {selectedTrendDay.hasEntry
                              ? activeTrend.formatVal(selectedTrendDay.val)
                              : 'Not logged'}
                            {activeTrend.target > 0
                              ? ` / ${activeTrend.formatVal(activeTrend.target)}`
                              : ''}
                          </>
                        ) : (
                          <>
                            Avg{' '}
                            <strong className="text-on-surface font-semibold">
                              {activeTrend.avgLabel}
                            </strong>
                            {activeTrend.target > 0
                              ? ` / ${activeTrend.formatVal(activeTrend.target)}`
                              : ''}
                          </>
                        )}
                      </span>
                      <span className="text-on-surface-variant shrink-0">
                        {activeTrend.target > 0 ? (
                          <>
                            <strong className="text-on-surface font-semibold">
                              {activeTrend.hitCount}/7
                            </strong>{' '}
                            on target
                          </>
                        ) : (
                          <>
                            <strong className="text-on-surface font-semibold">
                              {activeTrend.loggedCount}/7
                            </strong>{' '}
                            logged
                          </>
                        )}
                      </span>
                    </div>

                    <div className="relative pt-1">
                      <div className="relative h-24 grid grid-cols-7 gap-1 sm:gap-1.5 items-end">
                        {activeTrend.targetPct !== null && (
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-on-surface/30 z-10"
                            style={{ bottom: `${activeTrend.targetPct}%` }}
                          />
                        )}
                        {activeTrend.days.map((d, idx) => {
                          const isSelected = selectedTrendIdx === idx;
                          const isToday = idx === activeTrend.days.length - 1;
                          return (
                            <button
                              key={d.dateISO}
                              type="button"
                              onClick={() =>
                                setSelectedTrendIdx((prev) => (prev === idx ? null : idx))
                              }
                              aria-label={`${d.shortDate}: ${
                                d.hasEntry ? activeTrend.formatVal(d.val) : 'Not logged'
                              }${d.hit ? ', hit target' : ''}`}
                              aria-pressed={isSelected}
                              className={`relative h-full min-w-0 min-h-[44px] flex flex-col items-center justify-end rounded-lg px-0.5 transition-colors ${
                                isSelected ? 'bg-surface-container-low' : 'hover:bg-surface-container-low/60'
                              }`}
                            >
                              {d.hasEntry ? (
                                <span
                                  className={`w-full max-w-[26px] rounded-t-md transition-all duration-300 ${
                                    d.hit ? activeTrend.hitBarClass : activeTrend.partialBarClass
                                  } ${isSelected ? 'ring-2 ring-primary/40' : ''}`}
                                  style={{ height: `${d.pct}%` }}
                                />
                              ) : (
                                <span
                                  className={`w-full max-w-[26px] h-1.5 rounded-full bg-surface-container-high ${
                                    isToday ? 'ring-1 ring-outline-variant' : ''
                                  }`}
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-7 gap-1 sm:gap-1.5 pt-1.5">
                        {activeTrend.days.map((d, idx) => {
                          const isToday = idx === activeTrend.days.length - 1;
                          const isSelected = selectedTrendIdx === idx;
                          return (
                            <span
                              key={`lbl-${d.dateISO}`}
                              className={`text-center font-label text-[11px] leading-none ${
                                isSelected || isToday
                                  ? 'font-bold text-on-surface'
                                  : 'font-medium text-on-surface-variant'
                              }`}
                            >
                              {d.weekdayInitial}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </section>

            {/* Outdoor Goals & Activity Progress (Read-only — edit lives on main client page) */}
            <section
              aria-label="Outdoor activity progress"
              className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-full bg-brand-green/15 text-brand-green flex items-center justify-center shrink-0">
                  <Footprints className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="flex flex-col min-w-0">
                  <h2 className="font-title text-[15px] sm:text-[16px] font-semibold text-on-surface leading-tight truncate">
                    Outdoor Goals
                  </h2>
                  <span className="font-label text-[11px] text-on-surface-variant truncate tabular-nums">
                    {stats.outdoor.stepsGoal.toLocaleString()} steps ·{' '}
                    {stats.outdoor.distanceGoalKm.toFixed(1)} km ·{' '}
                    {stats.outdoor.weeklyOutdoorGoal} d/wk
                  </span>
                </div>
              </div>

              {!client.sharedWorkouts ? (
                <div className="rounded-2xl bg-surface-container-low border border-dashed border-outline-variant p-3.5 text-center flex flex-col items-center gap-1">
                  <Lock className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                  <span className="font-title text-xs font-semibold text-on-surface">
                    Outdoor activity is private
                  </span>
                  <span className="font-body text-[11px] text-on-surface-variant">
                    {client.name.split(' ')[0]} hasn&apos;t enabled workout &amp; outdoor sharing yet.
                  </span>
                </div>
              ) : (
                <>
                  {/* Steps Progress Bar */}
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-xs font-semibold text-on-surface">
                        Daily steps (today)
                      </span>
                      <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                        {stats.outdoor.todaySteps.toLocaleString()} /{' '}
                        {stats.outdoor.stepsGoal.toLocaleString()}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                      <div
                        className="h-full rounded-full bg-brand-green transition-all duration-300"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (stats.outdoor.todaySteps /
                                Math.max(1, stats.outdoor.stepsGoal)) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Distance Progress Bar */}
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-xs font-semibold text-on-surface">
                        Daily distance (today)
                      </span>
                      <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                        {stats.outdoor.todayDistanceKm.toFixed(1)} /{' '}
                        {stats.outdoor.distanceGoalKm.toFixed(1)} km
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                      <div
                        className="h-full rounded-full bg-brand-blue transition-all duration-300"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (stats.outdoor.todayDistanceKm /
                                Math.max(0.1, stats.outdoor.distanceGoalKm)) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Weekly Outdoor Days + 7-day strip */}
                  <div className="pt-2.5 border-t border-outline-variant/60 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2 font-label text-[11px] text-on-surface-variant tabular-nums">
                      <span>
                        <strong className="text-on-surface font-semibold">
                          {stats.outdoor.activeOutdoorDays}/{stats.outdoor.weeklyOutdoorGoal}
                        </strong>{' '}
                        active days this week
                      </span>
                      <span>
                        {stats.outdoor.weekDistanceKm.toFixed(1)} km ·{' '}
                        {stats.outdoor.avgDailySteps7d.toLocaleString()} avg/d
                      </span>
                    </div>

                    <div className="grid grid-cols-7 gap-1 sm:gap-1.5 min-w-0">
                      {stats.outdoor.outdoorByDay.map((d, idx) => {
                        const isToday = idx === stats.outdoor.outdoorByDay.length - 1;
                        return (
                          <div key={d.dateISO} className="min-w-0 flex flex-col items-center gap-1">
                            <span
                              className={`font-label text-[11px] ${
                                isToday
                                  ? 'font-bold text-on-surface'
                                  : 'font-medium text-on-surface-variant'
                              }`}
                            >
                              {d.weekdayInitial}
                            </span>
                            {d.hitGoal ? (
                              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-brand-green text-white flex items-center justify-center">
                                <Check className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
                              </span>
                            ) : d.active ? (
                              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-brand-green/20 border border-brand-green/50 text-brand-green font-mono text-[10px] font-bold flex items-center justify-center">
                                {d.distanceKm >= 10
                                  ? `${Math.round(d.distanceKm)}`
                                  : d.distanceKm.toFixed(1)}
                              </span>
                            ) : (
                              <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-surface-container-low border border-dashed border-outline-variant font-label text-[11px] text-on-surface-variant flex items-center justify-center">
                                –
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {stats.outdoor.sessionsCount > 0 ? (
                      <div className="pt-2 border-t border-outline-variant/60 flex items-center justify-between gap-2 font-label text-[11px] text-on-surface-variant tabular-nums">
                        <span>
                          {stats.outdoor.sessionsCount}{' '}
                          {stats.outdoor.sessionsCount === 1 ? 'session' : 'sessions'} ·{' '}
                          {stats.outdoor.weekOutdoorMin} min
                        </span>
                        <span className="font-mono font-semibold text-on-surface">
                          {stats.outdoor.weekOutdoorCalories.toLocaleString()} kcal
                        </span>
                      </div>
                    ) : (
                      <p className="font-body text-[11px] text-on-surface-variant text-center pt-0.5">
                        No outdoor walks, runs, or rides logged in the last 7 days yet.
                      </p>
                    )}
                  </div>
                </>
              )}
            </section>
          </div>

          {/* Progress Photos Card (Below Daily Average Intake & Outdoor Goals) */}
          <section
            aria-label="Progress photos"
            className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col min-w-0 flex-1">
                <h2 className="font-title text-[15px] sm:text-[16px] font-semibold text-on-surface leading-tight truncate">
                  Progress Photos
                </h2>
                <span className="font-label text-[11px] text-on-surface-variant truncate">
                  {client.sharedProgressPhotos ? 'Shared by client' : 'Opt-in required'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {client.sharedProgressPhotos ? (
                  <span className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md bg-brand-lime/25 text-primary font-label text-[11px] sm:text-xs font-semibold whitespace-nowrap">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Enabled</span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onRequestPhoto(client.id)}
                    className={`inline-flex items-center gap-1 min-h-[44px] px-2.5 sm:px-3 rounded-full border font-label text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-colors ${
                      client.photoRequested
                        ? 'bg-primary border-primary text-on-primary'
                        : 'bg-surface-container-low border-outline-variant text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    {client.photoRequested ? (
                      <>
                        <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Requested</span>
                      </>
                    ) : (
                      <>
                        <Camera className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        <span>Request</span>
                      </>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setShareOpen(true)}
                  className="inline-flex items-center gap-1 min-h-[44px] px-2.5 sm:px-3 rounded-full bg-primary text-on-primary font-label text-[11px] sm:text-xs font-semibold whitespace-nowrap hover:bg-secondary active:scale-95 transition-all"
                >
                  <Share2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Share</span>
                </button>
              </div>
            </div>

            {photos.length > 0 ? (
              <div
                className={`grid gap-2.5 ${
                  photos.length > 2 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2'
                }`}
              >
                {photos.slice(0, 4).map((photo, idx) => {
                  const imageUrl = photo.imageUrl?.trim() ?? '';
                  const isUnresolved = !imageUrl || imageUrl.startsWith('calothrix-media:');
                  const showFallback = isUnresolved || Boolean(failedPhotoUrls[imageUrl]);
                  return (
                    <div
                      key={photo.id}
                      className="rounded-2xl bg-surface-container-low border border-outline-variant/80 overflow-hidden flex flex-col"
                    >
                      {showFallback ? (
                        <div className="w-full h-36 sm:h-40 px-2 flex flex-col items-center justify-center gap-1.5 bg-surface-container text-center">
                          <Camera className="w-5 h-5 text-on-surface-variant" aria-hidden="true" />
                          <span className="font-label text-[11px] font-medium text-on-surface-variant leading-tight">
                            {isUnresolved ? 'Photo access pending' : 'Photo unavailable'}
                          </span>
                        </div>
                      ) : (
                        <img
                          src={imageUrl}
                          alt={`${client.name} ${photo.label}`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedPhotoUrls((prev) => ({ ...prev, [imageUrl]: true }))
                          }
                          className="w-full h-36 sm:h-40 object-cover"
                        />
                      )}
                      <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                        <span className="font-label text-xs font-semibold text-on-surface truncate">
                          {photo.label}
                        </span>
                        <span
                          className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${
                            idx === 1 ? 'text-brand-green' : 'text-on-surface-variant'
                          }`}
                        >
                          {photo.weightKg > 0 ? `${photo.weightKg.toFixed(1)} kg` : photo.dateLabel}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-2xl bg-surface-container-low border border-dashed border-outline-variant p-4 text-center flex flex-col items-center gap-1.5">
                {!client.sharedProgressPhotos && (
                  <Lock className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                )}
                <span className="font-title text-sm font-semibold text-on-surface">
                  {client.sharedProgressPhotos
                    ? 'No progress photos logged yet'
                    : client.photoRequested
                    ? 'Waiting for photo access approval'
                    : 'Progress photos are private'}
                </span>
                <span className="font-body text-xs text-on-surface-variant">
                  {client.sharedProgressPhotos
                    ? `${client.name.split(' ')[0]} enabled photo visibility. Photos uploaded with weight check-ins will appear here automatically.`
                    : client.photoRequested
                    ? `An access request pop-up was sent to ${client.name.split(' ')[0]}. Photos will appear here once approved in their app or Privacy settings.`
                    : `Tap Request to send a photo-access pop-up to ${client.name.split(' ')[0]}, or Share stats directly.`}
                </span>
              </div>
            )}
          </section>

          {/* Weekly Tracking Summary Grid */}
          <section
            aria-label="Tracking adherence"
            className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 items-stretch"
          >
            <div className="min-w-0 rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-3 sm:p-3.5 flex flex-col justify-between gap-1">
              <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                Protein Hit
              </span>
              <span className="font-headline text-lg sm:text-xl font-bold text-on-surface tabular-nums">
                {client.sharedNutrition ? `${stats.proteinHitDays}/7` : '—'}
              </span>
              <span className="font-label text-[11px] text-on-surface-variant truncate">
                {client.sharedNutrition
                  ? client.proteinTarget > 0
                    ? '≥90% target'
                    : 'No target set'
                  : 'Private'}
              </span>
            </div>

            <div className="min-w-0 rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-3 sm:p-3.5 flex flex-col justify-between gap-1">
              <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                Macros
              </span>
              <span className="font-headline text-lg sm:text-xl font-bold text-on-surface tabular-nums">
                {client.sharedNutrition ? `${stats.loggedDaysCount}/7` : '—'}
              </span>
              <span className="font-label text-[11px] text-on-surface-variant truncate">
                {client.sharedNutrition ? 'Days logged' : 'Private'}
              </span>
            </div>

            <div className="min-w-0 rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-3 sm:p-3.5 flex flex-col justify-between gap-1">
              <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                Hydration
              </span>
              <span className="font-headline text-lg sm:text-xl font-bold text-on-surface tabular-nums">
                {client.sharedNutrition ? `${stats.avgWaterL} L` : '—'}
              </span>
              <span className="font-label text-[11px] text-on-surface-variant truncate tabular-nums">
                {client.sharedNutrition
                  ? client.waterTargetMl > 0
                    ? `of ${(client.waterTargetMl / 1000).toFixed(1)} L avg`
                    : 'Daily avg'
                  : 'Private'}
              </span>
            </div>

            <div className="min-w-0 rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-3 sm:p-3.5 flex flex-col justify-between gap-1">
              <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                Active Burn
              </span>
              <span className="font-headline text-lg sm:text-xl font-bold text-on-surface tabular-nums">
                {client.sharedWorkouts ? `${stats.totalActiveKcal.toLocaleString()}` : '—'}
              </span>
              <span className="font-label text-[11px] text-on-surface-variant truncate tabular-nums">
                {client.sharedWorkouts ? `kcal · ${stats.totalActiveMin} min` : 'Private'}
              </span>
            </div>
          </section>

          {/* Workout Adherence Summary */}
          <section
            aria-label="Workout adherence summary"
            className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col min-w-0">
                <h2 className="font-title text-[16px] font-semibold text-on-surface">
                  Workout Adherence
                </h2>
                <span className="font-label text-xs text-on-surface-variant tabular-nums">
                  {stats.plannedWorkouts > 0
                    ? `${stats.workoutsDone} / ${stats.plannedWorkouts} sessions`
                    : `${stats.workoutsDone} sessions`}{' '}
                  · {stats.weeklyVolKg.toLocaleString()} kg weekly vol
                </span>
                {client.sharedWorkouts && (stats.totalActiveMin > 0 || stats.totalActiveKcal > 0) && (
                  <span className="font-label text-[11px] text-on-surface-variant tabular-nums">
                    {stats.totalActiveMin} min active
                    {stats.outdoor.weekOutdoorMin > 0 && stats.totalWorkoutMin > 0
                      ? ` (${stats.totalWorkoutMin}m gym · ${stats.outdoor.weekOutdoorMin}m outdoor)`
                      : ''}{' '}
                    · {stats.totalActiveKcal.toLocaleString()} kcal
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onOpenWorkoutLog}
                className="min-h-[44px] px-3.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors shrink-0"
              >
                View Log
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 sm:gap-1.5 min-w-0">
              {client.days7.map((d, idx) => {
                const hasWorkout = Boolean(d.workout);
                const isToday = idx === client.days7.length - 1;
                return (
                  <div key={d.dateISO} className="min-w-0 flex flex-col items-center gap-1">
                    <span
                      className={`font-label text-[11px] ${
                        isToday
                          ? 'font-bold text-on-surface'
                          : 'font-medium text-on-surface-variant'
                      }`}
                    >
                      {d.weekdayShort[0]}
                    </span>
                    {hasWorkout ? (
                      <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-primary text-on-primary flex items-center justify-center">
                        <Check className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
                      </span>
                    ) : (
                      <span className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-surface-container-low border border-dashed border-outline-variant font-label text-[11px] font-semibold text-on-surface-variant flex items-center justify-center">
                        R
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {stats.topPrs.length > 0 && (
              <div className="flex flex-col gap-1.5 pt-1">
                {stats.topPrs.map((pr) => (
                  <div
                    key={pr.id}
                    className="rounded-2xl bg-surface-container-low border border-outline-variant/80 px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Trophy className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                      <div className="flex flex-col min-w-0">
                        <span className="font-body text-xs font-medium text-on-surface truncate">
                          {pr.name} · {pr.bestText}
                        </span>
                        {pr.rmText && (
                          <span className="font-label text-[10px] text-on-surface-variant truncate tabular-nums">
                            {pr.rmText}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="font-label text-xs font-bold text-primary shrink-0">
                      PR
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recent Check-ins */}
          <section aria-label="Check-in history" className="flex flex-col gap-2.5">
            <h2 className="font-title text-[16px] font-semibold text-on-surface">
              Recent Check-ins
            </h2>

            <div className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-label text-xs font-semibold text-on-surface">
                  Today{weekText ? ` · ${weekText}` : ''}
                </span>
                {client.status === 'review' ? (
                  <button
                    type="button"
                    onClick={() => onMarkReviewed(client.id)}
                    className="min-h-[44px] px-3.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary transition-colors"
                  >
                    Mark Reviewed
                  </button>
                ) : (
                  <span className="font-label text-xs font-semibold text-brand-green">
                    Reviewed
                  </span>
                )}
              </div>
              <p className="font-body text-sm text-on-surface-variant leading-relaxed">
                {client.lastCheckIn}
              </p>
              {client.coachNote && (
                <p className="font-body text-xs text-on-surface-variant pt-2 border-t border-outline-variant/60">
                  <strong className="text-on-surface font-semibold">Coach note:</strong>{' '}
                  {client.coachNote}
                </p>
              )}
            </div>
          </section>
        </main>
      </div>

      <CoachShareProgressModal
        open={shareOpen}
        client={client}
        coachName={coachName}
        coachAvatarUrl={coachAvatarUrl}
        onClose={() => setShareOpen(false)}
        onShowToast={onShowToast}
      />
    </div>
  );
}
