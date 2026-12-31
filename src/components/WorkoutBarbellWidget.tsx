interface WorkoutBarbellWidgetProps {
  completedDays: number;
  targetDays: number;
}

const VIEW_W = 296;
const VIEW_H = 74;
const CX = VIEW_W / 2;
const BAR_Y = 37;
const CENTER_GAP_HALF = 37;

export function WorkoutBarbellWidget({
  completedDays,
  targetDays,
}: WorkoutBarbellWidgetProps) {
  const safeTarget = Math.max(1, Math.round(targetDays || 1));
  const safeCompleted = Math.max(0, Math.round(completedDays || 0));
  const plateCount = Math.min(7, safeTarget);
  const filledPairs = Math.min(plateCount, safeCompleted);

  const plateGap = plateCount <= 3 ? 5 : plateCount <= 5 ? 4 : 3;
  const plateWidth =
    plateCount === 1
      ? 18
      : plateCount === 2
        ? 16
        : plateCount === 3
          ? 15
          : plateCount === 4
            ? 13
            : plateCount === 5
              ? 11
              : plateCount === 6
                ? 9.5
                : 8.5;

  const maxH = 58;
  const minH = plateCount === 1 ? 58 : plateCount === 2 ? 46 : 34;
  const rx = Math.min(5, plateWidth * 0.34);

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
      className="w-full max-w-[304px] h-auto block select-none"
      role="img"
      aria-label={`${safeCompleted} of ${safeTarget} weekly workout days completed`}
    >
      {/* Horizontal Barbell Shaft */}
      <rect
        x={10}
        y={BAR_Y - 4}
        width={VIEW_W - 20}
        height={8}
        rx={4}
        fill="#8E96A4"
      />

      {/* Center Readout Above Bar + Sublabel Below Bar */}
      <text
        x={CX}
        y={25.5}
        textAnchor="middle"
        className="fill-on-surface font-headline"
        fontSize="17"
        fontWeight="700"
        style={{ fontVariantNumeric: 'tabular-nums' }}
      >
        {safeCompleted} / {safeTarget}
      </text>
      <text
        x={CX}
        y={56}
        textAnchor="middle"
        className="fill-on-surface-variant font-label"
        fontSize="10.5"
        fontWeight="600"
      >
        days done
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
