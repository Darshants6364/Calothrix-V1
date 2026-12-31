import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  Check,
  Clock,
  ExternalLink,
  ImagePlus,
  Link2,
  Loader2,
  Pencil,
  Play,
  Sparkles,
  Trash2,
  UtensilsCrossed,
} from 'lucide-react';
import { generateOrAssistRecipeWithAI } from '../../services/coachAiService';
import type { CoachRecipeItem } from '../../types/coach';
import {
  COACH_RECIPE_CATEGORY_LABEL,
  compressRecipeImageFile,
  normalizeCoachRecipeCategory,
  normalizeExternalHttpUrl,
  RECIPE_GALLERY_OPTIONS,
} from '../../utils/recipeMedia';
import { openExternalUrlOnNative } from '../../utils/openExternalUrl';
import { useAndroidBackHandler } from '../../context/CalothrixContext';

interface CoachRecipeDetailViewProps {
  recipe: CoachRecipeItem;
  backLabel?: string;
  subtitleOverride?: string;
  editButtonLabel?: string;
  onBack: () => void;
  onEdit?: (recipe: CoachRecipeItem) => void;
  onUpdateRecipe: (updated: CoachRecipeItem) => void;
  onDeleteRecipe?: (recipe: CoachRecipeItem) => void;
  onShowToast?: (msg: string) => void;
}

const CATEGORY_LABEL = COACH_RECIPE_CATEGORY_LABEL;

export function CoachRecipeDetailView({
  recipe,
  backLabel = 'Back to Coach Recipes',
  subtitleOverride,
  editButtonLabel = 'Edit Recipe',
  onBack,
  onEdit,
  onUpdateRecipe,
  onDeleteRecipe,
  onShowToast,
}: CoachRecipeDetailViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [imgError, setImgError] = useState(false);
  const [photoEditorOpen, setPhotoEditorOpen] = useState(false);
  const [photoUrlInput, setPhotoUrlInput] = useState(recipe.imageUrl ?? '');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // YouTube link quick-edit
  const [editingLink, setEditingLink] = useState(false);
  const [linkDraft, setLinkDraft] = useState(recipe.youtubeUrl ?? '');

  // AI writer for Ingredients & Preparation
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    setImgError(false);
    setPhotoUrlInput(recipe.imageUrl ?? '');
    setLinkDraft(recipe.youtubeUrl ?? '');
    setEditingLink(false);
    setAiError(null);
    setConfirmDeleteOpen(false);
  }, [recipe.id, recipe.imageUrl, recipe.youtubeUrl]);

  useAndroidBackHandler(
    photoEditorOpen || editingLink || confirmDeleteOpen,
    () => {
      if (confirmDeleteOpen) {
        setConfirmDeleteOpen(false);
        return true;
      }
      if (photoEditorOpen) {
        setPhotoEditorOpen(false);
        return true;
      }
      if (editingLink) {
        setEditingLink(false);
        return true;
      }
      return false;
    },
    10
  );

  useEffect(() => {
    if (!photoEditorOpen && !editingLink && !confirmDeleteOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (confirmDeleteOpen) {
        setConfirmDeleteOpen(false);
      } else if (photoEditorOpen) {
        setPhotoEditorOpen(false);
      } else if (editingLink) {
        setEditingLink(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [photoEditorOpen, editingLink, confirmDeleteOpen]);

  const safeYoutubeUrl = useMemo(
    () => normalizeExternalHttpUrl(recipe.youtubeUrl),
    [recipe.youtubeUrl]
  );

  const ingredientList = useMemo(
    () =>
      recipe.ingredientsSummary
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    [recipe.ingredientsSummary]
  );

  const macroPercents = useMemo(() => {
    const pKcal = recipe.protein * 4;
    const cKcal = recipe.carbs * 4;
    const fKcal = recipe.fat * 9;
    const total = Math.max(1, pKcal + cKcal + fKcal);
    const pPct = Math.round((pKcal / total) * 100);
    const cPct = Math.round((cKcal / total) * 100);
    const fPct = Math.max(0, 100 - pPct - cPct);
    return { pPct, cPct, fPct };
  }, [recipe.protein, recipe.carbs, recipe.fat]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const dataUrl = await compressRecipeImageFile(file);
      setImgError(false);
      setPhotoUrlInput(dataUrl);
      onUpdateRecipe({ ...recipe, imageUrl: dataUrl });
      setPhotoEditorOpen(false);
      onShowToast?.('Recipe photo updated');
    } catch (err) {
      onShowToast?.(err instanceof Error ? err.message : 'Unable to upload photo');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSavePhotoUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizeExternalHttpUrl(photoUrlInput);
    if (!cleaned) {
      onShowToast?.('Enter a valid http/https image URL');
      return;
    }
    setImgError(false);
    onUpdateRecipe({ ...recipe, imageUrl: cleaned });
    setPhotoEditorOpen(false);
    onShowToast?.('Recipe photo saved');
  };

  const handleSaveYoutubeLink = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = linkDraft.trim();
    if (!trimmed) {
      onUpdateRecipe({ ...recipe, youtubeUrl: undefined });
      setEditingLink(false);
      onShowToast?.('YouTube link removed');
      return;
    }
    const normalized = normalizeExternalHttpUrl(trimmed);
    if (!normalized) {
      onShowToast?.('Enter a valid YouTube or video URL');
      return;
    }
    onUpdateRecipe({ ...recipe, youtubeUrl: normalized });
    setLinkDraft(normalized);
    setEditingLink(false);
    onShowToast?.('YouTube video link saved');
  };

  const handleAiWriteIngredientsAndPrep = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await generateOrAssistRecipeWithAI({
        mode: 'ingredients-and-prep',
        name: recipe.name,
        category: recipe.category,
        serving: recipe.serving,
        prepMinutes: recipe.prepMinutes,
        kcal: recipe.kcal,
        protein: recipe.protein,
        carbs: recipe.carbs,
        fat: recipe.fat,
        fibre: recipe.fibre,
        ingredients: ingredientList,
        prepSteps: recipe.prepSteps,
        coachNote: recipe.coachNote,
      });

      const cleanIngredients = (result.ingredients ?? []).map((s) => s.trim()).filter(Boolean);
      const cleanSteps = (result.prepSteps ?? []).map((s) => s.trim()).filter(Boolean);

      onUpdateRecipe({
        ...recipe,
        ingredientsSummary:
          cleanIngredients.length > 0 ? cleanIngredients.join(', ') : recipe.ingredientsSummary,
        prepSteps: cleanSteps.length > 0 ? cleanSteps : recipe.prepSteps,
        coachNote: result.coachNote?.trim() || recipe.coachNote,
      });
      onShowToast?.('AI updated ingredients & preparation steps');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach AI recipe writer.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-surface-page lg:bg-surface-container-low text-on-surface flex flex-col overflow-x-clip">
      <div className="w-full max-w-md lg:max-w-5xl mx-auto flex-1 flex flex-col">
        {/* Sticky Separate-Page Top Bar */}
        <header className="sticky top-0 z-20 bg-surface-page/95 lg:bg-surface-container-low/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(0.875rem,env(safe-area-inset-top))] pb-3 flex items-center justify-between gap-2.5 border-b border-outline-variant/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label={backLabel}
              className="w-11 h-11 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="flex flex-col min-w-0">
              <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                {subtitleOverride ??
                  `${CATEGORY_LABEL[normalizeCoachRecipeCategory(recipe.category, `${recipe.name} ${recipe.coachNote}`)]} · ${recipe.serving}`}
              </span>
              <h1 className="font-headline text-lg sm:text-xl font-bold text-on-surface truncate">
                {recipe.name}
              </h1>
            </div>
          </div>

          {onEdit && (
            <button
              type="button"
              onClick={() => onEdit(recipe)}
              className="min-h-[44px] px-4 py-1.5 rounded-full bg-primary text-on-primary font-label text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-secondary active:scale-95 transition-all whitespace-nowrap shrink-0"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{editButtonLabel}</span>
            </button>
          )}
        </header>

        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-4 pb-[max(1.75rem,env(safe-area-inset-bottom))] grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Column: Hero Photo & Macros */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            {/* Recipe Image Card */}
            <section
              aria-label="Recipe photo"
              className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] overflow-hidden flex flex-col"
            >
              <div className="relative aspect-[4/3] w-full bg-surface-container-low overflow-hidden">
                {recipe.imageUrl && !imgError ? (
                  <img
                    src={recipe.imageUrl}
                    alt={recipe.name}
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
                      No photo added yet
                    </span>
                    <span className="font-body text-[11px] text-on-surface-variant">
                      Upload a dish photo or pick from the gallery below
                    </span>
                  </div>
                )}
              </div>

              <div className="p-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-outline-variant/70">
                <span className="font-label text-xs text-on-surface-variant inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="tabular-nums">{recipe.prepMinutes} min prep</span>
                </span>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileUpload}
                    className="sr-only"
                    aria-label="Upload recipe photo"
                  />
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[44px] px-3 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface inline-flex items-center gap-1.5 hover:bg-surface-container transition-colors whitespace-nowrap shrink-0"
                  >
                    {uploadingPhoto ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{recipe.imageUrl && !imgError ? 'Upload New' : 'Add Photo'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPhotoEditorOpen((v) => !v)}
                    aria-expanded={photoEditorOpen}
                    className="min-h-[44px] px-3 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface inline-flex items-center gap-1.5 hover:bg-surface-container transition-colors whitespace-nowrap shrink-0"
                  >
                    <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Gallery</span>
                  </button>
                </div>
              </div>

              {photoEditorOpen && (
                <div className="px-3.5 pb-3.5 pt-2 border-t border-outline-variant/60 flex flex-col gap-3 bg-surface-container-low/50">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-[11px] font-semibold text-on-surface-variant">
                      Choose a photo or paste image URL
                    </span>
                    {recipe.imageUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateRecipe({ ...recipe, imageUrl: '' });
                          setImgError(false);
                          setPhotoUrlInput('');
                          setPhotoEditorOpen(false);
                          onShowToast?.('Removed photo');
                        }}
                        className="min-h-[44px] px-2 font-label text-[11px] font-semibold text-brand-coral inline-flex items-center gap-1 hover:underline"
                      >
                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {RECIPE_GALLERY_OPTIONS.map((item) => {
                      const selected = recipe.imageUrl === item.url && !imgError;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setImgError(false);
                            setPhotoUrlInput(item.url);
                            onUpdateRecipe({ ...recipe, imageUrl: item.url });
                            setPhotoEditorOpen(false);
                            onShowToast?.(`Updated photo to ${item.label}`);
                          }}
                          className={`group relative rounded-xl overflow-hidden border transition-all aspect-[4/3] ${
                            selected
                              ? 'border-primary ring-2 ring-primary/30'
                              : 'border-outline-variant hover:border-primary/60'
                          }`}
                        >
                          <img
                            src={item.url}
                            alt={item.label}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                            className="w-full h-full object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>

                  <form onSubmit={handleSavePhotoUrl} className="flex items-center gap-1.5">
                    <input
                      type="url"
                      value={photoUrlInput.startsWith('data:') ? '' : photoUrlInput}
                      onChange={(e) => setPhotoUrlInput(e.target.value)}
                      placeholder="https://example.com/meal.jpg"
                      aria-label="Paste image URL"
                      className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-surface border border-outline-variant text-base sm:text-xs text-on-surface outline-none focus:border-primary"
                    />
                    <button
                      type="submit"
                      className="min-h-[44px] px-3.5 rounded-xl bg-primary text-on-primary font-label text-xs font-semibold shrink-0"
                    >
                      Save
                    </button>
                  </form>
                </div>
              )}
            </section>

            {/* Macros Breakdown Card */}
            <section
              aria-label="Macros per serving"
              className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-title text-[15px] font-semibold text-on-surface">
                  Nutrition per Serving
                </h2>
                <span className="font-label text-[11px] text-on-surface-variant tabular-nums">
                  {macroPercents.pPct}% P · {macroPercents.cPct}% C · {macroPercents.fPct}% F
                </span>
              </div>

              <div
                className="flex items-center gap-1 h-2 rounded-full overflow-hidden bg-surface-container-low"
                aria-hidden="true"
              >
                <span
                  className="h-full bg-macro-protein rounded-l-full"
                  style={{ width: `${macroPercents.pPct}%` }}
                />
                <span
                  className="h-full bg-macro-carbs"
                  style={{ width: `${macroPercents.cPct}%` }}
                />
                <span
                  className="h-full bg-macro-fat rounded-r-full"
                  style={{ width: `${macroPercents.fPct}%` }}
                />
              </div>

              <div className="grid grid-cols-5 gap-1 sm:gap-1.5 text-center tabular-nums">
                <div className="min-w-0 rounded-2xl bg-macro-calories/20 py-2.5 px-1">
                  <div className="font-mono text-xs sm:text-sm font-bold text-on-surface truncate">{recipe.kcal}</div>
                  <div className="font-label text-[10px] font-medium text-macro-carbs-text truncate">kcal</div>
                </div>
                <div className="min-w-0 rounded-2xl bg-surface-container-low py-2.5 px-1">
                  <div className="font-mono text-xs sm:text-sm font-bold text-on-surface truncate">
                    {recipe.protein}g
                  </div>
                  <div className="font-label text-[10px] font-medium text-macro-protein-text truncate">Protein</div>
                </div>
                <div className="min-w-0 rounded-2xl bg-surface-container-low py-2.5 px-1">
                  <div className="font-mono text-xs sm:text-sm font-bold text-on-surface truncate">
                    {recipe.carbs}g
                  </div>
                  <div className="font-label text-[10px] font-medium text-macro-carbs-text truncate">Carbs</div>
                </div>
                <div className="min-w-0 rounded-2xl bg-surface-container-low py-2.5 px-1">
                  <div className="font-mono text-xs sm:text-sm font-bold text-on-surface truncate">{recipe.fat}g</div>
                  <div className="font-label text-[10px] font-medium text-macro-fat-text truncate">Fat</div>
                </div>
                <div className="min-w-0 rounded-2xl bg-surface-container-low py-2.5 px-1">
                  <div className="font-mono text-xs sm:text-sm font-bold text-on-surface truncate">
                    {recipe.fibre}g
                  </div>
                  <div className="font-label text-[10px] text-on-surface-variant truncate">Fibre</div>
                </div>
              </div>
            </section>
          </div>

          {/* Right Column: YouTube Link + Ingredients & Preparation + Coach Note */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            {/* YouTube Video Link Card */}
            <section
              aria-label="Recipe video link"
              className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-title text-[15px] font-semibold text-on-surface flex items-center gap-2">
                  <Play className="w-4 h-4 text-brand-coral" aria-hidden="true" />
                  <span>YouTube Recipe Video</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setLinkDraft(recipe.youtubeUrl ?? '');
                    setEditingLink((v) => !v);
                  }}
                  className="min-h-[44px] px-2.5 rounded-full font-label text-xs font-semibold text-primary hover:bg-surface-container-low shrink-0"
                >
                  {editingLink ? 'Cancel' : safeYoutubeUrl ? 'Edit Link' : '+ Add Link'}
                </button>
              </div>

              {editingLink ? (
                <form onSubmit={handleSaveYoutubeLink} className="flex items-center gap-2">
                  <input
                    type="url"
                    value={linkDraft}
                    onChange={(e) => setLinkDraft(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    aria-label="YouTube video URL"
                    className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl bg-surface-container-low border border-outline-variant text-base sm:text-sm text-on-surface outline-none focus:bg-surface focus:border-primary"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] px-4 rounded-xl bg-primary text-on-primary font-label text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Save</span>
                  </button>
                </form>
              ) : safeYoutubeUrl ? (
                <a
                  href={safeYoutubeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => openExternalUrlOnNative(e, safeYoutubeUrl)}
                  className="rounded-2xl bg-surface-container-low border border-outline-variant/80 px-3.5 py-3 flex items-center justify-between gap-3 hover:bg-surface-container transition-colors group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-xl bg-brand-coral/12 text-brand-coral flex items-center justify-center shrink-0">
                      <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-sm font-semibold text-on-surface group-hover:text-primary transition-colors">
                        Watch Recipe Video
                      </span>
                      <span className="font-body text-xs text-brand-blue-dark underline underline-offset-2 truncate">
                        {safeYoutubeUrl}
                      </span>
                    </div>
                  </div>
                  <ExternalLink
                    className="w-4 h-4 text-on-surface-variant group-hover:text-primary shrink-0"
                    aria-hidden="true"
                  />
                </a>
              ) : (
                <div className="rounded-2xl bg-surface-container-low px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-on-surface-variant">
                  <span className="inline-flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Paste a YouTube link so clients can watch and cook along.</span>
                  </span>
                </div>
              )}
            </section>

            {/* Top-Down Ingredients & Preparation Card (with AI Writer) */}
            <section
              aria-label="Ingredients and preparation"
              className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-col min-w-0">
                  <h2 className="font-title text-[16px] font-semibold text-on-surface truncate">
                    Ingredients &amp; Preparation
                  </h2>
                  <span className="font-label text-[11px] text-on-surface-variant">
                    Top-down cooking guide shown to clients
                  </span>
                </div>

                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={handleAiWriteIngredientsAndPrep}
                  className="min-h-[44px] px-3.5 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface inline-flex items-center gap-1.5 hover:bg-surface-container transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
                >
                  {aiLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" aria-hidden="true" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  )}
                  <span>{aiLoading ? 'Writing...' : 'Write with AI'}</span>
                </button>
              </div>

              {aiError && (
                <div
                  role="alert"
                  className="rounded-2xl bg-brand-coral/10 border border-brand-coral/35 px-3.5 py-2.5 text-xs text-on-surface flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 text-brand-coral shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{aiError}</span>
                </div>
              )}

              {/* 1. Ingredients (Top) */}
              <div className="flex flex-col gap-2">
                <span className="font-label text-xs font-semibold text-on-surface-variant">
                  Ingredients ({ingredientList.length})
                </span>
                <ul className="flex flex-col gap-1.5">
                  {ingredientList.map((item, idx) => (
                    <li
                      key={`${idx}-${item}`}
                      className="rounded-xl bg-surface-container-low px-3.5 py-2 font-body text-sm text-on-surface flex items-center gap-2.5"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* 2. Preparation Steps (Down) */}
              <div className="flex flex-col gap-2 pt-3 border-t border-outline-variant/70">
                <span className="font-label text-xs font-semibold text-on-surface-variant">
                  Preparation Steps
                </span>
                {recipe.prepSteps && recipe.prepSteps.length > 0 ? (
                  <ol className="flex flex-col gap-2">
                    {recipe.prepSteps.map((step, idx) => (
                      <li
                        key={`${idx}-${step.slice(0, 12)}`}
                        className="rounded-2xl bg-surface-container-low px-3.5 py-2.5 flex items-start gap-2.5"
                      >
                        <span className="w-6 h-6 rounded-full bg-surface border border-outline-variant font-mono text-[11px] font-bold text-primary flex items-center justify-center shrink-0 mt-0.5">
                          {idx + 1}
                        </span>
                        <span className="font-body text-sm text-on-surface leading-relaxed">
                          {step}
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="rounded-2xl bg-surface-container-low px-3.5 py-3 font-body text-xs text-on-surface-variant">
                    No preparation steps written yet. Tap &ldquo;Write with AI&rdquo; above or edit the recipe to add steps.
                  </p>
                )}
              </div>

              {/* Coach Tip */}
              <div className="pt-3 border-t border-outline-variant/70 flex flex-col gap-1">
                <span className="font-label text-xs font-semibold text-on-surface-variant">
                  Coach Guidance
                </span>
                <p className="font-body text-sm text-on-surface leading-relaxed">
                  {recipe.coachNote}
                </p>
              </div>
            </section>

            {/* Recipe Visibility Switches (Client Library & Public Library) */}
            <section
              aria-label="Recipe visibility"
              className="rounded-3xl bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] p-4 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex flex-col min-w-0">
                  <span className="font-title text-[15px] font-semibold text-on-surface">
                    Available in Meal Plans &amp; Client Library
                  </span>
                  <span className="font-body text-xs text-on-surface-variant">
                    Share this recipe with your connected coaching clients
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={recipe.publishedToClients !== false}
                  aria-label="Toggle client library visibility"
                  onClick={() => {
                    const nextVal = recipe.publishedToClients === false;
                    onUpdateRecipe({
                      ...recipe,
                      publishedToClients: nextVal,
                    });
                    onShowToast?.(
                      nextVal
                        ? 'Added to Client Library'
                        : 'Removed from Client Library'
                    );
                  }}
                  className="min-h-11 inline-flex items-center justify-end shrink-0"
                >
                  <span
                    className={`w-12 h-7 rounded-full p-0.5 transition-colors flex items-center ${
                      recipe.publishedToClients !== false
                        ? 'bg-primary'
                        : 'bg-surface-container-highest'
                    }`}
                  >
                    <span
                      className={`block w-6 h-6 rounded-full bg-surface shadow-xs transition-transform ${
                        recipe.publishedToClients !== false ? 'translate-x-5' : 'translate-x-0'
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
                    Let all users discover this recipe, view your coach profile &amp; request coaching
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(recipe.publishedToPublic)}
                  aria-label="Toggle public library visibility"
                  onClick={() => {
                    const nextVal = !recipe.publishedToPublic;
                    onUpdateRecipe({
                      ...recipe,
                      publishedToPublic: nextVal,
                      publishedAtISO: nextVal
                        ? new Date().toISOString()
                        : recipe.publishedAtISO,
                    });
                    onShowToast?.(
                      nextVal
                        ? 'Published to Public Library'
                        : 'Removed from Public Library'
                    );
                  }}
                  className="min-h-11 inline-flex items-center justify-end shrink-0"
                >
                  <span
                    className={`w-12 h-7 rounded-full p-0.5 transition-colors flex items-center ${
                      recipe.publishedToPublic ? 'bg-primary' : 'bg-surface-container-highest'
                    }`}
                  >
                    <span
                      className={`block w-6 h-6 rounded-full bg-surface shadow-xs transition-transform ${
                        recipe.publishedToPublic ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>

              <p className="font-label text-[11px] font-medium text-on-surface-variant pt-1">
                Status:{' '}
                <strong className="text-on-surface font-semibold">
                  {recipe.publishedToPublic && recipe.publishedToClients !== false
                    ? 'Clients & Public'
                    : recipe.publishedToPublic
                    ? 'Public only'
                    : recipe.publishedToClients !== false
                    ? 'Clients only'
                    : 'Private draft'}
                </strong>
              </p>
            </section>

            {onDeleteRecipe && (
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(true)}
                className="w-full min-h-[48px] rounded-full border border-outline-variant bg-surface text-brand-coral font-label text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-brand-coral/10 active:scale-[0.99] transition-all"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>Delete recipe</span>
              </button>
            )}
          </div>
        </main>
      </div>

      {confirmDeleteOpen && onDeleteRecipe && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-recipe-title"
          onClick={() => setConfirmDeleteOpen(false)}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface border border-outline-variant p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4 shadow-2xl"
          >
            <div className="flex flex-col gap-1.5">
              <h2 id="delete-recipe-title" className="font-headline text-lg font-bold text-on-surface">
                Delete recipe?
              </h2>
              <p className="font-body text-xs text-on-surface-variant leading-relaxed">
                “{recipe.name}” will be removed from Coach Recipes, your Client Library, and the Public Recipe Library.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteOpen(false)}
                className="flex-1 min-h-11 rounded-full bg-surface-container-low border border-outline-variant font-label text-xs font-semibold text-on-surface"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmDeleteOpen(false);
                  onDeleteRecipe(recipe);
                }}
                className="flex-1 min-h-11 rounded-full bg-brand-coral text-white font-label text-xs font-semibold"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
