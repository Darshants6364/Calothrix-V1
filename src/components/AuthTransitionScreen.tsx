import { Loader2 } from 'lucide-react';

const CALOTHRIX_APP_ICON_SRC = '/assets/aistudio/calotrix-macro-c-app-icon_1x_1e4fec73.png';

interface AuthTransitionScreenProps {
  mode: 'oauth' | 'session';
  provider?: 'Google' | 'Apple' | null;
}

export function AuthTransitionScreen({ mode, provider }: AuthTransitionScreenProps) {
  const headline =
    mode === 'oauth'
      ? provider
        ? `Signing in with ${provider}…`
        : 'Completing sign-in…'
      : 'Loading your account…';

  const subtitle =
    mode === 'oauth'
      ? 'Verifying your Calothrix profile and portal access.'
      : 'Syncing your tracker and coaching workspace.';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={headline}
      className="fixed inset-0 z-50 bg-surface text-on-surface flex flex-col items-center justify-center px-6 select-none"
    >
      <div className="w-full max-w-xs flex flex-col items-center text-center gap-4">
        <div className="w-12 h-12 rounded-2xl overflow-hidden bg-primary flex items-center justify-center shadow-[0_8px_20px_-8px_rgba(14,17,22,0.28)]">
          <img
            src={CALOTHRIX_APP_ICON_SRC}
            alt="Calothrix"
            loading="eager"
            decoding="sync"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center justify-center gap-2">
            <Loader2
              className="w-4 h-4 text-primary animate-spin motion-reduce:animate-none shrink-0"
              aria-hidden="true"
            />
            <h2 className="font-title text-base font-semibold text-on-surface">
              {headline}
            </h2>
          </div>
          <p className="font-body text-xs leading-5 text-on-surface-variant text-balance">
            {subtitle}
          </p>
        </div>
      </div>
    </div>
  );
}
