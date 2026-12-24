import { useEffect, useState } from 'react';
import { Camera, Check, Mic, QrCode, X } from 'lucide-react';
import { useCalothrix } from '../context/CalothrixContext';
import { CalothrixLogo } from './Icons';

import { errorText } from '../services/supabase';
import { hasDualPortalAccess } from '../utils/authArchitecture';

export function ProPaywallModal({ required = false }: { required?: boolean }) {
  const {
    proModalOpen,
    setProModalOpen,
    activateMemberTrial,
    memberSubscription,
    isMemberSubscribed,
    accountRoles,
    trainerStatus,
    switchPortal,
    signOut,
    showToast,
  } = useCalothrix();

  const [step, setStep] = useState<'intro' | 'plans'>('intro');
  const [selectedPlan, setSelectedPlan] = useState<'annual' | 'monthly'>('annual');
  const [learnMoreOpen, setLearnMoreOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const isVisible = required || proModalOpen;
  const canSwitchToCoachPortal = hasDualPortalAccess({
    accountRoles,
    trainerStatus,
  });

  useEffect(() => {
    if (!isVisible) return;
    setStep(isMemberSubscribed && !required ? 'plans' : 'intro');
    setSelectedPlan(memberSubscription.planId === 'monthly' ? 'monthly' : 'annual');
    setLearnMoreOpen(false);
    setSubmitError('');
  }, [isVisible, isMemberSubscribed, required, memberSubscription.planId]);

  useEffect(() => {
    if (!isVisible || required) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setProModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isVisible, required, setProModalOpen]);

  if (!isVisible) return null;

  const isPaidActive = memberSubscription.status === 'active';
  const isTrialActive = memberSubscription.status === 'trialing';
  const currentPlanId: 'annual' | 'monthly' | null =
    memberSubscription.planId === 'annual' || memberSubscription.planId === 'monthly'
      ? memberSubscription.planId
      : null;

  const handleStartTrial = async () => {
    if (submitting) return;
    if (isPaidActive) {
      setProModalOpen(false);
      return;
    }
    if (isTrialActive && currentPlanId === selectedPlan) {
      setProModalOpen(false);
      showToast(`Keeping ${memberSubscription.planLabel}`);
      return;
    }
    setSubmitError('');
    setSubmitting(true);
    try {
      await activateMemberTrial(selectedPlan);
      setProModalOpen(false);
      showToast(
        isTrialActive
          ? selectedPlan === 'annual'
            ? 'Switched trial to Annual (₹999/yr)'
            : 'Switched trial to Monthly (₹99/mo)'
          : selectedPlan === 'annual'
          ? '7-day Pro trial started (Annual ₹999/yr)'
          : '7-day Pro trial started (Monthly ₹99/mo)'
      );
    } catch (error) {
      const msg = errorText(error);
      setSubmitError(msg);
      showToast(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={step === 'intro' ? 'Calothrix Pro Tools' : 'Choose Pro Plan'}
      className="fixed inset-0 z-50 bg-[#16171B] text-white overflow-y-auto"
    >
      {step === 'intro' ? (
        <div className="min-h-[100dvh] max-w-md mx-auto bg-[#16171B] text-white flex flex-col justify-between px-4 sm:px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {/* Top Headline */}
          <header className="pt-2 flex flex-col items-center text-center gap-2">
            <div className="inline-flex items-center gap-2">
              <CalothrixLogo className="w-7 h-7 rounded-lg" />
              <span className="font-headline text-sm font-bold tracking-tight text-white">
                Calothrix <span className="text-brand-lime">Pro</span>
              </span>
            </div>
            <h1 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-white text-balance max-w-[300px]">
              Stay on it with tools that turn{' '}
              <span className="text-brand-lime">habits into results</span>
            </h1>
          </header>

          {/* Hero Illustration & Feature List */}
          <main className="flex flex-col items-center justify-center gap-4 sm:gap-5 my-auto py-2 sm:py-3 w-full">
            <img
              src="/assets/aistudio/paywall_rocket_illustration-Photoroom_31805624.png"
              alt="Calothrix nutrition rocket illustration"
              className="w-full max-w-[200px] sm:max-w-[240px] aspect-[4/3] object-contain mx-auto"
            />

            <ul className="w-fit max-w-full mx-auto flex flex-col gap-3 sm:gap-4" aria-label="Pro tracking tools">
              <li className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-full bg-[#22242A] flex items-center justify-center shrink-0">
                  <QrCode className="w-[18px] h-[18px] text-brand-lime" aria-hidden="true" />
                </div>
                <div className="flex flex-col text-left">
                  <span className="font-title text-[15px] font-semibold leading-5 text-white">
                    Scan a barcode
                  </span>
                  <span className="font-body text-sm leading-5 text-[#A1A6B0]">
                    to log lightning fast
                  </span>
                </div>
              </li>

              <li className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-full bg-[#22242A] flex items-center justify-center shrink-0">
                  <Mic className="w-[18px] h-[18px] text-brand-lime" aria-hidden="true" />
                </div>
                <div className="flex flex-col text-left">
                  <span className="font-title text-[15px] font-semibold leading-5 text-white">
                    Use your voice
                  </span>
                  <span className="font-body text-sm leading-5 text-[#A1A6B0]">
                    to log just by saying it
                  </span>
                </div>
              </li>

              <li className="flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-full bg-[#22242A] flex items-center justify-center shrink-0">
                  <Camera className="w-[18px] h-[18px] text-brand-lime" aria-hidden="true" />
                </div>
                <div className="flex flex-col text-left">
                  <span className="font-title text-[15px] font-semibold leading-5 text-white">
                    Take a photo
                  </span>
                  <span className="font-body text-sm leading-5 text-[#A1A6B0]">
                    to log your entire meal
                  </span>
                </div>
              </li>
            </ul>
          </main>

          {/* Bottom Actions */}
          <footer className="flex flex-col items-center gap-3.5 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => setStep('plans')}
              className="w-full min-h-12 px-6 py-2 rounded-full bg-brand-lime text-[#16171B] font-label text-sm font-semibold flex items-center justify-center hover:brightness-95 active:scale-95 transition-all duration-100"
            >
              Try them for free
            </button>

            {required ? (
              <div className="flex items-center justify-center gap-4">
                {canSwitchToCoachPortal && (
                  <button
                    type="button"
                    onClick={() => void switchPortal('coach')}
                    className="min-h-[44px] px-4 py-2 font-label text-sm font-semibold text-brand-lime hover:brightness-95 transition-colors duration-100"
                  >
                    Open Trainer Portal
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="min-h-[44px] px-4 py-2 font-label text-sm font-semibold text-white hover:text-[#A1A6B0] transition-colors duration-100"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setProModalOpen(false)}
                className="min-h-[44px] px-4 py-2 font-label text-sm font-semibold text-white hover:text-[#A1A6B0] transition-colors duration-100"
              >
                No thanks
              </button>
            )}
          </footer>
        </div>
      ) : (
        <div className="min-h-[100dvh] max-w-md mx-auto bg-[#16171B] text-white flex flex-col justify-between px-4 sm:px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {/* Top Bar */}
          <header className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => (required ? setStep('intro') : setProModalOpen(false))}
              aria-label={required ? 'Back to overview' : 'Close plans'}
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#2A2D34] text-white hover:bg-[#343841] active:scale-95 transition-all duration-100"
            >
              <X className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
            <div className="inline-flex items-center gap-2">
              <CalothrixLogo className="w-7 h-7 rounded-lg" />
              <span className="font-headline text-sm font-bold text-white">
                Calothrix <span className="text-brand-lime">Pro</span>
              </span>
            </div>
            <span className="w-10" aria-hidden="true" />
          </header>

          {/* Headline & Plan Radio Cards */}
          <div className="flex flex-col gap-4 sm:gap-6 my-auto py-2 sm:py-4">
            <div className="flex flex-col items-center text-center gap-1.5 sm:gap-2">
              <h1 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-white text-balance max-w-[260px]">
                {isPaidActive ? (
                  <>
                    You have <span className="text-brand-lime">Calothrix Pro</span>
                  </>
                ) : isTrialActive ? (
                  <>
                    Your <span className="text-brand-lime">7-day trial</span> is active
                  </>
                ) : (
                  <>
                    Your first <span className="text-brand-lime">week</span> is free
                  </>
                )}
              </h1>
              <p className="font-title text-[15px] font-semibold text-[#A1A6B0]">
                {isPaidActive
                  ? memberSubscription.planLabel
                  : isTrialActive && memberSubscription.trialEndsAt
                  ? `Trial ends ${new Date(memberSubscription.trialEndsAt).toLocaleDateString()}`
                  : 'Choose your plan'}
              </p>
            </div>

            <main className="flex flex-col gap-3 sm:gap-4" role="radiogroup" aria-label="Subscription plans">
              {/* Annual Plan (₹999 / year) */}
              <button
                type="button"
                role="radio"
                aria-checked={selectedPlan === 'annual'}
                onClick={() => setSelectedPlan('annual')}
                className={`w-full rounded-[20px] bg-[#1E2025] px-4 py-4 flex items-center justify-between gap-2 text-left transition-colors duration-100 ${
                  selectedPlan === 'annual'
                    ? 'border-2 border-brand-lime'
                    : 'border border-[#2C3038] hover:bg-[#24272E]'
                }`}
              >
                <div className="flex flex-col items-start gap-1 min-w-0">
                  <span className="px-2.5 py-0.5 rounded-full bg-brand-lime text-[#16171B] font-label text-[11px] font-semibold leading-[14px] tracking-[0.25px]">
                    Save 16%
                  </span>
                  <span className="font-title text-base sm:text-lg font-semibold leading-6 text-white mt-0.5">
                    Annual Plan
                  </span>
                  <span className="font-body text-xs sm:text-sm leading-5 text-[#A1A6B0] tabular-nums">
                    ₹999 billed annually
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-title text-sm sm:text-[15px] font-semibold text-white tabular-nums">
                    ₹83.25 / month
                  </span>
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                      selectedPlan === 'annual'
                        ? 'bg-brand-lime text-[#16171B]'
                        : 'border-2 border-[#737882]'
                    }`}
                  >
                    {selectedPlan === 'annual' && (
                      <Check className="w-3.5 h-3.5 stroke-[2.75]" aria-hidden="true" />
                    )}
                  </span>
                </div>
              </button>

              {/* Monthly Plan (₹99 / month) */}
              <button
                type="button"
                role="radio"
                aria-checked={selectedPlan === 'monthly'}
                onClick={() => setSelectedPlan('monthly')}
                className={`w-full rounded-[20px] bg-[#1E2025] px-4 py-4 flex items-center justify-between gap-2 text-left transition-colors duration-100 ${
                  selectedPlan === 'monthly'
                    ? 'border-2 border-brand-lime'
                    : 'border border-[#2C3038] hover:bg-[#24272E]'
                }`}
              >
                <div className="flex flex-col items-start gap-1 min-w-0">
                  <span className="font-title text-base sm:text-lg font-semibold leading-6 text-white">
                    Monthly Plan
                  </span>
                  <span className="font-body text-xs sm:text-sm leading-5 text-[#A1A6B0]">
                    Billed monthly
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-title text-sm sm:text-[15px] font-semibold text-white tabular-nums">
                    ₹99 / month
                  </span>
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                      selectedPlan === 'monthly'
                        ? 'bg-brand-lime text-[#16171B]'
                        : 'border-2 border-[#737882]'
                    }`}
                  >
                    {selectedPlan === 'monthly' && (
                      <Check className="w-3.5 h-3.5 stroke-[2.75]" aria-hidden="true" />
                    )}
                  </span>
                </div>
              </button>

              {learnMoreOpen && (
                <div className="rounded-[20px] bg-[#1E2025] border border-[#2C3038] p-4 flex flex-col gap-1.5 text-left">
                  <p className="font-title text-sm font-semibold text-white">
                    What&apos;s included in Calothrix Pro
                  </p>
                  <p className="font-body text-xs leading-5 text-[#A1A6B0]">
                    Unlimited barcode scanning, voice food logging, AI meal photo capture, and advanced macro &amp; workout insights. Cancel anytime before day 7 with zero charge.
                  </p>
                </div>
              )}
            </main>
          </div>

          {/* Trial Copy & CTA */}
          <footer className="flex flex-col items-center gap-3.5 pt-2 pb-2">
            <p className="font-body text-sm leading-5 text-[#A1A6B0] text-center text-pretty max-w-[290px]">
              {isPaidActive
                ? 'All Pro tools — barcode scan, voice logging, and AI meal photo capture — are unlocked on your account.'
                : isTrialActive
                ? 'Switch between Annual and Monthly billing preferences anytime before your trial ends.'
                : 'Try it free for 7 days. Trust the process. See the results for yourself.'}
            </p>

            {submitError && (
              <p role="alert" className="font-label text-xs font-medium text-brand-coral text-center px-2">
                {submitError}
              </p>
            )}

            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleStartTrial()}
              className="w-full min-h-12 px-6 py-2 rounded-full bg-brand-lime text-[#16171B] font-label text-sm font-semibold flex items-center justify-center hover:brightness-95 active:scale-95 transition-all duration-100 disabled:opacity-60"
            >
              {submitting
                ? 'Updating plan…'
                : isPaidActive
                ? 'Done'
                : isTrialActive
                ? currentPlanId === selectedPlan
                  ? 'Keep current plan'
                  : 'Switch trial plan'
                : 'Try it free'}
            </button>

            <button
              type="button"
              onClick={() => setLearnMoreOpen((prev) => !prev)}
              className="min-h-[40px] px-4 py-2 rounded-full font-label text-sm font-semibold text-white hover:text-[#A1A6B0] transition-colors duration-100"
            >
              {learnMoreOpen ? 'Hide details' : 'Learn more'}
            </button>

            {required && (
              <div className="flex items-center justify-center gap-4">
                {canSwitchToCoachPortal && (
                  <button
                    type="button"
                    onClick={() => void switchPortal('coach')}
                    className="min-h-[40px] px-3 py-1.5 font-label text-xs font-semibold text-brand-lime hover:brightness-95 transition-colors duration-100"
                  >
                    Open Trainer Portal
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="min-h-[40px] px-3 py-1.5 font-label text-xs font-semibold text-white/80 hover:text-white transition-colors duration-100"
                >
                  Sign out
                </button>
              </div>
            )}

            <p className="font-label text-[11px] font-medium leading-[14px] tracking-[0.25px] text-[#A1A6B0] text-center text-pretty max-w-[320px]">
              Billing starts at the end of your 7-day free trial unless you cancel. Plans renew automatically. Cancel anytime.
            </p>
          </footer>
        </div>
      )}
    </div>
  );
}
