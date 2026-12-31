import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, ChevronDown, Footprints } from 'lucide-react';
import type { CoachClient } from '../../types/coach';

const STEP_PRESETS = [5000, 7500, 10000, 12000, 15000] as const;

interface CoachEditOutdoorGoalsViewProps {
  client: CoachClient;
  onBack: () => void;
  onSave: (updates: {
    dailyStepsGoal: number;
    dailyDistanceGoalKm: number;
    weeklyOutdoorDays: number;
    coachNote: string;
  }) => void;
}

export function CoachEditOutdoorGoalsView({
  client,
  onBack,
  onSave,
}: CoachEditOutdoorGoalsViewProps) {
  const initialSteps =
    typeof client.dailyStepsGoal === 'number' && client.dailyStepsGoal >= 1000
      ? client.dailyStepsGoal
      : 8000;
  const initialDistKm =
    typeof client.dailyDistanceGoalKm === 'number' && client.dailyDistanceGoalKm >= 0.5
      ? client.dailyDistanceGoalKm
      : 5;
  const initialWeeklyDays =
    typeof client.weeklyOutdoorDays === 'number' && client.weeklyOutdoorDays >= 1
      ? Math.min(7, Math.max(1, client.weeklyOutdoorDays))
      : 4;

  const [stepsInput, setStepsInput] = useState(String(initialSteps));
  const [distanceInput, setDistanceInput] = useState(initialDistKm.toFixed(1));
  const [weeklyDays, setWeeklyDays] = useState<number>(initialWeeklyDays);
  const [coachNote, setCoachNote] = useState(client.coachNote || '');

  const parsedSteps = useMemo(() => {
    const raw = Number(stepsInput.replace(/,/g, ''));
    if (!Number.isFinite(raw) || raw <= 0) return initialSteps;
    return Math.round(Math.min(50000, Math.max(1000, raw)));
  }, [stepsInput, initialSteps]);

  const approxDistKm = (steps: number) => Number(Math.max(0.5, (steps * 0.72) / 1000).toFixed(1));

  const handleSave = () => {
    const parsedDist = Number(distanceInput);
    const nextDistanceKm = Number(
      Math.min(
        100,
        Math.max(0.5, Number.isFinite(parsedDist) && parsedDist > 0 ? parsedDist : initialDistKm)
      ).toFixed(1)
    );
    const nextWeeklyDays = Math.min(7, Math.max(1, Math.round(weeklyDays)));

    onSave({
      dailyStepsGoal: parsedSteps,
      dailyDistanceGoalKm: nextDistanceKm,
      weeklyOutdoorDays: nextWeeklyDays,
      coachNote: coachNote.trim(),
    });
  };

  return (
    <div className="min-h-[100dvh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col overflow-x-clip">
      <div className="w-full max-w-md lg:max-w-4xl mx-auto flex-1 flex flex-col">
        {/* Contextual Header matching CoachEditNutritionPlanView */}
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-outline-variant/70">
          <div className="justify-self-start min-w-11">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to client"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="justify-self-center flex flex-col items-center text-center min-w-0 max-w-full">
            <h1 className="font-title text-[16px] sm:text-[17px] font-semibold text-on-surface truncate max-w-full">
              Edit Outdoor Goals
            </h1>
            <span className="font-label text-xs text-on-surface-variant truncate max-w-full">
              {client.name}
            </span>
          </div>

          <div className="justify-self-end min-w-11" aria-hidden="true" />
        </header>

        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-6 flex flex-col gap-4">
          {/* Hero Target Preview */}
          <section
            aria-label="Daily step goal summary"
            className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col items-center text-center gap-1.5"
          >
            <span className="w-10 h-10 rounded-full bg-brand-green/15 text-brand-green flex items-center justify-center">
              <Footprints className="w-5 h-5" aria-hidden="true" />
            </span>
            <p className="font-label text-xs font-semibold text-on-surface-variant">
              Daily step target
            </p>
            <h2 className="font-display text-[32px] leading-[36px] tracking-[-0.5px] font-bold text-on-surface tabular-nums">
              {parsedSteps.toLocaleString()} steps
            </h2>
            <p className="font-label text-xs text-on-surface-variant tabular-nums">
              {(Number.isFinite(Number(distanceInput)) && Number(distanceInput) > 0
                ? Math.min(100, Math.max(0.5, Number(distanceInput)))
                : approxDistKm(parsedSteps)
              ).toFixed(1)}{' '}
              km target · {weeklyDays} {weeklyDays === 1 ? 'day' : 'days'} / week
            </p>
          </section>

          {/* Editable Targets Card */}
          <section
            aria-label="Outdoor target fields"
            className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] divide-y divide-outline-variant/70 overflow-hidden"
          >
            <div className="p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <label
                    htmlFor="coach-outdoor-steps"
                    className="font-title text-[15px] font-semibold text-on-surface block"
                  >
                    Daily steps
                  </label>
                  <span className="font-label text-xs text-on-surface-variant tabular-nums">
                    Syncs directly to {client.name.split(' ')[0]}&apos;s app
                  </span>
                </div>
                <input
                  id="coach-outdoor-steps"
                  type="number"
                  inputMode="numeric"
                  min={1000}
                  max={50000}
                  step={500}
                  value={stepsInput}
                  onChange={(e) => setStepsInput(e.target.value)}
                  className="w-28 min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant text-right font-mono text-base sm:text-[15px] font-semibold text-on-surface tabular-nums outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Step goal presets">
                {STEP_PRESETS.map((preset) => {
                  const active = parsedSteps === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setStepsInput(String(preset));
                        setDistanceInput(approxDistKm(preset).toFixed(1));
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
            </div>

            <div className="p-4 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <label
                  htmlFor="coach-outdoor-distance"
                  className="font-title text-[15px] font-semibold text-on-surface block"
                >
                  Daily distance (km)
                </label>
                <span className="font-label text-xs text-on-surface-variant">
                  Walking, jogging, running, or cycling
                </span>
              </div>
              <input
                id="coach-outdoor-distance"
                type="number"
                inputMode="decimal"
                step="0.5"
                min={0.5}
                max={100}
                value={distanceInput}
                onChange={(e) => setDistanceInput(e.target.value)}
                className="w-24 min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant text-right font-mono text-base sm:text-[15px] font-semibold text-on-surface tabular-nums outline-none focus:border-primary"
              />
            </div>

            <div className="p-4 flex items-center justify-between gap-3">
              <label
                htmlFor="coach-outdoor-days"
                className="font-title text-[15px] font-semibold text-on-surface min-w-0"
              >
                Active outdoor days
              </label>
              <div className="relative shrink-0">
                <select
                  id="coach-outdoor-days"
                  value={weeklyDays}
                  onChange={(e) => setWeeklyDays(Number(e.target.value) || 4)}
                  className="min-h-11 appearance-none pl-3.5 pr-9 rounded-xl bg-surface-container-low border border-outline-variant font-title text-base sm:text-[15px] font-semibold text-on-surface outline-none focus:border-primary cursor-pointer"
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'day' : 'days'} / week
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
              </div>
            </div>
          </section>

          {/* Optional Guidance Message sent to Client */}
          <section aria-label="Coach note" className="flex flex-col gap-1.5">
            <label
              htmlFor="coach-outdoor-note"
              className="font-title text-[15px] font-semibold text-on-surface"
            >
              Message to {client.name.split(' ')[0]}
            </label>
            <textarea
              id="coach-outdoor-note"
              rows={2}
              value={coachNote}
              onChange={(e) => setCoachNote(e.target.value)}
              placeholder="e.g. Aim for a 20 min brisk walk after dinner to hit your steps."
              className="w-full px-3.5 py-2.5 rounded-2xl bg-surface border border-outline-variant/80 text-on-surface font-body text-base sm:text-sm focus:border-primary focus:ring-1 focus:ring-primary outline-none resize-none"
            />
            <p className="font-label text-xs text-on-surface-variant">
              Saving updates their app goals immediately and notifies them in Messages.
            </p>
          </section>
        </main>

        {/* Sticky Save Bar */}
        <div className="sticky bottom-0 z-20 bg-surface/95 backdrop-blur-md border-t border-outline-variant/80 px-4 sm:px-5 lg:px-8 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="px-5 min-h-12 rounded-full bg-surface-container-low border border-outline-variant font-label text-sm font-semibold text-on-surface flex items-center justify-center hover:bg-surface-container transition-colors shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="flex-1 min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.99] transition-all flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>Save &amp; Sync Goals</span>
          </button>
        </div>
      </div>
    </div>
  );
}
