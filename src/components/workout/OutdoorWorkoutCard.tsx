import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronRight, Footprints, Navigation, Share } from 'lucide-react';
import { OutdoorActivityIcon } from '../outdoor/OutdoorActivityIcon';
import type { OutdoorActivitySession, OutdoorActivityType } from '../../types/calothrix';
import {
  ACTIVITY_ORDER,
  ACTIVITY_PROFILES,
  formatDistanceValue,
  formatDistanceWithUnit,
  formatDurationHMS,
  formatPace,
  formatSpeedWithUnit,
  projectRoutePointsToCanvas,
} from '../../utils/outdoorMetrics';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatCompletedTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatShortDate(dateISO: string, todayISO?: string): string {
  if (todayISO && dateISO === todayISO) return 'Today';
  const parts = dateISO.split('-').map(Number);
  if (parts.length !== 3 || !parts[1] || !parts[2]) return dateISO;
  return `${parts[2]} ${MONTHS_SHORT[parts[1] - 1]}`;
}

function getOutdoorHeadline(session: OutdoorActivitySession): string {
  const noun =
    session.type === 'walking'
      ? 'Walk'
      : session.type === 'jogging'
      ? 'Jog'
      : session.type === 'cycling'
      ? 'Ride'
      : 'Run';
  const d = new Date(session.completedAtISO);
  if (Number.isNaN(d.getTime())) return `Outdoor ${noun}`;
  const hour = d.getHours();
  if (hour >= 4 && hour < 12) return `Morning ${noun}`;
  if (hour >= 12 && hour < 17) return `Afternoon ${noun}`;
  if (hour >= 17 && hour < 21) return `Evening ${noun}`;
  return `Night ${noun}`;
}

interface CompletedOutdoorShowcaseProps {
  sessions: OutdoorActivitySession[];
  dateLabel: string;
  isImperial: boolean;
  dailyStepsGoal: number;
  daySteps: number;
  onEditGoals?: () => void;
  onShare: (session: OutdoorActivitySession) => void;
  onViewSummary: (session: OutdoorActivitySession) => void;
  onTrackMore: (type?: OutdoorActivityType) => void;
  onOpenTimeline: () => void;
}

export function CompletedOutdoorShowcase({
  sessions,
  dateLabel,
  isImperial,
  dailyStepsGoal,
  daySteps,
  onEditGoals,
  onShare,
  onViewSummary,
  onTrackMore,
  onOpenTimeline,
}: CompletedOutdoorShowcaseProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  const sessionKey = sessions.map((s) => s.id).join('|');
  useEffect(() => {
    setActiveIndex(0);
    setDropdownOpen(false);
  }, [sessionKey]);

  if (sessions.length === 0) return null;

  const safeIndex = Math.min(activeIndex, sessions.length - 1);
  const active = sessions[safeIndex];
  const hasMultiple = sessions.length > 1;

  const profile = ACTIVITY_PROFILES[active.type];
  const timeText = formatCompletedTime(active.completedAtISO);
  const hasTrack = (active.routePoints?.length ?? 0) >= 2;
  const miniTrackPts = hasTrack
    ? projectRoutePointsToCanvas(active.routePoints!, 96, 62, 9)
    : null;
  const distanceValue = formatDistanceValue(active.distanceKm, isImperial);
  const distanceUnit = isImperial ? 'mi' : 'km';
  const usesSpeed = active.type === 'walking' || active.type === 'cycling';

  const totalKcal = sessions.reduce((sum, s) => sum + s.caloriesBurned, 0);
  const totalDistanceKm = sessions.reduce((sum, s) => sum + s.distanceKm, 0);
  const safeStepGoal = Math.max(1000, dailyStepsGoal);
  const stepPct = Math.min(100, Math.round((daySteps / safeStepGoal) * 100));

  const goPrev = () => {
    setActiveIndex((prev) => (prev <= 0 ? sessions.length - 1 : prev - 1));
  };

  const goNext = () => {
    setActiveIndex((prev) => (prev >= sessions.length - 1 ? 0 : prev + 1));
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (!hasMultiple) return;
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (!hasMultiple || touchStartXRef.current === null || touchStartYRef.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartXRef.current;
    const dy = e.changedTouches[0].clientY - touchStartYRef.current;
    touchStartXRef.current = null;
    touchStartYRef.current = null;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  return (
    <section
      aria-label="Completed outdoor activity"
      className="rounded-[22px] border border-outline-variant bg-surface p-4 flex flex-col gap-3.5"
    >
      {/* Header matching Completed Workout Card */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="font-label text-xs text-on-surface-variant font-normal truncate">
            {dateLabel}
            {timeText ? ` · ${timeText}` : ''}
          </span>
          <h2 className="font-headline text-[20px] leading-[26px] tracking-[-0.15px] font-bold text-on-surface truncate">
            {hasMultiple
              ? `${sessions.length} Outdoor Activities`
              : getOutdoorHeadline(active)}
          </h2>
          {hasMultiple && (
            <span className="font-label text-xs text-on-surface-variant tabular-nums">
              Total {formatDistanceWithUnit(totalDistanceKm, isImperial)} · {totalKcal} kcal
            </span>
          )}
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-primary text-on-primary font-label text-[11px] font-semibold shrink-0">
          <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" />
          <span>Completed</span>
        </span>
      </div>

      {/* Collapsible Dropdown Picker when multiple outdoor activities logged on same day */}
      {hasMultiple && (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => setDropdownOpen((open) => !open)}
            aria-expanded={dropdownOpen}
            aria-controls="outdoor-session-dropdown"
            className="w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low/80 hover:bg-surface-container px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                style={{ backgroundColor: `${profile.accentColor}30` }}
                className="w-7 h-7 rounded-full flex items-center justify-center text-on-surface shrink-0"
              >
                <OutdoorActivityIcon type={active.type} className="w-4 h-4" strokeWidth={2.2} />
              </span>
              <span className="font-title text-sm font-semibold text-on-surface truncate">
                {getOutdoorHeadline(active)}
              </span>
              <span className="font-mono text-xs text-on-surface-variant tabular-nums shrink-0">
                {safeIndex + 1}/{sessions.length}
              </span>
            </div>
            <ChevronDown
              className={`w-4 h-4 text-on-surface-variant shrink-0 transition-transform duration-150 ${
                dropdownOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </button>

          {dropdownOpen && (
            <div
              id="outdoor-session-dropdown"
              role="listbox"
              aria-label="Select outdoor activity"
              className="rounded-xl border border-outline-variant bg-surface overflow-hidden divide-y divide-outline-variant"
            >
              {sessions.map((item, idx) => {
                const p = ACTIVITY_PROFILES[item.type];
                const itemTime = formatCompletedTime(item.completedAtISO);
                const selected = idx === safeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      setActiveIndex(idx);
                      setDropdownOpen(false);
                    }}
                    className={`w-full min-h-[52px] px-3 py-2.5 flex items-center justify-between gap-2.5 text-left transition-colors ${
                      selected ? 'bg-surface-container-low' : 'hover:bg-surface-container-low/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        style={{ backgroundColor: `${p.accentColor}30` }}
                        className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface shrink-0"
                      >
                        <OutdoorActivityIcon type={item.type} className="w-4 h-4" strokeWidth={2.2} />
                      </span>
                      <div className="min-w-0">
                        <p className="font-title text-sm font-semibold text-on-surface truncate">
                          {getOutdoorHeadline(item)}
                        </p>
                        <p className="font-label text-xs text-on-surface-variant tabular-nums truncate">
                          {itemTime ? `${itemTime} · ` : ''}
                          {formatDurationHMS(item.durationSeconds)} · {item.caloriesBurned} kcal
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                        {formatDistanceWithUnit(item.distanceKm, isImperial)}
                      </span>
                      {selected && (
                        <Check className="w-4 h-4 text-primary" strokeWidth={2.5} aria-hidden="true" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Swipeable Active Session Details */}
      <div
        key={active.id}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="flex flex-col gap-3.5 touch-pan-y"
      >
        {/* Hero Distance + Route Preview */}
        <button
          type="button"
          onClick={() => onViewSummary(active)}
          aria-label={`View summary for ${getOutdoorHeadline(active)}`}
          className="w-full rounded-2xl bg-surface-container-low hover:bg-surface-container px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors"
        >
          <div className="flex flex-col min-w-0">
            <span className="font-label text-[11px] font-medium text-on-surface-variant uppercase tracking-wider">
              {profile.label} distance
            </span>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="font-headline text-[34px] min-[380px]:text-[40px] leading-none font-bold tracking-tight text-on-surface tabular-nums">
                {distanceValue}
              </span>
              <span className="font-title text-[18px] font-semibold text-on-surface-variant">
                {distanceUnit}
              </span>
            </div>
          </div>

          {miniTrackPts ? (
            <div className="w-[96px] h-[62px] rounded-xl bg-[#121316] border border-[#2C3038] overflow-hidden shrink-0">
              <svg viewBox="0 0 96 62" className="w-full h-full block" aria-hidden="true">
                <path
                  d={miniTrackPts
                    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt[0]} ${pt[1]}`)
                    .join(' ')}
                  fill="none"
                  stroke={profile.accentColor}
                  strokeWidth="2.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle
                  cx={miniTrackPts[0][0]}
                  cy={miniTrackPts[0][1]}
                  r="2.75"
                  fill="#FFFFFF"
                />
                <circle
                  cx={miniTrackPts[miniTrackPts.length - 1][0]}
                  cy={miniTrackPts[miniTrackPts.length - 1][1]}
                  r="3.25"
                  fill={profile.accentColor}
                  stroke="#121316"
                  strokeWidth="1.25"
                />
              </svg>
            </div>
          ) : (
            <span
              style={{ backgroundColor: `${profile.accentColor}26` }}
              className="w-14 h-14 rounded-2xl flex items-center justify-center text-on-surface shrink-0"
            >
              <OutdoorActivityIcon type={active.type} className="w-7 h-7" strokeWidth={2.1} />
            </span>
          )}
        </button>

        {/* 3-Column Unboxed Telemetry Strip */}
        <div className="grid grid-cols-3 divide-x divide-outline-variant">
          <div className="pr-2 min-w-0">
            <div className="font-label text-[11px] font-medium text-on-surface-variant">
              Duration
            </div>
            <div className="font-mono text-sm font-semibold text-on-surface tabular-nums truncate mt-0.5">
              {formatDurationHMS(active.durationSeconds)}
            </div>
          </div>
          <div className="px-2.5 min-w-0">
            <div className="font-label text-[11px] font-medium text-on-surface-variant">
              {usesSpeed ? 'Avg Speed' : 'Avg Pace'}
            </div>
            <div className="font-mono text-sm font-semibold text-on-surface tabular-nums truncate mt-0.5">
              {usesSpeed
                ? formatSpeedWithUnit(active.avgSpeedKmh, isImperial)
                : formatPace(active.avgSpeedKmh, isImperial)}
            </div>
          </div>
          <div className="pl-2.5 min-w-0">
            <div className="font-label text-[11px] font-medium text-on-surface-variant">
              Burned
            </div>
            <div className="font-mono text-sm font-semibold text-brand-coral tabular-nums truncate mt-0.5">
              {active.caloriesBurned} kcal
            </div>
          </div>
        </div>
      </div>

      {/* Daily Steps Goal Progress Strip */}
      <div className="rounded-xl bg-surface-container-low/75 px-3 py-2.5 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Footprints className="w-3.5 h-3.5 text-brand-green shrink-0" aria-hidden="true" />
            <span className="font-label text-[11px] font-semibold text-on-surface truncate">
              Daily steps
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono text-[11px] font-semibold text-on-surface tabular-nums">
              {daySteps.toLocaleString()} / {safeStepGoal.toLocaleString()}
            </span>
            {onEditGoals && (
              <button
                type="button"
                onClick={onEditGoals}
                className="min-h-[44px] inline-flex items-center px-1 font-label text-[11px] font-semibold text-on-surface-variant hover:text-on-surface hover:underline"
              >
                Goal
              </button>
            )}
          </div>
        </div>
        <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden">
          <div
            className="h-full rounded-full bg-brand-green transition-all duration-300"
            style={{ width: `${stepPct}%` }}
          />
        </div>
      </div>

      {/* Swipe Pagination Controls */}
      {hasMultiple && (
        <div className="flex items-center justify-between pt-0.5">
          <button
            type="button"
            onClick={goPrev}
            aria-label="Previous outdoor activity"
            className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-0.5" role="tablist" aria-label="Activity slides">
            {sessions.map((item, idx) => {
              const selected = idx === safeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-label={`View ${getOutdoorHeadline(item)}`}
                  onClick={() => setActiveIndex(idx)}
                  className="min-h-[44px] min-w-[44px] px-1 flex items-center justify-center"
                >
                  <span
                    className={`h-1.5 rounded-full transition-all ${
                      selected ? 'w-5 bg-primary' : 'w-1.5 bg-outline-variant hover:bg-on-surface-variant/50'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={goNext}
            aria-label="Next outdoor activity"
            className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => onShare(active)}
          className="h-11 w-full rounded-full bg-primary text-on-primary font-title text-sm font-bold flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all"
        >
          <Share className="w-4 h-4" aria-hidden="true" />
          <span>Share activity</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onTrackMore(active.type)}
            className="min-h-[44px] rounded-full border border-outline-variant bg-surface px-3 font-label text-xs font-semibold text-on-surface flex items-center justify-center gap-1.5 hover:bg-surface-container-low active:scale-[0.98] transition-all"
          >
            <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Track outdoor</span>
          </button>
          <button
            type="button"
            onClick={onOpenTimeline}
            className="min-h-[44px] rounded-full border border-outline-variant bg-surface px-3 font-label text-xs font-semibold text-on-surface flex items-center justify-center gap-1.5 hover:bg-surface-container-low active:scale-[0.98] transition-all"
          >
            <span>All outdoor</span>
            <ChevronRight className="w-3.5 h-3.5 text-on-surface-variant" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}

interface OutdoorActivitiesLauncherCardProps {
  latestSession: OutdoorActivitySession | null;
  todayISO: string;
  isImperial: boolean;
  dailyStepsGoal: number;
  daySteps: number;
  className?: string;
  onEditGoals?: () => void;
  onStartOutdoor: (type?: OutdoorActivityType) => void;
  onViewSession: (session: OutdoorActivitySession) => void;
  onOpenTimeline: () => void;
}

export function OutdoorActivitiesLauncherCard({
  latestSession,
  todayISO,
  isImperial,
  dailyStepsGoal,
  daySteps,
  className = '',
  onEditGoals,
  onStartOutdoor,
  onViewSession,
  onOpenTimeline,
}: OutdoorActivitiesLauncherCardProps) {
  const safeStepGoal = Math.max(1000, dailyStepsGoal);
  const stepPct = Math.min(100, Math.round((daySteps / safeStepGoal) * 100));
  return (
    <article
      className={`rounded-[20px] border border-outline-variant bg-surface overflow-hidden flex flex-col ${className}`}
    >
      <button
        type="button"
        onClick={() => onStartOutdoor()}
        className="w-full p-4 flex items-center gap-3.5 text-left hover:bg-surface-container-low active:scale-[0.99] transition-all"
      >
        <span className="w-11 h-11 rounded-2xl bg-[#141619] text-[#C2E846] flex items-center justify-center shrink-0">
          <Navigation className="w-5 h-5" aria-hidden="true" />
        </span>
        <div className="flex-1 min-w-0">
          <p className="font-title text-[15px] leading-5 font-semibold text-on-surface truncate">
            Outdoor Activities
          </p>
          <p className="font-label text-xs leading-4 text-on-surface-variant font-normal mt-0.5 truncate">
            Live GPS route, pace, distance &amp; calories
          </p>
        </div>
        <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
      </button>

      {/* Quick activity strip — each tile opens Outdoor tracker preselected to that sport */}
      <div className="grid grid-cols-4 gap-1.5 px-4 pb-3.5">
        {ACTIVITY_ORDER.map((type: OutdoorActivityType) => {
          const p = ACTIVITY_PROFILES[type];
          return (
            <button
              key={type}
              type="button"
              onClick={() => onStartOutdoor(type)}
              aria-label={`Start outdoor ${p.label}`}
              className="min-h-[44px] rounded-xl bg-surface-container-low hover:bg-surface-container px-1.5 py-2 flex flex-col items-center justify-center gap-1 transition-colors"
            >
              <span
                style={{ backgroundColor: `${p.accentColor}2E` }}
                className="w-7 h-7 rounded-full flex items-center justify-center text-on-surface"
              >
                <OutdoorActivityIcon type={type} className="w-3.5 h-3.5" strokeWidth={2.2} />
              </span>
              <span className="font-label text-[11px] font-semibold text-on-surface leading-none">
                {p.shortLabel}
              </span>
            </button>
          );
        })}
      </div>

      {/* Daily Steps Goal Strip */}
      <div className="mx-4 mb-3.5 rounded-xl bg-surface-container-low/75 px-3 py-2 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Footprints className="w-3.5 h-3.5 text-brand-green shrink-0" aria-hidden="true" />
            <span className="font-label text-[11px] font-semibold text-on-surface truncate">
              Step goal
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono text-[11px] font-semibold text-on-surface tabular-nums">
              {daySteps.toLocaleString()} / {safeStepGoal.toLocaleString()}
            </span>
            {onEditGoals && (
              <button
                type="button"
                onClick={onEditGoals}
                className="min-h-[44px] inline-flex items-center px-1 font-label text-[11px] font-semibold text-on-surface-variant hover:text-on-surface hover:underline"
              >
                Edit
              </button>
            )}
          </div>
        </div>
        <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden">
          <div
            className="h-full rounded-full bg-brand-green transition-all duration-300"
            style={{ width: `${stepPct}%` }}
          />
        </div>
      </div>

      {/* Latest completed outdoor activity preview row */}
      {latestSession && (
        <div className="flex items-center justify-between gap-2 px-4 py-1.5 bg-surface-container-low/70 border-t border-outline-variant">
          <button
            type="button"
            onClick={() => onViewSession(latestSession)}
            className="min-h-[44px] flex items-center gap-2 min-w-0 text-left hover:opacity-80 transition-opacity"
          >
            <span
              style={{ backgroundColor: ACTIVITY_PROFILES[latestSession.type].accentColor }}
              className="w-2 h-2 rounded-full shrink-0"
              aria-hidden="true"
            />
            <span className="font-label text-xs text-on-surface-variant truncate tabular-nums">
              Latest:{' '}
              <span className="font-semibold text-on-surface">
                {getOutdoorHeadline(latestSession)}
              </span>
              {' · '}
              {formatDistanceWithUnit(latestSession.distanceKm, isImperial)}
              {' · '}
              {formatShortDate(latestSession.dateISO, todayISO)}
            </span>
          </button>
          <button
            type="button"
            onClick={onOpenTimeline}
            className="min-h-[44px] inline-flex items-center px-1 font-label text-xs font-semibold text-on-surface hover:underline shrink-0 whitespace-nowrap"
          >
            Timeline
          </button>
        </div>
      )}
    </article>
  );
}
