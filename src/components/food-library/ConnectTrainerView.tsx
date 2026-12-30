import { getInviteFromLocation } from '../../services/invites';
import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Dumbbell,
  Info,
  KeyRound,
  MessageSquare,
  Utensils,
} from 'lucide-react';
import { useCalothrix } from '../../context/CalothrixContext';
import {
  isPendingUserApprovalStatus,
  listCoachingInquiries,
  PUBLIC_CATALOG_EVENT,
} from '../../services/publicCatalogService';
import type { PublicCoachingInquiry } from '../../types/coach';

interface ConnectTrainerViewProps {
  onBack: () => void;
  onSkip: () => void;
  onConnect: (code: string) => Promise<boolean | void>;
}

export function ConnectTrainerView({
  onBack,
  onSkip,
  onConnect,
}: ConnectTrainerViewProps) {
  const { userId, userProfile, trainerConnected } = useCalothrix();
  const currentUserId = userId || userProfile.email?.trim().toLowerCase() || 'member-local';

  const [code, setCode] = useState(getInviteFromLocation);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isConnecting, setIsConnecting] = useState(false);
  const [pendingInvite, setPendingInvite] = useState<PublicCoachingInquiry | null>(null);
  const [showCodeForm, setShowCodeForm] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const connecting = useRef(false);
  const submittedCodeRef = useRef(false);

  useEffect(() => {
    let active = true;
    const refreshPending = async () => {
      const list = await listCoachingInquiries(currentUserId, 'user');
      if (!active) return;
      const latestPending =
        list.find(
          (inq) =>
            inq.source === 'invite_code' &&
            (inq.status === 'pending_coach' || isPendingUserApprovalStatus(inq.status))
        ) ?? null;
      setPendingInvite(latestPending);
    };
    void refreshPending();
    const onCatalog = () => void refreshPending();
    window.addEventListener(PUBLIC_CATALOG_EVENT, onCatalog);
    return () => {
      active = false;
      window.removeEventListener(PUBLIC_CATALOG_EVENT, onCatalog);
    };
  }, [currentUserId]);

  useEffect(() => {
    if (submittedCodeRef.current && trainerConnected) {
      submittedCodeRef.current = false;
      onSkip();
    }
  }, [trainerConnected, onSkip]);

  const handleSubmit = async () => {
    if (connecting.current) return;
    const normalized = code.trim().toUpperCase();
    if (!normalized) {
      setErrorMessage('Please enter your trainer’s invite code to send a request.');
      inputRef.current?.focus();
      return;
    }
    setErrorMessage(null);
    connecting.current = true;
    setIsConnecting(true);
    submittedCodeRef.current = true;
    try {
      const result = await onConnect(normalized);
      if (result === false) {
        submittedCodeRef.current = false;
        setErrorMessage('Could not send invite. Double-check the trainer code and try again.');
        return;
      }
      const list = await listCoachingInquiries(currentUserId, 'user');
      const latestPending =
        list.find(
          (inq) =>
            inq.source === 'invite_code' &&
            (inq.status === 'pending_coach' || isPendingUserApprovalStatus(inq.status))
        ) ?? null;
      if (latestPending) {
        setPendingInvite(latestPending);
        setShowCodeForm(false);
        setCode('');
      }
    } finally {
      connecting.current = false;
      setIsConnecting(false);
    }
  };

  const showingPendingBanner = Boolean(pendingInvite && !showCodeForm);
  const coachName = pendingInvite?.coachName?.replace(/^Coach\s+/i, '').trim() || 'your trainer';
  const isWaitingUserApproval = isPendingUserApprovalStatus(pendingInvite?.status);

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-surface-page text-on-surface overflow-hidden">
      {/* Top Onboarding Bar */}
      <header className="shrink-0 px-5 lg:px-8 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between gap-2 bg-surface-page lg:rounded-t-3xl">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
        </button>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface border border-outline-variant">
          <span className="w-2 h-2 rounded-full bg-brand-lime" aria-hidden="true" />
          <span className="font-label text-xs font-semibold tracking-[0.2px] text-on-surface">
            Trainer Coaching
          </span>
        </span>

        <button
          type="button"
          onClick={onSkip}
          className="px-2.5 py-1.5 font-label text-xs font-semibold tracking-[0.2px] text-on-surface-variant hover:text-on-surface transition-colors duration-100 min-h-[40px] inline-flex items-center"
        >
          Skip
        </button>
      </header>

      {/* Main Onboarding Surface */}
      <main className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col justify-between bg-surface rounded-t-[28px] border-t border-outline-variant px-4 sm:px-5 lg:px-8 pt-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] lg:pb-6 gap-2.5">
        {showingPendingBanner && pendingInvite ? (
          <div className="flex-1 flex flex-col justify-center items-center text-center gap-5 py-6">
            <div className="w-16 h-16 rounded-full bg-emerald-tint border border-accent-emerald/25 flex items-center justify-center text-accent-emerald">
              {isWaitingUserApproval ? (
                <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
              ) : (
                <Clock className="w-8 h-8" aria-hidden="true" />
              )}
            </div>

            <div className="flex flex-col gap-1.5 max-w-xs">
              <h1 className="font-headline text-2xl font-bold leading-tight text-on-surface text-balance">
                {isWaitingUserApproval
                  ? `${coachName} accepted your request`
                  : `Invite sent to ${coachName}`}
              </h1>
              <p className="font-body text-sm leading-5 text-on-surface-variant text-pretty">
                {isWaitingUserApproval
                  ? `${coachName} accepted your invite. Tap Accept Invite on the approval popup to connect and sync plans.`
                  : `Waiting for ${coachName} to accept your request. Once they approve, you’ll get an invite popup to connect.`}
              </p>
            </div>

            <div className="w-full max-w-xs flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={onSkip}
                className="w-full h-12 px-6 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-95 transition-all"
              >
                Done
              </button>
              <button
                type="button"
                onClick={() => setShowCodeForm(true)}
                className="w-full h-11 px-4 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-xs font-semibold hover:bg-surface-container-low transition-colors"
              >
                Enter a different trainer code
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Hero Illustration + Headline */}
            <section className="flex flex-col items-center text-center gap-1.5">
              <div className="w-full max-w-[116px] sm:max-w-[140px] flex items-center justify-center">
                <img
                  src="/assets/illustrations/link-trainer.png"
                  alt="Link with your personal trainer illustration"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                  className="w-full h-auto object-contain mix-blend-multiply"
                />
              </div>

              <div className="flex flex-col items-center gap-0.5 max-w-[320px]">
                <h1 className="font-headline text-xl sm:text-2xl font-bold leading-tight tracking-[-0.25px] text-on-surface text-balance">
                  Request your trainer.
                </h1>
                <p className="font-body text-[13px] sm:text-sm leading-4 sm:leading-5 text-on-surface-variant text-pretty">
                  Enter your trainer’s invite code to send a coaching request. Once they accept, you approve to sync plans.
                </p>
              </div>
            </section>

            {/* Featured Benefit Card */}
            <section
              aria-label="What you unlock by connecting"
              className="rounded-[20px] bg-surface-container-low border border-outline-variant p-3 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-xs font-semibold tracking-[0.2px] text-on-surface">
                  What you unlock
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-brand-lime font-label text-[11px] font-medium leading-[14px] tracking-[0.25px] text-primary">
                  Included
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl bg-surface border border-outline-variant p-2 flex flex-col items-center text-center gap-1">
                  <div className="w-7 h-7 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface">
                    <Utensils className="w-3.5 h-3.5" aria-hidden="true" />
                  </div>
                  <span className="font-label text-[11px] font-medium leading-[13px] tracking-[0.25px] text-on-surface">
                    Custom recipes
                  </span>
                </div>

                <div className="rounded-2xl bg-surface border border-outline-variant p-2 flex flex-col items-center text-center gap-1">
                  <div className="w-7 h-7 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface">
                    <Dumbbell className="w-3.5 h-3.5" aria-hidden="true" />
                  </div>
                  <span className="font-label text-[11px] font-medium leading-[13px] tracking-[0.25px] text-on-surface">
                    Workout plans
                  </span>
                </div>

                <div className="rounded-2xl bg-surface border border-outline-variant p-2 flex flex-col items-center text-center gap-1">
                  <div className="w-7 h-7 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface">
                    <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                  </div>
                  <span className="font-label text-[11px] font-medium leading-[13px] tracking-[0.25px] text-on-surface">
                    Weekly assistance
                  </span>
                </div>
              </div>
            </section>

            {/* Prominent Trainer Code Input */}
            <section aria-label="Trainer code entry" className="flex flex-col gap-2">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="trainer-code-input"
                  className="font-label text-xs font-semibold tracking-[0.2px] text-on-surface"
                >
                  Trainer invite code
                </label>
                <div className="flex items-center gap-2 h-12 px-4 rounded-[18px] bg-surface-container-low border border-outline-variant focus-within:border-primary focus-within:bg-surface transition-colors duration-100">
                  <KeyRound className="w-[18px] h-[18px] text-on-surface-variant shrink-0" aria-hidden="true" />
                  <input
                    ref={inputRef}
                    id="trainer-code-input"
                    type="text"
                    maxLength={40}
                    autoComplete="off"
                    spellCheck={false}
                    value={code}
                    onChange={(e) => {
                      const next = e.target.value;
                      setCode(next);
                      if (errorMessage && next.trim().length > 0) {
                        setErrorMessage(null);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void handleSubmit();
                      }
                    }}
                    aria-invalid={Boolean(errorMessage) || undefined}
                    aria-describedby={errorMessage ? 'trainer-code-error' : undefined}
                    placeholder="e.g. A1B2C3D4"
                    className="flex-1 min-w-0 bg-transparent border-0 p-0 font-mono text-lg font-semibold leading-[24px] tracking-wider uppercase text-on-surface placeholder:text-outline placeholder:normal-case placeholder:tracking-normal placeholder:font-body placeholder:text-sm placeholder:font-normal focus:outline-none focus:ring-0"
                  />
                </div>
                {errorMessage && (
                  <p
                    id="trainer-code-error"
                    role="alert"
                    className="font-label text-[11px] font-medium leading-[14px] tracking-[0.25px] text-accent-coral"
                  >
                    {errorMessage}
                  </p>
                )}
              </div>

              {/* Clear Instructions */}
              <div className="rounded-[18px] bg-surface-container-low p-3 flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5">
                  <Info className="w-4 h-4 text-on-surface shrink-0" aria-hidden="true" />
                  <h2 className="font-label text-xs sm:text-sm font-semibold tracking-[0.1px] text-on-surface">
                    How connecting works
                  </h2>
                </div>
                <ul className="flex flex-col gap-1 text-left">
                  <li className="flex items-start gap-2">
                    <span className="font-mono text-xs font-medium text-on-surface-variant shrink-0 tabular-nums">
                      1.
                    </span>
                    <span className="font-body text-xs sm:text-sm leading-4 sm:leading-5 text-on-surface-variant">
                      Submit your trainer’s code above — your request goes to them to accept.
                    </span>
                  </li>
                  <li className="flex items-start gap-2">
                    <span className="font-mono text-xs font-medium text-on-surface-variant shrink-0 tabular-nums">
                      2.
                    </span>
                    <span className="font-body text-xs sm:text-sm leading-4 sm:leading-5 text-on-surface-variant">
                      Once your trainer accepts, you’ll get an invite popup to confirm and sync plans.
                    </span>
                  </li>
                </ul>
              </div>
            </section>

            {/* Bottom CTA */}
            <section className="pt-0.5 flex flex-col items-center gap-1.5">
              <button
                id="connect-code-btn"
                type="button"
                disabled={isConnecting}
                onClick={() => void handleSubmit()}
                className="w-full h-12 px-6 rounded-full bg-primary text-on-primary font-label text-sm font-semibold tracking-[0.1px] inline-flex items-center justify-center gap-2 hover:bg-secondary active:scale-95 transition-all duration-100 disabled:opacity-60"
              >
                <span>{isConnecting ? 'Sending request…' : 'Send Request'}</span>
                {!isConnecting && <Check className="w-4 h-4" aria-hidden="true" />}
              </button>
              <p className="font-label text-[11px] font-medium leading-[14px] tracking-[0.25px] text-on-surface-variant text-center">
                Plans sync only after your trainer accepts and you confirm
              </p>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
