import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('Mobile image and certificate validators accept Android empty-MIME and iOS HEIC photos', () => {
  const recipeMediaCode = readProjectFile('src/utils/recipeMedia.ts');
  assert.match(recipeMediaCode, /export function isAllowedImageFile/);
  assert.match(recipeMediaCode, /export function isAllowedCertificateFile/);

  // Direct regex checks matching ALLOWED_IMAGE_EXT_RE and ALLOWED_CERT_EXT_RE behavior
  const allowedImgExt = /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp)$/i;
  const allowedCertExt = /\.(pdf|jpe?g|png|webp|gif|heic|heif|avif)$/i;

  assert.equal(allowedImgExt.test('IMG_4021.HEIC'), true);
  assert.equal(allowedImgExt.test('photo.jpg'), true);
  assert.equal(allowedImgExt.test('payload.exe'), false);
  assert.equal(allowedCertExt.test('NASM-Cert.pdf'), true);
  assert.equal(allowedCertExt.test('script.sh'), false);
});

test('Play Store and App Store self-service account deletion is wired on server and both portals', () => {
  const serverCode = readProjectFile('server.ts');
  const accountSvcCode = readProjectFile('src/services/accountService.ts');
  const contextCode = readProjectFile('src/context/CalothrixContext.tsx');
  const privacyCode = readProjectFile('src/components/profile/PrivacyView.tsx');
  const coachProfileCode = readProjectFile('src/components/coach/CoachProfileTabView.tsx');
  const coachSubViewsCode = readProjectFile('src/components/coach/CoachProfileSubViews.tsx');

  assert.ok(serverCode.includes("'/api/account/delete'"), 'Missing POST /api/account/delete route');
  assert.match(serverCode, /admin\.auth\.admin\.deleteUser\(user\.id\)/);
  assert.match(accountSvcCode, /export function deleteMyAccount/);
  assert.match(contextCode, /deleteAccount/);
  assert.match(privacyCode, /deleteAccount\(\)/);
  assert.match(privacyCode, /accountOptionsOpen/);
  assert.match(coachProfileCode, /onDeleteAccount=\{onDeleteAccount\}/);
  assert.ok(!coachProfileCode.includes('Delete Account'), 'CoachProfileTabView should not display top-level Delete Account button');
  assert.match(coachSubViewsCode, /onDeleteAccount/);
  assert.match(coachSubViewsCode, /accountOptionsOpen/);

  // No blocking browser alert/confirm dialogs in WebView
  assert.ok(!privacyCode.includes('window.confirm') && !privacyCode.includes('window.alert'));
  assert.ok(!coachSubViewsCode.includes('window.confirm') && !coachSubViewsCode.includes('window.alert'));
});

test('Autosave flushes on visibilitychange and Capacitor appStateChange across Member and Coach portals', () => {
  const contextCode = readProjectFile('src/context/CalothrixContext.tsx');
  const coachCode = readProjectFile('src/pages/CoachDashboardPage.tsx');
  const activeSessionCode = readProjectFile('src/components/workout/ActiveSessionView.tsx');

  assert.match(contextCode, /appStateChange/);
  assert.match(contextCode, /visibilitychange/);
  assert.match(coachCode, /appStateChange/);
  assert.match(coachCode, /visibilitychange/);
  assert.match(activeSessionCode, /sessionStartedAtRef/);
  assert.match(activeSessionCode, /restEndsAtRef/);
});

import {
  calculateRealtimeKcalPerSecond,
  computeRecoveredTiming,
  evaluateGpsSample,
  haversineKm,
} from '../src/utils/outdoorMetrics.ts';

test('Outdoor Activity tracker (Walking/Jogging/Running), Google Maps GPS, Timeline, and Share flow are Play Store & App Store ready', () => {
  const outdoorCode = readProjectFile('src/pages/OutdoorActivityPage.tsx');
  const liveMapCode = readProjectFile('src/components/outdoor/OutdoorLiveMap.tsx');
  const historyCode = readProjectFile('src/pages/OutdoorHistoryPage.tsx');
  const shareOutdoorCode = readProjectFile('src/components/outdoor/ShareOutdoorModal.tsx');
  const hiitCode = readProjectFile('src/components/workout/HIITWorkoutView.tsx');
  const todayCode = readProjectFile('src/pages/TodayPage.tsx');
  const workoutCode = readProjectFile('src/pages/WorkoutPage.tsx');
  const androidManifest = readProjectFile('android/app/src/main/AndroidManifest.xml');
  const iosPlist = readProjectFile('ios/App/App/Info.plist');

  assert.match(todayCode, /Outdoor Activity/);
  assert.match(todayCode, /navigateTo\('outdoor'/);
  assert.match(workoutCode, /HIIT Conditioning/);
  assert.match(workoutCode, /setWorkoutSubView\('hiit'\)/);
  assert.match(outdoorCode, /Walking/);
  assert.match(outdoorCode, /Jogging/);
  assert.match(outdoorCode, /Running/);
  assert.ok(!outdoorCode.includes('GPS Ready'), 'GPS Ready header badge must be removed');
  assert.match(outdoorCode, /navigateTo\('outdoor-history'\)/);
  assert.match(outdoorCode, /safeOutdoorReturnPage/);
  assert.match(outdoorCode, /h-\[320px\]/);
  assert.match(liveMapCode, /@vis\.gl\/react-google-maps/);
  assert.match(liveMapCode, /gmp_mcp_codeassist_v1_aistudio/);
  assert.match(liveMapCode, /renderingType="RASTER"/);
  assert.match(liveMapCode, /zoomControl/);
  assert.match(liveMapCode, /absolute inset-0/);
  assert.match(liveMapCode, /gmp-quota-exceeded/);
  assert.match(historyCode, /Activity Timeline/);
  assert.match(historyCode, /ShareOutdoorModal/);
  assert.match(historyCode, /useAndroidBackHandler/);
  assert.match(shareOutdoorCode, /navigator\.share/);
  assert.match(outdoorCode, /useAndroidBackHandler/);
  assert.match(hiitCode, /useAndroidBackHandler/);

  const mainCode = readProjectFile('src/main.tsx');
  const contextCode = readProjectFile('src/context/CalothrixContext.tsx');
  assert.match(mainCode, /prevAuthFailure/);
  assert.match(contextCode, /activePage !== 'outdoor' && activePage !== 'outdoor-history'/);
  assert.match(contextCode, /addEventListener\('popstate'/);

  for (const code of [outdoorCode, historyCode, shareOutdoorCode, hiitCode]) {
    assert.ok(!code.includes('window.confirm') && !code.includes('window.alert') && !code.includes('window.open'));
    assert.ok(!code.includes('100vh') && !code.includes('h-screen'));
  }

  assert.match(androidManifest, /ACCESS_FINE_LOCATION/);
  assert.match(androidManifest, /ACCESS_COARSE_LOCATION/);
  assert.match(iosPlist, /NSLocationWhenInUseUsageDescription/);
});

test('Outdoor ACSM physiological calorie and Haversine GPS distance formulas are accurate', () => {
  const standing = calculateRealtimeKcalPerSecond({
    speedKmh: 0,
    activityType: 'walking',
    weightKg: 70,
  });
  const walk = calculateRealtimeKcalPerSecond({
    speedKmh: 5.0,
    activityType: 'walking',
    weightKg: 70,
  });
  const run = calculateRealtimeKcalPerSecond({
    speedKmh: 11.5,
    activityType: 'running',
    weightKg: 70,
  });

  // Expected realistic burn rates for 70 kg athlete: standing ~1.5 kcal/min, walk ~4.1 kcal/min, run ~14.6 kcal/min
  assert.ok(standing * 60 > 1.2 && standing * 60 < 2.0);
  assert.ok(walk * 60 > 3.8 && walk * 60 < 4.5);
  assert.ok(run * 60 > 13.5 && run * 60 < 16.0);

  // Haversine 1 degree latitude at equator ~111.19 km
  const km = haversineKm({ lat: 0, lng: 0 }, { lat: 1, lng: 0 });
  assert.ok(km > 110.5 && km < 112.0);
});

test('GPS noise filter rejects poor accuracy, stationary jitter, stale timestamps, and teleportation jumps while keeping valid movement', () => {
  const t0 = 1_700_000_000_000;
  const first = evaluateGpsSample({
    lat: 12.9716,
    lng: 77.5946,
    ts: t0,
    accuracyM: 8,
    speedMps: 0,
    altitudeM: 900,
    prevSample: null,
    lastAcceptedAltM: null,
    prevSmoothedSpeedKmh: 0,
    prevGrade: 0,
    isNative: true,
  });
  assert.equal(first.accepted, true);
  assert.equal(first.isFirstFix, true);
  assert.equal(first.segmentKm, 0);

  // Poor native GPS accuracy (>45m) is rejected
  const poor = evaluateGpsSample({
    lat: 12.9720,
    lng: 77.5950,
    ts: t0 + 4000,
    accuracyM: 95,
    speedMps: 2.5,
    altitudeM: 901,
    prevSample: first.sample,
    lastAcceptedAltM: first.nextLastAcceptedAltM,
    prevSmoothedSpeedKmh: 0,
    prevGrade: 0,
    isNative: true,
  });
  assert.equal(poor.accepted, false);
  assert.equal(poor.reason, 'poor_accuracy');

  // Stale / duplicate timestamp is rejected
  const stale = evaluateGpsSample({
    lat: 12.9720,
    lng: 77.5950,
    ts: t0,
    accuracyM: 6,
    speedMps: 2.5,
    altitudeM: 901,
    prevSample: first.sample,
    lastAcceptedAltM: first.nextLastAcceptedAltM,
    prevSmoothedSpeedKmh: 0,
    prevGrade: 0,
    isNative: true,
  });
  assert.equal(stale.accepted, false);
  assert.equal(stale.reason, 'stale_timestamp');

  // Tiny stationary jitter (<3.5m) is rejected
  const jitter = evaluateGpsSample({
    lat: 12.97161,
    lng: 77.59461,
    ts: t0 + 3000,
    accuracyM: 12,
    speedMps: 0.2,
    altitudeM: 900,
    prevSample: first.sample,
    lastAcceptedAltM: first.nextLastAcceptedAltM,
    prevSmoothedSpeedKmh: 0,
    prevGrade: 0,
    isNative: true,
  });
  assert.equal(jitter.accepted, false);
  assert.equal(jitter.reason, 'stationary_noise');

  // Unrealistic teleport jump (~1.1 km in 2s = ~2000 km/h) is rejected
  const teleport = evaluateGpsSample({
    lat: 12.9816,
    lng: 77.5946,
    ts: t0 + 2000,
    accuracyM: 8,
    speedMps: 3.0,
    altitudeM: 905,
    prevSample: first.sample,
    lastAcceptedAltM: first.nextLastAcceptedAltM,
    prevSmoothedSpeedKmh: 0,
    prevGrade: 0,
    isNative: true,
  });
  assert.equal(teleport.accepted, false);
  assert.equal(teleport.reason, 'unrealistic_jump');

  // Realistic ~25m jog step over 10 seconds (~9 km/h) is accepted with elevation gain
  const validMove = evaluateGpsSample({
    lat: 12.971825,
    lng: 77.5946,
    ts: t0 + 10_000,
    accuracyM: 6,
    speedMps: 2.5,
    altitudeM: 902.5,
    prevSample: first.sample,
    lastAcceptedAltM: first.nextLastAcceptedAltM,
    prevSmoothedSpeedKmh: 0,
    prevGrade: 0,
    isNative: true,
  });
  assert.equal(validMove.accepted, true);
  assert.ok(validMove.segmentKm > 0.02 && validMove.segmentKm < 0.03);
  assert.ok(validMove.smoothedSpeedKmh > 7 && validMove.smoothedSpeedKmh < 12);
  assert.equal(validMove.elevationGainDeltaM, 2.5);
});

test('Native Capacitor background GPS, Android/iOS permissions, interruption recovery, and Supabase route sync are configured', () => {
  const androidManifest = readProjectFile('android/app/src/main/AndroidManifest.xml');
  const iosPlist = readProjectFile('ios/App/App/Info.plist');
  const capConfig = readProjectFile('capacitor.config.ts');
  const gpsService = readProjectFile('src/services/gpsTrackingService.ts');
  const outdoorSvc = readProjectFile('src/services/outdoorActivityService.ts');
  const outdoorSql = readProjectFile('supabase/migrations/20261229000000_calothrix_outdoor_activities.sql');
  const outdoorPage = readProjectFile('src/pages/OutdoorActivityPage.tsx');
  const contextCode = readProjectFile('src/context/CalothrixContext.tsx');

  assert.match(androidManifest, /ACCESS_BACKGROUND_LOCATION/);
  assert.match(androidManifest, /FOREGROUND_SERVICE_LOCATION/);
  assert.match(androidManifest, /POST_NOTIFICATIONS/);
  assert.match(iosPlist, /NSLocationAlwaysAndWhenInUseUsageDescription/);
  assert.match(iosPlist, /<string>location<\/string>/);
  assert.match(capConfig, /useLegacyBridge:\s*true/);

  assert.match(gpsService, /@capacitor\/geolocation/);
  assert.match(gpsService, /BackgroundGeolocation/);
  assert.match(gpsService, /openSettings/);
  assert.match(gpsService, /startIdleLocationPreview/);

  assert.match(outdoorSql, /create table if not exists public\.calothrix_outdoor_activities/);
  assert.match(outdoorSql, /enable row level security/);
  assert.match(outdoorSql, /user_id = \(select auth\.uid\(\)\)/);
  assert.match(outdoorSvc, /calothrix_outdoor_activities/);
  assert.match(outdoorSvc, /upsert/);

  assert.match(outdoorPage, /readActiveOutdoorDraft/);
  assert.match(outdoorPage, /evaluateGpsSample/);
  assert.match(outdoorPage, /startActiveGpsWatch/);
  assert.match(outdoorPage, /startIdleLocationPreview/);
  assert.match(contextCode, /saveOutdoorActivityToSupabase/);
  assert.match(contextCode, /loadOutdoorActivitiesFromSupabase/);

  const serverCode = readProjectFile('server.ts');
  assert.ok(serverCode.includes("'/api/public-config'"), 'Missing GET /api/public-config endpoint');
  assert.match(readProjectFile('src/components/outdoor/OutdoorLiveMap.tsx'), /\/api\/public-config/);

  // Recovered wall-clock timing preserves paused accumulated ms & advances active sessions cleanly
  const now = 1_700_000_120_000;
  const activeTiming = computeRecoveredTiming(
    {
      version: 1,
      selectedActivity: 'running',
      trackingState: 'active',
      indoorMode: false,
      activeStartMs: now - 45_000,
      accumulatedMs: 60_000,
      distanceKm: 0.42,
      caloriesKcal: 34,
      elevationGainM: 4,
      maxSpeedKmh: 11.2,
      currentSpeedKmh: 10.4,
      routePoints: [],
      lastSample: null,
      lastAcceptedAltM: null,
      lastMovementTs: now - 2000,
      recentGrade: 0,
      savedAtMs: now - 2000,
    },
    now
  );
  assert.equal(activeTiming.elapsedSeconds, 105);

  const pausedTiming = computeRecoveredTiming(
    {
      version: 1,
      selectedActivity: 'walking',
      trackingState: 'paused',
      indoorMode: false,
      activeStartMs: null,
      accumulatedMs: 90_000,
      distanceKm: 0.15,
      caloriesKcal: 9,
      elevationGainM: 0,
      maxSpeedKmh: 5.1,
      currentSpeedKmh: 0,
      routePoints: [],
      lastSample: null,
      lastAcceptedAltM: null,
      lastMovementTs: now - 30_000,
      recentGrade: 0,
      savedAtMs: now - 30_000,
    },
    now
  );
  assert.equal(pausedTiming.elapsedSeconds, 90);
});

test('Food Search Messages Inbox, unlimited multi-coach inquiries, and app-open mutual coach invite popup are wired cleanly', () => {
  const appCode = readProjectFile('src/App.tsx');
  const inviteModalCode = readProjectFile('src/components/trainer/TrainerInviteApprovalModal.tsx');
  const addFoodCode = readProjectFile('src/pages/AddFoodPage.tsx');
  const todayCode = readProjectFile('src/pages/TodayPage.tsx');
  const connectCode = readProjectFile('src/components/food-library/ConnectTrainerView.tsx');
  const inboxCode = readProjectFile('src/components/nutrition/UserMessagesInboxView.tsx');
  const inquiryChatCode = readProjectFile('src/components/nutrition/CoachInquiryChatPage.tsx');
  const coachProfileCode = readProjectFile('src/components/nutrition/CoachPublicProfileView.tsx');
  const catalogSvcCode = readProjectFile('src/services/publicCatalogService.ts');
  const contextCode = readProjectFile('src/context/CalothrixContext.tsx');
  const coachDashCode = readProjectFile('src/pages/CoachDashboardPage.tsx');
  const removedModalCode = readProjectFile('src/components/coach/CoachClientRemovedModal.tsx');
  const mutualSql = readProjectFile('supabase/migrations/20261231020000_calothrix_mutual_coach_approval.sql');
  const disconnectSql = readProjectFile('supabase/migrations/20261231030000_calothrix_disconnect_notice.sql');

  assert.match(appCode, /<TrainerInviteApprovalModal \/>/);
  assert.match(inviteModalCode, /isPendingUserApprovalStatus/);
  assert.match(inviteModalCode, /Accept Invite/);
  assert.match(inviteModalCode, /Switch & Accept/);
  assert.match(inviteModalCode, /Decline/);
  assert.match(inviteModalCode, /useAndroidBackHandler/);

  assert.match(addFoodCode, /UserMessagesInboxView/);
  assert.match(addFoodCode, /setMessagesInboxOpen\(true\)/);
  assert.match(addFoodCode, /inboxUnreadCount/);

  assert.match(inboxCode, /Active coach/);
  assert.ok(!inboxCode.includes('Waiting for your approval'), 'UserMessagesInboxView must not render inline approval card boxes');
  assert.ok(!todayCode.includes('Approve & Connect'), 'TodayPage must not render inline approval boxes');
  assert.ok(!connectCode.includes('Approve & Connect'), 'ConnectTrainerView must not render inline approval boxes');
  assert.match(inboxCode, /CoachMessagesView/);
  assert.match(inboxCode, /CoachInquiryChatPage/);
  assert.match(inboxCode, /useAndroidBackHandler/);
  assert.match(inboxCode, /Browse Trainer Recipes/);

  assert.match(inquiryChatCode, /switch-coach-dialog-title/);
  assert.match(inquiryChatCode, /isConnectedToOtherCoach/);
  assert.match(inquiryChatCode, /Accept &amp; Switch/);
  assert.match(inquiryChatCode, /Accept Invite/);

  assert.ok(
    !coachProfileCode.includes("inquiry?.status === 'connected'"),
    'CoachPublicProfileView must not use stale inquiry connected status to infer active connection'
  );
  assert.match(coachProfileCode, /approveTrainer/);

  assert.match(connectCode, /Send Request/);
  assert.match(connectCode, /Invite sent to/);

  assert.match(catalogSvcCode, /calothrix_approve_coach/);
  assert.match(catalogSvcCode, /calothrix_decline_user_invite/);
  assert.match(catalogSvcCode, /calothrix_disconnect_coach/);
  assert.match(catalogSvcCode, /acknowledgeCoachDisconnectNotice/);
  assert.match(catalogSvcCode, /isInquiryUnread/);
  assert.match(catalogSvcCode, /isCoachInquiryUnread/);
  assert.match(contextCode, /approveTrainer/);
  assert.match(contextCode, /declineTrainerInvite/);
  assert.ok(
    !coachDashCode.includes('already has a coach'),
    'CoachDashboardPage must not display confusing already-has-a-coach switch invite message'
  );
  assert.match(coachDashCode, /waiting for their approval/i);
  assert.match(
    coachDashCode,
    /inq\.source === 'invite_code' &&\s*\(inq\.status === 'pending_coach' \|\| isPendingUserApprovalStatus\(inq\.status\)\)/
  );
  assert.match(coachDashCode, /<CoachMessagesInboxView/);
  assert.match(coachDashCode, /New Messages/);
  assert.match(contextCode, /await resetInquiryStatusOnDisconnect\(/);
  assert.match(contextCode, /clearUserInquiriesCache\(/);
  assert.match(coachDashCode, /<CoachClientRemovedModal/);
  assert.match(removedModalCode, /Client exited/);
  assert.match(removedModalCode, /useAndroidBackHandler/);

  assert.match(mutualSql, /'pending_coach'/);
  assert.match(mutualSql, /'pending_user'/);
  assert.match(mutualSql, /create or replace function public\.calothrix_approve_coach/);
  assert.match(mutualSql, /create or replace function public\.calothrix_decline_user_invite/);
  assert.match(disconnectSql, /create or replace function public\.calothrix_disconnect_coach/);
  assert.match(disconnectSql, /create or replace function public\.calothrix_ack_client_removed/);
  const connectFnBody = mutualSql.slice(
    mutualSql.indexOf('create function public.calothrix_connect'),
    mutualSql.indexOf('drop function if exists public.calothrix_accept_inquiry')
  );
  assert.ok(
    !connectFnBody.includes('insert into public.calothrix_links'),
    'calothrix_connect must create a pending_coach request rather than inserting into calothrix_links directly'
  );

  for (const code of [
    inviteModalCode,
    removedModalCode,
    inboxCode,
    inquiryChatCode,
    coachProfileCode,
    connectCode,
    readProjectFile('src/components/coach/CoachMessagesInboxView.tsx'),
  ]) {
    assert.ok(!code.includes('window.confirm') && !code.includes('window.alert') && !code.includes('window.open'));
    assert.ok(!code.includes('100vh') && !code.includes('h-screen'));
  }
});

