import { useEffect } from 'react';
import {
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  Dumbbell,
  Layers,
  UserPlus,
  Utensils,
  X,
} from 'lucide-react';
import { CalothrixLogo } from '../Icons';
import { useAndroidBackHandler } from '../../context/CalothrixContext';

interface CoachQuickActionSheetProps {
  open: boolean;
  onClose: () => void;
  onBuildPlanManual: () => void;
  onBuildPlanAI: () => void;
  onCreateRecipe?: () => void;
  onCreateProgram?: () => void;
  onOpenPlans: () => void;
  onOpenCheckins?: () => void;
  onOpenInvite: () => void;
}

export function CoachQuickActionSheet({
  open,
  onClose,
  onBuildPlanManual,
  onBuildPlanAI,
  onCreateRecipe,
  onCreateProgram,
  onOpenPlans,
  onOpenCheckins,
  onOpenInvite,
}: CoachQuickActionSheetProps) {
  useAndroidBackHandler(open, () => {
    onClose();
    return true;
  }, 15);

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
      aria-labelledby="plus-modal-brand"
      className="fixed inset-0 z-40 bg-black/40 flex items-end sm:items-center justify-center sm:p-4 transition-opacity duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto overflow-x-clip rounded-t-3xl sm:rounded-3xl bg-surface px-4 sm:px-6 pt-3.5 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-3.5 sm:gap-5 border-t sm:border border-outline-variant shadow-[0_-12px_36px_rgba(20,22,25,0.14)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col items-center gap-2 relative">
          <span
            aria-hidden="true"
            className="w-10 h-1 rounded-full bg-surface-container-highest sm:hidden"
          />
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <CalothrixLogo className="w-8 h-8" />
            <span
              id="plus-modal-brand"
              className="font-headline text-xl font-bold text-on-surface tracking-tight"
            >
              Calothrix
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick actions"
            className="absolute right-0 top-0.5 inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-3 pt-0.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onBuildPlanManual();
            }}
            className="group rounded-2xl bg-surface-container-low/75 border border-outline-variant/65 py-3 sm:py-4 px-3 flex flex-col items-center justify-center gap-2 hover:bg-surface-container transition-colors min-w-0"
          >
            <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-sm group-active:scale-95 transition-transform">
              <Dumbbell className="w-5 h-5" aria-hidden="true" />
            </span>
            <span className="font-title text-[14px] font-semibold text-on-surface leading-tight text-center">
              Workout Plan
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onBuildPlanAI();
            }}
            className="group rounded-2xl bg-surface-container-low/75 border border-outline-variant/65 py-3 sm:py-4 px-3 flex flex-col items-center justify-center gap-2 hover:bg-surface-container transition-colors min-w-0"
          >
            <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-brand-coral text-white flex items-center justify-center shadow-sm group-active:scale-95 transition-transform">
              <Utensils className="w-5 h-5" aria-hidden="true" />
            </span>
            <span className="font-title text-[14px] font-semibold text-on-surface leading-tight text-center">
              Meal Plan
            </span>
          </button>

          {onCreateRecipe && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onCreateRecipe();
              }}
              className="group rounded-2xl bg-surface-container-low/75 border border-outline-variant/65 py-3 sm:py-4 px-3 flex flex-col items-center justify-center gap-2 hover:bg-surface-container transition-colors min-w-0"
            >
              <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-brand-green text-white flex items-center justify-center shadow-sm group-active:scale-95 transition-transform">
                <BookOpen className="w-5 h-5" aria-hidden="true" />
              </span>
              <span className="font-title text-[14px] font-semibold text-on-surface leading-tight text-center">
                Coach Recipe
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenInvite();
            }}
            className="group rounded-2xl bg-surface-container-low/75 border border-outline-variant/65 py-3 sm:py-4 px-3 flex flex-col items-center justify-center gap-2 hover:bg-surface-container transition-colors min-w-0"
          >
            <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-brand-sky text-on-surface flex items-center justify-center shadow-sm group-active:scale-95 transition-transform">
              <UserPlus className="w-5 h-5" aria-hidden="true" />
            </span>
            <span className="font-title text-[14px] font-semibold text-on-surface leading-tight text-center">
              Invite Client
            </span>
          </button>
        </div>

        <div className="flex flex-col divide-y divide-outline-variant border-t border-outline-variant">
          {onCreateProgram && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onCreateProgram();
              }}
              className="w-full min-h-[52px] flex items-center justify-between gap-2 py-3 px-1 text-left hover:bg-surface-container-low rounded-lg transition-colors"
            >
              <span className="flex items-center gap-3 min-w-0">
                <Layers className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
                <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                  Program Template
                </span>
              </span>
              <span className="font-label text-[11px] sm:text-xs text-on-surface-variant max-w-[44%] truncate text-right shrink-0">
                Combine workout &amp; meals
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenPlans();
            }}
            className="w-full min-h-[52px] flex items-center justify-between gap-2 py-3 px-1 text-left hover:bg-surface-container-low rounded-lg transition-colors"
          >
            <span className="flex items-center gap-3 min-w-0">
              <ClipboardList className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
              <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                Coaching Plans
              </span>
            </span>
            <span className="font-label text-[11px] sm:text-xs text-on-surface-variant shrink-0">Open library</span>
          </button>

          {onOpenCheckins && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCheckins();
              }}
              className="w-full min-h-[52px] flex items-center justify-between gap-2 py-3 px-1 text-left hover:bg-surface-container-low rounded-lg transition-colors"
            >
              <span className="flex items-center gap-3 min-w-0">
                <ClipboardCheck className="w-5 h-5 text-brand-coral shrink-0" aria-hidden="true" />
                <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                  Check-ins
                </span>
              </span>
              <span className="font-label text-[11px] sm:text-xs text-on-surface-variant shrink-0">Review queue</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
