import React, { useMemo, useRef, useState } from 'react';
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
  Minus,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { COMMON_FOODS } from '../../data/foodCatalog';
import { generateOrAssistRecipeWithAI } from '../../services/coachAiService';
import type {
  CoachClient,
  CoachRecipeCategory,
  CoachRecipeItem,
} from '../../types/coach';
import {
  compressRecipeImageFile,
  normalizeExternalHttpUrl,
  RECIPE_GALLERY_OPTIONS,
} from '../../utils/recipeMedia';

export interface PublishRecipePayload {
  recipeId?: string;
  recipe: Omit<CoachRecipeItem, 'id' | 'assignedClientIds'>;
  publishToClients: boolean;
}

interface CoachCreateRecipeViewProps {
  clients?: CoachClient[];
  initialRecipe?: CoachRecipeItem | null;
  defaultCategory?: CoachRecipeCategory;
  onBack: () => void;
  onPublishRecipe: (payload: PublishRecipePayload) => void;
  onShowToast?: (msg: string) => void;
}

const CATEGORY_OPTIONS: Array<{
  id: CoachRecipeCategory;
  label: string;
}> = [
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch-dinner', label: 'Mains' },
  { id: 'snack', label: 'Snacks' },
];

const TONE_MAP: Record<CoachRecipeCategory, CoachRecipeItem['accentTone']> = {
  breakfast: 'sky',
  'lunch-dinner': 'green',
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
  const [category, setCategory] = useState<CoachRecipeCategory>(
    initialRecipe?.category ?? defaultCategory ?? 'lunch-dinner'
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

  // Ingredients & quick picker
  const [ingredients, setIngredients] = useState<string[]>(() =>
    initialRecipe?.ingredientsSummary
      ? initialRecipe.ingredientsSummary
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : []
  );
  const [newIngredient, setNewIngredient] = useState('');
  const [foodSearchOpen, setFoodSearchOpen] = useState(false);
  const [foodSearch, setFoodSearch] = useState('');

  // Preparation steps & Coach Guidance
  const [prepSteps, setPrepSteps] = useState<string[]>(
    initialRecipe?.prepSteps && initialRecipe.prepSteps.length > 0
      ? initialRecipe.prepSteps
      : []
  );
  const [newStep, setNewStep] = useState('');
  const [coachNote, setCoachNote] = useState(initialRecipe?.coachNote ?? '');

  // Publish visibility in library
  const [publishToClients, setPublishToClients] = useState(
    initialRecipe?.publishedToClients ?? true
  );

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

  const filteredCatalogFoods = useMemo(() => {
    const q = foodSearch.trim().toLowerCase();
    if (!q) return COMMON_FOODS.slice(0, 10);
    return COMMON_FOODS.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        item.keywords.some((kw) => kw.toLowerCase().includes(q))
    ).slice(0, 12);
  }, [foodSearch]);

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

  const runRecipeAI = async (
    mode: 'full' | 'ingredients' | 'prep',
    customPrompt?: string
  ) => {
    setAiLoadingMode(mode);
    setAiError(null);
    try {
      const result = await generateOrAssistRecipeWithAI({
        mode,
        prompt: customPrompt ?? aiPrompt,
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
        if (result.category) setCategory(result.category);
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
        if (result.ingredients?.length > 0) {
          setIngredients(result.ingredients);
          onShowToast?.('AI drafted ingredients');
        }
        if (result.prepSteps?.length > 0 && prepSteps.length <= 1) {
          setPrepSteps(result.prepSteps);
        }
      } else if (mode === 'prep') {
        if (result.prepSteps?.length > 0) {
          setPrepSteps(result.prepSteps);
          onShowToast?.('AI drafted preparation steps');
        }
        if (result.coachNote && !coachNote.trim()) {
          setCoachNote(result.coachNote);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to reach AI recipe writer.';
      setAiError(msg);
      onShowToast?.(msg);
    } finally {
      setAiLoadingMode(null);
    }
  };

  const handleAddIngredient = () => {
    const val = newIngredient.trim();
    if (!val) return;
    setIngredients((prev) => [...prev, val]);
    setNewIngredient('');
  };

  const handlePickCatalogFood = (food: (typeof COMMON_FOODS)[number]) => {
    setIngredients((prev) => [...prev, `${food.serving} ${food.name}`]);
    if (!title.trim()) {
      setTitle(`${food.name} Power Bowl`);
      setTitleError(false);
    }
    onShowToast?.(`Added ${food.name} to ingredients`);
  };

  const handleAddStep = () => {
    const val = newStep.trim();
    if (!val) return;
    setPrepSteps((prev) => [...prev, val]);
    setNewStep('');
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

    const cleanIngredients = ingredients.map((i) => i.trim()).filter(Boolean);
    const cleanSteps = prepSteps.map((s) => s.trim()).filter(Boolean);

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
      publishedAtISO: new Date().toISOString().slice(0, 10),
      accentTone: TONE_MAP[category],
    };

    onPublishRecipe({
      recipeId: initialRecipe?.id,
      recipe: recipePayload,
      publishToClients,
    });
  };

  return (
    <div className="min-h-[100svh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col">
      <div className="w-full max-w-md lg:max-w-5xl mx-auto flex-1 flex flex-col">
        {/* Clean Full-Page Header */}
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-5 lg:px-8 pt-3.5 pb-2.5 grid grid-cols-3 items-center border-b border-outline-variant/70">
          <div className="justify-self-start">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to Coach Recipes"
              className="w-11 h-11 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <h1 className="justify-self-center font-headline text-[18px] sm:text-xl font-bold tracking-[-0.2px] text-on-surface whitespace-nowrap">
            {isEditing ? 'Edit Recipe' : 'Create Recipe'}
          </h1>

          <div className="justify-self-end">
            <button
              type="button"
              aria-expanded={aiOpen}
              onClick={() => setAiOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 min-h-10 px-3.5 py-1.5 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface font-label text-xs font-semibold hover:bg-surface-container-low active:scale-95 transition-all whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>AI Fill</span>
            </button>
          </div>
        </header>

        {/* Main Form Content */}
        <main className="flex-1 px-5 lg:px-8 pt-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] flex flex-col gap-4">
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
                  className="w-9 h-9 rounded-full bg-surface-container-low text-on-surface-variant hover:text-on-surface hover:bg-surface-container flex items-center justify-center shrink-0"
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
                  className="w-full min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-on-surface placeholder:text-on-surface-variant/65 font-body text-sm focus:bg-surface focus:border-primary outline-none"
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
                      className="min-h-9 px-3 py-1 rounded-full bg-surface-container-low border border-outline-variant/80 text-on-surface font-label text-[11px] font-semibold hover:bg-surface-container transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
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

          {aiError && (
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
                        className="min-h-9 px-3 rounded-full bg-primary text-on-primary font-label text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-secondary transition-colors whitespace-nowrap shrink-0"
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
                        className="min-h-9 px-3 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface inline-flex items-center gap-1.5 hover:bg-surface-container transition-colors whitespace-nowrap shrink-0"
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
                            className="font-label text-[11px] font-semibold text-brand-coral hover:underline"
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
                          className="flex-1 min-w-0 min-h-9 px-3 rounded-xl bg-surface border border-outline-variant text-xs text-on-surface outline-none focus:border-primary"
                        />
                        <button
                          type="button"
                          onClick={handleApplyPhotoUrl}
                          className="min-h-9 px-3 rounded-xl bg-primary text-on-primary font-label text-xs font-semibold shrink-0"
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
                      className="w-full min-h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant text-xs sm:text-sm text-on-surface focus:bg-surface focus:border-primary outline-none"
                    />
                    {safeYoutubePreviewUrl && (
                      <a
                        href={safeYoutubePreviewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 font-label text-xs font-semibold text-brand-blue-dark hover:underline w-fit"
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
                    className={`w-full min-h-11 px-3.5 rounded-2xl bg-surface-container-low border text-on-surface font-body text-sm focus:bg-surface outline-none transition-colors ${
                      titleError
                        ? 'border-brand-coral focus:border-brand-coral'
                        : 'border-outline-variant focus:border-primary'
                    }`}
                  />
                  {titleError && (
                    <span className="font-label text-xs font-medium text-brand-coral">
                      Please enter a recipe title to publish.
                    </span>
                  )}
                </div>

                {/* Category Selector */}
                <div className="flex flex-col gap-1.5">
                  <span className="font-label text-xs font-semibold text-on-surface-variant">
                    Meal Category
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {CATEGORY_OPTIONS.map((opt) => {
                      const active = category === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setCategory(opt.id)}
                          className={`min-h-10 px-2.5 rounded-xl border font-label text-xs font-semibold whitespace-nowrap transition-colors ${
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
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-xs font-semibold text-on-surface-variant flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Prep Time</span>
                    </span>
                    <div className="flex items-center justify-between bg-surface-container-low rounded-2xl border border-outline-variant px-1.5 py-1 min-h-11">
                      <button
                        type="button"
                        onClick={() => setPrepMinutes((m) => Math.max(1, m - 5))}
                        aria-label="Decrease prep time"
                        className="w-9 h-9 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface active:scale-95"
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
                        className="w-9 h-9 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface active:scale-95"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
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
                      className="w-full min-h-11 px-3 rounded-2xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:bg-surface focus:border-primary outline-none"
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
                  <label className="flex flex-col gap-1">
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
                      className="w-full min-h-11 px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-sm text-on-surface tabular-nums focus:bg-surface focus:border-primary outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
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
                      className="w-full min-h-11 px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-sm text-on-surface tabular-nums focus:bg-surface focus:border-primary outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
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
                      className="w-full min-h-11 px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-sm text-on-surface tabular-nums focus:bg-surface focus:border-primary outline-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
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
                      className="w-full min-h-11 px-3 rounded-2xl bg-surface-container-low border border-outline-variant font-mono text-sm text-on-surface tabular-nums focus:bg-surface focus:border-primary outline-none"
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
                    className="font-label text-xs font-semibold text-primary hover:underline"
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
                      className="w-24 min-h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-sm text-right text-on-surface tabular-nums focus:border-primary outline-none"
                    />
                  )}
                </div>
              </section>
            </div>

            {/* Right Column: Top-Down Ingredients -> Preparation Steps -> Publish Options */}
            <div className="lg:col-span-7 flex flex-col gap-4">
              {/* Ingredients Builder (Top) */}
              <section
                aria-label="Ingredients"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex flex-col">
                    <h2 className="font-title text-[15px] font-semibold text-on-surface">
                      Ingredients
                    </h2>
                    <span className="font-label text-[11px] text-on-surface-variant">
                      {ingredients.length} items · Write with AI or pick from foods
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={aiLoadingMode !== null}
                      onClick={() => runRecipeAI('ingredients')}
                      className="min-h-9 px-3 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface inline-flex items-center gap-1.5 hover:bg-surface-container transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                    >
                      {aiLoadingMode === 'ingredients' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" aria-hidden="true" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                      )}
                      <span>{aiLoadingMode === 'ingredients' ? 'Writing...' : 'Write with AI'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setFoodSearchOpen((prev) => !prev)}
                      className="min-h-9 px-3 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors whitespace-nowrap shrink-0"
                    >
                      {foodSearchOpen ? 'Hide Foods' : '+ Food Pick'}
                    </button>
                  </div>
                </div>

                {foodSearchOpen && (
                  <div className="rounded-2xl bg-surface-container-low border border-outline-variant/70 p-3 flex flex-col gap-2">
                    <div className="relative flex items-center">
                      <Search
                        className="w-4 h-4 text-on-surface-variant absolute left-3 pointer-events-none"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={foodSearch}
                        onChange={(e) => setFoodSearch(e.target.value)}
                        placeholder="Search whole foods to insert..."
                        aria-label="Search ingredients food library"
                        className="w-full min-h-10 pl-9 pr-9 rounded-full bg-surface border border-outline-variant text-xs text-on-surface outline-none focus:border-primary"
                      />
                      {foodSearch && (
                        <button
                          type="button"
                          onClick={() => setFoodSearch('')}
                          aria-label="Clear food search"
                          className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface absolute right-1"
                        >
                          <X className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      {filteredCatalogFoods.map((food) => (
                        <button
                          key={food.id}
                          type="button"
                          onClick={() => handlePickCatalogFood(food)}
                          className="min-h-9 px-3 py-1 rounded-full bg-surface border border-outline-variant font-label text-[11px] font-medium text-on-surface hover:bg-surface-container shrink-0 whitespace-nowrap"
                        >
                          + {food.name} ({food.serving})
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {ingredients.length === 0 ? (
                  <p className="font-body text-xs text-on-surface-variant rounded-2xl bg-surface-container-low/70 border border-dashed border-outline-variant px-3.5 py-2.5">
                    No ingredients added yet — type below, pick from foods, or tap Write with AI.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {ingredients.map((item, idx) => (
                      <div
                        key={`${idx}-${item}`}
                        className="rounded-2xl bg-surface-container-low border border-outline-variant/70 pl-3.5 pr-1.5 py-1.5 flex items-center justify-between gap-2"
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
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-on-surface-variant hover:text-brand-coral hover:bg-brand-coral/10 transition-colors shrink-0"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newIngredient}
                    onChange={(e) => setNewIngredient(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddIngredient();
                      }
                    }}
                    placeholder="Add ingredient (e.g., 150g broccoli)"
                    aria-label="New ingredient"
                    className="flex-1 min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:bg-surface focus:border-primary outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddIngredient}
                    aria-label="Add ingredient"
                    className="min-h-11 px-4 rounded-2xl bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all shrink-0"
                  >
                    Add
                  </button>
                </div>
              </section>

              {/* Preparation Steps & Coach Guidance (Down) */}
              <section
                aria-label="Preparation method and coach tip"
                className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-col">
                    <h2 className="font-title text-[15px] font-semibold text-on-surface">
                      Preparation Steps
                    </h2>
                    <span className="font-label text-[11px] text-on-surface-variant">
                      Shown to clients in recipe guide
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={aiLoadingMode !== null}
                    onClick={() => runRecipeAI('prep')}
                    className="min-h-9 px-3 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface inline-flex items-center gap-1.5 hover:bg-surface-container transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                  >
                    {aiLoadingMode === 'prep' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" aria-hidden="true" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                    )}
                    <span>{aiLoadingMode === 'prep' ? 'Writing...' : 'Write with AI'}</span>
                  </button>
                </div>

                {prepSteps.length === 0 ? (
                  <p className="font-body text-xs text-on-surface-variant rounded-2xl bg-surface-container-low/70 border border-dashed border-outline-variant px-3.5 py-2.5">
                    No preparation steps added yet — add steps below or tap Write with AI.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {prepSteps.map((step, idx) => (
                      <div
                        key={`${idx}-${step.slice(0, 16)}`}
                        className="rounded-2xl bg-surface-container-low border border-outline-variant/70 pl-3.5 pr-1.5 py-2 flex items-start justify-between gap-2"
                      >
                        <div className="flex items-start gap-2.5 flex-1 min-w-0 pt-0.5">
                          <span className="w-6 h-6 rounded-full bg-surface border border-outline-variant font-mono text-[11px] font-bold text-primary flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="font-body text-sm text-on-surface leading-snug break-words">
                            {step}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setPrepSteps((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={`Remove step ${idx + 1}`}
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-on-surface-variant hover:text-brand-coral hover:bg-brand-coral/10 transition-colors shrink-0"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={newStep}
                    onChange={(e) => setNewStep(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddStep();
                      }
                    }}
                    placeholder="Add cooking step..."
                    aria-label="New preparation step"
                    className="flex-1 min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:bg-surface focus:border-primary outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddStep}
                    aria-label="Add step"
                    className="min-h-11 px-4 rounded-2xl bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors shrink-0"
                  >
                    Add Step
                  </button>
                </div>

                <div className="flex flex-col gap-1 pt-2 border-t border-outline-variant/60">
                  <label
                    htmlFor="recipe-coach-note"
                    className="font-label text-xs font-semibold text-on-surface-variant"
                  >
                    Coach Guidance &amp; Swap Note
                  </label>
                  <input
                    id="recipe-coach-note"
                    type="text"
                    value={coachNote}
                    onChange={(e) => setCoachNote(e.target.value)}
                    placeholder="e.g., Post-lift recovery meal · swap chicken for paneer on veg days"
                    className="w-full min-h-11 px-3.5 rounded-2xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:bg-surface focus:border-primary outline-none"
                  />
                </div>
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
                    aria-label="Publish to recipe library"
                    onClick={() => setPublishToClients((prev) => !prev)}
                    className={`w-12 h-7 rounded-full p-0.5 transition-colors shrink-0 ${
                      publishToClients ? 'bg-primary' : 'bg-surface-container-highest'
                    }`}
                  >
                    <span
                      className={`block w-6 h-6 rounded-full bg-surface shadow-xs transition-transform ${
                        publishToClients ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </section>
            </div>
          </div>
        </main>
      </div>

      {/* Sticky Bottom Publish Bar */}
      <footer className="fixed bottom-0 left-0 right-0 lg:left-64 bg-surface/95 backdrop-blur-md border-t border-outline-variant px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] z-20">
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
