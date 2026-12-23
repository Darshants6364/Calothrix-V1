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
  Star,
  Utensils,
  X,
  Zap,
} from 'lucide-react';
import type {
  CoachCertification,
  CoachProfileInfo,
} from '../../context/CalothrixContext';
import type { UserProfile } from '../../types/calothrix';

export const DEFAULT_COACH_TITLE = 'Strength & Nutrition Coach';
export const DEFAULT_COACH_EXPERIENCE = '4 years';
export const DEFAULT_COACH_LOCATION = 'San Francisco, CA';
export const DEFAULT_COACH_PHONE = '+1 (415) 890-2341';
export const DEFAULT_COACH_BIO =
  'I help busy professionals build lean muscle and sustainable nutrition habits with structured 4-day splits and flexible macro targets.';

export const DEFAULT_COACH_CERTIFICATIONS: CoachCertification[] = [
  {
    id: 'nasm-cpt',
    title: 'NASM Certified Personal Trainer',
    issuer: 'National Academy of Sports Medicine',
    credentialId: 'NASM-884120',
    validity: 'Valid thru 2028',
    status: 'Verified',
    icon: 'verified',
  },
  {
    id: 'pn-l1',
    title: 'Precision Nutrition Level 1',
    issuer: 'Precision Nutrition',
    credentialId: 'PN1-40921',
    validity: 'Active',
    status: 'Verified',
    icon: 'nutrition',
  },
  {
    id: 'cpr-aed',
    title: 'CPR / AED Certified',
    issuer: 'American Red Cross',
    credentialId: 'ARC-229104',
    validity: 'Valid thru 2027',
    status: 'Verified',
    icon: 'medical',
  },
];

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
  const raw = (experience || DEFAULT_COACH_EXPERIENCE).trim();
  const match = raw.match(/^(\d+(?:\.\d+)?)\s*(?:years?|yrs?)$/i);
  if (match) return `${match[1]} yrs`;
  if (raw.length > 8) return raw.replace(/\byears?\b/i, 'yrs');
  return raw || '4 yrs';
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
  const list = specialties.length > 0 ? specialties : ['Strength Training', 'Muscle Gain', 'Macro Coaching'];
  return list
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
  if (mapped.length === 0) {
    return ['Strength Training', 'Muscle Gain', 'Macro Coaching'];
  }
  return mapped.slice(0, 4);
}

export function getEffectiveCertifications(coachInfo: CoachProfileInfo): CoachCertification[] {
  if (coachInfo.certifications && coachInfo.certifications.length > 0) {
    return coachInfo.certifications;
  }
  if (coachInfo.certIssuer || coachInfo.certLicense) {
    const customFirst: CoachCertification = {
      ...DEFAULT_COACH_CERTIFICATIONS[0],
      title: coachInfo.certIssuer || DEFAULT_COACH_CERTIFICATIONS[0].title,
      credentialId: coachInfo.certLicense || DEFAULT_COACH_CERTIFICATIONS[0].credentialId,
      fileName: coachInfo.certFileName,
    };
    return [customFirst, ...DEFAULT_COACH_CERTIFICATIONS.slice(1)];
  }
  return DEFAULT_COACH_CERTIFICATIONS;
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
  onUpdateUserProfile?: (patch: Partial<UserProfile>) => void;
  onUpdateCoachInfo: (patch: Partial<CoachProfileInfo>) => void;
  onBack: () => void;
  onShowToast: (msg: string) => void;
}

export function CoachPersonalDetailsView({
  coachDisplayName,
  coachInitials,
  avatarUrl,
  email,
  coachInfo,
  onUpdateUserProfile,
  onUpdateCoachInfo,
  onBack,
  onShowToast,
}: CoachPersonalDetailsViewProps) {
  const [name, setName] = useState(coachDisplayName);
  const [title, setTitle] = useState(coachInfo.title ?? DEFAULT_COACH_TITLE);
  const [experience, setExperience] = useState(
    coachInfo.experience ?? DEFAULT_COACH_EXPERIENCE
  );
  const [location, setLocation] = useState(coachInfo.location ?? DEFAULT_COACH_LOCATION);
  const [emailInput, setEmailInput] = useState(email ?? 'alex.rivera@calothrix.app');
  const [phone, setPhone] = useState(coachInfo.phone ?? DEFAULT_COACH_PHONE);
  const [previewAvatar, setPreviewAvatar] = useState<string | undefined>(avatarUrl);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const { toastLabel, showInlineToast } = useInlineToast();

  useEffect(() => {
    setAvatarFailed(false);
  }, [previewAvatar]);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      onShowToast('Choose an image under 4 MB');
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
    const trimmedName = name.trim() || 'Alex Rivera';
    const trimmedEmail = emailInput.trim() || email || 'alex.rivera@calothrix.app';

    onUpdateUserProfile?.({
      name: trimmedName,
      email: trimmedEmail,
      avatarUrl: previewAvatar,
    });
    onUpdateCoachInfo({
      title: title.trim() || DEFAULT_COACH_TITLE,
      experience: experience.trim() || DEFAULT_COACH_EXPERIENCE,
      location: location.trim() || DEFAULT_COACH_LOCATION,
      phone: phone.trim() || DEFAULT_COACH_PHONE,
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
      <header className="sticky top-0 z-20 bg-[#F4F6F9] px-5 pt-4 pb-2 grid grid-cols-[auto_1fr_auto] items-center gap-2">
        <div className="justify-self-start">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to profile"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface shadow-[0_2px_10px_rgba(17,24,39,0.06)] border border-outline-variant/70 text-on-surface hover:bg-surface-container-low transition-colors"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <h1 className="justify-self-center font-headline text-[18px] leading-6 font-bold text-on-surface truncate max-w-full">
          Personal Details
        </h1>
        <div className="justify-self-end">
          <span
            aria-live="polite"
            className={`px-2.5 py-1 rounded-full bg-primary text-on-primary font-label text-[11px] font-medium transition-opacity pointer-events-none ${
              toastLabel ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {toastLabel || 'Saved'}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <form
        onSubmit={handleSave}
        className="flex-1 px-5 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-5"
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
                  Shown on invite pass &amp; reviews
                </span>
              </div>
            </div>
            <label className="cursor-pointer shrink-0 inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-label text-[12px] font-semibold hover:bg-surface-container transition-colors">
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
                className="w-full px-3.5 py-2.5 rounded-[14px] bg-surface-container-low border border-outline-variant text-on-surface font-body text-[14px] focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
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
                className="w-full px-3.5 py-2.5 rounded-[14px] bg-surface-container-low border border-outline-variant text-on-surface font-body text-[14px] focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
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
                  className="w-full px-3.5 py-2.5 rounded-[14px] bg-surface-container-low border border-outline-variant text-on-surface font-body text-[14px] focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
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
                  className="w-full px-3.5 py-2.5 rounded-[14px] bg-surface-container-low border border-outline-variant text-on-surface font-body text-[14px] focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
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
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[14px] bg-surface-container-low border border-outline-variant text-on-surface font-body text-[14px] focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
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
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-[14px] bg-surface-container-low border border-outline-variant text-on-surface font-body text-[14px] focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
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
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. CLIENT REVIEWS SUB-PAGE                                         */
/* ------------------------------------------------------------------ */

type ReviewFilter = 'all' | 'workout' | 'nutrition' | '5star';

interface ReviewItem {
  id: string;
  initials: string;
  avatarClass: string;
  name: string;
  subtitle: string;
  tags: ReviewFilter[];
  quote: string;
}

const RATING_BREAKDOWN = [
  { star: 5, widthClass: 'w-[89%]', barClass: 'bg-amber-500' },
  { star: 4, widthClass: 'w-[11%]', barClass: 'bg-amber-500' },
  { star: 3, widthClass: 'w-0', barClass: 'bg-surface-container-high' },
  { star: 2, widthClass: 'w-0', barClass: 'bg-surface-container-high' },
  { star: 1, widthClass: 'w-0', barClass: 'bg-surface-container-high' },
];

function FiveStars() {
  return (
    <div className="flex items-center gap-0.5 text-amber-500" aria-label="5 out of 5 stars">
      {[0, 1, 2, 3, 4].map((idx) => (
        <Star
          key={idx}
          className="w-3.5 h-3.5 fill-amber-500 text-amber-500"
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

export function CoachClientReviewsView({
  coachDisplayName,
  onBack,
}: {
  coachDisplayName: string;
  onBack: () => void;
}) {
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const firstName = coachDisplayName.trim().split(/\s+/)[0] || 'Alex';

  const reviews: ReviewItem[] = [
    {
      id: 'maya',
      initials: 'MK',
      avatarClass: 'bg-[#EAF5FE] text-[#2B8FD4]',
      name: 'Maya K.',
      subtitle: '12-Week Cut · 2 days ago',
      tags: ['workout', 'nutrition', '5star'],
      quote: `"Lost 6 kg in 8 weeks without feeling starved. ${firstName}'s macro targets and push/pull split were super easy to follow."`,
    },
    {
      id: 'jordan',
      initials: 'JT',
      avatarClass: 'bg-[#E8F5EC] text-[#15803D]',
      name: 'Jordan T.',
      subtitle: 'Muscle Gain Block · 1 week ago',
      tags: ['workout', '5star'],
      quote:
        '"Weekly check-ins keep me locked in. Added 15 kg to my bench press and my shoulder mobility is way better."',
    },
    {
      id: 'priya',
      initials: 'PS',
      avatarClass: 'bg-surface-container text-on-surface',
      name: 'Priya S.',
      subtitle: 'Meal Coaching · 2 weeks ago',
      tags: ['nutrition', '5star'],
      quote:
        '"The high-protein meal swaps fit my vegetarian diet perfectly. Hitting 130g protein daily feels effortless now."',
    },
  ];

  const filterChips: { id: ReviewFilter; label: string }[] = [
    { id: 'all', label: 'All (28)' },
    { id: 'workout', label: 'Workout' },
    { id: 'nutrition', label: 'Nutrition' },
    { id: '5star', label: '5 Stars' },
  ];

  const visibleReviews =
    filter === 'all' ? reviews : reviews.filter((item) => item.tags.includes(filter));

  return (
    <div className="min-h-[100dvh] bg-[#F4F6F9] text-on-surface flex flex-col overflow-x-clip">
      {/* Contextual Header */}
      <header className="sticky top-0 z-20 bg-[#F4F6F9] px-5 pt-4 pb-2 grid grid-cols-[auto_1fr_auto] items-center gap-2">
        <div className="justify-self-start">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to profile"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface shadow-[0_2px_10px_rgba(17,24,39,0.06)] border border-outline-variant/70 text-on-surface hover:bg-surface-container-low transition-colors"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <h1 className="justify-self-center font-headline text-[18px] leading-6 font-bold text-on-surface truncate max-w-full">
          Client Reviews
        </h1>
        <span className="w-10 justify-self-end" aria-hidden="true" />
      </header>

      {/* Main Content */}
      <main className="flex-1 px-5 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
        {/* Rating Summary Card */}
        <section
          aria-label="Rating summary"
          className="rounded-[26px] bg-surface p-4 shadow-[0_8px_28px_rgba(17,24,39,0.06)] border border-outline-variant/70 flex items-center gap-3.5 sm:gap-5"
        >
          <div className="flex flex-col items-center justify-center shrink-0 pl-1">
            <span className="font-headline text-[32px] leading-9 tracking-[-0.5px] font-bold text-on-surface tabular-nums">
              4.9
            </span>
            <div className="mt-1">
              <FiveStars />
            </div>
            <span className="font-label text-[11px] leading-[14px] font-medium text-on-surface-variant mt-1">
              28 reviews
            </span>
          </div>

          <div className="flex-1 min-w-0 flex flex-col gap-1.5">
            {RATING_BREAKDOWN.map((row) => (
              <div key={row.star} className="flex items-center gap-2">
                <span className="font-label text-[11px] font-medium text-on-surface-variant w-3">
                  {row.star}
                </span>
                <div className="flex-1 h-1.5 rounded-full bg-surface-container-low overflow-hidden">
                  <div className={`h-full rounded-full ${row.barClass} ${row.widthClass}`} />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Filter Chips */}
        <section aria-label="Filter reviews" className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {filterChips.map((chip) => {
            const active = filter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(chip.id)}
                className={`px-3.5 py-1.5 rounded-full font-label text-[12px] font-semibold shrink-0 transition-colors ${
                  active
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface border border-outline-variant text-on-surface-variant hover:bg-surface-container-low'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </section>

        {/* Reviews List */}
        <section aria-label="Client testimonials" className="flex flex-col gap-3">
          {visibleReviews.map((review) => (
            <article
              key={review.id}
              className="rounded-[20px] bg-surface p-4 shadow-[0_4px_16px_rgba(17,24,39,0.05)] border border-outline-variant/70 flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-full font-label text-[12px] font-bold flex items-center justify-center shrink-0 ${review.avatarClass}`}
                  >
                    {review.initials}
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-[15px] leading-5 font-semibold text-on-surface truncate">
                      {review.name}
                    </span>
                    <span className="font-label text-[11px] leading-[14px] font-medium text-on-surface-variant truncate">
                      {review.subtitle}
                    </span>
                  </div>
                </div>
                <div className="shrink-0">
                  <FiveStars />
                </div>
              </div>
              <p className="font-body text-[14px] leading-5 text-on-surface-variant">
                {review.quote}
              </p>
            </article>
          ))}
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
    const title = newTitle.trim() || 'CSCS Strength & Conditioning';
    const issuer = newIssuer.trim() || 'NSCA';
    const credentialId = newId.trim() || 'NSCA-9921';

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
      <header className="sticky top-0 z-20 bg-[#F4F6F9] px-5 pt-4 pb-2 grid grid-cols-[auto_1fr_auto] items-center gap-2">
        <div className="justify-self-start">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to profile"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface shadow-[0_2px_10px_rgba(17,24,39,0.06)] border border-outline-variant/70 text-on-surface hover:bg-surface-container-low transition-colors"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <h1 className="justify-self-center font-headline text-[18px] leading-6 font-bold text-on-surface truncate max-w-full">
          Certifications
        </h1>
        <div className="justify-self-end">
          <span
            aria-live="polite"
            className={`px-2.5 py-1 rounded-full bg-primary text-on-primary font-label text-[11px] font-medium transition-opacity pointer-events-none ${
              toastLabel ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {toastLabel || 'Uploaded'}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-5 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-5">
        <div className="flex flex-col gap-3">
          <p className="font-body text-[14px] leading-5 text-on-surface-variant">
            View your verified certificates or upload a new credential to display on your
            coach profile.
          </p>

          {/* Credential Cards */}
          <section aria-label="Verified credentials" className="flex flex-col gap-3">
            {certs.map((cert) => (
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
                      <span className="font-label text-[11px] leading-[14px] font-medium text-on-surface-variant">
                        {cert.issuer}
                      </span>
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-label text-[11px] font-semibold shrink-0 ${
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
                    {cert.credentialId} ·{' '}
                    {cert.status === 'Pending'
                      ? 'Uploaded'
                      : formatValidityShort(cert.validity)}
                  </span>
                  <button
                    type="button"
                    onClick={() => setViewingCert(cert)}
                    className="inline-flex items-center gap-1 min-h-9 px-2.5 py-1 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-[11px] font-semibold hover:bg-surface-container transition-colors shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>View</span>
                  </button>
                </div>
              </article>
            ))}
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
          className="fixed inset-0 z-40 bg-on-surface/45 flex items-center justify-center p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-[26px] bg-surface p-5 flex flex-col gap-4 border border-outline-variant shadow-[0_16px_40px_rgba(17,24,39,0.18)]"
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
                className="w-8 h-8 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container transition-colors"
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
          className="fixed inset-0 z-40 bg-on-surface/45 flex items-end justify-center"
        >
          <form
            onSubmit={handleSubmitCert}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-t-[26px] bg-surface px-6 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4 border-t border-outline-variant shadow-[0_-12px_36px_rgba(20,22,25,0.14)]"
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
                className="w-9 h-9 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container transition-colors"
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
                  className="w-full px-3.5 py-2.5 rounded-[14px] bg-surface-container-low border border-outline-variant text-on-surface font-body text-[14px] focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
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
                    className="w-full px-3.5 py-2.5 rounded-[14px] bg-surface-container-low border border-outline-variant text-on-surface font-body text-[14px] focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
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
                    className="w-full px-3.5 py-2.5 rounded-[14px] bg-surface-container-low border border-outline-variant text-on-surface font-body text-[14px] focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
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
                  accept=".pdf,image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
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
  const [bio, setBio] = useState(coachInfo.bio ?? DEFAULT_COACH_BIO);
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
    const nextSpecialties =
      selected.length > 0 ? selected : ['Strength Training'];
    onUpdateCoachInfo({
      specialties: nextSpecialties,
      bio: bio.trim() || DEFAULT_COACH_BIO,
    });
    showInlineToast('Saved');
    onShowToast('Coaching specialties saved');
  };

  return (
    <div className="min-h-[100dvh] bg-[#F4F6F9] text-on-surface flex flex-col overflow-x-clip">
      {/* Contextual Header */}
      <header className="sticky top-0 z-20 bg-[#F4F6F9] px-5 pt-4 pb-2 grid grid-cols-[auto_1fr_auto] items-center gap-2">
        <div className="justify-self-start">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to profile"
            className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface shadow-[0_2px_10px_rgba(17,24,39,0.06)] border border-outline-variant/70 text-on-surface hover:bg-surface-container-low transition-colors"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        <h1 className="justify-self-center font-headline text-[18px] leading-6 font-bold text-on-surface truncate max-w-full">
          Specialties
        </h1>
        <div className="justify-self-end">
          <span
            aria-live="polite"
            className={`px-2.5 py-1 rounded-full bg-primary text-on-primary font-label text-[11px] font-medium transition-opacity pointer-events-none ${
              toastLabel ? 'opacity-100' : 'opacity-0'
            }`}
          >
            {toastLabel || 'Saved'}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <form
        onSubmit={handleSave}
        className="flex-1 px-5 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-5"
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
                    className={`min-h-9 px-3.5 py-2 rounded-full font-label text-[12px] font-semibold inline-flex items-center gap-1.5 transition-colors ${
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
              className="w-full p-3 rounded-[14px] bg-surface-container-low border border-outline-variant text-on-surface font-body text-[14px] leading-5 focus:bg-surface focus:border-primary focus:ring-1 focus:ring-primary outline-none resize-none transition-colors"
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
