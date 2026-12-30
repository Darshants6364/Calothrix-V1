import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronRight, X } from 'lucide-react';
import { useAndroidBackHandler, useCalothrix } from '../../context/CalothrixContext';
import { copyTextToClipboard } from '../../utils/clipboard';
import { PrivacyPolicyView } from '../PrivacyPolicyView';

interface HelpSupportViewProps {
  onBack: () => void;
}

const SUPPORT_EMAIL = 'support@calothrix.app';

const FAQ_TOPICS = [
  {
    id: 'calories',
    question: 'How calorie targets are calculated',
    answer:
      'Your daily target uses your age, height, weight, activity level, and selected goal pace to estimate maintenance calories and apply a steady deficit or surplus.',
  },
  {
    id: 'trainer',
    question: 'Connecting with a trainer',
    answer:
      'Enter your coach invite code from the Trainer section in Profile. You can control what they see anytime in Privacy.',
  },
  {
    id: 'export',
    question: 'Exporting your data',
    answer:
      'You can download your profile, targets, meals, hydration, workouts, outdoor activities, weight history, and saved items anytime from Profile → Privacy → Download my data.',
  },
] as const;

export function HelpSupportView({ onBack }: HelpSupportViewProps) {
  const { showToast } = useCalothrix();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [legalDialog, setLegalDialog] = useState<'terms' | 'privacy' | null>(null);

  useAndroidBackHandler(true, () => {
    if (legalDialog) {
      setLegalDialog(null);
    } else {
      onBack();
    }
  });

  useEffect(() => {
    if (!legalDialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLegalDialog(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [legalDialog]);

  const toggleTopic = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const handleCopySupportEmail = async () => {
    const copied = await copyTextToClipboard(SUPPORT_EMAIL);
    showToast(copied ? `Copied ${SUPPORT_EMAIL}` : `Email: ${SUPPORT_EMAIL}`);
  };

  if (legalDialog === 'privacy') {
    return (
      <PrivacyPolicyView
        onBack={() => setLegalDialog(null)}
        backLabel="Back to Help & support"
      />
    );
  }

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface-page text-on-surface flex flex-col">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 backdrop-blur-md border-b border-outline-variant px-4 sm:px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2.5 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Profile"
            className="justify-self-start w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <h1 className="justify-self-center font-title text-base sm:text-lg font-semibold text-on-surface truncate max-w-full text-center">
            Help &amp; support
          </h1>

          <div className="justify-self-end w-10 h-10 shrink-0" aria-hidden="true" />
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
          {/* Support Section */}
          <section aria-label="Support" className="flex flex-col gap-1.5">
            <h2 className="font-title text-lg font-semibold text-on-surface">Support</h2>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <button
                type="button"
                onClick={handleCopySupportEmail}
                className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-title text-[15px] font-semibold text-on-surface">
                    Copy support email
                  </span>
                  <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                    {SUPPORT_EMAIL}
                  </span>
                </div>
                <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>
            </div>
          </section>

          {/* Common Topics Section */}
          <section aria-label="Common topics" className="flex flex-col gap-1.5">
            <h2 className="font-title text-lg font-semibold text-on-surface">Common topics</h2>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              {FAQ_TOPICS.map((item) => {
                const isExpanded = expandedId === item.id;
                return (
                  <div key={item.id}>
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => toggleTopic(item.id)}
                      className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
                    >
                      <span className="font-title text-[15px] font-semibold text-on-surface">
                        {item.question}
                      </span>
                      <ChevronDown
                        className={`w-5 h-5 text-on-surface-variant shrink-0 transition-transform duration-100 ${
                          isExpanded ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>
                    {isExpanded && (
                      <div className="px-4 pb-3 font-body text-sm text-on-surface-variant text-pretty">
                        {item.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* About & Legal Section */}
          <section aria-label="About Calothrix" className="flex flex-col gap-1.5">
            <h2 className="font-title text-lg font-semibold text-on-surface">Legal</h2>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <button
                type="button"
                onClick={() => setLegalDialog('terms')}
                className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
              >
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Terms of service
                </span>
                <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setLegalDialog('privacy')}
                className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
              >
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Privacy policy
                </span>
                <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>
            </div>
          </section>
        </main>
      </div>

      {legalDialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={legalDialog === 'terms' ? 'Terms of service' : 'Privacy policy'}
          className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setLegalDialog(null)}
        >
          <div
            className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface border border-outline-variant p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl flex flex-col gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-title text-lg font-semibold text-on-surface">
                {legalDialog === 'terms' ? 'Terms of service' : 'Privacy policy'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalDialog(null)}
                aria-label="Close"
                className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface hover:bg-surface-container shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="font-body text-sm leading-5 text-on-surface-variant">
              {legalDialog === 'terms'
                ? 'Calothrix helps you track nutrition, hydration, workouts, and body weight. Calorie and training targets are informational guidance and are not medical advice.'
                : 'Calothrix saves your nutrition logs, workout targets, body weight entries, and preferences to your account so you can access them across devices. Manage trainer access anytime in Profile → Privacy.'}
            </p>
            <button
              type="button"
              onClick={() => setLegalDialog(null)}
              className="w-full min-h-11 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
