import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Link2,
  Mail,
  MessageCircle,
  MessageSquare,
  Share2,
} from 'lucide-react';

interface CoachInviteClientsViewProps {
  coachDisplayName: string;
  coachInitials: string;
  specialty: string;
  avatarUrl?: string;
  inviteCode: string;
  onBack: () => void;
  onShowToast?: (msg: string) => void;
}

export function CoachInviteClientsView({
  coachDisplayName,
  coachInitials,
  specialty,
  avatarUrl,
  inviteCode,
  onBack,
  onShowToast,
}: CoachInviteClientsViewProps) {
  const inviteLink = `https://calothrix.app/join/${inviteCode}`;
  const [messageText, setMessageText] = useState(
    () =>
      `Hey! Join me on Calothrix so I can send your workout and meal plans. Tap ${inviteLink} or enter code ${inviteCode}.`
  );
  const [statusMessage, setStatusMessage] = useState('');
  const [codeCopied, setCodeCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [msgCopied, setMsgCopied] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  const showInlineStatus = (text: string) => {
    setStatusMessage(text);
    onShowToast?.(text);
  };

  useEffect(() => {
    if (!statusMessage) return;
    const t = window.setTimeout(() => setStatusMessage(''), 2000);
    return () => window.clearTimeout(t);
  }, [statusMessage]);

  const copyToClipboard = (value: string, feedback: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    showInlineStatus(feedback);
  };

  const handleCopyCode = () => {
    copyToClipboard(inviteCode, 'Invite code copied');
    setCodeCopied(true);
    window.setTimeout(() => setCodeCopied(false), 1600);
  };

  const handleCopyLink = () => {
    copyToClipboard(inviteLink, 'Invite link copied');
    setLinkCopied(true);
    window.setTimeout(() => setLinkCopied(false), 1600);
  };

  const handleCopyMessage = () => {
    copyToClipboard(messageText.trim() || inviteLink, 'Invite message copied');
    setMsgCopied(true);
    window.setTimeout(() => setMsgCopied(false), 1600);
  };

  const encodedMessage = encodeURIComponent(
    messageText.trim() || `Join me on Calothrix with code ${inviteCode}: ${inviteLink}`
  );

  const whatsappHref = `https://wa.me/?text=${encodedMessage}`;
  const smsHref = `sms:?body=${encodedMessage}`;
  const emailHref = `mailto:?subject=${encodeURIComponent(
    'Join me on Calothrix'
  )}&body=${encodedMessage}`;

  const handleMoreShare = async () => {
    const cleanMsg =
      messageText.trim() || `Join me on Calothrix with code ${inviteCode}: ${inviteLink}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Join me on Calothrix',
          text: cleanMsg,
          url: inviteLink,
        });
        return;
      } catch {
        // User cancelled or share unsupported in iframe -> fall back to clipboard
      }
    }
    copyToClipboard(cleanMsg, 'Invite message copied');
  };

  const hasValidAvatar =
    Boolean(avatarUrl) &&
    !avatarFailed &&
    (avatarUrl!.startsWith('data:') || avatarUrl!.startsWith('http'));

  return (
    <div className="min-h-[100svh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col overflow-x-clip">
      <div className="min-h-[100svh] w-full max-w-md lg:max-w-4xl mx-auto bg-surface lg:bg-transparent flex flex-col relative">
        {/* Contextual Header */}
        <header className="sticky top-0 z-20 bg-surface/95 lg:bg-surface-container-low/95 backdrop-blur-md px-5 lg:px-8 pt-4 pb-3 grid grid-cols-3 items-center border-b border-outline-variant/80">
          <div className="justify-self-start">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface-container-low lg:bg-surface border border-outline-variant text-on-surface hover:bg-surface-container active:scale-95 transition-all"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
          <h1 className="justify-self-center font-title text-[18px] leading-6 font-semibold text-on-surface whitespace-nowrap">
            Invite Clients
          </h1>
          <span className="w-10 justify-self-end" aria-hidden="true" />
        </header>

        {/* Main Content */}
        <main className="flex-1 px-5 lg:px-8 pt-5 pb-[max(2.5rem,env(safe-area-inset-bottom))] grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Coach Hero Invite Card + QR Card */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            <section
              aria-label="Invite code and direct link"
              className="rounded-3xl bg-surface border border-outline-variant/80 p-5 flex flex-col gap-4 shadow-[0_1px_3px_rgba(20,22,25,0.04)]"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {hasValidAvatar ? (
                    <img
                      src={avatarUrl}
                      alt={coachDisplayName}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-11 h-11 rounded-full object-cover shrink-0 border border-outline-variant/80"
                    />
                  ) : (
                    <span className="w-11 h-11 rounded-full bg-primary text-on-primary font-title text-sm font-bold flex items-center justify-center shrink-0">
                      {coachInitials}
                    </span>
                  )}
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                      {coachDisplayName}
                    </span>
                    <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                      {specialty || 'Strength & Nutrition Coach'}
                    </span>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 font-label text-xs font-semibold text-brand-green shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-green" aria-hidden="true" />
                  <span>Active</span>
                </span>
              </div>

              {/* Client Invite Code */}
              <div className="rounded-2xl bg-surface-container-low border border-outline-variant/80 p-3.5 flex items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-label text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                    Client Invite Code
                  </span>
                  <span className="font-mono text-[20px] leading-6 font-bold tracking-wider text-on-surface tabular-nums truncate">
                    {inviteCode}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="shrink-0 inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-xs font-semibold hover:bg-surface-container active:scale-95 transition-all"
                >
                  {codeCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-brand-green" aria-hidden="true" />
                      <span className="text-brand-green">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>

              {/* Direct Invite Link */}
              <div className="rounded-2xl bg-surface-container-low border border-outline-variant/80 p-3.5 flex items-center justify-between gap-3">
                <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                  <span className="font-label text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">
                    Direct Invite Link
                  </span>
                  <span className="font-mono text-xs font-semibold text-on-surface truncate">
                    {inviteLink}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="shrink-0 inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all"
                >
                  {linkCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>
              </div>
            </section>

            {/* In-Person QR Code */}
            <section
              aria-label="In-person QR code"
              className="rounded-3xl bg-surface-container-low lg:bg-surface border border-outline-variant p-4 flex items-center gap-4"
            >
              <div
                className="w-20 h-20 rounded-2xl bg-surface border border-outline-variant p-2 shrink-0 flex items-center justify-center"
                aria-hidden="true"
              >
                <svg viewBox="0 0 36 36" className="w-full h-full text-primary" fill="currentColor">
                  <rect x="2" y="2" width="10" height="10" rx="1.5" />
                  <rect x="4" y="4" width="6" height="6" fill="#FFFFFF" />
                  <rect x="5.5" y="5.5" width="3" height="3" />
                  <rect x="24" y="2" width="10" height="10" rx="1.5" />
                  <rect x="26" y="4" width="6" height="6" fill="#FFFFFF" />
                  <rect x="27.5" y="5.5" width="3" height="3" />
                  <rect x="2" y="24" width="10" height="10" rx="1.5" />
                  <rect x="4" y="26" width="6" height="6" fill="#FFFFFF" />
                  <rect x="5.5" y="27.5" width="3" height="3" />
                  <rect x="15" y="3" width="3" height="3" />
                  <rect x="19" y="5" width="3" height="3" />
                  <rect x="15" y="9" width="3" height="3" />
                  <rect x="3" y="15" width="3" height="3" />
                  <rect x="8" y="15" width="4" height="3" />
                  <rect x="15" y="15" width="6" height="6" rx="1" />
                  <rect x="24" y="15" width="3" height="4" />
                  <rect x="30" y="15" width="4" height="3" />
                  <rect x="15" y="24" width="3" height="3" />
                  <rect x="20" y="24" width="4" height="3" />
                  <rect x="27" y="24" width="3" height="5" />
                  <rect x="16" y="30" width="5" height="4" />
                  <rect x="24" y="30" width="4" height="4" />
                  <rect x="31" y="31" width="3" height="3" />
                </svg>
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Scan in person
                </span>
                <span className="font-body text-xs sm:text-[13px] leading-relaxed text-on-surface-variant">
                  Clients can scan with their phone camera to link to you in one tap.
                </span>
              </div>
            </section>
          </div>

          {/* Right Column: Share Channels + Editable Message Preview */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            {/* Share via Apps */}
            <section
              aria-label="Share options"
              className="rounded-3xl lg:bg-surface lg:border lg:border-outline-variant lg:p-5 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-[15px] font-semibold text-on-surface">
                  Send Invite Via
                </h2>
                <span
                  aria-live="polite"
                  className={`font-label text-xs font-semibold text-brand-green transition-opacity ${
                    statusMessage ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  {statusMessage || 'Copied to clipboard'}
                </span>
              </div>

              {/* Primary WhatsApp Share Button */}
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-14 px-4 py-2.5 rounded-2xl bg-primary text-on-primary flex items-center justify-between gap-3 hover:bg-secondary active:scale-[0.99] transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                    <MessageCircle className="w-[18px] h-[18px]" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-label text-sm font-semibold leading-tight">
                      Share on WhatsApp
                    </span>
                    <span className="font-label text-[11px] font-medium text-white/75 truncate">
                      Sends invite code &amp; direct link
                    </span>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 shrink-0" aria-hidden="true" />
              </a>

              {/* Secondary Share Channels */}
              <div className="grid grid-cols-3 gap-2.5">
                <a
                  href={smsHref}
                  className="min-h-[82px] rounded-2xl bg-surface-container-low border border-outline-variant p-3 flex flex-col items-center justify-center gap-1.5 hover:bg-surface-container active:scale-95 transition-all"
                >
                  <span className="w-9 h-9 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface">
                    <MessageSquare className="w-[18px] h-[18px]" aria-hidden="true" />
                  </span>
                  <span className="font-label text-xs font-semibold text-on-surface">
                    Messages
                  </span>
                </a>

                <a
                  href={emailHref}
                  className="min-h-[82px] rounded-2xl bg-surface-container-low border border-outline-variant p-3 flex flex-col items-center justify-center gap-1.5 hover:bg-surface-container active:scale-95 transition-all"
                >
                  <span className="w-9 h-9 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface">
                    <Mail className="w-[18px] h-[18px]" aria-hidden="true" />
                  </span>
                  <span className="font-label text-xs font-semibold text-on-surface">
                    Email
                  </span>
                </a>

                <button
                  type="button"
                  onClick={handleMoreShare}
                  className="min-h-[82px] rounded-2xl bg-surface-container-low border border-outline-variant p-3 flex flex-col items-center justify-center gap-1.5 hover:bg-surface-container active:scale-95 transition-all"
                >
                  <span className="w-9 h-9 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface">
                    <Share2 className="w-[18px] h-[18px]" aria-hidden="true" />
                  </span>
                  <span className="font-label text-xs font-semibold text-on-surface">
                    More
                  </span>
                </button>
              </div>
            </section>

            {/* Custom Message Preview */}
            <section
              aria-label="Invite message"
              className="rounded-3xl lg:bg-surface lg:border lg:border-outline-variant lg:p-5 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="coach-invite-message"
                  className="font-title text-[15px] font-semibold text-on-surface"
                >
                  Message Preview
                </label>
                <button
                  type="button"
                  onClick={handleCopyMessage}
                  className="inline-flex items-center gap-1 min-h-8 px-2.5 rounded-full font-label text-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors"
                >
                  {msgCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-brand-green" aria-hidden="true" />
                      <span className="text-brand-green">Copied</span>
                    </>
                  ) : (
                    <span>Copy text</span>
                  )}
                </button>
              </div>
              <textarea
                id="coach-invite-message"
                rows={4}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                className="w-full p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-on-surface font-body text-sm leading-5 focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none resize-none"
              />
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
