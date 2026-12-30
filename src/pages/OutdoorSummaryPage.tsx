import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Flame,
  History,
  Home,
  Share2,
  Trash2,
} from 'lucide-react';
import { useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import type { OutdoorActivitySession } from '../types/calothrix';
import {
  ACTIVITY_PROFILES,
  estimateStepsForSession,
  formatDistanceValue,
  formatDurationHMS,
  formatPace,
  formatSpeedValue,
  formatSpeedWithUnit,
  parseHeightCm,
  projectRoutePointsToCanvas,
} from '../utils/outdoorMetrics';
import { OutdoorActivityIcon } from '../components/outdoor/OutdoorActivityIcon';

interface OutdoorSummaryPageProps {
  session: OutdoorActivitySession;
  isImperial: boolean;
  justSaved?: boolean;
  onClose: () => void;
  onBackHome: () => void;
  onShare: (session: OutdoorActivitySession) => void;
  onOpenTimeline?: () => void;
  onDelete?: (session: OutdoorActivitySession) => void;
}

interface FlowArrow {
  x: number;
  y: number;
  angleDeg: number;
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
    weekday: 'long',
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

function computeFlowArrows(points: Array<[number, number]>): FlowArrow[] {
  if (points.length < 2) return [];
  const cumLen: number[] = [0];
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const dx = points[i][0] - points[i - 1][0];
    const dy = points[i][1] - points[i - 1][1];
    total += Math.hypot(dx, dy);
    cumLen.push(total);
  }
  if (total < 75) return [];

  const arrowCount = Math.min(4, Math.max(1, Math.floor(total / 95)));
  const arrows: FlowArrow[] = [];
  for (let k = 1; k <= arrowCount; k += 1) {
    const target = (total * k) / (arrowCount + 1);
    let segIdx = 1;
    while (segIdx < cumLen.length - 1 && cumLen[segIdx] < target) {
      segIdx += 1;
    }
    const prevLen = cumLen[segIdx - 1];
    const segLen = Math.max(0.001, cumLen[segIdx] - prevLen);
    const t = Math.max(0, Math.min(1, (target - prevLen) / segLen));
    const p1 = points[segIdx - 1];
    const p2 = points[segIdx];
    const x = p1[0] + (p2[0] - p1[0]) * t;
    const y = p1[1] + (p2[1] - p1[1]) * t;
    const angleDeg = (Math.atan2(p2[1] - p1[1], p2[0] - p1[0]) * 180) / Math.PI;
    arrows.push({ x, y, angleDeg });
  }
  return arrows;
}

export function OutdoorSummaryPage({
  session,
  isImperial,
  justSaved = false,
  onClose,
  onBackHome,
  onShare,
  onOpenTimeline,
  onDelete,
}: OutdoorSummaryPageProps) {
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useAndroidBackHandler(true, () => {
    if (confirmDeleteOpen) {
      setConfirmDeleteOpen(false);
      return true;
    }
    onClose();
    return true;
  });

  useEffect(() => {
    if (!confirmDeleteOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setConfirmDeleteOpen(false);
      }
    };
    window.addEventListener('keydown', onEsc, true);
    return () => window.removeEventListener('keydown', onEsc, true);
  }, [confirmDeleteOpen]);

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
    return projectRoutePointsToCanvas(session.routePoints!, 480, 320, 56);
  }, [hasRoute, session.routePoints]);

  const routePathD = useMemo(() => {
    if (!routeCanvas || routeCanvas.length < 2) return '';
    return routeCanvas.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`).join(' ');
  }, [routeCanvas]);

  const flowArrows = useMemo(
    () => (routeCanvas ? computeFlowArrows(routeCanvas) : []),
    [routeCanvas]
  );

  const routeCenter = useMemo(() => {
    if (!routeCanvas || routeCanvas.length === 0) return { x: 240, y: 160 };
    const sum = routeCanvas.reduce(
      (acc, p) => ({ x: acc.x + p[0], y: acc.y + p[1] }),
      { x: 0, y: 0 }
    );
    return {
      x: sum.x / routeCanvas.length,
      y: sum.y / routeCanvas.length,
    };
  }, [routeCanvas]);

  const distValue = formatDistanceValue(session.distanceKm, isImperial);
  const distUnit = isImperial ? 'mi' : 'km';
  const speedUnit = isImperial ? 'mph' : 'km/h';
  const durationText = formatDurationHMS(session.durationSeconds);
  const avgSpeedDisplay = formatSpeedValue(session.avgSpeedKmh, isImperial);
  const maxSpeedRaw = Math.max(session.maxSpeedKmh ?? 0, session.avgSpeedKmh);
  const maxSpeedDisplay = formatSpeedValue(maxSpeedRaw, isImperial);
  const paceText = formatPace(session.avgSpeedKmh, isImperial);

  const { userProfile } = useCalothrix();
  const estSteps = useMemo(
    () => estimateStepsForSession(session, parseHeightCm(userProfile.height)),
    [session, userProfile.height]
  );

  const hasEnoughDistanceForPace = session.distanceKm >= 0.05;
  const kcalPerUnit = hasEnoughDistanceForPace
    ? Math.round(
        session.caloriesBurned /
          (isImperial ? session.distanceKm * 0.621371 : session.distanceKm)
      )
    : null;
  const kcalPerMin =
    session.durationSeconds >= 30
      ? Math.max(0, Math.round((session.caloriesBurned / (session.durationSeconds / 60)) * 10) / 10)
      : null;

  const avgToMaxRatio =
    maxSpeedRaw > 0.2
      ? Math.max(8, Math.min(100, Math.round((session.avgSpeedKmh / maxSpeedRaw) * 100)))
      : 0;

  const startPt = routeCanvas?.[0];
  const endPt = routeCanvas?.[routeCanvas.length - 1];
  const markersSeparated =
    startPt && endPt ? Math.hypot(endPt[0] - startPt[0], endPt[1] - startPt[1]) >= 42 : false;

  const modeCaption =
    session.gpsMode === 'indoor'
      ? 'Indoor session'
      : hasRoute
        ? 'GPS route recorded'
        : 'Short session · No GPS track';

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: 'easeOut' }}
      className="fixed inset-0 z-40 overflow-hidden bg-[#0B0E13] text-white flex flex-col"
    >
      <div className="flex-1 overflow-y-auto overflow-x-clip flex flex-col">
      {/* FULL-BLEED ROUTE FLOW MAP HERO */}
      <div className="relative w-full h-[38dvh] min-h-[260px] max-h-[390px] bg-[#0C1016] overflow-hidden shrink-0">
        <svg
          viewBox="0 0 480 320"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full block"
          role="img"
          aria-label={hasRoute ? `${profile.label} route flow map` : `${profile.label} session summary`}
        >
          <defs>
            <radialGradient id="summaryRouteAura" cx={routeCenter.x / 480} cy={routeCenter.y / 320} r="0.52">
              <stop offset="0%" stopColor={profile.accentColor} stopOpacity="0.22" />
              <stop offset="65%" stopColor={profile.accentColor} stopOpacity="0.06" />
              <stop offset="100%" stopColor={profile.accentColor} stopOpacity="0" />
            </radialGradient>
            <radialGradient id="summaryIndoorGlow" cx="50%" cy="52%" r="48%">
              <stop offset="0%" stopColor={profile.accentColor} stopOpacity="0.20" />
              <stop offset="100%" stopColor={profile.accentColor} stopOpacity="0" />
            </radialGradient>
            <pattern id="summaryMapGrid" width="36" height="36" patternUnits="userSpaceOnUse">
              <path
                d="M 36 0 L 0 0 0 36"
                fill="none"
                stroke="#1A222E"
                strokeWidth="0.8"
                opacity="0.72"
              />
            </pattern>
          </defs>

          <rect width="480" height="320" fill="#0B0F15" />
          <rect width="480" height="320" fill="url(#summaryMapGrid)" />

          {hasRoute && routePathD && startPt && endPt ? (
            <>
              {/* Subtle urban blocks & arterial roads */}
              <rect x="20" y="38" width="96" height="66" rx="12" fill="#121A24" opacity="0.85" />
              <rect x="332" y="168" width="118" height="84" rx="14" fill="#111F1B" opacity="0.85" />
              <rect x="176" y="20" width="128" height="52" rx="10" fill="#121A24" opacity="0.7" />
              <rect x="38" y="196" width="84" height="62" rx="12" fill="#121922" opacity="0.75" />
              <path
                d="M -20 132 L 500 108 M -20 238 L 500 220 M 126 -20 L 142 340 M 322 -20 L 304 340"
                stroke="#1D2634"
                strokeWidth="2.5"
                strokeLinecap="round"
                fill="none"
              />

              {/* Ambient glow behind route */}
              <rect width="480" height="320" fill="url(#summaryRouteAura)" />

              {/* Layered route flow: halo + dark casing + solid path */}
              <path
                d={routePathD}
                fill="none"
                stroke={profile.accentColor}
                strokeWidth="22"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.14"
              />
              <path
                d={routePathD}
                fill="none"
                stroke="#0B0E13"
                strokeWidth="10"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d={routePathD}
                fill="none"
                stroke={profile.accentColor}
                strokeWidth="4.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Directional flow chevrons along the route */}
              {flowArrows.map((arrow, idx) => (
                <g
                  key={idx}
                  transform={`translate(${arrow.x.toFixed(1)}, ${arrow.y.toFixed(1)}) rotate(${arrow.angleDeg.toFixed(1)})`}
                >
                  <path
                    d="M -3.5 -3.5 L 2.5 0 L -3.5 3.5"
                    fill="none"
                    stroke="#0B0E13"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              ))}

              {/* Start Marker */}
              <circle cx={startPt[0]} cy={startPt[1]} r="6.5" fill="#FFFFFF" stroke="#0B0E13" strokeWidth="2.5" />
              {markersSeparated && (
                <text
                  x={startPt[0]}
                  y={startPt[1] < 24 ? startPt[1] + 20 : startPt[1] - 13}
                  textAnchor="middle"
                  fill="#E5E7EB"
                  fontSize="9"
                  fontWeight="700"
                  letterSpacing="0.08em"
                >
                  START
                </text>
              )}

              {/* Finish Marker */}
              <circle cx={endPt[0]} cy={endPt[1]} r="13" fill={profile.accentColor} opacity="0.26" />
              <circle
                cx={endPt[0]}
                cy={endPt[1]}
                r="7"
                fill={profile.accentColor}
                stroke="#0B0E13"
                strokeWidth="2.5"
              />
              {markersSeparated && (
                <text
                  x={endPt[0]}
                  y={endPt[1] > 292 ? endPt[1] - 15 : endPt[1] + 22}
                  textAnchor="middle"
                  fill={profile.accentColor}
                  fontSize="9"
                  fontWeight="700"
                  letterSpacing="0.08em"
                >
                  FINISH
                </text>
              )}
            </>
          ) : (
            <>
              <circle cx="240" cy="160" r="136" fill="url(#summaryIndoorGlow)" />
              <circle
                cx="240"
                cy="160"
                r="92"
                fill="none"
                stroke={profile.accentColor}
                strokeOpacity="0.14"
                strokeWidth="1.2"
              />
              <circle
                cx="240"
                cy="160"
                r="66"
                fill="none"
                stroke={profile.accentColor}
                strokeOpacity="0.28"
                strokeWidth="1.4"
                strokeDasharray="4 6"
              />
              <circle
                cx="240"
                cy="160"
                r="44"
                fill="#141820"
                stroke={profile.accentColor}
                strokeOpacity="0.65"
                strokeWidth="2"
              />
            </>
          )}
        </svg>

        {!hasRoute && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="relative flex items-center justify-center">
              <div
                className="w-16 h-16 flex items-center justify-center"
                style={{ color: profile.accentColor }}
              >
                <OutdoorActivityIcon type={session.type} className="w-10 h-10" strokeWidth={2.2} />
              </div>
              <span className="absolute top-[calc(100%+18px)] left-1/2 -translate-x-1/2 whitespace-nowrap font-label text-xs font-medium text-[#9CA3AF] tracking-wide">
                {modeCaption}
              </span>
            </div>
          </div>
        )}

        {/* Top & bottom gradient fades into the dark body */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#0B0E13]/82 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0B0E13] via-[#0B0E13]/70 to-transparent"
        />

        {/* Floating Top Navigation */}
        <header className="relative z-10 w-full max-w-2xl mx-auto px-4 sm:px-6 pt-[max(1rem,env(safe-area-inset-top))] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back"
            className="w-11 h-11 rounded-full bg-[#141820]/88 backdrop-blur-md border border-white/12 text-white flex items-center justify-center hover:bg-[#1E2430] active:scale-95 transition-all shrink-0"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          {justSaved ? (
            <span className="inline-flex items-center gap-1.5 font-label text-xs font-semibold text-white/90 tracking-wide">
              <Check className="w-4 h-4" style={{ color: profile.accentColor }} aria-hidden="true" />
              <span>Activity Saved</span>
            </span>
          ) : (
            <span className="font-label text-xs font-semibold text-white/75 tracking-wide">
              Activity Summary
            </span>
          )}

          <div className="flex items-center gap-2 shrink-0">
            {onDelete && (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                aria-label="Delete activity"
                className="w-11 h-11 rounded-full bg-[#141820]/88 backdrop-blur-md border border-white/12 text-white/85 flex items-center justify-center hover:bg-[#3A1C1A] hover:border-[#FC7059]/40 hover:text-[#FC7059] active:scale-95 transition-all shrink-0"
              >
                <Trash2 className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onShare(session)}
              aria-label="Share activity"
              className="w-11 h-11 rounded-full bg-[#141820]/88 backdrop-blur-md border border-white/12 text-white flex items-center justify-center hover:bg-[#1E2430] active:scale-95 transition-all shrink-0"
            >
              <Share2 className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          </div>
        </header>
      </div>

      {/* MAIN OPEN EDITORIAL SUMMARY */}
      <main className="flex-1 w-full max-w-2xl mx-auto px-5 sm:px-8 pt-2 pb-8 flex flex-col">
        {/* Clean unboxed identity kicker + title */}
        <section className="flex flex-col gap-1.5 pb-6 border-b border-white/10">
          <div className="flex items-center gap-2 font-label text-xs font-semibold text-[#9CA3AF]">
            <span className="inline-flex items-center gap-1.5" style={{ color: profile.accentColor }}>
              <OutdoorActivityIcon type={session.type} className="w-4 h-4" strokeWidth={2.3} />
              <span>{profile.label}</span>
            </span>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <span>{effortLabel}</span>
            {hasRoute && (
              <>
                <span aria-hidden="true" className="text-white/25">
                  ·
                </span>
                <span>GPS Route</span>
              </>
            )}
          </div>

          <h1 className="font-headline text-[30px] sm:text-[36px] leading-[1.12] font-bold tracking-[-0.025em] text-white">
            {title}
          </h1>
          <p className="font-body text-sm text-[#9CA3AF]">{dateSubtitle}</p>
        </section>

        {/* Primary Focal Metrics: Total Distance & Calories Burned */}
        <section
          aria-label="Primary workout totals"
          className="grid grid-cols-2 gap-4 sm:gap-6 py-7 border-b border-white/10"
        >
          <div className="flex flex-col gap-1.5 min-w-0">
            <span className="font-label text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9CA3AF]">
              Distance
            </span>
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="font-headline text-[32px] min-[390px]:text-[40px] sm:text-[52px] leading-none font-bold tracking-[-0.03em] text-white tabular-nums">
                {distValue}
              </span>
              <span
                className="font-headline text-base min-[390px]:text-lg sm:text-xl font-bold whitespace-nowrap shrink-0"
                style={{ color: profile.accentColor }}
              >
                {distUnit}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 min-w-0 pl-4 sm:pl-6 border-l border-white/10">
            <span className="font-label text-[11px] font-semibold uppercase tracking-[0.08em] text-[#9CA3AF] inline-flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-[#FC7059]" aria-hidden="true" />
              <span>Est. Calories</span>
            </span>
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="font-headline text-[32px] min-[390px]:text-[40px] sm:text-[52px] leading-none font-bold tracking-[-0.03em] text-[#FC7059] tabular-nums">
                {session.caloriesBurned}
              </span>
              <span className="font-label text-xs min-[390px]:text-sm sm:text-base font-semibold text-[#9CA3AF] whitespace-nowrap shrink-0">
                kcal
              </span>
            </div>
          </div>
        </section>

        {/* Secondary Performance Grid — hairline separated, no boxy cards */}
        <section
          aria-label="Workout breakdown"
          className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-6 py-7 border-b border-white/10"
        >
          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-[11px] font-medium text-[#9CA3AF]">Duration</span>
            <span className="font-mono text-xl font-bold text-white tabular-nums truncate">
              {durationText}
            </span>
          </div>

          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-[11px] font-medium text-[#9CA3AF]">Avg Speed</span>
            <span className="font-mono text-xl font-bold text-[#54BEF7] tabular-nums truncate">
              {avgSpeedDisplay}{' '}
              <span className="text-xs font-semibold text-[#9CA3AF]">{speedUnit}</span>
            </span>
          </div>

          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-[11px] font-medium text-[#9CA3AF]">
              {isCycling ? 'Max Speed' : 'Avg Pace'}
            </span>
            <span className="font-mono text-xl font-bold text-white tabular-nums truncate">
              {isCycling ? (
                <>
                  {maxSpeedDisplay}{' '}
                  <span className="text-xs font-semibold text-[#9CA3AF]">{speedUnit}</span>
                </>
              ) : hasEnoughDistanceForPace ? (
                paceText
              ) : (
                `-- /${distUnit}`
              )}
            </span>
          </div>

          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-[11px] font-medium text-[#9CA3AF]">
              {isCycling ? 'Avg Pace' : 'Max Speed'}
            </span>
            <span className="font-mono text-lg font-semibold text-white/95 tabular-nums truncate">
              {isCycling
                ? hasEnoughDistanceForPace
                  ? paceText
                  : `-- /${distUnit}`
                : formatSpeedWithUnit(maxSpeedRaw, isImperial)}
            </span>
          </div>

          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-[11px] font-medium text-[#9CA3AF]">
              Elevation Gain
            </span>
            <span className="font-mono text-lg font-semibold text-white/95 tabular-nums truncate">
              {(session.elevationGainM ?? 0) >= 1
                ? `+${Math.round(session.elevationGainM ?? 0)} m`
                : '0 m'}
            </span>
          </div>

          <div className="flex flex-col gap-1 min-w-0">
            <span className="font-label text-[11px] font-medium text-[#9CA3AF]">
              {!isCycling
                ? 'Est. Steps'
                : kcalPerUnit !== null
                  ? `Energy / ${distUnit}`
                  : 'Burn Rate'}
            </span>
            <span className="font-mono text-lg font-semibold text-white/95 tabular-nums truncate">
              {!isCycling
                ? estSteps.toLocaleString()
                : kcalPerUnit !== null
                  ? `${kcalPerUnit} kcal`
                  : kcalPerMin !== null
                    ? `${kcalPerMin} kcal/min`
                    : '--'}
            </span>
          </div>
        </section>

        {/* Pace Consistency & Quick Timeline Link */}
        <section className="py-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-headline text-sm font-bold text-white">Pace Consistency</h2>
            <span className="font-mono text-xs text-[#9CA3AF] tabular-nums">
              {avgToMaxRatio > 0 ? `${avgToMaxRatio}% of peak speed` : 'Completed'}
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-[#191F2B] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${Math.max(avgToMaxRatio > 0 ? 8 : 0, avgToMaxRatio)}%`,
                backgroundColor: profile.accentColor,
              }}
            />
          </div>

          <div className="flex items-center justify-between font-mono text-xs text-[#9CA3AF] tabular-nums">
            <span>Avg {formatSpeedWithUnit(session.avgSpeedKmh, isImperial)}</span>
            <span>Peak {formatSpeedWithUnit(maxSpeedRaw, isImperial)}</span>
          </div>

          <p className="font-body text-xs text-[#9CA3AF] leading-relaxed pt-1">
            Estimated calories burned are calculated using your body weight, recorded speed
            profile, and elevation climb.
          </p>

          {onOpenTimeline && (
            <button
              type="button"
              onClick={onOpenTimeline}
              className="self-start mt-1 min-h-[44px] inline-flex items-center gap-2 font-label text-sm font-semibold text-white/85 hover:text-white transition-colors"
            >
              <History className="w-4 h-4 text-[#9CA3AF]" aria-hidden="true" />
              <span>View all activities</span>
              <ChevronRight className="w-4 h-4 text-[#9CA3AF]" aria-hidden="true" />
            </button>
          )}
        </section>
      </main>
      </div>

      {/* PINNED BOTTOM BAR: BACK HOME & SHARE */}
      <footer className="shrink-0 bg-[#0B0E13]/94 backdrop-blur-xl border-t border-white/10 px-4 sm:px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="max-w-2xl mx-auto grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="min-h-[54px] px-5 rounded-full bg-[#1B212C] border border-white/12 text-white font-headline text-sm font-bold inline-flex items-center justify-center gap-2 hover:bg-[#252D3C] active:scale-[0.98] transition-all"
          >
            <Home className="w-[18px] h-[18px]" aria-hidden="true" />
            <span>Back Home</span>
          </button>

          <button
            type="button"
            onClick={() => onShare(session)}
            style={{ backgroundColor: profile.accentColor }}
            className="min-h-[54px] px-5 rounded-full text-[#121316] font-headline text-sm font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 shadow-lg hover:brightness-95 active:scale-[0.98] transition-all"
          >
            <Share2 className="w-[18px] h-[18px]" aria-hidden="true" />
            <span>Share</span>
          </button>
        </div>
      </footer>

      {confirmDeleteOpen && onDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-outdoor-title"
          onClick={() => setConfirmDeleteOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-[#141820] border border-white/12 p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex flex-col gap-1.5">
              <h2
                id="delete-outdoor-title"
                className="font-headline text-xl font-bold text-white"
              >
                Delete this activity?
              </h2>
              <p className="font-body text-sm text-[#9CA3AF] leading-relaxed">
                This removes {title.toLowerCase()} from your history and daily totals. This cannot
                be undone.
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="flex-1 min-h-12 px-4 rounded-full border border-white/15 bg-[#1B212C] text-white font-label text-sm font-semibold hover:bg-[#252D3C]"
              >
                Keep activity
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteOpen(false);
                  onDelete(session);
                }}
                className="flex-1 min-h-12 px-4 rounded-full bg-[#FC7059] text-[#121316] font-label text-sm font-bold hover:brightness-95 active:scale-[0.98]"
              >
                Delete activity
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
