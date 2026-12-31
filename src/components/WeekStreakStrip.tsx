import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { useCalothrix } from '../context/CalothrixContext';

const STREAK_RING_CIRC = 2 * Math.PI * 16; // r=16 in 36x36 viewBox

interface WeekStreakStripProps {
  className?: string;
}

export function WeekStreakStrip({ className = '' }: WeekStreakStripProps) {
  const {
    todayISO,
    weekPages,
    selectedDateISO,
    setSelectedDateISO,
    getDayStreakInfo,
  } = useCalothrix();

  const weekStripRef = useRef<HTMLDivElement>(null);
  const hasRestoredWeekRef = useRef(false);
  const weekDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startScrollLeft: number;
    draggingHorizontally: boolean;
  } | null>(null);
  const suppressNextWeekClickRef = useRef(false);
  const [isWeekDragging, setIsWeekDragging] = useState(false);

  const activeWeekIndex = useMemo(() => {
    const idx = weekPages.findIndex((wk) => wk.some((d) => d.dateISO === selectedDateISO));
    return idx >= 0 ? idx : Math.max(0, weekPages.length - 2);
  }, [weekPages, selectedDateISO]);

  // Restore exact active week strip instantly on mount
  useLayoutEffect(() => {
    const el = weekStripRef.current;
    if (el && el.clientWidth) {
      el.scrollLeft = activeWeekIndex * el.clientWidth;
      hasRestoredWeekRef.current = true;
      return;
    }
    const raf = window.requestAnimationFrame(() => {
      const node = weekStripRef.current;
      if (node && node.clientWidth) {
        node.scrollLeft = activeWeekIndex * node.clientWidth;
      }
      hasRestoredWeekRef.current = true;
    });
    return () => window.cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Smoothly scroll week strip when selectedDateISO moves to another week
  useEffect(() => {
    if (!hasRestoredWeekRef.current) return;
    const el = weekStripRef.current;
    if (!el || !el.clientWidth) return;
    const targetLeft = activeWeekIndex * el.clientWidth;
    if (Math.abs(el.scrollLeft - targetLeft) > 8) {
      el.scrollTo({ left: targetLeft, behavior: 'smooth' });
    }
  }, [activeWeekIndex]);

  const handleWeekPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    const el = weekStripRef.current;
    if (!el) return;
    weekDragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      startScrollLeft: el.scrollLeft,
      draggingHorizontally: false,
    };
    suppressNextWeekClickRef.current = false;
  };

  const handleWeekPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = weekDragRef.current;
    const el = weekStripRef.current;
    if (!drag || !drag.active || !el) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.draggingHorizontally) {
      if (Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(dy)) {
        drag.draggingHorizontally = true;
        suppressNextWeekClickRef.current = true;
        setIsWeekDragging(true);
      } else if (Math.abs(dy) > 10) {
        weekDragRef.current = null;
        return;
      }
    }
    if (drag.draggingHorizontally) {
      el.scrollLeft = drag.startScrollLeft - dx;
    }
  };

  const finishWeekPointerDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = weekDragRef.current;
    const el = weekStripRef.current;
    weekDragRef.current = null;
    if (!drag || !drag.draggingHorizontally || !el || !el.clientWidth) {
      setIsWeekDragging(false);
      return;
    }
    const dx = e.clientX - drag.startX;
    const baseIdx = Math.round(drag.startScrollLeft / el.clientWidth);
    let targetIdx = Math.round(el.scrollLeft / el.clientWidth);
    if (dx < -40) targetIdx = Math.min(weekPages.length - 1, baseIdx + 1);
    else if (dx > 40) targetIdx = Math.max(0, baseIdx - 1);
    setIsWeekDragging(false);
    el.scrollTo({ left: targetIdx * el.clientWidth, behavior: 'smooth' });
    window.setTimeout(() => {
      suppressNextWeekClickRef.current = false;
    }, 60);
  };

  return (
    <div
      ref={weekStripRef}
      onPointerDown={handleWeekPointerDown}
      onPointerMove={handleWeekPointerMove}
      onPointerUp={finishWeekPointerDrag}
      onPointerCancel={finishWeekPointerDrag}
      onClickCapture={(e) => {
        if (suppressNextWeekClickRef.current) {
          e.stopPropagation();
          e.preventDefault();
          suppressNextWeekClickRef.current = false;
        }
      }}
      className={`flex-1 min-w-0 flex overflow-x-auto no-scrollbar select-none ${
        isWeekDragging ? 'cursor-grabbing' : 'snap-x snap-mandatory'
      } ${className}`}
    >
      {weekPages.map((week, wIdx) => (
        <div
          key={week[0]?.dateISO ?? wIdx}
          className="w-full shrink-0 snap-center grid grid-cols-7 gap-0.5 min-[380px]:gap-1 py-0.5"
        >
          {week.map((d) => {
            const isFuture = d.dateISO > todayISO;
            const isSelected = d.dateISO === selectedDateISO;
            const streak = getDayStreakInfo(d.dateISO);
            const dashLen = (streak.progress * STREAK_RING_CIRC).toFixed(1);

            const circleClass =
              streak.status === 'complete'
                ? 'bg-[#1E2025] text-white'
                : isFuture
                ? 'bg-transparent text-on-surface-variant/45'
                : 'bg-[#F3F4F6] text-on-surface';

            return (
              <button
                key={d.dateISO}
                type="button"
                disabled={isFuture}
                onClick={() => {
                  if (!isFuture) setSelectedDateISO(d.dateISO);
                }}
                aria-pressed={isSelected}
                aria-label={`${d.label} (${d.dateISO})`}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1.5 transition-transform duration-100 ${
                  isFuture ? 'cursor-default' : 'active:scale-95'
                }`}
              >
                <span
                  className={`font-label text-[11px] leading-none ${
                    isSelected
                      ? 'text-on-surface font-bold'
                      : 'text-on-surface-variant font-medium'
                  }`}
                >
                  {d.weekdayShort}
                </span>

                <span
                  className={`relative w-8 h-8 min-[380px]:w-9 min-[380px]:h-9 rounded-full flex items-center justify-center transition-colors ${circleClass}`}
                >
                  {streak.status === 'complete' ? (
                    <Check className="w-4 h-4 text-white" strokeWidth={2.75} aria-hidden="true" />
                  ) : (
                    <>
                      {(streak.status === 'partial' || streak.status === 'over') && (
                        <svg
                          viewBox="0 0 36 36"
                          className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
                          aria-hidden="true"
                        >
                          <circle
                            cx="18"
                            cy="18"
                            r="16"
                            fill="none"
                            stroke="#E5E7EB"
                            strokeWidth="2.5"
                          />
                          <circle
                            cx="18"
                            cy="18"
                            r="16"
                            fill="none"
                            stroke="#1E2025"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeDasharray={`${dashLen} ${STREAK_RING_CIRC.toFixed(1)}`}
                          />
                        </svg>
                      )}
                      <span
                        className={`relative z-10 font-mono text-xs tabular-nums ${
                          isFuture
                            ? isSelected
                              ? 'text-on-surface font-semibold'
                              : 'text-on-surface-variant/50 font-medium'
                            : streak.status === 'empty' && !isSelected
                            ? 'text-on-surface-variant font-medium'
                            : 'text-on-surface font-semibold'
                        }`}
                      >
                        {d.dayNum}
                      </span>
                    </>
                  )}
                </span>

                <span
                  aria-hidden="true"
                  className={`w-1.5 h-1.5 rounded-full transition-colors ${
                    isSelected ? 'bg-[#1E2025]' : 'bg-transparent'
                  }`}
                />
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
