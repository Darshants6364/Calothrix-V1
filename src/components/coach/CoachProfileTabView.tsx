import React, { useEffect, useState } from 'react';
import {
  Award,
  Check,
  ChevronRight,
  Copy,
  Dumbbell,
  LogOut,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { CoachProfileInfo } from '../../context/CalothrixContext';

const SPECIALTY_OPTIONS = [
  'Strength & Muscle Gain',
  'Fat Loss & Nutrition',
  'Athletic Conditioning',
  'Mobility & Recovery',
  'Contest & Physique Prep',
  'Plant-Based Coaching',
];

const CLIENT_VOLUME_OPTIONS = [
  '1–5 clients',
  '6–15 clients',
  '16–30 clients',
  'Growing roster',
];

interface CoachProfileTabViewProps {
  coachDisplayName: string;
  coachInitials: string;
  avatarUrl?: string;
  email?: string;
  inviteCode: string;
  clientCount: number;
  coachInfo: CoachProfileInfo;
  onUpdateCoachInfo: (patch: Partial<CoachProfileInfo>) => void;
  onCopyCode: () => void;
  onOpenInvite: () => void;
  codeCopied: boolean;
  onResetSampleData: () => void;
  onSignOut: () => void;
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
  onUpdateCoachInfo,
  onCopyCode,
  onOpenInvite,
  codeCopied,
  onResetSampleData,
  onSignOut,
  onShowToast,
}: CoachProfileTabViewProps) {
  const [certModalOpen, setCertModalOpen] = useState(false);
  const [specModalOpen, setSpecModalOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarUrl]);

  const [certIssuer, setCertIssuer] = useState(coachInfo.certIssuer ?? 'NASM-CPT');
  const [certLicense, setCertLicense] = useState(coachInfo.certLicense ?? 'CPT-904812');
  const [selectedSpecs, setSelectedSpecs] = useState<string[]>(
    coachInfo.specialties.length > 0
      ? coachInfo.specialties
      : ['Strength & Muscle Gain', 'Fat Loss & Nutrition']
  );
  const [selectedVolume, setSelectedVolume] = useState(
    coachInfo.clientVolume || 'Growing roster'
  );

  const primarySpecialty = coachInfo.specialties[0] ?? 'Nutrition & Strength';

  const openCertModal = () => {
    setCertIssuer(coachInfo.certIssuer ?? '');
    setCertLicense(coachInfo.certLicense ?? '');
    setCertModalOpen(true);
  };

  const openSpecModal = () => {
    setSelectedSpecs(
      coachInfo.specialties.length > 0
        ? coachInfo.specialties
        : ['Strength & Muscle Gain', 'Fat Loss & Nutrition']
    );
    setSelectedVolume(coachInfo.clientVolume || 'Growing roster');
    setSpecModalOpen(true);
  };

  const handleSaveCert = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateCoachInfo({
      certIssuer: certIssuer.trim() || undefined,
      certLicense: certLicense.trim() || undefined,
    });
    setCertModalOpen(false);
    onShowToast('Updated coach certifications');
  };

  const toggleSpecialty = (item: string) => {
    setSelectedSpecs((prev) => {
      if (prev.includes(item)) {
        return prev.length > 1 ? prev.filter((s) => s !== item) : prev;
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), item];
      }
      return [...prev, item];
    });
  };

  const handleSaveSpecialties = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateCoachInfo({
      specialties: selectedSpecs,
      clientVolume: selectedVolume,
    });
    setSpecModalOpen(false);
    onShowToast('Updated coaching specialties');
  };

  return (
    <main className="flex-1 px-5 lg:px-8 pt-4 pb-[calc(7.25rem+env(safe-area-inset-bottom))] lg:pb-10 flex flex-col gap-4">
      {/* Coach Identity Card */}
      <section className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-14 h-14 rounded-2xl bg-primary text-on-primary font-title text-lg font-bold flex items-center justify-center shrink-0 overflow-hidden border border-outline-variant">
            {avatarUrl &&
            !avatarFailed &&
            (avatarUrl.startsWith('data:') || avatarUrl.startsWith('http')) ? (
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
          <div className="flex flex-col min-w-0">
            <span className="font-title text-[17px] font-semibold text-on-surface leading-tight truncate">
              {coachDisplayName}
            </span>
            <span className="font-label text-xs text-on-surface-variant truncate mt-0.5">
              {primarySpecialty} · {clientCount} clients
            </span>
            {email && (
              <span className="font-label text-[11px] text-on-surface-variant/80 truncate mt-0.5">
                {email}
              </span>
            )}
          </div>
        </div>

        <span className="inline-flex items-center gap-1 font-label text-xs font-semibold text-brand-green shrink-0">
          <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          <span>{coachInfo.certIssuer ? 'Verified' : 'Coach'}</span>
        </span>
      </section>

      {/* Client Invite Code Card */}
      <section className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-col gap-0.5 min-w-0">
            <h2 className="font-title text-[16px] font-semibold text-on-surface">
              Client Invite Code
            </h2>
            <p className="font-body text-xs text-on-surface-variant">
              Tap code or share via WhatsApp, link &amp; QR
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenInvite}
            className="inline-flex items-center gap-1 min-h-8 px-2.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-[11px] font-semibold text-on-surface hover:bg-surface-container transition-colors shrink-0"
          >
            <span>Share &amp; QR</span>
            <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={onOpenInvite}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onOpenInvite();
            }
          }}
          aria-label={`Open invite clients page for code ${inviteCode}`}
          className="rounded-2xl bg-surface-container-low border border-outline-variant px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer hover:bg-surface-container/70 transition-colors"
        >
          <span className="font-mono text-sm font-semibold text-on-surface tracking-wide tabular-nums">
            {inviteCode}
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCopyCode();
            }}
            className="inline-flex items-center gap-1.5 min-h-9 px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all shrink-0"
          >
            {codeCopied ? (
              <>
                <Check className="w-3.5 h-3.5 text-on-primary" aria-hidden="true" />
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
      </section>

      {/* Settings List Card */}
      <section
        aria-label="Coach account settings"
        className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] divide-y divide-outline-variant/70 overflow-hidden"
      >
        <button
          type="button"
          onClick={openCertModal}
          className="w-full min-h-[60px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/70 active:bg-surface-container-low transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-surface-container-low flex items-center justify-center text-on-surface shrink-0">
              <Award className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-[15px] font-semibold text-on-surface">
                Certifications
              </span>
              <span className="font-label text-xs text-on-surface-variant truncate">
                {coachInfo.certIssuer
                  ? `${coachInfo.certIssuer}${
                      coachInfo.certLicense ? ` · ${coachInfo.certLicense}` : ''
                    }`
                  : 'Add credential & license ID'}
              </span>
            </div>
          </div>
          <ChevronRight
            className="w-4 h-4 text-on-surface-variant shrink-0"
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          onClick={openSpecModal}
          className="w-full min-h-[60px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/70 active:bg-surface-container-low transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-surface-container-low flex items-center justify-center text-on-surface shrink-0">
              <Dumbbell className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-[15px] font-semibold text-on-surface">
                Coaching Specialties
              </span>
              <span className="font-label text-xs text-on-surface-variant truncate">
                {coachInfo.specialties.join(' · ')} · {coachInfo.clientVolume}
              </span>
            </div>
          </div>
          <ChevronRight
            className="w-4 h-4 text-on-surface-variant shrink-0"
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          onClick={onResetSampleData}
          className="w-full min-h-[60px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/70 active:bg-surface-container-low transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-surface-container-low flex items-center justify-center text-on-surface shrink-0">
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-[15px] font-semibold text-on-surface">
                Reset Sample Data
              </span>
              <span className="font-label text-xs text-on-surface-variant truncate">
                Restore starter clients, plans, and coach recipes
              </span>
            </div>
          </div>
          <ChevronRight
            className="w-4 h-4 text-on-surface-variant shrink-0"
            aria-hidden="true"
          />
        </button>

        <button
          type="button"
          onClick={onSignOut}
          className="w-full min-h-[60px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-brand-coral/5 active:bg-brand-coral/10 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-brand-coral/12 flex items-center justify-center text-brand-coral shrink-0">
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </span>
            <span className="font-title text-[15px] font-semibold text-brand-coral">
              Sign Out
            </span>
          </div>
          <ChevronRight
            className="w-4 h-4 text-brand-coral/70 shrink-0"
            aria-hidden="true"
          />
        </button>
      </section>

      {/* Certifications Modal */}
      {certModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit certifications"
          className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setCertModalOpen(false)}
        >
          <form
            onSubmit={handleSaveCert}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90svh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface border-t sm:border border-outline-variant px-5 pt-3.5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl flex flex-col gap-3.5"
          >
            <span
              aria-hidden="true"
              className="w-10 h-1 rounded-full bg-surface-container-highest mx-auto sm:hidden"
            />
            <div className="flex items-center justify-between">
              <h2 className="font-title text-lg font-semibold text-on-surface">
                Certifications
              </h2>
              <button
                type="button"
                onClick={() => setCertModalOpen(false)}
                aria-label="Close"
                className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="cp-issuer" className="font-label text-xs font-semibold text-on-surface">
                Issuing Organization
              </label>
              <input
                id="cp-issuer"
                type="text"
                placeholder="e.g. NASM-CPT, ACE, ISSN-SNS"
                value={certIssuer}
                onChange={(e) => setCertIssuer(e.target.value)}
                className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="cp-license" className="font-label text-xs font-semibold text-on-surface">
                License / Credential Number
              </label>
              <input
                id="cp-license"
                type="text"
                placeholder="e.g. CPT-904812"
                value={certLicense}
                onChange={(e) => setCertLicense(e.target.value)}
                className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
              />
            </div>

            {coachInfo.certFileName && (
              <p className="font-label text-xs text-on-surface-variant bg-surface-container-low rounded-xl px-3 py-2">
                Uploaded file: {coachInfo.certFileName}
              </p>
            )}

            <button
              type="submit"
              className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary transition-colors"
            >
              Save Certification
            </button>
          </form>
        </div>
      )}

      {/* Coaching Specialties Modal */}
      {specModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit coaching specialties"
          className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setSpecModalOpen(false)}
        >
          <form
            onSubmit={handleSaveSpecialties}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90svh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface border-t sm:border border-outline-variant px-5 pt-3.5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl flex flex-col gap-3.5"
          >
            <span
              aria-hidden="true"
              className="w-10 h-1 rounded-full bg-surface-container-highest mx-auto sm:hidden"
            />
            <div className="flex items-center justify-between">
              <h2 className="font-title text-lg font-semibold text-on-surface">
                Coaching Specialties
              </h2>
              <button
                type="button"
                onClick={() => setSpecModalOpen(false)}
                aria-label="Close"
                className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Select up to 3 specialties
              </span>
              <div className="grid grid-cols-1 gap-2">
                {SPECIALTY_OPTIONS.map((item) => {
                  const active = selectedSpecs.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleSpecialty(item)}
                      className={`min-h-11 px-3.5 py-2 rounded-2xl border flex items-center justify-between text-left transition-colors ${
                        active
                          ? 'bg-primary text-on-primary border-primary'
                          : 'bg-surface-container-low text-on-surface border-outline-variant hover:bg-surface-container'
                      }`}
                    >
                      <span className="font-label text-xs font-semibold">{item}</span>
                      {active && <Check className="w-4 h-4 text-on-primary" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="cp-vol" className="font-label text-xs font-semibold text-on-surface-variant">
                Active Client Tier
              </label>
              <select
                id="cp-vol"
                value={selectedVolume}
                onChange={(e) => setSelectedVolume(e.target.value)}
                className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none"
              >
                {CLIENT_VOLUME_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary transition-colors"
            >
              Save Specialties
            </button>
          </form>
        </div>
      )}
    </main>
  );
}
