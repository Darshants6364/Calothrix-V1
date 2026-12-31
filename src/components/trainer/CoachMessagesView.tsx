import { useAndroidBackHandler, useCalothrix } from '../../context/CalothrixContext';
import { errorText, listMessages, sendMessage, useRemoteList } from '../../services/supabase';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Calendar,
  Camera,
  Dumbbell,
  FilePenLine,
  Footprints,
  PlusCircle,
  Scale,
  Send,
  ShieldCheck,
  UtensilsCrossed,
} from 'lucide-react';
import {
  activityBadgeLabel,
  normalizeLookupTitle,
  parseActivityMessage,
  type ActivityEventKind,
} from '../../utils/activityFeed';
import { TrainerAvatar } from '../TrainerAvatar';
import type { TrainerProfile, TrainerRecipe, WorkoutPlan } from '../../types/calothrix';
import { formatShortDateNoComma, formatShortDateTimeNoComma } from '../../utils/units';

export type CoachFeedFilter = 'all' | 'recipe' | 'workout' | 'message';

export interface CoachFeedEntry {
  id: string;
  dayGroup: 'Today' | 'Yesterday' | 'Earlier';
  timeLabel: string;
  kind:
    | ActivityEventKind
    | 'workout-edited'
    | 'schedule-updated'
    | 'message-coach'
    | 'message-user';
  badgeLabel?: string;
  title?: string;
  body: string;
  imageUrl?: string;
  metaLine?: string;
  actionLabel?: 'View' | 'Open';
  targetTab?: 'workouts' | 'recipes';
  targetDayIndex?: number;
  senderRole?: 'coach' | 'user';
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

function filterTypeOf(entry: CoachFeedEntry): Exclude<CoachFeedFilter, 'all'> {
  if (
    entry.kind === 'recipe' ||
    entry.kind === 'nutrition' ||
    entry.kind === 'client-recipe'
  ) {
    return 'recipe';
  }
  if (
    entry.kind === 'workout' ||
    entry.kind === 'workout-edited' ||
    entry.kind === 'schedule' ||
    entry.kind === 'schedule-updated' ||
    entry.kind === 'client-workout'
  ) {
    return 'workout';
  }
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
  const [sending, setSending] = useState(false);
  const [updatingPhotoAccess, setUpdatingPhotoAccess] = useState(false);
  const {
    userId,
    userProfile,
    respondToPhotoRequest,
    openPrivacySettings,
    showToast,
  } = useCalothrix();
  const [version, setVersion] = useState(0);
  const rows = useRemoteList(userId && trainerProfile.id ? `${userId}/${trainerProfile.id}` : null, () => listMessages(userId!, 'client'), version);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' }); }, [filter]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onBack]);
  useAndroidBackHandler(
    true,
    () => {
      onBack();
      return true;
    },
    0
  );
  const allEntries = useMemo<CoachFeedEntry[]>(() => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const yesterdayStart = new Date(todayStart);
    yesterdayStart.setDate(yesterdayStart.getDate() - 1);

    const recipeById = new Map<string, TrainerRecipe>();
    const recipeByTitle = new Map<string, TrainerRecipe>();
    for (const r of trainerRecipes) {
      recipeById.set(r.id, r);
      const norm = normalizeLookupTitle(r.name);
      if (norm && !recipeByTitle.has(norm)) recipeByTitle.set(norm, r);
    }

    const seenRecipeIds = new Set<string>();
    const seenRecipeTitles = new Set<string>();
    let hasWorkoutEvent = false;

    const messageEntries: CoachFeedEntry[] = rows
      .filter((row) => row.coach_id === trainerProfile.id)
      .map((row) => {
        const date = new Date(row.created_at);
        const dayGroup: CoachFeedEntry['dayGroup'] =
          date >= todayStart ? 'Today' : date >= yesterdayStart ? 'Yesterday' : 'Earlier';
        const timeLabel = formatShortDateTimeNoComma(date);
        const senderRole: 'coach' | 'user' = row.sender_id === userId ? 'user' : 'coach';
        const event = parseActivityMessage(row.body);

        if (event) {
          if (event.kind === 'recipe') {
            if (event.recipeId) seenRecipeIds.add(event.recipeId);
            seenRecipeTitles.add(normalizeLookupTitle(event.title));
          }
          if (event.kind === 'workout' || event.kind === 'schedule') {
            hasWorkoutEvent = true;
          }
          const matchedRecipe =
            event.kind === 'recipe'
              ? (event.recipeId ? recipeById.get(event.recipeId) : undefined) ??
                recipeByTitle.get(normalizeLookupTitle(event.title))
              : undefined;

          return {
            id: row.id,
            dayGroup,
            timeLabel,
            kind: event.kind,
            badgeLabel: activityBadgeLabel(event),
            title: event.title,
            body: event.body ?? '',
            metaLine: event.meta,
            imageUrl: matchedRecipe?.imageUrl,
            actionLabel:
              event.kind === 'recipe' || event.kind === 'nutrition'
                ? 'View'
                : event.kind === 'workout' || event.kind === 'schedule'
                ? 'Open'
                : undefined,
            targetTab:
              event.targetTab ??
              (event.kind === 'recipe' || event.kind === 'nutrition'
                ? 'recipes'
                : event.kind === 'workout' || event.kind === 'schedule'
                ? 'workouts'
                : undefined),
            targetDayIndex: event.targetDayIndex,
            senderRole,
          };
        }

        return {
          id: row.id,
          dayGroup,
          timeLabel,
          kind: senderRole === 'user' ? 'message-user' : 'message-coach',
          body: row.body,
          senderRole,
        };
      });

    // Include recipes already in the trainer's assigned library that predate activity events
    const fallbackEntries: CoachFeedEntry[] = [];
    for (const r of trainerRecipes) {
      const normTitle = normalizeLookupTitle(r.name);
      if (seenRecipeIds.has(r.id) || (normTitle && seenRecipeTitles.has(normTitle))) {
        continue;
      }
      fallbackEntries.push({
        id: `library-recipe-${r.id}`,
        dayGroup: 'Earlier',
        timeLabel: r.tag?.split('·')[0]?.trim() || 'In Library',
        kind: 'recipe',
        badgeLabel: 'New Recipe Added',
        title: r.name,
        body: r.serving || r.coachNote || '',
        metaLine: `${r.kcal} kcal · ${r.protein}g P · ${r.carbs}g C · ${r.fat}g F`,
        imageUrl: r.imageUrl,
        actionLabel: 'View',
        targetTab: 'recipes',
        senderRole: 'coach',
      });
    }

    if (
      !hasWorkoutEvent &&
      trainerWorkoutPlan?.days?.some((d) => !d.isRest && d.exercises.length > 0)
    ) {
      const activeDays = trainerWorkoutPlan.days.filter((d) => !d.isRest && d.exercises.length > 0);
      const updatedDate = trainerWorkoutPlan.updatedAtISO
        ? new Date(trainerWorkoutPlan.updatedAtISO)
        : null;
      const validUpdated = updatedDate && !Number.isNaN(updatedDate.getTime()) ? updatedDate : null;
      const dayGroup: CoachFeedEntry['dayGroup'] = validUpdated
        ? validUpdated >= todayStart
          ? 'Today'
          : validUpdated >= yesterdayStart
          ? 'Yesterday'
          : 'Earlier'
        : 'Earlier';
      fallbackEntries.push({
        id: `library-workout-${trainerWorkoutPlan.id}`,
        dayGroup,
        timeLabel: validUpdated
          ? formatShortDateNoComma(validUpdated)
          : `${activeDays.length} days / wk`,
        kind: 'workout',
        badgeLabel: 'Workout Plan Assigned',
        title: trainerWorkoutPlan.split || 'Assigned Workout Plan',
        body:
          trainerWorkoutNote?.trim() ||
          `${activeDays.length} training days per week ready in your plan.`,
        actionLabel: 'Open',
        targetTab: 'workouts',
        targetDayIndex: activeDays[0]?.dayIndex,
        senderRole: 'coach',
      });
    }

    return [...fallbackEntries, ...messageEntries];
  }, [rows, trainerProfile.id, trainerRecipes, trainerWorkoutNote, trainerWorkoutPlan, userId]);
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' }); }, [allEntries.length]);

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

  const earlierVisible = visibleEntries.filter((e) => e.dayGroup === 'Earlier');
  const yesterdayVisible = visibleEntries.filter((e) => e.dayGroup === 'Yesterday');
  const todayVisible = visibleEntries.filter((e) => e.dayGroup === 'Today');

  const appendUserMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || !userId || !trainerProfile.id || sending) return;
    setSending(true);
    try {
      await sendMessage(userId, trainerProfile.id, text);
      setDraft((current) => current.trim() === text ? '' : current);
      setVersion((previous) => previous + 1);
      if (filter !== 'all' && filter !== 'message') setFilter('all');
      window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 60);
    } catch (error) {
      showToast(errorText(error));
    } finally {
      setSending(false);
    }
  };
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void appendUserMessage(draft);
  };

  const renderEntry = (entry: CoachFeedEntry) => {
    if (
      entry.kind === 'recipe' ||
      entry.kind === 'nutrition' ||
      entry.kind === 'outdoor' ||
      entry.kind === 'client-recipe'
    ) {
      const isNutrition = entry.kind === 'nutrition';
      const isOutdoor = entry.kind === 'outdoor';
      const isClientRecipe = entry.kind === 'client-recipe';
      const badgeText =
        entry.badgeLabel ??
        (isOutdoor
          ? 'Outdoor Goals Updated'
          : isNutrition
          ? 'Nutrition Plan Updated'
          : 'New Recipe Added');

      return (
        <article
          key={entry.id}
          className={`bg-surface border border-outline-variant rounded-[24px] p-3.5 flex flex-col gap-2.5 ${
            isClientRecipe ? 'self-end w-full max-w-[92%]' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 font-label text-[11px] font-medium uppercase tracking-wider ${
                isNutrition ? 'text-primary' : 'text-accent-emerald'
              }`}
            >
              {isOutdoor ? (
                <Footprints className="w-[15px] h-[15px]" aria-hidden="true" />
              ) : isNutrition ? (
                <UtensilsCrossed className="w-[15px] h-[15px]" aria-hidden="true" />
              ) : (
                <PlusCircle className="w-[15px] h-[15px]" aria-hidden="true" />
              )}
              <span>{isClientRecipe ? `You · ${badgeText}` : badgeText}</span>
            </span>
            <span className="font-mono text-[11px] font-medium text-on-surface-variant tabular-nums shrink-0">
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
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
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
                {entry.body && !entry.imageUrl && (
                  <p className="font-body text-xs text-on-surface-variant leading-4 line-clamp-2">
                    {entry.body}
                  </p>
                )}
              </div>
            </div>

            {entry.actionLabel && (
              <button
                type="button"
                onClick={() => onViewPlan({ tab: entry.targetTab ?? 'recipes' })}
                className="min-h-[44px] px-3.5 py-2 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface shrink-0 active:scale-95 transition-transform duration-100 hover:bg-surface-container inline-flex items-center justify-center"
              >
                {entry.actionLabel}
              </button>
            )}
          </div>
        </article>
      );
    }

    if (
      entry.kind === 'workout' ||
      entry.kind === 'workout-edited' ||
      entry.kind === 'schedule' ||
      entry.kind === 'schedule-updated'
    ) {
      const isSchedule = entry.kind === 'schedule' || entry.kind === 'schedule-updated';
      const badgeText =
        entry.badgeLabel ?? (isSchedule ? 'Schedule Updated' : 'Workout Edited');
      return (
        <article
          key={entry.id}
          className="bg-surface border border-outline-variant rounded-[24px] p-3.5 flex flex-col gap-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 font-label text-[11px] font-medium uppercase tracking-wider ${
                isSchedule ? 'text-primary' : 'text-accent-coral'
              }`}
            >
              {isSchedule ? (
                <Calendar className="w-[15px] h-[15px]" aria-hidden="true" />
              ) : (
                <FilePenLine className="w-[15px] h-[15px]" aria-hidden="true" />
              )}
              <span>{badgeText}</span>
            </span>
            <span className="font-mono text-[11px] font-medium text-on-surface-variant tabular-nums shrink-0">
              {entry.timeLabel}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex flex-col min-w-0 gap-0.5">
              <h2 className="font-title text-[15px] leading-5 font-semibold text-on-surface">
                {entry.title}
              </h2>
              {entry.metaLine && (
                <span className="font-mono text-xs font-medium text-on-surface-variant tabular-nums">
                  {entry.metaLine}
                </span>
              )}
              {entry.body && (
                <p className="font-body text-sm text-on-surface-variant leading-5">{entry.body}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() =>
                onViewPlan({ tab: 'workouts', dayIndex: entry.targetDayIndex })
              }
              className="min-h-[44px] px-3.5 py-2 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface shrink-0 active:scale-95 transition-transform duration-100 hover:bg-surface-container inline-flex items-center justify-center"
            >
              {entry.actionLabel ?? 'Open'}
            </button>
          </div>
        </article>
      );
    }

    if (entry.kind === 'client-workout' || entry.kind === 'client-weight') {
      const isWeight = entry.kind === 'client-weight';
      return (
        <article
          key={entry.id}
          className="self-end w-full max-w-[92%] bg-surface border border-outline-variant rounded-[24px] p-3.5 flex flex-col gap-1.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-label text-[11px] font-medium uppercase tracking-wider text-primary">
              {isWeight ? (
                <Scale className="w-[15px] h-[15px]" aria-hidden="true" />
              ) : (
                <Dumbbell className="w-[15px] h-[15px]" aria-hidden="true" />
              )}
              <span>You · {entry.badgeLabel ?? (isWeight ? 'Weight Logged' : 'Workout Completed')}</span>
            </span>
            <span className="font-mono text-[11px] font-medium text-on-surface-variant tabular-nums shrink-0">
              {entry.timeLabel}
            </span>
          </div>
          <h2 className="font-title text-[15px] leading-5 font-semibold text-on-surface">
            {entry.title}
          </h2>
          {entry.metaLine && (
            <span className="font-mono text-xs font-medium text-on-surface-variant tabular-nums">
              {entry.metaLine}
            </span>
          )}
          {entry.body && (
            <p className="font-body text-xs text-on-surface-variant leading-4">{entry.body}</p>
          )}
        </article>
      );
    }

    if (entry.kind === 'photo-request' || entry.kind === 'photo-access') {
      const isRequest = entry.kind === 'photo-request';
      const photosAllowed =
        userProfile.profileVisibility !== 'Private' &&
        userProfile.shareProgressPhotosWithTrainer === true;

      return (
        <article
          key={entry.id}
          className={`${
            isRequest ? '' : 'self-end w-full max-w-[92%]'
          } bg-surface border border-outline-variant rounded-[24px] p-3.5 flex flex-col gap-2.5`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-label text-[11px] font-medium uppercase tracking-wider text-primary">
              {isRequest ? (
                <Camera className="w-[15px] h-[15px]" aria-hidden="true" />
              ) : (
                <ShieldCheck className="w-[15px] h-[15px]" aria-hidden="true" />
              )}
              <span>
                {isRequest
                  ? entry.badgeLabel ?? 'Photo Access Request'
                  : `You · ${entry.badgeLabel ?? 'Photo Access Updated'}`}
              </span>
            </span>
            <span className="font-mono text-[11px] font-medium text-on-surface-variant tabular-nums shrink-0">
              {entry.timeLabel}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <h2 className="font-title text-[15px] leading-5 font-semibold text-on-surface">
              {entry.title}
            </h2>
            {entry.body && (
              <p className="font-body text-xs text-on-surface-variant leading-4">{entry.body}</p>
            )}
          </div>

          {isRequest && (
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              {photosAllowed ? (
                <>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-brand-lime/25 text-primary font-label text-xs font-semibold">
                    Access enabled
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onBack();
                      openPrivacySettings();
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-full border border-outline-variant bg-surface-container-low font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors"
                  >
                    Manage in Privacy
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={updatingPhotoAccess}
                    onClick={async () => {
                      if (updatingPhotoAccess) return;
                      setUpdatingPhotoAccess(true);
                      try {
                        await respondToPhotoRequest('allow');
                        setVersion((previous) => previous + 1);
                      } finally {
                        setUpdatingPhotoAccess(false);
                      }
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all disabled:opacity-60"
                  >
                    {updatingPhotoAccess ? 'Saving…' : 'Allow access'}
                  </button>
                  <button
                    type="button"
                    disabled={updatingPhotoAccess}
                    onClick={() => {
                      onBack();
                      openPrivacySettings();
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-full border border-outline-variant bg-surface-container-low font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors disabled:opacity-60"
                  >
                    Privacy
                  </button>
                </>
              )}
            </div>
          )}
        </article>
      );
    }

    if (entry.kind === 'message-coach') {
      return (
        <div key={entry.id} className="flex items-end gap-2 max-w-[85%]">
          <div className="bg-surface-container-low border border-outline-variant rounded-[20px] rounded-bl-sm px-3.5 py-2.5 flex flex-col gap-1 min-w-0">
            <p className="font-body text-sm text-on-surface leading-5 whitespace-pre-wrap break-words">{entry.body}</p>
            <span className="font-mono text-xs font-medium text-on-surface-variant tabular-nums">
              {entry.timeLabel}
            </span>
          </div>
        </div>
      );
    }

    return (
      <div key={entry.id} className="flex items-end justify-end self-end max-w-[85%]">
        <div className="bg-primary text-on-primary rounded-[20px] rounded-br-sm px-3.5 py-2.5 flex flex-col gap-1 min-w-0">
          <p className="font-body text-sm leading-5 whitespace-pre-wrap break-words">{entry.body}</p>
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
          <header className="border-b border-outline-variant px-4 sm:px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to Your Trainer"
                className="w-11 h-11 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface active:scale-95 transition-transform duration-100 shrink-0 hover:bg-surface-container"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>

              <div className="relative shrink-0">
                <TrainerAvatar
                  name={displayName}
                  initials={trainerProfile.initials}
                  avatarUrl={trainerProfile.avatarUrl}
                  className="w-10 h-10 rounded-full"
                  textClassName="font-title text-[15px] font-semibold"
                />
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
              className="min-h-[44px] px-3.5 py-2 rounded-full border border-outline-variant bg-surface font-label text-xs font-semibold text-on-surface shrink-0 active:scale-95 transition-transform duration-100 hover:bg-surface-container-low inline-flex items-center justify-center"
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
                  className={`min-h-[44px] px-3.5 py-2 rounded-full font-label text-xs font-semibold shrink-0 transition-colors duration-100 inline-flex items-center ${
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
          {earlierVisible.length > 0 && (
            <>
              <div className="flex justify-center">
                <span className="px-3 py-1 rounded-md bg-surface-container-low font-label text-[11px] font-medium text-on-surface-variant">
                  Earlier
                </span>
              </div>
              {earlierVisible.map(renderEntry)}
            </>
          )}

          {yesterdayVisible.length > 0 && (
            <>
              <div className={`flex justify-center ${earlierVisible.length > 0 ? 'pt-1' : ''}`}>
                <span className="px-3 py-1 rounded-md bg-surface-container-low font-label text-[11px] font-medium text-on-surface-variant">
                  Yesterday
                </span>
              </div>
              {yesterdayVisible.map(renderEntry)}
            </>
          )}

          {todayVisible.length > 0 && (
            <>
              <div className={`flex justify-center ${(earlierVisible.length > 0 || yesterdayVisible.length > 0) ? 'pt-1' : ''}`}>
                <span className="px-3 py-1 rounded-md bg-surface-container-low font-label text-[11px] font-medium text-on-surface-variant">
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
                disabled={sending}
                onClick={() => appendUserMessage(text)}
                className="min-h-[44px] px-3.5 py-2 rounded-full border border-outline-variant bg-surface-container-low font-label text-xs font-semibold text-on-surface shrink-0 active:scale-95 transition-transform duration-100 hover:bg-surface-container inline-flex items-center disabled:opacity-60"
              >
                {text}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              maxLength={4000}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={`Message ${displayName}...`}
              aria-label={`Message ${displayName}`}
              className="flex-1 min-w-0 min-h-[44px] rounded-full border border-outline-variant bg-surface-container-low px-4 py-2.5 font-body text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              aria-label="Send message"
              className="w-11 h-11 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 active:scale-95 transition-transform duration-100 hover:bg-secondary disabled:opacity-60"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </footer>
      </div>
    </div>
  );
}
