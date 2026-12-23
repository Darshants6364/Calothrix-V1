import React from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { useCalothrix } from '../../context/CalothrixContext';
import type { UserProfile } from '../../types/calothrix';

interface PrivacyViewProps {
  onBack: () => void;
}

export function PrivacyView({ onBack }: PrivacyViewProps) {
  const { userProfile, updateUserProfile, goals, weightEntries, showToast } = useCalothrix();

  const shareNutritionWithTrainer = userProfile.shareNutritionWithTrainer ?? true;
  const shareWorkoutActivity = userProfile.shareWorkoutActivity ?? true;
  const profileVisibility = userProfile.profileVisibility ?? 'Trainer only';
  const usageAnalytics = userProfile.usageAnalytics ?? false;

  const toggleSwitch = (
    key: 'shareNutritionWithTrainer' | 'shareWorkoutActivity' | 'usageAnalytics',
    current: boolean,
    label: string
  ) => {
    const next = !current;
    updateUserProfile({ [key]: next });
    showToast(`${label} ${next ? 'enabled' : 'disabled'}`);
  };

  const handleExportData = () => {
    showToast('Preparing your data export...');
    try {
      const payload = {
        exportedAt: new Date().toISOString(),
        userProfile,
        goals,
        weightEntries,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'calothrix-data-export.json';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch {
      // Fallback already shows toast
    }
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

          <h1 className="font-title text-lg font-semibold text-on-surface">Privacy</h1>

          <div className="w-10 h-10 shrink-0" aria-hidden="true" />
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
          {/* Sharing Section */}
          <section aria-label="Sharing permissions" className="flex flex-col gap-1.5">
            <h2 className="font-title text-lg font-semibold text-on-surface">Sharing</h2>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-[15px] font-semibold text-on-surface">
                    Share nutrition with trainer
                  </span>
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    Daily calories and macro logs
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={shareNutritionWithTrainer}
                  aria-label="Share nutrition with trainer"
                  onClick={() =>
                    toggleSwitch(
                      'shareNutritionWithTrainer',
                      shareNutritionWithTrainer,
                      'Share nutrition with trainer'
                    )
                  }
                  className={`relative w-11 h-6 rounded-full transition-colors duration-100 shrink-0 ${
                    shareNutritionWithTrainer ? 'bg-primary' : 'bg-surface-container-high'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-surface transition-transform duration-100 ${
                      shareNutritionWithTrainer ? 'translate-x-[22px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-[15px] font-semibold text-on-surface">
                    Share workout activity
                  </span>
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    Completed sessions and streaks
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={shareWorkoutActivity}
                  aria-label="Share workout activity"
                  onClick={() =>
                    toggleSwitch(
                      'shareWorkoutActivity',
                      shareWorkoutActivity,
                      'Share workout activity'
                    )
                  }
                  className={`relative w-11 h-6 rounded-full transition-colors duration-100 shrink-0 ${
                    shareWorkoutActivity ? 'bg-primary' : 'bg-surface-container-high'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-surface transition-transform duration-100 ${
                      shareWorkoutActivity ? 'translate-x-[22px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="font-title text-[15px] font-semibold text-on-surface shrink-0">
                  Profile visibility
                </span>
                <select
                  value={profileVisibility}
                  onChange={(e) => {
                    const value = e.target.value as NonNullable<UserProfile['profileVisibility']>;
                    updateUserProfile({ profileVisibility: value });
                    showToast(`Profile visibility: ${value}`);
                  }}
                  aria-label="Profile visibility"
                  className="min-w-0 max-w-[55%] truncate font-title text-[15px] font-semibold text-on-surface-variant bg-transparent border-0 text-right pr-6 py-0 focus:ring-0 focus:outline-none cursor-pointer"
                >
                  <option value="Private">Private</option>
                  <option value="Trainer only">Trainer only</option>
                </select>
              </div>
            </div>
          </section>

          {/* Data & Permissions Section */}
          <section aria-label="Data and permissions" className="flex flex-col gap-1.5">
            <h2 className="font-title text-lg font-semibold text-on-surface">
              Data &amp; permissions
            </h2>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Health data access
                </span>
                <span className="font-label text-xs font-semibold text-brand-green">Allowed</span>
              </div>

              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Usage analytics
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={usageAnalytics}
                  aria-label="Usage analytics"
                  onClick={() =>
                    toggleSwitch('usageAnalytics', usageAnalytics, 'Usage analytics')
                  }
                  className={`relative w-11 h-6 rounded-full transition-colors duration-100 shrink-0 ${
                    usageAnalytics ? 'bg-primary' : 'bg-surface-container-high'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-surface transition-transform duration-100 ${
                      usageAnalytics ? 'translate-x-[22px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>
              </div>

              <button
                type="button"
                onClick={handleExportData}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
              >
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Download my data
                </span>
                <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
