import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  ClipboardList,
  Copy,
  Dumbbell,
  Flame,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  X,
} from 'lucide-react';
import { CalothrixLogo } from '../components/Icons';
import { useCalothrix } from '../context/CalothrixContext';

type CoachTab = 'clients' | 'plans' | 'profile';
type ClientFilter = 'all' | 'review' | 'ontrack';

interface CoachClient {
  id: string;
  name: string;
  initials: string;
  avatarTone: 'lime' | 'coral' | 'sky' | 'neutral';
  status: 'ontrack' | 'review' | 'rest';
  statusLabel: string;
  kcalLogged: number;
  kcalTarget: number;
  proteinLogged: number;
  proteinTarget: number;
  carbsTarget: number;
  fatTarget: number;
  planName: string;
  lastCheckIn: string;
  coachNote: string;
}

interface CoachPlanTemplate {
  id: string;
  name: string;
  split: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  assignedCount: number;
}

const AVATAR_TONE_CLASSES: Record<CoachClient['avatarTone'], string> = {
  lime: 'bg-brand-lime/25 border-brand-lime/55 text-on-surface',
  coral: 'bg-brand-coral/15 border-brand-coral/40 text-on-surface',
  sky: 'bg-water-tint border-brand-sky/45 text-brand-blue',
  neutral: 'bg-[#F0F1F4] border-outline-variant/80 text-primary',
};

const INITIAL_CLIENTS: CoachClient[] = [
  {
    id: 'c-darshan',
    name: 'Darshan Patel',
    initials: 'DP',
    avatarTone: 'lime',
    status: 'ontrack',
    statusLabel: 'On Track',
    kcalLogged: 1620,
    kcalTarget: 1850,
    proteinLogged: 138,
    proteinTarget: 165,
    carbsTarget: 185,
    fatTarget: 55,
    planName: 'Lean Cut · 4x PPL',
    lastCheckIn: 'Logged lunch & morning weigh-in (71.8 kg)',
    coachNote: 'Keep protein above 160g on training days.',
  },
  {
    id: 'c-maya',
    name: 'Maya Lin',
    initials: 'ML',
    avatarTone: 'coral',
    status: 'review',
    statusLabel: 'Check-in',
    kcalLogged: 1240,
    kcalTarget: 2100,
    proteinLogged: 92,
    proteinTarget: 150,
    carbsTarget: 230,
    fatTarget: 65,
    planName: 'Balanced Maintenance · 3x Full Body',
    lastCheckIn: 'Requested lighter dinner swaps for busy shifts',
    coachNote: 'Review evening meal flexibility & hydration target.',
  },
  {
    id: 'c-jordan',
    name: 'Jordan Brooks',
    initials: 'JB',
    avatarTone: 'sky',
    status: 'ontrack',
    statusLabel: 'On Track',
    kcalLogged: 2680,
    kcalTarget: 2850,
    proteinLogged: 190,
    proteinTarget: 205,
    carbsTarget: 340,
    fatTarget: 75,
    planName: 'Hypertrophy Bulk · 5x Upper/Lower',
    lastCheckIn: 'Hit PR on incline dumbbell press (36 kg × 8)',
    coachNote: 'Great progressive overload this week.',
  },
  {
    id: 'c-priya',
    name: 'Priya Nair',
    initials: 'PN',
    avatarTone: 'neutral',
    status: 'rest',
    statusLabel: 'Rest Day',
    kcalLogged: 1530,
    kcalTarget: 1950,
    proteinLogged: 118,
    proteinTarget: 145,
    carbsTarget: 205,
    fatTarget: 60,
    planName: 'Athletic Conditioning · 4x Hybrid',
    lastCheckIn: 'Active recovery walk · 8,400 steps',
    coachNote: 'Solid recovery day adherence.',
  },
];

const INITIAL_PLANS: CoachPlanTemplate[] = [
  {
    id: 'p-cut',
    name: 'Lean Cut',
    split: '4x Push / Pull / Legs',
    kcal: 1850,
    protein: 165,
    carbs: 185,
    fat: 55,
    assignedCount: 5,
  },
  {
    id: 'p-bulk',
    name: 'Hypertrophy Bulk',
    split: '5x Upper / Lower',
    kcal: 2850,
    protein: 205,
    carbs: 340,
    fat: 75,
    assignedCount: 4,
  },
  {
    id: 'p-maint',
    name: 'Balanced Maintenance',
    split: '3x Full Body',
    kcal: 2100,
    protein: 150,
    carbs: 230,
    fat: 65,
    assignedCount: 3,
  },
  {
    id: 'p-athletic',
    name: 'Athletic Conditioning',
    split: '4x AI Hybrid Split',
    kcal: 2340,
    protein: 175,
    carbs: 260,
    fat: 68,
    assignedCount: 2,
  },
];

function StatusPill({
  status,
  label,
}: {
  status: CoachClient['status'];
  label: string;
}) {
  const pillStyle =
    status === 'review'
      ? 'bg-brand-coral/15 border-brand-coral/40 text-on-surface'
      : status === 'ontrack'
      ? 'bg-brand-lime/25 border-brand-lime/60 text-on-surface'
      : 'bg-surface-container-low border-outline-variant text-on-surface-variant';

  const dotStyle =
    status === 'review'
      ? 'bg-brand-coral'
      : status === 'ontrack'
      ? 'bg-brand-green'
      : 'bg-outline';

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-label text-[11px] font-semibold shrink-0 ${pillStyle}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotStyle}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function CoachDashboardPage() {
  const { userProfile, coachInfo, showToast, signOut } = useCalothrix();

  const [activeTab, setActiveTab] = useState<CoachTab>('clients');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ClientFilter>('all');
  const [chipCopied, setChipCopied] = useState(false);

  const [clients, setClients] = useState<CoachClient[]>(INITIAL_CLIENTS);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);

  // Client detail edit state
  const [editKcal, setEditKcal] = useState('');
  const [editProtein, setEditProtein] = useState('');
  const [editCarbs, setEditCarbs] = useState('');
  const [editFat, setEditFat] = useState('');
  const [editNote, setEditNote] = useState('');

  // Plans state
  const [plans, setPlans] = useState<CoachPlanTemplate[]>(INITIAL_PLANS);
  const [createPlanOpen, setCreatePlanOpen] = useState(false);
  const [newPlanName, setNewPlanName] = useState('');
  const [newPlanSplit, setNewPlanSplit] = useState('4x Push / Pull / Legs');
  const [newPlanKcal, setNewPlanKcal] = useState('2200');
  const [newPlanProtein, setNewPlanProtein] = useState('170');
  const [assigningPlan, setAssigningPlan] = useState<CoachPlanTemplate | null>(null);

  const inviteCode = coachInfo.inviteCode || 'COACH-AR26';

  const coachInitials = useMemo(() => {
    const parts = (userProfile.name || 'Alex Rivera').trim().split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return (parts[0]?.slice(0, 2) || 'AR').toUpperCase();
  }, [userProfile.name]);

  const counts = useMemo(() => {
    const review = clients.filter((c) => c.status === 'review').length;
    const onTrack = clients.filter((c) => c.status !== 'review').length;
    return { all: clients.length, review, onTrack };
  }, [clients]);

  const filteredClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return clients.filter((client) => {
      const matchesFilter =
        statusFilter === 'all' ||
        (statusFilter === 'review' && client.status === 'review') ||
        (statusFilter === 'ontrack' && client.status !== 'review');
      const matchesQuery =
        !q ||
        client.name.toLowerCase().includes(q) ||
        client.planName.toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [clients, searchQuery, statusFilter]);

  const selectedClient = useMemo(
    () => clients.find((c) => c.id === selectedClientId) ?? null,
    [clients, selectedClientId]
  );

  const handleCopyCode = () => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(inviteCode).catch(() => {});
    }
    setChipCopied(true);
    showToast(`Copied invite code ${inviteCode}`);
    window.setTimeout(() => setChipCopied(false), 1500);
  };

  const openClientDetail = (client: CoachClient) => {
    setSelectedClientId(client.id);
    setEditKcal(String(client.kcalTarget));
    setEditProtein(String(client.proteinTarget));
    setEditCarbs(String(client.carbsTarget));
    setEditFat(String(client.fatTarget));
    setEditNote(client.coachNote);
  };

  const handleSaveClientTargets = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient) return;
    const kcal = Math.max(1000, Number(editKcal) || selectedClient.kcalTarget);
    const protein = Math.max(40, Number(editProtein) || selectedClient.proteinTarget);
    const carbs = Math.max(40, Number(editCarbs) || selectedClient.carbsTarget);
    const fat = Math.max(20, Number(editFat) || selectedClient.fatTarget);

    setClients((prev) =>
      prev.map((c) =>
        c.id === selectedClient.id
          ? {
              ...c,
              kcalTarget: kcal,
              proteinTarget: protein,
              carbsTarget: carbs,
              fatTarget: fat,
              coachNote: editNote.trim() || c.coachNote,
              status: c.status === 'review' ? 'ontrack' : c.status,
              statusLabel: c.status === 'review' ? 'On Track' : c.statusLabel,
            }
          : c
      )
    );
    showToast(`Updated targets for ${selectedClient.name}`);
    setSelectedClientId(null);
  };

  const handleMarkReviewed = (client: CoachClient) => {
    setClients((prev) =>
      prev.map((c) =>
        c.id === client.id
          ? { ...c, status: 'ontrack', statusLabel: 'On Track' }
          : c
      )
    );
    showToast(`Marked ${client.name} as On Track`);
  };

  const handleCreatePlan = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newPlanName.trim();
    if (!title) return;
    const kcal = Math.max(1200, Number(newPlanKcal) || 2200);
    const protein = Math.max(50, Number(newPlanProtein) || 170);
    const fat = Math.round((kcal * 0.25) / 9);
    const carbs = Math.max(60, Math.round((kcal - protein * 4 - fat * 9) / 4));

    const created: CoachPlanTemplate = {
      id: `p-${Date.now()}`,
      name: title,
      split: newPlanSplit.trim() || '4x Custom Split',
      kcal,
      protein,
      carbs,
      fat,
      assignedCount: 0,
    };
    setPlans((prev) => [created, ...prev]);
    setNewPlanName('');
    setCreatePlanOpen(false);
    showToast(`Created ${title} plan`);
  };

  const handleAssignPlanToClient = (plan: CoachPlanTemplate, clientId: string) => {
    const targetClient = clients.find((c) => c.id === clientId);
    if (!targetClient) return;
    setClients((prev) =>
      prev.map((c) =>
        c.id === clientId
          ? {
              ...c,
              kcalTarget: plan.kcal,
              proteinTarget: plan.protein,
              carbsTarget: plan.carbs,
              fatTarget: plan.fat,
              planName: `${plan.name} · ${plan.split}`,
              status: c.status === 'review' ? 'ontrack' : c.status,
              statusLabel: c.status === 'review' ? 'On Track' : c.statusLabel,
            }
          : c
      )
    );
    setPlans((prev) =>
      prev.map((p) => (p.id === plan.id ? { ...p, assignedCount: p.assignedCount + 1 } : p))
    );
    setAssigningPlan(null);
    showToast(`Assigned ${plan.name} to ${targetClient.name}`);
  };

  // Client Detail Sub-View
  if (selectedClient && activeTab === 'clients') {
    const kcalPct = Math.min(100, Math.round((selectedClient.kcalLogged / selectedClient.kcalTarget) * 100));
    const proteinPct = Math.min(
      100,
      Math.round((selectedClient.proteinLogged / selectedClient.proteinTarget) * 100)
    );

    return (
      <div className="min-h-[100svh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col lg:pl-64">
        <CoachSidebar
          activeTab={activeTab}
          setActiveTab={(tab) => {
            setSelectedClientId(null);
            setActiveTab(tab);
          }}
          inviteCode={inviteCode}
          onCopyCode={handleCopyCode}
          onQuickNewPlan={() => {
            setSelectedClientId(null);
            setActiveTab('plans');
            setCreatePlanOpen(true);
          }}
        />

        <div className="w-full max-w-md lg:max-w-3xl mx-auto flex-1 flex flex-col">
          <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-5 pt-4 pb-3 flex items-center justify-between gap-3 border-b border-outline-variant/60">
            <button
              type="button"
              onClick={() => setSelectedClientId(null)}
              aria-label="Back to clients"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface border border-outline-variant/80 text-on-surface shadow-[0_1px_3px_rgba(20,22,25,0.04)] hover:bg-surface-container-low active:scale-95 transition-all"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <h1 className="font-title text-lg font-semibold text-on-surface truncate">
              {selectedClient.name}
            </h1>
            <StatusPill status={selectedClient.status} label={selectedClient.statusLabel} />
          </header>

          <main className="flex-1 px-5 pt-4 pb-8 lg:pb-10 flex flex-col gap-4">
            {/* Client Overview Card */}
            <section className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-12 h-12 rounded-2xl border ${AVATAR_TONE_CLASSES[selectedClient.avatarTone]} font-title text-base font-semibold flex items-center justify-center shrink-0`}
                  >
                    {selectedClient.initials}
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-base font-semibold text-on-surface truncate">
                      {selectedClient.name}
                    </span>
                    <span className="font-body text-xs text-on-surface-variant truncate">
                      {selectedClient.planName}
                    </span>
                  </div>
                </div>
                {selectedClient.status === 'review' && (
                  <button
                    type="button"
                    onClick={() => handleMarkReviewed(selectedClient)}
                    className="px-3.5 py-1.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold shrink-0 hover:bg-secondary active:scale-95 transition-all"
                  >
                    Mark Reviewed
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2.5 border-t border-outline-variant/60">
                <div className="rounded-2xl bg-surface-container-low p-3 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      Calories
                    </span>
                    <Flame className="w-3.5 h-3.5 text-primary fill-primary" aria-hidden="true" />
                  </div>
                  <span className="font-headline text-base font-bold text-on-surface tabular-nums">
                    {selectedClient.kcalLogged.toLocaleString()} /{' '}
                    {selectedClient.kcalTarget.toLocaleString()}
                  </span>
                  <div className="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand-lime transition-all"
                      style={{ width: `${kcalPct}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-2xl bg-surface-container-low p-3 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      Protein
                    </span>
                    <span className="font-label text-[11px] font-semibold text-on-surface-variant tabular-nums">
                      {proteinPct}%
                    </span>
                  </div>
                  <span className="font-headline text-base font-bold text-on-surface tabular-nums">
                    {selectedClient.proteinLogged}g / {selectedClient.proteinTarget}g
                  </span>
                  <div className="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
                    <div
                      className="h-full rounded-full bg-brand-lime transition-all"
                      style={{ width: `${proteinPct}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-brand-lime/15 border border-brand-lime/40 px-3.5 py-2.5 flex items-start gap-2.5">
                <Flame className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-[11px] font-semibold text-on-surface">
                    Latest Update
                  </span>
                  <span className="font-body text-xs text-on-surface-variant">
                    {selectedClient.lastCheckIn}
                  </span>
                </div>
              </div>
            </section>

            {/* Edit Targets Form */}
            <form
              onSubmit={handleSaveClientTargets}
              className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-4"
            >
              <h2 className="font-title text-[16px] font-semibold text-on-surface">
                Assign Nutrition Targets
              </h2>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="client-kcal"
                    className="font-label text-xs font-semibold text-on-surface-variant"
                  >
                    Daily Calories (kcal)
                  </label>
                  <input
                    id="client-kcal"
                    type="number"
                    inputMode="numeric"
                    value={editKcal}
                    onChange={(e) => setEditKcal(e.target.value)}
                    className="w-full min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-on-surface font-mono text-sm tabular-nums focus:bg-surface focus:border-primary outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="client-protein"
                    className="font-label text-xs font-semibold text-on-surface-variant"
                  >
                    Protein (g)
                  </label>
                  <input
                    id="client-protein"
                    type="number"
                    inputMode="numeric"
                    value={editProtein}
                    onChange={(e) => setEditProtein(e.target.value)}
                    className="w-full min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-on-surface font-mono text-sm tabular-nums focus:bg-surface focus:border-primary outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="client-carbs"
                    className="font-label text-xs font-semibold text-on-surface-variant"
                  >
                    Carbs (g)
                  </label>
                  <input
                    id="client-carbs"
                    type="number"
                    inputMode="numeric"
                    value={editCarbs}
                    onChange={(e) => setEditCarbs(e.target.value)}
                    className="w-full min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-on-surface font-mono text-sm tabular-nums focus:bg-surface focus:border-primary outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="client-fat"
                    className="font-label text-xs font-semibold text-on-surface-variant"
                  >
                    Fat (g)
                  </label>
                  <input
                    id="client-fat"
                    type="number"
                    inputMode="numeric"
                    value={editFat}
                    onChange={(e) => setEditFat(e.target.value)}
                    className="w-full min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-on-surface font-mono text-sm tabular-nums focus:bg-surface focus:border-primary outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="client-coach-note"
                  className="font-label text-xs font-semibold text-on-surface-variant"
                >
                  Coach Note
                </label>
                <textarea
                  id="client-coach-note"
                  rows={2}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-low border border-outline-variant text-on-surface font-body text-sm focus:bg-surface focus:border-primary outline-none resize-none"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary active:scale-[0.99] transition-all"
              >
                Save Targets &amp; Send Note
              </button>
            </form>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100svh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col lg:pl-64 overflow-x-clip">
      {/* Desktop Sidebar */}
      <CoachSidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        inviteCode={inviteCode}
        onCopyCode={handleCopyCode}
        onQuickNewPlan={() => {
          setActiveTab('plans');
          setCreatePlanOpen(true);
        }}
      />

      <div className="w-full max-w-md lg:max-w-4xl mx-auto flex-1 flex flex-col">
        {/* Sticky Top Header (Matches TodayPage Header Pattern) */}
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-5 lg:px-8 pt-4 pb-2.5 flex items-center justify-between gap-2 border-b border-outline-variant/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <CalothrixLogo className="w-7 h-7 shrink-0 lg:hidden" />
            <div className="flex flex-col min-w-0">
              <span className="font-label text-[11px] font-medium text-on-surface-variant">
                Trainer Portal
              </span>
              <h1 className="font-headline text-2xl font-bold leading-[28px] tracking-[-0.25px] text-on-surface truncate">
                {activeTab === 'clients'
                  ? 'Coach Hub'
                  : activeTab === 'plans'
                  ? 'Coaching Plans'
                  : 'Coach Profile'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyCode}
              aria-label={`Copy trainer invite code ${inviteCode}`}
              className="inline-flex items-center gap-1.5 min-h-10 px-3 py-1.5 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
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

            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              aria-label="Coach profile and settings"
              className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface hover:bg-surface-container-low overflow-hidden transition-colors"
            >
              {userProfile.avatarUrl && userProfile.avatarUrl.startsWith('data:') ? (
                <img
                  src={userProfile.avatarUrl}
                  alt={userProfile.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-5 h-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        {/* Main Content */}
        {activeTab === 'clients' && (
          <main className="flex-1 px-5 lg:px-8 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-10 flex flex-col gap-4">
            {/* Summary KPI Row (Calothrix Card + Soft Icon Tint Pattern) */}
            <section aria-label="Coaching summary" className="grid grid-cols-3 gap-2.5 items-stretch">
              <div className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-3.5 flex flex-col justify-between gap-2">
                <span className="w-8 h-8 rounded-xl bg-[#F0F1F4] border border-outline-variant/80 flex items-center justify-center text-primary">
                  <Users className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="flex flex-col">
                  <span className="font-headline text-xl font-bold text-on-surface tabular-nums leading-tight">
                    14
                  </span>
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    Clients
                  </span>
                </div>
              </div>

              <div className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-3.5 flex flex-col justify-between gap-2">
                <span className="w-8 h-8 rounded-xl bg-brand-lime/20 border border-brand-lime/50 flex items-center justify-center text-brand-green">
                  <Flame className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="flex flex-col gap-1">
                  <span className="font-headline text-xl font-bold text-on-surface tabular-nums leading-tight">
                    86%
                  </span>
                  <div className="w-full h-1 rounded-full bg-surface-container-high overflow-hidden">
                    <div className="h-full rounded-full bg-brand-lime" style={{ width: '86%' }} />
                  </div>
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    Adherence
                  </span>
                </div>
              </div>

              <div className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-3.5 flex flex-col justify-between gap-2">
                <span className="w-8 h-8 rounded-xl bg-water-tint border border-brand-sky/40 flex items-center justify-center text-brand-blue">
                  <ClipboardList className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="flex flex-col">
                  <span className="font-headline text-xl font-bold text-on-surface tabular-nums leading-tight">
                    {counts.review + 2}
                  </span>
                  <span className="font-label text-[11px] font-medium text-on-surface-variant">
                    Check-ins
                  </span>
                </div>
              </div>
            </section>

            {/* Search & Filter Chips */}
            <section aria-label="Filter clients" className="flex flex-col gap-2.5">
              <div className="relative flex items-center">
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
                  className={`min-h-9 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 transition-colors ${
                    statusFilter === 'all'
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface border border-outline-variant/80 text-on-surface-variant hover:bg-surface-container-low'
                  }`}
                >
                  All ({counts.all})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === 'review'}
                  onClick={() => setStatusFilter('review')}
                  className={`min-h-9 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 transition-colors ${
                    statusFilter === 'review'
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface border border-outline-variant/80 text-on-surface-variant hover:bg-surface-container-low'
                  }`}
                >
                  Needs Check-in ({counts.review})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={statusFilter === 'ontrack'}
                  onClick={() => setStatusFilter('ontrack')}
                  className={`min-h-9 px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 transition-colors ${
                    statusFilter === 'ontrack'
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface border border-outline-variant/80 text-on-surface-variant hover:bg-surface-container-low'
                  }`}
                >
                  On Track ({counts.onTrack})
                </button>
              </div>
            </section>

            {/* Client Roster List */}
            <section aria-label="Client roster" className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-title text-lg font-semibold text-on-surface">Clients</h2>
                <span className="font-label text-xs font-medium text-on-surface-variant">
                  Updated today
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
                  {filteredClients.map((client) => (
                    <button
                      key={client.id}
                      type="button"
                      onClick={() => openClientDetail(client)}
                      className="w-full rounded-2xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-surface-container-low/60 active:scale-[0.99] transition-all duration-100"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-11 h-11 rounded-xl border ${AVATAR_TONE_CLASSES[client.avatarTone]} font-title text-[15px] font-semibold flex items-center justify-center shrink-0`}
                        >
                          {client.initials}
                        </div>
                        <div className="flex flex-col min-w-0">
                          <span className="font-title text-[16px] font-semibold text-on-surface leading-tight truncate">
                            {client.name}
                          </span>
                          <span className="font-body text-xs text-on-surface-variant tabular-nums truncate mt-0.5">
                            {client.status === 'rest'
                              ? `${client.kcalLogged.toLocaleString()} / ${client.kcalTarget.toLocaleString()} kcal · Rest Day`
                              : `${client.kcalLogged.toLocaleString()} / ${client.kcalTarget.toLocaleString()} kcal · ${client.proteinLogged}g P`}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <StatusPill status={client.status} label={client.statusLabel} />
                        <ChevronRight
                          className="w-4 h-4 text-on-surface-variant"
                          aria-hidden="true"
                        />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </main>
        )}

        {activeTab === 'plans' && (
          <main className="flex-1 px-5 lg:px-8 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-10 flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex flex-col">
                <h2 className="font-title text-lg font-semibold text-on-surface">
                  Program &amp; Macro Templates
                </h2>
                <span className="font-body text-xs text-on-surface-variant">
                  Assign tailored macro targets and training splits to your roster
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCreatePlanOpen(true)}
                className="inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all shrink-0"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>New Plan</span>
              </button>
            </div>

            <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-2">
              {plans.map((plan) => (
                <article
                  key={plan.id}
                  className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col">
                      <span className="font-title text-[16px] font-semibold text-on-surface">
                        {plan.name}
                      </span>
                      <span className="font-body text-xs text-on-surface-variant">
                        {plan.split}
                      </span>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-brand-lime/20 border border-brand-lime/50 font-label text-[11px] font-semibold text-on-surface tabular-nums shrink-0">
                      {plan.assignedCount} {plan.assignedCount === 1 ? 'client' : 'clients'}
                    </span>
                  </div>

                  <div className="grid grid-cols-4 gap-2 pt-2.5 border-t border-outline-variant/60 text-center">
                    <div className="rounded-2xl bg-surface-container-low py-2 px-1 flex flex-col gap-0.5">
                      <div className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                        {plan.kcal}
                      </div>
                      <div className="font-label text-[10px] text-on-surface-variant">kcal</div>
                    </div>
                    <div className="rounded-2xl bg-surface-container-low py-2 px-1 flex flex-col gap-0.5">
                      <div className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                        {plan.protein}g
                      </div>
                      <div className="font-label text-[10px] text-brand-green font-medium">
                        Protein
                      </div>
                    </div>
                    <div className="rounded-2xl bg-surface-container-low py-2 px-1 flex flex-col gap-0.5">
                      <div className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                        {plan.carbs}g
                      </div>
                      <div className="font-label text-[10px] text-brand-coral font-medium">
                        Carbs
                      </div>
                    </div>
                    <div className="rounded-2xl bg-surface-container-low py-2 px-1 flex flex-col gap-0.5">
                      <div className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                        {plan.fat}g
                      </div>
                      <div className="font-label text-[10px] text-brand-blue font-medium">
                        Fat
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setAssigningPlan(plan)}
                    className="w-full min-h-10 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors"
                  >
                    Assign to Client
                  </button>
                </article>
              ))}
            </div>
          </main>
        )}

        {activeTab === 'profile' && (
          <main className="flex-1 px-5 lg:px-8 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-10 flex flex-col gap-4">
            {/* Coach Profile Card */}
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
                  {userProfile.name || 'Alex Rivera'}
                </span>
                <span className="font-body text-xs text-on-surface-variant truncate">
                  {userProfile.email || 'coach@calothrix.app'}
                </span>
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-brand-lime/25 border border-brand-lime/55 text-on-surface font-label text-[11px] font-semibold">
                    <Sparkles className="w-3 h-3 text-brand-green" aria-hidden="true" />
                    Coach Account
                  </span>
                </div>
              </div>
            </section>

            {/* Coach Invite Code Card */}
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

            {/* Coaching Credentials */}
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

      {/* Floating Bottom Coach Navigation (Matches Calothrix BottomNav Pattern) */}
      <CoachBottomNav
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onQuickCreate={() => {
          setActiveTab('plans');
          setCreatePlanOpen(true);
        }}
      />

      {/* Create Plan Modal */}
      {createPlanOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create coaching plan"
          className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          onClick={() => setCreatePlanOpen(false)}
        >
          <form
            onSubmit={handleCreatePlan}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-surface border border-outline-variant p-5 shadow-xl flex flex-col gap-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-title text-lg font-semibold text-on-surface">New Coaching Plan</h3>
              <button
                type="button"
                onClick={() => setCreatePlanOpen(false)}
                aria-label="Close"
                className="w-9 h-9 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="new-plan-name" className="font-label text-xs font-semibold text-on-surface">
                Plan Name
              </label>
              <input
                id="new-plan-name"
                type="text"
                required
                placeholder="e.g. Summer Shred"
                value={newPlanName}
                onChange={(e) => setNewPlanName(e.target.value)}
                className="w-full min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="new-plan-split" className="font-label text-xs font-semibold text-on-surface">
                Workout Split
              </label>
              <input
                id="new-plan-split"
                type="text"
                value={newPlanSplit}
                onChange={(e) => setNewPlanSplit(e.target.value)}
                className="w-full min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="new-plan-kcal" className="font-label text-xs font-semibold text-on-surface">
                  Calories (kcal)
                </label>
                <input
                  id="new-plan-kcal"
                  type="number"
                  inputMode="numeric"
                  value={newPlanKcal}
                  onChange={(e) => setNewPlanKcal(e.target.value)}
                  className="w-full min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="new-plan-protein" className="font-label text-xs font-semibold text-on-surface">
                  Protein (g)
                </label>
                <input
                  id="new-plan-protein"
                  type="number"
                  inputMode="numeric"
                  value={newPlanProtein}
                  onChange={(e) => setNewPlanProtein(e.target.value)}
                  className="w-full min-h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary transition-colors"
            >
              Create Plan
            </button>
          </form>
        </div>
      )}

      {/* Assign Plan Modal */}
      {assigningPlan && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Assign ${assigningPlan.name}`}
          className="fixed inset-0 z-50 bg-primary/40 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
          onClick={() => setAssigningPlan(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-surface border border-outline-variant p-5 shadow-xl flex flex-col gap-3"
          >
            <div className="flex items-center justify-between">
              <div className="flex flex-col">
                <h3 className="font-title text-lg font-semibold text-on-surface">
                  Assign {assigningPlan.name}
                </h3>
                <span className="font-body text-xs text-on-surface-variant">
                  {assigningPlan.kcal} kcal · {assigningPlan.protein}g P
                </span>
              </div>
              <button
                type="button"
                onClick={() => setAssigningPlan(null)}
                aria-label="Close"
                className="w-9 h-9 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-2">
              {clients.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleAssignPlanToClient(assigningPlan, c.id)}
                  className="w-full min-h-12 px-3.5 py-2.5 rounded-2xl bg-surface-container-low border border-outline-variant flex items-center justify-between text-left hover:bg-surface-container transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-xl border ${AVATAR_TONE_CLASSES[c.avatarTone]} font-label text-xs font-semibold flex items-center justify-center shrink-0`}
                    >
                      {c.initials}
                    </span>
                    <span className="font-title text-sm font-semibold text-on-surface truncate">
                      {c.name}
                    </span>
                  </div>
                  <span className="font-label text-xs font-semibold text-primary shrink-0">
                    Assign
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CoachBottomNav({
  activeTab,
  onSelectTab,
  onQuickCreate,
}: {
  activeTab: CoachTab;
  onSelectTab: (tab: CoachTab) => void;
  onQuickCreate: () => void;
}) {
  return (
    <nav
      aria-label="Trainer navigation"
      className="lg:hidden fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 w-full max-w-md z-20 px-5 pointer-events-none"
    >
      <div className="pointer-events-auto relative grid grid-cols-4 items-center p-1.5 rounded-full bg-surface/95 backdrop-blur-md border border-outline-variant shadow-[0_8px_24px_rgba(17,24,39,0.08)]">
        <button
          type="button"
          onClick={() => onSelectTab('clients')}
          aria-current={activeTab === 'clients' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center py-1.5 px-2 rounded-full transition-colors duration-100 min-h-[44px] ${
            activeTab === 'clients'
              ? 'bg-surface-container text-on-surface'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <Users className="w-[21px] h-[21px] mb-0.5" aria-hidden="true" />
          <span className="font-label text-[11px] font-semibold leading-tight whitespace-nowrap">
            Clients
          </span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('plans')}
          aria-current={activeTab === 'plans' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center py-1.5 px-2 rounded-full transition-colors duration-100 min-h-[44px] ${
            activeTab === 'plans'
              ? 'bg-surface-container text-on-surface'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <ClipboardList className="w-[21px] h-[21px] mb-0.5" aria-hidden="true" />
          <span className="font-label text-[11px] font-semibold leading-tight whitespace-nowrap">
            Plans
          </span>
        </button>

        <div className="relative flex items-center justify-center h-full">
          <button
            type="button"
            onClick={onQuickCreate}
            aria-label="New coaching plan"
            className="absolute -top-7 inline-flex items-center justify-center w-14 h-14 rounded-full bg-on-surface text-surface ring-4 ring-surface shadow-[0_8px_18px_rgba(17,24,39,0.18)] hover:bg-primary hover:text-on-primary active:scale-95 transition-all duration-100"
          >
            <Plus className="w-7 h-7" aria-hidden="true" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onSelectTab('profile')}
          aria-current={activeTab === 'profile' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center py-1.5 px-2 rounded-full transition-colors duration-100 min-h-[44px] ${
            activeTab === 'profile'
              ? 'bg-surface-container text-on-surface'
              : 'text-on-surface-variant hover:text-on-surface'
          }`}
        >
          <User className="w-[21px] h-[21px] mb-0.5" aria-hidden="true" />
          <span className="font-label text-[11px] font-semibold leading-tight whitespace-nowrap">
            Profile
          </span>
        </button>
      </div>
    </nav>
  );
}

function CoachSidebar({
  activeTab,
  setActiveTab,
  inviteCode,
  onCopyCode,
  onQuickNewPlan,
}: {
  activeTab: CoachTab;
  setActiveTab: (tab: CoachTab) => void;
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
          className="w-full py-3 px-4 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all duration-100"
        >
          <Plus className="w-5 h-5" aria-hidden="true" />
          <span>New Plan</span>
        </button>

        <button
          type="button"
          onClick={onCopyCode}
          className="w-full rounded-2xl bg-surface-container-low border border-outline-variant p-3.5 flex items-center justify-between gap-2 hover:bg-surface-container transition-colors"
        >
          <div className="flex flex-col text-left">
            <span className="font-label text-[10px] font-medium text-on-surface-variant uppercase tracking-wider">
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
