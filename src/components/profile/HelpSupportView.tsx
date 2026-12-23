import React, { useState } from 'react';
import { ArrowLeft, ChevronDown, ChevronRight } from 'lucide-react';
import { useCalothrix } from '../../context/CalothrixContext';

interface HelpSupportViewProps {
  onBack: () => void;
}

const FAQ_TOPICS = [
  {
    id: 'calories',
    question: 'How calorie targets are calculated',
    answer:
      'Your daily target uses your age, height, weight, activity level, and selected goal pace to estimate maintenance calories and apply a steady deficit or surplus.',
  },
  {
    id: 'apple-health',
    question: 'Syncing workouts & Apple Health',
    answer:
      'When Apple Health is connected in Settings, completed workouts, weight entries, and water logs sync automatically in the background.',
  },
  {
    id: 'trainer',
    question: 'Connecting with a trainer',
    answer:
      'Enter your coach invite code from the Trainer section in Profile. You can control what they see anytime in Privacy.',
  },
] as const;

export function HelpSupportView({ onBack }: HelpSupportViewProps) {
  const { showToast } = useCalothrix();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const toggleTopic = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface-page text-on-surface flex flex-col">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative">
        {/* Top Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 backdrop-blur-md border-b border-outline-variant px-5 lg:px-8 pt-4 pb-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Profile"
            className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <h1 className="font-title text-lg font-semibold text-on-surface">
            Help &amp; support
          </h1>

          <div className="w-10 h-10 shrink-0" aria-hidden="true" />
        </header>

        {/* Main Content */}
        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
          {/* Support Section */}
          <section aria-label="Support" className="flex flex-col gap-1.5">
            <h2 className="font-title text-lg font-semibold text-on-surface">Support</h2>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <button
                type="button"
                onClick={() => showToast('Message support@calothrix.app')}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
              >
                <div className="flex flex-col gap-0.5">
                  <span className="font-title text-[15px] font-semibold text-on-surface">
                    Contact support
                  </span>
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    Usually replies within 24 hours
                  </span>
                </div>
                <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => showToast('Bug report form opened')}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
              >
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Report a bug
                </span>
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
                      className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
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
            <h2 className="font-title text-lg font-semibold text-on-surface">About</h2>

            <div className="rounded-[20px] bg-surface border border-outline-variant divide-y divide-outline-variant overflow-hidden">
              <div className="px-4 py-3 flex items-center justify-between gap-4">
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  App version
                </span>
                <span className="font-title text-[15px] font-semibold text-on-surface-variant tabular-nums">
                  v2.4.0
                </span>
              </div>

              <button
                type="button"
                onClick={() => showToast('Terms of service')}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
              >
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Terms of service
                </span>
                <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => showToast('Privacy policy')}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low transition-colors"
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
    </div>
  );
}
