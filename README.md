# Calothrix V1 — Supabase integration

Calothrix is a mobile-first React/Vite app with an Express server. The Capacitor projects wrap the same web build for Android and iOS.

## Run locally

1. Install dependencies with `bun install --frozen-lockfile`.
2. Copy `.env.example` to `.env`. Set `VITE_SUPABASE_URL` to `https://rjooebcfttvdmxheuvqw.supabase.co` and set `VITE_SUPABASE_PUBLISHABLE_KEY` to the **publishable** key from the `calothrix-app` project's API Keys settings. Never put a secret or service-role key in a `VITE_` variable. `GROQ_API_KEY` is used by the existing server-side AI features; keep it on the Express server.
3. Run `bun run dev` and open `http://localhost:3000`.
4. In Supabase **Authentication → URL Configuration**, set **Site URL** to the deployed app origin and add the origins you use (e.g. `http://localhost:3000` for local testing) to **Redirect URLs**. Confirmation and OAuth callbacks return to the app origin. Email confirmation is enabled. Check production email delivery before inviting users. Google and Apple are disabled in Supabase until their providers are configured.

To build and serve the web app: `bun run build`, then `bun run start`.

## Run on Android or iOS

1. Use Node.js 22.12+ and run `bun install --frozen-lockfile`. Follow the `.env` setup above for the Supabase URL and publishable key.
2. For native AI calls, set `VITE_API_BASE_URL=https://calothrix-v1.onrender.com` in `.env` (or use your own hosted Express origin, without `/api`). Deploy this version of `server.ts` to that host so it accepts requests from the Capacitor WebViews. The URL is embedded by Vite at build time; the web app always uses same-origin `/api/...` calls.
3. **Android:** Install Android Studio Otter (2025.2.1) or newer, Android SDK 36, and use JDK 21 for Gradle. Run `npm run cap:android` to build, sync, and open the checked-in `android/` project. Let Gradle sync, select an emulator or connected phone, and click **Run**.
4. **iOS:** On a Mac with Xcode 26 or newer and its command-line tools, run `npm run cap:ios` to build, sync, and open the checked-in iOS project. Let Xcode resolve Swift packages, choose the **App** scheme and a simulator or iPhone, then click **Run**. Select a development team under **Signing & Capabilities** to run on a physical iPhone.

Run `npm run cap:sync` to rebuild and sync both projects without opening an IDE. Test camera and microphone capture on physical devices. The existing Supabase web auth redirect flow is unchanged; native Google/Apple sign-in and email confirmation redirects need separate deep-link configuration and device testing.

### Camera and microphone permissions

These entries are already in the checked-in native projects. The app uses the existing WebView camera and audio capture flows; no new JS media plugin is required.

In `android/app/src/main/AndroidManifest.xml`, under `<manifest>` (outside `<application>`):

```xml
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
```

In `ios/App/App/Info.plist`, inside the top-level `<dict>`:

```xml
<key>NSCameraUsageDescription</key>
<string>Calothrix uses your camera to scan meals, nutrition labels, and barcodes.</string>
<key>NSMicrophoneUsageDescription</key>
<string>Calothrix uses your microphone to transcribe voice notes for meals and recipes.</string>
```

## Data and permissions

- The migrations in `supabase/migrations/` have already been applied to **Calothrix Private LTD → calothrix-app**. Apply them in order only when setting up a new empty project.
- Supabase Auth handles email/password accounts. Profiles, nutrition and water logs, weight and workouts, and coach workspace data are stored in account-scoped records protected by row-level security. Existing demo data is not imported. Client/workspace records sync as snapshots; simultaneous edits to the same record across devices are last-write-wins.
- Clients link to one coach at a time using an invite code. Invite URLs and QR codes use the running app's origin; configure the public origin before sharing links. Invite URLs prefill the code in signup and on the existing trainer-link screen. Coach/client messages and assigned plans refresh by polling. Disconnecting a trainer also removes the associated messages and plan assignments.
- Coach access to tracking is opt-in: set **Profile → Privacy → Profile Visibility** to **Trainer only** and enable the relevant nutrition or workout sharing controls. Progress photos are not shared through the coach roster.
- Supported images and PDF certificates are stored in a private bucket (10 MiB maximum per file). Onboarding drafts, including any attachments, are kept in the originating browser until confirmation and sign-in. Use the same browser profile and origin to retain them; drafts expire after seven days. The browser draft never includes a password.

## Verified

- Type check, production build, and `git diff --check`.
- Live database permissions: coach linking, tracking consent, owner-only state, message sender enforcement, assignment permissions, and unrelated-account isolation. The test fixtures were rolled back.
- Mobile Chromium: app serves an invite URL; the existing login screen sends the request to the correct project and shows the rejection for invalid credentials. Browser draft retention was tested with a synthetic PDF attachment.

Successful email delivery and confirmation, and the complete two-account flow through the UI, have not been verified end to end.
