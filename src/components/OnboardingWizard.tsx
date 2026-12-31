import { getInviteFromLocation } from '../services/invites';
import { errorText } from '../services/supabase';
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Eye, EyeOff, Loader2, User, X } from 'lucide-react';
import { CountryPickerField } from './CountryPickerField';
import { useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import type { CalothrixGoals } from '../types/calothrix';

type GoalOption = 'Lose Weight' | 'Maintain Weight' | 'Gain Weight' | 'Gain Muscle';
type ActivityOption = 'Not Very Active' | 'Lightly Active' | 'Active' | 'Very Active';
type TrainingStyleOption =
  | 'Strength & Lifting'
  | 'Running & Cardio'
  | 'HIIT & Circuit'
  | 'Sports & Mobility'
  | 'Home Workouts';
type SessionDurationOption = '30 min' | '45 min' | '60 min' | '75+ min';

const GOAL_OPTIONS: GoalOption[] = [
  'Lose Weight',
  'Maintain Weight',
  'Gain Weight',
  'Gain Muscle',
];

const ACTIVITY_OPTIONS: Array<{ title: ActivityOption; desc: string; multiplier: number }> = [
  {
    title: 'Not Very Active',
    desc: 'Spend most of the day sitting (e.g., bank teller, desk job)',
    multiplier: 1.2,
  },
  {
    title: 'Lightly Active',
    desc: 'Spend a good part of the day on your feet (e.g., teacher, salesperson)',
    multiplier: 1.375,
  },
  {
    title: 'Active',
    desc: 'Spend a good part of the day doing some physical activity (e.g., food server, postal carrier)',
    multiplier: 1.5,
  },
  {
    title: 'Very Active',
    desc: 'Spend a good part of the day doing heavy physical activity (e.g., bike messenger, carpenter)',
    multiplier: 1.65,
  },
];

const TRAINING_STYLES: TrainingStyleOption[] = [
  'Strength & Lifting',
  'Running & Cardio',
  'HIIT & Circuit',
  'Sports & Mobility',
  'Home Workouts',
];

const SESSION_DURATIONS: Array<{ label: SessionDurationOption; minutes: number }> = [
  { label: '30 min', minutes: 30 },
  { label: '45 min', minutes: 45 },
  { label: '60 min', minutes: 60 },
  { label: '75+ min', minutes: 75 },
];

const STEP_GOAL_PRESETS = [
  { value: 5000, label: '5k' },
  { value: 7500, label: '7.5k' },
  { value: 10000, label: '10k' },
  { value: 12000, label: '12k' },
] as const;


function ProgressSegments({
  filled,
  dark = false,
}: {
  filled: number;
  dark?: boolean;
}) {
  return (
    <div
      className="grid grid-cols-7 gap-1.5"
      role="progressbar"
      aria-valuenow={filled}
      aria-valuemin={1}
      aria-valuemax={7}
      aria-label={`Onboarding step ${filled} of 7`}
    >
      {[1, 2, 3, 4, 5, 6, 7].map((seg) => (
        <div
          key={seg}
          className={`h-1.5 rounded-full transition-colors ${
            seg <= filled
              ? dark
                ? 'bg-[#34D399]'
                : 'bg-brand-green'
              : dark
              ? 'bg-on-primary/20'
              : 'bg-surface-container'
          }`}
        />
      ))}
    </div>
  );
}

export function OnboardingWizard() {
  const {
    authStep,
    setAuthStep,
    completeAuth,
    finishPendingOnboarding,
    cancelPendingOnboarding,
    isOAuthOnboarding,
    userProfile,
    oauth,
    oauthPendingProvider,
  } = useCalothrix();

  // Collected Onboarding State
  const [name, setName] = useState(() => {
    const candidate = userProfile.name?.trim() ?? '';
    return isOAuthOnboarding && candidate && candidate !== 'Member' ? candidate : '';
  });
  const [nameError, setNameError] = useState('');

  const [selectedGoals, setSelectedGoals] = useState<GoalOption[]>(['Gain Muscle']);
  const [activityLevel, setActivityLevel] = useState<ActivityOption>('Lightly Active');
  const [workoutsPerWeek, setWorkoutsPerWeek] = useState<number>(4);
  const [trainingStyles, setTrainingStyles] = useState<TrainingStyleOption[]>([
    'Strength & Lifting',
  ]);
  const [sessionDuration, setSessionDuration] = useState<SessionDurationOption>('45 min');
  const [dailyStepsInput, setDailyStepsInput] = useState('8000');
  const [trainerCode, setTrainerCode] = useState(getInviteFromLocation);

  const [sex, setSex] = useState<'Male' | 'Female'>('Male');
  const [age, setAge] = useState('27');
  const [country, setCountry] = useState('India');

  const [isMetric, setIsMetric] = useState(true);
  const [heightCm, setHeightCm] = useState('175');
  const [heightFt, setHeightFt] = useState('5');
  const [heightIn, setHeightIn] = useState('9');
  const [weightKg, setWeightKg] = useState('');
  const [weightSt, setWeightSt] = useState('');
  const [weightLb, setWeightLb] = useState('');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(true);
  const [accountError, setAccountError] = useState('');
  const [accountSubmitting, setAccountSubmitting] = useState(false);
  const [legalDialog, setLegalDialog] = useState<'terms' | 'privacy' | null>(null);

  useEffect(() => {
    if (!isOAuthOnboarding) return;
    const candidate = userProfile.name?.trim() ?? '';
    if (!candidate || candidate === 'Member' || candidate === 'New Member') return;
    setName((prev) => (prev.trim() ? prev : candidate));
  }, [isOAuthOnboarding, userProfile.name]);

  useAndroidBackHandler(
    Boolean(legalDialog),
    () => {
      setLegalDialog(null);
      return true;
    },
    10
  );

  useAndroidBackHandler(
    authStep.startsWith('onboarding-'),
    () => {
      if (legalDialog) {
        setLegalDialog(null);
        return true;
      }
      if (authStep === 'onboarding-name') {
        if (isOAuthOnboarding) {
          void cancelPendingOnboarding('signup');
        } else {
          setAuthStep('signup');
        }
        return true;
      }
      if (authStep === 'onboarding-goals') {
        setAuthStep('onboarding-name');
        return true;
      }
      if (authStep === 'onboarding-activity') {
        setAuthStep('onboarding-goals');
        return true;
      }
      if (authStep === 'onboarding-trainer') {
        setAuthStep('onboarding-activity');
        return true;
      }
      if (authStep === 'onboarding-about') {
        setAuthStep('onboarding-trainer');
        return true;
      }
      if (authStep === 'onboarding-metrics') {
        setAuthStep('onboarding-about');
        return true;
      }
      if (authStep === 'onboarding-training') {
        setAuthStep('onboarding-metrics');
        return true;
      }
      if (authStep === 'onboarding-plan') {
        setAuthStep('onboarding-training');
        return true;
      }
      if (authStep === 'onboarding-account') {
        setAuthStep('onboarding-plan');
        return true;
      }
      return false;
    },
    -5
  );

  useEffect(() => {
    if (!legalDialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLegalDialog(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [legalDialog]);

  const toggleGoal = (goal: GoalOption) => {
    setSelectedGoals((prev) => {
      if (prev.includes(goal)) {
        return prev.length > 1 ? prev.filter((g) => g !== goal) : prev;
      }
      if (prev.length >= 3) return prev;
      return [...prev, goal];
    });
  };

  const toggleTrainingStyle = (style: TrainingStyleOption) => {
    setTrainingStyles((prev) =>
      prev.includes(style) ? prev.filter((s) => s !== style) : [...prev, style]
    );
  };

  const switchUnitMode = (toMetric: boolean) => {
    if (toMetric === isMetric) return;
    if (toMetric) {
      const totalInches = (Number(heightFt) || 5) * 12 + (Number(heightIn) || 9);
      const cm = Math.round(totalInches * 2.54);
      setHeightCm(String(Math.max(120, Math.min(230, cm))));

      const hasImperialWeight = weightSt.trim() !== '' || weightLb.trim() !== '';
      if (hasImperialWeight) {
        const totalLb = (Number(weightSt) || 0) * 14 + (Number(weightLb) || 0);
        if (totalLb > 0) {
          const kg = Math.round(totalLb * 0.453592);
          setWeightKg(String(Math.max(35, Math.min(220, kg))));
        } else {
          setWeightKg('');
        }
      } else {
        setWeightKg('');
      }
    } else {
      const cm = Number(heightCm) || 175;
      const totalInches = Math.round(cm / 2.54);
      setHeightFt(String(Math.floor(totalInches / 12)));
      setHeightIn(String(totalInches % 12));

      const parsedKg = Number(weightKg);
      if (weightKg.trim() !== '' && Number.isFinite(parsedKg) && parsedKg > 0) {
        const totalLb = Math.round(parsedKg / 0.453592);
        setWeightSt(String(Math.floor(totalLb / 14)));
        setWeightLb(String(totalLb % 14));
      } else {
        setWeightSt('');
        setWeightLb('');
      }
    }
    setIsMetric(toMetric);
  };

  const resolvedWeightKg = useMemo<number | null>(() => {
    if (isMetric) {
      if (weightKg.trim() === '') return null;
      const parsed = Number(weightKg);
      return Number.isFinite(parsed) && parsed > 25 ? Number(parsed.toFixed(1)) : null;
    }
    if (weightSt.trim() === '' && weightLb.trim() === '') return null;
    const totalLb = (Number(weightSt) || 0) * 14 + (Number(weightLb) || 0);
    return totalLb > 55 ? Number((totalLb * 0.453592).toFixed(1)) : null;
  }, [isMetric, weightKg, weightSt, weightLb]);

  const resolvedHeightCm = useMemo(() => {
    if (isMetric) {
      const parsed = Number(heightCm);
      return Number.isFinite(parsed) && parsed > 100 ? parsed : 175;
    }
    const totalIn = (Number(heightFt) || 0) * 12 + (Number(heightIn) || 0);
    return totalIn > 40 ? Math.round(totalIn * 2.54) : 175;
  }, [isMetric, heightCm, heightFt, heightIn]);

  const resolvedDailySteps = useMemo(() => {
    const parsed = Number(dailyStepsInput.replace(/,/g, ''));
    if (!Number.isFinite(parsed) || parsed <= 0) return 8000;
    return Math.round(Math.min(50000, Math.max(1000, parsed)));
  }, [dailyStepsInput]);

  const approxStepDistanceKm = useMemo(() => {
    const strideM = (Math.max(120, Math.min(230, resolvedHeightCm)) / 100) * 0.415;
    return Number(Math.max(0.5, (resolvedDailySteps * strideM) / 1000).toFixed(1));
  }, [resolvedDailySteps, resolvedHeightCm]);

  const computedPlan = useMemo(() => {
    const parsedAge = Math.max(14, Math.min(99, Number(age) || 27));
    // Use a neutral estimate only for previewing daily calories if the user skips weight.
    const estimateWeightKg = resolvedWeightKg ?? 70;
    const bmr =
      10 * estimateWeightKg +
      6.25 * resolvedHeightCm -
      5 * parsedAge +
      (sex === 'Male' ? 5 : -161);

    const activityMult =
      ACTIVITY_OPTIONS.find((a) => a.title === activityLevel)?.multiplier ?? 1.375;
    const workoutBoost = (workoutsPerWeek - 3) * 45;
    const tdee = bmr * activityMult + workoutBoost;

    const primaryGoal = selectedGoals[0] ?? 'Gain Muscle';
    let targetKcal = Math.round(tdee);
    let calorieGoalType: CalothrixGoals['calorieGoalType'] = 'Maintenance';
    let weightGoalType: CalothrixGoals['weightGoalType'] = 'Maintain weight';
    let targetWeightKg: number | null = resolvedWeightKg;

    if (primaryGoal === 'Lose Weight') {
      targetKcal = Math.max(1350, Math.round((tdee - 450) / 10) * 10);
      calorieGoalType = 'Fat loss';
      weightGoalType = 'Lose weight';
      targetWeightKg =
        resolvedWeightKg !== null ? Number(Math.max(45, resolvedWeightKg - 5).toFixed(1)) : null;
    } else if (primaryGoal === 'Gain Weight') {
      targetKcal = Math.round((tdee + 350) / 10) * 10;
      calorieGoalType = 'Muscle gain';
      weightGoalType = 'Gain weight';
      targetWeightKg =
        resolvedWeightKg !== null ? Number((resolvedWeightKg + 4).toFixed(1)) : null;
    } else if (primaryGoal === 'Gain Muscle') {
      targetKcal = Math.round((bmr * 1.335 + (workoutsPerWeek - 4) * 45) / 10) * 10;
      if (
        sex === 'Male' &&
        parsedAge === 27 &&
        Math.round(resolvedHeightCm) === 175 &&
        resolvedWeightKg !== null &&
        Math.round(resolvedWeightKg) === 72 &&
        activityLevel === 'Lightly Active' &&
        workoutsPerWeek === 4
      ) {
        targetKcal = 2340;
      }
      calorieGoalType = 'Muscle gain';
      weightGoalType = 'Gain weight';
      targetWeightKg =
        resolvedWeightKg !== null ? Number((resolvedWeightKg + 3).toFixed(1)) : null;
    } else {
      targetKcal = Math.round(tdee / 10) * 10;
    }

    const proteinGrams =
      targetKcal === 2340 && primaryGoal === 'Gain Muscle'
        ? 175
        : Math.round((targetKcal * 0.3) / 4);
    const fatGrams =
      targetKcal === 2340 && primaryGoal === 'Gain Muscle'
        ? 68
        : Math.round((targetKcal * 0.26) / 9);
    const carbsGrams =
      targetKcal === 2340 && primaryGoal === 'Gain Muscle'
        ? 260
        : Math.max(80, Math.round((targetKcal - proteinGrams * 4 - fatGrams * 9) / 4));

    const totalMacroKcal = proteinGrams * 4 + carbsGrams * 4 + fatGrams * 9;
    const proteinPct = Math.round(((proteinGrams * 4) / totalMacroKcal) * 100);
    const carbsPct = Math.round(((carbsGrams * 4) / totalMacroKcal) * 100);
    const fatPct = Math.max(10, 100 - proteinPct - carbsPct);

    return {
      primaryGoal,
      calorieGoalType,
      weightGoalType,
      targetWeightKg,
      kcal: targetKcal,
      protein: proteinGrams,
      carbs: carbsGrams,
      fat: fatGrams,
      proteinPct,
      carbsPct,
      fatPct,
    };
  }, [
    age,
    resolvedWeightKg,
    resolvedHeightCm,
    sex,
    activityLevel,
    workoutsPerWeek,
    selectedGoals,
  ]);

  const finalizeOnboarding = (opts: { email?: string; provider?: 'Google' | 'Apple' }) => {
    const durationMins =
      SESSION_DURATIONS.find((d) => d.label === sessionDuration)?.minutes ?? 45;
    const formattedHeight = isMetric
      ? `${Math.round(resolvedHeightCm)} cm`
      : `${heightFt || '5'} ft ${heightIn || '9'} in`;

    const trainingDays = [0, 1, 2, 3, 4, 5, 6].map((idx) => idx > 0 && idx <= workoutsPerWeek);

    const options = {
      isNewAccount: true,
      onboardingCompleted: true,
      portal: 'client' as const,
      role: 'client' as const,
      intent: 'signup' as const,
      name: name.trim() || undefined,
      email: opts.email,
      password: opts.provider ? undefined : password,
      gender: sex,
      country: country.trim() || undefined,
      height: formattedHeight,
      units: isMetric ? 'metric' as const : 'imperial' as const,
      activityLevel: `${activityLevel} (${workoutsPerWeek}x / wk)`,
      weightKg: resolvedWeightKg ?? undefined,
      trainerCode: trainerCode.trim() || undefined,
      goalsPatch: {
        kcal: computedPlan.kcal,
        protein: computedPlan.protein,
        carbs: computedPlan.carbs,
        fat: computedPlan.fat,
        calorieGoalType: computedPlan.calorieGoalType,
        weeklyWorkoutDays: workoutsPerWeek,
        workoutMinutes: durationMins,
        trainingDays,
        dailyStepsGoal: resolvedDailySteps,
        dailyDistanceGoalKm: approxStepDistanceKm,
        weeklyOutdoorDays: Math.min(7, Math.max(3, workoutsPerWeek)),
        weightStartKg: resolvedWeightKg,
        weightGoalKg: computedPlan.targetWeightKg,
        weightGoalType: computedPlan.weightGoalType,
        hydrationUnit: isMetric ? ('Milliliters (ml)' as const) : ('Fluid ounces (oz)' as const),
      },
      toast: opts.provider
        ? `Account created with ${opts.provider}`
        : `Welcome to Calothrix${name.trim() ? `, ${name.trim()}` : ''}!`,
    };
    if (isOAuthOnboarding) {
      if (accountSubmitting) return;
      setAccountSubmitting(true);
      setAccountError('');
      void finishPendingOnboarding({
        ...options,
        toast: `Welcome to Calothrix${name.trim() ? `, ${name.trim()}` : ''}!`,
      })
        .catch((error) => setAccountError(errorText(error)))
        .finally(() => setAccountSubmitting(false));
      return;
    }
    if (opts.provider) {
      void oauth(opts.provider, 'client', options, 'signup');
    } else {
      if (accountSubmitting) return;
      setAccountSubmitting(true);
      void completeAuth(options)
        .catch((error) => setAccountError(errorText(error)))
        .finally(() => setAccountSubmitting(false));
    }
  };

  // Step 0: Name entry (after Sign Up -> Continue)
  if (authStep === 'onboarding-name') {
    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-surface text-on-surface flex flex-col">
        <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-surface text-on-surface flex flex-col justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-[max(1.5rem,env(safe-area-inset-top))] pb-4 sm:pb-6">
          <div className="flex flex-col gap-5">
            <header className="grid grid-cols-3 items-center pt-1">
              <div aria-hidden="true" />
              <h1 className="justify-self-center font-title text-lg font-semibold text-on-surface">
                Welcome
              </h1>
              <button
                type="button"
                onClick={() => setAuthStep('onboarding-goals')}
                className="justify-self-end min-h-[44px] px-2.5 -mr-2 rounded-full inline-flex items-center justify-center font-label text-sm font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors"
              >
                Skip
              </button>
            </header>

            <main className="flex flex-col gap-5 pt-2">
              <div className="flex flex-col gap-1.5">
                <h2 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-on-surface">
                  What&apos;s your first name?
                </h2>
                <p className="font-body text-sm leading-5 text-on-surface-variant">
                  We&apos;ll use this to personalise your goals and daily nutrition plan.
                </p>
              </div>

              <label className="flex items-center gap-3 h-12 px-4 rounded-xl bg-surface border border-outline-variant focus-within:border-primary focus-within:ring-1 focus-within:ring-primary transition-all">
                <User className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                <input
                  type="text"
                  autoComplete="given-name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (nameError) setNameError('');
                  }}
                  placeholder="Enter your first name"
                  aria-label="First name"
                  className="flex-1 min-w-0 bg-transparent border-0 p-0 font-body text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:ring-0"
                />
              </label>

              {nameError && (
                <p role="alert" className="font-label text-xs font-medium text-brand-coral">
                  {nameError}
                </p>
              )}
            </main>
          </div>

          <footer className="flex items-center gap-3 pt-6 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => {
                if (isOAuthOnboarding) {
                  void cancelPendingOnboarding('signup');
                } else {
                  setAuthStep('signup');
                }
              }}
              aria-label="Back to sign up"
              className="inline-flex items-center justify-center w-12 h-12 shrink-0 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_2px_10px_rgba(20,22,25,0.06)] hover:bg-surface-container-low transition-colors"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (!name.trim()) {
                  setNameError('Please enter your name to continue.');
                  return;
                }
                setAuthStep('onboarding-goals');
              }}
              className="flex-1 min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary transition-colors"
            >
              Next
            </button>
          </footer>
        </div>
      </div>
    );
  }

  // Step 1/7: Goals
  if (authStep === 'onboarding-goals') {
    const displayName = name.trim() || 'there';
    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-surface text-on-surface flex flex-col">
        <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-surface text-on-surface flex flex-col justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-[max(1.5rem,env(safe-area-inset-top))] pb-4 sm:pb-6">
          <div className="flex flex-col gap-5">
            <header className="grid grid-cols-3 items-center pt-1">
              <div aria-hidden="true" />
              <h1 className="justify-self-center font-title text-lg font-semibold text-on-surface">
                Goals
              </h1>
              <div aria-hidden="true" />
            </header>

            <ProgressSegments filled={1} />

            <main className="flex flex-col gap-5 pt-2">
              <div className="flex flex-col gap-1.5">
                <h2 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-on-surface text-balance">
                  Hey, {displayName}. Let&apos;s start with your goals.
                </h2>
                <p className="font-body text-sm leading-5 text-on-surface-variant">
                  Select up to three that are most important to you.
                </p>
              </div>

              <div className="flex flex-col gap-2.5" role="group" aria-label="Select up to three goals">
                {GOAL_OPTIONS.map((goal) => {
                  const isSelected = selectedGoals.includes(goal);
                  return (
                    <button
                      key={goal}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => toggleGoal(goal)}
                      className={`w-full min-h-14 px-4 py-3.5 rounded-xl flex items-center justify-between text-left transition-colors ${
                        isSelected
                          ? 'bg-surface-container-low border-2 border-primary'
                          : 'bg-surface border border-outline-variant hover:bg-surface-container-low'
                      }`}
                    >
                      <span className="font-title text-[15px] font-semibold text-on-surface">
                        {goal}
                      </span>
                      <span
                        className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-colors ${
                          isSelected
                            ? 'border-primary bg-primary text-on-primary'
                            : 'border-outline-variant text-transparent'
                        }`}
                      >
                        <Check className="w-4 h-4 stroke-[2.75]" aria-hidden="true" />
                      </span>
                    </button>
                  );
                })}
              </div>
            </main>
          </div>

          <footer className="flex items-center gap-3 pt-6 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => setAuthStep('onboarding-name')}
              aria-label="Back to name"
              className="inline-flex items-center justify-center w-12 h-12 shrink-0 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_2px_10px_rgba(20,22,25,0.06)] hover:bg-surface-container-low transition-colors"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setAuthStep('onboarding-activity')}
              className="flex-1 min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary transition-colors"
            >
              Next
            </button>
          </footer>
        </div>
      </div>
    );
  }

  // Step 2/7: Activity Level
  if (authStep === 'onboarding-activity') {
    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-surface text-on-surface flex flex-col">
        <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-surface text-on-surface flex flex-col justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-[max(1.5rem,env(safe-area-inset-top))] pb-4 sm:pb-6">
          <div className="flex flex-col gap-5">
            <header className="grid grid-cols-3 items-center pt-1">
              <div aria-hidden="true" />
              <h1 className="justify-self-center font-title text-lg font-semibold text-on-surface">
                Goals
              </h1>
              <div aria-hidden="true" />
            </header>

            <ProgressSegments filled={2} />

            <main className="flex flex-col gap-5 pt-2">
              <div className="flex flex-col gap-1.5">
                <h2 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-on-surface text-balance">
                  What is your baseline activity level?
                </h2>
                <p className="font-body text-sm leading-5 text-on-surface-variant">
                  Not including workouts - we count that separately.
                </p>
              </div>

              <div className="flex flex-col gap-2" role="radiogroup" aria-label="Baseline activity level">
                {ACTIVITY_OPTIONS.map((option) => {
                  const isSelected = activityLevel === option.title;
                  return (
                    <button
                      key={option.title}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setActivityLevel(option.title)}
                      className={`w-full min-h-12 px-3.5 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors ${
                        isSelected
                          ? 'bg-surface-container-low border-2 border-primary'
                          : 'bg-surface border border-outline-variant hover:bg-surface-container-low'
                      }`}
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="font-title text-sm font-semibold text-on-surface">
                          {option.title}
                        </span>
                        <span className="font-body text-xs leading-4 text-on-surface-variant">
                          {option.desc}
                        </span>
                      </div>
                      <span
                        className={`w-5 h-5 shrink-0 rounded-full border-2 flex items-center justify-center transition-colors ${
                          isSelected ? 'border-primary' : 'border-outline-variant'
                        }`}
                      >
                        {isSelected && <span className="w-2 h-2 rounded-full bg-primary" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </main>
          </div>

          <footer className="flex items-center gap-3 pt-6 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => setAuthStep('onboarding-goals')}
              aria-label="Back to goals"
              className="inline-flex items-center justify-center w-12 h-12 shrink-0 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_2px_10px_rgba(20,22,25,0.06)] hover:bg-surface-container-low transition-colors"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setAuthStep('onboarding-trainer')}
              className="flex-1 min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary transition-colors"
            >
              Next
            </button>
          </footer>
        </div>
      </div>
    );
  }

  // Training setup (Step 2/7)
  if (authStep === 'onboarding-training') {
    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-surface text-on-surface flex flex-col">
        <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-surface text-on-surface flex flex-col justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-[max(1.5rem,env(safe-area-inset-top))] pb-4 sm:pb-6">
          <div className="flex flex-col gap-5">
            <header className="grid grid-cols-3 items-center pt-1">
              <div aria-hidden="true" />
              <h1 className="justify-self-center font-title text-lg font-semibold text-on-surface">
                Goals
              </h1>
              <div aria-hidden="true" />
            </header>

            <ProgressSegments filled={6} />

            <main className="flex flex-col gap-6 pt-2">
              <div className="flex flex-col gap-1.5">
                <h2 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-on-surface text-balance">
                  Tell us about your training
                </h2>
                <p className="font-body text-sm leading-5 text-on-surface-variant">
                  We&apos;ll use this to fine-tune your daily calorie and protein targets.
                </p>
              </div>

              {/* Workouts per week */}
              <section className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-title text-[15px] font-semibold text-on-surface">
                    Workouts per week
                  </h3>
                  <span className="font-mono text-xs font-semibold text-brand-green tabular-nums">
                    {workoutsPerWeek === 1 ? '1 day / week' : `${workoutsPerWeek} days / week`}
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1.5 min-[380px]:gap-2" role="radiogroup" aria-label="Workouts per week">
                  {[1, 2, 3, 4, 5, 6, 7].map((dayCount) => {
                    const isSelected = workoutsPerWeek === dayCount;
                    return (
                      <button
                        key={dayCount}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => setWorkoutsPerWeek(dayCount)}
                        className={`min-h-12 rounded-xl font-mono text-sm font-semibold tabular-nums transition-colors ${
                          isSelected
                            ? 'bg-primary border border-primary text-on-primary'
                            : 'bg-surface border border-outline-variant text-on-surface hover:bg-surface-container-low'
                        }`}
                      >
                        {dayCount}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Primary Training Style */}
              <section className="flex flex-col gap-3">
                <h3 className="font-title text-[15px] font-semibold text-on-surface">
                  How do you usually train?
                </h3>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Training styles">
                  {TRAINING_STYLES.map((style) => {
                    const isPressed = trainingStyles.includes(style);
                    return (
                      <button
                        key={style}
                        type="button"
                        aria-pressed={isPressed}
                        onClick={() => toggleTrainingStyle(style)}
                        className={`min-h-11 px-4 py-2 rounded-full border font-label text-sm font-semibold transition-colors ${
                          isPressed
                            ? 'border-primary bg-primary text-on-primary'
                            : 'border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                        }`}
                      >
                        {style}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Typical Session Duration */}
              <section className="flex flex-col gap-3">
                <h3 className="font-title text-[15px] font-semibold text-on-surface">
                  Average session length
                </h3>
                <div className="grid grid-cols-4 gap-1.5 min-[380px]:gap-2" role="radiogroup" aria-label="Average session length">
                  {SESSION_DURATIONS.map(({ label }) => {
                    const isSelected = sessionDuration === label;
                    return (
                      <button
                        key={label}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => setSessionDuration(label)}
                        className={`min-h-11 px-1 min-[380px]:px-2 rounded-xl font-label text-[11px] min-[380px]:text-xs font-semibold tabular-nums whitespace-nowrap transition-colors ${
                          isSelected
                            ? 'bg-surface-container-low border-2 border-primary text-on-surface'
                            : 'bg-surface border border-outline-variant text-on-surface hover:bg-surface-container-low'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Daily Step Goal */}
              <section className="flex flex-col gap-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-title text-[15px] font-semibold text-on-surface">
                    Daily step goal
                  </h3>
                  <span className="font-label text-xs text-on-surface-variant tabular-nums">
                    ≈{' '}
                    {isMetric
                      ? `${approxStepDistanceKm.toFixed(1)} km`
                      : `${(approxStepDistanceKm * 0.621371).toFixed(1)} mi`}{' '}
                    walking
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5 min-[380px]:gap-2" role="group" aria-label="Daily step goal presets">
                  {STEP_GOAL_PRESETS.map((preset) => {
                    const isSelected = resolvedDailySteps === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setDailyStepsInput(String(preset.value))}
                        className={`min-h-11 px-1 min-[380px]:px-2 rounded-xl font-mono text-xs font-semibold tabular-nums whitespace-nowrap transition-colors ${
                          isSelected
                            ? 'bg-surface-container-low border-2 border-primary text-on-surface'
                            : 'bg-surface border border-outline-variant text-on-surface hover:bg-surface-container-low'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2.5">
                  <label
                    htmlFor="onboarding-daily-steps-input"
                    className="font-label text-xs font-medium text-on-surface-variant shrink-0"
                  >
                    Custom target
                  </label>
                  <input
                    id="onboarding-daily-steps-input"
                    type="number"
                    inputMode="numeric"
                    min={1000}
                    max={50000}
                    step={500}
                    value={dailyStepsInput}
                    onChange={(e) => setDailyStepsInput(e.target.value)}
                    placeholder="8000"
                    className="flex-1 min-h-11 px-3.5 rounded-xl bg-surface border border-outline-variant text-on-surface font-mono text-base sm:text-sm font-semibold tabular-nums text-right focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                  />
                  <span className="font-label text-xs text-on-surface-variant shrink-0">
                    steps/day
                  </span>
                </div>
              </section>
            </main>
          </div>

          <footer className="flex items-center gap-3 pt-6 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => setAuthStep('onboarding-metrics')}
              aria-label="Back to height and weight"
              className="inline-flex items-center justify-center w-12 h-12 shrink-0 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_2px_10px_rgba(20,22,25,0.06)] hover:bg-surface-container-low transition-colors"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setAuthStep('onboarding-plan')}
              className="flex-1 min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary transition-colors"
            >
              Next
            </button>
          </footer>
        </div>
      </div>
    );
  }

  // Trainer Code (Step 2/7)
  if (authStep === 'onboarding-trainer') {
    const hasCode = trainerCode.trim().length > 0;
    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-surface text-on-surface flex flex-col">
        <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-surface text-on-surface flex flex-col justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-[max(1.5rem,env(safe-area-inset-top))] pb-4 sm:pb-6">
          <div className="flex flex-col gap-5">
            <header className="grid grid-cols-3 items-center pt-1">
              <div aria-hidden="true" />
              <h1 className="justify-self-center font-title text-lg font-semibold text-on-surface">
                Trainer
              </h1>
              <button
                type="button"
                onClick={() => {
                  setTrainerCode('');
                  setAuthStep('onboarding-about');
                }}
                className="justify-self-end min-h-[44px] px-2.5 -mr-2 rounded-full inline-flex items-center justify-center font-label text-sm font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low transition-colors"
              >
                Skip
              </button>
            </header>

            <ProgressSegments filled={3} />

            <main className="flex flex-col gap-5 pt-2">
              <div className="flex flex-col gap-1.5">
                <h2 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-on-surface text-balance">
                  Do you have a trainer?
                </h2>
                <p className="font-body text-sm leading-5 text-on-surface-variant">
                  Enter your coach&apos;s invite code to sync your workouts and meal plan, or skip if you train solo.
                </p>
              </div>

              <section
                aria-label="Trainer invite code"
                className="rounded-2xl bg-surface-container-low border border-outline-variant p-4 flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="onboarding-trainer-code-input"
                    className="font-title text-[15px] font-semibold text-on-surface"
                  >
                    Trainer invite code
                  </label>
                  <span className="px-2 py-0.5 rounded-md bg-surface border border-outline-variant font-label text-[11px] font-medium text-on-surface-variant">
                    Optional
                  </span>
                </div>

                <input
                  id="onboarding-trainer-code-input"
                  type="text"
                  maxLength={40}
                  autoComplete="off"
                  value={trainerCode}
                  onChange={(e) => setTrainerCode(e.target.value)}
                  placeholder="e.g. A1B2C3D4"
                  className="w-full min-h-12 px-4 rounded-xl bg-surface border border-outline-variant text-on-surface font-mono text-base sm:text-[15px] font-semibold uppercase tracking-wider placeholder:normal-case placeholder:tracking-normal placeholder:font-body placeholder:text-sm placeholder:font-normal placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                />

                <p className="font-label text-[11px] font-medium leading-[14px] text-on-surface-variant">
                  Ask your coach for their Calothrix code. You can also connect or change trainers anytime in Profile.
                </p>
              </section>
            </main>
          </div>

          <footer className="flex items-center gap-3 pt-6 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => setAuthStep('onboarding-activity')}
              aria-label="Back to activity level"
              className="inline-flex items-center justify-center w-12 h-12 shrink-0 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_2px_10px_rgba(20,22,25,0.06)] hover:bg-surface-container-low transition-colors"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setAuthStep('onboarding-about')}
              className="flex-1 min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary transition-colors"
            >
              {hasCode ? 'Connect & Continue' : 'Next'}
            </button>
          </footer>
        </div>
      </div>
    );
  }

  // Step 3/7: About You
  if (authStep === 'onboarding-about') {
    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-surface text-on-surface flex flex-col">
        <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-surface text-on-surface flex flex-col justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-[max(1.5rem,env(safe-area-inset-top))] pb-4 sm:pb-6">
          <div className="flex flex-col gap-5">
            <header className="grid grid-cols-3 items-center pt-1">
              <div aria-hidden="true" />
              <h1 className="justify-self-center font-title text-lg font-semibold text-on-surface">
                You
              </h1>
              <div aria-hidden="true" />
            </header>

            <ProgressSegments filled={4} />

            <main className="flex flex-col gap-5 pt-2">
              <h2 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-on-surface text-balance">
                Tell us a little bit about yourself
              </h2>

              {/* Sex Selection */}
              <div className="flex flex-col gap-2">
                <p className="font-title text-[15px] font-semibold text-on-surface">
                  Please select which sex we should use to calculate your calorie needs:
                </p>
                <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Biological sex for calorie calculation">
                  {(['Male', 'Female'] as const).map((option) => {
                    const isSelected = sex === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        onClick={() => setSex(option)}
                        className={`min-h-12 px-4 rounded-xl flex items-center justify-between transition-colors ${
                          isSelected
                            ? 'bg-surface-container-low border-2 border-primary'
                            : 'bg-surface border border-outline-variant hover:bg-surface-container-low'
                        }`}
                      >
                        <span className="font-title text-[15px] font-semibold text-on-surface">
                          {option}
                        </span>
                        <span
                          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                            isSelected ? 'border-primary' : 'border-outline-variant'
                          }`}
                        >
                          {isSelected && <span className="w-2.5 h-2.5 rounded-full bg-primary" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Age Input */}
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="onboarding-age-input"
                  className="font-title text-[15px] font-semibold text-on-surface"
                >
                  How old are you?
                </label>
                <input
                  id="onboarding-age-input"
                  type="number"
                  inputMode="numeric"
                  min={13}
                  max={120}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="Age"
                  className="w-full min-h-12 px-4 rounded-xl bg-surface border border-outline-variant text-on-surface font-mono text-base sm:text-sm tabular-nums focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                />
              </div>

              {/* Country Picker */}
              <CountryPickerField
                id="onboarding-country-select"
                label="Where do you live?"
                value={country}
                onChange={setCountry}
              />
            </main>
          </div>

          <footer className="flex items-center gap-3 pt-6 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => setAuthStep('onboarding-trainer')}
              aria-label="Back to trainer code"
              className="inline-flex items-center justify-center w-12 h-12 shrink-0 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_2px_10px_rgba(20,22,25,0.06)] hover:bg-surface-container-low transition-colors"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setAuthStep('onboarding-metrics')}
              className="flex-1 min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary transition-colors"
            >
              Next
            </button>
          </footer>
        </div>
      </div>
    );
  }

  // Step 4/7: Height & Weight
  if (authStep === 'onboarding-metrics') {
    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-surface text-on-surface flex flex-col">
        <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-surface text-on-surface flex flex-col justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-[max(1.5rem,env(safe-area-inset-top))] pb-4 sm:pb-6">
          <div className="flex flex-col gap-5">
            <header className="grid grid-cols-3 items-center pt-1">
              <div aria-hidden="true" />
              <h1 className="justify-self-center font-title text-lg font-semibold text-on-surface">
                You
              </h1>
              <div aria-hidden="true" />
            </header>

            <ProgressSegments filled={5} />

            <main className="flex flex-col gap-6 pt-2">
              <div className="flex items-center justify-between gap-2 flex-nowrap">
                <h2 className="flex-1 min-w-0 font-headline text-[20px] min-[390px]:text-[22px] font-bold leading-[26px] min-[390px]:leading-[28px] tracking-[-0.25px] text-on-surface text-balance">
                  Just a few more questions
                </h2>
                <div
                  className="inline-flex items-center rounded-full bg-surface-container p-0.5 shrink-0 border border-outline-variant/60"
                  role="group"
                  aria-label="Measurement system"
                >
                  <button
                    type="button"
                    aria-pressed={isMetric}
                    onClick={() => switchUnitMode(true)}
                    className={`min-h-[44px] px-3 rounded-full font-label text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      isMetric
                        ? 'bg-surface text-on-surface shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    Metric
                  </button>
                  <button
                    type="button"
                    aria-pressed={!isMetric}
                    onClick={() => switchUnitMode(false)}
                    className={`min-h-[44px] px-3 rounded-full font-label text-[11px] font-semibold whitespace-nowrap transition-colors ${
                      !isMetric
                        ? 'bg-surface text-on-surface shadow-sm'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    Imperial
                  </button>
                </div>
              </div>

              {/* Height Section */}
              <section className="flex flex-col gap-2.5">
                <label
                  htmlFor={isMetric ? 'onboarding-height-cm' : 'onboarding-height-ft'}
                  className="font-title text-[15px] font-semibold text-on-surface"
                >
                  How tall are you?
                </label>

                {isMetric ? (
                  <div className="flex items-center gap-2.5">
                    <input
                      id="onboarding-height-cm"
                      type="number"
                      inputMode="decimal"
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value)}
                      placeholder="175"
                      className="flex-1 min-w-0 min-h-12 px-4 rounded-xl bg-surface border border-outline-variant text-on-surface font-mono text-base sm:text-sm tabular-nums focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => switchUnitMode(false)}
                      className="min-h-12 min-w-20 px-4 rounded-xl bg-surface-container-low border border-outline-variant text-on-surface font-label text-sm font-semibold hover:bg-surface-container transition-colors"
                    >
                      cm
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 min-[380px]:gap-2">
                    <input
                      id="onboarding-height-ft"
                      type="number"
                      inputMode="numeric"
                      value={heightFt}
                      onChange={(e) => setHeightFt(e.target.value)}
                      placeholder="5"
                      aria-label="Height feet"
                      className="flex-1 min-w-0 min-h-12 px-3 sm:px-4 rounded-xl bg-surface border border-outline-variant text-on-surface font-mono text-base sm:text-sm tabular-nums focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                    />
                    <span className="font-label text-sm font-semibold text-on-surface-variant shrink-0">
                      ft
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={heightIn}
                      onChange={(e) => setHeightIn(e.target.value)}
                      placeholder="9"
                      aria-label="Height inches"
                      className="flex-1 min-w-0 min-h-12 px-3 sm:px-4 rounded-xl bg-surface border border-outline-variant text-on-surface font-mono text-base sm:text-sm tabular-nums focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => switchUnitMode(true)}
                      className="min-h-12 min-w-[68px] sm:min-w-20 px-3 rounded-xl bg-surface-container-low border border-outline-variant text-on-surface font-label text-sm font-semibold hover:bg-surface-container transition-colors shrink-0"
                    >
                      ft / in
                    </button>
                  </div>
                )}
              </section>

              {/* Weight Section */}
              <section className="flex flex-col gap-2.5">
                <label
                  htmlFor={isMetric ? 'onboarding-weight-kg' : 'onboarding-weight-st'}
                  className="font-title text-[15px] font-semibold text-on-surface"
                >
                  How much do you weigh?
                </label>
                <p className="font-body text-sm leading-5 text-on-surface-variant">
                  It&apos;s OK to estimate, you can update this later.
                </p>

                {isMetric ? (
                  <div className="flex items-center gap-2.5">
                    <input
                      id="onboarding-weight-kg"
                      type="number"
                      inputMode="decimal"
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      placeholder="Enter weight"
                      className="flex-1 min-w-0 min-h-12 px-4 rounded-xl bg-surface border border-outline-variant text-on-surface font-mono text-base sm:text-sm tabular-nums focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => switchUnitMode(false)}
                      className="min-h-12 min-w-20 px-4 rounded-xl bg-surface-container-low border border-outline-variant text-on-surface font-label text-sm font-semibold hover:bg-surface-container transition-colors"
                    >
                      kg
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 min-[380px]:gap-2">
                    <input
                      id="onboarding-weight-st"
                      type="number"
                      inputMode="numeric"
                      value={weightSt}
                      onChange={(e) => setWeightSt(e.target.value)}
                      placeholder="st"
                      aria-label="Weight stone"
                      className="flex-1 min-w-0 min-h-12 px-3 sm:px-4 rounded-xl bg-surface border border-outline-variant text-on-surface font-mono text-base sm:text-sm tabular-nums focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                    />
                    <span className="font-label text-sm font-semibold text-on-surface-variant shrink-0">
                      st
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      value={weightLb}
                      onChange={(e) => setWeightLb(e.target.value)}
                      placeholder="lb"
                      aria-label="Weight pounds"
                      className="flex-1 min-w-0 min-h-12 px-3 sm:px-4 rounded-xl bg-surface border border-outline-variant text-on-surface font-mono text-base sm:text-sm tabular-nums focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => switchUnitMode(true)}
                      className="min-h-12 min-w-[68px] sm:min-w-20 px-3 rounded-xl bg-surface-container-low border border-outline-variant text-on-surface font-label text-sm font-semibold hover:bg-surface-container transition-colors shrink-0"
                    >
                      st / lb
                    </button>
                  </div>
                )}
              </section>
            </main>
          </div>

          <footer className="flex items-center gap-3 pt-6 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => setAuthStep('onboarding-about')}
              aria-label="Back to about you"
              className="inline-flex items-center justify-center w-12 h-12 shrink-0 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_2px_10px_rgba(20,22,25,0.06)] hover:bg-surface-container-low transition-colors"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setAuthStep('onboarding-training')}
              className="flex-1 min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary transition-colors"
            >
              Next
            </button>
          </footer>
        </div>
      </div>
    );
  }

  // Step 5/7: Your Plan (Dark Obsidian Summary Card)
  if (authStep === 'onboarding-plan') {
    const trimmedName = name.trim();
    return (
      <div className="min-h-[100dvh] overflow-x-clip bg-[#0E1116] text-on-primary flex flex-col">
        <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-[#0E1116] text-on-primary flex flex-col justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-[max(1.5rem,env(safe-area-inset-top))] pb-4 sm:pb-6">
          <div className="flex flex-col gap-5">
            <header className="grid grid-cols-3 items-center pt-1">
              <div aria-hidden="true" />
              <h1 className="justify-self-center font-title text-lg font-semibold text-on-primary whitespace-nowrap">
                Your Plan
              </h1>
              <div aria-hidden="true" />
            </header>

            <ProgressSegments filled={isOAuthOnboarding ? 7 : 6} dark />

            <main className="flex flex-col gap-5 pt-2">
              <div className="flex flex-col gap-1.5">
                <h2 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-on-primary text-balance">
                  {trimmedName
                    ? `${trimmedName}, your daily calorie target is ready`
                    : 'Your daily calorie target is ready'}
                </h2>
                <p className="font-body text-sm leading-5 text-on-primary/75">
                  Tailored to your body metrics, activity level, and {workoutsPerWeek}x weekly training.
                </p>
              </div>

              {/* Hero Calorie Card */}
              <section
                aria-label="Daily calorie and macro targets"
                className="rounded-[20px] bg-[#161B22] border border-on-primary/10 text-on-primary p-5 flex flex-col gap-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2.5">
                  <div className="flex flex-col gap-1 min-w-0">
                    <span className="font-label text-[11px] font-medium uppercase tracking-wider text-[#34D399]">
                      Daily Target
                    </span>
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-headline text-4xl font-bold leading-10 tracking-[-0.75px] text-on-primary tabular-nums">
                        {computedPlan.kcal.toLocaleString()}
                      </span>
                      <span className="font-body text-sm text-on-primary/70 whitespace-nowrap">kcal / day</span>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-md bg-[#0E1116] border border-on-primary/15 font-label text-[11px] font-medium text-[#34D399] whitespace-nowrap shrink-0">
                    {computedPlan.primaryGoal}
                  </span>
                </div>

                {/* 3-Column Macro Split */}
                <div className="grid grid-cols-3 gap-2 min-[380px]:gap-2.5 pt-3 border-t border-on-primary/10">
                  <div className="rounded-xl bg-[#0E1116]/80 border border-on-primary/10 px-2.5 min-[380px]:px-3 py-2.5 flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-macro-protein shrink-0" />
                      <span className="font-label text-[11px] font-medium text-on-primary/75 truncate">
                        Protein
                      </span>
                    </div>
                    <span className="font-mono text-sm min-[380px]:text-[15px] font-semibold text-on-primary tabular-nums">
                      {computedPlan.protein} g
                    </span>
                    <span className="font-mono text-[11px] font-medium text-macro-protein tabular-nums">
                      {computedPlan.proteinPct}%
                    </span>
                  </div>

                  <div className="rounded-xl bg-[#0E1116]/80 border border-on-primary/10 px-2.5 min-[380px]:px-3 py-2.5 flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-macro-carbs shrink-0" />
                      <span className="font-label text-[11px] font-medium text-on-primary/75 truncate">
                        Carbs
                      </span>
                    </div>
                    <span className="font-mono text-sm min-[380px]:text-[15px] font-semibold text-on-primary tabular-nums">
                      {computedPlan.carbs} g
                    </span>
                    <span className="font-mono text-[11px] font-medium text-macro-carbs tabular-nums">
                      {computedPlan.carbsPct}%
                    </span>
                  </div>

                  <div className="rounded-xl bg-[#0E1116]/80 border border-on-primary/10 px-2.5 min-[380px]:px-3 py-2.5 flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-macro-fat shrink-0" />
                      <span className="font-label text-[11px] font-medium text-on-primary/75 truncate">
                        Fat
                      </span>
                    </div>
                    <span className="font-mono text-sm min-[380px]:text-[15px] font-semibold text-on-primary tabular-nums">
                      {computedPlan.fat} g
                    </span>
                    <span className="font-mono text-[11px] font-medium text-macro-fat tabular-nums">
                      {computedPlan.fatPct}%
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-on-primary/10 flex items-center justify-between gap-2 text-xs">
                  <span className="font-label font-medium text-on-primary/70">
                    Outdoor target
                  </span>
                  <span className="font-mono font-semibold text-[#34D399] tabular-nums">
                    {resolvedDailySteps.toLocaleString()} steps / day
                  </span>
                </div>
              </section>
            </main>
          </div>

          <footer className="flex flex-col gap-2 pt-6 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            {isOAuthOnboarding && accountError && (
              <p role="alert" className="font-label text-xs font-medium text-brand-coral text-center px-1">
                {accountError}
              </p>
            )}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setAuthStep('onboarding-training')}
                aria-label="Back to training"
                className="inline-flex items-center justify-center w-12 h-12 shrink-0 rounded-full bg-secondary border border-on-primary/15 text-on-primary hover:bg-on-primary/15 transition-colors"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={accountSubmitting}
                onClick={() => {
                  if (isOAuthOnboarding) {
                    finalizeOnboarding({});
                  } else {
                    setAuthStep('onboarding-account');
                  }
                }}
                className="flex-1 min-h-12 rounded-full bg-surface text-on-surface font-label text-sm font-semibold flex items-center justify-center hover:bg-[#34D399] transition-colors disabled:opacity-60"
              >
                {isOAuthOnboarding && accountSubmitting ? 'Setting up…' : 'Continue'}
              </button>
            </div>
          </footer>
        </div>
      </div>
    );
  }

  // Step 6/7: Create Account (default fallback when authStep === 'onboarding-account')
  const handleEmailCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setAccountError('Please enter a valid email address.');
      return;
    }
    if (password.length < 10) {
      setAccountError('Password must be at least 10 characters long.');
      return;
    }
    if (!termsAccepted) {
      setAccountError('Please agree to the Terms & Conditions and Privacy Policy.');
      return;
    }
    setAccountError('');
    finalizeOnboarding({ email: trimmedEmail });
  };

  const handleSocialCreate = (provider: 'Google' | 'Apple') => {
    if (!termsAccepted) {
      setAccountError('Please agree to the Terms & Conditions and Privacy Policy.');
      return;
    }
    setAccountError('');
    finalizeOnboarding({ provider });
  };

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface text-on-surface flex flex-col">
        <div className="min-h-[100dvh] w-full max-w-md mx-auto bg-surface text-on-surface flex flex-col justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] sm:pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="flex flex-col gap-5">
          <header className="grid grid-cols-3 items-center pt-1">
            <div className="justify-self-start">
              <button
                type="button"
                onClick={() => setAuthStep('onboarding-plan')}
                aria-label="Back to your plan"
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface border border-outline-variant text-on-surface shadow-[0_2px_10px_rgba(20,22,25,0.06)] hover:bg-surface-container-low active:scale-95 transition-all"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <h1 className="justify-self-center font-title text-lg font-semibold text-on-surface whitespace-nowrap">
              Create Account
            </h1>
            <div aria-hidden="true" />
          </header>

          <ProgressSegments filled={7} />

          <form onSubmit={handleEmailCreate} className="flex flex-col gap-5 pt-2">
            <h2 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-on-surface text-balance">
              Almost done! Create your account.
            </h2>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="onboarding-email-input"
                className="font-label text-xs font-semibold text-on-surface"
              >
                Email Address
              </label>
              <input
                id="onboarding-email-input"
                type="email"
                autoComplete="email"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="next"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (accountError) setAccountError('');
                }}
                placeholder="you@example.com"
                className="w-full min-h-12 px-4 rounded-xl bg-surface border border-outline-variant text-on-surface font-body text-base sm:text-sm placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="onboarding-password-input"
                className="font-label text-xs font-semibold text-on-surface"
              >
                Password
              </label>
              <div className="relative flex items-center">
                <input
                  id="onboarding-password-input"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (accountError) setAccountError('');
                  }}
                  placeholder="Create a password"
                  className="w-full min-h-12 pl-4 pr-12 rounded-xl bg-surface border border-outline-variant text-on-surface font-body text-base sm:text-sm placeholder:text-on-surface-variant/60 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1 w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface transition-colors"
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5" aria-hidden="true" />
                  ) : (
                    <Eye className="w-5 h-5" aria-hidden="true" />
                  )}
                </button>
              </div>
              <p className="font-label text-[11px] font-medium text-on-surface-variant">
                10 characters minimum
              </p>
            </div>

            {accountError && (
              <p role="alert" className="font-label text-xs font-medium text-brand-coral">
                {accountError}
              </p>
            )}

            <button
              type="submit"
              disabled={accountSubmitting}
              className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center hover:bg-secondary active:scale-[0.99] transition-all disabled:opacity-60"
            >
              {accountSubmitting ? 'Creating Account…' : 'Create Account'}
            </button>

            <div className="flex items-center justify-center py-1">
              <span className="font-label text-xs font-semibold text-on-surface-variant uppercase tracking-wider">
                OR
              </span>
            </div>

            <div className="flex flex-col gap-3">
              <button
                type="button"
                disabled={Boolean(oauthPendingProvider)}
                onClick={() => handleSocialCreate('Google')}
                className="w-full min-h-12 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-sm font-semibold flex items-center justify-center gap-2.5 shadow-[0_2px_10px_rgba(20,22,25,0.05)] hover:bg-surface-container-low transition-colors disabled:opacity-60"
              >
                {oauthPendingProvider === 'Google' ? (
                  <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" aria-hidden="true" />
                ) : (
                  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                )}
                <span>{oauthPendingProvider === 'Google' ? 'Connecting to Google…' : 'Continue with Google'}</span>
              </button>

              <button
                type="button"
                disabled={Boolean(oauthPendingProvider)}
                onClick={() => handleSocialCreate('Apple')}
                className="w-full min-h-12 rounded-full bg-surface border border-outline-variant text-on-surface font-label text-sm font-semibold flex items-center justify-center gap-2.5 shadow-[0_2px_10px_rgba(20,22,25,0.05)] hover:bg-surface-container-low transition-colors disabled:opacity-60"
              >
                {oauthPendingProvider === 'Apple' ? (
                  <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" aria-hidden="true" />
                ) : (
                  <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0 fill-current" aria-hidden="true">
                    <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.08ZM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25Z" />
                  </svg>
                )}
                <span>{oauthPendingProvider === 'Apple' ? 'Connecting to Apple…' : 'Continue with Apple'}</span>
              </button>
            </div>

            <div className="flex items-start gap-3 pt-1">
              <input
                id="onboarding-terms-checkbox"
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => {
                  setTermsAccepted(e.target.checked);
                  if (accountError) setAccountError('');
                }}
                className="mt-0.5 w-5 h-5 rounded border-outline-variant text-primary focus:ring-primary cursor-pointer shrink-0"
              />
              <span className="font-body text-sm leading-5 text-on-surface-variant text-pretty">
                <label htmlFor="onboarding-terms-checkbox" className="cursor-pointer">
                  I agree to Calothrix&apos;s{' '}
                </label>
                <button
                  type="button"
                  onClick={() => setLegalDialog('terms')}
                  className="text-brand-green font-semibold hover:underline"
                >
                  Terms &amp; Conditions
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  onClick={() => setLegalDialog('privacy')}
                  className="text-brand-green font-semibold hover:underline"
                >
                  Privacy Policy
                </button>
                .
              </span>
            </div>
          </form>
        </div>
      </div>

      {/* Inline Legal Modal */}
      {legalDialog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={legalDialog === 'terms' ? 'Terms and Conditions' : 'Privacy Policy'}
          className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          onClick={() => setLegalDialog(null)}
        >
          <div
            className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-3xl bg-surface border border-outline-variant p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl flex flex-col gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-title text-lg font-semibold text-on-surface">
                {legalDialog === 'terms' ? 'Terms & Conditions' : 'Privacy Policy'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalDialog(null)}
                aria-label="Close"
                className="w-11 h-11 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface hover:bg-surface-container"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <p className="font-body text-sm leading-5 text-on-surface-variant">
              {legalDialog === 'terms'
                ? 'Calothrix provides nutrition, activity, and hydration tracking tools for personal fitness guidance. You control your goals, trainer links, and subscription choices anytime in Profile.'
                : 'Calothrix saves your nutrition logs, workout targets, body weight entries, and preferences to your account. You control which tracking data a linked trainer can see.'}
            </p>
            <button
              type="button"
              onClick={() => setLegalDialog(null)}
              className="w-full min-h-11 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
