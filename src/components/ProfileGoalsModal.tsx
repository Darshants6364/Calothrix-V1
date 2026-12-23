import React, { useEffect, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { useCalothrix } from '../context/CalothrixContext';

export function ProfileGoalsModal() {
  const {
    profileOpen,
    setProfileOpen,
    goals,
    updateGoals,
    showToast,
    resetDemoData,
  } = useCalothrix();

  const [kcal, setKcal] = useState(String(goals.kcal));
  const [protein, setProtein] = useState(String(goals.protein));
  const [carbs, setCarbs] = useState(String(goals.carbs));
  const [fat, setFat] = useState(String(goals.fat));
  const [weightGoalKg, setWeightGoalKg] = useState(
    goals.weightGoalKg !== null ? String(goals.weightGoalKg) : ''
  );
  const [waterGoalLiters, setWaterGoalLiters] = useState((goals.waterGoalMl / 1000).toFixed(1));

  useEffect(() => {
    setKcal(String(goals.kcal));
    setProtein(String(goals.protein));
    setCarbs(String(goals.carbs));
    setFat(String(goals.fat));
    setWeightGoalKg(goals.weightGoalKg !== null ? String(goals.weightGoalKg) : '');
    setWaterGoalLiters((goals.waterGoalMl / 1000).toFixed(1));
  }, [goals, profileOpen]);

  if (!profileOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedGoal = weightGoalKg.trim() === '' ? null : Number(weightGoalKg);
    updateGoals({
      kcal: Math.max(800, Number(kcal) || 2200),
      protein: Math.max(20, Number(protein) || 160),
      carbs: Math.max(20, Number(carbs) || 220),
      fat: Math.max(15, Number(fat) || 70),
      weightGoalKg:
        parsedGoal !== null && Number.isFinite(parsedGoal) && parsedGoal >= 30
          ? Number(parsedGoal.toFixed(1))
          : null,
      waterGoalMl: Math.round(Math.max(0.5, Number(waterGoalLiters) || 2.5) * 1000),
    });
    setProfileOpen(false);
    showToast('Daily targets updated');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-goals-title"
      className="fixed inset-0 z-40 bg-black/50 flex items-end lg:items-center justify-center p-0 lg:p-4"
      onClick={() => setProfileOpen(false)}
    >
      <div
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl lg:rounded-3xl bg-surface p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-5 border border-outline-variant"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 id="profile-goals-title" className="font-headline text-xl font-bold text-on-surface">
              Daily Targets
            </h2>
            <p className="font-label text-xs text-on-surface-variant">
              Synced across Today, Nutrition, Weight & Water
            </p>
          </div>
          <button
            type="button"
            onClick={() => setProfileOpen(false)}
            aria-label="Close"
            className="w-9 h-9 rounded-full border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container-low"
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
                value={kcal}
                onChange={(e) => setKcal(e.target.value)}
                className="h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-low font-mono text-sm tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Protein (g)
              </span>
              <input
                type="number"
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
                className="h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-low font-mono text-sm tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Carbs (g)
              </span>
              <input
                type="number"
                value={carbs}
                onChange={(e) => setCarbs(e.target.value)}
                className="h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-low font-mono text-sm tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Fat (g)
              </span>
              <input
                type="number"
                value={fat}
                onChange={(e) => setFat(e.target.value)}
                className="h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-low font-mono text-sm tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Weight goal (kg)
              </span>
              <input
                type="number"
                step="0.1"
                value={weightGoalKg}
                placeholder="Not set"
                onChange={(e) => setWeightGoalKg(e.target.value)}
                className="h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-low font-mono text-sm tabular-nums"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Water goal (L)
              </span>
              <input
                type="number"
                step="0.1"
                value={waterGoalLiters}
                onChange={(e) => setWaterGoalLiters(e.target.value)}
                className="h-11 px-3 rounded-xl border border-outline-variant bg-surface-container-low font-mono text-sm tabular-nums"
              />
            </label>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.98] transition-all"
          >
            Save targets
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            resetDemoData();
            setProfileOpen(false);
          }}
          className="w-full py-2.5 rounded-full border border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low font-label text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset sample day data</span>
        </button>
      </div>
    </div>
  );
}
