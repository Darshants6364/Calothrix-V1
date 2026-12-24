import { motion } from 'motion/react';

const CALOTHRIX_APP_ICON_SRC = '/assets/aistudio/calotrix-macro-c-app-icon_1x_1e4fec73.png';

export function SplashScreen() {
  return (
    <motion.div
      role="status"
      aria-label="Loading Calothrix"
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
      className="fixed inset-0 z-[100] bg-white text-[#121316] overflow-hidden flex flex-col items-center justify-center px-5 select-none bg-[radial-gradient(ellipse_85%_42%_at_50%_46%,rgba(244,246,250,0.88)_0%,#FFFFFF_70%)]"
    >
      {/* Centered App Icon + Wordmark + Tagline */}
      <div className="relative z-10 -translate-y-6 flex flex-col items-center gap-3 px-4 py-2">
        <div className="w-14 h-14 rounded-2xl overflow-hidden bg-[#0E1116] flex items-center justify-center shadow-[0_14px_28px_-10px_rgba(14,17,22,0.24),0_4px_10px_-2px_rgba(14,17,22,0.1)]">
          <img
            src={CALOTHRIX_APP_ICON_SRC}
            alt="Calothrix app icon"
            loading="eager"
            decoding="sync"
            className="w-full h-full object-cover"
          />
        </div>

        <div className="flex flex-col items-center gap-1 text-center">
          <h1 className="font-headline text-[26px] leading-[32px] sm:text-[28px] sm:leading-[34px] font-bold tracking-[-0.4px] text-[#121316]">
            Calothrix
          </h1>
          <p className="font-body text-[13px] leading-[18px] font-medium text-[#525866]">
            For Those Who Don&apos;t Just Dream.
          </p>
        </div>
      </div>

      {/* Rising Tri-Color Macro Pillars (Full Mobile Width) */}
      <div
        className="pointer-events-none select-none absolute bottom-0 inset-x-0 flex justify-center"
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 360 170"
          className="w-full max-w-md h-auto"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <linearGradient id="splashLimePillar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#CEF05A" />
              <stop offset="100%" stopColor="#B6DF35" />
            </linearGradient>
            <linearGradient id="splashCoralPillar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF816B" />
              <stop offset="100%" stopColor="#F75E45" />
            </linearGradient>
            <linearGradient id="splashSkyPillar" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#69CAFA" />
              <stop offset="100%" stopColor="#40B2EE" />
            </linearGradient>
          </defs>

          {/* Blue Pillar (Shortest) */}
          <rect x="20" y="96" width="88" height="120" rx="44" fill="url(#splashSkyPillar)" />

          {/* Coral Pillar (Middle) */}
          <rect x="136" y="56" width="88" height="160" rx="44" fill="url(#splashCoralPillar)" />

          {/* Lime-Yellow Pillar (Tallest) */}
          <rect x="252" y="16" width="88" height="200" rx="44" fill="url(#splashLimePillar)" />
        </svg>
      </div>
    </motion.div>
  );
}
