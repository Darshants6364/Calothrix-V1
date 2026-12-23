import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface MealNutritionSummaryProps {
  kcal: number;
  carbs: number;
  fat: number;
  protein: number;
  fibre: number;
  servings?: number;
}

function formatGrams(val: number): string {
  const rounded = Math.round(val * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded} g` : `${rounded.toFixed(1)} g`;
}

export function MealNutritionSummary({
  kcal,
  carbs,
  fat,
  protein,
  fibre,
  servings = 1,
}: MealNutritionSummaryProps) {
  const [showInfo, setShowInfo] = useState(false);

  const carbCals = Math.max(0, carbs) * 4;
  const fatCals = Math.max(0, fat) * 9;
  const proteinCals = Math.max(0, protein) * 4;
  const totalMacroCals = carbCals + fatCals + proteinCals;

  const carbsPct = totalMacroCals > 0 ? Math.round((carbCals / totalMacroCals) * 100) : 0;
  const fatPct = totalMacroCals > 0 ? Math.round((fatCals / totalMacroCals) * 100) : 0;
  const proteinPct =
    totalMacroCals > 0 ? Math.max(0, 100 - carbsPct - fatPct) : 0;

  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const carbsDash = totalMacroCals > 0 ? (carbCals / totalMacroCals) * circumference : 0;
  const fatDash = totalMacroCals > 0 ? (fatCals / totalMacroCals) * circumference : 0;
  const proteinDash = totalMacroCals > 0 ? (proteinCals / totalMacroCals) * circumference : 0;

  const div = Math.max(0.5, servings);

  return (
    <section aria-label="Nutrition summary" className="bg-surface border-b border-outline-variant">
      <div className="px-5 py-4 flex items-center justify-between gap-4">
        {/* Donut Ring */}
        <div className="relative w-20 h-20 shrink-0 flex items-center justify-center">
          <svg
            viewBox="0 0 80 80"
            className="w-20 h-20 -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="40"
              cy="40"
              r={radius}
              fill="none"
              stroke="#E2E4E9"
              strokeWidth="7"
            />
            {totalMacroCals > 0 && (
              <>
                {/* Carbs segment */}
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  fill="none"
                  stroke="#C6F24E"
                  strokeWidth="7"
                  strokeDasharray={`${carbsDash} ${circumference}`}
                  strokeDashoffset={0}
                />
                {/* Fat segment */}
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  fill="none"
                  stroke="#5BC0FF"
                  strokeWidth="7"
                  strokeDasharray={`${fatDash} ${circumference}`}
                  strokeDashoffset={-carbsDash}
                />
                {/* Protein segment */}
                <circle
                  cx="40"
                  cy="40"
                  r={radius}
                  fill="none"
                  stroke="#FF7A66"
                  strokeWidth="7"
                  strokeDasharray={`${proteinDash} ${circumference}`}
                  strokeDashoffset={-(carbsDash + fatDash)}
                />
              </>
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
            <span className="font-display text-lg font-bold text-on-surface tabular-nums">
              {Math.round(kcal)}
            </span>
            <span className="font-label text-[11px] text-on-surface-variant mt-0.5">
              cal
            </span>
          </div>
        </div>

        {/* 3 Macro Columns: Carbs, Fat, Protein */}
        <div className="flex-1 grid grid-cols-3 gap-2 text-center">
          <div className="flex flex-col items-center">
            <span className="font-label text-xs font-semibold text-macro-carbs-text tabular-nums">
              {carbsPct}%
            </span>
            <span className="font-title text-base font-bold text-on-surface tabular-nums mt-0.5">
              {formatGrams(carbs)}
            </span>
            <span className="font-label text-xs text-on-surface-variant mt-0.5">
              Carbs
            </span>
          </div>

          <div className="flex flex-col items-center">
            <span className="font-label text-xs font-semibold text-macro-fat-text tabular-nums">
              {fatPct}%
            </span>
            <span className="font-title text-base font-bold text-on-surface tabular-nums mt-0.5">
              {formatGrams(fat)}
            </span>
            <span className="font-label text-xs text-on-surface-variant mt-0.5">
              Fat
            </span>
          </div>

          <div className="flex flex-col items-center">
            <span className="font-label text-xs font-semibold text-macro-protein-text tabular-nums">
              {proteinPct}%
            </span>
            <span className="font-title text-base font-bold text-on-surface tabular-nums mt-0.5">
              {formatGrams(protein)}
            </span>
            <span className="font-label text-xs text-on-surface-variant mt-0.5">
              Protein
            </span>
          </div>
        </div>
      </div>

      {/* Expandable Show Nutrition Information */}
      <div className="border-t border-outline-variant">
        <button
          type="button"
          onClick={() => setShowInfo((prev) => !prev)}
          aria-expanded={showInfo}
          className="w-full min-h-[44px] px-5 py-2.5 flex items-center justify-center gap-1.5 font-label text-sm font-semibold text-on-surface hover:bg-surface-container-low transition-colors"
        >
          <span>{showInfo ? 'Hide Nutrition Information' : 'Show Nutrition Information'}</span>
          <ChevronDown
            className={`w-4 h-4 text-on-surface-variant transition-transform duration-150 ${
              showInfo ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>

        {showInfo && (
          <div className="px-5 pb-4 pt-1 border-t border-outline-variant bg-surface-container-low/50 divide-y divide-outline-variant text-sm">
            <div className="py-2 flex items-center justify-between">
              <span className="text-on-surface-variant">Total Energy</span>
              <span className="font-mono font-semibold text-on-surface tabular-nums">
                {Math.round(kcal)} kcal
              </span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-on-surface-variant">Dietary Fibre</span>
              <span className="font-mono font-semibold text-on-surface tabular-nums">
                {formatGrams(fibre)}
              </span>
            </div>
            <div className="py-2 flex items-center justify-between">
              <span className="text-on-surface-variant">Net Carbs</span>
              <span className="font-mono font-semibold text-on-surface tabular-nums">
                {formatGrams(Math.max(0, carbs - fibre))}
              </span>
            </div>
            {div !== 1 && (
              <div className="py-2 flex items-center justify-between">
                <span className="text-on-surface-variant">Per 1× base serving</span>
                <span className="font-mono font-semibold text-on-surface tabular-nums">
                  {Math.round(kcal / div)} kcal
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
