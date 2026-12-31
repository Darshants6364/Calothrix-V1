interface WorkoutBarbellWidgetProps {
  completedDays: number;
  targetDays: number;
}

const VIEW_W = 220;
const VIEW_H = 84;
const CX = VIEW_W / 2;
const BAR_Y = 39;
const CENTER_GAP_HALF = 30;

export function WorkoutBarbellWidget({
  completedDays,
  targetDays,
}: WorkoutBarbellWidgetProps) {
  const safeTarget = Math.max(1, Math.round(targetDays || 1));
  const safeCompleted = Math.max(0, Math.round(completedDays || 0));
  const plateCount = Math.min(7, safeTarget);
  const filledPairs = Math.min(plateCount, safeCompleted);

  const plateGap = plateCount <= 3 ? 4 : plateCount <= 5 ? 3 : 2.5;
  const plateWidth =
    plateCount === 1
      ? 14
      : plateCount === 2
        ? 13
        : plateCount === 3
          ? 12
          : plateCount === 4
            ? 10.5
            : plateCount === 5
              ? 9
              : plateCount === 6
                ? 7.6
                : 6.6;

  const maxH = 66;
  const minH = plateCount === 1 ? 66 : plateCount === 2 ? 50 : 38;
  const rx = Math.min(4.2, plateWidth * 0.34);

  const plates = Array.from({ length: plateCount }, (_, i) => {
    const height =
      plateCount === 1
        ? maxH
        : maxH - (i / (plateCount - 1)) * (maxH - minH);
    const y = BAR_Y - height / 2;
    const leftX =
      CX - CENTER_GAP_HALF - (i + 1) * plateWidth - i * plateGap;
    const rightX = CX + CENTER_GAP_HALF + i * (plateWidth + plateGap);
    const filled = i < filledPairs;
    return { i, height, y, leftX, rightX, filled };
  });

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      className="w-full h-auto block select-none"
      role="img"
      aria-label={`${safeCompleted} of ${safeTarget} weekly workout days completed`}
    >
      {/* Horizontal Barbell Shaft */}
      <rect
        x={4}
        y={BAR_Y - 4}
        width={VIEW_W - 8}
        height={8}
        rx={4}
        fill="#8E96A4"
      />

      {/* Center Readout Above Bar + Stacked Sublabel Below Bar */}
      <text
        x={CX}
        y={26}
        textAnchor="middle"
        className="fill-on-surface font-headline"
        fontSize="19"
        fontWeight="700"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {safeCompleted} / {safeTarget}
      </text>
      <text
        x={CX}
        y={55}
        textAnchor="middle"
        className="fill-on-surface-variant font-label"
        fontSize="11"
        fontWeight="600"
      >
        <tspan x={CX} dy="0">
          days
        </tspan>
        <tspan x={CX} dy="12">
          done
        </tspan>
      </text>

      {/* Symmetrical Graduated Weight Plates (Fill Inside-Out in Real Time) */}
      {plates.map((p) => {
        const fill = p.filled ? '#C6F24E' : '#E5E7EC';
        const stroke = p.filled ? '#A8D82C' : '#D5D9E0';
        const plateStyle = {
          transition:
            'fill 280ms cubic-bezier(0.16, 1, 0.3, 1), stroke 280ms cubic-bezier(0.16, 1, 0.3, 1)',
        };
        return (
          <g key={p.i}>
            <rect
              x={p.leftX.toFixed(2)}
              y={p.y.toFixed(2)}
              width={plateWidth}
              height={p.height.toFixed(2)}
              rx={rx.toFixed(2)}
              fill={fill}
              stroke={stroke}
              strokeWidth="0.9"
              style={plateStyle}
            />
            <rect
              x={p.rightX.toFixed(2)}
              y={p.y.toFixed(2)}
              width={plateWidth}
              height={p.height.toFixed(2)}
              rx={rx.toFixed(2)}
              fill={fill}
              stroke={stroke}
              strokeWidth="0.9"
              style={plateStyle}
            />
          </g>
        );
      })}
    </svg>
  );
}
