import { useState } from 'react';
import { ChevronRight, Dumbbell, Sparkles, UserPlus } from 'lucide-react';
import { ConnectTrainerView } from '../components/food-library/ConnectTrainerView';
import { AskAIWorkoutView } from '../components/workout/AskAIWorkoutView';
import { useCalothrix } from '../context/CalothrixContext';

export function WorkoutPage() {
  const {
    days,
    navigateTo,
    connectTrainer,
    trainerConnected,
    trainerProfile,
    workoutPlan,
    workoutSubView,
    setWorkoutSubView,
  } = useCalothrix();

  const [selectedAiDayIdx, setSelectedAiDayIdx] = useState<number | undefined>(undefined);
  const [selectedAiMode, setSelectedAiMode] = useState<
    'chat' | 'plan-ready' | 'build-day' | 'customize' | undefined
  >(undefined);

  if (workoutSubView === 'connect-trainer') {
    return (
      <div className="min-h-screen bg-surface-page text-on-surface flex flex-col">
        <div className="min-h-screen w-full max-w-md lg:max-w-3xl mx-auto flex flex-col">
          <ConnectTrainerView
            onBack={() => setWorkoutSubView('setup')}
            onSkip={() => setWorkoutSubView('setup')}
            onConnect={(code) => {
              connectTrainer(code);
              setWorkoutSubView('setup');
            }}
          />
        </div>
      </div>
    );
  }

  if (workoutSubView === 'ask-ai') {
    return (
      <AskAIWorkoutView
        initialDayIndex={selectedAiDayIdx}
        initialMode={selectedAiMode}
        onBack={() => {
          setSelectedAiDayIdx(undefined);
          setSelectedAiMode(undefined);
          setWorkoutSubView('setup');
        }}
        onSaved={() => {
          setSelectedAiDayIdx(undefined);
          setSelectedAiMode(undefined);
          setWorkoutSubView('setup');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
      <div className="min-h-screen w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative">
        {/* Header */}
        <header className="sticky top-0 z-20 bg-surface/95 lg:bg-surface-container-low/95 backdrop-blur-md px-5 lg:px-8 pt-4 pb-2 flex items-center justify-between gap-2">
          <h1 className="font-headline text-2xl leading-[30px] tracking-[-0.25px] font-bold text-on-surface">
            Workout
          </h1>
          <button
            type="button"
            onClick={() => navigateTo('activity', { activityTab: 'volume', returnTo: 'workout' })}
            className="inline-flex items-center gap-1 px-3.5 py-1.5 min-h-[36px] rounded-full border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low active:scale-95 transition-all font-label text-xs font-semibold"
          >
            <span>Active plan</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-5 lg:px-8 pt-1 pb-28 lg:pb-12 flex flex-col gap-4">
          {/* Week Strip */}
          <section
            aria-label={workoutPlan ? 'Scheduled training week' : 'Unscheduled week'}
            className="grid grid-cols-7 gap-1 text-center lg:bg-surface lg:px-5 lg:py-3.5 lg:rounded-2xl lg:border lg:border-outline-variant"
          >
            {days.map((d, idx) => {
              const planDay = workoutPlan?.days.find((pd) => pd.dayIndex === idx);
              const isScheduled = planDay && !planDay.isRest;
              return (
                <button
                  key={d.dateISO}
                  type="button"
                  onClick={() => {
                    if (workoutPlan) {
                      setSelectedAiDayIdx(idx);
                      setSelectedAiMode('build-day');
                    } else {
                      setSelectedAiDayIdx(undefined);
                      setSelectedAiMode('chat');
                    }
                    setWorkoutSubView('ask-ai');
                  }}
                  aria-label={`${d.weekdayShort} ${d.dayNum}${isScheduled ? `, ${planDay.focus}` : ''}`}
                  className="flex flex-col items-center gap-1 py-0.5 group"
                >
                  <span className="font-label text-[11px] font-medium leading-[14px] text-on-surface-variant">
                    {d.weekdayShort}
                  </span>
                  <span
                    className={`w-9 h-9 rounded-full flex items-center justify-center font-mono text-xs font-semibold tabular-nums transition-colors ${
                      isScheduled
                        ? 'border border-primary bg-primary text-on-primary'
                        : 'border border-dashed border-surface-container-highest text-on-surface-variant/60 group-hover:border-outline-variant group-hover:text-on-surface'
                    }`}
                  >
                    {d.dayNum}
                  </span>
                </button>
              );
            })}
          </section>

          {/* Saved Plan Quick Entry (shown once user finalizes a plan) */}
          {workoutPlan && (
            <button
              type="button"
              onClick={() => {
                setSelectedAiDayIdx(undefined);
                setSelectedAiMode('plan-ready');
                setWorkoutSubView('ask-ai');
              }}
              className="rounded-[20px] border border-outline-variant bg-surface px-4 py-3 flex items-center gap-3 text-left hover:bg-surface-container-low active:scale-[0.99] transition-all"
            >
              <span className="w-10 h-10 rounded-full bg-surface-container-low text-on-surface flex items-center justify-center shrink-0">
                <Dumbbell className="w-5 h-5" aria-hidden="true" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-title text-[15px] leading-5 font-semibold text-on-surface truncate">
                  My plan · {workoutPlan.split}
                </p>
                <p className="font-label text-xs leading-4 text-on-surface-variant truncate">
                  {workoutPlan.daysPerWeek} days a week · Tap to build or edit days
                </p>
              </div>
              <ChevronRight className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
            </button>
          )}

          {/* Hero Prompt */}
          <section
            aria-label="Setup prompt"
            className="flex flex-col items-center text-center gap-2 pt-4 pb-2"
          >
            <span className="w-16 h-16 rounded-full bg-surface-container-low lg:bg-surface lg:border lg:border-outline-variant flex items-center justify-center text-on-surface">
              <Dumbbell className="w-[30px] h-[30px]" aria-hidden="true" />
            </span>
            <h2 className="font-headline text-xl leading-[26px] tracking-[-0.15px] font-semibold text-on-surface mt-1">
              Set up your training week
            </h2>
            <p className="font-body text-sm leading-5 text-on-surface-variant">
              AI builds a flexible plan you can edit anytime
            </p>
          </section>

          {/* Setup Choices */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Primary Setup Choice: Ask AI */}
            <button
              type="button"
              onClick={() => {
                setSelectedAiDayIdx(undefined);
                setSelectedAiMode('chat');
                setWorkoutSubView('ask-ai');
              }}
              className="rounded-[20px] bg-primary text-on-primary p-5 flex items-center gap-4 text-left hover:bg-secondary active:scale-[0.99] transition-all min-h-[88px]"
            >
              <span className="w-11 h-11 rounded-full bg-secondary text-on-primary flex items-center justify-center shrink-0">
                <Sparkles className="w-[22px] h-[22px]" aria-hidden="true" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-title text-[15px] leading-5 font-semibold text-on-primary">
                  Ask AI
                </p>
                <p className="font-label text-xs leading-4 text-on-primary/75 font-normal mt-0.5">
                  Tell it your goal and days. Edit or add exercises in any session.
                </p>
              </div>
              <ChevronRight
                className="w-5 h-5 text-on-primary/80 shrink-0"
                aria-hidden="true"
              />
            </button>

            {/* Secondary Setup Choice: Connect with trainer */}
            <button
              type="button"
              onClick={() => setWorkoutSubView('connect-trainer')}
              className="rounded-[20px] bg-surface border border-outline-variant p-5 flex items-center gap-4 text-left hover:bg-surface-container-low active:scale-[0.99] transition-all min-h-[88px]"
            >
              <span className="w-11 h-11 rounded-full bg-surface-container-low text-on-surface flex items-center justify-center shrink-0">
                <UserPlus className="w-[22px] h-[22px]" aria-hidden="true" />
              </span>
              <div className="flex-1 min-w-0">
                <p className="font-title text-[15px] leading-5 font-semibold text-on-surface">
                  Connect with trainer
                </p>
                <p className="font-label text-xs leading-4 text-on-surface-variant font-normal mt-0.5">
                  {trainerConnected
                    ? `${trainerProfile.name} linked · Enter a new coach code anytime.`
                    : "Use your coach's code to load your plan."}
                </p>
              </div>
              <ChevronRight
                className="w-5 h-5 text-on-surface-variant shrink-0"
                aria-hidden="true"
              />
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
