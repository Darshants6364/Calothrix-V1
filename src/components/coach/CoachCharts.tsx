import React from 'react';

interface WeeklyCapsuleBarsProps {
  values: number[];
  goal: number;
  dayLabels: string[];
  color: string;
  selectedIdx: number;
  onSelectIdx: (idx: number) => void;
  unitLabel?: string;
}

export function WeeklyCapsuleBars({
  values,
  goal,
  dayLabels,
  color,
  selectedIdx,
  onSelectIdx,
  unitLabel = '',
}: WeeklyCapsuleBarsProps) {
  const barHeight = 84;
  const topOffset = 22;
  const labelY = topOffset + barHeight + 18;
  const totalHeight = labelY + 6;
  const maxVal = Math.max(1, goal * 1.15, ...values);
  const goalY = goal > 0 ? topOffset + barHeight - Math.min(1, goal / maxVal) * barHeight : null;

  return (
    <svg
      viewBox={`0 0 280 ${totalHeight}`}
      className="w-full overflow-visible select-none"
      role="img"
      aria-label="7 day client progress bars"
    >
      {goalY !== null && (
        <line
          x1={6}
          x2={274}
          y1={goalY}
          y2={goalY}
          stroke="#686D78"
          strokeOpacity={0.45}
          strokeWidth={1.2}
          strokeDasharray="4 4"
        />
      )}

      {values.map((val, idx) => {
        const colCenterX = idx * 40 + 20;
        const barX = colCenterX - 10;
        const ratio = val > 0 ? Math.min(1, Math.max(0.1, val / maxVal)) : 0;
        const fillH = ratio * barHeight;
        const fillY = topOffset + (barHeight - fillH);
        const isSelected = idx === selectedIdx;

        return (
          <g
            key={`${dayLabels[idx]}-${idx}`}
            onClick={() => onSelectIdx(idx)}
            className="cursor-pointer"
          >
            <text
              x={colCenterX}
              y={topOffset - 7}
              textAnchor="middle"
              fill={isSelected ? '#141619' : '#525660'}
              fontSize="10"
              fontWeight={isSelected ? '700' : '500'}
              fontFamily="Source Code Pro, monospace"
            >
              {val > 0 ? `${Math.round(val).toLocaleString()}${unitLabel}` : '–'}
            </text>

            <rect
              x={barX}
              y={topOffset}
              width={20}
              height={barHeight}
              rx={10}
              fill={isSelected ? '#E2E4E9' : '#EDEEF2'}
            />

            {fillH > 0 && (
              <rect
                x={barX}
                y={fillY}
                width={20}
                height={fillH}
                rx={10}
                fill={color}
                fillOpacity={isSelected ? 1 : 0.72}
              />
            )}

            {isSelected && (
              <rect
                x={barX - 2}
                y={topOffset - 2}
                width={24}
                height={barHeight + 4}
                rx={12}
                fill="none"
                stroke="#1E2025"
                strokeWidth={1.5}
              />
            )}

            <text
              x={colCenterX}
              y={labelY}
              textAnchor="middle"
              fill={isSelected ? '#141619' : '#525660'}
              fontSize="11"
              fontWeight={isSelected ? '700' : '500'}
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

interface MacroConcentricRingsProps {
  protein: number;
  proteinGoal: number;
  carbs: number;
  carbsGoal: number;
  fat: number;
  fatGoal: number;
  kcal: number;
  kcalGoal: number;
}

export function MacroConcentricRings({
  protein,
  proteinGoal,
  carbs,
  carbsGoal,
  fat,
  fatGoal,
  kcal,
  kcalGoal,
}: MacroConcentricRingsProps) {
  const outerArcMax = 267.66;
  const outerCirc = 339.29;
  const midArcMax = 218.1;
  const midCirc = 276.46;
  const innerArcMax = 168.53;
  const innerCirc = 213.63;

  const carbsArc = (outerArcMax * Math.min(1, carbs / Math.max(1, carbsGoal))).toFixed(2);
  const proteinArc = (midArcMax * Math.min(1, protein / Math.max(1, proteinGoal))).toFixed(2);
  const fatArc = (innerArcMax * Math.min(1, fat / Math.max(1, fatGoal))).toFixed(2);

  return (
    <div className="relative w-28 h-28 min-[360px]:w-32 min-[360px]:h-32 shrink-0 flex items-center justify-center">
      <svg
        viewBox="0 0 120 120"
        className="w-28 h-28 min-[360px]:w-32 min-[360px]:h-32"
        style={{ transform: 'rotate(38deg)' }}
        role="img"
        aria-label="Macro rings"
      >
        {/* Outer C-Ring: Carbs */}
        <circle
          cx="60"
          cy="60"
          r="54"
          fill="none"
          stroke="#EDEEF2"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeDasharray={`${outerArcMax} ${outerCirc}`}
        />
        <circle
          cx="60"
          cy="60"
          r="54"
          fill="none"
          stroke="#C6F24E"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeDasharray={`${carbsArc} ${outerCirc}`}
          className="transition-all duration-300"
        />

        {/* Middle C-Ring: Protein */}
        <circle
          cx="60"
          cy="60"
          r="44"
          fill="none"
          stroke="#EDEEF2"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeDasharray={`${midArcMax} ${midCirc}`}
        />
        <circle
          cx="60"
          cy="60"
          r="44"
          fill="none"
          stroke="#FF7A66"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeDasharray={`${proteinArc} ${midCirc}`}
          className="transition-all duration-300"
        />

        {/* Inner C-Ring: Fat */}
        <circle
          cx="60"
          cy="60"
          r="34"
          fill="none"
          stroke="#EDEEF2"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeDasharray={`${innerArcMax} ${innerCirc}`}
        />
        <circle
          cx="60"
          cy="60"
          r="34"
          fill="none"
          stroke="#5BC0FF"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeDasharray={`${fatArc} ${innerCirc}`}
          className="transition-all duration-300"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-2">
        <span className="font-headline text-base min-[360px]:text-lg font-bold text-on-surface tabular-nums leading-none">
          {kcal.toLocaleString()}
        </span>
        <span className="font-label text-[10px] font-medium text-on-surface-variant mt-1 tabular-nums">
          {kcalGoal.toLocaleString()} kcal
        </span>
      </div>
    </div>
  );
}

interface ClientWeightSparklineProps {
  values: number[];
  goalKg: number;
}

export function ClientWeightSparkline({ values, goalKg }: ClientWeightSparklineProps) {
  const width = 260;
  const height = 64;
  const safeValues = values.length > 0 ? values : [goalKg];
  const min = Math.min(...safeValues, goalKg) - 0.5;
  const max = Math.max(...safeValues, goalKg) + 0.5;
  const span = Math.max(0.8, max - min);

  const points = safeValues.map((val, idx) => {
    const x = safeValues.length === 1 ? width / 2 : (idx / (safeValues.length - 1)) * width;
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
      viewBox={`-4 -6 ${width + 12} ${height + 14}`}
      className="w-full"
      role="img"
      aria-label="7 day client weight trend"
    >
      {areaD && <path d={areaD} fill="#1E2025" fillOpacity="0.06" />}
      <line
        x1={0}
        x2={width}
        y1={goalY}
        y2={goalY}
        stroke="#686D78"
        strokeOpacity={0.55}
        strokeDasharray="4 4"
      />
      {points.length > 1 && (
        <path
          d={pathD}
          fill="none"
          stroke="#1E2025"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {points.map(([x, y], idx) => (
        <circle
          key={idx}
          cx={x}
          cy={y}
          r={idx === points.length - 1 ? 4.5 : 2.5}
          fill={idx === points.length - 1 ? '#FFFFFF' : '#1E2025'}
          stroke="#1E2025"
          strokeWidth={idx === points.length - 1 ? 2.4 : 0}
        />
      ))}
      <circle
        cx={last[0]}
        cy={last[1]}
        r={4.5}
        fill="#FFFFFF"
        stroke="#1E2025"
        strokeWidth="2.4"
      />
    </svg>
  );
}
