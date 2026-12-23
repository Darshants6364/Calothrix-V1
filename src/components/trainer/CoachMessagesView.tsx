import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Calendar,
  FilePenLine,
  PlusCircle,
  Send,
} from 'lucide-react';
import type { TrainerProfile, TrainerRecipe, WorkoutPlan } from '../../types/calothrix';

export type CoachFeedFilter = 'all' | 'recipe' | 'workout' | 'message';

export interface CoachFeedEntry {
  id: string;
  dayGroup: 'Today' | 'Yesterday';
  timeLabel: string;
  kind: 'recipe' | 'workout-edited' | 'schedule-updated' | 'message-coach' | 'message-user';
  title?: string;
  body: string;
  imageUrl?: string;
  metaLine?: string;
  actionLabel?: 'View' | 'Open';
  targetTab?: 'workouts' | 'recipes';
  targetDayIndex?: number;
}

interface CoachMessagesViewProps {
  trainerProfile: TrainerProfile;
  trainerRecipes: TrainerRecipe[];
  trainerWorkoutPlan: WorkoutPlan;
  trainerWorkoutNote: string;
  onBack: () => void;
  onViewPlan: (options?: { tab?: 'workouts' | 'recipes'; dayIndex?: number }) => void;
}

const QUICK_REPLIES = [
  "Finished today's session!",
  'Can we swap dinner recipe?',
  'Feeling great on Week 4',
];

function getDisplayCoachName(fullName: string): string {
  const cleaned = fullName.replace(/^Coach\s+/i, '').trim();
  return cleaned || fullName;
}

function getStorageKey(trainerId: string): string {
  return `calothrix_coach_messages_${trainerId}`;
}

function formatCurrentTimeLabel(): string {
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function buildSeedFeed(
  trainerRecipes: TrainerRecipe[],
  trainerWorkoutPlan: WorkoutPlan,
  trainerWorkoutNote: string
): CoachFeedEntry[] {
  const todayRecipe = trainerRecipes[0];
  const yesterdayRecipe = trainerRecipes[1] ?? trainerRecipes[0];
  const trainingDay =
    trainerWorkoutPlan.days.find((d) => d.dayIndex === 3 && !d.isRest) ??
    trainerWorkoutPlan.days.find((d) => !d.isRest && d.exercises.length > 0);
  const restDay = trainerWorkoutPlan.days.find((d) => d.isRest);
  const firstExercise = trainingDay?.exercises[0];

  const entries: CoachFeedEntry[] = [];

  entries.push({
    id: 'seed-schedule-yesterday',
    dayGroup: 'Yesterday',
    timeLabel: '4:10 PM',
    kind: 'schedule-updated',
    title: `Week 4 · ${trainerWorkoutPlan.split}`,
    body: restDay
      ? `Set ${restDay.dayName} to Rest & Recovery (20 min mobility).`
      : `Updated your ${trainerWorkoutPlan.daysPerWeek}-day weekly training split.`,
    actionLabel: 'Open',
    targetTab: 'workouts',
    targetDayIndex: restDay?.dayIndex ?? trainingDay?.dayIndex,
  });

  if (yesterdayRecipe && yesterdayRecipe.id !== todayRecipe?.id) {
    entries.push({
      id: `seed-recipe-yesterday-${yesterdayRecipe.id}`,
      dayGroup: 'Yesterday',
      timeLabel: '6:30 PM',
      kind: 'recipe',
      title: yesterdayRecipe.name,
      body: yesterdayRecipe.coachNote,
      imageUrl: yesterdayRecipe.imageUrl,
      metaLine: `${yesterdayRecipe.kcal} kcal · P ${yesterdayRecipe.protein}g · C ${yesterdayRecipe.carbs}g · F ${yesterdayRecipe.fat}g`,
      actionLabel: 'View',
      targetTab: 'recipes',
    });
  }

  entries.push({
    id: 'seed-msg-coach-1',
    dayGroup: 'Today',
    timeLabel: '9:12 AM',
    kind: 'message-coach',
    body: firstExercise
      ? `Morning! Week 4 ${trainerWorkoutPlan.split} is live. Focus on controlled 3-second eccentrics on ${firstExercise.name} today.`
      : `Morning! Week 4 ${trainerWorkoutPlan.split} is live. ${trainerWorkoutNote}`,
  });

  if (trainingDay) {
    const loadPart = firstExercise?.weightKg ? ` @ ${firstExercise.weightKg} kg` : '';
    entries.push({
      id: `seed-workout-today-${trainingDay.dayIndex}`,
      dayGroup: 'Today',
      timeLabel: '9:15 AM',
      kind: 'workout-edited',
      title: `${trainingDay.dayName} · ${trainingDay.focus}`,
      body: firstExercise
        ? `Updated ${firstExercise.name} to ${firstExercise.setsReps}${loadPart} (controlled tempo).`
        : trainerWorkoutNote || 'Updated session structure and rest periods.',
      actionLabel: 'Open',
      targetTab: 'workouts',
      targetDayIndex: trainingDay.dayIndex,
    });
  }

  entries.push({
    id: 'seed-msg-user-1',
    dayGroup: 'Today',
    timeLabel: '9:18 AM',
    kind: 'message-user',
    body: firstExercise?.weightKg
      ? `Got it! Should I keep ${firstExercise.weightKg} kg on ${firstExercise.name} or drop slightly for the slower tempo?`
      : 'Got it! Should I keep the prescribed load or drop slightly for the slower tempo?',
  });

  if (todayRecipe) {
    entries.push({
      id: `seed-recipe-today-${todayRecipe.id}`,
      dayGroup: 'Today',
      timeLabel: '9:40 AM',
      kind: 'recipe',
      title: todayRecipe.name,
      body: todayRecipe.coachNote,
      imageUrl: todayRecipe.imageUrl,
      metaLine: `${todayRecipe.kcal} kcal · P ${todayRecipe.protein}g · C ${todayRecipe.carbs}g · F ${todayRecipe.fat}g`,
      actionLabel: 'View',
      targetTab: 'recipes',
    });
  }

  return entries;
}

function loadUserMessages(trainerId: string): CoachFeedEntry[] {
  try {
    const raw = window.localStorage.getItem(getStorageKey(trainerId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CoachFeedEntry =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.body === 'string' &&
        item.kind === 'message-user'
    );
  } catch {
    return [];
  }
}

function filterTypeOf(entry: CoachFeedEntry): Exclude<CoachFeedFilter, 'all'> {
  if (entry.kind === 'recipe') return 'recipe';
  if (entry.kind === 'workout-edited' || entry.kind === 'schedule-updated') return 'workout';
  return 'message';
}

export function CoachMessagesView({
  trainerProfile,
  trainerRecipes,
  trainerWorkoutPlan,
  trainerWorkoutNote,
  onBack,
  onViewPlan,
}: CoachMessagesViewProps) {
  const displayName = getDisplayCoachName(trainerProfile.name);
  const [filter, setFilter] = useState<CoachFeedFilter>('all');
  const [draft, setDraft] = useState('');
  const [userMessages, setUserMessages] = useState<CoachFeedEntry[]>(() =>
    loadUserMessages(trainerProfile.id)
  );
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setUserMessages(loadUserMessages(trainerProfile.id));
  }, [trainerProfile.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' });
  }, [filter]);

  const seedFeed = useMemo(
    () => buildSeedFeed(trainerRecipes, trainerWorkoutPlan, trainerWorkoutNote),
    [trainerRecipes, trainerWorkoutPlan, trainerWorkoutNote]
  );

  const allEntries = useMemo(() => {
    const yesterdaySeeds = seedFeed.filter((e) => e.dayGroup === 'Yesterday');
    const todaySeeds = seedFeed.filter((e) => e.dayGroup === 'Today');
    return [...yesterdaySeeds, ...todaySeeds, ...userMessages];
  }, [seedFeed, userMessages]);

  const counts = useMemo(() => {
    let recipe = 0;
    let workout = 0;
    let message = 0;
    for (const item of allEntries) {
      const t = filterTypeOf(item);
      if (t === 'recipe') recipe++;
      else if (t === 'workout') workout++;
      else message++;
    }
    return { all: allEntries.length, recipe, workout, message };
  }, [allEntries]);

  const visibleEntries = useMemo(() => {
    if (filter === 'all') return allEntries;
    return allEntries.filter((e) => filterTypeOf(e) === filter);
  }, [allEntries, filter]);

  const todayVisible = visibleEntries.filter((e) => e.dayGroup === 'Today');
  const yesterdayVisible = visibleEntries.filter((e) => e.dayGroup === 'Yesterday');

  const appendUserMessage = (rawText: string) => {
    const text = rawText.trim();
    if (!text) return;
    const newEntry: CoachFeedEntry = {
      id: `user-msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      dayGroup: 'Today',
      timeLabel: formatCurrentTimeLabel(),
      kind: 'message-user',
      body: text,
    };
    setUserMessages((prev) => {
      const next = [...prev, newEntry];
      try {
        window.localStorage.setItem(getStorageKey(trainerProfile.id), JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
    if (filter !== 'all' && filter !== 'message') {
      setFilter('all');
    }
    window.setTimeout(() => {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 60);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.trim()) return;
    appendUserMessage(draft);
    setDraft('');
  };

  const renderEntry = (entry: CoachFeedEntry) => {
    if (entry.kind === 'recipe') {
      return (
        <article
          key={entry.id}
          className="bg-surface border border-outline-variant rounded-[24px] p-3.5 flex flex-col gap-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-label text-[11px] font-medium uppercase tracking-wider text-accent-emerald">
              <PlusCircle className="w-[15px] h-[15px]" aria-hidden="true" />
              <span>New Recipe Added</span>
            </span>
            <span className="font-mono text-xs font-medium text-on-surface-variant tabular-nums">
              {entry.timeLabel}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {entry.imageUrl && (
                <img
                  src={entry.imageUrl}
                  alt={entry.title ?? 'Recipe'}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-[14px] object-cover shrink-0 bg-surface-container-low"
                />
              )}
              <div className="flex flex-col min-w-0 gap-0.5">
                <h2 className="font-title text-[15px] leading-5 font-semibold text-on-surface truncate">
                  {entry.title}
                </h2>
                {entry.metaLine && (
                  <span className="font-mono text-xs font-medium text-on-surface-variant tabular-nums truncate">
                    {entry.metaLine}
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onViewPlan({ tab: entry.targetTab ?? 'recipes' })}
              className="px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface shrink-0 active:scale-95 transition-transform duration-100 hover:bg-surface-container"
            >
              {entry.actionLabel ?? 'View'}
            </button>
          </div>
        </article>
      );
    }

    if (entry.kind === 'workout-edited' || entry.kind === 'schedule-updated') {
      const isEdit = entry.kind === 'workout-edited';
      return (
        <article
          key={entry.id}
          className="bg-surface border border-outline-variant rounded-[24px] p-3.5 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 font-label text-[11px] font-medium uppercase tracking-wider ${
                isEdit ? 'text-accent-coral' : 'text-primary'
              }`}
            >
              {isEdit ? (
                <FilePenLine className="w-[15px] h-[15px]" aria-hidden="true" />
              ) : (
                <Calendar className="w-[15px] h-[15px]" aria-hidden="true" />
              )}
              <span>{isEdit ? 'Workout Edited' : 'Schedule Updated'}</span>
            </span>
            <span className="font-mono text-xs font-medium text-on-surface-variant tabular-nums">
              {entry.timeLabel}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col min-w-0 gap-0.5">
              <h2 className="font-title text-[15px] leading-5 font-semibold text-on-surface">
                {entry.title}
              </h2>
              <p className="font-body text-sm text-on-surface-variant leading-5">{entry.body}</p>
            </div>
            <button
              type="button"
              onClick={() =>
                onViewPlan({ tab: 'workouts', dayIndex: entry.targetDayIndex })
              }
              className="px-3 py-1.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface shrink-0 active:scale-95 transition-transform duration-100 hover:bg-surface-container"
            >
              {entry.actionLabel ?? 'Open'}
            </button>
          </div>
        </article>
      );
    }

    if (entry.kind === 'message-coach') {
      return (
        <div key={entry.id} className="flex items-end gap-2 max-w-[85%]">
          <div className="bg-surface-container-low border border-outline-variant rounded-[20px] rounded-bl-sm px-3.5 py-2.5 flex flex-col gap-1">
            <p className="font-body text-sm text-on-surface leading-5">{entry.body}</p>
            <span className="font-mono text-xs font-medium text-on-surface-variant tabular-nums">
              {entry.timeLabel}
            </span>
          </div>
        </div>
      );
    }

    return (
      <div key={entry.id} className="flex items-end justify-end self-end max-w-[85%]">
        <div className="bg-primary text-on-primary rounded-[20px] rounded-br-sm px-3.5 py-2.5 flex flex-col gap-1">
          <p className="font-body text-sm leading-5">{entry.body}</p>
          <span className="font-mono text-xs font-medium text-on-primary/70 tabular-nums self-end">
            {entry.timeLabel}
          </span>
        </div>
      </div>
    );
  };

  const filterButtons: Array<{ id: CoachFeedFilter; label: string }> = [
    { id: 'all', label: `All (${counts.all})` },
    { id: 'recipe', label: `Recipes (${counts.recipe})` },
    { id: 'workout', label: `Workouts (${counts.workout})` },
    { id: 'message', label: `Messages (${counts.message})` },
  ];

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface lg:bg-surface-container-low text-on-surface flex flex-col">
      <div className="min-h-[100dvh] lg:min-h-[calc(100dvh-3rem)] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative bg-surface lg:my-6 lg:rounded-3xl lg:border lg:border-outline-variant lg:shadow-sm lg:overflow-hidden">
        {/* Sticky Top Header + Filter Pills */}
        <div className="sticky top-0 z-20 bg-surface">
          <header className="border-b border-outline-variant px-4 sm:px-5 pt-4 pb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to Your Trainer"
                className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface active:scale-95 transition-transform duration-100 shrink-0 hover:bg-surface-container"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>

              <div className="relative shrink-0">
                <div className="w-10 h-10 rounded-full bg-primary text-on-primary font-title text-[15px] font-semibold flex items-center justify-center">
                  {trainerProfile.initials}
                </div>
                <span
                  className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-accent-emerald ring-2 ring-surface"
                  aria-hidden="true"
                />
              </div>

              <div className="flex flex-col min-w-0">
                <h1 className="font-title text-[15px] leading-5 font-semibold text-on-surface truncate">
                  {displayName}
                </h1>
                <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                  Coach Updates &amp; Messages
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onViewPlan()}
              className="px-3 py-1.5 rounded-full border border-outline-variant bg-surface font-label text-xs font-semibold text-on-surface shrink-0 active:scale-95 transition-transform duration-100 hover:bg-surface-container-low"
            >
              View Plan
            </button>
          </header>

          <div
            className="border-b border-outline-variant px-4 sm:px-5 py-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar"
            role="group"
            aria-label="Filter coach updates"
          >
            {filterButtons.map((btn) => {
              const isSelected = filter === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setFilter(btn.id)}
                  className={`px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 transition-colors duration-100 ${
                    isSelected
                      ? 'bg-primary text-on-primary'
                      : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Activity & Chat Feed */}
        <main className="flex-1 px-4 sm:px-5 py-4 flex flex-col gap-4">
          {yesterdayVisible.length > 0 && (
            <>
              <div className="flex justify-center">
                <span className="px-3 py-1 rounded-full bg-surface-container-low font-label text-[11px] font-medium text-on-surface-variant">
                  Yesterday
                </span>
              </div>
              {yesterdayVisible.map(renderEntry)}
            </>
          )}

          {todayVisible.length > 0 && (
            <>
              <div className={`flex justify-center ${yesterdayVisible.length > 0 ? 'pt-1' : ''}`}>
                <span className="px-3 py-1 rounded-full bg-surface-container-low font-label text-[11px] font-medium text-on-surface-variant">
                  Today
                </span>
              </div>
              {todayVisible.map(renderEntry)}
            </>
          )}

          {visibleEntries.length === 0 && (
            <div className="rounded-[24px] border border-dashed border-outline-variant bg-surface-container-low/60 p-6 text-center">
              <p className="font-body text-sm text-on-surface-variant">
                No updates in this category yet.
              </p>
            </div>
          )}

          <div ref={bottomRef} />
        </main>

        {/* Quick Replies + Composer */}
        <footer className="sticky bottom-0 z-20 bg-surface border-t border-outline-variant px-4 sm:px-5 pt-2.5 pb-[max(1rem,env(safe-area-inset-bottom))] flex flex-col gap-2.5">
          <div
            className="flex items-center gap-2 overflow-x-auto no-scrollbar"
            aria-label="Quick replies"
          >
            {QUICK_REPLIES.map((text) => (
              <button
                key={text}
                type="button"
                onClick={() => appendUserMessage(text)}
                className="px-3 py-1.5 rounded-full border border-outline-variant bg-surface-container-low font-label text-xs font-semibold text-on-surface shrink-0 active:scale-95 transition-transform duration-100 hover:bg-surface-container"
              >
                {text}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Message ${displayName}...`}
              aria-label={`Message ${displayName}`}
              className="flex-1 min-w-0 rounded-full border border-outline-variant bg-surface-container-low px-4 py-2.5 font-body text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 active:scale-95 transition-transform duration-100 hover:bg-secondary"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </footer>
      </div>
    </div>
  );
}
