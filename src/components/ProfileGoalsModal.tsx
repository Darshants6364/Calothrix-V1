import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import {
  flOzToMl,
  formatWeightValue,
  getWeightUnit,
  mlToFlOz,
  unitToKg,
} from '../utils/units';

export function ProfileGoalsModal() {
  const {
    profileOpen,
    setProfileOpen,
    goals,
    updateGoals,
    showToast,
    userProfile,
  } = useCalothrix();

  const useImperial = userProfile.units === 'imperial';
  const waterUseOz = goals.hydrationUnit
    ? goals.hydrationUnit === 'Fluid ounces (oz)'
    : useImperial;
  const weightUnit = getWeightUnit(userProfile.units);

  const [kcal, setKcal] = useState(String(goals.kcal));
  const [protein, setProtein] = useState(String(goals.protein));
  const [carbs, setCarbs] = useState(String(goals.carbs));
  const [fat, setFat] = useState(String(goals.fat));
  const [weightGoalInput, setWeightGoalInput] = useState(() =>
    goals.weightGoalKg !== null ? formatWeightValue(goals.weightGoalKg, weightUnit) : ''
  );
  const [waterGoalInput, setWaterGoalInput] = useState(() =>
    waterUseOz ? String(mlToFlOz(goals.waterGoalMl)) : (goals.waterGoalMl / 1000).toFixed(1)
  );
  const [stepsGoalInput, setStepsGoalInput] = useState(() =>
    String(goals.dailyStepsGoal ?? 8000)
  );

  useEffect(() => {
    setKcal(String(goals.kcal));
    setProtein(String(goals.protein));
    setCarbs(String(goals.carbs));
    setFat(String(goals.fat));
    setWeightGoalInput(
      goals.weightGoalKg !== null ? formatWeightValue(goals.weightGoalKg, weightUnit) : ''
    );
    setWaterGoalInput(
      waterUseOz ? String(mlToFlOz(goals.waterGoalMl)) : (goals.waterGoalMl / 1000).toFixed(1)
    );
    setStepsGoalInput(String(goals.dailyStepsGoal ?? 8000));
  }, [goals, profileOpen, waterUseOz, weightUnit]);

  useEffect(() => {
    if (!profileOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setProfileOpen(false);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [profileOpen, setProfileOpen]);

  useAndroidBackHandler(
    profileOpen,
    () => {
      setProfileOpen(false);
      return true;
    },
    10
  );

  if (!profileOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedGoal = weightGoalInput.trim() === '' ? null : Number(weightGoalInput);
    const parsedGoalKg =
      parsedGoal !== null && Number.isFinite(parsedGoal)
        ? unitToKg(parsedGoal, weightUnit)
        : null;
    const parsedWater = Number(waterGoalInput);
    const nextWaterMl = waterUseOz
      ? flOzToMl(Math.max(17, Math.min(270, Number.isFinite(parsedWater) ? parsedWater : 85)))
      : Math.round(Math.max(0.5, Math.min(8.0, Number.isFinite(parsedWater) ? parsedWater : 2.5)) * 1000);
    const parsedSteps = Number(stepsGoalInput);
    const nextDailySteps = Math.round(
      Math.max(1000, Math.min(50000, Number.isFinite(parsedSteps) ? parsedSteps : 8000))
    );
    updateGoals({
      kcal: Math.max(800, Number(kcal) || 2200),
      protein: Math.max(20, Number(protein) || 160),
      carbs: Math.max(20, Number(carbs) || 220),
      fat: Math.max(15, Number(fat) || 70),
      weightGoalKg:
        parsedGoalKg !== null && parsedGoalKg >= 20
          ? Number(parsedGoalKg.toFixed(1))
          : null,
      waterGoalMl: nextWaterMl,
      dailyStepsGoal: nextDailySteps,
    });
    setProfileOpen(false);
    showToast('Daily targets updated');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-goals-title"
      className="fixed inset-0 z-40 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={() => setProfileOpen(false)}
    >
      <div
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-5 border border-outline-variant"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 id="profile-goals-title" className="font-headline text-xl font-bold text-on-surface">
              Daily Targets
            </h2>
            <p className="font-label text-xs text-on-surface-variant">
              Synced across Today, Nutrition, Weight, Water &amp; Outdoor
            </p>
          </div>
          <button
            type="button"
            onClick={() => setProfileOpen(false)}
            aria-label="Close"
            className="w-11 h-11 rounded-full border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container-low shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Calories (kcal)
              </span>
              <input
                type="number"
                inputMode="numeric"
                value={kcal}
                onChange={(e) => setKcal(e.target.value)}
                className="h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-low font-mono text-base sm:text-sm tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Protein (g)
              </span>
              <input
                type="number"
                inputMode="numeric"
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
                className="h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-low font-mono text-base sm:text-sm tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Carbs (g)
              </span>
              <input
                type="number"
                inputMode="numeric"
                value={carbs}
                onChange={(e) => setCarbs(e.target.value)}
                className="h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-low font-mono text-base sm:text-sm tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Fat (g)
              </span>
              <input
                type="number"
                inputMode="numeric"
                value={fat}
                onChange={(e) => setFat(e.target.value)}
                className="h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-low font-mono text-base sm:text-sm tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Weight goal ({weightUnit})
              </span>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={weightGoalInput}
                placeholder="Not set"
                onChange={(e) => setWeightGoalInput(e.target.value)}
                className="h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-low font-mono text-base sm:text-sm tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Water goal ({waterUseOz ? 'fl oz' : 'L'})
              </span>
              <input
                type="number"
                inputMode={waterUseOz ? 'numeric' : 'decimal'}
                step={waterUseOz ? '1' : '0.1'}
                value={waterGoalInput}
                onChange={(e) => setWaterGoalInput(e.target.value)}
                className="h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-low font-mono text-base sm:text-sm tabular-nums"
              />
            </label>
            <label className="col-span-2 flex flex-col gap-1">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Daily steps goal
              </span>
              <input
                type="number"
                inputMode="numeric"
                min={1000}
                max={50000}
                step={500}
                value={stepsGoalInput}
                onChange={(e) => setStepsGoalInput(e.target.value)}
                className="h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-low font-mono text-base sm:text-sm tabular-nums"
              />
            </label>
          </div>

          <button
            type="submit"
            className="w-full min-h-12 py-3 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary active:scale-[0.98] transition-all"
          >
            Save targets
          </button>
        </form>
      </div>
    </div>
  );
}
