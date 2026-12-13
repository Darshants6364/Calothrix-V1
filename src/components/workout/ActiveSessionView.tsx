import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Flame,
  Minus,
  MoreHorizontal,
  Pencil,
  Plus,
  Share,
  Trophy,
  X,
} from 'lucide-react';
import type {
  CompletedMuscleGroupSummary,
  CompletedWorkoutSummary,
  TrackedExercise,
  WorkoutPlanDay,
  WorkoutPlanExercise,
} from '../../types/calothrix';
import {
  EXERCISE_CATALOG,
  groupExercisesByMuscle,
  parseSetsCount,
  type CatalogExercise,
  type MuscleCategory,
} from './exerciseCatalog';

interface ActiveSessionViewProps {
  day: WorkoutPlanDay;
  dateLabel: string;
  shortDateUpper: string;
  focusHeadline: string;
  trackedExercises: TrackedExercise[];
  onBack: () => void;
  onFinish: (summary: {
    name: string;
    muscleGroup: string;
    setsReps: string;
    minutes: number;
    caloriesBurned: number;
    completedSummary: CompletedWorkoutSummary;
  }) => void;
}

interface SessionSet {
  id: string;
  setNumber: number;
  weightKg: number;
  reps: number;
  completed: boolean;
}

interface SessionExercise {
  id: string;
  name: string;
  muscle: MuscleCategory;
  setsReps: string;
  lastTimeKg: number;
  sets: SessionSet[];
}

interface SessionMuscleGroup {
  muscle: MuscleCategory;
  exercises: SessionExercise[];
}

type SessionPhase = 'active-set' | 'rest' | 'muscle-done' | 'complete';

const DEFAULT_REST_SECONDS = 60;
const REST_RING_CIRCUMFERENCE = 402.1;

const FLEX_GROW_CLASSES: Record<number, string> = {
  1: 'flex-1',
  2: 'flex-[2]',
  3: 'flex-[3]',
  4: 'flex-[4]',
  5: 'flex-[5]',
  6: 'flex-[6]',
  7: 'flex-[7]',
  8: 'flex-[8]',
  9: 'flex-[9]',
  10: 'flex-[10]',
};

const BASELINE_WEIGHTS_KG: Record<string, number> = {
  'barbell bench press': 60,
  'incline barbell bench press': 50,
  'incline dumbbell press': 22.5,
  'flat dumbbell press': 25,
  'cable fly': 15,
  'pec deck': 45,
  'incline dumbbell fly': 14,
  'chest dips': 0,
  'push-ups': 0,
  'decline push-ups': 0,
  'weighted pull-ups': 10,
  'barbell bent-over row': 60,
  'lat pulldown': 55,
  'seated cable row': 50,
  'single-arm dumbbell row': 24,
  'chest-supported machine row': 50,
  'chest-supported dumbbell row': 20,
  'inverted rows': 0,
  'dumbbell pullover': 20,
  'overhead press': 40,
  'lateral raise': 10,
  'seated dumbbell shoulder press': 20,
  'face pulls': 20,
  'cable lateral raise': 7.5,
  'machine shoulder press': 45,
  'arnold press': 18,
  'dumbbell rear delt fly': 8,
  'pike push-ups': 0,
  'incline dumbbell curl': 14,
  'barbell bicep curl': 30,
  'hammer curl': 14,
  'cable rope curl': 22.5,
  'preacher curl machine': 25,
  'chin-ups': 0,
  'triceps pushdown': 25,
  'overhead rope extension': 20,
  'overhead triceps extension': 20,
  skullcrushers: 25,
  'dumbbell overhead extension': 20,
  'bench dips': 0,
  'diamond push-ups': 0,
  'back squat': 80,
  'romanian deadlift': 70,
  deadlift: 100,
  'leg press': 120,
  'seated leg curl': 45,
  'bulgarian split squat': 18,
  'dumbbell goblet squat': 24,
  'dumbbell romanian deadlift': 22.5,
  'standing calf raise': 60,
  'walking lunges': 0,
  'bodyweight squats': 0,
  'hip thrust': 80,
  'cable glute kickback': 15,
  'dumbbell step-ups': 16,
  'glute bridge': 0,
  'hanging leg raise': 0,
  'cable crunch': 30,
  'plank hold': 0,
  'pallof press': 15,
  'weighted russian twist': 10,
  'mountain climbers': 0,
};

function formatKg(val: number): string {
  return Number.isInteger(val) ? String(val) : val.toFixed(1);
}

function formatTimerMMSS(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatRestClock(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function parseRepsTarget(setsReps: string): number {
  const parts = setsReps.split(/[×xX]/);
  if (parts.length > 1) {
    const match = parts[1].match(/(\d+)/);
    if (match) {
      const parsed = Number(match[1]);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }
  }
  return 10;
}

function resolveBaselineWeight(
  exerciseName: string,
  trackedExercises: TrackedExercise[]
): number {
  const norm = exerciseName.trim().toLowerCase();
  const tracked = trackedExercises.find((te) => {
    const tNorm = te.name.trim().toLowerCase();
    return tNorm === norm || tNorm.includes(norm) || norm.includes(tNorm);
  });
  if (tracked) {
    const kgMatch = tracked.bestText.match(/(\d+(?:\.\d+)?)\s*kg/i);
    if (kgMatch) {
      const parsed = Number(kgMatch[1]);
      if (Number.isFinite(parsed)) return parsed;
    }
  }

  if (norm in BASELINE_WEIGHTS_KG) {
    return BASELINE_WEIGHTS_KG[norm];
  }

  const catalogMatch = EXERCISE_CATALOG.find(
    (c) => c.name.trim().toLowerCase() === norm
  );
  if (catalogMatch?.equipment === 'Bodyweight') return 0;
  if (catalogMatch?.equipment === 'Barbell') return 50;
  if (catalogMatch?.equipment === 'Machine') return 45;
  if (catalogMatch?.equipment === 'Cable') return 20;
  if (catalogMatch?.equipment === 'Dumbbell') return 16;
  return 20;
}

function buildSessionExercise(
  ex: WorkoutPlanExercise,
  muscle: MuscleCategory,
  trackedExercises: TrackedExercise[]
): SessionExercise {
  const setsCount = parseSetsCount(ex.setsReps);
  const repsTarget = parseRepsTarget(ex.setsReps);
  const lastTimeKg = resolveBaselineWeight(ex.name, trackedExercises);

  return {
    id: ex.id,
    name: ex.name,
    muscle,
    setsReps: ex.setsReps,
    lastTimeKg,
    sets: Array.from({ length: setsCount }, (_, idx) => ({
      id: `${ex.id}-set-${idx + 1}`,
      setNumber: idx + 1,
      weightKg: lastTimeKg,
      reps: repsTarget,
      completed: false,
    })),
  };
}

export function ActiveSessionView({
  day,
  dateLabel,
  shortDateUpper,
  focusHeadline,
  trackedExercises,
  onBack,
  onFinish,
}: ActiveSessionViewProps) {
  const [groups, setGroups] = useState<SessionMuscleGroup[]>(() => {
    const grouped = groupExercisesByMuscle(day.exercises);
    return grouped.map((g) => ({
      muscle: g.muscle,
      exercises: g.exercises.map((ex) =>
        buildSessionExercise(ex, g.muscle, trackedExercises)
      ),
    }));
  });

  const [groupIdx, setGroupIdx] = useState(0);
  const [exIdx, setExIdx] = useState(0);
  const [phase, setPhase] = useState<SessionPhase>('active-set');

  // Elapsed workout duration (pauses on workout complete)
  const [elapsedSec, setElapsedSec] = useState(0);

  // Rest countdown state
  const [restSeconds, setRestSeconds] = useState(DEFAULT_REST_SECONDS);
  const [restTotalSeconds, setRestTotalSeconds] = useState(DEFAULT_REST_SECONDS);
  const [restNextTarget, setRestNextTarget] = useState<{
    groupIdx: number;
    exIdx: number;
  } | null>(null);

  // Active set stepper values & optional completed-set editing
  const [editingSetId, setEditingSetId] = useState<string | null>(null);
  const [weightInput, setWeightInput] = useState<number>(0);
  const [repsInput, setRepsInput] = useState<number>(8);

  // Add-exercise sheet inside "{Muscle} done"
  const [addExerciseOpen, setAddExerciseOpen] = useState(false);

  // Share workout modal state (after workout complete)
  const [shareOpen, setShareOpen] = useState(false);
  const [shareSlideIdx, setShareSlideIdx] = useState(0);
  const [shareCaption, setShareCaption] = useState(
    'Saves as a transparent PNG · drop it on any photo'
  );
  const shareCaptionTimerRef = useRef<number | null>(null);

  const currentGroup = groups[groupIdx] ?? groups[0];
  const currentExercise =
    currentGroup?.exercises[exIdx] ?? currentGroup?.exercises[0];

  // Live session timer
  useEffect(() => {
    if (phase === 'complete') return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  // Sync stepper defaults whenever current exercise or active set changes
  const activeSet = useMemo(() => {
    if (!currentExercise) return null;
    if (editingSetId) {
      const found = currentExercise.sets.find((s) => s.id === editingSetId);
      if (found) return found;
    }
    return currentExercise.sets.find((s) => !s.completed) ?? null;
  }, [currentExercise, editingSetId]);

  useEffect(() => {
    if (!activeSet) return;
    setWeightInput(activeSet.weightKg);
    setRepsInput(activeSet.reps);
  }, [activeSet?.id]);

  // Rest countdown timer
  useEffect(() => {
    if (phase !== 'rest') return;
    if (restSeconds <= 0) {
      if (restNextTarget) {
        setGroupIdx(restNextTarget.groupIdx);
        setExIdx(restNextTarget.exIdx);
        setRestNextTarget(null);
      }
      setEditingSetId(null);
      setPhase('active-set');
      return;
    }
    const timer = window.setInterval(() => {
      setRestSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase, restSeconds, restNextTarget]);

  const flatExercises = useMemo(() => {
    const flat: Array<{
      groupIdx: number;
      exIdx: number;
      muscle: MuscleCategory;
      exercise: SessionExercise;
    }> = [];
    groups.forEach((g, gI) => {
      g.exercises.forEach((ex, eI) => {
        flat.push({ groupIdx: gI, exIdx: eI, muscle: g.muscle, exercise: ex });
      });
    });
    return flat;
  }, [groups]);

  const currentFlatIndex = flatExercises.findIndex(
    (item) => item.groupIdx === groupIdx && item.exIdx === exIdx
  );
  const nextFlatItem =
    currentFlatIndex >= 0 && currentFlatIndex < flatExercises.length - 1
      ? flatExercises[currentFlatIndex + 1]
      : null;
  const isLastExerciseInWorkout = !nextFlatItem;

  // Compute summary metrics across all exercises
  const sessionStats = useMemo(() => {
    let totalVolumeKg = 0;
    let loggedSetsCount = 0;
    let plannedSetsCount = 0;
    let exercisesWorkedCount = 0;
    let prExercisesCount = 0;
    let bestLift: { name: string; weightKg: number; reps: number; isNewPr: boolean } | null =
      null;
    const muscleSummaries: CompletedMuscleGroupSummary[] = [];

    for (const g of groups) {
      let groupCompletedExercises = 0;
      for (const ex of g.exercises) {
        plannedSetsCount += ex.sets.length;
        const doneSets = ex.sets.filter((s) => s.completed);
        let exHitPr = false;
        if (doneSets.length > 0) {
          exercisesWorkedCount += 1;
          groupCompletedExercises += 1;
        }
        for (const s of doneSets) {
          loggedSetsCount += 1;
          totalVolumeKg += s.weightKg * s.reps;
          const isNewPr = s.weightKg > ex.lastTimeKg && s.weightKg > 0;
          if (isNewPr) exHitPr = true;
          if (
            !bestLift ||
            (isNewPr && !bestLift.isNewPr) ||
            (isNewPr === bestLift.isNewPr && s.weightKg > bestLift.weightKg)
          ) {
            bestLift = {
              name: ex.name,
              weightKg: s.weightKg,
              reps: s.reps,
              isNewPr,
            };
          }
        }
        if (exHitPr) prExercisesCount += 1;
      }

      muscleSummaries.push({
        muscle: g.muscle,
        exerciseNames: g.exercises.map((e) => e.name).join(', '),
        completedCount:
          groupCompletedExercises > 0 ? groupCompletedExercises : g.exercises.length,
        totalCount: g.exercises.length,
      });
    }

    const firstEx = flatExercises[0]?.exercise;
    if (!bestLift && firstEx) {
      bestLift = {
        name: firstEx.name,
        weightKg: firstEx.lastTimeKg,
        reps: firstEx.sets[0]?.reps ?? 8,
        isNewPr: false,
      };
    }

    const elapsedMins = Math.floor(elapsedSec / 60);
    const activeEffortMins = Math.max(
      elapsedMins,
      loggedSetsCount > 0 ? Math.max(12, Math.round(loggedSetsCount * 2.5)) : day.durationMin || 35
    );
    const caloriesBurned = Math.round(
      Math.max(45, activeEffortMins * 6.8 + totalVolumeKg * 0.008)
    );

    return {
      totalVolumeKg: Math.round(totalVolumeKg),
      loggedSetsCount,
      plannedSetsCount,
      exercisesWorkedCount:
        exercisesWorkedCount > 0 ? exercisesWorkedCount : flatExercises.length,
      prExercisesCount,
      muscleSummaries,
      bestLift,
      activeEffortMins,
      caloriesBurned,
    };
  }, [groups, flatExercises, elapsedSec, day.durationMin]);

  const handleLogActiveSet = () => {
    if (!currentExercise || !activeSet) return;

    const wasEditing = Boolean(editingSetId);
    const updatedSets = currentExercise.sets.map((s) =>
      s.id === activeSet.id
        ? {
            ...s,
            weightKg: weightInput,
            reps: repsInput,
            completed: true,
          }
        : s
    );

    setGroups((prev) =>
      prev.map((g, gI) =>
        gI !== groupIdx
          ? g
          : {
              ...g,
              exercises: g.exercises.map((ex, eI) =>
                eI !== exIdx ? ex : { ...ex, sets: updatedSets }
              ),
            }
      )
    );

    if (wasEditing) {
      setEditingSetId(null);
      return;
    }

    const remainingUncompleted = updatedSets.filter((s) => !s.completed);
    if (remainingUncompleted.length > 0) {
      // Rest before next set in same exercise
      setRestNextTarget(null);
      setRestTotalSeconds(DEFAULT_REST_SECONDS);
      setRestSeconds(DEFAULT_REST_SECONDS);
      setPhase('rest');
      return;
    }

    // All sets in current exercise are done!
    const hasNextExerciseInGroup = exIdx < currentGroup.exercises.length - 1;
    if (hasNextExerciseInGroup) {
      setRestNextTarget({ groupIdx, exIdx: exIdx + 1 });
      setRestTotalSeconds(DEFAULT_REST_SECONDS);
      setRestSeconds(DEFAULT_REST_SECONDS);
      setPhase('rest');
      return;
    }

    // Last exercise in current muscle group finished!
    const hasNextMuscleGroup = groupIdx < groups.length - 1;
    if (hasNextMuscleGroup) {
      setAddExerciseOpen(false);
      setPhase('muscle-done');
      return;
    }

    // Very last exercise in the entire workout finished!
    setPhase('complete');
  };

  const handleSkipRest = () => {
    if (restNextTarget) {
      setGroupIdx(restNextTarget.groupIdx);
      setExIdx(restNextTarget.exIdx);
      setRestNextTarget(null);
    }
    setEditingSetId(null);
    setPhase('active-set');
  };

  const handleAddSet = () => {
    if (!currentExercise) return;
    const nextNumber = currentExercise.sets.length + 1;
    const defaultWeight =
      activeSet?.weightKg ??
      currentExercise.sets[currentExercise.sets.length - 1]?.weightKg ??
      currentExercise.lastTimeKg;
    const defaultReps =
      activeSet?.reps ??
      currentExercise.sets[currentExercise.sets.length - 1]?.reps ??
      10;

    const newSet: SessionSet = {
      id: `${currentExercise.id}-set-${nextNumber}-${Date.now()}`,
      setNumber: nextNumber,
      weightKg: defaultWeight,
      reps: defaultReps,
      completed: false,
    };

    setGroups((prev) =>
      prev.map((g, gI) =>
        gI !== groupIdx
          ? g
          : {
              ...g,
              exercises: g.exercises.map((ex, eI) =>
                eI !== exIdx ? ex : { ...ex, sets: [...ex.sets, newSet] }
              ),
            }
      )
    );
  };

  const handleGoToNextExercise = () => {
    if (!nextFlatItem) {
      setPhase('complete');
      return;
    }
    setEditingSetId(null);
    setRestNextTarget(null);

    // If crossing into a new muscle group AND current exercise has all sets done, celebrate muscle-done
    const currentAllDone =
      currentExercise &&
      currentExercise.sets.length > 0 &&
      currentExercise.sets.every((s) => s.completed);
    if (nextFlatItem.groupIdx !== groupIdx && currentAllDone) {
      setAddExerciseOpen(false);
      setPhase('muscle-done');
      return;
    }

    setGroupIdx(nextFlatItem.groupIdx);
    setExIdx(nextFlatItem.exIdx);
    setPhase('active-set');
  };

  const handleAdvanceToNextMuscle = () => {
    if (groupIdx < groups.length - 1) {
      setGroupIdx(groupIdx + 1);
      setExIdx(0);
      setEditingSetId(null);
      setAddExerciseOpen(false);
      setPhase('active-set');
    } else {
      setPhase('complete');
    }
  };

  const handleAddCatalogExerciseToCurrentMuscle = (cat: CatalogExercise) => {
    const newPlanEx: WorkoutPlanExercise = {
      id: `session-add-${cat.id}-${Date.now()}`,
      name: cat.name,
      muscleGroup: cat.subMuscle,
      setsReps: cat.defaultSetsReps,
    };
    const newSessionEx = buildSessionExercise(
      newPlanEx,
      currentGroup.muscle,
      trackedExercises
    );
    const targetExIdx = currentGroup.exercises.length;

    setGroups((prev) =>
      prev.map((g, gI) =>
        gI !== groupIdx
          ? g
          : { ...g, exercises: [...g.exercises, newSessionEx] }
      )
    );
    setExIdx(targetExIdx);
    setEditingSetId(null);
    setAddExerciseOpen(false);
    setPhase('active-set');
  };

  useEffect(() => {
    return () => {
      if (shareCaptionTimerRef.current) {
        window.clearTimeout(shareCaptionTimerRef.current);
      }
    };
  }, []);

  const flashShareCaption = (msg: string) => {
    setShareCaption(msg);
    if (shareCaptionTimerRef.current) {
      window.clearTimeout(shareCaptionTimerRef.current);
    }
    shareCaptionTimerRef.current = window.setTimeout(() => {
      setShareCaption('Saves as a transparent PNG · drop it on any photo');
    }, 1800);
  };

  const renderStickerCanvasBlob = async (
    slideIdx: number,
    durationDisplay: string
  ): Promise<Blob | null> => {
    const size = 1080;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'top';

    const pad = 96;
    const center = size / 2;
    const headerText = `${focusHeadline.toUpperCase()} · ${shortDateUpper}`;

    if (slideIdx === 0) {
      // Slide 0: Side-by-side Calories & Duration with clean vertical divider
      ctx.textAlign = 'center';
      ctx.globalAlpha = 0.8;
      ctx.font = '600 40px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(headerText, center, pad);

      // Left: Calories
      ctx.textAlign = 'center';
      ctx.globalAlpha = 1;
      ctx.font = '700 124px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(`${sessionStats.caloriesBurned}`, 285, 420);
      ctx.globalAlpha = 0.78;
      ctx.font = '600 36px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('KCAL · CALORIES', 285, 566);

      // Center vertical hairline
      ctx.globalAlpha = 0.25;
      ctx.fillRect(center - 1.5, 415, 3, 195);

      // Right: Duration
      ctx.globalAlpha = 1;
      ctx.font = '700 124px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(durationDisplay, 795, 420);
      ctx.globalAlpha = 0.78;
      ctx.font = '600 36px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('DURATION', 795, 566);

      // Bottom brand wordmark
      ctx.globalAlpha = 1;
      ctx.font = '700 48px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', center, size - pad - 48);
    } else if (slideIdx === 1) {
      // Slide 1: Strava Vertical Stack with centered Calothrix wordmark in the middle
      ctx.textAlign = 'center';
      ctx.globalAlpha = 0.8;
      ctx.font = '600 38px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(headerText, center, pad);

      // Top stat: Calories
      ctx.globalAlpha = 1;
      ctx.font = '700 128px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(`${sessionStats.caloriesBurned} kcal`, center, 235);
      ctx.globalAlpha = 0.72;
      ctx.font = '600 34px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('CALORIES', center, 375);

      // Middle divider with Calothrix wordmark
      ctx.globalAlpha = 0.25;
      ctx.fillRect(pad, 495, 270, 3);
      ctx.fillRect(size - pad - 270, 495, 270, 3);
      ctx.globalAlpha = 1;
      ctx.textAlign = 'center';
      ctx.font = '700 48px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', center, 470);

      // Bottom stat: Duration
      ctx.textAlign = 'center';
      ctx.globalAlpha = 1;
      ctx.font = '700 128px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(durationDisplay, center, 600);
      ctx.globalAlpha = 0.72;
      ctx.font = '600 34px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('DURATION', center, 740);

      ctx.globalAlpha = 0.85;
      ctx.font = '500 38px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(
        `${sessionStats.exercisesWorkedCount} exercises · ${sessionStats.loggedSetsCount} sets`,
        center,
        size - pad - 44
      );
    } else if (slideIdx === 2) {
      // Slide 2: Strava Left-Aligned Bold Stat Ticker
      ctx.textAlign = 'left';
      ctx.globalAlpha = 0.8;
      ctx.font = '600 38px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(headerText, pad, pad);

      ctx.globalAlpha = 0.7;
      ctx.font = '600 32px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('CALORIES', pad, 250);
      ctx.globalAlpha = 1;
      ctx.font = '700 112px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(`${sessionStats.caloriesBurned} kcal`, pad, 294);

      ctx.globalAlpha = 0.7;
      ctx.font = '600 32px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('DURATION', pad, 460);
      ctx.globalAlpha = 1;
      ctx.font = '700 112px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(durationDisplay, pad, 504);

      ctx.globalAlpha = 0.7;
      ctx.font = '600 32px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('VOLUME', pad, 670);
      ctx.globalAlpha = 1;
      ctx.font = '700 88px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(`${sessionStats.totalVolumeKg.toLocaleString()} kg`, pad, 714);

      ctx.globalAlpha = 1;
      ctx.font = '700 48px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', pad, size - pad - 48);
    } else {
      // Slide 3: Strava Centered Title + Horizontal Stat Strip
      ctx.textAlign = 'center';

      ctx.globalAlpha = 1;
      ctx.font = '700 68px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(focusHeadline, center, 215);

      ctx.globalAlpha = 0.75;
      ctx.font = '600 38px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(shortDateUpper, center, 305);

      ctx.globalAlpha = 0.25;
      ctx.fillRect(pad, 445, size - pad * 2, 3);
      ctx.fillRect(pad, 695, size - pad * 2, 3);

      ctx.globalAlpha = 1;
      ctx.font = '700 100px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(`${sessionStats.caloriesBurned} kcal`, 310, 495);
      ctx.fillText(durationDisplay, 770, 495);

      ctx.globalAlpha = 0.72;
      ctx.font = '600 32px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('CALORIES', 310, 618);
      ctx.fillText('DURATION', 770, 618);

      ctx.globalAlpha = 0.25;
      ctx.fillRect(center - 1.5, 495, 3, 155);

      ctx.globalAlpha = 1;
      ctx.font = '700 48px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', center, size - pad - 48);
    }

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  };

  const handleDownloadSticker = async (durationDisplay: string) => {
    const blob = await renderStickerCanvasBlob(shareSlideIdx, durationDisplay);
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `calothrix-${focusHeadline.toLowerCase().replace(/\s+/g, '-')}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    flashShareCaption('Saved transparent PNG to Photos');
  };

  const handleCopySticker = async (durationDisplay: string) => {
    const summaryText = `Calothrix · ${focusHeadline} (${dateLabel}) — ${sessionStats.caloriesBurned} kcal · ${durationDisplay} · ${sessionStats.totalVolumeKg.toLocaleString()} kg volume`;
    try {
      const blob = await renderStickerCanvasBlob(shareSlideIdx, durationDisplay);
      if (blob && navigator.clipboard && 'ClipboardItem' in window) {
        const ItemCtor = window.ClipboardItem;
        await navigator.clipboard.write([new ItemCtor({ 'image/png': blob })]);
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText);
      }
    } catch {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText).catch(() => {});
      }
    }
    flashShareCaption('Sticker copied — paste onto your story');
  };

  const handleMoreShare = async (durationDisplay: string) => {
    const summaryText = `Calothrix · ${focusHeadline} (${dateLabel}) — ${sessionStats.caloriesBurned} kcal · ${durationDisplay} · ${sessionStats.totalVolumeKg.toLocaleString()} kg volume`;
    flashShareCaption('Opening share sheet…');
    try {
      const blob = await renderStickerCanvasBlob(shareSlideIdx, durationDisplay);
      if (blob && navigator.share) {
        const file = new File([blob], 'calothrix-workout.png', {
          type: 'image/png',
        });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({
            title: `Calothrix — ${focusHeadline}`,
            files: [file],
          });
          return;
        }
      }
      if (navigator.share) {
        await navigator.share({
          title: `Calothrix — ${focusHeadline}`,
          text: summaryText,
        });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText);
      }
    } catch {
      // User dismissed native share sheet
    }
  };

  const handleCommitAndClose = () => {
    const musclesJoined = groups
      .map((g) => g.muscle)
      .slice(0, 3)
      .join(' · ');
    const setsUsed =
      sessionStats.loggedSetsCount > 0
        ? sessionStats.loggedSetsCount
        : sessionStats.plannedSetsCount;

    onFinish({
      name: `${day.focus} session`,
      muscleGroup: musclesJoined || day.focus,
      setsReps: `${setsUsed} sets · ${sessionStats.exercisesWorkedCount} lifts`,
      minutes: sessionStats.activeEffortMins,
      caloriesBurned: sessionStats.caloriesBurned,
      completedSummary: {
        dateISO: '',
        focusHeadline,
        durationMinutes: sessionStats.activeEffortMins,
        caloriesBurned: sessionStats.caloriesBurned,
        totalVolumeKg: sessionStats.totalVolumeKg,
        setsCount: sessionStats.loggedSetsCount > 0 ? sessionStats.loggedSetsCount : sessionStats.plannedSetsCount,
        exercisesCount: sessionStats.exercisesWorkedCount,
        muscleSummaries: sessionStats.muscleSummaries,
        completedAtISO: new Date().toISOString(),
      },
    });
  };

  // Phase 4: Workout Complete & Share Workout screen
  if (phase === 'complete') {
    const durationDisplay = formatTimerMMSS(
      elapsedSec > 0 ? elapsedSec : sessionStats.activeEffortMins * 60
    );

    if (shareOpen) {
      const SHARE_SLIDE_COUNT = 4;

      return (
        <div className="min-h-screen bg-[#141619] text-white flex flex-col">
          <div className="min-h-screen w-full max-w-md lg:max-w-lg mx-auto flex flex-col px-4 pt-6 pb-8">
            {/* Top Header */}
            <header className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                aria-label="Close share screen"
                className="w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/15 active:scale-95 transition-all"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
              <h1 className="font-headline text-[17px] font-bold tracking-tight text-white">
                Share workout
              </h1>
              <span className="w-10" aria-hidden="true" />
            </header>

            {/* Main Centered Content */}
            <main className="flex-1 flex flex-col items-center justify-center gap-7 py-6">
              <div className="w-full flex flex-col items-center gap-4">
                {/* Sticker Carousel Row */}
                <div className="w-full flex items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      setShareSlideIdx(
                        (prev) => (prev - 1 + SHARE_SLIDE_COUNT) % SHARE_SLIDE_COUNT
                      )
                    }
                    aria-label="Previous sticker layout"
                    className="w-9 h-9 rounded-full bg-white/10 text-white flex items-center justify-center shrink-0 hover:bg-white/20 active:scale-95 transition-all"
                  >
                    <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                  </button>

                  {/* Transparent Sticker Box */}
                  <div className="w-full max-w-[274px] aspect-square rounded-[20px] checkerboard-dark p-5 flex flex-col justify-between text-white select-none">
                    {/* Format 1: Side-by-side Calories & Duration */}
                    {shareSlideIdx === 0 && (
                      <div className="flex-1 flex flex-col justify-between">
                        <p className="font-label text-[11px] font-semibold tracking-wider uppercase opacity-80 text-center">
                          {focusHeadline.toUpperCase()} · {shortDateUpper}
                        </p>

                        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 my-auto">
                          <div className="flex flex-col items-center text-center">
                            <Flame
                              className="w-5 h-5 fill-current mb-1"
                              aria-hidden="true"
                            />
                            <div className="flex items-baseline gap-0.5">
                              <span className="font-headline text-[30px] leading-none font-bold tracking-tight tabular-nums">
                                {sessionStats.caloriesBurned}
                              </span>
                              <span className="font-body text-[12px] font-semibold opacity-85">
                                kcal
                              </span>
                            </div>
                            <span className="font-label text-[9px] font-semibold tracking-wider uppercase opacity-70 mt-1.5">
                              CALORIES
                            </span>
                          </div>

                          <span
                            className="w-px h-14 bg-white/25"
                            aria-hidden="true"
                          />

                          <div className="flex flex-col items-center text-center">
                            <span className="h-5 mb-1" aria-hidden="true" />
                            <span className="font-headline text-[30px] leading-none font-bold tracking-tight tabular-nums">
                              {durationDisplay}
                            </span>
                            <span className="font-label text-[9px] font-semibold tracking-wider uppercase opacity-70 mt-1.5">
                              DURATION
                            </span>
                          </div>
                        </div>

                        <span className="font-headline text-[13px] font-bold tracking-tight text-center">
                          Calothrix
                        </span>
                      </div>
                    )}

                    {/* Format 2: Strava Vertical Stack — Calories above, Calothrix in middle, Duration below */}
                    {shareSlideIdx === 1 && (
                      <div className="flex-1 flex flex-col justify-between text-center">
                        <p className="font-label text-[10px] font-semibold tracking-wider uppercase opacity-80">
                          {focusHeadline.toUpperCase()} · {shortDateUpper}
                        </p>

                        <div className="flex flex-col items-center my-auto gap-3">
                          <div className="flex flex-col items-center">
                            <div className="flex items-baseline gap-1">
                              <span className="font-headline text-[34px] leading-none font-bold tracking-tight tabular-nums">
                                {sessionStats.caloriesBurned}
                              </span>
                              <span className="font-body text-[13px] font-semibold opacity-85">
                                kcal
                              </span>
                            </div>
                            <span className="font-label text-[9px] font-semibold tracking-wider uppercase opacity-70 mt-1">
                              CALORIES
                            </span>
                          </div>

                          <div className="w-full flex items-center gap-2.5">
                            <span
                              className="flex-1 h-px bg-white/25"
                              aria-hidden="true"
                            />
                            <span className="font-headline text-[13px] font-bold tracking-tight">
                              Calothrix
                            </span>
                            <span
                              className="flex-1 h-px bg-white/25"
                              aria-hidden="true"
                            />
                          </div>

                          <div className="flex flex-col items-center">
                            <span className="font-headline text-[34px] leading-none font-bold tracking-tight tabular-nums">
                              {durationDisplay}
                            </span>
                            <span className="font-label text-[9px] font-semibold tracking-wider uppercase opacity-70 mt-1">
                              DURATION
                            </span>
                          </div>
                        </div>

                        <p className="font-body text-[11px] opacity-75">
                          {sessionStats.exercisesWorkedCount}{' '}
                          {sessionStats.exercisesWorkedCount === 1
                            ? 'exercise'
                            : 'exercises'}{' '}
                          · {sessionStats.loggedSetsCount} sets
                        </p>
                      </div>
                    )}

                    {/* Format 3: Strava Left-Aligned Bold Ticker */}
                    {shareSlideIdx === 2 && (
                      <div className="flex-1 flex flex-col justify-between">
                        <p className="font-label text-[10px] font-semibold tracking-wider uppercase opacity-80">
                          {focusHeadline.toUpperCase()} · {shortDateUpper}
                        </p>

                        <div className="flex flex-col gap-2.5 my-auto">
                          <div className="flex flex-col">
                            <span className="font-label text-[9px] font-semibold tracking-wider uppercase opacity-65">
                              CALORIES
                            </span>
                            <span className="font-headline text-[26px] leading-tight font-bold tracking-tight tabular-nums">
                              {sessionStats.caloriesBurned} kcal
                            </span>
                          </div>
                          <div className="flex flex-col">
                            <span className="font-label text-[9px] font-semibold tracking-wider uppercase opacity-65">
                              DURATION
                            </span>
                            <span className="font-headline text-[26px] leading-tight font-bold tracking-tight tabular-nums">
                              {durationDisplay}
                            </span>
                          </div>
                          <div className="flex flex-col">
                            <span className="font-label text-[9px] font-semibold tracking-wider uppercase opacity-65">
                              VOLUME
                            </span>
                            <span className="font-headline text-[20px] leading-tight font-bold tracking-tight tabular-nums">
                              {sessionStats.totalVolumeKg.toLocaleString()} kg
                            </span>
                          </div>
                        </div>

                        <span className="font-headline text-[13px] font-bold tracking-tight">
                          Calothrix
                        </span>
                      </div>
                    )}

                    {/* Format 4: Strava Centered Title + Horizontal Stat Strip */}
                    {shareSlideIdx === 3 && (
                      <div className="flex-1 flex flex-col justify-between text-center">
                        <div className="flex flex-col items-center gap-1 pt-2">
                          <p className="font-headline text-[18px] leading-tight font-bold">
                            {focusHeadline}
                          </p>
                          <span className="font-label text-[10px] font-semibold tracking-wider uppercase opacity-70">
                            {shortDateUpper}
                          </span>
                        </div>

                        <div className="border-y border-white/25 py-3 flex items-center justify-between gap-2 my-auto">
                          <div className="flex-1 flex flex-col items-center">
                            <span className="font-headline text-[24px] leading-none font-bold tracking-tight tabular-nums">
                              {sessionStats.caloriesBurned}
                              <span className="text-[12px] font-semibold opacity-85 ml-0.5">
                                kcal
                              </span>
                            </span>
                            <span className="font-label text-[9px] font-semibold tracking-wider uppercase opacity-65 mt-1">
                              CALORIES
                            </span>
                          </div>

                          <span
                            className="w-px h-8 bg-white/25 shrink-0"
                            aria-hidden="true"
                          />

                          <div className="flex-1 flex flex-col items-center">
                            <span className="font-headline text-[24px] leading-none font-bold tracking-tight tabular-nums">
                              {durationDisplay}
                            </span>
                            <span className="font-label text-[9px] font-semibold tracking-wider uppercase opacity-65 mt-1">
                              DURATION
                            </span>
                          </div>
                        </div>

                        <span className="font-headline text-[13px] font-bold tracking-tight">
                          Calothrix
                        </span>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setShareSlideIdx((prev) => (prev + 1) % SHARE_SLIDE_COUNT)
                    }
                    aria-label="Next sticker layout"
                    className="w-9 h-9 rounded-full bg-white/10 text-white flex items-center justify-center shrink-0 hover:bg-white/20 active:scale-95 transition-all"
                  >
                    <ChevronRight className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>

                {/* Slide Format Dots */}
                <div
                  className="flex items-center justify-center gap-1.5"
                  aria-label="Sticker layout selector"
                >
                  {[0, 1, 2, 3].map((idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setShareSlideIdx(idx)}
                      aria-label={`Sticker layout ${idx + 1}`}
                      aria-pressed={shareSlideIdx === idx}
                      className={`h-1.5 rounded-full transition-all ${
                        shareSlideIdx === idx
                          ? 'w-5 bg-white'
                          : 'w-1.5 bg-white/30 hover:bg-white/50'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* Action Buttons + Caption */}
              <div className="flex flex-col items-center gap-3.5 w-full">
                <div className="flex items-center justify-center gap-3.5">
                  {/* Share to Instagram */}
                  <button
                    type="button"
                    onClick={() => {
                      flashShareCaption('Opening Instagram Stories…');
                      void handleMoreShare(durationDisplay);
                    }}
                    aria-label="Share to Instagram Story"
                    className="w-12 h-12 rounded-full border border-white/15 bg-white/5 text-white flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all"
                  >
                    <svg
                      className="w-5 h-5"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.85"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
                      <circle cx="12" cy="12" r="4.2" />
                      <circle
                        cx="17.5"
                        cy="6.5"
                        r="1"
                        fill="currentColor"
                        stroke="none"
                      />
                    </svg>
                  </button>

                  {/* Download PNG */}
                  <button
                    type="button"
                    onClick={() => void handleDownloadSticker(durationDisplay)}
                    aria-label="Download transparent PNG"
                    className="w-12 h-12 rounded-full border border-white/15 bg-white/5 text-white flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all"
                  >
                    <Download className="w-5 h-5" aria-hidden="true" />
                  </button>

                  {/* Copy Sticker */}
                  <button
                    type="button"
                    onClick={() => void handleCopySticker(durationDisplay)}
                    aria-label="Copy sticker"
                    className="w-12 h-12 rounded-full border border-white/15 bg-white/5 text-white flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all"
                  >
                    <Copy className="w-[19px] h-[19px]" aria-hidden="true" />
                  </button>

                  {/* More Options */}
                  <button
                    type="button"
                    onClick={() => void handleMoreShare(durationDisplay)}
                    aria-label="More share options"
                    className="w-12 h-12 rounded-full border border-white/15 bg-white/5 text-white flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all"
                  >
                    <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
                  </button>
                </div>

                <p className="font-body text-[12px] text-white/55 text-center">
                  {shareCaption}
                </p>
              </div>
            </main>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-surface text-on-surface flex flex-col">
        <div className="min-h-screen w-full max-w-md lg:max-w-lg mx-auto flex flex-col justify-between px-5 pt-10 pb-8 gap-6">
          <div className="flex flex-col gap-4">
            {/* Checkmark & Title */}
            <section className="flex flex-col items-center text-center gap-1.5">
              <span className="w-16 h-16 rounded-full bg-primary text-on-primary flex items-center justify-center">
                <Check className="w-8 h-8" strokeWidth={2.5} aria-hidden="true" />
              </span>
              <h1 className="font-headline text-[28px] leading-[34px] tracking-[-0.25px] font-bold text-on-surface mt-2">
                Workout complete
              </h1>
              <p className="font-body text-[13px] text-on-surface-variant">
                {focusHeadline} · {dateLabel.replace(/^Today · /, '')}
              </p>
            </section>

            {/* Dark Summary Card */}
            <section
              aria-label="Calories and duration summary"
              className="rounded-[20px] bg-primary text-on-primary p-5 flex flex-col gap-5 mt-1"
            >
              <p className="font-label text-[11px] font-semibold tracking-wider uppercase text-on-primary/70">
                {focusHeadline.toUpperCase()} · {shortDateUpper}
              </p>

              <div className="flex items-center gap-3.5 py-1">
                <Flame
                  className="w-10 h-10 text-amber-400 fill-amber-400 shrink-0"
                  aria-hidden="true"
                />
                <div className="flex flex-col">
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-headline text-[46px] leading-none font-bold tracking-tight tabular-nums text-on-primary">
                      {sessionStats.caloriesBurned}
                    </span>
                    <span className="font-body text-[16px] font-medium text-on-primary/80">
                      kcal
                    </span>
                  </div>
                  <span className="font-label text-[11px] font-semibold tracking-wider uppercase text-on-primary/70 mt-1.5">
                    CALORIES BURNED
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <p className="font-body text-[13px] text-on-primary/70">
                  <span className="font-semibold text-on-primary tabular-nums">
                    {durationDisplay}
                  </span>{' '}
                  duration
                </p>
                <span className="font-headline text-[13px] font-bold tracking-tight text-on-primary">
                  Calothrix
                </span>
              </div>
            </section>

            {/* Primary Share CTA */}
            <button
              type="button"
              onClick={() => {
                setShareSlideIdx(0);
                setShareOpen(true);
              }}
              className="h-[52px] w-full rounded-full bg-primary text-on-primary font-title text-[15px] font-bold flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all"
            >
              <Share className="w-[18px] h-[18px]" aria-hidden="true" />
              <span>Share your workout</span>
            </button>

            {/* 3-Column Metrics */}
            <section
              aria-label="Session summary"
              className="grid grid-cols-3 gap-2.5"
            >
              <div className="rounded-2xl bg-surface-container-low p-3.5 flex flex-col gap-1">
                <span className="font-label text-xs text-on-surface-variant font-normal">
                  Volume
                </span>
                <span className="font-headline text-[18px] leading-6 font-bold text-on-surface tabular-nums">
                  {sessionStats.totalVolumeKg.toLocaleString()} kg
                </span>
              </div>
              <div className="rounded-2xl bg-surface-container-low p-3.5 flex flex-col gap-1">
                <span className="font-label text-xs text-on-surface-variant font-normal">
                  Sets
                </span>
                <span className="font-headline text-[18px] leading-6 font-bold text-on-surface tabular-nums">
                  {sessionStats.loggedSetsCount}
                </span>
              </div>
              <div className="rounded-2xl bg-surface-container-low p-3.5 flex flex-col gap-1">
                <span className="font-label text-xs text-on-surface-variant font-normal">
                  Exercises
                </span>
                <span className="font-headline text-[18px] leading-6 font-bold text-on-surface tabular-nums">
                  {sessionStats.exercisesWorkedCount}
                </span>
              </div>
            </section>

            {/* Personal Record / Top Lift Card */}
            {sessionStats.bestLift && (
              <section className="rounded-[20px] border border-outline-variant bg-surface px-4 py-3.5 flex items-center gap-3">
                <span className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-title text-[15px] font-semibold text-on-surface">
                    {sessionStats.bestLift.isNewPr
                      ? 'New personal record'
                      : 'Top lift this session'}
                  </p>
                  <p className="font-label text-xs text-on-surface-variant font-normal truncate">
                    {sessionStats.bestLift.name} ·{' '}
                    {sessionStats.bestLift.weightKg > 0
                      ? `${formatKg(sessionStats.bestLift.weightKg)} kg`
                      : `${sessionStats.bestLift.reps} reps`}
                  </p>
                </div>
              </section>
            )}

            {/* Estimate Footnote */}
            <p className="font-body text-[12px] text-on-surface-variant text-center pt-0.5">
              Calories are estimated from your time, weight and effort
            </p>
          </div>

          {/* Bottom Outlined CTA */}
          <button
            type="button"
            onClick={handleCommitAndClose}
            className="h-[52px] w-full rounded-full border border-outline-variant bg-surface text-on-surface font-title text-[15px] font-bold flex items-center justify-center hover:bg-surface-container-low active:scale-[0.98] transition-all"
          >
            Back to home
          </button>
        </div>
      </div>
    );
  }

  // Shared Muscle Progress Segments
  const renderProgressSegments = (subtitle: string, markCurrentGroupComplete = false) => (
    <section className="flex flex-col gap-2">
      <span className="font-label text-xs text-on-surface-variant font-normal">
        {subtitle}
      </span>
      <div className="flex items-center gap-2">
        {groups.map((grp, gI) => {
          const flexClass =
            FLEX_GROW_CLASSES[Math.min(10, Math.max(1, grp.exercises.length))] ??
            'flex-1';
          return (
            <div
              key={`${grp.muscle}-${gI}`}
              className={`${flexClass} flex items-center gap-1`}
            >
              {grp.exercises.map((ex, eI) => {
                const isFilled = markCurrentGroupComplete
                  ? gI <= groupIdx
                  : gI < groupIdx || (gI === groupIdx && eI <= exIdx);
                return (
                  <span
                    key={ex.id}
                    className={`flex-1 h-[5px] rounded-full transition-colors ${
                      isFilled ? 'bg-primary' : 'bg-outline-variant'
                    }`}
                  />
                );
              })}
            </div>
          );
        })}
      </div>
    </section>
  );

  // Shared Top Session Bar
  const topSessionBar = (
    <header className="flex items-center justify-between h-10">
      <button
        type="button"
        onClick={onBack}
        aria-label="Minimise session"
        className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
      >
        <ChevronDown className="w-5 h-5" aria-hidden="true" />
      </button>

      <div className="h-10 px-4 rounded-full bg-primary text-on-primary flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-surface" aria-hidden="true" />
        <span className="font-mono text-[17px] leading-[22px] font-semibold tabular-nums">
          {formatTimerMMSS(elapsedSec)}
        </span>
      </div>

      <button
        type="button"
        onClick={() => setPhase('complete')}
        className="h-10 px-4 rounded-full border border-outline-variant bg-surface font-label text-xs font-semibold text-on-surface flex items-center justify-center hover:bg-surface-container-low active:scale-95 transition-all"
      >
        Finish
      </button>
    </header>
  );

  // Phase 3: Muscle Group Finished Screen
  if (phase === 'muscle-done' && currentGroup) {
    const nextGroup = groups[groupIdx + 1];
    const groupSetsDone = currentGroup.exercises.reduce(
      (sum, ex) =>
        sum +
        (ex.sets.some((s) => s.completed)
          ? ex.sets.filter((s) => s.completed).length
          : ex.sets.length),
      0
    );
    const groupVolume = currentGroup.exercises.reduce(
      (sum, ex) =>
        sum +
        ex.sets
          .filter((s) => s.completed)
          .reduce((sSum, s) => sSum + s.weightKg * s.reps, 0),
      0
    );

    const existingNames = new Set(
      currentGroup.exercises.map((e) => e.name.trim().toLowerCase())
    );
    const addableCatalog = EXERCISE_CATALOG.filter(
      (c) =>
        c.category === currentGroup.muscle &&
        !existingNames.has(c.name.trim().toLowerCase())
    );

    return (
      <div className="min-h-screen bg-surface text-on-surface flex flex-col">
        <div className="min-h-screen w-full max-w-md lg:max-w-lg mx-auto flex flex-col px-5 pt-4 pb-6 gap-3.5 relative">
          {topSessionBar}
          {renderProgressSegments(`${currentGroup.muscle} complete`, true)}

          {/* Muscle Done Hero */}
          <section className="flex flex-col items-center text-center gap-1.5 pt-2">
            <span className="w-16 h-16 rounded-full bg-primary text-on-primary flex items-center justify-center">
              <Check className="w-8 h-8" strokeWidth={2.5} aria-hidden="true" />
            </span>
            <h1 className="font-headline text-[26px] leading-[32px] tracking-[-0.25px] font-bold text-on-surface mt-1">
              {currentGroup.muscle} done
            </h1>
            <p className="font-body text-[13px] text-on-surface-variant">
              {currentGroup.exercises.length}{' '}
              {currentGroup.exercises.length === 1 ? 'exercise' : 'exercises'} ·{' '}
              {groupSetsDone} sets
              {groupVolume > 0
                ? ` · ${Math.round(groupVolume).toLocaleString()} kg`
                : ''}
            </p>
          </section>

          {/* Completed Exercises Summary */}
          <section className="rounded-[20px] border border-outline-variant bg-surface px-3 py-1.5 flex flex-col">
            {currentGroup.exercises.map((ex) => {
              const logged = ex.sets.filter((s) => s.completed).length;
              const displaySets = logged > 0 ? logged : ex.sets.length;
              return (
                <div
                  key={ex.id}
                  className="h-12 px-1 flex items-center gap-3"
                >
                  <span className="w-[26px] h-[26px] rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                    <Check className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
                  </span>
                  <span className="font-title text-[15px] font-semibold text-on-surface flex-1 truncate">
                    {ex.name}
                  </span>
                  <span className="font-mono text-[13px] font-semibold text-on-surface-variant tabular-nums shrink-0">
                    {displaySets} {displaySets === 1 ? 'set' : 'sets'}
                  </span>
                </div>
              );
            })}
          </section>

          {/* Inline Add Exercise Picker */}
          {addExerciseOpen && (
            <section className="rounded-[20px] border border-outline-variant bg-surface-container-low p-3.5 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <p className="font-title text-sm font-semibold text-on-surface">
                  Add {currentGroup.muscle.toLowerCase()} exercise
                </p>
                <button
                  type="button"
                  onClick={() => setAddExerciseOpen(false)}
                  aria-label="Close exercise picker"
                  className="w-7 h-7 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface-variant hover:text-on-surface"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              {addableCatalog.length === 0 ? (
                <p className="font-body text-xs text-on-surface-variant py-2">
                  All {currentGroup.muscle.toLowerCase()} exercises from the catalog are already in this block.
                </p>
              ) : (
                <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto">
                  {addableCatalog.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => handleAddCatalogExerciseToCurrentMuscle(cat)}
                      className="rounded-xl border border-outline-variant bg-surface px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low active:scale-[0.99] transition-all"
                    >
                      <div className="min-w-0">
                        <p className="font-title text-sm font-semibold text-on-surface truncate">
                          {cat.name}
                        </p>
                        <p className="font-label text-[11px] text-on-surface-variant">
                          {cat.equipment} · {cat.defaultSetsReps}
                        </p>
                      </div>
                      <span className="w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                        <Plus className="w-4 h-4" aria-hidden="true" />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Add Another Exercise + Next Muscle */}
          <div className="mt-auto flex flex-col gap-3 pt-2">
            <button
              type="button"
              onClick={() => setAddExerciseOpen((prev) => !prev)}
              className="h-[52px] rounded-full border border-surface-container-highest bg-surface text-primary font-label text-sm font-semibold flex items-center justify-center gap-2 hover:bg-surface-container-low active:scale-[0.98] transition-all"
            >
              <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
              <span>
                Add another {currentGroup.muscle.toLowerCase()} exercise
              </span>
            </button>

            {nextGroup ? (
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleAdvanceToNextMuscle}
                  className="h-[52px] rounded-full bg-primary text-on-primary font-title text-[15px] font-bold flex items-center justify-center hover:bg-secondary active:scale-[0.98] transition-all"
                >
                  Next: {nextGroup.muscle}
                </button>
                <p className="text-center font-label text-xs text-on-surface-variant font-normal">
                  {nextGroup.exercises.length}{' '}
                  {nextGroup.exercises.length === 1 ? 'exercise' : 'exercises'} ·{' '}
                  {nextGroup.exercises.map((e) => e.name).join(', ')}
                </p>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setPhase('complete')}
                className="h-[52px] rounded-full bg-primary text-on-primary font-title text-[15px] font-bold flex items-center justify-center hover:bg-secondary active:scale-[0.98] transition-all"
              >
                Finish workout
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Phase 1 & Phase 2: Active Set & Rest Timer views
  if (!currentGroup || !currentExercise) {
    return null;
  }

  const completedSets = currentExercise.sets.filter((s) => s.completed);
  const upcomingSets = currentExercise.sets.filter(
    (s) => !s.completed && s.id !== activeSet?.id
  );

  // Up next preview during Rest phase
  let restUpNextLabel = 'Next set';
  if (restNextTarget) {
    const targetEx =
      groups[restNextTarget.groupIdx]?.exercises[restNextTarget.exIdx];
    if (targetEx) {
      const firstTargetSet = targetEx.sets[0];
      restUpNextLabel = firstTargetSet
        ? `${targetEx.name} · Set 1 · ${formatKg(firstTargetSet.weightKg)} kg × ${firstTargetSet.reps}`
        : `${targetEx.name} · Set 1`;
    }
  } else {
    const nextPending = currentExercise.sets.find((s) => !s.completed);
    if (nextPending) {
      restUpNextLabel = `Set ${nextPending.setNumber} · ${formatKg(nextPending.weightKg)} kg × ${nextPending.reps}`;
    }
  }

  const dashValue = Math.max(
    0,
    (restSeconds / Math.max(1, restTotalSeconds)) * REST_RING_CIRCUMFERENCE
  );

  const bottomActionButton = isLastExerciseInWorkout ? (
    <button
      type="button"
      onClick={() => setPhase('complete')}
      className="mt-auto h-[52px] rounded-full bg-primary text-on-primary font-title text-sm font-bold flex items-center justify-center hover:bg-secondary active:scale-[0.98] transition-all"
    >
      Finish workout
    </button>
  ) : (
    <button
      type="button"
      onClick={handleGoToNextExercise}
      className="mt-auto h-[52px] rounded-full border border-surface-container-highest bg-surface text-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-surface-container-low active:scale-[0.98] transition-all px-4 truncate"
    >
      Next: {nextFlatItem.exercise.name}
    </button>
  );

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      <div className="min-h-screen w-full max-w-md lg:max-w-lg mx-auto flex flex-col px-5 pt-4 pb-6 gap-3.5">
        {topSessionBar}

        {renderProgressSegments(
          `${currentGroup.muscle} · exercise ${exIdx + 1} of ${currentGroup.exercises.length}`,
          false
        )}

        {/* Exercise Header */}
        <section className="flex flex-col">
          <h1 className="font-headline text-2xl leading-[30px] tracking-[-0.25px] font-bold text-on-surface">
            {currentExercise.name}
          </h1>
          <p className="font-label text-xs text-on-surface-variant font-normal">
            Target {currentExercise.setsReps} ·{' '}
            {currentExercise.lastTimeKg > 0
              ? `last time ${formatKg(currentExercise.lastTimeKg)} kg`
              : 'bodyweight'}
          </p>
        </section>

        {/* Completed Sets */}
        {completedSets.length > 0 && (
          <div className="flex flex-col">
            {completedSets.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setEditingSetId(s.id);
                  setWeightInput(s.weightKg);
                  setRepsInput(s.reps);
                  setPhase('active-set');
                }}
                className="h-11 px-1 flex items-center gap-3 text-left hover:bg-surface-container-low rounded-xl transition-colors"
              >
                <span className="w-[26px] h-[26px] rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                  <Check className="w-4 h-4" strokeWidth={2.5} aria-hidden="true" />
                </span>
                <span className="font-title text-[15px] font-semibold text-on-surface flex-1">
                  Set {s.setNumber}
                </span>
                <span className="font-mono text-sm font-semibold text-on-surface tabular-nums">
                  {formatKg(s.weightKg)} kg × {s.reps}
                </span>
                <Pencil className="w-4 h-4 text-outline shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>
        )}

        {phase === 'rest' ? (
          <>
            {/* Rest Timer Card */}
            <section className="rounded-2xl bg-surface-container-low py-5 px-4 flex flex-col items-center gap-3.5">
              <div className="relative w-[150px] h-[150px]">
                <svg
                  viewBox="0 0 150 150"
                  width="150"
                  height="150"
                  aria-hidden="true"
                  className="-rotate-90"
                >
                  <circle
                    cx="75"
                    cy="75"
                    r="64"
                    fill="none"
                    stroke="#EDEEF2"
                    strokeWidth="10"
                  />
                  <circle
                    cx="75"
                    cy="75"
                    r="64"
                    fill="none"
                    stroke="#1E2025"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={`${dashValue.toFixed(1)} ${REST_RING_CIRCUMFERENCE}`}
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-headline text-[36px] leading-[40px] font-bold text-on-surface tabular-nums">
                    {formatRestClock(restSeconds)}
                  </span>
                  <span className="font-label text-xs text-on-surface-variant font-normal">
                    rest
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    setRestSeconds((prev) => Math.max(0, prev - 15))
                  }
                  className="px-4 py-2.5 rounded-full border border-outline-variant bg-surface font-label text-xs font-semibold text-on-surface hover:bg-surface-container active:scale-95 transition-all"
                >
                  −15s
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextVal = restSeconds + 15;
                    if (nextVal > restTotalSeconds) {
                      setRestTotalSeconds(nextVal);
                    }
                    setRestSeconds(nextVal);
                  }}
                  className="px-4 py-2.5 rounded-full border border-outline-variant bg-surface font-label text-xs font-semibold text-on-surface hover:bg-surface-container active:scale-95 transition-all"
                >
                  +15s
                </button>
                <button
                  type="button"
                  onClick={handleSkipRest}
                  className="px-5 py-2.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all"
                >
                  Skip rest
                </button>
              </div>
            </section>

            {/* Up Next Set Preview */}
            <div className="h-[52px] rounded-[20px] border border-outline-variant bg-surface px-3.5 flex items-center gap-3">
              <span className="font-label text-xs text-on-surface-variant font-normal shrink-0">
                Next
              </span>
              <span className="font-title text-[15px] font-semibold text-on-surface flex-1 truncate">
                {restUpNextLabel}
              </span>
            </div>
          </>
        ) : (
          <>
            {/* Active Set Card */}
            {activeSet && (
              <section className="rounded-[20px] border-[1.5px] border-primary bg-surface p-4 flex flex-col gap-3.5">
                <div className="flex items-center justify-between">
                  <span className="font-label text-xs font-semibold text-primary tracking-wider">
                    SET {activeSet.setNumber}
                  </span>
                  {editingSetId && (
                    <button
                      type="button"
                      onClick={() => setEditingSetId(null)}
                      className="font-label text-xs font-medium text-on-surface-variant hover:text-on-surface"
                    >
                      Cancel edit
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {/* Weight Stepper */}
                  <div className="flex-1 flex flex-col items-center gap-1.5">
                    <span className="font-label text-xs text-on-surface-variant font-normal">
                      Weight
                    </span>
                    <span className="font-headline text-[44px] leading-[46px] tracking-[-0.5px] font-bold text-on-surface tabular-nums">
                      {formatKg(weightInput)}
                    </span>
                    <span className="font-label text-xs text-on-surface-variant font-normal -mt-1">
                      kg
                    </span>
                    <div className="flex items-center gap-3 mt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setWeightInput((prev) => Math.max(0, prev - 2.5))
                        }
                        aria-label="Decrease weight"
                        className="w-[46px] h-[46px] rounded-full border border-surface-container-highest bg-surface text-primary flex items-center justify-center hover:bg-surface-container-low active:scale-95 transition-all"
                      >
                        <Minus className="w-5 h-5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setWeightInput((prev) => prev + 2.5)}
                        aria-label="Increase weight"
                        className="w-[46px] h-[46px] rounded-full border border-surface-container-highest bg-surface text-primary flex items-center justify-center hover:bg-surface-container-low active:scale-95 transition-all"
                      >
                        <Plus className="w-5 h-5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <span
                    className="w-px h-[110px] bg-outline-variant"
                    aria-hidden="true"
                  />

                  {/* Reps Stepper */}
                  <div className="flex-1 flex flex-col items-center gap-1.5">
                    <span className="font-label text-xs text-on-surface-variant font-normal">
                      Reps
                    </span>
                    <span className="font-headline text-[44px] leading-[46px] tracking-[-0.5px] font-bold text-on-surface tabular-nums">
                      {repsInput}
                    </span>
                    <span className="font-label text-xs text-on-surface-variant font-normal -mt-1">
                      reps
                    </span>
                    <div className="flex items-center gap-3 mt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setRepsInput((prev) => Math.max(1, prev - 1))
                        }
                        aria-label="Decrease reps"
                        className="w-[46px] h-[46px] rounded-full border border-surface-container-highest bg-surface text-primary flex items-center justify-center hover:bg-surface-container-low active:scale-95 transition-all"
                      >
                        <Minus className="w-5 h-5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setRepsInput((prev) => prev + 1)}
                        aria-label="Increase reps"
                        className="w-[46px] h-[46px] rounded-full border border-surface-container-highest bg-surface text-primary flex items-center justify-center hover:bg-surface-container-low active:scale-95 transition-all"
                      >
                        <Plus className="w-5 h-5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleLogActiveSet}
                  className="h-[52px] rounded-full bg-primary text-on-primary font-title text-[16px] font-bold flex items-center justify-center hover:bg-secondary active:scale-[0.98] transition-all"
                >
                  {editingSetId ? 'Save set' : 'Log set'}
                </button>
              </section>
            )}

            {/* Upcoming Sets */}
            {upcomingSets.length > 0 && (
              <div className="flex flex-col">
                {upcomingSets.map((s) => (
                  <div
                    key={s.id}
                    className="h-[38px] px-1 flex items-center gap-3 text-outline"
                  >
                    <span className="w-[26px] h-[26px] rounded-full border-[1.5px] border-surface-container-highest flex items-center justify-center font-mono text-[13px] font-semibold shrink-0">
                      {s.setNumber}
                    </span>
                    <span className="font-title text-[15px] font-semibold flex-1">
                      Set {s.setNumber}
                    </span>
                    <span className="font-mono text-sm font-semibold tabular-nums">
                      {formatKg(s.weightKg)} kg × {s.reps}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Add Set Pill */}
            <div className="flex justify-center">
              <button
                type="button"
                onClick={handleAddSet}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-outline-variant bg-surface font-label text-xs font-semibold text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Add set</span>
              </button>
            </div>
          </>
        )}

        {bottomActionButton}
      </div>
    </div>
  );
}
