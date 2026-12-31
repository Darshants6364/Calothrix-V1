import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import { useCalothrix } from '../../context/CalothrixContext';
import type { CalothrixGoals } from '../../types/calothrix';
import { flOzToMl, formatVolume, mlToFlOz } from '../../utils/units';

interface DailyHydrationViewProps {
  onBack: () => void;
}

type HydrationUnit = NonNullable<CalothrixGoals['hydrationUnit']>;

export function DailyHydrationView({ onBack }: DailyHydrationViewProps) {
  const { goals, updateGoals, showToast } = useCalothrix();

  const [isEditing, setIsEditing] = useState(false);

  const cupSizeMl = goals.cupSizeMl ?? 250;
  const hydrationUnit: HydrationUnit = goals.hydrationUnit ?? 'Milliliters (ml)';
  const savedIsOz = hydrationUnit === 'Fluid ounces (oz)';
  const workoutDayBoostMl = goals.workoutDayBoostMl ?? 500;

  const formatBoost = (ml: number, useOz: boolean) =>
    ml <= 0 ? 'Off' : `+${formatVolume(ml, useOz)}`;

  const [dailyGoalInput, setDailyGoalInput] = useState(formatVolume(goals.waterGoalMl, savedIsOz));
  const [cupSizeInput, setCupSizeInput] = useState(String(cupSizeMl));
  const [unitInput, setUnitInput] = useState<HydrationUnit>(hydrationUnit);
  const [boostInput, setBoostInput] = useState(String(workoutDayBoostMl));

  const editingIsOz = unitInput === 'Fluid ounces (oz)';

  useEffect(() => {
    if (!isEditing) {
      setDailyGoalInput(formatVolume(goals.waterGoalMl, savedIsOz));
      setCupSizeInput(String(goals.cupSizeMl ?? 250));
      setUnitInput(goals.hydrationUnit ?? 'Milliliters (ml)');
      setBoostInput(String(goals.workoutDayBoostMl ?? 500));
    }
  }, [isEditing, goals, savedIsOz]);

  const handleUnitChange = (nextUnit: HydrationUnit) => {
    const prevIsOz = editingIsOz;
    const nextIsOz = nextUnit === 'Fluid ounces (oz)';
    setUnitInput(nextUnit);
    if (prevIsOz === nextIsOz) return;
    const numMatch = dailyGoalInput.replace(/,/g, '').match(/\d+(?:\.\d+)?/);
    if (numMatch) {
      const currentMl = prevIsOz ? flOzToMl(Number(numMatch[0])) : Number(numMatch[0]);
      setDailyGoalInput(formatVolume(currentMl, nextIsOz));
    }
  };

  const handleToggleEdit = () => {
    if (!isEditing) {
      setIsEditing(true);
      return;
    }

    const match = dailyGoalInput.replace(/,/g, '').match(/\d+(?:\.\d+)?/);
    const rawNum = match ? Number(match[0]) : NaN;
    const nextWaterGoal = Number.isFinite(rawNum)
      ? editingIsOz
        ? flOzToMl(rawNum)
        : rawNum
      : NaN;

    if (!Number.isFinite(nextWaterGoal) || nextWaterGoal < 500 || nextWaterGoal > 8000) {
      showToast(
        editingIsOz
          ? 'Enter a daily goal between 17 and 270 oz'
          : 'Enter a daily goal between 500 and 8,000 ml'
      );
      return;
    }

    const nextCupSize = Number(cupSizeInput) || 250;
    const nextBoost = Math.max(0, Number(boostInput) || 0);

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
            Daily hydration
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
              {formatVolume(goals.waterGoalMl, savedIsOz)}
            </h2>
            <span className="mt-1 inline-flex items-center px-3.5 py-1.5 rounded-lg bg-surface border border-outline-variant font-title text-[15px] font-semibold text-brand-blue tabular-nums">
              {`${glassesCount} glasses / day`}
            </span>
          </section>

          {/* Hydration Targets Section */}
          <section aria-label="Hydration targets" className="flex flex-col gap-1.5">
            <h3 className="font-title text-lg font-semibold text-on-surface">Water target</h3>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Daily goal
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    inputMode={editingIsOz ? 'decimal' : 'numeric'}
                    value={dailyGoalInput}
                    onChange={(e) => setDailyGoalInput(e.target.value)}
                    aria-label="Daily goal"
                    className="w-24 min-[380px]:w-28 min-h-[44px] shrink-0 text-right font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary"
                  />
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                    {formatVolume(goals.waterGoalMl, savedIsOz)}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Default cup size
                </span>
                {isEditing ? (
                  <div className="relative min-w-0 max-w-[55%] shrink-0">
                    <select
                      value={cupSizeInput}
                      onChange={(e) => setCupSizeInput(e.target.value)}
                      aria-label="Default cup size"
                      className="w-full min-h-[44px] appearance-none truncate font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:border-primary cursor-pointer"
                    >
                      <option value="200">{editingIsOz ? `${mlToFlOz(200)} oz` : '200 ml'}</option>
                      <option value="250">{editingIsOz ? `${mlToFlOz(250)} oz` : '250 ml'}</option>
                      <option value="350">{editingIsOz ? `${mlToFlOz(350)} oz` : '350 ml'}</option>
                      <option value="500">{editingIsOz ? `${mlToFlOz(500)} oz` : '500 ml'}</option>
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                    {formatVolume(cupSizeMl, savedIsOz)}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Preferred unit
                </span>
                {isEditing ? (
                  <div className="relative min-w-0 max-w-[55%] shrink-0">
                    <select
                      value={unitInput}
                      onChange={(e) => handleUnitChange(e.target.value as HydrationUnit)}
                      aria-label="Preferred unit"
                      className="w-full min-h-[44px] appearance-none truncate font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:border-primary cursor-pointer"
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
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right truncate">
                    {hydrationUnit}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Workout day boost
                </span>
                {isEditing ? (
                  <div className="relative min-w-0 max-w-[55%] shrink-0">
                    <select
                      value={boostInput}
                      onChange={(e) => setBoostInput(e.target.value)}
                      aria-label="Workout day boost"
                      className="w-full min-h-[44px] appearance-none truncate font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:border-primary cursor-pointer"
                    >
                      <option value="0">Off</option>
                      <option value="250">{editingIsOz ? `+${mlToFlOz(250)} oz` : '+250 ml'}</option>
                      <option value="500">{editingIsOz ? `+${mlToFlOz(500)} oz` : '+500 ml'}</option>
                      <option value="750">{editingIsOz ? `+${mlToFlOz(750)} oz` : '+750 ml'}</option>
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                    {formatBoost(workoutDayBoostMl, savedIsOz)}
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
