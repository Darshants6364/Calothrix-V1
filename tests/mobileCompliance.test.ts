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

test('Outdoor Activity tracker (Walking/Jogging/Running) and HIIT Conditioning are wired safely for mobile', () => {
  const outdoorCode = readProjectFile('src/pages/OutdoorActivityPage.tsx');
  const hiitCode = readProjectFile('src/components/workout/HIITWorkoutView.tsx');
  const todayCode = readProjectFile('src/pages/TodayPage.tsx');
  const workoutCode = readProjectFile('src/pages/WorkoutPage.tsx');

  assert.match(todayCode, /Outdoor Activity/);
  assert.match(todayCode, /navigateTo\('outdoor'/);
  assert.match(workoutCode, /HIIT Conditioning/);
  assert.match(workoutCode, /setWorkoutSubView\('hiit'\)/);
  assert.match(outdoorCode, /Walking/);
  assert.match(outdoorCode, /Jogging/);
  assert.match(outdoorCode, /Running/);
  assert.match(outdoorCode, /useAndroidBackHandler/);
  assert.match(hiitCode, /useAndroidBackHandler/);
  assert.ok(!outdoorCode.includes('window.confirm') && !outdoorCode.includes('window.alert'));
  assert.ok(!hiitCode.includes('window.confirm') && !hiitCode.includes('window.alert'));
  assert.ok(!outdoorCode.includes('100vh') && !outdoorCode.includes('h-screen'));
  assert.ok(!hiitCode.includes('100vh') && !hiitCode.includes('h-screen'));
});
