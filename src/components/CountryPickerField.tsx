import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, X } from 'lucide-react';
import { WHEEL_COUNTRIES } from '../data/countries';
import { useAndroidBackHandler } from '../context/CalothrixContext';

interface CountryPickerFieldProps {
  id?: string;
  value: string;
  onChange: (country: string) => void;
  label?: string;
}

const ITEM_HEIGHT = 36;
const VISIBLE_ROWS = 3;
const WHEEL_HEIGHT = ITEM_HEIGHT * VISIBLE_ROWS; // 108px
const WHEEL_PADDING = ((VISIBLE_ROWS - 1) / 2) * ITEM_HEIGHT; // 36px

export function CountryPickerField({
  id = 'onboarding-country-select',
  value,
  onChange,
  label = 'Where do you live?',
}: CountryPickerFieldProps) {
  const [open, setOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const rafRef = useRef<number | null>(null);
  const draftIndexRef = useRef<number>(0);

  useAndroidBackHandler(
    open,
    () => {
      setOpen(false);
      return true;
    },
    10
  );

  const findIndex = useCallback((name: string) => {
    const idx = WHEEL_COUNTRIES.indexOf(name);
    return idx >= 0 ? idx : 0;
  }, []);

  const applyWheelTransforms = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const scrollTop = el.scrollTop;
    const centerIndex = scrollTop / ITEM_HEIGHT;
    const clampedIndex = Math.max(
      0,
      Math.min(WHEEL_COUNTRIES.length - 1, Math.round(centerIndex))
    );
    draftIndexRef.current = clampedIndex;

    const minVisible = Math.max(0, Math.floor(centerIndex) - 5);
    const maxVisible = Math.min(WHEEL_COUNTRIES.length - 1, Math.ceil(centerIndex) + 5);

    for (let i = 0; i < WHEEL_COUNTRIES.length; i++) {
      const node = itemRefs.current[i];
      if (!node) continue;
      if (i < minVisible || i > maxVisible) {
        node.style.opacity = '0';
        node.style.transform = 'none';
        continue;
      }

      const dist = i - centerIndex;
      const absDist = Math.abs(dist);
      const isCenter = absDist < 0.45;
      const rotateX = Math.max(-55, Math.min(55, dist * -22));
      const scale = Math.max(0.82, 1 - absDist * 0.09);
      const opacity =
        absDist < 0.45
          ? 1
          : absDist < 1.35
          ? 0.56 - (absDist - 0.45) * 0.34
          : absDist < 1.9
          ? 0.22 - (absDist - 1.35) * 0.4
          : 0;

      node.style.opacity = String(Math.max(0, opacity));
      node.style.transform = `perspective(520px) rotateX(${rotateX.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
      node.style.fontWeight = isCenter ? '500' : '400';
      node.style.color = isCenter ? '#141619' : '#6B7280';
    }
  }, []);

  const handleScroll = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      applyWheelTransforms();
    });
  }, [applyWheelTransforms]);

  const scrollToIndex = useCallback((idx: number, smooth = true) => {
    const el = scrollRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(WHEEL_COUNTRIES.length - 1, idx));
    el.scrollTo({
      top: clamped * ITEM_HEIGHT,
      behavior: smooth ? 'smooth' : 'auto',
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    const startIndex = findIndex(value);
    draftIndexRef.current = startIndex;

    const el = scrollRef.current;
    if (el) {
      el.scrollTop = startIndex * ITEM_HEIGHT;
      applyWheelTransforms();
      // Ensure transforms settle after initial layout paint
      window.requestAnimationFrame(() => applyWheelTransforms());
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        onChange(WHEEL_COUNTRIES[draftIndexRef.current] ?? 'India');
        setOpen(false);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        scrollToIndex(draftIndexRef.current + 1, true);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        scrollToIndex(draftIndexRef.current - 1, true);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [open, value, findIndex, applyWheelTransforms, onChange, scrollToIndex]);

  const handleConfirm = () => {
    onChange(WHEEL_COUNTRIES[draftIndexRef.current] ?? 'India');
    setOpen(false);
  };

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-title text-[15px] font-semibold text-on-surface">
        {label}
      </label>

      <button
        id={id}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full min-h-12 pl-4 pr-3.5 rounded-xl bg-surface border text-on-surface font-body text-sm font-medium flex items-center justify-between gap-2 outline-none transition-colors ${
          open
            ? 'border-brand-blue ring-1 ring-brand-blue'
            : 'border-outline-variant hover:border-primary/60'
        }`}
      >
        <span className="truncate">{value || 'India'}</span>
        {open ? (
          <ChevronUp className="w-4 h-4 text-on-surface shrink-0" aria-hidden="true" />
        ) : (
          <ChevronDown className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
        )}
      </button>

      {open && (
        <>
          {/* Light transparent tap-outside layer keeping form readable above */}
          <div
            aria-hidden="true"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 bg-transparent"
          />

          {/* Docked iOS-style Wheel Location Picker */}
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Select location"
            className="fixed inset-x-0 bottom-0 z-50 bg-surface border-t border-outline-variant/60 shadow-[0_-10px_32px_rgba(20,22,25,0.08)]"
          >
            <div className="w-full max-w-md mx-auto pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
              {/* Action bar: Cancel | Location | Confirm */}
              <div className="px-4 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Cancel location selection"
                  className="w-11 h-11 rounded-full bg-surface border border-outline-variant/80 shadow-[0_2px_8px_rgba(20,22,25,0.07)] flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>

                <span className="h-10 px-4 rounded-lg bg-surface border border-outline-variant/80 shadow-[0_2px_8px_rgba(20,22,25,0.07)] inline-flex items-center justify-center font-title text-sm font-semibold text-on-surface">
                  Location
                </span>

                <button
                  type="button"
                  onClick={handleConfirm}
                  aria-label="Confirm location"
                  className="w-11 h-11 rounded-full bg-surface border border-outline-variant/80 shadow-[0_2px_8px_rgba(20,22,25,0.07)] flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
                >
                  <Check className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* 3D Scroll Drum Wheel */}
              <div className="relative px-4 mt-0.5 select-none" style={{ height: WHEEL_HEIGHT }}>
                {/* Center highlight bar */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-3 top-1/2 -translate-y-1/2 h-9 rounded-full bg-surface-container-low"
                />

                {/* Top & bottom soft edge fade */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-7 bg-gradient-to-b from-surface via-surface/70 to-transparent z-10"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-7 bg-gradient-to-t from-surface via-surface/70 to-transparent z-10"
                />

                <div
                  ref={scrollRef}
                  onScroll={handleScroll}
                  role="listbox"
                  aria-label="Countries"
                  className="relative z-[1] h-full overflow-y-auto no-scrollbar snap-y snap-mandatory overscroll-contain"
                  style={{
                    paddingTop: WHEEL_PADDING,
                    paddingBottom: WHEEL_PADDING,
                    WebkitOverflowScrolling: 'touch',
                  }}
                >
                  {WHEEL_COUNTRIES.map((name, idx) => (
                    <button
                      key={name}
                      ref={(el) => {
                        itemRefs.current[idx] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={name === value}
                      onClick={() => scrollToIndex(idx, true)}
                      style={{ height: ITEM_HEIGHT }}
                      className="w-full snap-center flex items-center justify-center font-body text-[19px] leading-none tracking-[-0.2px] text-on-surface whitespace-nowrap overflow-hidden text-ellipsis px-4 will-change-transform origin-center"
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
