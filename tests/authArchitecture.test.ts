import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  clearOAuthRedirectPending,
  deriveDisplayNameFromEmail,
  evaluateSubscriptionEntitlement,
  extractOAuthCallbackError,
  formatSupabaseApiError,
  getDefaultSubscriptionSummary,
  hasDualPortalAccess,
  hasOAuthCallbackParams,
  isPlaceholderDisplayName,
  markBootSplashShown,
  markOAuthRedirectPending,
  normalizeRoles,
  normalizeTrainerStatus,
  readOAuthRedirectPending,
  resolvePortalAccess,
  shouldAllowClientStateAutoSave,
  shouldAllowCoachWorkspaceSync,
  wasBootSplashShown,
} from '../src/utils/authArchitecture.ts';

const ROOT = process.cwd();

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('1. New Member signup opens onboarding then requires subscription before tracker access', () => {
  const inactiveSub = getDefaultSubscriptionSummary();
  const signupDecision = resolvePortalAccess({
    requestedPortal: 'client',
    intent: 'signup',
    roles: [],
    trainerStatus: 'none',
    subscription: inactiveSub,
  });
  assert.equal(signupDecision.action, 'start-member-onboarding');
  assert.equal(signupDecision.portal, 'client');

  const postSignupNoSub = resolvePortalAccess({
    requestedPortal: 'client',
    intent: 'login',
    roles: ['client'],
    trainerStatus: 'none',
    subscription: inactiveSub,
  });
  assert.equal(postSignupNoSub.action, 'require-member-subscription');
});

test('2. New Trainer signup starts trainer onboarding and enters Coach Dashboard once approved (free)', () => {
  const inactiveSub = getDefaultSubscriptionSummary();
  const signupDecision = resolvePortalAccess({
    requestedPortal: 'coach',
    intent: 'signup',
    roles: [],
    trainerStatus: 'none',
    subscription: inactiveSub,
  });
  assert.equal(signupDecision.action, 'start-trainer-onboarding');

  const approvedDecision = resolvePortalAccess({
    requestedPortal: 'coach',
    intent: 'login',
    roles: ['coach'],
    trainerStatus: 'approved',
    subscription: inactiveSub,
  });
  assert.equal(approvedDecision.action, 'allow-coach');
  assert.equal(approvedDecision.hasCoachRole, true);
  assert.equal(approvedDecision.hasClientRole, false);
});

test('3. Existing Member applying as Trainer retains client role and subscription while gaining coach role', () => {
  const activeMemberSub = evaluateSubscriptionEntitlement({
    status: 'active',
    plan_id: 'annual',
    plan_label: 'Calothrix Pro · Annual',
    provider: 'stripe',
  });

  // Member opens Trainer Login before applying -> seamlessly enters Trainer onboarding (no blocking mismatch banner)
  const loginUpgrade = resolvePortalAccess({
    requestedPortal: 'coach',
    intent: 'login',
    roles: ['client'],
    trainerStatus: 'none',
    subscription: activeMemberSub,
  });
  assert.equal(loginUpgrade.action, 'start-trainer-onboarding');

  // Member opens Trainer signup/upgrade flow
  const upgradeStart = resolvePortalAccess({
    requestedPortal: 'coach',
    intent: 'signup',
    roles: ['client'],
    trainerStatus: 'none',
    subscription: activeMemberSub,
  });
  assert.equal(upgradeStart.action, 'start-trainer-onboarding');

  // After approval, same user holds both roles without losing Member access
  const coachPortalAfterUpgrade = resolvePortalAccess({
    requestedPortal: 'coach',
    intent: 'login',
    roles: ['client', 'coach'],
    trainerStatus: 'approved',
    subscription: activeMemberSub,
  });
  const memberPortalAfterUpgrade = resolvePortalAccess({
    requestedPortal: 'client',
    intent: 'login',
    roles: ['client', 'coach'],
    trainerStatus: 'approved',
    subscription: activeMemberSub,
  });
  assert.equal(coachPortalAfterUpgrade.action, 'allow-coach');
  assert.equal(memberPortalAfterUpgrade.action, 'allow-member-tracker');
});

test('4. Existing Trainer opening Member Login activates client role and requires subscription', () => {
  const inactiveSub = getDefaultSubscriptionSummary();
  const trainerLoginOnMemberPortal = resolvePortalAccess({
    requestedPortal: 'client',
    intent: 'login',
    roles: ['coach'],
    trainerStatus: 'approved',
    subscription: inactiveSub,
  });
  assert.equal(trainerLoginOnMemberPortal.action, 'activate-member-for-coach');

  const afterClientActivationNoSub = resolvePortalAccess({
    requestedPortal: 'client',
    intent: 'login',
    roles: ['coach', 'client'],
    trainerStatus: 'approved',
    subscription: inactiveSub,
  });
  assert.equal(afterClientActivationNoSub.action, 'require-member-subscription');

  // Trainer portal remains free and accessible
  const trainerPortalDecision = resolvePortalAccess({
    requestedPortal: 'coach',
    intent: 'login',
    roles: ['coach', 'client'],
    trainerStatus: 'approved',
    subscription: inactiveSub,
  });
  assert.equal(trainerPortalDecision.action, 'allow-coach');
});

test('5 & 6. Dual-role user is never auto-redirected across portals', () => {
  const trialingSub = evaluateSubscriptionEntitlement(
    {
      status: 'trialing',
      plan_id: 'monthly',
      plan_label: 'Calothrix Pro · Monthly',
      provider: 'trial',
      trial_ends_at: new Date(Date.now() + 86_400_000).toISOString(),
    },
    Date.now()
  );

  const memberPortal = resolvePortalAccess({
    requestedPortal: 'client',
    intent: 'login',
    roles: ['client', 'coach'],
    trainerStatus: 'approved',
    subscription: trialingSub,
  });
  const coachPortal = resolvePortalAccess({
    requestedPortal: 'coach',
    intent: 'login',
    roles: ['client', 'coach'],
    trainerStatus: 'approved',
    subscription: trialingSub,
  });

  assert.equal(memberPortal.action, 'allow-member-tracker');
  assert.equal(memberPortal.portal, 'client');
  assert.equal(coachPortal.action, 'allow-coach');
  assert.equal(coachPortal.portal, 'coach');
});

test('7 & 10. Subscription entitlement checks block expired trials/periods and inactive billing states', () => {
  const now = Date.UTC(2026, 11, 24, 12, 0, 0);

  const activeTrial = evaluateSubscriptionEntitlement(
    {
      status: 'trialing',
      plan_id: 'annual',
      plan_label: 'Calothrix Pro · Annual',
      provider: 'trial',
      trial_ends_at: new Date(now + 60_000).toISOString(),
    },
    now
  );
  assert.equal(activeTrial.status, 'trialing');
  assert.equal(activeTrial.isActive, true);

  const expiredTrial = evaluateSubscriptionEntitlement(
    {
      status: 'trialing',
      plan_id: 'annual',
      plan_label: 'Calothrix Pro · Annual',
      provider: 'trial',
      trial_ends_at: new Date(now - 60_000).toISOString(),
    },
    now
  );
  assert.equal(expiredTrial.status, 'inactive');
  assert.equal(expiredTrial.isActive, false);

  const expiredPeriod = evaluateSubscriptionEntitlement(
    {
      status: 'active',
      plan_id: 'monthly',
      plan_label: 'Calothrix Pro · Monthly',
      provider: 'stripe',
      current_period_end: new Date(now - 1).toISOString(),
    },
    now
  );
  assert.equal(expiredPeriod.status, 'inactive');
  assert.equal(expiredPeriod.isActive, false);

  const canceled = evaluateSubscriptionEntitlement(
    {
      status: 'canceled',
      plan_id: 'monthly',
      plan_label: 'Calothrix Pro · Monthly',
      provider: 'stripe',
    },
    now
  );
  assert.equal(canceled.status, 'canceled');
  assert.equal(canceled.isActive, false);
});

test('8 & 9. Pending, rejected, or missing coach roles cannot open CoachDashboard or sync workspace', () => {
  const activeSub = evaluateSubscriptionEntitlement({ status: 'active', plan_id: 'annual' });

  for (const trainerStatus of ['none', 'pending', 'rejected'] as const) {
    const decision = resolvePortalAccess({
      requestedPortal: 'coach',
      intent: 'login',
      roles: trainerStatus === 'none' ? ['client'] : ['client', 'coach'],
      trainerStatus,
      subscription: activeSub,
    });
    assert.notEqual(decision.action, 'allow-coach');
    assert.equal(
      shouldAllowCoachWorkspaceSync({
        userId: 'user-1',
        activePortal: 'coach',
        accountRoles: ['client', 'coach'],
        trainerStatus,
      }),
      false
    );
  }
});

test('11. Portal intent storage preserves OAuth portal selection and rejects stale intents', async () => {
  const memSession = new Map<string, string>();
  const memLocal = new Map<string, string>();
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => memSession.get(k) ?? null,
      setItem: (k: string, v: string) => memSession.set(k, v),
      removeItem: (k: string) => memSession.delete(k),
    },
  });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => memLocal.get(k) ?? null,
      setItem: (k: string, v: string) => memLocal.set(k, v),
      removeItem: (k: string) => memLocal.delete(k),
    },
  });

  const acctSvc = await import('../src/utils/authArchitecture.ts');
  acctSvc.savePortalIntent('coach', 'login');
  assert.deepEqual(
    (() => {
      const intent = acctSvc.readPortalIntent();
      return intent ? { portal: intent.portal, flow: intent.flow } : null;
    })(),
    { portal: 'coach', flow: 'login' }
  );

  // Stale timestamp (>10 min old) must be ignored
  memSession.set(
    'calothrix_portal_intent_v1',
    JSON.stringify({ portal: 'coach', flow: 'login', createdAt: Date.now() - 11 * 60 * 1000 })
  );
  memLocal.clear();
  assert.equal(acctSvc.readPortalIntent(), null);

  acctSvc.saveLastPortalPreference('u-123', 'coach');
  assert.equal(acctSvc.readLastPortalPreference('u-123'), 'coach');
  acctSvc.clearPortalIntent();
});

test('12. Client state autosave and Coach workspace sync are strictly isolated by activePortal & role', () => {
  assert.equal(
    shouldAllowClientStateAutoSave({
      userId: 'user-1',
      activePortal: 'coach',
      accountRoles: ['client', 'coach'],
      authCompleted: true,
    }),
    false
  );

  assert.equal(
    shouldAllowClientStateAutoSave({
      userId: 'user-1',
      activePortal: 'client',
      accountRoles: ['coach'],
      authCompleted: true,
    }),
    false
  );

  assert.equal(
    shouldAllowClientStateAutoSave({
      userId: 'user-1',
      activePortal: 'client',
      accountRoles: ['client', 'coach'],
      authCompleted: true,
    }),
    true
  );

  assert.equal(
    shouldAllowCoachWorkspaceSync({
      userId: 'user-1',
      activePortal: 'client',
      accountRoles: ['client', 'coach'],
      trainerStatus: 'approved',
    }),
    false
  );

  assert.equal(
    shouldAllowCoachWorkspaceSync({
      userId: 'user-1',
      activePortal: 'coach',
      accountRoles: ['client', 'coach'],
      trainerStatus: 'approved',
    }),
    true
  );
});

test('13 & 14. Migration SQL and server routes enforce server-side RBAC, subscription security, and backward compatibility', () => {
  const migrationSql = readProjectFile('supabase/migrations/20261224000000_calothrix_multi_role.sql');
  const serverCode = readProjectFile('server.ts');

  // RBAC tables and RLS lockdown
  assert.match(migrationSql, /create table if not exists public\.calothrix_user_roles/i);
  assert.match(migrationSql, /create table if not exists public\.calothrix_subscriptions/i);
  assert.match(migrationSql, /revoke all on public\.calothrix_user_roles from public, anon, authenticated;/i);
  assert.match(migrationSql, /grant select on public\.calothrix_user_roles to authenticated;/i);
  assert.match(migrationSql, /revoke all on public\.calothrix_subscriptions from public, anon, authenticated;/i);
  assert.match(migrationSql, /grant select on public\.calothrix_subscriptions to authenticated;/i);
  assert.match(migrationSql, /revoke all on public\.calothrix_accounts from anon, authenticated;/i);
  assert.match(migrationSql, /grant update\(display_name\) on public\.calothrix_accounts to authenticated;/i);

  // Backward compatibility & multi-role RPC checks
  assert.match(migrationSql, /select user_id, role\s+from public\.calothrix_accounts/i);
  assert.match(migrationSql, /on conflict \(user_id, role\) do nothing/i);
  assert.match(migrationSql, /where r\.user_id = auth\.uid\(\)\s+and r\.role = 'client'/i);
  assert.match(migrationSql, /a\.trainer_status = 'approved'/i);

  // Trusted backend endpoints & guards
  for (const routePath of [
    '/api/account/context',
    '/api/account/activate-member',
    '/api/account/trainer-apply',
    '/api/account/subscription/start-trial',
    '/api/account/admin/trainer-decision',
  ]) {
    assert.ok(serverCode.includes(routePath), `Missing backend route: ${routePath}`);
  }
  assert.match(serverCode, /requireBackendAccess\(req,\s*res,\s*'coach'\)/);
  assert.match(serverCode, /requireBackendAccess\(req,\s*res,\s*'food'\)/);
  assert.match(serverCode, /requireBackendAccess\(req,\s*res,\s*'transcribe'\)/);
});

test('15. UI entry points wire verified account state, Member paywall gate, and portal-tagged login flows', () => {
  const appCode = readProjectFile('src/App.tsx');
  const paywallCode = readProjectFile('src/components/ProPaywallModal.tsx');
  const contextCode = readProjectFile('src/context/CalothrixContext.tsx');
  const welcomeCode = readProjectFile('src/pages/WelcomeAuthFlow.tsx');
  const trainerFlowCode = readProjectFile('src/components/TrainerOnboardingFlow.tsx');
  const coachPageCode = readProjectFile('src/pages/CoachDashboardPage.tsx');

  assert.match(appCode, /if\s*\(!isAuthenticated\s*\|\|\s*portalMismatch\)/);
  assert.match(appCode, /if\s*\(isCoachActive\)/);
  assert.match(appCode, /if\s*\(!isMemberSubscribed\)/);
  assert.match(appCode, /<ProPaywallModal required \/>/);

  assert.match(paywallCode, /activateMemberTrial\(selectedPlan\)/);
  assert.ok(!paywallCode.includes('updateUserProfile'), 'ProPaywallModal must not write plan via updateUserProfile');

  assert.match(contextCode, /const\s*\{\s*plan:\s*_ignoredPlan,\s*\.\.\.safePatch\s*\}\s*=\s*patch/);
  assert.match(contextCode, /shouldAllowClientStateAutoSave/);
  assert.match(welcomeCode, /portal:\s*'client'/);
  assert.match(trainerFlowCode, /portalMismatch\?\.requestedPortal\s*===\s*'coach'/);
  assert.match(trainerFlowCode, /startUpgradeToTrainer/);
  assert.match(coachPageCode, /shouldAllowCoachWorkspaceSync/);

  assert.deepEqual(normalizeRoles(['coach', 'client', 'coach', 'admin']), ['coach', 'client']);
  assert.equal(normalizeTrainerStatus('approved'), 'approved');
  assert.equal(normalizeTrainerStatus('bogus'), 'none');
  assert.equal(deriveDisplayNameFromEmail('alex.morgan+pro@example.com'), 'Alex Morgan Pro');
});

test('16. Supabase PostgrestError plain objects surface real database errors instead of opaque fallback text', () => {
  assert.equal(
    formatSupabaseApiError(new Error('Explicit error message'), 'Fallback'),
    'Explicit error message'
  );

  assert.match(
    formatSupabaseApiError(
      {
        code: 'PGRST204',
        message: "Could not find the 'trainer_approved_at' column of 'calothrix_accounts' in the schema cache",
        details: null,
        hint: null,
      },
      'Could not complete trainer verification.'
    ),
    /Database schema update required.*20261224000000_calothrix_multi_role\.sql/
  );

  assert.equal(
    formatSupabaseApiError(
      {
        code: '23514',
        message: 'new row violates check constraint',
        hint: 'Check invite_code length',
      },
      'Could not complete trainer verification.'
    ),
    '[23514] new row violates check constraint — Check invite_code length'
  );

  assert.equal(formatSupabaseApiError({}, 'Could not complete trainer verification.'), 'Could not complete trainer verification.');
});

test('17. OAuth callback detection suppresses launch splash replay and parses canceled sign-ins cleanly', () => {
  assert.equal(hasOAuthCallbackParams('?code=abc-123&state=xyz', ''), true);
  assert.equal(hasOAuthCallbackParams('', '#access_token=jwt&expires_in=3600'), true);
  assert.equal(hasOAuthCallbackParams('', ''), false);

  assert.equal(
    extractOAuthCallbackError('?error=access_denied&error_description=User+denied+access', ''),
    'Sign-in was canceled. You can try again anytime.'
  );
  assert.equal(extractOAuthCallbackError('', ''), null);

  const memSession = new Map<string, string>();
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => memSession.get(k) ?? null,
      setItem: (k: string, v: string) => memSession.set(k, v),
      removeItem: (k: string) => memSession.delete(k),
    },
  });

  assert.equal(wasBootSplashShown(), false);
  markBootSplashShown();
  assert.equal(wasBootSplashShown(), true);

  markOAuthRedirectPending('Google');
  assert.equal(readOAuthRedirectPending()?.provider, 'Google');
  clearOAuthRedirectPending();
  assert.equal(readOAuthRedirectPending(), null);
});

test('18. Native APK and iOS OAuth use custom app deep link instead of stranded web browser redirect', () => {
  const apiUrlCode = readProjectFile('src/utils/apiUrl.ts');
  const manifestXml = readProjectFile('android/app/src/main/AndroidManifest.xml');
  const infoPlist = readProjectFile('ios/App/App/Info.plist');
  const contextCode = readProjectFile('src/context/CalothrixContext.tsx');

  assert.match(apiUrlCode, /NATIVE_OAUTH_REDIRECT_URL\s*=\s*'com\.calothrix\.app:\/\/auth\/callback'/);
  assert.match(apiUrlCode, /export function oauthRedirectUrl\(/);

  assert.match(manifestXml, /android:scheme="com\.calothrix\.app"\s+android:host="auth"/);
  assert.match(infoPlist, /<key>CFBundleURLSchemes<\/key>[\s\S]*?<string>com\.calothrix\.app<\/string>/);

  assert.match(contextCode, /skipBrowserRedirect:\s*isNative/);
  assert.match(contextCode, /Browser\.open\(/);
  assert.match(contextCode, /CapacitorApp\.addListener\('appUrlOpen'/);
  assert.match(contextCode, /exchangeCodeForSession\(code\)/);
});

test('19. Cross-portal switchers appear ONLY when user holds both Member and approved Trainer roles', () => {
  assert.equal(hasDualPortalAccess({ accountRoles: ['client'], trainerStatus: 'none' }), false);
  assert.equal(hasDualPortalAccess({ accountRoles: ['client'], trainerStatus: 'pending' }), false);
  assert.equal(hasDualPortalAccess({ accountRoles: ['coach'], trainerStatus: 'approved' }), false);
  assert.equal(hasDualPortalAccess({ accountRoles: ['client', 'coach'], trainerStatus: 'pending' }), false);
  assert.equal(hasDualPortalAccess({ accountRoles: ['client', 'coach'], trainerStatus: 'rejected' }), false);
  assert.equal(hasDualPortalAccess({ accountRoles: ['client', 'coach'], trainerStatus: 'approved' }), true);

  const profilePageCode = readProjectFile('src/pages/ProfilePage.tsx');
  const coachPageCode = readProjectFile('src/pages/CoachDashboardPage.tsx');
  const paywallCode = readProjectFile('src/components/ProPaywallModal.tsx');

  assert.match(profilePageCode, /hasDualPortalAccess/);
  assert.ok(
    !profilePageCode.includes('Apply as a Trainer') && !profilePageCode.includes('Trainer application'),
    'Member ProfilePage must not upsell Trainer registration to single-role Members'
  );
  assert.match(coachPageCode, /hasDualPortalAccess/);
  assert.match(coachPageCode, /flushCoachWorkspace/);
  assert.match(paywallCode, /hasDualPortalAccess/);

  const coachProfileSubViewsCode = readProjectFile('src/components/coach/CoachProfileSubViews.tsx');
  const contextCode = readProjectFile('src/context/CalothrixContext.tsx');
  assert.ok(
    !coachProfileSubViewsCode.includes('onUpdateUserProfile'),
    'Coach personal details must never write into Member userProfile'
  );
  assert.match(contextCode, /shouldAllowCoachWorkspaceSync/);
});

test('20. Placeholder names like New Member never overwrite calothrix_accounts display_name and self-heal on load', () => {
  assert.equal(isPlaceholderDisplayName('New Member'), true);
  assert.equal(isPlaceholderDisplayName('New Coach'), true);
  assert.equal(isPlaceholderDisplayName('Member'), true);
  assert.equal(isPlaceholderDisplayName('Coach'), true);
  assert.equal(isPlaceholderDisplayName('  '), true);
  assert.equal(isPlaceholderDisplayName('Vishal Gowda'), false);

  const contextCode = readProjectFile('src/context/CalothrixContext.tsx');
  const serverCode = readProjectFile('server.ts');

  assert.ok(
    !contextCode.includes("name: 'New Member'"),
    'buildFreshClientState must never initialize userProfile.name to New Member'
  );
  assert.match(contextCode, /isPlaceholderDisplayName/);
  assert.match(serverCode, /isPlaceholderDisplayName/);
});

test('21. OAuth redirect state survives sessionStorage loss, trainer onboarding keeps coach intent, and server blocks rejected self-approval', () => {
  const memSession = new Map<string, string>();
  const memLocal = new Map<string, string>();
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => memSession.get(k) ?? null,
      setItem: (k: string, v: string) => memSession.set(k, v),
      removeItem: (k: string) => memSession.delete(k),
    },
  });
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => memLocal.get(k) ?? null,
      setItem: (k: string, v: string) => memLocal.set(k, v),
      removeItem: (k: string) => memLocal.delete(k),
    },
  });

  markOAuthRedirectPending('Google', 'trainer-login');
  memSession.clear();
  const recovered = readOAuthRedirectPending();
  assert.equal(recovered?.provider, 'Google');
  assert.equal(recovered?.returnStep, 'trainer-login');
  clearOAuthRedirectPending();
  assert.equal(readOAuthRedirectPending(), null);

  const contextCode = readProjectFile('src/context/CalothrixContext.tsx');
  const serverCode = readProjectFile('server.ts');

  assert.match(contextCode, /savePortalIntent\('coach', 'signup'\)/);
  assert.match(contextCode, /passwordRecoveryActiveRef/);
  assert.match(serverCode, /existingAcc\?\.trainer_status === 'rejected'/);
  assert.match(serverCode, /rawCertificatePath\.startsWith\(`\$\{user\.id\}\/`\)/);
});
