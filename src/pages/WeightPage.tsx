import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  Flag,
  Image as ImageIcon,
  ImagePlus,
  Plus,
  Share,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import { TrackerHeader } from '../components/TrackerHeader';
import { useCalothrix } from '../context/CalothrixContext';
import type { WeightRange } from '../types/calothrix';

const RANGE_OPTIONS: WeightRange[] = ['1 Week', '1 Month', '3 Months', '1 Year', 'All'];

export function WeightPage() {
  const {
    todayISO,
    goals,
    weightEntries,
    latestWeight,
    addWeightEntry,
    toggleWeightPhoto,
    weightRange,
    setWeightRange,
    weightReturnPage,
    navigateTo,
    showToast,
  } = useCalothrix();

  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [rangePickerOpen, setRangePickerOpen] = useState(false);

  const [inputWeight, setInputWeight] = useState(() => (latestWeight - 0.3).toFixed(1));
  const [inputDate, setInputDate] = useState(todayISO);

  const sortedNewest = useMemo(
    () => [...weightEntries].sort((a, b) => (a.dateISO < b.dateISO ? 1 : -1)),
    [weightEntries]
  );

  const chartOrdered = useMemo(() => {
    const asc = [...weightEntries].sort((a, b) => (a.dateISO > b.dateISO ? 1 : -1));
    if (weightRange === '1 Week') return asc.slice(-2);
    if (weightRange === '1 Month') return asc.slice(-6);
    return asc;
  }, [weightEntries, weightRange]);

  const startKg = goals.weightStartKg;
  const goalKg = goals.weightGoalKg;
  const diffKg = latestWeight - startKg;
  const diffPct = ((diffKg / Math.max(0.1, startKg)) * 100).toFixed(1);
  const sign = diffKg > 0 ? '+' : '';

  const totalToLose = Math.max(0.1, startKg - goalKg);
  const lost = startKg - latestWeight;
  const progressPct = Math.max(0, Math.min(100, Math.round((lost / totalToLose) * 100)));
  const remainingKg = Math.max(0, latestWeight - goalKg);

  // Chart geometry
  const chartData = useMemo(() => {
    const weights = chartOrdered.map((e) => e.weight);
    const rawMin = Math.min(goalKg, ...weights, 65);
    const rawMax = Math.max(startKg, ...weights, 74);
    const minVal = Math.floor(rawMin);
    const maxVal = Math.ceil(rawMax);
    const span = Math.max(3, maxVal - minVal);
    const yTicks = [
      Math.round(minVal + span),
      Math.round(minVal + (span * 2) / 3),
      Math.round(minVal + span / 3),
      Math.round(minVal),
    ];

    const leftX = 42;
    const rightX = 304;
    const topY = 18;
    const bottomY = 126;

    const mapY = (val: number) => {
      const clamped = Math.max(minVal, Math.min(minVal + span, val));
      return bottomY - ((clamped - minVal) / span) * (bottomY - topY);
    };

    const pts = chartOrdered.map((entry, idx) => {
      const x =
        chartOrdered.length === 1
          ? (leftX + rightX) / 2
          : leftX + (idx / (chartOrdered.length - 1)) * (rightX - leftX);
      const y = mapY(entry.weight);
      return { x, y, entry };
    });

    const lineD = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(' ');
    const areaD =
      pts.length > 0
        ? `${lineD} L${pts[pts.length - 1].x.toFixed(1)},${bottomY} L${pts[0].x.toFixed(1)},${bottomY} Z`
        : '';

    return {
      pts,
      lineD,
      areaD,
      goalY: mapY(goalKg),
      yTicks,
    };
  }, [chartOrdered, goalKg, startKg]);

  const activePoint = useMemo(() => {
    if (!selectedPointId) return null;
    return chartData.pts.find((p) => p.entry.id === selectedPointId)?.entry ?? null;
  }, [chartData.pts, selectedPointId]);

  const handleOpenLogModal = () => {
    setInputWeight((latestWeight - 0.2).toFixed(1));
    setLogModalOpen(true);
  };

  const handleLogSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(inputWeight);
    if (Number.isNaN(val) || !inputDate) return;
    addWeightEntry(val, inputDate);
    setSelectedPointId(null);
    setLogModalOpen(false);
  };

  const handleShare = () => {
    const summary = `Calothrix Weight: ${latestWeight.toFixed(1)} kg (${sign}${diffKg.toFixed(1)} kg toward ${goalKg.toFixed(1)} kg goal)`;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(summary).catch(() => {});
    }
    showToast('Weight summary ready to share');
  };

  return (
    <div className="min-h-screen bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
      <TrackerHeader
        title="Weight"
        currentPage="weight"
        onBack={() => navigateTo(weightReturnPage)}
        backLabel={weightReturnPage === 'progress' ? 'Back to Progress' : 'Back to Today'}
        rightSlot={
          <div className="flex items-center rounded-full border border-outline-variant bg-surface p-1 gap-1 shrink-0">
            <button
              type="button"
              onClick={handleShare}
              aria-label="Share weight progress"
              className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-transform duration-100"
            >
              <Share className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleOpenLogModal}
              aria-label="Log weight"
              className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary active:scale-95 transition-all duration-100"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        }
      />

      <main className="flex-1 px-5 lg:px-8 pt-2 pb-28 lg:pb-10 flex flex-col gap-4 max-w-md lg:max-w-4xl w-full mx-auto">
        {/* Weight & Timeframe Strip */}
        <section
          aria-label="Weight timeframe"
          className="grid grid-cols-2 rounded-2xl border border-outline-variant bg-surface-container-low lg:bg-surface overflow-hidden"
        >
          <div className="flex items-center gap-2 px-4 py-2.5 border-r border-outline-variant">
            <TrendingUp className="w-[18px] h-[18px] text-on-surface-variant shrink-0" aria-hidden="true" />
            <span className="font-label text-sm font-semibold text-on-surface truncate">Weight</span>
          </div>

          <button
            type="button"
            onClick={() => setRangePickerOpen(true)}
            className="flex items-center justify-between gap-2 px-4 py-2.5 text-left hover:bg-surface-container transition-colors"
          >
            <span className="flex items-center gap-2 min-w-0">
              <Calendar className="w-[18px] h-[18px] text-on-surface-variant shrink-0" aria-hidden="true" />
              <span className="font-label text-sm font-semibold text-on-surface truncate">{weightRange}</span>
            </span>
            <ChevronDown className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
          </button>
        </section>

        {/* Summary KPI Strip (Start / Current / Change) */}
        <section
          aria-label="Weight summary"
          className="grid grid-cols-3 rounded-2xl border border-outline-variant bg-surface py-4 px-2"
        >
          <div className="flex flex-col items-start px-3 border-r border-outline-variant">
            <span className="font-title text-lg font-semibold text-on-surface tabular-nums">
              {startKg.toFixed(1)} kg
            </span>
            <span className="font-label text-[11px] font-medium text-on-surface-variant uppercase tracking-wider mt-1">
              Start
            </span>
          </div>

          <div className="flex flex-col items-start px-3 border-r border-outline-variant">
            <span className="font-title text-lg font-semibold text-on-surface tabular-nums">
              {latestWeight.toFixed(1)} kg
            </span>
            <span className="font-label text-[11px] font-medium text-on-surface-variant uppercase tracking-wider mt-1">
              Current
            </span>
          </div>

          <div className="flex flex-col items-start px-3 min-w-0">
            <span
              className={`font-title text-lg font-semibold tabular-nums ${
                diffKg <= 0 ? 'text-brand-green' : 'text-brand-coral'
              }`}
            >
              {sign}
              {diffKg.toFixed(1)} kg
            </span>
            <span className="font-label text-[11px] font-medium text-on-surface-variant uppercase tracking-wider mt-1 truncate max-w-full">
              Change ({sign}
              {diffPct}%)
            </span>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* Weight Trend Chart Card */}
          <section
            aria-label="Weight trend chart"
            className="rounded-3xl border border-outline-variant bg-surface p-4 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col">
                <span className="font-title text-[15px] font-semibold text-on-surface">Progress trend</span>
                <span className="font-label text-xs text-on-surface-variant tabular-nums">
                  {chartOrdered.length > 0
                    ? `${chartOrdered[0].shortDate} – ${chartOrdered[chartOrdered.length - 1].shortDate} · Goal ${goalKg.toFixed(1)} kg`
                    : `Goal ${goalKg.toFixed(1)} kg`}
                </span>
              </div>
              <span className="font-mono text-xs font-medium px-2.5 py-1 rounded-full bg-surface-container-low border border-outline-variant text-on-surface tabular-nums">
                {activePoint
                  ? `${activePoint.weight.toFixed(1)} kg · ${activePoint.shortDate}`
                  : `${latestWeight.toFixed(1)} kg`}
              </span>
            </div>

            <div className="w-full">
              <svg
                viewBox="0 0 320 172"
                className="w-full h-44 overflow-visible"
                role="img"
                aria-label="Weight progress line chart"
              >
                <defs>
                  <linearGradient id="weightAreaGradReact" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1E2025" stopOpacity="0.12" />
                    <stop offset="100%" stopColor="#1E2025" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {/* Horizontal grid lines */}
                {[18, 54, 90, 126].map((yPos, i) => (
                  <g key={yPos}>
                    <line x1="34" y1={yPos} x2="312" y2={yPos} stroke="#E2E4E9" strokeWidth="1" />
                    <text
                      x="26"
                      y={yPos + 4}
                      textAnchor="end"
                      fill="#525660"
                      fontSize="11"
                      fontFamily="Source Code Pro, monospace"
                    >
                      {chartData.yTicks[i]}
                    </text>
                  </g>
                ))}

                {/* Goal dashed line */}
                <line
                  x1="34"
                  y1={chartData.goalY}
                  x2="312"
                  y2={chartData.goalY}
                  stroke="#15803D"
                  strokeWidth="1.25"
                  strokeDasharray="4 4"
                  opacity="0.65"
                />

                {chartData.areaD && <path d={chartData.areaD} fill="url(#weightAreaGradReact)" />}
                {chartData.lineD && (
                  <path
                    d={chartData.lineD}
                    fill="none"
                    stroke="#1E2025"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {chartData.pts.map((p, i) => {
                  const isLatest = i === chartData.pts.length - 1;
                  const isSelected = p.entry.id === selectedPointId;
                  return (
                    <g key={p.entry.id}>
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={isSelected ? 6 : isLatest ? 5 : 4}
                        fill={isSelected ? '#C2E846' : '#FFFFFF'}
                        stroke="#1E2025"
                        strokeWidth="2"
                        className="cursor-pointer"
                        onClick={() => setSelectedPointId(p.entry.id)}
                      />
                      <text
                        x={p.x}
                        y="152"
                        textAnchor="middle"
                        fill="#525660"
                        fontSize="11"
                        fontFamily="Source Code Pro, monospace"
                      >
                        {p.entry.shortDate}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Goal Progress Bar */}
            <div className="pt-3 border-t border-outline-variant flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Flag className="w-3.5 h-3.5 text-brand-green" aria-hidden="true" />
                  <span className="font-label text-xs font-semibold text-on-surface">
                    Goal: {goalKg.toFixed(1)} kg
                  </span>
                </div>
                <span className="font-label text-xs font-semibold text-on-surface-variant tabular-nums">
                  {remainingKg.toFixed(1)} kg to go · {progressPct}%
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-surface-container-high overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          </section>

          {/* Entries List */}
          <section aria-label="Weight entries" className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex items-baseline gap-2">
                <h2 className="font-headline text-xl font-bold text-on-surface">Entries</h2>
                <span className="font-label text-xs font-semibold text-on-surface-variant tabular-nums">
                  {sortedNewest.length} {sortedNewest.length === 1 ? 'log' : 'logs'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => showToast('Entries exported')}
                aria-label="Export entries"
                className="w-9 h-9 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface-variant hover:text-on-surface active:scale-95 transition-transform duration-100"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-2">
              {sortedNewest.map((entry, idx) => {
                const prev = sortedNewest[idx + 1];
                const delta = prev ? entry.weight - prev.weight : null;
                const deltaSign = delta !== null && delta > 0 ? '+' : '';
                const isLoss = delta !== null && delta <= 0;

                return (
                  <article
                    key={entry.id}
                    className="rounded-2xl border border-outline-variant bg-surface px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
                          {entry.weight.toFixed(1)} kg
                        </span>
                        {delta !== null && (
                          <span
                            className={`font-label text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums ${
                              isLoss
                                ? 'bg-brand-lime/25 text-brand-green'
                                : 'bg-surface-container text-on-surface-variant'
                            }`}
                          >
                            {deltaSign}
                            {delta.toFixed(1)} kg
                          </span>
                        )}
                      </div>
                      <span className="font-body text-xs text-on-surface-variant truncate">
                        {entry.dateLabel}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleWeightPhoto(entry.id)}
                      aria-label={entry.hasPhoto ? 'Progress photo attached' : 'Add progress photo'}
                      className={`w-10 h-10 rounded-xl border border-outline-variant flex items-center justify-center shrink-0 active:scale-95 transition-all duration-100 ${
                        entry.hasPhoto
                          ? 'bg-surface-container-low text-on-surface'
                          : 'bg-surface text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {entry.hasPhoto ? (
                        <ImageIcon className="w-5 h-5" aria-hidden="true" />
                      ) : (
                        <ImagePlus className="w-5 h-5" aria-hidden="true" />
                      )}
                    </button>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      </main>

      {/* Log Weight Modal */}
      {logModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="log-weight-modal-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setLogModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-surface border border-outline-variant p-6 flex flex-col gap-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="log-weight-modal-title" className="font-headline text-xl font-bold text-on-surface">
                Log weight
              </h2>
              <button
                type="button"
                onClick={() => setLogModalOpen(false)}
                aria-label="Close"
                className="w-9 h-9 rounded-full border border-outline-variant flex items-center justify-center text-on-surface"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleLogSubmit} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-xs font-semibold text-on-surface-variant">Weight (kg)</span>
                <input
                  type="number"
                  step="0.1"
                  min={25}
                  max={300}
                  value={inputWeight}
                  onChange={(e) => setInputWeight(e.target.value)}
                  required
                  className="w-full rounded-xl border border-outline-variant bg-surface-container-low px-4 py-2.5 font-mono text-lg font-semibold text-on-surface tabular-nums focus:outline-none focus:border-primary"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-xs font-semibold text-on-surface-variant">Date</span>
                <input
                  type="date"
                  value={inputDate}
                  onChange={(e) => setInputDate(e.target.value)}
                  required
                  className="w-full rounded-xl border border-outline-variant bg-surface-container-low px-4 py-2.5 font-body text-sm text-on-surface focus:outline-none focus:border-primary"
                />
              </label>

              <button
                type="submit"
                className="w-full rounded-full bg-primary text-on-primary py-3 font-label text-sm font-semibold hover:bg-secondary active:scale-[0.98] transition-all duration-100"
              >
                Save entry
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Timeframe Picker Sheet */}
      {rangePickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="timeframe-picker-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setRangePickerOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-surface border border-outline-variant p-6 flex flex-col gap-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="timeframe-picker-title" className="font-headline text-xl font-bold text-on-surface">
                Timeframe
              </h2>
              <button
                type="button"
                onClick={() => setRangePickerOpen(false)}
                aria-label="Close"
                className="w-9 h-9 rounded-full border border-outline-variant flex items-center justify-center text-on-surface"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex flex-col gap-2">
              {RANGE_OPTIONS.map((opt) => {
                const active = opt === weightRange;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      setWeightRange(opt);
                      setSelectedPointId(null);
                      setRangePickerOpen(false);
                    }}
                    className={`w-full rounded-xl px-4 py-3 flex items-center justify-between font-label text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    <span>{opt}</span>
                    {active && <Check className="w-4 h-4" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
