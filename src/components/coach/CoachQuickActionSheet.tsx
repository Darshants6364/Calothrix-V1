import React, { useEffect } from 'react';
import {
  BookOpen,
  ChevronRight,
  Dumbbell,
  Share2,
  Sparkles,
  UserPlus,
  Utensils,
  X,
} from 'lucide-react';

interface CoachQuickActionSheetProps {
  open: boolean;
  inviteCode: string;
  onClose: () => void;
  onBuildPlanManual: () => void;
  onBuildPlanAI: () => void;
  onCreateRecipe?: () => void;
  onAddClient: () => void;
  onOpenPlans: () => void;
  onOpenInvite: () => void;
}

export function CoachQuickActionSheet({
  open,
  inviteCode,
  onClose,
  onBuildPlanManual,
  onBuildPlanAI,
  onCreateRecipe,
  onAddClient,
  onOpenPlans,
  onOpenInvite,
}: CoachQuickActionSheetProps) {
  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="plus-modal-title"
      className="fixed inset-0 z-40 bg-black/40 flex items-end lg:items-center justify-center transition-opacity duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[90svh] overflow-y-auto rounded-t-3xl lg:rounded-3xl bg-surface px-6 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] flex flex-col gap-4 border-t lg:border border-outline-variant shadow-[0_-12px_36px_rgba(20,22,25,0.14)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col gap-2">
          <span
            aria-hidden="true"
            className="w-10 h-1 rounded-full bg-surface-container-highest mx-auto lg:hidden"
          />
          <div className="flex items-center justify-between pt-0.5">
            <h2
              id="plus-modal-title"
              className="font-headline text-xl font-bold text-on-surface tracking-tight"
            >
              Quick Create
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-9 h-9 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onBuildPlanManual();
            }}
            className="w-full text-left rounded-2xl bg-surface-container-low border border-outline-variant/80 p-3.5 flex items-center justify-between gap-3 hover:bg-surface-container transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                <Dumbbell className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  New Workout Plan
                </span>
                <span className="font-label text-xs text-on-surface-variant truncate">
                  Build a split &amp; assign to clients
                </span>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onBuildPlanAI();
            }}
            className="w-full text-left rounded-2xl bg-surface-container-low border border-outline-variant/80 p-3.5 flex items-center justify-between gap-3 hover:bg-surface-container transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-full bg-surface border border-outline-variant text-primary flex items-center justify-center shrink-0">
                <Utensils className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-title text-[15px] font-semibold text-on-surface flex items-center gap-1.5">
                  <span>New Meal &amp; AI Plan</span>
                  <Sparkles className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                </span>
                <span className="font-label text-xs text-on-surface-variant truncate">
                  Set macro targets &amp; daily meals
                </span>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
          </button>

          {onCreateRecipe && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onCreateRecipe();
              }}
              className="w-full text-left rounded-2xl bg-surface-container-low border border-outline-variant/80 p-3.5 flex items-center justify-between gap-3 hover:bg-surface-container transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-full bg-brand-green/12 border border-brand-green/25 text-brand-green flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5" aria-hidden="true" />
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="font-title text-[15px] font-semibold text-on-surface">
                    New Coach Recipe
                  </span>
                  <span className="font-label text-xs text-on-surface-variant truncate">
                    Create &amp; publish a recipe to clients
                  </span>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onAddClient();
            }}
            className="w-full text-left rounded-2xl bg-surface-container-low border border-outline-variant/80 p-3.5 flex items-center justify-between gap-3 hover:bg-surface-container transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-full bg-brand-coral/15 text-brand-coral flex items-center justify-center shrink-0">
                <UserPlus className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Add Client Manually
                </span>
                <span className="font-label text-xs text-on-surface-variant truncate">
                  Onboard a client &amp; assign a plan
                </span>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenInvite();
            }}
            className="w-full text-left rounded-2xl bg-surface-container-low border border-outline-variant/80 p-3.5 flex items-center justify-between gap-3 hover:bg-surface-container transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-full bg-water-tint text-brand-blue flex items-center justify-center shrink-0">
                <Share2 className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="flex flex-col min-w-0">
                <span className="font-title text-[15px] font-semibold text-on-surface">
                  Invite Client
                </span>
                <span className="font-label text-xs text-on-surface-variant truncate">
                  Share invite code {inviteCode}, link &amp; QR
                </span>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onClose();
            onOpenPlans();
          }}
          className="w-full py-2.5 text-center font-label text-xs font-semibold text-on-surface-variant hover:text-on-surface transition-colors"
        >
          Browse Coaching Plans
        </button>
      </div>
    </div>
  );
}
