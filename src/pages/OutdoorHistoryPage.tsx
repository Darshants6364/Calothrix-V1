import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Footprints,
  Plus,
  Share2,
  Zap,
} from 'lucide-react';
import { OutdoorTelemetryGraph } from '../components/outdoor/OutdoorTelemetryGraph';
import { ShareOutdoorModal } from '../components/outdoor/ShareOutdoorModal';
import { useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import type {
  OutdoorActivitySession,
  OutdoorActivityType,
  OutdoorTelemetrySample,
} from '../types/calothrix';
import {
  ACTIVITY_PROFILES,
  estimateStepsForActivity,
  formatDistanceWithUnit,
  formatDurationHMS,
  formatPace,
  formatShortTime,
  formatSpeedWithUnit,
  projectRoutePointsToCanvas,
} from '../utils/outdoorMetrics';

type ActivityFilter = 'all' | OutdoorActivityType;

function formatTimelineDateHeading(dateISO: string, todayISO: string): string {
  if (dateISO === todayISO) return 'Today';
  const [ty, tm, td] = todayISO.split('-').map(Number);
  if (ty && tm && td) {
    const yesterday = new Date(ty, tm - 1, td - 1);
    const yISO = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(yesterday.getDate()).padStart(2, '0')}`;
    if (dateISO === yISO) return 'Yesterday';
  }
  const [y, m, d] = dateISO.split('-').map(Number);
  if (!y || !m || !d) return dateISO;
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function ActivityTypeIcon({ type }: { type: OutdoorActivityType }) {
  if (type === 'walking') {
    return <Footprints className="w-4 h-4 text-[#121316]" aria-hidden="true" />;
  }
  if (type === 'jogging') {
    return <Activity className="w-4 h-4 text-white" aria-hidden="true" />;
  }
  return <Zap className="w-4 h-4 text-white" aria-hidden="true" />;
}

function getSessionChartSamples(session: OutdoorActivitySession): OutdoorTelemetrySample[] {
  if (session.telemetrySamples && session.telemetrySamples.length >= 2) {
    return session.telemetrySamples;
  }
  const avg = Math.max(0.5, session.avgSpeedKmh);
  const peak = Math.max(avg, session.maxSpeedKmh ?? avg * 1.15);
  const dur = Math.max(10, session.durationSeconds);
  const dist = session.distanceKm;
  return [
    { elapsedSec: 0, distanceKm: 0, speedKmh: Number((avg * 0.85).toFixed(1)) },
    { elapsedSec: Math.round(dur * 0.35), distanceKm: Number((dist * 0.35).toFixed(2)), speedKmh: Number(avg.toFixed(1)) },
    { elapsedSec: Math.round(dur * 0.7), distanceKm: Number((dist * 0.7).toFixed(2)), speedKmh: Number(peak.toFixed(1)) },
    { elapsedSec: dur, distanceKm: dist, speedKmh: Number((avg * 0.95).toFixed(1)) },
  ];
}

export function OutdoorHistoryPage() {
  const { navigateTo, outdoorSessions, todayISO, userProfile } = useCalothrix();
  const isImperial = userProfile.units === 'imperial';

  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [shareSession, setShareSession] = useState<OutdoorActivitySession | null>(null);

  useAndroidBackHandler(true, () => {
    if (shareSession) {
      setShareSession(null);
      return true;
    }
    navigateTo('outdoor');
    return true;
  });

  const sortedSessions = useMemo(
    () =>
      [...outdoorSessions]
        .filter((s) => (filter === 'all' ? true : s.type === filter))
        .sort((a, b) => b.completedAtISO.localeCompare(a.completedAtISO)),
    [outdoorSessions, filter]
  );

  const groupedByDate = useMemo(() => {
    const groups: Array<{
      dateISO: string;
      heading: string;
      totalDistKm: number;
      totalKcal: number;
      items: OutdoorActivitySession[];
    }> = [];
    const indexByDate: Record<string, number> = {};

    for (const item of sortedSessions) {
      const existingIdx = indexByDate[item.dateISO];
      if (existingIdx !== undefined) {
        const g = groups[existingIdx];
        g.items.push(item);
        g.totalDistKm += item.distanceKm;
        g.totalKcal += item.caloriesBurned;
      } else {
        indexByDate[item.dateISO] = groups.length;
        groups.push({
          dateISO: item.dateISO,
          heading: formatTimelineDateHeading(item.dateISO, todayISO),
          totalDistKm: item.distanceKm,
          totalKcal: item.caloriesBurned,
          items: [item],
        });
      }
    }
    return groups;
  }, [sortedSessions, todayISO]);

  const totals = useMemo(() => {
    return sortedSessions.reduce(
      (acc, s) => ({
        count: acc.count + 1,
        distanceKm: acc.distanceKm + s.distanceKm,
        durationSeconds: acc.durationSeconds + s.durationSeconds,
        caloriesBurned: acc.caloriesBurned + s.caloriesBurned,
      }),
      { count: 0, distanceKm: 0, durationSeconds: 0, caloriesBurned: 0 }
    );
  }, [sortedSessions]);

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-[#0E1116] text-white flex flex-col">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col">
        {/* Compact Header */}
        <header className="sticky top-0 z-20 bg-[#0E1116]/95 backdrop-blur-md px-3.5 sm:px-5 lg:px-8 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2.5 flex items-center justify-between gap-2 border-b border-[#1D2129]">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => navigateTo('outdoor')}
              aria-label="Back to outdoor tracker"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#202328] text-white border border-[#2C3038] hover:bg-[#2A2D34] active:scale-95 transition-transform duration-100 shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <h1 className="font-headline text-lg sm:text-2xl leading-tight font-bold text-white truncate">
              Activity Timeline
            </h1>
          </div>

          <button
            type="button"
            onClick={() => navigateTo('outdoor')}
            className="min-h-10 px-3.5 rounded-full bg-[#C2E846] text-[#121316] font-label text-xs font-bold inline-flex items-center gap-1.5 hover:brightness-95 active:scale-95 transition-all shrink-0 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Track</span>
          </button>
        </header>

        <main className="flex-1 px-3.5 sm:px-5 lg:px-8 pt-3.5 pb-[max(2rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
          {/* Activity Filter Tabs */}
          <section
            aria-label="Filter outdoor activities"
            className="grid grid-cols-4 gap-1 bg-[#191B1F] p-1 rounded-full border border-[#2C3038]"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'walking', label: 'Walk' },
                { id: 'jogging', label: 'Jog' },
                { id: 'running', label: 'Run' },
              ] as const
            ).map(({ id, label }) => {
              const active = filter === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(id)}
                  className={`min-h-[40px] py-1.5 px-2 rounded-full font-label text-xs font-semibold transition-colors whitespace-nowrap ${
                    active ? 'bg-white text-[#121316]' : 'text-[#A1A6B0] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </section>

          {/* Responsive Totals Summary Card (2x2 on narrow mobile, 4 cols on sm+) */}
          <section
            aria-label="Timeline totals"
            className="bg-[#191B1F] rounded-[20px] border border-[#2C3038] p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3"
          >
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-label text-[11px] font-medium text-[#A1A6B0]">
                Activities
              </span>
              <span className="font-headline text-lg font-bold text-white tabular-nums">
                {totals.count}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 min-w-0 pl-2.5 border-l border-[#2C3038]">
              <span className="font-label text-[11px] font-medium text-[#A1A6B0]">
                Distance
              </span>
              <span className="font-headline text-lg font-bold text-[#C2E846] tabular-nums truncate">
                {formatDistanceWithUnit(totals.distanceKm, isImperial)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 min-w-0 sm:pl-2.5 sm:border-l border-[#2C3038]">
              <span className="font-label text-[11px] font-medium text-[#A1A6B0]">
                Moving Time
              </span>
              <span className="font-mono text-base font-bold text-white tabular-nums truncate">
                {formatDurationHMS(totals.durationSeconds)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 min-w-0 pl-2.5 border-l border-[#2C3038]">
              <span className="font-label text-[11px] font-medium text-[#A1A6B0]">
                Calories Burned
              </span>
              <span className="font-mono text-base font-bold text-[#FC7059] tabular-nums truncate">
                {totals.caloriesBurned} kcal
              </span>
            </div>
          </section>

          {/* Empty State or Strava Chronological Feed */}
          {groupedByDate.length === 0 ? (
            <section className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4 gap-3">
              <div className="w-14 h-14 rounded-full bg-[#191B1F] border border-[#2C3038] flex items-center justify-center">
                <Footprints className="w-6 h-6 text-[#C2E846]" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-1 max-w-xs">
                <h2 className="font-headline text-lg font-bold text-white">
                  {filter === 'all'
                    ? 'No outdoor activities yet'
                    : `No ${ACTIVITY_PROFILES[filter].label.toLowerCase()} sessions yet`}
                </h2>
                <p className="font-body text-sm text-[#A1A6B0]">
                  Your completed walks, jogs, and runs will appear here with route maps, speed
                  graphs, and share cards.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigateTo('outdoor')}
                className="min-h-11 px-6 rounded-full bg-[#C2E846] text-[#121316] font-label text-xs font-bold uppercase tracking-wider mt-1"
              >
                Start Tracking
              </button>
            </section>
          ) : (
            <div className="flex flex-col gap-5">
              {groupedByDate.map((group) => (
                <section key={group.dateISO} aria-label={group.heading} className="flex flex-col gap-2.5">
                  {/* Date Header */}
                  <div className="flex items-baseline justify-between gap-2 px-1">
                    <h2 className="font-headline text-sm font-bold text-white">{group.heading}</h2>
                    <span className="font-mono text-[11px] text-[#A1A6B0] tabular-nums truncate">
                      {group.items.length} {group.items.length === 1 ? 'activity' : 'activities'} ·{' '}
                      {formatDistanceWithUnit(group.totalDistKm, isImperial)} · {group.totalKcal}{' '}
                      kcal
                    </span>
                  </div>

                  {/* Full-width Strava Feed Cards (fits 360px cleanly) */}
                  <div className="flex flex-col gap-3">
                    {group.items.map((item) => {
                      const profile = ACTIVITY_PROFILES[item.type];
                      const startStr = formatShortTime(item.startedAtISO);
                      const endStr = formatShortTime(item.completedAtISO);
                      const timeSpan = startStr && endStr ? `${startStr} – ${endStr}` : endStr;
                      const stepsCount =
                        item.stepsEstimate ?? estimateStepsForActivity(item.distanceKm, item.type);
                      const hasTrack = (item.routePoints?.length ?? 0) >= 2;
                      const miniTrackPts = hasTrack
                        ? projectRoutePointsToCanvas(item.routePoints!, 160, 76, 12)
                        : null;
                      const samples = getSessionChartSamples(item);
                      const isExpanded = expandedId === item.id;

                      return (
                        <article
                          key={item.id}
                          className="bg-[#191B1F] rounded-[20px] border border-[#2C3038] p-3.5 sm:p-4 flex flex-col gap-3"
                        >
                          {/* Top Header Row */}
                          <div className="flex items-center justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                aria-hidden="true"
                                style={{ backgroundColor: profile.accentColor }}
                                className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                              >
                                <ActivityTypeIcon type={item.type} />
                              </span>
                              <div className="flex flex-col min-w-0">
                                <span className="font-title text-[15px] font-bold text-white leading-tight truncate">
                                  {profile.routeName}
                                </span>
                                <span className="font-label text-[11px] text-[#A1A6B0] truncate tabular-nums">
                                  {timeSpan}
                                  {item.gpsMode === 'indoor' ? ' · Indoor track' : ' · GPS'}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => setShareSession(item)}
                              aria-label={`Share ${profile.label} from ${group.heading}`}
                              className="min-h-10 px-3 rounded-full bg-[#202328] border border-[#2C3038] text-white font-label text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#2A2D34] active:scale-95 transition-all whitespace-nowrap shrink-0"
                            >
                              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Share</span>
                            </button>
                          </div>

                          {/* Visual Row: Bright Street Route Card + Strava Speed Graph */}
                          <div className="grid grid-cols-2 gap-2.5">
                            {/* Route Snapshot in Bright Street Style */}
                            <div className="h-[78px] rounded-xl bg-[#EFECE6] border border-[#2C3038] overflow-hidden relative">
                              <svg
                                viewBox="0 0 160 76"
                                preserveAspectRatio="xMidYMid slice"
                                className="w-full h-full block"
                                aria-hidden="true"
                              >
                                <rect width="160" height="76" fill="#EFECE6" />
                                <rect x="10" y="8" width="44" height="24" rx="4" fill="#CFE8BE" />
                                <rect x="106" y="42" width="42" height="24" rx="4" fill="#E4E0D8" />
                                <g stroke="#FFFFFF" strokeWidth="3.2" fill="none">
                                  <path d="M-10 22 L170 16" />
                                  <path d="M-10 54 L170 48" />
                                  <path d="M46 -10 L52 86" />
                                  <path d="M110 -10 L104 86" />
                                </g>
                                <path d="M-10 38 L170 34" stroke="#FCE181" strokeWidth="4.5" fill="none" />
                                {miniTrackPts ? (
                                  <>
                                    <path
                                      d={miniTrackPts
                                        .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt[0]} ${pt[1]}`)
                                        .join(' ')}
                                      fill="none"
                                      stroke="#FFFFFF"
                                      strokeWidth="5.5"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                    />
                                    <path
                                      d={miniTrackPts
                                        .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${pt[0]} ${pt[1]}`)
                                        .join(' ')}
                                      fill="none"
                                      stroke={profile.accentColor}
                                      strokeWidth="3"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                    />
                                    <circle
                                      cx={miniTrackPts[0][0]}
                                      cy={miniTrackPts[0][1]}
                                      r="3.2"
                                      fill="#121316"
                                      stroke="#FFFFFF"
                                      strokeWidth="1.5"
                                    />
                                    <circle
                                      cx={miniTrackPts[miniTrackPts.length - 1][0]}
                                      cy={miniTrackPts[miniTrackPts.length - 1][1]}
                                      r="3.8"
                                      fill="#0284C7"
                                      stroke="#FFFFFF"
                                      strokeWidth="1.5"
                                    />
                                  </>
                                ) : (
                                  <circle
                                    cx="80"
                                    cy="38"
                                    r="5"
                                    fill="#0284C7"
                                    stroke="#FFFFFF"
                                    strokeWidth="2"
                                  />
                                )}
                              </svg>
                            </div>

                            {/* Compact Pace/Speed Graph */}
                            <div className="h-[78px]">
                              <OutdoorTelemetryGraph
                                activityType={item.type}
                                samples={samples}
                                isImperial={isImperial}
                                avgSpeedKmh={item.avgSpeedKmh}
                                maxSpeedKmh={item.maxSpeedKmh}
                                elevationGainM={item.elevationGainM}
                                compact
                              />
                            </div>
                          </div>

                          {/* Primary Strava Stats Row */}
                          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#2C3038]">
                            <div className="flex flex-col gap-0.5 min-w-0">
                              <span className="font-label text-[10px] text-[#A1A6B0]">
                                Distance
                              </span>
                              <span
                                className="font-headline text-base sm:text-lg font-bold tabular-nums truncate"
                                style={{ color: profile.accentColor }}
                              >
                                {formatDistanceWithUnit(item.distanceKm, isImperial)}
                              </span>
                            </div>
                            <div className="flex flex-col gap-0.5 min-w-0 pl-2 border-l border-[#2C3038]">
                              <span className="font-label text-[10px] text-[#A1A6B0]">
                                Duration
                              </span>
                              <span className="font-mono text-sm sm:text-base font-bold text-white tabular-nums truncate">
                                {formatDurationHMS(item.durationSeconds)}
                              </span>
                            </div>
                            <div className="flex flex-col gap-0.5 min-w-0 pl-2 border-l border-[#2C3038]">
                              <span className="font-label text-[10px] text-[#A1A6B0]">
                                Calories
                              </span>
                              <span className="font-mono text-sm sm:text-base font-bold text-[#FC7059] tabular-nums truncate">
                                {item.caloriesBurned} kcal
                              </span>
                            </div>
                          </div>

                          {/* Detailed Strava Telemetry Footer + Graph Expand Toggle */}
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#232833] text-[11px] font-mono text-[#A1A6B0] tabular-nums">
                            <span className="truncate">
                              {formatPace(item.avgSpeedKmh, isImperial)}
                              {stepsCount > 0 ? ` · ${stepsCount.toLocaleString()} steps` : ''}
                              {(item.elevationGainM ?? 0) >= 1
                                ? ` · +${item.elevationGainM}m`
                                : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => setExpandedId(isExpanded ? null : item.id)}
                              aria-expanded={isExpanded}
                              className="inline-flex items-center gap-1 font-label text-[11px] font-semibold text-white hover:text-[#C2E846] shrink-0 whitespace-nowrap"
                            >
                              <span>{isExpanded ? 'Hide graph' : 'Details'}</span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                            </button>
                          </div>

                          {/* Expanded Interactive Strava Detail & Chart */}
                          {isExpanded && (
                            <div className="flex flex-col gap-2.5 pt-1">
                              <OutdoorTelemetryGraph
                                activityType={item.type}
                                samples={samples}
                                isImperial={isImperial}
                                avgSpeedKmh={item.avgSpeedKmh}
                                maxSpeedKmh={item.maxSpeedKmh}
                                elevationGainM={item.elevationGainM}
                                startedAtText={startStr}
                              />
                              <div className="grid grid-cols-3 gap-2 text-[11px] bg-[#121419] border border-[#262A34] rounded-xl p-2.5">
                                <div className="flex flex-col">
                                  <span className="text-[#A1A6B0] font-label">Avg Speed</span>
                                  <span className="text-white font-mono font-semibold tabular-nums">
                                    {formatSpeedWithUnit(item.avgSpeedKmh, isImperial)}
                                  </span>
                                </div>
                                <div className="flex flex-col pl-2 border-l border-[#262A34]">
                                  <span className="text-[#A1A6B0] font-label">Peak Speed</span>
                                  <span className="text-white font-mono font-semibold tabular-nums">
                                    {formatSpeedWithUnit(
                                      item.maxSpeedKmh ?? item.avgSpeedKmh,
                                      isImperial
                                    )}
                                  </span>
                                </div>
                                <div className="flex flex-col pl-2 border-l border-[#262A34]">
                                  <span className="text-[#A1A6B0] font-label">Est. Steps</span>
                                  <span className="text-white font-mono font-semibold tabular-nums">
                                    {stepsCount.toLocaleString()}
                                  </span>
                                </div>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </main>
      </div>

      {shareSession && (
        <ShareOutdoorModal
          session={shareSession}
          isImperial={isImperial}
          onClose={() => setShareSession(null)}
        />
      )}
    </div>
  );
}
