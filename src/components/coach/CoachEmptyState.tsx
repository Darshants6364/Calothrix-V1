import React, { useEffect, useState } from 'react';

export type EmptyIllustrationKind =
  | 'active-plan'
  | 'workout'
  | 'meal-plan'
  | 'recipe'
  | 'clients';

export type EmptyStateVariant = 'sheet' | 'inset';

interface CoachEmptyStateProps {
  kind: EmptyIllustrationKind;
  title: string;
  description: string;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  compact?: boolean;
  variant?: EmptyStateVariant;
  className?: string;
}

export function WorkoutIllustrationSVG({ className = 'w-28 h-28' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 160 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Ground shadow */}
      <ellipse cx="80" cy="118" rx="54" ry="8" fill="#EDEEF2" />

      {/* Kettlebell (back right) */}
      <path
        d="M96 47C96 39.268 102.268 33 110 33C117.732 33 124 39.268 124 47V54H96V47Z"
        stroke="#1E2025"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="88"
        y="52"
        width="44"
        height="46"
        rx="20"
        fill="#EBF7FD"
        stroke="#1E2025"
        strokeWidth="2.8"
      />
      <circle cx="110" cy="75" r="9" fill="#54BEF7" fillOpacity="0.35" stroke="#1E2025" strokeWidth="2.2" />

      {/* Tilted Barbell / Dumbbell (hero foreground left-center) */}
      <g transform="rotate(-14 68 84)">
        {/* Bar */}
        <rect
          x="30"
          y="78"
          width="76"
          height="10"
          rx="5"
          fill="#FFFFFF"
          stroke="#1E2025"
          strokeWidth="2.6"
        />
        {/* Outer left plate */}
        <rect
          x="22"
          y="63"
          width="11"
          height="40"
          rx="4.5"
          fill="#C2E846"
          stroke="#1E2025"
          strokeWidth="2.6"
        />
        {/* Inner left plate */}
        <rect
          x="34"
          y="56"
          width="12"
          height="54"
          rx="5"
          fill="#15803D"
          stroke="#1E2025"
          strokeWidth="2.6"
        />
        {/* Inner right plate */}
        <rect
          x="90"
          y="56"
          width="12"
          height="54"
          rx="5"
          fill="#15803D"
          stroke="#1E2025"
          strokeWidth="2.6"
        />
        {/* Outer right plate */}
        <rect
          x="103"
          y="63"
          width="11"
          height="40"
          rx="4.5"
          fill="#C2E846"
          stroke="#1E2025"
          strokeWidth="2.6"
        />
      </g>

      {/* Small stopwatch / timer badge top-left */}
      <circle cx="42" cy="36" r="13" fill="#FFFFFF" stroke="#1E2025" strokeWidth="2.4" />
      <path d="M39 20H45" stroke="#1E2025" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M42 30V36L46.5 39" stroke="#FC7059" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ActivePlanIllustrationSVG({ className = 'w-28 h-28' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 160 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Ground shadow */}
      <ellipse cx="80" cy="120" rx="56" ry="8" fill="#EDEEF2" />

      {/* Main program sheet */}
      <rect
        x="42"
        y="24"
        width="76"
        height="90"
        rx="14"
        fill="#FFFFFF"
        stroke="#1E2025"
        strokeWidth="2.8"
      />
      {/* Clipboard clasp */}
      <rect
        x="63"
        y="16"
        width="34"
        height="13"
        rx="6.5"
        fill="#C2E846"
        stroke="#1E2025"
        strokeWidth="2.5"
      />

      {/* Weekly split mini cells */}
      <rect x="54" y="42" width="12" height="10" rx="3" fill="#15803D" />
      <rect x="70" y="42" width="12" height="10" rx="3" fill="#15803D" />
      <rect x="86" y="42" width="20" height="10" rx="3" fill="#EBF7FD" stroke="#54BEF7" strokeWidth="1.6" />

      {/* Macro lines */}
      <rect x="54" y="61" width="52" height="6" rx="3" fill="#EDEEF2" />
      <rect x="54" y="61" width="32" height="6" rx="3" fill="#FC7059" />

      <rect x="54" y="75" width="42" height="5" rx="2.5" fill="#D4D7DF" />
      <rect x="54" y="86" width="34" height="5" rx="2.5" fill="#D4D7DF" />

      {/* Mini dumbbell overlapping bottom-left */}
      <g transform="translate(14 78)">
        <rect x="10" y="13" width="28" height="6" rx="3" fill="#FFFFFF" stroke="#1E2025" strokeWidth="2.4" />
        <rect x="4" y="6" width="8" height="20" rx="3.5" fill="#C2E846" stroke="#1E2025" strokeWidth="2.4" />
        <rect x="36" y="6" width="8" height="20" rx="3.5" fill="#C2E846" stroke="#1E2025" strokeWidth="2.4" />
      </g>

      {/* Mini meal bowl overlapping bottom-right */}
      <g transform="translate(102 74)">
        <path
          d="M4 22C4 32 11.5 39 22 39C32.5 39 40 32 40 22H4Z"
          fill="#EBF7FD"
          stroke="#1E2025"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <circle cx="16" cy="17" r="6" fill="#FC7059" stroke="#1E2025" strokeWidth="2" />
        <circle cx="27" cy="16" r="6" fill="#15803D" stroke="#1E2025" strokeWidth="2" />
      </g>
    </svg>
  );
}

function MealBowlFallbackSVG({ className = 'w-28 h-28' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 160 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <ellipse cx="80" cy="116" rx="52" ry="8" fill="#EDEEF2" />
      <circle cx="64" cy="56" r="14" fill="#FC7059" stroke="#1E2025" strokeWidth="2.6" />
      <circle cx="95" cy="54" r="15" fill="#C2E846" stroke="#1E2025" strokeWidth="2.6" />
      <circle cx="80" cy="48" r="13" fill="#EBF7FD" stroke="#1E2025" strokeWidth="2.6" />
      <path
        d="M34 66H126C124 94 105 110 80 110C55 110 36 94 34 66Z"
        fill="#FFFFFF"
        stroke="#1E2025"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path d="M52 80H108" stroke="#54BEF7" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function RecipeBookFallbackSVG({ className = 'w-28 h-28' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 160 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <ellipse cx="80" cy="118" rx="50" ry="8" fill="#EDEEF2" />
      <path
        d="M34 40C52 34 68 38 80 46C92 38 108 34 126 40V104C108 98 92 102 80 110C68 102 52 98 34 104V40Z"
        fill="#FFFFFF"
        stroke="#1E2025"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path d="M80 46V110" stroke="#1E2025" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="57" cy="66" r="9" fill="#C2E846" stroke="#1E2025" strokeWidth="2.2" />
      <path d="M93 62H114M93 74H114M93 86H108" stroke="#15803D" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

function ClientInviteFallbackSVG({ className = 'w-28 h-28' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 160 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <ellipse cx="80" cy="118" rx="54" ry="8" fill="#EDEEF2" />
      <circle cx="66" cy="52" r="18" fill="#EBF7FD" stroke="#1E2025" strokeWidth="2.6" />
      <path
        d="M36 106C36 87 49.4 76 66 76C82.6 76 96 87 96 106"
        fill="#FFFFFF"
        stroke="#1E2025"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <circle cx="108" cy="58" r="15" fill="#C2E846" stroke="#1E2025" strokeWidth="2.6" />
      <path d="M108 52V64M102 58H114" stroke="#1E2025" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function EmptyIllustration({
  kind,
  compact = false,
}: {
  kind: EmptyIllustrationKind;
  compact?: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [kind]);

  const sizeClass = compact ? 'w-20 h-20 sm:w-24 sm:h-24' : 'w-24 h-24 sm:w-32 sm:h-32';

  if (kind === 'workout') {
    return <WorkoutIllustrationSVG className={sizeClass} />;
  }

  if (kind === 'active-plan') {
    return <ActivePlanIllustrationSVG className={sizeClass} />;
  }

  if (kind === 'meal-plan') {
    if (imgFailed) {
      return <MealBowlFallbackSVG className={sizeClass} />;
    }
    return (
      <img
        src="/assets/illustrations/my-meals-empty.png"
        alt="Meal plan plate illustration"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} object-contain mix-blend-multiply select-none`}
      />
    );
  }

  if (kind === 'clients') {
    if (imgFailed) {
      return <ClientInviteFallbackSVG className={sizeClass} />;
    }
    return (
      <img
        src="/assets/illustrations/connect-trainer.png"
        alt="Invite clients illustration"
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} object-contain mix-blend-multiply select-none`}
      />
    );
  }

  if (imgFailed) {
    return <RecipeBookFallbackSVG className={sizeClass} />;
  }
  return (
    <img
      src="/assets/illustrations/my-recipes-empty.png"
      alt="Recipe book and culinary illustration"
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`${sizeClass} object-contain mix-blend-multiply select-none`}
    />
  );
}

export function CoachEmptyState({
  kind,
  title,
  description,
  primaryActionLabel,
  onPrimaryAction,
  secondaryActionLabel,
  onSecondaryAction,
  compact = false,
  variant = 'sheet',
  className = '',
}: CoachEmptyStateProps) {
  const isSheet = variant === 'sheet';

  return (
    <div
      className={
        isSheet
          ? `relative flex-1 -mx-4 sm:-mx-5 lg:-mx-8 mt-1 bg-surface rounded-t-[160px_48px] sm:rounded-t-[240px_52px] lg:rounded-t-[440px_60px] border-t border-outline-variant/80 px-5 sm:px-6 lg:px-10 flex flex-col items-center justify-start text-center ${
              compact
                ? 'pt-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] gap-2.5'
                : 'pt-7 sm:pt-10 pb-[calc(6.75rem+env(safe-area-inset-bottom))] lg:pb-12 gap-3'
            } ${className}`
          : `text-center flex flex-col items-center justify-center px-3 py-4 gap-2.5 ${className}`
      }
    >
      <EmptyIllustration kind={kind} compact={compact} />

      <div className="flex flex-col items-center gap-1.5 max-w-[300px]">
        <h3
          className={`font-headline font-bold text-on-surface text-balance ${
            compact
              ? 'text-[20px] leading-[26px] tracking-[-0.2px]'
              : 'text-2xl leading-[30px] tracking-[-0.25px]'
          }`}
        >
          {title}
        </h3>
        <p className="font-body text-sm leading-relaxed text-on-surface-variant text-pretty">
          {description}
        </p>
      </div>

      {(primaryActionLabel || secondaryActionLabel) && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1.5">
          {secondaryActionLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="min-h-11 px-4 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container active:scale-95 transition-all"
            >
              {secondaryActionLabel}
            </button>
          )}
          {primaryActionLabel && onPrimaryAction && (
            <button
              type="button"
              onClick={onPrimaryAction}
              className="min-h-11 px-6 rounded-full bg-primary text-on-primary font-label text-xs sm:text-sm font-semibold shadow-xs hover:bg-secondary active:scale-95 transition-all"
            >
              {primaryActionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
