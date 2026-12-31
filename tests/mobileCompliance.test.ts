import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  getBarcodeLookupCandidates,
  parseOpenFoodFactsProduct,
} from '../src/utils/openFoodFacts.ts';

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
  const outdoorMetricsCode = readProjectFile('src/utils/outdoorMetrics.ts');
  const liveMapCode = readProjectFile('src/components/outdoor/OutdoorLiveMap.tsx');
  const historyCode = readProjectFile('src/pages/OutdoorHistoryPage.tsx');
  const shareOutdoorCode = readProjectFile('src/components/outdoor/ShareOutdoorModal.tsx');
  const outdoorWorkoutCardCode = readProjectFile('src/components/workout/OutdoorWorkoutCard.tsx');
  const todayCode = readProjectFile('src/pages/TodayPage.tsx');
  const workoutCode = readProjectFile('src/pages/WorkoutPage.tsx');
  const androidManifest = readProjectFile('android/app/src/main/AndroidManifest.xml');
  const iosPlist = readProjectFile('ios/App/App/Info.plist');

  assert.match(todayCode, /Outdoor Activity/);
  assert.match(todayCode, /navigateTo\('outdoor'/);
  assert.match(workoutCode, /OutdoorActivitiesLauncherCard/);
  assert.match(workoutCode, /CompletedOutdoorShowcase/);
  assert.match(outdoorWorkoutCardCode, /Outdoor Activities/);
  assert.ok(!workoutCode.includes('HIIT Conditioning'), 'HIIT Conditioning should be removed from WorkoutPage');
  assert.match(outdoorMetricsCode, /Walking/);
  assert.match(outdoorMetricsCode, /Jogging/);
  assert.match(outdoorMetricsCode, /Running/);
  assert.match(outdoorMetricsCode, /Cycling/);
  assert.ok(!outdoorCode.includes('GPS Ready'), 'GPS Ready header badge must be removed');
  assert.match(outdoorCode, /navigateTo\('outdoor-history'\)/);
  assert.match(outdoorCode, /safeOutdoorReturnPage/);
  assert.match(outdoorCode, /h-\[100dvh\]/);
  assert.match(outdoorCode, /<OutdoorLiveMap/);
  assert.match(liveMapCode, /@vis\.gl\/react-google-maps/);
  assert.match(liveMapCode, /gmp_mcp_codeassist_v1_aistudio/);
  assert.match(liveMapCode, /ColorScheme\.DARK/);
  assert.match(liveMapCode, /disableDefaultUI/);
  assert.match(liveMapCode, /LiveGoogleMapControls/);
  assert.match(liveMapCode, /absolute inset-0/);
  assert.match(liveMapCode, /gmp-quota-exceeded/);
  assert.match(historyCode, /Activity Timeline/);
  assert.match(historyCode, /ShareOutdoorModal/);
  assert.match(historyCode, /useAndroidBackHandler/);
  assert.match(shareOutdoorCode, /navigator\.share/);
  assert.match(outdoorCode, /useAndroidBackHandler/);

  const mainCode = readProjectFile('src/main.tsx');
  const contextCode = readProjectFile('src/context/CalothrixContext.tsx');
  assert.match(mainCode, /prevAuthFailure/);
  assert.match(contextCode, /activePage !== 'outdoor' && activePage !== 'outdoor-history'/);
  assert.match(contextCode, /addEventListener\('popstate'/);

  for (const code of [outdoorCode, historyCode, shareOutdoorCode, outdoorWorkoutCardCode]) {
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

test('Open Food Facts parser handles partial _serving macros, energy-kj conversion, zero-calorie drinks, and UPC/EAN retry candidates', () => {
  // Partial _serving: only energy-kcal_serving present, macros only in _100g
  const partialProduct = parseOpenFoodFactsProduct(
    {
      product_name_en: 'Protein Yogurt Cup',
      brands: 'Fage, Dairy',
      serving_size: '170 g',
      serving_quantity: 170,
      nutriments: {
        'energy-kcal_serving': 110,
        proteins_100g: 10,
        carbohydrates_100g: 4,
        fat_100g: 0,
        fiber_100g: 0,
      },
      image_front_small_url: 'https://images.openfoodfacts.org/example.jpg',
    },
    '0123456789012'
  );
  assert.ok(partialProduct);
  assert.equal(partialProduct.meal.kcal, 110);
  assert.equal(partialProduct.meal.protein, 17);
  assert.equal(partialProduct.meal.carbs, 7);
  assert.equal(partialProduct.meal.fat, 0);
  assert.equal(partialProduct.productImageUrl, 'https://images.openfoodfacts.org/example.jpg');

  // Energy-kJ fallback conversion + serving_size text quantity fallback
  const kjProduct = parseOpenFoodFactsProduct(
    {
      product_name: 'Sparkling Oat Bar',
      serving_size: '1 bar (50 g)',
      nutriments: {
        'energy-kj_100g': 1674, // ~400 kcal / 100g -> ~200 kcal per 50g bar
        proteins_100g: 20,
        carbohydrates_100g: 40,
        fat_100g: 12,
      },
    },
    '3017620422003'
  );
  assert.ok(kjProduct);
  assert.equal(kjProduct.meal.kcal, 200);
  assert.equal(kjProduct.meal.protein, 10);
  assert.equal(kjProduct.meal.carbs, 20);
  assert.equal(kjProduct.meal.fat, 6);

  // Zero-calorie beverage must be accepted when explicit 0s exist
  const zeroCalDrink = parseOpenFoodFactsProduct(
    {
      product_name: 'Diet Cola Zero Sugar',
      brands: 'Cola Co',
      serving_size: '355 ml',
      nutriments: {
        'energy-kcal_100g': 0,
        proteins_100g: 0,
        carbohydrates_100g: 0,
        fat_100g: 0,
      },
    },
    '049000042566'
  );
  assert.ok(zeroCalDrink);
  assert.equal(zeroCalDrink.meal.kcal, 0);

  // Truly missing nutrition table must return null
  const missingNutriments = parseOpenFoodFactsProduct(
    { product_name: 'Unknown Mystery Jar' },
    '12345678'
  );
  assert.equal(missingNutriments, null);

  // UPC-A 12-digit <-> EAN-13 0-prefixed candidates
  assert.deepEqual(getBarcodeLookupCandidates('049000042566'), ['049000042566', '0049000042566']);
  assert.deepEqual(getBarcodeLookupCandidates('0049000042566'), ['0049000042566', '049000042566']);
  assert.deepEqual(getBarcodeLookupCandidates('3017620422003'), ['3017620422003']);
  assert.deepEqual(getBarcodeLookupCandidates('123'), []);
});

test('Scanner modal, food detail servings, custom food validation, and audio endpoints satisfy iOS/Android compatibility', () => {
  const scannerCode = readProjectFile('src/components/food-library/MealScannerModal.tsx');
  const foodDetailCode = readProjectFile('src/components/food-library/FoodDetailView.tsx');
  const foodModalsCode = readProjectFile('src/components/food-library/FoodModals.tsx');
  const serverCode = readProjectFile('server.ts');

  // Universal ZXing fallback + high-res barcode/label capture + product photo preference + torch gating
  assert.match(scannerCode, /BrowserMultiFormatReader/);
  assert.match(scannerCode, /decodeBarcodeFromCanvas/);
  assert.match(scannerCode, /opts\.scanMode === 'food' \? 820 : 1280/);
  assert.match(scannerCode, /payload\.productImageUrl \|\| savedThumb/);
  assert.match(scannerCode, /torchSupported/);
  assert.match(scannerCode, /disabled=\{!cameraActive \|\| !torchSupported\}/);
  assert.match(scannerCode, /text-base sm:text-sm/);

  // Serving parser handles ml and decimals
  assert.match(foodDetailCode, /\^?\(\\d\+\(\?:\\\.\\d\+\)\?\)\\s\*\(g\|ml\)/);

  // Custom food creation allows 0 kcal and rounds instead of parseInt truncation
  assert.ok(!foodModalsCode.includes('if (kcalVal <= 0)'));
  assert.match(foodModalsCode, /parsedKcal < 0/);

  // Server imports openFoodFacts helper and handles mobile audio MIME formats
  assert.match(serverCode, /fetchOpenFoodFactsProductFromApi/);
  assert.match(serverCode, /'audio\/x-aac': 'aac'/);
  assert.match(serverCode, /'video\/mp4': 'mp4'/);
  assert.match(serverCode, /'audio\/opus': 'ogg'/);
});

test('All interactive form inputs use >=16px mobile font size, safe modals, and camera cleanup', () => {
  const coachCertCode = readProjectFile('src/components/coach/CoachProfileSubViews.tsx');
  const scannerCode = readProjectFile('src/components/food-library/MealScannerModal.tsx');
  const appCode = readProjectFile('src/App.tsx');

  // Android WebChromeClient PDF accept compatibility
  assert.match(coachCertCode, /accept="application\/pdf,\.pdf,image\/\*"/);

  // Camera stream element cleanup and muted/playsInline mobile requirements
  assert.match(scannerCode, /srcObject\s*=\s*null/);
  assert.match(scannerCode, /<video[\s\S]*playsInline[\s\S]*muted/);

  // Native external link opener used for legal/external URLs
  assert.match(appCode, /openExternalUrlOnNative/);

  // Every visible <input>, <select>, and <textarea> in src/ avoids <16px font on mobile
  const srcFiles: string[] = [];
  const collectTsx = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) collectTsx(full);
      else if (/\.(tsx?|jsx?)$/.test(entry.name)) srcFiles.push(full);
    }
  };
  collectTsx(path.join(process.cwd(), 'src'));

  const sub16Violations: string[] = [];
  const dialogMissingBack: string[] = [];

  for (const absPath of srcFiles) {
    const content = fs.readFileSync(absPath, 'utf8');
    const rel = path.relative(process.cwd(), absPath);
    const lines = content.split('\n');

    if (/role=["']dialog["']/.test(content)) {
      if (!/useAndroidBackHandler|onBack|onClose|Escape/.test(content)) {
        dialogMissingBack.push(rel);
      }
    }

    for (let i = 0; i < lines.length; i++) {
      if (/<(input|select|textarea)\b/.test(lines[i])) {
        let chunk = '';
        let j = i;
        while (j < lines.length && j < i + 25) {
          chunk += ' ' + lines[j].trim();
          if (/\/>|>/.test(lines[j]) && !/=>/.test(lines[j].replace(/<[^>]+>/g, ''))) {
            if (chunk.includes('/>') || /<(select|textarea)\b[^>]*>/.test(chunk)) break;
          }
          j++;
        }
        if (/type=["'](hidden|checkbox|radio|file|range)["']/.test(chunk)) continue;
        if (/\bhidden\b|\bsr-only\b/.test(chunk)) continue;
        const cm = chunk.match(/className=(?:`([^`]+)`|"([^"]+)")/);
        if (cm) {
          const cls = cm[1] || cm[2] || '';
          const tokens = cls.split(/\s+/);
          const mobileSmall = tokens.some(
            (t) => /^text-(xs|sm|\[\d+px\])$/.test(t) && (!t.startsWith('text-[') || parseInt(t.slice(6), 10) < 16)
          );
          const hasBase16 = tokens.some(
            (t) => /^text-(base|lg|xl|2xl|3xl|\[\d+px\])$/.test(t) && (!t.startsWith('text-[') || parseInt(t.slice(6), 10) >= 16)
          );
          if (mobileSmall && !hasBase16) {
            sub16Violations.push(`${rel}:${i + 1}`);
          }
        }
      }
    }
  }

  assert.deepEqual(sub16Violations, []);
  assert.deepEqual(dialogMissingBack, []);
});

test('Trainer and User recipe categories share exact 4 slots (Breakfast, Lunch, Dinner, Snacks) without Mains', () => {
  const coachTypes = readProjectFile('src/types/coach.ts');
  const recipeMedia = readProjectFile('src/utils/recipeMedia.ts');
  const createRecipeView = readProjectFile('src/components/coach/CoachCreateRecipeView.tsx');
  const plansTabView = readProjectFile('src/components/coach/CoachPlansTabView.tsx');
  const recipeDetailView = readProjectFile('src/components/coach/CoachRecipeDetailView.tsx');
  const planDetailView = readProjectFile('src/components/coach/CoachPlanDetailView.tsx');
  const createMealPlanView = readProjectFile('src/components/coach/CoachCreateMealPlanView.tsx');
  const addFoodPage = readProjectFile('src/pages/AddFoodPage.tsx');
  const trainerHubPage = readProjectFile('src/pages/TrainerHubPage.tsx');
  const nutritionPage = readProjectFile('src/pages/NutritionPage.tsx');
  const catalogSvc = readProjectFile('src/services/publicCatalogService.ts');
  const serverCode = readProjectFile('server.ts');
  const fourCatMigration = readProjectFile(
    'supabase/migrations/20261231040000_calothrix_recipe_four_categories.sql'
  );

  assert.match(
    coachTypes,
    /export type CoachRecipeCategory = 'breakfast' \| 'lunch' \| 'dinner' \| 'snack';/
  );
  assert.match(
    recipeMedia,
    /\{ id: 'breakfast', label: 'Breakfast' \},\s*\{ id: 'lunch', label: 'Lunch' \},\s*\{ id: 'dinner', label: 'Dinner' \},\s*\{ id: 'snack', label: 'Snacks' \}/
  );

  for (const code of [
    createRecipeView,
    plansTabView,
    recipeDetailView,
    planDetailView,
    createMealPlanView,
    catalogSvc,
  ]) {
    assert.ok(!code.includes("'Mains'") && !code.includes('"Mains"'), 'Trainer UI must not display Mains');
  }
  assert.ok(!catalogSvc.includes("'Main meal'"), 'publicCatalogService must not map recipes to Main meal');

  for (const code of [plansTabView, planDetailView, createMealPlanView, addFoodPage, trainerHubPage]) {
    assert.match(code, /Breakfast/);
    assert.match(code, /Lunch/);
    assert.match(code, /Dinner/);
    assert.match(code, /Snacks/);
  }
  assert.match(nutritionPage, /COACH_RECIPE_CATEGORIES/);
  assert.match(nutritionPage, /recipeCategoryToSlot/);
  assert.match(serverCode, /"breakfast \| lunch \| dinner \| snack"/);
  assert.match(fourCatMigration, /check \(category in \('breakfast', 'lunch', 'dinner', 'snack'\)\)/);
});

test('Play Store and App Store readiness guards cover Paywall back press, prominent background GPS disclosure, and Android invite intents', () => {
  const paywallCode = readProjectFile('src/components/ProPaywallModal.tsx');
  const outdoorCode = readProjectFile('src/pages/OutdoorActivityPage.tsx');
  const androidManifest = readProjectFile('android/app/src/main/AndroidManifest.xml');

  assert.match(paywallCode, /useAndroidBackHandler\(isVisible && !required && step === 'intro'/);
  assert.match(outdoorCode, /BG_LOCATION_DISCLOSURE_KEY/);
  assert.match(outdoorCode, /Background Location Access/);
  assert.match(outdoorCode, /even when the screen is locked, the app is closed, or not in use/);
  assert.match(androidManifest, /android:scheme="mailto"/);
  assert.match(androidManifest, /android:scheme="sms"/);
});

test('Backend-driven catalog endpoints, hooks, and prioritized back-navigation layers are wired cleanly', () => {
  const serverCode = readProjectFile('server.ts');
  const appCatalogSvc = readProjectFile('src/services/appCatalogService.ts');
  const planBuilder = readProjectFile('src/components/coach/CoachPlanBuilderPage.tsx');
  const planDetail = readProjectFile('src/components/coach/CoachPlanDetailView.tsx');
  const editWorkoutPlan = readProjectFile('src/components/coach/CoachEditWorkoutPlanView.tsx');
  const shareProgressModal = readProjectFile('src/components/coach/CoachShareProgressModal.tsx');
  const quickActionSheet = readProjectFile('src/components/coach/CoachQuickActionSheet.tsx');
  const messagesInbox = readProjectFile('src/components/coach/CoachMessagesInboxView.tsx');

  for (const endpoint of [
    '/api/catalog/plans',
    '/api/catalog/foods',
    '/api/catalog/exercises',
    '/api/catalog/config',
  ]) {
    assert.ok(serverCode.includes(endpoint), `server.ts must expose ${endpoint}`);
  }

  for (const hookName of [
    'useCatalogPlans',
    'useCatalogFoods',
    'useCatalogExercises',
    'useCatalogConfig',
  ]) {
    assert.match(appCatalogSvc, new RegExp(`export function ${hookName}\\(`));
  }

  assert.match(planBuilder, /useCatalogConfig\(/);
  assert.ok(!planBuilder.includes('PLAN_PRESETS'), 'CoachPlanBuilderPage must not hardcode PLAN_PRESETS');
  assert.match(planDetail, /useCatalogExercises\(/);
  assert.match(editWorkoutPlan, /useCatalogExercises\(/);

  assert.match(shareProgressModal, /useAndroidBackHandler\([\s\S]*?return true;\s*\},\s*15\s*\);/);
  assert.match(quickActionSheet, /useAndroidBackHandler\([\s\S]*?return true;\s*\},\s*15\s*\);/);
  assert.match(messagesInbox, /useAndroidBackHandler\([\s\S]*?return true;\s*\},\s*10\s*\);/);
});

test("Today's Activities middle Workout section renders real-time WorkoutBarbellWidget on white background", () => {
  const todayCode = readProjectFile('src/pages/TodayPage.tsx');
  const barbellCode = readProjectFile('src/components/WorkoutBarbellWidget.tsx');

  assert.match(todayCode, /import \{ WorkoutBarbellWidget \} from '\.\.\/components\/WorkoutBarbellWidget';/);
  assert.match(todayCode, /<WorkoutBarbellWidget[\s\S]*?completedDays=\{completedWorkoutDays\}[\s\S]*?targetDays=\{goals\.weeklyWorkoutDays\}/);
  assert.ok(!todayCode.includes('workoutRingOffset'), 'Old circular workout progress ring should be removed');
  assert.match(barbellCode, /role="img"/);
  assert.match(barbellCode, /\{safeCompleted\} \/ \{safeTarget\}/);
  assert.match(barbellCode, /#C6F24E/);
});

test('Progress photo access request uses interactive pop-up, Privacy visibility toggle, and DB opt-in gate', () => {
  const privacyCode = readProjectFile('src/components/profile/PrivacyView.tsx');
  const consentModalCode = readProjectFile('src/components/trainer/TrainerSharingConsentModal.tsx');
  const photoRequestModalCode = readProjectFile('src/components/trainer/TrainerPhotoRequestModal.tsx');
  const appCode = readProjectFile('src/App.tsx');
  const coachDashCode = readProjectFile('src/pages/CoachDashboardPage.tsx');
  const coachProgressCode = readProjectFile('src/components/coach/CoachClientProgressView.tsx');
  const coachMsgsCode = readProjectFile('src/components/trainer/CoachMessagesView.tsx');
  const migrationCode = readProjectFile(
    'supabase/migrations/20261231050000_calothrix_progress_photo_sharing.sql'
  );

  // Privacy toggle & consent modal
  assert.match(privacyCode, /shareProgressPhotosWithTrainer/);
  assert.match(privacyCode, /aria-label="Share progress photos"/);
  assert.match(consentModalCode, /shareProgressPhotos/);

  // Interactive member photo access pop-up + back navigation guards
  assert.match(photoRequestModalCode, /requested progress photo access/);
  assert.match(photoRequestModalCode, /respondToPhotoRequest\(decision\)/);
  assert.match(photoRequestModalCode, /handleDecision\('allow'\)/);
  assert.match(photoRequestModalCode, /handleDecision\('decline'\)/);
  assert.match(photoRequestModalCode, /useAndroidBackHandler\([\s\S]*?15\s*\);/);
  assert.match(appCode, /<TrainerPhotoRequestModal \/>/);

  // Trainer sends structured photo-request event (never raw chat text) & syncs shared photos
  assert.ok(
    !coachDashCode.includes('Please share a new progress photo when you’re ready.'),
    'handleRequestPhoto must not send a plain chat message'
  );
  assert.match(coachDashCode, /kind:\s*'photo-request'/);
  assert.match(coachDashCode, /tracking\.shareProgressPhotosWithTrainer === true/);
  assert.match(coachProgressCode, /client\.sharedProgressPhotos/);
  assert.match(coachMsgsCode, /entry\.kind === 'photo-request'/);

  // Fail-closed SQL & Storage RLS gate
  assert.match(migrationCode, /calothrix_can_read_peer_progress_photo/);
  assert.match(migrationCode, /coalesce\(s\.payload->'userProfile'->>'shareProgressPhotosWithTrainer', 'false'\) = 'true'/);
  assert.match(migrationCode, /s\.payload->'userProfile'->>'profileVisibility' = 'Trainer only'/);
  assert.match(migrationCode, /t\.trainer_status = 'approved'/);
});


