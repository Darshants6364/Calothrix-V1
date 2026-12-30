import React, { useEffect, useRef, useState } from 'react';
import { Lock, Send, X } from 'lucide-react';
import { useAndroidBackHandler } from '../../context/CalothrixContext';
import type { PublicCoachingInquiry } from '../../types/coach';

interface CoachInquiryChatModalProps {
  open: boolean;
  viewerRole: 'user' | 'coach';
  peerName: string;
  peerInitials: string;
  recipeContextName?: string;
  inquiry: PublicCoachingInquiry | null;
  onClose: () => void;
  onSendMessage: (body: string) => Promise<void>;
}

function formatMessageTime(iso: string): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '';
    return dt.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function CoachInquiryChatModal({
  open,
  viewerRole,
  peerName,
  peerInitials,
  recipeContextName,
  inquiry,
  onClose,
  onSendMessage,
}: CoachInquiryChatModalProps) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useAndroidBackHandler(open, onClose);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [open, inquiry?.messages.length]);

  if (!open) return null;

  const messages = inquiry?.messages ?? [];
  const quickPrompts =
    viewerRole === 'user'
      ? [
          recipeContextName
            ? `Hi! I loved your "${recipeContextName}" recipe. Do you take online clients?`
            : 'Hi! Are you taking new online coaching clients?',
          'What does weekly check-in coaching include?',
          'Can you help me build a fat loss meal plan?',
        ]
      : [
          'Happy to help! Tell me a bit about your goal and current schedule.',
          'Yes, I have spots open for online coaching. What are you aiming for?',
        ];

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      await onSendMessage(text);
      setDraft('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="inquiry-chat-title"
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md h-[84dvh] sm:h-[620px] max-h-[90dvh] rounded-t-3xl sm:rounded-3xl bg-surface border border-outline-variant shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <header className="px-4 py-3.5 border-b border-outline-variant flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-full bg-brand-lime text-primary font-headline text-sm font-bold flex items-center justify-center shrink-0">
              {peerInitials}
            </span>
            <div className="flex flex-col min-w-0">
              <h2
                id="inquiry-chat-title"
                className="font-title text-[15px] font-semibold text-on-surface truncate leading-tight"
              >
                {peerName}
              </h2>
              <span className="font-label text-[11px] text-on-surface-variant truncate">
                {viewerRole === 'user'
                  ? 'Coaching request · Direct chat'
                  : inquiry?.recipeName
                    ? `Inquiry from "${inquiry.recipeName}"`
                    : 'Coaching inquiry'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Privacy note */}
        <div className="px-4 py-2 bg-surface-container-low border-b border-outline-variant/60 flex items-center gap-2 text-[11px] font-label text-on-surface-variant shrink-0">
          <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            {viewerRole === 'user'
              ? 'Your food logs and workouts stay private until you connect.'
              : 'This user has not connected yet. Their logs are private.'}
          </span>
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-2.5 bg-surface-page/50">
          {messages.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-3 py-6">
              <span className="w-12 h-12 rounded-full bg-brand-lime/25 text-primary font-headline text-base font-bold flex items-center justify-center">
                {peerInitials}
              </span>
              <div className="flex flex-col gap-1 max-w-[260px]">
                <p className="font-title text-sm font-semibold text-on-surface">
                  Start a conversation with {peerName}
                </p>
                <p className="font-body text-xs text-on-surface-variant">
                  Ask about goals, plans, availability, or pricing before connecting.
                </p>
              </div>
              <div className="flex flex-col gap-1.5 w-full pt-1">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => setDraft(prompt)}
                    className="w-full min-h-[40px] px-3.5 py-2 rounded-2xl border border-outline-variant bg-surface text-left font-body text-xs text-on-surface hover:bg-surface-container-low transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.senderRole === viewerRole;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col max-w-[82%] ${
                    isMine ? 'self-end items-end' : 'self-start items-start'
                  }`}
                >
                  <div
                    className={`rounded-2xl px-3.5 py-2.5 font-body text-sm leading-relaxed ${
                      isMine
                        ? 'bg-primary text-on-primary rounded-br-sm'
                        : 'bg-surface border border-outline-variant text-on-surface rounded-bl-sm'
                    }`}
                  >
                    {msg.body}
                  </div>
                  <span className="font-label text-[10px] text-on-surface-variant mt-1 px-1 tabular-nums">
                    {formatMessageTime(msg.createdAtISO)}
                  </span>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="px-4 py-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] border-t border-outline-variant bg-surface flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              viewerRole === 'user'
                ? `Message ${peerName}...`
                : `Reply to ${peerName}...`
            }
            aria-label="Message text"
            className="flex-1 min-w-0 min-h-[44px] px-4 rounded-full bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
          />
          <button
            type="submit"
            disabled={!draft.trim() || sending}
            aria-label="Send message"
            className="w-11 h-11 rounded-full bg-primary text-brand-lime flex items-center justify-center hover:bg-secondary active:scale-95 transition-all disabled:opacity-40 shrink-0"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );
}
