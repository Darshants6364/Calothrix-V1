import { Bike } from 'lucide-react';
import type { OutdoorActivityType } from '../../types/calothrix';

/**
 * Clean monoline human-figure athletic icons matching Lucide's 24x24 stroke language
 * for Walking, Jogging, and Running, plus Lucide's Bike for Cycling.
 */
export function OutdoorActivityIcon({
  type,
  className = 'w-5 h-5',
  strokeWidth = 2,
}: {
  type: OutdoorActivityType;
  className?: string;
  strokeWidth?: number;
}) {
  if (type === 'cycling') {
    return <Bike className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
  }

  if (type === 'walking') {
    // Upright relaxed walking human figure
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <circle cx="13" cy="4.5" r="1.75" fill="currentColor" stroke="none" />
        <path d="M12.2 8.2L11 13.5" />
        <path d="M11 13.5L8.5 19.5" />
        <path d="M11 13.5L13.6 16.4L14.8 19.5" />
        <path d="M12 9.4L9.2 11.4L7.8 13.5" />
        <path d="M12 9.4L15 11.5L16.4 13.3" />
      </svg>
    );
  }

  if (type === 'jogging') {
    // Steady aerobic jogger: slight lean, bent arms, moderate stride
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        aria-hidden="true"
      >
        <circle cx="14.2" cy="4.5" r="1.75" fill="currentColor" stroke="none" />
        <path d="M13 8.1L10.8 13" />
        <path d="M10.8 13L14.2 15.2L13.8 19.5" />
        <path d="M10.8 13L8.2 16.2L5.6 17" />
        <path d="M12.6 9.2L15.4 10.6L17.2 9.2" />
        <path d="M12.6 9.2L9.4 10.2L7.8 12.6" />
      </svg>
    );
  }

  // Running: dynamic forward lean, high drive knee, extended trailing leg
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="15.8" cy="4.4" r="1.75" fill="currentColor" stroke="none" />
      <path d="M14.1 8L10.5 12.6" />
      <path d="M10.5 12.6L14.8 14.3L16.2 19.3" />
      <path d="M10.5 12.6L7.4 14.8L3.8 15" />
      <path d="M13.5 8.9L16.8 9.8L19.2 7.8" />
      <path d="M13.5 8.9L9.8 8.2L7.2 10.3" />
    </svg>
  );
}

/**
 * Draws the matching athletic sport glyph onto a Canvas2D context (for high-res PNG share cards).
 */
export function drawOutdoorActivityGlyph(
  ctx: CanvasRenderingContext2D,
  type: OutdoorActivityType,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  const s = size / 24;
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  ctx.scale(s, s);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawPath = (commands: () => void) => {
    ctx.beginPath();
    commands();
    ctx.stroke();
  };

  if (type === 'walking') {
    ctx.beginPath();
    ctx.arc(13, 4.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    drawPath(() => {
      ctx.moveTo(12.2, 8.2);
      ctx.lineTo(11, 13.5);
    });
    drawPath(() => {
      ctx.moveTo(11, 13.5);
      ctx.lineTo(8.5, 19.5);
    });
    drawPath(() => {
      ctx.moveTo(11, 13.5);
      ctx.lineTo(13.6, 16.4);
      ctx.lineTo(14.8, 19.5);
    });
    drawPath(() => {
      ctx.moveTo(12, 9.4);
      ctx.lineTo(9.2, 11.4);
      ctx.lineTo(7.8, 13.5);
    });
    drawPath(() => {
      ctx.moveTo(12, 9.4);
      ctx.lineTo(15, 11.5);
      ctx.lineTo(16.4, 13.3);
    });
  } else if (type === 'jogging') {
    ctx.beginPath();
    ctx.arc(14.2, 4.5, 1.8, 0, Math.PI * 2);
    ctx.fill();
    drawPath(() => {
      ctx.moveTo(13, 8.1);
      ctx.lineTo(10.8, 13);
    });
    drawPath(() => {
      ctx.moveTo(10.8, 13);
      ctx.lineTo(14.2, 15.2);
      ctx.lineTo(13.8, 19.5);
    });
    drawPath(() => {
      ctx.moveTo(10.8, 13);
      ctx.lineTo(8.2, 16.2);
      ctx.lineTo(5.6, 17);
    });
    drawPath(() => {
      ctx.moveTo(12.6, 9.2);
      ctx.lineTo(15.4, 10.6);
      ctx.lineTo(17.2, 9.2);
    });
    drawPath(() => {
      ctx.moveTo(12.6, 9.2);
      ctx.lineTo(9.4, 10.2);
      ctx.lineTo(7.8, 12.6);
    });
  } else if (type === 'cycling') {
    // Crisp road bicycle
    ctx.beginPath();
    ctx.arc(6.5, 16.5, 3.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(17.5, 16.5, 3.5, 0, Math.PI * 2);
    ctx.stroke();
    drawPath(() => {
      ctx.moveTo(6.5, 16.5);
      ctx.lineTo(10.5, 10.5);
      ctx.lineTo(15.5, 10.5);
      ctx.lineTo(17.5, 16.5);
    });
    drawPath(() => {
      ctx.moveTo(10.5, 10.5);
      ctx.lineTo(12.5, 16.5);
      ctx.lineTo(6.5, 16.5);
    });
    drawPath(() => {
      ctx.moveTo(14.5, 8.2);
      ctx.lineTo(16.8, 8.2);
    });
    drawPath(() => {
      ctx.moveTo(8.8, 8.5);
      ctx.lineTo(11.6, 8.5);
    });
  } else {
    // Running sprint figure
    ctx.beginPath();
    ctx.arc(15.8, 4.4, 1.8, 0, Math.PI * 2);
    ctx.fill();
    drawPath(() => {
      ctx.moveTo(14.1, 8);
      ctx.lineTo(10.5, 12.6);
    });
    drawPath(() => {
      ctx.moveTo(10.5, 12.6);
      ctx.lineTo(14.8, 14.3);
      ctx.lineTo(16.2, 19.3);
    });
    drawPath(() => {
      ctx.moveTo(10.5, 12.6);
      ctx.lineTo(7.4, 14.8);
      ctx.lineTo(3.8, 15);
    });
    drawPath(() => {
      ctx.moveTo(13.5, 8.9);
      ctx.lineTo(16.8, 9.8);
      ctx.lineTo(19.2, 7.8);
    });
    drawPath(() => {
      ctx.moveTo(13.5, 8.9);
      ctx.lineTo(9.8, 8.2);
      ctx.lineTo(7.2, 10.3);
    });
  }

  ctx.restore();
}
