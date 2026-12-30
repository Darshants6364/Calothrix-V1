import React, { useEffect, useMemo, useRef, useState } from 'react';
import { openExternalUrlOnNative } from '../utils/openExternalUrl';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Heart,
  Loader2,
  MessageCircle,
  Mic,
  Play,
  Plus,
  PlusCircle,
  QrCode,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  UserMinus,
  UserPlus,
  X,
} from 'lucide-react';
import { apiUrl, isNativeApiMissing } from '../utils/apiUrl';
import { getAuthHeaders } from '../services/accountService';
import { normalizeExternalHttpUrl } from '../utils/recipeMedia';
import { QuickAddView } from '../components/QuickAddView';
import { TrainerAvatar } from '../components/TrainerAvatar';
import { ConnectTrainerView } from '../components/food-library/ConnectTrainerView';
import {
  FoodDetailView,
  type FoodDetailItem,
} from '../components/food-library/FoodDetailView';
import { CoachPublicProfileView } from '../components/nutrition/CoachPublicProfileView';
import { UserMessagesInboxView } from '../components/nutrition/UserMessagesInboxView';
import {
  getInboxReadMap,
  isActiveCoachChatUnread,
  isInquiryUnread,
  isPendingUserApprovalStatus,
  listCoachingInquiries,
  PUBLIC_CATALOG_EVENT,
  getPublicCoachProfile,
  listPublicCoachRecipes,
} from '../services/publicCatalogService';
import { listMessages } from '../services/supabase';
import { isUuid } from '../utils/activityFeed';
import {
  CreateMealView,
  type CreateMealDraft,
  createInitialMealDraft,
} from '../components/food-library/CreateMealView';
import {
  MealScannerModal,
  type ScannerMode,
} from '../components/food-library/MealScannerModal';
import { useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import { COMMON_FOODS } from '../data/foodCatalog';
import type {
  PublicCoachingInquiry,
  PublicCoachProfile,
  PublicCoachRecipe,
} from '../types/coach';
import type {
  FavoriteFood,
  FoodLibraryTab,
  MealComponentItem,
  MealSlot,
  SavedMeal,
  TrainerRecipe,
} from '../types/calothrix';

interface LibraryFood {
  id: string;
  name: string;
  kcal: number;
  serving: string;
  p: number;
  c: number;
  f: number;
  fibre: number;
  verified: boolean;
  brand?: string;
  imageUrl?: string;
  ingredientsSummary?: string;
  prepSteps?: string[];
  youtubeUrl?: string;
  coachId?: string;
  coachName?: string;
  coachInitials?: string;
  coachAvatarUrl?: string;
}

const SLOT_OPTIONS: Array<{ slot: MealSlot; label: string }> = [
  { slot: 'breakfast', label: 'Breakfast' },
  { slot: 'lunch', label: 'Lunch' },
  { slot: 'dinner', label: 'Dinner' },
  { slot: 'snack', label: 'Snacks' },
];

const LIBRARY_TABS: ReadonlyArray<{ tab: FoodLibraryTab; label: string }> = [
  { tab: 0, label: 'All' },
  { tab: 1, label: 'My meals' },
  { tab: 2, label: 'Trainer recipes' },
  { tab: 3, label: 'My favorite' },
];

const ALL_RECENT_FOODS: LibraryFood[] = [
  { id: 'a1', name: 'Banana milkshake', kcal: 390, serving: '1 regular', p: 12, c: 64, f: 9, fibre: 3, verified: true },
  { id: 'a2', name: 'Potato, boiled', kcal: 164, serving: '1 medium', p: 4, c: 37, f: 0, fibre: 3, verified: true },
  { id: 'a3', name: 'Soya chunks', kcal: 173, serving: '50 g', p: 26, c: 16, f: 1, fibre: 6, verified: false },
  { id: 'a4', name: 'Oats', kcal: 369, serving: '1 cup', p: 13, c: 63, f: 6, fibre: 9, verified: false },
  { id: 'a5', name: 'Milk, whole', kcal: 149, serving: '1 cup', p: 8, c: 12, f: 8, fibre: 0, verified: true },
  { id: 'a6', name: 'Ragi mudde', kcal: 236, serving: '65 g', p: 5, c: 49, f: 1, fibre: 4, verified: false },
];

const EMPTY_LIBRARY_STATE: Record<
  Exclude<FoodLibraryTab, 0>,
  {
    searchPlaceholder: string;
    sectionTitle: string;
    imageSrc: string;
    imageAlt: string;
    heading: string;
    body: string;
  }
> = {
  1: {
    searchPlaceholder: 'Search my meals…',
    sectionTitle: 'Your meals',
    imageSrc: '/assets/illustrations/my-meals-empty.png',
    imageAlt: 'Saved meal plate and bowl illustration',
    heading: 'Log your go-to meals faster.',
    body: 'Create and save your favorite meals to log quickly again and again.',
  },
  2: {
    searchPlaceholder: 'Search trainer recipes…',
    sectionTitle: 'Prepared by your trainer',
    imageSrc: '/assets/illustrations/connect-trainer.png',
    imageAlt: 'Connect with your personal trainer illustration',
    heading: 'Connect with your trainer.',
    body: 'Link your account with a trainer to see custom recipes, coach notes, and meal plans prepared for you.',
  },
  3: {
    searchPlaceholder: 'Search favorite foods…',
    sectionTitle: 'Saved favorites',
    imageSrc: '/assets/illustrations/my-favorite-empty.png',
    imageAlt: 'No favorite foods saved yet illustration',
    heading: 'No favorite foods yet.',
    body: 'Save your go-to meals and everyday staples to favorites for instant, one-tap logging in Calothrix.',
  },
};

interface AnalyzedItem {
  name: string;
  serving?: string;
  kcal: number;
  p: number;
  c: number;
  f: number;
  fibre?: number;
}

interface AnalyzedMealMeta {
  summaryName: string;
  serving: string;
  ingredientsSummary?: string;
  fibre: number;
}

interface NutritionHighlight {
  headline: string;
  detail: string;
  kind: 'protein' | 'carbs' | 'fat' | 'balanced';
}

interface PendingLogPayload {
  feedbackId: string;
  itemsSummary: string;
  serving?: string;
  brand?: string;
  imageUrl?: string;
  ingredientsSummary?: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fibre: number;
  clearDescribe?: boolean;
}

function getSlotLabel(slot: MealSlot): string {
  return SLOT_OPTIONS.find((s) => s.slot === slot)?.label ?? 'Breakfast';
}

function getSlotTitle(slot: MealSlot): string {
  const label = getSlotLabel(slot);
  return label === 'Snacks' ? 'Snack' : label;
}

function inferRecipeSlot(recipe: TrainerRecipe): MealSlot {
  if (recipe.slot) return recipe.slot;
  const lower = recipe.tag.toLowerCase();
  if (lower.includes('breakfast') || lower.includes('morning')) return 'breakfast';
  if (lower.includes('dinner')) return 'dinner';
  if (lower.includes('snack')) return 'snack';
  return 'lunch';
}

function getNutritionHighlight(item: {
  kcal: number;
  p: number;
  c: number;
  f: number;
  fibre: number;
}): NutritionHighlight {
  const proteinCals = item.p * 4;
  const carbCals = item.c * 4;
  const fatCals = item.f * 9;
  const totalMacroCals = Math.max(1, proteinCals + carbCals + fatCals);

  const proteinRatio = proteinCals / totalMacroCals;
  const fatRatio = fatCals / totalMacroCals;
  const carbRatio = carbCals / totalMacroCals;

  if (item.p >= 20 || proteinRatio >= 0.34) {
    return {
      headline: 'High protein food!',
      detail:
        item.fibre >= 4
          ? `${item.p}g protein · ${item.fibre}g fibre`
          : `${item.p}g protein · ${item.kcal} kcal`,
      kind: 'protein',
    };
  }

  if (item.f >= 12 || fatRatio >= 0.45) {
    return {
      headline: 'Good fat source!',
      detail:
        item.fibre >= 3
          ? `${item.f}g healthy fat · ${item.fibre}g fibre`
          : `${item.f}g healthy fat · ${item.p}g protein`,
      kind: 'fat',
    };
  }

  if (item.fibre >= 6) {
    return {
      headline: 'High fibre & carbs!',
      detail: `${item.fibre}g fibre · ${item.c}g carbs`,
      kind: 'carbs',
    };
  }

  if (item.c >= 25 || carbRatio >= 0.5) {
    return {
      headline: 'Energy-rich carbs!',
      detail:
        item.p >= 8
          ? `${item.c}g carbs · ${item.p}g protein`
          : `${item.c}g carbs · ${item.f}g fat`,
      kind: 'carbs',
    };
  }

  return {
    headline: 'Balanced nutrition!',
    detail: `${item.p}g protein · ${item.c}g carbs · ${item.f}g fat`,
    kind: 'balanced',
  };
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read audio recording.'));
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}

export function AddFoodPage() {
  const {
    userId,
    userProfile,
    mealModalSlot,
    mealModalMode,
    mealModalTab,
    mealReturnPage,
    closeMealLogger,
    logMeal,
    savedMeals,
    addSavedMeal,
    removeSavedMeal,
    trainerConnected,
    trainerProfile,
    trainerRecipes,
    connectTrainer,
    disconnectTrainer,
    approveTrainer,
    declineTrainerInvite,
    favoriteFoods,
    toggleFavoriteFood,
    removeFavoriteFood,
    isFoodFavorited,
    showToast,
  } = useCalothrix();

  const [subView, setSubView] = useState<'add-food' | 'quick-add' | 'create-meal' | 'connect-trainer' | 'food-detail'>('add-food');
  const [selectedFoodDetail, setSelectedFoodDetail] = useState<FoodDetailItem | null>(null);
  const [publicRecipes, setPublicRecipes] = useState<PublicCoachRecipe[]>([]);
  const [viewingCoachState, setViewingCoachState] = useState<{
    profile: PublicCoachProfile;
    recipes: PublicCoachRecipe[];
    sourceRecipe: PublicCoachRecipe | null;
  } | null>(null);
  const [messagesInboxOpen, setMessagesInboxOpen] = useState(false);
  const [inboxUnreadCount, setInboxUnreadCount] = useState(0);
  const [memberInquiries, setMemberInquiries] = useState<PublicCoachingInquiry[]>([]);
  const [tab2BusyCoachId, setTab2BusyCoachId] = useState<string | null>(null);
  const [mealDraftTarget, setMealDraftTarget] = useState<'create-meal' | null>(null);
  const [createMealDraft, setCreateMealDraft] = useState<CreateMealDraft>(() =>
    createInitialMealDraft(mealModalSlot)
  );
  const [slot, setSlot] = useState<MealSlot | null>(mealModalSlot ?? 'breakfast');
  const [mealMenuOpen, setMealMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<FoodLibraryTab>(mealModalTab);
  const [trainerSlotFilter, setTrainerSlotFilter] = useState<'all' | MealSlot>('all');
  const [query, setQuery] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);

  const [describeOpen, setDescribeOpen] = useState(mealModalMode === 'voice-log');
  const [scannerOpen, setScannerOpen] = useState(
    mealModalMode === 'meal-scan' || mealModalMode === 'barcode-scan'
  );
  const [scannerInitialMode, setScannerInitialMode] = useState<ScannerMode>(
    mealModalMode === 'barcode-scan' ? 'barcode' : 'food'
  );
  const [describeText, setDescribeText] = useState('');
  const [analyzedItems, setAnalyzedItems] = useState<AnalyzedItem[] | null>(null);
  const [analyzedMeta, setAnalyzedMeta] = useState<AnalyzedMealMeta | null>(null);
  const [analyzingVoiceMeal, setAnalyzingVoiceMeal] = useState(false);
  const [recordingVoice, setRecordingVoice] = useState(false);
  const [transcribingVoice, setTranscribingVoice] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const [justLoggedId, setJustLoggedId] = useState<string | null>(null);
  const [foodLoggedVisible, setFoodLoggedVisible] = useState(false);
  const [pendingLog, setPendingLog] = useState<PendingLogPayload | null>(null);
  const [expandedMealId, setExpandedMealId] = useState<string | null>(null);

  const logFeedbackTimerRef = useRef<number | null>(null);
  const mealMenuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const describeBoxRef = useRef<HTMLElement>(null);
  const describeInputRef = useRef<HTMLInputElement>(null);
  const voiceLogBtnRef = useRef<HTMLButtonElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    setSlot(mealModalSlot ?? 'breakfast');
    setActiveTab(mealModalTab);
    setDescribeOpen(mealModalMode === 'voice-log');
    if (mealModalMode === 'meal-scan' || mealModalMode === 'barcode-scan') {
      setScannerInitialMode(mealModalMode === 'barcode-scan' ? 'barcode' : 'food');
      setScannerOpen(true);
    } else {
      setScannerOpen(false);
    }
    setSubView('add-food');
    setSelectedFoodDetail(null);
    setMessagesInboxOpen(false);
    setMealDraftTarget(null);
    setMealMenuOpen(false);
    setPendingLog(null);
  }, [mealModalSlot, mealModalMode, mealModalTab]);

  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (messagesInboxOpen) return;
      if (e.key === 'Escape') {
        if (pendingLog) {
          setPendingLog(null);
        } else if (mealMenuOpen) {
          setMealMenuOpen(false);
        } else if (describeOpen) {
          setDescribeOpen(false);
          describeInputRef.current?.blur();
        } else if (subView === 'food-detail') {
          setSelectedFoodDetail(null);
          setSubView('add-food');
        } else if (subView === 'quick-add' || subView === 'connect-trainer') {
          setSubView('add-food');
        } else if (mealDraftTarget) {
          setSubView(mealDraftTarget);
          setMealDraftTarget(null);
          setActiveTab(1);
        }
      }
    };
    document.addEventListener('keydown', onEsc);
    return () => document.removeEventListener('keydown', onEsc);
  }, [messagesInboxOpen, mealMenuOpen, describeOpen, subView, pendingLog, mealDraftTarget]);

  const currentMemberId = userId || userProfile.email?.trim().toLowerCase() || 'member-local';

  useEffect(() => {
    let active = true;
    const loadUnread = async () => {
      const readMap = getInboxReadMap(currentMemberId);
      const [inquiries, remoteMsgs] = await Promise.all([
        listCoachingInquiries(currentMemberId, 'user'),
        trainerConnected && isUuid(currentMemberId) && isUuid(trainerProfile.id)
          ? listMessages(currentMemberId, 'client').catch(() => [])
          : Promise.resolve([]),
      ]);
      if (!active) return;
      setMemberInquiries(inquiries);

      let unread = 0;
      const activeCoachId = trainerConnected ? trainerProfile.id : null;

      if (activeCoachId) {
        const latestIncomingRemote = [...remoteMsgs]
          .reverse()
          .find((m) => m.coach_id === activeCoachId && m.sender_id !== currentMemberId);
        const matchingInq = inquiries.find((i) => i.coachId === activeCoachId);
        const latestCoachInq = matchingInq
          ? [...matchingInq.messages].reverse().find((m) => m.senderRole === 'coach')
          : undefined;
        const latestISO =
          [latestIncomingRemote?.created_at ?? '', latestCoachInq?.createdAtISO ?? '']
            .filter(Boolean)
            .sort()
            .pop() ?? null;
        if (isActiveCoachChatUnread(activeCoachId, latestISO, readMap)) {
          unread += 1;
        }
      }

      for (const inq of inquiries) {
        if (inq.status === 'closed') continue;
        if (activeCoachId && inq.coachId === activeCoachId) continue;
        if (isInquiryUnread(inq, readMap)) {
          unread += 1;
        }
      }

      setInboxUnreadCount(unread);
    };

    void loadUnread();
    const intervalId = window.setInterval(() => {
      void loadUnread();
    }, 8000);
    const onCatalogChange = () => void loadUnread();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void loadUnread();
    };
    const onOnline = () => void loadUnread();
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
  }, [currentMemberId, messagesInboxOpen, trainerConnected, trainerProfile.id]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const list = await listPublicCoachRecipes();
      if (active) setPublicRecipes(list);
    };
    void load();
    const onCatalogChange = () => void load();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void load();
    };
    const onOnline = () => void load();
    window.addEventListener(PUBLIC_CATALOG_EVENT, onCatalogChange);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);
    return () => {
      active = false;
      window.removeEventListener(PUBLIC_CATALOG_EVENT, onCatalogChange);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  useAndroidBackHandler(
    !scannerOpen &&
      !viewingCoachState &&
      !messagesInboxOpen &&
      subView !== 'create-meal' &&
      (Boolean(pendingLog) ||
        mealMenuOpen ||
        describeOpen ||
        subView === 'food-detail' ||
        subView === 'quick-add' ||
        subView === 'connect-trainer' ||
        Boolean(mealDraftTarget)),
    () => {
      if (pendingLog) {
        setPendingLog(null);
        return true;
      }
      if (mealMenuOpen) {
        setMealMenuOpen(false);
        return true;
      }
      if (describeOpen) {
        setDescribeOpen(false);
        describeInputRef.current?.blur();
        return true;
      }
      if (subView === 'food-detail') {
        setSelectedFoodDetail(null);
        setSubView('add-food');
        return true;
      }
      if (subView === 'quick-add' || subView === 'connect-trainer') {
        setSubView('add-food');
        return true;
      }
      if (mealDraftTarget) {
        setSubView(mealDraftTarget);
        setMealDraftTarget(null);
        setActiveTab(1);
        return true;
      }
      return false;
    }
  );

  useEffect(() => {
    if (!mealMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (mealMenuRef.current && !mealMenuRef.current.contains(e.target as Node)) {
        setMealMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [mealMenuOpen]);

  useEffect(() => {
    if (!describeOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (
        describeBoxRef.current &&
        !describeBoxRef.current.contains(e.target as Node) &&
        !voiceLogBtnRef.current?.contains(e.target as Node)
      ) {
        setDescribeOpen(false);
        describeInputRef.current?.blur();
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [describeOpen]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (logFeedbackTimerRef.current) window.clearTimeout(logFeedbackTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore cleanup stop errors
        }
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
      }
    };
  }, []);

  const activeSlotLabel = getSlotLabel(slot ?? 'breakfast');

  const triggerLoggedFeedback = (feedbackId: string) => {
    setJustLoggedId(feedbackId);
    setFoodLoggedVisible(true);
    if (logFeedbackTimerRef.current) window.clearTimeout(logFeedbackTimerRef.current);
    logFeedbackTimerRef.current = window.setTimeout(() => {
      setJustLoggedId(null);
      setFoodLoggedVisible(false);
    }, 3000);
  };

  const commitLogToSlot = (targetSlot: MealSlot, payload: PendingLogPayload) => {
    logMeal(
      {
        slot: targetSlot,
        title: getSlotTitle(targetSlot),
        itemsSummary: payload.itemsSummary,
        serving: payload.serving,
        brand: payload.brand,
        imageUrl: payload.imageUrl,
        ingredientsSummary: payload.ingredientsSummary,
        kcal: payload.kcal,
        protein: payload.protein,
        carbs: payload.carbs,
        fat: payload.fat,
        fibre: payload.fibre,
      },
      { silent: true }
    );
    triggerLoggedFeedback(payload.feedbackId);
    if (payload.clearDescribe) {
      setDescribeText('');
      setAnalyzedItems(null);
      setAnalyzedMeta(null);
      setVoiceError(null);
      setDescribeOpen(false);
    }
  };

  const appendItemToDraft = (
    target: 'create-meal',
    item: Omit<MealComponentItem, 'id'>
  ) => {
    const created: MealComponentItem = {
      ...item,
      id: `mci-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setCreateMealDraft((prev) => ({ ...prev, items: [...prev.items, created] }));
    setMealDraftTarget(null);
    setActiveTab(1);
    setQuery('');
    setSubView(target);
    showToast(`Added “${created.name}” to meal`);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleOpenNormalPickerForMeal = (
    target: 'create-meal',
    mode: 'default' | 'barcode' = 'default'
  ) => {
    setMealDraftTarget(target);
    setActiveTab(0);
    setQuery('');
    setDescribeOpen(false);
    setSubView('add-food');
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (mode === 'barcode') {
      setScannerInitialMode('barcode');
      setScannerOpen(true);
    }
  };

  const attemptLog = (payload: PendingLogPayload, explicitSlot?: MealSlot) => {
    if (mealDraftTarget) {
      appendItemToDraft(mealDraftTarget, {
        name: payload.itemsSummary,
        serving: payload.serving ?? '1 serving',
        kcal: payload.kcal,
        protein: payload.protein,
        carbs: payload.carbs,
        fat: payload.fat,
        fibre: payload.fibre,
      });
      if (payload.clearDescribe) {
        setDescribeText('');
        setAnalyzedItems(null);
        setDescribeOpen(false);
      }
      return;
    }

    const resolvedSlot = explicitSlot ?? slot;
    if (!resolvedSlot) {
      setPendingLog(payload);
      return;
    }
    commitLogToSlot(resolvedSlot, payload);
  };

  // All Tab merged food items (favorites + saved meals + trainer recipes + recent items + catalog)
  const allTabItems = useMemo<LibraryFood[]>(() => {
    const fromFavorites: LibraryFood[] = favoriteFoods.map((f) => ({
      id: `all-fav-${f.id}`,
      name: f.name,
      kcal: f.kcal,
      serving: f.serving,
      p: f.protein,
      c: f.carbs,
      f: f.fat,
      fibre: f.fibre,
      verified: true,
      brand: 'My favorite',
    }));
    const fromMeals: LibraryFood[] = savedMeals.map((m) => ({
      id: `all-sm-${m.id}`,
      name: m.name,
      kcal: m.kcal,
      serving: 'My meal',
      p: m.protein,
      c: m.carbs,
      f: m.fat,
      fibre: m.fibre,
      verified: false,
      brand: 'My meals',
    }));
    const fromTrainer: LibraryFood[] = trainerConnected
      ? trainerRecipes.map((r) => ({
          id: `all-tr-${r.id}`,
          name: r.name,
          kcal: r.kcal,
          serving: r.serving,
          p: r.protein,
          c: r.carbs,
          f: r.fat,
          fibre: r.fibre,
          verified: true,
          brand: 'Trainer recipe',
          imageUrl: r.imageUrl,
          ingredientsSummary: r.ingredientsSummary,
          prepSteps: r.prepSteps,
          youtubeUrl: r.youtubeUrl,
          coachId: trainerProfile.id || undefined,
          coachName: trainerProfile.name || undefined,
          coachInitials: trainerProfile.initials || undefined,
          coachAvatarUrl: trainerProfile.avatarUrl || undefined,
        }))
      : [];
    const fromPublicCoach: LibraryFood[] = publicRecipes.map((r) => ({
      id: `pub-cr-${r.id}`,
      name: r.name,
      kcal: r.kcal,
      serving: r.serving,
      p: r.protein,
      c: r.carbs,
      f: r.fat,
      fibre: r.fibre,
      verified: true,
      brand: r.coachName,
      imageUrl: r.imageUrl,
      ingredientsSummary: r.ingredientsSummary,
      prepSteps: r.prepSteps,
      youtubeUrl: r.youtubeUrl,
      coachId: r.coachId,
      coachName: r.coachName,
      coachInitials: r.coachInitials,
      coachAvatarUrl: r.coachAvatarUrl,
    }));
    const baseCandidates = [
      ...fromFavorites,
      ...fromMeals,
      ...fromTrainer,
      ...fromPublicCoach,
      ...ALL_RECENT_FOODS,
    ];
    const baseItems: LibraryFood[] = [];
    const seenNames = new Set<string>();
    for (const item of baseCandidates) {
      const key = item.name.toLowerCase();
      if (!seenNames.has(key)) {
        seenNames.add(key);
        baseItems.push(item);
      }
    }
    const fromCatalog: LibraryFood[] = COMMON_FOODS.filter(
      (c) => !seenNames.has(c.name.toLowerCase())
    ).map((c) => ({
      id: c.id,
      name: c.name,
      kcal: c.kcal,
      serving: c.serving,
      p: c.protein,
      c: c.carbs,
      f: c.fat,
      fibre: c.fibre,
      verified: c.verified,
      brand: c.verified ? 'Verified' : 'Catalog',
    }));
    return [...baseItems, ...fromCatalog];
  }, [favoriteFoods, savedMeals, trainerConnected, trainerRecipes, trainerProfile, publicRecipes]);

  const filteredAllItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const visibleBase = q
      ? allTabItems
      : allTabItems.filter((item) => !item.id.startsWith('cat-'));
    return visibleBase.filter((item) => {
      if (verifiedOnly && !item.verified) return false;
      return !q || item.name.toLowerCase().includes(q);
    });
  }, [allTabItems, verifiedOnly, query]);

  const filteredSavedMeals = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return savedMeals;
    return savedMeals.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.items ?? []).some((it) => it.name.toLowerCase().includes(q))
    );
  }, [savedMeals, query]);

  const slotCoachSuggestions = useMemo(() => {
    if (!trainerConnected || !slot) return [];
    return trainerRecipes.filter((r) => inferRecipeSlot(r) === slot);
  }, [trainerConnected, trainerRecipes, slot]);

  const filteredTrainerRecipes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return trainerRecipes.filter((r) => {
      if (trainerSlotFilter !== 'all' && inferRecipeSlot(r) !== trainerSlotFilter) {
        return false;
      }
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.tag.toLowerCase().includes(q) ||
        r.coachNote.toLowerCase().includes(q)
      );
    });
  }, [trainerRecipes, trainerSlotFilter, query]);

  const filteredFavoriteFoods = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return favoriteFoods;
    return favoriteFoods.filter(
      (f) =>
        f.name.toLowerCase().includes(q) ||
        f.serving.toLowerCase().includes(q)
    );
  }, [favoriteFoods, query]);

  const analyzedTotals = useMemo(() => {
    if (!analyzedItems) return null;
    return analyzedItems.reduce(
      (acc, it) => ({
        kcal: acc.kcal + it.kcal,
        p: acc.p + it.p,
        c: acc.c + it.c,
        f: acc.f + it.f,
      }),
      { kcal: 0, p: 0, c: 0, f: 0 }
    );
  }, [analyzedItems]);

  const analyzeMealText = async (inputText: string) => {
    const trimmed = inputText.trim();
    if (!trimmed) {
      showToast('Speak or describe what you ate first');
      describeInputRef.current?.focus();
      return;
    }
    if (isNativeApiMissing()) {
      setVoiceError('Native AI server URL is not configured. Rebuild with VITE_API_BASE_URL set.');
      return;
    }
    setAnalyzingVoiceMeal(true);
    setVoiceError(null);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch(apiUrl('/api/food/analyze-text'), {
        method: 'POST',
        headers,
        body: JSON.stringify({ text: trimmed }),
      });
      const payload = (await res.json().catch(() => ({}))) as {
        error?: string;
        summaryName?: string;
        serving?: string;
        ingredientsSummary?: string;
        totals?: { kcal: number; protein: number; carbs: number; fat: number; fibre: number };
        items?: Array<{
          name: string;
          serving?: string;
          kcal: number;
          protein: number;
          carbs: number;
          fat: number;
          fibre?: number;
        }>;
      };
      if (!isMountedRef.current) return;
      if (!res.ok || !Array.isArray(payload.items) || payload.items.length === 0) {
        setVoiceError(payload.error || 'Could not analyze that meal description. Try adding food names or portions.');
        return;
      }
      setAnalyzedItems(
        payload.items.map((it) => ({
          name: it.name,
          serving: it.serving,
          kcal: it.kcal,
          p: it.protein,
          c: it.carbs,
          f: it.fat,
          fibre: it.fibre ?? 0,
        }))
      );
      setAnalyzedMeta({
        summaryName: payload.summaryName || payload.items.map((it) => it.name).join(' + '),
        serving: payload.serving || '1 meal',
        ingredientsSummary: payload.ingredientsSummary,
        fibre: payload.totals?.fibre ?? 0,
      });
    } catch {
      if (isMountedRef.current) {
        setVoiceError('Unable to reach AI meal analyzer right now. Please try again.');
      }
    } finally {
      if (isMountedRef.current) {
        setAnalyzingVoiceMeal(false);
      }
    }
  };

  const handleAnalyzeMeal = () => {
    void analyzeMealText(describeText);
  };

  const toggleVoiceRecording = async () => {
    if (transcribingVoice || analyzingVoiceMeal) return;

    if (recordingVoice) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setVoiceError('Voice recording is unavailable in this browser — type your meal below.');
      return;
    }

    try {
      setVoiceError(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const supportedMime =
        ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((m) =>
          MediaRecorder.isTypeSupported(m)
        ) || '';

      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          chunks.push(event.data);
        }
      };

      recorder.onerror = () => {
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        if (isMountedRef.current) {
          setRecordingVoice(false);
          setVoiceError('Microphone recording failed. Please try again or type your meal.');
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        if (!isMountedRef.current) return;
        setRecordingVoice(false);

        const mimeType = recorder.mimeType || supportedMime || 'audio/webm';
        const blob = new Blob(chunks, { type: mimeType });
        if (blob.size < 128) {
          setVoiceError('No audio captured. Tap the mic and speak clearly.');
          return;
        }

        if (isNativeApiMissing()) {
          setVoiceError('Native AI server URL is not configured. Rebuild with VITE_API_BASE_URL set.');
          return;
        }
        setTranscribingVoice(true);
        try {
          const audioBase64 = await blobToBase64(blob);
          const headers = await getAuthHeaders();
          const res = await fetch(apiUrl('/api/coach/transcribe-audio'), {
            method: 'POST',
            headers,
            body: JSON.stringify({
              audioBase64,
              mimeType,
              context: 'meal',
            }),
          });
          const data = (await res.json().catch(() => ({}))) as {
            transcript?: string;
            error?: string;
          };
          if (!isMountedRef.current) return;
          if (!res.ok) {
            setVoiceError(data.error || 'Could not transcribe voice note.');
            return;
          }
          const transcript = (data.transcript || '').trim();
          if (!transcript) {
            setVoiceError('No speech detected. Try speaking again or type your meal.');
            return;
          }
          setDescribeText(transcript);
          setTranscribingVoice(false);
          void analyzeMealText(transcript);
          return;
        } catch {
          if (isMountedRef.current) {
            setVoiceError('Voice transcription failed right now. Please try again.');
          }
        } finally {
          if (isMountedRef.current) {
            setTranscribingVoice(false);
          }
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingVoice(true);
    } catch {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      }
      setRecordingVoice(false);
      setVoiceError('Microphone permission denied. Allow mic access or type your meal below.');
    }
  };

  const handleOpenAnalyzedDetail = (singleItem?: AnalyzedItem) => {
    if (!analyzedItems || !analyzedTotals) return;
    if (singleItem) {
      openFoodDetail({
        id: `voice-${Date.now()}`,
        name: singleItem.name,
        serving: singleItem.serving || '1 serving',
        kcal: singleItem.kcal,
        protein: singleItem.p,
        carbs: singleItem.c,
        fat: singleItem.f,
        fibre: singleItem.fibre ?? 0,
        verified: true,
        brand: 'Voice AI',
      });
      return;
    }
    const summaryName =
      analyzedMeta?.summaryName || analyzedItems.map((it) => it.name).join(' + ');
    openFoodDetail({
      id: `voice-${Date.now()}`,
      name: summaryName,
      serving: analyzedMeta?.serving || '1 meal',
      kcal: analyzedTotals.kcal,
      protein: analyzedTotals.p,
      carbs: analyzedTotals.c,
      fat: analyzedTotals.f,
      fibre: analyzedMeta?.fibre ?? 0,
      verified: true,
      brand: 'Voice AI',
      ingredientsSummary: analyzedMeta?.ingredientsSummary,
    });
  };

  const handleLogAnalyzed = () => {
    if (!analyzedItems || !analyzedTotals) return;
    const summary = analyzedMeta?.summaryName || analyzedItems.map((it) => it.name).join(' + ');
    attemptLog({
      feedbackId: 'analyzed-meal',
      itemsSummary: summary,
      serving: analyzedMeta?.serving || '1 meal',
      brand: 'Voice AI',
      ingredientsSummary: analyzedMeta?.ingredientsSummary,
      kcal: analyzedTotals.kcal,
      protein: analyzedTotals.p,
      carbs: analyzedTotals.c,
      fat: analyzedTotals.f,
      fibre: analyzedMeta?.fibre ?? 0,
      clearDescribe: true,
    });
  };

  const handleSaveCreatedMeal = (
    mealData: Omit<SavedMeal, 'id'>,
    alsoLogToSlot?: MealSlot
  ) => {
    const created = addSavedMeal(mealData);
    if (alsoLogToSlot) {
      setSlot(alsoLogToSlot);
      commitLogToSlot(alsoLogToSlot, {
        feedbackId: created.id,
        itemsSummary: created.name,
        imageUrl: created.photoDataUrl,
        kcal: created.kcal,
        protein: created.protein,
        carbs: created.carbs,
        fat: created.fat,
        fibre: created.fibre,
      });
    }
    setCreateMealDraft(createInitialMealDraft(slot));
    setSubView('add-food');
  };

  const handleLogSavedMeal = (meal: SavedMeal) => {
    attemptLog({
      feedbackId: meal.id,
      itemsSummary: meal.name,
      serving: 'My meal',
      imageUrl: meal.photoDataUrl,
      kcal: meal.kcal,
      protein: meal.protein,
      carbs: meal.carbs,
      fat: meal.fat,
      fibre: meal.fibre,
    });
  };

  const handleLogTrainerRecipe = (recipe: TrainerRecipe) => {
    attemptLog({
      feedbackId: recipe.id,
      itemsSummary: recipe.name,
      serving: recipe.serving,
      brand: 'Trainer recipe',
      imageUrl: recipe.imageUrl,
      ingredientsSummary: recipe.ingredientsSummary || recipe.coachNote,
      kcal: recipe.kcal,
      protein: recipe.protein,
      carbs: recipe.carbs,
      fat: recipe.fat,
      fibre: recipe.fibre,
    });
  };

  const handleLogFavoriteFood = (food: FavoriteFood) => {
    attemptLog({
      feedbackId: food.id,
      itemsSummary: food.name,
      serving: food.serving,
      kcal: food.kcal,
      protein: food.protein,
      carbs: food.carbs,
      fat: food.fat,
      fibre: food.fibre,
    });
  };

  const isLibraryView = activeTab !== 0;
  const activeLibraryMeta = activeTab !== 0 ? EMPTY_LIBRARY_STATE[activeTab] : null;
  const usesCurvedSheet =
    activeTab === 1 ||
    (activeTab === 2 && (!trainerConnected || trainerRecipes.length === 0)) ||
    (activeTab === 3 && favoriteFoods.length === 0);

  const renderUnderlineTabs = () => (
    <nav
      aria-label="Food library tabs"
      className="-mt-1 flex items-center gap-4 sm:gap-6 border-b border-outline-variant overflow-x-auto no-scrollbar shrink-0"
    >
      {LIBRARY_TABS.map(({ tab, label }) => {
        const isActive = activeTab === tab;
        return (
          <button
            key={label}
            type="button"
            onClick={() => {
              setActiveTab(tab);
              setQuery('');
            }}
            aria-current={isActive ? 'page' : undefined}
            aria-pressed={isActive}
            className={`min-h-[42px] px-0 border-b-2 -mb-px inline-flex items-center font-label text-xs font-semibold whitespace-nowrap transition-colors duration-100 ${
              isActive
                ? 'border-primary text-on-surface'
                : 'border-transparent text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {label}
          </button>
        );
      })}
    </nav>
  );

  const renderHighlightBanner = (item: {
    kcal: number;
    p: number;
    c: number;
    f: number;
    fibre: number;
  }) => {
    const highlight = getNutritionHighlight(item);
    const toneClass =
      highlight.kind === 'protein'
        ? 'bg-macro-protein/15 border-macro-protein/40'
        : highlight.kind === 'fat'
        ? 'bg-macro-fat/15 border-macro-fat/40'
        : highlight.kind === 'carbs'
        ? 'bg-macro-carbs/20 border-macro-carbs/50'
        : 'bg-surface-container-low border-outline-variant';

    return (
      <div className="mt-2.5 pt-2.5 border-t border-outline-variant flex items-center">
        <div className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 max-w-full ${toneClass}`}>
          {highlight.kind === 'protein' && (
            <span className="macro-icon-mask macro-icon-protein w-3.5 h-3.5 bg-macro-protein shrink-0" aria-hidden="true" />
          )}
          {highlight.kind === 'fat' && (
            <span className="macro-icon-mask macro-icon-fat w-3.5 h-3.5 bg-macro-fat shrink-0" aria-hidden="true" />
          )}
          {highlight.kind === 'carbs' && (
            <span className="macro-icon-mask macro-icon-carbs w-3.5 h-3.5 bg-macro-carbs shrink-0" aria-hidden="true" />
          )}
          {highlight.kind === 'balanced' && (
            <Sparkles className="w-3.5 h-3.5 text-on-surface shrink-0" aria-hidden="true" />
          )}
          <span className="font-label text-xs text-on-surface truncate">
            <strong className="font-semibold">{highlight.headline}</strong>{' '}
            <span className="text-on-surface-variant">{highlight.detail}</span>
          </span>
        </div>
      </div>
    );
  };

  const openFoodDetail = (item: FoodDetailItem) => {
    setSelectedFoodDetail(item);
    setSubView('food-detail');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleOpenCoachProfileFromFood = async (food: FoodDetailItem) => {
    if (!food.coachId) return;
    const coachRecipes = publicRecipes.filter((r) => r.coachId === food.coachId);
    const sourceRecipe =
      publicRecipes.find((r) => `pub-cr-${r.id}` === food.id || r.id === food.id) ?? null;
    const profile = await getPublicCoachProfile(food.coachId, {
      name: food.coachName,
      initials: food.coachInitials,
      avatarUrl: food.coachAvatarUrl,
    });
    setViewingCoachState({
      profile,
      recipes: coachRecipes,
      sourceRecipe,
    });
  };

  return (
    <div
      className={`${
        subView === 'connect-trainer'
          ? 'fixed inset-0 z-30 h-[100dvh] overflow-hidden lg:static lg:inset-auto lg:z-auto lg:h-auto lg:min-h-[100dvh]'
          : 'min-h-[100dvh] overflow-x-clip'
      } flex flex-col text-on-surface ${
        isLibraryView || subView === 'connect-trainer' || subView === 'food-detail'
          ? 'bg-surface-page lg:bg-surface-container-low'
          : 'bg-surface lg:bg-surface-container-low'
      }`}
    >
      <div
        className={`${
          subView === 'connect-trainer' ? 'h-full lg:h-auto' : 'min-h-[100dvh]'
        } lg:min-h-[calc(100dvh-3rem)] w-full max-w-md lg:max-w-3xl mx-auto flex flex-col relative lg:my-6 lg:rounded-3xl lg:border lg:border-outline-variant lg:shadow-sm lg:overflow-hidden ${
          subView === 'connect-trainer' || subView === 'food-detail'
            ? 'bg-surface-page'
            : subView !== 'add-food' || !isLibraryView
            ? 'bg-surface'
            : 'bg-surface-page'
        }`}
      >
        {subView === 'quick-add' ? (
          <QuickAddView
            initialSlot={slot ?? 'breakfast'}
            onSlotChange={(nextSlot) => setSlot(nextSlot)}
            onBack={() => setSubView('add-food')}
            targetMealName={
              mealDraftTarget === 'create-meal'
                ? createMealDraft.name || 'New meal'
                : undefined
            }
            onPickItem={
              mealDraftTarget
                ? (picked) => appendItemToDraft(mealDraftTarget, picked)
                : undefined
            }
            onComplete={() => {
              if (mealDraftTarget) return;
              if (mealReturnPage === 'today' && activeTab === 0) {
                closeMealLogger();
              } else {
                setSubView('add-food');
              }
            }}
          />
        ) : subView === 'create-meal' ? (
          <CreateMealView
            draft={createMealDraft}
            onDraftChange={setCreateMealDraft}
            onOpenFoodPicker={(mode) => handleOpenNormalPickerForMeal('create-meal', mode)}
            onBack={() => {
              setMealDraftTarget(null);
              setSubView('add-food');
            }}
            onSaved={handleSaveCreatedMeal}
          />
        ) : subView === 'connect-trainer' ? (
          <ConnectTrainerView
            onBack={() => setSubView('add-food')}
            onSkip={closeMealLogger}
            onConnect={async (code) => {
              if (!(await connectTrainer(code))) return;
              setSubView('add-food');
            }}
          />
        ) : subView === 'food-detail' && selectedFoodDetail ? (
          <>
          <FoodDetailView
            food={selectedFoodDetail}
            initialSlot={slot ?? 'breakfast'}
            targetMealName={
              mealDraftTarget === 'create-meal'
                ? createMealDraft.name || 'New meal'
                : undefined
            }
            onOpenCoachProfile={
              selectedFoodDetail.coachId
                ? () => void handleOpenCoachProfileFromFood(selectedFoodDetail)
                : undefined
            }
            onBack={() => {
              setSelectedFoodDetail(null);
              setSubView('add-food');
            }}
            onLogFoods={(targetSlot, items) => {
              if (mealDraftTarget === 'create-meal') {
                const createdItems: MealComponentItem[] = items.map((it, idx) => ({
                  id: `mci-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
                  name: it.name,
                  serving: it.serving,
                  kcal: it.kcal,
                  protein: it.protein,
                  carbs: it.carbs,
                  fat: it.fat,
                  fibre: it.fibre,
                }));
                setCreateMealDraft((prev) => ({
                  ...prev,
                  photoDataUrl: prev.photoDataUrl || items[0]?.imageUrl,
                  items: [...prev.items, ...createdItems],
                }));
                setMealDraftTarget(null);
                setActiveTab(1);
                setQuery('');
                setSelectedFoodDetail(null);
                setSubView('create-meal');
                showToast(
                  items.length > 1
                    ? `Added ${items.length} foods to meal`
                    : `Added “${items[0].name}” to meal`
                );
                window.scrollTo({ top: 0, behavior: 'auto' });
                return;
              }

              setSlot(targetSlot);
              let totalKcal = 0;
              items.forEach((it) => {
                totalKcal += it.kcal;
                logMeal(
                  {
                    slot: targetSlot,
                    title: getSlotTitle(targetSlot),
                    itemsSummary: it.name,
                    serving: it.serving,
                    brand: it.brand,
                    imageUrl: it.imageUrl,
                    ingredientsSummary: it.ingredientsSummary,
                    kcal: it.kcal,
                    protein: it.protein,
                    carbs: it.carbs,
                    fat: it.fat,
                    fibre: it.fibre,
                  },
                  { silent: true }
                );
              });
              triggerLoggedFeedback(selectedFoodDetail.id);
              showToast(`Logged ${totalKcal} kcal to ${getSlotLabel(targetSlot)}`);
              setSelectedFoodDetail(null);
              setSubView('add-food');
              window.scrollTo({ top: 0, behavior: 'auto' });
            }}
          />
          {viewingCoachState && (
            <CoachPublicProfileView
              profile={viewingCoachState.profile}
              recipes={viewingCoachState.recipes}
              sourceRecipe={viewingCoachState.sourceRecipe}
              onBack={() => setViewingCoachState(null)}
              onSelectRecipe={(recipe) => {
                setViewingCoachState(null);
                openFoodDetail({
                  id: `pub-cr-${recipe.id}`,
                  name: recipe.name,
                  serving: recipe.serving,
                  kcal: recipe.kcal,
                  protein: recipe.protein,
                  carbs: recipe.carbs,
                  fat: recipe.fat,
                  fibre: recipe.fibre,
                  verified: true,
                  brand: recipe.coachName,
                  imageUrl: recipe.imageUrl,
                  ingredientsSummary: recipe.ingredientsSummary,
                  prepSteps: recipe.prepSteps,
                  youtubeUrl: recipe.youtubeUrl,
                  coachId: recipe.coachId,
                  coachName: recipe.coachName,
                  coachInitials: recipe.coachInitials,
                  coachAvatarUrl: recipe.coachAvatarUrl,
                });
              }}
            />
          )}
          </>
        ) : (
          <>
            {/* Top Header */}
            <header
              className={`sticky top-0 z-20 lg:rounded-t-3xl px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between gap-2 ${
                isLibraryView ? 'bg-surface-page' : 'bg-surface'
              }`}
            >
              {mealDraftTarget ? (
                <button
                  type="button"
                  onClick={() => {
                    const backTo = mealDraftTarget;
                    setMealDraftTarget(null);
                    setActiveTab(1);
                    setQuery('');
                    setSubView(backTo);
                  }}
                  aria-label="Back to meal"
                  className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
                >
                  <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={closeMealLogger}
                  aria-label="Back"
                  className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
                >
                  <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                </button>
              )}

              {mealDraftTarget ? (
                <div className="flex flex-col items-center min-w-0">
                  <span className="font-title text-lg font-semibold text-on-surface truncate">
                    Add to meal
                  </span>
                </div>
              ) : (
                /* Centered Meal Selector Dropdown */
                <div ref={mealMenuRef} className="relative flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => setMealMenuOpen((prev) => !prev)}
                    aria-haspopup="listbox"
                    aria-expanded={mealMenuOpen}
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-full active:scale-95 transition-all duration-100 ${
                      isLibraryView ? 'hover:bg-surface' : 'hover:bg-surface-container-low'
                    }`}
                  >
                    <span className="font-title text-lg font-semibold text-on-surface">
                      {activeSlotLabel}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-on-surface-variant transition-transform duration-100 ${
                        mealMenuOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {mealMenuOpen && (
                    <div
                      role="listbox"
                      aria-label="Choose meal"
                      className="absolute top-full left-1/2 -translate-x-1/2 mt-1 w-48 rounded-2xl bg-surface border border-outline-variant p-1 shadow-lg flex flex-col gap-0.5 z-30"
                    >
                      {SLOT_OPTIONS.map((opt) => {
                        const isOn = opt.slot === slot;
                        return (
                          <button
                            key={opt.slot}
                            type="button"
                            role="option"
                            aria-selected={isOn}
                            onClick={() => {
                              setSlot(opt.slot);
                              setMealMenuOpen(false);
                            }}
                            className={`rounded-xl px-3 py-2.5 flex items-center justify-between text-left transition-colors ${
                              isOn ? 'bg-surface-container-low' : 'hover:bg-surface-container-low'
                            }`}
                          >
                            <span className="font-title text-[15px] font-semibold text-on-surface">
                              {opt.label}
                            </span>
                            {isOn && <Check className="w-4 h-4 text-on-surface" aria-hidden="true" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {mealDraftTarget ? (
                <div className="w-10 h-10 shrink-0" aria-hidden="true" />
              ) : (
                <button
                  type="button"
                  onClick={() => setMessagesInboxOpen(true)}
                  aria-label={
                    inboxUnreadCount > 0
                      ? `Messages (${inboxUnreadCount} unread)`
                      : 'Messages'
                  }
                  className="relative w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
                >
                  <MessageCircle className="w-[18px] h-[18px]" aria-hidden="true" />
                  {inboxUnreadCount > 0 && (
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-accent-emerald text-on-primary font-mono text-[10px] font-bold flex items-center justify-center tabular-nums ring-2 ring-surface"
                    >
                      {inboxUnreadCount > 9 ? '9+' : inboxUnreadCount}
                    </span>
                  )}
                </button>
              )}
            </header>

            {isLibraryView && activeLibraryMeta ? (
              <>
                {/* Upper Controls Area matching reference HTMLs */}
                <div className="px-5 lg:px-8 pt-1 pb-6 flex flex-col gap-4 shrink-0">
                  {/* Pill Search Input */}
                  <div className="flex items-center gap-2 h-12 px-4 rounded-full bg-surface border border-outline-variant">
                    <Search className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      aria-label={activeLibraryMeta.searchPlaceholder}
                      placeholder={activeLibraryMeta.searchPlaceholder}
                      className="flex-1 min-w-0 bg-transparent border-0 p-0 font-body text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
                    />
                    {query.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setQuery('')}
                        aria-label="Clear search"
                        className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface shrink-0"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  {/* 4 Underline Tabs */}
                  {renderUnderlineTabs()}

                  {/* Tab 1 only: Meal Action Cards */}
                  {activeTab === 1 && !mealDraftTarget && (
                    <section aria-label="Meal actions" className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setCreateMealDraft(createInitialMealDraft(slot));
                          setSubView('create-meal');
                        }}
                        className="min-h-[80px] rounded-[20px] bg-surface border border-outline-variant px-4 py-4 flex flex-col items-center justify-center gap-1 hover:bg-surface-container-low active:scale-[0.98] transition-all duration-100"
                      >
                        <Plus className="w-5 h-5 text-primary" aria-hidden="true" />
                        <span className="font-label text-sm font-semibold text-on-surface">
                          Create meal
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSubView('quick-add')}
                        className="min-h-[80px] rounded-[20px] bg-surface border border-outline-variant px-4 py-4 flex flex-col items-center justify-center gap-1 hover:bg-surface-container-low active:scale-[0.98] transition-all duration-100"
                      >
                        <PlusCircle className="w-5 h-5 text-primary" aria-hidden="true" />
                        <span className="font-label text-sm font-semibold text-on-surface">
                          Quick add
                        </span>
                      </button>
                    </section>
                  )}
                </div>

                {usesCurvedSheet ? (
                  /* Curved Bottom Sheet (My meals, Unconnected trainer, Empty favorites) */
                  <main className="flex-1 flex flex-col justify-end pt-1">
                    <div className="relative flex-1 bg-surface rounded-t-[160px_48px] border-t border-outline-variant px-4 sm:px-5 lg:px-8 pt-7 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col">
                      {/* Tab 1: My Meals Content */}
                      {activeTab === 1 && (
                        <>
                          {savedMeals.length === 0 ? (
                            <div className="flex-1 flex flex-col items-center justify-start text-center gap-2 pt-2">
                              <img
                                src={activeLibraryMeta.imageSrc}
                                alt={activeLibraryMeta.imageAlt}
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                }}
                                className="w-32 h-32 object-contain mix-blend-multiply"
                              />
                              <div className="flex flex-col items-center gap-1 max-w-[290px]">
                                <h1 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-on-surface text-balance">
                                  {activeLibraryMeta.heading}
                                </h1>
                                <p className="font-body text-sm text-on-surface-variant text-pretty">
                                  {activeLibraryMeta.body}
                                </p>
                              </div>
                            </div>
                          ) : filteredSavedMeals.length === 0 ? (
                            <div className="mt-4 rounded-2xl border border-dashed border-surface-container-highest p-6 flex flex-col items-center text-center gap-2">
                              <span className="font-title text-[15px] font-semibold text-on-surface">
                                Nothing found for “{query.trim()}”
                              </span>
                              <button
                                type="button"
                                onClick={() => setQuery('')}
                                className="min-h-[40px] px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold"
                              >
                                Clear search
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-col gap-3 pt-1">
                              <div className="flex items-center justify-between px-1">
                                <h2 className="font-headline text-lg font-semibold text-on-surface">
                                  {query.trim() ? 'Results' : activeLibraryMeta.sectionTitle}
                                </h2>
                                <span className="font-mono text-xs text-on-surface-variant tabular-nums">
                                  {filteredSavedMeals.length}
                                </span>
                              </div>
                              <div className="flex flex-col gap-2">
                                {filteredSavedMeals.map((meal) => {
                                  const isJustAdded = justLoggedId === meal.id;
                                  const isExpanded = expandedMealId === meal.id;
                                  const hasItems = (meal.items?.length ?? 0) > 0;
                                  return (
                                    <article
                                      key={meal.id}
                                      className="rounded-2xl bg-surface px-4 py-3 border border-outline-variant flex flex-col transition-all"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            hasItems && setExpandedMealId(isExpanded ? null : meal.id)
                                          }
                                          className="flex flex-col min-w-0 text-left flex-1"
                                        >
                                          <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                                            {meal.name}
                                          </span>
                                          <span className="font-label text-xs text-on-surface-variant tabular-nums">
                                            <strong className="font-mono text-xs font-semibold text-on-surface">
                                              {meal.kcal}
                                            </strong>{' '}
                                            kcal · {meal.protein}g P · {meal.carbs}g C · {meal.fat}g F
                                            {hasItems ? ` · ${meal.items?.length} items` : ''}
                                          </span>
                                        </button>

                                        <div className="flex items-center gap-1.5 shrink-0">
                                          <button
                                            type="button"
                                            onClick={() => removeSavedMeal(meal.id)}
                                            aria-label={`Remove ${meal.name}`}
                                            className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:text-brand-coral"
                                          >
                                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleLogSavedMeal(meal)}
                                            aria-label={`Log ${meal.name}`}
                                            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 active:scale-95 transition-colors duration-100 ${
                                              isJustAdded
                                                ? 'bg-primary text-brand-lime'
                                                : 'border border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container'
                                            }`}
                                          >
                                            {isJustAdded ? (
                                              <Check className="w-5 h-5" aria-hidden="true" />
                                            ) : (
                                              <Plus className="w-5 h-5" aria-hidden="true" />
                                            )}
                                          </button>
                                        </div>
                                      </div>

                                      {isExpanded && meal.items && (
                                        <div className="mt-2.5 pt-2.5 border-t border-outline-variant flex flex-col gap-1">
                                          {meal.items.map((it) => (
                                            <div
                                              key={it.id}
                                              className="flex items-center justify-between gap-2 text-xs text-on-surface-variant"
                                            >
                                              <span className="truncate">
                                                {it.name} ({it.serving})
                                              </span>
                                              <span className="font-mono tabular-nums shrink-0">
                                                {it.kcal} kcal
                                              </span>
                                            </div>
                                          ))}
                                        </div>
                                      )}

                                      {isJustAdded &&
                                        renderHighlightBanner({
                                          kcal: meal.kcal,
                                          p: meal.protein,
                                          c: meal.carbs,
                                          f: meal.fat,
                                          fibre: meal.fibre,
                                        })}
                                    </article>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </>
                      )}

                      {/* Tab 2: Unconnected Trainer / Empty Trainer Recipes State */}
                      {activeTab === 2 && (
                        <div className="flex-1 flex flex-col items-center justify-start text-center gap-2.5 pt-2">
                          {!trainerConnected ? (
                            <>
                              {(() => {
                                const awaitingUser = memberInquiries.filter((inq) =>
                                  isPendingUserApprovalStatus(inq.status)
                                );
                                const awaitingCoach = memberInquiries.find(
                                  (inq) => inq.status === 'pending_coach'
                                );
                                if (awaitingUser.length > 0) {
                                  const first = awaitingUser[0];
                                  const busy = tab2BusyCoachId === first.coachId;
                                  return (
                                    <div className="w-full max-w-[340px] rounded-[20px] bg-surface border border-primary/30 p-4 text-left flex flex-col gap-3 mb-2">
                                      <div className="flex flex-col gap-0.5">
                                        <span className="font-label text-[11px] font-semibold text-primary">
                                          Accepted · Approval needed
                                        </span>
                                        <span className="font-title text-[15px] font-bold text-on-surface">
                                          {first.coachName} accepted your request
                                        </span>
                                        <span className="font-body text-xs text-on-surface-variant">
                                          Approve to connect and unlock custom trainer recipes &amp; meal plans.
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"
                                          disabled={busy}
                                          onClick={async () => {
                                            setTab2BusyCoachId(first.coachId);
                                            try {
                                              await declineTrainerInvite(first.coachId, first.coachName);
                                            } finally {
                                              setTab2BusyCoachId(null);
                                            }
                                          }}
                                          className="min-h-10 px-4 rounded-full border border-outline-variant bg-surface-container-low font-label text-xs font-semibold text-on-surface hover:bg-surface-container disabled:opacity-50"
                                        >
                                          Decline
                                        </button>
                                        <button
                                          type="button"
                                          disabled={busy}
                                          onClick={async () => {
                                            setTab2BusyCoachId(first.coachId);
                                            try {
                                              await approveTrainer(first.coachId, first.coachName);
                                            } finally {
                                              setTab2BusyCoachId(null);
                                            }
                                          }}
                                          className="flex-1 min-h-10 px-4 rounded-full bg-primary text-brand-lime font-label text-xs font-semibold hover:bg-secondary disabled:opacity-50"
                                        >
                                          {busy ? 'Approving…' : 'Approve & Connect'}
                                        </button>
                                      </div>
                                    </div>
                                  );
                                }
                                if (awaitingCoach) {
                                  return (
                                    <div className="w-full max-w-[340px] rounded-[20px] bg-surface border border-outline-variant p-3.5 text-left flex flex-col gap-1 mb-2">
                                      <span className="font-label text-[11px] font-semibold text-primary">
                                        Request pending
                                      </span>
                                      <span className="font-title text-sm font-semibold text-on-surface">
                                        Sent to {awaitingCoach.coachName}
                                      </span>
                                      <span className="font-body text-xs text-on-surface-variant">
                                        Waiting for your trainer to accept — then you approve to sync recipes.
                                      </span>
                                    </div>
                                  );
                                }
                                return null;
                              })()}
                              <img
                                src="/assets/illustrations/connect-trainer.png"
                                alt="Connect with your personal trainer illustration"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                }}
                                className="w-32 h-32 object-contain mix-blend-multiply"
                              />
                              <div className="flex flex-col items-center gap-1 max-w-[300px]">
                                <h1 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-on-surface text-balance">
                                  Connect with your trainer.
                                </h1>
                                <p className="font-body text-sm text-on-surface-variant text-pretty">
                                  Send your trainer’s invite code, wait for them to accept, and approve to sync custom recipes and meal plans.
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => setSubView('connect-trainer')}
                                className="mt-2 h-11 px-6 rounded-full bg-primary text-on-primary font-label text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-secondary active:scale-95 transition-all duration-100"
                              >
                                <UserPlus className="w-4 h-4" aria-hidden="true" />
                                <span>Connect with trainer</span>
                              </button>
                            </>
                          ) : (
                            <>
                              <img
                                src="/assets/illustrations/trainer-recipes-empty.png"
                                alt="No trainer recipes available yet"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                }}
                                className="w-32 h-32 object-contain mix-blend-multiply"
                              />
                              <div className="flex flex-col items-center gap-1 max-w-[300px]">
                                <h1 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-on-surface text-balance">
                                  No trainer recipes yet.
                                </h1>
                                <p className="font-body text-sm text-on-surface-variant text-pretty">
                                  Your trainer hasn’t prepared recipes for your plan yet.
                                </p>
                              </div>
                            </>
                          )}
                        </div>
                      )}

                      {/* Tab 3: Empty Favorite Foods State */}
                      {activeTab === 3 && (
                        <div className="flex-1 flex flex-col items-center justify-start text-center gap-2.5 pt-2">
                          <img
                            src={activeLibraryMeta.imageSrc}
                            alt={activeLibraryMeta.imageAlt}
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                            className="w-32 h-32 object-contain mix-blend-multiply"
                          />
                          <div className="flex flex-col items-center gap-1 max-w-[290px]">
                            <h1 className="font-headline text-2xl font-bold leading-[30px] tracking-[-0.25px] text-on-surface text-balance">
                              {activeLibraryMeta.heading}
                            </h1>
                            <p className="font-body text-sm text-on-surface-variant text-pretty">
                              {activeLibraryMeta.body}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </main>
                ) : (
                  /* Direct Surface-Page Layout (Connected Trainer Recipes & Populated My Favorite) */
                  <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-1 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
                    {/* Tab 2: Connected Trainer Recipes */}
                    {activeTab === 2 && (
                      <>
                        {/* Coach Attribution Card */}
                        <section
                          aria-label="Connected trainer"
                          className="rounded-[20px] bg-surface border border-outline-variant p-4 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <TrainerAvatar
                              name={trainerProfile.name}
                              initials={trainerProfile.initials}
                              avatarUrl={trainerProfile.avatarUrl}
                              className="w-10 h-10 rounded-full"
                              textClassName="font-label text-xs font-semibold"
                            />
                            <div className="flex flex-col min-w-0">
                              <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                                {trainerProfile.name}
                              </span>
                              <span className="font-body text-sm text-on-surface-variant truncate">
                                {trainerProfile.program} · {trainerRecipes.length}{' '}
                                {trainerRecipes.length === 1 ? 'recipe' : 'recipes'} prepared
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-low font-label text-[11px] font-medium text-brand-green shrink-0">
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Synced</span>
                            </span>
                            <button
                              type="button"
                              onClick={disconnectTrainer}
                              aria-label="Disconnect trainer"
                              title="Disconnect trainer"
                              className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:text-brand-coral hover:bg-surface-container-low active:scale-95 transition-colors"
                            >
                              <UserMinus className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </section>

                        {/* Slot Filter Pills */}
                        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                          <button
                            type="button"
                            onClick={() => setTrainerSlotFilter('all')}
                            className={`min-h-[38px] px-3.5 rounded-full font-label text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                              trainerSlotFilter === 'all'
                                ? 'bg-primary text-on-primary'
                                : 'bg-surface border border-outline-variant text-on-surface-variant hover:text-on-surface'
                            }`}
                          >
                            All ({trainerRecipes.length})
                          </button>
                          {SLOT_OPTIONS.map((opt) => {
                            const count = trainerRecipes.filter(
                              (r) => inferRecipeSlot(r) === opt.slot
                            ).length;
                            if (count === 0) return null;
                            const active = trainerSlotFilter === opt.slot;
                            return (
                              <button
                                key={opt.slot}
                                type="button"
                                onClick={() => setTrainerSlotFilter(opt.slot)}
                                className={`min-h-[38px] px-3.5 rounded-full font-label text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                                  active
                                    ? 'bg-primary text-on-primary'
                                    : 'bg-surface border border-outline-variant text-on-surface-variant hover:text-on-surface'
                                }`}
                              >
                                {opt.label} ({count})
                              </button>
                            );
                          })}
                        </div>

                        {/* Section Header */}
                        <div className="flex items-baseline justify-between gap-2">
                          <h1 className="font-title text-[15px] font-semibold text-on-surface">
                            {query.trim()
                              ? 'Results'
                              : trainerSlotFilter === 'all'
                              ? activeLibraryMeta.sectionTitle
                              : `${getSlotLabel(trainerSlotFilter)} · Choose 1`}
                          </h1>
                          <span className="font-label text-xs font-semibold text-on-surface-variant tabular-nums">
                            {filteredTrainerRecipes.length}{' '}
                            {filteredTrainerRecipes.length === 1 ? 'meal' : 'meals'}
                          </span>
                        </div>

                        {/* Trainer Meals List */}
                        {filteredTrainerRecipes.length === 0 ? (
                          <p className="font-body text-sm text-on-surface-variant text-center py-6">
                            No matching trainer recipes found.
                          </p>
                        ) : (
                          <div className="flex flex-col gap-2">
                            {filteredTrainerRecipes.map((recipe) => {
                              const isJustAdded = justLoggedId === recipe.id;
                              const safeYoutubeUrl = normalizeExternalHttpUrl(recipe.youtubeUrl);
                              return (
                                <article
                                  key={recipe.id}
                                  className="rounded-[20px] bg-surface border border-outline-variant p-4 flex flex-col gap-2 transition-all"
                                >
                                  <div className="flex items-start justify-between gap-2.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openFoodDetail({
                                          id: recipe.id,
                                          name: recipe.name,
                                          serving: recipe.serving,
                                          kcal: recipe.kcal,
                                          protein: recipe.protein,
                                          carbs: recipe.carbs,
                                          fat: recipe.fat,
                                          fibre: recipe.fibre,
                                          verified: true,
                                          brand: 'Trainer recipe',
                                          imageUrl: recipe.imageUrl,
                                          ingredientsSummary: recipe.ingredientsSummary,
                                          prepSteps: recipe.prepSteps,
                                          youtubeUrl: recipe.youtubeUrl,
                                          coachId: trainerProfile.id || undefined,
                                          coachName: trainerProfile.name || undefined,
                                          coachInitials: trainerProfile.initials || undefined,
                                          coachAvatarUrl: trainerProfile.avatarUrl || undefined,
                                        })
                                      }
                                      className="flex items-start gap-3 min-w-0 flex-1 text-left rounded-xl hover:opacity-85 active:scale-[0.99] transition-all duration-100"
                                    >
                                      {recipe.imageUrl && (
                                        <img
                                          src={recipe.imageUrl}
                                          alt={recipe.name}
                                          referrerPolicy="no-referrer"
                                          onError={(e) => {
                                            e.currentTarget.style.display = 'none';
                                          }}
                                          className="w-16 h-16 rounded-2xl object-cover border border-outline-variant/80 shrink-0"
                                        />
                                      )}
                                      <div className="flex flex-col gap-0.5 min-w-0 flex-1">
                                        <span className="font-label text-[11px] font-medium text-on-surface-variant uppercase tracking-wide">
                                          {recipe.tag}
                                        </span>
                                        <h2 className="font-title text-[15px] font-semibold text-on-surface truncate">
                                          {recipe.name}
                                        </h2>
                                        <p className="font-body text-xs sm:text-sm text-on-surface-variant line-clamp-2">
                                          {recipe.coachNote}
                                        </p>
                                      </div>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleLogTrainerRecipe(recipe)}
                                      aria-label={`Log ${recipe.name}`}
                                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 active:scale-95 transition-colors duration-100 ${
                                        isJustAdded
                                          ? 'bg-primary text-brand-lime'
                                          : 'bg-surface-container-low text-on-surface hover:bg-primary hover:text-on-primary'
                                      }`}
                                    >
                                      {isJustAdded ? (
                                        <Check className="w-4 h-4" aria-hidden="true" />
                                      ) : (
                                        <Plus className="w-4 h-4" aria-hidden="true" />
                                      )}
                                    </button>
                                  </div>

                                  {safeYoutubeUrl && (
                                    <a
                                      href={safeYoutubeUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={(e) => openExternalUrlOnNative(e, safeYoutubeUrl)}
                                      className="inline-flex items-center gap-1.5 font-label text-xs font-semibold text-brand-blue-dark hover:underline w-fit"
                                    >
                                      <Play className="w-3.5 h-3.5 text-brand-coral fill-current" aria-hidden="true" />
                                      <span>Watch recipe video</span>
                                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                                    </a>
                                  )}

                                  <div className="pt-1.5 border-t border-outline-variant flex items-center justify-between gap-2">
                                    <span className="font-mono text-sm font-semibold text-on-surface tabular-nums">
                                      {recipe.kcal} kcal
                                    </span>
                                    <span className="font-mono text-xs font-medium text-on-surface-variant tabular-nums">
                                      {recipe.protein}g P · {recipe.carbs}g C · {recipe.fat}g F
                                    </span>
                                  </div>

                                  {isJustAdded &&
                                    renderHighlightBanner({
                                      kcal: recipe.kcal,
                                      p: recipe.protein,
                                      c: recipe.carbs,
                                      f: recipe.fat,
                                      fibre: recipe.fibre,
                                    })}
                                </article>
                              );
                            })}
                          </div>
                        )}
                      </>
                    )}

                    {/* Tab 3: Populated Favorite Foods */}
                    {activeTab === 3 && (
                      <div className="flex flex-col gap-2">
                        <div className="flex items-baseline justify-between gap-2">
                          <h1 className="font-title text-[15px] font-semibold text-on-surface">
                            {query.trim() ? 'Results' : activeLibraryMeta.sectionTitle}
                          </h1>
                          <span className="font-label text-xs font-semibold text-on-surface-variant tabular-nums">
                            {filteredFavoriteFoods.length}{' '}
                            {filteredFavoriteFoods.length === 1 ? 'food' : 'foods'}
                          </span>
                        </div>

                        {filteredFavoriteFoods.length === 0 ? (
                          <p className="font-body text-sm text-on-surface-variant text-center py-6">
                            No matching favorite foods found.
                          </p>
                        ) : (
                          <div className="flex flex-col gap-2">
                            {filteredFavoriteFoods.map((food) => {
                              const isJustAdded = justLoggedId === food.id;
                              return (
                                <article
                                  key={food.id}
                                  className="rounded-[20px] bg-surface border border-outline-variant px-4 py-3 flex flex-col gap-1.5 transition-all"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        openFoodDetail({
                                          id: food.id,
                                          name: food.name,
                                          serving: food.serving,
                                          kcal: food.kcal,
                                          protein: food.protein,
                                          carbs: food.carbs,
                                          fat: food.fat,
                                          fibre: food.fibre,
                                          verified: true,
                                          brand: 'My favorite',
                                        })
                                      }
                                      className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0 flex-1 text-left rounded-xl hover:opacity-80 active:scale-[0.99] transition-all duration-100"
                                    >
                                      <h2 className="font-title text-[15px] font-semibold text-on-surface">
                                        {food.name}
                                      </h2>
                                      <p className="font-label text-xs font-semibold text-on-surface-variant tabular-nums">
                                        {food.serving}
                                      </p>
                                    </button>

                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => removeFavoriteFood(food.id)}
                                        aria-label={`Remove ${food.name} from favorites`}
                                        title="Remove from favorites"
                                        className="w-9 h-9 rounded-full flex items-center justify-center text-brand-coral hover:bg-surface-container-low active:scale-95 transition-colors"
                                      >
                                        <Heart className="w-4 h-4 fill-current" aria-hidden="true" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleLogFavoriteFood(food)}
                                        aria-label={`Log ${food.name}`}
                                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 active:scale-95 transition-colors duration-100 ${
                                          isJustAdded
                                            ? 'bg-primary text-brand-lime'
                                            : 'bg-surface-container-low text-on-surface hover:bg-primary hover:text-on-primary'
                                        }`}
                                      >
                                        {isJustAdded ? (
                                          <Check className="w-4 h-4" aria-hidden="true" />
                                        ) : (
                                          <Plus className="w-4 h-4" aria-hidden="true" />
                                        )}
                                      </button>
                                    </div>
                                  </div>

                                  <div className="pt-1.5 border-t border-outline-variant flex items-center justify-between gap-2">
                                    <span className="font-mono text-sm font-semibold text-on-surface tabular-nums">
                                      {food.kcal} kcal
                                    </span>
                                    <span className="font-mono text-xs font-medium text-on-surface-variant tabular-nums">
                                      {food.protein}g P · {food.carbs}g C · {food.fat}g F
                                    </span>
                                  </div>

                                  {isJustAdded &&
                                    renderHighlightBanner({
                                      kcal: food.kcal,
                                      p: food.protein,
                                      c: food.carbs,
                                      f: food.fat,
                                      fibre: food.fibre,
                                    })}
                                </article>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </main>
                )}
              </>
            ) : (
              /* Tab 0: All Foods & Quick Capture View */
              <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-1 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
                {/* Search Input */}
                <div className="flex items-center gap-2 h-12 px-4 rounded-2xl bg-surface-container-low">
                  <Search className="w-5 h-5 text-on-surface-variant shrink-0" aria-hidden="true" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    aria-label="Search foods"
                    placeholder="Search foods, brands, recipes…"
                    className="flex-1 min-w-0 bg-transparent border-0 p-0 font-body text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
                  />
                  {query.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setQuery('')}
                      aria-label="Clear search"
                      className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface shrink-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {/* 4 Underline Tabs */}
                {renderUnderlineTabs()}

                {/* 4 Quick-Log Action Tiles */}
                <section aria-label="Quick capture options" className="grid grid-cols-4 gap-1.5 min-[380px]:gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setScannerInitialMode('barcode');
                      setScannerOpen(true);
                    }}
                    className="h-[52px] rounded-xl bg-surface-container-low text-on-surface flex flex-col items-center justify-center gap-1 px-1.5 hover:bg-surface-container active:scale-95 transition-all duration-100"
                  >
                    <QrCode className="w-[18px] h-[18px]" aria-hidden="true" />
                    <span className="font-label text-[11px] font-semibold leading-tight whitespace-nowrap">
                      Barcode
                    </span>
                  </button>
                  <button
                    ref={voiceLogBtnRef}
                    type="button"
                    onClick={() => {
                      const nextOpen = !describeOpen;
                      setDescribeOpen(nextOpen);
                      if (nextOpen) {
                        setVoiceError(null);
                        window.setTimeout(() => describeInputRef.current?.focus(), 40);
                      }
                    }}
                    className={`h-[52px] rounded-xl flex flex-col items-center justify-center gap-1 px-1.5 active:scale-95 transition-all duration-100 ${
                      describeOpen
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low text-on-surface hover:bg-surface-container'
                    }`}
                  >
                    <Mic className="w-[18px] h-[18px]" aria-hidden="true" />
                    <span className="font-label text-[11px] font-semibold leading-tight whitespace-nowrap">
                      Voice log
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setScannerInitialMode('food');
                      setScannerOpen(true);
                    }}
                    className="h-[52px] rounded-xl bg-surface-container-low text-on-surface flex flex-col items-center justify-center gap-1 px-1.5 hover:bg-surface-container active:scale-95 transition-all duration-100"
                  >
                    <Camera className="w-[18px] h-[18px]" aria-hidden="true" />
                    <span className="font-label text-[11px] font-semibold leading-tight whitespace-nowrap">
                      Meal scan
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubView('quick-add')}
                    className="h-[52px] rounded-xl bg-surface-container-low text-on-surface flex flex-col items-center justify-center gap-1 px-1.5 hover:bg-surface-container active:scale-95 transition-all duration-100"
                  >
                    <PlusCircle className="w-[18px] h-[18px]" aria-hidden="true" />
                    <span className="font-label text-[11px] font-semibold leading-tight whitespace-nowrap">
                      Quick add
                    </span>
                  </button>
                </section>

                {/* Voice Log Panel (only when triggered via Voice log) */}
                {describeOpen && (
                  <section
                    ref={describeBoxRef}
                    aria-label="Voice meal log"
                    className="rounded-2xl bg-surface border border-outline-variant overflow-hidden shrink-0 p-3.5 flex flex-col gap-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void toggleVoiceRecording()}
                        disabled={transcribingVoice || analyzingVoiceMeal}
                        aria-label={recordingVoice ? 'Stop voice recording' : 'Start voice recording'}
                        aria-pressed={recordingVoice}
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all active:scale-95 ${
                          recordingVoice
                            ? 'bg-brand-coral text-white animate-pulse'
                            : 'bg-surface-container-low text-primary hover:bg-surface-container'
                        }`}
                      >
                        {transcribingVoice ? (
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : recordingVoice ? (
                          <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                        ) : (
                          <Mic className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>

                      <input
                        ref={describeInputRef}
                        type="text"
                        value={describeText}
                        onChange={(e) => {
                          setDescribeText(e.target.value);
                          setVoiceError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAnalyzeMeal();
                          }
                        }}
                        aria-label="Speak or type your meal"
                        placeholder={
                          recordingVoice
                            ? 'Listening… tap mic to stop'
                            : transcribingVoice
                            ? 'Transcribing speech…'
                            : 'Tap mic to speak or type your meal…'
                        }
                        className="flex-1 min-w-0 bg-transparent border-0 p-0 font-body text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setDescribeOpen(false)}
                        aria-label="Close voice log"
                        className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface shrink-0"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    {voiceError && (
                      <div className="rounded-xl bg-brand-coral/10 border border-brand-coral/30 px-3 py-2 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-brand-coral shrink-0 mt-0.5" aria-hidden="true" />
                        <p className="font-body text-xs text-on-surface leading-snug">{voiceError}</p>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleAnalyzeMeal}
                      disabled={analyzingVoiceMeal || transcribingVoice || recordingVoice}
                      className="w-full h-10 rounded-full bg-primary text-on-primary font-label text-xs font-semibold flex items-center justify-center gap-1.5 hover:bg-secondary active:scale-[0.98] transition-all duration-100 disabled:opacity-60"
                    >
                      {analyzingVoiceMeal ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          <span>Analyzing with AI…</span>
                        </>
                      ) : transcribingVoice ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          <span>Transcribing…</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5 text-brand-lime" aria-hidden="true" />
                          <span>Analyze meal with AI</span>
                        </>
                      )}
                    </button>

                    {analyzedItems && analyzedTotals && (
                      <div className="pt-2 border-t border-outline-variant flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-label text-xs font-semibold text-on-surface-variant">
                            AI nutrition estimate
                          </span>
                          <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                            {analyzedTotals.kcal} kcal
                          </span>
                        </div>
                        <div className="flex flex-col divide-y divide-outline-variant">
                          {analyzedItems.map((it, i) => (
                            <button
                              key={`${it.name}-${i}`}
                              type="button"
                              onClick={() => handleOpenAnalyzedDetail(it)}
                              className="py-2 flex items-center justify-between gap-2 text-left hover:bg-surface-container-low/70 rounded-lg px-1 -mx-1 transition-colors"
                            >
                              <div className="flex flex-col min-w-0">
                                <span className="font-body text-sm text-on-surface truncate">
                                  {it.name}
                                </span>
                                <span className="font-label text-[11px] text-on-surface-variant tabular-nums">
                                  {it.serving ? `${it.serving} · ` : ''}{it.p}g P · {it.c}g C · {it.f}g F
                                </span>
                              </div>
                              <span className="font-mono text-xs text-on-surface-variant tabular-nums shrink-0">
                                {it.kcal} kcal
                              </span>
                            </button>
                          ))}
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
                          <div className="flex items-center gap-2 font-label text-[11px] font-medium text-on-surface-variant tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-macro-protein" />
                              {analyzedTotals.p}g P
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-macro-carbs" />
                              {analyzedTotals.c}g C
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-macro-fat" />
                              {analyzedTotals.f}g F
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleOpenAnalyzedDetail()}
                              className="min-h-10 px-3.5 rounded-full border border-outline-variant bg-surface-container-low text-on-surface font-label text-xs font-semibold hover:bg-surface-container active:scale-95 transition-all duration-100"
                            >
                              Nutrition details
                            </button>
                            <button
                              type="button"
                              onClick={handleLogAnalyzed}
                              className="min-h-10 px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all duration-100"
                            >
                              {slot ? `Log to ${activeSlotLabel}` : 'Log meal'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </section>
                )}

                {/* Coach Suggested Picks for Active Slot */}
                {trainerConnected && slot && slotCoachSuggestions.length > 0 && !query.trim() && (
                  <section
                    aria-label={`Coach picks for ${activeSlotLabel}`}
                    className="rounded-2xl bg-surface border border-outline-variant p-3.5 flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <Sparkles className="w-4 h-4 text-brand-green shrink-0" aria-hidden="true" />
                        <span className="font-title text-sm font-semibold text-on-surface truncate">
                          Coach picks for {activeSlotLabel}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-[11px] font-semibold text-on-surface-variant shrink-0">
                        Choose 1 · {slotCoachSuggestions.length}
                      </span>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      {slotCoachSuggestions.map((recipe) => {
                        const isJustAdded = justLoggedId === `slot-opt-${recipe.id}`;
                        return (
                          <div
                            key={recipe.id}
                            className="rounded-xl bg-surface-container-low/75 border border-outline-variant/80 px-3 py-2 flex items-center justify-between gap-2"
                          >
                            <button
                              type="button"
                              onClick={() =>
                                openFoodDetail({
                                  id: recipe.id,
                                  name: recipe.name,
                                  serving: recipe.serving,
                                  kcal: recipe.kcal,
                                  protein: recipe.protein,
                                  carbs: recipe.carbs,
                                  fat: recipe.fat,
                                  fibre: recipe.fibre,
                                  verified: true,
                                  brand: `Coach · ${activeSlotLabel}`,
                                  imageUrl: recipe.imageUrl,
                                  ingredientsSummary: recipe.ingredientsSummary || recipe.coachNote,
                                  prepSteps: recipe.prepSteps,
                                  youtubeUrl: recipe.youtubeUrl,
                                })
                              }
                              className="flex flex-col min-w-0 flex-1 text-left"
                            >
                              <span className="font-title text-sm font-semibold text-on-surface truncate">
                                {recipe.name}
                              </span>
                              <span className="font-label text-[11px] text-on-surface-variant tabular-nums truncate mt-0.5">
                                {recipe.kcal} kcal · {recipe.protein}g P · {recipe.carbs}g C · {recipe.fat}g F
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                attemptLog({
                                  feedbackId: `slot-opt-${recipe.id}`,
                                  itemsSummary: recipe.name,
                                  serving: recipe.serving,
                                  brand: 'Trainer recipe',
                                  imageUrl: recipe.imageUrl,
                                  ingredientsSummary: recipe.ingredientsSummary || recipe.coachNote,
                                  kcal: recipe.kcal,
                                  protein: recipe.protein,
                                  carbs: recipe.carbs,
                                  fat: recipe.fat,
                                  fibre: recipe.fibre,
                                })
                              }
                              aria-label={`Log ${recipe.name}`}
                              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 active:scale-95 transition-colors duration-100 ${
                                isJustAdded
                                  ? 'bg-primary text-brand-lime'
                                  : 'bg-primary text-on-primary hover:bg-secondary'
                              }`}
                            >
                              {isJustAdded ? (
                                <Check className="w-4 h-4" aria-hidden="true" />
                              ) : (
                                <Plus className="w-4 h-4" aria-hidden="true" />
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}

                {/* Section Heading + Filter Button */}
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <h2 className="font-title text-[15px] font-semibold text-on-surface">
                    {query.trim() ? 'Results' : 'Recently logged'}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setVerifiedOnly((prev) => !prev)}
                    aria-label="Filter verified foods"
                    aria-pressed={verifiedOnly}
                    className={`w-10 h-10 rounded-full border flex items-center justify-center active:scale-95 transition-colors duration-100 shrink-0 ${
                      verifiedOnly
                        ? 'bg-primary text-on-primary border-primary'
                        : 'bg-surface text-on-surface border-outline-variant hover:bg-surface-container-low'
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                {/* Food List */}
                {filteredAllItems.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-surface-container-highest p-6 flex flex-col items-center text-center gap-2">
                    <span className="font-title text-[15px] font-semibold text-on-surface">
                      {query.trim() ? `Nothing found for “${query.trim()}”` : 'No matching foods'}
                    </span>
                    <span className="font-label text-xs text-on-surface-variant">
                      Try another spelling, or add it yourself.
                    </span>
                    <button
                      type="button"
                      onClick={() => setSubView('quick-add')}
                      className="mt-1 h-10 px-4 rounded-full bg-primary text-brand-lime font-label text-sm font-semibold active:scale-95 transition-transform duration-100"
                    >
                      {query.trim() ? `Quick add “${query.trim()}”` : 'Quick add'}
                    </button>
                  </div>
                ) : (
                  <section aria-label="Foods" className="flex flex-col gap-2">
                    {filteredAllItems.map((item) => {
                      const isJustAdded = justLoggedId === item.id;
                      const isFav = isFoodFavorited(item.name);
                      return (
                        <article
                          key={item.id}
                          className="rounded-2xl bg-surface px-4 py-3 border border-outline-variant flex flex-col transition-all duration-150"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                openFoodDetail({
                                  id: item.id,
                                  name: item.name,
                                  serving: item.serving,
                                  kcal: item.kcal,
                                  protein: item.p,
                                  carbs: item.c,
                                  fat: item.f,
                                  fibre: item.fibre,
                                  verified: item.verified,
                                  brand: item.brand ?? (item.verified ? 'Verified' : 'Recent'),
                                  imageUrl: item.imageUrl,
                                  ingredientsSummary: item.ingredientsSummary,
                                  prepSteps: item.prepSteps,
                                  youtubeUrl: item.youtubeUrl,
                                  coachId: item.coachId,
                                  coachName: item.coachName,
                                  coachInitials: item.coachInitials,
                                  coachAvatarUrl: item.coachAvatarUrl,
                                })
                              }
                              className="flex flex-col min-w-0 flex-1 text-left rounded-xl hover:opacity-80 active:scale-[0.99] transition-all duration-100"
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-title text-[15px] font-semibold text-on-surface truncate">
                                  {item.name}
                                </span>
                                {item.verified && (
                                  <span
                                    aria-label="Verified"
                                    className="w-4 h-4 rounded-full bg-primary text-brand-lime inline-flex items-center justify-center shrink-0"
                                  >
                                    <Check className="w-2.5 h-2.5" strokeWidth={3} aria-hidden="true" />
                                  </span>
                                )}
                              </div>
                              <span className="font-label text-xs text-on-surface-variant tabular-nums">
                                <strong className="font-mono text-xs font-semibold text-on-surface">
                                  {item.kcal}
                                </strong>{' '}
                                kcal · {item.serving}
                                {item.coachName ? ` · by ${item.coachName}` : ''}
                              </span>
                            </button>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  toggleFavoriteFood({
                                    name: item.name,
                                    serving: item.serving,
                                    kcal: item.kcal,
                                    protein: item.p,
                                    carbs: item.c,
                                    fat: item.f,
                                    fibre: item.fibre,
                                  })
                                }
                                aria-label={
                                  isFav
                                    ? `Remove ${item.name} from favorites`
                                    : `Save ${item.name} to favorites`
                                }
                                aria-pressed={isFav}
                                className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors duration-100 active:scale-95 ${
                                  isFav
                                    ? 'text-brand-coral hover:bg-surface-container-low'
                                    : 'text-on-surface-variant hover:text-brand-coral hover:bg-surface-container-low'
                                }`}
                              >
                                <Heart
                                  className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`}
                                  aria-hidden="true"
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  attemptLog({
                                    feedbackId: item.id,
                                    itemsSummary: item.name,
                                    serving: item.serving,
                                    kcal: item.kcal,
                                    protein: item.p,
                                    carbs: item.c,
                                    fat: item.f,
                                    fibre: item.fibre,
                                  })
                                }
                                aria-label={`Log ${item.name}`}
                                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 active:scale-95 transition-colors duration-100 ${
                                  isJustAdded
                                    ? 'bg-primary text-brand-lime'
                                    : 'border border-outline-variant bg-surface-container-low text-on-surface hover:bg-surface-container'
                                }`}
                              >
                                {isJustAdded ? (
                                  <Check className="w-5 h-5" aria-hidden="true" />
                                ) : (
                                  <Plus className="w-5 h-5" aria-hidden="true" />
                                )}
                              </button>
                            </div>
                          </div>

                          {isJustAdded &&
                            renderHighlightBanner({
                              kcal: item.kcal,
                              p: item.p,
                              c: item.c,
                              f: item.f,
                              fibre: item.fibre,
                            })}
                        </article>
                      );
                    })}
                  </section>
                )}
              </main>
            )}

            {/* Food Logged Banner */}
            {foodLoggedVisible && (
              <div className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 lg:left-[calc(50%+8rem)] -translate-x-1/2 z-30">
                <button
                  type="button"
                  onClick={() => setFoodLoggedVisible(false)}
                  className="rounded-full bg-primary text-on-primary px-4 py-2 shadow-lg inline-flex items-center gap-1.5 font-label text-xs font-semibold active:scale-95 transition-all duration-100 whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5 text-brand-lime" strokeWidth={2.5} aria-hidden="true" />
                  <span>Food logged!</span>
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Pending Slot Picker Dialog when "Select a meal" hasn't been chosen yet */}
      {pendingLog && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="choose-meal-slot-title"
          className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPendingLog(null);
          }}
        >
          <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto bg-surface rounded-t-3xl sm:rounded-3xl border border-outline-variant shadow-xl p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h2 id="choose-meal-slot-title" className="font-headline text-lg font-bold text-on-surface">
                  Log to which meal?
                </h2>
                <p className="font-label text-xs text-on-surface-variant truncate mt-0.5">
                  {pendingLog.itemsSummary} · {pendingLog.kcal} kcal
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPendingLog(null)}
                aria-label="Cancel"
                className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {SLOT_OPTIONS.map((opt) => (
                <button
                  key={opt.slot}
                  type="button"
                  onClick={() => {
                    const payload = pendingLog;
                    setSlot(opt.slot);
                    setPendingLog(null);
                    commitLogToSlot(opt.slot, payload);
                  }}
                  className="min-h-[48px] rounded-2xl border border-outline-variant bg-surface-container-low hover:bg-primary hover:text-on-primary hover:border-primary font-title text-[15px] font-semibold text-on-surface transition-colors"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      <MealScannerModal
        open={scannerOpen}
        initialMode={scannerInitialMode}
        slot={slot ?? 'lunch'}
        onSlotChange={(nextSlot) => setSlot(nextSlot)}
        onClose={() => setScannerOpen(false)}
        onScanComplete={(result) => {
          setScannerOpen(false);
          setSlot(result.slot);
          openFoodDetail({
            id: `scan-${Date.now()}`,
            name: result.name,
            serving: result.serving,
            kcal: result.kcal,
            protein: result.protein,
            carbs: result.carbs,
            fat: result.fat,
            fibre: result.fibre,
            verified: result.verified,
            brand: result.brand,
            imageUrl: result.imageUrl,
            ingredientsSummary: result.ingredientsSummary,
          });
        }}
      />
      <UserMessagesInboxView
        open={messagesInboxOpen}
        onBack={() => setMessagesInboxOpen(false)}
        onBrowseRecipes={() => {
          setMessagesInboxOpen(false);
          setSubView('add-food');
          setActiveTab(0);
          window.setTimeout(() => {
            searchInputRef.current?.focus();
          }, 60);
        }}
      />
    </div>
  );
}
