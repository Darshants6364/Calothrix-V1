import { useMemo } from 'react';
import {
  ArrowLeft,
  Flame,
  Gauge,
  History,
  Mountain,
  Navigation,
  Share2,
  Timer,
  TrendingUp,
} from 'lucide-react';
import { useAndroidBackHandler } from '../context/CalothrixContext';
import type { OutdoorActivitySession } from '../types/calothrix';
import {
  ACTIVITY_PROFILES,
  formatDistanceValue,
  formatDurationHMS,
  formatPace,
  formatSpeedValue,
  formatSpeedWithUnit,
  projectRoutePointsToCanvas,
} from '../utils/outdoorMetrics';
import { OutdoorActivityIcon } from '../components/outdoor/OutdoorActivityIcon';

interface OutdoorSummaryPageProps {
  session: OutdoorActivitySession;
  isImperial: boolean;
  onClose: () => void;
  onShare: (session: OutdoorActivitySession) => void;
  onOpenTimeline?: () => void;
  primaryActionLabel?: string;
}

function getTimeOfDayTitle(iso: string, type: OutdoorActivitySession['type']): string {
  const noun =
    type === 'walking'
      ? 'Walk'
      : type === 'jogging'
        ? 'Jog'
        : type === 'cycling'
          ? 'Ride'
          : 'Run';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return `Outdoor ${noun}`;
  const hour = d.getHours();
  if (hour >= 4 && hour < 12) return `Morning ${noun}`;
  if (hour >= 12 && hour < 17) return `Afternoon ${noun}`;
  if (hour >= 17 && hour < 21) return `Evening ${noun}`;
  return `Night ${noun}`;
}

function getEffortLabel(session: OutdoorActivitySession): string {
  const spd = session.avgSpeedKmh;
  if (session.type === 'cycling') {
    if (spd >= 28) return 'Race Pace';
    if (spd >= 22) return 'Tempo Ride';
    if (spd >= 16) return 'Steady Ride';
    return 'Easy Spin';
  }
  if (session.type === 'running') {
    if (spd >= 13) return 'Threshold Effort';
    if (spd >= 10) return 'Tempo Run';
    return 'Endurance Run';
  }
  if (session.type === 'jogging') {
    if (spd >= 9.5) return 'Brisk Jog';
    if (spd >= 7.5) return 'Steady Aerobic';
    return 'Easy Jog';
  }
  if (spd >= 6.0) return 'Power Walk';
  if (spd >= 4.5) return 'Brisk Walk';
  return 'Easy Recovery';
}

function formatDateSubtitle(iso: string, fallbackDateISO: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return fallbackDateISO;
  const datePart = d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  return `${datePart} · ${timePart}`;
}

export function OutdoorSummaryPage({
  session,
  isImperial,
  onClose,
  onShare,
  onOpenTimeline,
  primaryActionLabel = 'Share Activity',
}: OutdoorSummaryPageProps) {
  useAndroidBackHandler(true, () => {
    onClose();
    return true;
  });

  const profile = ACTIVITY_PROFILES[session.type];
  const isCycling = session.type === 'cycling';
  const hasRoute = (session.routePoints?.length ?? 0) >= 2;

  const title = useMemo(
    () => getTimeOfDayTitle(session.completedAtISO, session.type),
    [session.completedAtISO, session.type]
  );
  const dateSubtitle = useMemo(
    () => formatDateSubtitle(session.completedAtISO, session.dateISO),
    [session.completedAtISO, session.dateISO]
  );
  const effortLabel = useMemo(() => getEffortLabel(session), [session]);

  const routeCanvas = useMemo(() => {
    if (!hasRoute) return null;
    return projectRoutePointsToCanvas(session.routePoints!, 420, 280, 44);
  }, [hasRoute, session.routePoints]);

  const routePathD = useMemo(() => {
    if (!routeCanvas || routeCanvas.length < 2) return '';
    return routeCanvas.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ');
  }, [routeCanvas]);

  const distValue = formatDistanceValue(session.distanceKm, isImperial);
  const distUnit = isImperial ? 'mi' : 'km';
  const speedUnit = isImperial ? 'mph' : 'km/h';
  const durationText = formatDurationHMS(session.durationSeconds);
  const avgSpeedDisplay = formatSpeedValue(session.avgSpeedKmh, isImperial);
  const maxSpeedRaw = Math.max(session.maxSpeedKmh ?? 0, session.avgSpeedKmh);
  const maxSpeedDisplay = formatSpeedValue(maxSpeedRaw, isImperial);
  const paceText = formatPace(session.avgSpeedKmh, isImperial);

  const kcalPerUnit =
    session.distanceKm >= 0.05
      ? Math.round(
          session.caloriesBurned /
            (isImperial ? session.distanceKm * 0.621371 : session.distanceKm)
        )
      : null;

  const avgToMaxRatio =
    maxSpeedRaw > 0.2
      ? Math.max(8, Math.min(100, Math.round((session.avgSpeedKmh / maxSpeedRaw) * 100)))
      : 0;

  return (
    <div className="min-h-[100dvh] w-full bg-[#0B0E13] text-white flex flex-col overflow-x-clip">
      {/* HERO ROUTE MAP / INDOOR HEADER */}
      <div className="relative w-full h-[36dvh] min-h-[248px] max-h-[360px] bg-[#0F131A] overflow-hidden shrink-0">
        {/* Dark stylized route canvas */}
        <svg
          viewBox="0 0 420 280"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full block"
          role="img"
          aria-label={hasRoute ? `${profile.label} GPS route` : `${profile.label} indoor session`}
        >
          <defs>
            <radialGradient id="summaryGlow" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor={profile.accentColor} stopOpacity="0.22" />
              <stop offset="100%" stopColor={profile.accentColor} stopOpacity="0" />
            </radialGradient>
            <pattern id="summaryGrid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path
                d="M 32 0 L 0 0 0 32"
                fill="none"
                stroke="#1E2633"
                strokeWidth="0.8"
                opacity="0.7"
              />
            </pattern>
          </defs>

          <rect width="420" height="280" fill="#0D1117" />
          <rect width="420" height="280" fill="url(#summaryGrid)" />

          {hasRoute && routePathD ? (
            <>
              {/* Subtle ambient map blocks for Strava poster feel */}
              <rect x="18" y="34" width="84" height="58" rx="10" fill="#131B24" />
              <rect x="298" y="148" width="98" height="72" rx="12" fill="#13211B" opacity="0.8" />
              <rect x="150" y="16" width="112" height="44" rx="10" fill="#131B24" />
              <path
                d="M -20 120 L 440 96 M -20 212 L 440 198 M 110 -20 L 122 300 M 280 -20 L 266 300"
                stroke="#202938"
                strokeWidth="2.5"
                strokeLinecap="round"
                fill="none"
              />

              {/* Glow + dark casing + accent path */}
              <path
                d={routePathD}
                fill="none"
                stroke={profile.accentColor}
                strokeWidth="18"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.16"
              />
              <path
                d={routePathD}
                fill="none"
                stroke="#0B0E13"
                strokeWidth="9"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={routePathD}
                fill="none"
                stroke={profile.accentColor}
                strokeWidth="4.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Start Marker */}
              <circle
                cx={routeCanvas![0][0]}
                cy={routeCanvas![0][1]}
                r="6"
                fill="#FFFFFF"
                stroke="#0B0E13"
                strokeWidth="2.5"
              />
              {/* Finish Marker */}
              <circle
                cx={routeCanvas![routeCanvas!.length - 1][0]}
                cy={routeCanvas![routeCanvas!.length - 1][1]}
                r="11"
                fill={profile.accentColor}
                opacity="0.28"
              />
              <circle
                cx={routeCanvas![routeCanvas!.length - 1][0]}
                cy={routeCanvas![routeCanvas!.length - 1][1]}
                r="6.5"
                fill={profile.accentColor}
                stroke="#0B0E13"
                strokeWidth="2.5"
              />
            </>
          ) : (
            <>
              <circle cx="210" cy="138" r="110" fill="url(#summaryGlow)" />
              <circle
                cx="210"
                cy="138"
                r="72"
                fill="none"
                stroke={profile.accentColor}
                strokeOpacity="0.22"
                strokeWidth="1.5"
                strokeDasharray="4 6"
              />
              <circle
                cx="210"
                cy="138"
                r="46"
                fill="#141820"
                stroke={profile.accentColor}
                strokeOpacity="0.55"
                strokeWidth="2"
              />
            </>
          )}
        </svg>

        {!hasRoute && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center"
              style={{ color: profile.accentColor }}
            >
              <OutdoorActivityIcon type={session.type} className="w-9 h-9" strokeWidth={2.2} />
            </div>
          </div>
        )}

        {/* Seamless fade into dark page body */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#0B0E13]/80 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0B0E13] via-[#0B0E13]/65 to-transparent"
        />

        {/* Floating Top Controls */}
        <header className="relative z-10 max-w-2xl mx-auto px-4 sm:px-6 pt-[max(1rem,env(safe-area-inset-top))] flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back"
            className="w-10 h-10 rounded-full bg-[#141820]/88 backdrop-blur-md border border-white/12 text-white flex items-center justify-center shadow-lg hover:bg-[#1E2430] active:scale-95 transition-all"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <span className="rounded-full bg-[#141820]/85 backdrop-blur-md border border-white/12 px-3 py-1.5 font-label text-[11px] font-semibold uppercase tracking-wider text-white/90 inline-flex items-center gap-1.5">
            <Navigation className="w-3 h-3" style={{ color: profile.accentColor }} aria-hidden="true" />
            <span>{session.gpsMode === 'indoor' ? 'Indoor Mode' : hasRoute ? 'GPS Route' : 'Recorded'}</span>
          </span>

          <button
            type="button"
            onClick={() => onShare(session)}
            aria-label="Share activity"
            className="w-10 h-10 rounded-full bg-[#141820]/88 backdrop-blur-md border border-white/12 text-white flex items-center justify-center shadow-lg hover:bg-[#1E2430] active:scale-95 transition-all"
          >
            <Share2 className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </header>
      </div>

      {/* MAIN CONTENT */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 pt-1 pb-[max(7rem,calc(env(safe-area-inset-bottom)+6.25rem))] flex flex-col gap-5">
        {/* Identity & Badges */}
        <section className="flex flex-col gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-label text-xs font-bold text-[#121316]"
              style={{ backgroundColor: profile.accentColor }}
            >
              <OutdoorActivityIcon type={session.type} className="w-3.5 h-3.5" strokeWidth={2.4} />
              <span>{profile.label}</span>
            </span>
            <span className="inline-flex items-center rounded-full px-2.5 py-1 bg-[#181D26] border border-white/10 font-label text-[11px] font-semibold text-[#D1D5DB]">
              {effortLabel}
            </span>
          </div>

          <h1 className="font-headline text-[28px] sm:text-[32px] leading-tight font-bold tracking-[-0.02em] text-white">
            {title}
          </h1>
          <p className="font-body text-sm text-[#9CA3AF]">{dateSubtitle}</p>
        </section>

        {/* Hero Stat Banner (Nike Run Club / Strava focal point) */}
        <section
          aria-label="Primary activity totals"
          className="rounded-[24px] bg-[#141820] border border-white/10 p-5 grid grid-cols-2 gap-4"
        >
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF]">
              Total Distance
            </span>
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="font-headline text-[40px] sm:text-[46px] leading-none font-bold tracking-[-0.03em] text-white tabular-nums">
                {distValue}
              </span>
              <span
                className="font-headline text-lg font-bold"
                style={{ color: profile.accentColor }}
              >
                {distUnit}
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-1 pl-4 border-l border-white/10 min-w-0">
            <span className="font-label text-[11px] font-semibold uppercase tracking-wider text-[#9CA3AF] inline-flex items-center gap-1">
              <Timer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Duration</span>
            </span>
            <span className="font-mono text-[26px] sm:text-[30px] leading-tight font-bold text-white tabular-nums truncate">
              {durationText}
            </span>
          </div>
        </section>

        {/* Detailed Telemetry Grid */}
        <section aria-label="Activity metrics breakdown" className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <div className="rounded-2xl bg-[#141820] border border-white/8 p-3.5 flex flex-col gap-1">
            <span className="font-label text-[11px] font-medium text-[#9CA3AF] inline-flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-[#54BEF7]" aria-hidden="true" />
              <span>Avg Speed</span>
            </span>
            <span className="font-mono text-lg font-bold text-[#54BEF7] tabular-nums">
              {avgSpeedDisplay} <span className="text-xs font-semibold text-[#9CA3AF]">{speedUnit}</span>
            </span>
          </div>

          <div className="rounded-2xl bg-[#141820] border border-white/8 p-3.5 flex flex-col gap-1">
            <span className="font-label text-[11px] font-medium text-[#9CA3AF] inline-flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5" style={{ color: profile.accentColor }} aria-hidden="true" />
              <span>{isCycling ? 'Max Speed' : 'Avg Pace'}</span>
            </span>
            <span className="font-mono text-lg font-bold text-white tabular-nums">
              {isCycling ? (
                <>
                  {maxSpeedDisplay}{' '}
                  <span className="text-xs font-semibold text-[#9CA3AF]">{speedUnit}</span>
                </>
              ) : (
                paceText
              )}
            </span>
          </div>

          <div className="rounded-2xl bg-[#141820] border border-white/8 p-3.5 flex flex-col gap-1">
            <span className="font-label text-[11px] font-medium text-[#9CA3AF] inline-flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 text-[#FC7059]" aria-hidden="true" />
              <span>Calories</span>
            </span>
            <span className="font-mono text-lg font-bold text-[#FC7059] tabular-nums">
              {session.caloriesBurned} <span className="text-xs font-semibold text-[#9CA3AF]">kcal</span>
            </span>
          </div>

          <div className="rounded-2xl bg-[#141820] border border-white/8 p-3.5 flex flex-col gap-1">
            <span className="font-label text-[11px] font-medium text-[#9CA3AF]">
              {isCycling ? 'Avg Pace' : 'Max Speed'}
            </span>
            <span className="font-mono text-base font-bold text-white tabular-nums">
              {isCycling ? paceText : formatSpeedWithUnit(maxSpeedRaw, isImperial)}
            </span>
          </div>

          <div className="rounded-2xl bg-[#141820] border border-white/8 p-3.5 flex flex-col gap-1">
            <span className="font-label text-[11px] font-medium text-[#9CA3AF] inline-flex items-center gap-1">
              <Mountain className="w-3.5 h-3.5 text-[#C2E846]" aria-hidden="true" />
              <span>Elevation Gain</span>
            </span>
            <span className="font-mono text-base font-bold text-white tabular-nums">
              {(session.elevationGainM ?? 0) >= 1 ? `+${session.elevationGainM} m` : 'Flat · 0 m'}
            </span>
          </div>

          <div className="rounded-2xl bg-[#141820] border border-white/8 p-3.5 flex flex-col gap-1">
            <span className="font-label text-[11px] font-medium text-[#9CA3AF]">
              Energy / {distUnit}
            </span>
            <span className="font-mono text-base font-bold text-white tabular-nums">
              {kcalPerUnit !== null ? `${kcalPerUnit} kcal` : '--'}
            </span>
          </div>
        </section>

        {/* Speed Consistency Visual Insight */}
        <section className="rounded-2xl bg-[#141820] border border-white/8 p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-headline text-sm font-bold text-white">Pace Consistency</span>
            <span className="font-mono text-[11px] text-[#9CA3AF] tabular-nums">
              {avgToMaxRatio > 0 ? `Avg ${avgToMaxRatio}% of peak` : 'Recorded'}
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-[#0B0E13] overflow-hidden border border-white/5">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.max(6, avgToMaxRatio)}%`,
                backgroundColor: profile.accentColor,
              }}
            />
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono text-[#9CA3AF] tabular-nums">
            <span>Avg {formatSpeedWithUnit(session.avgSpeedKmh, isImperial)}</span>
            <span>Peak {formatSpeedWithUnit(maxSpeedRaw, isImperial)}</span>
          </div>

          <p className="font-body text-xs text-[#9CA3AF] leading-relaxed pt-1 border-t border-white/8">
            Calorie burn is estimated from your logged weight, live speed profile, and elevation
            gain using standard metabolic equations.
          </p>
        </section>
      </main>

      {/* STICKY BOTTOM ACTION BAR */}
      <footer className="fixed inset-x-0 bottom-0 z-20 bg-[#0B0E13]/92 backdrop-blur-xl border-t border-white/10 px-4 sm:px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="max-w-2xl mx-auto flex items-center gap-2.5">
          {onOpenTimeline && (
            <button
              type="button"
              onClick={onOpenTimeline}
              className="min-h-[52px] px-4 rounded-full bg-[#191E28] border border-white/12 text-white font-label text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#232A38] active:scale-[0.98] transition-all shrink-0"
            >
              <History className="w-4 h-4" aria-hidden="true" />
              <span>Timeline</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onShare(session)}
            style={{ backgroundColor: profile.accentColor }}
            className="flex-1 min-h-[52px] px-5 rounded-full text-[#121316] font-headline text-sm font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 shadow-lg hover:brightness-95 active:scale-[0.98] transition-all"
          >
            <Share2 className="w-4 h-4" aria-hidden="true" />
            <span>{primaryActionLabel}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[52px] px-5 rounded-full bg-white text-[#121316] font-label text-sm font-bold hover:bg-white/90 active:scale-[0.98] transition-all shrink-0"
          >
            Done
          </button>
        </div>
      </footer>
    </div>
  );
}
