import { useMemo, useState } from 'react';
import type { OutdoorActivityType, OutdoorTelemetrySample } from '../../types/calothrix';
import {
  ACTIVITY_PROFILES,
  formatDistanceWithUnit,
  formatDurationHMS,
  formatPace,
  formatSpeedWithUnit,
} from '../../utils/outdoorMetrics';

interface OutdoorTelemetryGraphProps {
  activityType: OutdoorActivityType;
  samples: OutdoorTelemetrySample[];
  isImperial: boolean;
  avgSpeedKmh?: number;
  maxSpeedKmh?: number;
  elevationGainM?: number;
  startedAtText?: string;
  compact?: boolean;
}

export function OutdoorTelemetryGraph({
  activityType,
  samples,
  isImperial,
  avgSpeedKmh = 0,
  maxSpeedKmh = 0,
  elevationGainM = 0,
  startedAtText,
  compact = false,
}: OutdoorTelemetryGraphProps) {
  const accent = ACTIVITY_PROFILES[activityType].accentColor;
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = compact ? 280 : 520;
  const height = compact ? 76 : 132;
  const padX = compact ? 6 : 14;
  const padTop = compact ? 8 : 14;
  const padBottom = compact ? 8 : 22;

  const normalized = useMemo(() => {
    if (samples.length === 0) return [];
    if (samples.length === 1) {
      const s = samples[0];
      return [s, { ...s, elapsedSec: s.elapsedSec + 1 }];
    }
    return samples;
  }, [samples]);

  const stats = useMemo(() => {
    if (normalized.length === 0) {
      return {
        maxSpeed: Math.max(8, maxSpeedKmh || 10),
        avgSpeed: avgSpeedKmh,
        minElev: 0,
        maxElev: 0,
        hasElev: false,
        totalDistKm: 0,
        totalSecs: 0,
      };
    }

    let peak = Math.max(maxSpeedKmh, 4);
    let elevMin = Number.POSITIVE_INFINITY;
    let elevMax = Number.NEGATIVE_INFINITY;
    let elevCount = 0;

    for (const pt of normalized) {
      if (pt.speedKmh > peak) peak = pt.speedKmh;
      if (typeof pt.elevationM === 'number' && Number.isFinite(pt.elevationM)) {
        elevCount += 1;
        if (pt.elevationM < elevMin) elevMin = pt.elevationM;
        if (pt.elevationM > elevMax) elevMax = pt.elevationM;
      }
    }

    const last = normalized[normalized.length - 1];
    return {
      maxSpeed: peak * 1.12,
      avgSpeed: avgSpeedKmh,
      minElev: elevCount >= 2 ? elevMin : 0,
      maxElev: elevCount >= 2 ? elevMax : 0,
      hasElev: elevCount >= 2 && elevMax - elevMin >= 0.5,
      totalDistKm: last.distanceKm,
      totalSecs: last.elapsedSec,
    };
  }, [normalized, maxSpeedKmh, avgSpeedKmh]);

  const geometry = useMemo(() => {
    if (normalized.length < 2) return null;
    const innerW = width - padX * 2;
    const innerH = height - padTop - padBottom;
    const startSec = normalized[0].elapsedSec;
    const spanSec = Math.max(1, normalized[normalized.length - 1].elapsedSec - startSec);

    const speedCoords = normalized.map((s, idx) => {
      const ratioX =
        spanSec > 0 ? (s.elapsedSec - startSec) / spanSec : idx / Math.max(1, normalized.length - 1);
      const x = padX + ratioX * innerW;
      const ratioY = Math.max(0, Math.min(1, s.speedKmh / Math.max(1, stats.maxSpeed)));
      const y = padTop + innerH - ratioY * innerH;
      return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), sample: s };
    });

    const speedLine = speedCoords
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
      .join(' ');
    const baseY = padTop + innerH;
    const speedArea = `${speedLine} L ${speedCoords[speedCoords.length - 1].x} ${baseY} L ${speedCoords[0].x} ${baseY} Z`;

    const avgY =
      stats.avgSpeed > 0
        ? Number(
            (
              padTop +
              innerH -
              Math.max(0, Math.min(1, stats.avgSpeed / Math.max(1, stats.maxSpeed))) * innerH
            ).toFixed(1)
          )
        : null;

    let elevLine = '';
    if (stats.hasElev) {
      const elevSpan = Math.max(1, stats.maxElev - stats.minElev);
      const elevPts: string[] = [];
      normalized.forEach((s, idx) => {
        if (typeof s.elevationM !== 'number' || !Number.isFinite(s.elevationM)) return;
        const x = speedCoords[idx].x;
        const ratioE = Math.max(0, Math.min(1, (s.elevationM - stats.minElev) / elevSpan));
        // Plot elevation comfortably in lower 65% band behind speed line
        const y = padTop + innerH - ratioE * (innerH * 0.6);
        elevPts.push(`${elevPts.length === 0 ? 'M' : 'L'} ${x} ${y.toFixed(1)}`);
      });
      elevLine = elevPts.join(' ');
    }

    return { speedCoords, speedLine, speedArea, avgY, elevLine, baseY, innerW };
  }, [normalized, stats, width, height, padX, padTop, padBottom]);

  const activePoint =
    hoverIdx !== null && geometry?.speedCoords[hoverIdx] ? geometry.speedCoords[hoverIdx] : null;
  const gradientId = useMemo(
    () => `outdoor-speed-grad-${activityType}-${compact ? 'sm' : 'lg'}`,
    [activityType, compact]
  );

  if (compact) {
    return (
      <div className="w-full h-full flex flex-col justify-between bg-[#121419] rounded-xl border border-[#2C3038] p-2">
        <div className="flex items-center justify-between gap-1 text-[10px] font-label text-[#A1A6B0]">
          <span className="uppercase tracking-wider">Pace Graph</span>
          <span className="font-mono text-white tabular-nums">
            {formatSpeedWithUnit(avgSpeedKmh, isImperial)}
          </span>
        </div>
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-[54px] block" aria-hidden="true">
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={accent} stopOpacity="0.45" />
              <stop offset="100%" stopColor={accent} stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {geometry ? (
            <>
              {geometry.avgY !== null && (
                <line
                  x1={padX}
                  x2={width - padX}
                  y1={geometry.avgY}
                  y2={geometry.avgY}
                  stroke="#525866"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              )}
              <path d={geometry.speedArea} fill={`url(#${gradientId})`} />
              <path
                d={geometry.speedLine}
                fill="none"
                stroke={accent}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </>
          ) : (
            <line
              x1={padX}
              x2={width - padX}
              y1={height / 2}
              y2={height / 2}
              stroke="#2C3038"
              strokeDasharray="4 4"
              strokeWidth="1.5"
            />
          )}
        </svg>
      </div>
    );
  }

  return (
    <section
      aria-label="Speed and elevation graph"
      className="bg-[#191B1F] rounded-[20px] border border-[#2C3038] p-3.5 sm:p-4 flex flex-col gap-2.5"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex flex-col">
          <h2 className="font-headline text-sm font-bold text-white">
            Live Speed &amp; Elevation Graph
          </h2>
          <p className="font-body text-[11px] text-[#A1A6B0] tabular-nums">
            {activePoint
              ? `${formatSpeedWithUnit(activePoint.sample.speedKmh, isImperial)} · ${formatPace(
                  activePoint.sample.speedKmh,
                  isImperial
                )} at ${formatDurationHMS(activePoint.sample.elapsedSec)}`
              : [
                  startedAtText ? `Started ${startedAtText}` : null,
                  maxSpeedKmh > 0 ? `Peak ${formatSpeedWithUnit(maxSpeedKmh, isImperial)}` : null,
                  elevationGainM >= 1 ? `+${Math.round(elevationGainM)} m gain` : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Real-time speed, pace & elevation curve'}
          </p>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-label text-[#A1A6B0] shrink-0">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: accent }}
              aria-hidden="true"
            />
            Speed
          </span>
          {stats.hasElev && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-0.5 bg-[#94A3B8] shrink-0" aria-hidden="true" />
              Elev
            </span>
          )}
        </div>
      </div>

      <div className="relative w-full rounded-2xl bg-[#121419] border border-[#262A34] px-2 pt-2 pb-1.5">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-[126px] sm:h-[144px] block touch-pan-y"
          role="img"
          aria-label="Activity speed and elevation profile chart"
          onPointerMove={(e) => {
            if (!geometry || geometry.speedCoords.length === 0) return;
            const rect = e.currentTarget.getBoundingClientRect();
            if (rect.width <= 0) return;
            const relX = ((e.clientX - rect.left) / rect.width) * width;
            let nearest = 0;
            let bestDist = Infinity;
            geometry.speedCoords.forEach((pt, idx) => {
              const d = Math.abs(pt.x - relX);
              if (d < bestDist) {
                bestDist = d;
                nearest = idx;
              }
            });
            setHoverIdx(nearest);
          }}
          onPointerLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={accent} stopOpacity="0.42" />
              <stop offset="100%" stopColor={accent} stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* Reference horizontal grid lines */}
          {[0.25, 0.5, 0.75, 1].map((frac) => {
            const y = padTop + (height - padTop - padBottom) * frac;
            return (
              <line
                key={frac}
                x1={padX}
                x2={width - padX}
                y1={y}
                y2={y}
                stroke="#222630"
                strokeWidth="1"
              />
            );
          })}

          {geometry ? (
            <>
              {geometry.elevLine && (
                <path
                  d={geometry.elevLine}
                  fill="none"
                  stroke="#94A3B8"
                  strokeOpacity="0.55"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {geometry.avgY !== null && (
                <line
                  x1={padX}
                  x2={width - padX}
                  y1={geometry.avgY}
                  y2={geometry.avgY}
                  stroke="#64748B"
                  strokeDasharray="4 4"
                  strokeWidth="1.2"
                />
              )}
              <path d={geometry.speedArea} fill={`url(#${gradientId})`} />
              <path
                d={geometry.speedLine}
                fill="none"
                stroke={accent}
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {activePoint ? (
                <g>
                  <line
                    x1={activePoint.x}
                    x2={activePoint.x}
                    y1={padTop}
                    y2={geometry.baseY}
                    stroke="#FFFFFF"
                    strokeOpacity="0.35"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  <circle
                    cx={activePoint.x}
                    cy={activePoint.y}
                    r="4.5"
                    fill={accent}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                </g>
              ) : (
                <circle
                  cx={geometry.speedCoords[geometry.speedCoords.length - 1].x}
                  cy={geometry.speedCoords[geometry.speedCoords.length - 1].y}
                  r="4"
                  fill={accent}
                  stroke="#FFFFFF"
                  strokeWidth="1.8"
                />
              )}
            </>
          ) : (
            <text
              x={width / 2}
              y={height / 2}
              textAnchor="middle"
              fill="#7D8492"
              fontSize="12"
              fontFamily="Instrument Sans, system-ui, sans-serif"
            >
              Start tracking to plot your live pace &amp; speed graph
            </text>
          )}
        </svg>

        <div className="flex items-center justify-between px-1 pt-1 text-[10px] font-mono text-[#7D8492] tabular-nums">
          <span>{startedAtText ? `Start · ${startedAtText}` : '0:00'}</span>
          <span>
            {stats.totalDistKm > 0
              ? formatDistanceWithUnit(stats.totalDistKm / 2, isImperial)
              : 'Midpoint'}
          </span>
          <span>
            {stats.totalDistKm > 0
              ? formatDistanceWithUnit(stats.totalDistKm, isImperial)
              : formatDurationHMS(stats.totalSecs)}
          </span>
        </div>
      </div>
    </section>
  );
}
