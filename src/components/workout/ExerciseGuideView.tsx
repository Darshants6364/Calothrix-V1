import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  ChevronRight,
  Dumbbell,
  Pause,
  Play,
} from 'lucide-react';
import { useAndroidBackHandler, useCalothrix } from '../../context/CalothrixContext';
import {
  getAlternativeExercises,
  resolveExerciseGuide,
  type ExerciseMovementVisual,
} from '../../data/exerciseGuideData';

export interface ExerciseSwitcherItem {
  name: string;
  setsReps?: string;
  muscleGroup?: string;
}

interface ExerciseGuideViewProps {
  initialExerciseName: string;
  setsRepsOverride?: string;
  muscleGroupOverride?: string;
  dayExercises?: ExerciseSwitcherItem[];
  contextLabel?: string;
  onBack: () => void;
  onShowToast?: (msg: string) => void;
}

const SAVED_EXERCISES_STORAGE_KEY = 'calothrix_saved_exercises_v1';

function getSavedExercisesStorageKey(userId: string | null): string {
  return userId ? `${SAVED_EXERCISES_STORAGE_KEY}:${userId}` : SAVED_EXERCISES_STORAGE_KEY;
}

function readSavedExercises(storageKey: string): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(storageKey);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function writeSavedExercises(storageKey: string, map: Record<string, boolean>) {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function MovementDiagramFallback({
  visual,
  isPull,
  title,
}: {
  visual: ExerciseMovementVisual;
  isPull: boolean;
  title: string;
}) {
  // Clean 2-phase vector posture illustration when raster frame isn't bundled for custom/extended lifts
  const pose = useMemo(() => {
    switch (visual) {
      case 'press':
        return {
          barY: isPull ? 104 : 66,
          elbowAngle: isPull ? 'M118 112 L96 126 L92 104' : 'M118 112 L96 92 L92 66',
          elbowAngleR: isPull ? 'M162 112 L184 126 L188 104' : 'M162 112 L184 92 L188 66',
          bench: true,
        };
      case 'fly':
        return {
          barY: isPull ? 74 : 114,
          elbowAngle: isPull ? 'M122 104 L112 88 L128 74' : 'M122 104 L92 110 L76 114',
          elbowAngleR: isPull ? 'M158 104 L168 88 L152 74' : 'M158 104 L188 110 L204 114',
          bench: true,
        };
      case 'squat':
      case 'hinge':
        return {
          barY: isPull ? 112 : 76,
          elbowAngle: isPull ? 'M124 88 L112 104 L110 118' : 'M124 68 L112 84 L110 96',
          elbowAngleR: isPull ? 'M156 88 L168 104 L170 118' : 'M156 68 L168 84 L170 96',
          bench: false,
        };
      default:
        return {
          barY: isPull ? 92 : 128,
          elbowAngle: isPull ? 'M122 96 L104 88 L108 92' : 'M122 96 L108 116 L108 128',
          elbowAngleR: isPull ? 'M158 96 L176 88 L172 92' : 'M158 96 L172 116 L172 128',
          bench: false,
        };
    }
  }, [visual, isPull]);

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-surface-container-low via-surface to-surface-container px-6 select-none">
      <svg
        viewBox="0 0 280 180"
        className="w-full max-w-[260px] h-auto"
        role="img"
        aria-label={`${title} ${isPull ? 'peak contraction' : 'starting position'} posture diagram`}
      >
        {/* Subtle floor line */}
        <line
          x1="34"
          y1="148"
          x2="246"
          y2="148"
          stroke="#E2E4E9"
          strokeWidth="2"
          strokeLinecap="round"
        />

        {pose.bench && (
          <>
            <rect x="86" y="118" width="108" height="10" rx="5" fill="#D4D7DF" />
            <line x1="102" y1="128" x2="102" y2="148" stroke="#D4D7DF" strokeWidth="4" strokeLinecap="round" />
            <line x1="178" y1="128" x2="178" y2="148" stroke="#D4D7DF" strokeWidth="4" strokeLinecap="round" />
          </>
        )}

        {/* Motion arc indicator */}
        <path
          d="M 74 72 Q 140 52 206 72"
          fill="none"
          stroke={isPull ? '#147538' : '#D4D7DF'}
          strokeWidth="2"
          strokeDasharray="4 4"
        />

        {/* Head & Torso */}
        <circle cx="140" cy={visual === 'squat' || visual === 'hinge' ? (isPull ? 74 : 52) : 82} r="10" fill="#1E2025" />
        <line
          x1="140"
          y1={visual === 'squat' || visual === 'hinge' ? (isPull ? 86 : 64) : 94}
          x2="140"
          y2={visual === 'squat' || visual === 'hinge' ? (isPull ? 118 : 106) : 124}
          stroke="#1E2025"
          strokeWidth="6"
          strokeLinecap="round"
        />

        {/* Legs for standing movements */}
        {!pose.bench && (
          <>
            <path
              d={
                visual === 'squat' || visual === 'hinge'
                  ? isPull
                    ? 'M140 118 L118 128 L120 148'
                    : 'M140 106 L128 126 L126 148'
                  : 'M140 124 L124 148'
              }
              fill="none"
              stroke="#2D3038"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={
                visual === 'squat' || visual === 'hinge'
                  ? isPull
                    ? 'M140 118 L162 128 L160 148'
                    : 'M140 106 L152 126 L154 148'
                  : 'M140 124 L156 148'
              }
              fill="none"
              stroke="#2D3038"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}

        {/* Arms + Load bar */}
        <path
          d={pose.elbowAngle}
          fill="none"
          stroke={isPull ? '#147538' : '#525660'}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="transition-all duration-300"
        />
        <path
          d={pose.elbowAngleR}
          fill="none"
          stroke={isPull ? '#147538' : '#525660'}
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="transition-all duration-300"
        />

        {/* Barbell / Weight */}
        <line
          x1="78"
          y1={pose.barY}
          x2="202"
          y2={pose.barY}
          stroke="#141619"
          strokeWidth="4"
          strokeLinecap="round"
          className="transition-all duration-300"
        />
        <rect
          x="70"
          y={pose.barY - 9}
          width="8"
          height="18"
          rx="3"
          fill={isPull ? '#147538' : '#1E2025'}
          className="transition-all duration-300"
        />
        <rect
          x="202"
          y={pose.barY - 9}
          width="8"
          height="18"
          rx="3"
          fill={isPull ? '#147538' : '#1E2025'}
          className="transition-all duration-300"
        />
      </svg>
    </div>
  );
}

export function ExerciseGuideView({
  initialExerciseName,
  setsRepsOverride,
  muscleGroupOverride,
  dayExercises: _dayExercises,
  contextLabel,
  onBack,
  onShowToast,
}: ExerciseGuideViewProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [activeExerciseName, setActiveExerciseName] = useState(initialExerciseName);
  const [activeOverrides, setActiveOverrides] = useState<{
    setsReps?: string;
    muscleGroup?: string;
  }>({
    setsReps: setsRepsOverride,
    muscleGroup: muscleGroupOverride,
  });

  useEffect(() => {
    setActiveExerciseName(initialExerciseName);
    setActiveOverrides({
      setsReps: setsRepsOverride,
      muscleGroup: muscleGroupOverride,
    });
  }, [initialExerciseName, setsRepsOverride, muscleGroupOverride]);

  const { userId, userProfile } = useCalothrix();
  const savedStorageKey = getSavedExercisesStorageKey(userId);
  const [gender, setGender] = useState<'male' | 'female'>(() =>
    userProfile?.gender === 'Female' ? 'female' : 'male'
  );
  const [phase, setPhase] = useState<0 | 1>(0);
  const [playing, setPlaying] = useState(true);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [savedMap, setSavedMap] = useState<Record<string, boolean>>(() =>
    readSavedExercises(savedStorageKey)
  );

  useEffect(() => {
    setSavedMap(readSavedExercises(savedStorageKey));
  }, [savedStorageKey]);

  const guide = useMemo(
    () => resolveExerciseGuide(activeExerciseName, activeOverrides),
    [activeExerciseName, activeOverrides]
  );

  const alternatives = useMemo(
    () => getAlternativeExercises(guide.title, 3),
    [guide.title]
  );

  useAndroidBackHandler(
    true,
    () => {
      onBack();
      return true;
    },
    10
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack]);

  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(() => {
      setPhase((prev) => (prev === 0 ? 1 : 0));
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [playing, phase]);

  const handleSelectExercise = (
    name: string,
    overrides?: { setsReps?: string; muscleGroup?: string }
  ) => {
    setActiveExerciseName(name);
    setActiveOverrides(overrides ?? {});
    setPhase(0);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const isSaved = Boolean(savedMap[guide.title.toLowerCase()]);

  const handleToggleBookmark = () => {
    const key = guide.title.toLowerCase();
    const next = { ...savedMap, [key]: !isSaved };
    setSavedMap(next);
    writeSavedExercises(savedStorageKey, next);
    onShowToast?.(
      !isSaved ? `Saved ${guide.title} to your guides` : `Removed ${guide.title} from saved guides`
    );
  };

  const primaryMedia = gender === 'female' ? guide.female : guide.male;
  const fallbackMedia = gender === 'female' ? guide.male : guide.female;
  const isMediaValid = (m?: { start: string; pull: string }) =>
    Boolean(m?.start && m?.pull) && !failedUrls[m!.start] && !failedUrls[m!.pull];

  const activeMedia = isMediaValid(primaryMedia)
    ? primaryMedia
    : isMediaValid(fallbackMedia)
    ? fallbackMedia
    : undefined;
  const hasWorkingMedia = Boolean(activeMedia);

  const isPull = phase === 1;
  const phase2ShortLabel =
    guide.movementVisual === 'press' || guide.movementVisual === 'squat'
      ? 'Lower'
      : guide.movementVisual === 'hinge'
      ? 'Hinge'
      : guide.movementVisual === 'fly' ||
        guide.movementVisual === 'curl' ||
        guide.movementVisual === 'extension'
      ? 'Squeeze'
      : guide.movementVisual === 'raise' || guide.movementVisual === 'core'
      ? 'Peak'
      : 'Pull';

  return (
    <div
      ref={scrollContainerRef}
      className="min-h-[100dvh] bg-surface lg:bg-surface-container-low text-on-surface flex flex-col overflow-x-clip"
    >
      <div className="w-full max-w-md lg:max-w-5xl mx-auto flex-1 flex flex-col bg-surface lg:my-4 lg:rounded-3xl lg:border lg:border-outline-variant/70 lg:shadow-[0_4px_20px_rgba(20,22,25,0.05)] lg:overflow-hidden">
        {/* Contextual Header */}
        <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2.5 flex items-center gap-3 border-b border-outline-variant/60">
          <button
            type="button"
            onClick={onBack}
            aria-label={contextLabel ? `Back to ${contextLabel}` : 'Back to workout'}
            className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-transform shrink-0"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>

          <div className="flex-1 min-w-0">
            <h1 className="font-headline text-[20px] leading-[26px] font-semibold text-on-surface truncate">
              {guide.title}
            </h1>
            <p className="font-body text-[14px] leading-[20px] text-on-surface-variant truncate">
              {guide.subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={handleToggleBookmark}
            aria-label={isSaved ? 'Remove saved exercise' : 'Save exercise'}
            aria-pressed={isSaved}
            className={`w-11 h-11 rounded-full border flex items-center justify-center active:scale-95 transition-all shrink-0 ${
              isSaved
                ? 'border-brand-green/40 bg-brand-green-soft text-brand-green hover:bg-brand-green-soft/80'
                : 'border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
            }`}
          >
            <Bookmark
              className="w-5 h-5"
              fill={isSaved ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          </button>
        </header>

        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-5">
          {/* Main 2-col Desktop / 1-col Mobile Content Grid */}
          <div className="flex flex-col lg:grid lg:grid-cols-12 gap-5 lg:gap-7 items-start">
            {/* Left Column: Demonstration Player & Timeline */}
            <div className="w-full lg:col-span-6 flex flex-col gap-4 lg:sticky lg:top-24">
              <section aria-label="Exercise demonstration" className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  {contextLabel ? (
                    <span className="font-label text-xs font-medium text-on-surface-variant truncate">
                      {contextLabel}
                    </span>
                  ) : (
                    <span />
                  )}

                  <div
                    className="inline-flex items-center rounded-full bg-surface-container-low p-0.5 border border-outline-variant shrink-0"
                    role="tablist"
                    aria-label="Demonstrator"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={gender === 'male'}
                      onClick={() => setGender('male')}
                      className={`relative min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-full font-label text-xs leading-[14px] font-semibold transition-colors ${
                        gender === 'male'
                          ? 'bg-primary text-on-primary'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      Male
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={gender === 'female'}
                      onClick={() => setGender('female')}
                      className={`relative min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-full font-label text-xs leading-[14px] font-semibold transition-colors ${
                        gender === 'female'
                          ? 'bg-primary text-on-primary'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      Female
                    </button>
                  </div>
                </div>

                {/* Media Viewport */}
                <div className="relative w-full aspect-[4/3] rounded-[20px] overflow-hidden bg-surface-container-low border border-outline-variant">
                  {hasWorkingMedia && activeMedia ? (
                    <>
                      <img
                        src={activeMedia.start}
                        alt={`${guide.title} starting position (${gender})`}
                        loading="eager"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedUrls((prev) => ({ ...prev, [activeMedia.start]: true }))
                        }
                        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
                          isPull ? 'opacity-0' : 'opacity-100'
                        }`}
                      />
                      <img
                        src={activeMedia.pull}
                        alt={`${guide.title} peak contraction (${gender})`}
                        loading="eager"
                        decoding="async"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedUrls((prev) => ({ ...prev, [activeMedia.pull]: true }))
                        }
                        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
                          isPull ? 'opacity-100' : 'opacity-0'
                        }`}
                      />
                    </>
                  ) : (
                    <MovementDiagramFallback
                      visual={guide.movementVisual}
                      isPull={isPull}
                      title={guide.title}
                    />
                  )}

                  {/* Top-left Phase Indicator */}
                  <div className="absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary/85 text-on-primary backdrop-blur-sm">
                    <span
                      className={`w-2 h-2 rounded-full transition-colors ${
                        isPull ? 'bg-brand-green-soft' : 'bg-on-primary/70'
                      }`}
                    />
                    <span className="font-label text-[11px] leading-[14px] font-medium">
                      {isPull ? guide.phase2 : guide.phase1}
                    </span>
                  </div>

                  {/* Bottom-left Small Calothrix Brand Mark */}
                  <div className="absolute bottom-3 left-3 z-10 px-2.5 py-1 rounded-md bg-primary/75 text-on-primary backdrop-blur-sm">
                    <span className="font-headline text-[11px] leading-[14px] font-semibold tracking-tight">
                      Calothrix
                    </span>
                  </div>

                  {/* Bottom-right Play/Pause Overlay Button */}
                  <button
                    type="button"
                    onClick={() => setPlaying((p) => !p)}
                    aria-label={playing ? 'Pause demonstration' : 'Play demonstration'}
                    className="absolute bottom-3 right-3 z-10 w-11 h-11 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-md hover:bg-secondary active:scale-95 transition-transform"
                  >
                    {playing ? (
                      <Pause className="w-5 h-5" aria-hidden="true" />
                    ) : (
                      <Play className="w-5 h-5 ml-0.5" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {/* Phase Scrubber / Timeline Controls */}
                <div className="rounded-2xl bg-surface-container-low border border-outline-variant px-3.5 py-1.5 flex items-center gap-3">
                  <span className="font-mono text-xs font-semibold text-on-surface-variant tabular-nums shrink-0">
                    {isPull ? '0:03 / 0:04' : '0:01 / 0:04'}
                  </span>
                  <div className="flex-1 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPhase(0)}
                      aria-label={`Jump to ${guide.phase1}`}
                      className="min-h-[44px] py-2 flex items-center"
                    >
                      <span
                        className={`w-full h-2.5 rounded-full transition-colors ${
                          !isPull ? 'bg-primary' : 'bg-surface-container-highest hover:bg-on-surface-variant/40'
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhase(1)}
                      aria-label={`Jump to ${guide.phase2}`}
                      className="min-h-[44px] py-2 flex items-center"
                    >
                      <span
                        className={`w-full h-2.5 rounded-full transition-colors ${
                          isPull ? 'bg-primary' : 'bg-surface-container-highest hover:bg-on-surface-variant/40'
                        }`}
                      />
                    </button>
                  </div>
                  <span className="font-label text-[11px] font-semibold text-on-surface shrink-0">
                    {isPull ? phase2ShortLabel : 'Start'}
                  </span>
                </div>
              </section>

              {/* Target Muscles & Quick Specs */}
              <section aria-label="Muscles and equipment" className="flex flex-col gap-3">
                <div className="flex items-center flex-wrap gap-1.5">
                  <span className="font-label text-xs font-semibold text-on-surface-variant mr-1">
                    Muscles hit:
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {guide.muscles.map((muscle) => (
                      <span
                        key={muscle}
                        className="px-2.5 py-1 rounded-md bg-brand-green-soft text-brand-green border border-brand-green/20 font-label text-xs font-semibold"
                      >
                        {muscle}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-3 flex flex-col gap-0.5">
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      Equipment
                    </span>
                    <span className="font-title text-[15px] leading-[20px] font-semibold text-on-surface truncate">
                      {guide.equipment}
                    </span>
                  </div>
                  <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-3 flex flex-col gap-0.5">
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      Target
                    </span>
                    <span className="font-title text-[15px] leading-[20px] font-semibold text-on-surface tabular-nums truncate">
                      {guide.target}
                    </span>
                  </div>
                  <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-3 flex flex-col gap-0.5">
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      Level
                    </span>
                    <span className="font-title text-[15px] leading-[20px] font-semibold text-on-surface truncate">
                      {guide.level}
                    </span>
                  </div>
                </div>
              </section>
            </div>

            {/* Right Column: Alternative Exercises */}
            <div className="w-full lg:col-span-6 flex flex-col gap-5">
              {/* Alternative Exercises */}
              <section aria-label="Alternative exercises" className="flex flex-col gap-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="font-title text-[17px] leading-[22px] font-semibold text-on-surface">
                    Alternative exercises
                  </h2>
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    Tap to preview
                  </span>
                </div>

                <div className="flex flex-col gap-2">
                  {alternatives.map((alt) => {
                    const preferredThumb =
                      gender === 'female' ? alt.thumbFemale : alt.thumbMale;
                    const alternateThumb =
                      gender === 'female' ? alt.thumbMale : alt.thumbFemale;
                    const thumb =
                      preferredThumb && !failedUrls[preferredThumb]
                        ? preferredThumb
                        : alternateThumb && !failedUrls[alternateThumb]
                        ? alternateThumb
                        : undefined;
                    const showThumb = Boolean(thumb);
                    return (
                      <button
                        key={alt.key}
                        type="button"
                        onClick={() => handleSelectExercise(alt.title)}
                        className="w-full text-left rounded-[20px] border border-outline-variant bg-surface p-3 flex items-center gap-3 hover:bg-surface-container-low active:scale-[0.99] transition-all"
                      >
                        {showThumb && thumb ? (
                          <img
                            src={thumb}
                            alt={alt.title}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedUrls((prev) => ({ ...prev, [thumb]: true }))
                            }
                            className="w-14 h-11 rounded-lg object-cover bg-surface-container-low shrink-0"
                          />
                        ) : (
                          <span className="w-14 h-11 rounded-lg bg-surface-container-low border border-outline-variant/60 flex items-center justify-center text-on-surface-variant shrink-0">
                            <Dumbbell className="w-5 h-5" aria-hidden="true" />
                          </span>
                        )}

                        <div className="flex-1 min-w-0">
                          <p className="font-title text-[15px] leading-[20px] font-semibold text-on-surface truncate">
                            {alt.title}
                          </p>
                          <p className="font-body text-[13px] leading-[18px] text-on-surface-variant truncate">
                            {alt.subtitle}
                          </p>
                        </div>

                        <ChevronRight
                          className="w-5 h-5 text-on-surface-variant shrink-0"
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
