import React from 'react';
import { ArrowLeft, ChevronRight } from 'lucide-react';
import { useCalothrix } from '../../context/CalothrixContext';
import type { UserProfile } from '../../types/calothrix';
import { isIosDevice, triggerBlobDownload } from '../../utils/saveImage';

interface PrivacyViewProps {
  onBack: () => void;
}

export function PrivacyView({ onBack }: PrivacyViewProps) {
  const { userProfile, updateUserProfile, goals, weightEntries, showToast } = useCalothrix();

  const shareNutritionWithTrainer = userProfile.shareNutritionWithTrainer ?? true;
  const shareWorkoutActivity = userProfile.shareWorkoutActivity ?? true;
  const profileVisibility = userProfile.profileVisibility ?? 'Trainer only';

  const toggleSwitch = (
    key: 'shareNutritionWithTrainer' | 'shareWorkoutActivity',
    current: boolean,
    label: string
  ) => {
    const next = !current;
    updateUserProfile({ [key]: next });
    showToast(`${label} ${next ? 'enabled' : 'disabled'}`);
  };

  const handleExportData = async () => {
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
      const filename = 'calothrix-data-export.json';

      if (isIosDevice() && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        const file = new File([blob], filename, { type: 'application/json' });
        const canShareFile =
          typeof navigator.canShare === 'function' ? navigator.canShare({ files: [file] }) : false;
        if (canShareFile) {
          try {
            await navigator.share({ files: [file], title: 'Calothrix Data Export' });
            showToast('Data export ready to save');
            return;
          } catch (err) {
            if (err instanceof DOMException && err.name === 'AbortError') return;
          }
        }
      }

      if (triggerBlobDownload(blob, filename)) {
        showToast('Data export downloaded');
      } else {
        showToast('Could not export data right now');
      }
    } catch {
      showToast('Could not export data right now');
    }
  };

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface-page text-on-surface flex flex-col">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 backdrop-blur-md border-b border-outline-variant px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Profile"
            className="justify-self-start w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <h1 className="justify-self-center font-title text-lg font-semibold text-on-surface">
            Privacy
          </h1>

          <div className="justify-self-end w-10 h-10 shrink-0" aria-hidden="true" />
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
          {/* Sharing Section */}
          <section aria-label="Sharing permissions" className="flex flex-col gap-1.5">
            <h2 className="font-title text-lg font-semibold text-on-surface">Sharing</h2>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <div className="px-4 py-3 min-h-[56px] flex items-center justify-between gap-4">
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
                  className={`relative w-11 h-6 rounded-full transition-colors duration-100 shrink-0 after:content-[''] after:absolute after:-inset-2.5 ${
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

              <div className="px-4 py-3 min-h-[56px] flex items-center justify-between gap-4">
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
                  className={`relative w-11 h-6 rounded-full transition-colors duration-100 shrink-0 after:content-[''] after:absolute after:-inset-2.5 ${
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

              <div className="px-4 py-3 min-h-[56px] flex flex-wrap items-center justify-between gap-2.5">
                <span className="font-title text-[15px] font-semibold text-on-surface min-w-0">
                  Profile visibility
                </span>
                <div
                  role="group"
                  aria-label="Profile visibility"
                  className="inline-flex items-center p-1 rounded-full bg-surface-container-low border border-outline-variant shrink-0 max-w-full"
                >
                  {(['Private', 'Trainer only'] as NonNullable<
                    UserProfile['profileVisibility']
                  >[]).map((option) => {
                    const active = profileVisibility === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          if (!active) {
                            updateUserProfile({ profileVisibility: option });
                            showToast(`Profile visibility: ${option}`);
                          }
                        }}
                        className={`min-h-[36px] px-3 rounded-full font-label text-xs font-semibold whitespace-nowrap transition-all duration-100 ${
                          active
                            ? 'bg-primary text-on-primary shadow-xs'
                            : 'text-on-surface-variant hover:text-on-surface'
                        }`}
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Data Section */}
          <section aria-label="Data" className="flex flex-col gap-1.5">
            <h2 className="font-title text-lg font-semibold text-on-surface">Data</h2>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <button
                type="button"
                onClick={handleExportData}
                className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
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
