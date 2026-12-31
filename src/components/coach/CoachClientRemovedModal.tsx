import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { UserMinus, X } from 'lucide-react';
import { useAndroidBackHandler } from '../../context/CalothrixContext';
import { TrainerAvatar } from '../TrainerAvatar';

export interface RemovedClientNotice {
  coachId: string;
  userId: string;
  userName: string;
  userInitials: string;
  avatarUrl?: string;
  inquiryId?: string;
  removedAtISO: string;
}

export function CoachClientRemovedModal({
  notice,
  onDismiss,
}: {
  notice: RemovedClientNotice | null;
  onDismiss: () => void;
}) {
  useAndroidBackHandler(
    Boolean(notice),
    () => {
      onDismiss();
      return true;
    },
    15
  );

  useEffect(() => {
    if (!notice) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [notice, onDismiss]);

  const displayName = notice?.userName?.trim() || 'Client';

  return (
    <AnimatePresence>
      {notice && (
        <motion.div
          key="coach-client-removed-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="coach-client-removed-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onDismiss}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-5"
        >
          <motion.div
            key="coach-client-removed-card"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-[28px] bg-surface border border-outline-variant p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl flex flex-col gap-4 relative"
          >
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Close"
              className="absolute top-4 right-4 w-11 h-11 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="flex flex-col items-center text-center gap-3 pt-2">
              <div className="relative">
                <TrainerAvatar
                  name={displayName}
                  initials={notice.userInitials}
                  avatarUrl={notice.avatarUrl}
                  className="w-16 h-16 rounded-full"
                  textClassName="font-headline text-lg font-bold"
                />
                <span
                  aria-hidden="true"
                  className="w-6 h-6 rounded-full bg-surface-container-low text-brand-coral border-2 border-surface flex items-center justify-center absolute -bottom-0.5 -right-0.5"
                >
                  <UserMinus className="w-3 h-3" />
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <h2
                  id="coach-client-removed-title"
                  className="font-headline text-[20px] leading-[26px] font-bold text-on-surface text-balance"
                >
                  Client exited
                </h2>
                <p className="font-body text-sm leading-5 text-on-surface-variant text-pretty">
                  {displayName} exited and disconnected as your client. They have been removed from your active client list.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onDismiss}
              className="w-full h-11 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.98] transition-all"
            >
              OK
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
