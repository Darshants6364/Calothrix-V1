import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ChevronDown, Footprints, Navigation } from 'lucide-react';
import { useCalothrix } from '../../context/CalothrixContext';
import {
  estimateStepsForSession,
  formatDistanceWithUnit,
  parseHeightCm,
} from '../../utils/outdoorMetrics';
import { kmToMiles } from '../../utils/units';

interface OutdoorGoalsViewProps {
  onBack: () => void;
}

const STEP_PRESETS = [5000, 7500, 10000, 12000, 15000] as const;

export function OutdoorGoalsView({ onBack }: OutdoorGoalsViewProps) {
  const { goals, updateGoals, outdoorSessions, todayISO, days, userProfile, navigateTo, showToast } =
    useCalothrix();

  const isImperial = userProfile.units === 'imperial';
  const distanceUnit = isImperial ? 'mi' : 'km';
  const heightCm = parseHeightCm(userProfile.height);

  const savedSteps = goals.dailyStepsGoal ?? 8000;
  const savedDistanceKm = goals.dailyDistanceGoalKm ?? 5;
  const savedWeeklyDays = goals.weeklyOutdoorDays ?? 4;

  const formatDistInput = (km: number) =>
    (isImperial ? kmToMiles(km) : km).toFixed(1);

  const [isEditing, setIsEditing] = useState(false);
  const [stepsInput, setStepsInput] = useState(String(savedSteps));
  const [distanceInput, setDistanceInput] = useState(() => formatDistInput(savedDistanceKm));
  const [weeklyDaysInput, setWeeklyDaysInput] = useState(
    `${savedWeeklyDays} ${savedWeeklyDays === 1 ? 'day' : 'days'} / week`
  );

  useEffect(() => {
    if (!isEditing) {
      setStepsInput(String(savedSteps));
      setDistanceInput(formatDistInput(savedDistanceKm));
      setWeeklyDaysInput(`${savedWeeklyDays} ${savedWeeklyDays === 1 ? 'day' : 'days'} / week`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing, savedSteps, savedDistanceKm, savedWeeklyDays, isImperial]);

  const progress = useMemo(() => {
    const todaySessions = outdoorSessions.filter((s) => s.dateISO === todayISO);
    const todaySteps = todaySessions.reduce(
      (sum, s) => sum + estimateStepsForSession(s, heightCm),
      0
    );
    const todayDistanceKm = todaySessions.reduce((sum, s) => sum + s.distanceKm, 0);

    const weekDates = new Set(days.map((d) => d.dateISO));
    const activeDaySet = new Set<string>();
    for (const s of outdoorSessions) {
      if (weekDates.has(s.dateISO)) activeDaySet.add(s.dateISO);
    }

    return {
      todaySteps,
      todayDistanceKm,
      weeklyActiveDays: activeDaySet.size,
    };
  }, [outdoorSessions, todayISO, days, heightCm]);

  const stepPct = Math.min(100, savedSteps > 0 ? Math.round((progress.todaySteps / savedSteps) * 100) : 0);
  const strideM = ((heightCm && heightCm >= 120 && heightCm <= 230 ? heightCm : 172) / 100) * 0.415;
  const approxDistForStepsKm = (steps: number) => Math.max(0.5, (steps * strideM) / 1000);

  const handleToggleEdit = () => {
    if (!isEditing) {
      setIsEditing(true);
      return;
    }

    const parsedSteps = Number(stepsInput.replace(/,/g, ''));
    const nextSteps = Math.round(
      Math.min(50000, Math.max(1000, Number.isFinite(parsedSteps) ? parsedSteps : savedSteps))
    );

    const parsedDist = Number(distanceInput);
    const nextDistKmRaw = Number.isFinite(parsedDist)
      ? isImperial
        ? parsedDist / 0.621371
        : parsedDist
      : savedDistanceKm;
    const nextDistanceKm = Number(Math.min(100, Math.max(0.5, nextDistKmRaw)).toFixed(1));

    const matchDays = weeklyDaysInput.match(/\d+/);
    const nextWeeklyDays = matchDays
      ? Math.min(7, Math.max(1, Number(matchDays[0])))
      : savedWeeklyDays;

    updateGoals({
      dailyStepsGoal: nextSteps,
      dailyDistanceGoalKm: nextDistanceKm,
      weeklyOutdoorDays: nextWeeklyDays,
    });

    setIsEditing(false);
    showToast('Outdoor goals saved');
  };

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface-page text-on-surface flex flex-col">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative">
        {/* Top Header matching WeeklyWorkoutGoalView */}
        <header className="sticky top-0 z-20 bg-surface-page/95 backdrop-blur-md border-b border-outline-variant px-4 sm:px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2.5 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Profile"
            className="justify-self-start w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <h1 className="justify-self-center font-title text-base sm:text-lg font-semibold text-on-surface truncate max-w-full text-center">
            Outdoor goals
          </h1>

          <button
            type="button"
            onClick={handleToggleEdit}
            className={`justify-self-end px-4 min-h-[44px] rounded-full font-label text-sm font-semibold active:scale-95 transition-all duration-100 shrink-0 ${
              isEditing
                ? 'bg-primary text-on-primary hover:bg-secondary'
                : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
            }`}
          >
            {isEditing ? 'Save' : 'Edit'}
          </button>
        </header>

        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
          {/* Summary Hero */}
          <section
            aria-label="Daily steps summary"
            className="flex flex-col items-center gap-1.5 py-1 text-center"
          >
            <p className="font-label text-xs font-semibold tracking-[0.2px] text-on-surface-variant">
              Daily step goal
            </p>
            <h2 className="font-display text-[32px] leading-[36px] tracking-[-0.5px] font-bold text-on-surface tabular-nums">
              {savedSteps.toLocaleString()} steps
            </h2>
            <span className="mt-0.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-surface border border-outline-variant font-title text-[14px] font-semibold text-brand-green tabular-nums">
              <Footprints className="w-4 h-4" aria-hidden="true" />
              <span>
                {progress.todaySteps.toLocaleString()} of {savedSteps.toLocaleString()} today
              </span>
            </span>
            <div className="w-full max-w-xs h-2 rounded-full bg-surface-container overflow-hidden mt-1.5">
              <div
                className="h-full rounded-full bg-brand-green transition-all duration-300"
                style={{ width: `${stepPct}%` }}
              />
            </div>
          </section>

          {/* Daily & Weekly Targets Card */}
          <section aria-label="Outdoor target settings" className="flex flex-col gap-1.5">
            <h3 className="font-title text-lg font-semibold text-on-surface">Personal targets</h3>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <div className="px-4 py-3.5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3 sm:gap-4">
                  <div className="min-w-0">
                    <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant block">
                      Daily steps
                    </span>
                    <span className="font-label text-[11px] text-on-surface-variant tabular-nums">
                      ≈ {formatDistanceWithUnit(approxDistForStepsKm(isEditing ? Number(stepsInput) || savedSteps : savedSteps), isImperial)} walking
                    </span>
                  </div>
                  {isEditing ? (
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1000}
                      max={50000}
                      step={500}
                      value={stepsInput}
                      onChange={(e) => setStepsInput(e.target.value)}
                      aria-label="Daily steps goal"
                      className="w-28 min-h-[44px] shrink-0 text-right font-mono text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary tabular-nums"
                    />
                  ) : (
                    <span className="font-mono text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                      {savedSteps.toLocaleString()}
                    </span>
                  )}
                </div>

                {isEditing && (
                  <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Step goal presets">
                    {STEP_PRESETS.map((preset) => {
                      const active = Number(stepsInput) === preset;
                      return (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setStepsInput(String(preset));
                            setDistanceInput(formatDistInput(approxDistForStepsKm(preset)));
                          }}
                          className={`min-h-[44px] rounded-xl font-mono text-xs font-semibold tabular-nums transition-colors ${
                            active
                              ? 'bg-primary text-on-primary'
                              : 'bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container'
                          }`}
                        >
                          {preset % 1000 === 0 ? `${preset / 1000}k` : `${(preset / 1000).toFixed(1)}k`}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Daily distance ({distanceUnit})
                </span>
                {isEditing ? (
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min={0.5}
                    max={100}
                    value={distanceInput}
                    onChange={(e) => setDistanceInput(e.target.value)}
                    aria-label={`Daily distance goal in ${distanceUnit}`}
                    className="w-24 min-h-[44px] shrink-0 text-right font-mono text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary tabular-nums"
                  />
                ) : (
                  <span className="font-mono text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                    {formatDistanceWithUnit(savedDistanceKm, isImperial)}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Active outdoor days
                </span>
                {isEditing ? (
                  <div className="relative min-w-0 max-w-[55%] shrink-0">
                    <select
                      value={weeklyDaysInput}
                      onChange={(e) => setWeeklyDaysInput(e.target.value)}
                      aria-label="Active outdoor days per week"
                      className="w-full min-h-[44px] appearance-none truncate font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:border-primary cursor-pointer"
                    >
                      {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                        <option key={n} value={`${n} ${n === 1 ? 'day' : 'days'} / week`}>
                          {n} {n === 1 ? 'day' : 'days'} / week
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                    {savedWeeklyDays} {savedWeeklyDays === 1 ? 'day' : 'days'} / week
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Progress Snapshot */}
          <section aria-label="Outdoor progress snapshot" className="flex flex-col gap-1.5">
            <h3 className="font-title text-lg font-semibold text-on-surface">Progress</h3>

            <div className="rounded-[20px] bg-surface border border-outline-variant p-4 flex flex-col gap-3">
              <div className="grid grid-cols-3 divide-x divide-outline-variant">
                <div className="pr-2 min-w-0">
                  <div className="font-label text-[11px] font-medium text-on-surface-variant">
                    Today steps
                  </div>
                  <div className="font-mono text-base font-semibold text-on-surface tabular-nums mt-0.5 truncate">
                    {progress.todaySteps.toLocaleString()}
                  </div>
                </div>
                <div className="px-2.5 min-w-0">
                  <div className="font-label text-[11px] font-medium text-on-surface-variant">
                    Today dist
                  </div>
                  <div className="font-mono text-base font-semibold text-on-surface tabular-nums mt-0.5 truncate">
                    {formatDistanceWithUnit(progress.todayDistanceKm, isImperial)}
                  </div>
                </div>
                <div className="pl-2.5 min-w-0">
                  <div className="font-label text-[11px] font-medium text-on-surface-variant">
                    This week
                  </div>
                  <div className="font-mono text-base font-semibold text-brand-green tabular-nums mt-0.5 truncate">
                    {progress.weeklyActiveDays}/{savedWeeklyDays} d
                  </div>
                </div>
              </div>
              <p className="font-label text-xs text-on-surface-variant pt-2 border-t border-outline-variant">
                Steps are estimated from your tracked walking, jogging, and running sessions.
              </p>
            </div>
          </section>

          <button
            type="button"
            onClick={() => navigateTo('outdoor', { returnTo: 'profile' })}
            className="mt-1 h-12 w-full rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all"
          >
            <Navigation className="w-4 h-4" aria-hidden="true" />
            <span>Track outdoor activity</span>
          </button>
        </main>
      </div>
    </div>
  );
}
