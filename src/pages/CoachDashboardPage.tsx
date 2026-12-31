import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { backend, errorText, flushState, getNetwork, listMessages, loadState, packMedia, saveState, sendMessage, useRemoteList, useRemoteListStatus } from '../services/supabase';
import { encodeActivityMessage, isUuid, type ActivityEventPayload } from '../utils/activityFeed';
import { formatShortDateTimeNoComma } from '../utils/units';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Clock,
  MessageSquare,
  Plus,
  QrCode,
  Search,
  TrendingUp,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  CoachClientRemovedModal,
  type RemovedClientNotice,
} from '../components/coach/CoachClientRemovedModal';
import { CoachClientDetailView } from '../components/coach/CoachClientDetailView';
import { CoachCreateMealPlanView } from '../components/coach/CoachCreateMealPlanView';
import { CoachCreateProgramView } from '../components/coach/CoachCreateProgramView';
import {
  CoachCreateRecipeView,
  type PublishRecipePayload,
} from '../components/coach/CoachCreateRecipeView';
import { CoachCreateWorkoutView } from '../components/coach/CoachCreateWorkoutView';
import { CoachEmptyState } from '../components/coach/CoachEmptyState';
import { CoachInviteClientsView } from '../components/coach/CoachInviteClientsView';
import { CoachMessagesInboxView } from '../components/coach/CoachMessagesInboxView';
import { CoachPlanBuilderPage } from '../components/coach/CoachPlanBuilderPage';
import { CoachPlanDetailView } from '../components/coach/CoachPlanDetailView';
import {
  CoachPlansTabView,
  type CoachPlansSubView,
} from '../components/coach/CoachPlansTabView';
import {
  CoachProfileTabView,
  type CoachProfileSubView,
} from '../components/coach/CoachProfileTabView';
import { CoachQuickActionSheet } from '../components/coach/CoachQuickActionSheet';
import { CoachRecipeDetailView } from '../components/coach/CoachRecipeDetailView';
import { CoachInquiryChatPage } from '../components/nutrition/CoachInquiryChatPage';
import { inferSessionDuration } from '../components/coach/WorkoutPlanSetupCard';
import {
  PUBLIC_CATALOG_EVENT,
  acceptCoachingInquiry,
  acknowledgeCoachDisconnectNotice,
  getCoachInboxReadMap,
  getInitialsFromName,
  isCoachClientChatUnread,
  isCoachInquiryUnread,
  isPendingUserApprovalStatus,
  listCoachDisconnectNotices,
  listCoachingInquiries,
  markCoachInboxThreadRead,
  parseYearsFromExperience,
  publishPublicCoachRecipe,
  sendCoachingInquiryMessage,
  unpublishPublicCoachRecipe,
  updateCoachingInquiryStatus,
  upsertPublicCoachProfile,
} from '../services/publicCatalogService';
import {
  COACH_RECIPE_CATEGORY_LABEL,
  matchSeedRecipeImage,
  normalizeCoachRecipeCategory,
  recipeCategoryToSlot,
  resolvePrescribedMealWithRecipe,
} from '../utils/recipeMedia';
import { CalothrixLogo } from '../components/Icons';
import { useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import { copyTextToClipboard } from '../utils/clipboard';
import { hasDualPortalAccess, shouldAllowCoachWorkspaceSync } from '../utils/authArchitecture';
import { safeRandomUUID } from '../utils/uuid';
import {
  buildLiveUserClient,
  createClientFromRequest,
} from '../data/coachSeedData';
import type { CalothrixGoals, MealSlot, WorkoutPlan, WorkoutPlanDay } from '../types/calothrix';
import type {
  CoachClient,
  CoachClientRequest,
  CoachPlanTemplate,
  CoachPrescribedMeal,
  CoachRecipeItem,
  PublicCoachProfile,
  PublicCoachingInquiry,
} from '../types/coach';

type CoachTab = 'clients' | 'plans' | 'checkins' | 'profile';
type ClientFilter = 'all' | 'review' | 'ontrack' | 'rest';

const COACH_STORAGE_KEY = 'calothrix_coach_workspace_v1';
const COACH_WORKSPACES_BY_EMAIL_KEY = 'calothrix_coach_workspaces_by_email_v1';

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

function propagateRecipeToMeals(
  meals: CoachPrescribedMeal[],
  updatedRecipe: CoachRecipeItem,
  previousName?: string
): CoachPrescribedMeal[] {
  const prevLower = previousName?.trim().toLowerCase();
  const nextLower = updatedRecipe.name.trim().toLowerCase();
  return meals.map((m) => {
    const titleLower = m.title.trim().toLowerCase();
    const matches =
      m.recipeId === updatedRecipe.id ||
      (Boolean(prevLower) && titleLower === prevLower) ||
      titleLower === nextLower;
    if (!matches) return m;
    return {
      ...m,
      recipeId: updatedRecipe.id,
      title: updatedRecipe.name,
      itemsSummary: updatedRecipe.ingredientsSummary,
      imageUrl: updatedRecipe.imageUrl,
      prepMinutes: updatedRecipe.prepMinutes,
      serving: updatedRecipe.serving,
      prepSteps: updatedRecipe.prepSteps,
      youtubeUrl: updatedRecipe.youtubeUrl,
      kcal: updatedRecipe.kcal,
      protein: updatedRecipe.protein,
      carbs: updatedRecipe.carbs,
      fat: updatedRecipe.fat,
      fibre: updatedRecipe.fibre,
      coachTip: updatedRecipe.coachNote || m.coachTip,
    };
  });
}

interface StoredCoachWorkspace {
  rosterClients: CoachClient[];
  clientRequests?: CoachClientRequest[];
  clientRequestsSeedVersion?: number;
  plans: CoachPlanTemplate[];
  recipes: CoachRecipeItem[];
  welcomeDismissed?: boolean;
  lastCoachEmail?: string;
  isEmptyNewCoach?: boolean;
  liveClientComments: Record<string, string>;
  liveClientCoachNote?: string;
  liveClientPlanName?: string;
  liveClientMealsPerDay?: 3 | 4 | 5;
  liveClientPrescribedMeals?: CoachPrescribedMeal[];
  liveClientPhotoRequested?: boolean;
  liveClientMessages?: CoachClient['messages'];
  liveClientReviewedDateISO?: string;
  knownConnectedClients?: Array<{ id: string; name: string; avatarUrl?: string }>;
  coachInfo?: ReturnType<typeof useCalothrix>['coachInfo'];
}

function replaceHypertrophyTerm(text?: string): string {
  return typeof text === 'string'
    ? text
        .replace(/\bHypertrophy\b/g, 'Muscle Gain')
        .replace(/\bhypertrophy\b/g, 'muscle gain')
    : '';
}

function createEmptyCoachWorkspace(email: string): StoredCoachWorkspace {
  return {
    plans: [],
    rosterClients: [],
    clientRequests: [],
    clientRequestsSeedVersion: 2,
    recipes: [],
    welcomeDismissed: false,
    lastCoachEmail: email || '',
    isEmptyNewCoach: true,
    liveClientComments: {},
  };
}


function ClientAvatar({
  client,
  sizeClass = 'w-11 h-11 text-sm',
}: {
  client: CoachClient;
  sizeClass?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [client.avatarUrl]);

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
    userId,
    activePortal,
    accountRoles,
    trainerStatus,
    switchPortal,
    userProfile,
    coachInfo,
    isNewCoachWorkspace,
    clearNewCoachWorkspaceFlag,
    updateCoachInfo,
    addTrainerRecipe,
    syncPrescribedMealsToClient,
    syncTrainerWorkoutPlan,
    showToast,
    signOut,
    deleteAccount,
    todayDate,
    todayISO,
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
  const [profileSubView, setProfileSubView] = useState<CoachProfileSubView>('hub');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ClientFilter>('all');
  const [chipCopied, setChipCopied] = useState(false);
  const chipCopiedTimerRef = useRef<number | null>(null);

  const planSyncTimersRef = useRef<Record<string, number>>({});
  useEffect(() => {
    return () => {
      if (chipCopiedTimerRef.current) {
        window.clearTimeout(chipCopiedTimerRef.current);
      }
      Object.values(planSyncTimersRef.current).forEach((timerId) => {
        window.clearTimeout(timerId);
      });
      planSyncTimersRef.current = {};
    };
  }, []);

  // Navigation sub-views
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [selectedClientInitialScreen, setSelectedClientInitialScreen] = useState<
    'overview' | 'messages' | 'progress'
  >('overview');
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);
  const [planBuilderMode, setPlanBuilderMode] = useState<
    'workout' | 'meal' | 'program' | 'recipe' | 'ai' | 'manual' | null
  >(null);
  const [editingRecipe, setEditingRecipe] = useState<CoachRecipeItem | null>(null);
  const [quickSheetOpen, setQuickSheetOpen] = useState(false);
  const [invitePageOpen, setInvitePageOpen] = useState(false);
  const [inviteStartInQr, setInviteStartInQr] = useState(false);
  const [messagesInboxOpen, setMessagesInboxOpen] = useState(false);
  const [coachReadMap, setCoachReadMap] = useState<Record<string, string>>({});
  const [inquiries, setInquiries] = useState<PublicCoachingInquiry[]>([]);
  const [activeInquiry, setActiveInquiry] = useState<PublicCoachingInquiry | null>(null);

  const hasCoachBackTarget =
    Boolean(activeInquiry) ||
    messagesInboxOpen ||
    quickSheetOpen ||
    invitePageOpen ||
    Boolean(planBuilderMode) ||
    Boolean(selectedRecipeId) ||
    Boolean(selectedPlanId) ||
    Boolean(selectedClientId) ||
    (activeTab === 'plans' && plansSubView !== 'hub') ||
    (activeTab === 'profile' && profileSubView !== 'hub') ||
    activeTab !== 'clients';

  useAndroidBackHandler(true, () => {
    if (!hasCoachBackTarget) return false;
    if (activeInquiry) {
      setActiveInquiry(null);
      return true;
    }
    if (messagesInboxOpen) {
      setMessagesInboxOpen(false);
      return true;
    }
    if (quickSheetOpen) {
      setQuickSheetOpen(false);
      return true;
    }
    if (invitePageOpen) {
      setInvitePageOpen(false);
      return true;
    }
    if (planBuilderMode) {
      setPlanBuilderMode(null);
      setEditingRecipe(null);
      return true;
    }
    if (selectedRecipeId) {
      setSelectedRecipeId(null);
      return true;
    }
    if (selectedPlanId) {
      setSelectedPlanId(null);
      return true;
    }
    if (selectedClientId) {
      setSelectedClientId(null);
      return true;
    }
    if (activeTab === 'plans' && plansSubView !== 'hub') {
      setPlansSubView('hub');
      return true;
    }
    if (activeTab === 'profile' && profileSubView !== 'hub') {
      setProfileSubView('hub');
      return true;
    }
    if (activeTab !== 'clients') {
      setActiveTab('clients');
      return true;
    }
    return false;
  });
  const [lastReviewedUndo, setLastReviewedUndo] = useState<{
    clientId: string;
    name: string;
    prevStatus: CoachClient['status'];
    prevStatusLabel: string;
  } | null>(null);
  const [lastDeclinedRequestUndo, setLastDeclinedRequestUndo] =
    useState<CoachClientRequest | null>(null);
  const [activeRequestIndex, setActiveRequestIndex] = useState(0);
  const requestScrollRef = useRef<HTMLDivElement | null>(null);

  // Persisted coach workspace (roster + plans + recipes + live client notes)
  const [workspace, setWorkspace] = useState<StoredCoachWorkspace>(() => createEmptyCoachWorkspace(userProfile.email));
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const skipNextWorkspaceSaveRef = useRef(false);
  const latestWorkspaceRef = useRef(workspace);
  latestWorkspaceRef.current = workspace;
  const canSyncCoachWorkspace = shouldAllowCoachWorkspaceSync({
    userId,
    activePortal,
    accountRoles,
    trainerStatus,
  });
  const coachRemoteUserId = canSyncCoachWorkspace ? userId : null;
  const [remoteVersion, setRemoteVersion] = useState(0);
  const { items: cloudNetwork, loaded: cloudNetworkLoaded } = useRemoteListStatus(
    coachRemoteUserId,
    getNetwork,
    remoteVersion
  );
  const cloudMessages = useRemoteList(coachRemoteUserId, () => listMessages(coachRemoteUserId!, 'coach'), remoteVersion);
  const [removedClientQueue, setRemovedClientQueue] = useState<RemovedClientNotice[]>([]);
  const dismissedRemovedUserIdsRef = useRef<Set<string>>(new Set());
  const [localNoticeVersion, setLocalNoticeVersion] = useState(0);

  useEffect(() => {
    if (!canSyncCoachWorkspace || !userId) return;
    let cancelled = false;
    let loaded = false;
    let loading = false;
    const hydrate = () => {
      if (loaded || loading) return;
      loading = true;
      void loadState<StoredCoachWorkspace>(userId, 'workspace').then((saved) => {
        if (cancelled) return;
        loaded = true;
        if (saved && typeof saved === 'object') {
          const base = createEmptyCoachWorkspace(userProfile.email);
          const merged: StoredCoachWorkspace = {
            ...base,
            ...saved,
            plans: Array.isArray(saved.plans) ? saved.plans : base.plans,
            rosterClients: Array.isArray(saved.rosterClients)
              ? saved.rosterClients
              : base.rosterClients,
            clientRequests: Array.isArray(saved.clientRequests)
              ? saved.clientRequests
              : base.clientRequests,
            recipes: Array.isArray(saved.recipes)
              ? saved.recipes.map((r) => ({
                  ...r,
                  category: normalizeCoachRecipeCategory(
                    r.category,
                    `${r.name ?? ''} ${r.coachNote ?? ''}`
                  ),
                }))
              : base.recipes,
            liveClientComments:
              saved.liveClientComments && typeof saved.liveClientComments === 'object'
                ? saved.liveClientComments
                : base.liveClientComments,
            knownConnectedClients: Array.isArray(saved.knownConnectedClients)
              ? saved.knownConnectedClients
              : undefined,
          };
          skipNextWorkspaceSaveRef.current = true;
          latestWorkspaceRef.current = merged;
          setWorkspace(merged);
        }
        setWorkspaceReady(true);
      }).catch((error) => { if (!cancelled) showToast(errorText(error)); })
        .finally(() => { loading = false; });
    };
    hydrate();
    window.addEventListener('online', hydrate);
    return () => { cancelled = true; window.removeEventListener('online', hydrate); };
  }, [userId, canSyncCoachWorkspace]);
  useEffect(() => {
    if (!canSyncCoachWorkspace || !userId || !workspaceReady) return;
    if (skipNextWorkspaceSaveRef.current) {
      skipNextWorkspaceSaveRef.current = false;
      return;
    }
    const buildWorkspacePayload = (): StoredCoachWorkspace => ({
      ...latestWorkspaceRef.current,
      coachInfo: coachInfo.inviteCode ? coachInfo : latestWorkspaceRef.current.coachInfo,
    });
    const timer = window.setTimeout(() => {
      void saveState(userId, 'workspace', buildWorkspacePayload()).catch((error) => showToast(errorText(error)));
    }, 450);
    const syncNow = () => {
      window.clearTimeout(timer);
      void saveState(userId, 'workspace', buildWorkspacePayload()).catch((error) => showToast(errorText(error)));
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') syncNow();
    };
    window.addEventListener('online', syncNow);
    window.addEventListener('pagehide', syncNow);
    document.addEventListener('visibilitychange', handleVisibility);
    const nativeAppSubPromise = Capacitor.isNativePlatform()
      ? CapacitorApp.addListener('appStateChange', ({ isActive }) => {
          if (!isActive) syncNow();
        })
      : null;
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('online', syncNow);
      window.removeEventListener('pagehide', syncNow);
      document.removeEventListener('visibilitychange', handleVisibility);
      void nativeAppSubPromise?.then((handle) => handle.remove()).catch(() => {});
    };
  }, [userId, canSyncCoachWorkspace, workspace, workspaceReady, coachInfo]);

  const flushCoachWorkspace = async () => {
    if (!canSyncCoachWorkspace || !userId || !workspaceReady) return;
    const payload: StoredCoachWorkspace = {
      ...latestWorkspaceRef.current,
      coachInfo: coachInfo.inviteCode ? coachInfo : latestWorkspaceRef.current.coachInfo,
    };
    await saveState(userId, 'workspace', payload).catch(() => {});
    await flushState(userId).catch(() => {});
  };

  const canSwitchToMemberPortal = hasDualPortalAccess({
    accountRoles,
    trainerStatus,
  });

  const cloudClients: CoachClient[] = useMemo(() => cloudNetwork.filter((link) => link.coach_id === userId).map((link) => {
    const own = workspace.rosterClients.find((client) => client.id === link.client_id);
    const tracking = link.tracking;
    const hasTrackingObject = Boolean(tracking && typeof tracking === 'object');
    const sharedNutrition = Boolean(
      hasTrackingObject &&
      ('goals' in tracking || 'mealsByDate' in tracking || 'waterDays' in tracking || 'weightEntries' in tracking)
    );
    const sharedWorkouts = Boolean(
      hasTrackingObject &&
      ('completedWorkoutsByDate' in tracking || 'workoutPlan' in tracking || 'trackedExercises' in tracking)
    );
    const hasSharedData = sharedNutrition || sharedWorkouts;
    const emptyGoals: CalothrixGoals = {
      kcal: 0,
      protein: 0,
      carbs: 0,
      fat: 0,
      fibre: 0,
      waterGoalMl: 0,
      workoutMinutes: 0,
      workoutBurnKcal: 0,
      weeklyWorkoutDays: 0,
      weightStartKg: 0,
      weightGoalKg: 0,
    };
    const client = buildLiveUserClient({
      todayDate,
      goals: sharedNutrition && tracking?.goals ? tracking.goals : emptyGoals,
      mealsByDate: sharedNutrition ? tracking?.mealsByDate ?? {} : {},
      waterDays: sharedNutrition ? tracking?.waterDays ?? [] : [],
      weightEntries: sharedNutrition ? tracking?.weightEntries ?? [] : [],
      completedWorkoutsByDate: sharedWorkouts ? tracking?.completedWorkoutsByDate ?? {} : {},
      workoutMinutesByDate: {},
      caloriesBurnedByDate: {},
      todayExercises: [],
      workoutPlan: sharedWorkouts ? tracking?.workoutPlan ?? null : null,
      trackedExercises: sharedWorkouts ? tracking?.trackedExercises ?? [] : [],
      clientDisplayName: link.client_name,
      coachNote: own?.coachNote,
      includeSeedMeals: false,
    });
    const messages = cloudMessages.filter((message) => message.client_id === link.client_id).map((message) => ({
      id: message.id,
      sender: message.sender_id === userId ? 'coach' as const : 'client' as const,
      text: message.body,
      timeLabel: formatShortDateTimeNoComma(message.created_at),
    }));
    const hasWeightLogs = Boolean(sharedNutrition && tracking?.weightEntries?.length);
    const pickTarget = (overlayVal: number | undefined, liveVal: number) =>
      typeof overlayVal === 'number' && overlayVal > 0 ? overlayVal : liveVal;
    const isMarkedReviewed = own?.status === 'ontrack' && own?.statusLabel === 'On Track';
    const nextStatus = !hasSharedData
      ? 'review'
      : isMarkedReviewed
      ? 'ontrack'
      : client.status;
    const nextStatusLabel = !hasSharedData
      ? 'Private'
      : isMarkedReviewed
      ? 'On Track'
      : client.statusLabel;

    return {
      ...client,
      id: link.client_id,
      name: link.client_name,
      avatarUrl: link.client_avatar || undefined,
      isLiveUserSync: false,
      hasSharedData,
      sharedNutrition,
      sharedWorkouts,
      dietPreference: !hasSharedData
        ? 'Data sharing off'
        : sharedNutrition && sharedWorkouts
        ? 'Live app sync'
        : sharedNutrition
        ? 'Nutrition shared'
        : 'Workouts shared',
      goalLabel: !hasSharedData ? 'No goal shared yet' : client.goalLabel,
      weekLabel: '',
      totalWeeks: 0,
      status: nextStatus,
      statusLabel: nextStatusLabel,
      lastCheckIn: !hasSharedData
        ? 'Client has not shared tracking data yet'
        : client.lastCheckIn,
      planId: own?.planId ?? client.planId,
      planName:
        own?.planName ??
        (sharedWorkouts && tracking?.workoutPlan ? client.planName : 'No plan assigned'),
      coachNote:
        own?.coachNote ??
        (hasSharedData
          ? client.coachNote
          : ''),
      mealsPerDay: own?.prescribedMeals?.length ? own.mealsPerDay : undefined,
      prescribedMeals: own?.prescribedMeals ?? [],
      weeklySchedule: own?.weeklySchedule ?? client.weeklySchedule,
      photoRequested: own?.photoRequested ?? false,
      kcalTarget: pickTarget(own?.kcalTarget, client.kcalTarget),
      proteinTarget: pickTarget(own?.proteinTarget, client.proteinTarget),
      carbsTarget: pickTarget(own?.carbsTarget, client.carbsTarget),
      fatTarget: pickTarget(own?.fatTarget, client.fatTarget),
      fibreTarget: pickTarget(own?.fibreTarget, client.fibreTarget),
      waterTargetMl: pickTarget(own?.waterTargetMl, client.waterTargetMl),
      dailyStepsGoal:
        pickTarget(own?.dailyStepsGoal, client.dailyStepsGoal ?? 0) >= 1000
          ? pickTarget(own?.dailyStepsGoal, client.dailyStepsGoal ?? 0)
          : undefined,
      dailyDistanceGoalKm:
        pickTarget(own?.dailyDistanceGoalKm, client.dailyDistanceGoalKm ?? 0) >= 0.5
          ? pickTarget(own?.dailyDistanceGoalKm, client.dailyDistanceGoalKm ?? 0)
          : undefined,
      weeklyOutdoorDays:
        pickTarget(own?.weeklyOutdoorDays, client.weeklyOutdoorDays ?? 0) >= 1
          ? Math.min(7, pickTarget(own?.weeklyOutdoorDays, client.weeklyOutdoorDays ?? 0))
          : undefined,
      days7: client.days7.map((day) => ({
        ...day,
        coachDayComment: own?.days7.find((item) => item.dateISO === day.dateISO)?.coachDayComment,
      })),
      weightHistory7d: client.weightHistory7d,
      currentWeightKg: hasWeightLogs ? client.currentWeightKg : 0,
      startWeightKg: hasWeightLogs ? client.startWeightKg : undefined,
      targetWeightKg: sharedNutrition ? client.targetWeightKg : 0,
      trackedPrs: client.trackedPrs,
      progressPhotos: [],
      messages,
    };
  }), [cloudNetwork, cloudMessages, userId, workspace.rosterClients, todayDate]);

  // Include locally accepted client requests / public recipe inquiries not yet in cloudNetwork
  const allClients: CoachClient[] = useMemo(() => {
    const existingIds = new Set(cloudClients.map((c) => c.id));
    const localAccepted = workspace.rosterClients.filter(
      (c) =>
        (c.id.startsWith('c-req-') || c.id.startsWith('c-inq-')) &&
        !existingIds.has(c.id) &&
        !existingIds.has(c.id.replace(/^c-inq-/, ''))
    );
    return [...cloudClients, ...localAccepted];
  }, [cloudClients, workspace.rosterClients]);

  const withClientOverlay = (workspace: StoredCoachWorkspace, clientId: string): CoachClient[] => {
    if (workspace.rosterClients.some((client) => client.id === clientId)) return workspace.rosterClients;
    const client = allClients.find((entry) => entry.id === clientId);
    return client ? [...workspace.rosterClients, { ...client, days7: [], weightHistory7d: [], trackedPrs: [], messages: [], progressPhotos: [], currentWeightKg: 0, startWeightKg: undefined }] : workspace.rosterClients;
  };
  const saveAssignmentSection = async (clientId: string, kind: 'nutrition' | 'workout' | 'recipes', payload: object) => {
    if (!userId || !isUuid(clientId)) return;
    const { error } = await backend()
      .from('calothrix_assignments')
      .upsert(
        {
          client_id: clientId,
          coach_id: userId,
          kind,
          payload: await packMedia(payload, userId),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'client_id,coach_id,kind' }
      );
    if (error) throw error;
  };
  const makeAssignedWorkout = (title: string, days: WorkoutPlanDay[], id = `wp-${safeRandomUUID()}`): WorkoutPlan => ({
    id, level: 'Intermediate', goal: 'Build muscle', split: /push/i.test(title) ? 'Push / Pull / Legs' : /upper/i.test(title) ? 'Upper / Lower' : /full/i.test(title) ? 'Full body' : 'AI Hybrid Split',
    equipment: 'Full gym', daysPerWeek: days.filter((day) => !day.isRest && day.exercises.length).length, sessionMinutes: inferSessionDuration(days), days, updatedAtISO: new Date().toISOString(),
  });
  const toTrainerMeals = (meals: CoachPrescribedMeal[]) => meals.map((meal) => ({ ...meal, name: meal.title, tag: meal.slot, serving: meal.serving ?? '1 serving', ingredientsSummary: meal.itemsSummary, coachNote: meal.coachTip ?? '' }));

  const inviteCode = coachInfo.inviteCode || '';
  const coachAvatarUrl = coachInfo.avatarUrl || userProfile.avatarUrl;
  const coachDisplayName =
    (coachInfo.displayName || '').trim() || (userProfile.name || '').trim() || 'Coach';
  const greeting = getCoachGreeting();

  const coachInitials = useMemo(() => {
    const baseName = coachDisplayName || 'Coach';
    const parts = baseName.split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return (parts[0]?.slice(0, 2) || 'CO').toUpperCase();
  }, [coachDisplayName]);

  const rosterMetrics = useMemo(() => {
    const review = allClients.filter((c) => c.status === 'review').length;
    const rest = allClients.filter((c) => c.status === 'rest').length;
    const onTrack = allClients.filter((c) => c.status !== 'review').length;
    const avgAdherence = Math.round(
      allClients.reduce((sum, c) => {
        const logged = c.days7.filter((d) =>
          d.meals.some((m) => m.kcal > 0)
        ).length;
        return sum + Math.round((logged / Math.max(1, c.days7.length)) * 100);
      }, 0) / Math.max(1, allClients.length)
    );
    return { all: allClients.length, review, rest, onTrack, avgAdherence };
  }, [allClients]);

  const effectiveCoachId = userId || 'coach-local';

  const buildCurrentPublicCoachProfile = (): PublicCoachProfile => ({
    coachId: effectiveCoachId,
    name: coachDisplayName,
    initials: coachInitials,
    avatarUrl: coachAvatarUrl,
    headline: (coachInfo.title || '').trim() || 'Strength & nutrition coach',
    location: (coachInfo.location || '').trim(),
    onlineCoaching: true,
    languages: '',
    specialties: Array.isArray(coachInfo.specialties) ? coachInfo.specialties.slice(0, 6) : [],
    yearsCoaching: parseYearsFromExperience(coachInfo.experience),
    activeClientsCount: allClients.length > 0 ? allClients.length : null,
    bio: (coachInfo.bio || '').trim(),
    certifications: (coachInfo.certifications ?? []).map((cert) => ({
      id: cert.id,
      name: cert.title,
      issuer: cert.issuer,
      year: cert.validity,
      verified: cert.status === 'Verified',
    })),
    rating: null,
    reviewCount: 0,
    reviews: [],
    updatedAtISO: new Date().toISOString(),
  });

  const hasPublicRecipe = (workspace.recipes ?? []).some((r) => r.publishedToPublic);

  useEffect(() => {
    if (!hasPublicRecipe) return;
    void upsertPublicCoachProfile(buildCurrentPublicCoachProfile());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    hasPublicRecipe,
    effectiveCoachId,
    coachDisplayName,
    coachInitials,
    coachAvatarUrl,
    coachInfo.title,
    coachInfo.location,
    coachInfo.experience,
    coachInfo.bio,
    coachInfo.specialties,
    coachInfo.certifications,
    allClients.length,
  ]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setCoachReadMap(getCoachInboxReadMap(effectiveCoachId));
      const list = await listCoachingInquiries(effectiveCoachId, 'coach');
      if (!active) return;
      setInquiries(list);
      setActiveInquiry((prev) =>
        prev ? list.find((inq) => inq.id === prev.id) ?? prev : null
      );
    };
    void load();
    const intervalId = window.setInterval(() => {
      void load();
    }, 8000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    const onOnline = () => void load();
    const onCatalogChange = () => {
      void load();
      setLocalNoticeVersion((v) => v + 1);
    };
    window.addEventListener(PUBLIC_CATALOG_EVENT, onCatalogChange);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener(PUBLIC_CATALOG_EVENT, onCatalogChange);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, [effectiveCoachId]);

  useEffect(() => {
    const activeLinks = cloudNetwork.filter((link) => link.coach_id === userId);
    const activeIds = new Set(activeLinks.map((link) => link.client_id));
    for (const activeId of activeIds) {
      dismissedRemovedUserIdsRef.current.delete(activeId);
    }

    const candidates: RemovedClientNotice[] = [];

    if (canSyncCoachWorkspace && userId && workspaceReady && cloudNetworkLoaded) {
      const currentKnown = activeLinks.map((link) => ({
        id: link.client_id,
        name: link.client_name,
        avatarUrl: link.client_avatar || undefined,
      }));
      const prevKnown = workspace.knownConnectedClients;
      const nowISO = new Date().toISOString();

      if (Array.isArray(prevKnown)) {
        const missingClients = prevKnown.filter((prev) => !activeIds.has(prev.id));
        for (const missing of missingClients) {
          const matchedInq = inquiries.find((inq) => inq.userId === missing.id);
          candidates.push({
            coachId: effectiveCoachId,
            userId: missing.id,
            userName: missing.name,
            userInitials: getInitialsFromName(missing.name),
            avatarUrl: missing.avatarUrl,
            inquiryId: matchedInq?.id,
            removedAtISO: nowISO,
          });
        }
        const sameSnapshot =
          prevKnown.length === currentKnown.length &&
          prevKnown.every(
            (item, idx) =>
              item.id === currentKnown[idx]?.id &&
              item.name === currentKnown[idx]?.name &&
              item.avatarUrl === currentKnown[idx]?.avatarUrl
          );
        if (!sameSnapshot || missingClients.length > 0) {
          const missingIds = new Set(missingClients.map((m) => m.id));
          setWorkspace((prev) => ({
            ...prev,
            knownConnectedClients: currentKnown,
            rosterClients:
              missingIds.size > 0
                ? prev.rosterClients.filter(
                    (c) => !missingIds.has(c.id) && !missingIds.has(c.id.replace(/^c-inq-/, ''))
                  )
                : prev.rosterClients,
          }));
        }
      } else {
        setWorkspace((prev) => ({
          ...prev,
          knownConnectedClients: currentKnown,
        }));
      }
    }

    for (const inq of inquiries) {
      if (
        inq.clientRemovedAt &&
        inq.status !== 'connected' &&
        inq.status !== 'pending_coach' &&
        !isPendingUserApprovalStatus(inq.status) &&
        !activeIds.has(inq.userId)
      ) {
        candidates.push({
          coachId: effectiveCoachId,
          userId: inq.userId,
          userName: inq.userName || 'Client',
          userInitials: inq.userInitials || getInitialsFromName(inq.userName || 'Client'),
          inquiryId: inq.id,
          removedAtISO: inq.clientRemovedAt,
        });
      }
    }

    if (!canSyncCoachWorkspace || cloudNetworkLoaded) {
      for (const localNotice of listCoachDisconnectNotices(effectiveCoachId)) {
        if (!activeIds.has(localNotice.userId)) {
          candidates.push(localNotice);
        }
      }
    }

    if (candidates.length > 0) {
      setRemovedClientQueue((prev) => {
        const seenIds = new Set(prev.map((item) => item.userId));
        const additions: RemovedClientNotice[] = [];
        for (const candidate of candidates) {
          if (
            seenIds.has(candidate.userId) ||
            dismissedRemovedUserIdsRef.current.has(candidate.userId)
          ) {
            continue;
          }
          seenIds.add(candidate.userId);
          additions.push(candidate);
        }
        return additions.length > 0 ? [...prev, ...additions] : prev;
      });
    }
  }, [
    canSyncCoachWorkspace,
    userId,
    effectiveCoachId,
    workspaceReady,
    cloudNetworkLoaded,
    cloudNetwork,
    workspace.knownConnectedClients,
    inquiries,
    localNoticeVersion,
  ]);

  const activeRemovedNotice = removedClientQueue[0] ?? null;

  const handleDismissRemovedNotice = () => {
    const current = removedClientQueue[0];
    if (!current) return;
    dismissedRemovedUserIdsRef.current.add(current.userId);
    setRemovedClientQueue((prev) => prev.slice(1));
    setInquiries((prev) =>
      prev.map((inq) =>
        inq.userId === current.userId && inq.clientRemovedAt
          ? { ...inq, clientRemovedAt: undefined }
          : inq
      )
    );
    void acknowledgeCoachDisconnectNotice({
      coachId: current.coachId,
      userId: current.userId,
      inquiryId: current.inquiryId,
    });
  };

  const handleReplyToInquiry = async (body: string) => {
    if (!activeInquiry) return;
    try {
      const updated = await sendCoachingInquiryMessage({
        coachId: effectiveCoachId,
        coachName: coachDisplayName,
        userId: activeInquiry.userId,
        userName: activeInquiry.userName,
        userInitials: activeInquiry.userInitials,
        senderRole: 'coach',
        senderName: coachDisplayName,
        body,
        recipeId: activeInquiry.recipeId,
        recipeName: activeInquiry.recipeName,
        goalSummary: activeInquiry.goalSummary,
      });
      setActiveInquiry(updated);
      setInquiries((prev) => {
        const filtered = prev.filter((inq) => inq.id !== updated.id);
        return [updated, ...filtered];
      });
      showToast(`Replied to ${activeInquiry.userName}`);
    } catch (error) {
      showToast(errorText(error));
      throw error;
    }
  };

  const buildClientFromInquiry = (inquiry: PublicCoachingInquiry): CoachClient => {
    const clientId = `c-inq-${inquiry.userId}`;
    const dates: Date[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(todayDate);
      d.setDate(todayDate.getDate() - i);
      dates.push(d);
    }
    const isoList = dates.map((d) => {
      const y = d.getFullYear();
      const m = `${d.getMonth() + 1}`.padStart(2, '0');
      const day = `${d.getDate()}`.padStart(2, '0');
      return `${y}-${m}-${day}`;
    });
    const lastMessage = inquiry.messages[inquiry.messages.length - 1];
    return {
      id: clientId,
      name: inquiry.userName,
      initials: inquiry.userInitials || getInitialsFromName(inquiry.userName),
      avatarTone: 'lime',
      goalLabel: inquiry.recipeName ? `Via ${inquiry.recipeName}` : 'Online coaching',
      dietPreference: 'Accepted from recipe',
      status: 'ontrack',
      statusLabel: 'On Track',
      weekLabel: 'Week 1',
      totalWeeks: 12,
      streakDays: 0,
      startWeightKg: 0,
      kcalTarget: 0,
      proteinTarget: 0,
      carbsTarget: 0,
      fatTarget: 0,
      fibreTarget: 0,
      waterTargetMl: 0,
      mealsPerDay: 4,
      currentWeightKg: 0,
      targetWeightKg: 0,
      weightHistory7d: [],
      planName: 'Onboarding · Pending Plan',
      lastCheckIn: lastMessage?.body || `Accepted inquiry from ${inquiry.userName}`,
      coachNote: inquiry.recipeName
        ? `Connected after discovering "${inquiry.recipeName}". Assign a starter plan whenever ready.`
        : 'Accepted coaching request. Assign a starter plan whenever ready.',
      prescribedMeals: [],
      days7: isoList.map((dateISO, idx) => ({
        dateISO,
        weekdayShort: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][dates[idx].getDay()],
        shortDate: dates[idx].toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        meals: [],
        waterMl: 0,
        workout: null,
      })),
      weeklySchedule: [],
      trackedPrs: [],
      hasSharedData: false,
      messages: inquiry.messages.map((m) => ({
        id: m.id,
        sender: m.senderRole === 'coach' ? 'coach' : 'client',
        text: m.body,
        timeLabel: formatShortDateTimeNoComma(m.createdAtISO),
      })),
    };
  };

  const handleAcceptInquiry = async (inquiry: PublicCoachingInquiry) => {
    try {
      const { inquiry: updated, linkedInCloud, outcome } = await acceptCoachingInquiry(inquiry);
      setInquiries((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      if (activeInquiry?.id === updated.id) {
        setActiveInquiry(updated);
      }
      if (outcome === 'connected') {
        if (linkedInCloud) {
          setRemoteVersion((v) => v + 1);
        }
        setActiveInquiry(null);
        setActiveTab('clients');
        setSelectedClientInitialScreen('messages');
        setSelectedClientId(linkedInCloud ? updated.userId : `c-inq-${updated.userId}`);
        showToast(`${updated.userName} is already connected on your roster`);
        return;
      }
      showToast(`Accepted ${updated.userName} — waiting for their approval`);
    } catch (error) {
      showToast(errorText(error));
    }
  };

  const handleDeclineInquiry = async (inquiry: PublicCoachingInquiry) => {
    const updated = await updateCoachingInquiryStatus(inquiry.id, 'closed');
    setInquiries((prev) =>
      prev.map((item) =>
        item.id === inquiry.id ? updated ?? { ...item, status: 'closed' } : item
      )
    );
    if (activeInquiry?.id === inquiry.id) {
      setActiveInquiry(null);
    }
    showToast(`Declined request from ${inquiry.userName}`);
  };

  const handleOpenConnectedInquiryClient = (inquiry: PublicCoachingInquiry) => {
    setActiveInquiry(null);
    const cloudMatch = allClients.find((c) => c.id === inquiry.userId);
    const localMatch = allClients.find((c) => c.id === `c-inq-${inquiry.userId}`);
    const targetId = cloudMatch?.id ?? localMatch?.id;
    if (targetId) {
      setActiveTab('clients');
      setSelectedClientInitialScreen('messages');
      setSelectedClientId(targetId);
    }
  };

  const handleOpenInquiryChat = (inq: PublicCoachingInquiry) => {
    const lastMsgISO = inq.messages[inq.messages.length - 1]?.createdAtISO;
    const markAt =
      lastMsgISO && lastMsgISO > inq.updatedAtISO ? lastMsgISO : inq.updatedAtISO;
    markCoachInboxThreadRead(effectiveCoachId, inq.userId, markAt);
    setCoachReadMap(getCoachInboxReadMap(effectiveCoachId));
    setActiveInquiry(inq);
  };

  const handleOpenClientMessages = (clientId: string, latestISO?: string) => {
    markCoachInboxThreadRead(
      effectiveCoachId,
      clientId,
      latestISO || new Date().toISOString()
    );
    setCoachReadMap(getCoachInboxReadMap(effectiveCoachId));
    setMessagesInboxOpen(false);
    handleOpenClient(clientId, 'messages');
  };

  const pendingRequests = workspace.clientRequests ?? [];
  const inviteCodeRequests = inquiries.filter(
    (inq) =>
      inq.source === 'invite_code' &&
      (inq.status === 'pending_coach' || isPendingUserApprovalStatus(inq.status))
  );
  const connectedClientIdSet = useMemo(
    () => new Set(allClients.flatMap((c) => [c.id, c.id.replace(/^c-inq-/, '')])),
    [allClients]
  );
  const memberMessageInquiries = inquiries.filter(
    (inq) =>
      inq.status !== 'closed' &&
      !connectedClientIdSet.has(inq.userId) &&
      (inq.source !== 'invite_code' || inq.messages.length > 0)
  );
  const unreadInquiryMessages = memberMessageInquiries.filter((inq) =>
    isCoachInquiryUnread(inq, coachReadMap)
  );
  const unreadClientMessageAlerts = useMemo(() => {
    return allClients
      .map((client) => {
        const incomingRows = cloudMessages.filter(
          (m) => m.client_id === client.id && m.sender_id !== effectiveCoachId
        );
        const latestIncoming = incomingRows[incomingRows.length - 1] ?? null;
        if (
          !latestIncoming ||
          !isCoachClientChatUnread(client.id, latestIncoming.created_at, coachReadMap)
        ) {
          return null;
        }
        return {
          client,
          body: latestIncoming.body,
          createdAtISO: latestIncoming.created_at,
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null);
  }, [allClients, cloudMessages, effectiveCoachId, coachReadMap]);

  const coachUnreadMessagesCount =
    unreadInquiryMessages.length + unreadClientMessageAlerts.length;
  const pendingCodeAcceptCount = inviteCodeRequests.filter(
    (inq) => inq.status === 'pending_coach'
  ).length;
  const totalRequestsCount = pendingRequests.length + inviteCodeRequests.length;
  const checkinsBadgeCount =
    rosterMetrics.review +
    pendingRequests.length +
    pendingCodeAcceptCount +
    coachUnreadMessagesCount;
  const safeActiveRequestIndex = Math.min(
    activeRequestIndex,
    Math.max(0, pendingRequests.length - 1)
  );

  const handleRequestsScroll = () => {
    const el = requestScrollRef.current;
    if (!el || el.children.length === 0) return;
    const baseOffset = (el.children[0] as HTMLElement).offsetLeft;
    let closestIndex = 0;
    let smallestDiff = Number.POSITIVE_INFINITY;
    for (let i = 0; i < el.children.length; i += 1) {
      const child = el.children[i] as HTMLElement;
      const diff = Math.abs(child.offsetLeft - baseOffset - el.scrollLeft);
      if (diff < smallestDiff) {
        smallestDiff = diff;
        closestIndex = i;
      }
    }
    setActiveRequestIndex(closestIndex);
  };

  const handleScrollToRequest = (index: number) => {
    const el = requestScrollRef.current;
    if (!el) return;
    const target = el.children[index] as HTMLElement | undefined;
    const first = el.children[0] as HTMLElement | undefined;
    if (!target || !first) return;
    el.scrollTo({
      left: target.offsetLeft - first.offsetLeft,
      behavior: 'smooth',
    });
    setActiveRequestIndex(index);
  };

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

  const selectedRecipe = useMemo(
    () => workspace.recipes.find((r) => r.id === selectedRecipeId) ?? null,
    [workspace.recipes, selectedRecipeId]
  );

  const handleOpenClient = (
    clientId: string,
    screen: 'overview' | 'messages' | 'progress' = 'overview'
  ) => {
    setSelectedClientInitialScreen(screen);
    setSelectedClientId(clientId);
  };

  const handleCopyCode = async () => {
    const copied = await copyTextToClipboard(inviteCode);
    if (copied) {
      setChipCopied(true);
      showToast(`Copied invite code ${inviteCode}`);
      if (chipCopiedTimerRef.current) window.clearTimeout(chipCopiedTimerRef.current);
      chipCopiedTimerRef.current = window.setTimeout(() => setChipCopied(false), 1500);
    } else {
      showToast('Could not copy invite code');
    }
  };

  const handleOpenInvitePage = () => {
    setQuickSheetOpen(false);
    setPlanBuilderMode(null);
    setSelectedClientId(null);
    setSelectedPlanId(null);
    setInviteStartInQr(false);
    setInvitePageOpen(true);
  };

  const handleOpenInviteQrPage = () => {
    setQuickSheetOpen(false);
    setPlanBuilderMode(null);
    setSelectedClientId(null);
    setSelectedPlanId(null);
    setInviteStartInQr(true);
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
      setWorkspace((prev) => ({
        ...prev,
        liveClientReviewedDateISO: todayISO,
      }));
      showToast(`${target.name} marked reviewed`);
      return;
    }
    setWorkspace((prev) => ({
      ...prev,
      rosterClients: withClientOverlay(prev, clientId).map((c) =>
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
        rosterClients: withClientOverlay(prev, clientId).map((c) =>
          c.id === clientId
            ? { ...c, status: prevStatus, statusLabel: prevStatusLabel }
            : c
        ),
      }));
    }
    setLastReviewedUndo(null);
    showToast(`Restored ${name} to Check-in Queue`);
  };

  const handleAcceptClientRequest = (requestId: string) => {
    const request = pendingRequests.find((r) => r.id === requestId);
    if (!request) return;
    const newClient = createClientFromRequest(request, todayDate);
    setWorkspace((prev) => ({
      ...prev,
      clientRequests: (prev.clientRequests ?? []).filter((r) => r.id !== requestId),
      rosterClients: prev.rosterClients.some((c) => c.id === newClient.id)
        ? prev.rosterClients
        : [newClient, ...prev.rosterClients],
    }));
    if (lastDeclinedRequestUndo?.id === requestId) {
      setLastDeclinedRequestUndo(null);
    }
    showToast(`${request.name} added to your clients`);
  };

  const handleDeclineClientRequest = (requestId: string) => {
    const request = pendingRequests.find((r) => r.id === requestId);
    if (!request) return;
    setLastDeclinedRequestUndo(request);
    setWorkspace((prev) => ({
      ...prev,
      clientRequests: (prev.clientRequests ?? []).filter((r) => r.id !== requestId),
    }));
    showToast(`Declined request from ${request.name}`);
  };

  const handleUndoDeclinedRequest = () => {
    if (!lastDeclinedRequestUndo) return;
    const restore = lastDeclinedRequestUndo;
    setWorkspace((prev) => {
      const existing = prev.clientRequests ?? [];
      if (existing.some((r) => r.id === restore.id)) return prev;
      return {
        ...prev,
        clientRequests: [restore, ...existing],
      };
    });
    setLastDeclinedRequestUndo(null);
    showToast(`Restored request from ${restore.name}`);
  };

  const handleRequestPhoto = async (clientId: string) => {
    if (!userId) return;
    try { await sendMessage(clientId, userId, 'Please share a new progress photo when you’re ready.'); setRemoteVersion((v) => v + 1); }
    catch (error) { showToast(errorText(error)); return; }
    if (clientId === 'c-live-user') {
      setWorkspace((prev) => ({ ...prev, liveClientPhotoRequested: true }));
      showToast('Progress photo request sent');
      return;
    }
    setWorkspace((prev) => ({
      ...prev,
      rosterClients: withClientOverlay(prev, clientId).map((c) =>
        c.id === clientId ? { ...c, photoRequested: true } : c
      ),
    }));
    showToast('Progress photo request sent');
  };

  const handleSaveNutritionPlan = async (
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
      dailyStepsGoal?: number;
      dailyDistanceGoalKm?: number;
      weeklyOutdoorDays?: number;
      coachNote: string;
      prescribedMeals: CoachPrescribedMeal[];
    }
  ) => {
    const existingForGoals = allClients.find((c) => c.id === clientId);
    const nextStepsGoal =
      typeof updates.dailyStepsGoal === 'number' && updates.dailyStepsGoal >= 1000
        ? Math.round(Math.min(50000, updates.dailyStepsGoal))
        : existingForGoals?.dailyStepsGoal && existingForGoals.dailyStepsGoal >= 1000
        ? existingForGoals.dailyStepsGoal
        : undefined;
    const nextDistanceGoalKm =
      typeof updates.dailyDistanceGoalKm === 'number' && updates.dailyDistanceGoalKm >= 0.5
        ? Number(Math.min(100, updates.dailyDistanceGoalKm).toFixed(1))
        : existingForGoals?.dailyDistanceGoalKm && existingForGoals.dailyDistanceGoalKm >= 0.5
        ? existingForGoals.dailyDistanceGoalKm
        : undefined;
    const nextWeeklyOutdoorDays =
      typeof updates.weeklyOutdoorDays === 'number' && updates.weeklyOutdoorDays >= 1
        ? Math.round(Math.min(7, updates.weeklyOutdoorDays))
        : existingForGoals?.weeklyOutdoorDays && existingForGoals.weeklyOutdoorDays >= 1
        ? existingForGoals.weeklyOutdoorDays
        : undefined;
    const syncedGoalsPayload: Record<string, number> = {
      kcal: updates.kcalTarget,
      protein: updates.proteinTarget,
      carbs: updates.carbsTarget,
      fat: updates.fatTarget,
      fibre: updates.fibreTarget,
      waterGoalMl: updates.waterTargetMl,
      ...(nextStepsGoal !== undefined ? { dailyStepsGoal: nextStepsGoal } : {}),
      ...(nextDistanceGoalKm !== undefined ? { dailyDistanceGoalKm: nextDistanceGoalKm } : {}),
      ...(nextWeeklyOutdoorDays !== undefined ? { weeklyOutdoorDays: nextWeeklyOutdoorDays } : {}),
    };
    try {
      await saveAssignmentSection(clientId, 'nutrition', {
        goals: syncedGoalsPayload,
        recipes: toTrainerMeals(updates.prescribedMeals),
        note: updates.coachNote,
      });
      if (userId && isUuid(clientId)) {
        void sendMessage(
          clientId,
          userId,
          encodeActivityMessage({
            kind: 'nutrition',
            action: 'updated',
            title: updates.planName.includes('·')
              ? updates.planName.split('·')[0].trim() || 'Nutrition Plan'
              : updates.planName.trim() || 'Nutrition Plan',
            meta: `${updates.kcalTarget} kcal · ${updates.proteinTarget}g P · ${updates.carbsTarget}g C · ${updates.fatTarget}g F`,
            body:
              updates.coachNote.trim() ||
              `${updates.prescribedMeals.length} meal${updates.prescribedMeals.length === 1 ? '' : 's'} · ${updates.mealsPerDay} meals/day`,
            targetTab: 'recipes',
          })
        )
          .then(() => setRemoteVersion((v) => v + 1))
          .catch(() => {});
      }
    } catch (error) { showToast(errorText(error)); return; }
    const targetClient = allClients.find((c) => c.id === clientId);
    const existingSplitSuffix =
      targetClient?.planName &&
      targetClient.planName !== 'No plan assigned' &&
      targetClient.planName.includes('·')
        ? targetClient.planName.split('·').slice(1).join('·').trim()
        : '';
    const cleanNutriName = updates.planName.includes('·')
      ? updates.planName.split('·')[0].trim()
      : updates.planName.trim();
    const nextCompositeName = existingSplitSuffix
      ? `${cleanNutriName || 'Nutrition Plan'} · ${existingSplitSuffix}`
      : cleanNutriName || 'Nutrition Plan';

    if (clientId === 'c-live-user') {
      updateGoals({
        kcal: updates.kcalTarget,
        protein: updates.proteinTarget,
        carbs: updates.carbsTarget,
        fat: updates.fatTarget,
        fibre: updates.fibreTarget,
        waterGoalMl: updates.waterTargetMl,
        ...(nextStepsGoal !== undefined ? { dailyStepsGoal: nextStepsGoal } : {}),
        ...(nextDistanceGoalKm !== undefined ? { dailyDistanceGoalKm: nextDistanceGoalKm } : {}),
        ...(nextWeeklyOutdoorDays !== undefined ? { weeklyOutdoorDays: nextWeeklyOutdoorDays } : {}),
      });
      setWorkspace((prev) => ({
        ...prev,
        liveClientCoachNote: updates.coachNote,
        liveClientPlanName: nextCompositeName,
        liveClientMealsPerDay: updates.mealsPerDay,
        liveClientPrescribedMeals: updates.prescribedMeals,
      }));
      syncPrescribedMealsToClient(updates.prescribedMeals);
      showToast('Saved & synced nutrition plan to client app');
      return;
    }

    setWorkspace((prev) => ({
      ...prev,
      rosterClients: withClientOverlay(prev, clientId).map((c) =>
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
              dailyStepsGoal: nextStepsGoal,
              dailyDistanceGoalKm: nextDistanceGoalKm,
              weeklyOutdoorDays: nextWeeklyOutdoorDays,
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

  const handleSaveOutdoorGoals = async (
    clientId: string,
    updates: {
      dailyStepsGoal: number;
      dailyDistanceGoalKm: number;
      weeklyOutdoorDays: number;
      coachNote: string;
    }
  ) => {
    const targetClient = allClients.find((c) => c.id === clientId);
    const nextSteps = Math.round(Math.min(50000, Math.max(1000, updates.dailyStepsGoal)));
    const nextDistanceKm = Number(Math.min(100, Math.max(0.5, updates.dailyDistanceGoalKm)).toFixed(1));
    const nextWeeklyDays = Math.round(Math.min(7, Math.max(1, updates.weeklyOutdoorDays)));
    const outdoorGoalsPayload: Record<string, number> = {
      ...(targetClient?.kcalTarget && targetClient.kcalTarget > 0 ? { kcal: targetClient.kcalTarget } : {}),
      ...(targetClient?.proteinTarget && targetClient.proteinTarget > 0 ? { protein: targetClient.proteinTarget } : {}),
      ...(targetClient?.carbsTarget && targetClient.carbsTarget > 0 ? { carbs: targetClient.carbsTarget } : {}),
      ...(targetClient?.fatTarget && targetClient.fatTarget > 0 ? { fat: targetClient.fatTarget } : {}),
      ...(targetClient?.fibreTarget && targetClient.fibreTarget > 0 ? { fibre: targetClient.fibreTarget } : {}),
      ...(targetClient?.waterTargetMl && targetClient.waterTargetMl > 0 ? { waterGoalMl: targetClient.waterTargetMl } : {}),
      dailyStepsGoal: nextSteps,
      dailyDistanceGoalKm: nextDistanceKm,
      weeklyOutdoorDays: nextWeeklyDays,
    };
    try {
      await saveAssignmentSection(clientId, 'nutrition', {
        goals: outdoorGoalsPayload,
        recipes: toTrainerMeals(targetClient?.prescribedMeals ?? []),
        note: updates.coachNote || targetClient?.coachNote || '',
      });
      if (userId && isUuid(clientId)) {
        void sendMessage(
          clientId,
          userId,
          encodeActivityMessage({
            kind: 'outdoor',
            action: 'updated',
            title: `${nextSteps.toLocaleString()} steps / day`,
            meta: `${nextDistanceKm.toFixed(1)} km / day · ${nextWeeklyDays} ${
              nextWeeklyDays === 1 ? 'day' : 'days'
            } / week`,
            body: updates.coachNote.trim() || 'Daily outdoor activity targets updated.',
          })
        )
          .then(() => setRemoteVersion((v) => v + 1))
          .catch(() => {});
      }
    } catch (error) {
      showToast(errorText(error));
      return;
    }

    if (clientId === 'c-live-user') {
      updateGoals({
        dailyStepsGoal: nextSteps,
        dailyDistanceGoalKm: nextDistanceKm,
        weeklyOutdoorDays: nextWeeklyDays,
      });
      setWorkspace((prev) => ({
        ...prev,
        liveClientCoachNote: updates.coachNote || prev.liveClientCoachNote,
      }));
      showToast('Saved & synced outdoor goals to client app');
      return;
    }

    setWorkspace((prev) => ({
      ...prev,
      rosterClients: withClientOverlay(prev, clientId).map((c) =>
        c.id === clientId
          ? {
              ...c,
              dailyStepsGoal: nextSteps,
              dailyDistanceGoalKm: nextDistanceKm,
              weeklyOutdoorDays: nextWeeklyDays,
              coachNote: updates.coachNote || c.coachNote,
            }
          : c
      ),
    }));
    showToast('Saved & synced outdoor goals to client app');
  };

  const handleSaveWorkoutPlan = async (
    clientId: string,
    updates: {
      planName: string;
      weeklySchedule: WorkoutPlanDay[];
      coachNote: string;
    }
  ) => {
    try {
      await saveAssignmentSection(clientId, 'workout', { workout: makeAssignedWorkout(updates.planName, updates.weeklySchedule), note: updates.coachNote });
      if (userId && isUuid(clientId)) {
        const activeDays = updates.weeklySchedule.filter((d) => !d.isRest && d.exercises.length > 0);
        const cleanTitle = updates.planName.includes('·')
          ? updates.planName.split('·').slice(1).join('·').trim() || updates.planName.trim()
          : updates.planName.trim() || 'Workout Plan';
        void sendMessage(
          clientId,
          userId,
          encodeActivityMessage({
            kind: 'workout',
            action: 'updated',
            title: cleanTitle,
            meta: `${activeDays.length} training day${activeDays.length === 1 ? '' : 's'} / week`,
            body: updates.coachNote.trim() || 'Updated exercises, sets, and reps.',
            targetTab: 'workouts',
            targetDayIndex: activeDays[0]?.dayIndex,
          })
        )
          .then(() => setRemoteVersion((v) => v + 1))
          .catch(() => {});
      }
    } catch (error) { showToast(errorText(error)); return; }
    const targetClient = allClients.find((c) => c.id === clientId);
    const existingNutriPrefix =
      targetClient?.planName &&
      targetClient.planName !== 'No plan assigned' &&
      targetClient.planName.includes('·')
        ? targetClient.planName.split('·')[0].trim()
        : targetClient?.planName && targetClient.planName !== 'No plan assigned'
        ? targetClient.planName
        : '';
    const cleanSplitName = updates.planName.includes('·')
      ? updates.planName.split('·').slice(1).join('·').trim()
      : updates.planName.trim();
    const nextCompositeName = existingNutriPrefix
      ? `${existingNutriPrefix} · ${cleanSplitName || 'Workout Split'}`
      : cleanSplitName || 'Workout Split';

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

      const inferredDuration = inferSessionDuration(updates.weeklySchedule);
      const basePlan = workoutPlan ?? {
        id: `wp-coach-${Date.now()}`,
        level: 'Intermediate',
        goal: 'Build muscle',
        split: inferredSplit,
        equipment: 'Full gym',
        daysPerWeek: updates.weeklySchedule.filter((d) => !d.isRest && d.exercises.length > 0).length || updates.weeklySchedule.filter((d) => !d.isRest).length,
        sessionMinutes: inferredDuration,
        days: updates.weeklySchedule,
        updatedAtISO: new Date().toISOString(),
      };
      const nextPlan: WorkoutPlan = {
        ...basePlan,
        split: inferredSplit,
        daysPerWeek:
          updates.weeklySchedule.filter((d) => !d.isRest && d.exercises.length > 0).length ||
          updates.weeklySchedule.filter((d) => !d.isRest).length,
        sessionMinutes: inferredDuration,
        days: updates.weeklySchedule,
        updatedAtISO: new Date().toISOString(),
      };
      saveWorkoutPlan(nextPlan);
      syncTrainerWorkoutPlan(nextPlan, updates.coachNote);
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
      rosterClients: withClientOverlay(prev, clientId).map((c) =>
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
      rosterClients: withClientOverlay(prev, clientId).map((c) => {
        if (c.id !== clientId) return c;
        const existingDay = c.days7.find((d) => d.dateISO === dateISO);
        const updatedDay = {
          ...(existingDay ?? { dateISO, weekdayShort: '', shortDate: '', meals: [], waterMl: 0 }),
          coachDayComment: comment,
        };
        return {
          ...c,
          days7: [...c.days7.filter((d) => d.dateISO !== dateISO), updatedDay],
        };
      }),
    }));
    showToast('Saved dietitian feedback for day');
  };

  const handleUpdateWeeklySchedule = async (clientId: string, schedule: WorkoutPlanDay[]) => {
    try {
      const client = allClients.find((entry) => entry.id === clientId);
      await saveAssignmentSection(clientId, 'workout', { workout: makeAssignedWorkout(client?.planName ?? '', schedule), note: client?.coachNote ?? '' });
      if (userId && isUuid(clientId)) {
        const activeDays = schedule.filter((d) => !d.isRest && d.exercises.length > 0);
        const summary = activeDays.map((d) => `${d.dayShort}: ${d.focus}`).join(' · ');
        void sendMessage(
          clientId,
          userId,
          encodeActivityMessage({
            kind: 'schedule',
            action: 'updated',
            title: 'Weekly Schedule Updated',
            meta: `${activeDays.length} training day${activeDays.length === 1 ? '' : 's'} / week`,
            body: summary || 'Schedule updated in your workout plan.',
            targetTab: 'workouts',
            targetDayIndex: activeDays[0]?.dayIndex,
          })
        )
          .then(() => setRemoteVersion((v) => v + 1))
          .catch(() => {});
      }
    } catch (error) { showToast(errorText(error)); return; }
    if (clientId === 'c-live-user') {
      const inferredDuration = inferSessionDuration(schedule);
      const basePlan = workoutPlan ?? {
        id: `wp-coach-${Date.now()}`,
        level: 'Intermediate',
        goal: 'Build muscle',
        split: 'AI Hybrid Split',
        equipment: 'Full gym',
        daysPerWeek: schedule.filter((d) => !d.isRest && d.exercises.length > 0).length || schedule.filter((d) => !d.isRest).length,
        sessionMinutes: inferredDuration,
        days: schedule,
        updatedAtISO: new Date().toISOString(),
      };
      const nextPlan: WorkoutPlan = {
        ...basePlan,
        daysPerWeek:
          schedule.filter((d) => !d.isRest && d.exercises.length > 0).length ||
          schedule.filter((d) => !d.isRest).length,
        sessionMinutes: inferredDuration,
        days: schedule,
        updatedAtISO: new Date().toISOString(),
      };
      saveWorkoutPlan(nextPlan);
      syncTrainerWorkoutPlan(nextPlan);
      showToast('Synced workout schedule to client app');
      return;
    }

    setWorkspace((prev) => ({
      ...prev,
      rosterClients: withClientOverlay(prev, clientId).map((c) =>
        c.id === clientId ? { ...c, weeklySchedule: schedule } : c
      ),
    }));
    showToast('Saved & synced workout schedule');
  };

  const emitCoachActivity = (clientId: string, event: ActivityEventPayload) => {
    if (!userId || !isUuid(clientId)) return;
    void sendMessage(clientId, userId, encodeActivityMessage(event))
      .then(() => setRemoteVersion((v) => v + 1))
      .catch(() => {});
  };

  const handleSendClientMessage = async (clientId: string, text: string) => {
    if (clientId.startsWith('c-inq-') || clientId.startsWith('c-req-') || !isUuid(clientId)) {
      const timeLabel = formatShortDateTimeNoComma(new Date());
      const newMsg = {
        id: `m-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender: 'coach' as const,
        text: text.trim(),
        timeLabel,
      };
      setWorkspace((prev) => ({
        ...prev,
        rosterClients: prev.rosterClients.map((c) =>
          c.id === clientId ? { ...c, messages: [...c.messages, newMsg] } : c
        ),
      }));
      // Also keep any linked coaching inquiry thread synced so user sees the reply
      if (clientId.startsWith('c-inq-')) {
        const inquiryUserId = clientId.replace(/^c-inq-/, '');
        const linkedInq = inquiries.find((inq) => inq.userId === inquiryUserId);
        if (linkedInq) {
          void sendCoachingInquiryMessage({
            coachId: effectiveCoachId,
            coachName: coachDisplayName,
            userId: linkedInq.userId,
            userName: linkedInq.userName,
            userInitials: linkedInq.userInitials,
            senderRole: 'coach',
            senderName: coachDisplayName,
            body: text.trim(),
            recipeId: linkedInq.recipeId,
            recipeName: linkedInq.recipeName,
          });
        }
      }
      showToast('Message sent');
      return;
    }
    if (!userId) return;
    try {
      await sendMessage(clientId, userId, text);
      setRemoteVersion((v) => v + 1);
      showToast('Message sent');
    } catch (error) { showToast(errorText(error)); throw error; }
  };

  const safeFinite = (val: unknown, fallback = 0) =>
    typeof val === 'number' && Number.isFinite(val) ? val : fallback;

  const publishAssignment = async (plan: CoachPlanTemplate, clientId: string) => {
    if (!userId) throw new Error('Sign in to assign a plan.');
    if (!isUuid(clientId)) return;
    const updatedAt = new Date().toISOString();
    const common = { client_id: clientId, coach_id: userId, updated_at: updatedAt };
    const rows: Array<{
      client_id: string;
      coach_id: string;
      kind: 'nutrition' | 'workout';
      payload: object;
      updated_at: string;
    }> = [];
    const hasWorkout = plan.weeklySchedule.some((day) => !day.isRest && day.exercises.length > 0);
    const isWorkoutOnly =
      !plan.id.startsWith('p-prog-') &&
      !plan.id.startsWith('p-mp-') &&
      (plan.id.startsWith('plan-w-') || hasWorkout) &&
      plan.prescribedMeals.length === 0;
    if (!isWorkoutOnly) {
      const existingClient = allClients.find((c) => c.id === clientId);
      rows.push({
        ...common,
        kind: 'nutrition',
        payload: await packMedia(
          {
            goals: {
              kcal: safeFinite(plan.kcal),
              protein: safeFinite(plan.protein),
              carbs: safeFinite(plan.carbs),
              fat: safeFinite(plan.fat),
              fibre: safeFinite(plan.fibre),
              waterGoalMl: safeFinite(plan.waterGoalMl, 2500),
              ...(existingClient?.dailyStepsGoal && existingClient.dailyStepsGoal >= 1000
                ? { dailyStepsGoal: existingClient.dailyStepsGoal }
                : {}),
              ...(existingClient?.dailyDistanceGoalKm && existingClient.dailyDistanceGoalKm >= 0.5
                ? { dailyDistanceGoalKm: existingClient.dailyDistanceGoalKm }
                : {}),
              ...(existingClient?.weeklyOutdoorDays && existingClient.weeklyOutdoorDays >= 1
                ? { weeklyOutdoorDays: existingClient.weeklyOutdoorDays }
                : {}),
            },
            recipes: toTrainerMeals(plan.prescribedMeals),
            note: plan.dietaryNotes || '',
          },
          userId
        ),
      });
    }
    if (hasWorkout && !plan.id.startsWith('p-mp-')) {
      rows.push({
        ...common,
        kind: 'workout',
        payload: {
          workout: {
            id: `wp-${plan.id}`,
            level: 'Intermediate',
            goal: 'Build muscle',
            split: /push/i.test(plan.split)
              ? 'Push / Pull / Legs'
              : /upper/i.test(plan.split)
              ? 'Upper / Lower'
              : /full/i.test(plan.split)
              ? 'Full body'
              : 'AI Hybrid Split',
            equipment: plan.equipment,
            daysPerWeek: safeFinite(plan.daysPerWeek, plan.weeklySchedule.filter((d) => !d.isRest && d.exercises.length > 0).length),
            sessionMinutes: inferSessionDuration(plan.weeklySchedule),
            days: plan.weeklySchedule,
            updatedAtISO: updatedAt,
          },
          note: plan.dietaryNotes || '',
        },
      });
    }
    if (rows.length === 0) {
      throw new Error('Add nutrition targets, meals, or workout exercises before assigning this plan.');
    }
    const { error } = await backend()
      .from('calothrix_assignments')
      .upsert(rows, { onConflict: 'client_id,coach_id,kind' });
    if (error) throw error;
  };

  const handleUpdatePlan = (updatedPlan: CoachPlanTemplate) => {
    setWorkspace((prev) => ({
      ...prev,
      plans: prev.plans.map((p) => (p.id === updatedPlan.id ? updatedPlan : p)),
      ...(updatedPlan.assignedClientIds.includes('c-live-user') &&
      updatedPlan.prescribedMeals.length > 0
        ? { liveClientPrescribedMeals: updatedPlan.prescribedMeals }
        : {}),
    }));
    if (
      updatedPlan.assignedClientIds.includes('c-live-user') &&
      updatedPlan.prescribedMeals.length > 0
    ) {
      syncPrescribedMealsToClient(updatedPlan.prescribedMeals);
    }

    const syncedClientIds = updatedPlan.assignedClientIds.filter(
      (id) => isUuid(id) && allClients.some((client) => client.id === id)
    );
    const existingTimer = planSyncTimersRef.current[updatedPlan.id];
    if (existingTimer) {
      window.clearTimeout(existingTimer);
      delete planSyncTimersRef.current[updatedPlan.id];
    }
    if (syncedClientIds.length > 0) {
      planSyncTimersRef.current[updatedPlan.id] = window.setTimeout(() => {
        delete planSyncTimersRef.current[updatedPlan.id];
        void Promise.all(syncedClientIds.map((id) => publishAssignment(updatedPlan, id)))
          .then(() => showToast('Saved & synced plan to assigned clients'))
          .catch((error) => showToast(errorText(error)));
      }, 800);
    }
  };

  const handleAssignPlanToClient = async (
    plan: CoachPlanTemplate,
    clientId: string
  ): Promise<boolean> => {
    const existingTimer = planSyncTimersRef.current[plan.id];
    if (existingTimer) {
      window.clearTimeout(existingTimer);
      delete planSyncTimersRef.current[plan.id];
    }
    try {
      await publishAssignment(plan, clientId);
    } catch (error) {
      showToast(errorText(error));
      return false;
    }
    const clonedSchedule = plan.weeklySchedule.map((d) => ({
      ...d,
      exercises: d.exercises.map((e) => ({ ...e })),
    }));
    const hasWorkouts = clonedSchedule.some((d) => !d.isRest && d.exercises.length > 0);
    const hasMeals = plan.prescribedMeals.length > 0;

    const isWorkoutOnly =
      !plan.id.startsWith('p-prog-') &&
      !plan.id.startsWith('p-mp-') &&
      !hasMeals &&
      hasWorkouts;
    const isMealOnly = plan.id.startsWith('p-mp-') || (!hasWorkouts && hasMeals && !plan.id.startsWith('p-prog-'));
    const shouldSyncMeals = !isWorkoutOnly && (!plan.id.startsWith('p-prog-') || hasMeals);

    if (!isWorkoutOnly) {
      emitCoachActivity(clientId, {
        kind: 'nutrition',
        action: 'added',
        title: plan.name,
        meta: `${safeFinite(plan.kcal)} kcal · ${safeFinite(plan.protein)}g P · ${safeFinite(plan.carbs)}g C · ${safeFinite(plan.fat)}g F`,
        body:
          plan.dietaryNotes?.trim() ||
          `${plan.prescribedMeals.length} meal${plan.prescribedMeals.length === 1 ? '' : 's'} assigned to your plan.`,
        targetTab: 'recipes',
      });
    }
    if (!isMealOnly && hasWorkouts) {
      const activeDays = clonedSchedule.filter((d) => !d.isRest && d.exercises.length > 0);
      emitCoachActivity(clientId, {
        kind: 'workout',
        action: 'added',
        title: plan.name || plan.split || 'Workout Plan',
        meta: `${activeDays.length} training day${activeDays.length === 1 ? '' : 's'} / week`,
        body: plan.dietaryNotes?.trim() || `Assigned ${plan.split || 'training split'} to your plan.`,
        targetTab: 'workouts',
        targetDayIndex: activeDays[0]?.dayIndex,
      });
    }

    const targetClient = allClients.find((c) => c.id === clientId);
    const existingNutriPrefix = targetClient?.planName.includes('·')
      ? targetClient.planName.split('·')[0].trim()
      : targetClient?.planName || 'Custom Nutrition Plan';
    const existingSplitSuffix = targetClient?.planName.includes('·')
      ? targetClient.planName.split('·').slice(1).join('·').trim()
      : `${Math.max(1, plan.daysPerWeek)}-Day Split`;

    if (clientId === 'c-live-user') {
      if (!isWorkoutOnly) {
        updateGoals({
          kcal: plan.kcal,
          protein: plan.protein,
          carbs: plan.carbs,
          fat: plan.fat,
          fibre: plan.fibre,
          waterGoalMl: plan.waterGoalMl,
        });
        if (shouldSyncMeals) {
          syncPrescribedMealsToClient(plan.prescribedMeals);
        }
      }
      if (!isMealOnly && hasWorkouts) {
        const lowerSplit = (plan.split || '').toLowerCase();
        const resolvedSplit = lowerSplit.includes('push')
          ? 'Push / Pull / Legs'
          : lowerSplit.includes('upper')
          ? 'Upper / Lower'
          : lowerSplit.includes('full')
          ? 'Full body'
          : lowerSplit.includes('muscle') ||
            lowerSplit.includes('bro') ||
            lowerSplit.includes('bodypart')
          ? 'One muscle a day'
          : 'AI Hybrid Split';

        saveWorkoutPlan({
          id: `wp-${plan.id}-${Date.now()}`,
          level: 'Intermediate',
          goal: 'Build muscle',
          split: resolvedSplit,
          equipment: plan.equipment,
          daysPerWeek: plan.daysPerWeek,
          sessionMinutes: inferSessionDuration(clonedSchedule),
          days: clonedSchedule,
          updatedAtISO: new Date().toISOString(),
        });
      }
      setWorkspace((prev) => ({
        ...prev,
        liveClientPlanName: isWorkoutOnly
          ? `${existingNutriPrefix} · ${plan.split}`
          : isMealOnly || !hasWorkouts
          ? `${plan.name} · ${existingSplitSuffix}`
          : `${plan.name} · ${plan.split}`,
        ...(shouldSyncMeals ? { liveClientPrescribedMeals: plan.prescribedMeals } : {}),
      }));
    } else {
      setWorkspace((prev) => ({
        ...prev,
        rosterClients: (prev.rosterClients.some((c) => c.id === clientId) ? prev.rosterClients : [...prev.rosterClients, ...(targetClient ? [{ ...targetClient, days7: [], weightHistory7d: [], trackedPrs: [], messages: [] }] : [])]).map((c) => {
          if (c.id !== clientId) return c;
          const clientNutriPrefix = c.planName.includes('·')
            ? c.planName.split('·')[0].trim()
            : c.planName || 'Custom Nutrition Plan';
          const clientSplitSuffix = c.planName.includes('·')
            ? c.planName.split('·').slice(1).join('·').trim()
            : `${Math.max(1, c.weeklySchedule.filter((d) => !d.isRest).length)}-Day Split`;

          return {
            ...c,
            planId: plan.id,
            planName: isWorkoutOnly
              ? `${clientNutriPrefix} · ${plan.split}`
              : isMealOnly || !hasWorkouts
              ? `${plan.name} · ${clientSplitSuffix}`
              : `${plan.name} · ${plan.split}`,
            ...(isWorkoutOnly
              ? {}
              : {
                  kcalTarget: plan.kcal,
                  proteinTarget: plan.protein,
                  carbsTarget: plan.carbs,
                  fatTarget: plan.fat,
                  fibreTarget: plan.fibre,
                  waterTargetMl: plan.waterGoalMl,
                  ...(shouldSyncMeals ? { prescribedMeals: plan.prescribedMeals } : {}),
                }),
            ...(isMealOnly || !hasWorkouts
              ? {}
              : { weeklySchedule: clonedSchedule }),
            status: c.status === 'review' ? 'ontrack' : c.status,
            statusLabel: c.status === 'review' ? 'On Track' : c.statusLabel,
          };
        }),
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

    const clientName = targetClient?.name ?? 'client';
    showToast(`Assigned ${plan.name} to ${clientName}`);
    return true;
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
      void handleAssignPlanToClient(newPlan, assignClientId).catch((error) =>
        showToast(errorText(error))
      );
    }
    showToast(`Saved ${newPlan.name}`);
  };

  const handleSaveNewPlan = (
    newPlan: CoachPlanTemplate,
    assignClientIds?: string | string[],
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
    const idsToAssign = Array.isArray(assignClientIds)
      ? assignClientIds
      : assignClientIds
      ? [assignClientIds]
      : [];
    if (idsToAssign.length > 0) {
      void Promise.allSettled(
        idsToAssign.map((cid) => handleAssignPlanToClient(newPlan, cid))
      ).then((results) => {
        const failed = results.find((r) => r.status === 'rejected');
        if (failed && failed.status === 'rejected') {
          showToast(errorText(failed.reason));
        }
      });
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

  const syncRecipeToClientLibrary = (
    recipeInput: Omit<CoachRecipeItem, 'id' | 'assignedClientIds'>,
    stableId?: string,
    previousName?: string,
    isUpdate = false
  ) => {
    if (!userId || allClients.length === 0) return;
    const normalizedCat = normalizeCoachRecipeCategory(
      recipeInput.category,
      `${recipeInput.name} ${recipeInput.coachNote}`
    );
    const inferredSlot: MealSlot = recipeCategoryToSlot(
      normalizedCat,
      `${recipeInput.name} ${recipeInput.coachNote}`
    );
    const tagPrefix = COACH_RECIPE_CATEGORY_LABEL[normalizedCat];
    const slugOf = (value: string) =>
      `coach-recipe-${value.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const currentSlug = slugOf(recipeInput.name);
    const previousSlug = previousName ? slugOf(previousName) : '';
    const recipe = {
      id: stableId || currentSlug,
      slot: inferredSlot,
      tag: `${tagPrefix} · Coach Recipe`,
      name: recipeInput.name,
      coachNote: `Coach note: ${recipeInput.coachNote}`,
      serving: recipeInput.serving,
      imageUrl: recipeInput.imageUrl,
      ingredientsSummary: recipeInput.ingredientsSummary,
      prepSteps: recipeInput.prepSteps,
      youtubeUrl: recipeInput.youtubeUrl,
      kcal: recipeInput.kcal,
      protein: recipeInput.protein,
      carbs: recipeInput.carbs,
      fat: recipeInput.fat,
      fibre: recipeInput.fibre,
    };
    const cloudTargets = allClients.filter((client) => isUuid(client.id));
    if (cloudTargets.length === 0) return;
    void Promise.all(cloudTargets.map(async (client) => {
      const { data, error } = await backend().from('calothrix_assignments').select('payload').eq('client_id', client.id).eq('coach_id', userId).eq('kind', 'recipes').maybeSingle();
      if (error) throw error;
      const previous = (data?.payload?.recipes ?? []).filter((item: { id?: string }) => {
        if (!item?.id) return false;
        if (item.id === recipe.id) return false;
        if (item.id === currentSlug) return false;
        if (previousSlug && item.id === previousSlug) return false;
        return true;
      });
      await saveAssignmentSection(client.id, 'recipes', { recipes: [...previous, recipe] });
      emitCoachActivity(client.id, {
        kind: 'recipe',
        action: isUpdate ? 'updated' : 'added',
        recipeId: recipe.id,
        title: recipe.name,
        meta: `${recipe.kcal} kcal · ${recipe.protein}g P · ${recipe.carbs}g C · ${recipe.fat}g F`,
        body: recipeInput.serving || recipeInput.coachNote || '',
        targetTab: 'recipes',
      });
    })).catch((error) => showToast(errorText(error)));
  };

  const removeRecipeFromClientLibrary = (
    stableId: string,
    recipeName: string,
    previousName?: string
  ) => {
    if (!userId) return;
    const cloudTargets = allClients.filter((client) => isUuid(client.id));
    if (cloudTargets.length === 0) return;
    const slugOf = (value: string) =>
      `coach-recipe-${value.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    const currentSlug = slugOf(recipeName);
    const previousSlug = previousName ? slugOf(previousName) : '';
    const nameLower = recipeName.trim().toLowerCase();
    const prevNameLower = previousName?.trim().toLowerCase() ?? '';

    void Promise.all(
      cloudTargets.map(async (client) => {
        const { data, error } = await backend()
          .from('calothrix_assignments')
          .select('payload')
          .eq('client_id', client.id)
          .eq('coach_id', userId)
          .eq('kind', 'recipes')
          .maybeSingle();
        if (error || !data) return;
        const currentList = Array.isArray(data?.payload?.recipes)
          ? (data.payload.recipes as Array<{ id?: string; name?: string }>)
          : [];
        const filtered = currentList.filter((item) => {
          if (!item) return false;
          if (item.id && item.id === stableId) return false;
          if (item.id && item.id === currentSlug) return false;
          if (previousSlug && item.id === previousSlug) return false;
          const itemName = item.name?.trim().toLowerCase() ?? '';
          if (itemName && itemName === nameLower) return false;
          if (prevNameLower && itemName === prevNameLower) return false;
          return true;
        });
        if (filtered.length !== currentList.length) {
          await saveAssignmentSection(client.id, 'recipes', { recipes: filtered });
        }
      })
    ).catch((error) => showToast(errorText(error)));
  };

  const handleUpdateCoachRecipe = (updated: CoachRecipeItem) => {
    const previousRecipe = (workspace.recipes ?? []).find((r) => r.id === updated.id);
    const previousName = previousRecipe?.name;
    const clientContentChanged =
      !previousRecipe ||
      previousRecipe.name !== updated.name ||
      previousRecipe.category !== updated.category ||
      previousRecipe.prepMinutes !== updated.prepMinutes ||
      previousRecipe.serving !== updated.serving ||
      previousRecipe.ingredientsSummary !== updated.ingredientsSummary ||
      previousRecipe.coachNote !== updated.coachNote ||
      previousRecipe.imageUrl !== updated.imageUrl ||
      previousRecipe.youtubeUrl !== updated.youtubeUrl ||
      previousRecipe.kcal !== updated.kcal ||
      previousRecipe.protein !== updated.protein ||
      previousRecipe.carbs !== updated.carbs ||
      previousRecipe.fat !== updated.fat ||
      previousRecipe.fibre !== updated.fibre ||
      JSON.stringify(previousRecipe.prepSteps ?? []) !== JSON.stringify(updated.prepSteps ?? []) ||
      (previousRecipe.publishedToClients !== false) !== (updated.publishedToClients !== false);
    const nextLiveMeals =
      clientContentChanged &&
      workspace.liveClientPrescribedMeals &&
      workspace.liveClientPrescribedMeals.length > 0
        ? propagateRecipeToMeals(workspace.liveClientPrescribedMeals, updated, previousName)
        : undefined;

    setWorkspace((prev) => ({
      ...prev,
      recipes: (prev.recipes ?? []).map((r) => (r.id === updated.id ? updated : r)),
      plans: prev.plans.map((p) => ({
        ...p,
        prescribedMeals: propagateRecipeToMeals(p.prescribedMeals, updated, previousName),
      })),
      rosterClients: prev.rosterClients.map((c) => ({
        ...c,
        prescribedMeals: c.prescribedMeals
          ? propagateRecipeToMeals(c.prescribedMeals, updated, previousName)
          : c.prescribedMeals,
      })),
      ...(nextLiveMeals ? { liveClientPrescribedMeals: nextLiveMeals } : {}),
    }));

    if (nextLiveMeals) {
      syncPrescribedMealsToClient(nextLiveMeals);
    }
    if (updated.publishedToClients !== false) {
      if (clientContentChanged) {
        syncRecipeToClientLibrary(updated, updated.id, previousName, true);
      }
    } else {
      removeRecipeFromClientLibrary(updated.id, updated.name, previousName);
    }
    if (updated.publishedToPublic) {
      const coachProfile = buildCurrentPublicCoachProfile();
      void upsertPublicCoachProfile(coachProfile);
      void publishPublicCoachRecipe(updated, {
        coachId: coachProfile.coachId,
        name: coachProfile.name,
        initials: coachProfile.initials,
        avatarUrl: coachProfile.avatarUrl,
      });
    } else {
      void unpublishPublicCoachRecipe(updated.id);
    }
  };

  const handleDeleteCoachRecipe = (target: CoachRecipeItem) => {
    setWorkspace((prev) => ({
      ...prev,
      recipes: (prev.recipes ?? []).filter((r) => r.id !== target.id),
    }));
    removeRecipeFromClientLibrary(target.id, target.name);
    void unpublishPublicCoachRecipe(target.id);
    setSelectedRecipeId(null);
    setPlansSubView('coach-recipes');
    showToast(`Deleted “${target.name}”`);
  };

  const handlePublishCoachRecipe = ({
    recipeId,
    recipe: recipeInput,
    publishToClients,
    publishToPublic,
  }: PublishRecipePayload) => {
    const nowISO = new Date().toISOString();
    if (recipeId) {
      const existing = (workspace.recipes ?? []).find((r) => r.id === recipeId);
      const updatedRecipeObj: CoachRecipeItem = {
        ...(existing ?? { id: recipeId, assignedClientIds: [] }),
        ...recipeInput,
        id: recipeId,
        publishedToClients: publishToClients,
        publishedToPublic: publishToPublic,
        publishedAtISO: publishToPublic
          ? existing?.publishedAtISO ?? nowISO
          : existing?.publishedAtISO,
      };
      const previousName = existing?.name;
      const nextLiveMeals =
        workspace.liveClientPrescribedMeals && workspace.liveClientPrescribedMeals.length > 0
          ? propagateRecipeToMeals(
              workspace.liveClientPrescribedMeals,
              updatedRecipeObj,
              previousName
            )
          : undefined;

      setWorkspace((prev) => ({
        ...prev,
        recipes: (prev.recipes ?? []).map((r) =>
          r.id === recipeId ? updatedRecipeObj : r
        ),
        plans: prev.plans.map((p) => ({
          ...p,
          prescribedMeals: propagateRecipeToMeals(
            p.prescribedMeals,
            updatedRecipeObj,
            previousName
          ),
        })),
        rosterClients: prev.rosterClients.map((c) => ({
          ...c,
          prescribedMeals: c.prescribedMeals
            ? propagateRecipeToMeals(
                c.prescribedMeals,
                updatedRecipeObj,
                previousName
              )
            : c.prescribedMeals,
        })),
        ...(nextLiveMeals ? { liveClientPrescribedMeals: nextLiveMeals } : {}),
      }));
      if (nextLiveMeals) {
        syncPrescribedMealsToClient(nextLiveMeals);
      }
      if (publishToClients) {
        syncRecipeToClientLibrary(recipeInput, recipeId, previousName, true);
      } else {
        removeRecipeFromClientLibrary(recipeId, recipeInput.name, previousName);
      }
      if (publishToPublic) {
        const coachProfile = buildCurrentPublicCoachProfile();
        void upsertPublicCoachProfile(coachProfile);
        void publishPublicCoachRecipe(updatedRecipeObj, {
          coachId: coachProfile.coachId,
          name: coachProfile.name,
          initials: coachProfile.initials,
          avatarUrl: coachProfile.avatarUrl,
        });
      } else {
        void unpublishPublicCoachRecipe(recipeId);
      }
      setEditingRecipe(null);
      setPlanBuilderMode(null);
      setActiveTab('plans');
      setPlansSubView('coach-recipes');
      setSelectedPlanId(null);
      setSelectedRecipeId(recipeId);
      showToast(
        publishToPublic && publishToClients
          ? `Saved “${recipeInput.name}” to clients & public`
          : publishToPublic
          ? `Published “${recipeInput.name}” to Public Recipe Library`
          : publishToClients
          ? `Saved “${recipeInput.name}” to Client Library`
          : `Saved “${recipeInput.name}” as Draft`
      );
      return;
    }

    const newRecipe: CoachRecipeItem = {
      ...recipeInput,
      id: `cr-${Date.now()}`,
      assignedClientIds: [],
      publishedToClients: publishToClients,
      publishedToPublic: publishToPublic,
      publishedAtISO: publishToPublic ? nowISO : undefined,
    };
    setWorkspace((prev) => ({
      ...prev,
      recipes: [newRecipe, ...(prev.recipes ?? [])],
    }));

    if (publishToClients) {
      syncRecipeToClientLibrary(recipeInput, newRecipe.id, undefined, false);
    }
    if (publishToPublic) {
      const coachProfile = buildCurrentPublicCoachProfile();
      void upsertPublicCoachProfile(coachProfile);
      void publishPublicCoachRecipe(newRecipe, {
        coachId: coachProfile.coachId,
        name: coachProfile.name,
        initials: coachProfile.initials,
        avatarUrl: coachProfile.avatarUrl,
      });
    }

    setEditingRecipe(null);
    setPlanBuilderMode(null);
    setActiveTab('plans');
    setPlansSubView('coach-recipes');
    setSelectedPlanId(null);
    setSelectedRecipeId(newRecipe.id);
    showToast(
      publishToPublic && publishToClients
        ? `Published “${recipeInput.name}” to clients & public`
        : publishToPublic
        ? `Published “${recipeInput.name}” to Public Recipe Library`
        : publishToClients
        ? `Saved “${recipeInput.name}” to Client Library`
        : `Saved “${recipeInput.name}” as Draft`
    );
  };

  const handleCreateRecipeFromMealPlan = ({
    recipe: recipeInput,
    publishToClients,
    publishToPublic,
  }: PublishRecipePayload) => {
    const newRecipe: CoachRecipeItem = {
      ...recipeInput,
      id: `cr-${Date.now()}`,
      assignedClientIds: [],
      publishedToClients: publishToClients,
      publishedToPublic: publishToPublic,
      publishedAtISO: publishToPublic ? new Date().toISOString() : undefined,
    };
    setWorkspace((prev) => ({
      ...prev,
      recipes: [newRecipe, ...(prev.recipes ?? [])],
    }));

    if (publishToClients) {
      syncRecipeToClientLibrary(recipeInput, newRecipe.id, undefined, false);
    }
    if (publishToPublic) {
      const coachProfile = buildCurrentPublicCoachProfile();
      void upsertPublicCoachProfile(coachProfile);
      void publishPublicCoachRecipe(newRecipe, {
        coachId: coachProfile.coachId,
        name: coachProfile.name,
        initials: coachProfile.initials,
        avatarUrl: coachProfile.avatarUrl,
      });
    }

    showToast(`Saved “${recipeInput.name}” — tap to select it`);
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
          reviewCount={checkinsBadgeCount}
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
          avatarUrl={coachAvatarUrl}
          inviteCode={inviteCode}
          initialShowQr={inviteStartInQr}
          onBack={() => {
            setInvitePageOpen(false);
            setInviteStartInQr(false);
          }}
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
            setEditingRecipe(null);
            setSelectedRecipeId(null);
            setSelectedPlanId(null);
            setPlanBuilderMode(null);
            setActiveTab(tab);
          }}
          reviewCount={checkinsBadgeCount}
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
            recipes={workspace.recipes}
            onBack={() => setPlanBuilderMode(null)}
            onSaveMealPlan={(plan, assignId) =>
              handleSaveNewPlan(plan, assignId, 'meal-plans')
            }
            onCreateRecipe={handleCreateRecipeFromMealPlan}
            onShowToast={showToast}
          />
        ) : planBuilderMode === 'program' ? (
          <CoachCreateProgramView
            existingPlans={workspace.plans}
            recipes={workspace.recipes}
            clients={allClients}
            onBack={() => setPlanBuilderMode(null)}
            onSaveProgram={(plan, clientIds) => handleSaveNewPlan(plan, clientIds)}
            onCreateWorkoutPlan={() => setPlanBuilderMode('workout')}
            onCreateMealPlan={() => setPlanBuilderMode('meal')}
            onShowToast={showToast}
          />
        ) : planBuilderMode === 'recipe' ? (
          <CoachCreateRecipeView
            key={editingRecipe?.id ?? 'new-recipe'}
            initialRecipe={editingRecipe}
            onBack={() => {
              setEditingRecipe(null);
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
          onClose={() => setQuickSheetOpen(false)}
          onBuildPlanAI={() => setPlanBuilderMode('meal')}
          onBuildPlanManual={() => setPlanBuilderMode('workout')}
          onCreateRecipe={() => {
            setEditingRecipe(null);
            setSelectedRecipeId(null);
            setPlanBuilderMode('recipe');
          }}
          onCreateProgram={() => setPlanBuilderMode('program')}
          onOpenPlans={() => {
            setEditingRecipe(null);
            setSelectedPlanId(null);
            setSelectedRecipeId(null);
            setPlanBuilderMode(null);
            setActiveTab('plans');
            setPlansSubView('hub');
          }}
          onOpenCheckins={() => {
            setPlanBuilderMode(null);
            setActiveTab('checkins');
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
          reviewCount={checkinsBadgeCount}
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
          coachAvatarUrl={coachAvatarUrl}
          coachRecipes={workspace.recipes ?? []}
          initialScreen={selectedClientInitialScreen}
          onBack={() => {
            setSelectedClientId(null);
            setSelectedClientInitialScreen('overview');
          }}
          onMarkReviewed={handleMarkReviewed}
          onRequestPhoto={handleRequestPhoto}
          onSaveNutritionPlan={handleSaveNutritionPlan}
          onSaveOutdoorGoals={handleSaveOutdoorGoals}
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
            setSelectedRecipeId(null);
            setActiveTab(tab);
          }}
          reviewCount={checkinsBadgeCount}
          inviteCode={inviteCode}
          onOpenInvite={handleOpenInvitePage}
          onQuickNewPlan={() => {
            setSelectedPlanId(null);
            setQuickSheetOpen(true);
          }}
        />
        <CoachPlanDetailView
          key={selectedPlan.id}
          plan={selectedPlan}
          clients={allClients}
          recipes={workspace.recipes}
          onBack={() => setSelectedPlanId(null)}
          onUpdatePlan={handleUpdatePlan}
          onAssignPlanToClient={handleAssignPlanToClient}
          onShowToast={showToast}
        />
      </div>
    );
  }

  if (selectedRecipe && activeTab === 'plans') {
    return (
      <div className="lg:pl-64">
        <CoachSidebar
          activeTab={activeTab}
          setActiveTab={(tab) => {
            setSelectedRecipeId(null);
            setActiveTab(tab);
          }}
          reviewCount={checkinsBadgeCount}
          inviteCode={inviteCode}
          onOpenInvite={handleOpenInvitePage}
          onQuickNewPlan={() => {
            setSelectedRecipeId(null);
            setQuickSheetOpen(true);
          }}
        />
        <CoachRecipeDetailView
          key={selectedRecipe.id}
          recipe={selectedRecipe}
          onBack={() => {
            setSelectedRecipeId(null);
            setPlansSubView('coach-recipes');
          }}
          onEdit={(target) => {
            setEditingRecipe(target);
            setPlanBuilderMode('recipe');
          }}
          onUpdateRecipe={handleUpdateCoachRecipe}
          onDeleteRecipe={handleDeleteCoachRecipe}
          onShowToast={showToast}
        />
      </div>
    );
  }

  const isPlansSubPage = activeTab === 'plans' && plansSubView !== 'hub';
  const isProfileSubPage = activeTab === 'profile' && profileSubView !== 'hub';
  const hideChromeForSubPage = isPlansSubPage || isProfileSubPage;

  return (
    <div className="min-h-[100dvh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col lg:pl-64 overflow-x-clip">
      <CoachSidebar
        activeTab={activeTab}
        setActiveTab={(tab) => {
          setSelectedPlanId(null);
          setSelectedRecipeId(null);
          setActiveTab(tab);
          if (tab === 'plans') setPlansSubView('hub');
          if (tab === 'profile') setProfileSubView('hub');
        }}
        reviewCount={checkinsBadgeCount}
        inviteCode={inviteCode}
        onOpenInvite={handleOpenInvitePage}
        onQuickNewPlan={() => setQuickSheetOpen(true)}
      />

      <div className="w-full max-w-md lg:max-w-5xl mx-auto flex-1 flex flex-col">
        {/* Sticky App Header (hidden when Plans or Profile sub-pages render their own contextual back header) */}
        {!hideChromeForSubPage && (
          <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-2.5 flex items-center justify-between gap-2 border-b border-outline-variant/70">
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
              {activeTab === 'profile' && (
                <button
                  type="button"
                  onClick={handleOpenInviteQrPage}
                  aria-label="Open coach QR code"
                  className="inline-flex items-center gap-1.5 min-h-10 px-3.5 py-1.5 rounded-full bg-surface border border-outline-variant/70 shadow-[0_2px_10px_rgba(17,24,39,0.05)] text-on-surface font-label text-xs font-semibold hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
                >
                  <QrCode className="w-4 h-4" aria-hidden="true" />
                  <span>QR Pass</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setMessagesInboxOpen(true)}
                aria-label={
                  coachUnreadMessagesCount > 0
                    ? `Messages (${coachUnreadMessagesCount} unread)`
                    : 'Messages'
                }
                className="relative w-10 h-10 rounded-full bg-surface border border-outline-variant/70 shadow-[0_2px_10px_rgba(17,24,39,0.05)] flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
              >
                <MessageSquare className="w-[18px] h-[18px]" aria-hidden="true" />
                {coachUnreadMessagesCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-brand-coral text-white font-mono text-[10px] font-bold flex items-center justify-center ring-2 ring-surface-page">
                    {coachUnreadMessagesCount > 9 ? '9+' : coachUnreadMessagesCount}
                  </span>
                )}
              </button>
            </div>
          </header>
        )}

        {/* CLIENTS TAB (COACH HUB - Screen 1) */}
        {activeTab === 'clients' && (
          <main
            className={`flex-1 px-4 sm:px-5 lg:px-8 pt-4 flex flex-col gap-4 ${
              filteredClients.length === 0
                ? 'pb-0'
                : 'pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-10'
            }`}
          >
            {/* Summary KPI Strip (All 3 KPIs Interactive) */}
            <section aria-label="Coaching summary" className="grid grid-cols-3 gap-2 sm:gap-2.5 items-stretch">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`min-w-0 rounded-3xl bg-surface border shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-2.5 sm:p-3.5 flex flex-col justify-between gap-1 text-left hover:bg-surface-container-low/60 active:scale-[0.98] transition-all ${
                  statusFilter === 'all' ? 'border-primary/45 ring-1 ring-primary/15' : 'border-outline-variant/80'
                }`}
              >
                <div className="flex items-center justify-between gap-1 min-w-0">
                  <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                    Active
                  </span>
                  <span className="font-label text-[10px] font-semibold text-brand-green tabular-nums shrink-0">
                    {rosterMetrics.onTrack} ok
                  </span>
                </div>
                <span className="font-headline text-lg sm:text-xl font-bold text-on-surface tabular-nums leading-tight">
                  {rosterMetrics.all}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setStatusFilter('ontrack')}
                className={`min-w-0 rounded-3xl bg-surface border shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-2.5 sm:p-3.5 flex flex-col justify-between gap-1 text-left hover:bg-surface-container-low/60 active:scale-[0.98] transition-all ${
                  statusFilter === 'ontrack' ? 'border-primary/45 ring-1 ring-primary/15' : 'border-outline-variant/80'
                }`}
              >
                <div className="flex items-center justify-between gap-1 min-w-0">
                  <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                    Adherence
                  </span>
                  <TrendingUp className="w-3.5 h-3.5 text-brand-green shrink-0" aria-hidden="true" />
                </div>
                <span className="font-headline text-lg sm:text-xl font-bold text-brand-green tabular-nums leading-tight">
                  {rosterMetrics.avgAdherence}%
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('checkins')}
                className="min-w-0 rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-2.5 sm:p-3.5 flex flex-col justify-between gap-1 text-left hover:bg-surface-container-low/60 active:scale-[0.98] transition-all"
              >
                <div className="flex items-center justify-between gap-1 min-w-0">
                  <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                    Check-ins
                  </span>
                  {rosterMetrics.review > 0 && (
                    <span className="w-2 h-2 rounded-full bg-brand-coral shrink-0" aria-hidden="true" />
                  )}
                </div>
                <span className="font-headline text-lg sm:text-xl font-bold text-on-surface tabular-nums leading-tight">
                  {rosterMetrics.review}
                </span>
              </button>
            </section>

            {/* Search & Filter Pills */}
            <section aria-label="Filter clients" className="flex flex-col gap-2.5">
              <div className="flex items-center gap-2">
                <div className="relative flex items-center flex-1 min-w-0">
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
                    className={`w-full min-h-11 pl-10 ${searchQuery ? 'pr-10' : 'pr-4'} rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface font-body text-base sm:text-sm placeholder:text-on-surface-variant/70 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors`}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear client search"
                      className="absolute right-0.5 w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  onClick={handleOpenInvitePage}
                  aria-label="Invite clients"
                  className="inline-flex items-center gap-1.5 min-h-11 px-3.5 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] font-label text-xs font-semibold text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
                >
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  <span>Invite</span>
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
                  className={`min-h-10 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 whitespace-nowrap transition-colors ${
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
                  className={`min-h-10 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 whitespace-nowrap transition-colors ${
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
                  className={`min-h-10 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 whitespace-nowrap transition-colors ${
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
                    className={`min-h-10 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 whitespace-nowrap transition-colors ${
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
            <section
              aria-label="Client roster"
              className={`flex flex-col gap-2.5 ${filteredClients.length === 0 ? 'flex-1' : ''}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-title text-[15px] font-semibold text-on-surface">
                  Today&apos;s Roster
                </h2>
                <span className="font-label text-xs font-medium text-on-surface-variant">
                  {filteredClients.length} shown · Tap to open
                </span>
              </div>

              {allClients.length === 0 ? (
                <CoachEmptyState
                  variant="sheet"
                  kind="clients"
                  title="Invite your first client."
                  description={`Share your invite code (${inviteCode}) so clients can connect to your roster and receive custom plans.`}
                  primaryActionLabel="Invite Clients"
                  onPrimaryAction={handleOpenInvitePage}
                />
              ) : filteredClients.length === 0 ? (
                <CoachEmptyState
                  variant="sheet"
                  kind="clients"
                  title="No matching clients."
                  description="Clear your search or status filter to view all clients."
                  primaryActionLabel="Clear filters"
                  onPrimaryAction={() => {
                    setSearchQuery('');
                    setStatusFilter('all');
                  }}
                />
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
                              {client.hasSharedData === false
                                ? 'Data sharing off · Waiting for consent'
                                : `${todayKcal.toLocaleString()} / ${client.kcalTarget.toLocaleString()} kcal · ${subMetric}`}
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
          <main
            className={`flex-1 px-4 sm:px-5 lg:px-8 pt-4 flex flex-col gap-5 ${
              allClients.length === 0
                ? 'pb-0'
                : 'pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-10'
            }`}
          >
            {lastDeclinedRequestUndo && (
              <div className="rounded-2xl bg-surface border border-outline-variant px-4 py-2.5 flex items-center justify-between gap-3 shadow-xs">
                <span className="font-label text-xs text-on-surface truncate">
                  Declined request from <strong>{lastDeclinedRequestUndo.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={handleUndoDeclinedRequest}
                  className="min-h-10 px-3.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-primary hover:bg-surface-container shrink-0"
                >
                  Undo
                </button>
              </div>
            )}

            {lastReviewedUndo && (
              <div className="rounded-2xl bg-surface border border-outline-variant px-4 py-2.5 flex items-center justify-between gap-3 shadow-xs">
                <span className="font-label text-xs text-on-surface truncate">
                  Marked <strong>{lastReviewedUndo.name}</strong> as reviewed
                </span>
                <button
                  type="button"
                  onClick={handleUndoReviewed}
                  className="min-h-10 px-3.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-primary hover:bg-surface-container shrink-0"
                >
                  Undo
                </button>
              </div>
            )}

            {/* Incoming Messages Alert (Pure chat — zero approval prompts) */}
            {(coachUnreadMessagesCount > 0 || memberMessageInquiries.length > 0) && (
              <section className="flex flex-col gap-2.5" aria-label="Messages alert">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-title text-[15px] font-semibold text-on-surface">
                    {coachUnreadMessagesCount > 0
                      ? `New Messages (${coachUnreadMessagesCount})`
                      : 'Messages'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setMessagesInboxOpen(true)}
                    className="min-h-10 px-2 -mr-2 rounded-lg inline-flex items-center font-label text-xs font-semibold text-primary hover:underline"
                  >
                    Open inbox
                  </button>
                </div>

                {coachUnreadMessagesCount === 0 ? (
                  <button
                    type="button"
                    onClick={() => setMessagesInboxOpen(true)}
                    className="w-full rounded-3xl bg-surface border border-outline-variant/80 px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/60 active:scale-[0.99] transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-10 h-10 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface shrink-0">
                        <MessageSquare className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-sm font-semibold text-on-surface">
                          View member &amp; client chats
                        </span>
                        <span className="font-body text-xs text-on-surface-variant truncate">
                          {memberMessageInquiries.length}{' '}
                          {memberMessageInquiries.length === 1 ? 'conversation' : 'conversations'} ready to reply anytime
                        </span>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                  </button>
                ) : (
                  <div className="flex flex-col gap-2">
                    {unreadInquiryMessages.map((inq) => {
                      const lastMsg = inq.messages[inq.messages.length - 1];
                      return (
                        <button
                          key={`msg-alert-${inq.id}`}
                          type="button"
                          onClick={() => handleOpenInquiryChat(inq)}
                          className="w-full rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-3.5 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/60 active:scale-[0.99] transition-all"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="w-11 h-11 rounded-full bg-brand-lime text-primary font-title text-sm font-bold flex items-center justify-center shrink-0">
                              {inq.userInitials || getInitialsFromName(inq.userName)}
                            </div>
                            <div className="flex flex-col min-w-0 flex-1">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                                  {inq.userName}
                                </span>
                                <span className="w-2 h-2 rounded-full bg-brand-coral shrink-0" aria-hidden="true" />
                              </div>
                              {inq.recipeName && (
                                <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                                  Via {inq.recipeName}
                                </span>
                              )}
                              {lastMsg && (
                                <span className="font-body text-xs text-on-surface-variant line-clamp-1 mt-0.5">
                                  {lastMsg.body}
                                </span>
                              )}
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1 font-label text-xs font-semibold text-on-surface shrink-0 px-2">
                            <MessageSquare className="w-4 h-4" aria-hidden="true" />
                            <span>Chat</span>
                          </span>
                        </button>
                      );
                    })}

                    {unreadClientMessageAlerts.map(({ client, body, createdAtISO }) => (
                      <button
                        key={`client-msg-alert-${client.id}`}
                        type="button"
                        onClick={() => handleOpenClientMessages(client.id, createdAtISO)}
                        className="w-full rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-3.5 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/60 active:scale-[0.99] transition-all"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <ClientAvatar client={client} />
                          <div className="flex flex-col min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                                {client.name}
                              </span>
                              <span className="w-2 h-2 rounded-full bg-brand-coral shrink-0" aria-hidden="true" />
                            </div>
                            <span className="font-body text-xs text-on-surface-variant line-clamp-1 mt-0.5">
                              {body}
                            </span>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 font-label text-xs font-semibold text-on-surface shrink-0 px-2">
                          <MessageSquare className="w-4 h-4" aria-hidden="true" />
                          <span>Chat</span>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Incoming Client Requests (Invite Codes + Local Requests) */}
            <section className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-title text-[15px] font-semibold text-on-surface">
                  Client Requests ({totalRequestsCount})
                </h2>
                <span className="font-label text-xs text-on-surface-variant">
                  Invite code &amp; connection requests
                </span>
              </div>

              {totalRequestsCount === 0 ? (
                <button
                  type="button"
                  onClick={handleOpenInvitePage}
                  className="w-full rounded-3xl bg-surface border border-outline-variant/80 px-4 py-4 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/60 active:scale-[0.99] transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                      <UserPlus className="w-4 h-4" aria-hidden="true" />
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-sm font-semibold text-on-surface">
                        No pending requests
                      </span>
                      <span className="font-body text-xs text-on-surface-variant">
                        Share your invite code — when a member enters it, their request appears here for you to accept.
                      </span>
                    </div>
                  </div>
                  <ChevronRight
                    className="w-4 h-4 text-on-surface-variant shrink-0"
                    aria-hidden="true"
                  />
                </button>
              ) : (
                <>
                  {inviteCodeRequests.length > 0 && (
                    <div className="flex flex-col gap-2.5">
                      {inviteCodeRequests.map((reqInq) => {
                        const waitingUser = isPendingUserApprovalStatus(reqInq.status);
                        return (
                          <article
                            key={reqInq.id}
                            className="w-full rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
                          >
                            <div className="flex items-center justify-between gap-3">
                              <button
                                type="button"
                                onClick={() => handleOpenInquiryChat(reqInq)}
                                className="flex items-center gap-3 min-w-0 flex-1 text-left"
                              >
                                <div className="w-11 h-11 text-sm rounded-full bg-brand-lime text-primary font-title font-bold flex items-center justify-center shrink-0">
                                  {reqInq.userInitials || getInitialsFromName(reqInq.userName)}
                                </div>
                                <div className="flex flex-col min-w-0">
                                  <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                                    {reqInq.userName}
                                  </span>
                                  <span className="font-label text-xs text-on-surface-variant truncate">
                                    {waitingUser
                                      ? 'Accepted · Waiting for member approval'
                                      : 'Entered your invite code'}
                                    {reqInq.goalSummary ? ` · ${reqInq.goalSummary}` : ''}
                                  </span>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenInquiryChat(reqInq)}
                                className="inline-flex items-center gap-1 font-label text-xs font-semibold text-on-surface shrink-0 min-h-10 px-2"
                              >
                                <MessageSquare className="w-4 h-4" aria-hidden="true" />
                                <span>Chat</span>
                              </button>
                            </div>

                            {waitingUser ? (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void handleDeclineInquiry(reqInq)}
                                  className="min-h-11 px-4 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors inline-flex items-center justify-center gap-1.5"
                                >
                                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Cancel</span>
                                </button>
                                <div className="flex-1 min-h-11 px-3.5 rounded-full bg-surface-container-low border border-outline-variant/80 font-label text-xs font-semibold text-on-surface-variant inline-flex items-center justify-center gap-1.5">
                                  <Clock className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
                                  <span>Waiting for member approval</span>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => void handleDeclineInquiry(reqInq)}
                                  className="flex-1 min-h-11 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors inline-flex items-center justify-center gap-1.5"
                                >
                                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                                  Decline
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void handleAcceptInquiry(reqInq)}
                                  className="flex-1 min-h-11 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary transition-colors inline-flex items-center justify-center gap-1.5"
                                >
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                  Accept
                                </button>
                              </div>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  )}

                  {pendingRequests.length > 0 && (
                    <>
                      <div
                        ref={requestScrollRef}
                        onScroll={pendingRequests.length > 1 ? handleRequestsScroll : undefined}
                        className={
                          pendingRequests.length > 1
                            ? 'flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 -mx-4 px-4 sm:-mx-5 sm:px-5 lg:mx-0 lg:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden scroll-px-4 sm:scroll-px-5 lg:scroll-px-0'
                            : 'flex flex-col'
                        }
                      >
                        {pendingRequests.map((req) => (
                          <article
                            key={req.id}
                            className={`rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3 ${
                              pendingRequests.length > 1
                                ? 'w-[86%] sm:w-[360px] shrink-0 snap-start'
                                : 'w-full'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="flex items-center gap-3 min-w-0">
                                <div
                                  className={`w-11 h-11 text-sm rounded-full border ${AVATAR_TONE_CLASSES[req.avatarTone]} font-title font-semibold flex items-center justify-center shrink-0`}
                                >
                                  {req.initials}
                                </div>
                                <div className="flex flex-col min-w-0">
                                  <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                                    {req.name}
                                  </span>
                                  <span className="font-label text-xs text-on-surface-variant truncate">
                                    {req.goalLabel} · {req.dietPreference}
                                  </span>
                                </div>
                              </div>
                              <span className="inline-flex items-center gap-1 font-label text-[11px] font-medium text-on-surface-variant shrink-0">
                                <Clock className="w-3 h-3" aria-hidden="true" />
                                {req.requestedAtLabel}
                              </span>
                            </div>

                            <div className="flex items-center justify-between gap-2 flex-wrap text-xs font-label text-on-surface-variant tabular-nums">
                              <span>
                                {req.currentWeightKg.toFixed(1)} kg → {req.targetWeightKg.toFixed(1)} kg ·{' '}
                                {req.kcalTarget.toLocaleString()} kcal · {req.proteinTarget}g P
                              </span>
                              {req.sourceLabel && (
                                <span className="text-[11px] font-medium text-primary shrink-0">
                                  {req.sourceLabel}
                                </span>
                              )}
                            </div>

                            <p className="rounded-2xl bg-surface-container-low px-3.5 py-2.5 font-body text-xs text-on-surface-variant leading-relaxed">
                              {req.note}
                            </p>

                            <div className="flex items-center gap-2 mt-auto">
                              <button
                                type="button"
                                onClick={() => handleDeclineClientRequest(req.id)}
                                className="flex-1 min-h-11 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors inline-flex items-center justify-center gap-1.5"
                              >
                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                                Decline
                              </button>
                              <button
                                type="button"
                                onClick={() => handleAcceptClientRequest(req.id)}
                                className="flex-1 min-h-11 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary transition-colors inline-flex items-center justify-center gap-1.5"
                              >
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                Accept
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                      {pendingRequests.length > 1 && (
                        <div
                          className="flex items-center justify-center gap-0.5 pt-0.5"
                          role="tablist"
                          aria-label="Client request slides"
                        >
                          {pendingRequests.map((req, idx) => {
                            const isActive = idx === safeActiveRequestIndex;
                            return (
                              <button
                                key={req.id}
                                type="button"
                                role="tab"
                                aria-selected={isActive}
                                aria-label={`View request ${idx + 1} of ${pendingRequests.length}: ${req.name}`}
                                onClick={() => handleScrollToRequest(idx)}
                                className="min-w-[40px] min-h-[44px] inline-flex items-center justify-center"
                              >
                                <span
                                  className={`block h-1.5 rounded-full transition-all duration-200 ${
                                    isActive
                                      ? 'w-5 bg-primary'
                                      : 'w-1.5 bg-outline-variant hover:bg-on-surface-variant/50'
                                  }`}
                                />
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </section>

            <section
              className={`flex flex-col gap-2.5 ${
                allClients.length === 0 ? 'flex-1' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-title text-[15px] font-semibold text-on-surface">
                  Needs Check-in ({rosterMetrics.review})
                </h2>
                <span className="font-label text-xs text-on-surface-variant">
                  Weekly coach review queue
                </span>
              </div>

              {allClients.length === 0 ? (
                <CoachEmptyState
                  variant="sheet"
                  kind="clients"
                  title="No client check-ins yet."
                  description="Check-ins from your active clients will appear here once they join."
                  primaryActionLabel="Invite Clients"
                  onPrimaryAction={handleOpenInvitePage}
                />
              ) : allClients.filter((c) => c.status === 'review').length === 0 ? (
                <div className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4">
                  <CoachEmptyState
                    compact
                    variant="inset"
                    kind="clients"
                    title="All check-ins reviewed."
                    description="Every active client is currently on track."
                  />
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

                          <div className="flex items-center gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() => handleOpenClient(client.id)}
                              className="flex-1 min-h-11 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors"
                            >
                              Open
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenClient(client.id, 'messages')}
                              aria-label={`Message ${client.name}`}
                              className="min-h-11 px-3.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors"
                            >
                              Reply
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMarkReviewed(client.id)}
                              className="flex-1 min-h-11 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary transition-colors whitespace-nowrap px-3"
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
            {allClients.length > 0 && (
              <section className="flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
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
                                : client.currentWeightKg > 0
                                ? `${client.currentWeightKg.toFixed(1)} kg (${wDelta > 0 ? '+' : ''}${wDelta.toFixed(1)} kg)`
                                : 'Weight not set'}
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
            )}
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
            onSelectRecipe={(recipeId) => setSelectedRecipeId(recipeId)}
            onCreatePlan={(mode) => setPlanBuilderMode(mode)}
            onCreateRecipe={() => {
              setEditingRecipe(null);
              setPlanBuilderMode('recipe');
            }}
            onEditRecipe={(recipe) => {
              setEditingRecipe(recipe);
              setPlanBuilderMode('recipe');
            }}
          />
        )}

        {/* PROFILE TAB */}
        {activeTab === 'profile' && (
          <CoachProfileTabView
            coachDisplayName={coachDisplayName}
            coachInitials={coachInitials}
            avatarUrl={coachAvatarUrl}
            email={userProfile.email}
            inviteCode={inviteCode}
            clientCount={allClients.length}
            coachInfo={coachInfo}
            subView={profileSubView}
            onSubViewChange={setProfileSubView}
            onUpdateCoachInfo={updateCoachInfo}
            onNavigateToClients={() => {
              setProfileSubView('hub');
              setActiveTab('clients');
            }}
            onCopyCode={handleCopyCode}
            onOpenInvite={handleOpenInvitePage}
            codeCopied={chipCopied}
            onSwitchToMember={
              canSwitchToMemberPortal
                ? () => {
                    void flushCoachWorkspace().then(() => switchPortal('client'));
                  }
                : undefined
            }
            onSignOut={() => {
              void flushCoachWorkspace().then(() => signOut());
            }}
            onDeleteAccount={deleteAccount}
            onShowToast={showToast}
          />
        )}
      </div>

      {/* Floating 5-Slot Bottom Coach Navigation (+ Button at the End in Slot 5) */}
      {!hideChromeForSubPage && (
        <CoachBottomNav
          activeTab={activeTab}
          reviewCount={checkinsBadgeCount}
          onSelectTab={(tab) => {
            setSelectedPlanId(null);
            setSelectedRecipeId(null);
            setActiveTab(tab);
            if (tab === 'plans') setPlansSubView('hub');
            if (tab === 'profile') setProfileSubView('hub');
          }}
          onQuickCreate={() => setQuickSheetOpen(true)}
        />
      )}

      {/* Coach + Quick Action Sheet */}
      <CoachQuickActionSheet
        open={quickSheetOpen}
        onClose={() => setQuickSheetOpen(false)}
        onBuildPlanAI={() => setPlanBuilderMode('meal')}
        onBuildPlanManual={() => setPlanBuilderMode('workout')}
        onCreateRecipe={() => {
          setEditingRecipe(null);
          setSelectedRecipeId(null);
          setPlanBuilderMode('recipe');
        }}
        onCreateProgram={() => setPlanBuilderMode('program')}
        onOpenPlans={() => {
          setSelectedPlanId(null);
          setSelectedRecipeId(null);
          setActiveTab('plans');
          setPlansSubView('hub');
        }}
        onOpenCheckins={() => setActiveTab('checkins')}
        onOpenInvite={handleOpenInvitePage}
      />

      <CoachMessagesInboxView
        open={messagesInboxOpen}
        coachId={effectiveCoachId}
        clients={allClients}
        cloudMessages={cloudMessages}
        inquiries={inquiries}
        readMap={coachReadMap}
        onBack={() => setMessagesInboxOpen(false)}
        onOpenClientMessages={handleOpenClientMessages}
        onOpenInquiryChat={(inq) => {
          setMessagesInboxOpen(false);
          handleOpenInquiryChat(inq);
        }}
      />

      <CoachInquiryChatPage
        open={Boolean(activeInquiry)}
        viewerRole="coach"
        peerName={activeInquiry?.userName || 'Member'}
        peerInitials={
          activeInquiry?.userInitials || getInitialsFromName(activeInquiry?.userName || 'Member')
        }
        recipeContextName={activeInquiry?.recipeName}
        inquiry={activeInquiry}
        onBack={() => setActiveInquiry(null)}
        onSendMessage={handleReplyToInquiry}
        onAcceptRequest={
          activeInquiry &&
          activeInquiry.source === 'invite_code' &&
          activeInquiry.status === 'pending_coach'
            ? () => handleAcceptInquiry(activeInquiry)
            : undefined
        }
        onOpenConnectedClient={
          activeInquiry && activeInquiry.status === 'connected'
            ? () => handleOpenConnectedInquiryClient(activeInquiry)
            : undefined
        }
      />

      <CoachClientRemovedModal
        notice={activeRemovedNotice}
        onDismiss={handleDismissRemovedNotice}
      />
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
      className="lg:hidden fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 w-full max-w-md z-20 px-4 sm:px-5 pointer-events-none"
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
              {inviteCode || 'Not ready'}
            </span>
          </div>
          <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
