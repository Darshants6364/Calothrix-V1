import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Flame,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Timer,
  Zap,
} from 'lucide-react';
import { useAndroidBackHandler, useCalothrix } from '../../context/CalothrixContext';

interface HIITWorkoutViewProps {
  onBack: () => void;
  onFinished?: () => void;
}

interface HIITPreset {
  id: string;
  title: string;
  badge: string;
  description: string;
  workSec: number;
  restSec: number;
  rounds: number;
  exercises: string[];
}

const HIIT_PRESETS: HIITPreset[] = [
  {
    id: 'tabata',
    title: 'Classic Tabata',
    badge: 'High Burn',
    description: 'Explosive 20s bursts with quick 10s recovery',
    workSec: 20,
    restSec: 10,
    rounds: 8,
    exercises: ['Burpees', 'Jump squats', 'Mountain climbers', 'High knees'],
  },
  {
    id: 'athletic-40-20',
    title: 'Athletic 40/20',
    badge: 'Conditioning',
    description: 'Sustained 40s intervals for aerobic power',
    workSec: 40,
    restSec: 20,
    rounds: 10,
    exercises: ['Jump squats', 'Push-up shoulder taps', 'Speed skaters', 'Mountain climbers', 'Plank jacks'],
  },
  {
    id: 'fat-burn-30-30',
    title: 'Fat-Burn 30/30',
    badge: 'Balanced',
    description: '1:1 work-to-rest intervals for steady intensity',
    workSec: 30,
    restSec: 30,
    rounds: 10,
    exercises: ['High knees', 'Alternating jump lunges', 'Burpees', 'Plank jacks', 'Shadow boxing'],
  },
  {
    id: 'emom-circuit',
    title: 'EMOM 45/15',
    badge: 'Core & Engine',
    description: '45s focused effort + 15s transition every minute',
    workSec: 45,
    restSec: 15,
    rounds: 8,
    exercises: ['Mountain climbers', 'Jump squats', 'Push-up shoulder taps', 'Bicycle crunches'],
  },
];

const HIIT_EXERCISE_POOL = [
  'Burpees',
  'Jump squats',
  'Mountain climbers',
  'High knees',
  'Speed skaters',
  'Plank jacks',
  'Alternating jump lunges',
  'Push-up shoulder taps',
  'Bicycle crunches',
  'Shadow boxing',
];

type TimerPhase = 'prep' | 'work' | 'rest';

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.ceil(sec));
  const mins = Math.floor(safe / 60);
  const rem = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

type WebkitAudioWindow = Window & { webkitAudioContext?: typeof AudioContext };

function getOrCreateAudioContext(ref: React.MutableRefObject<AudioContext | null>): AudioContext | null {
  try {
    if (ref.current && ref.current.state !== 'closed') return ref.current;
    const AudioCtx = window.AudioContext || (window as unknown as WebkitAudioWindow).webkitAudioContext;
    if (!AudioCtx) return null;
    ref.current = new AudioCtx();
    return ref.current;
  } catch {
    return null;
  }
}

function unlockAudioContext(ref: React.MutableRefObject<AudioContext | null>) {
  const ctx = getOrCreateAudioContext(ref);
  if (ctx && ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
}

function playBeep(ref: React.MutableRefObject<AudioContext | null>, freq = 880, durationMs = 120) {
  try {
    const ctx = getOrCreateAudioContext(ref);
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.value = 0.08;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationMs / 1000);
  } catch {
    // Ignore blocked audio contexts cleanly
  }
}

export function HIITWorkoutView({ onBack, onFinished }: HIITWorkoutViewProps) {
  const { userProfile, latestWeight, selectedDateISO, logWorkoutSession } = useCalothrix();

  const [selectedPresetId, setSelectedPresetId] = useState<string>(HIIT_PRESETS[0].id);
  const [workSec, setWorkSec] = useState<number>(HIIT_PRESETS[0].workSec);
  const [restSec, setRestSec] = useState<number>(HIIT_PRESETS[0].restSec);
  const [rounds, setRounds] = useState<number>(HIIT_PRESETS[0].rounds);
  const [selectedExercises, setSelectedExercises] = useState<string[]>(HIIT_PRESETS[0].exercises);

  const [mode, setMode] = useState<'setup' | 'running' | 'completed'>('setup');
  const [phase, setPhase] = useState<TimerPhase>('prep');
  const [currentRound, setCurrentRound] = useState<number>(1);
  const [paused, setPaused] = useState<boolean>(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(5);
  const [elapsedTotalSec, setElapsedTotalSec] = useState<number>(0);

  // Completion stats
  const [summaryStats, setSummaryStats] = useState<{
    title: string;
    minutes: number;
    caloriesBurned: number;
    roundsDone: number;
  } | null>(null);

  const weightKg = Math.max(35, Math.min(200, latestWeight ?? 70));
  const soundEnabled = userProfile.restTimerSound !== false;

  // Date.now()-anchored refs so screen lock / backgrounding preserves accuracy
  const phaseEndMsRef = useRef<number>(0);
  const remainingPausedMsRef = useRef<number>(5000);
  const sessionStartMsRef = useRef<number>(0);
  const pausedAccumMsRef = useRef<number>(0);
  const pauseStartedMsRef = useRef<number | null>(null);
  const phaseRef = useRef<TimerPhase>(phase);
  phaseRef.current = phase;
  const roundRef = useRef<number>(currentRound);
  roundRef.current = currentRound;
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  const activePreset = useMemo(
    () => HIIT_PRESETS.find((p) => p.id === selectedPresetId) ?? HIIT_PRESETS[0],
    [selectedPresetId]
  );

  const totalPlannedSec = useMemo(
    () => rounds * workSec + Math.max(0, rounds - 1) * restSec,
    [rounds, workSec, restSec]
  );

  const estTotalCalories = useMemo(() => {
    const met = 10.5;
    return Math.max(15, Math.round((met * weightKg * 3.5) / 200 * (totalPlannedSec / 60)));
  }, [weightKg, totalPlannedSec]);

  const finishAndSave = useCallback(
    (roundsCompleted: number) => {
      const now = Date.now();
      const extraPaused =
        pauseStartedMsRef.current !== null ? now - pauseStartedMsRef.current : 0;
      const totalActiveMs = Math.max(
        1000,
        now - sessionStartMsRef.current - pausedAccumMsRef.current - extraPaused
      );
      const mins = Math.max(1, Math.round(totalActiveMs / 60_000));
      const met = 10.5;
      const kcal = Math.max(10, Math.round(((met * weightKg * 3.5) / 200) * Math.max(1, totalActiveMs / 60_000)));
      const roundsCount = Math.max(1, roundsCompleted);

      logWorkoutSession({
        name: `${activePreset.title} HIIT`,
        muscleGroup: 'HIIT Conditioning · Full Body',
        setsReps: `${roundsCount} rounds · ${workSec}s/${restSec}s`,
        minutes: mins,
        caloriesBurned: kcal,
        dateISO: selectedDateISO,
      });

      setSummaryStats({
        title: `${activePreset.title} HIIT`,
        minutes: mins,
        caloriesBurned: kcal,
        roundsDone: roundsCount,
      });
      setMode('completed');
    },
    [activePreset.title, logWorkoutSession, restSec, selectedDateISO, weightKg, workSec]
  );

  const advancePhase = useCallback(() => {
    const currPhase = phaseRef.current;
    const currRound = roundRef.current;

    if (currPhase === 'prep') {
      if (soundEnabled) playBeep(audioCtxRef, 980, 140);
      setPhase('work');
      phaseRef.current = 'work';
      phaseEndMsRef.current = Date.now() + workSec * 1000;
      setSecondsLeft(workSec);
      return;
    }

    if (currPhase === 'work') {
      if (currRound >= rounds) {
        if (soundEnabled) playBeep(audioCtxRef, 1120, 220);
        finishAndSave(rounds);
        return;
      }
      if (restSec > 0) {
        if (soundEnabled) playBeep(audioCtxRef, 620, 130);
        setPhase('rest');
        phaseRef.current = 'rest';
        phaseEndMsRef.current = Date.now() + restSec * 1000;
        setSecondsLeft(restSec);
      } else {
        if (soundEnabled) playBeep(audioCtxRef, 980, 140);
        const nextRound = currRound + 1;
        setCurrentRound(nextRound);
        roundRef.current = nextRound;
        setPhase('work');
        phaseRef.current = 'work';
        phaseEndMsRef.current = Date.now() + workSec * 1000;
        setSecondsLeft(workSec);
      }
      return;
    }

    // rest -> next work round
    if (soundEnabled) playBeep(audioCtxRef, 980, 140);
    const nextRound = currRound + 1;
    setCurrentRound(nextRound);
    roundRef.current = nextRound;
    setPhase('work');
    phaseRef.current = 'work';
    phaseEndMsRef.current = Date.now() + workSec * 1000;
    setSecondsLeft(workSec);
  }, [finishAndSave, restSec, rounds, soundEnabled, workSec]);

  const syncTimer = useCallback(() => {
    const now = Date.now();
    const totalMs = Math.max(0, now - sessionStartMsRef.current - pausedAccumMsRef.current);
    setElapsedTotalSec(Math.floor(totalMs / 1000));

    const remMs = phaseEndMsRef.current - now;
    if (remMs <= 0) {
      advancePhase();
      return;
    }
    setSecondsLeft(Math.ceil(remMs / 1000));
  }, [advancePhase]);

  useEffect(() => {
    if (mode !== 'running' || paused) return;
    syncTimer();
    const id = window.setInterval(syncTimer, 250);
    const onVis = () => {
      if (document.visibilityState === 'visible') {
        syncTimer();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [mode, paused, syncTimer]);

  useAndroidBackHandler(true, () => {
    if (mode === 'running') {
      setMode('setup');
      setPaused(false);
      return true;
    }
    if (mode === 'completed') {
      (onFinished ?? onBack)();
      return true;
    }
    onBack();
    return true;
  });

  const handleSelectPreset = (preset: HIITPreset) => {
    setSelectedPresetId(preset.id);
    setWorkSec(preset.workSec);
    setRestSec(preset.restSec);
    setRounds(preset.rounds);
    setSelectedExercises(preset.exercises);
  };

  const handleToggleExercise = (name: string) => {
    setSelectedExercises((prev) => {
      if (prev.includes(name)) {
        if (prev.length <= 1) return prev;
        return prev.filter((item) => item !== name);
      }
      return [...prev, name];
    });
  };

  const handleStartHIIT = () => {
    if (soundEnabled) unlockAudioContext(audioCtxRef);
    const now = Date.now();
    sessionStartMsRef.current = now;
    pausedAccumMsRef.current = 0;
    pauseStartedMsRef.current = null;
    phaseRef.current = 'prep';
    roundRef.current = 1;
    phaseEndMsRef.current = now + 5000;
    remainingPausedMsRef.current = 5000;
    setPhase('prep');
    setCurrentRound(1);
    setSecondsLeft(5);
    setElapsedTotalSec(0);
    setPaused(false);
    setMode('running');
  };

  const handleTogglePause = () => {
    if (soundEnabled) unlockAudioContext(audioCtxRef);
    const now = Date.now();
    if (!paused) {
      remainingPausedMsRef.current = Math.max(0, phaseEndMsRef.current - now);
      pauseStartedMsRef.current = now;
      setPaused(true);
    } else {
      if (pauseStartedMsRef.current !== null) {
        pausedAccumMsRef.current += now - pauseStartedMsRef.current;
        pauseStartedMsRef.current = null;
      }
      phaseEndMsRef.current = now + remainingPausedMsRef.current;
      setPaused(false);
    }
  };

  const activeList = selectedExercises.length > 0 ? selectedExercises : ['Burpees'];
  const currentExercise = activeList[(currentRound - 1) % activeList.length];
  const nextExercise = activeList[currentRound % activeList.length];

  if (mode === 'completed' && summaryStats) {
    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
        <div className="min-h-[100dvh] w-full max-w-md lg:max-w-2xl mx-auto px-4 sm:px-5 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col justify-between gap-6">
          <div />
          <div className="rounded-3xl bg-surface border border-outline-variant p-6 text-center flex flex-col items-center gap-4 shadow-sm">
            <span className="w-14 h-14 rounded-full bg-[#141619] text-white flex items-center justify-center">
              <Check className="w-7 h-7" strokeWidth={2.5} aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <span className="font-label text-xs font-semibold uppercase tracking-wider text-brand-green">
                HIIT Completed
              </span>
              <h1 className="font-headline text-2xl font-bold text-on-surface">
                {summaryStats.title}
              </h1>
            </div>

            <div className="w-full grid grid-cols-3 gap-2.5 pt-2">
              <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-3 flex flex-col items-center">
                <span className="font-headline text-xl font-bold text-on-surface tabular-nums">
                  {summaryStats.roundsDone}
                </span>
                <span className="font-label text-[11px] text-on-surface-variant">Rounds</span>
              </div>
              <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-3 flex flex-col items-center">
                <span className="font-headline text-xl font-bold text-on-surface tabular-nums">
                  {summaryStats.minutes} min
                </span>
                <span className="font-label text-[11px] text-on-surface-variant">Duration</span>
              </div>
              <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-3 flex flex-col items-center">
                <span className="font-headline text-xl font-bold text-brand-coral tabular-nums">
                  {summaryStats.caloriesBurned}
                </span>
                <span className="font-label text-[11px] text-on-surface-variant">kcal burn</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onFinished ?? onBack}
            className="w-full min-h-[52px] rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.98] transition-all"
          >
            Back to Workout
          </button>
        </div>
      </div>
    );
  }

  if (mode === 'running') {
    const phaseTotalSec =
      phase === 'prep' ? 5 : phase === 'work' ? workSec : Math.max(1, restSec);
    const ringCircumference = 2 * Math.PI * 84;
    const progress = Math.max(0, Math.min(1, secondsLeft / Math.max(1, phaseTotalSec)));
    const dashOffset = ringCircumference * (1 - progress);
    const phaseColor =
      phase === 'work' ? '#C2E846' : phase === 'rest' ? '#54BEF7' : '#FC7059';
    const phaseTitle =
      phase === 'prep' ? 'Get Ready' : phase === 'work' ? 'Work' : 'Rest';

    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-[#0E1116] text-white flex flex-col">
        <div className="min-h-[100dvh] w-full max-w-md lg:max-w-2xl mx-auto flex flex-col justify-between px-4 sm:px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] gap-5">
          {/* Header */}
          <header className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('setup');
                setPaused(false);
              }}
              aria-label="Exit HIIT timer"
              className="w-10 h-10 rounded-full bg-[#202328] border border-[#2C3038] flex items-center justify-center text-white active:scale-95 transition-transform"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex flex-col items-center">
              <span className="font-title text-sm font-semibold text-white">
                {activePreset.title}
              </span>
              <span className="font-mono text-xs text-[#A1A6B0] tabular-nums">
                Round {currentRound} / {rounds}
              </span>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#202328] border border-[#2C3038] font-mono text-xs font-semibold text-white tabular-nums">
              {formatClock(elapsedTotalSec)}
            </span>
          </header>

          {/* Timer Ring Centerpiece */}
          <div className="flex flex-col items-center text-center gap-5 my-auto">
            <span
              className="px-3.5 py-1 rounded-full font-label text-xs font-bold uppercase tracking-wider text-[#121316]"
              style={{ backgroundColor: phaseColor }}
            >
              {phaseTitle}
            </span>

            <div className="relative w-52 h-52 sm:w-56 sm:h-56 flex items-center justify-center">
              <svg viewBox="0 0 192 192" className="w-full h-full -rotate-90" aria-hidden="true">
                <circle
                  cx="96"
                  cy="96"
                  r="84"
                  fill="none"
                  stroke="#202328"
                  strokeWidth="12"
                />
                <circle
                  cx="96"
                  cy="96"
                  r="84"
                  fill="none"
                  stroke={phaseColor}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={dashOffset}
                  className="transition-all duration-200"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-[56px] leading-none font-bold text-white tabular-nums">
                  {secondsLeft}
                </span>
                <span className="font-label text-xs text-[#A1A6B0] mt-2">
                  seconds left
                </span>
              </div>
            </div>

            <div className="flex flex-col items-center gap-1 max-w-xs">
              <h2 className="font-headline text-2xl font-bold text-white">
                {phase === 'rest' ? 'Recover & Breathe' : currentExercise}
              </h2>
              {currentRound < rounds && (
                <p className="font-body text-xs text-[#A1A6B0]">
                  Up next: <span className="text-white font-semibold">{nextExercise}</span>
                </p>
              )}
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-col gap-2.5">
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={handleTogglePause}
                className="col-span-2 min-h-[52px] rounded-full bg-[#C2E846] text-[#121316] font-label text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
              >
                {paused ? (
                  <>
                    <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>Resume</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>Pause</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={advancePhase}
                aria-label="Skip interval"
                className="min-h-[52px] rounded-full bg-[#202328] border border-[#2C3038] text-white font-label text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-[#2A2D34] active:scale-[0.98] transition-all"
              >
                <SkipForward className="w-4 h-4" aria-hidden="true" />
                <span>Next</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => finishAndSave(currentRound)}
              className="w-full min-h-[44px] rounded-full border border-[#2C3038] bg-[#191B1F] text-[#FC7059] font-label text-xs font-semibold hover:bg-[#202328] transition-colors"
            >
              Finish &amp; log HIIT ({currentRound} {currentRound === 1 ? 'round' : 'rounds'})
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative">
        {/* Sticky Header */}
        <header className="sticky top-0 z-20 bg-surface/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2.5 flex items-center justify-between gap-2 border-b border-outline-variant/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to Workout"
              className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <h1 className="font-headline text-[20px] sm:text-[22px] leading-6 font-bold text-on-surface truncate">
              HIIT Conditioning
            </h1>
          </div>

          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#141619] text-white font-label text-[11px] font-semibold shrink-0">
            <Zap className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            <span>Intervals</span>
          </span>
        </header>

        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-5">
          {/* Summary Banner */}
          <section className="rounded-3xl bg-[#141619] text-white p-4 sm:p-5 flex items-center justify-between gap-3">
            <div className="flex flex-col gap-1 min-w-0">
              <span className="font-label text-[11px] font-semibold uppercase tracking-wider text-white/75">
                {activePreset.title}
              </span>
              <span className="font-headline text-2xl font-bold text-white tabular-nums">
                {formatClock(totalPlannedSec)} total
              </span>
              <span className="font-body text-xs text-white/75">
                {rounds} rounds · {workSec}s work / {restSec}s rest
              </span>
            </div>

            <div className="flex flex-col items-end shrink-0 rounded-2xl bg-white/10 px-3.5 py-2.5">
              <span className="inline-flex items-center gap-1 font-headline text-lg font-bold text-brand-coral tabular-nums">
                <Flame className="w-4 h-4 fill-current" aria-hidden="true" />~{estTotalCalories}
              </span>
              <span className="font-label text-[11px] text-white/70">est. kcal</span>
            </div>
          </section>

          {/* Interval Presets */}
          <section aria-label="HIIT protocols" className="flex flex-col gap-2">
            <h2 className="font-title text-base font-semibold text-on-surface">
              Choose protocol
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {HIIT_PRESETS.map((preset) => {
                const selected = preset.id === selectedPresetId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => handleSelectPreset(preset)}
                    className={`rounded-2xl p-3.5 text-left border transition-all flex flex-col gap-1 ${
                      selected
                        ? 'border-primary bg-surface shadow-xs ring-1 ring-primary'
                        : 'border-outline-variant bg-surface hover:bg-surface-container-low'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-title text-sm font-semibold text-on-surface">
                        {preset.title}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-label text-[10px] font-semibold ${
                          selected
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container-low text-on-surface-variant'
                        }`}
                      >
                        {preset.badge}
                      </span>
                    </div>
                    <p className="font-body text-xs text-on-surface-variant">
                      {preset.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Custom Work / Rest / Rounds Steppers */}
          <section aria-label="Interval timing" className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <h2 className="font-title text-base font-semibold text-on-surface">
                Customize timing
              </h2>
              <button
                type="button"
                onClick={() => handleSelectPreset(activePreset)}
                className="inline-flex items-center gap-1 font-label text-xs font-medium text-on-surface-variant hover:text-on-surface"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset</span>
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {[
                {
                  label: 'Work',
                  value: `${workSec}s`,
                  onMinus: () => setWorkSec((v) => Math.max(10, v - 5)),
                  onPlus: () => setWorkSec((v) => Math.min(90, v + 5)),
                },
                {
                  label: 'Rest',
                  value: `${restSec}s`,
                  onMinus: () => setRestSec((v) => Math.max(0, v - 5)),
                  onPlus: () => setRestSec((v) => Math.min(60, v + 5)),
                },
                {
                  label: 'Rounds',
                  value: String(rounds),
                  onMinus: () => setRounds((v) => Math.max(2, v - 1)),
                  onPlus: () => setRounds((v) => Math.min(20, v + 1)),
                },
              ].map((ctrl) => (
                <div
                  key={ctrl.label}
                  className="rounded-2xl border border-outline-variant bg-surface p-2.5 flex flex-col items-center gap-1.5"
                >
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    {ctrl.label}
                  </span>
                  <span className="font-mono text-lg font-bold text-on-surface tabular-nums">
                    {ctrl.value}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={ctrl.onMinus}
                      aria-label={`Decrease ${ctrl.label}`}
                      className="w-10 h-10 rounded-full border border-outline-variant bg-surface-container-low flex items-center justify-center text-on-surface active:scale-95"
                    >
                      <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={ctrl.onPlus}
                      aria-label={`Increase ${ctrl.label}`}
                      className="w-10 h-10 rounded-full border border-outline-variant bg-surface-container-low flex items-center justify-center text-on-surface active:scale-95"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Circuit Movements */}
          <section aria-label="Circuit exercises" className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-title text-base font-semibold text-on-surface">
                Circuit movements
              </h2>
              <span className="font-label text-xs text-on-surface-variant">
                {selectedExercises.length} selected
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {HIIT_EXERCISE_POOL.map((move) => {
                const active = selectedExercises.includes(move);
                return (
                  <button
                    key={move}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleToggleExercise(move)}
                    className={`min-h-10 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {move}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Start Button */}
          <div className="mt-auto pt-2">
            <button
              type="button"
              onClick={handleStartHIIT}
              className="w-full min-h-[54px] rounded-full bg-primary text-on-primary font-title text-base font-bold flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all shadow-sm"
            >
              <Timer className="w-5 h-5" aria-hidden="true" />
              <span>Start HIIT Session</span>
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
