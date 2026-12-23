import React from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { useCalothrix } from '../../context/CalothrixContext';
import type { UserProfile } from '../../types/calothrix';

interface SettingsViewProps {
  onBack: () => void;
}

export function SettingsView({ onBack }: SettingsViewProps) {
  const { userProfile, updateUserProfile, showToast } = useCalothrix();

  const measurementSystem =
    userProfile.units === 'imperial' ? 'Imperial (lb, oz)' : 'Metric (kg, ml)';
  const energyUnit = userProfile.energyUnit ?? 'kcal';
  const appearance = userProfile.appearance ?? 'Light';
  const startOfWeek = userProfile.startOfWeek ?? 'Sunday';
  const restTimerSound = userProfile.restTimerSound ?? true;
  const autoFillRecentMeals = userProfile.autoFillRecentMeals ?? true;

  const toggleSwitch = (
    key: 'restTimerSound' | 'autoFillRecentMeals',
    current: boolean,
    label: string
  ) => {
    const next = !current;
    updateUserProfile({ [key]: next });
    showToast(`${label} ${next ? 'enabled' : 'disabled'}`);
  };

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface-page text-on-surface flex flex-col">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 backdrop-blur-md border-b border-outline-variant px-5 lg:px-8 pt-4 pb-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Profile"
            className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <h1 className="font-title text-lg font-semibold text-on-surface">Settings</h1>

          <div className="w-10 h-10 shrink-0" aria-hidden="true" />
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
          {/* Units & Display Section */}
          <section aria-label="Units and display" className="flex flex-col gap-1.5">
            <h2 className="font-title text-lg font-semibold text-on-surface">
              Units &amp; display
            </h2>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="font-title text-[15px] font-semibold text-on-surface shrink-0">
                  Measurement system
                </span>
                <select
                  value={measurementSystem}
                  onChange={(e) => {
                    const value = e.target.value;
                    updateUserProfile({
                      units: value.startsWith('Imperial') ? 'imperial' : 'metric',
                    });
                    showToast(`Measurement system: ${value}`);
                  }}
                  aria-label="Measurement system"
                  className="min-w-0 max-w-[55%] truncate font-title text-[15px] font-semibold text-on-surface-variant bg-transparent border-0 text-right pr-6 py-0 focus:ring-0 focus:outline-none cursor-pointer"
                >
                  <option value="Metric (kg, ml)">Metric (kg, ml)</option>
                  <option value="Imperial (lb, oz)">Imperial (lb, oz)</option>
                </select>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="font-title text-[15px] font-semibold text-on-surface shrink-0">
                  Energy unit
                </span>
                <select
                  value={energyUnit}
                  onChange={(e) => {
                    const value = e.target.value as NonNullable<UserProfile['energyUnit']>;
                    updateUserProfile({ energyUnit: value });
                    showToast(`Energy unit: ${value}`);
                  }}
                  aria-label="Energy unit"
                  className="min-w-0 max-w-[55%] truncate font-title text-[15px] font-semibold text-on-surface-variant bg-transparent border-0 text-right pr-6 py-0 focus:ring-0 focus:outline-none cursor-pointer"
                >
                  <option value="kcal">kcal</option>
                  <option value="kJ">kJ</option>
                </select>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="font-title text-[15px] font-semibold text-on-surface shrink-0">
                  Appearance
                </span>
                <select
                  value={appearance}
                  onChange={(e) => {
                    const value = e.target.value as NonNullable<UserProfile['appearance']>;
                    updateUserProfile({ appearance: value });
                    showToast(`Appearance: ${value}`);
                  }}
                  aria-label="Appearance"
                  className="min-w-0 max-w-[55%] truncate font-title text-[15px] font-semibold text-on-surface-variant bg-transparent border-0 text-right pr-6 py-0 focus:ring-0 focus:outline-none cursor-pointer"
                >
                  <option value="Light">Light</option>
                  <option value="Dark">Dark</option>
                  <option value="System">System</option>
                </select>
              </div>
            </div>
          </section>

          {/* Logging & Workouts Section */}
          <section aria-label="Logging and workouts" className="flex flex-col gap-1.5">
            <h2 className="font-title text-lg font-semibold text-on-surface">
              Logging &amp; workouts
            </h2>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="font-title text-[15px] font-semibold text-on-surface shrink-0">
                  Start of week
                </span>
                <select
                  value={startOfWeek}
                  onChange={(e) => {
                    const value = e.target.value as NonNullable<UserProfile['startOfWeek']>;
                    updateUserProfile({ startOfWeek: value });
                    showToast(`Start of week: ${value}`);
                  }}
                  aria-label="Start of week"
                  className="min-w-0 max-w-[55%] truncate font-title text-[15px] font-semibold text-on-surface-variant bg-transparent border-0 text-right pr-6 py-0 focus:ring-0 focus:outline-none cursor-pointer"
                >
                  <option value="Sunday">Sunday</option>
                  <option value="Monday">Monday</option>
                </select>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Rest timer sound
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={restTimerSound}
                  aria-label="Rest timer sound"
                  onClick={() =>
                    toggleSwitch('restTimerSound', restTimerSound, 'Rest timer sound')
                  }
                  className={`relative w-11 h-6 rounded-full transition-colors duration-100 shrink-0 ${
                    restTimerSound ? 'bg-primary' : 'bg-surface-container-high'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-surface transition-transform duration-100 ${
                      restTimerSound ? 'translate-x-[22px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Auto-fill recent meals
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={autoFillRecentMeals}
                  aria-label="Auto-fill recent meals"
                  onClick={() =>
                    toggleSwitch(
                      'autoFillRecentMeals',
                      autoFillRecentMeals,
                      'Auto-fill recent meals'
                    )
                  }
                  className={`relative w-11 h-6 rounded-full transition-colors duration-100 shrink-0 ${
                    autoFillRecentMeals ? 'bg-primary' : 'bg-surface-container-high'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-surface transition-transform duration-100 ${
                      autoFillRecentMeals ? 'translate-x-[22px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>

          {/* Connected Apps Section */}
          <section aria-label="Connected apps" className="flex flex-col gap-1.5">
            <h2 className="font-title text-lg font-semibold text-on-surface">Connected apps</h2>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <button
                type="button"
                onClick={() => showToast('Apple Health is connected')}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
              >
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Apple Health
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="inline-flex items-center gap-1 font-label text-[11px] font-medium text-brand-green">
                    <span className="w-1.5 h-1.5 rounded-full bg-brand-green" />
                    <span>Connected</span>
                  </span>
                  <ChevronRight className="w-5 h-5 text-on-surface-variant" aria-hidden="true" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => showToast('Connect Strava in app')}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
              >
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Strava
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    Not connected
                  </span>
                  <ChevronRight className="w-5 h-5 text-on-surface-variant" aria-hidden="true" />
                </div>
              </button>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
