import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Clock,
  Minus,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  parseImportedRecipe,
  type DiscoverCategory,
  type DiscoverRecipe,
} from '../../data/foodCatalog';
import { useCatalogFoods } from '../../services/appCatalogService';
import type { CustomFood, RecipeIngredient, SavedRecipe } from '../../types/calothrix';
import { EmptyIllustration } from '../coach/CoachEmptyState';
import { useAndroidBackHandler } from '../../context/CalothrixContext';

interface CreateRecipeModalProps {
  open: boolean;
  customFoods: CustomFood[];
  onClose: () => void;
  onSaveRecipe: (recipe: Omit<SavedRecipe, 'id'>, alsoLog?: boolean) => void;
}

export function CreateRecipeModal({
  open,
  customFoods,
  onClose,
  onSaveRecipe,
}: CreateRecipeModalProps) {
  const { commonFoods } = useCatalogFoods();
  const [name, setName] = useState('');
  const [servings, setServings] = useState(2);
  const [prepMinutes, setPrepMinutes] = useState('15');
  const [instructions, setInstructions] = useState('');
  const [search, setSearch] = useState('');
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([]);
  const [customOpen, setCustomOpen] = useState(false);
  const [ingName, setIngName] = useState('');
  const [ingAmount, setIngAmount] = useState('100 g');
  const [ingKcal, setIngKcal] = useState('');
  const [ingP, setIngP] = useState('');
  const [ingC, setIngC] = useState('');
  const [ingF, setIngF] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setName('');
      setServings(2);
      setPrepMinutes('15');
      setInstructions('');
      setSearch('');
      setIngredients([]);
      setCustomOpen(false);
      setIngName('');
      setIngAmount('100 g');
      setIngKcal('');
      setIngP('');
      setIngC('');
      setIngF('');
      setError('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [open, onClose]);

  useAndroidBackHandler(
    open,
    () => {
      if (customOpen) {
        setCustomOpen(false);
      } else {
        onClose();
      }
      return true;
    },
    10
  );

  const pickerOptions = useMemo(() => {
    const customMapped = customFoods.map((f) => ({
      id: `cf-${f.id}`,
      name: f.brand ? `${f.name} (${f.brand})` : f.name,
      serving: f.serving,
      kcal: f.kcal,
      protein: f.protein,
      carbs: f.carbs,
      fat: f.fat,
      fibre: f.fibre,
    }));
    const merged = [...customMapped, ...commonFoods];
    const q = search.trim().toLowerCase();
    if (!q) return merged.slice(0, 7);
    return merged.filter((item) => item.name.toLowerCase().includes(q)).slice(0, 12);
  }, [customFoods, commonFoods, search]);

  const totals = useMemo(() => {
    return ingredients.reduce(
      (acc, it) => ({
        kcal: acc.kcal + it.kcal,
        protein: acc.protein + it.protein,
        carbs: acc.carbs + it.carbs,
        fat: acc.fat + it.fat,
        fibre: acc.fibre + it.fibre,
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }
    );
  }, [ingredients]);

  const perServing = useMemo(() => {
    const div = Math.max(1, servings);
    return {
      kcal: Math.round(totals.kcal / div),
      protein: Math.round(totals.protein / div),
      carbs: Math.round(totals.carbs / div),
      fat: Math.round(totals.fat / div),
      fibre: Math.round(totals.fibre / div),
    };
  }, [totals, servings]);

  if (!open) return null;

  const addIngredient = (ing: Omit<RecipeIngredient, 'id'>) => {
    setIngredients((prev) => [
      ...prev,
      { ...ing, id: `ri-${Date.now()}-${Math.random().toString(36).slice(2, 6)}` },
    ]);
    setError('');
  };

  const handleAddCustomIngredient = () => {
    const clean = ingName.trim();
    const kcalVal = parseInt(ingKcal, 10) || 0;
    if (!clean || kcalVal <= 0) {
      setError('Enter an ingredient name and calorie amount.');
      return;
    }
    addIngredient({
      name: clean,
      amount: ingAmount.trim() || '1 serving',
      kcal: kcalVal,
      protein: parseInt(ingP, 10) || 0,
      carbs: parseInt(ingC, 10) || 0,
      fat: parseInt(ingF, 10) || 0,
      fibre: 0,
    });
    setIngName('');
    setIngAmount('100 g');
    setIngKcal('');
    setIngP('');
    setIngC('');
    setIngF('');
    setCustomOpen(false);
  };

  const handleSubmit = (alsoLog: boolean) => {
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Enter a recipe title.');
      return;
    }
    if (ingredients.length === 0) {
      setError('Add at least one ingredient.');
      return;
    }
    onSaveRecipe(
      {
        name: cleanName,
        servings: Math.max(1, servings),
        prepMinutes: parseInt(prepMinutes, 10) || undefined,
        ingredients,
        kcalPerServing: perServing.kcal,
        proteinPerServing: perServing.protein,
        carbsPerServing: perServing.carbs,
        fatPerServing: perServing.fat,
        fibrePerServing: perServing.fibre,
        instructions: instructions.trim() || undefined,
      },
      alsoLog
    );
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-recipe-title"
      className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[90dvh] bg-surface rounded-t-3xl sm:rounded-3xl border border-outline-variant shadow-xl flex flex-col overflow-hidden">
        <header className="px-5 py-4 border-b border-outline-variant flex items-center justify-between gap-2 shrink-0">
          <h2 id="create-recipe-title" className="font-headline text-lg font-bold text-on-surface">
            Create recipe
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Create recipe"
            className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="recipe-name-input" className="font-label text-xs font-semibold text-on-surface-variant">
              Recipe title
            </label>
            <input
              id="recipe-name-input"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              placeholder="e.g. Homemade paneer tikka bowl"
              className="h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-body text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Servings
              </span>
              <div className="h-11 px-2 rounded-xl bg-surface-container-low border border-outline-variant flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setServings((s) => Math.max(1, s - 1))}
                  aria-label="Decrease servings"
                  className="w-11 h-11 rounded-lg bg-surface border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="font-mono text-sm font-semibold text-on-surface tabular-nums">
                  {servings}
                </span>
                <button
                  type="button"
                  onClick={() => setServings((s) => Math.min(20, s + 1))}
                  aria-label="Increase servings"
                  className="w-11 h-11 rounded-lg bg-surface border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="recipe-prep-input" className="font-label text-xs font-semibold text-on-surface-variant">
                Prep time (min)
              </label>
              <input
                id="recipe-prep-input"
                type="number"
                inputMode="numeric"
                min="1"
                value={prepMinutes}
                onChange={(e) => setPrepMinutes(e.target.value)}
                placeholder="15"
                className="h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm text-on-surface focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Per serving live summary */}
          {ingredients.length > 0 && (
            <div className="rounded-2xl bg-surface-container-low border border-outline-variant px-3.5 py-2.5 flex items-center justify-between gap-2">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Per serving (1/{servings})
              </span>
              <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                {perServing.kcal} kcal · {perServing.protein}g P · {perServing.carbs}g C · {perServing.fat}g F
              </span>
            </div>
          )}

          {/* Added Ingredients */}
          {ingredients.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Ingredients ({ingredients.length})
              </span>
              <div className="rounded-2xl border border-outline-variant divide-y divide-outline-variant">
                {ingredients.map((ing) => (
                  <div key={ing.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-title text-sm font-semibold text-on-surface truncate">
                        {ing.name}
                      </p>
                      <p className="font-label text-xs text-on-surface-variant tabular-nums">
                        {ing.amount} · {ing.kcal} kcal · {ing.protein}g P
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIngredients((prev) => prev.filter((p) => p.id !== ing.id))}
                      aria-label={`Remove ${ing.name}`}
                      className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant hover:text-brand-coral shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Ingredient picker */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Add ingredients
              </span>
              <button
                type="button"
                onClick={() => setCustomOpen((prev) => !prev)}
                className="min-h-[44px] inline-flex items-center font-label text-xs font-semibold text-primary hover:underline"
              >
                {customOpen ? 'Cancel custom ingredient' : '+ Add custom ingredient'}
              </button>
            </div>

            {customOpen && (
              <div className="rounded-2xl bg-surface-container-low border border-outline-variant p-3 flex flex-col gap-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={ingName}
                    onChange={(e) => setIngName(e.target.value)}
                    placeholder="Ingredient name"
                    className="h-11 px-3 rounded-xl bg-surface border border-outline-variant font-body text-base sm:text-sm text-on-surface focus:outline-none focus:border-primary"
                  />
                  <input
                    type="text"
                    value={ingAmount}
                    onChange={(e) => setIngAmount(e.target.value)}
                    placeholder="Amount (e.g. 150 g)"
                    className="h-11 px-3 rounded-xl bg-surface border border-outline-variant font-body text-base sm:text-sm text-on-surface focus:outline-none focus:border-primary"
                  />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={ingKcal}
                    onChange={(e) => setIngKcal(e.target.value)}
                    placeholder="kcal *"
                    className="h-11 px-2.5 rounded-xl bg-surface border border-outline-variant font-mono text-base sm:text-xs text-on-surface focus:outline-none focus:border-primary"
                  />
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={ingP}
                    onChange={(e) => setIngP(e.target.value)}
                    placeholder="P (g)"
                    className="h-11 px-2.5 rounded-xl bg-surface border border-outline-variant font-mono text-base sm:text-xs text-on-surface focus:outline-none focus:border-primary"
                  />
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={ingC}
                    onChange={(e) => setIngC(e.target.value)}
                    placeholder="C (g)"
                    className="h-11 px-2.5 rounded-xl bg-surface border border-outline-variant font-mono text-base sm:text-xs text-on-surface focus:outline-none focus:border-primary"
                  />
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    value={ingF}
                    onChange={(e) => setIngF(e.target.value)}
                    placeholder="F (g)"
                    className="h-11 px-2.5 rounded-xl bg-surface border border-outline-variant font-mono text-base sm:text-xs text-on-surface focus:outline-none focus:border-primary"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAddCustomIngredient}
                  className="min-h-[44px] rounded-xl bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary"
                >
                  Add ingredient
                </button>
              </div>
            )}

            <div className="flex items-center gap-2 h-11 px-3.5 rounded-full bg-surface-container-low border border-outline-variant">
              <Search className="w-4 h-4 text-on-surface-variant shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ingredients…"
                className="flex-1 min-w-0 bg-transparent border-0 p-0 font-body text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
              />
            </div>

            <div className="rounded-2xl border border-outline-variant divide-y divide-outline-variant">
              {pickerOptions.map((food) => (
                <div key={food.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-title text-sm font-semibold text-on-surface truncate">
                      {food.name}
                    </p>
                    <p className="font-label text-xs text-on-surface-variant tabular-nums">
                      {food.serving} · {food.kcal} kcal · {food.protein}g P
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      addIngredient({
                        name: food.name,
                        amount: food.serving,
                        kcal: food.kcal,
                        protein: food.protein,
                        carbs: food.carbs,
                        fat: food.fat,
                        fibre: food.fibre,
                      })
                    }
                    aria-label={`Add ${food.name}`}
                    className="w-11 h-11 rounded-full border border-outline-variant bg-surface-container-low text-on-surface hover:bg-primary hover:text-on-primary hover:border-primary flex items-center justify-center shrink-0 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="recipe-notes-input" className="font-label text-xs font-semibold text-on-surface-variant">
              Preparation notes (optional)
            </label>
            <textarea
              id="recipe-notes-input"
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Short steps or cooking reminders…"
              className="p-3 rounded-xl bg-surface-container-low border border-outline-variant font-body text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary resize-none"
            />
          </div>

          {error && <p role="alert" className="font-label text-xs text-brand-coral">{error}</p>}
        </div>

        <footer className="px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-outline-variant bg-surface flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handleSubmit(false)}
            className="flex-1 min-h-[44px] rounded-full border border-outline-variant bg-surface font-label text-sm font-semibold text-on-surface hover:bg-surface-container-low"
          >
            Save recipe
          </button>
          <button
            type="button"
            onClick={() => handleSubmit(true)}
            className="flex-1 min-h-[44px] rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary"
          >
            Save & log
          </button>
        </footer>
      </div>
    </div>
  );
}

interface DiscoverRecipesModalProps {
  open: boolean;
  savedRecipeNames: string[];
  onClose: () => void;
  onSaveRecipe: (recipe: Omit<SavedRecipe, 'id'>) => void;
  onLogRecipe: (recipe: DiscoverRecipe) => void;
}

const DISCOVER_CATEGORIES: DiscoverCategory[] = ['All', 'High protein', 'Quick', 'Vegetarian'];

export function DiscoverRecipesModal({
  open,
  savedRecipeNames,
  onClose,
  onSaveRecipe,
  onLogRecipe,
}: DiscoverRecipesModalProps) {
  const { discoverRecipes } = useCatalogFoods();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<DiscoverCategory>('All');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSearch('');
      setCategory('All');
      setExpandedId(null);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [open, onClose]);

  useAndroidBackHandler(
    open,
    () => {
      onClose();
      return true;
    },
    10
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return discoverRecipes.filter((r) => {
      if (category !== 'All' && r.category !== category) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.ingredients.some((i) => i.name.toLowerCase().includes(q))
      );
    });
  }, [discoverRecipes, search, category]);

  if (!open) return null;

  const savedSet = new Set(savedRecipeNames.map((n) => n.toLowerCase()));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="discover-recipes-title"
      className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[88dvh] bg-surface rounded-t-3xl sm:rounded-3xl border border-outline-variant shadow-xl flex flex-col overflow-hidden">
        <header className="px-5 py-4 border-b border-outline-variant flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2 id="discover-recipes-title" className="font-headline text-lg font-bold text-on-surface">
              Discover recipes
            </h2>
            <p className="font-label text-xs text-on-surface-variant">
              Curated homemade recipes with macro breakdown
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Discover recipes"
            className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="px-5 pt-3 pb-2 flex flex-col gap-3 shrink-0">
          <div className="flex items-center gap-2 h-11 px-3.5 rounded-full bg-surface-container-low border border-outline-variant">
            <Search className="w-4 h-4 text-on-surface-variant shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search recipes or ingredients…"
              className="flex-1 min-w-0 bg-transparent border-0 p-0 font-body text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-5 border-b border-outline-variant overflow-x-auto no-scrollbar">
            {DISCOVER_CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[44px] border-b-2 -mb-px font-label text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'border-primary text-on-surface'
                      : 'border-transparent text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-1 flex flex-col gap-2.5">
          {filtered.length === 0 ? (
            <div className="rounded-3xl bg-surface border border-outline-variant/80 p-6 text-center flex flex-col items-center gap-2">
              <EmptyIllustration kind="recipe" compact />
              <p className="font-headline text-base font-bold text-on-surface">
                No recipes found.
              </p>
              <p className="font-body text-xs text-on-surface-variant max-w-[240px]">
                Try switching categories or clearing your search to explore saved recipes.
              </p>
            </div>
          ) : (
            filtered.map((recipe) => {
              const isExpanded = expandedId === recipe.id;
              const isSaved = savedSet.has(recipe.name.toLowerCase());

              return (
                <article
                  key={recipe.id}
                  className="rounded-2xl border border-outline-variant bg-surface p-3.5 flex flex-col gap-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-label text-xs font-semibold text-on-surface-variant">
                        {recipe.category} · {recipe.prepMinutes} min · {recipe.servings}{' '}
                        {recipe.servings === 1 ? 'serving' : 'servings'}
                      </p>
                      <h3 className="font-title text-[15px] font-semibold text-on-surface leading-snug">
                        {recipe.name}
                      </h3>
                      <p className="font-label text-xs text-on-surface-variant tabular-nums mt-0.5">
                        <strong className="font-mono text-on-surface">{recipe.kcalPerServing}</strong>{' '}
                        kcal · {recipe.proteinPerServing}g P · {recipe.carbsPerServing}g C ·{' '}
                        {recipe.fatPerServing}g F
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedId(isExpanded ? null : recipe.id)}
                      aria-label={`Details for ${recipe.name}`}
                      className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container-low shrink-0"
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                      />
                    </button>
                  </div>

                  {isExpanded && (
                    <div className="pt-2 border-t border-outline-variant flex flex-col gap-2">
                      <div className="flex flex-col gap-1">
                        {recipe.ingredients.map((ing) => (
                          <div
                            key={ing.id}
                            className="flex items-center justify-between gap-2 text-xs text-on-surface-variant"
                          >
                            <span className="truncate">
                              {ing.name} ({ing.amount})
                            </span>
                            <span className="font-mono tabular-nums shrink-0">{ing.kcal} kcal</span>
                          </div>
                        ))}
                      </div>
                      <p className="font-body text-xs text-on-surface-variant leading-relaxed">
                        {recipe.instructions}
                      </p>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isSaved}
                      onClick={() =>
                        onSaveRecipe({
                          name: recipe.name,
                          servings: recipe.servings,
                          prepMinutes: recipe.prepMinutes,
                          ingredients: recipe.ingredients,
                          kcalPerServing: recipe.kcalPerServing,
                          proteinPerServing: recipe.proteinPerServing,
                          carbsPerServing: recipe.carbsPerServing,
                          fatPerServing: recipe.fatPerServing,
                          fibrePerServing: recipe.fibrePerServing,
                          instructions: recipe.instructions,
                        })
                      }
                      className={`flex-1 min-h-[44px] rounded-full border font-label text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                        isSaved
                          ? 'bg-surface-container-low border-outline-variant text-brand-green'
                          : 'bg-surface border-outline-variant text-on-surface hover:bg-surface-container-low'
                      }`}
                    >
                      {isSaved && <Check className="w-3.5 h-3.5" />}
                      <span>{isSaved ? 'Saved' : 'Save recipe'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onLogRecipe(recipe);
                        onClose();
                      }}
                      className="min-h-[44px] px-4 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary shrink-0"
                    >
                      Log 1 serving
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

interface ImportRecipeModalProps {
  open: boolean;
  onClose: () => void;
  onSaveRecipe: (recipe: Omit<SavedRecipe, 'id'>, alsoLog?: boolean) => void;
}

export function ImportRecipeModal({ open, onClose, onSaveRecipe }: ImportRecipeModalProps) {
  const { importSamples } = useCatalogFoods();
  const [urlInput, setUrlInput] = useState('');
  const [rawIngredients, setRawIngredients] = useState('');
  const [servings, setServings] = useState(2);
  const [parsedTitle, setParsedTitle] = useState('');
  const [parsedIngredients, setParsedIngredients] = useState<RecipeIngredient[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setUrlInput('');
      setRawIngredients('');
      setServings(2);
      setParsedTitle('');
      setParsedIngredients(null);
      setError('');
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [open, onClose]);

  useAndroidBackHandler(
    open,
    () => {
      onClose();
      return true;
    },
    10
  );

  const parsedPerServing = useMemo(() => {
    if (!parsedIngredients || parsedIngredients.length === 0) return null;
    const totals = parsedIngredients.reduce(
      (acc, i) => ({
        kcal: acc.kcal + i.kcal,
        protein: acc.protein + i.protein,
        carbs: acc.carbs + i.carbs,
        fat: acc.fat + i.fat,
        fibre: acc.fibre + i.fibre,
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }
    );
    const div = Math.max(1, servings);
    return {
      kcal: Math.round(totals.kcal / div),
      protein: Math.round(totals.protein / div),
      carbs: Math.round(totals.carbs / div),
      fat: Math.round(totals.fat / div),
      fibre: Math.round(totals.fibre / div),
    };
  }, [parsedIngredients, servings]);

  if (!open) return null;

  const handleParse = () => {
    if (!rawIngredients.trim() && !urlInput.trim()) {
      setError('Paste a recipe URL or ingredient list to parse.');
      return;
    }
    const result = parseImportedRecipe({
      urlOrTitle: urlInput,
      rawIngredients:
        rawIngredients.trim() || '150g grilled chicken breast\n1 cup cooked basmati rice\n1 tbsp olive oil',
      servings,
    });
    setParsedTitle(result.title);
    setServings(result.servings);
    setParsedIngredients(result.ingredients);
    setError('');
  };

  const handleSave = (alsoLog: boolean) => {
    if (!parsedIngredients || parsedIngredients.length === 0 || !parsedPerServing) {
      setError('Keep at least one ingredient to save.');
      return;
    }
    onSaveRecipe(
      {
        name: parsedTitle.trim() || 'Imported recipe',
        servings: Math.max(1, servings),
        ingredients: parsedIngredients,
        kcalPerServing: parsedPerServing.kcal,
        proteinPerServing: parsedPerServing.protein,
        carbsPerServing: parsedPerServing.carbs,
        fatPerServing: parsedPerServing.fat,
        fibrePerServing: parsedPerServing.fibre,
        sourceUrl: urlInput.trim() || undefined,
      },
      alsoLog
    );
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-recipe-title"
      className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[90dvh] bg-surface rounded-t-3xl sm:rounded-3xl border border-outline-variant shadow-xl flex flex-col overflow-hidden">
        <header className="px-5 py-4 border-b border-outline-variant flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2 id="import-recipe-title" className="font-headline text-lg font-bold text-on-surface">
              Import recipe
            </h2>
            <p className="font-label text-xs text-on-surface-variant">
              Paste a recipe link and ingredient lines to calculate macros
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Import recipe"
            className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          {!parsedIngredients ? (
            <>
              <div className="flex flex-col gap-1.5">
                <span className="font-label text-xs font-semibold text-on-surface-variant">
                  Quick sample recipes
                </span>
                <div className="flex flex-wrap gap-2">
                  {importSamples.map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => {
                        setUrlInput(sample.url);
                        setServings(sample.servings);
                        setRawIngredients(sample.ingredientsText);
                        setError('');
                      }}
                      className="min-h-[44px] px-3 rounded-xl border border-outline-variant bg-surface-container-low font-label text-xs font-semibold text-on-surface hover:bg-surface-container flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-primary" />
                      <span>{sample.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="import-url-input" className="font-label text-xs font-semibold text-on-surface-variant">
                  Recipe URL or title
                </label>
                <input
                  id="import-url-input"
                  type="text"
                  value={urlInput}
                  onChange={(e) => {
                    setUrlInput(e.target.value);
                    setError('');
                  }}
                  placeholder="https://example.com/recipes/paneer-bowl"
                  className="h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-body text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="import-ingredients-input" className="font-label text-xs font-semibold text-on-surface-variant">
                  Ingredients (one per line)
                </label>
                <textarea
                  id="import-ingredients-input"
                  rows={5}
                  value={rawIngredients}
                  onChange={(e) => {
                    setRawIngredients(e.target.value);
                    setError('');
                  }}
                  placeholder={'200g paneer\n2 cups cooked basmati rice\n100g baby spinach\n1 tbsp olive oil'}
                  className="p-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-body text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary resize-none"
                />
              </div>

              <div className="flex items-center justify-between">
                <span className="font-label text-xs font-semibold text-on-surface-variant">
                  Total servings
                </span>
                <div className="h-11 px-1.5 rounded-xl bg-surface-container-low border border-outline-variant flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setServings((s) => Math.max(1, s - 1))}
                    aria-label="Decrease servings"
                    className="w-11 h-11 rounded-lg bg-surface border border-outline-variant flex items-center justify-center"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-sm font-semibold tabular-nums">{servings}</span>
                  <button
                    type="button"
                    onClick={() => setServings((s) => Math.min(20, s + 1))}
                    aria-label="Increase servings"
                    className="w-11 h-11 rounded-lg bg-surface border border-outline-variant flex items-center justify-center"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="parsed-title-input" className="font-label text-xs font-semibold text-on-surface-variant">
                  Recipe title
                </label>
                <input
                  id="parsed-title-input"
                  type="text"
                  value={parsedTitle}
                  onChange={(e) => setParsedTitle(e.target.value)}
                  className="h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-body text-base sm:text-sm text-on-surface focus:outline-none focus:border-primary"
                />
              </div>

              {parsedPerServing && (
                <div className="rounded-2xl bg-surface-container-low border border-outline-variant px-3.5 py-2.5 flex items-center justify-between">
                  <span className="font-label text-xs font-semibold text-on-surface-variant">
                    Estimated per serving (1/{servings})
                  </span>
                  <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                    {parsedPerServing.kcal} kcal · {parsedPerServing.protein}g P ·{' '}
                    {parsedPerServing.carbs}g C · {parsedPerServing.fat}g F
                  </span>
                </div>
              )}

              <div className="rounded-2xl border border-outline-variant divide-y divide-outline-variant">
                {parsedIngredients.map((ing) => (
                  <div key={ing.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-title text-sm font-semibold text-on-surface truncate">
                        {ing.name}
                      </p>
                      <p className="font-label text-xs text-on-surface-variant tabular-nums">
                        {ing.amount} · {ing.kcal} kcal · {ing.protein}g P
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setParsedIngredients((prev) =>
                          prev ? prev.filter((item) => item.id !== ing.id) : null
                        )
                      }
                      aria-label={`Remove ${ing.name}`}
                      className="w-11 h-11 rounded-full flex items-center justify-center text-on-surface-variant hover:text-brand-coral shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {error && <p role="alert" className="font-label text-xs text-brand-coral">{error}</p>}
        </div>

        <footer className="px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-outline-variant bg-surface flex flex-wrap items-center gap-2 shrink-0">
          {!parsedIngredients ? (
            <button
              type="button"
              onClick={handleParse}
              className="w-full min-h-[44px] rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-4 h-4" />
              <span>Parse recipe</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setParsedIngredients(null)}
                className="min-h-[44px] px-4 rounded-full border border-outline-variant bg-surface font-label text-sm font-semibold text-on-surface hover:bg-surface-container-low whitespace-nowrap"
              >
                Edit text
              </button>
              <button
                type="button"
                onClick={() => handleSave(false)}
                className="flex-1 min-w-[110px] min-h-[44px] px-3 rounded-full border border-outline-variant bg-surface font-label text-sm font-semibold text-on-surface hover:bg-surface-container-low whitespace-nowrap"
              >
                Save recipe
              </button>
              <button
                type="button"
                onClick={() => handleSave(true)}
                className="flex-1 min-w-[110px] min-h-[44px] px-3 rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary whitespace-nowrap"
              >
                Save & log
              </button>
            </>
          )}
        </footer>
      </div>
    </div>
  );
}

interface RecipeDetailModalProps {
  recipe: SavedRecipe | null;
  targetSlotLabel: string | null;
  onClose: () => void;
  onLogServings: (recipe: SavedRecipe, multiplier: number) => void;
  onDelete: (id: string) => void;
}

const MULTIPLIERS = [0.5, 1, 1.5, 2] as const;

export function RecipeDetailModal({
  recipe,
  targetSlotLabel,
  onClose,
  onLogServings,
  onDelete,
}: RecipeDetailModalProps) {
  const [multiplier, setMultiplier] = useState<number>(1);

  useEffect(() => {
    if (recipe) setMultiplier(1);
  }, [recipe]);

  useEffect(() => {
    if (!recipe) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [recipe, onClose]);

  useAndroidBackHandler(
    Boolean(recipe),
    () => {
      onClose();
      return true;
    },
    10
  );

  if (!recipe) return null;

  const scaledKcal = Math.round(recipe.kcalPerServing * multiplier);
  const scaledP = Math.round(recipe.proteinPerServing * multiplier);
  const scaledC = Math.round(recipe.carbsPerServing * multiplier);
  const scaledF = Math.round(recipe.fatPerServing * multiplier);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="recipe-detail-title"
      className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[88dvh] bg-surface rounded-t-3xl sm:rounded-3xl border border-outline-variant shadow-xl flex flex-col overflow-hidden">
        <header className="px-5 py-4 border-b border-outline-variant flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2 id="recipe-detail-title" className="font-headline text-lg font-bold text-on-surface truncate">
              {recipe.name}
            </h2>
            <p className="font-label text-xs text-on-surface-variant flex items-center gap-2">
              <span>{recipe.servings} {recipe.servings === 1 ? 'serving' : 'servings'}</span>
              {recipe.prepMinutes && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {recipe.prepMinutes} min
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onDelete(recipe.id);
                onClose();
              }}
              aria-label={`Delete ${recipe.name}`}
              className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface-variant hover:text-brand-coral"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close recipe details"
              className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Portion to log
              </span>
              <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
                {scaledKcal} kcal · {scaledP}g P · {scaledC}g C · {scaledF}g F
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {MULTIPLIERS.map((m) => {
                const active = multiplier === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMultiplier(m)}
                    className={`min-h-[44px] rounded-xl border font-mono text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-primary text-on-primary border-primary'
                        : 'bg-surface text-on-surface border-outline-variant hover:bg-surface-container-low'
                    }`}
                  >
                    {m}× serving
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="font-label text-xs font-semibold text-on-surface-variant">
              Ingredients ({recipe.ingredients.length})
            </span>
            <div className="rounded-2xl border border-outline-variant divide-y divide-outline-variant">
              {recipe.ingredients.map((ing) => (
                <div key={ing.id} className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-title text-sm font-semibold text-on-surface truncate">
                      {ing.name}
                    </p>
                    <p className="font-label text-xs text-on-surface-variant">{ing.amount}</p>
                  </div>
                  <span className="font-mono text-xs text-on-surface-variant tabular-nums shrink-0">
                    {ing.kcal} kcal
                  </span>
                </div>
              ))}
            </div>
          </div>

          {recipe.instructions && (
            <div className="flex flex-col gap-1">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                Notes
              </span>
              <p className="font-body text-sm text-on-surface-variant leading-relaxed">
                {recipe.instructions}
              </p>
            </div>
          )}
        </div>

        <footer className="px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-outline-variant bg-surface shrink-0">
          <button
            type="button"
            onClick={() => {
              onLogServings(recipe, multiplier);
              onClose();
            }}
            className="w-full min-h-[44px] rounded-full bg-primary text-on-primary font-label text-sm font-semibold hover:bg-secondary"
          >
            {targetSlotLabel
              ? `Log ${multiplier}× to ${targetSlotLabel}`
              : `Log ${multiplier}× serving`}
          </button>
        </footer>
      </div>
    </div>
  );
}
