import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronDown } from 'lucide-react';
import { useCalothrix } from '../../context/CalothrixContext';
import type { CalothrixGoals } from '../../types/calothrix';
import {
  formatShortDateNoComma,
  formatSignedWeightDelta,
  formatWeight,
  getWeightUnit,
  kgToUnit,
  unitToKg,
  type WeightUnit,
} from '../../utils/units';

interface TargetWeightViewProps {
  onBack: () => void;
}

type WeightGoalType = NonNullable<CalothrixGoals['weightGoalType']>;
type WeeklyPace = NonNullable<CalothrixGoals['weeklyPace']>;
type WeightUnitLabel = 'Kilograms (kg)' | 'Pounds (lb)';

export function TargetWeightView({ onBack }: TargetWeightViewProps) {
  const {
    goals,
    updateGoals,
    latestWeight,
    todayISO,
    addWeightEntry,
    userProfile,
    updateUserProfile,
    showToast,
  } = useCalothrix();

  const [isEditing, setIsEditing] = useState(false);

  const currentGoalType: WeightGoalType = goals.weightGoalType ?? 'Lose weight';
  const currentPace: WeeklyPace = goals.weeklyPace ?? '0.5 kg / week';
  const savedUnit: WeightUnit = getWeightUnit(userProfile.units);
  const currentUnitLabel: WeightUnitLabel =
    savedUnit === 'lb' ? 'Pounds (lb)' : 'Kilograms (kg)';

  const formatForUnit = (val: number | null, unit: WeightUnit) =>
    val !== null ? formatWeight(val, unit) : '';
  const formatWeightDisplay = (val: number | null) =>
    val !== null ? formatWeight(val, savedUnit) : 'Not set';
  const formatPaceDisplay = (pace: WeeklyPace) => {
    if (savedUnit === 'lb') {
      const kgPace = parseFloat(pace) || 0.5;
      return `${kgToUnit(kgPace, 'lb').toFixed(1)} lb / week`;
    }
    return pace;
  };

  const [targetWeightInput, setTargetWeightInput] = useState(
    formatForUnit(goals.weightGoalKg, savedUnit)
  );
  const [currentWeightInput, setCurrentWeightInput] = useState(
    formatForUnit(latestWeight, savedUnit)
  );
  const [goalTypeInput, setGoalTypeInput] = useState<WeightGoalType>(currentGoalType);
  const [paceInput, setPaceInput] = useState<WeeklyPace>(currentPace);
  const [unitInput, setUnitInput] = useState<WeightUnitLabel>(currentUnitLabel);

  const editingUnit: WeightUnit = unitInput === 'Pounds (lb)' ? 'lb' : 'kg';

  useEffect(() => {
    if (!isEditing) {
      setTargetWeightInput(formatForUnit(goals.weightGoalKg, savedUnit));
      setCurrentWeightInput(formatForUnit(latestWeight, savedUnit));
      setGoalTypeInput(goals.weightGoalType ?? 'Lose weight');
      setPaceInput(goals.weeklyPace ?? '0.5 kg / week');
      setUnitInput(savedUnit === 'lb' ? 'Pounds (lb)' : 'Kilograms (kg)');
    }
  }, [isEditing, goals, latestWeight, savedUnit]);

  const handleUnitChange = (nextLabel: WeightUnitLabel) => {
    const prevUnit = editingUnit;
    const nextUnit: WeightUnit = nextLabel === 'Pounds (lb)' ? 'lb' : 'kg';
    setUnitInput(nextLabel);
    if (prevUnit === nextUnit) return;
    const convertField = (raw: string) => {
      const num = parseFloat(raw.replace(/[^\d.]/g, ''));
      if (!Number.isFinite(num)) return '';
      const kgVal = unitToKg(num, prevUnit);
      return formatWeight(kgVal, nextUnit);
    };
    setTargetWeightInput((prev) => convertField(prev));
    setCurrentWeightInput((prev) => convertField(prev));
  };

  const weightDelta =
    latestWeight !== null && goals.weightStartKg !== null
      ? latestWeight - goals.weightStartKg
      : null;
  const formattedDelta =
    weightDelta !== null
      ? `${formatSignedWeightDelta(weightDelta, savedUnit)} so far`
      : 'Not set';

  const estimateGoalDate = () => {
    if (latestWeight === null || goals.weightGoalKg === null) {
      return 'Not set';
    }
    const remainingKg = Math.abs(latestWeight - goals.weightGoalKg);
    const paceKg = parseFloat(currentPace) || 0.5;
    if (remainingKg < 0.2 || currentGoalType === 'Maintain weight') {
      return 'On target';
    }
    const weeksNeeded = Math.max(1, Math.round(remainingKg / paceKg));
    const estDate = new Date(`${todayISO}T12:00:00`);
    estDate.setDate(estDate.getDate() + weeksNeeded * 7);
    return formatShortDateNoComma(estDate);
  };

  const handleToggleEdit = () => {
    if (!isEditing) {
      setIsEditing(true);
      return;
    }

    const activeUnit: WeightUnit = unitInput === 'Pounds (lb)' ? 'lb' : 'kg';
    const rangeHint =
      activeUnit === 'lb'
        ? 'Enter a weight between 44 and 770 lb'
        : 'Enter a weight between 20 and 350 kg';

    const cleanedTarget = targetWeightInput.trim();
    let nextTargetKg: number | null = goals.weightGoalKg;
    if (cleanedTarget === '') {
      nextTargetKg = null;
    } else {
      const parsedTargetDisplay = parseFloat(cleanedTarget.replace(/[^\d.]/g, ''));
      const parsedTargetKg = Number.isFinite(parsedTargetDisplay)
        ? unitToKg(parsedTargetDisplay, activeUnit)
        : NaN;
      if (!Number.isFinite(parsedTargetKg) || parsedTargetKg < 20 || parsedTargetKg > 350) {
        showToast(rangeHint);
        return;
      }
      nextTargetKg = Number(parsedTargetKg.toFixed(1));
    }

    const cleanedCurrent = currentWeightInput.trim();
    if (cleanedCurrent !== '') {
      const parsedCurrentDisplay = parseFloat(cleanedCurrent.replace(/[^\d.]/g, ''));
      const parsedCurrentKg = Number.isFinite(parsedCurrentDisplay)
        ? unitToKg(parsedCurrentDisplay, activeUnit)
        : NaN;
      if (!Number.isFinite(parsedCurrentKg) || parsedCurrentKg < 20 || parsedCurrentKg > 350) {
        showToast(rangeHint);
        return;
      }
      if (latestWeight === null || Math.abs(parsedCurrentKg - latestWeight) >= 0.05) {
        addWeightEntry(Number(parsedCurrentKg.toFixed(1)), todayISO);
      }
    }

    updateGoals({
      weightGoalKg: nextTargetKg,
      weightGoalType: goalTypeInput,
      weeklyPace: paceInput,
    });

    const nextUnits = activeUnit === 'lb' ? 'imperial' : 'metric';
    if (nextUnits !== userProfile.units) {
      updateUserProfile({ units: nextUnits });
    }

    setIsEditing(false);
    showToast('Target weight saved');
  };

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
            Target weight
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
            aria-label="Weight goal summary"
            className="flex flex-col items-center gap-1 py-1 text-center"
          >
            <p className="font-label text-xs font-semibold tracking-[0.2px] text-on-surface-variant">
              Target weight
            </p>
            <h2 className="font-display text-[32px] leading-[36px] tracking-[-0.5px] font-bold text-on-surface tabular-nums">
              {formatWeightDisplay(goals.weightGoalKg)}
            </h2>
            <span
              className={`mt-1 inline-flex items-center px-3.5 py-1.5 rounded-lg bg-surface border border-outline-variant font-title text-[15px] font-semibold tabular-nums ${
                weightDelta === null
                  ? 'text-on-surface-variant'
                  : (currentGoalType === 'Maintain weight'
                      ? Math.abs(weightDelta) <= 0.5
                      : currentGoalType === 'Gain weight'
                      ? weightDelta >= 0
                      : weightDelta <= 0)
                  ? 'text-brand-green'
                  : 'text-brand-coral'
              }`}
            >
              {formattedDelta}
            </span>
          </section>

          {/* Weight Targets Section */}
          <section aria-label="Weight targets" className="flex flex-col gap-1.5">
            <h3 className="font-title text-lg font-semibold text-on-surface">Weight goal</h3>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Target weight
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    inputMode="decimal"
                    value={targetWeightInput}
                    onChange={(e) => setTargetWeightInput(e.target.value)}
                    placeholder={`Enter ${editingUnit}`}
                    aria-label="Target weight"
                    className="w-24 min-[380px]:w-28 min-h-[44px] shrink-0 text-right font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary"
                  />
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                    {formatWeightDisplay(goals.weightGoalKg)}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Current weight
                </span>
                {isEditing ? (
                  <input
                    type="text"
                    inputMode="decimal"
                    value={currentWeightInput}
                    onChange={(e) => setCurrentWeightInput(e.target.value)}
                    placeholder={`Enter ${editingUnit}`}
                    aria-label="Current weight"
                    className="w-24 min-[380px]:w-28 min-h-[44px] shrink-0 text-right font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary"
                  />
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                    {formatWeightDisplay(latestWeight)}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Starting weight
                </span>
                <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                  {formatWeightDisplay(goals.weightStartKg)}
                </span>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Goal type
                </span>
                {isEditing ? (
                  <div className="relative min-w-0 max-w-[55%] shrink-0">
                    <select
                      value={goalTypeInput}
                      onChange={(e) => setGoalTypeInput(e.target.value as WeightGoalType)}
                      aria-label="Goal type"
                      className="w-full min-h-[44px] appearance-none truncate font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:border-primary cursor-pointer"
                    >
                      <option value="Lose weight">Lose weight</option>
                      <option value="Maintain weight">Maintain weight</option>
                      <option value="Gain weight">Gain weight</option>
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
                  Weekly pace
                </span>
                {isEditing ? (
                  <div className="relative min-w-0 max-w-[55%] shrink-0">
                    <select
                      value={paceInput}
                      onChange={(e) => setPaceInput(e.target.value as WeeklyPace)}
                      aria-label="Weekly pace"
                      className="w-full min-h-[44px] appearance-none truncate font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:border-primary cursor-pointer"
                    >
                      <option value="0.25 kg / week">
                        {editingUnit === 'lb' ? '0.6 lb / week' : '0.25 kg / week'}
                      </option>
                      <option value="0.5 kg / week">
                        {editingUnit === 'lb' ? '1.1 lb / week' : '0.5 kg / week'}
                      </option>
                      <option value="0.75 kg / week">
                        {editingUnit === 'lb' ? '1.7 lb / week' : '0.75 kg / week'}
                      </option>
                      <option value="1.0 kg / week">
                        {editingUnit === 'lb' ? '2.2 lb / week' : '1.0 kg / week'}
                      </option>
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                    {formatPaceDisplay(currentPace)}
                  </span>
                )}
              </div>
            </div>
          </section>

          {/* Tracking Section */}
          <section aria-label="Weigh-in schedule" className="flex flex-col gap-1.5">
            <h3 className="font-title text-lg font-semibold text-on-surface">Tracking</h3>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Preferred unit
                </span>
                {isEditing ? (
                  <div className="relative min-w-0 max-w-[55%] shrink-0">
                    <select
                      value={unitInput}
                      onChange={(e) => handleUnitChange(e.target.value as WeightUnitLabel)}
                      aria-label="Preferred unit"
                      className="w-full min-h-[44px] appearance-none truncate font-title text-base sm:text-[15px] font-semibold text-on-surface bg-surface-container-low border border-outline-variant rounded-lg pl-3 pr-8 py-1.5 focus:outline-none focus:border-primary cursor-pointer"
                    >
                      <option value="Kilograms (kg)">Kilograms (kg)</option>
                      <option value="Pounds (lb)">Pounds (lb)</option>
                    </select>
                    <ChevronDown
                      className="w-4 h-4 text-on-surface-variant pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                  </div>
                ) : (
                  <span className="font-title text-[15px] font-semibold text-on-surface text-right truncate">
                    {currentUnitLabel}
                  </span>
                )}
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-3 sm:gap-4">
                <span className="font-title text-[14px] sm:text-[15px] font-semibold text-on-surface-variant min-w-0">
                  Estimated goal date
                </span>
                <span className="font-title text-[15px] font-semibold text-on-surface text-right tabular-nums shrink-0">
                  {estimateGoalDate()}
                </span>
              </div>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
