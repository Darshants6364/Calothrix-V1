/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AppErrorBoundary } from './components/AppErrorBoundary';
import { AuthTransitionScreen } from './components/AuthTransitionScreen';
import { BottomNav } from './components/BottomNav';
import { PasswordRecoveryModal } from './components/PasswordRecoveryModal';
import { PlusActionSheet } from './components/PlusActionSheet';
import { ProfileGoalsModal } from './components/ProfileGoalsModal';
import { ProPaywallModal } from './components/ProPaywallModal';
import { SplashScreen } from './components/SplashScreen';
import { TrainerInviteApprovalModal } from './components/trainer/TrainerInviteApprovalModal';
import { TrainerPhotoRequestModal } from './components/trainer/TrainerPhotoRequestModal';
import { TrainerSharingConsentModal } from './components/trainer/TrainerSharingConsentModal';
import { CalothrixProvider, useCalothrix } from './context/CalothrixContext';
import { markBootSplashShown, wasBootSplashShown } from './utils/authArchitecture';
import { openExternalUrlOnNative } from './utils/openExternalUrl';
import { prefetchAppCatalogs } from './services/appCatalogService';
import { ActivityPage } from './pages/ActivityPage';
import { AddFoodPage } from './pages/AddFoodPage';
import { CoachDashboardPage } from './pages/CoachDashboardPage';
import { DailyDiaryPage } from './pages/DailyDiaryPage';
import { LogWeightPage } from './pages/LogWeightPage';
import { NutritionPage } from './pages/NutritionPage';
import { OutdoorActivityPage } from './pages/OutdoorActivityPage';
import { OutdoorHistoryPage } from './pages/OutdoorHistoryPage';
import { PhotosPage } from './pages/PhotosPage';
import { ProfilePage } from './pages/ProfilePage';
import { ProgressPage } from './pages/ProgressPage';
import { TodayPage } from './pages/TodayPage';
import { TrainerHubPage } from './pages/TrainerHubPage';
import { WaterPage } from './pages/WaterPage';
import { WeightPage } from './pages/WeightPage';
import { WelcomeAuthFlow } from './pages/WelcomeAuthFlow';
import { WorkoutPage } from './pages/WorkoutPage';

function AppShell() {
  const {
    activePage,
    workoutSubView,
    todayTrainerOpen,
    toastMessage,
    authReady,
    isOAuthReturning,
    oauthReturningProvider,
    oauthPendingProvider,
    cancelOAuthPending,
    isAuthenticated,
    accountRoles,
    activePortal,
    trainerStatus,
    isMemberSubscribed,
    portalMismatch,
  } = useCalothrix();

  const [bootSplashEligible] = useState<boolean>(() => !isOAuthReturning && !wasBootSplashShown());
  const [minSplashDone, setMinSplashDone] = useState<boolean>(() => !bootSplashEligible);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    prefetchAppCatalogs();
  }, []);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (!bootSplashEligible) return;
    const timer = window.setTimeout(() => {
      setMinSplashDone(true);
    }, 420);
    return () => window.clearTimeout(timer);
  }, [bootSplashEligible]);

  const showSplash = bootSplashEligible && !(minSplashDone && authReady);
  const showOAuthOverlay =
    !showSplash &&
    (!isAuthenticated || Boolean(portalMismatch)) &&
    Boolean(isOAuthReturning || oauthPendingProvider);
  const showAuthTransition = !showSplash && (!authReady || showOAuthOverlay);

  useEffect(() => {
    if (!showSplash && bootSplashEligible) {
      markBootSplashShown();
    }
  }, [showSplash, bootSplashEligible]);

  const splashOverlay = (
    <>
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) =>
                openExternalUrlOnNative(
                  e,
                  'https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors'
                )
              }
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      {!isOnline && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-[max(0.5rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2 z-[85] max-w-[calc(100vw-2rem)] rounded-full bg-primary text-on-primary px-4 py-1.5 font-label text-xs font-medium shadow-md text-center"
        >
          You&apos;re offline — changes will sync when reconnected
        </div>
      )}
      <PasswordRecoveryModal />
      <AnimatePresence>
        {showSplash && <SplashScreen key="calothrix-splash" />}
      </AnimatePresence>
      {showAuthTransition && (
        <AuthTransitionScreen
          mode={isOAuthReturning || oauthPendingProvider ? 'oauth' : 'session'}
          phase={isOAuthReturning ? 'completing' : 'contacting'}
          provider={oauthPendingProvider ?? oauthReturningProvider}
          onCancel={isOAuthReturning || oauthPendingProvider ? cancelOAuthPending : undefined}
        />
      )}
    </>
  );

  const isCoachActive =
    isAuthenticated &&
    activePortal === 'coach' &&
    accountRoles.includes('coach') &&
    trainerStatus === 'approved';

  const isMemberActive =
    isAuthenticated &&
    activePortal === 'client' &&
    accountRoles.includes('client') &&
    isMemberSubscribed;

  const mobileNavVisible =
    isAuthenticated &&
    (isCoachActive ||
      (isMemberActive &&
        ((activePage === 'today' && !todayTrainerOpen) ||
          activePage === 'progress' ||
          (activePage === 'workout' && workoutSubView === 'setup'))));

  const toastOverlay = (
    <AnimatePresence>
      {toastMessage && (
        <motion.div
          key={toastMessage}
          role="status"
          aria-live="polite"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.15 }}
          className={`fixed ${
            mobileNavVisible
              ? 'bottom-[max(6rem,calc(env(safe-area-inset-bottom)+5rem))]'
              : 'bottom-[max(1.5rem,env(safe-area-inset-bottom))]'
          } lg:bottom-8 left-1/2 ${
            (!isMemberActive && !isCoachActive) ||
            (isMemberActive &&
              ((activePage === 'workout' && workoutSubView === 'active-session') ||
                activePage === 'log-weight' ||
                activePage === 'outdoor' ||
                activePage === 'outdoor-history'))
              ? ''
              : 'lg:left-[calc(50%+8rem)]'
          } -translate-x-1/2 z-50 max-w-[calc(100vw-2rem)] truncate text-center rounded-full bg-primary text-on-primary px-4 py-2 font-label text-xs font-semibold shadow-lg pointer-events-none`}
        >
          {toastMessage}
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (!isAuthenticated || portalMismatch) {
    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-surface text-on-surface">
        <WelcomeAuthFlow />
        {toastOverlay}
        {splashOverlay}
      </div>
    );
  }

  if (isCoachActive) {
    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-surface-page text-on-surface">
        <CoachDashboardPage />
        {toastOverlay}
        {splashOverlay}
      </div>
    );
  }

  if (!isMemberSubscribed) {
    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-[#16171B] text-white">
        <ProPaywallModal required />
        {toastOverlay}
        {splashOverlay}
      </div>
    );
  }

  const renderPage = () => {
    switch (activePage) {
      case 'nutrition':
        return <NutritionPage />;
      case 'add-food':
        return <AddFoodPage />;
      case 'diary':
        return <DailyDiaryPage />;
      case 'workout':
        return <WorkoutPage />;
      case 'activity':
        return <ActivityPage />;
      case 'progress':
        return <ProgressPage />;
      case 'log-weight':
        return <LogWeightPage />;
      case 'weight':
        return <WeightPage />;
      case 'photos':
        return <PhotosPage />;
      case 'water':
        return <WaterPage />;
      case 'outdoor':
        return <OutdoorActivityPage />;
      case 'outdoor-history':
        return <OutdoorHistoryPage />;
      case 'profile':
        return <ProfilePage />;
      case 'trainer':
        return <TrainerHubPage />;
      case 'today':
      default:
        return <TodayPage />;
    }
  };

  const isFullScreenSession =
    (activePage === 'workout' && workoutSubView === 'active-session') ||
    activePage === 'log-weight' ||
    activePage === 'outdoor' ||
    activePage === 'outdoor-history';

  return (
    <div
      className={`min-h-[100dvh] overflow-x-clip bg-surface lg:bg-surface-container-low text-on-surface ${
        isFullScreenSession ? '' : 'lg:pl-64'
      }`}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={activePage}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="overflow-x-clip"
        >
          {renderPage()}
        </motion.div>
      </AnimatePresence>

      <BottomNav />
      <PlusActionSheet />
      <ProfileGoalsModal />
      <ProPaywallModal />
      <TrainerInviteApprovalModal />
      <TrainerSharingConsentModal />
      <TrainerPhotoRequestModal />

      {toastOverlay}
      {splashOverlay}
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <CalothrixProvider>
        <AppShell />
      </CalothrixProvider>
    </AppErrorBoundary>
  );
}
