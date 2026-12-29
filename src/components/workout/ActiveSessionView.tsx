import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  Flame,
  Minus,
  Pause,
  Pencil,
  Play,
  Plus,
  Share,
  Trophy,
  X,
} from 'lucide-react';
import { resolveExerciseGuide } from '../../data/exerciseGuideData';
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
import { ExerciseGuideView, MovementDiagramFallback } from './ExerciseGuideView';
import { ShareWorkoutModal } from './ShareWorkoutModal';
import {
  formatWeight,
  kgToUnit,
  unitToKg,
  type WeightUnit,
} from '../../utils/units';
import { useAndroidBackHandler } from '../../context/CalothrixContext';

interface ActiveSessionViewProps {
  day: WorkoutPlanDay;
  dateLabel: string;
  shortDateUpper: string;
  focusHeadline: string;
  trackedExercises: TrackedExercise[];
  userGender?: 'Male' | 'Female' | 'Other';
  weightUnit?: WeightUnit;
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
  'high cable fly': 15,
  'low cable fly': 15,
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

function toDisplayWeight(kg: number, unit: WeightUnit): number {
  if (unit === 'lb') {
    return Math.round(kgToUnit(kg, 'lb'));
  }
  return Number(kg.toFixed(1));
}

function formatDisplayWeight(kg: number, unit: WeightUnit): string {
  const val = toDisplayWeight(kg, unit);
  return formatKg(val);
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
  userGender = 'Male',
  weightUnit = 'kg',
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

  // Elapsed workout duration (pauses on workout complete; anchored to wall clock across screen lock)
  const [elapsedSec, setElapsedSec] = useState(0);
  const sessionStartedAtRef = useRef<number | null>(Date.now());
  const accumulatedElapsedMsRef = useRef<number>(0);

  // Rest countdown state (anchored to wall clock across screen lock)
  const [restSeconds, setRestSeconds] = useState(DEFAULT_REST_SECONDS);
  const [restTotalSeconds, setRestTotalSeconds] = useState(DEFAULT_REST_SECONDS);
  const restEndsAtRef = useRef<number | null>(null);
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

  // Looping exercise demonstration preview & full guide overlay
  const [demoPhase, setDemoPhase] = useState<0 | 1>(0);
  const [demoPlaying, setDemoPlaying] = useState(true);
  const [failedDemoUrls, setFailedDemoUrls] = useState<Record<string, boolean>>({});
  const [guideOpen, setGuideOpen] = useState(false);

  const currentGroup = groups[groupIdx] ?? groups[0];
  const currentExercise =
    currentGroup?.exercises[exIdx] ?? currentGroup?.exercises[0];

  const currentGuide = useMemo(
    () =>
      currentExercise
        ? resolveExerciseGuide(currentExercise.name, {
            setsReps: currentExercise.setsReps,
            muscleGroup: currentExercise.muscle,
          })
        : null,
    [currentExercise?.name, currentExercise?.setsReps, currentExercise?.muscle]
  );

  // Reset animation phase when switching exercises
  useEffect(() => {
    setDemoPhase(0);
  }, [currentExercise?.id]);

  // Loop 2-frame workout preview like a GIF during active sets
  useEffect(() => {
    if (phase !== 'active-set' || !demoPlaying || guideOpen || !currentExercise) {
      return;
    }
    const timer = window.setTimeout(() => {
      setDemoPhase((prev) => (prev === 0 ? 1 : 0));
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [phase, demoPlaying, demoPhase, guideOpen, currentExercise?.id]);

  // Live session timer anchored to Date.now() so screen lock or app backgrounding stays accurate
  useEffect(() => {
    if (phase === 'complete') {
      if (sessionStartedAtRef.current !== null) {
        accumulatedActive();
        sessionStartedAtRef.current = null;
      }
      return;
    }
    function accumulatedActive() {
      if (sessionStartedAtRef.current === null) return;
      accumulatedElapsedMsRef.current += Math.max(0, Date.now() - sessionStartedAtRef.current);
      setElapsedSec(Math.floor(accumulatedElapsedMsRef.current / 1000));
    }
    if (sessionStartedAtRef.current === null) {
      sessionStartedAtRef.current = Date.now();
    }
    const syncElapsed = () => {
      if (sessionStartedAtRef.current === null) return;
      const totalMs =
        accumulatedElapsedMsRef.current + Math.max(0, Date.now() - sessionStartedAtRef.current);
      setElapsedSec(Math.floor(totalMs / 1000));
    };
    const timer = window.setInterval(syncElapsed, 1000);
    const onVis = () => {
      if (document.visibilityState === 'visible') syncElapsed();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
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
    setWeightInput(toDisplayWeight(activeSet.weightKg, weightUnit));
    setRepsInput(activeSet.reps);
  }, [activeSet?.id, weightUnit]);

  // Rest countdown timer anchored to wall clock
  useEffect(() => {
    if (phase !== 'rest') {
      restEndsAtRef.current = null;
      return;
    }
    if (restEndsAtRef.current === null) {
      restEndsAtRef.current = Date.now() + restSeconds * 1000;
    }
    const finishRest = () => {
      restEndsAtRef.current = null;
      if (restNextTarget) {
        setGroupIdx(restNextTarget.groupIdx);
        setExIdx(restNextTarget.exIdx);
        setRestNextTarget(null);
      }
      setEditingSetId(null);
      setPhase('active-set');
    };
    const tickRest = () => {
      if (restEndsAtRef.current === null) return;
      const remaining = Math.max(0, Math.ceil((restEndsAtRef.current - Date.now()) / 1000));
      setRestSeconds(remaining);
      if (remaining <= 0) {
        finishRest();
      }
    };
    tickRest();
    const timer = window.setInterval(tickRest, 500);
    const onVis = () => {
      if (document.visibilityState === 'visible') tickRest();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [phase, restNextTarget]);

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
    const committedKg = Number(unitToKg(weightInput, weightUnit).toFixed(2));
    const updatedSets = currentExercise.sets.map((s) =>
      s.id === activeSet.id
        ? {
            ...s,
            weightKg: committedKg,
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
      restEndsAtRef.current = Date.now() + DEFAULT_REST_SECONDS * 1000;
      setPhase('rest');
      return;
    }

    // All sets in current exercise are done!
    const hasNextExerciseInGroup = exIdx < currentGroup.exercises.length - 1;
    if (hasNextExerciseInGroup) {
      setRestNextTarget({ groupIdx, exIdx: exIdx + 1 });
      setRestTotalSeconds(DEFAULT_REST_SECONDS);
      setRestSeconds(DEFAULT_REST_SECONDS);
      restEndsAtRef.current = Date.now() + DEFAULT_REST_SECONDS * 1000;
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
        durationSeconds:
          elapsedSec > 0 ? elapsedSec : sessionStats.activeEffortMins * 60,
        caloriesBurned: sessionStats.caloriesBurned,
        totalVolumeKg: sessionStats.totalVolumeKg,
        setsCount:
          sessionStats.loggedSetsCount > 0
            ? sessionStats.loggedSetsCount
            : sessionStats.plannedSetsCount,
        exercisesCount: sessionStats.exercisesWorkedCount,
        muscleSummaries: sessionStats.muscleSummaries,
        completedAtISO: new Date().toISOString(),
      },
    });
  };

  useAndroidBackHandler(
    guideOpen || (phase === 'muscle-done' && addExerciseOpen) || (phase === 'complete' && !shareOpen),
    () => {
      if (guideOpen) {
        setGuideOpen(false);
        return true;
      }
      if (phase === 'muscle-done' && addExerciseOpen) {
        setAddExerciseOpen(false);
        return true;
      }
      if (phase === 'complete' && !shareOpen) {
        handleCommitAndClose();
        return true;
      }
      return false;
    }
  );

  // Phase 4: Workout Complete & Share Workout screen
  if (phase === 'complete') {
    const durationDisplay = formatTimerMMSS(
      elapsedSec > 0 ? elapsedSec : sessionStats.activeEffortMins * 60
    );

    if (shareOpen) {
      return (
        <ShareWorkoutModal
          focusHeadline={focusHeadline}
          dateLabel={dateLabel}
          caloriesBurned={sessionStats.caloriesBurned}
          durationDisplay={durationDisplay}
          totalVolumeKg={sessionStats.totalVolumeKg}
          weightUnit={weightUnit}
          exercisesCount={sessionStats.exercisesWorkedCount}
          setsCount={
            sessionStats.loggedSetsCount > 0
              ? sessionStats.loggedSetsCount
              : sessionStats.plannedSetsCount
          }
          onClose={() => setShareOpen(false)}
        />
      );
    }

    return (
      <div className="min-h-[100dvh] bg-surface text-on-surface flex flex-col overflow-x-clip">
        <div className="w-full max-w-md lg:max-w-lg mx-auto flex flex-col px-4 sm:px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] gap-4">
          <div className="flex flex-col gap-3.5">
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
              onClick={() => setShareOpen(true)}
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
                  {formatWeight(sessionStats.totalVolumeKg, weightUnit, 0)}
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
                      ? `${formatDisplayWeight(sessionStats.bestLift.weightKg, weightUnit)} ${weightUnit}`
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
    <header className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 min-h-[44px]">
      <button
        type="button"
        onClick={onBack}
        aria-label="Minimise session"
        className="justify-self-start w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
      >
        <ChevronDown className="w-5 h-5" aria-hidden="true" />
      </button>

      <div className="justify-self-center h-10 px-4 rounded-full bg-primary text-on-primary flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-surface" aria-hidden="true" />
        <span className="font-mono text-[17px] leading-[22px] font-semibold tabular-nums">
          {formatTimerMMSS(elapsedSec)}
        </span>
      </div>

      <button
        type="button"
        onClick={() => setPhase('complete')}
        className="justify-self-end h-10 px-4 rounded-full border border-outline-variant bg-surface font-label text-xs font-semibold text-on-surface flex items-center justify-center hover:bg-surface-container-low active:scale-95 transition-all"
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
      <div className="min-h-[100dvh] bg-surface text-on-surface flex flex-col overflow-x-clip">
        <div className="min-h-[100dvh] w-full max-w-md lg:max-w-lg mx-auto flex flex-col px-4 sm:px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] gap-3.5 relative">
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
                ? ` · ${formatWeight(groupVolume, weightUnit, 0)}`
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
                  className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface-variant hover:text-on-surface shrink-0"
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
                      <span className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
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
        ? `${targetEx.name} · Set 1 · ${formatDisplayWeight(firstTargetSet.weightKg, weightUnit)} ${weightUnit} × ${firstTargetSet.reps}`
        : `${targetEx.name} · Set 1`;
    }
  } else {
    const nextPending = currentExercise.sets.find((s) => !s.completed);
    if (nextPending) {
      restUpNextLabel = `Set ${nextPending.setNumber} · ${formatDisplayWeight(nextPending.weightKg, weightUnit)} ${weightUnit} × ${nextPending.reps}`;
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
      className="mt-auto h-11 rounded-full bg-primary text-on-primary font-title text-sm font-bold flex items-center justify-center hover:bg-secondary active:scale-[0.98] transition-all"
    >
      Finish workout
    </button>
  ) : (
    <button
      type="button"
      onClick={handleGoToNextExercise}
      className="mt-auto h-11 rounded-full border border-surface-container-highest bg-surface text-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-surface-container-low active:scale-[0.98] transition-all px-4 truncate"
    >
      Next: {nextFlatItem.exercise.name}
    </button>
  );

  return (
    <div className="min-h-[100dvh] bg-surface text-on-surface flex flex-col overflow-x-clip">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-lg mx-auto flex flex-col px-4 sm:px-5 pt-[max(0.875rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] gap-2.5">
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
              ? `last time ${formatDisplayWeight(currentExercise.lastTimeKg, weightUnit)} ${weightUnit}`
              : 'bodyweight'}
          </p>
        </section>

        {/* Looping Exercise Preview Card (active set phase) */}
        {phase === 'active-set' && currentGuide && (() => {
          const primaryDemo =
            userGender === 'Female' ? currentGuide.female : currentGuide.male;
          const secondaryDemo =
            userGender === 'Female' ? currentGuide.male : currentGuide.female;
          const isDemoValid = (m?: { start: string; pull: string }) =>
            Boolean(m?.start && m?.pull) &&
            !failedDemoUrls[m!.start] &&
            !failedDemoUrls[m!.pull];
          const demoMedia = isDemoValid(primaryDemo)
            ? primaryDemo
            : isDemoValid(secondaryDemo)
            ? secondaryDemo
            : undefined;
          const hasWorkingDemo = Boolean(demoMedia);
          const isPull = demoPhase === 1;

          return (
            <section
              aria-label={`${currentExercise.name} form preview`}
              className="relative w-full aspect-[16/10] sm:aspect-[4/3] rounded-[20px] overflow-hidden bg-surface-container-low border border-outline-variant shrink-0"
            >
              {hasWorkingDemo && demoMedia ? (
                <>
                  <img
                    src={demoMedia.start}
                    alt={`${currentGuide.title} starting position`}
                    loading="eager"
                    decoding="async"
                    onError={() =>
                      setFailedDemoUrls((prev) => ({ ...prev, [demoMedia.start]: true }))
                    }
                    className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
                      isPull ? 'opacity-0' : 'opacity-100'
                    }`}
                  />
                  <img
                    src={demoMedia.pull}
                    alt={`${currentGuide.title} peak movement`}
                    loading="eager"
                    decoding="async"
                    onError={() =>
                      setFailedDemoUrls((prev) => ({ ...prev, [demoMedia.pull]: true }))
                    }
                    className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
                      isPull ? 'opacity-100' : 'opacity-0'
                    }`}
                  />
                </>
              ) : (
                <MovementDiagramFallback
                  visual={currentGuide.movementVisual}
                  isPull={isPull}
                  title={currentGuide.title}
                />
              )}

              {/* Top-left Phase Indicator */}
              <div className="absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-primary/80 text-on-primary backdrop-blur-sm">
                <span
                  className={`w-1.5 h-1.5 rounded-full transition-colors ${
                    isPull ? 'bg-brand-lime' : 'bg-on-primary/70'
                  }`}
                  aria-hidden="true"
                />
                <span className="font-label text-[11px] leading-[14px] font-medium">
                  {isPull ? currentGuide.phase2 : currentGuide.phase1}
                </span>
              </div>

              {/* Bottom Controls: Play/Pause + Open Full Guide */}
              <div className="absolute bottom-2.5 inset-x-2.5 z-10 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setDemoPlaying((prev) => !prev)}
                  aria-label={demoPlaying ? 'Pause form preview' : 'Play form preview'}
                  aria-pressed={demoPlaying}
                  className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-full bg-primary/85 text-on-primary backdrop-blur-sm font-label text-xs font-semibold active:scale-95 transition-transform"
                >
                  {demoPlaying ? (
                    <Pause className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  )}
                  <span>{demoPlaying ? 'Pause' : 'Play'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setGuideOpen(true)}
                  aria-label={`Open full guide for ${currentExercise.name}`}
                  className="inline-flex items-center gap-1.5 px-3.5 min-h-[38px] rounded-full bg-surface/95 text-on-surface border border-outline-variant/80 backdrop-blur-sm font-label text-xs font-semibold active:scale-95 transition-transform hover:bg-surface"
                >
                  <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Full guide</span>
                </button>
              </div>
            </section>
          );
        })()}

        {/* Completed Sets (compact pills) */}
        {completedSets.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {completedSets.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setEditingSetId(s.id);
                  setWeightInput(toDisplayWeight(s.weightKg, weightUnit));
                  setRepsInput(s.reps);
                  setPhase('active-set');
                }}
                aria-label={`Edit set ${s.setNumber}: ${formatDisplayWeight(s.weightKg, weightUnit)} ${weightUnit} by ${s.reps}`}
                className="min-h-[36px] pl-1.5 pr-2.5 py-1 rounded-full bg-surface-container-low border border-outline-variant flex items-center gap-1.5 hover:bg-surface-container active:scale-95 transition-all"
              >
                <span className="w-[18px] h-[18px] rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                  <Check className="w-3 h-3" strokeWidth={2.75} aria-hidden="true" />
                </span>
                <span className="font-label text-[11px] font-semibold text-on-surface">
                  S{s.setNumber}
                </span>
                <span className="font-mono text-[11px] font-medium text-on-surface-variant tabular-nums">
                  {formatDisplayWeight(s.weightKg, weightUnit)}×{s.reps}
                </span>
                <Pencil className="w-2.5 h-2.5 text-outline shrink-0" aria-hidden="true" />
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

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const currentRemaining =
                      restEndsAtRef.current !== null
                        ? Math.max(0, Math.ceil((restEndsAtRef.current - Date.now()) / 1000))
                        : restSeconds;
                    const nextVal = Math.max(0, currentRemaining - 15);
                    restEndsAtRef.current = Date.now() + nextVal * 1000;
                    setRestSeconds(nextVal);
                  }}
                  className="min-h-10 px-4 py-2 rounded-full border border-outline-variant bg-surface font-label text-xs font-semibold text-on-surface hover:bg-surface-container active:scale-95 transition-all"
                >
                  −15s
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const currentRemaining =
                      restEndsAtRef.current !== null
                        ? Math.max(0, Math.ceil((restEndsAtRef.current - Date.now()) / 1000))
                        : restSeconds;
                    const nextVal = currentRemaining + 15;
                    restEndsAtRef.current = Date.now() + nextVal * 1000;
                    if (nextVal > restTotalSeconds) {
                      setRestTotalSeconds(nextVal);
                    }
                    setRestSeconds(nextVal);
                  }}
                  className="min-h-10 px-4 py-2 rounded-full border border-outline-variant bg-surface font-label text-xs font-semibold text-on-surface hover:bg-surface-container active:scale-95 transition-all"
                >
                  +15s
                </button>
                <button
                  type="button"
                  onClick={handleSkipRest}
                  className="min-h-10 px-5 py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all"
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
            {/* Compact Active Set Card */}
            {activeSet && (
              <section className="rounded-[18px] border-[1.5px] border-primary bg-surface p-2.5 flex flex-col gap-2">
                <div className="flex items-center justify-between px-0.5">
                  <span className="font-label text-[10px] font-semibold text-primary tracking-wider uppercase">
                    Set {activeSet.setNumber}
                  </span>
                  {editingSetId && (
                    <button
                      type="button"
                      onClick={() => setEditingSetId(null)}
                      className="min-h-[36px] inline-flex items-center px-1 font-label text-[11px] font-medium text-on-surface-variant hover:text-on-surface"
                    >
                      Cancel edit
                    </button>
                  )}
                </div>

                {/* Compact Horizontal Weight & Reps Row */}
                <div className="grid grid-cols-2 gap-2">
                  {/* Weight Mini Widget */}
                  <div className="rounded-xl bg-surface-container-low px-2 py-1.5 flex flex-col items-center gap-1">
                    <span className="font-label text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant leading-none">
                      Weight ({weightUnit})
                    </span>
                    <div className="w-full flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setWeightInput((prev) =>
                            Math.max(0, prev - (weightUnit === 'lb' ? 5 : 2.5))
                          )
                        }
                        aria-label="Decrease weight"
                        className="w-10 h-10 rounded-full border border-outline-variant bg-surface text-primary flex items-center justify-center shrink-0 hover:bg-surface-container active:scale-95 transition-all"
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="font-headline text-[19px] leading-none font-bold text-on-surface tabular-nums min-w-0">
                        {formatKg(weightInput)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setWeightInput((prev) => prev + (weightUnit === 'lb' ? 5 : 2.5))
                        }
                        aria-label="Increase weight"
                        className="w-10 h-10 rounded-full border border-outline-variant bg-surface text-primary flex items-center justify-center shrink-0 hover:bg-surface-container active:scale-95 transition-all"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {/* Reps Mini Widget */}
                  <div className="rounded-xl bg-surface-container-low px-2 py-1.5 flex flex-col items-center gap-1">
                    <span className="font-label text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant leading-none">
                      Reps
                    </span>
                    <div className="w-full flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          setRepsInput((prev) => Math.max(1, prev - 1))
                        }
                        aria-label="Decrease reps"
                        className="w-10 h-10 rounded-full border border-outline-variant bg-surface text-primary flex items-center justify-center shrink-0 hover:bg-surface-container active:scale-95 transition-all"
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="font-headline text-[19px] leading-none font-bold text-on-surface tabular-nums min-w-0">
                        {repsInput}
                      </span>
                      <button
                        type="button"
                        onClick={() => setRepsInput((prev) => prev + 1)}
                        aria-label="Increase reps"
                        className="w-10 h-10 rounded-full border border-outline-variant bg-surface text-primary flex items-center justify-center shrink-0 hover:bg-surface-container active:scale-95 transition-all"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleLogActiveSet}
                  className="min-h-[44px] rounded-full bg-primary text-on-primary font-title text-sm font-bold flex items-center justify-center hover:bg-secondary active:scale-[0.98] transition-all"
                >
                  {editingSetId ? 'Save set' : 'Log set'}
                </button>
              </section>
            )}

            {/* Upcoming Sets + Add Set (compact single-row strip) */}
            <div className="flex flex-wrap items-center gap-1.5">
              {upcomingSets.map((s) => (
                <div
                  key={s.id}
                  className="h-7 pl-1 pr-2 rounded-full border border-outline-variant bg-surface flex items-center gap-1.5 text-on-surface-variant"
                >
                  <span className="w-[18px] h-[18px] rounded-full border border-surface-container-highest flex items-center justify-center font-mono text-[10px] font-semibold shrink-0">
                    {s.setNumber}
                  </span>
                  <span className="font-mono text-[11px] font-medium tabular-nums">
                    {formatDisplayWeight(s.weightKg, weightUnit)}×{s.reps}
                  </span>
                </div>
              ))}

              <button
                type="button"
                onClick={handleAddSet}
                className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1 rounded-full border border-dashed border-outline-variant bg-surface-container-low font-label text-[11px] font-semibold text-on-surface hover:bg-surface-container active:scale-95 transition-all"
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
                <span>Add set</span>
              </button>
            </div>
          </>
        )}

        {bottomActionButton}
      </div>

      {/* Full Exercise Guide Overlay (keeps session timer & logged sets intact) */}
      {guideOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-surface">
          <ExerciseGuideView
            initialExerciseName={currentExercise.name}
            setsRepsOverride={currentExercise.setsReps}
            muscleGroupOverride={currentExercise.muscle}
            contextLabel={focusHeadline}
            onBack={() => setGuideOpen(false)}
          />
        </div>
      )}
    </div>
  );
}
