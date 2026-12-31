import React, { useEffect, useState } from 'react';
import { ArrowLeft, Check, Share, Star, UtensilsCrossed } from 'lucide-react';
import { useAndroidBackHandler, useCalothrix } from '../../context/CalothrixContext';
import {
  getInitialsFromName,
  isPendingUserApprovalStatus,
  listCoachingInquiries,
  mapCategoryToMealLabel,
  markCoachThreadRead,
  PUBLIC_CATALOG_EVENT,
  sendCoachingInquiryMessage,
} from '../../services/publicCatalogService';
import type {
  PublicCoachProfile,
  PublicCoachRecipe,
  PublicCoachingInquiry,
} from '../../types/coach';
import { copyTextToClipboard } from '../../utils/clipboard';
import { errorText, sendMessage } from '../../services/supabase';
import { isUuid } from '../../utils/activityFeed';
import { CoachMessagesView } from '../trainer/CoachMessagesView';
import { CoachInquiryChatPage } from './CoachInquiryChatPage';

interface CoachPublicProfileViewProps {
  profile: PublicCoachProfile;
  recipes: PublicCoachRecipe[];
  sourceRecipe?: PublicCoachRecipe | null;
  onBack: () => void;
  onSelectRecipe?: (recipe: PublicCoachRecipe) => void;
}

export function CoachPublicProfileView({
  profile,
  recipes,
  sourceRecipe,
  onBack,
  onSelectRecipe,
}: CoachPublicProfileViewProps) {
  const {
    userId,
    userProfile,
    trainerConnected,
    trainerProfile,
    trainerRecipes,
    trainerWorkoutPlan,
    trainerWorkoutNote,
    approveTrainer,
    navigateTo,
    showToast,
  } = useCalothrix();
  const [chatOpen, setChatOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [failedRecipeImgIds, setFailedRecipeImgIds] = useState<Record<string, boolean>>({});
  const [inquiry, setInquiry] = useState<PublicCoachingInquiry | null>(null);

  const currentUserId = userId || userProfile.email?.trim().toLowerCase() || 'member-local';
  const currentUserName = userProfile.name?.trim() || 'Member';
  const currentUserInitials = getInitialsFromName(currentUserName);

  const isConnectedToThisCoach =
    trainerConnected && trainerProfile.id === profile.coachId;
  const isConnectedToOtherCoach =
    trainerConnected && trainerProfile.id !== profile.coachId;

  useAndroidBackHandler(
    !chatOpen,
    () => {
      onBack();
      return true;
    },
    -10
  );
  useAndroidBackHandler(
    chatOpen && isConnectedToThisCoach,
    () => {
      setChatOpen(false);
      return true;
    },
    0
  );

  useEffect(() => {
    if (chatOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chatOpen, onBack]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [profile.avatarUrl]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const list = await listCoachingInquiries(currentUserId, 'user');
      if (!active) return;
      const found = list.find((inq) => inq.coachId === profile.coachId) ?? null;
      setInquiry(found);
    };
    void load();
    const intervalId = window.setInterval(() => {
      void load();
    }, 8000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    const onOnline = () => void load();
    const onCatalogChange = () => void load();
    window.addEventListener(PUBLIC_CATALOG_EVENT, onCatalogChange);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener(PUBLIC_CATALOG_EVENT, onCatalogChange);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [currentUserId, profile.coachId]);

  const showImageAvatar =
    Boolean(profile.avatarUrl) &&
    !avatarFailed &&
    (profile.avatarUrl!.startsWith('http') ||
      profile.avatarUrl!.startsWith('data:') ||
      profile.avatarUrl!.startsWith('blob:'));

  const metaParts: string[] = [];
  if (profile.location.trim()) metaParts.push(profile.location.trim());
  if (profile.onlineCoaching) metaParts.push('Online coaching');
  if (profile.languages.trim()) metaParts.push(profile.languages.trim());

  const handleShareProfile = async () => {
    const shareText = `${profile.name}${profile.headline ? ` — ${profile.headline}` : ''} on Calothrix`;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({ title: profile.name, text: shareText });
        return;
      }
    } catch {
      // dismissed share sheet
      return;
    }
    const copied = await copyTextToClipboard(shareText);
    showToast(copied ? 'Coach profile copied' : 'Could not share right now');
  };

  const handleSendMessage = async (body: string) => {
    try {
      const updated = await sendCoachingInquiryMessage({
        coachId: profile.coachId,
        coachName: profile.name,
        userId: currentUserId,
        userName: currentUserName,
        userInitials: currentUserInitials,
        senderRole: 'user',
        senderName: currentUserName,
        body,
        recipeId: sourceRecipe?.id,
        recipeName: sourceRecipe?.name,
      });
      setInquiry(updated);
      if (
        updated.status === 'connected' &&
        isConnectedToThisCoach &&
        isUuid(currentUserId) &&
        isUuid(profile.coachId)
      ) {
        try {
          await sendMessage(currentUserId, profile.coachId, body);
        } catch {
          // Inquiry message was saved; direct coach inbox sync can retry on next send.
        }
      }
      showToast(`Message sent to ${profile.name}`);
    } catch (error) {
      showToast(errorText(error));
      throw error;
    }
  };

  const ratingLabel =
    profile.rating !== null && profile.reviewCount > 0
      ? profile.rating.toFixed(1)
      : null;

  return (
    <div className="fixed inset-0 z-50 bg-surface text-on-surface flex flex-col overflow-hidden">
      {/* Top Header */}
      <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md px-4 sm:px-6 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 flex items-center justify-between gap-3 border-b border-outline-variant/60 shrink-0">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
        >
          <ArrowLeft className="w-5 h-5" aria-hidden="true" />
        </button>
        <h1 className="font-title text-[16px] font-bold text-on-surface truncate">
          Coach profile
        </h1>
        <button
          type="button"
          onClick={() => void handleShareProfile()}
          aria-label="Share coach profile"
          className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
        >
          <Share className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
      </header>

      {/* Scrollable Profile Content */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-clip">
        <main className="w-full max-w-md lg:max-w-2xl mx-auto px-5 sm:px-6 pt-7 pb-8 flex flex-col gap-6">
          {/* Hero Identity Block */}
          <section className="flex flex-col items-center text-center gap-2.5">
            {showImageAvatar ? (
              <img
                src={profile.avatarUrl}
                alt={profile.name}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-24 h-24 rounded-full object-cover border-2 border-brand-lime"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-brand-lime text-primary font-headline text-[30px] font-bold flex items-center justify-center">
                {profile.initials || getInitialsFromName(profile.name)}
              </div>
            )}

            <h2 className="font-headline text-[24px] leading-tight font-bold text-on-surface tracking-[-0.02em] mt-1">
              {profile.name}
            </h2>

            {/* Rating Row (honest: no fake scores when unrated) */}
            <div className="flex items-center justify-center gap-1.5 font-label text-xs">
              <div className="flex items-center gap-0.5 text-on-surface" aria-hidden="true">
                {Array.from({ length: 5 }, (_, i) => (
                  <Star
                    key={i}
                    className={`w-3.5 h-3.5 ${
                      ratingLabel && i < Math.round(profile.rating ?? 0)
                        ? 'fill-current text-on-surface'
                        : 'text-outline-variant'
                    }`}
                  />
                ))}
              </div>
              {ratingLabel ? (
                <>
                  <span className="font-bold text-on-surface tabular-nums">{ratingLabel}</span>
                  <span className="text-on-surface-variant tabular-nums">
                    ({profile.reviewCount} {profile.reviewCount === 1 ? 'review' : 'reviews'})
                  </span>
                </>
              ) : (
                <span className="text-on-surface-variant">New coach · No reviews yet</span>
              )}
            </div>

            {profile.headline && (
              <p className="font-body text-[13px] text-on-surface-variant max-w-xs leading-snug">
                {profile.headline}
              </p>
            )}

            {metaParts.length > 0 && (
              <p className="font-label text-xs text-on-surface-variant">
                {metaParts.join(' · ')}
              </p>
            )}

            {profile.specialties.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {profile.specialties.slice(0, 6).map((spec) => (
                  <span
                    key={spec}
                    className="px-3.5 py-1.5 rounded-md bg-surface-container-low text-on-surface font-label text-xs font-medium"
                  >
                    {spec}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* 3-Column Metrics Row */}
          <section
            aria-label="Coach metrics"
            className="grid grid-cols-3 border-y border-outline-variant/80 py-4 text-center"
          >
            <div className="flex flex-col gap-0.5 px-2">
              <span className="font-headline text-[20px] font-bold text-on-surface tabular-nums">
                {profile.yearsCoaching !== null ? profile.yearsCoaching : '—'}
              </span>
              <span className="font-label text-[11px] text-on-surface-variant">
                Years coaching
              </span>
            </div>

            <div className="flex flex-col gap-0.5 px-2 border-x border-outline-variant/80">
              <span className="font-headline text-[20px] font-bold text-on-surface tabular-nums">
                {profile.activeClientsCount !== null ? profile.activeClientsCount : '—'}
              </span>
              <span className="font-label text-[11px] text-on-surface-variant">
                Active clients
              </span>
            </div>

            <div className="flex flex-col gap-0.5 px-2">
              <span className="font-headline text-[20px] font-bold text-on-surface tabular-nums">
                {recipes.length}
              </span>
              <span className="font-label text-[11px] text-on-surface-variant">
                Recipes
              </span>
            </div>
          </section>

          {/* About */}
          <section className="flex flex-col gap-2">
            <h3 className="font-title text-[16px] font-bold text-on-surface">About</h3>
            <p className="font-body text-sm text-on-surface-variant leading-relaxed">
              {profile.bio.trim()
                ? profile.bio
                : `${profile.name} publishes nutrition recipes and coaching programs on Calothrix. Send a message below to discuss your goals and availability.`}
            </p>
          </section>

          {/* Certifications */}
          <section className="flex flex-col gap-2.5">
            <h3 className="font-title text-[16px] font-bold text-on-surface">Certifications</h3>
            {profile.certifications.length === 0 ? (
              <div className="rounded-2xl border border-outline-variant bg-surface-container-low/50 px-4 py-3.5 text-xs font-body text-on-surface-variant">
                No certifications listed yet.
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {profile.certifications.map((cert) => {
                  const certLine = [cert.name, cert.issuer, cert.year].filter(Boolean).join(' · ');
                  return (
                    <div
                      key={cert.id}
                      className="rounded-2xl border border-outline-variant bg-surface px-4 py-3.5 flex items-center justify-between gap-3"
                    >
                      <span className="font-body text-xs sm:text-sm text-on-surface truncate">
                        {certLine}
                      </span>
                      {cert.verified ? (
                        <span className="inline-flex items-center gap-1.5 font-label text-xs font-semibold text-on-surface shrink-0">
                          <span className="w-4 h-4 rounded-full bg-primary text-on-primary inline-flex items-center justify-center">
                            <Check className="w-2.5 h-2.5" strokeWidth={3} aria-hidden="true" />
                          </span>
                          <span>Verified</span>
                        </span>
                      ) : (
                        <span className="font-label text-xs text-on-surface-variant shrink-0">
                          Not verified
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Recipes by this coach */}
          <section className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-title text-[16px] font-bold text-on-surface">
                Recipes by this coach
              </h3>
              {recipes.length > 1 && (
                <span className="font-label text-[11px] text-on-surface-variant shrink-0">
                  Swipe to see all
                </span>
              )}
            </div>

            {recipes.length === 0 ? (
              <div className="rounded-2xl border border-outline-variant bg-surface-container-low/50 px-4 py-4 text-xs font-body text-on-surface-variant">
                No public recipes published yet.
              </div>
            ) : (
              <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 -mx-5 px-5 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {recipes.map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => onSelectRecipe?.(rec)}
                    className="w-[216px] shrink-0 snap-start rounded-2xl border border-outline-variant bg-surface overflow-hidden text-left hover:border-outline/50 active:scale-[0.985] transition-all"
                  >
                    <div className="w-full h-32 bg-surface-container-low flex items-center justify-center overflow-hidden">
                      {rec.imageUrl && !failedRecipeImgIds[rec.id] ? (
                        <img
                          src={rec.imageUrl}
                          alt={rec.name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedRecipeImgIds((prev) => ({ ...prev, [rec.id]: true }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <UtensilsCrossed
                          className="w-6 h-6 text-on-surface-variant/60"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div className="p-3 flex flex-col gap-0.5">
                      <span className="font-title text-sm font-bold text-on-surface truncate">
                        {rec.name}
                      </span>
                      <span className="font-label text-[11px] text-on-surface-variant tabular-nums truncate">
                        {mapCategoryToMealLabel(rec.category)} · {rec.kcal} kcal · {rec.protein} g protein
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Client reviews */}
          <section className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="font-title text-[16px] font-bold text-on-surface">
                Client reviews
              </h3>
              {profile.reviews.length > 1 && (
                <span className="font-label text-[11px] text-on-surface-variant shrink-0">
                  Swipe to see all
                </span>
              )}
            </div>

            {profile.reviews.length === 0 ? (
              <div className="rounded-2xl border border-outline-variant bg-surface-container-low/50 px-4 py-4 text-xs font-body text-on-surface-variant">
                No client reviews yet.
              </div>
            ) : (
              <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 -mx-5 px-5 sm:mx-0 sm:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {profile.reviews.map((rev) => (
                  <article
                    key={rev.id}
                    className="w-[248px] shrink-0 snap-start rounded-2xl border border-outline-variant bg-surface p-4 flex flex-col gap-2"
                  >
                    <div className="flex items-center gap-0.5 text-on-surface" aria-hidden="true">
                      {Array.from({ length: 5 }, (_, i) => (
                        <Star
                          key={i}
                          className={`w-3.5 h-3.5 ${
                            i < rev.rating
                              ? 'fill-current text-on-surface'
                              : 'text-outline-variant'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="font-body text-xs text-on-surface leading-relaxed">
                      {rev.text}
                    </p>
                    <span className="font-label text-[11px] text-on-surface-variant mt-auto pt-1">
                      <strong className="font-semibold text-on-surface">
                        {rev.clientFirstName}
                      </strong>{' '}
                      {rev.monthLabel}
                    </span>
                  </article>
                ))}
              </div>
            )}
          </section>
        </main>
      </div>

      {/* Sticky Bottom Request Coaching CTA */}
      <footer className="sticky bottom-0 z-20 bg-surface/95 backdrop-blur-md border-t border-outline-variant px-5 sm:px-6 pt-3 pb-[max(0.9rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            markCoachThreadRead(currentUserId, profile.coachId, new Date().toISOString());
            setChatOpen(true);
          }}
          className="w-full max-w-md lg:max-w-2xl min-h-[52px] rounded-full bg-primary text-on-primary font-headline text-[15px] font-bold flex items-center justify-center hover:bg-secondary active:scale-[0.99] transition-all shadow-sm"
        >
          {isConnectedToThisCoach
            ? 'Message active coach'
            : isPendingUserApprovalStatus(inquiry?.status)
            ? 'Accept invite'
            : 'Message coach'}
        </button>
        <p className="font-label text-[11px] text-on-surface-variant text-center">
          {isConnectedToThisCoach
            ? `${profile.name} is your active coach.`
            : isPendingUserApprovalStatus(inquiry?.status)
            ? `${profile.name} invited you to connect.`
            : inquiry?.status === 'pending_coach'
            ? 'Connection request sent — you can still message directly anytime.'
            : 'Chat directly anytime — your logs stay private until you connect.'}
        </p>
      </footer>

      {chatOpen && isConnectedToThisCoach ? (
        <div className="fixed inset-0 z-[70] bg-surface overflow-y-auto">
          <CoachMessagesView
            trainerProfile={trainerProfile}
            trainerRecipes={trainerRecipes}
            trainerWorkoutPlan={trainerWorkoutPlan}
            trainerWorkoutNote={trainerWorkoutNote}
            onBack={() => setChatOpen(false)}
            onViewPlan={() => {
              setChatOpen(false);
              onBack();
              navigateTo('trainer');
            }}
          />
        </div>
      ) : (
        <CoachInquiryChatPage
          open={chatOpen}
          viewerRole="user"
          peerName={profile.name}
          peerInitials={profile.initials || getInitialsFromName(profile.name)}
          peerAvatarUrl={profile.avatarUrl}
          recipeContextName={sourceRecipe?.name}
          inquiry={inquiry}
          isConnectedToOtherCoach={isConnectedToOtherCoach}
          activeCoachName={trainerConnected ? trainerProfile.name : undefined}
          onSwitchToThisCoach={async () => {
            await approveTrainer(profile.coachId, profile.name);
          }}
          onConnectThisCoach={async () => {
            await approveTrainer(profile.coachId, profile.name);
          }}
          onBack={() => setChatOpen(false)}
          onSendMessage={handleSendMessage}
        />
      )}
    </div>
  );
}
