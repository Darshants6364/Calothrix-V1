import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Copy,
  Plus,
  Search,
  Sparkles,
  TrendingUp,
  User,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { CoachClientDetailView } from '../components/coach/CoachClientDetailView';
import { CoachCreateMealPlanView } from '../components/coach/CoachCreateMealPlanView';
import {
  CoachCreateRecipeView,
  type PublishRecipePayload,
} from '../components/coach/CoachCreateRecipeView';
import { CoachCreateWorkoutView } from '../components/coach/CoachCreateWorkoutView';
import { CoachInviteClientsView } from '../components/coach/CoachInviteClientsView';
import { CoachPlanBuilderPage } from '../components/coach/CoachPlanBuilderPage';
import { CoachPlanDetailView } from '../components/coach/CoachPlanDetailView';
import {
  CoachPlansTabView,
  type CoachPlansSubView,
} from '../components/coach/CoachPlansTabView';
import { CoachProfileTabView } from '../components/coach/CoachProfileTabView';
import { CoachQuickActionSheet } from '../components/coach/CoachQuickActionSheet';
import { CalothrixLogo } from '../components/Icons';
import { useCalothrix } from '../context/CalothrixContext';
import {
  buildLiveUserClient,
  createInitialClients,
  createInitialCoachRecipes,
  createInitialPlans,
  createScheduleFromPreset,
} from '../data/coachSeedData';
import type { MealSlot, WorkoutPlanDay } from '../types/calothrix';
import type {
  CoachClient,
  CoachPlanTemplate,
  CoachPrescribedMeal,
  CoachRecipeItem,
} from '../types/coach';

type CoachTab = 'clients' | 'plans' | 'checkins' | 'profile';
type ClientFilter = 'all' | 'review' | 'ontrack' | 'rest';

const COACH_STORAGE_KEY = 'calothrix_coach_workspace_v1';

const AVATAR_TONE_CLASSES: Record<CoachClient['avatarTone'], string> = {
  lime: 'bg-[#F0F1F4] border-outline-variant/80 text-primary',
  coral: 'bg-brand-coral/15 border-brand-coral/40 text-on-surface',
  sky: 'bg-water-tint border-brand-sky/45 text-brand-blue',
  neutral: 'bg-[#F0F1F4] border-outline-variant/80 text-primary',
};

function isEditableElement(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (el as HTMLInputElement).type;
    return !['checkbox', 'radio', 'range', 'button', 'submit', 'reset'].includes(type);
  }
  return el.isContentEditable;
}

function getCoachGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 22) return 'Good evening';
  return 'Good day';
}

interface StoredCoachWorkspace {
  rosterClients: CoachClient[];
  plans: CoachPlanTemplate[];
  recipes: CoachRecipeItem[];
  welcomeDismissed?: boolean;
  lastCoachEmail?: string;
  liveClientComments: Record<string, string>;
  liveClientCoachNote?: string;
  liveClientPlanName?: string;
  liveClientMealsPerDay?: 3 | 4 | 5;
  liveClientPrescribedMeals?: CoachPrescribedMeal[];
  liveClientPhotoRequested?: boolean;
  liveClientMessages?: CoachClient['messages'];
  liveClientReviewedDateISO?: string;
}

function ClientAvatar({
  client,
  sizeClass = 'w-11 h-11 text-sm',
}: {
  client: CoachClient;
  sizeClass?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (client.avatarUrl && !imgFailed) {
    return (
      <img
        src={client.avatarUrl}
        alt={client.name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-full object-cover shrink-0 border border-outline-variant/80`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full border ${AVATAR_TONE_CLASSES[client.avatarTone]} font-title font-semibold flex items-center justify-center shrink-0`}
    >
      {client.initials}
    </div>
  );
}

export function CoachDashboardPage() {
  const {
    userProfile,
    coachInfo,
    updateCoachInfo,
    addTrainerRecipe,
    showToast,
    signOut,
    todayDate,
    goals,
    updateGoals,
    mealsByDate,
    waterDays,
    weightEntries,
    completedWorkoutsByDate,
    workoutMinutesByDate,
    caloriesBurnedByDate,
    todayExercises,
    workoutPlan,
    saveWorkoutPlan,
    trackedExercises,
  } = useCalothrix();

  const [activeTab, setActiveTab] = useState<CoachTab>('clients');
  const [plansSubView, setPlansSubView] = useState<CoachPlansSubView>('hub');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ClientFilter>('all');
  const [chipCopied, setChipCopied] = useState(false);

  // Navigation sub-views
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [selectedClientInitialScreen, setSelectedClientInitialScreen] = useState<
    'overview' | 'messages' | 'progress'
  >('overview');
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [planBuilderMode, setPlanBuilderMode] = useState<
    'workout' | 'meal' | 'recipe' | 'ai' | 'manual' | null
  >(null);
  const [quickSheetOpen, setQuickSheetOpen] = useState(false);
  const [addClientOpen, setAddClientOpen] = useState(false);
  const [invitePageOpen, setInvitePageOpen] = useState(false);
  const [lastReviewedUndo, setLastReviewedUndo] = useState<{
    clientId: string;
    name: string;
    prevStatus: CoachClient['status'];
    prevStatusLabel: string;
  } | null>(null);

  // Add client form
  const [newClientName, setNewClientName] = useState('');
  const [newClientGoal, setNewClientGoal] = useState('Fat loss · −0.5 kg/wk');
  const [newClientDiet, setNewClientDiet] = useState('Balanced High-Protein');
  const [newClientWeight, setNewClientWeight] = useState('72');
  const [newClientPlanId, setNewClientPlanId] = useState('p-cut');

  // Persisted coach workspace (roster + plans + recipes + live client notes)
  const [workspace, setWorkspace] = useState<StoredCoachWorkspace>(() => {
    const seedPlans = createInitialPlans(todayDate);
    const seedClients = createInitialClients(todayDate, seedPlans);
    const seedRecipes = createInitialCoachRecipes();
    const seedById = new Map(seedClients.map((c) => [c.id, c]));

    try {
      const raw = window.localStorage.getItem(COACH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredCoachWorkspace>;
        if (
          Array.isArray(parsed.plans) &&
          parsed.plans.length > 0 &&
          Array.isArray(parsed.rosterClients)
        ) {
          const mergedRoster = parsed.rosterClients.map((c) => {
            const seed = seedById.get(c.id);
            if (!seed) return c;
            return {
              ...seed,
              ...c,
              avatarUrl: c.avatarUrl ?? seed.avatarUrl,
              weekLabel: c.weekLabel ?? seed.weekLabel,
              totalWeeks: c.totalWeeks ?? seed.totalWeeks,
              streakDays: c.streakDays ?? seed.streakDays,
              startWeightKg: c.startWeightKg ?? seed.startWeightKg,
              mealsPerDay: c.mealsPerDay ?? seed.mealsPerDay,
              prescribedMeals:
                c.prescribedMeals && c.prescribedMeals.length > 0
                  ? c.prescribedMeals
                  : seed.prescribedMeals,
              progressPhotos:
                c.progressPhotos && c.progressPhotos.length > 0
                  ? c.progressPhotos
                  : seed.progressPhotos,
            };
          });

          const isSameCoach =
            Boolean(parsed.lastCoachEmail) &&
            Boolean(userProfile.email) &&
            parsed.lastCoachEmail === userProfile.email;

          return {
            plans: parsed.plans,
            rosterClients: mergedRoster,
            recipes:
              Array.isArray(parsed.recipes) && parsed.recipes.length > 0
                ? parsed.recipes
                : seedRecipes,
            welcomeDismissed: isSameCoach ? Boolean(parsed.welcomeDismissed) : false,
            lastCoachEmail: userProfile.email || parsed.lastCoachEmail,
            liveClientComments: parsed.liveClientComments ?? {},
            liveClientCoachNote: parsed.liveClientCoachNote,
            liveClientPlanName: parsed.liveClientPlanName,
            liveClientMealsPerDay: parsed.liveClientMealsPerDay,
            liveClientPrescribedMeals: parsed.liveClientPrescribedMeals,
            liveClientPhotoRequested: parsed.liveClientPhotoRequested,
            liveClientMessages: parsed.liveClientMessages,
            liveClientReviewedDateISO: parsed.liveClientReviewedDateISO,
          };
        }
      }
    } catch {
      // Fallback to fresh seed
    }
    return {
      plans: seedPlans,
      rosterClients: seedClients,
      recipes: seedRecipes,
      welcomeDismissed: false,
      lastCoachEmail: userProfile.email || 'coach@calothrix.app',
      liveClientComments: {},
    };
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(COACH_STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // Ignore storage quota issues
    }
  }, [workspace]);

  useEffect(() => {
    const currentEmail = userProfile.email || 'coach@calothrix.app';
    if (workspace.lastCoachEmail && workspace.lastCoachEmail !== currentEmail) {
      setWorkspace((prev) => ({
        ...prev,
        welcomeDismissed: false,
        lastCoachEmail: currentEmail,
      }));
    }
  }, [userProfile.email, workspace.lastCoachEmail]);

  // Live synced client reflecting real entries made on the user side
  const liveUserClient = useMemo(() => {
    const built = buildLiveUserClient({
      todayDate,
      goals,
      mealsByDate,
      waterDays,
      weightEntries,
      completedWorkoutsByDate,
      workoutMinutesByDate,
      caloriesBurnedByDate,
      todayExercises,
      workoutPlan,
      trackedExercises,
      clientDisplayName: 'Arjun Mehta (App Client)',
      coachNote: workspace.liveClientCoachNote,
    });
    const todayISO = todayDate.toISOString().slice(0, 10);
    const liveReviewedToday = workspace.liveClientReviewedDateISO === todayISO;
    return {
      ...built,
      status: liveReviewedToday ? 'ontrack' : built.status,
      statusLabel: liveReviewedToday ? 'On Track' : built.statusLabel,
      planName: workspace.liveClientPlanName || built.planName,
      mealsPerDay: workspace.liveClientMealsPerDay ?? built.mealsPerDay,
      prescribedMeals:
        workspace.liveClientPrescribedMeals && workspace.liveClientPrescribedMeals.length > 0
          ? workspace.liveClientPrescribedMeals
          : built.prescribedMeals,
      photoRequested: workspace.liveClientPhotoRequested ?? built.photoRequested,
      messages:
        workspace.liveClientMessages && workspace.liveClientMessages.length > 0
          ? workspace.liveClientMessages
          : built.messages,
      days7: built.days7.map((d) => ({
        ...d,
        coachDayComment: workspace.liveClientComments[d.dateISO] ?? d.coachDayComment,
      })),
    };
  }, [
    todayDate,
    goals,
    mealsByDate,
    waterDays,
    weightEntries,
    completedWorkoutsByDate,
    workoutMinutesByDate,
    caloriesBurnedByDate,
    todayExercises,
    workoutPlan,
    trackedExercises,
    workspace.liveClientCoachNote,
    workspace.liveClientComments,
    workspace.liveClientPlanName,
    workspace.liveClientMealsPerDay,
    workspace.liveClientPrescribedMeals,
    workspace.liveClientPhotoRequested,
    workspace.liveClientMessages,
    workspace.liveClientReviewedDateISO,
  ]);

  const allClients = useMemo(
    () => [liveUserClient, ...workspace.rosterClients],
    [liveUserClient, workspace.rosterClients]
  );

  const inviteCode = coachInfo.inviteCode || 'COACH-AR26';
  const coachDisplayName = (userProfile.name || '').trim() || 'Alex Rivera';
  const greeting = getCoachGreeting();

  const coachInitials = useMemo(() => {
    const parts = (userProfile.name || 'Alex Rivera').trim().split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return (parts[0]?.slice(0, 2) || 'AR').toUpperCase();
  }, [userProfile.name]);

  const rosterMetrics = useMemo(() => {
    const review = allClients.filter((c) => c.status === 'review').length;
    const rest = allClients.filter((c) => c.status === 'rest').length;
    const onTrack = allClients.filter((c) => c.status !== 'review').length;
    const avgAdherence = Math.round(
      allClients.reduce((sum, c) => {
        const logged = c.days7.filter((d) =>
          d.meals.some((m) => m.kcal > 0)
        ).length;
        return sum + Math.round((logged / 7) * 100);
      }, 0) / Math.max(1, allClients.length)
    );
    return { all: allClients.length, review, rest, onTrack, avgAdherence };
  }, [allClients]);

  const hubHighlights = useMemo(() => {
    const reviewClients = allClients.filter((c) => c.status === 'review');
    const alertClient =
      reviewClients[0] ??
      allClients.find((c) => {
        if (c.status === 'rest') return false;
        const todayLog = c.days7[c.days7.length - 1];
        const kcal = todayLog?.meals.reduce((s, m) => s + m.kcal, 0) ?? 0;
        const protein = todayLog?.meals.reduce((s, m) => s + m.protein, 0) ?? 0;
        return kcal === 0 || protein < c.proteinTarget * 0.65;
      }) ??
      null;

    const alertToday = alertClient?.days7[alertClient.days7.length - 1];
    const alertKcal = alertToday?.meals.reduce((s, m) => s + m.kcal, 0) ?? 0;
    const alertProtein = alertToday?.meals.reduce((s, m) => s + m.protein, 0) ?? 0;

    let alertTitle = '';
    let alertDetail = '';
    if (alertClient) {
      if (alertKcal === 0) {
        alertTitle = `${alertClient.name} · No meals logged today`;
        alertDetail = `0 / ${alertClient.kcalTarget.toLocaleString()} kcal · Check-in review`;
      } else if (alertProtein < alertClient.proteinTarget * 0.75) {
        alertTitle = `${alertClient.name} · Protein under target`;
        alertDetail = `${alertProtein}g / ${alertClient.proteinTarget}g P · ${alertClient.statusLabel}`;
      } else {
        alertTitle = `${alertClient.name} · Check-in review due`;
        alertDetail = `${alertKcal.toLocaleString()} kcal · ${alertClient.lastCheckIn}`;
      }
    }

    const prClient =
      allClients.find((c) => c.trackedPrs.length > 0) ??
      allClients.find((c) => c.days7.some((d) => Boolean(d.workout))) ??
      null;
    const latestPr = prClient?.trackedPrs[0] ?? null;
    const latestWorkout = prClient?.days7
      .slice()
      .reverse()
      .find((d) => Boolean(d.workout))?.workout;

    return {
      alertClient,
      alertTitle,
      alertDetail,
      reviewCount: reviewClients.length,
      prClient,
      latestPr,
      latestWorkout,
    };
  }, [allClients]);

  const filteredClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allClients.filter((client) => {
      const matchesFilter =
        statusFilter === 'all' ||
        (statusFilter === 'review' && client.status === 'review') ||
        (statusFilter === 'rest' && client.status === 'rest') ||
        (statusFilter === 'ontrack' && client.status !== 'review');
      const matchesQuery =
        !q ||
        client.name.toLowerCase().includes(q) ||
        client.planName.toLowerCase().includes(q) ||
        client.goalLabel.toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [allClients, searchQuery, statusFilter]);

  const selectedClient = useMemo(
    () => allClients.find((c) => c.id === selectedClientId) ?? null,
    [allClients, selectedClientId]
  );

  const selectedPlan = useMemo(
    () => workspace.plans.find((p) => p.id === selectedPlanId) ?? null,
    [workspace.plans, selectedPlanId]
  );

  const handleOpenClient = (
    clientId: string,
    screen: 'overview' | 'messages' | 'progress' = 'overview'
  ) => {
    setSelectedClientInitialScreen(screen);
    setSelectedClientId(clientId);
  };

  const handleCopyCode = () => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(inviteCode).catch(() => {});
    }
    setChipCopied(true);
    showToast(`Copied invite code ${inviteCode}`);
    window.setTimeout(() => setChipCopied(false), 1500);
  };

  const handleOpenInvitePage = () => {
    setQuickSheetOpen(false);
    setPlanBuilderMode(null);
    setSelectedClientId(null);
    setSelectedPlanId(null);
    setInvitePageOpen(true);
  };

  const handleMarkReviewed = (clientId: string) => {
    const target = allClients.find((c) => c.id === clientId);
    if (!target) return;

    setLastReviewedUndo({
      clientId,
      name: target.name,
      prevStatus: target.status,
      prevStatusLabel: target.statusLabel,
    });

    if (clientId === 'c-live-user') {
      const todayISO = todayDate.toISOString().slice(0, 10);
      setWorkspace((prev) => ({
        ...prev,
        liveClientReviewedDateISO: todayISO,
      }));
      showToast(`${target.name} marked reviewed`);
      return;
    }
    setWorkspace((prev) => ({
      ...prev,
      rosterClients: prev.rosterClients.map((c) =>
        c.id === clientId ? { ...c, status: 'ontrack', statusLabel: 'On Track' } : c
      ),
    }));
    showToast(`${target.name} marked On Track`);
  };

  const handleUndoReviewed = () => {
    if (!lastReviewedUndo) return;
    const { clientId, prevStatus, prevStatusLabel, name } = lastReviewedUndo;
    if (clientId === 'c-live-user') {
      setWorkspace((prev) => ({ ...prev, liveClientReviewedDateISO: undefined }));
    } else {
      setWorkspace((prev) => ({
        ...prev,
        rosterClients: prev.rosterClients.map((c) =>
          c.id === clientId
            ? { ...c, status: prevStatus, statusLabel: prevStatusLabel }
            : c
        ),
      }));
    }
    setLastReviewedUndo(null);
    showToast(`Restored ${name} to Check-in Queue`);
  };

  const handleRequestPhoto = (clientId: string) => {
    if (clientId === 'c-live-user') {
      setWorkspace((prev) => ({ ...prev, liveClientPhotoRequested: true }));
      showToast('Progress photo request sent');
      return;
    }
    setWorkspace((prev) => ({
      ...prev,
      rosterClients: prev.rosterClients.map((c) =>
        c.id === clientId ? { ...c, photoRequested: true } : c
      ),
    }));
    showToast('Progress photo request sent');
  };

  const handleSaveNutritionPlan = (
    clientId: string,
    updates: {
      planName: string;
      mealsPerDay: 3 | 4 | 5;
      kcalTarget: number;
      proteinTarget: number;
      carbsTarget: number;
      fatTarget: number;
      fibreTarget: number;
      waterTargetMl: number;
      coachNote: string;
      prescribedMeals: CoachPrescribedMeal[];
    }
  ) => {
    const targetClient = allClients.find((c) => c.id === clientId);
    const existingSplitSuffix = targetClient?.planName.includes('·')
      ? targetClient.planName.split('·').slice(1).join('·').trim()
      : 'Custom Split';
    const nextCompositeName = `${updates.planName} · ${existingSplitSuffix}`;

    if (clientId === 'c-live-user') {
      updateGoals({
        kcal: updates.kcalTarget,
        protein: updates.proteinTarget,
        carbs: updates.carbsTarget,
        fat: updates.fatTarget,
        fibre: updates.fibreTarget,
        waterGoalMl: updates.waterTargetMl,
      });
      setWorkspace((prev) => ({
        ...prev,
        liveClientCoachNote: updates.coachNote,
        liveClientPlanName: nextCompositeName,
        liveClientMealsPerDay: updates.mealsPerDay,
        liveClientPrescribedMeals: updates.prescribedMeals,
      }));
      showToast('Saved & synced nutrition plan to client app');
      return;
    }

    setWorkspace((prev) => ({
      ...prev,
      rosterClients: prev.rosterClients.map((c) =>
        c.id === clientId
          ? {
              ...c,
              planName: nextCompositeName,
              mealsPerDay: updates.mealsPerDay,
              kcalTarget: updates.kcalTarget,
              proteinTarget: updates.proteinTarget,
              carbsTarget: updates.carbsTarget,
              fatTarget: updates.fatTarget,
              fibreTarget: updates.fibreTarget,
              waterTargetMl: updates.waterTargetMl,
              coachNote: updates.coachNote,
              prescribedMeals: updates.prescribedMeals,
              status: c.status === 'review' ? 'ontrack' : c.status,
              statusLabel: c.status === 'review' ? 'On Track' : c.statusLabel,
            }
          : c
      ),
    }));
    showToast('Saved client nutrition plan');
  };

  const handleSaveWorkoutPlan = (
    clientId: string,
    updates: {
      planName: string;
      weeklySchedule: WorkoutPlanDay[];
      coachNote: string;
    }
  ) => {
    const targetClient = allClients.find((c) => c.id === clientId);
    const existingNutriPrefix = targetClient?.planName.includes('·')
      ? targetClient.planName.split('·')[0].trim()
      : 'Nutrition Plan';
    const nextCompositeName = `${existingNutriPrefix} · ${updates.planName}`;

    if (clientId === 'c-live-user') {
      const lower = updates.planName.toLowerCase();
      const inferredSplit = lower.includes('push')
        ? 'Push / Pull / Legs'
        : lower.includes('upper')
        ? 'Upper / Lower'
        : lower.includes('full')
        ? 'Full body'
        : lower.includes('muscle')
        ? 'One muscle a day'
        : 'AI Hybrid Split';

      const basePlan = workoutPlan ?? {
        id: `wp-coach-${Date.now()}`,
        level: 'Intermediate',
        goal: 'Build muscle',
        split: inferredSplit,
        equipment: 'Full gym',
        daysPerWeek: updates.weeklySchedule.filter((d) => !d.isRest).length,
        sessionMinutes: 45,
        days: updates.weeklySchedule,
        updatedAtISO: new Date().toISOString(),
      };
      saveWorkoutPlan({
        ...basePlan,
        split: inferredSplit,
        daysPerWeek: updates.weeklySchedule.filter((d) => !d.isRest).length,
        days: updates.weeklySchedule,
        updatedAtISO: new Date().toISOString(),
      });
      setWorkspace((prev) => ({
        ...prev,
        liveClientCoachNote: updates.coachNote,
        liveClientPlanName: nextCompositeName,
      }));
      showToast('Saved & synced workout plan to client app');
      return;
    }

    setWorkspace((prev) => ({
      ...prev,
      rosterClients: prev.rosterClients.map((c) =>
        c.id === clientId
          ? {
              ...c,
              planName: nextCompositeName,
              weeklySchedule: updates.weeklySchedule,
              coachNote: updates.coachNote,
            }
          : c
      ),
    }));
    showToast('Saved client workout plan');
  };

  const handleUpdateDayComment = (clientId: string, dateISO: string, comment: string) => {
    if (clientId === 'c-live-user') {
      setWorkspace((prev) => ({
        ...prev,
        liveClientComments: { ...prev.liveClientComments, [dateISO]: comment },
      }));
      showToast('Saved dietitian feedback for day');
      return;
    }
    setWorkspace((prev) => ({
      ...prev,
      rosterClients: prev.rosterClients.map((c) =>
        c.id === clientId
          ? {
              ...c,
              days7: c.days7.map((d) =>
                d.dateISO === dateISO ? { ...d, coachDayComment: comment } : d
              ),
            }
          : c
      ),
    }));
    showToast('Saved dietitian feedback for day');
  };

  const handleUpdateWeeklySchedule = (clientId: string, schedule: WorkoutPlanDay[]) => {
    if (clientId === 'c-live-user') {
      const basePlan = workoutPlan ?? {
        id: `wp-coach-${Date.now()}`,
        level: 'Intermediate',
        goal: 'Build muscle',
        split: 'AI Hybrid Split',
        equipment: 'Full gym',
        daysPerWeek: schedule.filter((d) => !d.isRest).length,
        sessionMinutes: 45,
        days: schedule,
        updatedAtISO: new Date().toISOString(),
      };
      saveWorkoutPlan({
        ...basePlan,
        daysPerWeek: schedule.filter((d) => !d.isRest).length,
        days: schedule,
        updatedAtISO: new Date().toISOString(),
      });
      showToast('Synced workout schedule to client app');
      return;
    }

    setWorkspace((prev) => ({
      ...prev,
      rosterClients: prev.rosterClients.map((c) =>
        c.id === clientId ? { ...c, weeklySchedule: schedule } : c
      ),
    }));
  };

  const handleSendClientMessage = (clientId: string, text: string) => {
    const newMsg = {
      id: `msg-${Date.now()}`,
      sender: 'coach' as const,
      text,
      timeLabel: 'Just now',
    };
    if (clientId === 'c-live-user') {
      setWorkspace((prev) => ({
        ...prev,
        liveClientCoachNote: text,
        liveClientMessages: [
          ...(prev.liveClientMessages ?? liveUserClient.messages),
          newMsg,
        ],
      }));
      showToast('Message sent & synced to client');
      return;
    }
    setWorkspace((prev) => ({
      ...prev,
      rosterClients: prev.rosterClients.map((c) =>
        c.id === clientId
          ? {
              ...c,
              messages: [
                ...c.messages,
                {
                  id: `msg-${Date.now()}`,
                  sender: 'coach',
                  text,
                  timeLabel: 'Just now',
                },
              ],
            }
          : c
      ),
    }));
    showToast('Message sent');
  };

  const handleUpdatePlan = (updatedPlan: CoachPlanTemplate) => {
    setWorkspace((prev) => ({
      ...prev,
      plans: prev.plans.map((p) => (p.id === updatedPlan.id ? updatedPlan : p)),
    }));
  };

  const handleAssignPlanToClient = (plan: CoachPlanTemplate, clientId: string) => {
    const clonedSchedule = plan.weeklySchedule.map((d) => ({
      ...d,
      exercises: d.exercises.map((e) => ({ ...e })),
    }));

    if (clientId === 'c-live-user') {
      updateGoals({
        kcal: plan.kcal,
        protein: plan.protein,
        carbs: plan.carbs,
        fat: plan.fat,
        fibre: plan.fibre,
        waterGoalMl: plan.waterGoalMl,
      });
      saveWorkoutPlan({
        id: `wp-${plan.id}-${Date.now()}`,
        level: 'Intermediate',
        goal: 'Build muscle',
        split: 'AI Hybrid Split',
        equipment: plan.equipment,
        daysPerWeek: plan.daysPerWeek,
        sessionMinutes: 45,
        days: clonedSchedule,
        updatedAtISO: new Date().toISOString(),
      });
      setWorkspace((prev) => ({
        ...prev,
        liveClientPlanName: `${plan.name} · ${plan.split}`,
        liveClientPrescribedMeals: plan.prescribedMeals,
      }));
    } else {
      setWorkspace((prev) => ({
        ...prev,
        rosterClients: prev.rosterClients.map((c) =>
          c.id === clientId
            ? {
                ...c,
                planId: plan.id,
                planName: `${plan.name} · ${plan.split}`,
                kcalTarget: plan.kcal,
                proteinTarget: plan.protein,
                carbsTarget: plan.carbs,
                fatTarget: plan.fat,
                fibreTarget: plan.fibre,
                waterTargetMl: plan.waterGoalMl,
                prescribedMeals: plan.prescribedMeals,
                weeklySchedule: clonedSchedule,
                status: c.status === 'review' ? 'ontrack' : c.status,
                statusLabel: c.status === 'review' ? 'On Track' : c.statusLabel,
              }
            : c
        ),
      }));
    }

    setWorkspace((prev) => ({
      ...prev,
      plans: prev.plans.map((p) =>
        p.id === plan.id && !p.assignedClientIds.includes(clientId)
          ? { ...p, assignedClientIds: [...p.assignedClientIds, clientId] }
          : p
      ),
    }));

    const clientName = allClients.find((c) => c.id === clientId)?.name ?? 'client';
    showToast(`Assigned ${plan.name} to ${clientName}`);
  };

  const handleCommitWorkoutPlan = (
    newPlan: CoachPlanTemplate,
    assignClientId?: string
  ) => {
    setWorkspace((prev) => {
      const exists = prev.plans.some((p) => p.id === newPlan.id);
      return {
        ...prev,
        plans: exists
          ? prev.plans.map((p) => (p.id === newPlan.id ? newPlan : p))
          : [newPlan, ...prev.plans],
      };
    });
    if (assignClientId) {
      handleAssignPlanToClient(newPlan, assignClientId);
    }
    showToast(`Saved ${newPlan.name}`);
  };

  const handleSaveNewPlan = (
    newPlan: CoachPlanTemplate,
    assignClientId?: string,
    targetSubView?: CoachPlansSubView
  ) => {
    setWorkspace((prev) => {
      const exists = prev.plans.some((p) => p.id === newPlan.id);
      return {
        ...prev,
        plans: exists
          ? prev.plans.map((p) => (p.id === newPlan.id ? newPlan : p))
          : [newPlan, ...prev.plans],
      };
    });
    if (assignClientId) {
      handleAssignPlanToClient(newPlan, assignClientId);
    }
    setPlanBuilderMode(null);
    setActiveTab('plans');
    if (targetSubView) {
      setPlansSubView(targetSubView);
      setSelectedPlanId(null);
    } else {
      setPlansSubView('hub');
      setSelectedPlanId(newPlan.id);
    }
    showToast(`Saved ${newPlan.name}`);
  };

  const handlePublishCoachRecipe = ({
    recipe: recipeInput,
    publishToClients,
    assignClientId,
    assignSlot,
  }: PublishRecipePayload) => {
    const newRecipe: CoachRecipeItem = {
      ...recipeInput,
      id: `cr-${Date.now()}`,
      assignedClientIds: assignClientId
        ? [assignClientId]
        : publishToClients
        ? ['c-live-user']
        : [],
    };
    setWorkspace((prev) => ({
      ...prev,
      recipes: [newRecipe, ...(prev.recipes ?? [])],
    }));

    if (publishToClients) {
      const tagPrefix =
        recipeInput.category === 'breakfast'
          ? 'Breakfast'
          : recipeInput.category === 'snack'
          ? 'Snacks'
          : 'Lunch';
      addTrainerRecipe({
        tag: `${tagPrefix} · Coach Recipe`,
        name: recipeInput.name,
        coachNote: `Coach note: ${recipeInput.coachNote}`,
        serving: recipeInput.serving,
        kcal: recipeInput.kcal,
        protein: recipeInput.protein,
        carbs: recipeInput.carbs,
        fat: recipeInput.fat,
        fibre: recipeInput.fibre,
      });
    }

    if (assignClientId && assignSlot) {
      handleAssignRecipeToClient(newRecipe, assignClientId, assignSlot);
    }

    setPlanBuilderMode(null);
    setActiveTab('plans');
    setPlansSubView('coach-recipes');
    setSelectedPlanId(null);
    showToast(
      publishToClients
        ? `Published “${recipeInput.name}” to Coach Recipes`
        : `Saved “${recipeInput.name}” to Coach Recipes`
    );
  };

  const handleAssignRecipeToClient = (
    recipe: CoachRecipeItem,
    clientId: string,
    slot: MealSlot
  ) => {
    const prescribedItem: CoachPrescribedMeal = {
      id: `pm-${recipe.id}-${Date.now()}`,
      slot,
      title: recipe.name,
      itemsSummary: recipe.ingredientsSummary,
      kcal: recipe.kcal,
      protein: recipe.protein,
      carbs: recipe.carbs,
      fat: recipe.fat,
      fibre: recipe.fibre,
      coachTip: recipe.coachNote,
    };

    if (clientId === 'c-live-user') {
      setWorkspace((prev) => ({
        ...prev,
        liveClientPrescribedMeals: [
          prescribedItem,
          ...(prev.liveClientPrescribedMeals ?? liveUserClient.prescribedMeals ?? []),
        ],
      }));
      const slotLabel = slot.charAt(0).toUpperCase() + slot.slice(1);
      addTrainerRecipe({
        tag: `${slotLabel} · Assigned`,
        name: recipe.name,
        coachNote: `Coach note: ${recipe.coachNote}`,
        serving: recipe.serving,
        kcal: recipe.kcal,
        protein: recipe.protein,
        carbs: recipe.carbs,
        fat: recipe.fat,
        fibre: recipe.fibre,
      });
    } else {
      setWorkspace((prev) => ({
        ...prev,
        rosterClients: prev.rosterClients.map((c) =>
          c.id === clientId
            ? {
                ...c,
                prescribedMeals: [prescribedItem, ...(c.prescribedMeals ?? [])],
              }
            : c
        ),
      }));
    }

    setWorkspace((prev) => ({
      ...prev,
      recipes: (prev.recipes ?? []).map((r) =>
        r.id === recipe.id && !r.assignedClientIds.includes(clientId)
          ? { ...r, assignedClientIds: [...r.assignedClientIds, clientId] }
          : r
      ),
    }));

    const targetName = allClients.find((c) => c.id === clientId)?.name ?? 'client';
    showToast(`Assigned “${recipe.name}” to ${targetName}`);
  };

  const handleResetCoachSampleData = () => {
    const seedPlans = createInitialPlans(todayDate);
    const seedClients = createInitialClients(todayDate, seedPlans);
    const seedRecipes = createInitialCoachRecipes();
    setWorkspace({
      plans: seedPlans,
      rosterClients: seedClients,
      recipes: seedRecipes,
      welcomeDismissed: false,
      lastCoachEmail: userProfile.email || 'coach@calothrix.app',
      liveClientComments: {},
    });
    setPlansSubView('hub');
    showToast('Restored sample coach workspace');
  };

  const handleAddClientSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newClientName.trim();
    if (!trimmedName) return;
    const basePlan =
      workspace.plans.find((p) => p.id === newClientPlanId) ?? workspace.plans[0];
    const startWeight = Math.max(40, Number(newClientWeight) || 70);
    const initials = trimmedName
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');

    const newClient: CoachClient = {
      id: `c-${Date.now()}`,
      name: trimmedName,
      initials: initials || 'CL',
      avatarTone: 'sky',
      goalLabel: newClientGoal.trim() || 'General Fitness',
      weekLabel: 'Week 1',
      totalWeeks: 8,
      streakDays: 1,
      startWeightKg: startWeight,
      dietPreference: newClientDiet.trim() || 'Balanced',
      status: 'ontrack',
      statusLabel: 'On Track',
      kcalTarget: basePlan.kcal,
      proteinTarget: basePlan.protein,
      carbsTarget: basePlan.carbs,
      fatTarget: basePlan.fat,
      fibreTarget: basePlan.fibre,
      waterTargetMl: basePlan.waterGoalMl,
      mealsPerDay: 4,
      prescribedMeals: basePlan.prescribedMeals,
      currentWeightKg: startWeight,
      targetWeightKg: Number((startWeight - 3).toFixed(1)),
      weightHistory7d: Array.from({ length: 7 }, (_, i) => ({
        dateISO: new Date(todayDate.getTime() - (6 - i) * 86400000)
          .toISOString()
          .slice(0, 10),
        label: `Day ${i + 1}`,
        weightKg: startWeight,
      })),
      planId: basePlan.id,
      planName: `${basePlan.name} · ${basePlan.split}`,
      lastCheckIn: 'Onboarded today · Ready to log first week',
      coachNote: basePlan.dietaryNotes,
      days7: Array.from({ length: 7 }, (_, i) => {
        const d = new Date(todayDate.getTime() - (6 - i) * 86400000);
        return {
          dateISO: d.toISOString().slice(0, 10),
          weekdayShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()],
          shortDate: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          meals: [],
          waterMl: 0,
          weightKg: i === 6 ? startWeight : undefined,
          workout: null,
        };
      }),
      weeklySchedule:
        basePlan.weeklySchedule.length > 0
          ? basePlan.weeklySchedule.map((d) => ({
              ...d,
              exercises: d.exercises.map((ex) => ({ ...ex })),
            }))
          : createScheduleFromPreset([], `new-${Date.now()}`),
      trackedPrs: [],
      messages: [
        {
          id: `msg-init-${Date.now()}`,
          sender: 'coach',
          text: `Welcome ${trimmedName}! Your ${basePlan.name} targets and workout split are ready.`,
          timeLabel: 'Just now',
        },
      ],
    };

    setWorkspace((prev) => ({
      ...prev,
      rosterClients: [newClient, ...prev.rosterClients],
    }));
    setNewClientName('');
    setAddClientOpen(false);
    setSelectedClientId(newClient.id);
    showToast(`Added ${trimmedName} to roster`);
  };

  if (invitePageOpen) {
    return (
      <div className="lg:pl-64">
        <CoachSidebar
          activeTab={activeTab}
          setActiveTab={(tab) => {
            setInvitePageOpen(false);
            setActiveTab(tab);
          }}
          reviewCount={rosterMetrics.review}
          inviteCode={inviteCode}
          onOpenInvite={handleOpenInvitePage}
          onQuickNewPlan={() => {
            setInvitePageOpen(false);
            setQuickSheetOpen(true);
          }}
        />
        <CoachInviteClientsView
          coachDisplayName={coachDisplayName}
          coachInitials={coachInitials}
          specialty={coachInfo.specialties[0] ?? 'Strength & Nutrition Coach'}
          avatarUrl={userProfile.avatarUrl}
          inviteCode={inviteCode}
          onBack={() => setInvitePageOpen(false)}
          onShowToast={showToast}
        />
      </div>
    );
  }

  // Dedicated Full-Page Views
  if (planBuilderMode) {
    return (
      <div className="lg:pl-64">
        <CoachSidebar
          activeTab="plans"
          setActiveTab={(tab) => {
            setPlanBuilderMode(null);
            setActiveTab(tab);
          }}
          reviewCount={rosterMetrics.review}
          inviteCode={inviteCode}
          onOpenInvite={handleOpenInvitePage}
          onQuickNewPlan={() => setQuickSheetOpen(true)}
        />
        {planBuilderMode === 'workout' ? (
          <CoachCreateWorkoutView
            clients={allClients}
            onBack={() => setPlanBuilderMode(null)}
            onSaveWorkoutPlan={(plan, assignId) =>
              handleSaveNewPlan(plan, assignId, 'workout-plans')
            }
            onCommitWorkoutPlan={handleCommitWorkoutPlan}
            onFinishToPlans={() => {
              setPlanBuilderMode(null);
              setActiveTab('plans');
              setPlansSubView('workout-plans');
              setSelectedPlanId(null);
            }}
            onFinishToClient={(clientId) => {
              setPlanBuilderMode(null);
              setActiveTab('clients');
              setSelectedClientId(clientId);
            }}
            onShowToast={showToast}
          />
        ) : planBuilderMode === 'meal' ? (
          <CoachCreateMealPlanView
            clients={allClients}
            onBack={() => setPlanBuilderMode(null)}
            onSaveMealPlan={(plan, assignId) =>
              handleSaveNewPlan(plan, assignId, 'meal-plans')
            }
            onShowToast={showToast}
          />
        ) : planBuilderMode === 'recipe' ? (
          <CoachCreateRecipeView
            clients={allClients}
            onBack={() => {
              setPlanBuilderMode(null);
              setActiveTab('plans');
              setPlansSubView('coach-recipes');
            }}
            onPublishRecipe={handlePublishCoachRecipe}
            onShowToast={showToast}
          />
        ) : (
          <CoachPlanBuilderPage
            initialMode={planBuilderMode}
            clients={allClients}
            onBack={() => setPlanBuilderMode(null)}
            onSavePlan={handleSaveNewPlan}
          />
        )}
        <CoachQuickActionSheet
          open={quickSheetOpen}
          inviteCode={inviteCode}
          onClose={() => setQuickSheetOpen(false)}
          onBuildPlanAI={() => setPlanBuilderMode('meal')}
          onBuildPlanManual={() => setPlanBuilderMode('workout')}
          onCreateRecipe={() => setPlanBuilderMode('recipe')}
          onAddClient={() => {
            setPlanBuilderMode(null);
            setActiveTab('clients');
            setAddClientOpen(true);
          }}
          onOpenPlans={() => {
            setPlanBuilderMode(null);
            setActiveTab('plans');
            setPlansSubView('hub');
          }}
          onOpenInvite={handleOpenInvitePage}
        />
      </div>
    );
  }

  if (selectedClient && (activeTab === 'clients' || activeTab === 'checkins')) {
    return (
      <div className="lg:pl-64">
        <CoachSidebar
          activeTab={activeTab}
          setActiveTab={(tab) => {
            setSelectedClientId(null);
            setActiveTab(tab);
          }}
          reviewCount={rosterMetrics.review}
          inviteCode={inviteCode}
          onOpenInvite={handleOpenInvitePage}
          onQuickNewPlan={() => {
            setSelectedClientId(null);
            setQuickSheetOpen(true);
          }}
        />
        <CoachClientDetailView
          key={`${selectedClient.id}-${selectedClientInitialScreen}`}
          client={selectedClient}
          coachName={coachDisplayName}
          initialScreen={selectedClientInitialScreen}
          onBack={() => {
            setSelectedClientId(null);
            setSelectedClientInitialScreen('overview');
          }}
          onMarkReviewed={handleMarkReviewed}
          onRequestPhoto={handleRequestPhoto}
          onSaveNutritionPlan={handleSaveNutritionPlan}
          onSaveWorkoutPlan={handleSaveWorkoutPlan}
          onUpdateDayComment={handleUpdateDayComment}
          onUpdateWeeklySchedule={handleUpdateWeeklySchedule}
          onSendMessage={handleSendClientMessage}
          onShowToast={showToast}
        />
      </div>
    );
  }

  if (selectedPlan && activeTab === 'plans') {
    return (
      <div className="lg:pl-64">
        <CoachSidebar
          activeTab={activeTab}
          setActiveTab={(tab) => {
            setSelectedPlanId(null);
            setActiveTab(tab);
          }}
          reviewCount={rosterMetrics.review}
          inviteCode={inviteCode}
          onOpenInvite={handleOpenInvitePage}
          onQuickNewPlan={() => {
            setSelectedPlanId(null);
            setQuickSheetOpen(true);
          }}
        />
        <CoachPlanDetailView
          plan={selectedPlan}
          clients={allClients}
          onBack={() => setSelectedPlanId(null)}
          onUpdatePlan={handleUpdatePlan}
          onAssignPlanToClient={handleAssignPlanToClient}
          onShowToast={showToast}
        />
      </div>
    );
  }

  const isPlansSubPage = activeTab === 'plans' && plansSubView !== 'hub';

  return (
    <div className="min-h-[100svh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col lg:pl-64 overflow-x-clip">
      <CoachSidebar
        activeTab={activeTab}
        setActiveTab={(tab) => {
          setActiveTab(tab);
          if (tab === 'plans') setPlansSubView('hub');
        }}
        reviewCount={rosterMetrics.review}
        inviteCode={inviteCode}
        onOpenInvite={handleOpenInvitePage}
        onQuickNewPlan={() => setQuickSheetOpen(true)}
      />

      <div className="w-full max-w-md lg:max-w-5xl mx-auto flex-1 flex flex-col">
        {/* Sticky App Header (hidden when Plans sub-pages render their own contextual back header) */}
        {!isPlansSubPage && (
          <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-5 lg:px-8 pt-3.5 pb-2.5 flex items-center justify-between gap-2 border-b border-outline-variant/70">
            <div className="flex items-center gap-2.5 min-w-0">
              <CalothrixLogo className="w-8 h-8 shrink-0 lg:hidden" />
              <div className="flex flex-col min-w-0">
                <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                  {activeTab === 'clients'
                    ? 'Coach Hub'
                    : activeTab === 'plans'
                    ? 'Coach Library'
                    : activeTab === 'checkins'
                    ? 'Client Reviews'
                    : 'Coach Account'}
                </span>
                <h1 className="font-headline text-[19px] sm:text-xl font-bold leading-tight tracking-[-0.2px] text-on-surface truncate">
                  {activeTab === 'clients' ? (
                    <>
                      {greeting},{' '}
                      <span className="sm:hidden">{coachDisplayName.split(' ')[0]}</span>
                      <span className="hidden sm:inline">{coachDisplayName}</span>
                    </>
                  ) : activeTab === 'plans' ? (
                    'Plans'
                  ) : activeTab === 'checkins' ? (
                    'Check-ins & Alerts'
                  ) : (
                    'Profile'
                  )}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleOpenInvitePage}
                aria-label={`Open invite clients page for ${inviteCode}`}
                className="inline-flex items-center gap-1.5 min-h-10 px-3 py-1.5 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
              >
                <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                  {inviteCode}
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-on-surface-variant" aria-hidden="true" />
              </button>
            </div>
          </header>
        )}

        {/* CLIENTS TAB (COACH HUB - Screen 1) */}
        {activeTab === 'clients' && (
          <main className="flex-1 px-5 lg:px-8 pt-4 pb-[calc(7.25rem+env(safe-area-inset-bottom))] lg:pb-10 flex flex-col gap-4">
            {/* First-Time Coach Welcome Banner */}
            {!workspace.welcomeDismissed && (
              <section
                aria-label="Coach workspace welcome"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-9 h-9 rounded-2xl bg-primary text-on-primary flex items-center justify-center shrink-0">
                      <Sparkles className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-[15px] font-semibold text-on-surface leading-tight">
                        Welcome, {coachDisplayName.split(' ')[0]}! Starter workspace ready
                      </span>
                      <span className="font-label text-xs text-on-surface-variant mt-0.5">
                        Pre-loaded with {allClients.length} clients, {workspace.plans.length} plan templates &amp; {workspace.recipes.length} coach recipes.
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setWorkspace((prev) => ({ ...prev, welcomeDismissed: true }))
                    }
                    aria-label="Dismiss welcome card"
                    className="w-9 h-9 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface-variant hover:text-on-surface shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('plans');
                      setPlansSubView('hub');
                    }}
                    className="min-h-10 px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all"
                  >
                    Explore Plans &amp; Recipes
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setWorkspace((prev) => ({ ...prev, welcomeDismissed: true }))
                    }
                    className="min-h-10 px-3.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors"
                  >
                    Got it
                  </button>
                </div>
              </section>
            )}
            {/* Summary KPI Strip (All 3 KPIs Interactive) */}
            <section aria-label="Coaching summary" className="grid grid-cols-3 gap-2.5 items-stretch">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`rounded-3xl bg-surface border shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-3.5 flex flex-col justify-between gap-1 text-left hover:bg-surface-container-low/60 active:scale-[0.98] transition-all ${
                  statusFilter === 'all' ? 'border-primary/45 ring-1 ring-primary/15' : 'border-outline-variant/80'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    Active
                  </span>
                  <span className="font-label text-[10px] font-semibold text-brand-green tabular-nums">
                    {rosterMetrics.onTrack} ok
                  </span>
                </div>
                <span className="font-headline text-xl font-bold text-on-surface tabular-nums leading-tight">
                  {rosterMetrics.all}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter('ontrack')}
                className={`rounded-3xl bg-surface border shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-3.5 flex flex-col justify-between gap-1 text-left hover:bg-surface-container-low/60 active:scale-[0.98] transition-all ${
                  statusFilter === 'ontrack' ? 'border-primary/45 ring-1 ring-primary/15' : 'border-outline-variant/80'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    Adherence
                  </span>
                  <TrendingUp className="w-3.5 h-3.5 text-brand-green" aria-hidden="true" />
                </div>
                <span className="font-headline text-xl font-bold text-brand-green tabular-nums leading-tight">
                  {rosterMetrics.avgAdherence}%
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('checkins')}
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-3.5 flex flex-col justify-between gap-1 text-left hover:bg-surface-container-low/60 active:scale-[0.98] transition-all"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    Check-ins
                  </span>
                  {rosterMetrics.review > 0 && (
                    <span className="w-2 h-2 rounded-full bg-brand-coral" aria-hidden="true" />
                  )}
                </div>
                <span className="font-headline text-xl font-bold text-on-surface tabular-nums leading-tight">
                  {rosterMetrics.review}
                </span>
              </button>
            </section>

            {/* Alerts & Recent Progress Updates */}
            {(hubHighlights.alertClient || hubHighlights.prClient) && (
              <section aria-label="Alerts and recent progress" className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <h2 className="font-title text-[15px] font-semibold text-on-surface">
                    Alerts &amp; Progress
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('checkins')}
                    className="font-label text-xs font-medium text-on-surface-variant hover:text-on-surface transition-colors"
                  >
                    {hubHighlights.reviewCount > 1
                      ? `View all (${hubHighlights.reviewCount})`
                      : 'View all'}
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                  {hubHighlights.alertClient && (
                    <button
                      type="button"
                      onClick={() => handleOpenClient(hubHighlights.alertClient!.id)}
                      className="w-full text-left rounded-2xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] px-3.5 py-2.5 flex items-center justify-between gap-2.5 hover:bg-surface-container-low/60 active:scale-[0.99] transition-all"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-full bg-brand-coral/15 text-brand-coral flex items-center justify-center shrink-0">
                          <AlertCircle className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div className="flex flex-col min-w-0">
                          <span className="font-label text-xs font-semibold text-on-surface truncate">
                            {hubHighlights.alertTitle}
                          </span>
                          <span className="font-label text-[11px] text-on-surface-variant tabular-nums truncate">
                            {hubHighlights.alertDetail}
                          </span>
                        </div>
                      </div>
                      <span className="font-label text-xs font-semibold text-brand-coral shrink-0">
                        Review
                      </span>
                    </button>
                  )}

                  {hubHighlights.prClient && (
                    <button
                      type="button"
                      onClick={() => handleOpenClient(hubHighlights.prClient!.id)}
                      className="w-full text-left rounded-2xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] px-3.5 py-2.5 flex items-center justify-between gap-2.5 hover:bg-surface-container-low/60 active:scale-[0.99] transition-all"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                          <Zap className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div className="flex flex-col min-w-0">
                          <span className="font-label text-xs font-semibold text-on-surface truncate">
                            {hubHighlights.prClient.name} ·{' '}
                            {hubHighlights.latestPr ? 'New PR Logged' : 'Latest Training'}
                          </span>
                          <span className="font-label text-[11px] text-on-surface-variant tabular-nums truncate">
                            {hubHighlights.latestPr
                              ? `${hubHighlights.latestWorkout?.focusHeadline.split('—')[0].trim() || 'Workout'} · ${hubHighlights.latestPr.name} (${hubHighlights.latestPr.bestText})`
                              : hubHighlights.latestWorkout
                              ? `${hubHighlights.latestWorkout.focusHeadline} · ${hubHighlights.latestWorkout.durationMinutes} min`
                              : hubHighlights.prClient.lastCheckIn}
                          </span>
                        </div>
                      </div>
                      <span className="font-label text-xs font-semibold text-primary shrink-0">
                        {hubHighlights.latestPr ? 'PR' : 'Active'}
                      </span>
                    </button>
                  )}
                </div>
              </section>
            )}

            {/* Search & Filter Pills */}
            <section aria-label="Filter clients" className="flex flex-col gap-2.5">
              <div className="flex items-center gap-2">
                <div className="relative flex items-center flex-1">
                  <Search
                    className="w-[18px] h-[18px] text-on-surface-variant absolute left-3.5 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search clients or plans..."
                    aria-label="Search clients"
                    className={`w-full min-h-11 pl-10 ${searchQuery ? 'pr-10' : 'pr-4'} rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface font-body text-sm placeholder:text-on-surface-variant/70 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors`}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear client search"
                      className="absolute right-1.5 w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setAddClientOpen(true)}
                  className="inline-flex items-center gap-1.5 min-h-11 px-3.5 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] font-label text-xs font-semibold text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
                >
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>

              <div
                className="flex items-center gap-2 overflow-x-auto no-scrollbar"
                role="tablist"
                aria-label="Client status filter"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === 'all'}
                  onClick={() => setStatusFilter('all')}
                  className={`min-h-9 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 whitespace-nowrap transition-colors ${
                    statusFilter === 'all'
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface border border-outline-variant/80 text-on-surface-variant hover:bg-surface-container-low'
                  }`}
                >
                  All ({rosterMetrics.all})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === 'review'}
                  onClick={() => setStatusFilter('review')}
                  className={`min-h-9 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 whitespace-nowrap transition-colors ${
                    statusFilter === 'review'
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface border border-outline-variant/80 text-on-surface-variant hover:bg-surface-container-low'
                  }`}
                >
                  Needs Check-in ({rosterMetrics.review})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === 'ontrack'}
                  onClick={() => setStatusFilter('ontrack')}
                  className={`min-h-9 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 whitespace-nowrap transition-colors ${
                    statusFilter === 'ontrack'
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface border border-outline-variant/80 text-on-surface-variant hover:bg-surface-container-low'
                  }`}
                >
                  On Track ({rosterMetrics.onTrack})
                </button>
                {rosterMetrics.rest > 0 && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={statusFilter === 'rest'}
                    onClick={() => setStatusFilter('rest')}
                    className={`min-h-9 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 whitespace-nowrap transition-colors ${
                      statusFilter === 'rest'
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface border border-outline-variant/80 text-on-surface-variant hover:bg-surface-container-low'
                    }`}
                  >
                    Rest Day ({rosterMetrics.rest})
                  </button>
                )}
              </div>
            </section>

            {/* Today's Roster List */}
            <section aria-label="Client roster" className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-[15px] font-semibold text-on-surface">
                  Today&apos;s Roster
                </h2>
                <span className="font-label text-xs font-medium text-on-surface-variant">
                  {filteredClients.length} shown · Tap to open
                </span>
              </div>

              {filteredClients.length === 0 ? (
                <div className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-6 text-center flex flex-col items-center gap-3">
                  <div className="flex flex-col gap-1">
                    <p className="font-title text-sm font-semibold text-on-surface">
                      No matching clients
                    </p>
                    <p className="font-body text-xs text-on-surface-variant">
                      Clear your search or status filter to view all clients.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('all');
                    }}
                    className="min-h-10 px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all"
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2">
                  {filteredClients.map((client) => {
                    const todayLog = client.days7[client.days7.length - 1];
                    const todayKcal =
                      todayLog?.meals.reduce((s, m) => s + m.kcal, 0) ?? 0;
                    const todayProtein =
                      todayLog?.meals.reduce((s, m) => s + m.protein, 0) ?? 0;
                    const subMetric = todayLog?.workout
                      ? `${todayLog.workout.focusHeadline.split('—')[0].trim()} Done`
                      : client.status === 'rest'
                      ? 'Rest Day'
                      : `${todayProtein}g P`;

                    return (
                      <button
                        key={client.id}
                        type="button"
                        onClick={() => handleOpenClient(client.id)}
                        className="w-full rounded-2xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/60 active:scale-[0.99] transition-all duration-100"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <ClientAvatar client={client} />
                          <div className="flex flex-col min-w-0">
                            <span className="font-title text-[15px] font-semibold text-on-surface leading-tight truncate">
                              {client.name}
                            </span>
                            <span className="font-body text-xs text-on-surface-variant tabular-nums truncate mt-0.5">
                              {todayKcal.toLocaleString()} / {client.kcalTarget.toLocaleString()} kcal ·{' '}
                              {subMetric}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`font-label text-xs font-semibold whitespace-nowrap ${
                              client.status === 'review'
                                ? 'text-brand-coral'
                                : client.status === 'ontrack'
                                ? 'text-brand-green'
                                : 'text-on-surface-variant'
                            }`}
                          >
                            {client.statusLabel}
                          </span>
                          <ChevronRight
                            className="w-4 h-4 text-on-surface-variant"
                            aria-hidden="true"
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          </main>
        )}

        {/* CHECK-INS TAB */}
        {activeTab === 'checkins' && (
          <main className="flex-1 px-5 lg:px-8 pt-4 pb-[calc(7.25rem+env(safe-area-inset-bottom))] lg:pb-10 flex flex-col gap-4">
            {lastReviewedUndo && (
              <div className="rounded-2xl bg-surface border border-outline-variant px-4 py-2.5 flex items-center justify-between gap-3 shadow-xs">
                <span className="font-label text-xs text-on-surface truncate">
                  Marked <strong>{lastReviewedUndo.name}</strong> as reviewed
                </span>
                <button
                  type="button"
                  onClick={handleUndoReviewed}
                  className="min-h-8 px-3 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-primary hover:bg-surface-container shrink-0"
                >
                  Undo
                </button>
              </div>
            )}

            <section className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-[15px] font-semibold text-on-surface">
                  Needs Check-in ({rosterMetrics.review})
                </h2>
                <span className="font-label text-xs text-on-surface-variant">
                  Weekly coach review queue
                </span>
              </div>

              {allClients.filter((c) => c.status === 'review').length === 0 ? (
                <div className="rounded-3xl bg-surface border border-outline-variant/80 p-5 text-center flex flex-col items-center gap-2">
                  <span className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center">
                    <Check className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <span className="font-title text-sm font-semibold text-on-surface">
                    All check-ins reviewed
                  </span>
                  <span className="font-body text-xs text-on-surface-variant">
                    Every active client is currently on track.
                  </span>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {allClients
                    .filter((c) => c.status === 'review')
                    .map((client) => {
                      const todayLog = client.days7[client.days7.length - 1];
                      const todayKcal =
                        todayLog?.meals.reduce((s, m) => s + m.kcal, 0) ?? 0;
                      const todayProtein =
                        todayLog?.meals.reduce((s, m) => s + m.protein, 0) ?? 0;
                      const kcalPct = Math.min(
                        100,
                        Math.round((todayKcal / Math.max(1, client.kcalTarget)) * 100)
                      );
                      const proPct = Math.min(
                        100,
                        Math.round((todayProtein / Math.max(1, client.proteinTarget)) * 100)
                      );

                      return (
                        <article
                          key={client.id}
                          className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <ClientAvatar client={client} />
                              <div className="flex flex-col min-w-0">
                                <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                                  {client.name}
                                </span>
                                <span className="font-label text-xs text-on-surface-variant tabular-nums truncate">
                                  {todayKcal.toLocaleString()} / {client.kcalTarget.toLocaleString()} kcal ·{' '}
                                  {todayProtein} / {client.proteinTarget}g P
                                </span>
                              </div>
                            </div>
                            <span className="font-label text-xs font-semibold text-brand-coral shrink-0">
                              {client.statusLabel}
                            </span>
                          </div>

                          {/* Quick macro adherence snapshot */}
                          <div className="grid grid-cols-2 gap-2.5">
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center justify-between font-label text-[10px] text-on-surface-variant tabular-nums">
                                <span>Calories</span>
                                <span>{kcalPct}%</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-primary"
                                  style={{ width: `${kcalPct}%` }}
                                />
                              </div>
                            </div>
                            <div className="flex flex-col gap-1">
                              <div className="flex items-center justify-between font-label text-[10px] text-on-surface-variant tabular-nums">
                                <span>Protein</span>
                                <span>{proPct}%</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-brand-green"
                                  style={{ width: `${proPct}%` }}
                                />
                              </div>
                            </div>
                          </div>

                          <p className="rounded-2xl bg-surface-container-low px-3.5 py-2.5 font-body text-xs text-on-surface-variant">
                            {client.lastCheckIn}
                          </p>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleOpenClient(client.id)}
                              className="flex-1 min-h-10 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors"
                            >
                              Open
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenClient(client.id, 'messages')}
                              aria-label={`Message ${client.name}`}
                              className="min-h-10 px-3.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors"
                            >
                              Reply
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMarkReviewed(client.id)}
                              className="flex-1 min-h-10 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary transition-colors whitespace-nowrap px-3"
                            >
                              Mark Reviewed
                            </button>
                          </div>
                        </article>
                      );
                    })}
                </div>
              )}
            </section>

            {/* Recent Progress & PR Feed */}
            <section className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-[15px] font-semibold text-on-surface">
                  Recent Progress &amp; PRs
                </h2>
                <span className="font-label text-xs text-on-surface-variant">
                  Last 7 days
                </span>
              </div>

              <div className="flex flex-col gap-2 lg:grid lg:grid-cols-2">
                {allClients.map((client) => {
                  const workouts7d = client.days7.filter((d) => Boolean(d.workout)).length;
                  const pr = client.trackedPrs[0];
                  const firstW = client.weightHistory7d[0]?.weightKg ?? client.currentWeightKg;
                  const wDelta = Number((client.currentWeightKg - firstW).toFixed(1));
                  return (
                    <button
                      key={client.id}
                      type="button"
                      onClick={() => handleOpenClient(client.id, 'progress')}
                      className="w-full rounded-2xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/60 transition-all"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ClientAvatar client={client} sizeClass="w-10 h-10 text-xs" />
                        <div className="flex flex-col min-w-0">
                          <span className="font-title text-sm font-semibold text-on-surface truncate">
                            {client.name}
                          </span>
                          <span className="font-label text-xs text-on-surface-variant tabular-nums truncate">
                            {workouts7d} workouts ·{' '}
                            {pr
                              ? `${pr.name} (${pr.bestText})`
                              : `${client.currentWeightKg.toFixed(1)} kg (${wDelta > 0 ? '+' : ''}${wDelta.toFixed(1)} kg)`}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {pr && (
                          <span className="font-label text-[11px] font-bold text-primary">
                            PR
                          </span>
                        )}
                        <ChevronRight className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </main>
        )}

        {/* PLANS TAB */}
        {activeTab === 'plans' && (
          <CoachPlansTabView
            subView={plansSubView}
            onChangeSubView={setPlansSubView}
            plans={workspace.plans}
            recipes={workspace.recipes}
            clients={allClients}
            onSelectPlan={(planId) => setSelectedPlanId(planId)}
            onCreatePlan={(mode) => setPlanBuilderMode(mode)}
            onCreateRecipe={() => setPlanBuilderMode('recipe')}
            onAssignRecipeToClient={handleAssignRecipeToClient}
          />
        )}

        {/* PROFILE TAB */}
        {activeTab === 'profile' && (
          <CoachProfileTabView
            coachDisplayName={coachDisplayName}
            coachInitials={coachInitials}
            avatarUrl={userProfile.avatarUrl}
            email={userProfile.email}
            inviteCode={inviteCode}
            clientCount={allClients.length}
            coachInfo={coachInfo}
            onUpdateCoachInfo={updateCoachInfo}
            onCopyCode={handleCopyCode}
            onOpenInvite={handleOpenInvitePage}
            codeCopied={chipCopied}
            onResetSampleData={handleResetCoachSampleData}
            onSignOut={signOut}
            onShowToast={showToast}
          />
        )}
      </div>

      {/* Floating 5-Slot Bottom Coach Navigation (+ Button at the End in Slot 5) */}
      {!isPlansSubPage && (
        <CoachBottomNav
          activeTab={activeTab}
          reviewCount={rosterMetrics.review}
          onSelectTab={(tab) => {
            setActiveTab(tab);
            if (tab === 'plans') setPlansSubView('hub');
          }}
          onQuickCreate={() => setQuickSheetOpen(true)}
        />
      )}

      {/* Coach + Quick Action Sheet */}
      <CoachQuickActionSheet
        open={quickSheetOpen}
        inviteCode={inviteCode}
        onClose={() => setQuickSheetOpen(false)}
        onBuildPlanAI={() => setPlanBuilderMode('meal')}
        onBuildPlanManual={() => setPlanBuilderMode('workout')}
        onCreateRecipe={() => setPlanBuilderMode('recipe')}
        onAddClient={() => setAddClientOpen(true)}
        onOpenPlans={() => {
          setActiveTab('plans');
          setPlansSubView('hub');
        }}
        onOpenInvite={handleOpenInvitePage}
      />

      {/* Add Client Modal */}
      {addClientOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add new client"
          className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setAddClientOpen(false)}
        >
          <form
            onSubmit={handleAddClientSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md max-h-[90svh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface border-t sm:border border-outline-variant px-5 pt-3.5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-xl flex flex-col gap-3.5"
          >
            <span
              aria-hidden="true"
              className="w-10 h-1 rounded-full bg-surface-container-highest mx-auto sm:hidden"
            />
            <div className="flex items-center justify-between">
              <h3 className="font-title text-lg font-semibold text-on-surface">Add New Client</h3>
              <button
                type="button"
                onClick={() => setAddClientOpen(false)}
                aria-label="Close"
                className="w-10 h-10 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="nc-name" className="font-label text-xs font-semibold text-on-surface">
                Client Name
              </label>
              <input
                id="nc-name"
                type="text"
                required
                placeholder="e.g. Rohan Sharma"
                value={newClientName}
                onChange={(e) => setNewClientName(e.target.value)}
                className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-label text-xs font-semibold text-on-surface">
                Quick Goal Presets
              </span>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {[
                  { label: 'Fat Loss', value: 'Fat loss · −0.5 kg/wk' },
                  { label: 'Muscle Gain', value: 'Lean muscle gain · +0.25 kg/wk' },
                  { label: 'Recomp', value: 'Body recomposition · Strength' },
                  { label: 'Maintenance', value: 'Maintenance · Sustainable fitness' },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => setNewClientGoal(preset.value)}
                    className={`min-h-8 px-3 rounded-full font-label text-[11px] font-semibold shrink-0 whitespace-nowrap border transition-colors ${
                      newClientGoal === preset.value
                        ? 'bg-primary text-on-primary border-primary'
                        : 'bg-surface-container-low text-on-surface-variant border-outline-variant'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label htmlFor="nc-goal" className="font-label text-xs font-semibold text-on-surface">
                  Goal
                </label>
                <input
                  id="nc-goal"
                  type="text"
                  value={newClientGoal}
                  onChange={(e) => setNewClientGoal(e.target.value)}
                  className="min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="nc-weight" className="font-label text-xs font-semibold text-on-surface">
                  Weight (kg)
                </label>
                <input
                  id="nc-weight"
                  type="number"
                  inputMode="decimal"
                  step="0.1"
                  value={newClientWeight}
                  onChange={(e) => setNewClientWeight(e.target.value)}
                  className="min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm tabular-nums outline-none focus:bg-surface focus:border-primary"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="nc-diet" className="font-label text-xs font-semibold text-on-surface">
                Dietary Preference
              </label>
              <input
                id="nc-diet"
                type="text"
                value={newClientDiet}
                onChange={(e) => setNewClientDiet(e.target.value)}
                className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="nc-plan" className="font-label text-xs font-semibold text-on-surface">
                Starting Plan Template
              </label>
              <select
                id="nc-plan"
                value={newClientPlanId}
                onChange={(e) => setNewClientPlanId(e.target.value)}
                className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none focus:border-primary"
              >
                {workspace.plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.kcal} kcal · {p.daysPerWeek}d)
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary transition-colors mt-1"
            >
              Add Client &amp; Assign Plan
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

function CoachBottomNav({
  activeTab,
  reviewCount,
  onSelectTab,
  onQuickCreate,
}: {
  activeTab: CoachTab;
  reviewCount: number;
  onSelectTab: (tab: CoachTab) => void;
  onQuickCreate: () => void;
}) {
  const [keyboardInputFocused, setKeyboardInputFocused] = useState(false);

  useEffect(() => {
    const handleFocusIn = (e: FocusEvent) => {
      if (isEditableElement(e.target)) {
        setKeyboardInputFocused(true);
      }
    };
    const handleFocusOut = () => {
      window.setTimeout(() => {
        setKeyboardInputFocused(isEditableElement(document.activeElement));
      }, 40);
    };
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    return () => {
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
    };
  }, []);

  if (keyboardInputFocused) {
    return null;
  }

  return (
    <nav
      aria-label="Trainer navigation"
      className="lg:hidden fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 w-full max-w-md z-20 px-5 pointer-events-none"
    >
      <div className="pointer-events-auto relative grid grid-cols-5 items-center p-1.5 rounded-full bg-surface/95 backdrop-blur-md border border-outline-variant shadow-[0_8px_24px_rgba(17,24,39,0.08)]">
        <button
          type="button"
          onClick={() => onSelectTab('clients')}
          aria-current={activeTab === 'clients' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-full transition-colors duration-100 min-h-[44px] ${
            activeTab === 'clients'
              ? 'bg-surface-container text-on-surface'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <Users className="w-[20px] h-[20px] mb-0.5" aria-hidden="true" />
          <span className="font-label text-[10px] font-semibold leading-tight whitespace-nowrap">
            Clients
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('plans')}
          aria-current={activeTab === 'plans' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-full transition-colors duration-100 min-h-[44px] ${
            activeTab === 'plans'
              ? 'bg-surface-container text-on-surface'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <ClipboardList className="w-[20px] h-[20px] mb-0.5" aria-hidden="true" />
          <span className="font-label text-[10px] font-semibold leading-tight whitespace-nowrap">
            Plans
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('checkins')}
          aria-current={activeTab === 'checkins' ? 'page' : undefined}
          className={`relative flex flex-col items-center justify-center py-1.5 px-1 rounded-full transition-colors duration-100 min-h-[44px] ${
            activeTab === 'checkins'
              ? 'bg-surface-container text-on-surface'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <div className="relative">
            <ClipboardCheck className="w-[20px] h-[20px] mb-0.5" aria-hidden="true" />
            {reviewCount > 0 && (
              <span
                aria-hidden="true"
                className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-brand-coral ring-2 ring-surface"
              />
            )}
          </div>
          <span className="font-label text-[10px] font-semibold leading-tight whitespace-nowrap">
            Check-ins
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('profile')}
          aria-current={activeTab === 'profile' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-full transition-colors duration-100 min-h-[44px] ${
            activeTab === 'profile'
              ? 'bg-surface-container text-on-surface'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <User className="w-[20px] h-[20px] mb-0.5" aria-hidden="true" />
          <span className="font-label text-[10px] font-semibold leading-tight whitespace-nowrap">
            Profile
          </span>
        </button>

        <div className="relative h-full min-h-[44px] flex items-center justify-end">
          <button
            type="button"
            onClick={onQuickCreate}
            aria-label="Quick create"
            className="absolute -top-6 right-0.5 inline-flex items-center justify-center w-14 h-14 rounded-full bg-primary text-on-primary ring-4 ring-surface shadow-[0_10px_22px_rgba(17,24,39,0.22)] hover:bg-secondary active:scale-95 transition-all duration-100"
          >
            <Plus className="w-6 h-6" aria-hidden="true" />
          </button>
        </div>
      </div>
    </nav>
  );
}

function CoachSidebar({
  activeTab,
  setActiveTab,
  reviewCount,
  inviteCode,
  onOpenInvite,
  onQuickNewPlan,
}: {
  activeTab: CoachTab;
  setActiveTab: (tab: CoachTab) => void;
  reviewCount: number;
  inviteCode: string;
  onOpenInvite: () => void;
  onQuickNewPlan: () => void;
}) {
  return (
    <aside
      aria-label="Coach workspace navigation"
      className="hidden lg:flex fixed inset-y-0 left-0 w-64 bg-surface border-r border-outline-variant flex-col justify-between p-6 z-20"
    >
      <div className="flex flex-col gap-8">
        <div className="flex items-center gap-3">
          <CalothrixLogo className="w-8 h-8 shrink-0" />
          <div className="flex flex-col">
            <span className="font-headline text-xl font-bold tracking-tight text-on-surface leading-none">
              Calothrix
            </span>
            <span className="font-label text-[11px] font-medium text-on-surface-variant mt-0.5">
              Coach Portal
            </span>
          </div>
        </div>

        <nav className="flex flex-col gap-1.5" aria-label="Coach sections">
          <button
            type="button"
            onClick={() => setActiveTab('clients')}
            aria-current={activeTab === 'clients' ? 'page' : undefined}
            className={`w-full px-4 py-3 rounded-xl flex items-center gap-3 font-label text-sm font-semibold transition-colors duration-100 ${
              activeTab === 'clients'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
            }`}
          >
            <Users className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Clients</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('plans')}
            aria-current={activeTab === 'plans' ? 'page' : undefined}
            className={`w-full px-4 py-3 rounded-xl flex items-center gap-3 font-label text-sm font-semibold transition-colors duration-100 ${
              activeTab === 'plans'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
            }`}
          >
            <ClipboardList className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Plans</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('checkins')}
            aria-current={activeTab === 'checkins' ? 'page' : undefined}
            className={`w-full px-4 py-3 rounded-xl flex items-center justify-between gap-2 font-label text-sm font-semibold transition-colors duration-100 ${
              activeTab === 'checkins'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
            }`}
          >
            <span className="flex items-center gap-3">
              <ClipboardCheck className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>Check-ins</span>
            </span>
            {reviewCount > 0 && (
              <span
                className={`font-mono text-xs font-bold tabular-nums ${
                  activeTab === 'checkins' ? 'text-on-primary' : 'text-brand-coral'
                }`}
              >
                {reviewCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            aria-current={activeTab === 'profile' ? 'page' : undefined}
            className={`w-full px-4 py-3 rounded-xl flex items-center gap-3 font-label text-sm font-semibold transition-colors duration-100 ${
              activeTab === 'profile'
                ? 'bg-primary text-on-primary'
                : 'text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface'
            }`}
          >
            <User className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span>Profile</span>
          </button>
        </nav>
      </div>

      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={onQuickNewPlan}
          className="w-full py-3 px-4 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all duration-100 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>New Coaching Plan</span>
        </button>

        <button
          type="button"
          onClick={onOpenInvite}
          className="w-full rounded-2xl bg-surface-container-low border border-outline-variant p-3.5 flex items-center justify-between gap-2 hover:bg-surface-container transition-colors"
        >
          <div className="flex flex-col text-left">
            <span className="font-label text-[10px] font-medium text-on-surface-variant">
              Invite Code
            </span>
            <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
              {inviteCode}
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
