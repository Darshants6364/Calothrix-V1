import React, { useEffect, useState } from 'react';
import { Calculator, X } from 'lucide-react';
import type { CustomFood } from '../../types/calothrix';
import { useAndroidBackHandler } from '../../context/CalothrixContext';

interface CreateFoodModalProps {
  open: boolean;
  onClose: () => void;
  onSaveFood: (food: Omit<CustomFood, 'id'>, alsoLog?: boolean) => void;
}

const SERVING_UNITS = ['serving', 'g', 'ml', 'cup', 'piece', 'scoop'] as const;

export function CreateFoodModal({ open, onClose, onSaveFood }: CreateFoodModalProps) {
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [servingQty, setServingQty] = useState('1');
  const [servingUnit, setServingUnit] = useState<(typeof SERVING_UNITS)[number]>('serving');
  const [kcal, setKcal] = useState('');
  const [protein, setProtein] = useState('');
  const [carbs, setCarbs] = useState('');
  const [fat, setFat] = useState('');
  const [fibre, setFibre] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setName('');
      setBrand('');
      setServingQty('1');
      setServingUnit('serving');
      setKcal('');
      setProtein('');
      setCarbs('');
      setFat('');
      setFibre('');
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

  if (!open) return null;

  const parseRounded = (raw: string) => {
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
  };

  const pVal = parseRounded(protein);
  const cVal = parseRounded(carbs);
  const fVal = parseRounded(fat);
  const estimatedKcal = pVal * 4 + cVal * 4 + fVal * 9;

  const handleSubmit = (alsoLog: boolean) => {
    const cleanName = name.trim();
    const kcalTrimmed = kcal.trim();
    const parsedKcal = kcalTrimmed === '' ? NaN : Number(kcalTrimmed);
    if (!cleanName) {
      setError('Enter a food name.');
      return;
    }
    if (!Number.isFinite(parsedKcal) || parsedKcal < 0) {
      setError('Enter valid calories (0 or more).');
      return;
    }
    const kcalVal = Math.round(parsedKcal);

    const qtyClean = servingQty.trim() || '1';
    const servingStr = `${qtyClean} ${servingUnit}`;

    onSaveFood(
      {
        name: cleanName,
        brand: brand.trim() || undefined,
        serving: servingStr,
        kcal: kcalVal,
        protein: pVal,
        carbs: cVal,
        fat: fVal,
        fibre: parseRounded(fibre),
      },
      alsoLog
    );
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-food-title"
      className="fixed inset-0 z-50 bg-on-surface/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[90dvh] bg-surface rounded-t-3xl sm:rounded-3xl border border-outline-variant shadow-xl flex flex-col overflow-hidden">
        <header className="px-5 py-4 border-b border-outline-variant flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2 id="create-food-title" className="font-headline text-lg font-bold text-on-surface">
              Create a food
            </h2>
            <p className="font-label text-xs text-on-surface-variant">
              Save a staple or custom nutrition label for 1-tap logging
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Create a food"
            className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4 flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="food-name-input" className="font-label text-xs font-semibold text-on-surface-variant">
              Food name *
            </label>
            <input
              id="food-name-input"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              placeholder="e.g. Homemade masala oats"
              className="h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-body text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="food-brand-input" className="font-label text-xs font-semibold text-on-surface-variant">
                Brand (optional)
              </label>
              <input
                id="food-brand-input"
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Homemade"
                className="h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-body text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="food-serving-qty" className="font-label text-xs font-semibold text-on-surface-variant">
                Serving size
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="food-serving-qty"
                  type="text"
                  inputMode="decimal"
                  value={servingQty}
                  onChange={(e) => setServingQty(e.target.value)}
                  className="w-16 h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm text-on-surface text-center focus:outline-none focus:border-primary"
                />
                <select
                  aria-label="Serving unit"
                  value={servingUnit}
                  onChange={(e) => setServingUnit(e.target.value as (typeof SERVING_UNITS)[number])}
                  className="flex-1 h-11 px-2.5 rounded-xl bg-surface-container-low border border-outline-variant font-body text-base sm:text-sm text-on-surface focus:outline-none focus:border-primary"
                >
                  {SERVING_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="food-kcal-input" className="font-label text-xs font-semibold text-on-surface-variant">
                Calories (kcal) *
              </label>
              {estimatedKcal > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setKcal(String(estimatedKcal));
                    setError('');
                  }}
                  className="min-h-[44px] inline-flex items-center gap-1 font-label text-xs font-semibold text-primary hover:underline shrink-0"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  <span>Use {estimatedKcal} kcal from macros</span>
                </button>
              )}
            </div>
            <input
              id="food-kcal-input"
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              value={kcal}
              onChange={(e) => {
                setKcal(e.target.value);
                setError('');
              }}
              placeholder="e.g. 240"
              className="h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm font-semibold text-on-surface placeholder:font-body placeholder:font-normal placeholder:text-on-surface-variant focus:outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="food-protein-input" className="font-label text-xs font-semibold text-on-surface-variant">
                Protein (g)
              </label>
              <input
                id="food-protein-input"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
                placeholder="0"
                className="h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm text-on-surface focus:outline-none focus:border-primary"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="food-carbs-input" className="font-label text-xs font-semibold text-on-surface-variant">
                Carbs (g)
              </label>
              <input
                id="food-carbs-input"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={carbs}
                onChange={(e) => setCarbs(e.target.value)}
                placeholder="0"
                className="h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm text-on-surface focus:outline-none focus:border-primary"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="food-fat-input" className="font-label text-xs font-semibold text-on-surface-variant">
                Fat (g)
              </label>
              <input
                id="food-fat-input"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={fat}
                onChange={(e) => setFat(e.target.value)}
                placeholder="0"
                className="h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm text-on-surface focus:outline-none focus:border-primary"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="food-fibre-input" className="font-label text-xs font-semibold text-on-surface-variant">
                Fibre (g)
              </label>
              <input
                id="food-fibre-input"
                type="number"
                inputMode="decimal"
                step="any"
                min="0"
                value={fibre}
                onChange={(e) => setFibre(e.target.value)}
                placeholder="0"
                className="h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant font-mono text-base sm:text-sm text-on-surface focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {error && <p role="alert" className="font-label text-xs text-brand-coral">{error}</p>}
        </div>

        <footer className="px-5 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-outline-variant bg-surface flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handleSubmit(false)}
            className="flex-1 min-h-[44px] rounded-full border border-outline-variant bg-surface font-label text-sm font-semibold text-on-surface hover:bg-surface-container-low"
          >
            Save food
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
