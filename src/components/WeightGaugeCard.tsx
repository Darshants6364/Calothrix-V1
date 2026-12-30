import { ChevronRight } from 'lucide-react';
import { formatWeight, formatWeightValue, kgToUnit, type WeightUnit } from '../utils/units';

interface WeightGaugeCardProps {
  latestWeightKg: number | null;
  weightStartKg: number | null;
  weightGoalKg: number | null;
  weightUnit: WeightUnit;
  progressPct: number;
  isGainGoal: boolean;
  isMaintainGoal: boolean;
  onClick: () => void;
}

const VIEW_W = 396;
const VIEW_H = 196;
const CX = 198;
const CY = 170;
const ARC_R = 112;
const ARC_SW = 19;
const START_DEG = 140;
const GOAL_DEG = 40;
const SPAN_DEG = START_DEG - GOAL_DEG; // 100°

function polar(angleDeg: number, radius: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: CX + radius * Math.cos(rad),
    y: CY - radius * Math.sin(rad),
  };
}

function arcPath(startDeg: number, endDeg: number, radius: number): string {
  const p1 = polar(startDeg, radius);
  const p2 = polar(endDeg, radius);
  const largeArc = Math.abs(startDeg - endDeg) > 180 ? 1 : 0;
  return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
}

function formatMarkerNum(kg: number, unit: WeightUnit): string {
  const val = kgToUnit(kg, unit);
  return Math.abs(val - Math.round(val)) < 0.05 ? String(Math.round(val)) : val.toFixed(1);
}

const TICKS = Array.from({ length: 31 }, (_, i) => {
  const angle = 180 - i * 6;
  const isMajor = i % 5 === 0;
  const outer = polar(angle, ARC_R - ARC_SW / 2 - 4);
  const inner = polar(angle, ARC_R - ARC_SW / 2 - (isMajor ? 13 : 9));
  return { i, outer, inner, isMajor };
});

export function WeightGaugeCard({
  latestWeightKg,
  weightStartKg,
  weightGoalKg,
  weightUnit,
  progressPct,
  isGainGoal,
  isMaintainGoal,
  onClick,
}: WeightGaugeCardProps) {
  const hasCurrent = latestWeightKg !== null && Number.isFinite(latestWeightKg);
  const hasStart = weightStartKg !== null && Number.isFinite(weightStartKg);
  const hasGoal = weightGoalKg !== null && Number.isFinite(weightGoalKg);
  const hasJourney = hasStart && hasGoal;

  // Compute progress arc and indicator dot position along the semicircle
  let progressArcEndDeg: number | null = null;
  let dotAngleDeg: number | null = null;

  if (hasCurrent && hasJourney && weightStartKg !== null && weightGoalKg !== null && latestWeightKg !== null) {
    if (isMaintainGoal) {
      const offsetRatio = Math.max(-1, Math.min(1, (latestWeightKg - weightGoalKg) / 3));
      dotAngleDeg = 90 - offsetRatio * 42;
      progressArcEndDeg = dotAngleDeg;
    } else {
      const totalDelta = weightGoalKg - weightStartKg;
      const rawRatio = Math.abs(totalDelta) > 0.01 ? (latestWeightKg - weightStartKg) / totalDelta : 0;
      const clampedArc = Math.max(0, Math.min(1, rawRatio));
      progressArcEndDeg = START_DEG - clampedArc * SPAN_DEG;
      // Allow dot to gently travel into the outer gray wings if user temporarily moves past start/goal
      const unclampedDot = START_DEG - rawRatio * SPAN_DEG;
      dotAngleDeg = Math.max(6, Math.min(174, unclampedDot));
    }
  } else if (hasCurrent) {
    dotAngleDeg = 90;
  }

  const deltaKg =
    hasCurrent && hasStart && latestWeightKg !== null && weightStartKg !== null
      ? latestWeightKg - weightStartKg
      : null;

  let deltaLabel = 'Tap to log your weight';
  if (hasCurrent && deltaKg !== null) {
    const absDisplay = formatWeightValue(Math.abs(deltaKg), weightUnit);
    if (isMaintainGoal && hasGoal && weightGoalKg !== null && latestWeightKg !== null && Math.abs(latestWeightKg - weightGoalKg) <= 0.5) {
      deltaLabel = 'On target';
    } else if (Math.abs(deltaKg) < 0.05) {
      deltaLabel = 'At starting weight';
    } else if (deltaKg > 0) {
      deltaLabel = `+${absDisplay} ${weightUnit} gained`;
    } else {
      deltaLabel = `-${absDisplay} ${weightUnit} lost`;
    }
  } else if (hasCurrent) {
    deltaLabel = 'Set a goal to track progress';
  }

  const toGoText = (() => {
    if (!hasCurrent || !hasGoal || latestWeightKg === null || weightGoalKg === null) {
      return 'Not set';
    }
    const diff = isGainGoal
      ? weightGoalKg - latestWeightKg
      : isMaintainGoal
        ? Math.abs(latestWeightKg - weightGoalKg)
        : latestWeightKg - weightGoalKg;
    if (isMaintainGoal) {
      return Math.abs(diff) <= 0.5 ? 'On target' : formatWeight(Math.abs(diff), weightUnit);
    }
    if (diff <= 0.05) return 'Goal met';
    return formatWeight(diff, weightUnit);
  })();

  const startTickInner = polar(START_DEG, ARC_R - ARC_SW / 2 - 4);
  const startTickOuter = polar(START_DEG, ARC_R + ARC_SW / 2 + 6);
  const startLabelPos = polar(START_DEG, ARC_R + ARC_SW / 2 + 13);

  const goalTickInner = polar(GOAL_DEG, ARC_R - ARC_SW / 2 - 4);
  const goalTickOuter = polar(GOAL_DEG, ARC_R + ARC_SW / 2 + 6);
  const goalLabelPos = polar(GOAL_DEG, ARC_R + ARC_SW / 2 + 13);

  const dotPos = dotAngleDeg !== null ? polar(dotAngleDeg, ARC_R) : null;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="View weight tracking"
      className="w-full h-full rounded-3xl bg-surface p-4 min-[380px]:p-5 border border-outline-variant flex flex-col justify-between gap-2 text-left hover:border-outline/50 active:scale-[0.99] transition-all duration-100"
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2 w-full">
        <span className="font-headline text-[16px] font-bold text-on-surface tracking-[-0.01em]">
          Current weight ({weightUnit})
        </span>
        <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
      </div>

      {/* Semi-Circular Precision Scale Gauge */}
      <div className="relative w-full max-w-[396px] mx-auto my-auto">
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          className="w-full h-auto block overflow-visible"
          role="img"
          aria-label={
            hasCurrent && latestWeightKg !== null
              ? `Current weight ${formatWeight(latestWeightKg, weightUnit)}, ${progressPct}% progress`
              : 'Weight progress gauge'
          }
        >
          {/* Full gray outer scale track */}
          <path
            d={arcPath(180, 0, ARC_R)}
            fill="none"
            stroke="#E4E5E9"
            strokeWidth={ARC_SW}
            strokeLinecap="butt"
          />

          {/* Radial inner tick marks */}
          {TICKS.map((t) => (
            <line
              key={t.i}
              x1={t.outer.x.toFixed(2)}
              y1={t.outer.y.toFixed(2)}
              x2={t.inner.x.toFixed(2)}
              y2={t.inner.y.toFixed(2)}
              stroke={t.isMajor ? '#8E929B' : '#C9CCD2'}
              strokeWidth={t.isMajor ? 2 : 1.3}
              strokeLinecap="round"
            />
          ))}

          {/* Start → Goal journey track (soft sage-lime) */}
          {hasJourney && (
            <path
              d={arcPath(START_DEG, GOAL_DEG, ARC_R)}
              fill="none"
              stroke="#DCE5BE"
              strokeWidth={ARC_SW}
              strokeLinecap="butt"
            />
          )}

          {/* Active completed progress arc (bright lime) */}
          {hasJourney &&
            progressArcEndDeg !== null &&
            !isMaintainGoal &&
            START_DEG - progressArcEndDeg > 0.5 && (
              <path
                d={arcPath(START_DEG, progressArcEndDeg, ARC_R)}
                fill="none"
                stroke="#C5F04A"
                strokeWidth={ARC_SW}
                strokeLinecap="butt"
              />
            )}

          {/* Maintain highlight band */}
          {hasJourney && isMaintainGoal && (
            <path
              d={arcPath(106, 74, ARC_R)}
              fill="none"
              stroke="#C5F04A"
              strokeWidth={ARC_SW}
              strokeLinecap="butt"
            />
          )}

          {/* Blue Start marker tick & label */}
          {hasStart && weightStartKg !== null && (
            <>
              <line
                x1={startTickInner.x.toFixed(2)}
                y1={startTickInner.y.toFixed(2)}
                x2={startTickOuter.x.toFixed(2)}
                y2={startTickOuter.y.toFixed(2)}
                stroke="#4DB8F5"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <text
                x={(startLabelPos.x - 2).toFixed(1)}
                y={(startLabelPos.y - 4).toFixed(1)}
                textAnchor="end"
                className="fill-on-surface font-label"
                fontSize="12"
                fontWeight="700"
              >
                {formatMarkerNum(weightStartKg, weightUnit)} start
              </text>
            </>
          )}

          {/* Coral Goal marker tick & label */}
          {hasGoal && weightGoalKg !== null && (
            <>
              <line
                x1={goalTickInner.x.toFixed(2)}
                y1={goalTickInner.y.toFixed(2)}
                x2={goalTickOuter.x.toFixed(2)}
                y2={goalTickOuter.y.toFixed(2)}
                stroke="#F97366"
                strokeWidth="3"
                strokeLinecap="round"
              />
              <text
                x={(goalLabelPos.x + 2).toFixed(1)}
                y={(goalLabelPos.y - 4).toFixed(1)}
                textAnchor="start"
                className="fill-on-surface font-label"
                fontSize="12"
                fontWeight="700"
              >
                {formatMarkerNum(weightGoalKg, weightUnit)} goal
              </text>
            </>
          )}

          {/* Current weight indicator ring dot */}
          {dotPos && (
            <circle
              cx={dotPos.x.toFixed(2)}
              cy={dotPos.y.toFixed(2)}
              r="9.5"
              fill="#FFFFFF"
              stroke="#C5F04A"
              strokeWidth="5"
            />
          )}
        </svg>

        {/* Center Readout tucked inside the semicircle */}
        <div className="pointer-events-none absolute inset-x-0 bottom-[6%] flex flex-col items-center justify-end text-center px-8">
          <span className="font-headline text-[36px] min-[380px]:text-[44px] leading-none font-bold tracking-[-0.03em] text-on-surface tabular-nums">
            {hasCurrent && latestWeightKg !== null
              ? formatWeightValue(latestWeightKg, weightUnit)
              : '—'}
          </span>
          <span className="font-label text-[11px] min-[380px]:text-[13px] font-bold text-on-surface tabular-nums mt-1.5 leading-tight max-w-full">
            {deltaLabel}
          </span>
        </div>
      </div>

      {/* Hairline Footer: Start | Progress | To go */}
      <div className="w-full grid grid-cols-3 gap-2 border-t border-outline-variant/80 pt-3.5 text-center">
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="font-label text-xs font-medium text-on-surface-variant">Start</span>
          <span className="font-headline text-[15px] min-[380px]:text-[17px] font-bold text-on-surface tabular-nums truncate">
            {hasStart && weightStartKg !== null ? formatWeight(weightStartKg, weightUnit) : 'Not set'}
          </span>
        </div>

        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="font-label text-xs font-medium text-on-surface-variant">Progress</span>
          <span className="font-headline text-[15px] min-[380px]:text-[17px] font-bold text-on-surface tabular-nums truncate">
            {hasCurrent && hasJourney ? `${progressPct}%` : '—'}
          </span>
        </div>

        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="font-label text-xs font-medium text-on-surface-variant">To go</span>
          <span className="font-headline text-[15px] min-[380px]:text-[17px] font-bold text-on-surface tabular-nums truncate">
            {toGoText}
          </span>
        </div>
      </div>
    </button>
  );
}
