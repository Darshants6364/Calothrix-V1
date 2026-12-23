import React from 'react';

export function CalothrixLogo({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <img
      src="/assets/aistudio/calotrix-macro-c-app-icon_1x_1e4fec73.png"
      alt="Calothrix logo"
      className={`${className} rounded-xl object-cover shrink-0`}
    />
  );
}

export function ProteinIcon({
  className = 'w-4 h-4',
  colorClass = 'bg-macro-protein',
}: {
  className?: string;
  colorClass?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`${className} macro-icon-mask macro-icon-protein ${colorClass} shrink-0`}
    />
  );
}

export function CarbsIcon({
  className = 'w-4 h-4',
  colorClass = 'bg-macro-carbs',
}: {
  className?: string;
  colorClass?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`${className} macro-icon-mask macro-icon-carbs ${colorClass} shrink-0`}
    />
  );
}

export function FatIcon({
  className = 'w-4 h-4',
  colorClass = 'bg-macro-fat',
}: {
  className?: string;
  colorClass?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`${className} macro-icon-mask macro-icon-fat ${colorClass} shrink-0`}
    />
  );
}

export function FibreIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M5 19C5 11 10 5 19 5c0 9-6 14-14 14z"
        fill="#15803D"
        stroke="#15803D"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M5 19l9-9" stroke="#FFFFFF" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function BreakfastIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M12.2 3.7c3 0 5.2 1.6 6.5 3.7 1.4 2.2 2.2 4.8.8 7.5-1.4 2.7-4.3 5.4-7.6 5.4-3.3 0-5.2-1.5-6.6-3.5-1.4-2-1.9-4.9-.4-7.6C6.4 6.4 9.1 3.7 12.2 3.7z"
        fill="#1E2025"
        fillOpacity="0.08"
        stroke="#1E2025"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <circle
        cx="11.8"
        cy="12.1"
        r="3.4"
        fill="#1E2025"
        fillOpacity="0.2"
        stroke="#1E2025"
        strokeWidth="1.75"
      />
      <path
        d="M10.4 11c.3-.5.8-.8 1.4-.8"
        stroke="#1E2025"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function LunchIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M4.5 10.5C4.5 6.9 7.8 4.5 12 4.5s7.5 2.4 7.5 6H4.5z"
        fill="#1E2025"
        fillOpacity="0.12"
        stroke="#1E2025"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path
        d="M4 13.5c1.3 1 2.7 1 4 0s2.7-1 4 0 2.7 1 4 0 2.7-1 4 0"
        stroke="#1E2025"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M5 16.5h14v1a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 17.5v-1z"
        fill="#1E2025"
        fillOpacity="0.12"
        stroke="#1E2025"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <circle cx="9.5" cy="7.5" r="0.7" fill="#1E2025" />
      <circle cx="12.5" cy="7" r="0.7" fill="#1E2025" />
      <circle cx="15" cy="8" r="0.7" fill="#1E2025" />
    </svg>
  );
}

export function DinnerIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M4 12h16a8 8 0 0 1-16 0z"
        fill="#1E2025"
        fillOpacity="0.12"
        stroke="#1E2025"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <path d="M9 20h6" stroke="#1E2025" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M10.5 9.5L19 4.5" stroke="#1E2025" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M14 10L20 7.2" stroke="#1E2025" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M7 9.5C7 8 8 7.5 8 6" stroke="#1E2025" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function SnacksIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M12 3.5a8.5 8.5 0 1 0 8.43 9.58 2.6 2.6 0 0 1-2.85-2.66 2.6 2.6 0 0 1-2.66-2.85A2.6 2.6 0 0 1 12 3.5z"
        fill="#1E2025"
        fillOpacity="0.12"
        stroke="#1E2025"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <circle cx="9.5" cy="9.5" r="1" fill="#1E2025" />
      <circle cx="13.5" cy="14.5" r="1" fill="#1E2025" />
      <circle cx="8.8" cy="14.2" r="0.9" fill="#1E2025" />
      <circle cx="15" cy="10.8" r="0.8" fill="#1E2025" />
    </svg>
  );
}
