import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import { useCalothrix } from '../../context/CalothrixContext';
import type { CalothrixGoals } from '../../types/calothrix';

interface DailyHydrationViewProps {
  onBack: () => void;
}

type HydrationUnit = NonNullable<CalothrixGoals['hydrationUnit']>;

export function DailyHydrationView({ onBack }: DailyHydrationViewProps) {
  const { goals, updateGoals, showToast } = useCalothrix();

  const [isEditing, setIsEditing] = useState(false);

  const cupSizeMl = goals.cupSizeMl ?? 250;
  const hydrationUnit: HydrationUnit = goals.hydrationUnit ?? 'Milliliters (ml)';
  const workoutDayBoostMl = goals.workoutDayBoostMl ?? 500;

  const formatBoost = (ml: number) => (ml <= 0 ? 'Off' : `+${ml} ml`);

  const [dailyGoalInput, setDailyGoalInput] = useState(`${goals.waterGoalMl.toLocaleString()} ml`);
  const [cupSizeInput, setCupSizeInput] = useState(`${cupSizeMl} ml`);
  const [unitInput, setUnitInput] = useState<HydrationUnit>(hydrationUnit);
  const [boostInput, setBoostInput] = useState(formatBoost(workoutDayBoostMl));

  useEffect(() => {
    if (!isEditing) {
      setDailyGoalInput(`${goals.waterGoalMl.toLocaleString()} ml`);
      setCupSizeInput(`${goals.cupSizeMl ?? 250} ml`);
      setUnitInput(goals.hydrationUnit ?? 'Milliliters (ml)');
      setBoostInput(formatBoost(goals.workoutDayBoostMl ?? 500));
    }
  }, [isEditing, goals]);

  const parseNum = (val: string, fallback: number, min: number, max: number) => {
    const match = val.replace(/,/g, '').match(/\d+/);
    if (!match) return fallback;
    const num = Number(match[0]);
    if (!Number.isFinite(num)) return fallback;
    return Math.min(max, Math.max(min, num));
  };

  const handleToggleEdit = () => {
    if (!isEditing) {
      setIsEditing(true);
      return;
    }

    const nextWaterGoal = parseNum(dailyGoalInput, goals.waterGoalMl, 500, 8000);
    const nextCupSize = parseNum(cupSizeInput, cupSizeMl, 100, 1000);
    const nextBoost = boostInput === 'Off' ? 0 : parseNum(boostInput, 500, 0, 2000);

    updateGoals({
      waterGoalMl: nextWaterGoal,
      cupSizeMl: nextCupSize,
      hydrationUnit: unitInput,
      workoutDayBoostMl: nextBoost,
    });

    setIsEditing(false);
    showToast('Daily hydration goal saved');
  };

  const glassesCount = Math.max(1, Math.round(goals.waterGoalMl / cupSizeMl));

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface-page text-on-surface flex flex-col">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 backdrop-blur-md border-b border-outline-variant px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Profile"
            className="justify-self-start w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <h1 className="justify-self-center font-title text-lg font-semibold text-on-surface truncate">
            Daily hydration
          </h1>

          <button
            type="button"
            onClick={handleToggleEdit}
            className={`justify-self-end px-4 h-10 rounded-full font-label text-sm font-semibold active:scale-95 transition-all duration-100 shrink-0 ${
              isEditing
                ? 'bg-primary text-on-primary hover:bg-secondary'
                : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
            }`}
          >
            {isEditing ? 'Save' : 'Edit'}
          </button>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
          {/* Summary Header */}
          <section
            aria-label="Hydration goal summary"
            className="flex flex-col items-center gap-1 py-1 text-center"
          >
            <p className="font-label text-xs font-semibold tracking-[0.2px] text-on-surface-variant">
              Daily target
            </p>
            <h2 className="font-display text-[32px] leading-[36px] tracking-[-0.5px] font-bold text-on-surface tabular-nums">
              {`${goals.waterGoalMl.toLocaleString()} ml`}
            </h2>
            <span className="mt-1 inline-flex items-center px-3.5 py-1.5 rounded-lg bg-surface border border-outline-variant font-title text-[15px] font-semibold text-brand-blue tabular-nums">
              {`${glassesCount} glasses / day`}
            </span>
          </section>

          {/* Hydration Targets Section */}
          <section aria-label="Hydration targets" className="flex flex-col gap-1.5">
            <h3 className="font-title text-lg font-semibold text-on-surface">Water target</h3>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="font-title text-[15px] font-semibold text-on-surface-variant shrink-0">
                  Daily goal
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    inputMode="numeric"
                    value={dailyGoalInput}
                    onChange={(e) => setDailyGoalInput(e.target.value)}
                    aria-label="Daily goal"
                    className="w-28 min-h-[38px] text-right font-title text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary"
                  />
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums">
                    {`${goals.waterGoalMl.toLocaleString()} ml`}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="font-title text-[15px] font-semibold text-on-surface-variant shrink-0">
                  Default cup size
                </span>
                {isEditing ? (
                  <div className="relative min-w-0 max-w-[58%]">
                    <select
                      value={cupSizeInput}
                      onChange={(e) => setCupSizeInput(e.target.value)}
                      aria-label="Default cup size"
                      className="w-full min-h-[38px] appearance-none truncate font-title text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:border-primary cursor-pointer"
                    >
                      <option value="200 ml">200 ml</option>
                      <option value="250 ml">250 ml</option>
                      <option value="350 ml">350 ml</option>
                      <option value="500 ml">500 ml</option>
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums">
                    {`${cupSizeMl} ml`}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="font-title text-[15px] font-semibold text-on-surface-variant shrink-0">
                  Preferred unit
                </span>
                {isEditing ? (
                  <div className="relative min-w-0 max-w-[58%]">
                    <select
                      value={unitInput}
                      onChange={(e) => setUnitInput(e.target.value as HydrationUnit)}
                      aria-label="Preferred unit"
                      className="w-full min-h-[38px] appearance-none truncate font-title text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:border-primary cursor-pointer"
                    >
                      <option value="Milliliters (ml)">Milliliters (ml)</option>
                      <option value="Fluid ounces (oz)">Fluid ounces (oz)</option>
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right">
                    {hydrationUnit}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="font-title text-[15px] font-semibold text-on-surface-variant shrink-0">
                  Workout day boost
                </span>
                {isEditing ? (
                  <div className="relative min-w-0 max-w-[58%]">
                    <select
                      value={boostInput}
                      onChange={(e) => setBoostInput(e.target.value)}
                      aria-label="Workout day boost"
                      className="w-full min-h-[38px] appearance-none truncate font-title text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:border-primary cursor-pointer"
                    >
                      <option value="Off">Off</option>
                      <option value="+250 ml">+250 ml</option>
                      <option value="+500 ml">+500 ml</option>
                      <option value="+750 ml">+750 ml</option>
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums">
                    {formatBoost(workoutDayBoostMl)}
                  </span>
                )}
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
