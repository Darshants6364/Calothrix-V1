import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { CalothrixLogoMark } from './CalothrixLogoMark';

interface AuthTransitionScreenProps {
  mode: 'oauth' | 'session';
  provider?: 'Google' | 'Apple' | null;
  phase?: 'contacting' | 'completing';
  onCancel?: () => void;
}

export function AuthTransitionScreen({
  mode,
  provider,
  phase = 'completing',
  onCancel,
}: AuthTransitionScreenProps) {
  const [showCancel, setShowCancel] = useState(false);

  useEffect(() => {
    setShowCancel(false);
    if (mode !== 'oauth' || !onCancel) return;
    const delayMs = phase === 'contacting' ? 3500 : 5000;
    const timer = window.setTimeout(() => {
      setShowCancel(true);
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [mode, phase, onCancel]);

  if (mode === 'oauth') {
    const label =
      phase === 'contacting'
        ? provider
          ? `Contacting ${provider}…`
          : 'Contacting provider…'
        : provider
        ? `Signing in with ${provider}…`
        : 'Completing sign-in…';

    return (
      <div
        role="status"
        aria-live="polite"
        aria-label={label}
        className="fixed inset-0 z-50 bg-surface/85 backdrop-blur-[2px] text-on-surface flex flex-col items-center justify-center px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] select-none"
      >
        <div className="w-full max-w-xs flex flex-col items-center text-center gap-3">
          <Loader2
            className="w-6 h-6 text-on-surface-variant animate-spin motion-reduce:animate-none shrink-0"
            aria-hidden="true"
          />
          <p className="font-body text-sm font-medium text-on-surface-variant">{label}</p>
          {phase === 'completing' && (
            <p className="font-body text-xs text-on-surface-variant/80">
              Loading your Calothrix account…
            </p>
          )}
          {showCancel && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="mt-3 min-h-11 px-5 py-2 rounded-full font-label text-xs font-medium text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading your account…"
      className="fixed inset-0 z-50 bg-surface text-on-surface flex flex-col items-center justify-center px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] select-none"
    >
      <div className="w-full max-w-xs flex flex-col items-center text-center gap-4">
        <div className="w-12 h-12 rounded-2xl overflow-hidden bg-primary flex items-center justify-center shadow-[0_8px_20px_-8px_rgba(14,17,22,0.28)]">
          <CalothrixLogoMark className="w-full h-full block" />
        </div>

        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center justify-center gap-2">
            <Loader2
              className="w-4 h-4 text-primary animate-spin motion-reduce:animate-none shrink-0"
              aria-hidden="true"
            />
            <h2 className="font-title text-base font-semibold text-on-surface">
              Loading your account…
            </h2>
          </div>
          <p className="font-body text-xs leading-5 text-on-surface-variant text-balance">
            Syncing your tracker and coaching workspace.
          </p>
        </div>
      </div>
    </div>
  );
}
