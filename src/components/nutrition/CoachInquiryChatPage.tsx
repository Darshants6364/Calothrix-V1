import React, { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Check, CheckCircle2, Lock, Send, UtensilsCrossed } from 'lucide-react';
import { useAndroidBackHandler } from '../../context/CalothrixContext';
import type { PublicCoachingInquiry, PublicInquiryMessage } from '../../types/coach';
import { formatShortDateTimeNoComma } from '../../utils/units';

interface CoachInquiryChatPageProps {
  open: boolean;
  viewerRole: 'user' | 'coach';
  peerName: string;
  peerInitials: string;
  peerAvatarUrl?: string;
  recipeContextName?: string;
  inquiry: PublicCoachingInquiry | null;
  isConnectedToOtherCoach?: boolean;
  activeCoachName?: string;
  onSwitchToThisCoach?: () => Promise<void>;
  onConnectThisCoach?: () => Promise<void>;
  onDeclineInvite?: () => Promise<void>;
  onBack: () => void;
  onSendMessage: (body: string) => Promise<void>;
  onAcceptRequest?: () => Promise<void>;
  onOpenConnectedClient?: () => void;
}

type DayGroup = 'Today' | 'Yesterday' | 'Earlier';

interface GroupedMessage extends PublicInquiryMessage {
  dayGroup: DayGroup;
  timeLabel: string;
}

function getDisplayName(name: string): string {
  const cleaned = name.replace(/^Coach\s+/i, '').trim();
  return cleaned || name || 'Coach';
}

export function CoachInquiryChatPage({
  open,
  viewerRole,
  peerName,
  peerInitials,
  peerAvatarUrl,
  recipeContextName,
  inquiry,
  isConnectedToOtherCoach = false,
  activeCoachName,
  onSwitchToThisCoach,
  onConnectThisCoach,
  onDeclineInvite,
  onBack,
  onSendMessage,
  onAcceptRequest,
  onOpenConnectedClient,
}: CoachInquiryChatPageProps) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [confirmSwitchOpen, setConfirmSwitchOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useAndroidBackHandler(open && !confirmSwitchOpen, onBack);
  useAndroidBackHandler(open && confirmSwitchOpen, () => {
    setConfirmSwitchOpen(false);
    return true;
  });

  useEffect(() => {
    setAvatarFailed(false);
  }, [peerAvatarUrl]);

  useEffect(() => {
    if (!open) {
      setConfirmSwitchOpen(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmSwitchOpen) {
          setConfirmSwitchOpen(false);
        } else {
          onBack();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, confirmSwitchOpen, onBack]);

  const rawMessages = inquiry?.messages ?? [];

  useEffect(() => {
    if (!open) return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [open, rawMessages.length]);

  const groupedMessages = useMemo<GroupedMessage[]>(() => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const yesterdayStart = new Date(todayStart);
    yesterdayStart.setDate(yesterdayStart.getDate() - 1);

    return rawMessages.map((msg) => {
      const dt = new Date(msg.createdAtISO);
      const valid = !Number.isNaN(dt.getTime());
      const dayGroup: DayGroup = !valid
        ? 'Today'
        : dt >= todayStart
        ? 'Today'
        : dt >= yesterdayStart
        ? 'Yesterday'
        : 'Earlier';
      const timeLabel = valid ? formatShortDateTimeNoComma(dt) : '';
      return { ...msg, dayGroup, timeLabel };
    });
  }, [rawMessages]);

  if (!open) return null;

  const displayName = viewerRole === 'user' ? getDisplayName(peerName) : peerName;
  const activeDisplayCoach = activeCoachName ? getDisplayName(activeCoachName) : 'your current coach';
  const status = inquiry?.status ?? 'open';
  const isConnected = status === 'connected';
  const isWaitingUserApproval = status === 'pending_user' || status === 'invited';
  const isWaitingCoachAccept = status === 'pending_coach';
  const showImageAvatar =
    Boolean(peerAvatarUrl) &&
    !avatarFailed &&
    (peerAvatarUrl!.startsWith('http') ||
      peerAvatarUrl!.startsWith('data:') ||
      peerAvatarUrl!.startsWith('blob:'));

  const contextRecipe = recipeContextName || inquiry?.recipeName;

  const quickPrompts =
    viewerRole === 'user'
      ? isConnected
        ? [
            "Thanks for accepting! I'm excited to get started.",
            'What should I focus on first this week?',
            'Can you review my current calorie target?',
          ]
        : [
            contextRecipe
              ? `Hi! I loved your "${contextRecipe}" recipe. Do you take online clients?`
              : 'Hi! Are you taking new online coaching clients?',
            'What does weekly check-in coaching include?',
            'Can you help me build a fat loss meal plan?',
          ]
      : isConnected
      ? [
          'Welcome aboard! Let me set up your starter plan.',
          'Check your Plans tab once you are ready to begin.',
        ]
      : [
          'Happy to help! Tell me a bit about your goal and schedule.',
          'Yes, I have spots open for online coaching. What are you aiming for?',
          'Let me accept your request so we can get started.',
        ];

  const earlierMessages = groupedMessages.filter((m) => m.dayGroup === 'Earlier');
  const yesterdayMessages = groupedMessages.filter((m) => m.dayGroup === 'Yesterday');
  const todayMessages = groupedMessages.filter((m) => m.dayGroup === 'Today');

  const sendText = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setSending(true);
    try {
      await onSendMessage(trimmed);
      setDraft('');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendText(draft);
  };

  const handleAccept = async () => {
    if (!onAcceptRequest || accepting) return;
    setAccepting(true);
    try {
      await onAcceptRequest();
    } finally {
      setAccepting(false);
    }
  };

  const handleConnectDirect = async () => {
    if (!onConnectThisCoach || switching) return;
    setSwitching(true);
    try {
      await onConnectThisCoach();
    } finally {
      setSwitching(false);
    }
  };

  const handleConfirmSwitch = async () => {
    if (!onSwitchToThisCoach || switching) return;
    setSwitching(true);
    try {
      await onSwitchToThisCoach();
      setConfirmSwitchOpen(false);
    } finally {
      setSwitching(false);
    }
  };

  const handleDeclineUserInvite = async () => {
    if (!onDeclineInvite || declining || switching) return;
    setDeclining(true);
    try {
      await onDeclineInvite();
    } finally {
      setDeclining(false);
    }
  };

  const renderMessageBubble = (msg: GroupedMessage) => {
    const isMine = msg.senderRole === viewerRole;
    if (isMine) {
      return (
        <div key={msg.id} className="flex items-end justify-end self-end max-w-[85%]">
          <div className="bg-primary text-on-primary rounded-[20px] rounded-br-sm px-3.5 py-2.5 flex flex-col gap-1">
            <p className="font-body text-sm leading-5 whitespace-pre-wrap break-words">
              {msg.body}
            </p>
            {msg.timeLabel && (
              <span className="font-mono text-[11px] font-medium text-on-primary/70 tabular-nums self-end">
                {msg.timeLabel}
              </span>
            )}
          </div>
        </div>
      );
    }
    return (
      <div key={msg.id} className="flex items-end gap-2 self-start max-w-[85%]">
        <div className="bg-surface-container-low border border-outline-variant rounded-[20px] rounded-bl-sm px-3.5 py-2.5 flex flex-col gap-1">
          <p className="font-body text-sm text-on-surface leading-5 whitespace-pre-wrap break-words">
            {msg.body}
          </p>
          {msg.timeLabel && (
            <span className="font-mono text-[11px] font-medium text-on-surface-variant tabular-nums">
              {msg.timeLabel}
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      role="region"
      aria-label={`Chat with ${displayName}`}
      className="fixed inset-0 z-[70] bg-surface lg:bg-surface-container-low text-on-surface flex flex-col overflow-hidden"
    >
      <div className="flex-1 min-h-0 w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative bg-surface lg:my-6 lg:rounded-3xl lg:border lg:border-outline-variant lg:shadow-sm lg:overflow-hidden">
        {/* Sticky Top Header (matching CoachMessagesView) */}
        <header className="sticky top-0 z-20 bg-surface border-b border-outline-variant px-4 sm:px-5 pt-[max(0.875rem,env(safe-area-inset-top))] pb-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface active:scale-95 transition-transform duration-100 shrink-0 hover:bg-surface-container"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>

            <div className="relative shrink-0">
              {showImageAvatar ? (
                <img
                  src={peerAvatarUrl}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-10 h-10 rounded-full object-cover border border-outline-variant"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-brand-lime text-primary font-title text-sm font-bold flex items-center justify-center">
                  {peerInitials}
                </div>
              )}
              <span
                className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-surface ${
                  isConnected ? 'bg-accent-emerald' : 'bg-outline'
                }`}
                aria-hidden="true"
              />
            </div>

            <div className="flex flex-col min-w-0">
              <h1 className="font-title text-[15px] leading-5 font-semibold text-on-surface truncate">
                {displayName}
              </h1>
              <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                {isConnected
                  ? viewerRole === 'coach'
                    ? 'Connected client'
                    : 'Connected coach · Messages'
                  : isWaitingUserApproval
                  ? viewerRole === 'coach'
                    ? 'Accepted · Waiting for member'
                    : 'Coach accepted · Approval needed'
                  : isWaitingCoachAccept
                  ? viewerRole === 'coach'
                    ? 'Invite code request'
                    : 'Request sent · Waiting for coach'
                  : viewerRole === 'user'
                  ? 'Coaching Inquiry · Messages'
                  : contextRecipe
                  ? `Inquiry · Via ${contextRecipe}`
                  : 'Coaching Inquiry'}
              </span>
            </div>
          </div>

          {viewerRole === 'coach' && !isConnected && !isWaitingUserApproval && onAcceptRequest ? (
            <button
              type="button"
              disabled={accepting}
              onClick={() => void handleAccept()}
              className="min-h-10 px-4 py-1.5 rounded-full bg-primary text-brand-lime font-label text-xs font-semibold shrink-0 active:scale-95 transition-transform duration-100 hover:bg-secondary inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <Check className="w-3.5 h-3.5" strokeWidth={2.5} aria-hidden="true" />
              <span>{accepting ? 'Accepting…' : 'Accept'}</span>
            </button>
          ) : viewerRole === 'coach' && isWaitingUserApproval ? (
            <span className="font-label text-[11px] font-semibold text-primary shrink-0">
              Waiting approval
            </span>
          ) : viewerRole === 'coach' && isConnected && onOpenConnectedClient ? (
            <button
              type="button"
              onClick={onOpenConnectedClient}
              className="min-h-10 px-3.5 py-1.5 rounded-full border border-outline-variant bg-surface font-label text-xs font-semibold text-on-surface shrink-0 active:scale-95 transition-transform duration-100 hover:bg-surface-container-low inline-flex items-center justify-center"
            >
              Open Client
            </button>
          ) : viewerRole === 'user' &&
            !isConnected &&
            isWaitingUserApproval &&
            isConnectedToOtherCoach &&
            onSwitchToThisCoach ? (
            <button
              type="button"
              disabled={switching || declining}
              onClick={() => setConfirmSwitchOpen(true)}
              className="min-h-10 px-3.5 py-1.5 rounded-full bg-primary text-brand-lime font-label text-xs font-semibold shrink-0 active:scale-95 transition-transform duration-100 hover:bg-secondary inline-flex items-center justify-center disabled:opacity-50 whitespace-nowrap"
            >
              Approve &amp; Switch
            </button>
          ) : viewerRole === 'user' &&
            !isConnected &&
            isWaitingUserApproval &&
            !isConnectedToOtherCoach &&
            onConnectThisCoach ? (
            <button
              type="button"
              disabled={switching || declining}
              onClick={() => void handleConnectDirect()}
              className="min-h-10 px-3.5 py-1.5 rounded-full bg-primary text-brand-lime font-label text-xs font-semibold shrink-0 active:scale-95 transition-transform duration-100 hover:bg-secondary inline-flex items-center justify-center disabled:opacity-50 whitespace-nowrap"
            >
              {switching ? 'Approving…' : 'Approve & Connect'}
            </button>
          ) : isConnected ? (
            <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-accent-emerald/15 text-accent-emerald font-label text-[11px] font-semibold shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Connected</span>
            </span>
          ) : isWaitingUserApproval ? (
            <span className="font-label text-[11px] font-semibold text-primary shrink-0">
              Ready to approve
            </span>
          ) : isWaitingCoachAccept ? (
            <span className="font-label text-[11px] font-medium text-on-surface-variant shrink-0">
              Request sent
            </span>
          ) : rawMessages.length > 0 ? (
            <span className="font-label text-[11px] font-medium text-on-surface-variant shrink-0">
              Inquiry sent
            </span>
          ) : null}
        </header>

        {/* Privacy / Connection Banner */}
        <div className="px-4 sm:px-5 py-2.5 bg-surface-container-low border-b border-outline-variant/70 flex items-center justify-between gap-2 text-xs font-label text-on-surface-variant shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {isConnected ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-accent-emerald shrink-0" aria-hidden="true" />
                <span>
                  {viewerRole === 'user'
                    ? `${displayName} is your connected coach. You can chat and share progress.`
                    : `${displayName} approved and joined your active Clients roster.`}
                </span>
              </>
            ) : isWaitingUserApproval ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                <span>
                  {viewerRole === 'user'
                    ? isConnectedToOtherCoach
                      ? `${displayName} accepted your request. Approve to switch from ${activeDisplayCoach}.`
                      : `${displayName} accepted your request. Tap Approve & Connect to sync plans.`
                    : `Accepted. Waiting for ${displayName} to approve before plans sync.`}
                </span>
              </>
            ) : isWaitingCoachAccept ? (
              <>
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {viewerRole === 'user'
                    ? isConnectedToOtherCoach
                      ? `Invite code sent. Your active coach (${activeDisplayCoach}) stays untouched until ${displayName} accepts and you approve.`
                      : `Invite code sent. Once ${displayName} accepts, you'll be asked to approve connecting.`
                    : `${displayName} submitted your invite code. Accept above — they will then approve to connect.`}
                </span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {viewerRole === 'user'
                    ? isConnectedToOtherCoach
                      ? `Private inquiry · Your active coach (${activeDisplayCoach}) and food logs stay untouched.`
                      : 'Your food logs and workouts stay private until you both accept and approve.'
                    : 'Pre-coaching inquiry. Accept above when ready — the member will then approve to connect.'}
                </span>
              </>
            )}
          </div>
          {viewerRole === 'user' && isWaitingUserApproval && onDeclineInvite && (
            <button
              type="button"
              disabled={declining || switching}
              onClick={() => void handleDeclineUserInvite()}
              className="font-label text-xs font-semibold text-on-surface-variant hover:text-brand-coral shrink-0 whitespace-nowrap disabled:opacity-50"
            >
              {declining ? 'Declining…' : 'Decline'}
            </button>
          )}
        </div>

        {/* Scrollable Full-Page Message Feed */}
        <main className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4 flex flex-col gap-4">
          {contextRecipe && (
            <div className="rounded-2xl border border-outline-variant bg-surface-container-low/60 px-3.5 py-2.5 flex items-center gap-2.5 self-stretch">
              <span className="w-8 h-8 rounded-xl bg-surface border border-outline-variant flex items-center justify-center shrink-0">
                <UtensilsCrossed className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-label text-[11px] font-medium text-on-surface-variant">
                  Recipe context
                </span>
                <span className="font-title text-xs font-semibold text-on-surface truncate">
                  {contextRecipe}
                </span>
              </div>
            </div>
          )}

          {rawMessages.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 py-10 px-4">
              {showImageAvatar ? (
                <img
                  src={peerAvatarUrl}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-full object-cover border-2 border-brand-lime"
                />
              ) : (
                <div className="w-16 h-16 rounded-full bg-brand-lime text-primary font-headline text-xl font-bold flex items-center justify-center">
                  {peerInitials}
                </div>
              )}
              <div className="flex flex-col gap-1 max-w-[280px]">
                <h2 className="font-title text-base font-bold text-on-surface">
                  Message {displayName}
                </h2>
                <p className="font-body text-xs text-on-surface-variant leading-relaxed">
                  Send a coaching request message with your goals, schedule, or questions. Once accepted, you can share plans and progress together.
                </p>
              </div>
            </div>
          ) : (
            <>
              {earlierMessages.length > 0 && (
                <>
                  <div className="flex justify-center">
                    <span className="px-3 py-1 rounded-full bg-surface-container-low font-label text-[11px] font-medium text-on-surface-variant">
                      Earlier
                    </span>
                  </div>
                  {earlierMessages.map(renderMessageBubble)}
                </>
              )}

              {yesterdayMessages.length > 0 && (
                <>
                  <div className={`flex justify-center ${earlierMessages.length > 0 ? 'pt-1' : ''}`}>
                    <span className="px-3 py-1 rounded-full bg-surface-container-low font-label text-[11px] font-medium text-on-surface-variant">
                      Yesterday
                    </span>
                  </div>
                  {yesterdayMessages.map(renderMessageBubble)}
                </>
              )}

              {todayMessages.length > 0 && (
                <>
                  <div
                    className={`flex justify-center ${
                      earlierMessages.length > 0 || yesterdayMessages.length > 0 ? 'pt-1' : ''
                    }`}
                  >
                    <span className="px-3 py-1 rounded-full bg-surface-container-low font-label text-[11px] font-medium text-on-surface-variant">
                      Today
                    </span>
                  </div>
                  {todayMessages.map(renderMessageBubble)}
                </>
              )}
            </>
          )}

          <div ref={bottomRef} />
        </main>

        {/* Quick Replies + Composer (matching CoachMessagesView) */}
        <footer className="sticky bottom-0 z-20 bg-surface border-t border-outline-variant px-4 sm:px-5 pt-2.5 pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-col gap-2.5 shrink-0">
          {quickPrompts.length > 0 && (
            <div
              className="flex items-center gap-2 overflow-x-auto no-scrollbar"
              aria-label="Quick replies"
            >
              {quickPrompts.map((text) => (
                <button
                  key={text}
                  type="button"
                  disabled={sending}
                  onClick={() => void sendText(text)}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-outline-variant bg-surface-container-low font-label text-xs font-semibold text-on-surface shrink-0 active:scale-95 transition-transform duration-100 hover:bg-surface-container inline-flex items-center disabled:opacity-60"
                >
                  {text}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              maxLength={4000}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Message ${displayName}...`}
              aria-label={`Message ${displayName}`}
              className="flex-1 min-w-0 min-h-[44px] rounded-full border border-outline-variant bg-surface-container-low px-4 py-2.5 font-body text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant focus:bg-surface focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              aria-label="Send message"
              className="w-11 h-11 rounded-full bg-primary text-brand-lime flex items-center justify-center shrink-0 active:scale-95 transition-transform duration-100 hover:bg-secondary disabled:opacity-50"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </footer>
      </div>

      {confirmSwitchOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="switch-coach-dialog-title"
          className="fixed inset-0 z-[80] bg-on-surface/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !switching) setConfirmSwitchOpen(false);
          }}
        >
          <div className="w-full max-w-sm bg-surface rounded-t-3xl sm:rounded-3xl border border-outline-variant shadow-xl p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <h2
                id="switch-coach-dialog-title"
                className="font-headline text-lg font-bold text-on-surface"
              >
                Switch to {displayName}?
              </h2>
              <p className="font-body text-sm text-on-surface-variant leading-relaxed">
                Your meal and workout plans will switch from {activeDisplayCoach} to {displayName}. Your logged food history, workouts, and past chats stay saved.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={switching}
                onClick={() => setConfirmSwitchOpen(false)}
                className="flex-1 min-h-[44px] rounded-full border border-outline-variant bg-surface-container-low font-label text-sm font-semibold text-on-surface hover:bg-surface-container disabled:opacity-50"
              >
                Keep current
              </button>
              <button
                type="button"
                disabled={switching}
                onClick={() => void handleConfirmSwitch()}
                className="flex-1 min-h-[44px] rounded-full bg-primary text-brand-lime font-label text-sm font-semibold hover:bg-secondary disabled:opacity-50"
              >
                {switching ? 'Switching…' : 'Approve & Switch'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
