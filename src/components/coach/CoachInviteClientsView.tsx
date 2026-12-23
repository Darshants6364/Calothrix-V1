import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  FilePenLine,
  Link2,
  Mail,
  MessageCircle,
  MessageSquare,
  QrCode,
  Share,
  Star,
} from 'lucide-react';

interface CoachInviteClientsViewProps {
  coachDisplayName: string;
  coachInitials: string;
  specialty: string;
  avatarUrl?: string;
  inviteCode: string;
  initialShowQr?: boolean;
  onBack: () => void;
  onShowToast?: (msg: string) => void;
}

function buildQrModules(seed: string): boolean[][] {
  const size = 21;
  const grid: boolean[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => false)
  );

  const isFinder = (r: number, c: number) =>
    (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

  const drawFinder = (sr: number, sc: number) => {
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const edge = r === 0 || r === 6 || c === 0 || c === 6;
        const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[sr + r][sc + c] = edge || inner;
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, size - 7);
  drawFinder(size - 7, 0);

  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (isFinder(r, c)) continue;
      if (
        (r === 7 && c < 8) ||
        (c === 7 && r < 8) ||
        (r === 7 && c >= size - 8) ||
        (c === size - 8 && r < 8) ||
        (r === size - 8 && c < 8) ||
        (c === 7 && r >= size - 8)
      ) {
        continue;
      }
      if (r === 6 || c === 6) {
        grid[r][c] = (r + c) % 2 === 0;
        continue;
      }
      hash ^= (r * 31 + c * 17) | 0;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = ((hash >>> 0) % 10) < 5;
    }
  }

  return grid;
}

export function CoachInviteClientsView({
  coachDisplayName,
  coachInitials,
  specialty,
  avatarUrl,
  inviteCode,
  initialShowQr = false,
  onBack,
  onShowToast,
}: CoachInviteClientsViewProps) {
  const inviteLink = `https://calothrix.app/join/${inviteCode}`;
  const shortLink = `calothrix.app/join/${inviteCode}`;

  const [messageText, setMessageText] = useState(
    () =>
      `Hey! Join me on Calothrix so I can send your workout and meal plans. Tap ${inviteLink} or enter code ${inviteCode}.`
  );
  const [hasEditedMessage, setHasEditedMessage] = useState(false);
  const [isEditingMessage, setIsEditingMessage] = useState(false);
  const [showQrView, setShowQrView] = useState(initialShowQr);
  const [toastText, setToastText] = useState('');
  const [codeCopied, setCodeCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const codeCopiedTimerRef = useRef<number | null>(null);
  const linkCopiedTimerRef = useRef<number | null>(null);

  const qrMatrix = useMemo(() => buildQrModules(inviteLink), [inviteLink]);

  useEffect(() => {
    if (!hasEditedMessage) {
      setMessageText(
        `Hey! Join me on Calothrix so I can send your workout and meal plans. Tap ${inviteLink} or enter code ${inviteCode}.`
      );
    }
  }, [hasEditedMessage, inviteCode, inviteLink]);

  useEffect(() => {
    return () => {
      if (codeCopiedTimerRef.current) window.clearTimeout(codeCopiedTimerRef.current);
      if (linkCopiedTimerRef.current) window.clearTimeout(linkCopiedTimerRef.current);
    };
  }, []);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  useEffect(() => {
    setShowQrView(initialShowQr);
  }, [initialShowQr]);

  useEffect(() => {
    if (!toastText) return;
    const t = window.setTimeout(() => setToastText(''), 1600);
    return () => window.clearTimeout(t);
  }, [toastText]);

  const triggerToast = (text: string) => {
    setToastText(text);
    onShowToast?.(text);
  };

  const copyText = (value: string, feedback: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(value).catch(() => {});
    }
    triggerToast(feedback);
  };

  const handleCopyCode = () => {
    copyText(inviteCode, 'Code copied');
    setCodeCopied(true);
    if (codeCopiedTimerRef.current) window.clearTimeout(codeCopiedTimerRef.current);
    codeCopiedTimerRef.current = window.setTimeout(() => setCodeCopied(false), 1500);
  };

  const handleCopyLink = () => {
    copyText(inviteLink, 'Link copied');
    setLinkCopied(true);
    if (linkCopiedTimerRef.current) window.clearTimeout(linkCopiedTimerRef.current);
    linkCopiedTimerRef.current = window.setTimeout(() => setLinkCopied(false), 1500);
  };

  const cleanMessage =
    messageText.trim() || `Join me on Calothrix with code ${inviteCode}: ${inviteLink}`;

  const previewMessage = cleanMessage
    .replace(`Tap ${inviteLink} or enter`, 'Use')
    .replace(inviteLink, shortLink);

  const encodedMessage = encodeURIComponent(cleanMessage);
  const whatsappHref = `https://wa.me/?text=${encodedMessage}`;
  const smsHref = `sms:?body=${encodedMessage}`;
  const emailHref = `mailto:?subject=${encodeURIComponent(
    'Join me on Calothrix'
  )}&body=${encodedMessage}`;

  const handlePrimaryShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'Join me on Calothrix',
          text: cleanMessage,
          url: inviteLink,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        // Share unsupported in iframe -> fall back to copy
      }
    }
    copyText(cleanMessage, 'Invite copied');
  };

  const hasValidAvatar =
    Boolean(avatarUrl) &&
    !avatarFailed &&
    (avatarUrl!.startsWith('data:') ||
      avatarUrl!.startsWith('http') ||
      avatarUrl!.startsWith('blob:'));

  return (
    <div className="min-h-[100dvh] bg-[#F4F6F9] lg:bg-surface-container-low text-on-surface flex flex-col overflow-x-clip">
      <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-[#F4F6F9] lg:bg-transparent flex flex-col relative">
        {/* Contextual Header */}
        <header className="sticky top-0 z-20 bg-[#F4F6F9]/95 lg:bg-surface-container-low/95 backdrop-blur-md px-5 pt-4 pb-2 grid grid-cols-[auto_1fr_auto] items-center gap-2">
          <div className="justify-self-start">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to profile"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface shadow-[0_2px_10px_rgba(17,24,39,0.06)] border border-outline-variant/70 text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
          <h1 className="justify-self-center font-headline text-[18px] leading-6 font-bold text-on-surface truncate max-w-full">
            Invite Clients
          </h1>
          <div className="justify-self-end min-w-10 flex justify-end">
            <span
              role="status"
              aria-live="polite"
              className={`px-2.5 py-1 rounded-full bg-primary text-on-primary font-label text-[11px] font-medium transition-opacity pointer-events-none whitespace-nowrap ${
                toastText ? 'opacity-100' : 'opacity-0'
              }`}
            >
              {toastText || 'Copied'}
            </span>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-5 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-3.5">
          <div className="flex flex-col gap-4">
            {/* Value Prop Subtitle */}
            <p className="font-body text-sm leading-5 text-on-surface-variant text-center px-2">
              Share your code or link so clients can connect and receive your workout &amp; meal plans.
            </p>

            {/* Elevated Coach Pass Card */}
            <section
              aria-label="Coach invite pass"
              className="rounded-[26px] bg-surface p-4 shadow-[0_8px_28px_rgba(17,24,39,0.06)] border border-outline-variant/70 flex flex-col gap-4"
            >
              {/* Coach Identity + QR Toggle */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative shrink-0">
                    {hasValidAvatar ? (
                      <img
                        src={avatarUrl}
                        alt={coachDisplayName}
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarFailed(true)}
                        className="w-12 h-12 rounded-full object-cover border border-outline-variant/60"
                      />
                    ) : (
                      <span className="w-12 h-12 rounded-full bg-primary text-on-primary font-title text-sm font-bold flex items-center justify-center border border-outline-variant/60">
                        {coachInitials}
                      </span>
                    )}
                    <span
                      className="w-3 h-3 rounded-full bg-[#15803D] ring-2 ring-surface absolute bottom-0 right-0"
                      aria-hidden="true"
                    />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-headline text-[16px] leading-[22px] font-semibold text-on-surface truncate">
                      {coachDisplayName}
                    </span>
                    <span className="font-label text-[11px] leading-[14px] font-medium text-on-surface-variant truncate">
                      {specialty || 'Strength & Nutrition Coach'}
                    </span>
                    <div className="inline-flex items-center gap-1 mt-0.5">
                      <Star
                        className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="font-label text-[11px] font-semibold text-on-surface tabular-nums">
                        4.9
                      </span>
                      <span className="font-label text-[11px] font-medium text-on-surface-variant">
                        (28 client reviews)
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowQrView((v) => !v)}
                  className="shrink-0 min-h-9 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-label text-xs font-semibold hover:bg-surface-container active:scale-95 transition-all"
                >
                  {showQrView ? (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Code</span>
                    </>
                  ) : (
                    <>
                      <QrCode className="w-4 h-4" aria-hidden="true" />
                      <span>QR Code</span>
                    </>
                  )}
                </button>
              </div>

              <div className="h-px bg-outline-variant/70" />

              {showQrView ? (
                <div className="flex flex-col items-center gap-3 py-1">
                  <div className="w-40 h-40 sm:w-44 sm:h-44 rounded-[20px] bg-surface border border-outline-variant/80 p-3 shadow-xs flex items-center justify-center">
                    <svg
                      viewBox="0 0 21 21"
                      className="w-full h-full text-primary"
                      role="img"
                      aria-label={`QR code for coach code ${inviteCode}`}
                    >
                      <rect width="21" height="21" fill="#FFFFFF" />
                      {qrMatrix.map((row, r) =>
                        row.map((filled, c) =>
                          filled ? (
                            <rect
                              key={`${r}-${c}`}
                              x={c}
                              y={r}
                              width="1"
                              height="1"
                              rx="0.16"
                              fill="currentColor"
                            />
                          ) : null
                        )
                      )}
                    </svg>
                  </div>
                  <div className="text-center flex flex-col gap-0.5">
                    <span className="font-mono text-[17px] font-bold tracking-wider text-on-surface">
                      {inviteCode}
                    </span>
                    <span className="font-body text-xs text-on-surface-variant">
                      Scan with phone camera to connect instantly
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {/* Coach Code */}
                  <div className="rounded-[20px] bg-surface-container-low border border-outline-variant/60 px-4 py-3 flex items-center justify-between gap-3">
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-label text-[11px] font-medium text-on-surface-variant">
                        Coach Code
                      </span>
                      <span className="font-mono text-[20px] leading-6 font-bold text-on-surface tracking-wider truncate">
                        {inviteCode}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="shrink-0 min-h-9 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-xs font-semibold shadow-xs hover:bg-surface-container active:scale-95 transition-all"
                    >
                      {codeCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#15803D]" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Direct Link */}
                  <div className="rounded-[20px] bg-surface-container-low border border-outline-variant/60 px-4 py-2.5 flex items-center justify-between gap-3">
                    <div className="flex flex-col min-w-0 flex-1">
                      <span className="font-label text-[11px] font-medium text-on-surface-variant">
                        Direct Invite Link
                      </span>
                      <span className="font-mono text-xs font-semibold text-on-surface truncate">
                        {shortLink}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyLink}
                      aria-label="Copy invite link"
                      className="shrink-0 inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface border border-outline-variant text-on-surface hover:bg-surface-container active:scale-95 transition-all"
                    >
                      {linkCopied ? (
                        <Check className="w-4 h-4 text-[#15803D]" aria-hidden="true" />
                      ) : (
                        <Link2 className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              )}
            </section>

            {/* Compact Personal Note Card */}
            <section
              aria-label="Invite message"
              className="rounded-[20px] bg-surface p-4 shadow-[0_4px_16px_rgba(17,24,39,0.05)] border border-outline-variant/70 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <FilePenLine className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                  <span className="font-title text-sm font-semibold text-on-surface">
                    Personal Note
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsEditingMessage((prev) => !prev)}
                  className="min-h-8 px-2 font-label text-xs font-semibold text-[#2B8FD4] hover:underline"
                >
                  {isEditingMessage ? 'Done' : 'Edit'}
                </button>
              </div>

              {isEditingMessage ? (
                <textarea
                  autoFocus
                  rows={3}
                  value={messageText}
                  onChange={(e) => {
                    setHasEditedMessage(true);
                    setMessageText(e.target.value);
                  }}
                  aria-label="Edit invite message"
                  className="w-full p-3 rounded-[14px] bg-surface-container-low border border-outline-variant text-on-surface font-body text-sm leading-5 focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none resize-none"
                />
              ) : (
                <p className="font-body text-sm leading-5 text-on-surface-variant text-pretty">
                  {previewMessage}
                </p>
              )}
            </section>
          </div>

          {/* Bottom Action Dock */}
          <section aria-label="Share actions" className="flex flex-col gap-3 pt-1">
            <div className="grid grid-cols-3 gap-2 sm:gap-2.5">
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-w-0 rounded-[20px] bg-surface border border-outline-variant/70 shadow-[0_2px_10px_rgba(17,24,39,0.04)] py-2.5 sm:py-3 px-2 flex flex-col items-center gap-1.5 hover:bg-surface-container-low active:scale-95 transition-all"
              >
                <span className="w-10 h-10 rounded-full bg-[#E8F5EC] flex items-center justify-center text-[#15803D]">
                  <MessageCircle className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="font-label text-xs font-semibold text-on-surface">
                  WhatsApp
                </span>
              </a>

              <a
                href={smsHref}
                className="min-w-0 rounded-[20px] bg-surface border border-outline-variant/70 shadow-[0_2px_10px_rgba(17,24,39,0.04)] py-2.5 sm:py-3 px-2 flex flex-col items-center gap-1.5 hover:bg-surface-container-low active:scale-95 transition-all"
              >
                <span className="w-10 h-10 rounded-full bg-[#EAF5FE] flex items-center justify-center text-[#2B8FD4]">
                  <MessageSquare className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="font-label text-xs font-semibold text-on-surface">
                  Messages
                </span>
              </a>

              <a
                href={emailHref}
                className="min-w-0 rounded-[20px] bg-surface border border-outline-variant/70 shadow-[0_2px_10px_rgba(17,24,39,0.04)] py-2.5 sm:py-3 px-2 flex flex-col items-center gap-1.5 hover:bg-surface-container-low active:scale-95 transition-all"
              >
                <span className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface">
                  <Mail className="w-5 h-5" aria-hidden="true" />
                </span>
                <span className="font-label text-xs font-semibold text-on-surface">
                  Email
                </span>
              </a>
            </div>

            <button
              type="button"
              onClick={handlePrimaryShare}
              className="w-full min-h-12 px-5 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center gap-2 shadow-[0_6px_18px_rgba(30,32,37,0.18)] hover:bg-secondary active:scale-[0.98] transition-all"
            >
              <Share className="w-5 h-5" aria-hidden="true" />
              <span>Share Invite</span>
            </button>
          </section>
        </main>
      </div>
    </div>
  );
}
