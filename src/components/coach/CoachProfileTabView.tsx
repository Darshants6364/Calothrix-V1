import { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Check,
  ChevronRight,
  Copy,
  IdCard,
  LogOut,
  Share,
  SlidersHorizontal,
  Star,
  User,
} from 'lucide-react';
import { useAndroidBackHandler, type CoachProfileInfo } from '../../context/CalothrixContext';
import {
  CoachCertificationsView,
  CoachClientReviewsView,
  CoachPersonalDetailsView,
  CoachSpecialtiesView,
  DEFAULT_COACH_TITLE,
  formatCompactCertSummary,
  formatCompactSpecialtiesSummary,
  formatShortExperience,
  getEffectiveCertifications,
} from './CoachProfileSubViews';

export type CoachProfileSubView =
  | 'hub'
  | 'personal-details'
  | 'reviews'
  | 'certifications'
  | 'specialties';

interface CoachProfileTabViewProps {
  coachDisplayName: string;
  coachInitials: string;
  avatarUrl?: string;
  email?: string;
  inviteCode: string;
  clientCount: number;
  coachInfo: CoachProfileInfo;
  subView?: CoachProfileSubView;
  onSubViewChange?: (view: CoachProfileSubView) => void;
  onUpdateCoachInfo: (patch: Partial<CoachProfileInfo>) => void;
  onNavigateToClients?: () => void;
  onCopyCode: () => void;
  onOpenInvite: () => void;
  codeCopied: boolean;
  onSwitchToMember?: () => void;
  onSignOut: () => void;
  onDeleteAccount?: () => Promise<void>;
  onShowToast: (msg: string) => void;
}

export function CoachProfileTabView({
  coachDisplayName,
  coachInitials,
  avatarUrl,
  email,
  inviteCode,
  clientCount,
  coachInfo,
  subView,
  onSubViewChange,
  onUpdateCoachInfo,
  onNavigateToClients,
  onCopyCode,
  onOpenInvite,
  codeCopied,
  onSwitchToMember,
  onSignOut,
  onDeleteAccount,
  onShowToast,
}: CoachProfileTabViewProps) {
  const [internalSubView, setInternalSubView] = useState<CoachProfileSubView>('hub');
  const [avatarFailed, setAvatarFailed] = useState(false);

  const activeSubView = subView ?? internalSubView;
  const setActiveSubView = (next: CoachProfileSubView) => {
    if (onSubViewChange) {
      onSubViewChange(next);
    } else {
      setInternalSubView(next);
    }
  };

  useAndroidBackHandler(!onSubViewChange && internalSubView !== 'hub', () => {
    setInternalSubView('hub');
    return true;
  }, 5);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  if (activeSubView === 'personal-details') {
    return (
      <CoachPersonalDetailsView
        coachDisplayName={coachDisplayName}
        coachInitials={coachInitials}
        avatarUrl={avatarUrl}
        email={email}
        coachInfo={coachInfo}
        onUpdateCoachInfo={onUpdateCoachInfo}
        onDeleteAccount={onDeleteAccount}
        onBack={() => setActiveSubView('hub')}
        onShowToast={onShowToast}
      />
    );
  }

  if (activeSubView === 'reviews') {
    return (
      <CoachClientReviewsView
        coachDisplayName={coachDisplayName}
        onBack={() => setActiveSubView('hub')}
      />
    );
  }

  if (activeSubView === 'certifications') {
    return (
      <CoachCertificationsView
        coachDisplayName={coachDisplayName}
        coachInfo={coachInfo}
        onUpdateCoachInfo={onUpdateCoachInfo}
        onBack={() => setActiveSubView('hub')}
        onShowToast={onShowToast}
      />
    );
  }

  if (activeSubView === 'specialties') {
    return (
      <CoachSpecialtiesView
        coachInfo={coachInfo}
        onUpdateCoachInfo={onUpdateCoachInfo}
        onBack={() => setActiveSubView('hub')}
        onShowToast={onShowToast}
      />
    );
  }

  const coachingTitle = coachInfo.title || coachInfo.specialties[0] || DEFAULT_COACH_TITLE;
  const shortExp = formatShortExperience(coachInfo.experience);
  const certs = getEffectiveCertifications(coachInfo);
  const hasVerifiedCert = certs.some((c) => c.status === 'Verified');
  const certsSubtitle = formatCompactCertSummary(certs);
  const specsSubtitle = formatCompactSpecialtiesSummary(coachInfo.specialties);

  const showImageAvatar =
    Boolean(avatarUrl) &&
    !avatarFailed &&
    (avatarUrl!.startsWith('data:') ||
      avatarUrl!.startsWith('http') ||
      avatarUrl!.startsWith('blob:'));

  return (
    <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-3 pb-[calc(6.75rem+env(safe-area-inset-bottom))] lg:pb-10 flex flex-col gap-4">
      {/* Elevated Coach Identity & Stats Card */}
      <section
        aria-label="Coach identity"
        className="rounded-[26px] bg-surface p-4 shadow-[0_8px_28px_rgba(17,24,39,0.06)] border border-outline-variant/70 flex flex-col gap-4"
      >
        <div className="flex items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
            <div className="relative shrink-0">
              <div className="w-12 h-12 min-[360px]:w-14 min-[360px]:h-14 rounded-full overflow-hidden border border-outline-variant/60 bg-primary text-on-primary font-headline text-base font-bold flex items-center justify-center">
                {showImageAvatar ? (
                  <img
                    src={avatarUrl}
                    alt={coachDisplayName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  coachInitials
                )}
              </div>
              <span
                className="w-3.5 h-3.5 rounded-full bg-[#15803D] ring-2 ring-surface absolute bottom-0 right-0"
                aria-hidden="true"
              />
            </div>

            <div className="flex flex-col gap-0.5 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-headline text-[18px] leading-6 font-bold text-on-surface truncate">
                  {coachDisplayName}
                </span>
                {hasVerifiedCert && (
                  <BadgeCheck
                    className="w-[18px] h-[18px] text-[#2B8FD4] fill-[#EAF5FE] shrink-0"
                    aria-label="Verified coach"
                  />
                )}
              </div>
              <span className="font-label text-[12px] leading-4 font-semibold text-on-surface-variant truncate">
                {coachingTitle}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveSubView('personal-details')}
            className="min-h-11 px-3.5 py-1.5 rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-label text-[12px] font-semibold hover:bg-surface-container transition-colors shrink-0"
          >
            Edit
          </button>
        </div>

        {/* 3-Column Coach Metrics Strip */}
        <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onNavigateToClients}
            className="min-w-0 rounded-[14px] bg-surface-container-low border border-outline-variant/60 py-2.5 px-2 flex flex-col items-center text-center hover:bg-surface-container transition-colors"
          >
            <span className="font-headline text-[18px] leading-6 font-bold text-on-surface tabular-nums">
              {clientCount}
            </span>
            <span className="font-label text-[11px] leading-[14px] font-medium text-on-surface-variant truncate max-w-full">
              Clients
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubView('reviews')}
            className="min-w-0 rounded-[14px] bg-surface-container-low border border-outline-variant/60 py-2.5 px-2 flex flex-col items-center text-center hover:bg-surface-container transition-colors"
          >
            <span className="font-headline text-[18px] leading-6 font-bold text-on-surface tabular-nums">
              —
            </span>
            <span className="font-label text-[11px] leading-[14px] font-medium text-on-surface-variant truncate max-w-full">
              No reviews
            </span>
          </button>

          <div className="min-w-0 rounded-[14px] bg-surface-container-low border border-outline-variant/60 py-2.5 px-2 flex flex-col items-center text-center">
            <span className="font-headline text-[18px] leading-6 font-bold text-on-surface tabular-nums truncate max-w-full">
              {shortExp}
            </span>
            <span className="font-label text-[11px] leading-[14px] font-medium text-on-surface-variant truncate max-w-full">
              Experience
            </span>
          </div>
        </div>
      </section>

      {/* Client Invite Code Card */}
      <section
        aria-label="Client invite code"
        className="rounded-[20px] bg-surface p-4 shadow-[0_4px_16px_rgba(17,24,39,0.05)] border border-outline-variant/70 flex flex-col gap-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-col min-w-0">
            <h2 className="font-title text-[15px] leading-5 font-semibold text-on-surface">
              Invite New Clients
            </h2>
            <span className="font-body text-[12px] leading-4 text-on-surface-variant">
              Share code or link to connect
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenInvite}
            className="min-h-11 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-primary text-on-primary font-label text-[12px] font-semibold hover:bg-secondary active:scale-95 transition-all shrink-0"
          >
            <Share className="w-[15px] h-[15px]" aria-hidden="true" />
            <span>Share</span>
          </button>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-[14px] bg-surface-container-low border border-outline-variant/60 px-3.5 py-2.5">
          <span className="font-mono text-[15px] leading-5 font-bold text-on-surface tracking-wider min-w-0 truncate">
            {inviteCode || 'Not ready'}
          </span>
          <button
            type="button"
            disabled={!inviteCode.trim()}
            onClick={onCopyCode}
            className="min-h-11 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-[12px] font-semibold hover:bg-surface-container active:scale-95 transition-all shrink-0 disabled:opacity-50 disabled:pointer-events-none"
          >
            {codeCopied ? (
              <>
                <Check className="w-[15px] h-[15px] text-[#15803D]" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-[15px] h-[15px]" aria-hidden="true" />
                <span>Copy</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Inside Pages & Settings List */}
      <section
        aria-label="Coach settings and reviews"
        className="rounded-[20px] bg-surface shadow-[0_4px_16px_rgba(17,24,39,0.05)] border border-outline-variant/70 divide-y divide-outline-variant/70 overflow-hidden"
      >
        <button
          type="button"
          onClick={() => setActiveSubView('personal-details')}
          className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface shrink-0">
              <IdCard className="w-[19px] h-[19px]" aria-hidden="true" />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-[15px] leading-5 font-semibold text-on-surface">
                Personal Details
              </span>
              <span className="font-label text-[11px] leading-[14px] font-medium text-on-surface-variant truncate">
                Name, photo, bio &amp; contact info
              </span>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => setActiveSubView('reviews')}
          className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full bg-amber-50 flex items-center justify-center text-amber-600 shrink-0">
              <Star className="w-[19px] h-[19px] fill-amber-500 text-amber-500" aria-hidden="true" />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-[15px] leading-5 font-semibold text-on-surface">
                Client Reviews
              </span>
              <span className="font-label text-[11px] leading-[14px] font-medium text-on-surface-variant truncate">
                No client reviews yet
              </span>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => setActiveSubView('certifications')}
          className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full bg-[#E8F5EC] flex items-center justify-center text-[#15803D] shrink-0">
              <BadgeCheck className="w-[19px] h-[19px]" aria-hidden="true" />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-[15px] leading-5 font-semibold text-on-surface">
                Certifications
              </span>
              <span className="font-label text-[11px] leading-[14px] font-medium text-on-surface-variant truncate">
                {certsSubtitle}
              </span>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => setActiveSubView('specialties')}
          className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full bg-[#EAF5FE] flex items-center justify-center text-[#2B8FD4] shrink-0">
              <SlidersHorizontal className="w-[19px] h-[19px]" aria-hidden="true" />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-[15px] leading-5 font-semibold text-on-surface">
                Coaching Specialties
              </span>
              <span className="font-label text-[11px] leading-[14px] font-medium text-on-surface-variant truncate">
                {specsSubtitle}
              </span>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
        </button>

        {onSwitchToMember && (
          <button
            type="button"
            onClick={onSwitchToMember}
            className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-full bg-surface-container-low flex items-center justify-center text-primary shrink-0">
                <User className="w-[19px] h-[19px]" aria-hidden="true" />
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-title text-[15px] leading-5 font-semibold text-on-surface">
                  Open Member Portal
                </span>
                <span className="font-label text-[11px] leading-[14px] font-medium text-on-surface-variant truncate">
                  Personal fitness &amp; nutrition tracker
                </span>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
          </button>
        )}

        <button
          type="button"
          onClick={onSignOut}
          className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-brand-coral/5 active:bg-brand-coral/10 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-full bg-surface-container-low flex items-center justify-center text-brand-coral shrink-0">
              <LogOut className="w-[19px] h-[19px]" aria-hidden="true" />
            </span>
            <span className="font-title text-[15px] leading-5 font-semibold text-brand-coral">
              Sign Out
            </span>
          </div>
          <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
        </button>
      </section>
    </main>
  );
}
