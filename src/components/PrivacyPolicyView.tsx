import { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useAndroidBackHandler } from '../context/CalothrixContext';

interface PrivacyPolicyViewProps {
  onBack: () => void;
  backLabel?: string;
}

const POLICY_SECTIONS: Array<{
  title: string;
  body?: string[];
  bullets?: string[];
}> = [
  {
    title: '1. Overview',
    body: [
      'This Privacy Policy explains how Calothrix collects, uses, stores, and protects your information when you use the Calothrix mobile and web applications.',
      'By creating an account or using Calothrix, you agree to the practices described in this policy.',
    ],
  },
  {
    title: '2. Information We Collect',
    body: ['Depending on the features you use, Calothrix may collect:'],
    bullets: [
      'Account information such as your name, email address, sign-in provider details (Google, Apple, or email/password), and profile photo.',
      'Health, fitness, and nutrition data that you log, including meals, recipes, calories, macros, water intake, body weight entries, body measurements, workout plans, and completed sessions.',
      'Precise location and GPS activity data only when you use outdoor tracking (walking, jogging, running, or cycling), including route coordinates, distance, duration, pace, speed, elevation gain, and estimated calories. On mobile devices, background location may continue recording an active session while your screen is locked or you switch apps until you pause or finish.',
      'Optional media you upload or capture, such as meal photos for scanning, nutrition label or barcode images, voice notes for meal transcription, progress photos, and trainer verification certificates.',
      'Messages you send through pre-connection coaching inquiries or connected trainer chats, as well as any coach profile details and recipes an approved coach chooses to publish publicly.',
      'Basic technical information needed to keep the app working reliably, such as session state, theme/unit preferences, and device platform information.',
    ],
  },
  {
    title: '3. How We Use Your Information',
    bullets: [
      'Personalize your daily calorie, macro, hydration, weight, and workout targets.',
      'Record and map your outdoor walking, jogging, running, and cycling routes and compute performance summaries.',
      'Sync your diary, recipes, workouts, and progress history across your signed-in devices.',
      'Power optional features such as AI meal/label scanning, barcode lookup, voice transcription, and workout planning.',
      'Display coach profiles and recipes that approved coaches explicitly publish to the public catalog.',
      'Enable pre-connection coaching inquiries, messaging, recipe sharing, and plan assignments when you choose to contact or connect with a trainer.',
      'Protect accounts, verify access permissions, diagnose errors, and improve app stability.',
    ],
  },
  {
    title: '4. Trainer & Coach Sharing',
    body: [
      'Connecting with a trainer is completely optional. You may send a pre-connection coaching inquiry from a public coach profile or connect directly using a trainer invite code.',
      'Pre-connection coaching inquiries share only the messages you send and your display name—your food logs, weight, and workouts remain private until you connect with a trainer.',
      'You control what your connected trainer can see in Profile → Privacy. You can set your profile visibility to Trainer only or Private, enable or disable nutrition sharing and workout activity sharing individually, or disconnect your trainer at any time.',
      'Progress photos are kept private and are not shared automatically through the trainer roster.',
    ],
  },
  {
    title: '5. AI Features & Third-Party Processing',
    body: [
      'When you use meal photo scanning, nutrition label scanning, voice transcription, or AI workout assistance, the image, audio clip, or text prompt you submit is transmitted securely to our backend service for processing so we can return nutrition estimates or suggestions.',
      'Barcode lookups may query public product nutrition databases such as Open Food Facts using only the barcode digits.',
      'We do not sell your personal information or share your fitness logs with advertisers.',
    ],
  },
  {
    title: '6. Data Storage & Security',
    body: [
      'Your account data is stored using encrypted connections and access-controlled cloud storage designed so only you—and your linked trainer where you explicitly allow sharing—can access your records.',
      'Personal logs and uploaded private media are stored in private access-controlled storage buckets. Images attached to coach profiles or recipes that an approved coach explicitly publishes publicly are stored in a public catalog bucket so other members can view them.',
    ],
  },
  {
    title: '7. Data Retention & Account Deletion',
    body: [
      'We keep your data while your account remains active so you can view your history and trends over time.',
      'You may update or remove logged entries (including saved outdoor activities) at any time inside the app, and you can disconnect from a trainer at any time (which also removes associated plan links and messages).',
      'You can permanently delete your account and all associated logs, uploaded media, and trainer connections directly inside Profile → Privacy → Manage account → Request account deletion.',
    ],
  },
  {
    title: '8. Your Choices & Privacy Rights',
    bullets: [
      'Review and edit your profile details, goals, and logged data inside Calothrix, or download a JSON copy from Profile → Privacy → Download my data.',
      'Manage visibility and trainer data-sharing toggles in Profile → Privacy.',
      'Revoke camera, microphone, or location permissions anytime through your device or browser settings.',
      'Request access to, correction of, or deletion of your personal data as permitted by applicable law.',
    ],
  },
  {
    title: "9. Children's Privacy",
    body: [
      'Calothrix is not directed to children under 13 (or the minimum age required by local law), and we do not knowingly collect personal information from children without appropriate consent.',
    ],
  },
  {
    title: '10. Changes to This Policy',
    body: [
      'We may update this Privacy Policy from time to time to reflect app improvements or legal requirements. When we make material updates, we will revise the effective date above and notify you inside the app where appropriate.',
    ],
  },
  {
    title: '11. Contact Us',
    body: [
      'If you have questions or requests regarding this Privacy Policy or your personal data, please reach out through Profile → Help & Support inside Calothrix.',
    ],
  },
];

export function PrivacyPolicyView({
  onBack,
  backLabel = 'Back to Sign Up',
}: PrivacyPolicyViewProps) {
  useAndroidBackHandler(
    true,
    () => {
      onBack();
      return true;
    },
    0
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack]);

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface text-on-surface flex flex-col">
      <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md border-b border-outline-variant">
        <div className="w-full max-w-md lg:max-w-2xl mx-auto px-4 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 grid grid-cols-3 items-center">
          <div className="justify-self-start">
            <button
              type="button"
              onClick={onBack}
              aria-label={backLabel}
              className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_2px_10px_rgba(20,22,25,0.06)] hover:bg-surface-container-low active:scale-95 transition-all"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
          <h1 className="justify-self-center font-title text-base font-semibold text-on-surface whitespace-nowrap">
            Privacy Policy
          </h1>
          <div aria-hidden="true" />
        </div>
      </header>

      <main className="flex-1 w-full max-w-md lg:max-w-2xl mx-auto px-5 py-6 pb-[max(2rem,env(safe-area-inset-bottom))] flex flex-col gap-5">
        <div className="pb-4 border-b border-outline-variant/70 flex flex-col gap-1">
          <h2 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-on-surface">
            Calothrix Privacy Policy
          </h2>
          <p className="font-label text-xs font-medium text-on-surface-variant">
            Effective date: December 2026
          </p>
        </div>

        <div className="flex flex-col gap-5">
          {POLICY_SECTIONS.map((section) => (
            <section key={section.title} className="flex flex-col gap-2">
              <h3 className="font-title text-[15px] font-semibold text-on-surface">
                {section.title}
              </h3>
              {section.body?.map((paragraph) => (
                <p
                  key={paragraph}
                  className="font-body text-[13px] leading-5 text-on-surface-variant"
                >
                  {paragraph}
                </p>
              ))}
              {section.bullets && (
                <ul className="list-disc pl-5 flex flex-col gap-1.5">
                  {section.bullets.map((item) => (
                    <li
                      key={item}
                      className="font-body text-[13px] leading-5 text-on-surface-variant"
                    >
                      {item}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
