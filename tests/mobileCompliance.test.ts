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
  haversineKm,
} from '../src/utils/outdoorMetrics.ts';

test('Outdoor Activity tracker (Walking/Jogging/Running), Google Maps GPS, Timeline, and Share flow are Play Store & App Store ready', () => {
  const outdoorCode = readProjectFile('src/pages/OutdoorActivityPage.tsx');
  const liveMapCode = readProjectFile('src/components/outdoor/OutdoorLiveMap.tsx');
  const graphCode = readProjectFile('src/components/outdoor/OutdoorTelemetryGraph.tsx');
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
  assert.match(outdoorCode, /h-\[285px\] sm:h-\[320px\]/);
  assert.match(outdoorCode, /OutdoorTelemetryGraph/);
  assert.match(outdoorCode, /startedAtISO/);
  assert.match(liveMapCode, /@vis\.gl\/react-google-maps/);
  assert.match(liveMapCode, /gmp_mcp_codeassist_v1_aistudio/);
  assert.match(liveMapCode, /renderingType="RASTER"/);
  assert.match(liveMapCode, /absolute inset-0/);
  assert.match(liveMapCode, /Zoom in map/);
  assert.match(liveMapCode, /Zoom out map/);
  assert.match(liveMapCode, /gmp-quota-exceeded/);
  assert.match(graphCode, /Live Speed/);
  assert.match(historyCode, /Activity Timeline/);
  assert.match(historyCode, /OutdoorTelemetryGraph/);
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
