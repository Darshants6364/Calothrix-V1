import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Droplets,
  Edit3,
  Lock,
} from 'lucide-react';
import { useAndroidBackHandler } from '../../context/CalothrixContext';
import type { CoachClient } from '../../types/coach';

export type IntakeMetricKey = 'protein' | 'carbs' | 'fat' | 'fibre' | 'kcal' | 'water';

interface CoachClientIntakeDetailViewProps {
  client: CoachClient;
  initialMetric?: IntakeMetricKey;
  onBack: () => void;
  onAdjustNutritionPlan?: () => void;
}

const METRIC_META: Record<
  IntakeMetricKey,
  {
    label: string;
    shortLabel: string;
    unit: string;
    hitClass: string;
    partialClass: string;
    dotClass: string;
    textClass: string;
  }
> = {
  protein: {
    label: 'Protein',
    shortLabel: 'Protein',
    unit: 'g',
    hitClass: 'bg-macro-protein',
    partialClass: 'bg-macro-protein/45',
    dotClass: 'bg-macro-protein',
    textClass: 'text-macro-protein-text',
  },
  carbs: {
    label: 'Carbs',
    shortLabel: 'Carbs',
    unit: 'g',
    hitClass: 'bg-macro-carbs',
    partialClass: 'bg-macro-carbs/45',
    dotClass: 'bg-macro-carbs',
    textClass: 'text-macro-carbs-text',
  },
  fat: {
    label: 'Fat',
    shortLabel: 'Fat',
    unit: 'g',
    hitClass: 'bg-macro-fat',
    partialClass: 'bg-macro-fat/45',
    dotClass: 'bg-macro-fat',
    textClass: 'text-macro-fat-text',
  },
  fibre: {
    label: 'Fibre',
    shortLabel: 'Fibre',
    unit: 'g',
    hitClass: 'bg-brand-green',
    partialClass: 'bg-brand-green/40',
    dotClass: 'bg-brand-green',
    textClass: 'text-brand-green',
  },
  kcal: {
    label: 'Calories',
    shortLabel: 'Calories',
    unit: 'kcal',
    hitClass: 'bg-brand-green',
    partialClass: 'bg-brand-coral/60',
    dotClass: 'bg-brand-green',
    textClass: 'text-brand-green',
  },
  water: {
    label: 'Water',
    shortLabel: 'Water',
    unit: 'L',
    hitClass: 'bg-brand-blue',
    partialClass: 'bg-brand-sky/55',
    dotClass: 'bg-brand-blue',
    textClass: 'text-brand-blue',
  },
};

const METRIC_ORDER: IntakeMetricKey[] = [
  'protein',
  'carbs',
  'fat',
  'fibre',
  'kcal',
  'water',
];

function formatMetricValue(key: IntakeMetricKey, raw: number): string {
  if (key === 'water') return `${(raw / 1000).toFixed(1)} L`;
  if (key === 'kcal') return `${Math.round(raw).toLocaleString()} kcal`;
  return `${Math.round(raw)}g`;
}

function getMetricStatus(
  key: IntakeMetricKey,
  value: number,
  target: number,
  hasEntry: boolean
): 'hit' | 'under' | 'over' | 'missed' {
  if (!hasEntry) return 'missed';
  if (target <= 0) return 'hit';
  if (key === 'kcal') {
    if (value < Math.round(target * 0.85)) return 'under';
    if (value > Math.round(target * 1.1)) return 'over';
    return 'hit';
  }
  if (key === 'protein' || key === 'fibre') {
    return value >= Math.round(target * 0.9) ? 'hit' : 'under';
  }
  if (key === 'water') {
    return value >= Math.round(target * 0.85) ? 'hit' : 'under';
  }
  // Carbs & fat: within 80%-115% is considered on target
  if (value < Math.round(target * 0.8)) return 'under';
  if (value > Math.round(target * 1.15)) return 'over';
  return 'hit';
}

export function CoachClientIntakeDetailView({
  client,
  initialMetric = 'protein',
  onBack,
  onAdjustNutritionPlan,
}: CoachClientIntakeDetailViewProps) {
  const [selectedMetric, setSelectedMetric] = useState<IntakeMetricKey>(initialMetric);
  const [selectedDayISO, setSelectedDayISO] = useState<string | null>(null);
  const [expandedDayISO, setExpandedDayISO] = useState<string | null>(
    client.days7[client.days7.length - 1]?.dateISO ?? null
  );

  useAndroidBackHandler(true, () => {
    onBack();
    return true;
  }, 5);

  const weekly = useMemo(() => {
    const days = client.days7.map((d, idx) => {
      const kcal = d.meals.reduce((s, m) => s + m.kcal, 0);
      const protein = d.meals.reduce((s, m) => s + m.protein, 0);
      const carbs = d.meals.reduce((s, m) => s + m.carbs, 0);
      const fat = d.meals.reduce((s, m) => s + m.fat, 0);
      const fibre = d.meals.reduce((s, m) => s + (m.fibre ?? 0), 0);
      const waterMl = d.waterMl ?? 0;
      const logged = kcal > 0;
      const isToday = idx === client.days7.length - 1;
      const kcalStatus = getMetricStatus('kcal', kcal, client.kcalTarget, logged);
      const proteinStatus = getMetricStatus('protein', protein, client.proteinTarget, logged);
      const carbsStatus = getMetricStatus('carbs', carbs, client.carbsTarget, logged);
      const fatStatus = getMetricStatus('fat', fat, client.fatTarget, logged);
      const fibreStatus = getMetricStatus('fibre', fibre, client.fibreTarget, logged);
      const waterStatus = getMetricStatus('water', waterMl, client.waterTargetMl, waterMl > 0);
      return {
        dateISO: d.dateISO,
        weekdayShort: d.weekdayShort,
        weekdayInitial: d.weekdayShort[0],
        shortDate: d.shortDate,
        isToday,
        meals: d.meals.filter((m) => m.kcal > 0 || m.title.trim().length > 0),
        logged,
        kcal,
        protein,
        carbs,
        fat,
        fibre,
        waterMl,
        statuses: {
          kcal: kcalStatus,
          protein: proteinStatus,
          carbs: carbsStatus,
          fat: fatStatus,
          fibre: fibreStatus,
          water: waterStatus,
        },
      };
    });

    const loggedDays = days.filter((d) => d.logged);
    const denom = Math.max(1, loggedDays.length);
    const waterDays = days.filter((d) => d.waterMl > 0);
    const waterDenom = Math.max(1, waterDays.length);

    const totalKcal = loggedDays.reduce((s, d) => s + d.kcal, 0);
    const totalProtein = loggedDays.reduce((s, d) => s + d.protein, 0);
    const totalCarbs = loggedDays.reduce((s, d) => s + d.carbs, 0);
    const totalFat = loggedDays.reduce((s, d) => s + d.fat, 0);
    const totalFibre = loggedDays.reduce((s, d) => s + d.fibre, 0);
    const totalWaterMl = waterDays.reduce((s, d) => s + d.waterMl, 0);

    const avgKcal = Math.round(totalKcal / denom);
    const avgProtein = Math.round(totalProtein / denom);
    const avgCarbs = Math.round(totalCarbs / denom);
    const avgFat = Math.round(totalFat / denom);
    const avgFibre = Math.round(totalFibre / denom);
    const avgWaterMl = Math.round(totalWaterMl / waterDenom);

    const proteinKcal = avgProtein * 4;
    const carbsKcal = avgCarbs * 4;
    const fatKcal = avgFat * 9;
    const macroKcalSum = Math.max(1, proteinKcal + carbsKcal + fatKcal);
    const splitPct = {
      protein: loggedDays.length > 0 ? Math.round((proteinKcal / macroKcalSum) * 100) : 0,
      carbs: loggedDays.length > 0 ? Math.round((carbsKcal / macroKcalSum) * 100) : 0,
      fat:
        loggedDays.length > 0
          ? Math.max(
              0,
              100 -
                Math.round((proteinKcal / macroKcalSum) * 100) -
                Math.round((carbsKcal / macroKcalSum) * 100)
            )
          : 0,
    };

    const hits = {
      kcal: days.filter((d) => d.logged && d.statuses.kcal === 'hit').length,
      protein: days.filter((d) => d.logged && d.statuses.protein === 'hit').length,
      carbs: days.filter((d) => d.logged && d.statuses.carbs === 'hit').length,
      fat: days.filter((d) => d.logged && d.statuses.fat === 'hit').length,
      fibre: days.filter((d) => d.logged && d.statuses.fibre === 'hit').length,
      water: days.filter((d) => d.waterMl > 0 && d.statuses.water === 'hit').length,
    };

    return {
      days,
      daysNewestFirst: days.slice().reverse(),
      loggedCount: loggedDays.length,
      waterLoggedCount: waterDays.length,
      avgs: {
        kcal: avgKcal,
        protein: avgProtein,
        carbs: avgCarbs,
        fat: avgFat,
        fibre: avgFibre,
        water: avgWaterMl,
      },
      totals: {
        kcal: totalKcal,
        protein: totalProtein,
        carbs: totalCarbs,
        fat: totalFat,
        fibre: totalFibre,
        water: totalWaterMl,
      },
      targets: {
        kcal: client.kcalTarget,
        protein: client.proteinTarget,
        carbs: client.carbsTarget,
        fat: client.fatTarget,
        fibre: client.fibreTarget,
        water: client.waterTargetMl,
      },
      hits,
      splitPct,
    };
  }, [client]);

  const activeMeta = METRIC_META[selectedMetric];
  const activeChart = useMemo(() => {
    const target = weekly.targets[selectedMetric];
    const avg = weekly.avgs[selectedMetric];
    const hitCount = weekly.hits[selectedMetric];
    const loggedCount =
      selectedMetric === 'water' ? weekly.waterLoggedCount : weekly.loggedCount;

    const getVal = (d: (typeof weekly.days)[number]) =>
      selectedMetric === 'water' ? d.waterMl : d[selectedMetric];

    const loggedVals = weekly.days
      .filter((d) => (selectedMetric === 'water' ? d.waterMl > 0 : d.logged))
      .map(getVal);

    const maxVal = Math.max(...loggedVals, 0);
    const minVal = loggedVals.length > 0 ? Math.min(...loggedVals) : 0;
    const scaleMax = Math.max(target > 0 ? target * 1.18 : 0, maxVal * 1.12, 1);
    const targetPct =
      target > 0 ? Math.min(88, Math.max(10, (target / scaleMax) * 100)) : null;

    return {
      target,
      avg,
      hitCount,
      loggedCount,
      minVal,
      maxVal,
      hasLogged: loggedVals.length > 0,
      targetPct,
      bars: weekly.days.map((d) => {
        const val = getVal(d);
        const hasEntry = selectedMetric === 'water' ? d.waterMl > 0 : d.logged;
        const status = d.statuses[selectedMetric];
        const pct = hasEntry ? Math.max(8, Math.min(100, (val / scaleMax) * 100)) : 0;
        return {
          dateISO: d.dateISO,
          shortDate: d.shortDate,
          weekdayShort: d.weekdayShort,
          weekdayInitial: d.weekdayInitial,
          isToday: d.isToday,
          val,
          hasEntry,
          status,
          pct,
        };
      }),
    };
  }, [selectedMetric, weekly]);

  const focusedBar =
    selectedDayISO ? activeChart.bars.find((b) => b.dateISO === selectedDayISO) ?? null : null;

  const avgKcalDelta =
    weekly.targets.kcal > 0 && weekly.loggedCount > 0
      ? weekly.avgs.kcal - weekly.targets.kcal
      : null;

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col">
      <div className="w-full max-w-md lg:max-w-4xl mx-auto flex-1 flex flex-col">
        {/* Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-outline-variant/70">
          <div className="justify-self-start min-w-11">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to client progress"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="justify-self-center flex flex-col items-center text-center min-w-0 max-w-full">
            <h1 className="font-title text-[17px] font-semibold text-on-surface truncate leading-tight max-w-full">
              Weekly Intake
            </h1>
            <span className="font-label text-xs font-medium text-on-surface-variant truncate max-w-full">
              {client.name}
            </span>
          </div>

          <span className="justify-self-end font-mono text-xs font-semibold text-on-surface-variant tabular-nums whitespace-nowrap">
            {client.sharedNutrition ? `${weekly.loggedCount}/7 logged` : 'Private'}
          </span>
        </header>

        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] flex flex-col gap-3.5">
          {!client.sharedNutrition ? (
            <section className="rounded-3xl bg-surface border border-dashed border-outline-variant p-8 text-center flex flex-col items-center gap-2">
              <span className="w-11 h-11 rounded-full bg-surface-container-low flex items-center justify-center">
                <Lock className="w-5 h-5 text-on-surface-variant" aria-hidden="true" />
              </span>
              <h2 className="font-title text-base font-semibold text-on-surface">
                Nutrition data is private
              </h2>
              <p className="font-body text-sm text-on-surface-variant max-w-sm">
                {client.name.split(' ')[0]} hasn&apos;t enabled nutrition log sharing yet. Ask
                them to allow sharing from Profile → Privacy to inspect weekly intake here.
              </p>
            </section>
          ) : (
            <>
              {/* Hero Weekly Summary */}
              <section
                aria-label="Weekly intake summary"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-label text-xs font-medium text-on-surface-variant">
                      7-Day Daily Average
                    </span>
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className="font-headline text-2xl font-bold text-on-surface tabular-nums">
                        {weekly.loggedCount > 0
                          ? `${weekly.avgs.kcal.toLocaleString()} kcal`
                          : 'No logs'}
                      </span>
                      {weekly.targets.kcal > 0 && (
                        <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                          / {weekly.targets.kcal.toLocaleString()} target
                        </span>
                      )}
                    </div>
                  </div>

                  {avgKcalDelta !== null && (
                    <span
                      className={`px-2.5 py-1 rounded-full font-mono text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                        Math.abs(avgKcalDelta) <= Math.round(weekly.targets.kcal * 0.1)
                          ? 'bg-brand-green-soft text-brand-green'
                          : 'bg-brand-coral/15 text-macro-protein-text'
                      }`}
                    >
                      {avgKcalDelta > 0 ? '+' : ''}
                      {avgKcalDelta.toLocaleString()} /d
                    </span>
                  )}
                </div>

                {/* Consistency Pills */}
                <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-outline-variant/60">
                  <div className="rounded-2xl bg-surface-container-low px-2.5 py-2 flex flex-col gap-0.5 min-w-0">
                    <span className="font-label text-[11px] text-on-surface-variant truncate">
                      Calories hit
                    </span>
                    <span className="font-mono text-sm font-bold text-on-surface tabular-nums">
                      {weekly.targets.kcal > 0 ? `${weekly.hits.kcal}/7` : '—'}
                    </span>
                  </div>
                  <div className="rounded-2xl bg-surface-container-low px-2.5 py-2 flex flex-col gap-0.5 min-w-0">
                    <span className="font-label text-[11px] text-on-surface-variant truncate">
                      Protein hit
                    </span>
                    <span className="font-mono text-sm font-bold text-on-surface tabular-nums">
                      {weekly.targets.protein > 0 ? `${weekly.hits.protein}/7` : '—'}
                    </span>
                  </div>
                  <div className="rounded-2xl bg-surface-container-low px-2.5 py-2 flex flex-col gap-0.5 min-w-0">
                    <span className="font-label text-[11px] text-on-surface-variant truncate">
                      Water hit
                    </span>
                    <span className="font-mono text-sm font-bold text-on-surface tabular-nums">
                      {weekly.targets.water > 0 ? `${weekly.hits.water}/7` : '—'}
                    </span>
                  </div>
                </div>
              </section>

              {/* Interactive 7-Day Bar Chart */}
              <section
                aria-label="7-day intake trend chart"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
              >
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-title text-[16px] font-semibold text-on-surface">
                      7-Day {activeMeta.label} Breakdown
                    </h2>
                    <span className="font-label text-xs font-semibold text-on-surface-variant tabular-nums shrink-0">
                      {activeChart.target > 0
                        ? `${activeChart.hitCount}/7 on target`
                        : `${activeChart.loggedCount}/7 logged`}
                    </span>
                  </div>

                  {/* Metric Selector */}
                  <div
                    className="grid grid-cols-3 sm:grid-cols-6 gap-1.5"
                    role="group"
                    aria-label="Select intake metric"
                  >
                    {METRIC_ORDER.map((key) => {
                      const meta = METRIC_META[key];
                      const active = selectedMetric === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setSelectedMetric(key);
                            setSelectedDayISO(null);
                          }}
                          className={`min-h-[44px] px-2 rounded-full border font-label text-xs font-semibold transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 ${
                            active
                              ? 'bg-primary border-primary text-on-primary'
                              : 'bg-surface-container-low border-outline-variant/70 text-on-surface-variant hover:text-on-surface'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              active ? 'bg-on-primary' : meta.dotClass
                            }`}
                            aria-hidden="true"
                          />
                          <span>{meta.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Focused Reading Bar */}
                <div className="rounded-2xl bg-surface-container-low px-3 py-2 flex items-center justify-between gap-2 text-xs font-label tabular-nums flex-wrap">
                  {focusedBar ? (
                    <>
                      <span className="text-on-surface">
                        <strong>{focusedBar.isToday ? 'Today' : focusedBar.shortDate}</strong>
                        {' · '}
                        {focusedBar.hasEntry
                          ? formatMetricValue(selectedMetric, focusedBar.val)
                          : 'Not logged'}
                        {activeChart.target > 0
                          ? ` / ${formatMetricValue(selectedMetric, activeChart.target)}`
                          : ''}
                      </span>
                      <span
                        className={`font-semibold ${
                          focusedBar.status === 'hit'
                            ? 'text-brand-green'
                            : focusedBar.status === 'missed'
                            ? 'text-on-surface-variant'
                            : 'text-macro-protein-text'
                        }`}
                      >
                        {focusedBar.status === 'hit'
                          ? 'On target'
                          : focusedBar.status === 'under'
                          ? 'Under target'
                          : focusedBar.status === 'over'
                          ? 'Over target'
                          : 'No entry'}
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="text-on-surface-variant">
                        Avg{' '}
                        <strong className="text-on-surface">
                          {activeChart.hasLogged
                            ? formatMetricValue(selectedMetric, activeChart.avg)
                            : '—'}
                        </strong>
                        {activeChart.target > 0
                          ? ` · Target ${formatMetricValue(selectedMetric, activeChart.target)}`
                          : ''}
                      </span>
                      {activeChart.hasLogged && (
                        <span className="text-on-surface-variant">
                          Range {formatMetricValue(selectedMetric, activeChart.minVal)} –{' '}
                          {formatMetricValue(selectedMetric, activeChart.maxVal)}
                        </span>
                      )}
                    </>
                  )}
                </div>

                {/* Bar Chart */}
                <div className="relative pt-2">
                  <div className="relative h-36 grid grid-cols-7 gap-1.5 sm:gap-2 items-end">
                    {activeChart.targetPct !== null && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 border-t border-dashed border-on-surface/35 z-10 flex justify-end"
                        style={{ bottom: `${activeChart.targetPct}%` }}
                      >
                        <span className="bg-surface px-1 -mt-2.5 font-mono text-[10px] font-semibold text-on-surface-variant tabular-nums">
                          {formatMetricValue(selectedMetric, activeChart.target)}
                        </span>
                      </div>
                    )}

                    {activeChart.bars.map((b) => {
                      const isSelected = selectedDayISO === b.dateISO;
                      return (
                        <button
                          key={b.dateISO}
                          type="button"
                          onClick={() => {
                            setSelectedDayISO((prev) => (prev === b.dateISO ? null : b.dateISO));
                            setExpandedDayISO(b.dateISO);
                          }}
                          aria-label={`${b.shortDate}: ${
                            b.hasEntry ? formatMetricValue(selectedMetric, b.val) : 'Not logged'
                          }`}
                          aria-pressed={isSelected}
                          className={`relative h-full min-w-0 min-h-[44px] flex flex-col items-center justify-end rounded-xl px-0.5 transition-colors ${
                            isSelected
                              ? 'bg-surface-container-low'
                              : 'hover:bg-surface-container-low/60'
                          }`}
                        >
                          {b.hasEntry ? (
                            <span
                              className={`w-full max-w-[34px] rounded-t-lg transition-all duration-300 ${
                                b.status === 'hit' ? activeMeta.hitClass : activeMeta.partialClass
                              } ${isSelected ? 'ring-2 ring-primary/45' : ''}`}
                              style={{ height: `${b.pct}%` }}
                            />
                          ) : (
                            <span className="w-full max-w-[34px] h-1.5 rounded-full bg-surface-container-high" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-7 gap-1.5 sm:gap-2 pt-2">
                    {activeChart.bars.map((b) => {
                      const isSelected = selectedDayISO === b.dateISO;
                      return (
                        <div
                          key={`lbl-${b.dateISO}`}
                          className="flex flex-col items-center gap-0.5 min-w-0"
                        >
                          <span
                            className={`font-label text-[11px] leading-none ${
                              isSelected || b.isToday
                                ? 'font-bold text-on-surface'
                                : 'font-medium text-on-surface-variant'
                            }`}
                          >
                            {b.weekdayInitial}
                          </span>
                          <span className="font-mono text-[10px] text-on-surface-variant tabular-nums truncate max-w-full">
                            {b.hasEntry
                              ? selectedMetric === 'water'
                                ? `${(b.val / 1000).toFixed(1)}`
                                : Math.round(b.val)
                              : '–'}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* 4 Macro Averages & Calorie Split */}
              <section
                aria-label="Macro averages and split"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-title text-[16px] font-semibold text-on-surface">
                    Macro Targets vs Actual
                  </h2>
                  <span className="font-label text-xs text-on-surface-variant">
                    7-day avg
                  </span>
                </div>

                {/* Stacked Macro Energy Split Bar */}
                {weekly.loggedCount > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <div className="w-full h-2.5 rounded-full overflow-hidden flex bg-surface-container">
                      <div
                        className="h-full bg-macro-protein transition-all"
                        style={{ width: `${weekly.splitPct.protein}%` }}
                      />
                      <div
                        className="h-full bg-macro-carbs transition-all"
                        style={{ width: `${weekly.splitPct.carbs}%` }}
                      />
                      <div
                        className="h-full bg-macro-fat transition-all"
                        style={{ width: `${weekly.splitPct.fat}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono text-on-surface-variant tabular-nums">
                      <span>P {weekly.splitPct.protein}%</span>
                      <span>C {weekly.splitPct.carbs}%</span>
                      <span>F {weekly.splitPct.fat}%</span>
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-3 pt-1">
                  {(['protein', 'carbs', 'fat', 'fibre'] as const).map((key) => {
                    const meta = METRIC_META[key];
                    const avg = weekly.avgs[key];
                    const target = weekly.targets[key];
                    const total = weekly.totals[key];
                    const hits = weekly.hits[key];
                    const pct = target > 0 ? Math.min(100, Math.round((avg / target) * 100)) : 0;
                    const delta = target > 0 && weekly.loggedCount > 0 ? avg - target : null;
                    return (
                      <div key={key} className="flex flex-col gap-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className={`w-2.5 h-2.5 rounded-full ${meta.dotClass} shrink-0`} />
                            <span className="font-label text-xs font-semibold text-on-surface">
                              {meta.label}
                            </span>
                            {target > 0 && (
                              <span className="font-label text-[11px] text-on-surface-variant tabular-nums">
                                {hits}/7 hit
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0 tabular-nums font-mono text-xs">
                            <span className="font-semibold text-on-surface">
                              {avg}g
                              {target > 0 && (
                                <span className="font-normal text-on-surface-variant">
                                  {' '}
                                  / {target}g
                                </span>
                              )}
                            </span>
                            {delta !== null && (
                              <span
                                className={`text-[11px] font-semibold ${
                                  Math.abs(delta) <= Math.max(5, Math.round(target * 0.1))
                                    ? 'text-brand-green'
                                    : 'text-macro-protein-text'
                                }`}
                              >
                                ({delta > 0 ? '+' : ''}
                                {delta}g)
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                          <div
                            className={`h-full rounded-full ${meta.hitClass} transition-all duration-300`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-label text-on-surface-variant tabular-nums">
                          <span>{total.toLocaleString()}g weekly total</span>
                          {target > 0 && <span>{Math.round((avg / target) * 100)}% of target</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Day-by-Day Intake Log (Newest First) */}
              <section aria-label="Day by day intake" className="flex flex-col gap-2.5">
                <h2 className="font-title text-[16px] font-semibold text-on-surface">
                  Day-by-Day Breakdown
                </h2>

                <div className="flex flex-col gap-2.5">
                  {weekly.daysNewestFirst.map((day) => {
                    const isExpanded = expandedDayISO === day.dateISO;
                    const badgeClass = !day.logged
                      ? 'bg-surface-container text-on-surface-variant'
                      : day.statuses.kcal === 'hit'
                      ? 'bg-brand-green-soft text-brand-green'
                      : 'bg-brand-coral/15 text-macro-protein-text';
                    const badgeLabel = !day.logged
                      ? 'Not logged'
                      : weekly.targets.kcal <= 0
                      ? 'Logged'
                      : day.statuses.kcal === 'hit'
                      ? 'On target'
                      : day.statuses.kcal === 'under'
                      ? 'Under'
                      : 'Over';

                    return (
                      <div
                        key={day.dateISO}
                        className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] overflow-hidden"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedDayISO((prev) =>
                              prev === day.dateISO ? null : day.dateISO
                            )
                          }
                          aria-expanded={isExpanded}
                          className="w-full min-h-[44px] p-4 flex flex-col gap-2 text-left hover:bg-surface-container-low/40 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="font-title text-sm font-semibold text-on-surface truncate">
                                {day.isToday ? `Today · ${day.shortDate}` : `${day.weekdayShort} · ${day.shortDate}`}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full font-label text-[10px] font-semibold whitespace-nowrap ${badgeClass}`}
                              >
                                {badgeLabel}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono text-sm font-bold text-on-surface tabular-nums">
                                {day.logged ? `${Math.round(day.kcal).toLocaleString()} kcal` : '—'}
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                              )}
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-2 flex-wrap font-mono text-[11px] text-on-surface-variant tabular-nums">
                            <span>
                              P {Math.round(day.protein)}g · C {Math.round(day.carbs)}g · F{' '}
                              {Math.round(day.fat)}g · Fib {Math.round(day.fibre)}g
                            </span>
                            <span className="inline-flex items-center gap-1 text-brand-blue font-semibold">
                              <Droplets className="w-3 h-3" aria-hidden="true" />
                              {(day.waterMl / 1000).toFixed(1)} L
                            </span>
                          </div>
                        </button>

                        {isExpanded && (
                          <div className="px-4 pb-4 pt-2 border-t border-outline-variant/60 flex flex-col gap-2">
                            {day.meals.length > 0 ? (
                              day.meals.map((m) => (
                                <div
                                  key={m.id}
                                  className="rounded-2xl bg-surface-container-low px-3 py-2 flex items-center justify-between gap-2"
                                >
                                  <div className="flex flex-col min-w-0">
                                    <span className="font-body text-xs font-semibold text-on-surface truncate">
                                      {m.title}
                                    </span>
                                    <span className="font-mono text-[10px] text-on-surface-variant tabular-nums truncate">
                                      <span className="capitalize">{m.slot}</span> · P{' '}
                                      {Math.round(m.protein)}g · C {Math.round(m.carbs)}g · F{' '}
                                      {Math.round(m.fat)}g · Fib {Math.round(m.fibre ?? 0)}g
                                    </span>
                                  </div>
                                  <span className="font-mono text-xs font-semibold text-on-surface tabular-nums shrink-0">
                                    {Math.round(m.kcal)} kcal
                                  </span>
                                </div>
                              ))
                            ) : (
                              <span className="font-body text-xs text-on-surface-variant py-1">
                                No meals logged on this day.
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>

              {onAdjustNutritionPlan && (
                <button
                  type="button"
                  onClick={onAdjustNutritionPlan}
                  className="w-full min-h-[48px] px-4 rounded-full bg-primary text-on-primary font-label text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.99] transition-all shadow-sm"
                >
                  <Edit3 className="w-4 h-4" aria-hidden="true" />
                  <span>Adjust Nutrition Plan</span>
                </button>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
