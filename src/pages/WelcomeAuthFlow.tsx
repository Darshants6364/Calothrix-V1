import { errorText } from '../services/supabase';
import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Dumbbell, Eye, EyeOff, Loader2, Lock, Mail, X } from 'lucide-react';
import { OnboardingWizard } from '../components/OnboardingWizard';
import { TrainerOnboardingFlow } from '../components/TrainerOnboardingFlow';
import { useCalothrix } from '../context/CalothrixContext';

const SLIDE_TITLES = [
  'Fuel your training and hit your daily protein',
  'Your daily nutrition and streaks at a glance',
  'Snap any meal for instant AI macro tracking',
  'Connect with your trainer for real guidance',
];

const PROTEIN_BARS = [
  { day: 'M', height: '38%' },
  { day: 'T', height: '68%' },
  { day: 'W', height: '76%' },
  { day: 'T', height: '62%' },
  { day: 'F', height: '86%' },
  { day: 'S', height: '72%' },
  { day: 'S', height: '94%' },
];

export function WelcomeAuthFlow() {
  const { authStep, setAuthStep, completeAuth, oauth, oauthPendingProvider, sendPasswordReset, showToast } = useCalothrix();

  const [activeSlide, setActiveSlide] = useState(0);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  // Log In form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginNotice, setLoginNotice] = useState('');
  const [loginSubmitting, setLoginSubmitting] = useState(false);
  const [resetSending, setResetSending] = useState(false);

  const carouselRef = useRef<HTMLDivElement>(null);
  const scrollTimerRef = useRef<number | null>(null);

  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) window.clearTimeout(scrollTimerRef.current);
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  useEffect(() => {
    if (!privacyOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPrivacyOpen(false);
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [privacyOpen]);

  const handleCarouselScroll = () => {
    if (rafRef.current) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const container = carouselRef.current;
      if (!container) return;
      const center = container.scrollLeft + container.clientWidth / 2;
      const slides = Array.from(container.querySelectorAll<HTMLElement>('[data-slide]'));
      let best = 0;
      let bestDist = Infinity;
      slides.forEach((slide, idx) => {
        const slideCenter = slide.offsetLeft + slide.offsetWidth / 2;
        const dist = Math.abs(slideCenter - center);
        if (dist < bestDist) {
          bestDist = dist;
          best = idx;
        }
      });
      setActiveSlide((prev) => (prev === best ? prev : best));
    });
  };

  const scrollToSlide = (idx: number) => {
    const container = carouselRef.current;
    if (!container) return;
    const target = container.querySelectorAll<HTMLElement>('[data-slide]')[idx];
    if (target) {
      const targetLeft = Math.max(
        0,
        target.offsetLeft - (container.clientWidth - target.clientWidth) / 2
      );
      container.scrollTo({ left: targetLeft, behavior: 'smooth' });
      setActiveSlide(idx);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loginSubmitting) return;
    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setLoginError('Enter a valid email address to log in.');
      return;
    }
    if (!loginPassword.trim()) {
      setLoginError('Enter your password to continue.');
      return;
    }
    setLoginError('');
    setLoginNotice('');
    setLoginSubmitting(true);
    try {
      await completeAuth({
        email: trimmedEmail,
        password: loginPassword,
        portal: 'client',
        role: 'client',
        intent: 'login',
        toast: 'Welcome back to Calothrix',
      });
    } catch (error) {
      setLoginError(errorText(error));
    } finally {
      setLoginSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    if (resetSending) return;
    const trimmedEmail = loginEmail.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setLoginNotice('');
      setLoginError('Enter your email address above, then tap Forgot password.');
      return;
    }
    setLoginError('');
    setLoginNotice('');
    setResetSending(true);
    try {
      await sendPasswordReset(trimmedEmail);
      const msg = 'Password reset link sent. Check your inbox.';
      setLoginNotice(msg);
      showToast('Reset link sent');
    } catch (error) {
      setLoginError(errorText(error));
    } finally {
      setResetSending(false);
    }
  };

  if (authStep.startsWith('onboarding-')) {
    return <OnboardingWizard />;
  }

  if (authStep.startsWith('trainer-')) {
    return <TrainerOnboardingFlow />;
  }

  if (authStep === 'signup') {
    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-surface text-on-surface flex flex-col">
        <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-surface text-on-surface flex flex-col justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:py-6">
          {/* Top Header */}
          <header className="grid grid-cols-3 items-center pt-1">
            <div className="justify-self-start">
              <button
                type="button"
                onClick={() => setAuthStep('welcome')}
                aria-label="Back to welcome"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_2px_10px_rgba(20,22,25,0.06)] hover:bg-surface-container-low active:scale-95 transition-all"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <h1 className="justify-self-center font-title text-lg font-semibold text-on-surface">
              Sign Up
            </h1>
            <div aria-hidden="true" />
          </header>

          {/* Center Auth Options */}
          <main className="flex flex-col items-center gap-6 my-auto py-8">
            <h2 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-on-surface text-center text-balance max-w-xs">
              Welcome! Let&apos;s customise Calothrix for your goals.
            </h2>

            <div className="w-full flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setAuthStep('onboarding-name')}
                className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary active:scale-[0.99] transition-all"
              >
                Continue
              </button>

              <div className="flex items-center justify-center py-1">
                <span className="font-label text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                  OR
                </span>
              </div>

              <button
                type="button"
                disabled={Boolean(oauthPendingProvider)}
                onClick={() =>
                  oauth('Google', 'client', undefined, 'signup')
                }
                className="w-full min-h-12 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-sm font-semibold flex items-center justify-center gap-2.5 shadow-[0_2px_10px_rgba(20,22,25,0.05)] hover:bg-surface-container-low active:scale-[0.99] transition-all disabled:opacity-60"
              >
                {oauthPendingProvider === 'Google' ? (
                  <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" aria-hidden="true" />
                ) : (
                  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                )}
                <span>{oauthPendingProvider === 'Google' ? 'Connecting to Google…' : 'Continue with Google'}</span>
              </button>

              <button
                type="button"
                disabled={Boolean(oauthPendingProvider)}
                onClick={() =>
                  oauth('Apple', 'client', undefined, 'signup')
                }
                className="w-full min-h-12 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-sm font-semibold flex items-center justify-center gap-2.5 shadow-[0_2px_10px_rgba(20,22,25,0.05)] hover:bg-surface-container-low active:scale-[0.99] transition-all disabled:opacity-60"
              >
                {oauthPendingProvider === 'Apple' ? (
                  <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" aria-hidden="true" />
                ) : (
                  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0 fill-current" aria-hidden="true">
                    <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.08ZM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25Z" />
                  </svg>
                )}
                <span>{oauthPendingProvider === 'Apple' ? 'Connecting to Apple…' : 'Continue with Apple'}</span>
              </button>
            </div>
          </main>

          {/* Bottom Legal Notice */}
          <footer className="pb-4 px-2 flex flex-col items-center gap-3">
            <p className="font-body text-sm text-on-surface-variant text-center">
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => setAuthStep('login')}
                className="font-label font-semibold text-primary hover:underline"
              >
                Log In
              </button>
            </p>
            <p className="font-body text-sm leading-5 text-on-surface-variant text-center text-pretty">
              We will collect personal information from and about you and use it for various purposes, including to customise your Calothrix experience. Read more about the purposes, our practices, your choices, and your rights in our{' '}
              <button
                type="button"
                onClick={() => setPrivacyOpen(true)}
                className="inline-flex items-center min-h-[36px] text-brand-green font-semibold hover:underline"
              >
                Privacy Policy
              </button>
              .
            </p>
          </footer>
        </div>

        {/* Inline Privacy Policy Sheet */}
        {privacyOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Privacy Policy"
            className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
            onClick={() => setPrivacyOpen(false)}
          >
            <div
              className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-3xl bg-surface border border-outline-variant p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl flex flex-col gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-title text-lg font-semibold text-on-surface">
                  Privacy Policy
                </h3>
                <button
                  type="button"
                  onClick={() => setPrivacyOpen(false)}
                  aria-label="Close privacy policy"
                  className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface hover:bg-surface-container"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <p className="font-body text-sm leading-5 text-on-surface-variant">
                Calothrix saves your nutrition logs, workout targets, body weight entries, and preferences to your account so you can access them across devices. Manage trainer access in Profile → Privacy.
              </p>
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                className="w-full min-h-11 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (authStep === 'login') {
    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-surface text-on-surface flex flex-col">
        <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-surface text-on-surface flex flex-col justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:py-6">
          <header className="grid grid-cols-3 items-center pt-1">
            <div className="justify-self-start">
              <button
                type="button"
                onClick={() => setAuthStep('welcome')}
                aria-label="Back to welcome"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_2px_10px_rgba(20,22,25,0.06)] hover:bg-surface-container-low active:scale-95 transition-all"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <h1 className="justify-self-center font-title text-lg font-semibold text-on-surface">
              Log In
            </h1>
            <div aria-hidden="true" />
          </header>

          <main className="flex flex-col items-center gap-6 my-auto py-6">
            <h2 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-on-surface text-center text-balance max-w-xs">
              Welcome back! Sign in to continue tracking.
            </h2>

            <form onSubmit={handleLoginSubmit} className="w-full flex flex-col gap-3">
              <label className="flex items-center gap-2.5 h-12 px-4 rounded-2xl bg-surface-container-low border border-outline-variant focus-within:border-primary focus-within:bg-surface transition-colors">
                <Mail className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                <input
                  type="email"
                  autoComplete="email"
                  value={loginEmail}
                  onChange={(e) => {
                    setLoginEmail(e.target.value);
                    if (loginError) setLoginError('');
                  }}
                  placeholder="Email address"
                  aria-label="Email address"
                  className="flex-1 min-w-0 bg-transparent border-0 p-0 font-body text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-0"
                />
              </label>

              <label className="flex items-center gap-2.5 h-12 pl-4 pr-1.5 rounded-2xl bg-surface-container-low border border-outline-variant focus-within:border-primary focus-within:bg-surface transition-colors">
                <Lock className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={loginPassword}
                  onChange={(e) => {
                    setLoginPassword(e.target.value);
                    if (loginError) setLoginError('');
                  }}
                  placeholder="Password"
                  aria-label="Password"
                  className="flex-1 min-w-0 bg-transparent border-0 p-0 font-body text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-0"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors shrink-0"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </label>

              {loginError && (
                <p role="alert" className="font-label text-xs font-medium text-brand-coral px-1">
                  {loginError}
                </p>
              )}

              {loginNotice && (
                <p role="status" className="font-label text-xs font-medium text-brand-green px-1">
                  {loginNotice}
                </p>
              )}

              <button
                type="submit"
                disabled={loginSubmitting}
                className="w-full min-h-12 mt-1 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary active:scale-[0.99] transition-all disabled:opacity-60"
              >
                {loginSubmitting ? 'Logging in…' : 'Log In'}
              </button>

              <button
                type="button"
                disabled={resetSending}
                onClick={() => void handleForgotPassword()}
                className="self-center min-h-[36px] px-3 py-1 font-label text-xs font-semibold text-on-surface-variant hover:text-primary transition-colors disabled:opacity-60"
              >
                {resetSending ? 'Sending reset link…' : 'Forgot password?'}
              </button>

              <div className="flex items-center justify-center py-1">
                <span className="font-label text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                  OR
                </span>
              </div>

              <button
                type="button"
                disabled={Boolean(oauthPendingProvider)}
                onClick={() => oauth('Google', 'client', undefined, 'login')}
                className="w-full min-h-12 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-sm font-semibold flex items-center justify-center gap-2.5 shadow-[0_2px_10px_rgba(20,22,25,0.05)] hover:bg-surface-container-low active:scale-[0.99] transition-all disabled:opacity-60"
              >
                {oauthPendingProvider === 'Google' ? (
                  <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" aria-hidden="true" />
                ) : (
                  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                )}
                <span>{oauthPendingProvider === 'Google' ? 'Connecting to Google…' : 'Continue with Google'}</span>
              </button>

              <button
                type="button"
                disabled={Boolean(oauthPendingProvider)}
                onClick={() => oauth('Apple', 'client', undefined, 'login')}
                className="w-full min-h-12 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-sm font-semibold flex items-center justify-center gap-2.5 shadow-[0_2px_10px_rgba(20,22,25,0.05)] hover:bg-surface-container-low active:scale-[0.99] transition-all disabled:opacity-60"
              >
                {oauthPendingProvider === 'Apple' ? (
                  <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" aria-hidden="true" />
                ) : (
                  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0 fill-current" aria-hidden="true">
                    <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.08ZM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25Z" />
                  </svg>
                )}
                <span>{oauthPendingProvider === 'Apple' ? 'Connecting to Apple…' : 'Continue with Apple'}</span>
              </button>
            </form>
          </main>

          <footer className="pb-4 text-center">
            <p className="font-body text-sm text-on-surface-variant">
              New to Calothrix?{' '}
              <button
                type="button"
                onClick={() => setAuthStep('signup')}
                className="font-label font-semibold text-primary hover:underline"
              >
                Sign Up For Free
              </button>
            </p>
          </footer>
        </div>
      </div>
    );
  }

  // Default Starting View: Welcome (Calothrix — Welcome)
  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface text-on-surface flex flex-col">
      <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-surface text-on-surface flex flex-col pt-[max(3.25rem,calc(env(safe-area-inset-top)+1.5rem))] pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pt-14 sm:pb-6">
        {/* Top Brand Header */}
        <header className="flex flex-col items-center gap-0.5 px-5 pt-1 pb-2 shrink-0">
          <span className="font-label text-sm font-semibold text-on-surface-variant">
            Welcome to
          </span>
          <div className="flex items-center justify-center">
            <h1 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-on-surface">
              Calothrix
            </h1>
          </div>
        </header>

        {/* Horizontal Peek Carousel */}
        <div className="flex flex-col gap-2 my-auto py-3">
          <div
            ref={carouselRef}
            onScroll={handleCarouselScroll}
            className="flex gap-3 overflow-x-auto snap-x snap-mandatory no-scrollbar px-[calc((100%-min(308px,80vw))/2)] py-1"
          >
            {/* Slide 1: Lifestyle Photo + Protein 7-Day Overlay */}
            <article
              data-slide="0"
              className="snap-center shrink-0 w-[min(308px,80vw)] h-[clamp(264px,46dvh,408px)] rounded-3xl overflow-hidden relative bg-gradient-to-br from-surface-container-high via-surface-container to-primary/20 border border-outline-variant shadow-[0_8px_24px_rgba(20,22,25,0.08)]"
            >
              <img
                src="/assets/aistudio/gym_duo_taking_rest_7a667cec.jpeg"
                alt="Man and woman resting together on a gym bench in a sunlit fitness studio"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className="w-full h-full object-cover object-center scale-[1.18] -translate-y-[6%]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-primary/40 via-transparent to-transparent" />

              {/* Frosted Protein Overlay Card */}
              <div className="absolute bottom-2.5 left-2.5 w-[64%] max-w-[188px] rounded-xl bg-primary/85 backdrop-blur-md px-2.5 py-2 text-on-primary border border-on-primary/15 shadow-[0_6px_18px_rgba(20,22,25,0.18)]">
                <div className="flex items-baseline justify-between mb-1">
                  <span className="font-title text-[12px] font-semibold text-on-primary leading-tight">
                    Protein
                  </span>
                  <span className="font-label text-[9px] font-medium text-on-primary/80 leading-tight">
                    Last 7 days
                  </span>
                </div>
                <div className="relative pt-0.5">
                  <div
                    aria-hidden="true"
                    className="absolute left-0 right-0 top-[10px] h-[1px] bg-on-primary/45"
                  />
                  <div className="relative z-10 grid grid-cols-7 gap-1 items-end h-8">
                    {PROTEIN_BARS.map((bar, idx) => (
                      <div
                        key={`${bar.day}-${idx}`}
                        className="flex flex-col items-center justify-end gap-0.5 h-full"
                      >
                        <div className="flex-1 w-full flex items-end">
                          <div
                            className="w-full rounded-[2px] bg-brand-lime"
                            style={{ height: bar.height }}
                          />
                        </div>
                        <span className="font-label text-[9px] font-medium leading-none text-on-primary/85 shrink-0">
                          {bar.day}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </article>

            {/* Slide 2: Actual Home Screen Preview */}
            <article
              data-slide="1"
              className="snap-center shrink-0 w-[min(308px,80vw)] h-[clamp(264px,46dvh,408px)] rounded-3xl overflow-hidden relative bg-surface-container border border-outline-variant shadow-[0_8px_24px_rgba(20,22,25,0.08)] flex items-end justify-center pt-5 px-6"
            >
              <img
                src="/assets/aistudio/welcome_slide_3_ai_food_scan_8a6326e9.jpeg"
                alt="Fresh balanced meal"
                className="absolute inset-0 w-full h-full object-cover scale-110 blur-sm"
              />
              <div className="absolute inset-0 bg-primary/25" />

              {/* Inner Phone Frame with Home Screen */}
              <div className="relative z-10 w-full h-full bg-surface rounded-t-3xl border-x-4 border-t-4 border-primary shadow-xl overflow-hidden">
                <img
                  src="/assets/aistudio/home-page_d0b49fa2.jpeg"
                  alt="Calothrix Today home screen"
                  className="w-full h-full object-cover object-top"
                />
              </div>
            </article>

            {/* Slide 3: AI Photo Food Scanning */}
            <article
              data-slide="2"
              className="snap-center shrink-0 w-[min(308px,80vw)] h-[clamp(264px,46dvh,408px)] rounded-3xl overflow-hidden relative bg-primary border border-outline-variant shadow-[0_8px_24px_rgba(20,22,25,0.08)]"
            >
              <img
                src="/assets/aistudio/welcome_slide_3_ai_food_scan_8a6326e9.jpeg"
                alt="Person snapping a photo of a grilled salmon and avocado bowl with a smartphone"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-primary/60 via-transparent to-transparent" />

              {/* Top AI Scan Status */}
              <div className="absolute top-3.5 left-3.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/85 backdrop-blur-md border border-on-primary/15">
                <span className="w-2 h-2 rounded-full bg-brand-lime" />
                <span className="font-label text-[11px] font-medium text-on-primary">
                  AI Food Scan
                </span>
              </div>

              {/* Bottom Detection Summary */}
              <div className="absolute bottom-3.5 left-3.5 right-3.5 rounded-2xl bg-surface/95 backdrop-blur-md p-3 border border-outline-variant flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-title text-[15px] font-semibold text-on-surface truncate">
                    Grilled Salmon Bowl
                  </div>
                  <div className="font-label text-[11px] font-medium text-on-surface-variant">
                    44g P · 28g C · 36g F
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-primary text-on-primary font-mono text-xs font-semibold tabular-nums shrink-0">
                  620 kcal
                </span>
              </div>
            </article>

            {/* Slide 4: Trainer Connect Feature Photo */}
            <article
              data-slide="3"
              className="snap-center shrink-0 w-[min(308px,80vw)] h-[clamp(264px,46dvh,408px)] rounded-3xl overflow-hidden relative bg-surface-container border border-outline-variant shadow-[0_8px_24px_rgba(20,22,25,0.08)]"
            >
              <img
                src="/assets/aistudio/welcome_slide_4_coach_connected_523f7016.jpeg"
                alt="Fitness coach reviewing nutrition and workout plan on a tablet with client"
                className="w-full h-full object-cover object-top"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-primary/70 via-transparent to-transparent" />
              <div className="absolute bottom-3.5 left-3.5 right-3.5 rounded-2xl bg-surface/95 backdrop-blur-md p-3.5 border border-outline-variant flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-title text-[15px] font-semibold text-on-surface truncate">
                    Coach Connected
                  </div>
                  <div className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                    Personal plans &amp; daily check-ins
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-primary text-on-primary font-label text-[11px] font-semibold shrink-0">
                  Active
                </span>
              </div>
            </article>
          </div>

          {/* Dots above Slide Headline */}
          <div className="flex flex-col items-center gap-1 px-6 sm:px-8">
            <div role="tablist" aria-label="Onboarding slides" className="flex items-center justify-center gap-0.5">
              {SLIDE_TITLES.map((title, idx) => {
                const isSelected = activeSlide === idx;
                return (
                  <button
                    key={title}
                    type="button"
                    role="tab"
                    onClick={() => scrollToSlide(idx)}
                    aria-label={`Slide ${idx + 1}`}
                    aria-selected={isSelected}
                    className="w-5 h-5 flex items-center justify-center rounded-full"
                  >
                    <span
                      className={`h-1.5 rounded-full transition-all duration-200 ${
                        isSelected ? 'w-3.5 bg-primary' : 'w-1.5 bg-surface-container-high'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
            <h2 className="font-headline text-[17px] font-semibold leading-[22px] tracking-[-0.15px] text-on-surface text-center text-balance max-w-[300px] min-h-[44px]">
              {SLIDE_TITLES[activeSlide] ?? SLIDE_TITLES[0]}
            </h2>
          </div>
        </div>

        {/* Bottom Auth Actions */}
        <footer className="px-5 flex flex-col items-center shrink-0">
          <button
            type="button"
            onClick={() => setAuthStep('signup')}
            className="w-full min-h-[52px] rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary active:scale-[0.99] transition-all"
          >
            Sign Up For Free
          </button>

          <button
            type="button"
            onClick={() => setAuthStep('login')}
            className="mt-1.5 min-h-[34px] px-4 font-label text-sm font-semibold text-primary hover:underline"
          >
            Log In
          </button>

          <div className="w-full flex items-center justify-center mt-1 pt-2 border-t border-outline-variant/60">
            <button
              type="button"
              onClick={() => setAuthStep('trainer-login')}
              className="inline-flex items-center gap-1.5 min-h-[32px] px-4 rounded-full text-on-surface-variant hover:text-primary hover:bg-surface-container-low transition-colors"
            >
              <Dumbbell className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="font-label text-xs font-semibold">Trainer Log In</span>
            </button>
          </div>

          <span className="mt-0.5 font-label text-[11px] leading-tight font-medium text-on-surface-variant">
            Version 1.0.0
          </span>
        </footer>
      </div>
    </div>
  );
}
