import { useMemo, useState } from 'react';
import { ArrowLeft, Plus, Share2 } from 'lucide-react';
import { OutdoorActivityIcon } from '../components/outdoor/OutdoorActivityIcon';
import { ShareOutdoorModal } from '../components/outdoor/ShareOutdoorModal';
import { OutdoorSummaryPage } from './OutdoorSummaryPage';
import { useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import type { OutdoorActivitySession, OutdoorActivityType } from '../types/calothrix';
import {
  ACTIVITY_PROFILES,
  formatDistanceWithUnit,
  formatDurationHMS,
  formatPace,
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

function formatCompletedTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function OutdoorHistoryPage() {
  const { navigateTo, outdoorSessions, deleteOutdoorSession, showToast, todayISO, userProfile } =
    useCalothrix();
  const isImperial = userProfile.units === 'imperial';

  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [selectedSession, setSelectedSession] = useState<OutdoorActivitySession | null>(null);
  const [shareSession, setShareSession] = useState<OutdoorActivitySession | null>(null);

  useAndroidBackHandler(true, () => {
    if (shareSession) {
      setShareSession(null);
      return true;
    }
    if (selectedSession) {
      setSelectedSession(null);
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

  if (selectedSession) {
    return (
      <>
        <OutdoorSummaryPage
          session={selectedSession}
          isImperial={isImperial}
          onClose={() => setSelectedSession(null)}
          onBackHome={() => {
            setSelectedSession(null);
            navigateTo('today');
          }}
          onShare={(session) => setShareSession(session)}
          onDelete={(session) => {
            deleteOutdoorSession(session.id);
            setSelectedSession(null);
            showToast('Activity deleted');
          }}
        />
        {shareSession && (
          <ShareOutdoorModal
            session={shareSession}
            isImperial={isImperial}
            onClose={() => setShareSession(null)}
          />
        )}
      </>
    );
  }

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-[#0E1116] text-white flex flex-col">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-[#0E1116]/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-3 flex items-center justify-between gap-2 border-b border-[#1D2129]">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => navigateTo('outdoor')}
              aria-label="Back to outdoor tracker"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#202328] text-white border border-[#2C3038] hover:bg-[#2A2D34] active:scale-95 transition-transform duration-100 shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <h1 className="font-headline text-xl sm:text-2xl leading-[28px] tracking-[-0.25px] font-bold text-white truncate">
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

        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] flex flex-col gap-5">
          {/* Activity Filter Tabs */}
          <section
            aria-label="Filter outdoor activities"
            className="grid grid-cols-5 gap-1 bg-[#191B1F] p-1 rounded-full border border-[#2C3038]"
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'walking', label: 'Walk' },
                { id: 'jogging', label: 'Jog' },
                { id: 'running', label: 'Run' },
                { id: 'cycling', label: 'Ride' },
              ] as const
            ).map(({ id, label }) => {
              const active = filter === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(id)}
                  className={`min-h-[38px] py-1.5 px-1.5 rounded-full font-label text-xs font-semibold transition-colors whitespace-nowrap ${
                    active ? 'bg-white text-[#121316]' : 'text-[#A1A6B0] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </section>

          {/* Totals Summary Card */}
          <section
            aria-label="Timeline totals"
            className="bg-[#191B1F] rounded-[20px] border border-[#2C3038] p-4 grid grid-cols-3 gap-2"
          >
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-label text-[11px] font-medium text-[#A1A6B0]">
                Total Distance
              </span>
              <span className="font-headline text-lg sm:text-xl font-bold text-[#C2E846] tabular-nums truncate">
                {formatDistanceWithUnit(totals.distanceKm, isImperial)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 min-w-0 pl-2.5 border-l border-[#2C3038]">
              <span className="font-label text-[11px] font-medium text-[#A1A6B0]">
                Total Time
              </span>
              <span className="font-mono text-base sm:text-lg font-bold text-white tabular-nums truncate">
                {formatDurationHMS(totals.durationSeconds)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5 min-w-0 pl-2.5 border-l border-[#2C3038]">
              <span className="font-label text-[11px] font-medium text-[#A1A6B0]">
                Calories Burned
              </span>
              <span className="font-mono text-base sm:text-lg font-bold text-[#FC7059] tabular-nums truncate">
                {totals.caloriesBurned} kcal
              </span>
            </div>
          </section>

          {/* Empty State or Chronological Timeline */}
          {groupedByDate.length === 0 ? (
            <section className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4 gap-3">
              <div className="w-14 h-14 rounded-full bg-[#191B1F] border border-[#2C3038] flex items-center justify-center">
                <OutdoorActivityIcon
                  type={filter === 'all' ? 'walking' : filter}
                  className="w-7 h-7 text-[#C2E846]"
                  strokeWidth={2.1}
                />
              </div>
              <div className="flex flex-col gap-1 max-w-xs">
                <h2 className="font-headline text-lg font-bold text-white">
                  {filter === 'all'
                    ? 'No outdoor activities yet'
                    : `No ${ACTIVITY_PROFILES[filter].label.toLowerCase()} sessions yet`}
                </h2>
                <p className="font-body text-sm text-[#A1A6B0]">
                  Your completed walks, jogs, runs, and rides will appear here in chronological
                  order so you can review and share them.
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
            <div className="flex flex-col gap-6">
              {groupedByDate.map((group) => (
                <section key={group.dateISO} aria-label={group.heading} className="flex flex-col gap-3">
                  {/* Date Header */}
                  <div className="flex items-baseline justify-between gap-2 px-1">
                    <h2 className="font-headline text-sm font-bold text-white">{group.heading}</h2>
                    <span className="font-mono text-[11px] text-[#A1A6B0] tabular-nums">
                      {group.items.length} {group.items.length === 1 ? 'activity' : 'activities'} ·{' '}
                      {formatDistanceWithUnit(group.totalDistKm, isImperial)} · {group.totalKcal}{' '}
                      kcal
                    </span>
                  </div>

                  {/* Vertical Timeline Spine + Entries */}
                  <div className="relative pl-6 flex flex-col gap-3">
                    <span
                      aria-hidden="true"
                      className="absolute left-[13px] top-4 bottom-4 w-px bg-[#2C3038]"
                    />

                    {group.items.map((item) => {
                      const profile = ACTIVITY_PROFILES[item.type];
                      const timeText = formatCompletedTime(item.completedAtISO);
                      const hasTrack = (item.routePoints?.length ?? 0) >= 2;
                      const miniTrackPts = hasTrack
                        ? projectRoutePointsToCanvas(item.routePoints!, 84, 56, 8)
                        : null;

                      return (
                        <article key={item.id} className="relative">
                          {/* Timeline Node */}
                          <span
                            aria-hidden="true"
                            style={{ backgroundColor: profile.accentColor }}
                            className="absolute -left-6 top-4 w-7 h-7 rounded-full flex items-center justify-center ring-4 ring-[#0E1116] text-[#121316]"
                          >
                            <OutdoorActivityIcon type={item.type} className="w-4 h-4" strokeWidth={2.3} />
                          </span>

                          {/* Activity Card (tap to view full summary) */}
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => setSelectedSession(item)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedSession(item);
                              }
                            }}
                            className="bg-[#191B1F] hover:bg-[#1E222A] transition-colors cursor-pointer rounded-[20px] border border-[#2C3038] p-4 flex flex-col gap-3"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex flex-col gap-0.5 min-w-0">
                                <div className="flex items-center gap-2 text-xs text-[#A1A6B0]">
                                  <span className="font-title text-base font-bold text-white">
                                    {profile.label}
                                  </span>
                                  {timeText && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-label text-xs text-[#A1A6B0]">
                                        {timeText}
                                      </span>
                                    </>
                                  )}
                                </div>
                                <span
                                  className="font-headline text-2xl font-bold tabular-nums"
                                  style={{ color: profile.accentColor }}
                                >
                                  {formatDistanceWithUnit(item.distanceKm, isImperial)}
                                </span>
                              </div>

                              {/* Right: Route Preview Thumb + Share CTA */}
                              <div className="flex items-center gap-2 shrink-0">
                                {miniTrackPts && (
                                  <div className="w-[72px] h-12 rounded-xl bg-[#121316] border border-[#2C3038] overflow-hidden shrink-0">
                                    <svg
                                      viewBox="0 0 84 56"
                                      className="w-full h-full"
                                      aria-hidden="true"
                                    >
                                      <path
                                        d={miniTrackPts
                                          .map(
                                            (pt, idx) =>
                                              `${idx === 0 ? 'M' : 'L'} ${pt[0]} ${pt[1]}`
                                          )
                                          .join(' ')}
                                        fill="none"
                                        stroke={profile.accentColor}
                                        strokeWidth="2.5"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                      />
                                    </svg>
                                  </div>
                                )}

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setShareSession(item);
                                  }}
                                  aria-label={`Share ${profile.label} from ${group.heading}`}
                                  className="min-h-10 px-3 rounded-full bg-[#202328] border border-[#2C3038] text-white font-label text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#2A2D34] active:scale-95 transition-all whitespace-nowrap"
                                >
                                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Share</span>
                                </button>
                              </div>
                            </div>

                            {/* Telemetry Grid */}
                            <div className="grid grid-cols-3 gap-2 pt-2.5 border-t border-[#2C3038]">
                              <div className="flex flex-col gap-0.5 min-w-0">
                                <span className="font-label text-[10px] text-[#A1A6B0]">
                                  Duration
                                </span>
                                <span className="font-mono text-xs font-semibold text-white tabular-nums truncate">
                                  {formatDurationHMS(item.durationSeconds)}
                                </span>
                              </div>
                              <div className="flex flex-col gap-0.5 min-w-0 pl-2 border-l border-[#2C3038]">
                                <span className="font-label text-[10px] text-[#A1A6B0]">
                                  {item.type === 'walking' || item.type === 'cycling'
                                    ? 'Avg Speed'
                                    : 'Avg Pace'}
                                </span>
                                <span className="font-mono text-xs font-semibold text-white tabular-nums truncate">
                                  {item.type === 'walking' || item.type === 'cycling'
                                    ? formatSpeedWithUnit(item.avgSpeedKmh, isImperial)
                                    : formatPace(item.avgSpeedKmh, isImperial)}
                                </span>
                              </div>
                              <div className="flex flex-col gap-0.5 min-w-0 pl-2 border-l border-[#2C3038]">
                                <span className="font-label text-[10px] text-[#A1A6B0]">
                                  Est. Calories
                                </span>
                                <span className="font-mono text-xs font-semibold text-[#FC7059] tabular-nums truncate">
                                  {item.caloriesBurned} kcal
                                </span>
                              </div>
                            </div>

                            {((item.type !== 'walking' && item.type !== 'cycling' && item.avgSpeedKmh > 0) ||
                              (item.elevationGainM ?? 0) >= 1) && (
                              <div className="flex items-center gap-2 text-[11px] font-mono text-[#A1A6B0] tabular-nums">
                                {item.type !== 'walking' &&
                                  item.type !== 'cycling' &&
                                  item.avgSpeedKmh > 0 && (
                                    <span>Avg {formatSpeedWithUnit(item.avgSpeedKmh, isImperial)}</span>
                                  )}
                                {(item.elevationGainM ?? 0) >= 1 && (
                                  <>
                                    {item.type !== 'walking' &&
                                      item.type !== 'cycling' &&
                                      item.avgSpeedKmh > 0 && <span aria-hidden="true">·</span>}
                                    <span>+{Math.round(item.elevationGainM ?? 0)} m elev</span>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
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
