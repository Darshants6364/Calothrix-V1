import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, Dumbbell, ShieldCheck, Utensils } from 'lucide-react';
import { useAndroidBackHandler, useCalothrix } from '../../context/CalothrixContext';

export function TrainerSharingConsentModal() {
  const {
    trainerConnected,
    trainerProfile,
    userProfile,
    pendingTrainerConsent,
    resolveTrainerConsent,
  } = useCalothrix();

  const [shareNutrition, setShareNutrition] = useState(true);
  const [shareWorkouts, setShareWorkouts] = useState(true);
  const [shareProgressPhotos, setShareProgressPhotos] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!pendingTrainerConsent) return;
    setShareNutrition(userProfile.shareNutritionWithTrainer ?? true);
    setShareWorkouts(userProfile.shareWorkoutActivity ?? true);
    setShareProgressPhotos(userProfile.shareProgressPhotosWithTrainer ?? false);
  }, [
    pendingTrainerConsent,
    userProfile.shareNutritionWithTrainer,
    userProfile.shareWorkoutActivity,
    userProfile.shareProgressPhotosWithTrainer,
  ]);

  const coachName = trainerProfile.name.replace(/^Coach\s+/i, '').trim() || trainerProfile.name;

  const anySelected = shareNutrition || shareWorkouts || shareProgressPhotos;

  const handleSave = async (allowSharing: boolean) => {
    if (saving) return;
    setSaving(true);
    try {
      await resolveTrainerConsent({
        allowSharing: allowSharing && anySelected,
        shareNutrition: allowSharing ? shareNutrition : false,
        shareWorkouts: allowSharing ? shareWorkouts : false,
        shareProgressPhotos: allowSharing ? shareProgressPhotos : false,
      });
    } finally {
      setSaving(false);
    }
  };

  useAndroidBackHandler(
    Boolean(pendingTrainerConsent && trainerConnected && !saving),
    () => {
      void handleSave(false);
      return true;
    },
    15
  );

  return (
    <AnimatePresence>
      {pendingTrainerConsent && trainerConnected && (
        <motion.div
          key="trainer-consent-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="trainer-consent-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-5"
        >
          <motion.div
            key="trainer-consent-card"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-[28px] bg-surface border border-outline-variant p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl flex flex-col gap-4"
          >
            <div className="flex flex-col gap-2">
              <div className="w-11 h-11 rounded-full bg-brand-lime/25 border border-outline-variant flex items-center justify-center text-primary">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <h2
                id="trainer-consent-title"
                className="font-headline text-[20px] leading-[26px] font-bold text-on-surface"
              >
                Share your data with {coachName}?
              </h2>
              <p className="font-body text-sm leading-5 text-on-surface-variant">
                Allow your trainer to see what you log so they can review your progress and tailor
                your plans. You can change this anytime in Profile → Privacy.
              </p>
            </div>

            <div className="rounded-[20px] bg-surface-container-low border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <button
                type="button"
                role="switch"
                aria-checked={shareNutrition}
                onClick={() => setShareNutrition((prev) => !prev)}
                className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface shrink-0">
                    <Utensils className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-sm font-semibold text-on-surface">
                      Nutrition &amp; body logs
                    </span>
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      Meals, calories, macros, water &amp; weight
                    </span>
                  </div>
                </div>
                <span
                  className={`relative w-11 h-6 rounded-full transition-colors duration-100 shrink-0 ${
                    shareNutrition ? 'bg-primary' : 'bg-surface-container-high'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 mt-0.5 rounded-full bg-surface transition-transform duration-100 ${
                      shareNutrition ? 'translate-x-[22px]' : 'translate-x-[2px]'
                    }`}
                  />
                </span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={shareWorkouts}
                onClick={() => setShareWorkouts((prev) => !prev)}
                className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface shrink-0">
                    <Dumbbell className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-sm font-semibold text-on-surface">
                      Workouts &amp; progress
                    </span>
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      Completed sessions, plan &amp; exercise logs
                    </span>
                  </div>
                </div>
                <span
                  className={`relative w-11 h-6 rounded-full transition-colors duration-100 shrink-0 ${
                    shareWorkouts ? 'bg-primary' : 'bg-surface-container-high'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 mt-0.5 rounded-full bg-surface transition-transform duration-100 ${
                      shareWorkouts ? 'translate-x-[22px]' : 'translate-x-[2px]'
                    }`}
                  />
                </span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={shareProgressPhotos}
                onClick={() => setShareProgressPhotos((prev) => !prev)}
                className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface shrink-0">
                    <Camera className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-sm font-semibold text-on-surface">
                      Progress photos
                    </span>
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      Check-in photos for visual comparison
                    </span>
                  </div>
                </div>
                <span
                  className={`relative w-11 h-6 rounded-full transition-colors duration-100 shrink-0 ${
                    shareProgressPhotos ? 'bg-primary' : 'bg-surface-container-high'
                  }`}
                >
                  <span
                    className={`block w-5 h-5 mt-0.5 rounded-full bg-surface transition-transform duration-100 ${
                      shareProgressPhotos ? 'translate-x-[22px]' : 'translate-x-[2px]'
                    }`}
                  />
                </span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave(false)}
                className="h-11 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-sm font-semibold hover:bg-surface-container-low active:scale-[0.98] transition-all disabled:opacity-60"
              >
                Keep private
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave(true)}
                className="h-11 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.98] transition-all disabled:opacity-60"
              >
                {saving
                  ? 'Saving…'
                  : anySelected
                  ? 'Share data'
                  : 'Keep private'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
