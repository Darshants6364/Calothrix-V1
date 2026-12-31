import { errorText } from '../services/supabase';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Dumbbell,
  Eye,
  EyeOff,
  FileUp,
  ImagePlus,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import { copyTextToClipboard } from '../utils/clipboard';
import { isAllowedImageFile } from '../utils/recipeMedia';
import { safeRandomUUID } from '../utils/uuid';

type SpecialtyOption =
  | 'Strength & Muscle Gain'
  | 'Fat Loss & Nutrition'
  | 'Sports Performance'
  | 'Mobility & Recovery'
  | 'General Fitness';

type ClientVolumeOption =
  | 'Just getting started'
  | 'Growing roster'
  | 'Established coach'
  | 'Gym or studio team';

const SPECIALTY_OPTIONS: SpecialtyOption[] = [
  'Strength & Muscle Gain',
  'Fat Loss & Nutrition',
  'Sports Performance',
  'Mobility & Recovery',
  'General Fitness',
];

const CLIENT_VOLUME_OPTIONS: Array<{ title: ClientVolumeOption; desc: string }> = [
  { title: 'Just getting started', desc: '1–5 active clients' },
  { title: 'Growing roster', desc: '6–20 active clients' },
  { title: 'Established coach', desc: '21–50 active clients' },
  { title: 'Gym or studio team', desc: '50+ active clients' },
];

function TrainerProgressSegments({ filled }: { filled: number }) {
  return (
    <div className="flex flex-col gap-1">
      <div
        className="grid grid-cols-4 gap-1.5"
        role="progressbar"
        aria-valuenow={filled}
        aria-valuemin={1}
        aria-valuemax={4}
        aria-label={`Trainer onboarding step ${filled} of 4`}
      >
        {[1, 2, 3, 4].map((seg) => (
          <div
            key={seg}
            className={`h-1.5 rounded-full transition-colors ${
              seg <= filled ? 'bg-brand-green' : 'bg-surface-container'
            }`}
          />
        ))}
      </div>
      <div className="flex justify-end">
        <span className="font-label text-[11px] font-semibold text-on-surface-variant tabular-nums">
          Step {filled}/4
        </span>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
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
  );
}

function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0 fill-current" aria-hidden="true">
      <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.08ZM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25Z" />
    </svg>
  );
}

export function TrainerOnboardingFlow() {
  const {
    authStep,
    setAuthStep,
    completeAuth,
    finishPendingOnboarding,
    cancelPendingOnboarding,
    isOAuthOnboarding,
    accountRoles,
    portalMismatch,
    startUpgradeToTrainer,
    clearPortalMismatch,
    switchPortal,
    coachInfo,
    userProfile,
    oauth,
    oauthPendingProvider,
    sendPasswordReset,
    showToast,
  } = useCalothrix();

  // Trainer Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loginNotice, setLoginNotice] = useState('');
  const [loginSubmitting, setLoginSubmitting] = useState(false);
  const [resetSending, setResetSending] = useState(false);

  // Trainer Create Account state
  const [enteredViaSocial, setEnteredViaSocial] = useState(false);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string>(() =>
    isOAuthOnboarding ? userProfile.avatarUrl ?? '' : ''
  );
  const [fullName, setFullName] = useState(() => {
    const candidate = userProfile.name?.trim() ?? '';
    return isOAuthOnboarding && candidate && candidate !== 'Coach' && candidate !== 'New Coach'
      ? candidate
      : '';
  });
  const [workEmail, setWorkEmail] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [showCreatePw, setShowCreatePw] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [createError, setCreateError] = useState('');
  const [signupSubmitting, setSignupSubmitting] = useState(false);
  const [signupError, setSignupError] = useState('');

  // Legal modal state
  const [legalDialog, setLegalDialog] = useState<'terms' | 'privacy' | 'guidelines' | null>(null);

  // Onboarding Step 1/4: Specialty
  const [specialties, setSpecialties] = useState<SpecialtyOption[]>([
    'Strength & Muscle Gain',
    'Fat Loss & Nutrition',
  ]);

  // Onboarding Step 2/4: Client Volume
  const [clientVolume, setClientVolume] = useState<ClientVolumeOption>('Growing roster');

  // Onboarding Step 3/4: Certification
  const [certIssuer, setCertIssuer] = useState('');
  const [certLicense, setCertLicense] = useState('');
  const [certificate, setCertificate] = useState<File | null>(null);
  const [certFileMeta, setCertFileMeta] = useState<{ name: string; sizeLabel: string } | null>(null);

  // Onboarding Step 4/4: Invite Code
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [authStep]);

  useEffect(() => {
    if (!isOAuthOnboarding) return;
    const candidate = userProfile.name?.trim() ?? '';
    if (!fullName && candidate && candidate !== 'Coach' && candidate !== 'New Coach') {
      setFullName(candidate);
    }
    if (!photoPreviewUrl && userProfile.avatarUrl) {
      setPhotoPreviewUrl(userProfile.avatarUrl);
    }
  }, [isOAuthOnboarding, userProfile.name, userProfile.avatarUrl, fullName, photoPreviewUrl]);

  useAndroidBackHandler(
    Boolean(legalDialog),
    () => {
      setLegalDialog(null);
      return true;
    },
    10
  );

  useAndroidBackHandler(
    authStep.startsWith('trainer-'),
    () => {
      if (legalDialog) {
        setLegalDialog(null);
        return true;
      }
      if (authStep === 'trainer-login') {
        if (portalMismatch) {
          void clearPortalMismatch('welcome');
        } else {
          setAuthStep('welcome');
        }
        return true;
      }
      if (authStep === 'trainer-signup') {
        setAuthStep('trainer-login');
        return true;
      }
      if (authStep === 'trainer-create-account') {
        setAuthStep('trainer-signup');
        return true;
      }
      if (authStep === 'trainer-onboarding-specialty') {
        if (isOAuthOnboarding && accountRoles.includes('client')) {
          void switchPortal('client');
        } else if (isOAuthOnboarding) {
          void cancelPendingOnboarding('trainer-signup');
        } else {
          setAuthStep(enteredViaSocial ? 'trainer-signup' : 'trainer-create-account');
        }
        return true;
      }
      if (authStep === 'trainer-onboarding-clients') {
        setAuthStep('trainer-onboarding-specialty');
        return true;
      }
      if (authStep === 'trainer-onboarding-certification') {
        setAuthStep('trainer-onboarding-clients');
        return true;
      }
      if (authStep === 'trainer-onboarding-code') {
        setAuthStep('trainer-onboarding-certification');
        return true;
      }
      return false;
    },
    -5
  );

  useEffect(() => {
    if (!legalDialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLegalDialog(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [legalDialog]);

  const [generatedInviteCode] = useState(() => safeRandomUUID().replaceAll('-', '').slice(0, 8).toUpperCase());
  const activeInviteCode = isOAuthOnboarding && coachInfo.inviteCode ? coachInfo.inviteCode : generatedInviteCode;

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isAllowedImageFile(file)) {
      showToast('Please choose an image file');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('Profile photo must be 10 MB or less');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const raw = typeof ev.target?.result === 'string' ? ev.target.result : '';
      if (!raw) return;
      const img = new Image();
      img.onerror = () => setPhotoPreviewUrl(raw);
      img.onload = () => {
        const maxSide = 512;
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setPhotoPreviewUrl(raw);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setPhotoPreviewUrl(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = raw;
    };
    reader.readAsDataURL(file);
  };

  const legalModal = legalDialog && (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        legalDialog === 'terms'
          ? 'Terms and Conditions'
          : legalDialog === 'privacy'
          ? 'Privacy Policy'
          : 'Coach Guidelines'
      }
      className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
      onClick={() => setLegalDialog(null)}
    >
      <div
        className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-3xl bg-surface border border-outline-variant p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl flex flex-col gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-title text-lg font-semibold text-on-surface">
            {legalDialog === 'terms'
              ? 'Terms & Conditions'
              : legalDialog === 'privacy'
              ? 'Privacy Policy'
              : 'Coach Guidelines'}
          </h3>
          <button
            type="button"
            onClick={() => setLegalDialog(null)}
            aria-label="Close"
            className="w-11 h-11 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface hover:bg-surface-container"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <p className="font-body text-sm leading-5 text-on-surface-variant">
          {legalDialog === 'terms'
            ? 'Calothrix provides nutrition, workout programming, and client progress tools for coaches. You retain ownership of your coaching templates and client plans.'
            : legalDialog === 'privacy'
            ? 'Calothrix stores your coaching profile, client links, and plans in your account so you can manage your roster securely across devices.'
            : 'Certified coaches share evidence-based nutrition and training guidance, respect client privacy, and keep credentials accurate and up to date.'}
        </p>
        <button
          type="button"
          onClick={() => setLegalDialog(null)}
          className="w-full min-h-11 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary transition-colors"
        >
          Got it
        </button>
      </div>
    </div>
  );

  const finishTrainerLogin = (toastMsg: string, emailOverride?: string) => {
    if (loginSubmitting) return;
    setLoginNotice('');
    setLoginSubmitting(true);
    void completeAuth({
      isNewAccount: false,
      password: loginPassword,
      email: emailOverride ?? '',
      portal: 'coach',
      role: 'coach',
      intent: 'login',
      plan: 'Calothrix Coach',
      toast: toastMsg,
    })
      .catch((error) => setLoginError(errorText(error)))
      .finally(() => setLoginSubmitting(false));
  };

  const handleTrainerForgotPassword = async () => {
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
      setLoginNotice('Password reset link sent. Check your inbox.');
      showToast('Reset link sent');
    } catch (error) {
      setLoginError(errorText(error));
    } finally {
      setResetSending(false);
    }
  };

  const finishTrainerSignup = (toastMsg: string) => {
    if (signupSubmitting) return;
    const emailCandidate = workEmail.trim();
    let derivedFromEmail = '';
    if (!fullName.trim() && emailCandidate) {
      const localPart = emailCandidate.split('@')[0] ?? '';
      derivedFromEmail = localPart
        .split(/[._-]+/)
        .filter(Boolean)
        .map((seg) => seg.charAt(0).toUpperCase() + seg.slice(1).toLowerCase())
        .join(' ');
    }
    const resolvedName = fullName.trim() || derivedFromEmail || 'New Coach';
    setSignupError('');
    setSignupSubmitting(true);
    if (isOAuthOnboarding) {
      void finishPendingOnboarding({
        certificate,
        name: resolvedName,
        avatarUrl: photoPreviewUrl || undefined,
        plan: 'Calothrix Coach',
        portal: 'coach',
        role: 'coach',
        intent: 'signup',
        coachInfo: {
          inviteCode: activeInviteCode,
          specialties,
          clientVolume,
          certIssuer: certIssuer.trim() || undefined,
          certLicense: certLicense.trim() || undefined,
          certFileName: certFileMeta?.name,
        },
        activityLevel: `${specialties[0] ?? 'Coaching'} · ${clientVolume}`,
        toast: toastMsg,
      })
        .catch((error) => {
          const msg = errorText(error);
          setSignupError(msg);
          showToast(msg);
        })
        .finally(() => setSignupSubmitting(false));
      return;
    }
    void completeAuth({
      isNewAccount: true,
      onboardingCompleted: true,
      password: createPassword,
      certificate,
      name: resolvedName,
      email: emailCandidate,
      avatarUrl: photoPreviewUrl || '',
      plan: 'Calothrix Coach',
      portal: 'coach',
      role: 'coach',
      intent: 'signup',
      coachInfo: {
        inviteCode: activeInviteCode,
        specialties,
        clientVolume,
        certIssuer: certIssuer.trim() || undefined,
        certLicense: certLicense.trim() || undefined,
        certFileName: certFileMeta?.name,
      },
      activityLevel: `${specialties[0] ?? 'Coaching'} · ${clientVolume}`,
      toast: toastMsg,
    })
      .catch((error) => {
        const msg = errorText(error);
        setSignupError(msg);
        showToast(msg);
      })
      .finally(() => setSignupSubmitting(false));
  };

  // Screen 1: Trainer Log In
  if (authStep === 'trainer-login') {
    const handleTrainerLoginSubmit = (e: React.FormEvent) => {
      e.preventDefault();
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
      finishTrainerLogin('Welcome back, Coach!', trimmedEmail);
    };

    return (
      <div className="min-h-[100dvh] bg-surface text-on-surface flex flex-col overflow-x-clip">
        <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-surface text-on-surface flex flex-col justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-[max(1.5rem,env(safe-area-inset-top))] pb-4 sm:pb-6">
          {/* Top Header */}
          <header className="grid grid-cols-3 items-center">
            <div className="justify-self-start">
              <button
                type="button"
                onClick={() => {
                  if (portalMismatch) {
                    void clearPortalMismatch('welcome');
                  } else {
                    setAuthStep('welcome');
                  }
                }}
                aria-label="Back to welcome"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_2px_10px_rgba(20,22,25,0.06)] hover:bg-surface-container-low active:scale-95 transition-all"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <h1 className="justify-self-center font-title text-lg font-semibold text-on-surface whitespace-nowrap">
              Trainer Log In
            </h1>
            <div aria-hidden="true" />
          </header>

          {/* Main Centered Trainer Login Stack */}
          <main className="my-auto flex flex-col items-center gap-4 py-3 w-full">
            {portalMismatch?.requestedPortal === 'coach' &&
              (portalMismatch.reason === 'coach-pending' ||
                portalMismatch.reason === 'coach-rejected') && (
                <section
                  role="status"
                  aria-label="Trainer access notice"
                  className="w-full rounded-2xl bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-3"
                >
                  <div className="flex flex-col gap-1">
                    <h3 className="font-title text-sm font-semibold text-on-surface">
                      {portalMismatch.reason === 'coach-pending'
                        ? 'Trainer application under review'
                        : 'Trainer application not approved'}
                    </h3>
                    <p className="font-body text-xs leading-5 text-on-surface-variant">
                      {portalMismatch.reason === 'coach-pending'
                        ? `${portalMismatch.email || 'Your account'} is pending trainer approval. Your Coach Dashboard will unlock once verified.`
                        : `${portalMismatch.email || 'Your account'} does not have active Trainer portal access.`}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {accountRoles.includes('client') && (
                      <button
                        type="button"
                        onClick={() => void switchPortal('client')}
                        className="min-h-[44px] px-4 py-2 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-xs font-semibold hover:bg-surface-container transition-colors"
                      >
                        Open Member Portal
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void clearPortalMismatch('trainer-login')}
                      className="min-h-[44px] px-3 py-2 rounded-full text-on-surface-variant font-label text-xs font-semibold hover:text-on-surface transition-colors"
                    >
                      Use another account
                    </button>
                  </div>
                </section>
              )}

            <h2 className="font-headline text-[22px] sm:text-2xl font-bold leading-[28px] sm:leading-[30px] tracking-[-0.25px] text-on-surface text-center text-balance max-w-xs">
              Welcome back, Coach! Sign in to continue.
            </h2>

            <form onSubmit={handleTrainerLoginSubmit} className="w-full flex flex-col gap-3">
              <div className="relative flex items-center">
                <Mail
                  className="w-5 h-5 text-on-surface-variant absolute left-4 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="trainer-login-email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="next"
                  aria-label="Email address"
                  placeholder="Email address"
                  value={loginEmail}
                  onChange={(e) => {
                    setLoginEmail(e.target.value);
                    if (loginError) setLoginError('');
                  }}
                  className="w-full min-h-11 pl-11 pr-4 rounded-2xl bg-surface-container-low border border-outline-variant text-on-surface font-body text-base sm:text-sm placeholder:text-on-surface-variant focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                />
              </div>

              <div className="relative flex items-center">
                <Lock
                  className="w-5 h-5 text-on-surface-variant absolute left-4 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="trainer-login-password"
                  type={showLoginPw ? 'text' : 'password'}
                  autoComplete="current-password"
                  aria-label="Password"
                  placeholder="Password"
                  value={loginPassword}
                  onChange={(e) => {
                    setLoginPassword(e.target.value);
                    if (loginError) setLoginError('');
                  }}
                  className="w-full min-h-11 pl-11 pr-12 rounded-2xl bg-surface-container-low border border-outline-variant text-on-surface font-body text-base sm:text-sm placeholder:text-on-surface-variant focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowLoginPw((prev) => !prev)}
                  aria-label={showLoginPw ? 'Hide password' : 'Show password'}
                  className="absolute right-1 w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors"
                >
                  {showLoginPw ? (
                    <EyeOff className="w-5 h-5" aria-hidden="true" />
                  ) : (
                    <Eye className="w-5 h-5" aria-hidden="true" />
                  )}
                </button>
              </div>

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
                className="mt-0.5 w-full min-h-11 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary active:scale-[0.99] transition-all disabled:opacity-60"
              >
                {loginSubmitting ? 'Logging in…' : 'Log In'}
              </button>

              <button
                type="button"
                disabled={resetSending}
                onClick={() => void handleTrainerForgotPassword()}
                className="self-center min-h-[44px] px-3 py-1 font-label text-xs font-semibold text-on-surface-variant hover:text-primary transition-colors disabled:opacity-60"
              >
                {resetSending ? 'Sending reset link…' : 'Forgot password?'}
              </button>
            </form>

            <span className="font-label text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
              OR
            </span>

            <div className="w-full flex flex-col gap-2.5">
              <button
                type="button"
                disabled={Boolean(oauthPendingProvider)}
                onClick={() => oauth('Google', 'coach', undefined, 'login')}
                className="w-full min-h-11 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-sm font-semibold flex items-center justify-center gap-2.5 shadow-[0_2px_10px_rgba(20,22,25,0.05)] hover:bg-surface-container-low active:scale-[0.99] transition-all disabled:opacity-60"
              >
                {oauthPendingProvider === 'Google' ? (
                  <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" aria-hidden="true" />
                ) : (
                  <GoogleIcon />
                )}
                <span>{oauthPendingProvider === 'Google' ? 'Connecting to Google…' : 'Continue with Google'}</span>
              </button>

              <button
                type="button"
                disabled={Boolean(oauthPendingProvider)}
                onClick={() => oauth('Apple', 'coach', undefined, 'login')}
                className="w-full min-h-11 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-sm font-semibold flex items-center justify-center gap-2.5 shadow-[0_2px_10px_rgba(20,22,25,0.05)] hover:bg-surface-container-low active:scale-[0.99] transition-all disabled:opacity-60"
              >
                {oauthPendingProvider === 'Apple' ? (
                  <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" aria-hidden="true" />
                ) : (
                  <AppleIcon />
                )}
                <span>{oauthPendingProvider === 'Apple' ? 'Connecting to Apple…' : 'Continue with Apple'}</span>
              </button>
            </div>
          </main>

          {/* Bottom Sign Up Link */}
          <footer className="pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] text-center">
            <p className="font-body text-sm text-on-surface-variant">
              New to Calothrix?{' '}
              <button
                type="button"
                onClick={() => {
                  if (portalMismatch?.reason === 'missing-coach') {
                    startUpgradeToTrainer();
                  } else {
                    setAuthStep('trainer-signup');
                  }
                }}
                className="text-primary font-semibold hover:underline py-1"
              >
                Sign Up as Trainer
              </button>
            </p>
          </footer>
        </div>
      </div>
    );
  }

  // Screen 2: Trainer Sign Up
  if (authStep === 'trainer-signup') {
    return (
      <div className="min-h-[100dvh] bg-surface text-on-surface flex flex-col overflow-x-clip">
        <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-surface text-on-surface flex flex-col justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-[max(1.5rem,env(safe-area-inset-top))] pb-4 sm:pb-6">
          {/* Top Header */}
          <header className="grid grid-cols-3 items-center">
            <div className="justify-self-start">
              <button
                type="button"
                onClick={() => setAuthStep('trainer-login')}
                aria-label="Back to trainer log in"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_2px_10px_rgba(20,22,25,0.06)] hover:bg-surface-container-low active:scale-95 transition-all"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <h1 className="justify-self-center font-title text-lg font-semibold text-on-surface whitespace-nowrap">
              Trainer Sign Up
            </h1>
            <div aria-hidden="true" />
          </header>

          {/* Center Trainer Auth Options */}
          <main className="flex flex-col items-center gap-4 my-auto py-3">
            <div className="flex flex-col items-center gap-2.5">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-surface-container-low border border-outline-variant text-on-surface">
                <Dumbbell className="w-4 h-4 text-primary" aria-hidden="true" />
                <span className="font-label text-xs font-semibold">Coach &amp; Trainer Portal</span>
              </div>

              <h2 className="font-headline text-[22px] sm:text-2xl font-bold leading-[28px] sm:leading-[30px] tracking-[-0.25px] text-on-surface text-center text-balance max-w-xs">
                Coach smarter. Manage clients and plans in one place.
              </h2>
            </div>

            <div className="w-full flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setEnteredViaSocial(false);
                  setAuthStep('trainer-create-account');
                }}
                className="w-full min-h-11 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary active:scale-[0.99] transition-all"
              >
                Continue
              </button>
            </div>

            <span className="font-label text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
              OR
            </span>

            <div className="w-full flex flex-col gap-2.5">
              <button
                type="button"
                disabled={Boolean(oauthPendingProvider)}
                onClick={() => oauth('Google', 'coach', undefined, 'signup')}
                className="w-full min-h-11 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-sm font-semibold flex items-center justify-center gap-2.5 shadow-[0_2px_10px_rgba(20,22,25,0.05)] hover:bg-surface-container-low active:scale-[0.99] transition-all disabled:opacity-60"
              >
                {oauthPendingProvider === 'Google' ? (
                  <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" aria-hidden="true" />
                ) : (
                  <GoogleIcon />
                )}
                <span>{oauthPendingProvider === 'Google' ? 'Connecting to Google…' : 'Continue with Google'}</span>
              </button>

              <button
                type="button"
                disabled={Boolean(oauthPendingProvider)}
                onClick={() => oauth('Apple', 'coach', undefined, 'signup')}
                className="w-full min-h-11 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-sm font-semibold flex items-center justify-center gap-2.5 shadow-[0_2px_10px_rgba(20,22,25,0.05)] hover:bg-surface-container-low active:scale-[0.99] transition-all disabled:opacity-60"
              >
                {oauthPendingProvider === 'Apple' ? (
                  <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" aria-hidden="true" />
                ) : (
                  <AppleIcon />
                )}
                <span>{oauthPendingProvider === 'Apple' ? 'Connecting to Apple…' : 'Continue with Apple'}</span>
              </button>
            </div>

            <p className="font-body text-sm text-on-surface-variant text-center">
              Already have a trainer account?{' '}
              <button
                type="button"
                onClick={() => setAuthStep('trainer-login')}
                className="text-primary font-semibold hover:underline py-1"
              >
                Log In
              </button>
            </p>
          </main>

          {/* Bottom Legal Notice */}
          <footer className="pb-[max(0.75rem,env(safe-area-inset-bottom))] px-2">
            <p className="font-body text-xs leading-4 text-on-surface-variant text-center text-pretty">
              By continuing as a trainer, you agree to our{' '}
              <button
                type="button"
                onClick={() => setLegalDialog('privacy')}
                className="text-brand-green font-semibold hover:underline"
              >
                Privacy Policy
              </button>{' '}
              and{' '}
              <button
                type="button"
                onClick={() => setLegalDialog('guidelines')}
                className="text-brand-green font-semibold hover:underline"
              >
                Coach Guidelines
              </button>
              .
            </p>
          </footer>
        </div>
        {legalModal}
      </div>
    );
  }

  // Screen 3: Trainer Create Account (Compact mobile-first fit — no scroll needed)
  if (authStep === 'trainer-create-account') {
    const handleCreateAccount = (e: React.FormEvent) => {
      e.preventDefault();
      if (!fullName.trim()) {
        setCreateError('Please enter your full name.');
        return;
      }
      const trimmedEmail = workEmail.trim();
      if (!trimmedEmail || !trimmedEmail.includes('@')) {
        setCreateError('Please enter a valid work email address.');
        return;
      }
      if (createPassword.length < 10) {
        setCreateError('Password must be at least 10 characters long.');
        return;
      }
      if (!termsAccepted) {
        setCreateError('Please agree to the Terms & Conditions, Privacy Policy, and Coach Guidelines.');
        return;
      }
      setCreateError('');
      setEnteredViaSocial(false);
      setAuthStep('trainer-onboarding-specialty');
    };

    return (
      <div className="min-h-[100dvh] bg-surface text-on-surface flex flex-col overflow-x-clip">
        <form
          onSubmit={handleCreateAccount}
          className="min-h-[100dvh] w-full max-w-md mx-auto bg-surface text-on-surface flex flex-col justify-between px-5 pt-[max(0.875rem,env(safe-area-inset-top))] sm:pt-[max(1.25rem,env(safe-area-inset-top))] pb-3.5 sm:pb-5"
        >
          <div className="flex flex-col gap-3 sm:gap-4">
            <header className="grid grid-cols-3 items-center">
              <div className="justify-self-start">
                <button
                  type="button"
                  onClick={() => setAuthStep('trainer-signup')}
                  aria-label="Back to trainer sign up"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_2px_10px_rgba(20,22,25,0.06)] hover:bg-surface-container-low active:scale-95 transition-all"
                >
                  <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <h1 className="justify-self-center font-title text-lg font-semibold text-on-surface whitespace-nowrap">
                Create Account
              </h1>
              <div aria-hidden="true" />
            </header>

            <main className="flex flex-col gap-2.5 sm:gap-3.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-headline text-xl sm:text-2xl font-bold leading-tight tracking-[-0.25px] text-on-surface">
                  Set up your coach account
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-container-low border border-outline-variant text-on-surface font-label text-[11px] font-semibold shrink-0">
                  <Dumbbell className="w-3 h-3 text-primary" aria-hidden="true" />
                  Coach
                </span>
              </div>

              {/* Compact Profile Photo Picker */}
              <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-surface-container-low border border-outline-variant">
                <label htmlFor="trainer-photo-input" className="relative shrink-0 cursor-pointer group">
                  <div
                    className={`w-12 h-12 rounded-full bg-surface border-2 ${
                      photoPreviewUrl ? 'border-outline-variant' : 'border-dashed border-outline-variant'
                    } flex items-center justify-center overflow-hidden group-hover:border-primary transition-colors`}
                  >
                    {photoPreviewUrl ? (
                      <img
                        src={photoPreviewUrl}
                        alt="Trainer profile preview"
                        referrerPolicy="no-referrer"
                        onError={() => setPhotoPreviewUrl('')}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ImagePlus className="w-5 h-5 text-on-surface-variant" aria-hidden="true" />
                    )}
                  </div>
                  <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-sm">
                    <Camera className="w-3 h-3" aria-hidden="true" />
                  </span>
                </label>

                <div className="flex flex-col flex-1 min-w-0">
                  <label
                    htmlFor="trainer-photo-input"
                    className="font-label text-xs font-semibold text-on-surface cursor-pointer"
                  >
                    Profile Photo
                  </label>
                  <p className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                    Optional headshot for your clients
                  </p>
                </div>

                <label
                  htmlFor="trainer-photo-input"
                  className="shrink-0 min-h-[44px] px-3.5 py-1.5 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-xs font-semibold inline-flex items-center justify-center cursor-pointer hover:bg-surface-container transition-colors"
                >
                  {photoPreviewUrl ? 'Change' : 'Upload'}
                </label>
                <input
                  id="trainer-photo-input"
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="sr-only"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="trainer-name-input"
                  className="font-label text-xs font-semibold text-on-surface"
                >
                  Full Name
                </label>
                <input
                  id="trainer-name-input"
                  type="text"
                  autoComplete="name"
                  placeholder="Your full name"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (createError) setCreateError('');
                  }}
                  className="w-full min-h-11 px-3.5 rounded-xl bg-surface border border-outline-variant text-on-surface font-body text-base sm:text-sm placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="trainer-email-input"
                  className="font-label text-xs font-semibold text-on-surface"
                >
                  Work Email
                </label>
                <input
                  id="trainer-email-input"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint="next"
                  placeholder="you@example.com"
                  value={workEmail}
                  onChange={(e) => {
                    setWorkEmail(e.target.value);
                    if (createError) setCreateError('');
                  }}
                  className="w-full min-h-11 px-3.5 rounded-xl bg-surface border border-outline-variant text-on-surface font-body text-base sm:text-sm placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                />
              </div>

              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="trainer-password-input"
                    className="font-label text-xs font-semibold text-on-surface"
                  >
                    Password
                  </label>
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    10 characters minimum
                  </span>
                </div>
                <div className="relative flex items-center">
                  <input
                    id="trainer-password-input"
                    type={showCreatePw ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="Create a password"
                    value={createPassword}
                    onChange={(e) => {
                      setCreatePassword(e.target.value);
                      if (createError) setCreateError('');
                    }}
                    className="w-full min-h-11 pl-3.5 pr-11 rounded-xl bg-surface border border-outline-variant text-on-surface font-body text-base sm:text-sm placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCreatePw((prev) => !prev)}
                    aria-label={showCreatePw ? 'Hide password' : 'Show password'}
                    className="absolute right-0.5 w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors"
                  >
                    {showCreatePw ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex items-start gap-2.5 pt-1">
                <input
                  id="trainer-terms-checkbox"
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => {
                    setTermsAccepted(e.target.checked);
                    if (createError) setCreateError('');
                  }}
                  className="mt-0.5 w-5 h-5 rounded border-outline-variant text-primary focus:ring-primary shrink-0 cursor-pointer"
                />
                <span className="font-body text-xs leading-4 text-on-surface-variant text-pretty">
                  <label htmlFor="trainer-terms-checkbox" className="cursor-pointer">
                    I agree to Calothrix&apos;s{' '}
                  </label>
                  <button
                    type="button"
                    onClick={() => setLegalDialog('terms')}
                    className="text-brand-green font-semibold hover:underline"
                  >
                    Terms
                  </button>
                  ,{' '}
                  <button
                    type="button"
                    onClick={() => setLegalDialog('privacy')}
                    className="text-brand-green font-semibold hover:underline"
                  >
                    Privacy Policy
                  </button>
                  , and{' '}
                  <button
                    type="button"
                    onClick={() => setLegalDialog('guidelines')}
                    className="text-brand-green font-semibold hover:underline"
                  >
                    Coach Guidelines
                  </button>
                  .
                </span>
              </div>

              {createError && (
                <p role="alert" className="font-label text-xs font-medium text-brand-coral">
                  {createError}
                </p>
              )}
            </main>
          </div>

          <footer className="flex flex-col items-center gap-2 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="submit"
              className="w-full min-h-11 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary active:scale-[0.99] transition-all"
            >
              Continue
            </button>
            <p className="font-body text-xs text-on-surface-variant text-center">
              Already have a trainer account?{' '}
              <button
                type="button"
                onClick={() => setAuthStep('trainer-login')}
                className="text-primary font-semibold hover:underline py-0.5"
              >
                Log In
              </button>
            </p>
          </footer>
        </form>
        {legalModal}
      </div>
    );
  }

  // Screen 4: Step 1/4 — Trainer Specialty (Fits cleanly in 1 mobile screen)
  if (authStep === 'trainer-onboarding-specialty') {
    const toggleSpecialty = (item: SpecialtyOption) => {
      setSpecialties((prev) => {
        if (prev.includes(item)) {
          return prev.length > 1 ? prev.filter((s) => s !== item) : prev;
        }
        if (prev.length >= 3) {
          showToast('You can select up to 3 specialties');
          return prev;
        }
        return [...prev, item];
      });
    };

    return (
      <div className="min-h-[100dvh] bg-surface text-on-surface flex flex-col overflow-x-clip">
        <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-surface text-on-surface flex flex-col justify-between px-5 pt-[max(0.875rem,env(safe-area-inset-top))] sm:pt-[max(1.25rem,env(safe-area-inset-top))] pb-3.5 sm:pb-5">
          <div className="flex flex-col gap-3 sm:gap-4">
            <header className="grid grid-cols-3 items-center">
              <div className="justify-self-start">
                <button
                  type="button"
                  onClick={() => {
                    if (isOAuthOnboarding && accountRoles.includes('client')) {
                      void switchPortal('client');
                    } else if (isOAuthOnboarding) {
                      void cancelPendingOnboarding('trainer-signup');
                    } else {
                      setAuthStep(enteredViaSocial ? 'trainer-signup' : 'trainer-create-account');
                    }
                  }}
                  aria-label={
                    isOAuthOnboarding && accountRoles.includes('client')
                      ? 'Back to member portal'
                      : isOAuthOnboarding
                      ? 'Back to trainer sign up'
                      : 'Back to create account'
                  }
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_2px_10px_rgba(20,22,25,0.06)] hover:bg-surface-container-low active:scale-95 transition-all"
                >
                  <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <h1 className="justify-self-center font-title text-lg font-semibold text-on-surface">
                Specialty
              </h1>
              <button
                type="button"
                onClick={() => setAuthStep('trainer-onboarding-clients')}
                className="justify-self-end min-h-[44px] px-2.5 -mr-2 rounded-full inline-flex items-center justify-center font-label text-sm font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors"
              >
                Skip
              </button>
            </header>

            <TrainerProgressSegments filled={1} />

            <main className="flex flex-col gap-3 pt-1">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-[22px] sm:text-2xl font-bold leading-[28px] sm:leading-[30px] tracking-[-0.25px] text-on-surface text-balance">
                  What do you coach?
                </h2>
                <p className="font-body text-sm leading-5 text-on-surface-variant">
                  Select up to three focus areas for your coaching tools.
                </p>
              </div>

              <div
                className="flex flex-col gap-2"
                role="group"
                aria-label="Select up to three coaching specialties"
              >
                {SPECIALTY_OPTIONS.map((item) => {
                  const isSelected = specialties.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => toggleSpecialty(item)}
                      className={`w-full min-h-12 px-4 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors ${
                        isSelected
                          ? 'bg-surface-container-low border-2 border-primary'
                          : 'bg-surface border border-outline-variant hover:bg-surface-container-low'
                      }`}
                    >
                      <span className="font-title text-[15px] font-semibold text-on-surface">
                        {item}
                      </span>
                      <span
                        className={`w-6 h-6 shrink-0 rounded-lg border-2 flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'bg-primary border-primary text-on-primary'
                            : 'border-outline-variant text-transparent'
                        }`}
                      >
                        <Check className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </main>
          </div>

          <footer className="pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => setAuthStep('trainer-onboarding-clients')}
              className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary active:scale-[0.99] transition-all"
            >
              Continue
            </button>
          </footer>
        </div>
      </div>
    );
  }

  // Screen 5: Step 2/4 — Client Volume
  if (authStep === 'trainer-onboarding-clients') {
    return (
      <div className="min-h-[100dvh] bg-surface text-on-surface flex flex-col overflow-x-clip">
        <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-surface text-on-surface flex flex-col justify-between px-5 pt-[max(0.875rem,env(safe-area-inset-top))] sm:pt-[max(1.25rem,env(safe-area-inset-top))] pb-3.5 sm:pb-5">
          <div className="flex flex-col gap-3 sm:gap-4">
            <header className="grid grid-cols-3 items-center">
              <div className="justify-self-start">
                <button
                  type="button"
                  onClick={() => setAuthStep('trainer-onboarding-specialty')}
                  aria-label="Back to specialty"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_2px_10px_rgba(20,22,25,0.06)] hover:bg-surface-container-low active:scale-95 transition-all"
                >
                  <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <h1 className="justify-self-center font-title text-lg font-semibold text-on-surface">
                Clients
              </h1>
              <button
                type="button"
                onClick={() => setAuthStep('trainer-onboarding-certification')}
                className="justify-self-end min-h-[44px] px-2.5 -mr-2 rounded-full inline-flex items-center justify-center font-label text-sm font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors"
              >
                Skip
              </button>
            </header>

            <TrainerProgressSegments filled={2} />

            <main className="flex flex-col gap-3 pt-1">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-[22px] sm:text-2xl font-bold leading-[28px] sm:leading-[30px] tracking-[-0.25px] text-on-surface text-balance">
                  How many clients do you train?
                </h2>
                <p className="font-body text-sm leading-5 text-on-surface-variant">
                  We&apos;ll set up your roster and plan templates to match.
                </p>
              </div>

              <div className="flex flex-col gap-2" role="radiogroup" aria-label="Active client count">
                {CLIENT_VOLUME_OPTIONS.map((opt) => {
                  const isSelected = clientVolume === opt.title;
                  return (
                    <button
                      key={opt.title}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setClientVolume(opt.title)}
                      className={`w-full min-h-14 px-4 py-3 rounded-xl flex items-center justify-between gap-3 text-left transition-colors ${
                        isSelected
                          ? 'bg-surface-container-low border-2 border-primary'
                          : 'bg-surface border border-outline-variant hover:bg-surface-container-low'
                      }`}
                    >
                      <div className="flex flex-col">
                        <span className="font-title text-[15px] font-semibold text-on-surface">
                          {opt.title}
                        </span>
                        <span className="font-body text-xs sm:text-sm leading-5 text-on-surface-variant">
                          {opt.desc}
                        </span>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                          isSelected
                            ? 'border-primary'
                            : 'border-outline-variant'
                        }`}
                      >
                        {isSelected && <span className="w-2.5 h-2.5 rounded-full bg-primary" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </main>
          </div>

          <footer className="pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => setAuthStep('trainer-onboarding-certification')}
              className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary active:scale-[0.99] transition-all"
            >
              Continue
            </button>
          </footer>
        </div>
      </div>
    );
  }

  // Screen 6: Step 3/4 — Certification (Compact layout so Submit fits on mobile without scrolling)
  if (authStep === 'trainer-onboarding-certification') {
    const handleCertFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        showToast('Your certificate must be 10 MB or less');
        return;
      }
      const sizeKB = Math.max(1, Math.round(file.size / 1024));
      const sizeLabel = sizeKB > 1024 ? `${(sizeKB / 1024).toFixed(1)} MB` : `${sizeKB} KB`;
      setCertificate(file);
      setCertFileMeta({ name: file.name, sizeLabel });
    };

    return (
      <div className="min-h-[100dvh] bg-surface text-on-surface flex flex-col overflow-x-clip">
        <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-surface text-on-surface flex flex-col justify-between px-5 pt-[max(0.875rem,env(safe-area-inset-top))] sm:pt-[max(1.25rem,env(safe-area-inset-top))] pb-3.5 sm:pb-5">
          <div className="flex flex-col gap-3 sm:gap-4">
            <header className="grid grid-cols-3 items-center">
              <div className="justify-self-start">
                <button
                  type="button"
                  onClick={() => setAuthStep('trainer-onboarding-clients')}
                  aria-label="Back to client volume"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_2px_10px_rgba(20,22,25,0.06)] hover:bg-surface-container-low active:scale-95 transition-all"
                >
                  <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
              <h1 className="justify-self-center font-title text-lg font-semibold text-on-surface whitespace-nowrap">
                Certification
              </h1>
              <button
                type="button"
                onClick={() => setAuthStep('trainer-onboarding-code')}
                className="justify-self-end min-h-[44px] px-2.5 -mr-2 rounded-full inline-flex items-center justify-center font-label text-sm font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors"
              >
                Skip
              </button>
            </header>

            <TrainerProgressSegments filled={3} />

            <main className="flex flex-col gap-3 pt-1">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-[22px] sm:text-2xl font-bold leading-[28px] sm:leading-[30px] tracking-[-0.25px] text-on-surface text-balance">
                  Verify your coaching credentials
                </h2>
                <p className="font-body text-xs sm:text-sm leading-4 sm:leading-5 text-on-surface-variant text-pretty">
                  Optional — upload your certification to verify your coach profile.
                </p>
              </div>

              <div className="flex flex-col gap-2.5">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="trainer-cert-type"
                    className="font-label text-xs font-semibold text-on-surface"
                  >
                    Certification / Issuing Body
                  </label>
                  <input
                    id="trainer-cert-type"
                    type="text"
                    value={certIssuer}
                    onChange={(e) => setCertIssuer(e.target.value)}
                    placeholder="e.g. NASM-CPT, ACE, CSCS, ISSA"
                    className="w-full min-h-11 px-3.5 rounded-xl bg-surface border border-outline-variant text-on-surface font-body text-base sm:text-sm placeholder:text-on-surface-variant/70 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="trainer-cert-id"
                    className="font-label text-xs font-semibold text-on-surface"
                  >
                    Credential / License Number
                  </label>
                  <input
                    id="trainer-cert-id"
                    type="text"
                    value={certLicense}
                    onChange={(e) => setCertLicense(e.target.value)}
                    placeholder="e.g. CPT-849201"
                    className="w-full min-h-11 px-3.5 rounded-xl bg-surface border border-outline-variant text-on-surface font-body text-base sm:text-sm placeholder:text-on-surface-variant/70 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                  />
                </div>

                {/* Compact Horizontal Certificate File Upload */}
                <div className="flex flex-col gap-1">
                  <span className="font-label text-xs font-semibold text-on-surface">
                    Certificate Document
                  </span>
                  <label
                    htmlFor="trainer-cert-file"
                    className={`rounded-2xl border-2 px-3.5 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                      certFileMeta
                        ? 'border-brand-green bg-surface'
                        : 'border-dashed border-outline-variant bg-surface-container-low hover:border-primary'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full bg-surface border border-outline-variant flex items-center justify-center shrink-0">
                        {certFileMeta ? (
                          <CheckCircle2 className="w-5 h-5 text-brand-green" aria-hidden="true" />
                        ) : (
                          <FileUp className="w-5 h-5 text-on-surface" aria-hidden="true" />
                        )}
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-sm font-semibold text-on-surface truncate">
                          {certFileMeta ? certFileMeta.name : 'Upload certificate'}
                        </span>
                        <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                          {certFileMeta
                            ? `${certFileMeta.sizeLabel} · Ready`
                            : 'PDF, JPG, PNG · Max 10 MB'}
                        </span>
                      </div>
                    </div>
                    <span className="shrink-0 px-3 py-1.5 rounded-full bg-surface border border-outline-variant font-label text-xs font-semibold text-on-surface">
                      {certFileMeta ? 'Replace' : 'Choose'}
                    </span>
                  </label>
                  <input
                    id="trainer-cert-file"
                    type="file"
                    accept="application/pdf,.pdf,image/*"
                    onChange={handleCertFileChange}
                    className="sr-only"
                  />
                </div>

                {/* Compact Backend Verification Note */}
                <div className="rounded-2xl bg-surface-container-low border border-outline-variant px-3.5 py-2.5 flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                  <p className="font-label text-[11px] font-medium leading-[15px] text-on-surface-variant">
                    You can launch your coach workspace right away while credentials are reviewed.
                  </p>
                </div>
              </div>
            </main>
          </div>

          <footer className="pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => setAuthStep('trainer-onboarding-code')}
              className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary active:scale-[0.99] transition-all"
            >
              Submit &amp; Continue
            </button>
          </footer>
        </div>
      </div>
    );
  }

  // Screen 7: Step 4/4 — Trainer Invite Code
  const handleCopyInviteCode = async () => {
    const copied = await copyTextToClipboard(activeInviteCode);
    if (copied) {
      setCopiedCode(true);
      showToast(`Copied ${activeInviteCode}`);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } else {
      showToast('Could not copy invite code');
    }
  };

  return (
    <div className="min-h-[100dvh] bg-surface text-on-surface flex flex-col overflow-x-clip">
      <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-surface text-on-surface flex flex-col justify-between px-5 pt-[max(0.875rem,env(safe-area-inset-top))] sm:pt-[max(1.25rem,env(safe-area-inset-top))] pb-3.5 sm:pb-5">
        <div className="flex flex-col gap-3 sm:gap-4">
          <header className="grid grid-cols-3 items-center">
            <div className="justify-self-start">
              <button
                type="button"
                onClick={() => setAuthStep('trainer-onboarding-certification')}
                aria-label="Back to certification"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_2px_10px_rgba(20,22,25,0.06)] hover:bg-surface-container-low active:scale-95 transition-all"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <h1 className="justify-self-center font-title text-lg font-semibold text-on-surface whitespace-nowrap">
              Invite Code
            </h1>
            <div aria-hidden="true" />
          </header>

          <TrainerProgressSegments filled={4} />

          <main className="flex flex-col gap-3.5 pt-1">
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-[22px] sm:text-2xl font-bold leading-[28px] sm:leading-[30px] tracking-[-0.25px] text-on-surface text-balance">
                Your trainer code is ready!
              </h2>
              <p className="font-body text-sm leading-5 text-on-surface-variant text-pretty">
                Share this code with your clients so they can link their Calothrix account to you.
              </p>
            </div>

            {/* Generated Invite Code Card */}
            <section
              aria-label="Your trainer invite code"
              className="rounded-3xl bg-surface-container-low border border-outline-variant p-4 flex flex-col items-center gap-3"
            >
              <span className="font-label text-[11px] font-semibold text-on-surface-variant uppercase tracking-wider">
                Coach Invite Code
              </span>

              <div className="w-full py-3 px-4 rounded-2xl bg-surface border border-outline-variant flex items-center justify-center">
                <span className="font-headline text-2xl font-bold text-on-surface tracking-widest tabular-nums">
                  {activeInviteCode}
                </span>
              </div>

              <button
                type="button"
                onClick={handleCopyInviteCode}
                className="w-full min-h-11 px-4 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-sm font-semibold flex items-center justify-center gap-2 hover:bg-surface-container active:scale-[0.99] transition-all"
              >
                {copiedCode ? (
                  <Check className="w-4 h-4 text-brand-green" aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{copiedCode ? 'Copied!' : 'Copy Invite Code'}</span>
              </button>
            </section>

            {/* What Happens Next */}
            <ul className="flex flex-col gap-2.5" aria-label="How client linking works">
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <span className="font-body text-xs sm:text-sm leading-5 text-on-surface-variant">
                  Clients enter this code during onboarding or in Profile settings.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 mt-0.5">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                </span>
                <span className="font-body text-xs sm:text-sm leading-5 text-on-surface-variant">
                  Assign custom macro targets, recipes, and workout splits anytime.
                </span>
              </li>
            </ul>
          </main>
        </div>

        <footer className="pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-col gap-2">
          {signupError && (
            <p role="alert" className="font-label text-xs font-medium text-brand-coral text-center px-1">
              {signupError}
            </p>
          )}
          <button
            type="button"
            disabled={signupSubmitting}
            onClick={() => finishTrainerSignup(`Coach workspace ready (${activeInviteCode})`)}
            className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary active:scale-[0.99] transition-all disabled:opacity-60"
          >
            {signupSubmitting ? 'Setting up workspace…' : 'Go to Coach Dashboard'}
          </button>
        </footer>
      </div>
    </div>
  );
}
