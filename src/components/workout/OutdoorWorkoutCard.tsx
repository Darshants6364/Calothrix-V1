import { Check, ChevronRight, Navigation, Share } from 'lucide-react';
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
  onShare: (session: OutdoorActivitySession) => void;
  onViewSummary: (session: OutdoorActivitySession) => void;
  onTrackMore: () => void;
  onOpenTimeline: () => void;
}

export function CompletedOutdoorShowcase({
  sessions,
  dateLabel,
  isImperial,
  onShare,
  onViewSummary,
  onTrackMore,
  onOpenTimeline,
}: CompletedOutdoorShowcaseProps) {
  if (sessions.length === 0) return null;

  const primary = sessions[0];
  const extras = sessions.slice(1);
  const profile = ACTIVITY_PROFILES[primary.type];
  const timeText = formatCompletedTime(primary.completedAtISO);
  const hasTrack = (primary.routePoints?.length ?? 0) >= 2;
  const miniTrackPts = hasTrack
    ? projectRoutePointsToCanvas(primary.routePoints!, 96, 62, 9)
    : null;
  const distanceValue = formatDistanceValue(primary.distanceKm, isImperial);
  const distanceUnit = isImperial ? 'mi' : 'km';
  const usesSpeed = primary.type === 'walking' || primary.type === 'cycling';

  const totalKcal = sessions.reduce((sum, s) => sum + s.caloriesBurned, 0);
  const totalDistanceKm = sessions.reduce((sum, s) => sum + s.distanceKm, 0);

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
            {sessions.length > 1
              ? `${sessions.length} Outdoor Activities`
              : getOutdoorHeadline(primary)}
          </h2>
          {sessions.length > 1 && (
            <span className="font-label text-xs text-on-surface-variant tabular-nums">
              Total {formatDistanceWithUnit(totalDistanceKm, isImperial)} · {totalKcal} kcal
            </span>
          )}
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary text-on-primary font-label text-[11px] font-semibold shrink-0">
          <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" />
          <span>Completed</span>
        </span>
      </div>

      {/* Hero Distance + Route Preview */}
      <button
        type="button"
        onClick={() => onViewSummary(primary)}
        aria-label={`View summary for ${getOutdoorHeadline(primary)}`}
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
            <OutdoorActivityIcon type={primary.type} className="w-7 h-7" strokeWidth={2.1} />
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
            {formatDurationHMS(primary.durationSeconds)}
          </div>
        </div>
        <div className="px-2.5 min-w-0">
          <div className="font-label text-[11px] font-medium text-on-surface-variant">
            {usesSpeed ? 'Avg Speed' : 'Avg Pace'}
          </div>
          <div className="font-mono text-sm font-semibold text-on-surface tabular-nums truncate mt-0.5">
            {usesSpeed
              ? formatSpeedWithUnit(primary.avgSpeedKmh, isImperial)
              : formatPace(primary.avgSpeedKmh, isImperial)}
          </div>
        </div>
        <div className="pl-2.5 min-w-0">
          <div className="font-label text-[11px] font-medium text-on-surface-variant">
            Burned
          </div>
          <div className="font-mono text-sm font-semibold text-brand-coral tabular-nums truncate mt-0.5">
            {primary.caloriesBurned} kcal
          </div>
        </div>
      </div>

      {/* Extra same-day outdoor sessions */}
      {extras.length > 0 && (
        <div className="flex flex-col pt-1 border-t border-outline-variant">
          {extras.map((item) => {
            const p = ACTIVITY_PROFILES[item.type];
            const itemTime = formatCompletedTime(item.completedAtISO);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onViewSummary(item)}
                className="w-full py-2.5 flex items-center justify-between gap-2.5 text-left hover:opacity-85 transition-opacity"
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
                <div className="flex items-center gap-1 shrink-0">
                  <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                    {formatDistanceWithUnit(item.distanceKm, isImperial)}
                  </span>
                  <ChevronRight className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Actions */}
      <div className="flex flex-col gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => onShare(primary)}
          className="h-11 w-full rounded-full bg-primary text-on-primary font-title text-sm font-bold flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all"
        >
          <Share className="w-4 h-4" aria-hidden="true" />
          <span>Share activity</span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onTrackMore}
            className="min-h-[42px] rounded-full border border-outline-variant bg-surface px-3 font-label text-xs font-semibold text-on-surface flex items-center justify-center gap-1.5 hover:bg-surface-container-low active:scale-[0.98] transition-all"
          >
            <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Track outdoor</span>
          </button>
          <button
            type="button"
            onClick={onOpenTimeline}
            className="min-h-[42px] rounded-full border border-outline-variant bg-surface px-3 font-label text-xs font-semibold text-on-surface flex items-center justify-center gap-1.5 hover:bg-surface-container-low active:scale-[0.98] transition-all"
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
  className?: string;
  onStartOutdoor: () => void;
  onViewSession: (session: OutdoorActivitySession) => void;
  onOpenTimeline: () => void;
}

export function OutdoorActivitiesLauncherCard({
  latestSession,
  todayISO,
  isImperial,
  className = '',
  onStartOutdoor,
  onViewSession,
  onOpenTimeline,
}: OutdoorActivitiesLauncherCardProps) {
  return (
    <article
      className={`rounded-[20px] border border-outline-variant bg-surface overflow-hidden flex flex-col ${className}`}
    >
      <button
        type="button"
        onClick={onStartOutdoor}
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

      {/* Quick activity strip */}
      <div className="grid grid-cols-4 gap-1.5 px-4 pb-3.5">
        {ACTIVITY_ORDER.map((type: OutdoorActivityType) => {
          const p = ACTIVITY_PROFILES[type];
          return (
            <button
              key={type}
              type="button"
              onClick={onStartOutdoor}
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

      {/* Latest completed outdoor activity preview row */}
      {latestSession && (
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-surface-container-low/70 border-t border-outline-variant">
          <button
            type="button"
            onClick={() => onViewSession(latestSession)}
            className="flex items-center gap-2 min-w-0 text-left hover:opacity-80 transition-opacity"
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
            className="font-label text-xs font-semibold text-on-surface hover:underline shrink-0 whitespace-nowrap"
          >
            Timeline
          </button>
        </div>
      )}
    </article>
  );
}
