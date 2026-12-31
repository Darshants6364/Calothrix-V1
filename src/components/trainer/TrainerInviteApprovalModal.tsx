import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Sparkles, X } from 'lucide-react';
import { useAndroidBackHandler, useCalothrix } from '../../context/CalothrixContext';
import {
  getInitialsFromName,
  isPendingUserApprovalStatus,
  listCoachingInquiries,
  listPublicCoachesMap,
  markCoachThreadRead,
  PUBLIC_CATALOG_EVENT,
} from '../../services/publicCatalogService';
import type { PublicCoachProfile, PublicCoachingInquiry } from '../../types/coach';
import { TrainerAvatar } from '../TrainerAvatar';

function cleanCoachName(name: string): string {
  const cleaned = name.replace(/^Coach\s+/i, '').trim();
  return cleaned || name || 'Coach';
}

export function TrainerInviteApprovalModal() {
  const {
    userId,
    userProfile,
    trainerConnected,
    trainerProfile,
    pendingTrainerConsent,
    approveTrainer,
    declineTrainerInvite,
  } = useCalothrix();

  const currentUserId = userId || userProfile.email?.trim().toLowerCase() || 'member-local';

  const [inquiries, setInquiries] = useState<PublicCoachingInquiry[]>([]);
  const [coachesMap, setCoachesMap] = useState<Record<string, PublicCoachProfile>>({});
  const [snoozedIds, setSnoozedIds] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const [inqList, coaches] = await Promise.all([
        listCoachingInquiries(currentUserId, 'user'),
        listPublicCoachesMap(),
      ]);
      if (!active) return;
      setInquiries(inqList);
      setCoachesMap(coaches);
    };
    void load();
    const intervalId = window.setInterval(() => void load(), 10000);
    const onCatalog = () => void load();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    window.addEventListener(PUBLIC_CATALOG_EVENT, onCatalog);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener(PUBLIC_CATALOG_EVENT, onCatalog);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [currentUserId, trainerConnected]);

  const activeInvite = useMemo(() => {
    return (
      inquiries.find(
        (inq) =>
          isPendingUserApprovalStatus(inq.status) &&
          (!trainerConnected || trainerProfile.id !== inq.coachId) &&
          !snoozedIds[inq.id]
      ) ?? null
    );
  }, [inquiries, snoozedIds, trainerConnected, trainerProfile.id]);

  const visible = Boolean(activeInvite && !pendingTrainerConsent);

  useEffect(() => {
    if (!visible || busy || !activeInvite) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSnoozedIds((prev) => ({ ...prev, [activeInvite.id]: true }));
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [visible, busy, activeInvite]);

  const coachProfile = activeInvite ? coachesMap[activeInvite.coachId] : undefined;
  const coachName = activeInvite
    ? cleanCoachName(coachProfile?.name || activeInvite.coachName)
    : '';
  const coachInitials = activeInvite
    ? coachProfile?.initials || getInitialsFromName(coachName)
    : 'C';
  const currentCoachName = cleanCoachName(trainerProfile.name);
  const isSwitch = Boolean(trainerConnected && activeInvite && trainerProfile.id !== activeInvite.coachId);

  const handleAccept = async () => {
    if (!activeInvite || busy) return;
    setBusy(true);
    try {
      const ok = await approveTrainer(activeInvite.coachId, coachName);
      if (ok) {
        markCoachThreadRead(currentUserId, activeInvite.coachId, new Date().toISOString());
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDecline = async () => {
    if (!activeInvite || busy) return;
    setBusy(true);
    try {
      await declineTrainerInvite(activeInvite.coachId, coachName);
      markCoachThreadRead(currentUserId, activeInvite.coachId, new Date().toISOString());
    } finally {
      setBusy(false);
    }
  };

  const handleSnooze = () => {
    if (!activeInvite || busy) return;
    setSnoozedIds((prev) => ({ ...prev, [activeInvite.id]: true }));
  };

  useAndroidBackHandler(
    visible && !busy,
    () => {
      handleSnooze();
      return true;
    },
    15
  );

  return (
    <AnimatePresence>
      {visible && activeInvite && (
        <motion.div
          key="trainer-invite-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="trainer-invite-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4 sm:p-5"
        >
          <motion.div
            key="trainer-invite-card"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-[28px] bg-surface border border-outline-variant p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl flex flex-col gap-4 relative"
          >
            <button
              type="button"
              disabled={busy}
              onClick={handleSnooze}
              aria-label="Decide later"
              className="absolute top-4 right-4 w-11 h-11 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="flex flex-col items-center text-center gap-3 pt-2">
              <div className="relative">
                <TrainerAvatar
                  name={coachName}
                  initials={coachInitials}
                  avatarUrl={coachProfile?.avatarUrl}
                  className="w-16 h-16 rounded-full"
                  textClassName="font-headline text-lg font-bold"
                />
                <span
                  aria-hidden="true"
                  className="w-6 h-6 rounded-full bg-brand-lime text-primary border-2 border-surface flex items-center justify-center absolute -bottom-0.5 -right-0.5"
                >
                  <Sparkles className="w-3 h-3" />
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <h2
                  id="trainer-invite-title"
                  className="font-headline text-[20px] leading-[26px] font-bold text-on-surface text-balance"
                >
                  {isSwitch
                    ? `Switch to ${coachName}?`
                    : `${coachName} sent you an invite`}
                </h2>
                <p className="font-body text-sm leading-5 text-on-surface-variant text-pretty">
                  {isSwitch
                    ? `${coachName} accepted your coaching request. Accepting moves your active meal and workout plans from ${currentCoachName} while keeping your logs saved.`
                    : `${coachName} accepted your coaching request. Accept to connect and receive personalized meal and workout plans.`}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDecline()}
                className="h-11 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-sm font-semibold hover:bg-surface-container-low active:scale-[0.98] transition-all disabled:opacity-60"
              >
                Decline
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleAccept()}
                className="h-11 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.98] transition-all disabled:opacity-60"
              >
                {busy ? 'Connecting…' : isSwitch ? 'Switch & Accept' : 'Accept Invite'}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
