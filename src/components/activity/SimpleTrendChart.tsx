import { useMemo, useState } from 'react';

export interface TrendChartPoint {
  label: string;
  value: number;
  dateISO?: string;
  secondaryLabel?: string;
}

interface SimpleTrendChartProps {
  points: TrendChartPoint[];
  mode?: 'bar' | 'line';
  accentColor?: string;
  formatValue: (value: number) => string;
  invertY?: boolean; // For running pace: lower number = faster / higher on chart
  activeDateISO?: string;
  onSelectPoint?: (point: TrendChartPoint, index: number) => void;
  emptyLabel?: string;
  ariaLabel?: string;
}

export function SimpleTrendChart({
  points,
  mode = 'bar',
  accentColor = '#C2E846',
  formatValue,
  invertY = false,
  activeDateISO,
  onSelectPoint,
  emptyLabel = 'No recorded data for this timeframe yet.',
  ariaLabel = 'Trend chart',
}: SimpleTrendChartProps) {
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);

  const nonZeroPoints = useMemo(() => points.filter((p) => p.value > 0), [points]);

  const { minVal, maxVal } = useMemo(() => {
    if (nonZeroPoints.length === 0) return { minVal: 0, maxVal: 1 };
    const values = nonZeroPoints.map((p) => p.value);
    const min = Math.min(...values);
    const max = Math.max(...values);
    if (mode === 'bar' && !invertY) {
      return { minVal: 0, maxVal: max <= 0 ? 1 : max };
    }
    if (min === max) {
      const pad = Math.max(1, min * 0.15);
      return { minVal: Math.max(0, min - pad), maxVal: max + pad };
    }
    const pad = (max - min) * 0.16;
    return {
      minVal: Math.max(0, min - pad),
      maxVal: max + pad,
    };
  }, [invertY, mode, nonZeroPoints]);

  if (nonZeroPoints.length === 0) {
    return (
      <div className="h-32 rounded-2xl bg-surface-container-low flex items-center justify-center px-4 text-center">
        <p className="font-body text-xs text-on-surface-variant">{emptyLabel}</p>
      </div>
    );
  }

  const activePoint =
    focusedIdx !== null && points[focusedIdx]
      ? points[focusedIdx]
      : activeDateISO
        ? points.find((p) => p.dateISO === activeDateISO) ?? null
        : null;

  if (mode === 'bar') {
    const span = Math.max(0.0001, maxVal - minVal);
    return (
      <div className="flex flex-col gap-2" aria-label={ariaLabel}>
        <div className="flex items-center justify-between text-[11px] font-mono text-on-surface-variant tabular-nums min-h-[16px]">
          <span>
            {activePoint
              ? `${activePoint.secondaryLabel || activePoint.label}: ${
                  activePoint.value > 0 ? formatValue(activePoint.value) : '—'
                }`
              : `Peak: ${formatValue(invertY ? minVal : maxVal)}`}
          </span>
          {invertY && (
            <span className="font-label text-[10px]">Lower is faster</span>
          )}
        </div>

        <div className="relative h-28 flex items-end gap-1.5 sm:gap-2 pt-1">
          {points.map((pt, idx) => {
            const isSelected =
              (focusedIdx !== null && focusedIdx === idx) ||
              (focusedIdx === null && Boolean(activeDateISO && pt.dateISO === activeDateISO));
            const hasValue = pt.value > 0;
            let heightPct = 8;
            if (hasValue) {
              const normalized = invertY
                ? (maxVal - pt.value) / span
                : (pt.value - minVal) / span;
              heightPct = Math.max(18, Math.min(100, Math.round(normalized * 100)));
            }
            return (
              <button
                key={`${pt.label}-${pt.dateISO ?? idx}`}
                type="button"
                onClick={() => {
                  setFocusedIdx(idx);
                  onSelectPoint?.(pt, idx);
                }}
                onMouseEnter={() => setFocusedIdx(idx)}
                onMouseLeave={() => setFocusedIdx(null)}
                aria-label={`${pt.secondaryLabel || pt.label}: ${
                  hasValue ? formatValue(pt.value) : 'No data'
                }`}
                className="flex-1 min-w-0 h-full flex flex-col items-center justify-end gap-1.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
              >
                <div
                  className={`w-full max-w-[28px] rounded-t-md transition-colors duration-150 ${
                    !hasValue
                      ? 'bg-surface-container'
                      : isSelected
                        ? 'bg-primary'
                        : ''
                  }`}
                  style={{
                    height: `${heightPct}%`,
                    backgroundColor:
                      hasValue && !isSelected ? accentColor : undefined,
                  }}
                />
                <span
                  className={`font-label text-[11px] truncate max-w-full ${
                    isSelected
                      ? 'text-on-surface font-semibold'
                      : 'text-on-surface-variant'
                  }`}
                >
                  {pt.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // Line mode — responsive SVG chart with subtle gridlines, Y labels, and interactive points
  const viewW = 320;
  const viewH = 128;
  const padL = 8;
  const padR = 8;
  const padT = 12;
  const padB = 14;
  const innerW = viewW - padL - padR;
  const innerH = viewH - padT - padB;
  const span = Math.max(0.0001, maxVal - minVal);

  const plotted = points
    .map((pt, idx) => {
      if (pt.value <= 0) return null;
      const x =
        points.length === 1
          ? padL + innerW / 2
          : padL + (idx / (points.length - 1)) * innerW;
      const ratio = invertY
        ? (maxVal - pt.value) / span
        : (pt.value - minVal) / span;
      const y = padT + (1 - Math.max(0, Math.min(1, ratio))) * innerH;
      return { pt, idx, x, y };
    })
    .filter((v): v is NonNullable<typeof v> => v !== null);

  const pathD = plotted
    .map((item, i) => `${i === 0 ? 'M' : 'L'} ${item.x.toFixed(1)} ${item.y.toFixed(1)}`)
    .join(' ');

  const topTickVal = invertY ? Math.min(...nonZeroPoints.map((p) => p.value)) : Math.max(...nonZeroPoints.map((p) => p.value));
  const botTickVal = invertY ? Math.max(...nonZeroPoints.map((p) => p.value)) : Math.min(...nonZeroPoints.map((p) => p.value));

  return (
    <div className="flex flex-col gap-1.5" aria-label={ariaLabel}>
      <div className="flex items-center justify-between text-[11px] font-mono text-on-surface-variant tabular-nums min-h-[16px]">
        <span>
          {activePoint
            ? `${activePoint.secondaryLabel || activePoint.label}: ${
                activePoint.value > 0 ? formatValue(activePoint.value) : '—'
              }`
            : `Best: ${formatValue(topTickVal)}`}
        </span>
        <span className="font-label text-[10px]">
          {invertY ? 'Lower is faster' : `Low: ${formatValue(botTickVal)}`}
        </span>
      </div>

      <div className="w-full rounded-2xl bg-surface-container-low/70 px-2 pt-2 pb-1">
        <svg
          viewBox={`0 0 ${viewW} ${viewH}`}
          className="w-full h-32 overflow-visible"
          role="img"
          aria-label={ariaLabel}
        >
          {/* Subtle horizontal guide lines */}
          <line
            x1={padL}
            y1={padT}
            x2={viewW - padR}
            y2={padT}
            stroke="currentColor"
            strokeOpacity="0.1"
            strokeDasharray="3 4"
          />
          <line
            x1={padL}
            y1={padT + innerH / 2}
            x2={viewW - padR}
            y2={padT + innerH / 2}
            stroke="currentColor"
            strokeOpacity="0.08"
            strokeDasharray="3 4"
          />
          <line
            x1={padL}
            y1={padT + innerH}
            x2={viewW - padR}
            y2={padT + innerH}
            stroke="currentColor"
            strokeOpacity="0.12"
          />

          {/* Trend polyline */}
          {plotted.length > 1 && (
            <path
              d={pathD}
              fill="none"
              stroke={accentColor}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Data nodes */}
          {plotted.map(({ pt, idx, x, y }) => {
            const isSelected =
              (focusedIdx !== null && focusedIdx === idx) ||
              (focusedIdx === null && Boolean(activeDateISO && pt.dateISO === activeDateISO));
            return (
              <g
                key={`${pt.label}-${pt.dateISO ?? idx}`}
                className="cursor-pointer"
                onClick={() => {
                  setFocusedIdx(idx);
                  onSelectPoint?.(pt, idx);
                }}
                onMouseEnter={() => setFocusedIdx(idx)}
                onMouseLeave={() => setFocusedIdx(null)}
              >
                <circle cx={x} cy={y} r={12} fill="transparent" />
                <circle
                  cx={x}
                  cy={y}
                  r={isSelected ? 5.5 : 4}
                  fill={isSelected ? '#121316' : '#FFFFFF'}
                  stroke={isSelected ? '#121316' : accentColor}
                  strokeWidth="2.5"
                />
              </g>
            );
          })}
        </svg>

        {/* X-axis labels */}
        <div className="flex items-center justify-between px-1 pb-1">
          {points.map((pt, idx) => {
            const showLabel =
              points.length <= 8 || idx === 0 || idx === points.length - 1 || idx === Math.floor(points.length / 2);
            return (
              <span
                key={`lbl-${pt.label}-${idx}`}
                className={`font-label text-[10px] tabular-nums ${
                  showLabel ? 'text-on-surface-variant' : 'opacity-0'
                }`}
              >
                {pt.label}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
