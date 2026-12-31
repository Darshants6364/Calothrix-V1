import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Camera, ShieldCheck, X } from 'lucide-react';
import { useAndroidBackHandler, useCalothrix } from '../../context/CalothrixContext';
import { TrainerAvatar } from '../TrainerAvatar';

function cleanCoachName(name: string): string {
  const cleaned = name.replace(/^Coach\s+/i, '').trim();
  return cleaned || name || 'Your trainer';
}

export function TrainerPhotoRequestModal() {
  const {
    pendingTrainerConsent,
    pendingPhotoRequest,
    respondToPhotoRequest,
  } = useCalothrix();

  const [busy, setBusy] = useState(false);

  const visible = Boolean(pendingPhotoRequest && !pendingTrainerConsent);

  const handleDecision = async (decision: 'allow' | 'decline' | 'manage') => {
    if (busy || !pendingPhotoRequest) return;
    setBusy(true);
    try {
      await respondToPhotoRequest(decision);
    } finally {
      setBusy(false);
    }
  };

  useAndroidBackHandler(
    visible && !busy,
    () => {
      void handleDecision('decline');
      return true;
    },
    15
  );

  useEffect(() => {
    if (!visible || busy) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        void handleDecision('decline');
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [visible, busy, pendingPhotoRequest]);

  const coachName = pendingPhotoRequest ? cleanCoachName(pendingPhotoRequest.coachName) : '';

  return (
    <AnimatePresence>
      {visible && pendingPhotoRequest && (
        <motion.div
          key="photo-request-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="photo-request-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-5"
        >
          <motion.div
            key="photo-request-card"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-[28px] bg-surface border border-outline-variant p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl flex flex-col gap-4 relative"
          >
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDecision('decline')}
              aria-label="Keep progress photos private"
              className="absolute top-4 right-4 w-11 h-11 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="flex flex-col items-center text-center gap-3 pt-2">
              <div className="relative">
                <TrainerAvatar
                  name={coachName}
                  initials={pendingPhotoRequest.coachInitials}
                  avatarUrl={pendingPhotoRequest.coachAvatarUrl}
                  className="w-16 h-16 rounded-full"
                  textClassName="font-headline text-lg font-bold"
                />
                <span
                  aria-hidden="true"
                  className="w-7 h-7 rounded-full bg-brand-lime text-primary border-2 border-surface flex items-center justify-center absolute -bottom-0.5 -right-0.5"
                >
                  <Camera className="w-3.5 h-3.5" />
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <h2
                  id="photo-request-title"
                  className="font-headline text-[20px] leading-[26px] font-bold text-on-surface text-balance"
                >
                  {coachName} requested progress photo access
                </h2>
                <p className="font-body text-sm leading-5 text-on-surface-variant text-pretty">
                  Allow {coachName} to view your weight check-in progress photos to compare visual
                  changes over time. You can turn photo visibility on or off anytime in Profile →
                  Privacy.
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-surface-container-low border border-outline-variant px-3.5 py-2.5 flex items-center gap-2.5 text-left">
              <ShieldCheck className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
              <span className="font-label text-xs font-medium text-on-surface-variant leading-4">
                Your photos stay encrypted and private to only you and {coachName} while enabled.
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDecision('decline')}
                className="h-11 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-sm font-semibold hover:bg-surface-container-low active:scale-[0.98] transition-all disabled:opacity-60"
              >
                Keep private
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDecision('allow')}
                className="h-11 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.98] transition-all disabled:opacity-60"
              >
                {busy ? 'Saving…' : 'Allow access'}
              </button>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDecision('manage')}
              className="min-h-11 -mt-1 font-label text-xs font-semibold text-on-surface-variant hover:text-on-surface transition-colors"
            >
              Manage visibility in Privacy
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
