import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import { useCalothrix } from '../../context/CalothrixContext';
import type { CalothrixGoals } from '../../types/calothrix';

interface CalorieMacroTargetsViewProps {
  onBack: () => void;
}

type CalorieGoalType = NonNullable<CalothrixGoals['calorieGoalType']>;
type ActivityBonusType = NonNullable<CalothrixGoals['activityBonus']>;

export function CalorieMacroTargetsView({ onBack }: CalorieMacroTargetsViewProps) {
  const { goals, updateGoals, showToast } = useCalothrix();

  const [isEditing, setIsEditing] = useState(false);

  const totalMacroKcal = Math.max(1, goals.protein * 4 + goals.carbs * 4 + goals.fat * 9);
  const proteinPct = Math.round(((goals.protein * 4) / totalMacroKcal) * 100);
  const carbsPct = Math.round(((goals.carbs * 4) / totalMacroKcal) * 100);
  const fatPct = Math.max(0, 100 - proteinPct - carbsPct);

  const currentGoalType: CalorieGoalType = goals.calorieGoalType ?? 'Fat loss';
  const currentActivityBonus: ActivityBonusType = goals.activityBonus ?? 'Include workout burn';

  const [caloriesInput, setCaloriesInput] = useState(`${goals.kcal.toLocaleString()} kcal`);
  const [goalTypeInput, setGoalTypeInput] = useState<CalorieGoalType>(currentGoalType);
  const [bonusInput, setBonusInput] = useState<ActivityBonusType>(currentActivityBonus);
  const [proteinInput, setProteinInput] = useState(`${goals.protein} g · ${proteinPct}%`);
  const [carbsInput, setCarbsInput] = useState(`${goals.carbs} g · ${carbsPct}%`);
  const [fatInput, setFatInput] = useState(`${goals.fat} g · ${fatPct}%`);
  const [fiberInput, setFiberInput] = useState(`${goals.fibre} g`);

  useEffect(() => {
    if (!isEditing) {
      setCaloriesInput(`${goals.kcal.toLocaleString()} kcal`);
      setGoalTypeInput(goals.calorieGoalType ?? 'Fat loss');
      setBonusInput(goals.activityBonus ?? 'Include workout burn');
      setProteinInput(`${goals.protein} g · ${proteinPct}%`);
      setCarbsInput(`${goals.carbs} g · ${carbsPct}%`);
      setFatInput(`${goals.fat} g · ${fatPct}%`);
      setFiberInput(`${goals.fibre} g`);
    }
  }, [isEditing, goals, proteinPct, carbsPct, fatPct]);

  const parseNum = (val: string, fallback: number, min: number, max: number) => {
    const cleaned = val.split('·')[0].replace(/,/g, '');
    const match = cleaned.match(/\d+(\.\d+)?/);
    if (!match) return fallback;
    const num = Math.round(Number(match[0]));
    if (!Number.isFinite(num)) return fallback;
    return Math.min(max, Math.max(min, num));
  };

  const handleToggleEdit = () => {
    if (!isEditing) {
      setCaloriesInput(String(goals.kcal));
      setProteinInput(String(goals.protein));
      setCarbsInput(String(goals.carbs));
      setFatInput(String(goals.fat));
      setFiberInput(String(goals.fibre));
      setIsEditing(true);
      return;
    }

    const nextKcal = parseNum(caloriesInput, goals.kcal, 800, 6000);
    const nextProtein = parseNum(proteinInput, goals.protein, 20, 400);
    const nextCarbs = parseNum(carbsInput, goals.carbs, 20, 700);
    const nextFat = parseNum(fatInput, goals.fat, 15, 250);
    const nextFibre = parseNum(fiberInput, goals.fibre, 10, 120);

    updateGoals({
      kcal: nextKcal,
      protein: nextProtein,
      carbs: nextCarbs,
      fat: nextFat,
      fibre: nextFibre,
      calorieGoalType: goalTypeInput,
      activityBonus: bonusInput,
    });

    setIsEditing(false);
    showToast('Calorie & macro targets saved');
  };

  const summaryBadgeText =
    currentGoalType === 'Fat loss'
      ? '-450 kcal deficit'
      : currentGoalType === 'Muscle gain'
      ? '+300 kcal surplus'
      : 'Maintenance balance';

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
            Calorie &amp; macro targets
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
            aria-label="Daily calorie summary"
            className="flex flex-col items-center gap-1 py-1 text-center"
          >
            <p className="font-label text-xs font-semibold tracking-[0.2px] text-on-surface-variant">
              Daily target
            </p>
            <h2 className="font-display text-[32px] leading-[36px] tracking-[-0.5px] font-bold text-on-surface tabular-nums">
              {`${goals.kcal.toLocaleString()} kcal`}
            </h2>
            <span className="mt-1 inline-flex items-center px-3.5 py-1.5 rounded-lg bg-surface border border-outline-variant font-title text-[15px] font-semibold text-brand-green tabular-nums">
              {summaryBadgeText}
            </span>
          </section>

          {/* Energy Section */}
          <section aria-label="Calorie goal" className="flex flex-col gap-1.5">
            <h3 className="font-title text-lg font-semibold text-on-surface">Energy</h3>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Daily calories
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    inputMode="numeric"
                    value={caloriesInput}
                    onChange={(e) => setCaloriesInput(e.target.value)}
                    aria-label="Daily calories"
                    className="w-28 min-[380px]:w-32 min-h-[44px] shrink-0 text-right font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary"
                  />
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                    {`${goals.kcal.toLocaleString()} kcal`}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Goal type
                </span>
                {isEditing ? (
                  <div className="relative min-w-0 max-w-[55%] shrink-0">
                    <select
                      value={goalTypeInput}
                      onChange={(e) => setGoalTypeInput(e.target.value as CalorieGoalType)}
                      aria-label="Goal type"
                      className="w-full min-h-[44px] appearance-none truncate font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:border-primary cursor-pointer"
                    >
                      <option value="Fat loss">Fat loss</option>
                      <option value="Maintenance">Maintenance</option>
                      <option value="Muscle gain">Muscle gain</option>
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right shrink-0">
                    {currentGoalType}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Activity bonus
                </span>
                {isEditing ? (
                  <div className="relative min-w-0 max-w-[55%] shrink-0">
                    <select
                      value={bonusInput}
                      onChange={(e) => setBonusInput(e.target.value as ActivityBonusType)}
                      aria-label="Activity bonus"
                      className="w-full min-h-[44px] appearance-none truncate font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:border-primary cursor-pointer"
                    >
                      <option value="Include workout burn">Include workout burn</option>
                      <option value="Fixed daily target">Fixed daily target</option>
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right truncate">
                    {currentActivityBonus}
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Macro Targets Section */}
          <section aria-label="Macro targets" className="flex flex-col gap-1.5">
            <h3 className="font-title text-lg font-semibold text-on-surface">Macro targets</h3>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Protein
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    inputMode="numeric"
                    value={proteinInput}
                    onChange={(e) => setProteinInput(e.target.value)}
                    aria-label="Protein target"
                    className="w-28 min-[380px]:w-32 min-h-[44px] shrink-0 text-right font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary"
                  />
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                    {`${goals.protein} g · ${proteinPct}%`}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Carbs
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    inputMode="numeric"
                    value={carbsInput}
                    onChange={(e) => setCarbsInput(e.target.value)}
                    aria-label="Carbs target"
                    className="w-28 min-[380px]:w-32 min-h-[44px] shrink-0 text-right font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary"
                  />
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                    {`${goals.carbs} g · ${carbsPct}%`}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Fat
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    inputMode="numeric"
                    value={fatInput}
                    onChange={(e) => setFatInput(e.target.value)}
                    aria-label="Fat target"
                    className="w-28 min-[380px]:w-32 min-h-[44px] shrink-0 text-right font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary"
                  />
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                    {`${goals.fat} g · ${fatPct}%`}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Fiber
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    inputMode="numeric"
                    value={fiberInput}
                    onChange={(e) => setFiberInput(e.target.value)}
                    aria-label="Fiber target"
                    className="w-24 min-h-[44px] shrink-0 text-right font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary"
                  />
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                    {`${goals.fibre} g`}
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
