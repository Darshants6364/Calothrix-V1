import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, Pencil } from 'lucide-react';
import { CalothrixLogo } from '../components/Icons';
import { ConnectTrainerView } from '../components/food-library/ConnectTrainerView';
import { CalorieMacroTargetsView } from '../components/profile/CalorieMacroTargetsView';
import { DailyHydrationView } from '../components/profile/DailyHydrationView';
import { HelpSupportView } from '../components/profile/HelpSupportView';
import { OutdoorGoalsView } from '../components/profile/OutdoorGoalsView';
import { PrivacyView } from '../components/profile/PrivacyView';
import { ProfileDetailsView } from '../components/profile/ProfileDetailsView';
import { SettingsView } from '../components/profile/SettingsView';
import { TargetWeightView } from '../components/profile/TargetWeightView';
import { WeeklyWorkoutGoalView } from '../components/profile/WeeklyWorkoutGoalView';
import { useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import { useCatalogPlans } from '../services/appCatalogService';
import { flushState } from '../services/supabase';
import { hasDualPortalAccess } from '../utils/authArchitecture';
import { formatShortDateNoComma } from '../utils/units';

type ProfileSubView =
  | null
  | 'profile-details'
  | 'calorie-macros'
  | 'target-weight'
  | 'weekly-workout'
  | 'outdoor-goals'
  | 'daily-hydration'
  | 'trainer-connect'
  | 'settings'
  | 'privacy'
  | 'help';

export function ProfilePage() {
  const {
    userId,
    accountRoles,
    trainerStatus,
    memberSubscription,
    isMemberSubscribed,
    switchPortal,
    navigateTo,
    userProfile,
    goals,
    trainerConnected,
    trainerProfile,
    connectTrainer,
    setProModalOpen,
    showToast,
    signOut,
    requestedProfileSubView,
    clearRequestedProfileSubView,
  } = useCalothrix();

  const plansCatalog = useCatalogPlans();
  const canSwitchToTrainerPortal = hasDualPortalAccess({
    accountRoles,
    trainerStatus,
  });

  const subscriptionSubtitle = (() => {
    if (!isMemberSubscribed) {
      return `${plansCatalog.trialDays}-day free trial · View Annual & Monthly plans`;
    }
    if (memberSubscription.status === 'trialing') {
      const formattedTrialEnd = memberSubscription.trialEndsAt
        ? formatShortDateNoComma(memberSubscription.trialEndsAt)
        : '';
      return formattedTrialEnd
        ? `Free trial active · Ends ${formattedTrialEnd}`
        : 'Free trial active · View plan details';
    }
    const formattedRenewal = memberSubscription.currentPeriodEnd
      ? formatShortDateNoComma(memberSubscription.currentPeriodEnd)
      : '';
    return formattedRenewal
      ? `Active membership · Renews ${formattedRenewal}`
      : 'Active membership · Manage plan';
  })();

  const [activeSubView, setActiveSubView] = useState<ProfileSubView>(null);
  const [openDetailsInEditMode, setOpenDetailsInEditMode] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const openProfileDetails = (editMode: boolean) => {
    setOpenDetailsInEditMode(editMode);
    setActiveSubView('profile-details');
  };

  useEffect(() => {
    setAvatarFailed(false);
  }, [userProfile.avatarUrl]);

  useEffect(() => {
    if (requestedProfileSubView) {
      setActiveSubView(requestedProfileSubView);
      clearRequestedProfileSubView();
    }
  }, [requestedProfileSubView, clearRequestedProfileSubView]);

  useAndroidBackHandler(
    Boolean(activeSubView),
    () => {
      setActiveSubView(null);
      return true;
    },
    -10
  );

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && activeSubView) {
        setActiveSubView(null);
      }
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [activeSubView]);

  const initials = userProfile.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  if (activeSubView === 'profile-details') {
    return (
      <ProfileDetailsView
        onBack={() => setActiveSubView(null)}
        initialEditing={openDetailsInEditMode}
      />
    );
  }

  if (activeSubView === 'calorie-macros') {
    return <CalorieMacroTargetsView onBack={() => setActiveSubView(null)} />;
  }

  if (activeSubView === 'target-weight') {
    return <TargetWeightView onBack={() => setActiveSubView(null)} />;
  }

  if (activeSubView === 'weekly-workout') {
    return <WeeklyWorkoutGoalView onBack={() => setActiveSubView(null)} />;
  }

  if (activeSubView === 'outdoor-goals') {
    return <OutdoorGoalsView onBack={() => setActiveSubView(null)} />;
  }

  if (activeSubView === 'daily-hydration') {
    return <DailyHydrationView onBack={() => setActiveSubView(null)} />;
  }

  if (activeSubView === 'settings') {
    return <SettingsView onBack={() => setActiveSubView(null)} />;
  }

  if (activeSubView === 'privacy') {
    return <PrivacyView onBack={() => setActiveSubView(null)} />;
  }

  if (activeSubView === 'help') {
    return <HelpSupportView onBack={() => setActiveSubView(null)} />;
  }

  if (activeSubView === 'trainer-connect') {
    return (
      <div className="fixed inset-0 z-30 h-[100dvh] overflow-hidden bg-surface-page flex flex-col text-on-surface lg:static lg:inset-auto lg:z-auto lg:h-auto lg:min-h-[100dvh] lg:bg-surface-container-low">
        <div className="h-full lg:h-auto lg:min-h-[calc(100dvh-3rem)] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative lg:my-6 lg:rounded-3xl lg:border lg:border-outline-variant lg:shadow-sm lg:overflow-hidden bg-surface-page">
          <ConnectTrainerView
            onBack={() => setActiveSubView(null)}
            onSkip={() => setActiveSubView(null)}
            onConnect={(code) => connectTrainer(code)}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface-page text-on-surface flex flex-col">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 backdrop-blur-md border-b border-outline-variant px-4 sm:px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigateTo('today')}
            aria-label="Back to Today"
            className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <h1 className="font-title text-lg font-semibold text-on-surface">Profile</h1>

          <button
            type="button"
            onClick={() => openProfileDetails(true)}
            aria-label="Edit profile"
            className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
          >
            <Pencil className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
          {/* User Profile Header Card */}
          <button
            type="button"
            onClick={() => openProfileDetails(false)}
            aria-label="View profile details"
            className="w-full rounded-[20px] bg-surface border border-outline-variant p-4 flex items-center gap-4 text-left hover:bg-surface-container-low active:scale-[0.99] transition-all duration-100"
          >
            {!avatarFailed && userProfile.avatarUrl ? (
              <img
                src={userProfile.avatarUrl}
                alt={`${userProfile.name} profile photo`}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-14 h-14 rounded-full object-cover border border-outline-variant shrink-0"
              />
            ) : (
              <span className="w-14 h-14 rounded-full bg-primary text-on-primary border border-outline-variant flex items-center justify-center font-headline text-lg font-bold shrink-0">
                {initials || 'ME'}
              </span>
            )}

            <div className="flex-1 min-w-0 flex flex-col gap-0.5">
              <h2 className="font-headline text-xl font-semibold leading-[26px] tracking-[-0.15px] text-on-surface truncate">
                {userProfile.name}
              </h2>
              <p className="font-label text-xs font-semibold tracking-[0.2px] text-on-surface-variant truncate">
                {userProfile.since ? `${userProfile.handle} · Since ${userProfile.since}` : userProfile.handle}
              </p>
              <div className="pt-1">
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-primary text-on-primary font-label text-[11px] font-medium leading-[14px] tracking-[0.25px]">
                  {userProfile.plan}
                </span>
              </div>
            </div>

            <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
          </button>

          {/* Calothrix Pro Subscription Card */}
          <button
            type="button"
            onClick={() => setProModalOpen(true)}
            aria-label="Manage Calothrix Pro subscription"
            className="w-full rounded-[20px] bg-[#16171B] text-white border border-[#2C3038] p-4 flex items-center justify-between gap-3 text-left hover:bg-[#1E2025] active:scale-[0.99] transition-all duration-100"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-[#202328] border border-[#2C3038] flex items-center justify-center shrink-0 p-1">
                <CalothrixLogo className="w-full h-full rounded-lg" />
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-title text-[15px] font-semibold text-white truncate">
                  {userProfile.plan || 'Free Plan'}
                </span>
                <span className="font-body text-xs text-[#A1A6B0] truncate">
                  {subscriptionSubtitle}
                </span>
              </div>
            </div>
            <span className="px-3 py-1 rounded-md bg-brand-lime text-[#121316] font-label text-xs font-semibold shrink-0">
              {isMemberSubscribed ? 'Active' : 'Plans'}
            </span>
          </button>

          {/* Personal Goals Section */}
          <section aria-label="Personal goals" className="flex flex-col gap-1.5">
            <h3 className="font-title text-lg font-semibold text-on-surface">Personal goals</h3>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <button
                type="button"
                onClick={() => setActiveSubView('calorie-macros')}
                className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
              >
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Calorie &amp; macro targets
                </span>
                <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setActiveSubView('target-weight')}
                className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
              >
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Target weight
                </span>
                <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setActiveSubView('weekly-workout')}
                className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
              >
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Weekly workout goal
                </span>
                <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setActiveSubView('outdoor-goals')}
                className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
              >
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Outdoor goals
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="font-mono text-xs font-medium text-on-surface-variant tabular-nums">
                    {(goals.dailyStepsGoal ?? 8000).toLocaleString()} steps
                  </span>
                  <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveSubView('daily-hydration')}
                className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
              >
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Daily hydration
                </span>
                <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>

            </div>
          </section>

          {/* Connected Trainer Section */}
          <section aria-label="Trainer" className="flex flex-col gap-1.5">
            <h3 className="font-title text-lg font-semibold text-on-surface">Trainer</h3>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              {trainerConnected ? (
                <>
                  <button
                    type="button"
                    onClick={() => navigateTo('trainer')}
                    className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
                  >
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                        {trainerProfile.name}
                      </span>
                      <span className="font-label text-[11px] font-medium text-brand-green">
                        Connected · Open Trainer Hub
                      </span>
                    </div>
                    <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveSubView('trainer-connect')}
                    className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
                  >
                    <span className="font-title text-[15px] font-semibold text-on-surface">
                      Change trainer code
                    </span>
                    <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setActiveSubView('trainer-connect')}
                  className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
                >
                  <span className="font-title text-[15px] font-semibold text-on-surface">
                    Connect with a trainer
                  </span>
                  <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
                </button>
              )}
            </div>
          </section>

          {/* App Settings Section */}
          <section aria-label="App settings" className="flex flex-col gap-1.5">
            <h3 className="font-title text-lg font-semibold text-on-surface">App settings</h3>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <button
                type="button"
                onClick={() => setActiveSubView('settings')}
                className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
              >
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Settings
                </span>
                <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setActiveSubView('privacy')}
                className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
              >
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Privacy
                </span>
                <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setActiveSubView('help')}
                className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
              >
                <span className="font-title text-[15px] font-semibold text-on-surface">Help</span>
                <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                disabled={syncing}
                onClick={async () => {
                  if (syncing) return;
                  if (!userId) {
                    showToast('Sign in to sync your data');
                    return;
                  }
                  setSyncing(true);
                  try {
                    const ok = await flushState(userId);
                    showToast(ok ? 'Data is synced' : 'Some latest changes could not sync');
                  } catch {
                    showToast('Some latest changes could not sync');
                  } finally {
                    setSyncing(false);
                  }
                }}
                className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors disabled:opacity-60"
              >
                <span className="font-title text-[15px] font-semibold text-on-surface">Sync</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="inline-flex items-center gap-1 font-label text-[11px] font-medium text-on-surface-variant">
                    <span>{syncing ? 'Syncing…' : userId ? 'Tap to sync' : 'Not signed in'}</span>
                  </span>
                  <ChevronRight className="w-5 h-5 text-on-surface-variant" aria-hidden="true" />
                </div>
              </button>

              {canSwitchToTrainerPortal && (
                <button
                  type="button"
                  onClick={() => void switchPortal('coach')}
                  className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-[15px] font-semibold text-on-surface">
                      Open Trainer Portal
                    </span>
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      Switch to your Coach Dashboard
                    </span>
                  </div>
                  <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
                </button>
              )}
            </div>
          </section>

          {/* Footer */}
          <footer className="pt-1 pb-2 flex flex-col items-center gap-1">
            <button
              type="button"
              onClick={signOut}
              className="min-h-[44px] px-6 py-2 rounded-full font-label text-sm font-semibold text-brand-coral hover:bg-surface active:scale-95 transition-all"
            >
              Log out
            </button>
            <span className="font-label text-[11px] font-medium text-on-surface-variant">
              Calothrix
            </span>
          </footer>
        </main>
      </div>
    </div>
  );
}
