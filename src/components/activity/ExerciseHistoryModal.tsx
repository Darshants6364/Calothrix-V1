import { useEffect, useMemo, useState } from 'react';
import { Dumbbell, TrendingUp, X } from 'lucide-react';
import { useAndroidBackHandler } from '../../context/CalothrixContext';
import {
  compareExerciseSessions,
  formatLoadReps,
  type ExerciseSessionRecord,
} from '../../utils/activityProgression';
import { formatShortDateNoComma, kgToUnit, type WeightUnit } from '../../utils/units';
import { SimpleTrendChart } from './SimpleTrendChart';

type HistoryRange = '1M' | '3M' | '6M' | 'All';
type HistoryMetric = 'weight' | 'volume';

interface ExerciseHistoryModalProps {
  exerciseName: string;
  muscleGroup?: string;
  referenceBestText?: string;
  sessions: ExerciseSessionRecord[];
  unit: WeightUnit;
  onClose: () => void;
  onLogExercise?: () => void;
}

const HISTORY_RANGES: Array<{ id: HistoryRange; label: string; days: number | null }> = [
  { id: '1M', label: '1M', days: 30 },
  { id: '3M', label: '3M', days: 90 },
  { id: '6M', label: '6M', days: 180 },
  { id: 'All', label: 'All', days: null },
];

export function ExerciseHistoryModal({
  exerciseName,
  muscleGroup,
  referenceBestText,
  sessions,
  unit,
  onClose,
  onLogExercise,
}: ExerciseHistoryModalProps) {
  const [range, setRange] = useState<HistoryRange>('3M');
  const [metric, setMetric] = useState<HistoryMetric>('weight');

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [onClose]);

  useAndroidBackHandler(
    true,
    () => {
      onClose();
      return true;
    },
    10
  );

  const sortedSessions = useMemo(
    () =>
      [...sessions].sort(
        (a, b) => b.dateISO.localeCompare(a.dateISO) || b.id.localeCompare(a.id)
      ),
    [sessions]
  );

  const filteredSessions = useMemo(() => {
    const def = HISTORY_RANGES.find((r) => r.id === range);
    if (!def || def.days === null) return sortedSessions;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - def.days);
    const cutoffISO = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(cutoff.getDate()).padStart(2, '0')}`;
    return sortedSessions.filter((s) => s.dateISO >= cutoffISO);
  }, [range, sortedSessions]);

  const latest = sortedSessions[0] ?? null;
  const previous = sortedSessions[1] ?? null;

  const comparison = useMemo(() => {
    if (!latest) return null;
    return compareExerciseSessions(latest, previous, unit);
  }, [latest, previous, unit]);

  const bestWeightKg = useMemo(() => {
    const weights = sortedSessions
      .map((s) => s.weightKg ?? 0)
      .filter((w) => w > 0);
    return weights.length > 0 ? Math.max(...weights) : 0;
  }, [sortedSessions]);

  const bestReps = useMemo(() => {
    const reps = sortedSessions
      .map((s) => s.reps ?? 0)
      .filter((r) => r > 0);
    return reps.length > 0 ? Math.max(...reps) : 0;
  }, [sortedSessions]);

  const totalVolumeKg = useMemo(
    () => filteredSessions.reduce((sum, s) => sum + s.volumeKg, 0),
    [filteredSessions]
  );

  const chartPoints = useMemo(() => {
    const chronological = [...filteredSessions].reverse();
    return chronological.map((s) => ({
      label: formatShortDateNoComma(s.dateISO).replace(/\s\d{4}$/, ''),
      secondaryLabel: formatShortDateNoComma(s.dateISO),
      dateISO: s.dateISO,
      value:
        metric === 'weight'
          ? s.weightKg && s.weightKg > 0
            ? Math.round(kgToUnit(s.weightKg, unit) * 10) / 10
            : 0
          : s.volumeKg > 0
            ? Math.round(kgToUnit(s.volumeKg, unit))
            : 0,
    }));
  }, [filteredSessions, metric, unit]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="exercise-history-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface p-5 sm:p-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] flex flex-col gap-4 border border-outline-variant shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-label text-on-surface-variant">
              <span>{muscleGroup || 'Strength'}</span>
              <span aria-hidden="true">·</span>
              <span>
                {sortedSessions.length}{' '}
                {sortedSessions.length === 1 ? 'session' : 'sessions'}
              </span>
            </div>
            <h2
              id="exercise-history-title"
              className="font-headline text-xl font-bold text-on-surface truncate mt-0.5"
            >
              {exerciseName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close exercise history"
            className="w-11 h-11 rounded-full border border-outline-variant flex items-center justify-center text-on-surface shrink-0 hover:bg-surface-container-low"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-3 gap-3 py-3 border-y border-outline-variant">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-label text-[11px] text-on-surface-variant">
              Best weight
            </span>
            <span className="font-mono text-base font-bold text-on-surface tabular-nums truncate">
              {bestWeightKg > 0
                ? `${(Math.round(kgToUnit(bestWeightKg, unit) * 10) / 10).toString()} ${unit}`
                : '—'}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-label text-[11px] text-on-surface-variant">
              Best reps
            </span>
            <span className="font-mono text-base font-bold text-on-surface tabular-nums truncate">
              {bestReps > 0 ? bestReps : '—'}
            </span>
          </div>
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-label text-[11px] text-on-surface-variant">
              Total volume
            </span>
            <span className="font-mono text-base font-bold text-on-surface tabular-nums truncate">
              {totalVolumeKg > 0
                ? `${Math.round(kgToUnit(totalVolumeKg, unit)).toLocaleString()} ${unit}`
                : '—'}
            </span>
          </div>
        </div>

        {/* Latest vs Previous Comparison */}
        {comparison ? (
          <div className="rounded-2xl bg-surface-container-low p-3.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-xs font-semibold text-on-surface inline-flex items-center gap-1.5">
                {comparison.isImproved && (
                  <TrendingUp className="w-3.5 h-3.5 text-brand-green" aria-hidden="true" />
                )}
                <span>{comparison.label}</span>
              </span>
              {comparison.volumeDeltaPct !== null && previous && (
                <span
                  className={`font-mono text-[11px] font-semibold tabular-nums ${
                    comparison.isImproved
                      ? 'text-brand-green'
                      : 'text-on-surface-variant'
                  }`}
                >
                  {comparison.volumeDeltaPct > 0 ? '+' : ''}
                  {comparison.volumeDeltaPct}% vol
                </span>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-[11px] text-on-surface-variant">
                  Previous session
                </span>
                <span className="font-mono font-medium text-on-surface tabular-nums">
                  {comparison.previousLabel}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-[11px] text-on-surface-variant">
                  Latest session
                </span>
                <span className="font-mono font-semibold text-on-surface tabular-nums">
                  {comparison.latestLabel}
                </span>
              </div>
            </div>
            <p className="font-body text-xs text-on-surface-variant pt-1 border-t border-outline-variant/60">
              {comparison.detail}
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-surface-container-low p-3.5 flex items-center gap-3">
            <span className="w-9 h-9 rounded-full bg-surface border border-outline-variant flex items-center justify-center shrink-0">
              <Dumbbell className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="font-title text-sm font-semibold text-on-surface">
                {referenceBestText || 'No logged sessions yet'}
              </p>
              <p className="font-body text-xs text-on-surface-variant">
                Log this exercise with sets, reps, and weight to build a progression chart.
              </p>
            </div>
          </div>
        )}

        {/* Metric Switcher + Time Range */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label="Chart metric"
            className="flex items-center gap-1 p-1 rounded-full bg-surface-container-low"
          >
            {(
              [
                { id: 'weight', label: 'Best weight' },
                { id: 'volume', label: 'Working volume' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={metric === opt.id}
                onClick={() => setMetric(opt.id)}
                className={`px-3 min-h-[44px] rounded-full font-label text-xs font-semibold transition-colors whitespace-nowrap ${
                  metric === opt.id
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div
            role="group"
            aria-label="History timeframe"
            className="flex items-center gap-1"
          >
            {HISTORY_RANGES.map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={range === opt.id}
                onClick={() => setRange(opt.id)}
                className={`px-3 min-h-[44px] rounded-full font-label text-[11px] font-semibold transition-colors ${
                  range === opt.id
                    ? 'bg-surface-container text-on-surface'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Trend Chart */}
        <SimpleTrendChart
          mode="line"
          points={chartPoints}
          accentColor="#121316"
          ariaLabel={`${exerciseName} ${metric} trend`}
          formatValue={(v) =>
            metric === 'weight'
              ? `${v} ${unit}`
              : `${Math.round(v).toLocaleString()} ${unit}`
          }
          emptyLabel={
            sortedSessions.length === 0
              ? 'Log sets with weight and reps to view your trend line.'
              : `No ${metric === 'weight' ? 'weight' : 'volume'} data recorded in this range.`
          }
        />

        {/* Recorded Sessions */}
        {filteredSessions.length > 0 && (
          <div className="flex flex-col gap-1.5 pt-1">
            <h3 className="font-title text-sm font-semibold text-on-surface">
              Recorded sessions
            </h3>
            <div className="flex flex-col divide-y divide-outline-variant">
              {filteredSessions.map((s) => (
                <div
                  key={s.id}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-on-surface tabular-nums truncate">
                      {formatLoadReps(s, unit)}
                    </p>
                    <p className="font-label text-[11px] text-on-surface-variant">
                      {formatShortDateNoComma(s.dateISO)}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-on-surface-variant tabular-nums shrink-0">
                    {s.volumeKg > 0
                      ? `${Math.round(kgToUnit(s.volumeKg, unit)).toLocaleString()} ${unit}`
                      : s.volumeTextRaw || '—'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {onLogExercise && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogExercise();
            }}
            className="w-full min-h-[46px] py-2.5 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.98] transition-all"
          >
            Log new session
          </button>
        )}
      </div>
    </div>
  );
}
