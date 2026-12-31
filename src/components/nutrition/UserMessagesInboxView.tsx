import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronRight,
  MessageCircle,
  Search,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useAndroidBackHandler, useCalothrix } from '../../context/CalothrixContext';
import {
  getInboxReadMap,
  getInitialsFromName,
  getLocalInquiriesForUser,
  getLocalPublicCoachesMap,
  isActiveCoachChatUnread,
  isInquiryUnread,
  isPendingUserApprovalStatus,
  listCoachingInquiries,
  listPublicCoachesMap,
  markCoachThreadRead,
  PUBLIC_CATALOG_EVENT,
  sendCoachingInquiryMessage,
} from '../../services/publicCatalogService';
import {
  errorText,
  listMessages,
  sendMessage,
  type RemoteMessage,
} from '../../services/supabase';
import type { PublicCoachProfile, PublicCoachingInquiry } from '../../types/coach';
import { isUuid, parseActivityMessage } from '../../utils/activityFeed';
import { formatShortDateNoComma, formatShortDateTimeNoComma } from '../../utils/units';
import { TrainerAvatar } from '../TrainerAvatar';
import { CoachMessagesView } from '../trainer/CoachMessagesView';
import { CoachInquiryChatPage } from './CoachInquiryChatPage';

interface UserMessagesInboxViewProps {
  open: boolean;
  onBack: () => void;
  onBrowseRecipes: () => void;
}

function getCleanName(name: string): string {
  const cleaned = name.replace(/^Coach\s+/i, '').trim();
  return cleaned || name || 'Coach';
}

function formatInboxTimestamp(iso?: string): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  if (dt >= todayStart) {
    return formatShortDateTimeNoComma(dt);
  }
  return formatShortDateNoComma(dt);
}

function summarizeActiveMessage(row: RemoteMessage): string {
  const event = parseActivityMessage(row.body);
  if (event) {
    if (event.kind === 'recipe') return `Shared recipe: ${event.title}`;
    if (event.kind === 'nutrition') return `Updated nutrition plan: ${event.title}`;
    if (event.kind === 'workout') return `Updated workout: ${event.title}`;
    if (event.kind === 'schedule') return `Schedule updated: ${event.title}`;
    if (event.kind === 'client-recipe') return `Logged ${event.title}`;
    if (event.kind === 'client-workout') return `Completed ${event.title}`;
    return event.title || 'Coach update';
  }
  return row.body;
}

export function UserMessagesInboxView({
  open,
  onBack,
  onBrowseRecipes,
}: UserMessagesInboxViewProps) {
  const {
    userId,
    userProfile,
    trainerConnected,
    trainerProfile,
    trainerRecipes,
    trainerWorkoutPlan,
    trainerWorkoutNote,
    approveTrainer,
    navigateTo,
    showToast,
  } = useCalothrix();

  const currentUserId = userId || userProfile.email?.trim().toLowerCase() || 'member-local';
  const currentUserName = userProfile.name?.trim() || 'Member';
  const currentUserInitials = getInitialsFromName(currentUserName);

  const [inquiries, setInquiries] = useState<PublicCoachingInquiry[]>(() =>
    getLocalInquiriesForUser(currentUserId)
  );
  const [coachesMap, setCoachesMap] = useState<Record<string, PublicCoachProfile>>(() =>
    getLocalPublicCoachesMap()
  );
  const [activeCoachMessages, setActiveCoachMessages] = useState<RemoteMessage[]>([]);
  const [readMap, setReadMap] = useState<Record<string, string>>(() =>
    getInboxReadMap(currentUserId)
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCoachChatOpen, setActiveCoachChatOpen] = useState(false);
  const [activeInquiryCoachId, setActiveInquiryCoachId] = useState<string | null>(null);

  const hasSubChatOpen = activeCoachChatOpen || Boolean(activeInquiryCoachId);

  useAndroidBackHandler(
    open && !hasSubChatOpen,
    () => {
      onBack();
      return true;
    },
    -10
  );
  useAndroidBackHandler(
    open && activeCoachChatOpen,
    () => {
      setActiveCoachChatOpen(false);
      return true;
    },
    0
  );

  useEffect(() => {
    if (!open) {
      setActiveCoachChatOpen(false);
      setActiveInquiryCoachId(null);
      setSearchQuery('');
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !hasSubChatOpen) {
        onBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, hasSubChatOpen, onBack]);

  const refreshInbox = useCallback(async () => {
    setReadMap(getInboxReadMap(currentUserId));
    const [inqList, coaches, remoteMsgs] = await Promise.all([
      listCoachingInquiries(currentUserId, 'user'),
      listPublicCoachesMap(),
      trainerConnected && isUuid(currentUserId) && isUuid(trainerProfile.id)
        ? listMessages(currentUserId, 'client').catch(() => [] as RemoteMessage[])
        : Promise.resolve([] as RemoteMessage[]),
    ]);
    setInquiries(inqList);
    setCoachesMap(coaches);
    if (remoteMsgs.length > 0 || !trainerConnected) {
      setActiveCoachMessages(remoteMsgs);
    }
  }, [currentUserId, trainerConnected, trainerProfile.id]);

  useEffect(() => {
    if (!open) return;
    void refreshInbox();
    const intervalId = window.setInterval(() => {
      void refreshInbox();
    }, 8000);
    const onCatalog = () => void refreshInbox();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refreshInbox();
    };
    const onOnline = () => void refreshInbox();
    window.addEventListener(PUBLIC_CATALOG_EVENT, onCatalog);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener(PUBLIC_CATALOG_EVENT, onCatalog);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [open, refreshInbox]);

  const activeCoachMatchingInquiry = useMemo(() => {
    if (!trainerConnected || !trainerProfile.id) return null;
    return inquiries.find((inq) => inq.coachId === trainerProfile.id) ?? null;
  }, [inquiries, trainerConnected, trainerProfile.id]);

  const activeCoachSummary = useMemo(() => {
    if (!trainerConnected || !trainerProfile.id) return null;
    const coachRows = activeCoachMessages.filter((r) => r.coach_id === trainerProfile.id);
    const latestRemote = coachRows[coachRows.length - 1] ?? null;
    const latestIncomingRemote = [...coachRows]
      .reverse()
      .find((r) => r.sender_id !== currentUserId);
    const inqMsgs = activeCoachMatchingInquiry?.messages ?? [];
    const latestInqMsg = inqMsgs[inqMsgs.length - 1] ?? null;
    const latestCoachInqMsg = [...inqMsgs]
      .reverse()
      .find((m) => m.senderRole === 'coach');

    const remoteTime = latestRemote?.created_at ?? '';
    const inqTime = latestInqMsg?.createdAtISO ?? '';
    const useRemote = Boolean(latestRemote && (!latestInqMsg || remoteTime >= inqTime));

    let preview = trainerProfile.program
      ? `${trainerProfile.program} · Tap to open coach chat`
      : 'Tap to open messages and assigned plans';
    let timestampISO = remoteTime || inqTime;

    if (useRemote && latestRemote) {
      const prefix = latestRemote.sender_id === currentUserId ? 'You: ' : '';
      preview = `${prefix}${summarizeActiveMessage(latestRemote)}`;
      timestampISO = latestRemote.created_at;
    } else if (latestInqMsg) {
      const prefix = latestInqMsg.senderRole === 'user' ? 'You: ' : '';
      preview = `${prefix}${latestInqMsg.body}`;
      timestampISO = latestInqMsg.createdAtISO;
    }

    const latestCoachEventISO =
      [latestIncomingRemote?.created_at ?? '', latestCoachInqMsg?.createdAtISO ?? '']
        .filter(Boolean)
        .sort()
        .pop() ?? null;

    const unread = isActiveCoachChatUnread(trainerProfile.id, latestCoachEventISO, readMap);

    return {
      coachId: trainerProfile.id,
      name: getCleanName(trainerProfile.name),
      rawName: trainerProfile.name,
      initials: trainerProfile.initials || getInitialsFromName(trainerProfile.name),
      avatarUrl: trainerProfile.avatarUrl || coachesMap[trainerProfile.id]?.avatarUrl,
      preview,
      timeLabel: formatInboxTimestamp(timestampISO),
      unread,
      latestISO: timestampISO,
    };
  }, [
    activeCoachMatchingInquiry,
    activeCoachMessages,
    coachesMap,
    currentUserId,
    readMap,
    trainerConnected,
    trainerProfile.avatarUrl,
    trainerProfile.id,
    trainerProfile.initials,
    trainerProfile.name,
    trainerProfile.program,
  ]);

  const inquiryThreads = useMemo(() => {
    const activeId = trainerConnected ? trainerProfile.id : null;
    return inquiries
      .filter((inq) => inq.status !== 'closed' && (!activeId || inq.coachId !== activeId))
      .sort((a, b) => b.updatedAtISO.localeCompare(a.updatedAtISO));
  }, [inquiries, trainerConnected, trainerProfile.id]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredActiveCoach = useMemo(() => {
    if (!activeCoachSummary) return null;
    if (!normalizedQuery) return activeCoachSummary;
    const hay = `${activeCoachSummary.name} ${activeCoachSummary.preview}`.toLowerCase();
    return hay.includes(normalizedQuery) ? activeCoachSummary : null;
  }, [activeCoachSummary, normalizedQuery]);

  const filteredInquiries = useMemo(() => {
    if (!normalizedQuery) return inquiryThreads;
    return inquiryThreads.filter((inq) => {
      const lastMsg = inq.messages[inq.messages.length - 1];
      const hay = `${inq.coachName} ${inq.recipeName ?? ''} ${lastMsg?.body ?? ''}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [inquiryThreads, normalizedQuery]);

  const totalConversationsCount =
    (activeCoachSummary ? 1 : 0) + inquiryThreads.length;

  const totalUnreadCount = useMemo(() => {
    let count = activeCoachSummary?.unread ? 1 : 0;
    for (const inq of inquiryThreads) {
      if (isInquiryUnread(inq, readMap)) count += 1;
    }
    return count;
  }, [activeCoachSummary?.unread, inquiryThreads, readMap]);

  const activeInquiry = useMemo(() => {
    if (!activeInquiryCoachId) return null;
    return inquiries.find((inq) => inq.coachId === activeInquiryCoachId) ?? null;
  }, [activeInquiryCoachId, inquiries]);

  const activeInquiryCoachProfile = activeInquiryCoachId
    ? coachesMap[activeInquiryCoachId]
    : undefined;

  const handleOpenActiveCoachChat = () => {
    if (!trainerProfile.id) return;
    markCoachThreadRead(
      currentUserId,
      trainerProfile.id,
      activeCoachSummary?.latestISO || new Date().toISOString()
    );
    setReadMap(getInboxReadMap(currentUserId));
    setActiveCoachChatOpen(true);
  };

  const handleOpenInquiry = (inq: PublicCoachingInquiry) => {
    const lastMsgISO = inq.messages[inq.messages.length - 1]?.createdAtISO;
    const markAt =
      lastMsgISO && lastMsgISO > inq.updatedAtISO ? lastMsgISO : inq.updatedAtISO;
    markCoachThreadRead(currentUserId, inq.coachId, markAt);
    setReadMap(getInboxReadMap(currentUserId));
    setActiveInquiryCoachId(inq.coachId);
  };

  const handleSendInquiryReply = async (body: string) => {
    if (!activeInquiry) return;
    try {
      const updated = await sendCoachingInquiryMessage({
        coachId: activeInquiry.coachId,
        coachName: activeInquiry.coachName,
        userId: currentUserId,
        userName: currentUserName,
        userInitials: currentUserInitials,
        senderRole: 'user',
        senderName: currentUserName,
        body,
        recipeId: activeInquiry.recipeId,
        recipeName: activeInquiry.recipeName,
      });
      setInquiries((prev) =>
        prev.map((item) => (item.coachId === updated.coachId ? updated : item))
      );
      markCoachThreadRead(currentUserId, updated.coachId, updated.updatedAtISO);
      setReadMap(getInboxReadMap(currentUserId));

      if (
        updated.status === 'connected' &&
        trainerConnected &&
        trainerProfile.id === updated.coachId &&
        isUuid(currentUserId) &&
        isUuid(updated.coachId)
      ) {
        try {
          await sendMessage(currentUserId, updated.coachId, body);
        } catch {
          // Inquiry message saved; active coach message table sync can retry later.
        }
      }
    } catch (error) {
      showToast(errorText(error));
      throw error;
    }
  };

  const approveTargetCoach = async (target: PublicCoachingInquiry, openActiveChatAfter = false) => {
    const ok = await approveTrainer(target.coachId, target.coachName);
    if (ok) {
      markCoachThreadRead(currentUserId, target.coachId, new Date().toISOString());
      setActiveInquiryCoachId(null);
      if (openActiveChatAfter) {
        setActiveCoachChatOpen(true);
      }
      void refreshInbox();
    }
  };

  const handleSwitchOrConnectFromInquiry = async () => {
    if (!activeInquiry) return;
    await approveTargetCoach(activeInquiry, true);
  };

  if (!open) return null;

  return (
    <div
      role="region"
      aria-label="Coach messages inbox"
      className="fixed inset-0 z-[65] bg-surface lg:bg-surface-container-low text-on-surface flex flex-col overflow-hidden"
    >
      <div className="flex-1 min-h-0 w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative bg-surface lg:my-6 lg:rounded-3xl lg:border lg:border-outline-variant lg:shadow-sm lg:overflow-hidden">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 bg-surface border-b border-outline-variant px-4 sm:px-6 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Food Search"
            className="w-11 h-11 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface hover:bg-surface-container active:scale-95 transition-transform duration-100 shrink-0"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <div className="flex flex-col items-center min-w-0">
            <h1 className="font-title text-[16px] font-bold text-on-surface truncate">
              Messages
            </h1>
            {totalUnreadCount > 0 && (
              <span className="font-label text-[11px] font-medium text-accent-emerald tabular-nums">
                {totalUnreadCount} unread
              </span>
            )}
          </div>

          <div className="w-11 h-11 shrink-0" aria-hidden="true" />
        </header>

        {/* Scrollable Conversation List */}
        <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-6 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
          {totalConversationsCount >= 2 && (
            <div className="flex items-center gap-2 h-11 px-3.5 rounded-full bg-surface-container-low border border-outline-variant shrink-0">
              <Search className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search trainers or recipes…"
                aria-label="Search messages"
                className="flex-1 min-w-0 bg-transparent border-0 p-0 font-body text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear message search"
                  className="w-11 h-11 -mr-1 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {totalConversationsCount === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 py-12 px-4">
              <div className="w-16 h-16 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface-variant">
                <MessageCircle className="w-7 h-7" aria-hidden="true" />
              </div>
              <div className="flex flex-col gap-1.5 max-w-[290px]">
                <h2 className="font-headline text-xl font-bold text-on-surface text-balance">
                  No messages yet
                </h2>
                <p className="font-body text-sm text-on-surface-variant leading-relaxed text-pretty">
                  Explore trainer recipes in Food Search and message any coach with questions before connecting.
                </p>
              </div>
              <button
                type="button"
                onClick={onBrowseRecipes}
                className="mt-1 min-h-11 px-5 rounded-full bg-primary text-on-primary font-label text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-secondary active:scale-95 transition-all"
              >
                <UtensilsCrossed className="w-4 h-4" aria-hidden="true" />
                <span>Browse Trainer Recipes</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {/* Pinned Active Connected Coach */}
              {filteredActiveCoach && (
                <section aria-label="Active coach conversation" className="flex flex-col gap-2">
                  <h2 className="font-label text-xs font-semibold text-on-surface-variant px-1">
                    Active coach
                  </h2>
                  <button
                    type="button"
                    onClick={handleOpenActiveCoachChat}
                    className="w-full min-h-[76px] rounded-2xl border border-outline-variant bg-surface p-3.5 flex items-center gap-3 text-left hover:bg-surface-container-low active:scale-[0.99] transition-all"
                  >
                    <div className="relative shrink-0">
                      <TrainerAvatar
                        name={filteredActiveCoach.rawName}
                        initials={filteredActiveCoach.initials}
                        avatarUrl={filteredActiveCoach.avatarUrl}
                        className="w-12 h-12 rounded-full"
                        textClassName="font-title text-sm font-bold"
                      />
                      <span
                        className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-accent-emerald ring-2 ring-surface"
                        aria-hidden="true"
                      />
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-title text-[15px] text-on-surface truncate ${
                            filteredActiveCoach.unread ? 'font-bold' : 'font-semibold'
                          }`}
                        >
                          {filteredActiveCoach.name}
                        </span>
                        {filteredActiveCoach.timeLabel && (
                          <span className="font-mono text-[11px] font-medium text-on-surface-variant tabular-nums shrink-0">
                            {filteredActiveCoach.timeLabel}
                          </span>
                        )}
                      </div>
                      <p className="font-label text-[11px] font-medium text-accent-emerald truncate">
                        Connected · Plans synced
                      </p>
                      <p
                        className={`font-body text-xs truncate ${
                          filteredActiveCoach.unread
                            ? 'text-on-surface font-medium'
                            : 'text-on-surface-variant'
                        }`}
                      >
                        {filteredActiveCoach.preview}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {filteredActiveCoach.unread && (
                        <span
                          aria-label="Unread message"
                          className="w-2.5 h-2.5 rounded-full bg-accent-emerald shrink-0"
                        />
                      )}
                      <ChevronRight className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                    </div>
                  </button>
                </section>
              )}

              {/* Direct Messages & Coach Threads */}
              {filteredInquiries.length > 0 && (
                <section aria-label="Conversations" className="flex flex-col gap-2">
                  <div className="flex items-baseline justify-between px-1">
                    <h2 className="font-label text-xs font-semibold text-on-surface-variant">
                      {activeCoachSummary ? 'Other trainers' : 'Conversations'}
                    </h2>
                    <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                      {filteredInquiries.length}
                    </span>
                  </div>

                  <div className="rounded-2xl border border-outline-variant bg-surface divide-y divide-outline-variant/60 overflow-hidden">
                    {filteredInquiries.map((inq) => {
                      const coachProfile = coachesMap[inq.coachId];
                      const coachDisplayName = getCleanName(
                        coachProfile?.name || inq.coachName
                      );
                      const coachInitials =
                        coachProfile?.initials || getInitialsFromName(coachDisplayName);
                      const coachAvatarUrl = coachProfile?.avatarUrl;
                      const lastMsg = inq.messages[inq.messages.length - 1];
                      const unread = isInquiryUnread(inq, readMap);
                      const hasInvite = isPendingUserApprovalStatus(inq.status);

                      const previewText = lastMsg
                        ? `${lastMsg.senderRole === 'user' ? 'You: ' : ''}${lastMsg.body}`
                        : hasInvite
                        ? 'Sent you an invite to connect'
                        : inq.status === 'pending_coach'
                        ? 'Connection request sent'
                        : 'Tap to message';

                      return (
                        <button
                          key={inq.id}
                          type="button"
                          onClick={() => handleOpenInquiry(inq)}
                          className="w-full min-h-[72px] p-3.5 flex items-center gap-3 text-left hover:bg-surface-container-low active:bg-surface-container transition-colors"
                        >
                          <TrainerAvatar
                            name={coachDisplayName}
                            initials={coachInitials}
                            avatarUrl={coachAvatarUrl}
                            className="w-12 h-12 rounded-full"
                            textClassName="font-title text-sm font-bold"
                          />

                          <div className="flex-1 min-w-0 flex flex-col gap-0.5">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`font-title text-[15px] text-on-surface truncate ${
                                  unread ? 'font-bold' : 'font-semibold'
                                }`}
                              >
                                {coachDisplayName}
                              </span>
                              <span className="font-mono text-[11px] font-medium text-on-surface-variant tabular-nums shrink-0">
                                {formatInboxTimestamp(
                                  lastMsg?.createdAtISO || inq.updatedAtISO
                                )}
                              </span>
                            </div>

                            {inq.recipeName && (
                              <p className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                                Via {inq.recipeName}
                              </p>
                            )}

                            <p
                              className={`font-body text-xs truncate ${
                                unread
                                  ? 'text-on-surface font-medium'
                                  : 'text-on-surface-variant'
                              }`}
                            >
                              {previewText}
                            </p>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {unread && (
                              <span
                                aria-label="Unread message"
                                className="w-2.5 h-2.5 rounded-full bg-accent-emerald shrink-0"
                              />
                            )}
                            <ChevronRight
                              className="w-4 h-4 text-on-surface-variant"
                              aria-hidden="true"
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {!filteredActiveCoach &&
                filteredInquiries.length === 0 &&
                normalizedQuery && (
                <div className="rounded-2xl border border-dashed border-outline-variant p-6 text-center flex flex-col items-center gap-2">
                  <span className="font-title text-sm font-semibold text-on-surface">
                    No conversations match “{searchQuery.trim()}”
                  </span>
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="min-h-[44px] px-4 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface"
                  >
                    Clear filter
                  </button>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Step 2a: Connected Active Coach Chat */}
      {activeCoachChatOpen && trainerConnected && (
        <div className="fixed inset-0 z-[70] bg-surface overflow-y-auto">
          <CoachMessagesView
            trainerProfile={trainerProfile}
            trainerRecipes={trainerRecipes}
            trainerWorkoutPlan={trainerWorkoutPlan}
            trainerWorkoutNote={trainerWorkoutNote}
            onBack={() => {
              setActiveCoachChatOpen(false);
              markCoachThreadRead(currentUserId, trainerProfile.id, new Date().toISOString());
              setReadMap(getInboxReadMap(currentUserId));
            }}
            onViewPlan={() => {
              setActiveCoachChatOpen(false);
              onBack();
              navigateTo('trainer');
            }}
          />
        </div>
      )}

      {/* Step 2b: Individual Pre-Coaching Inquiry Chat */}
      <CoachInquiryChatPage
        open={Boolean(activeInquiry)}
        viewerRole="user"
        peerName={activeInquiryCoachProfile?.name || activeInquiry?.coachName || 'Coach'}
        peerInitials={
          activeInquiryCoachProfile?.initials ||
          getInitialsFromName(activeInquiry?.coachName || 'Coach')
        }
        peerAvatarUrl={activeInquiryCoachProfile?.avatarUrl}
        recipeContextName={activeInquiry?.recipeName}
        inquiry={activeInquiry}
        isConnectedToOtherCoach={Boolean(
          trainerConnected &&
            activeInquiry &&
            trainerProfile.id !== activeInquiry.coachId
        )}
        activeCoachName={trainerConnected ? trainerProfile.name : undefined}
        onSwitchToThisCoach={handleSwitchOrConnectFromInquiry}
        onConnectThisCoach={handleSwitchOrConnectFromInquiry}
        onBack={() => {
          if (activeInquiry) {
            markCoachThreadRead(currentUserId, activeInquiry.coachId, new Date().toISOString());
            setReadMap(getInboxReadMap(currentUserId));
          }
          setActiveInquiryCoachId(null);
        }}
        onSendMessage={handleSendInquiryReply}
      />
    </div>
  );
}
