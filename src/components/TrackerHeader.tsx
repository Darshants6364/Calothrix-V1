import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Droplets,
  Scale,
  Utensils,
  Zap,
} from 'lucide-react';
import { useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import type { AppPage } from '../types/calothrix';

interface TrackerHeaderProps {
  title: string;
  currentPage: Exclude<AppPage, 'today'>;
  leftExtra?: React.ReactNode;
  rightSlot?: React.ReactNode;
  onBack?: () => void;
  backLabel?: string;
}

const TRACKER_ITEMS: Array<{
  page: Exclude<AppPage, 'today'>;
  label: string;
  icon: typeof Utensils;
  accent?: string;
}> = [
  { page: 'nutrition', label: 'Nutrition', icon: Utensils },
  { page: 'activity', label: 'Activity', icon: Zap },
  { page: 'weight', label: 'Weight', icon: Scale },
  { page: 'photos', label: 'Photos', icon: Camera },
  { page: 'water', label: 'Water', icon: Droplets, accent: 'text-brand-blue' },
];

export function TrackerHeader({
  title,
  currentPage,
  leftExtra,
  rightSlot,
  onBack,
  backLabel,
}: TrackerHeaderProps) {
  const { navigateTo } = useCalothrix();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useAndroidBackHandler(
    menuOpen,
    () => {
      setMenuOpen(false);
      return true;
    },
    10
  );

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: PointerEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md px-4 sm:px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-2.5 grid grid-cols-[minmax(44px,1fr)_auto_minmax(44px,1fr)] items-center gap-1.5 sm:gap-2 border-b border-outline-variant/60 lg:border-b-0">
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 justify-self-start">
        <button
          type="button"
          onClick={onBack ?? (() => navigateTo('today'))}
          aria-label={backLabel ?? 'Back to Today'}
          className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
        >
          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
        </button>
        {leftExtra}
      </div>

      <div ref={menuContainerRef} className="relative flex items-center justify-center justify-self-center min-w-0">
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          className="inline-flex items-center gap-0.5 sm:gap-1 px-2 sm:px-3 py-1.5 min-h-[44px] rounded-full hover:bg-surface-container-low active:scale-95 transition-all duration-100"
        >
          <span className="font-headline text-[19px] sm:text-[22px] leading-tight font-bold text-on-surface tracking-tight whitespace-nowrap">
            {title}
          </span>
          <ChevronDown
            className={`w-5 h-5 text-on-surface-variant transition-transform duration-150 ${
              menuOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {menuOpen && (
          <nav
            role="menu"
            aria-label="Switch tracker"
            className="absolute top-full left-1/2 -translate-x-1/2 mt-1.5 w-52 max-w-[calc(100vw-2rem)] rounded-2xl bg-surface border border-outline-variant p-1.5 shadow-lg flex flex-col gap-0.5 z-30"
          >
            {TRACKER_ITEMS.map((item) => {
              const Icon = item.icon;
              const isCurrent = item.page === currentPage;
              return (
                <button
                  key={item.page}
                  type="button"
                  role="menuitem"
                  aria-current={isCurrent ? 'page' : undefined}
                  onClick={() => {
                    setMenuOpen(false);
                    navigateTo(item.page);
                  }}
                  className={`w-full min-h-[44px] rounded-xl px-3 py-2.5 flex items-center justify-between transition-colors text-left ${
                    isCurrent
                      ? 'bg-surface-container-low text-on-surface'
                      : 'hover:bg-surface-container-low text-on-surface'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`w-4 h-4 ${
                        item.accent ?? (isCurrent ? 'text-on-surface' : 'text-on-surface-variant')
                      }`}
                      aria-hidden="true"
                    />
                    <span className="font-label text-sm font-semibold">{item.label}</span>
                  </span>
                  {isCurrent ? (
                    <Check className="w-4 h-4 text-on-surface" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </nav>
        )}
      </div>

      <div className="flex items-center justify-end gap-1.5 shrink-0 min-w-[44px] justify-self-end">
        {rightSlot}
      </div>
    </header>
  );
}
