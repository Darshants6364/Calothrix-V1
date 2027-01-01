import React, { useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Award,
  BadgeCheck,
  Camera,
  Check,
  CloudUpload,
  Dumbbell,
  Eye,
  FileUp,
  Flame,
  Footprints,
  HeartPulse,
  Loader2,
  Star,
  Utensils,
  X,
  Zap,
} from 'lucide-react';
import {
  useAndroidBackHandler,
  type CoachCertification,
  type CoachProfileInfo,
} from '../../context/CalothrixContext';
import { isAllowedCertificateFile, isAllowedImageFile } from '../../utils/recipeMedia';

export const DEFAULT_COACH_TITLE = 'Coach';

export const SPECIALTY_CHIP_OPTIONS: {
  id: string;
  label: string;
  shortLabel: string;
  Icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}[] = [
  { id: 'strength', label: 'Strength Training', shortLabel: 'Strength', Icon: Dumbbell },
  { id: 'muscle-gain', label: 'Muscle Gain', shortLabel: 'Muscle Gain', Icon: Zap },
  { id: 'macro', label: 'Macro Coaching', shortLabel: 'Macro Coaching', Icon: Utensils },
  { id: 'fat-loss', label: 'Fat Loss', shortLabel: 'Fat Loss', Icon: Flame },
  { id: 'mobility', label: 'Mobility', shortLabel: 'Mobility', Icon: Activity },
  { id: 'conditioning', label: 'Conditioning', shortLabel: 'Conditioning', Icon: Footprints },
];

export function formatShortExperience(experience?: string): string {
  const raw = (experience || '').trim();
  if (!raw) return '—';
  const match = raw.match(/^(\d+(?:\.\d+)?)\s*(?:years?|yrs?)$/i);
  if (match) return `${match[1]} yrs`;
  if (raw.length > 8) return raw.replace(/\byears?\b/i, 'yrs');
  return raw;
}

export function formatCompactCertSummary(certs: CoachCertification[]): string {
  if (certs.length === 0) return 'Add credentials & licenses';
  const labels = certs.slice(0, 2).map((c) => {
    if (c.title === 'NASM Certified Personal Trainer') return 'NASM-CPT';
    if (c.title === 'Precision Nutrition Level 1') return 'Precision Nutrition L1';
    return c.title;
  });
  return labels.join(' · ');
}

export function formatCompactSpecialtiesSummary(specialties: string[]): string {
  if (specialties.length === 0) return 'Add specialties & bio';
  return specialties
    .slice(0, 3)
    .map((item) => {
      const match = SPECIALTY_CHIP_OPTIONS.find(
        (opt) => opt.label.toLowerCase() === item.toLowerCase()
      );
      if (match) return match.shortLabel;
      if (item.toLowerCase() === 'hypertrophy') return 'Muscle Gain';
      if (item === 'Strength & Muscle Gain') return 'Strength';
      if (item === 'Fat Loss & Nutrition') return 'Macro Coaching';
      return item;
    })
    .join(' · ');
}

export function normalizeInitialSpecialties(specialties: string[]): string[] {
  const validLabels = new Set(SPECIALTY_CHIP_OPTIONS.map((o) => o.label));
  const mapped: string[] = [];
  for (const raw of specialties) {
    if (validLabels.has(raw)) {
      if (!mapped.includes(raw)) mapped.push(raw);
    } else if (raw === 'Hypertrophy' || raw.toLowerCase() === 'hypertrophy') {
      if (!mapped.includes('Muscle Gain')) mapped.push('Muscle Gain');
    } else if (raw === 'Strength & Muscle Gain') {
      if (!mapped.includes('Strength Training')) mapped.push('Strength Training');
      if (!mapped.includes('Muscle Gain')) mapped.push('Muscle Gain');
    } else if (raw === 'Fat Loss & Nutrition') {
      if (!mapped.includes('Macro Coaching')) mapped.push('Macro Coaching');
    } else if (raw === 'Athletic Conditioning') {
      if (!mapped.includes('Conditioning')) mapped.push('Conditioning');
    } else if (raw === 'Mobility & Recovery') {
      if (!mapped.includes('Mobility')) mapped.push('Mobility');
    }
  }
  return mapped.slice(0, 4);
}

export function getEffectiveCertifications(coachInfo: CoachProfileInfo): CoachCertification[] {
  if (coachInfo.certifications && coachInfo.certifications.length > 0) {
    return coachInfo.certifications;
  }
  if (coachInfo.certIssuer || coachInfo.certLicense || coachInfo.certFileName) {
    return [
      {
        id: 'onboarding-cert',
        title: coachInfo.certIssuer?.trim() || coachInfo.certFileName || 'Submitted Certificate',
        issuer: coachInfo.certIssuer?.trim() || '',
        credentialId: coachInfo.certLicense?.trim() || '',
        validity: 'Pending review',
        status: 'Pending',
        icon: 'award',
        fileName: coachInfo.certFileName,
      },
    ];
  }
  return [];
}

function formatValidityShort(validity: string): string {
  return validity.replace(/\s*thru\s*/i, ' ');
}

function useInlineToast() {
  const [label, setLabel] = useState('');

  useEffect(() => {
    if (!label) return;
    const t = window.setTimeout(() => setLabel(''), 1600);
    return () => window.clearTimeout(t);
  }, [label]);

  return { toastLabel: label, showInlineToast: (msg: string) => setLabel(msg) };
}

function isRenderableAvatar(url?: string): boolean {
  if (!url) return false;
  return url.startsWith('data:') || url.startsWith('http') || url.startsWith('blob:');
}

/* ------------------------------------------------------------------ */
/* 1. PERSONAL DETAILS SUB-PAGE                                       */
/* ------------------------------------------------------------------ */

interface CoachPersonalDetailsViewProps {
  coachDisplayName: string;
  coachInitials: string;
  avatarUrl?: string;
  email?: string;
  coachInfo: CoachProfileInfo;
  onUpdateCoachInfo: (patch: Partial<CoachProfileInfo>) => void;
  onDeleteAccount?: () => Promise<void>;
  onBack: () => void;
  onShowToast: (msg: string) => void;
}

export function CoachPersonalDetailsView({
  coachDisplayName,
  coachInitials,
  avatarUrl,
  email,
  coachInfo,
  onUpdateCoachInfo,
  onDeleteAccount,
  onBack,
  onShowToast,
}: CoachPersonalDetailsViewProps) {
  const [name, setName] = useState(coachDisplayName);
  const [title, setTitle] = useState(coachInfo.title ?? '');
  const [experience, setExperience] = useState(coachInfo.experience ?? '');
  const [location, setLocation] = useState(coachInfo.location ?? '');
  const [phone, setPhone] = useState(coachInfo.phone ?? '');
  const [previewAvatar, setPreviewAvatar] = useState<string | undefined>(avatarUrl);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [accountOptionsOpen, setAccountOptionsOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const { toastLabel, showInlineToast } = useInlineToast();

  useAndroidBackHandler(deleteModalOpen, () => {
    if (!deleting) setDeleteModalOpen(false);
    return true;
  }, 10);

  useEffect(() => {
    if (!deleteModalOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) {
        e.stopPropagation();
        setDeleteModalOpen(false);
      }
    };
    window.addEventListener('keydown', onEsc, true);
    return () => window.removeEventListener('keydown', onEsc, true);
  }, [deleteModalOpen, deleting]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [previewAvatar]);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isAllowedImageFile(file)) {
      onShowToast('Please choose an image file');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      onShowToast('Choose an image under 10 MB');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const rawDataUrl = reader.result;
      // Downscale uploaded avatar so localStorage stays well under quota
      const img = new Image();
      img.onload = () => {
        const maxSide = 320;
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const w = Math.max(1, Math.round((img.naturalWidth || maxSide) * scale));
        const h = Math.max(1, Math.round((img.naturalHeight || maxSide) * scale));
        try {
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, w, h);
            setPreviewAvatar(canvas.toDataURL('image/jpeg', 0.84));
            return;
          }
        } catch {
          // Fall back to original data URL if canvas resize fails
        }
        setPreviewAvatar(rawDataUrl);
      };
      img.onerror = () => setPreviewAvatar(rawDataUrl);
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim() || coachDisplayName;

    onUpdateCoachInfo({
      displayName: trimmedName,
      avatarUrl: previewAvatar,
      title: title.trim() || undefined,
      experience: experience.trim() || undefined,
      location: location.trim() || undefined,
      phone: phone.trim() || undefined,
    });
    showInlineToast('Saved');
    onShowToast('Personal details saved');
  };

  const displayInitials =
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || coachInitials;

  return (
    <div className="min-h-[100dvh] bg-[#F4F6F9] text-on-surface flex flex-col overflow-x-clip">
      {/* Contextual Header */}
      <header className="sticky top-0 z-20 bg-[#F4F6F9] px-4 sm:px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-2">
        <div className="w-full max-w-md lg:max-w-3xl mx-auto grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <div className="justify-self-start min-w-11">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to profile"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface shadow-[0_2px_10px_rgba(17,24,39,0.06)] border border-outline-variant/70 text-on-surface hover:bg-surface-container-low transition-colors"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
          <h1 className="justify-self-center font-headline text-[18px] leading-6 font-bold text-on-surface truncate max-w-full">
            Personal Details
          </h1>
          <div role="status" aria-live="polite" className="justify-self-end min-w-11 flex justify-end">
            {toastLabel && (
              <span className="px-2.5 py-1 rounded-full bg-primary text-on-primary font-label text-[11px] font-medium pointer-events-none whitespace-nowrap max-w-[110px] truncate">
                {toastLabel}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <form
        onSubmit={handleSave}
        className="w-full max-w-md lg:max-w-3xl mx-auto flex-1 px-4 sm:px-5 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-5"
      >
        <div className="flex flex-col gap-4">
          {/* Profile Photo Card */}
          <section
            aria-label="Coach photo"
            className="rounded-[26px] bg-surface p-4 shadow-[0_8px_28px_rgba(17,24,39,0.06)] border border-outline-variant/70 flex items-center justify-between gap-4"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-16 h-16 rounded-full overflow-hidden border border-outline-variant/60 bg-primary text-on-primary font-headline text-lg font-bold flex items-center justify-center shrink-0">
                {isRenderableAvatar(previewAvatar) && !avatarFailed ? (
                  <img
                    src={previewAvatar}
                    alt={name || coachDisplayName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  displayInitials
                )}
              </div>
              <div className="flex flex-col min-w-0">
                <span className="font-headline text-[15px] leading-5 font-semibold text-on-surface">
                  Profile Photo
                </span>
                <span className="font-label text-[11px] leading-[14px] font-medium text-on-surface-variant">
                  Shown on your profile &amp; invite pass
                </span>
              </div>
            </div>
            <label className="cursor-pointer shrink-0 inline-flex items-center gap-1.5 min-h-11 px-3.5 py-1.5 rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-label text-[12px] font-semibold hover:bg-surface-container transition-colors">
              <Camera className="w-[15px] h-[15px]" aria-hidden="true" />
              <span>Change</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleAvatarChange}
                className="hidden"
              />
            </label>
          </section>

          {/* Coach Details Form */}
          <section
            aria-label="Personal information"
            className="rounded-[20px] bg-surface p-4 shadow-[0_4px_16px_rgba(17,24,39,0.05)] border border-outline-variant/70 flex flex-col gap-3.5"
          >
            <div className="flex flex-col gap-1">
              <label
                htmlFor="coach-name"
                className="font-label text-[12px] font-semibold text-on-surface-variant"
              >
                Full Name
              </label>
              <input
                id="coach-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[14px] bg-surface-container-low border border-outline-variant text-on-surface font-body text-base sm:text-[14px] focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="coach-title"
                className="font-label text-[12px] font-semibold text-on-surface-variant"
              >
                Coaching Title
              </label>
              <input
                id="coach-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Strength & Nutrition Coach"
                className="w-full px-3.5 py-2.5 rounded-[14px] bg-surface-container-low border border-outline-variant text-on-surface font-body text-base sm:text-[14px] focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
              />
            </div>

            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1 min-w-0">
                <label
                  htmlFor="coach-exp"
                  className="font-label text-[12px] font-semibold text-on-surface-variant"
                >
                  Experience
                </label>
                <input
                  id="coach-exp"
                  type="text"
                  value={experience}
                  onChange={(e) => setExperience(e.target.value)}
                  placeholder="e.g., 4 years"
                  className="w-full px-3.5 py-2.5 rounded-[14px] bg-surface-container-low border border-outline-variant text-on-surface font-body text-base sm:text-[14px] focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                />
              </div>
              <div className="flex flex-col gap-1 min-w-0">
                <label
                  htmlFor="coach-city"
                  className="font-label text-[12px] font-semibold text-on-surface-variant"
                >
                  Location
                </label>
                <input
                  id="coach-city"
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="City, Country"
                  className="w-full px-3.5 py-2.5 rounded-[14px] bg-surface-container-low border border-outline-variant text-on-surface font-body text-base sm:text-[14px] focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="coach-email"
                className="font-label text-[12px] font-semibold text-on-surface-variant"
              >
                Email
              </label>
              <input
                id="coach-email"
                type="email"
                value={email || ''}
                readOnly
                placeholder="—"
                className="w-full px-3.5 py-2.5 rounded-[14px] bg-surface-container-low/70 border border-outline-variant/70 text-on-surface-variant font-body text-base sm:text-[14px] outline-none cursor-default"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label
                htmlFor="coach-phone"
                className="font-label text-[12px] font-semibold text-on-surface-variant"
              >
                Phone
              </label>
              <input
                id="coach-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone number"
                className="w-full px-3.5 py-2.5 rounded-[14px] bg-surface-container-low border border-outline-variant text-on-surface font-body text-base sm:text-[14px] focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
              />
            </div>
          </section>
        </div>

        {/* Save Details CTA */}
        <button
          type="submit"
          className="w-full min-h-12 px-5 rounded-full bg-primary text-on-primary font-label text-[14px] font-semibold flex items-center justify-center gap-2 shadow-[0_6px_18px_rgba(30,32,37,0.18)] hover:bg-secondary active:scale-[0.99] transition-all"
        >
          <Check className="w-5 h-5" aria-hidden="true" />
          <span>Save Details</span>
        </button>
      </form>

      {onDeleteAccount && (
        <div className="w-full max-w-md lg:max-w-3xl mx-auto px-4 sm:px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-1">
          <button
            type="button"
            aria-expanded={accountOptionsOpen}
            onClick={() => setAccountOptionsOpen((prev) => !prev)}
            className="min-h-11 inline-flex items-center font-label text-[11px] font-medium text-on-surface-variant/75 hover:text-on-surface-variant py-1 px-3 transition-colors"
          >
            Manage account
          </button>
          {accountOptionsOpen && (
            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setDeleteModalOpen(true);
              }}
              className="min-h-11 inline-flex items-center font-label text-xs font-medium text-on-surface-variant hover:text-brand-coral py-1.5 px-3 transition-colors"
            >
              Close and delete account
            </button>
          )}
        </div>
      )}

      {deleteModalOpen && onDeleteAccount && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="coach-delete-account-title"
          onClick={() => {
            if (!deleting) setDeleteModalOpen(false);
          }}
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4 border border-outline-variant shadow-2xl"
          >
            <div className="flex flex-col gap-1.5">
              <h2
                id="coach-delete-account-title"
                className="font-headline text-xl font-bold text-on-surface"
              >
                Delete your Calothrix account?
              </h2>
              <p className="font-body text-sm text-on-surface-variant leading-relaxed">
                This permanently deletes your coach profile, client links, plans, recipes, messages,
                and any personal Member logs on this account. This cannot be undone.
              </p>
            </div>

            {deleteError && (
              <p role="alert" className="rounded-xl bg-brand-coral/10 border border-brand-coral/30 px-3 py-2 font-body text-xs text-brand-coral">
                {deleteError}
              </p>
            )}

            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteModalOpen(false)}
                className="flex-1 min-h-12 px-4 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-sm font-semibold hover:bg-surface-container-low disabled:opacity-50"
              >
                Keep account
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={async () => {
                  if (deleting) return;
                  setDeleting(true);
                  setDeleteError(null);
                  try {
                    await onDeleteAccount();
                    setDeleteModalOpen(false);
                  } catch (err) {
                    setDeleteError(
                      err instanceof Error
                        ? err.message
                        : 'Could not delete account right now. Please try again.'
                    );
                    setDeleting(false);
                  }
                }}
                className="flex-1 min-h-12 px-4 rounded-full bg-brand-coral text-white font-label text-sm font-semibold inline-flex items-center justify-center gap-2 hover:brightness-95 active:scale-[0.98] disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{deleting ? 'Deleting...' : 'Delete permanently'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. CLIENT REVIEWS SUB-PAGE                                         */
/* ------------------------------------------------------------------ */

export function CoachClientReviewsView({
  onBack,
}: {
  coachDisplayName?: string;
  onBack: () => void;
}) {
  return (
    <div className="min-h-[100dvh] bg-[#F4F6F9] text-on-surface flex flex-col overflow-x-clip">
      {/* Contextual Header */}
      <header className="sticky top-0 z-20 bg-[#F4F6F9] px-4 sm:px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-2">
        <div className="w-full max-w-md lg:max-w-3xl mx-auto grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <div className="justify-self-start min-w-11">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to profile"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface shadow-[0_2px_10px_rgba(17,24,39,0.06)] border border-outline-variant/70 text-on-surface hover:bg-surface-container-low transition-colors"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
          <h1 className="justify-self-center font-headline text-[18px] leading-6 font-bold text-on-surface truncate max-w-full">
            Client Reviews
          </h1>
          <span className="w-11 justify-self-end" aria-hidden="true" />
        </div>
      </header>

      {/* Main Content */}
      <main className="w-full max-w-md lg:max-w-3xl mx-auto flex-1 px-4 sm:px-5 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
        {/* Rating Summary Card */}
        <section
          aria-label="Rating summary"
          className="rounded-[26px] bg-surface p-4 shadow-[0_8px_28px_rgba(17,24,39,0.06)] border border-outline-variant/70 flex items-center gap-3.5 sm:gap-5"
        >
          <div className="flex flex-col items-center justify-center shrink-0 pl-1">
            <span className="font-headline text-[32px] leading-9 tracking-[-0.5px] font-bold text-on-surface tabular-nums">
              —
            </span>
            <div className="flex items-center gap-0.5 text-outline-variant mt-1" aria-label="No ratings yet">
              {[0, 1, 2, 3, 4].map((idx) => (
                <Star
                  key={idx}
                  className="w-3.5 h-3.5 text-outline-variant"
                  aria-hidden="true"
                />
              ))}
            </div>
            <span className="font-label text-[11px] leading-[14px] font-medium text-on-surface-variant mt-1">
              0 reviews
            </span>
          </div>

          <div className="flex-1 min-w-0 flex flex-col gap-1.5">
            {[5, 4, 3, 2, 1].map((star) => (
              <div key={star} className="flex items-center gap-2">
                <span className="font-label text-[11px] font-medium text-on-surface-variant w-3">
                  {star}
                </span>
                <div className="flex-1 h-1.5 rounded-full bg-surface-container-low overflow-hidden" />
              </div>
            ))}
          </div>
        </section>

        {/* Empty State */}
        <section
          aria-label="No client reviews"
          className="rounded-[20px] bg-surface p-6 shadow-[0_4px_16px_rgba(17,24,39,0.05)] border border-outline-variant/70 flex flex-col items-center text-center gap-2"
        >
          <span className="w-11 h-11 rounded-full bg-surface-container-low text-on-surface-variant flex items-center justify-center">
            <Star className="w-5 h-5" aria-hidden="true" />
          </span>
          <h2 className="font-title text-[15px] leading-5 font-semibold text-on-surface">
            No client reviews yet
          </h2>
          <p className="font-body text-[13px] leading-5 text-on-surface-variant max-w-xs">
            Reviews from your connected clients will appear here once they share feedback on your coaching.
          </p>
        </section>
      </main>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. CERTIFICATIONS SUB-PAGE                                         */
/* ------------------------------------------------------------------ */

function CertBadgeIcon({ icon }: { icon?: CoachCertification['icon'] }) {
  if (icon === 'nutrition') {
    return (
      <span className="w-10 h-10 rounded-full bg-[#EAF5FE] text-[#2B8FD4] flex items-center justify-center shrink-0">
        <Utensils className="w-5 h-5" aria-hidden="true" />
      </span>
    );
  }
  if (icon === 'medical') {
    return (
      <span className="w-10 h-10 rounded-full bg-surface-container-low text-on-surface flex items-center justify-center shrink-0">
        <HeartPulse className="w-5 h-5" aria-hidden="true" />
      </span>
    );
  }
  if (icon === 'award') {
    return (
      <span className="w-10 h-10 rounded-full bg-[#EAF5FE] text-[#2B8FD4] flex items-center justify-center shrink-0">
        <Award className="w-5 h-5" aria-hidden="true" />
      </span>
    );
  }
  return (
    <span className="w-10 h-10 rounded-full bg-[#E8F5EC] text-[#15803D] flex items-center justify-center shrink-0">
      <BadgeCheck className="w-5 h-5" aria-hidden="true" />
    </span>
  );
}

export function CoachCertificationsView({
  coachDisplayName,
  coachInfo,
  onUpdateCoachInfo,
  onBack,
  onShowToast,
}: {
  coachDisplayName: string;
  coachInfo: CoachProfileInfo;
  onUpdateCoachInfo: (patch: Partial<CoachProfileInfo>) => void;
  onBack: () => void;
  onShowToast: (msg: string) => void;
}) {
  const certs = getEffectiveCertifications(coachInfo);
  const [viewingCert, setViewingCert] = useState<CoachCertification | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newIssuer, setNewIssuer] = useState('');
  const [newId, setNewId] = useState('');
  const [selectedFileName, setSelectedFileName] = useState('');
  const { toastLabel, showInlineToast } = useInlineToast();

  useAndroidBackHandler(Boolean(viewingCert || uploadOpen), () => {
    setViewingCert(null);
    setUploadOpen(false);
    return true;
  }, 10);

  useEffect(() => {
    if (!viewingCert && !uploadOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setViewingCert(null);
        setUploadOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewingCert, uploadOpen]);

  const handleSubmitCert = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) {
      onShowToast('Enter a certificate name');
      return;
    }
    const issuer = newIssuer.trim();
    const credentialId = newId.trim();

    const nextCert: CoachCertification = {
      id: `cert-${Date.now()}`,
      title,
      issuer,
      credentialId,
      validity: 'Pending review',
      status: 'Pending',
      icon: 'award',
      fileName: selectedFileName || undefined,
    };

    const nextList = [...certs, nextCert];
    onUpdateCoachInfo({
      certifications: nextList,
      certFileName: selectedFileName || coachInfo.certFileName,
    });

    setNewTitle('');
    setNewIssuer('');
    setNewId('');
    setSelectedFileName('');
    setUploadOpen(false);
    showInlineToast('Uploaded');
    onShowToast('Certificate uploaded for review');
  };

  return (
    <div className="min-h-[100dvh] bg-[#F4F6F9] text-on-surface flex flex-col overflow-x-clip">
      {/* Contextual Header */}
      <header className="sticky top-0 z-20 bg-[#F4F6F9] px-4 sm:px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-2">
        <div className="w-full max-w-md lg:max-w-3xl mx-auto grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <div className="justify-self-start min-w-11">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to profile"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface shadow-[0_2px_10px_rgba(17,24,39,0.06)] border border-outline-variant/70 text-on-surface hover:bg-surface-container-low transition-colors"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
          <h1 className="justify-self-center font-headline text-[18px] leading-6 font-bold text-on-surface truncate max-w-full">
            Certifications
          </h1>
          <div role="status" aria-live="polite" className="justify-self-end min-w-11 flex justify-end">
            {toastLabel && (
              <span className="px-2.5 py-1 rounded-full bg-primary text-on-primary font-label text-[11px] font-medium pointer-events-none whitespace-nowrap max-w-[110px] truncate">
                {toastLabel}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="w-full max-w-md lg:max-w-3xl mx-auto flex-1 px-4 sm:px-5 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-5">
        <div className="flex flex-col gap-3">
          <p className="font-body text-[14px] leading-5 text-on-surface-variant">
            View your verified certificates or upload a new credential to display on your
            coach profile.
          </p>

          {/* Credential Cards */}
          <section aria-label="Credentials" className="flex flex-col gap-3">
            {certs.length === 0 ? (
              <div className="rounded-[20px] bg-surface p-6 shadow-[0_4px_16px_rgba(17,24,39,0.05)] border border-outline-variant/70 flex flex-col items-center text-center gap-2">
                <span className="w-11 h-11 rounded-full bg-surface-container-low text-on-surface-variant flex items-center justify-center">
                  <Award className="w-5 h-5" aria-hidden="true" />
                </span>
                <h2 className="font-title text-[15px] leading-5 font-semibold text-on-surface">
                  No certifications added yet
                </h2>
                <p className="font-body text-[13px] leading-5 text-on-surface-variant max-w-xs">
                  Upload your coaching credentials or licenses to display them on your profile.
                </p>
              </div>
            ) : (
              certs.map((cert) => (
                <article
                  key={cert.id}
                  className="rounded-[20px] bg-surface p-4 shadow-[0_4px_16px_rgba(17,24,39,0.05)] border border-outline-variant/70 flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <CertBadgeIcon icon={cert.icon} />
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-[15px] leading-5 font-semibold text-on-surface">
                          {cert.title}
                        </span>
                        {cert.issuer && (
                          <span className="font-label text-[11px] leading-[14px] font-medium text-on-surface-variant">
                            {cert.issuer}
                          </span>
                        )}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-md font-label text-[11px] font-semibold shrink-0 ${
                        cert.status === 'Verified'
                          ? 'bg-[#E8F5EC] text-[#15803D]'
                          : 'bg-surface-container-low text-on-surface-variant'
                      }`}
                    >
                      {cert.status}
                    </span>
                  </div>

                  <div className="rounded-[14px] bg-surface-container-low border border-outline-variant/60 px-3 py-2 flex items-center justify-between gap-2">
                    <span className="font-mono text-[12px] leading-4 font-semibold text-on-surface truncate">
                      {cert.credentialId ? `${cert.credentialId} · ` : ''}
                      {cert.status === 'Pending'
                        ? 'Uploaded'
                        : formatValidityShort(cert.validity)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setViewingCert(cert)}
                      className="inline-flex items-center gap-1 min-h-11 px-3 py-1 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-[11px] font-semibold hover:bg-surface-container transition-colors shrink-0"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>View</span>
                    </button>
                  </div>
                </article>
              ))
            )}
          </section>
        </div>

        {/* Upload Certificate CTA */}
        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="w-full min-h-12 px-5 rounded-full bg-primary text-on-primary font-label text-[14px] font-semibold flex items-center justify-center gap-2 shadow-[0_6px_18px_rgba(30,32,37,0.18)] hover:bg-secondary active:scale-[0.99] transition-all"
        >
          <FileUp className="w-5 h-5" aria-hidden="true" />
          <span>Upload Certificate</span>
        </button>
      </main>

      {/* View Certificate Preview Modal */}
      {viewingCert && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="view-cert-modal-title"
          onClick={() => setViewingCert(null)}
          className="fixed inset-0 z-40 bg-on-surface/45 flex items-center justify-center p-4 sm:p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-[26px] bg-surface p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col gap-4 border border-outline-variant shadow-[0_16px_40px_rgba(17,24,39,0.18)]"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="view-cert-modal-title"
                className="font-headline text-[18px] leading-6 font-bold text-on-surface"
              >
                Certificate
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setViewingCert(null)}
                className="w-11 h-11 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container transition-colors shrink-0"
              >
                <X className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-[20px] bg-surface-container-low border border-outline-variant p-5 flex flex-col items-center text-center gap-3">
              <span
                className={`w-12 h-12 rounded-full flex items-center justify-center ${
                  viewingCert.status === 'Verified'
                    ? 'bg-[#E8F5EC] text-[#15803D]'
                    : 'bg-[#EAF5FE] text-[#2B8FD4]'
                }`}
              >
                <Award className="w-[26px] h-[26px]" aria-hidden="true" />
              </span>
              <div className="flex flex-col gap-1">
                <span className="font-label text-[11px] font-medium uppercase tracking-wider text-on-surface-variant">
                  Official Credential
                </span>
                <span className="font-headline text-[15px] leading-5 font-semibold text-on-surface">
                  {viewingCert.title}
                </span>
                <span className="font-label text-[12px] font-semibold text-on-surface-variant">
                  {viewingCert.issuer}
                </span>
              </div>
              <div className="w-full h-px bg-outline-variant my-1" />
              <div className="w-full flex items-center justify-between text-left gap-3">
                <div className="flex flex-col min-w-0">
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    Issued To
                  </span>
                  <span className="font-label text-[12px] font-semibold text-on-surface truncate">
                    {coachDisplayName}
                  </span>
                </div>
                <div className="flex flex-col text-right shrink-0">
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    Credential ID
                  </span>
                  <span className="font-mono text-[12px] font-semibold text-on-surface">
                    {viewingCert.credentialId}
                  </span>
                </div>
              </div>
              {viewingCert.fileName && (
                <span className="font-label text-[11px] text-on-surface-variant truncate max-w-full">
                  File: {viewingCert.fileName}
                </span>
              )}
            </div>

            <span
              className={`font-label text-[11px] text-center font-semibold ${
                viewingCert.status === 'Verified'
                  ? 'text-[#15803D]'
                  : 'text-on-surface-variant'
              }`}
            >
              {viewingCert.validity} ·{' '}
              {viewingCert.status === 'Verified'
                ? 'Verified by Calothrix'
                : 'Awaiting review'}
            </span>
          </div>
        </div>
      )}

      {/* Upload Certificate Bottom Sheet */}
      {uploadOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="upload-cert-modal-title"
          onClick={() => setUploadOpen(false)}
          className="fixed inset-0 z-40 bg-on-surface/45 flex items-end sm:items-center justify-center sm:p-4"
        >
          <form
            onSubmit={handleSubmitCert}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-[26px] sm:rounded-[26px] bg-surface px-4 sm:px-6 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4 border-t sm:border border-outline-variant shadow-[0_-12px_36px_rgba(20,22,25,0.14)]"
          >
            <div className="flex items-center justify-between">
              <h2
                id="upload-cert-modal-title"
                className="font-headline text-[18px] leading-6 font-bold text-on-surface"
              >
                Upload Certificate
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setUploadOpen(false)}
                className="w-11 h-11 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container transition-colors"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="new-cert-title"
                  className="font-label text-[12px] font-semibold text-on-surface-variant"
                >
                  Certificate Name
                </label>
                <input
                  id="new-cert-title"
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g., CSCS Strength & Conditioning"
                  className="w-full px-3.5 py-2.5 rounded-[14px] bg-surface-container-low border border-outline-variant text-on-surface font-body text-base sm:text-[14px] focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                />
              </div>

              <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5">
                <div className="flex flex-col gap-1 min-w-0">
                  <label
                    htmlFor="new-cert-issuer"
                    className="font-label text-[12px] font-semibold text-on-surface-variant"
                  >
                    Issuing Body
                  </label>
                  <input
                    id="new-cert-issuer"
                    type="text"
                    value={newIssuer}
                    onChange={(e) => setNewIssuer(e.target.value)}
                    placeholder="e.g., NSCA"
                    className="w-full px-3.5 py-2.5 rounded-[14px] bg-surface-container-low border border-outline-variant text-on-surface font-body text-base sm:text-[14px] focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                  />
                </div>
                <div className="flex flex-col gap-1 min-w-0">
                  <label
                    htmlFor="new-cert-id"
                    className="font-label text-[12px] font-semibold text-on-surface-variant"
                  >
                    Credential ID
                  </label>
                  <input
                    id="new-cert-id"
                    type="text"
                    value={newId}
                    onChange={(e) => setNewId(e.target.value)}
                    placeholder="e.g., NSCA-9921"
                    className="w-full px-3.5 py-2.5 rounded-[14px] bg-surface-container-low border border-outline-variant text-on-surface font-body text-base sm:text-[14px] focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                  />
                </div>
              </div>

              <label className="cursor-pointer rounded-[20px] border border-dashed border-outline-variant bg-surface-container-low p-4 flex flex-col items-center gap-1.5 text-center hover:bg-surface-container transition-colors">
                <CloudUpload
                  className="w-6 h-6 text-on-surface-variant"
                  aria-hidden="true"
                />
                <span className="font-label text-[12px] font-semibold text-on-surface truncate max-w-full">
                  {selectedFileName || 'Tap to select PDF or Photo'}
                </span>
                <span className="font-label text-[11px] font-medium text-on-surface-variant">
                  Max 10 MB · PDF, JPG, PNG
                </span>
                <input
                  type="file"
                  accept="application/pdf,.pdf,image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    if (!isAllowedCertificateFile(file)) {
                      onShowToast('Please select a PDF or image file');
                      return;
                    }
                    if (file.size > 10 * 1024 * 1024) {
                      onShowToast('Choose a file under 10 MB');
                      return;
                    }
                    setSelectedFileName(file.name);
                  }}
                  className="hidden"
                />
              </label>
            </div>

            <button
              type="submit"
              className="w-full min-h-12 px-5 rounded-full bg-primary text-on-primary font-label text-[14px] font-semibold flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.99] transition-all"
            >
              <Check className="w-[19px] h-[19px]" aria-hidden="true" />
              <span>Save &amp; Submit</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. COACHING SPECIALTIES SUB-PAGE                                   */
/* ------------------------------------------------------------------ */

export function CoachSpecialtiesView({
  coachInfo,
  onUpdateCoachInfo,
  onBack,
  onShowToast,
}: {
  coachInfo: CoachProfileInfo;
  onUpdateCoachInfo: (patch: Partial<CoachProfileInfo>) => void;
  onBack: () => void;
  onShowToast: (msg: string) => void;
}) {
  const [selected, setSelected] = useState<string[]>(() =>
    normalizeInitialSpecialties(coachInfo.specialties)
  );
  const [bio, setBio] = useState(coachInfo.bio ?? '');
  const { toastLabel, showInlineToast } = useInlineToast();

  const toggleChip = (label: string) => {
    setSelected((prev) => {
      if (prev.includes(label)) {
        return prev.filter((item) => item !== label);
      }
      if (prev.length >= 4) {
        onShowToast('Select up to 4 specialties');
        return prev;
      }
      return [...prev, label];
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateCoachInfo({
      specialties: selected,
      bio: bio.trim() || undefined,
    });
    showInlineToast('Saved');
    onShowToast('Coaching specialties saved');
  };

  return (
    <div className="min-h-[100dvh] bg-[#F4F6F9] text-on-surface flex flex-col overflow-x-clip">
      {/* Contextual Header */}
      <header className="sticky top-0 z-20 bg-[#F4F6F9] px-4 sm:px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-2">
        <div className="w-full max-w-md lg:max-w-3xl mx-auto grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <div className="justify-self-start min-w-11">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to profile"
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface shadow-[0_2px_10px_rgba(17,24,39,0.06)] border border-outline-variant/70 text-on-surface hover:bg-surface-container-low transition-colors"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
          <h1 className="justify-self-center font-headline text-[18px] leading-6 font-bold text-on-surface truncate max-w-full">
            Specialties
          </h1>
          <div role="status" aria-live="polite" className="justify-self-end min-w-11 flex justify-end">
            {toastLabel && (
              <span className="px-2.5 py-1 rounded-full bg-primary text-on-primary font-label text-[11px] font-medium pointer-events-none whitespace-nowrap max-w-[110px] truncate">
                {toastLabel}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <form
        onSubmit={handleSave}
        className="w-full max-w-md lg:max-w-3xl mx-auto flex-1 px-4 sm:px-5 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-5"
      >
        <div className="flex flex-col gap-4">
          {/* Selectable Specialties Card */}
          <section
            aria-label="Coaching focus areas"
            className="rounded-[26px] bg-surface p-4 shadow-[0_8px_28px_rgba(17,24,39,0.06)] border border-outline-variant/70 flex flex-col gap-3"
          >
            <div className="flex flex-col gap-0.5">
              <h2 className="font-title text-[15px] leading-5 font-semibold text-on-surface">
                Focus Areas
              </h2>
              <p className="font-body text-[12px] leading-4 text-on-surface-variant">
                Select up to 4 specialties shown to clients.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {SPECIALTY_CHIP_OPTIONS.map(({ id, label, Icon }) => {
                const active = selected.includes(label);
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleChip(label)}
                    className={`min-h-11 px-3.5 py-2 rounded-full font-label text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low border border-outline-variant text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Coaching Bio Card */}
          <section
            aria-label="Coaching bio"
            className="rounded-[20px] bg-surface p-4 shadow-[0_4px_16px_rgba(17,24,39,0.05)] border border-outline-variant/70 flex flex-col gap-2.5"
          >
            <label
              htmlFor="coach-bio"
              className="font-title text-[15px] leading-5 font-semibold text-on-surface"
            >
              Coaching Bio
            </label>
            <textarea
              id="coach-bio"
              rows={4}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Share your coaching style, experience, and who you help..."
              className="w-full p-3 rounded-[14px] bg-surface-container-low border border-outline-variant text-on-surface font-body text-base sm:text-[14px] leading-5 focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none resize-none transition-colors"
            />
          </section>
        </div>

        {/* Save Changes CTA */}
        <button
          type="submit"
          className="w-full min-h-12 px-5 rounded-full bg-primary text-on-primary font-label text-[14px] font-semibold flex items-center justify-center gap-2 shadow-[0_6px_18px_rgba(30,32,37,0.18)] hover:bg-secondary active:scale-[0.99] transition-all"
        >
          <Check className="w-5 h-5" aria-hidden="true" />
          <span>Save Changes</span>
        </button>
      </form>
    </div>
  );
}
