import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, Check, ChevronDown, ChevronRight, Loader2, Lock, Users } from 'lucide-react';
import { useAndroidBackHandler, useCalothrix } from '../../context/CalothrixContext';
import type { UserProfile } from '../../types/calothrix';
import { exportTextData } from '../../utils/saveImage';

type ProfileVisibilityOption = NonNullable<UserProfile['profileVisibility']>;

const VISIBILITY_OPTIONS: Array<{
  value: ProfileVisibilityOption;
  label: string;
  description: string;
  icon: typeof Lock;
}> = [
  {
    value: 'Private',
    label: 'Private',
    description: 'Hidden from your trainer until changed',
    icon: Lock,
  },
  {
    value: 'Trainer only',
    label: 'Trainer only',
    description: 'Connected trainer can view shared data',
    icon: Users,
  },
];

interface PrivacyViewProps {
  onBack: () => void;
}

export function PrivacyView({ onBack }: PrivacyViewProps) {
  const {
    userProfile,
    updateUserProfile,
    goals,
    weightEntries,
    mealsByDate,
    waterDays,
    completedWorkoutsByDate,
    workoutPlan,
    outdoorSessions,
    trackedExercises,
    favoriteFoods,
    savedMeals,
    savedRecipes,
    customFoods,
    showToast,
    deleteAccount,
  } = useCalothrix();

  const [accountOptionsOpen, setAccountOptionsOpen] = useState(false);
  const [visibilityMenuOpen, setVisibilityMenuOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const visibilityDropdownRef = useRef<HTMLDivElement>(null);
  const visibilityTriggerRef = useRef<HTMLButtonElement>(null);

  useAndroidBackHandler(
    visibilityMenuOpen,
    () => {
      setVisibilityMenuOpen(false);
      return true;
    },
    9
  );

  useAndroidBackHandler(
    deleteModalOpen,
    () => {
      if (!deleting) setDeleteModalOpen(false);
      return true;
    },
    10
  );

  useEffect(() => {
    if (!visibilityMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        visibilityDropdownRef.current &&
        !visibilityDropdownRef.current.contains(e.target as Node)
      ) {
        setVisibilityMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setVisibilityMenuOpen(false);
        visibilityTriggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [visibilityMenuOpen]);

  useEffect(() => {
    if (!deleteModalOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) {
        e.stopPropagation();
        setDeleteModalOpen(false);
      }
    };
    window.addEventListener('keydown', onEsc, true);
    return () => window.removeEventListener('keydown', onEsc, true);
  }, [deleteModalOpen, deleting]);

  const shareNutritionWithTrainer = userProfile.shareNutritionWithTrainer ?? true;
  const shareWorkoutActivity = userProfile.shareWorkoutActivity ?? true;
  const shareProgressPhotosWithTrainer = userProfile.shareProgressPhotosWithTrainer ?? false;
  const profileVisibility: ProfileVisibilityOption =
    userProfile.profileVisibility ?? 'Trainer only';
  const selectedVisibility =
    VISIBILITY_OPTIONS.find((opt) => opt.value === profileVisibility) ?? VISIBILITY_OPTIONS[1];
  const SelectedVisibilityIcon = selectedVisibility.icon;

  const handleSelectVisibility = (option: ProfileVisibilityOption) => {
    setVisibilityMenuOpen(false);
    visibilityTriggerRef.current?.focus();
    if (profileVisibility !== option) {
      updateUserProfile({ profileVisibility: option });
      showToast(`Profile visibility: ${option}`);
    }
  };

  const toggleSwitch = (
    key:
      | 'shareNutritionWithTrainer'
      | 'shareWorkoutActivity'
      | 'shareProgressPhotosWithTrainer',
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
        mealsByDate,
        waterDays,
        completedWorkoutsByDate,
        workoutPlan,
        outdoorSessions,
        trackedExercises,
        favoriteFoods,
        savedMeals,
        savedRecipes,
        customFoods,
      };
      const result = await exportTextData({
        content: JSON.stringify(payload, null, 2),
        filename: 'calothrix-data-export.json',
        mimeType: 'application/json',
        title: 'Calothrix Data Export',
      });
      if (result === 'downloaded') {
        showToast('Data export downloaded');
      } else if (result === 'shared') {
        showToast('Data export ready to save');
      } else if (result === 'copied') {
        showToast('Data export JSON copied to clipboard');
      } else if (result === 'error') {
        showToast('Could not export data right now');
      }
    } catch {
      showToast('Could not export data right now');
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteAccount();
      setDeleteModalOpen(false);
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : 'Could not delete account right now. Please try again.'
      );
      setDeleting(false);
    }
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
            Privacy
          </h1>

          <div className="justify-self-end w-11 h-11 shrink-0" aria-hidden="true" />
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
          {/* Sharing Section */}
          <section aria-label="Sharing permissions" className="flex flex-col gap-1.5">
            <h2 className="font-title text-lg font-semibold text-on-surface">Sharing</h2>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-visible">
              <div className="px-4 py-3 min-h-[56px] flex items-center justify-between gap-4 rounded-t-[19px]">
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

              <div className="px-4 py-3 min-h-[56px] flex items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-[15px] font-semibold text-on-surface">
                    Share progress photos
                  </span>
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    Check-in photos for trainer progress comparison
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={shareProgressPhotosWithTrainer}
                  aria-label="Share progress photos"
                  onClick={() =>
                    toggleSwitch(
                      'shareProgressPhotosWithTrainer',
                      shareProgressPhotosWithTrainer,
                      'Share progress photos'
                    )
                  }
                  className={`relative w-11 h-6 rounded-full transition-colors duration-100 shrink-0 after:content-[''] after:absolute after:-inset-2.5 ${
                    shareProgressPhotosWithTrainer ? 'bg-primary' : 'bg-surface-container-high'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-surface transition-transform duration-100 ${
                      shareProgressPhotosWithTrainer ? 'translate-x-[22px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>
              </div>

              <div className="px-4 py-3 min-h-[56px] flex items-center justify-between gap-3 rounded-b-[19px]">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span
                    id="profile-visibility-label"
                    className="font-title text-[15px] font-semibold text-on-surface"
                  >
                    Profile visibility
                  </span>
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    Who can view your shared data
                  </span>
                </div>

                <div ref={visibilityDropdownRef} className="relative shrink-0">
                  <button
                    ref={visibilityTriggerRef}
                    type="button"
                    aria-labelledby="profile-visibility-label"
                    aria-haspopup="listbox"
                    aria-expanded={visibilityMenuOpen}
                    aria-controls="profile-visibility-listbox"
                    onClick={() => setVisibilityMenuOpen((prev) => !prev)}
                    className={`min-h-[44px] pl-3 pr-2.5 rounded-[14px] border inline-flex items-center gap-2 font-label text-xs font-semibold whitespace-nowrap transition-all duration-150 active:scale-[0.98] ${
                      visibilityMenuOpen
                        ? 'bg-surface border-primary/40 ring-4 ring-primary/5 text-on-surface shadow-xs'
                        : 'bg-surface-container-low border-outline-variant text-on-surface hover:bg-surface-container hover:border-outline/40'
                    }`}
                  >
                    <SelectedVisibilityIcon
                      className="w-3.5 h-3.5 text-on-surface-variant shrink-0"
                      aria-hidden="true"
                    />
                    <span>{selectedVisibility.label}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-on-surface-variant shrink-0 transition-transform duration-200 ${
                        visibilityMenuOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  <AnimatePresence>
                    {visibilityMenuOpen && (
                      <motion.div
                        id="profile-visibility-listbox"
                        role="listbox"
                        aria-labelledby="profile-visibility-label"
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.97 }}
                        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute right-0 top-[calc(100%+8px)] z-30 w-64 max-w-[calc(100vw-2.5rem)] origin-top-right rounded-[18px] bg-surface border border-outline-variant p-1.5 shadow-[0_14px_34px_-10px_rgba(20,22,25,0.16),0_4px_12px_-4px_rgba(20,22,25,0.06)] flex flex-col gap-0.5"
                      >
                        {VISIBILITY_OPTIONS.map((option) => {
                          const OptionIcon = option.icon;
                          const selected = profileVisibility === option.value;
                          return (
                            <button
                              key={option.value}
                              type="button"
                              role="option"
                              aria-selected={selected}
                              onClick={() => handleSelectVisibility(option.value)}
                              className={`w-full min-h-[54px] px-2.5 py-2 rounded-[13px] flex items-center gap-2.5 text-left transition-colors duration-100 ${
                                selected
                                  ? 'bg-surface-container-low text-on-surface'
                                  : 'text-on-surface hover:bg-surface-container-low/70'
                              }`}
                            >
                              <span
                                className={`w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0 transition-colors duration-100 ${
                                  selected
                                    ? 'bg-primary text-on-primary shadow-xs'
                                    : 'bg-surface-container text-on-surface-variant'
                                }`}
                              >
                                <OptionIcon className="w-4 h-4" aria-hidden="true" />
                              </span>
                              <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                                <span className="font-title text-[13px] font-semibold leading-tight text-on-surface">
                                  {option.label}
                                </span>
                                <span className="font-label text-[11px] font-medium leading-tight text-on-surface-variant">
                                  {option.description}
                                </span>
                              </span>
                              <Check
                                className={`w-4 h-4 text-primary shrink-0 transition-opacity duration-100 ${
                                  selected ? 'opacity-100' : 'opacity-0'
                                }`}
                                aria-hidden="true"
                              />
                            </button>
                          );
                        })}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
            {profileVisibility === 'Private' && (
              <p className="px-1 font-label text-xs text-on-surface-variant">
                Profile visibility is Private, so your trainer cannot view shared logs or progress photos until switched to Trainer only.
              </p>
            )}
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

          <div className="mt-auto pt-4 flex flex-col items-center gap-1">
            <button
              type="button"
              aria-expanded={accountOptionsOpen}
              onClick={() => setAccountOptionsOpen((prev) => !prev)}
              className="min-h-[44px] font-label text-[11px] font-medium text-on-surface-variant/75 hover:text-on-surface-variant py-2 px-3 transition-colors inline-flex items-center justify-center"
            >
              Manage account
            </button>
            {accountOptionsOpen && (
              <button
                type="button"
                onClick={() => {
                  setDeleteError(null);
                  setDeleteModalOpen(true);
                }}
                className="min-h-[44px] font-label text-xs font-medium text-on-surface-variant hover:text-brand-coral py-2 px-3 transition-colors inline-flex items-center justify-center"
              >
                Request account deletion
              </button>
            )}
          </div>
        </main>
      </div>

      {deleteModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-account-title"
          onClick={() => {
            if (!deleting) setDeleteModalOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4 border border-outline-variant shadow-2xl"
          >
            <div className="flex flex-col gap-1.5">
              <h2
                id="delete-account-title"
                className="font-headline text-xl font-bold text-on-surface"
              >
                Delete your Calothrix account?
              </h2>
              <p className="font-body text-sm text-on-surface-variant leading-relaxed">
                This permanently deletes your profile, nutrition logs, hydration history, weight
                entries, workouts, uploaded photos, and any trainer connections. This cannot be
                undone.
              </p>
            </div>

            {deleteError && (
              <p className="rounded-xl bg-brand-coral/10 border border-brand-coral/30 px-3 py-2 font-body text-xs text-brand-coral">
                {deleteError}
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteModalOpen(false)}
                className="flex-1 min-h-12 px-4 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-sm font-semibold hover:bg-surface-container-low disabled:opacity-50"
              >
                Keep account
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDeleteAccount()}
                className="flex-1 min-h-12 px-4 rounded-full bg-brand-coral text-white font-label text-sm font-semibold inline-flex items-center justify-center gap-2 hover:brightness-95 active:scale-[0.98] disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{deleting ? 'Deleting...' : 'Delete permanently'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
