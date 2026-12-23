# Calothrix V1 — Supabase integration

This is the existing mobile-first React/Vite app with its Express server. No native app or deployment is included.

## Run locally

1. Install dependencies with `bun install --frozen-lockfile`.
2. Copy `.env.example` to `.env`. Leave `VITE_SUPABASE_URL` pointed at `https://rjooebcfttvdmxheuvqw.supabase.co` and set `VITE_SUPABASE_PUBLISHABLE_KEY` to the **publishable** key from the `calothrix-app` project's API Keys settings. Never put a secret or service-role key in a `VITE_` variable. `GEMINI_API_KEY` is optional and only used by the existing server-side AI features.
3. Run `bun run dev` and open `http://localhost:3000`.
4. In Supabase **Authentication → URL Configuration**, set **Site URL** to the deployed app origin and add the origins you use (e.g. `http://localhost:3000` for local testing) to **Redirect URLs**. Confirmation and OAuth callbacks return to the app origin. Email confirmation is enabled. Check production email delivery before inviting users. Google and Apple are disabled in Supabase until their providers are configured.

To build and serve the web app: `bun run build`, then `bun run start`.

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
