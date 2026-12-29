import { getInviteFromLocation } from '../../services/invites';
import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Dumbbell,
  Info,
  KeyRound,
  MessageSquare,
  Utensils,
} from 'lucide-react';

interface ConnectTrainerViewProps {
  onBack: () => void;
  onSkip: () => void;
  onConnect: (code: string) => Promise<void>;
}

export function ConnectTrainerView({
  onBack,
  onSkip,
  onConnect,
}: ConnectTrainerViewProps) {
  const [code, setCode] = useState(getInviteFromLocation);
  const [showError, setShowError] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const connecting = useRef(false);

  const handleSubmit = async () => {
    if (connecting.current) return;
    const normalized = code.trim().toUpperCase();
    if (!normalized) {
      setShowError(true);
      inputRef.current?.focus();
      return;
    }
    setShowError(false);
    connecting.current = true;
    setIsConnecting(true);
    try { await onConnect(normalized); } finally { connecting.current = false; setIsConnecting(false); }
  };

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
              Link with your trainer.
            </h1>
            <p className="font-body text-[13px] sm:text-sm leading-4 sm:leading-5 text-on-surface-variant text-pretty">
              Enter the unique invite code from your personal trainer to unlock personalized coaching.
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
                  if (showError && next.trim().length > 0) {
                    setShowError(false);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                aria-invalid={showError || undefined}
                aria-describedby={showError ? 'trainer-code-error' : undefined}
                placeholder="e.g. A1B2C3D4"
                className="flex-1 min-w-0 bg-transparent border-0 p-0 font-mono text-lg font-semibold leading-[24px] tracking-wider uppercase text-on-surface placeholder:text-outline placeholder:normal-case placeholder:tracking-normal placeholder:font-body placeholder:text-sm placeholder:font-normal focus:outline-none focus:ring-0"
              />
            </div>
            {showError && (
              <p
                id="trainer-code-error"
                role="alert"
                className="font-label text-[11px] font-medium leading-[14px] tracking-[0.25px] text-brand-coral"
              >
                Please enter your trainer’s invite code to connect.
              </p>
            )}
          </div>

          {/* Clear Instructions */}
          <div className="rounded-[18px] bg-surface-container-low p-3 flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5">
              <Info className="w-4 h-4 text-on-surface shrink-0" aria-hidden="true" />
              <h2 className="font-label text-xs sm:text-sm font-semibold tracking-[0.1px] text-on-surface">
                How to get your code
              </h2>
            </div>
            <ul className="flex flex-col gap-1 text-left">
              <li className="flex items-start gap-2">
                <span className="font-mono text-xs font-medium text-on-surface-variant shrink-0 tabular-nums">
                  1.
                </span>
                <span className="font-body text-xs sm:text-sm leading-4 sm:leading-5 text-on-surface-variant">
                  Ask your personal trainer to open{' '}
                  <strong className="font-semibold text-on-surface">Invite Client</strong> in their
                  Calothrix Coach dashboard.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-mono text-xs font-medium text-on-surface-variant shrink-0 tabular-nums">
                  2.
                </span>
                <span className="font-body text-xs sm:text-sm leading-4 sm:leading-5 text-on-surface-variant">
                  Have them share their unique 8-character code and enter it above.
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
            onClick={handleSubmit}
            className="w-full h-12 px-6 rounded-full bg-primary text-on-primary font-label text-sm font-semibold tracking-[0.1px] inline-flex items-center justify-center gap-2 hover:bg-secondary active:scale-95 transition-all duration-100 disabled:opacity-60"
          >
            <span>{isConnecting ? 'Connecting…' : 'Connect'}</span>
            {!isConnecting && <Check className="w-4 h-4" aria-hidden="true" />}
          </button>
          <p className="font-label text-[11px] font-medium leading-[14px] tracking-[0.25px] text-on-surface-variant text-center">
            Your meal plans &amp; coach notes sync right away
          </p>
        </section>
      </main>
    </div>
  );
}
