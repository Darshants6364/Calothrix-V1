import React, { useEffect, useMemo, useState } from 'react';
import { Calculator, History, X } from 'lucide-react';
import { TrackerHeader } from '../components/TrackerHeader';
import { useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import { flOzToMl, formatVolume, mlToFlOz } from '../utils/units';

const PRESET_SIPS_METRIC = [150, 250, 500];
const PRESET_SIPS_IMPERIAL = [6, 8, 16];

export function WaterPage() {
  const {
    todayISO,
    goals,
    updateGoals,
    waterDays,
    activeWaterDay,
    setSelectedDateISO,
    addWater,
    undoWater,
    showToast,
    userProfile,
  } = useCalothrix();

  const useOz = goals.hydrationUnit
    ? goals.hydrationUnit === 'Fluid ounces (oz)'
    : userProfile.units === 'imperial';
  const [sipMl, setSipMl] = useState(250);
  const [sipOz, setSipOz] = useState(8);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalInput, setGoalInput] = useState(() =>
    useOz ? String(mlToFlOz(goals.waterGoalMl)) : (goals.waterGoalMl / 1000).toFixed(1)
  );
  const [historyOpen, setHistoryOpen] = useState(false);

  useAndroidBackHandler(
    goalModalOpen || historyOpen,
    () => {
      if (goalModalOpen) {
        setGoalModalOpen(false);
        return true;
      }
      if (historyOpen) {
        setHistoryOpen(false);
        return true;
      }
      return false;
    },
    0
  );

  const rawPct = Math.round((activeWaterDay.ml / Math.max(1, goals.waterGoalMl)) * 100);
  const clampedPct = Math.max(0, Math.min(100, rawPct));
  const sliderMin = useOz ? 2 : 50;
  const sliderMax = useOz ? 32 : 1000;
  const sliderStep = useOz ? 1 : 50;
  const sliderValue = useOz ? sipOz : sipMl;
  const sliderPct = ((sliderValue - sliderMin) / (sliderMax - sliderMin)) * 100;
  const presetSips = useOz ? PRESET_SIPS_IMPERIAL : PRESET_SIPS_METRIC;

  // Bottle interior: y=54 (top) to y=286 (bottom), height=232
  const maxH = 232;
  const fillH = Math.round((clampedPct / 100) * maxH);
  const topY = 286 - fillH;

  const weeklyStats = useMemo(() => {
    const total = waterDays.reduce((acc, d) => acc + d.ml, 0);
    const avg = Math.round(total / Math.max(1, waterDays.length));
    const goalDays = waterDays.filter((d) => d.ml >= goals.waterGoalMl).length;
    return { avg, goalDays };
  }, [waterDays, goals.waterGoalMl]);

  useEffect(() => {
    if (!goalModalOpen && !historyOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setGoalModalOpen(false);
        setHistoryOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goalModalOpen, historyOpen]);

  const handleGoalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(goalInput);
    if (useOz) {
      if (!Number.isFinite(val) || val < 17 || val > 270) {
        showToast('Enter a daily goal between 17 and 270 oz');
        return;
      }
      updateGoals({ waterGoalMl: flOzToMl(Math.round(val)) });
      showToast(`Daily goal set to ${Math.round(val)} oz`);
    } else {
      if (!Number.isFinite(val) || val < 0.5 || val > 8.0) {
        showToast('Enter a daily goal between 0.5 and 8.0 L');
        return;
      }
      updateGoals({ waterGoalMl: Math.round(val * 1000) });
      showToast(`Daily goal set to ${val.toFixed(1)} L`);
    }
    setGoalModalOpen(false);
  };

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
      <TrackerHeader
        title="Water"
        currentPage="water"
        rightSlot={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setGoalInput(
                  useOz ? String(mlToFlOz(goals.waterGoalMl)) : (goals.waterGoalMl / 1000).toFixed(1)
                );
                setGoalModalOpen(true);
              }}
              aria-label="Edit daily water goal"
              className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100"
            >
              <Calculator className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              aria-label="7-day water intake history"
              className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100"
            >
              <History className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
          </div>
        }
      />

      <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))] min-[380px]:pb-[max(1.25rem,env(safe-area-inset-bottom))] lg:pb-10 flex flex-col gap-3.5 lg:gap-6 max-w-md lg:max-w-4xl w-full mx-auto">
        {activeWaterDay.dateISO !== todayISO && (
          <div className="rounded-2xl border border-outline-variant bg-surface-container-low px-4 py-2.5 flex items-center justify-between gap-3">
            <span className="font-label text-xs font-medium text-on-surface-variant truncate">
              Logging water for <strong className="text-on-surface font-semibold">{activeWaterDay.label}</strong>
            </span>
            <button
              type="button"
              onClick={() => setSelectedDateISO(todayISO)}
              className="min-h-[44px] px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold shrink-0 hover:bg-secondary active:scale-95 transition-all"
            >
              Today
            </button>
          </div>
        )}
        <div className="flex-1 flex flex-col justify-between gap-4 lg:flex-initial lg:my-auto lg:grid lg:grid-cols-2 lg:gap-6 lg:items-center">
          {/* Hero Bottle + Stats Split */}
          <section
            aria-label="Daily hydration progress"
            className="flex-1 flex flex-col justify-center gap-3.5 lg:flex-initial lg:bg-surface lg:p-6 lg:rounded-3xl lg:border lg:border-outline-variant"
          >
            <div className="grid grid-cols-[auto_1fr] items-center gap-3 min-[380px]:gap-5 py-1">
              {/* Left: Calothrix Bottle Graphic */}
              <div className="flex items-center justify-center pl-0.5 min-[380px]:pl-1">
                <svg
                  viewBox="0 0 156 300"
                  className="aspect-[156/300] h-[clamp(13.75rem,36dvh,22rem)] w-auto max-w-[46vw] lg:max-w-none"
                  role="img"
                  aria-label="Calothrix water bottle level"
                >
                  <defs>
                    <clipPath id="bottleInteriorClipReact">
                      <rect x="20" y="54" width="116" height="232" rx="22" />
                    </clipPath>
                    <linearGradient id="bottleWaterGradReact" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#54BEF7" />
                      <stop offset="100%" stopColor="#2FA6EB" />
                    </linearGradient>
                    <linearGradient id="bottleCapGradReact" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#D4D7DF" />
                      <stop offset="50%" stopColor="#F6F7F9" />
                      <stop offset="100%" stopColor="#D4D7DF" />
                    </linearGradient>
                  </defs>

                  {/* Bottle Cap */}
                  <rect
                    x="52"
                    y="10"
                    width="52"
                    height="24"
                    rx="6"
                    fill="url(#bottleCapGradReact)"
                    stroke="#686D78"
                    strokeWidth="1.5"
                  />
                  {[62, 72, 84, 94].map((xLine) => (
                    <line
                      key={xLine}
                      x1={xLine}
                      y1="12"
                      x2={xLine}
                      y2="32"
                      stroke="#686D78"
                      strokeWidth="1"
                      opacity="0.35"
                    />
                  ))}

                  {/* Bottle Neck */}
                  <rect x="58" y="34" width="40" height="12" fill="#EDEEF2" stroke="#686D78" strokeWidth="1.5" />

                  {/* Bottle Body Background */}
                  <rect
                    x="14"
                    y="46"
                    width="128"
                    height="246"
                    rx="26"
                    fill="#EBF7FD"
                    stroke="#1E2025"
                    strokeWidth="2.5"
                  />

                  {/* Water Fill inside Clip */}
                  <g clipPath="url(#bottleInteriorClipReact)">
                    <rect
                      x="20"
                      y={topY}
                      width="116"
                      height={fillH + 4}
                      fill="url(#bottleWaterGradReact)"
                      className="transition-all duration-300"
                    />
                    {fillH > 4 && (
                      <ellipse
                        cx="78"
                        cy={topY}
                        rx="58"
                        ry="4"
                        fill="#8AD6FA"
                        opacity="0.85"
                        className="transition-all duration-300"
                      />
                    )}
                  </g>

                  {/* Measurement Tick Marks */}
                  {[96, 142, 188, 234].map((yTick, idx) => (
                    <line
                      key={yTick}
                      x1={idx % 2 === 0 ? 114 : 118}
                      y1={yTick}
                      x2="128"
                      y2={yTick}
                      stroke="#686D78"
                      strokeWidth="1.25"
                      opacity="0.55"
                    />
                  ))}

                  {/* Calothrix Vertical Branding */}
                  <text
                    x="68"
                    y="174"
                    textAnchor="middle"
                    transform="rotate(-90 68 174)"
                    fill="#141619"
                    fontSize="22"
                    fontWeight="700"
                    fontFamily="Wix Madefor Display, sans-serif"
                    letterSpacing="-0.3"
                    opacity="0.88"
                  >
                    Calothrix
                  </text>
                  <text
                    x="88"
                    y="174"
                    textAnchor="middle"
                    transform="rotate(-90 88 174)"
                    fill="#525660"
                    fontSize="8"
                    fontWeight="600"
                    fontFamily="Instrument Sans, sans-serif"
                    letterSpacing="2.2"
                    opacity="0.85"
                  >
                    DAILY HYDRATION
                  </text>
                </svg>
              </div>

              {/* Right: Stacked Hydration Stats */}
              <div className="flex flex-col items-end text-right gap-4 min-[380px]:gap-5 pr-1">
                <div className="flex flex-col items-end">
                  <div className="flex items-baseline gap-1">
                    <span className="font-display text-[32px] font-bold text-on-surface tabular-nums leading-none">
                      {clampedPct}
                    </span>
                    <span className="font-title text-[15px] font-semibold text-on-surface">%</span>
                  </div>
                  <span className="font-label text-xs font-semibold text-on-surface-variant mt-1">
                    Completed
                  </span>
                </div>

                <div className="flex flex-col items-end">
                  <div className="flex items-baseline gap-1">
                    <span className="font-headline text-xl font-bold text-on-surface tabular-nums leading-none">
                      {useOz ? mlToFlOz(goals.waterGoalMl) : (goals.waterGoalMl / 1000).toFixed(1)}
                    </span>
                    <span className="font-label text-sm font-semibold text-on-surface">
                      {useOz ? 'oz' : 'L'}
                    </span>
                  </div>
                  <span className="font-label text-xs font-semibold text-on-surface-variant mt-1">
                    Goal
                  </span>
                </div>

                <div className="flex flex-col items-end">
                  <span className="font-display text-[32px] font-bold text-on-surface tabular-nums leading-none">
                    {useOz ? mlToFlOz(activeWaterDay.ml) : activeWaterDay.ml}
                  </span>
                  <span className="font-title text-[15px] font-semibold text-on-surface mt-1">
                    {useOz ? 'oz' : 'ml'}
                  </span>
                  <span className="font-label text-xs font-semibold text-on-surface-variant mt-1">
                    Consumed so far
                  </span>
                </div>
              </div>
            </div>

            {/* Full-Width Horizontal Progress Bar */}
            <div className="w-full h-2 rounded-full bg-surface-container-high overflow-hidden">
              <div
                className="h-full rounded-full bg-brand-sky transition-all duration-300"
                style={{ width: `${clampedPct}%` }}
              />
            </div>
          </section>

          {/* Sip Selector & Add Water Card */}
          <section
            aria-label="Add water intake"
            className="shrink-0 rounded-3xl border border-outline-variant bg-surface-container-low lg:bg-surface p-4 min-[380px]:p-5 flex flex-col gap-3 min-[380px]:gap-4"
          >
            <div className="flex items-baseline justify-center gap-1">
              <span className="font-display text-[32px] font-bold text-brand-blue tabular-nums leading-none">
                {sliderValue}
              </span>
              <span className="font-title text-lg font-semibold text-brand-blue">
                {useOz ? 'oz' : 'ml'}
              </span>
            </div>

            {/* Range Slider */}
            <div className="flex flex-col gap-2">
              <input
                type="range"
                min={sliderMin}
                max={sliderMax}
                step={sliderStep}
                value={sliderValue}
                onChange={(e) => {
                  const next = parseInt(e.target.value, 10);
                  if (useOz) {
                    setSipOz(next);
                  } else {
                    setSipMl(next);
                  }
                }}
                aria-label={useOz ? 'Choose sip amount in fluid ounces' : 'Choose sip amount in milliliters'}
                className="water-slider w-full focus-visible:ring-2 focus-visible:ring-primary"
                style={{
                  background: `linear-gradient(to right, #54BEF7 0%, #54BEF7 ${sliderPct}%, #E2E4E9 ${sliderPct}%, #E2E4E9 100%)`,
                }}
              />
              <p className="font-body text-sm text-on-surface-variant text-center">
                Slide to choose your sip.
              </p>
            </div>

            {/* Quick Preset Chips */}
            <div className="grid grid-cols-3 gap-2">
              {presetSips.map((val) => {
                const active = sliderValue === val;
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => (useOz ? setSipOz(val) : setSipMl(val))}
                    className={`min-h-[44px] rounded-full py-2 px-3 font-label text-xs font-semibold tabular-nums active:scale-95 transition-all duration-100 ${
                      active
                        ? 'border border-brand-sky bg-brand-sky text-on-surface'
                        : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    +{val} {useOz ? 'oz' : 'ml'}
                  </button>
                );
              })}
            </div>

            {/* Primary Add Water CTA */}
            <button
              type="button"
              onClick={() => addWater(useOz ? flOzToMl(sipOz) : sipMl, activeWaterDay.dayNum)}
              className="w-full min-h-[48px] min-[380px]:min-h-[52px] rounded-full bg-primary text-on-primary py-3.5 font-label text-sm font-semibold hover:bg-secondary active:scale-[0.98] transition-all duration-100"
            >
              Add water
            </button>

            {/* Last Added + Undo */}
            <div className="flex items-center justify-center gap-4 min-h-[24px]">
              <span className="font-body text-sm text-on-surface-variant tabular-nums">
                {activeWaterDay.lastAddedMl > 0
                  ? `${formatVolume(activeWaterDay.lastAddedMl, useOz)} added`
                  : 'Ready to log'}
              </span>
              {activeWaterDay.lastAddedMl > 0 && (
                <button
                  type="button"
                  onClick={() => undoWater(activeWaterDay.dayNum)}
                  className="min-h-[44px] inline-flex items-center px-3 rounded-full font-label text-sm font-semibold text-brand-blue hover:underline active:scale-95 transition-transform duration-100"
                >
                  Undo
                </button>
              )}
            </div>
          </section>
        </div>
      </main>

      {/* Edit Daily Goal Modal */}
      {goalModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="goal-modal-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setGoalModalOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface border border-outline-variant p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="goal-modal-title" className="font-headline text-xl font-bold text-on-surface">
                Daily water goal
              </h2>
              <button
                type="button"
                onClick={() => setGoalModalOpen(false)}
                aria-label="Close"
                className="w-11 h-11 rounded-full border border-outline-variant flex items-center justify-center text-on-surface"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleGoalSubmit} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1">
                <span className="font-label text-xs font-semibold text-on-surface-variant">
                  {useOz ? 'Target (fl oz)' : 'Target (Liters)'}
                </span>
                <input
                  type="number"
                  inputMode={useOz ? 'numeric' : 'decimal'}
                  step={useOz ? '1' : '0.1'}
                  min={useOz ? 17 : 0.5}
                  max={useOz ? 270 : 8.0}
                  value={goalInput}
                  onChange={(e) => setGoalInput(e.target.value)}
                  required
                  className="w-full rounded-xl border border-outline-variant bg-surface-container-low px-4 py-2.5 font-mono text-lg font-semibold text-on-surface tabular-nums focus:outline-none focus:border-primary"
                />
              </label>
              <button
                type="submit"
                className="w-full min-h-[48px] rounded-full bg-primary text-on-primary py-3 font-label text-sm font-semibold hover:bg-secondary active:scale-[0.98] transition-all duration-100"
              >
                Update goal
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 1-Week Water Intake History Bottom Sheet */}
      {historyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="weekly-history-title"
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setHistoryOpen(false)}
        >
          <div
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface border border-outline-variant p-6 pb-[max(2rem,env(safe-area-inset-bottom))] flex flex-col gap-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 rounded-full bg-outline-variant mx-auto -mt-1 sm:hidden" aria-hidden="true" />
            <div className="flex items-start justify-between gap-2">
              <div className="flex flex-col">
                <h2 id="weekly-history-title" className="font-headline text-xl font-bold text-on-surface">
                  1-week water intake
                </h2>
                <p className="font-body text-xs text-on-surface-variant">
                  Past 7 days · Goal{' '}
                  {useOz ? `${mlToFlOz(goals.waterGoalMl)} oz` : `${(goals.waterGoalMl / 1000).toFixed(1)} L`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                aria-label="Close"
                className="w-11 h-11 rounded-full border border-outline-variant flex items-center justify-center text-on-surface shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl border border-outline-variant bg-surface-container-low px-4 py-2.5 flex flex-col">
                <span className="font-label text-[11px] font-medium text-on-surface-variant">
                  Daily average
                </span>
                <span className="font-title text-lg font-semibold text-on-surface tabular-nums">
                  {formatVolume(weeklyStats.avg, useOz)}
                </span>
              </div>
              <div className="rounded-2xl border border-outline-variant bg-surface-container-low px-4 py-2.5 flex flex-col">
                <span className="font-label text-[11px] font-medium text-on-surface-variant">
                  Goal reached
                </span>
                <span className="font-title text-lg font-semibold text-brand-blue tabular-nums">
                  {weeklyStats.goalDays} / 7 days
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              {waterDays.map((item) => {
                const pct = Math.max(
                  0,
                  Math.min(100, Math.round((item.ml / Math.max(1, goals.waterGoalMl)) * 100))
                );
                const metGoal = item.ml >= goals.waterGoalMl;
                const isSelected = item.dateISO === activeWaterDay.dateISO;
                return (
                  <button
                    key={item.dateISO}
                    type="button"
                    onClick={() => {
                      setSelectedDateISO(item.dateISO);
                      setHistoryOpen(false);
                    }}
                    className="min-h-[44px] grid grid-cols-[3.25rem_1fr_auto] items-center gap-2 text-left hover:opacity-85"
                  >
                    <span
                      className={`font-label text-xs font-semibold ${
                        isSelected ? 'text-brand-blue' : 'text-on-surface'
                      }`}
                    >
                      {item.short}
                    </span>
                    <div className="h-2.5 rounded-full bg-surface-container-high overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          metGoal ? 'bg-brand-blue' : 'bg-brand-sky'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span
                      className={`font-mono text-xs tabular-nums text-right min-w-[4.5rem] ${
                        isSelected ? 'text-on-surface font-semibold' : 'text-on-surface-variant'
                      }`}
                    >
                      {formatVolume(item.ml, useOz)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
