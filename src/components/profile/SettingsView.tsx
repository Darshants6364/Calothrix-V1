import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useCalothrix } from '../../context/CalothrixContext';

interface SettingsViewProps {
  onBack: () => void;
}

export function SettingsView({ onBack }: SettingsViewProps) {
  const { userProfile, updateUserProfile, updateGoals, showToast } = useCalothrix();

  const measurementSystem =
    userProfile.units === 'imperial' ? 'Imperial (lb, oz)' : 'Metric (kg, ml)';

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface-page text-on-surface flex flex-col">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 backdrop-blur-md border-b border-outline-variant px-4 sm:px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2.5 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Profile"
            className="justify-self-start w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <h1 className="justify-self-center font-title text-base sm:text-lg font-semibold text-on-surface truncate max-w-full text-center">
            Settings
          </h1>

          <div className="justify-self-end w-10 h-10 shrink-0" aria-hidden="true" />
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
          {/* Units Section */}
          <section aria-label="Units" className="flex flex-col gap-1.5">
            <h2 className="font-title text-lg font-semibold text-on-surface">Units</h2>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <div className="px-4 py-3 min-h-[56px] flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-title text-[15px] font-semibold text-on-surface">
                    Measurement system
                  </span>
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    {measurementSystem}
                  </span>
                </div>
                <div
                  role="group"
                  aria-label="Measurement system"
                  className="inline-flex items-center p-1 rounded-full bg-surface-container-low border border-outline-variant shrink-0 max-w-full"
                >
                  <button
                    type="button"
                    aria-pressed={userProfile.units !== 'imperial'}
                    onClick={() => {
                      if (userProfile.units !== 'metric') {
                        updateUserProfile({ units: 'metric' });
                        updateGoals({ hydrationUnit: 'Milliliters (ml)' });
                        showToast('Measurement system: Metric (kg, ml)');
                      }
                    }}
                    className={`min-h-[38px] px-3.5 rounded-full font-label text-xs font-semibold transition-all duration-100 ${
                      userProfile.units !== 'imperial'
                        ? 'bg-primary text-on-primary shadow-xs'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    Metric
                  </button>
                  <button
                    type="button"
                    aria-pressed={userProfile.units === 'imperial'}
                    onClick={() => {
                      if (userProfile.units !== 'imperial') {
                        updateUserProfile({ units: 'imperial' });
                        updateGoals({ hydrationUnit: 'Fluid ounces (oz)' });
                        showToast('Measurement system: Imperial (lb, oz)');
                      }
                    }}
                    className={`min-h-[38px] px-3.5 rounded-full font-label text-xs font-semibold transition-all duration-100 ${
                      userProfile.units === 'imperial'
                        ? 'bg-primary text-on-primary shadow-xs'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    Imperial
                  </button>
                </div>
              </div>
            </div>
            <p className="px-1 font-body text-xs text-on-surface-variant">
              Used as the default unit when logging and updating body weight targets.
            </p>
          </section>
        </main>
      </div>
    </div>
  );
}
