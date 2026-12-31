import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  ChefHat,
  Clock,
  ExternalLink,
  ImagePlus,
  Loader2,
  Mic,
  Minus,
  Play,
  Plus,
  Sparkles,
  Square,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { openExternalUrlOnNative } from '../../utils/openExternalUrl';
import { useAndroidBackHandler } from '../../context/CalothrixContext';
import {
  generateOrAssistRecipeWithAI,
  transcribeCoachVoiceNote,
} from '../../services/coachAiService';
import type {
  CoachClient,
  CoachRecipeCategory,
  CoachRecipeItem,
} from '../../types/coach';
import {
  COACH_RECIPE_CATEGORIES,
  compressRecipeImageFile,
  normalizeCoachRecipeCategory,
  normalizeExternalHttpUrl,
  RECIPE_GALLERY_OPTIONS,
} from '../../utils/recipeMedia';

export interface PublishRecipePayload {
  recipeId?: string;
  recipe: Omit<CoachRecipeItem, 'id' | 'assignedClientIds'>;
  publishToClients: boolean;
  publishToPublic: boolean;
}

interface CoachCreateRecipeViewProps {
  clients?: CoachClient[];
  initialRecipe?: CoachRecipeItem | null;
  defaultCategory?: CoachRecipeCategory;
  onBack: () => void;
  onPublishRecipe: (payload: PublishRecipePayload) => void;
  onShowToast?: (msg: string) => void;
}

const CATEGORY_OPTIONS = COACH_RECIPE_CATEGORIES;

const TONE_MAP: Record<CoachRecipeCategory, CoachRecipeItem['accentTone']> = {
  breakfast: 'sky',
  lunch: 'green',
  dinner: 'lime',
  snack: 'coral',
};

const QUICK_AI_PROMPTS = [
  {
    label: 'High-Protein Chicken Bowl',
    prompt: 'High-protein 520 kcal herb grilled chicken & jasmine rice bowl with cucumber and greens',
  },
  {
    label: 'Overnight Protein Oats',
    prompt: 'High-protein blueberry whey overnight oats breakfast jar, 5 min prep',
  },
  {
    label: 'Paneer Tikka Wrap',
    prompt: 'High-protein smoky paneer tikka whole-wheat lunch wrap with crisp vegetables',
  },
  {
    label: 'Recovery Berry Smoothie',
    prompt: 'Fast-digesting post-workout triple berry protein smoothie around 300 kcal',
  },
];

export function CoachCreateRecipeView({
  initialRecipe,
  defaultCategory,
  onBack,
  onPublishRecipe,
  onShowToast,
}: CoachCreateRecipeViewProps) {
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const isEditing = Boolean(initialRecipe);

  // AI Quick-Fill & Section AI states
  const [aiOpen, setAiOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoadingMode, setAiLoadingMode] = useState<
    null | 'full' | 'ingredients' | 'prep'
  >(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiErrorSection, setAiErrorSection] = useState<null | 'full' | 'ingredients' | 'prep'>(
    null
  );

  // Photo & Video URL
  const [imageUrl, setImageUrl] = useState<string>(initialRecipe?.imageUrl ?? '');
  const [imgError, setImgError] = useState(false);
  const [photoToolsOpen, setPhotoToolsOpen] = useState(false);
  const [photoUrlDraft, setPhotoUrlDraft] = useState(
    initialRecipe?.imageUrl && !initialRecipe.imageUrl.startsWith('data:')
      ? initialRecipe.imageUrl
      : ''
  );
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [youtubeUrl, setYoutubeUrl] = useState(initialRecipe?.youtubeUrl ?? '');

  // Basics
  const [title, setTitle] = useState(initialRecipe?.name ?? '');
  const [titleError, setTitleError] = useState(false);
  const [category, setCategory] = useState<CoachRecipeCategory>(() =>
    normalizeCoachRecipeCategory(
      initialRecipe?.category ?? defaultCategory ?? 'lunch',
      initialRecipe ? `${initialRecipe.name} ${initialRecipe.coachNote}` : undefined
    )
  );
  const [prepMinutes, setPrepMinutes] = useState<number>(initialRecipe?.prepMinutes ?? 15);
  const [serving, setServing] = useState(initialRecipe?.serving ?? '');

  // Macros
  const [protein, setProtein] = useState(String(initialRecipe?.protein ?? 0));
  const [carbs, setCarbs] = useState(String(initialRecipe?.carbs ?? 0));
  const [fat, setFat] = useState(String(initialRecipe?.fat ?? 0));
  const [fibre, setFibre] = useState(String(initialRecipe?.fibre ?? 0));
  const [manualKcal, setManualKcal] = useState(
    initialRecipe ? String(initialRecipe.kcal) : ''
  );
  const [autoCalcKcal, setAutoCalcKcal] = useState(!initialRecipe);

  // Ingredients
  const [ingredients, setIngredients] = useState<string[]>(() =>
    initialRecipe?.ingredientsSummary
      ? initialRecipe.ingredientsSummary
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : []
  );
  const [ingredientsPrompt, setIngredientsPrompt] = useState('');

  // Preparation steps & Coach Guidance
  const [prepSteps, setPrepSteps] = useState<string[]>(
    initialRecipe?.prepSteps && initialRecipe.prepSteps.length > 0
      ? initialRecipe.prepSteps
      : []
  );
  const [prepPrompt, setPrepPrompt] = useState('');
  const [coachNote, setCoachNote] = useState(initialRecipe?.coachNote ?? '');

  // Voice recording & transcription state (shared across Ingredients / Prep boxes)
  const [recordingSection, setRecordingSection] = useState<null | 'ingredients' | 'prep'>(null);
  const [transcribingSection, setTranscribingSection] = useState<null | 'ingredients' | 'prep'>(
    null
  );
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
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

  // Publish visibility in library
  const [publishToClients, setPublishToClients] = useState(
    initialRecipe?.publishedToClients ?? true
  );
  const [publishToPublic, setPublishToPublic] = useState(
    initialRecipe?.publishedToPublic ?? false
  );

  useAndroidBackHandler(
    true,
    () => {
      if (aiOpen) {
        setAiOpen(false);
        return true;
      }
      if (photoToolsOpen) {
        setPhotoToolsOpen(false);
        return true;
      }
      onBack();
      return true;
    },
    10
  );

  useEffect(() => {
    if (!aiOpen && !photoToolsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (aiOpen) setAiOpen(false);
      else if (photoToolsOpen) setPhotoToolsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [aiOpen, photoToolsOpen]);

  const pNum = Math.max(0, Number(protein) || 0);
  const cNum = Math.max(0, Number(carbs) || 0);
  const fNum = Math.max(0, Number(fat) || 0);
  const fibNum = Math.max(0, Number(fibre) || 0);

  const calculatedKcal = Math.round(pNum * 4 + cNum * 4 + fNum * 9);
  const resolvedKcal = autoCalcKcal
    ? calculatedKcal
    : Math.max(0, Number(manualKcal) || calculatedKcal);

  const safeYoutubePreviewUrl = useMemo(
    () => normalizeExternalHttpUrl(youtubeUrl),
    [youtubeUrl]
  );

  const macroPercents = useMemo(() => {
    const pKcal = pNum * 4;
    const cKcal = cNum * 4;
    const fKcal = fNum * 9;
    const sum = Math.max(1, pKcal + cKcal + fKcal);
    const pPct = Math.round((pKcal / sum) * 100);
    const cPct = Math.round((cKcal / sum) * 100);
    const fPct = Math.max(0, 100 - pPct - cPct);
    return { pPct, cPct, fPct };
  }, [pNum, cNum, fNum]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const dataUrl = await compressRecipeImageFile(file);
      setImgError(false);
      setImageUrl(dataUrl);
      setPhotoUrlDraft('');
      setPhotoToolsOpen(false);
      onShowToast?.('Added recipe photo');
    } catch (err) {
      onShowToast?.(err instanceof Error ? err.message : 'Could not read image');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleApplyPhotoUrl = () => {
    const normalized = normalizeExternalHttpUrl(photoUrlDraft);
    if (!normalized) {
      onShowToast?.('Enter a valid http or https image URL');
      return;
    }
    setImgError(false);
    setImageUrl(normalized);
    setPhotoToolsOpen(false);
    onShowToast?.('Recipe photo URL applied');
  };

  const appendVoiceTranscript = (section: 'ingredients' | 'prep', text: string) => {
    const clean = text.trim();
    if (!clean) return;
    if (section === 'ingredients') {
      setIngredientsPrompt((prev) => (prev.trim() ? `${prev.trim()} ${clean}` : clean));
    } else {
      setPrepPrompt((prev) => (prev.trim() ? `${prev.trim()} ${clean}` : clean));
    }
  };

  const toggleVoiceDictation = async (section: 'ingredients' | 'prep') => {
    if (transcribingSection !== null) return;

    // Stop active recording if tapping the active section's stop button
    if (recordingSection === section) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        mediaRecorderRef.current.stop();
      }
      return;
    }

    // Do not start a second recording while another section is active
    if (recordingSection !== null) {
      onShowToast?.('Stop the current voice recording first');
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      onShowToast?.('Voice recording is not supported in this browser — type your description.');
      return;
    }

    try {
      setAiError(null);
      setAiErrorSection(null);
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const supportedMime =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? [
              'audio/webm;codecs=opus',
              'audio/webm',
              'audio/mp4;codecs=mp4a.40.2',
              'audio/mp4',
              'audio/aac',
              'audio/ogg;codecs=opus',
              'audio/ogg',
            ].find((m) => MediaRecorder.isTypeSupported(m)) || ''
          : '';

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
        stream.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;
        if (isMountedRef.current) {
          setRecordingSection(null);
          onShowToast?.('Voice recording failed — please try again or type.');
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;
        mediaRecorderRef.current = null;

        if (!isMountedRef.current) return;
        setRecordingSection(null);

        const mimeType = recorder.mimeType || supportedMime || 'audio/webm';
        const audioBlob = new Blob(chunks, { type: mimeType });
        if (audioBlob.size < 120) {
          return;
        }

        setTranscribingSection(section);
        try {
          const base64Audio = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const result = typeof reader.result === 'string' ? reader.result : '';
              const base64 = result.includes(',') ? result.split(',')[1] : '';
              if (!base64) reject(new Error('Could not process audio recording.'));
              else resolve(base64);
            };
            reader.onerror = () => reject(new Error('Failed to read recorded audio.'));
            reader.readAsDataURL(audioBlob);
          });

          const { transcript } = await transcribeCoachVoiceNote({
            audioBase64: base64Audio,
            mimeType,
            context: section,
          });

          if (!isMountedRef.current) return;
          if (transcript?.trim()) {
            appendVoiceTranscript(section, transcript);
            onShowToast?.('Voice added — tap Write with AI to format');
          } else {
            onShowToast?.('Could not hear speech clearly — try again or type');
          }
        } catch (err) {
          if (!isMountedRef.current) return;
          const msg =
            err instanceof Error ? err.message : 'Unable to transcribe voice note right now.';
          setAiError(msg);
          setAiErrorSection(section);
          onShowToast?.(msg);
        } finally {
          if (isMountedRef.current) {
            setTranscribingSection(null);
          }
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setRecordingSection(section);
    } catch {
      onShowToast?.('Microphone permission denied — allow mic access or type below.');
    }
  };

  const runRecipeAI = async (
    mode: 'full' | 'ingredients' | 'prep',
    customPrompt?: string
  ) => {
    const effectivePrompt =
      mode === 'full' ? (customPrompt ?? aiPrompt) : customPrompt?.trim() || undefined;

    if (
      mode === 'ingredients' &&
      !effectivePrompt &&
      !title.trim() &&
      ingredients.length === 0
    ) {
      onShowToast?.('Describe your ingredients by typing or voice first');
      return;
    }

    if (
      mode === 'prep' &&
      !effectivePrompt &&
      !title.trim() &&
      ingredients.length === 0 &&
      prepSteps.length === 0
    ) {
      onShowToast?.('Describe how you cooked it by typing or voice first');
      return;
    }

    setAiLoadingMode(mode);
    setAiError(null);
    setAiErrorSection(null);
    try {
      const result = await generateOrAssistRecipeWithAI({
        mode,
        prompt: effectivePrompt,
        name: title.trim() || undefined,
        category,
        serving,
        prepMinutes,
        kcal: resolvedKcal,
        protein: pNum,
        carbs: cNum,
        fat: fNum,
        fibre: fibNum,
        ingredients,
        prepSteps,
        coachNote,
      });

      if (mode === 'full') {
        if (result.name) {
          setTitle(result.name);
          setTitleError(false);
        }
        if (result.category) {
          setCategory(
            normalizeCoachRecipeCategory(
              result.category,
              `${result.name ?? ''} ${result.coachNote ?? ''}`
            )
          );
        }
        if (result.prepMinutes > 0) setPrepMinutes(result.prepMinutes);
        if (result.serving) setServing(result.serving);
        setProtein(String(result.protein ?? pNum));
        setCarbs(String(result.carbs ?? cNum));
        setFat(String(result.fat ?? fNum));
        setFibre(String(result.fibre ?? fibNum));
        setAutoCalcKcal(true);
        if (result.ingredients?.length > 0) setIngredients(result.ingredients);
        if (result.prepSteps?.length > 0) setPrepSteps(result.prepSteps);
        if (result.coachNote) setCoachNote(result.coachNote);
        setAiOpen(false);
        onShowToast?.(`Filled “${result.name || 'recipe'}” with AI`);
      } else if (mode === 'ingredients') {
        const cleaned = (result.ingredients ?? []).map((s) => s.trim()).filter(Boolean);
        if (cleaned.length > 0) {
          setIngredients(cleaned);
          if (
            pNum === 0 &&
            cNum === 0 &&
            fNum === 0 &&
            ((result.protein ?? 0) > 0 || (result.carbs ?? 0) > 0 || (result.fat ?? 0) > 0)
          ) {
            setProtein(String(result.protein ?? 0));
            setCarbs(String(result.carbs ?? 0));
            setFat(String(result.fat ?? 0));
            setFibre(String(result.fibre ?? 0));
            setAutoCalcKcal(true);
          }
          onShowToast?.('AI formatted your ingredients');
        } else {
          const emptyMsg = 'AI could not extract ingredients — try adding a bit more detail.';
          setAiError(emptyMsg);
          setAiErrorSection('ingredients');
          onShowToast?.(emptyMsg);
        }
      } else if (mode === 'prep') {
        const cleaned = (result.prepSteps ?? [])
          .map((s) => s.replace(/^(?:step\s*\d+\s*[:.)-]|\d+\s*[.):-])\s*/i, '').trim())
          .filter(Boolean);
        if (cleaned.length > 0) {
          setPrepSteps(cleaned);
          onShowToast?.('AI wrote step-wise preparation');
        } else {
          const emptyMsg = 'AI could not draft preparation steps — try adding a bit more detail.';
          setAiError(emptyMsg);
          setAiErrorSection('prep');
          onShowToast?.(emptyMsg);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI recipe writer.';
      setAiError(msg);
      setAiErrorSection(mode);
      onShowToast?.(msg);
    } finally {
      setAiLoadingMode(null);
    }
  };

  const handlePublish = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setTitleError(true);
      titleInputRef.current?.focus();
      titleInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      onShowToast?.('Enter a recipe title before publishing');
      return;
    }

    const rawYoutube = youtubeUrl.trim();
    const normalizedYoutube = rawYoutube ? normalizeExternalHttpUrl(rawYoutube) : undefined;
    if (rawYoutube && !normalizedYoutube) {
      onShowToast?.('Please enter a valid YouTube link (e.g. https://youtube.com/...)');
      return;
    }

    let cleanIngredients = ingredients.map((i) => i.trim()).filter(Boolean);
    if (cleanIngredients.length === 0 && ingredientsPrompt.trim()) {
      cleanIngredients = ingredientsPrompt
        .split(/\r?\n|,/)
        .map((s) => s.replace(/^[-•*]\s+/, '').trim())
        .filter(Boolean);
    }

    let cleanSteps = prepSteps.map((s) => s.trim()).filter(Boolean);
    if (cleanSteps.length === 0 && prepPrompt.trim()) {
      const byLine = prepPrompt
        .split(/\r?\n/)
        .map((s) => s.replace(/^(?:step\s*\d+\s*[:.)-]|\d+\s*[.):-]|[-•*])\s*/i, '').trim())
        .filter(Boolean);
      cleanSteps =
        byLine.length > 1
          ? byLine
          : prepPrompt
              .split(/(?<=[.!?])\s+/)
              .map((s) => s.trim())
              .filter(Boolean);
    }

    const recipePayload: Omit<CoachRecipeItem, 'id' | 'assignedClientIds'> = {
      name: trimmedTitle,
      category,
      prepMinutes: Math.max(1, prepMinutes),
      serving: serving.trim() || '1 serving',
      ingredientsSummary: cleanIngredients.join(', '),
      prepSteps: cleanSteps.length > 0 ? cleanSteps : undefined,
      coachNote: coachNote.trim(),
      imageUrl: imageUrl.trim() || '',
      youtubeUrl: normalizedYoutube ?? undefined,
      kcal: Math.max(0, resolvedKcal),
      protein: pNum,
      carbs: cNum,
      fat: fNum,
      fibre: fibNum,
      publishedToClients: publishToClients,
      publishedToPublic: publishToPublic,
      publishedAtISO: publishToPublic
        ? initialRecipe?.publishedAtISO ?? new Date().toISOString()
        : initialRecipe?.publishedAtISO,
      accentTone: TONE_MAP[category],
    };

    onPublishRecipe({
      recipeId: initialRecipe?.id,
      recipe: recipePayload,
      publishToClients,
      publishToPublic,
    });
  };

  return (
    <div className="min-h-[100dvh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col overflow-x-clip">
      <div className="w-full max-w-md lg:max-w-5xl mx-auto flex-1 flex flex-col">
        {/* Clean Full-Page Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-2.5 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b border-outline-variant/70">
          <div className="justify-self-start min-w-11">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to Coach Recipes"
              className="w-11 h-11 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <h1 className="justify-self-center font-headline text-[17px] sm:text-xl font-bold tracking-[-0.2px] text-on-surface truncate max-w-full">
            {isEditing ? 'Edit Recipe' : 'Create Recipe'}
          </h1>

          <div className="justify-self-end">
            <button
              type="button"
              aria-expanded={aiOpen}
              onClick={() => setAiOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-1.5 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface font-label text-xs font-semibold hover:bg-surface-container-low active:scale-95 transition-all whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>AI Fill</span>
            </button>
          </div>
        </header>

        {/* Main Form Content */}
        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[calc(5.25rem+env(safe-area-inset-bottom))] flex flex-col gap-4">
          {/* Collapsible Gemini AI Recipe Assistant */}
          {aiOpen && (
            <section
              aria-label="AI Recipe Assistant"
              className="rounded-3xl bg-surface border border-primary/25 p-4 flex flex-col gap-3 shadow-[0_2px_10px_rgba(20,22,25,0.06)]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
                    <ChefHat className="w-4 h-4" aria-hidden="true" />
                  </span>
                  <div className="flex flex-col">
                    <span className="font-title text-[15px] font-semibold text-on-surface leading-tight">
                      Draft Recipe with AI
                    </span>
                    <span className="font-label text-[11px] text-on-surface-variant">
                      Write ingredients, preparation steps &amp; macros from a prompt
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAiOpen(false)}
                  aria-label="Close AI recipe assistant"
                  className="w-11 h-11 rounded-full bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runRecipeAI('full', aiPrompt);
                }}
                className="flex flex-col gap-3"
              >
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="e.g., 450 kcal paneer wrap or protein overnight oats"
                  aria-label="Recipe prompt"
                  className="w-full min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-on-surface placeholder:text-on-surface-variant/65 font-body text-base sm:text-sm focus:bg-surface focus:border-primary outline-none"
                />

                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {QUICK_AI_PROMPTS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      disabled={aiLoadingMode !== null}
                      onClick={() => {
                        setAiPrompt(preset.prompt);
                        runRecipeAI('full', preset.prompt);
                      }}
                      className="min-h-[44px] px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant/80 text-on-surface font-label text-[11px] font-semibold hover:bg-surface-container transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={aiLoadingMode !== null}
                  className="w-full min-h-11 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center gap-1.5 hover:bg-secondary active:scale-[0.99] transition-all disabled:opacity-60"
                >
                  {aiLoadingMode === 'full' ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {aiLoadingMode === 'full' ? 'Drafting with AI...' : 'Draft Complete Recipe'}
                  </span>
                </button>
              </form>
            </section>
          )}

          {aiError && (aiErrorSection === null || aiErrorSection === 'full') && (
            <div
              role="alert"
              className="rounded-2xl bg-brand-coral/10 border border-brand-coral/35 px-4 py-3 text-xs text-on-surface flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 text-brand-coral shrink-0 mt-0.5" aria-hidden="true" />
              <span>{aiError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left Column: Recipe Photo, YouTube Link, Basics & Nutrition */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              {/* Recipe Photo & Video Link */}
              <section
                aria-label="Recipe image and video link"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] overflow-hidden flex flex-col"
              >
                <div className="relative aspect-[4/3] w-full bg-surface-container-low overflow-hidden">
                  {imageUrl && !imgError ? (
                    <img
                      src={imageUrl}
                      alt={title.trim() || 'Recipe preview'}
                      referrerPolicy="no-referrer"
                      onError={() => setImgError(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-on-surface-variant px-4 text-center">
                      <span className="w-12 h-12 rounded-2xl bg-surface border border-outline-variant flex items-center justify-center">
                        <UtensilsCrossed className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <span className="font-label text-xs font-semibold text-on-surface">
                        Add a Recipe Photo
                      </span>
                      <span className="font-body text-[11px] text-on-surface-variant">
                        Shown on cards, details, and client meal tabs
                      </span>
                    </div>
                  )}
                </div>

                <div className="p-3.5 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-label text-xs font-semibold text-on-surface-variant">
                      Recipe Photo
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        ref={photoInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUpload}
                        className="sr-only"
                        aria-label="Upload recipe photo"
                      />
                      <button
                        type="button"
                        disabled={uploadingPhoto}
                        onClick={() => photoInputRef.current?.click()}
                        className="min-h-[44px] px-3.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-secondary transition-colors whitespace-nowrap shrink-0"
                      >
                        {uploadingPhoto ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{imageUrl && !imgError ? 'Change Photo' : 'Upload Photo'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setPhotoToolsOpen((v) => !v)}
                        aria-expanded={photoToolsOpen}
                        className="min-h-[44px] px-3.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface inline-flex items-center gap-1.5 hover:bg-surface-container transition-colors whitespace-nowrap shrink-0"
                      >
                        <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Gallery / URL</span>
                      </button>
                    </div>
                  </div>

                  {photoToolsOpen && (
                    <div className="rounded-2xl bg-surface-container-low border border-outline-variant/70 p-3 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-label text-[11px] font-semibold text-on-surface-variant">
                          Quick Meal Gallery
                        </span>
                        {imageUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setImageUrl('');
                              setPhotoUrlDraft('');
                              setImgError(false);
                            }}
                            className="min-h-[44px] px-2 -mr-2 rounded-lg font-label text-[11px] font-semibold text-brand-coral hover:underline"
                          >
                            Remove photo
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-1.5">
                        {RECIPE_GALLERY_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setImgError(false);
                              setImageUrl(opt.url);
                              setPhotoToolsOpen(false);
                            }}
                            className={`rounded-xl overflow-hidden border aspect-[4/3] transition-all ${
                              imageUrl === opt.url && !imgError
                                ? 'border-primary ring-2 ring-primary/30'
                                : 'border-outline-variant hover:border-primary/60'
                            }`}
                          >
                            <img
                              src={opt.url}
                              alt={opt.label}
                              referrerPolicy="no-referrer"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none';
                              }}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <input
                          type="url"
                          value={photoUrlDraft}
                          onChange={(e) => setPhotoUrlDraft(e.target.value)}
                          placeholder="Or paste image URL..."
                          aria-label="Image URL"
                          className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-surface border border-outline-variant text-base sm:text-xs text-on-surface outline-none focus:border-primary"
                        />
                        <button
                          type="button"
                          onClick={handleApplyPhotoUrl}
                          className="min-h-[44px] px-3.5 rounded-xl bg-primary text-on-primary font-label text-xs font-semibold shrink-0"
                        >
                          Use
                        </button>
                      </div>
                    </div>
                  )}

                  {/* YouTube Link Input */}
                  <div className="flex flex-col gap-1.5 pt-2.5 border-t border-outline-variant/60">
                    <label
                      htmlFor="recipe-youtube-url"
                      className="font-label text-xs font-semibold text-on-surface-variant flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5 text-brand-coral" aria-hidden="true" />
                      <span>YouTube Video Link (optional)</span>
                    </label>
                    <input
                      id="recipe-youtube-url"
                      type="url"
                      value={youtubeUrl}
                      onChange={(e) => setYoutubeUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=..."
                      className="w-full min-h-[44px] px-3 rounded-xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface focus:bg-surface focus:border-primary outline-none"
                    />
                    {safeYoutubePreviewUrl && (
                      <a
                        href={safeYoutubePreviewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => openExternalUrlOnNative(e, safeYoutubePreviewUrl)}
                        className="min-h-[44px] py-1 inline-flex items-center gap-1.5 font-label text-xs font-semibold text-brand-blue-dark hover:underline w-fit"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Open pasted video link</span>
                      </a>
                    )}
                  </div>
                </div>
              </section>

              {/* Recipe Basics */}
              <section
                aria-label="Recipe basics"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3.5"
              >
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="recipe-title"
                    className="font-title text-[15px] font-semibold text-on-surface"
                  >
                    Recipe Title
                  </label>
                  <input
                    ref={titleInputRef}
                    id="recipe-title"
                    type="text"
                    required
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (titleError && e.target.value.trim()) setTitleError(false);
                    }}
                    placeholder="e.g., Teriyaki Chicken & Jasmine Rice"
                    className={`w-full min-h-11 px-3.5 rounded-2xl bg-surface-container-low border text-on-surface font-body text-base sm:text-sm focus:bg-surface outline-none transition-colors ${
                      titleError
                        ? 'border-brand-coral focus:border-brand-coral'
                        : 'border-outline-variant focus:border-primary'
                    }`}
                  />
                  {titleError && (
                    <span role="alert" className="font-label text-xs font-medium text-brand-coral">
                      Please enter a recipe title to publish.
                    </span>
                  )}
                </div>

                {/* Category Selector */}
                <div className="flex flex-col gap-1.5">
                  <span className="font-label text-xs font-semibold text-on-surface-variant">
                    Meal Category
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {CATEGORY_OPTIONS.map((opt) => {
                      const active = category === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setCategory(opt.id)}
                          className={`min-h-[44px] px-2.5 rounded-xl border font-label text-xs font-semibold whitespace-nowrap transition-colors ${
                            active
                              ? 'bg-primary text-on-primary border-primary'
                              : 'bg-surface-container-low border-outline-variant/80 text-on-surface hover:bg-surface-container'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Prep Time & Serving */}
                <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-2.5">
                  <div className="flex flex-col gap-1 min-w-0">
                    <span className="font-label text-xs font-semibold text-on-surface-variant flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Prep Time</span>
                    </span>
                    <div className="flex items-center justify-between bg-surface-container-low rounded-2xl border border-outline-variant px-1.5 py-1 min-h-11">
                      <button
                        type="button"
                        onClick={() => setPrepMinutes((m) => Math.max(1, m - 5))}
                        aria-label="Decrease prep time"
                        className="w-11 h-11 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface active:scale-95 shrink-0"
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                        {prepMinutes} min
                      </span>
                      <button
                        type="button"
                        onClick={() => setPrepMinutes((m) => Math.min(180, m + 5))}
                        aria-label="Increase prep time"
                        className="w-11 h-11 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface active:scale-95 shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 min-w-0">
                    <label
                      htmlFor="recipe-serving"
                      className="font-label text-xs font-semibold text-on-surface-variant"
                    >
                      Serving Size
                    </label>
                    <input
                      id="recipe-serving"
                      type="text"
                      value={serving}
                      onChange={(e) => setServing(e.target.value)}
                      placeholder="1 bowl · 360 g"
                      className="w-full min-h-11 px-3 rounded-2xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface focus:bg-surface focus:border-primary outline-none"
                    />
                  </div>
                </div>
              </section>

              {/* Nutrition & Macros */}
              <section
                aria-label="Nutrition and macros per serving"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-col">
                    <h2 className="font-title text-[15px] font-semibold text-on-surface">
                      Macros per Serving
                    </h2>
                    <span className="font-label text-[11px] text-on-surface-variant tabular-nums">
                      {macroPercents.pPct}% P · {macroPercents.cPct}% C · {macroPercents.fPct}% F
                    </span>
                  </div>
                  <span className="font-mono text-base font-bold text-on-surface tabular-nums">
                    {resolvedKcal.toLocaleString()} kcal
                  </span>
                </div>

                <div
                  className="flex items-center gap-1 h-2 rounded-full overflow-hidden bg-surface-container-low"
                  aria-hidden="true"
                >
                  <span
                    className="h-full bg-macro-protein rounded-l-full transition-all"
                    style={{ width: `${macroPercents.pPct}%` }}
                  />
                  <span
                    className="h-full bg-macro-carbs transition-all"
                    style={{ width: `${macroPercents.cPct}%` }}
                  />
                  <span
                    className="h-full bg-macro-fat rounded-r-full transition-all"
                    style={{ width: `${macroPercents.fPct}%` }}
                  />
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <label className="flex flex-col gap-1 min-w-0">
                    <span className="flex items-center gap-1.5 font-label text-[11px] font-semibold text-on-surface-variant">
                      <span className="w-2 h-2 rounded-full bg-macro-protein" aria-hidden="true" />
                      Protein (g)
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={protein}
                      onFocus={(e) => {
                        if (e.target.value === '0') e.target.select();
                      }}
                      onChange={(e) => setProtein(e.target.value)}
                      className="w-full min-h-11 px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm text-on-surface tabular-nums focus:bg-surface focus:border-primary outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1 min-w-0">
                    <span className="flex items-center gap-1.5 font-label text-[11px] font-semibold text-on-surface-variant">
                      <span className="w-2 h-2 rounded-full bg-macro-carbs" aria-hidden="true" />
                      Carbs (g)
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={carbs}
                      onFocus={(e) => {
                        if (e.target.value === '0') e.target.select();
                      }}
                      onChange={(e) => setCarbs(e.target.value)}
                      className="w-full min-h-11 px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm text-on-surface tabular-nums focus:bg-surface focus:border-primary outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1 min-w-0">
                    <span className="flex items-center gap-1.5 font-label text-[11px] font-semibold text-on-surface-variant">
                      <span className="w-2 h-2 rounded-full bg-macro-fat" aria-hidden="true" />
                      Fat (g)
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={fat}
                      onFocus={(e) => {
                        if (e.target.value === '0') e.target.select();
                      }}
                      onChange={(e) => setFat(e.target.value)}
                      className="w-full min-h-11 px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm text-on-surface tabular-nums focus:bg-surface focus:border-primary outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1 min-w-0">
                    <span className="font-label text-[11px] font-semibold text-on-surface-variant">
                      Fibre (g)
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      value={fibre}
                      onFocus={(e) => {
                        if (e.target.value === '0') e.target.select();
                      }}
                      onChange={(e) => setFibre(e.target.value)}
                      className="w-full min-h-11 px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm text-on-surface tabular-nums focus:bg-surface focus:border-primary outline-none"
                    />
                  </label>
                </div>

                {/* Calories Mode */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-outline-variant/60">
                  <button
                    type="button"
                    onClick={() => {
                      if (autoCalcKcal) {
                        setManualKcal(String(calculatedKcal));
                        setAutoCalcKcal(false);
                      } else {
                        setAutoCalcKcal(true);
                      }
                    }}
                    className="min-h-[44px] py-1 font-label text-xs font-semibold text-primary hover:underline"
                  >
                    {autoCalcKcal ? 'Edit kcal manually' : 'Auto-calculate kcal from macros'}
                  </button>

                  {!autoCalcKcal && (
                    <input
                      type="number"
                      inputMode="numeric"
                      aria-label="Manual calories"
                      value={manualKcal}
                      onChange={(e) => setManualKcal(e.target.value)}
                      className="w-24 min-h-[44px] px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm text-right text-on-surface tabular-nums focus:border-primary outline-none"
                    />
                  )}
                </div>
              </section>
            </div>

            {/* Right Column: Top-Down Ingredients -> Preparation Steps -> Publish Options */}
            <div className="lg:col-span-7 flex flex-col gap-4">
              {/* Ingredients */}
              <section
                aria-label="Ingredients"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 sm:p-5 flex flex-col gap-3.5"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="font-title text-[15px] font-semibold text-on-surface">
                    Ingredients
                  </h2>
                  <div className="flex items-center gap-3">
                    <span className="font-label text-xs text-on-surface-variant tabular-nums">
                      {ingredients.length} {ingredients.length === 1 ? 'item' : 'items'}
                    </span>
                    {ingredients.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setIngredients([])}
                        className="min-h-[44px] px-2 -mr-2 rounded-lg font-label text-xs font-medium text-on-surface-variant hover:text-accent-coral transition-colors"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {ingredients.length > 0 && (
                  <ul className="flex flex-col gap-1.5">
                    {ingredients.map((item, idx) => (
                      <li
                        key={`${idx}-${item}`}
                        className="rounded-2xl bg-surface-container-low/80 pl-3.5 pr-1.5 py-1.5 flex items-center justify-between gap-2"
                      >
                        <span className="font-body text-sm text-on-surface leading-snug break-words flex-1 min-w-0">
                          {item}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setIngredients((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={`Remove ${item}`}
                          className="w-11 h-11 rounded-xl flex items-center justify-center text-on-surface-variant hover:text-accent-coral hover:bg-brand-coral/10 transition-colors shrink-0"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                <div className="rounded-2xl bg-surface-container-low border border-outline-variant focus-within:bg-surface focus-within:border-primary/75 focus-within:shadow-[0_0_0_3px_rgba(30,32,37,0.06)] transition-all">
                  <label htmlFor="ingredients-ai-description" className="sr-only">
                    Describe your ingredients
                  </label>
                  <textarea
                    id="ingredients-ai-description"
                    rows={3}
                    value={ingredientsPrompt}
                    onChange={(e) => setIngredientsPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                        e.preventDefault();
                        runRecipeAI('ingredients', ingredientsPrompt);
                      }
                    }}
                    placeholder="Type or speak your ingredients — e.g., 180g chicken breast, 1 cup cooked jasmine rice, 1 tbsp olive oil, spinach..."
                    className="w-full bg-transparent px-3.5 pt-3 pb-2 text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant/60 font-body leading-relaxed resize-none outline-none"
                  />
                  <div className="px-2.5 pb-2.5 pt-1 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <button
                        type="button"
                        disabled={
                          transcribingSection === 'ingredients' ||
                          recordingSection === 'prep' ||
                          aiLoadingMode !== null
                        }
                        onClick={() => toggleVoiceDictation('ingredients')}
                        className={`min-h-11 px-3.5 rounded-xl border font-label text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                          recordingSection === 'ingredients'
                            ? 'bg-brand-coral/12 border-brand-coral/60 text-accent-coral'
                            : 'bg-surface border-outline-variant/90 text-on-surface hover:bg-surface-container'
                        }`}
                      >
                        {transcribingSection === 'ingredients' ? (
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : recordingSection === 'ingredients' ? (
                          <>
                            <span
                              className="w-2 h-2 rounded-full bg-accent-coral animate-pulse"
                              aria-hidden="true"
                            />
                            <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                          </>
                        ) : (
                          <Mic className="w-4 h-4" aria-hidden="true" />
                        )}
                        <span>
                          {transcribingSection === 'ingredients'
                            ? 'Transcribing...'
                            : recordingSection === 'ingredients'
                            ? 'Stop'
                            : 'Voice'}
                        </span>
                      </button>

                      {ingredientsPrompt.trim().length > 0 &&
                        recordingSection !== 'ingredients' &&
                        transcribingSection !== 'ingredients' && (
                          <button
                            type="button"
                            onClick={() => setIngredientsPrompt('')}
                            aria-label="Clear ingredients description"
                            className="w-11 h-11 rounded-xl flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors shrink-0"
                          >
                            <X className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                    </div>

                    <button
                      type="button"
                      disabled={
                        aiLoadingMode !== null ||
                        recordingSection === 'ingredients' ||
                        transcribingSection === 'ingredients'
                      }
                      onClick={() => runRecipeAI('ingredients', ingredientsPrompt)}
                      className="min-h-11 px-4 rounded-xl bg-primary text-on-primary font-label text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-secondary active:scale-[0.98] transition-all whitespace-nowrap shrink-0 disabled:opacity-55"
                    >
                      {aiLoadingMode === 'ingredients' ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Sparkles className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>
                        {aiLoadingMode === 'ingredients' ? 'Writing...' : 'Write with AI'}
                      </span>
                    </button>
                  </div>
                </div>

                {aiError && aiErrorSection === 'ingredients' && (
                  <div
                    role="alert"
                    className="rounded-2xl bg-brand-coral/10 border border-brand-coral/35 px-3.5 py-2.5 text-xs text-on-surface flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 text-brand-coral shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{aiError}</span>
                  </div>
                )}
              </section>

              {/* Preparation Steps */}
              <section
                aria-label="Preparation steps"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 sm:p-5 flex flex-col gap-3.5"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="font-title text-[15px] font-semibold text-on-surface">
                    Preparation Steps
                  </h2>
                  <div className="flex items-center gap-3">
                    <span className="font-label text-xs text-on-surface-variant tabular-nums">
                      {prepSteps.length} {prepSteps.length === 1 ? 'step' : 'steps'}
                    </span>
                    {prepSteps.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setPrepSteps([])}
                        className="min-h-[44px] px-2 -mr-2 rounded-lg font-label text-xs font-medium text-on-surface-variant hover:text-accent-coral transition-colors"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {prepSteps.length > 0 && (
                  <ol className="flex flex-col gap-1.5">
                    {prepSteps.map((step, idx) => (
                      <li
                        key={`${idx}-${step.slice(0, 16)}`}
                        className="rounded-2xl bg-surface-container-low/80 pl-3.5 pr-1.5 py-2 flex items-start justify-between gap-2"
                      >
                        <div className="flex items-start gap-2.5 flex-1 min-w-0 pt-1">
                          <span className="w-6 h-6 rounded-full bg-surface font-mono text-[11px] font-bold text-primary tabular-nums flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="font-body text-sm text-on-surface leading-relaxed break-words">
                            {step}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPrepSteps((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={`Remove step ${idx + 1}`}
                          className="w-11 h-11 rounded-xl flex items-center justify-center text-on-surface-variant hover:text-accent-coral hover:bg-brand-coral/10 transition-colors shrink-0"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ol>
                )}

                <div className="rounded-2xl bg-surface-container-low border border-outline-variant focus-within:bg-surface focus-within:border-primary/75 focus-within:shadow-[0_0_0_3px_rgba(30,32,37,0.06)] transition-all">
                  <label htmlFor="prep-ai-description" className="sr-only">
                    Describe preparation steps
                  </label>
                  <textarea
                    id="prep-ai-description"
                    rows={3}
                    value={prepPrompt}
                    onChange={(e) => setPrepPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                        e.preventDefault();
                        runRecipeAI('prep', prepPrompt);
                      }
                    }}
                    placeholder="Type or speak how you cooked it — e.g., marinated chicken with garlic and lemon, seared 6 min per side, served over warm rice..."
                    className="w-full bg-transparent px-3.5 pt-3 pb-2 text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant/60 font-body leading-relaxed resize-none outline-none"
                  />
                  <div className="px-2.5 pb-2.5 pt-1 flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <button
                        type="button"
                        disabled={
                          transcribingSection === 'prep' ||
                          recordingSection === 'ingredients' ||
                          aiLoadingMode !== null
                        }
                        onClick={() => toggleVoiceDictation('prep')}
                        className={`min-h-11 px-3.5 rounded-xl border font-label text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                          recordingSection === 'prep'
                            ? 'bg-brand-coral/12 border-brand-coral/60 text-accent-coral'
                            : 'bg-surface border-outline-variant/90 text-on-surface hover:bg-surface-container'
                        }`}
                      >
                        {transcribingSection === 'prep' ? (
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : recordingSection === 'prep' ? (
                          <>
                            <span
                              className="w-2 h-2 rounded-full bg-accent-coral animate-pulse"
                              aria-hidden="true"
                            />
                            <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                          </>
                        ) : (
                          <Mic className="w-4 h-4" aria-hidden="true" />
                        )}
                        <span>
                          {transcribingSection === 'prep'
                            ? 'Transcribing...'
                            : recordingSection === 'prep'
                            ? 'Stop'
                            : 'Voice'}
                        </span>
                      </button>

                      {prepPrompt.trim().length > 0 &&
                        recordingSection !== 'prep' &&
                        transcribingSection !== 'prep' && (
                          <button
                            type="button"
                            onClick={() => setPrepPrompt('')}
                            aria-label="Clear preparation description"
                            className="w-11 h-11 rounded-xl flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors shrink-0"
                          >
                            <X className="w-4 h-4" aria-hidden="true" />
                          </button>
                        )}
                    </div>

                    <button
                      type="button"
                      disabled={
                        aiLoadingMode !== null ||
                        recordingSection === 'prep' ||
                        transcribingSection === 'prep'
                      }
                      onClick={() => runRecipeAI('prep', prepPrompt)}
                      className="min-h-11 px-4 rounded-xl bg-primary text-on-primary font-label text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-secondary active:scale-[0.98] transition-all whitespace-nowrap shrink-0 disabled:opacity-55"
                    >
                      {aiLoadingMode === 'prep' ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Sparkles className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>{aiLoadingMode === 'prep' ? 'Writing...' : 'Write with AI'}</span>
                    </button>
                  </div>
                </div>

                {aiError && aiErrorSection === 'prep' && (
                  <div
                    role="alert"
                    className="rounded-2xl bg-brand-coral/10 border border-brand-coral/35 px-3.5 py-2.5 text-xs text-on-surface flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 text-brand-coral shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{aiError}</span>
                  </div>
                )}
              </section>

              {/* Publish Visibility Setting */}
              <section
                aria-label="Publish settings"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-[15px] font-semibold text-on-surface">
                      Available in Meal Plans &amp; Client Library
                    </span>
                    <span className="font-body text-xs text-on-surface-variant">
                      Clients also receive the recipe photo &amp; YouTube video link
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={publishToClients}
                    aria-label="Publish to client recipe library"
                    onClick={() => setPublishToClients((prev) => !prev)}
                    className="min-h-11 inline-flex items-center justify-end shrink-0"
                  >
                    <span
                      className={`w-12 h-7 rounded-full p-0.5 transition-colors flex items-center ${
                        publishToClients ? 'bg-primary' : 'bg-surface-container-highest'
                      }`}
                    >
                      <span
                        className={`block w-6 h-6 rounded-full bg-surface shadow-xs transition-transform ${
                          publishToClients ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>
                </div>

                <div className="pt-3 border-t border-outline-variant/70 flex items-center justify-between gap-3">
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-[15px] font-semibold text-on-surface">
                      Publish to Public Recipe Library
                    </span>
                    <span className="font-body text-xs text-on-surface-variant">
                      Visible in Nutrition &amp; search with your coach profile link so new clients can message you
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={publishToPublic}
                    aria-label="Publish to public recipe library"
                    onClick={() => setPublishToPublic((prev) => !prev)}
                    className="min-h-11 inline-flex items-center justify-end shrink-0"
                  >
                    <span
                      className={`w-12 h-7 rounded-full p-0.5 transition-colors flex items-center ${
                        publishToPublic ? 'bg-primary' : 'bg-surface-container-highest'
                      }`}
                    >
                      <span
                        className={`block w-6 h-6 rounded-full bg-surface shadow-xs transition-transform ${
                          publishToPublic ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </span>
                  </button>
                </div>
              </section>
            </div>
          </div>
        </main>
      </div>

      {/* Sticky Bottom Publish Bar */}
      <footer className="fixed bottom-0 left-0 right-0 lg:left-64 bg-surface/95 backdrop-blur-md border-t border-outline-variant px-4 sm:px-5 lg:px-8 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] z-20">
        <div className="max-w-md lg:max-w-5xl mx-auto flex items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="min-h-12 px-5 rounded-full bg-surface-container-low border border-outline-variant font-label text-sm font-semibold text-on-surface hover:bg-surface-container transition-colors shrink-0"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => handlePublish()}
            className="flex-1 min-h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.99] transition-all"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>{isEditing ? 'Save Recipe' : 'Publish Recipe'}</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
