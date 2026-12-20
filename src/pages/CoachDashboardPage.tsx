import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Copy,
  Dumbbell,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
  TrendingUp,
  User,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { CoachClientDetailView } from '../components/coach/CoachClientDetailView';
import { CoachPlanBuilderPage } from '../components/coach/CoachPlanBuilderPage';
import { CoachPlanDetailView } from '../components/coach/CoachPlanDetailView';
import { CoachQuickActionSheet } from '../components/coach/CoachQuickActionSheet';
import { CalothrixLogo } from '../components/Icons';
import { useCalothrix } from '../context/CalothrixContext';
import {
  buildLiveUserClient,
  createInitialClients,
  createInitialPlans,
  createScheduleFromPreset,
} from '../data/coachSeedData';
import type { WorkoutPlanDay } from '../types/calothrix';
import type {
  CoachClient,
  CoachPlanTemplate,
  CoachPrescribedMeal,
} from '../types/coach';

type CoachTab = 'clients' | 'plans' | 'checkins' | 'profile';
type ClientFilter = 'all' | 'review' | 'ontrack';

const COACH_STORAGE_KEY = 'calothrix_coach_workspace_v1';

const AVATAR_TONE_CLASSES: Record<CoachClient['avatarTone'], string> = {
  lime: 'bg-[#F0F1F4] border-outline-variant/80 text-primary',
  coral: 'bg-brand-coral/15 border-brand-coral/40 text-on-surface',
  sky: 'bg-water-tint border-brand-sky/45 text-brand-blue',
  neutral: 'bg-[#F0F1F4] border-outline-variant/80 text-primary',
};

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
  liveClientComments: Record<string, string>;
  liveClientCoachNote?: string;
  liveClientPlanName?: string;
  liveClientMealsPerDay?: 3 | 4 | 5;
  liveClientPrescribedMeals?: CoachPrescribedMeal[];
  liveClientPhotoRequested?: boolean;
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
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ClientFilter>('all');
  const [chipCopied, setChipCopied] = useState(false);

  // Navigation sub-views
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [planBuilderMode, setPlanBuilderMode] = useState<'ai' | 'manual' | null>(null);
  const [quickSheetOpen, setQuickSheetOpen] = useState(false);
  const [addClientOpen, setAddClientOpen] = useState(false);

  // Add client form
  const [newClientName, setNewClientName] = useState('');
  const [newClientGoal, setNewClientGoal] = useState('Fat loss · −0.5 kg/wk');
  const [newClientDiet, setNewClientDiet] = useState('Balanced High-Protein');
  const [newClientWeight, setNewClientWeight] = useState('72');
  const [newClientPlanId, setNewClientPlanId] = useState('p-cut');

  // Persisted coach workspace (roster + plans + live client notes)
  const [workspace, setWorkspace] = useState<StoredCoachWorkspace>(() => {
    const seedPlans = createInitialPlans(todayDate);
    const seedClients = createInitialClients(todayDate, seedPlans);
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

          return {
            plans: parsed.plans,
            rosterClients: mergedRoster,
            liveClientComments: parsed.liveClientComments ?? {},
            liveClientCoachNote: parsed.liveClientCoachNote,
            liveClientPlanName: parsed.liveClientPlanName,
            liveClientMealsPerDay: parsed.liveClientMealsPerDay,
            liveClientPrescribedMeals: parsed.liveClientPrescribedMeals,
            liveClientPhotoRequested: parsed.liveClientPhotoRequested,
          };
        }
      }
    } catch {
      // Fallback to fresh seed
    }
    return {
      plans: seedPlans,
      rosterClients: seedClients,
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
    return {
      ...built,
      planName: workspace.liveClientPlanName || built.planName,
      mealsPerDay: workspace.liveClientMealsPerDay ?? built.mealsPerDay,
      prescribedMeals:
        workspace.liveClientPrescribedMeals && workspace.liveClientPrescribedMeals.length > 0
          ? workspace.liveClientPrescribedMeals
          : built.prescribedMeals,
      photoRequested: workspace.liveClientPhotoRequested ?? built.photoRequested,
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
    const onTrack = allClients.filter((c) => c.status !== 'review').length;
    const avgAdherence = Math.round(
      allClients.reduce((sum, c) => {
        const logged = c.days7.filter((d) =>
          d.meals.some((m) => m.kcal > 0)
        ).length;
        return sum + Math.round((logged / 7) * 100);
      }, 0) / Math.max(1, allClients.length)
    );
    return { all: allClients.length, review, onTrack, avgAdherence };
  }, [allClients]);

  const hubHighlights = useMemo(() => {
    const alertClient =
      allClients.find((c) => c.status === 'review') ?? null;
    const alertToday = alertClient?.days7[alertClient.days7.length - 1];
    const alertProtein = alertToday?.meals.reduce((s, m) => s + m.protein, 0) ?? 0;

    const prClient =
      allClients.find((c) => c.trackedPrs.length > 0) ?? allClients[0] ?? null;
    const latestPr = prClient?.trackedPrs[0] ?? null;
    const latestWorkout = prClient?.days7
      .slice()
      .reverse()
      .find((d) => Boolean(d.workout))?.workout;

    return {
      alertClient,
      alertProtein,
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

  const handleCopyCode = () => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(inviteCode).catch(() => {});
    }
    setChipCopied(true);
    showToast(`Copied invite code ${inviteCode}`);
    window.setTimeout(() => setChipCopied(false), 1500);
  };

  const handleMarkReviewed = (clientId: string) => {
    if (clientId === 'c-live-user') {
      showToast('Live App Client marked reviewed');
      return;
    }
    setWorkspace((prev) => ({
      ...prev,
      rosterClients: prev.rosterClients.map((c) =>
        c.id === clientId ? { ...c, status: 'ontrack', statusLabel: 'On Track' } : c
      ),
    }));
    showToast('Client marked On Track');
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
    if (clientId === 'c-live-user') {
      setWorkspace((prev) => ({ ...prev, liveClientCoachNote: text }));
      showToast('Note sent to live client');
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

  const handleSaveNewPlan = (newPlan: CoachPlanTemplate, assignClientId?: string) => {
    setWorkspace((prev) => ({
      ...prev,
      plans: [newPlan, ...prev.plans],
    }));
    if (assignClientId) {
      handleAssignPlanToClient(newPlan, assignClientId);
    }
    setPlanBuilderMode(null);
    setActiveTab('plans');
    setSelectedPlanId(newPlan.id);
    showToast(`Saved ${newPlan.name}`);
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
          onCopyCode={handleCopyCode}
          onQuickNewPlan={() => setPlanBuilderMode('ai')}
        />
        <CoachPlanBuilderPage
          initialMode={planBuilderMode}
          clients={allClients}
          onBack={() => setPlanBuilderMode(null)}
          onSavePlan={handleSaveNewPlan}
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
          onCopyCode={handleCopyCode}
          onQuickNewPlan={() => {
            setSelectedClientId(null);
            setPlanBuilderMode('ai');
          }}
        />
        <CoachClientDetailView
          client={selectedClient}
          coachName={coachDisplayName}
          onBack={() => setSelectedClientId(null)}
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
          onCopyCode={handleCopyCode}
          onQuickNewPlan={() => {
            setSelectedPlanId(null);
            setPlanBuilderMode('ai');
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

  return (
    <div className="min-h-[100svh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col lg:pl-64 overflow-x-clip">
      <CoachSidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        reviewCount={rosterMetrics.review}
        inviteCode={inviteCode}
        onCopyCode={handleCopyCode}
        onQuickNewPlan={() => setPlanBuilderMode('manual')}
      />

      <div className="w-full max-w-md lg:max-w-5xl mx-auto flex-1 flex flex-col">
        {/* Sticky App Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-5 lg:px-8 pt-3.5 pb-2.5 flex items-center justify-between gap-2 border-b border-outline-variant/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <CalothrixLogo className="w-8 h-8 shrink-0 lg:hidden" />
            <div className="flex flex-col min-w-0">
              <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                {activeTab === 'clients'
                  ? 'Coach Hub'
                  : activeTab === 'plans'
                  ? 'Plan Library'
                  : activeTab === 'checkins'
                  ? 'Client Reviews'
                  : 'Trainer Portal'}
              </span>
              <h1 className="font-headline text-[19px] sm:text-xl font-bold leading-tight tracking-[-0.2px] text-on-surface truncate">
                {activeTab === 'clients'
                  ? `${greeting}, ${coachDisplayName}`
                  : activeTab === 'plans'
                  ? 'Coaching Plans'
                  : activeTab === 'checkins'
                  ? 'Check-ins & Alerts'
                  : 'Coach Profile'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyCode}
              aria-label={`Copy trainer invite code ${inviteCode}`}
              className="inline-flex items-center gap-1.5 min-h-9 px-3 py-1.5 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
            >
              <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                {inviteCode}
              </span>
              {chipCopied ? (
                <Check className="w-3.5 h-3.5 text-brand-green" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-on-surface-variant" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        {/* CLIENTS TAB (COACH HUB - Screen 1) */}
        {activeTab === 'clients' && (
          <main className="flex-1 px-5 lg:px-8 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-10 flex flex-col gap-4">
            {/* Summary KPI Strip */}
            <section aria-label="Coaching summary" className="grid grid-cols-3 gap-2.5 items-stretch">
              <div className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-3.5 flex flex-col justify-between gap-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    Active
                  </span>
                  <span className="font-label text-[11px] font-semibold text-brand-green tabular-nums">
                    +1
                  </span>
                </div>
                <span className="font-headline text-xl font-bold text-on-surface tabular-nums leading-tight">
                  {rosterMetrics.all}
                </span>
              </div>

              <div className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-3.5 flex flex-col justify-between gap-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    Adherence
                  </span>
                  <TrendingUp className="w-3.5 h-3.5 text-brand-green" aria-hidden="true" />
                </div>
                <span className="font-headline text-xl font-bold text-brand-green tabular-nums leading-tight">
                  {rosterMetrics.avgAdherence}%
                </span>
              </div>

              <button
                type="button"
                onClick={() => setActiveTab('checkins')}
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-3.5 flex flex-col justify-between gap-1.5 text-left hover:bg-surface-container-low/60 active:scale-[0.98] transition-all"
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
                    View all
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                  {hubHighlights.alertClient && (
                    <button
                      type="button"
                      onClick={() => setSelectedClientId(hubHighlights.alertClient!.id)}
                      className="w-full text-left rounded-2xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] px-3.5 py-2.5 flex items-center justify-between gap-2.5 hover:bg-surface-container-low/60 active:scale-[0.99] transition-all"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-full bg-brand-coral/15 text-brand-coral flex items-center justify-center shrink-0">
                          <AlertCircle className="w-4 h-4" aria-hidden="true" />
                        </span>
                        <div className="flex flex-col min-w-0">
                          <span className="font-label text-xs font-semibold text-on-surface truncate">
                            {hubHighlights.alertClient.name} · Protein under target
                          </span>
                          <span className="font-label text-[11px] text-on-surface-variant tabular-nums truncate">
                            {hubHighlights.alertProtein}g / {hubHighlights.alertClient.proteinTarget}g P · Check-in due
                          </span>
                        </div>
                      </div>
                      <span className="font-label text-xs font-semibold text-brand-coral shrink-0">
                        Alert
                      </span>
                    </button>
                  )}

                  {hubHighlights.prClient && (
                    <button
                      type="button"
                      onClick={() => setSelectedClientId(hubHighlights.prClient!.id)}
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
                    placeholder="Search clients..."
                    aria-label="Search clients"
                    className="w-full min-h-11 pl-10 pr-4 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface font-body text-sm placeholder:text-on-surface-variant/70 focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-colors"
                  />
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
              </div>
            </section>

            {/* Today's Roster List */}
            <section aria-label="Client roster" className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-[15px] font-semibold text-on-surface">
                  Today&apos;s Roster
                </h2>
                <span className="font-label text-xs font-medium text-on-surface-variant">
                  Tap to open
                </span>
              </div>

              {filteredClients.length === 0 ? (
                <div className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-6 text-center flex flex-col items-center gap-2">
                  <p className="font-title text-sm font-semibold text-on-surface">
                    No matching clients
                  </p>
                  <p className="font-body text-xs text-on-surface-variant">
                    Try clearing your search or status filter.
                  </p>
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
                        onClick={() => setSelectedClientId(client.id)}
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
          <main className="flex-1 px-5 lg:px-8 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-10 flex flex-col gap-4">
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

                          <p className="rounded-2xl bg-surface-container-low px-3.5 py-2.5 font-body text-xs text-on-surface-variant">
                            {client.lastCheckIn}
                          </p>

                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => setSelectedClientId(client.id)}
                              className="min-h-10 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors"
                            >
                              Open Client
                            </button>
                            <button
                              type="button"
                              onClick={() => handleMarkReviewed(client.id)}
                              className="min-h-10 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary transition-colors"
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
                  return (
                    <button
                      key={client.id}
                      type="button"
                      onClick={() => setSelectedClientId(client.id)}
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
                            {pr ? `${pr.name} (${pr.bestText})` : `${client.currentWeightKg.toFixed(1)} kg`}
                          </span>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
                    </button>
                  );
                })}
              </div>
            </section>
          </main>
        )}

        {/* PLANS TAB */}
        {activeTab === 'plans' && (
          <main className="flex-1 px-5 lg:px-8 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-10 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex flex-col min-w-0">
                <h2 className="font-title text-lg font-semibold text-on-surface">
                  Nutrition &amp; Workout Plans
                </h2>
                <span className="font-body text-xs text-on-surface-variant">
                  Open any plan to edit meals, macros, and 7-day exercises
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPlanBuilderMode('manual')}
                className="inline-flex items-center gap-1.5 min-h-10 px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>New Plan</span>
              </button>
            </div>

            <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2">
              {workspace.plans.map((plan) => (
                <article
                  key={plan.id}
                  onClick={() => setSelectedPlanId(plan.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedPlanId(plan.id);
                    }
                  }}
                  className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3 cursor-pointer hover:bg-surface-container-low/50 active:scale-[0.995] transition-all text-left"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-[16px] font-semibold text-on-surface truncate">
                        {plan.name}
                      </span>
                      <span className="font-body text-xs text-on-surface-variant truncate">
                        {plan.category} · {plan.split}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-label text-xs font-semibold text-on-surface-variant tabular-nums">
                        {plan.assignedClientIds.length} clients
                      </span>
                      <ChevronRight className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
                    </div>
                  </div>

                  <div className="grid grid-cols-4 gap-2 pt-2.5 border-t border-outline-variant/60 text-center tabular-nums">
                    <div className="rounded-2xl bg-surface-container-low py-2 px-1 flex flex-col gap-0.5">
                      <div className="font-mono text-xs font-semibold text-on-surface">
                        {plan.kcal}
                      </div>
                      <div className="font-label text-[10px] text-on-surface-variant">kcal</div>
                    </div>
                    <div className="rounded-2xl bg-surface-container-low py-2 px-1 flex flex-col gap-0.5">
                      <div className="font-mono text-xs font-semibold text-on-surface">
                        {plan.protein}g
                      </div>
                      <div className="font-label text-[10px] text-brand-green font-medium">
                        Protein
                      </div>
                    </div>
                    <div className="rounded-2xl bg-surface-container-low py-2 px-1 flex flex-col gap-0.5">
                      <div className="font-mono text-xs font-semibold text-on-surface">
                        {plan.carbs}g
                      </div>
                      <div className="font-label text-[10px] text-brand-coral font-medium">
                        Carbs
                      </div>
                    </div>
                    <div className="rounded-2xl bg-surface-container-low py-2 px-1 flex flex-col gap-0.5">
                      <div className="font-mono text-xs font-semibold text-on-surface">
                        {plan.fat}g
                      </div>
                      <div className="font-label text-[10px] text-brand-blue font-medium">
                        Fat
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-on-surface-variant pt-1">
                    <span>
                      {plan.prescribedMeals.length} prescribed meals · {plan.daysPerWeek}-day training split
                    </span>
                    <span className="font-label font-semibold text-primary">Open Plan</span>
                  </div>
                </article>
              ))}
            </div>
          </main>
        )}

        {/* PROFILE TAB */}
        {activeTab === 'profile' && (
          <main className="flex-1 px-5 lg:px-8 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-10 flex flex-col gap-4">
            <section className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-2xl bg-primary text-on-primary font-title text-lg font-semibold flex items-center justify-center shrink-0 overflow-hidden">
                {userProfile.avatarUrl && userProfile.avatarUrl.startsWith('data:') ? (
                  <img
                    src={userProfile.avatarUrl}
                    alt={userProfile.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  coachInitials
                )}
              </div>
              <div className="flex flex-col min-w-0 flex-1">
                <span className="font-title text-base font-semibold text-on-surface truncate">
                  {coachDisplayName}
                </span>
                <span className="font-body text-xs text-on-surface-variant truncate">
                  {userProfile.email || 'coach@calothrix.app'} · Coach Account
                </span>
              </div>
            </section>

            <section className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="font-title text-[16px] font-semibold text-on-surface">
                  Client Invite Code
                </span>
                <span className="font-mono text-sm font-semibold text-on-surface tabular-nums">
                  {inviteCode}
                </span>
              </div>
              <p className="font-body text-xs text-on-surface-variant">
                Share this code so clients can link their Calothrix account to your Coach Hub.
              </p>
              <button
                type="button"
                onClick={handleCopyCode}
                className="w-full min-h-11 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface flex items-center justify-center gap-2 hover:bg-surface-container transition-colors"
              >
                <Copy className="w-4 h-4" aria-hidden="true" />
                <span>Copy Invite Code</span>
              </button>
            </section>

            <section className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-xl bg-[#F0F1F4] border border-outline-variant/80 flex items-center justify-center text-primary">
                  <Dumbbell className="w-4 h-4" aria-hidden="true" />
                </span>
                <span className="font-title text-[16px] font-semibold text-on-surface">
                  Coaching Details
                </span>
              </div>

              <div className="flex flex-col gap-2 pt-2 border-t border-outline-variant/60">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-label text-on-surface-variant">Specialties</span>
                  <span className="font-body font-medium text-on-surface text-right">
                    {coachInfo.specialties.join(', ')}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-label text-on-surface-variant">Client Tier</span>
                  <span className="font-body font-medium text-on-surface text-right">
                    {coachInfo.clientVolume}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-label text-on-surface-variant">Verification</span>
                  <span className="inline-flex items-center gap-1 font-label font-semibold text-brand-green">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    {coachInfo.certIssuer ? `${coachInfo.certIssuer} · Pending` : 'Pending review'}
                  </span>
                </div>
              </div>
            </section>

            <button
              type="button"
              onClick={signOut}
              className="w-full min-h-12 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-brand-coral font-label text-sm font-semibold flex items-center justify-center gap-2 hover:bg-surface-container-low active:scale-[0.99] transition-all"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </main>
        )}
      </div>

      {/* Floating 5-Slot Bottom Coach Navigation (Centered + Button in Slot 3) */}
      <CoachBottomNav
        activeTab={activeTab}
        reviewCount={rosterMetrics.review}
        onSelectTab={setActiveTab}
        onQuickCreate={() => setQuickSheetOpen(true)}
      />

      {/* Coach + Quick Action Sheet */}
      <CoachQuickActionSheet
        open={quickSheetOpen}
        inviteCode={inviteCode}
        onClose={() => setQuickSheetOpen(false)}
        onBuildPlanAI={() => setPlanBuilderMode('ai')}
        onBuildPlanManual={() => setPlanBuilderMode('manual')}
        onAddClient={() => setAddClientOpen(true)}
        onOpenPlans={() => setActiveTab('plans')}
        onCopyCode={handleCopyCode}
      />

      {/* Add Client Modal */}
      {addClientOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add new client"
          className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          onClick={() => setAddClientOpen(false)}
        >
          <form
            onSubmit={handleAddClientSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-surface border border-outline-variant p-5 shadow-xl flex flex-col gap-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-title text-lg font-semibold text-on-surface">Add New Client</h3>
              <button
                type="button"
                onClick={() => setAddClientOpen(false)}
                aria-label="Close"
                className="w-9 h-9 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface"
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
                  className="min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="nc-weight" className="font-label text-xs font-semibold text-on-surface">
                  Weight (kg)
                </label>
                <input
                  id="nc-weight"
                  type="number"
                  step="0.1"
                  value={newClientWeight}
                  onChange={(e) => setNewClientWeight(e.target.value)}
                  className="min-h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm tabular-nums outline-none"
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
                className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none"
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
                className="min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none"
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
              className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary transition-colors"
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

        <div className="relative flex items-center justify-center h-full">
          <button
            type="button"
            onClick={onQuickCreate}
            aria-label="Quick create"
            className="absolute -top-7 inline-flex items-center justify-center w-14 h-14 rounded-full bg-primary text-on-primary ring-4 ring-surface shadow-[0_8px_18px_rgba(17,24,39,0.18)] hover:bg-secondary active:scale-95 transition-all duration-100"
          >
            <Plus className="w-7 h-7" aria-hidden="true" />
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
  onCopyCode,
  onQuickNewPlan,
}: {
  activeTab: CoachTab;
  setActiveTab: (tab: CoachTab) => void;
  reviewCount: number;
  inviteCode: string;
  onCopyCode: () => void;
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
          onClick={onCopyCode}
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
          <Copy className="w-4 h-4 text-on-surface-variant shrink-0" aria-hidden="true" />
        </button>
      </div>
    </aside>
  );
}
