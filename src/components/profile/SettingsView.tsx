import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useCalothrix } from '../../context/CalothrixContext';

interface SettingsViewProps {
  onBack: () => void;
}

export function SettingsView({ onBack }: SettingsViewProps) {
  const { userProfile, updateUserProfile, showToast } = useCalothrix();

  const measurementSystem =
    userProfile.units === 'imperial' ? 'Imperial (lb, oz)' : 'Metric (kg, ml)';

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface-page text-on-surface flex flex-col">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 backdrop-blur-md border-b border-outline-variant px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2.5 flex items-center justify-between gap-2">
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
          {/* Units Section */}
          <section aria-label="Units" className="flex flex-col gap-1.5">
            <h2 className="font-title text-lg font-semibold text-on-surface">Units</h2>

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
