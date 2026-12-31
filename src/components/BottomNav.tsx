import { useEffect, useState } from 'react';
import { BarChart3, Droplets, Dumbbell, Home, Plus, Utensils } from 'lucide-react';
import { useCalothrix } from '../context/CalothrixContext';
import type { AppPage } from '../types/calothrix';
import { CalothrixLogo } from './Icons';

export function BottomNav() {
  const { activePage, workoutSubView, todayTrainerOpen, navigateTo, setPlusSheetOpen, setProfileOpen } = useCalothrix();
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const isTextInput = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (tag === 'INPUT') {
        const type = (target as HTMLInputElement).type;
        return !['checkbox', 'radio', 'range', 'file', 'button', 'submit'].includes(type);
      }
      return target.isContentEditable;
    };

    const handleFocusIn = (e: FocusEvent) => {
      if (isTextInput(e.target)) setKeyboardOpen(true);
    };
    const handleFocusOut = () => {
      window.setTimeout(() => {
        if (!isTextInput(document.activeElement)) {
          setKeyboardOpen(false);
        }
      }, 60);
    };

    window.addEventListener('focusin', handleFocusIn);
    window.addEventListener('focusout', handleFocusOut);
    return () => {
      window.removeEventListener('focusin', handleFocusIn);
      window.removeEventListener('focusout', handleFocusOut);
    };
  }, []);

  if (
    (activePage === 'workout' && workoutSubView === 'active-session') ||
    activePage === 'log-weight' ||
    activePage === 'outdoor' ||
    activePage === 'outdoor-history'
  ) {
    return null;
  }

  const navItems: Array<{
    id: AppPage;
    label: string;
    icon: typeof Home;
    onClick: () => void;
  }> = [
    {
      id: 'today',
      label: 'Today',
      icon: Home,
      onClick: () => navigateTo('today'),
    },
    {
      id: 'nutrition',
      label: 'Nutrition',
      icon: Utensils,
      onClick: () => navigateTo('add-food'),
    },
    {
      id: 'workout',
      label: 'Workout',
      icon: Dumbbell,
      onClick: () => navigateTo('workout'),
    },
    {
      id: 'progress',
      label: 'Progress',
      icon: BarChart3,
      onClick: () => navigateTo('progress'),
    },
  ];

  return (
    <>
      {/* Desktop Left Navigation Rail (lg+) */}
      <aside
        aria-label="Desktop navigation"
        className="hidden lg:flex fixed left-0 top-0 bottom-0 w-64 bg-surface border-r border-outline-variant p-6 flex-col justify-between z-20"
      >
        <div className="flex flex-col gap-8">
          <button
            type="button"
            onClick={() => navigateTo('today')}
            className="min-h-[44px] flex items-center gap-3 text-left group focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded-lg"
          >
            <CalothrixLogo className="w-8 h-8 shrink-0" />
            <span className="font-headline text-xl font-bold tracking-tight text-on-surface whitespace-nowrap">
              Calothrix
            </span>
          </button>

          <nav className="flex flex-col gap-1.5" aria-label="Main sections">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.id === 'nutrition'
                  ? activePage === 'add-food' || activePage === 'nutrition'
                  : item.id === 'today'
                  ? activePage === 'today' || activePage === 'diary'
                  : item.id === 'workout'
                  ? activePage === 'workout' || activePage === 'activity'
                  : item.id === 'progress'
                  ? activePage === 'progress' || activePage === 'photos'
                  : activePage === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onClick}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-h-[44px] flex items-center gap-3 px-4 py-3 rounded-xl font-label text-sm font-semibold transition-colors duration-100 whitespace-nowrap ${
                    isActive
                      ? 'bg-primary text-on-primary'
                      : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => navigateTo('water')}
              aria-current={activePage === 'water' ? 'page' : undefined}
              className={`min-h-[44px] flex items-center gap-3 px-4 py-3 rounded-xl font-label text-sm font-semibold transition-colors duration-100 whitespace-nowrap ${
                activePage === 'water'
                  ? 'bg-primary text-on-primary'
                  : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
              }`}
            >
              <Droplets
                className={`w-5 h-5 shrink-0 ${activePage === 'water' ? 'text-brand-sky' : 'text-brand-blue'}`}
                aria-hidden="true"
              />
              <span>Water</span>
            </button>
          </nav>
        </div>

        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={() => setPlusSheetOpen(true)}
            className="w-full py-3 px-4 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all duration-100"
          >
            <Plus className="w-5 h-5" aria-hidden="true" />
            <span>Quick Log</span>
          </button>
          <button
            type="button"
            onClick={() => setProfileOpen(true)}
            className="w-full min-h-[44px] py-2.5 px-4 rounded-full border border-outline-variant bg-surface-container-low text-on-surface font-label text-sm font-semibold hover:bg-surface-container transition-colors duration-100"
          >
            Daily Targets
          </button>
        </div>
      </aside>

      {/* Mobile Floating 5-Slot Bottom Navigation (< lg) — Today, Workout setup & Progress (Overview) */}
      {!keyboardOpen &&
        ((activePage === 'today' && !todayTrainerOpen) ||
          activePage === 'progress' ||
          (activePage === 'workout' && workoutSubView === 'setup')) && (
        <nav
          aria-label="Primary navigation"
          className="lg:hidden fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 w-full max-w-md z-20 px-4 sm:px-5 pointer-events-none"
        >
          <div className="pointer-events-auto relative grid grid-cols-5 items-center p-1.5 rounded-full bg-surface/95 backdrop-blur-md border border-outline-variant shadow-[0_8px_24px_rgba(17,24,39,0.08)]">
            <button
              type="button"
              onClick={() => navigateTo('today')}
              aria-current={activePage === 'today' ? 'page' : undefined}
              className={`flex flex-col items-center justify-center py-1.5 px-0.5 sm:px-2 rounded-full transition-colors duration-100 min-h-[44px] ${
                activePage === 'today'
                  ? 'bg-surface-container text-on-surface'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Home className="w-[21px] h-[21px] mb-0.5" aria-hidden="true" />
              <span className="font-label text-[10px] sm:text-[11px] font-semibold leading-tight tracking-tight whitespace-nowrap">
                Today
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('add-food')}
              className="flex flex-col items-center justify-center py-1.5 px-0.5 sm:px-2 rounded-full transition-colors duration-100 min-h-[44px] text-on-surface-variant hover:text-on-surface"
            >
              <Utensils className="w-[21px] h-[21px] mb-0.5" aria-hidden="true" />
              <span className="font-label text-[10px] sm:text-[11px] font-semibold leading-tight tracking-tight whitespace-nowrap">
                Nutrition
              </span>
            </button>

            <div className="relative flex items-center justify-center h-full">
              <button
                type="button"
                onClick={() => setPlusSheetOpen(true)}
                aria-label="Quick log"
                className="absolute -top-7 inline-flex items-center justify-center w-14 h-14 rounded-full bg-on-surface text-surface ring-4 ring-surface shadow-[0_8px_18px_rgba(17,24,39,0.18)] hover:bg-primary hover:text-on-primary active:scale-95 transition-all duration-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <Plus className="w-6 h-6" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => navigateTo('workout')}
              aria-current={activePage === 'workout' ? 'page' : undefined}
              className={`flex flex-col items-center justify-center py-1.5 px-0.5 sm:px-2 rounded-full transition-colors duration-100 min-h-[44px] ${
                activePage === 'workout'
                  ? 'bg-surface-container text-on-surface'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <Dumbbell className="w-[21px] h-[21px] mb-0.5" aria-hidden="true" />
              <span className="font-label text-[10px] sm:text-[11px] font-semibold leading-tight tracking-tight whitespace-nowrap">
                Workout
              </span>
            </button>

            <button
              type="button"
              onClick={() => navigateTo('progress')}
              aria-current={activePage === 'progress' ? 'page' : undefined}
              className={`flex flex-col items-center justify-center py-1.5 px-0.5 sm:px-2 rounded-full transition-colors duration-100 min-h-[44px] ${
                activePage === 'progress'
                  ? 'bg-surface-container text-on-surface'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <BarChart3 className="w-[21px] h-[21px] mb-0.5" aria-hidden="true" />
              <span className="font-label text-[10px] sm:text-[11px] font-semibold leading-tight tracking-tight whitespace-nowrap">
                Progress
              </span>
            </button>
          </div>
        </nav>
      )}
    </>
  );
}
