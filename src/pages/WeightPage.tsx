import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import { addDays, toISODate, useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import type { WeightRange } from '../types/calothrix';
import { exportTextData } from '../utils/saveImage';
import { copyTextToClipboard } from '../utils/clipboard';
import { isAllowedImageFile } from '../utils/recipeMedia';
import {
  formatSignedWeightDelta,
  formatWeight,
  formatWeightValue,
  getWeightUnit,
  kgToUnit,
} from '../utils/units';

const RANGE_OPTIONS: WeightRange[] = ['1 Week', '1 Month', '3 Months', '1 Year', 'All'];

export function WeightPage() {
  const {
    todayDate,
    goals,
    userProfile,
    weightEntries,
    latestWeight,
    attachWeightPhoto,
    weightRange,
    setWeightRange,
    weightReturnPage,
    navigateTo,
    showToast,
  } = useCalothrix();

  const weightUnit = getWeightUnit(userProfile.units);

  const [selectedPointId, setSelectedPointId] = useState<string | null>(null);
  const [rangePickerOpen, setRangePickerOpen] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const photoTargetIdRef = useRef<string | null>(null);

  useAndroidBackHandler(
    rangePickerOpen,
    () => {
      setRangePickerOpen(false);
      return true;
    },
    0
  );

  useEffect(() => {
    if (!rangePickerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setRangePickerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [rangePickerOpen]);

  const sortedNewest = useMemo(
    () =>
      [...weightEntries].sort((a, b) =>
        a.dateISO === b.dateISO ? 0 : a.dateISO < b.dateISO ? 1 : -1
      ),
    [weightEntries]
  );

  const chartOrdered = useMemo(() => {
    const asc = [...weightEntries].sort((a, b) =>
      a.dateISO === b.dateISO ? 0 : a.dateISO > b.dateISO ? 1 : -1
    );
    if (weightRange === 'All') return asc;
    const daysBack =
      weightRange === '1 Week'
        ? 7
        : weightRange === '1 Month'
        ? 30
        : weightRange === '3 Months'
        ? 90
        : 365;
    const cutoffISO = toISODate(addDays(todayDate, -daysBack));
    const filtered = asc.filter((e) => e.dateISO >= cutoffISO);
    return filtered.length > 0 ? filtered : asc.slice(-1);
  }, [weightEntries, weightRange, todayDate]);

  const startKg = goals.weightStartKg;
  const goalKg = goals.weightGoalKg;
  const diffKg = latestWeight !== null && startKg !== null ? latestWeight - startKg : null;
  const diffPct =
    diffKg !== null && startKg !== null
      ? ((diffKg / Math.max(0.1, startKg)) * 100).toFixed(1)
      : null;
  const sign = diffKg !== null && diffKg > 0 ? '+' : '';

  const isGainGoal = startKg !== null && goalKg !== null && goalKg > startKg;
  const isMaintainGoal =
    startKg !== null && goalKg !== null && Math.abs(goalKg - startKg) < 0.05;
  const totalDelta =
    startKg !== null && goalKg !== null ? Math.max(0.1, Math.abs(goalKg - startKg)) : null;
  const moved =
    startKg !== null && latestWeight !== null
      ? isGainGoal
        ? latestWeight - startKg
        : startKg - latestWeight
      : null;
  const progressPct =
    latestWeight !== null && startKg !== null && goalKg !== null && totalDelta !== null
      ? isMaintainGoal
        ? Math.abs(latestWeight - goalKg) <= 0.5
          ? 100
          : 0
        : Math.max(0, Math.min(100, Math.round(((moved ?? 0) / totalDelta) * 100)))
      : 0;
  const remainingKg =
    latestWeight !== null && goalKg !== null
      ? isGainGoal
        ? Math.max(0, goalKg - latestWeight)
        : isMaintainGoal
        ? Math.abs(latestWeight - goalKg)
        : Math.max(0, latestWeight - goalKg)
      : null;

  // Chart geometry (computed in user's display unit so y-axis ticks match labels)
  const chartData = useMemo(() => {
    const weights = chartOrdered.map((e) => kgToUnit(e.weight, weightUnit));
    const bounds = [...weights];
    if (goalKg !== null) bounds.push(kgToUnit(goalKg, weightUnit));
    if (startKg !== null) bounds.push(kgToUnit(startKg, weightUnit));

    const hasBounds = bounds.length > 0;
    const rawMin = hasBounds ? Math.min(...bounds) - 1 : 0;
    const rawMax = hasBounds ? Math.max(...bounds) + 1 : 10;
    const minVal = Math.max(0, Math.floor(rawMin));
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
      const y = mapY(kgToUnit(entry.weight, weightUnit));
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
      goalY: goalKg !== null ? mapY(kgToUnit(goalKg, weightUnit)) : null,
      yTicks,
      hasBounds,
    };
  }, [chartOrdered, goalKg, startKg, weightUnit]);

  const activePoint = useMemo(() => {
    if (!selectedPointId) return null;
    return chartData.pts.find((p) => p.entry.id === selectedPointId)?.entry ?? null;
  }, [chartData.pts, selectedPointId]);

  const handleOpenAddWeight = () => {
    navigateTo('log-weight', { returnTo: 'weight' });
  };

  const handleShare = async () => {
    const currentText = latestWeight !== null ? formatWeight(latestWeight, weightUnit) : 'Not set';
    const goalText = goalKg !== null ? `${formatWeight(goalKg, weightUnit)} goal` : 'no goal set';
    const changeText =
      diffKg !== null
        ? ` (${formatSignedWeightDelta(diffKg, weightUnit)} toward ${goalText})`
        : ` (${goalText})`;
    const summary = `Calothrix Weight: ${currentText}${changeText}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Calothrix Weight', text: summary });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }
    const copied = await copyTextToClipboard(summary);
    showToast(copied ? 'Weight summary copied' : 'Could not share summary right now');
  };

  const handleExportEntries = async () => {
    if (sortedNewest.length === 0) {
      showToast('No weight entries to export yet');
      return;
    }
    try {
      const header = weightUnit === 'lb' ? 'date,weight_lb' : 'date,weight_kg';
      const rows = sortedNewest.map(
        (entry) => `${entry.dateISO},${formatWeightValue(entry.weight, weightUnit)}`
      );
      const result = await exportTextData({
        content: [header, ...rows].join('\n'),
        filename: 'calothrix-weight-entries.csv',
        mimeType: 'text/csv;charset=utf-8;',
        title: 'Calothrix Weight Entries',
      });
      if (result === 'downloaded') {
        showToast('Weight entries exported');
      } else if (result === 'shared') {
        showToast('Weight entries ready to save');
      } else if (result === 'copied') {
        showToast('Weight CSV copied to clipboard');
      } else if (result === 'error') {
        showToast('Could not export entries right now');
      }
    } catch {
      showToast('Could not export entries right now');
    }
  };

  const handleOpenEntryPhoto = (entryId: string) => {
    photoTargetIdRef.current = entryId;
    if (photoInputRef.current) {
      photoInputRef.current.value = '';
      photoInputRef.current.click();
    }
  };

  const handleEntryPhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetId = photoTargetIdRef.current;
    photoTargetIdRef.current = null;
    if (!file || !targetId) return;
    if (!isAllowedImageFile(file)) {
      showToast('Please choose an image file');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('Photo must be 10 MB or less');
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => showToast('Could not load selected photo');
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        showToast('Could not load selected photo');
        return;
      }
      const img = new Image();
      img.onerror = () => attachWeightPhoto(targetId, dataUrl);
      img.onload = () => {
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          attachWeightPhoto(targetId, dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        attachWeightPhoto(targetId, canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  };

  const backLabel =
    weightReturnPage === 'progress'
      ? 'Back to Progress'
      : weightReturnPage === 'today'
      ? 'Back to Today'
      : 'Go back';

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
      <TrackerHeader
        title="Weight"
        currentPage="weight"
        onBack={() => navigateTo(weightReturnPage)}
        backLabel={backLabel}
        rightSlot={
          <div className="flex items-center rounded-full border border-outline-variant bg-surface p-0.5 gap-1 shrink-0">
            <button
              type="button"
              onClick={handleShare}
              aria-label="Share weight progress"
              className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-transform duration-100"
            >
              <Share className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleOpenAddWeight}
              aria-label="Add weight"
              className="w-11 h-11 rounded-full bg-primary text-on-primary flex items-center justify-center hover:bg-secondary active:scale-95 transition-all duration-100"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        }
      />

      <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:pb-10 flex flex-col gap-4 max-w-md lg:max-w-4xl w-full mx-auto">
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
            className="min-h-[44px] flex items-center justify-between gap-2 px-4 py-2.5 text-left hover:bg-surface-container transition-colors"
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
          className="grid grid-cols-3 rounded-2xl border border-outline-variant bg-surface py-3.5 px-1 sm:px-2"
        >
          <div className="flex flex-col items-start px-2 sm:px-3 border-r border-outline-variant min-w-0">
            <span className="font-title text-[15px] sm:text-lg font-semibold text-on-surface tabular-nums truncate max-w-full">
              {startKg !== null ? formatWeight(startKg, weightUnit) : 'Not set'}
            </span>
            <span className="font-label text-[11px] font-medium text-on-surface-variant uppercase tracking-wider mt-1">
              Start
            </span>
          </div>

          <div className="flex flex-col items-start px-2 sm:px-3 border-r border-outline-variant min-w-0">
            <span className="font-title text-[15px] sm:text-lg font-semibold text-on-surface tabular-nums truncate max-w-full">
              {latestWeight !== null ? formatWeight(latestWeight, weightUnit) : 'Not set'}
            </span>
            <span className="font-label text-[11px] font-medium text-on-surface-variant uppercase tracking-wider mt-1">
              Current
            </span>
          </div>

          <div className="flex flex-col items-start px-2 sm:px-3 min-w-0">
            {(() => {
              const isGainGoal =
                goals.weightGoalType === 'Gain weight' ||
                goals.calorieGoalType === 'Muscle gain' ||
                (goalKg !== null && startKg !== null && goalKg > startKg);
              const isOnGoalDirection =
                diffKg === null ? false : isGainGoal ? diffKg >= 0 : diffKg <= 0;
              return (
                <span
                  className={`font-title text-[15px] sm:text-lg font-semibold tabular-nums truncate max-w-full ${
                    diffKg === null
                      ? 'text-on-surface-variant'
                      : isOnGoalDirection
                      ? 'text-brand-green'
                      : 'text-brand-coral'
                  }`}
                >
                  {diffKg !== null ? formatSignedWeightDelta(diffKg, weightUnit) : 'Not set'}
                </span>
              );
            })()}
            <span className="font-label text-[11px] font-medium text-on-surface-variant uppercase tracking-wider mt-1 truncate max-w-full">
              {diffPct !== null ? `Change (${sign}${diffPct}%)` : 'Change'}
            </span>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          {/* Weight Trend Chart Card */}
          <section
            aria-label="Weight trend chart"
            className="rounded-3xl border border-outline-variant bg-surface p-4 flex flex-col gap-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col min-w-0">
                <span className="font-title text-[15px] font-semibold text-on-surface">Progress trend</span>
                <span className="font-label text-xs text-on-surface-variant tabular-nums truncate">
                  {chartOrdered.length > 0
                    ? `${chartOrdered[0].shortDate} – ${chartOrdered[chartOrdered.length - 1].shortDate} · Goal ${goalKg !== null ? formatWeight(goalKg, weightUnit) : 'Not set'}`
                    : `Goal ${goalKg !== null ? formatWeight(goalKg, weightUnit) : 'Not set'}`}
                </span>
              </div>
              <span className="font-mono text-xs font-medium px-2.5 py-1 rounded-md bg-surface-container-low border border-outline-variant text-on-surface tabular-nums whitespace-nowrap shrink-0">
                {activePoint
                  ? `${formatWeight(activePoint.weight, weightUnit)} · ${activePoint.shortDate}`
                  : latestWeight !== null
                  ? formatWeight(latestWeight, weightUnit)
                  : 'Not set'}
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
                {chartData.goalY !== null && (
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
                )}
                {!chartData.hasBounds && (
                  <text
                    x="173"
                    y="76"
                    textAnchor="middle"
                    fill="#686D78"
                    fontSize="12"
                    fontFamily="Instrument Sans, sans-serif"
                  >
                    No weight logs yet
                  </text>
                )}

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
                  const totalPts = chartData.pts.length;
                  const isLatest = i === totalPts - 1;
                  const isSelected = p.entry.id === selectedPointId;
                  const labelIndices =
                    totalPts <= 4
                      ? null
                      : new Set([
                          0,
                          Math.round((totalPts - 1) / 3),
                          Math.round((2 * (totalPts - 1)) / 3),
                          totalPts - 1,
                        ]);
                  const showLabel = !labelIndices || labelIndices.has(i);
                  return (
                    <g key={p.entry.id}>
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={16}
                        fill="transparent"
                        className="cursor-pointer"
                        onClick={() => setSelectedPointId(p.entry.id)}
                      />
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={isSelected ? 6 : isLatest ? 5 : 4}
                        fill={isSelected ? '#C2E846' : '#FFFFFF'}
                        stroke="#1E2025"
                        strokeWidth="2"
                        className="pointer-events-none"
                      />
                      {showLabel && (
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
                      )}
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
                    Goal: {goalKg !== null ? formatWeight(goalKg, weightUnit) : 'Not set'}
                  </span>
                </div>
                <span className="font-label text-xs font-semibold text-on-surface-variant tabular-nums">
                  {remainingKg !== null
                    ? `${formatWeight(remainingKg, weightUnit)} to go · ${progressPct}%`
                    : 'Not set'}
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
                onClick={handleExportEntries}
                aria-label="Export entries"
                className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface-variant hover:text-on-surface active:scale-95 transition-transform duration-100"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-2">
              {sortedNewest.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-outline-variant bg-surface px-4 py-6 text-center">
                  <p className="font-title text-[15px] font-semibold text-on-surface">
                    No weight logs yet
                  </p>
                  <p className="font-body text-xs text-on-surface-variant mt-1">
                    Tap the + button to record your first weigh-in.
                  </p>
                </div>
              ) : (
                sortedNewest.map((entry, idx) => {
                  const prev = sortedNewest[idx + 1];
                  const delta = prev ? entry.weight - prev.weight : null;
                  const isLoss = delta !== null && delta <= 0;

                return (
                  <article
                    key={entry.id}
                    className="rounded-2xl border border-outline-variant bg-surface px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-title text-[15px] font-semibold text-on-surface tabular-nums">
                          {formatWeight(entry.weight, weightUnit)}
                        </span>
                        {delta !== null && (
                          <span
                            className={`font-label text-[11px] font-semibold px-2 py-0.5 rounded-md tabular-nums ${
                              isLoss
                                ? 'bg-brand-lime/25 text-brand-green'
                                : 'bg-surface-container text-on-surface-variant'
                            }`}
                          >
                            {formatSignedWeightDelta(delta, weightUnit)}
                          </span>
                        )}
                      </div>
                      <span className="font-body text-xs text-on-surface-variant truncate">
                        {entry.dateLabel}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenEntryPhoto(entry.id)}
                      aria-label={entry.hasPhoto || entry.photoDataUrl ? 'Replace progress photo' : 'Add progress photo'}
                      className={`w-11 h-11 rounded-xl border border-outline-variant flex items-center justify-center shrink-0 active:scale-95 transition-all duration-100 ${
                        entry.hasPhoto || entry.photoDataUrl
                          ? 'bg-surface-container-low text-on-surface'
                          : 'bg-surface text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {entry.hasPhoto || entry.photoDataUrl ? (
                        <ImageIcon className="w-5 h-5" aria-hidden="true" />
                      ) : (
                        <ImagePlus className="w-5 h-5" aria-hidden="true" />
                      )}
                    </button>
                  </article>
                );
              }))}
            </div>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              onChange={handleEntryPhotoChange}
              className="hidden"
            />
          </section>
        </div>
      </main>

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
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface border border-outline-variant p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4 shadow-2xl"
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
                className="w-11 h-11 rounded-full border border-outline-variant flex items-center justify-center text-on-surface"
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
                    className={`w-full min-h-[48px] rounded-xl px-4 py-3 flex items-center justify-between font-label text-sm font-semibold transition-colors ${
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
