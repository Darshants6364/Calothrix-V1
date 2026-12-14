import { useEffect } from 'react';
import {
  Droplets,
  Flame,
  Mic,
  QrCode,
  Scale,
  ScanLine,
  Search,
  X,
} from 'lucide-react';
import { useCalothrix } from '../context/CalothrixContext';
import type { QuickActionMode } from '../types/calothrix';
import { CalothrixLogo } from './Icons';

export function PlusActionSheet() {
  const {
    plusSheetOpen,
    setPlusSheetOpen,
    openMealLogger,
    navigateTo,
    activePage,
  } = useCalothrix();

  useEffect(() => {
    if (!plusSheetOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPlusSheetOpen(false);
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [plusSheetOpen, setPlusSheetOpen]);

  if (!plusSheetOpen) return null;

  const handleQuickAction = (mode: QuickActionMode, title: string) => {
    setPlusSheetOpen(false);
    openMealLogger({ title, mode, slot: 'dinner' });
  };

  const handleGoToTracker = (page: 'water' | 'weight' | 'activity', slideIdx: number) => {
    setPlusSheetOpen(false);
    if (activePage === 'today') {
      navigateTo('today', { todaySlide: slideIdx });
      return;
    }
    if (page === 'activity') {
      navigateTo('activity', { activityTab: 'exercises' });
    } else {
      navigateTo(page);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="plus-modal-brand"
      className="fixed inset-0 z-40 bg-black/40 flex items-end lg:items-center justify-center transition-opacity duration-150"
      onClick={() => setPlusSheetOpen(false)}
    >
      <div
        className="w-full max-w-md rounded-t-3xl lg:rounded-3xl bg-surface px-6 pt-4 pb-8 flex flex-col gap-6 border border-outline-variant shadow-[0_-12px_36px_rgba(20,22,25,0.14)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col items-center gap-2 relative">
          <span aria-hidden="true" className="w-10 h-1 rounded-full bg-surface-container-highest lg:hidden" />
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
            onClick={() => setPlusSheetOpen(false)}
            aria-label="Close quick actions"
            className="absolute right-0 top-0.5 inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-y-5 gap-x-4 pt-1">
          <button
            type="button"
            onClick={() => handleQuickAction('log-food', 'Log food')}
            className="group flex flex-col items-center justify-center gap-2 py-2 rounded-2xl hover:bg-surface-container-low transition-colors"
          >
            <span className="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-sm group-active:scale-95 transition-transform">
              <Search className="w-6 h-6" aria-hidden="true" />
            </span>
            <span className="font-title text-[15px] font-semibold text-on-surface">Log Food</span>
          </button>

          <button
            type="button"
            onClick={() => handleQuickAction('barcode-scan', 'Barcode scan')}
            className="group flex flex-col items-center justify-center gap-2 py-2 rounded-2xl hover:bg-surface-container-low transition-colors"
          >
            <span className="w-12 h-12 rounded-full bg-brand-coral text-white flex items-center justify-center shadow-sm group-active:scale-95 transition-transform">
              <QrCode className="w-6 h-6" aria-hidden="true" />
            </span>
            <span className="font-title text-[15px] font-semibold text-on-surface">Barcode Scan</span>
          </button>

          <button
            type="button"
            onClick={() => handleQuickAction('voice-log', 'Voice log')}
            className="group flex flex-col items-center justify-center gap-2 py-2 rounded-2xl hover:bg-surface-container-low transition-colors"
          >
            <span className="w-12 h-12 rounded-full bg-brand-lime text-on-surface flex items-center justify-center shadow-sm group-active:scale-95 transition-transform">
              <Mic className="w-6 h-6" aria-hidden="true" />
            </span>
            <span className="font-title text-[15px] font-semibold text-on-surface">Voice Log</span>
          </button>

          <button
            type="button"
            onClick={() => handleQuickAction('meal-scan', 'Meal scan')}
            className="group flex flex-col items-center justify-center gap-2 py-2 rounded-2xl hover:bg-surface-container-low transition-colors"
          >
            <span className="w-12 h-12 rounded-full bg-brand-sky text-on-surface flex items-center justify-center shadow-sm group-active:scale-95 transition-transform">
              <ScanLine className="w-6 h-6" aria-hidden="true" />
            </span>
            <span className="font-title text-[15px] font-semibold text-on-surface">Meal Scan</span>
          </button>
        </div>

        <div className="flex flex-col divide-y divide-outline-variant border-t border-outline-variant">
          <button
            type="button"
            onClick={() => {
              setPlusSheetOpen(false);
              navigateTo('water');
            }}
            className="w-full flex items-center justify-between py-3.5 px-1 text-left hover:bg-surface-container-low rounded-lg transition-colors"
          >
            <span className="flex items-center gap-3">
              <Droplets className="w-5 h-5 text-brand-sky fill-brand-sky/30" aria-hidden="true" />
              <span className="font-title text-[15px] font-semibold text-on-surface">Water</span>
            </span>
            <span className="font-label text-xs text-on-surface-variant">Open tracker</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPlusSheetOpen(false);
              navigateTo(
                'weight',
                activePage !== 'weight' && activePage !== 'log-weight'
                  ? { returnTo: activePage }
                  : undefined
              );
            }}
            className="w-full flex items-center justify-between py-3.5 px-1 text-left hover:bg-surface-container-low rounded-lg transition-colors"
          >
            <span className="flex items-center gap-3">
              <Scale className="w-5 h-5 text-brand-green" aria-hidden="true" />
              <span className="font-title text-[15px] font-semibold text-on-surface">Weight</span>
            </span>
            <span className="font-label text-xs text-on-surface-variant">Open tracker</span>
          </button>

          <button
            type="button"
            onClick={() => handleGoToTracker('activity', 1)}
            className="w-full flex items-center justify-between py-3.5 px-1 text-left hover:bg-surface-container-low rounded-lg transition-colors"
          >
            <span className="flex items-center gap-3">
              <Flame className="w-5 h-5 text-brand-coral fill-brand-coral/30" aria-hidden="true" />
              <span className="font-title text-[15px] font-semibold text-on-surface">Exercise</span>
            </span>
            <span className="font-label text-xs text-on-surface-variant">
              {activePage === 'today' ? 'View workout' : 'Open tracker'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
