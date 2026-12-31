import React, { useId, useState } from 'react';
import { RotateCcw, Sparkles, X } from 'lucide-react';
import {
  EXERCISE_CATALOG,
  type CatalogExercise,
  type EquipmentFilter,
  type MuscleCategory,
} from '../workout/exerciseCatalog';
import type { WorkoutPlanExercise } from '../../types/calothrix';

export type BodyMuscleId =
  | 'chest'
  | 'traps'
  | 'shoulders'
  | 'biceps'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'obliques'
  | 'lats'
  | 'mid-back'
  | 'lower-back'
  | 'glutes'
  | 'quads'
  | 'hamstrings'
  | 'calves';

export interface BodyMuscleMeta {
  id: BodyMuscleId;
  label: string;
  category: MuscleCategory;
  matchTokens: string[];
}

export const BODY_MUSCLE_META: Record<BodyMuscleId, BodyMuscleMeta> = {
  chest: {
    id: 'chest',
    label: 'Chest',
    category: 'Chest',
    matchTokens: ['chest', 'upper chest', 'lower chest', 'pec', 'bench', 'fly', 'push-up', 'dips'],
  },
  traps: {
    id: 'traps',
    label: 'Traps',
    category: 'Back',
    matchTokens: ['traps', 'shrug', 'face pull', 'farmer', 'bent-over row', 'deadlift'],
  },
  shoulders: {
    id: 'shoulders',
    label: 'Shoulders',
    category: 'Shoulders',
    matchTokens: ['shoulder', 'delt', 'front delt', 'side delt', 'rear delt', 'overhead press', 'lateral raise', 'arnold', 'pike'],
  },
  biceps: {
    id: 'biceps',
    label: 'Biceps',
    category: 'Biceps',
    matchTokens: ['biceps', 'brachialis', 'curl', 'chin-up'],
  },
  triceps: {
    id: 'triceps',
    label: 'Triceps',
    category: 'Triceps',
    matchTokens: ['triceps', 'long head', 'pushdown', 'skullcrusher', 'overhead extension', 'rope extension', 'bench dips', 'diamond push'],
  },
  forearms: {
    id: 'forearms',
    label: 'Forearms',
    category: 'Biceps',
    matchTokens: ['forearm', 'brachialis', 'farmer', 'reverse', 'hammer curl'],
  },
  abs: {
    id: 'abs',
    label: 'Abs',
    category: 'Core',
    matchTokens: ['abs', 'core', 'crunch', 'leg raise', 'plank', 'climbers'],
  },
  obliques: {
    id: 'obliques',
    label: 'Obliques',
    category: 'Core',
    matchTokens: ['obliques', 'pallof', 'russian twist', 'core'],
  },
  lats: {
    id: 'lats',
    label: 'Lats',
    category: 'Back',
    matchTokens: ['lats', 'lat pulldown', 'pull-up', 'pullover', 'single-arm dumbbell row'],
  },
  'mid-back': {
    id: 'mid-back',
    label: 'Mid Back',
    category: 'Back',
    matchTokens: ['mid back', 'back', 'row', 'inverted row', 'pull-up'],
  },
  'lower-back': {
    id: 'lower-back',
    label: 'Lower Back',
    category: 'Back',
    matchTokens: ['lower back', 'posterior chain', 'back extension', 'deadlift', 'romanian'],
  },
  glutes: {
    id: 'glutes',
    label: 'Glutes',
    category: 'Glutes',
    matchTokens: ['glutes', 'hip thrust', 'kickback', 'bridge', 'step-ups', 'split squat', 'back squat'],
  },
  quads: {
    id: 'quads',
    label: 'Quads',
    category: 'Legs',
    matchTokens: ['quads', 'squat', 'leg press', 'lunge', 'step-ups'],
  },
  hamstrings: {
    id: 'hamstrings',
    label: 'Hamstrings',
    category: 'Legs',
    matchTokens: ['hamstrings', 'posterior chain', 'leg curl', 'romanian deadlift', 'deadlift'],
  },
  calves: {
    id: 'calves',
    label: 'Calves',
    category: 'Legs',
    matchTokens: ['calves', 'calf'],
  },
};

export function doesCatalogExerciseMatchBodyMuscle(
  ex: CatalogExercise,
  muscleId: BodyMuscleId
): boolean {
  const meta = BODY_MUSCLE_META[muscleId];
  const sub = ex.subMuscle.toLowerCase();
  const name = ex.name.toLowerCase();
  const cat = ex.category.toLowerCase();

  if (meta.matchTokens.some((tok) => sub.includes(tok) || name.includes(tok))) {
    return true;
  }

  if (muscleId === 'chest' && cat === 'chest') return true;
  if (muscleId === 'shoulders' && cat === 'shoulders') return true;
  if (muscleId === 'biceps' && cat === 'biceps' && !sub.includes('forearms')) return true;
  if (muscleId === 'triceps' && cat === 'triceps') return true;
  if (muscleId === 'glutes' && cat === 'glutes') return true;
  if (muscleId === 'abs' && cat === 'core' && !sub.includes('obliques')) return true;
  if ((muscleId === 'lats' || muscleId === 'mid-back') && cat === 'back' && sub === 'back') {
    return true;
  }
  return false;
}

function scoreCatalogMatch(ex: CatalogExercise, selected: BodyMuscleId[]): number {
  let score = 0;
  const sub = ex.subMuscle.toLowerCase();
  for (const id of selected) {
    const labelLower = BODY_MUSCLE_META[id].label.toLowerCase();
    if (sub.includes(labelLower)) score += 4;
    else if (doesCatalogExerciseMatchBodyMuscle(ex, id)) score += 2;
  }
  return score;
}

export function filterCatalogByBodyMuscles(
  catalog: CatalogExercise[],
  selectedMuscles: BodyMuscleId[],
  equipmentFilter: EquipmentFilter = 'All',
  searchQuery = ''
): CatalogExercise[] {
  const q = searchQuery.trim().toLowerCase();
  const filtered = catalog.filter((ex) => {
    const matchEq = equipmentFilter === 'All' || ex.equipment === equipmentFilter;
    if (!matchEq) return false;

    const matchQuery =
      !q ||
      ex.name.toLowerCase().includes(q) ||
      ex.category.toLowerCase().includes(q) ||
      ex.subMuscle.toLowerCase().includes(q) ||
      ex.equipment.toLowerCase().includes(q);
    if (!matchQuery) return false;

    if (selectedMuscles.length === 0) return true;
    return selectedMuscles.some((m) => doesCatalogExerciseMatchBodyMuscle(ex, m));
  });

  if (selectedMuscles.length === 0) return filtered;
  return [...filtered].sort(
    (a, b) => scoreCatalogMatch(b, selectedMuscles) - scoreCatalogMatch(a, selectedMuscles)
  );
}

export function getCoveredBodyMuscles(
  exercises: Array<Pick<WorkoutPlanExercise, 'name' | 'muscleGroup'>>,
  catalog: CatalogExercise[] = EXERCISE_CATALOG
): BodyMuscleId[] {
  const covered = new Set<BodyMuscleId>();
  const allIds = Object.keys(BODY_MUSCLE_META) as BodyMuscleId[];

  for (const ex of exercises) {
    const normName = ex.name.trim().toLowerCase();
    const normGroup = (ex.muscleGroup ?? '').trim().toLowerCase();
    const catEntry = catalog.find((c) => c.name.trim().toLowerCase() === normName);

    if (catEntry) {
      for (const id of allIds) {
        if (doesCatalogExerciseMatchBodyMuscle(catEntry, id)) {
          covered.add(id);
        }
      }
      continue;
    }

    for (const id of allIds) {
      const meta = BODY_MUSCLE_META[id];
      if (
        meta.matchTokens.some((tok) => normGroup.includes(tok) || normName.includes(tok)) ||
        meta.category.toLowerCase() === normGroup
      ) {
        covered.add(id);
      }
    }
  }
  return Array.from(covered);
}

export function focusToBodyMuscles(focus: string): BodyMuscleId[] {
  const f = focus.toLowerCase();
  if (f.includes('push')) return ['chest', 'shoulders', 'triceps'];
  if (f.includes('pull')) return ['lats', 'mid-back', 'traps', 'biceps'];
  if (f.includes('leg') || f.includes('lower')) return ['quads', 'hamstrings', 'glutes', 'calves'];
  if (f.includes('upper')) return ['chest', 'lats', 'shoulders'];
  if (f.includes('full')) return ['chest', 'lats', 'quads'];
  if (f.includes('chest')) return ['chest'];
  if (f.includes('back')) return ['lats', 'mid-back', 'traps'];
  if (f.includes('shoulder')) return ['shoulders'];
  if (f.includes('arm') || f.includes('bicep') || f.includes('tricep')) return ['biceps', 'triceps'];
  if (f.includes('glute')) return ['glutes'];
  if (f.includes('core') || f.includes('ab')) return ['abs', 'obliques'];
  return [];
}

export function suggestExercisesForBodyMuscles(
  selectedMuscles: BodyMuscleId[],
  alreadySelectedNames: string[],
  equipmentFilter: EquipmentFilter = 'All',
  catalog: CatalogExercise[] = EXERCISE_CATALOG
): CatalogExercise[] {
  if (selectedMuscles.length === 0) return [];
  const used = new Set(alreadySelectedNames.map((n) => n.trim().toLowerCase()));
  const picks: CatalogExercise[] = [];
  const perMuscleLimit = selectedMuscles.length === 1 ? 3 : selectedMuscles.length === 2 ? 2 : 1;

  for (const muscle of selectedMuscles) {
    const candidates = filterCatalogByBodyMuscles(catalog, [muscle], equipmentFilter, '');
    let addedForMuscle = 0;
    for (const item of candidates) {
      const key = item.name.trim().toLowerCase();
      if (used.has(key)) continue;
      used.add(key);
      picks.push(item);
      addedForMuscle += 1;
      if (addedForMuscle >= perMuscleLimit) break;
    }
  }
  return picks;
}

type BodyViewMode = 'both' | 'front' | 'back';

const QUICK_ZONE_SHORTCUTS: Array<{ label: string; muscles: BodyMuscleId[] }> = [
  { label: 'Chest', muscles: ['chest'] },
  { label: 'Back', muscles: ['lats', 'mid-back', 'traps'] },
  { label: 'Shoulders', muscles: ['shoulders'] },
  { label: 'Arms', muscles: ['biceps', 'triceps', 'forearms'] },
  { label: 'Legs', muscles: ['quads', 'hamstrings', 'glutes', 'calves'] },
  { label: 'Core', muscles: ['abs', 'obliques'] },
];

interface WorkoutBodyMapProps {
  selectedMuscles: BodyMuscleId[];
  onToggleMuscle: (muscle: BodyMuscleId) => void;
  onReset: () => void;
  coveredMuscles?: BodyMuscleId[];
  onAutoAddSelected?: () => void;
  autoAddCount?: number;
  compact?: boolean;
  title?: string;
  subtitle?: string;
}

export function WorkoutBodyMap({
  selectedMuscles,
  onToggleMuscle,
  onReset,
  coveredMuscles = [],
  onAutoAddSelected,
  autoAddCount = 0,
  compact = false,
  title = '3D Body Map',
  subtitle = 'Tap any muscle to target & build exercises',
}: WorkoutBodyMapProps) {
  const uid = useId().replace(/:/g, '');
  const [viewMode, setViewMode] = useState<BodyViewMode>('both');

  const selectedSet = new Set(selectedMuscles);
  const coveredSet = new Set(coveredMuscles);

  const gradBaseId = `bm-base-${uid}`;
  const gradSelId = `bm-sel-${uid}`;
  const gradCovId = `bm-cov-${uid}`;
  const gradSilId = `bm-sil-${uid}`;
  const gradShadowId = `bm-floor-${uid}`;
  const glowFilterId = `bm-glow-${uid}`;

  const getVisualProps = (id: BodyMuscleId) => {
    const isSel = selectedSet.has(id);
    const isCov = coveredSet.has(id);
    if (isSel) {
      return {
        fill: `url(#${gradSelId})`,
        stroke: '#141619',
        strokeWidth: 1.25,
        filter: `url(#${glowFilterId})`,
      };
    }
    if (isCov) {
      return {
        fill: `url(#${gradCovId})`,
        stroke: '#15803D',
        strokeWidth: 1,
        filter: undefined,
      };
    }
    return {
      fill: `url(#${gradBaseId})`,
      stroke: '#8D97AA',
      strokeWidth: 0.75,
      filter: undefined,
    };
  };

  const renderMuscle = (
    id: BodyMuscleId,
    paths: string[],
    highlights?: string[]
  ) => {
    const meta = BODY_MUSCLE_META[id];
    const isSel = selectedSet.has(id);
    const isCov = coveredSet.has(id);
    const visual = getVisualProps(id);

    return (
      <g
        key={`${id}-${paths[0].slice(0, 12)}`}
        role="button"
        tabIndex={0}
        aria-label={`${meta.label}${isSel ? ' selected' : isCov ? ' in plan' : ''}`}
        aria-pressed={isSel}
        onClick={() => onToggleMuscle(id)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggleMuscle(id);
          }
        }}
        className="cursor-pointer outline-none focus-visible:opacity-80 transition-opacity group"
      >
        {paths.map((d, idx) => (
          <path
            key={idx}
            d={d}
            fill={visual.fill}
            stroke={visual.stroke}
            strokeWidth={visual.strokeWidth}
            strokeLinejoin="round"
            filter={visual.filter}
            className="transition-all duration-150 group-hover:brightness-95"
          />
        ))}
        {/* Subtle 3D specular contour rib lines */}
        {highlights?.map((d, idx) => (
          <path
            key={`hl-${idx}`}
            d={d}
            fill="none"
            stroke={isSel ? 'rgba(255,255,255,0.52)' : 'rgba(255,255,255,0.34)'}
            strokeWidth={0.75}
            strokeLinecap="round"
            pointerEvents="none"
          />
        ))}
        {/* Expanded transparent hit area so thumb taps on mobile always register smoothly */}
        {paths.map((d, idx) => (
          <path
            key={`hit-${idx}`}
            d={d}
            fill="transparent"
            stroke="transparent"
            strokeWidth={10}
            pointerEvents="all"
          />
        ))}
      </g>
    );
  };

  const handleShortcutZone = (zoneMuscles: BodyMuscleId[]) => {
    const allActive = zoneMuscles.every((m) => selectedSet.has(m));
    if (allActive) {
      zoneMuscles.forEach((m) => {
        if (selectedSet.has(m)) onToggleMuscle(m);
      });
    } else {
      zoneMuscles.forEach((m) => {
        if (!selectedSet.has(m)) onToggleMuscle(m);
      });
    }
  };

  const selectedLabels = selectedMuscles.map((id) => BODY_MUSCLE_META[id]);
  const svgViewBox =
    viewMode === 'front'
      ? '20 4 144 258'
      : viewMode === 'back'
      ? '196 4 144 258'
      : '0 4 360 258';

  return (
    <section
      aria-label="3D Muscle Target Body Map"
      className="rounded-3xl bg-surface border border-outline-variant/90 shadow-[0_2px_10px_rgba(20,22,25,0.04)] p-3.5 sm:p-4 flex flex-col gap-3"
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-headline text-[16px] sm:text-[17px] leading-tight font-bold text-on-surface">
            {title}
          </h2>
          <p className="font-body text-xs text-on-surface-variant mt-0.5 truncate">
            {subtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={onReset}
          disabled={selectedMuscles.length === 0}
          className="min-h-[44px] px-3 rounded-xl border border-outline-variant bg-surface-container-low font-label text-xs font-semibold text-on-surface inline-flex items-center gap-1.5 hover:bg-surface-container active:scale-95 transition-all disabled:opacity-45 shrink-0 whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Reset</span>
        </button>
      </div>

      {/* View Zoom Control + Quick Zone Filter Row (Thumb-Friendly for Mobile) */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div
          className="inline-flex p-0.5 rounded-full bg-surface-container-low border border-outline-variant/80"
          role="group"
          aria-label="Body angle view"
        >
          {(
            [
              { id: 'both', label: 'Front & Back' },
              { id: 'front', label: 'Front' },
              { id: 'back', label: 'Back' },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setViewMode(mode.id)}
              aria-pressed={viewMode === mode.id}
              className={`min-h-[44px] px-2.5 sm:px-3 rounded-full font-label text-[11px] font-semibold transition-all whitespace-nowrap shrink-0 ${
                viewMode === mode.id
                  ? 'bg-primary text-on-primary shadow-xs'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
          {QUICK_ZONE_SHORTCUTS.map((zone) => {
            const active = zone.muscles.every((m) => selectedSet.has(m));
            return (
              <button
                key={zone.label}
                type="button"
                onClick={() => handleShortcutZone(zone.muscles)}
                aria-pressed={active}
                className={`min-h-[44px] px-2.5 rounded-full font-label text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-primary border border-primary text-on-primary'
                    : 'bg-surface-container-low border border-outline-variant/70 text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {zone.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Anatomical Stage */}
      <div className="rounded-2xl bg-surface-container-low border border-outline-variant/80 px-2.5 pt-2.5 pb-3 flex flex-col gap-2.5">
        <div className="w-full flex items-center justify-center">
          <svg
            viewBox={svgViewBox}
            className={`w-full select-none touch-manipulation transition-all ${
              compact ? 'max-h-[200px] sm:max-h-[215px]' : 'max-h-[245px] sm:max-h-[272px]'
            }`}
            role="img"
            aria-label="Interactive front and back 3D anatomical muscle map"
          >
            <defs>
              {/* Head / Neck / Pelvis anatomical silhouette */}
              <linearGradient id={gradSilId} x1="0.2" y1="0" x2="0.8" y2="1">
                <stop offset="0%" stopColor="#E6E9F0" />
                <stop offset="55%" stopColor="#D3D8E3" />
                <stop offset="100%" stopColor="#B8C0CF" />
              </linearGradient>

              {/* Subtle 3D Studio Floor Shadow */}
              <radialGradient id={gradShadowId} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#9AA3B5" stopOpacity="0.26" />
                <stop offset="100%" stopColor="#9AA3B5" stopOpacity="0" />
              </radialGradient>

              {/* 3D Sculpted Unselected Muscle (Multi-stop light relief) */}
              <linearGradient id={gradBaseId} x1="0.12" y1="0" x2="0.88" y2="1">
                <stop offset="0%" stopColor="#ECEFF5" />
                <stop offset="45%" stopColor="#CED5E2" />
                <stop offset="100%" stopColor="#A9B3C5" />
              </linearGradient>

              {/* 3D Sculpted Selected Muscle (Calothrix Charcoal Theme) */}
              <linearGradient id={gradSelId} x1="0.1" y1="0" x2="0.9" y2="1">
                <stop offset="0%" stopColor="#4B505C" />
                <stop offset="45%" stopColor="#2D3038" />
                <stop offset="100%" stopColor="#141619" />
              </linearGradient>

              {/* Already Programmed in Day (Calothrix Emerald Tint) */}
              <linearGradient id={gradCovId} x1="0.1" y1="0" x2="0.9" y2="1">
                <stop offset="0%" stopColor="#DCFCE7" />
                <stop offset="100%" stopColor="#86EFAC" />
              </linearGradient>

              {/* Crisp Elevation Shadow on Selected Muscles */}
              <filter id={glowFilterId} x="-18%" y="-18%" width="136%" height="136%">
                <feDropShadow
                  dx="0"
                  dy="1.8"
                  stdDeviation="2.6"
                  floodColor="#141619"
                  floodOpacity="0.32"
                />
              </filter>
            </defs>

            {/* ================= FRONT FIGURE (cx = 92) ================= */}
            {viewMode !== 'back' && (
              <g>
                <ellipse cx="92" cy="233" rx="34" ry="5.5" fill={`url(#${gradShadowId})`} />

                {/* Head & Neck */}
                <ellipse
                  cx="92"
                  cy="24.5"
                  rx="10.2"
                  ry="12.8"
                  fill={`url(#${gradSilId})`}
                  stroke="#9BA4B5"
                  strokeWidth="0.85"
                />
                <path
                  d="M 85.5 36 L 83 47 L 101 47 L 98.5 36 Z"
                  fill={`url(#${gradSilId})`}
                  stroke="#9BA4B5"
                  strokeWidth="0.7"
                />
                {/* Clavicle relief + hands & feet grounding cues */}
                <path
                  d="M 73 51.5 Q 92 55 111 51.5"
                  fill="none"
                  stroke="#A5AEC0"
                  strokeWidth="0.85"
                  strokeLinecap="round"
                />
                <ellipse cx="40.5" cy="143" rx="3.2" ry="4.5" fill={`url(#${gradSilId})`} stroke="#9BA4B5" strokeWidth="0.6" />
                <ellipse cx="143.5" cy="143" rx="3.2" ry="4.5" fill={`url(#${gradSilId})`} stroke="#9BA4B5" strokeWidth="0.6" />
                <path d="M 74 224.5 L 83 224.5 L 82 231.5 L 72 231.5 Z" fill={`url(#${gradSilId})`} stroke="#9BA4B5" strokeWidth="0.6" />
                <path d="M 101 224.5 L 110 224.5 L 112 231.5 L 102 231.5 Z" fill={`url(#${gradSilId})`} stroke="#9BA4B5" strokeWidth="0.6" />

                {/* Traps (Front Collar) */}
                {renderMuscle('traps', [
                  'M 83 43.5 L 67.5 51.5 L 76 55.5 L 87 47.5 Z',
                  'M 101 43.5 L 116.5 51.5 L 108 55.5 L 97 47.5 Z',
                ])}

                {/* Shoulders (Front & Side Delts) */}
                {renderMuscle(
                  'shoulders',
                  [
                    'M 67 52 C 55.5 55.5 50.5 66 52.8 77.5 C 58 75 64 70 67.5 61.5 Z',
                    'M 117 52 C 128.5 55.5 133.5 66 131.2 77.5 C 126 75 120 70 116.5 61.5 Z',
                  ],
                  ['M 62 57 C 56 61 54.5 67 55.5 72', 'M 122 57 C 128 61 129.5 67 128.5 72']
                )}

                {/* Chest (Pectorals) */}
                {renderMuscle(
                  'chest',
                  [
                    'M 90.5 52.5 L 71 54.5 C 67 61 67 72.5 72 78.5 C 78 80.5 86 80 90.5 77.5 Z',
                    'M 93.5 52.5 L 113 54.5 C 117 61 117 72.5 112 78.5 C 106 80.5 98 80 93.5 77.5 Z',
                  ],
                  ['M 73 60 C 78 62.5 84 62.5 88 61', 'M 111 60 C 106 62.5 100 62.5 96 61']
                )}

                {/* Biceps */}
                {renderMuscle(
                  'biceps',
                  [
                    'M 53 79 C 48.5 88 47.5 98 49.5 106.5 L 57.5 107.5 C 60.5 99 62.5 88 62.5 79 Z',
                    'M 131 79 C 135.5 88 136.5 98 134.5 106.5 L 126.5 107.5 C 123.5 99 121.5 88 121.5 79 Z',
                  ],
                  ['M 54.5 83 C 52.5 90 52.5 97 53.5 102', 'M 129.5 83 C 131.5 90 131.5 97 130.5 102']
                )}

                {/* Forearms */}
                {renderMuscle('forearms', [
                  'M 49 109.5 L 39.5 137 L 45.5 139 L 56.5 110.5 Z',
                  'M 135 109.5 L 144.5 137 L 138.5 139 L 127.5 110.5 Z',
                ])}

                {/* Obliques */}
                {renderMuscle('obliques', [
                  'M 71 80.5 L 79.5 82 L 78.5 119 L 72.5 115 C 69.5 103 69.5 92 71 80.5 Z',
                  'M 113 80.5 L 104.5 82 L 105.5 119 L 111.5 115 C 114.5 103 114.5 92 113 80.5 Z',
                ])}

                {/* Abs (6-pack + lower abs) */}
                {renderMuscle('abs', [
                  'M 82 81 L 91 81 L 91 92.5 L 82 92.5 Z',
                  'M 93 81 L 102 81 L 102 92.5 L 93 92.5 Z',
                  'M 82 94.5 L 91 94.5 L 91 106 L 82 106 Z',
                  'M 93 94.5 L 102 94.5 L 102 106 L 93 106 Z',
                  'M 83 108 L 91 108 L 91 122.5 L 85.5 124.5 Z',
                  'M 101 108 L 93 108 L 93 122.5 L 98.5 124.5 Z',
                ])}

                {/* Quads */}
                {renderMuscle(
                  'quads',
                  [
                    'M 71.5 127 L 88.5 131.5 L 87.5 178.5 L 73.5 177.5 C 68.5 161 68.5 143 71.5 127 Z',
                    'M 112.5 127 L 95.5 131.5 L 96.5 178.5 L 110.5 177.5 C 115.5 161 115.5 143 112.5 127 Z',
                  ],
                  ['M 78 136 C 75.5 150 75.5 162 77 171', 'M 106 136 C 108.5 150 108.5 162 107 171']
                )}

                {/* Front Lower Leg / Calves */}
                {renderMuscle('calves', [
                  'M 73 184 L 86 185 L 83 224 L 74 224 C 70.5 210 70.5 196 73 184 Z',
                  'M 111 184 L 98 185 L 101 224 L 110 224 C 113.5 210 113.5 196 111 184 Z',
                ])}

                <text
                  x="92"
                  y="249"
                  textAnchor="middle"
                  className="fill-on-surface-variant font-label text-[10.5px] font-bold tracking-[0.16em]"
                >
                  FRONT
                </text>
              </g>
            )}

            {/* ================= BACK FIGURE (cx = 268) ================= */}
            {viewMode !== 'front' && (
              <g>
                <ellipse cx="268" cy="233" rx="34" ry="5.5" fill={`url(#${gradShadowId})`} />

                {/* Head & Neck */}
                <ellipse
                  cx="268"
                  cy="24.5"
                  rx="10.2"
                  ry="12.8"
                  fill={`url(#${gradSilId})`}
                  stroke="#9BA4B5"
                  strokeWidth="0.85"
                />
                <path
                  d="M 261.5 36 L 259 47 L 277 47 L 274.5 36 Z"
                  fill={`url(#${gradSilId})`}
                  stroke="#9BA4B5"
                  strokeWidth="0.7"
                />
                <ellipse cx="219.5" cy="144" rx="3.2" ry="4.5" fill={`url(#${gradSilId})`} stroke="#9BA4B5" strokeWidth="0.6" />
                <ellipse cx="316.5" cy="144" rx="3.2" ry="4.5" fill={`url(#${gradSilId})`} stroke="#9BA4B5" strokeWidth="0.6" />
                <path d="M 252.5 224.5 L 261 224.5 L 260 231.5 L 250.5 231.5 Z" fill={`url(#${gradSilId})`} stroke="#9BA4B5" strokeWidth="0.6" />
                <path d="M 275 224.5 L 283.5 224.5 L 285.5 231.5 L 276 231.5 Z" fill={`url(#${gradSilId})`} stroke="#9BA4B5" strokeWidth="0.6" />

                {/* Traps (Upper Diamond) */}
                {renderMuscle(
                  'traps',
                  ['M 268 43.5 L 249 54.5 L 268 78.5 L 287 54.5 Z'],
                  ['M 268 49 L 268 72']
                )}

                {/* Rear Delts / Shoulders */}
                {renderMuscle(
                  'shoulders',
                  [
                    'M 247 55.5 C 236 59 231 68 233 78 C 238 76 244 71 247 63 Z',
                    'M 289 55.5 C 300 59 305 68 303 78 C 298 76 292 71 289 63 Z',
                  ],
                  ['M 242 60 C 237 64 235.5 69 236.5 73', 'M 294 60 C 299 64 300.5 69 299.5 73']
                )}

                {/* Mid Back */}
                {renderMuscle('mid-back', [
                  'M 259 71.5 L 268 80.5 L 277 71.5 L 275.5 99 L 268 102.5 L 260.5 99 Z',
                ])}

                {/* Lats (Wings) */}
                {renderMuscle(
                  'lats',
                  [
                    'M 246 67 L 258.5 79.5 L 257.5 106 L 247 99.5 C 243 88.5 243 77 246 67 Z',
                    'M 290 67 L 277.5 79.5 L 278.5 106 L 289 99.5 C 293 88.5 293 77 290 67 Z',
                  ],
                  ['M 249 77 L 254 96', 'M 287 77 L 282 96']
                )}

                {/* Lower Back (Erectors) */}
                {renderMuscle('lower-back', [
                  'M 254.5 103.5 L 268 105.5 L 281.5 103.5 L 279 121.5 L 268 123.5 L 257 121.5 Z',
                ])}

                {/* Triceps */}
                {renderMuscle('triceps', [
                  'M 232.5 80 C 228 89 227 99 229 107 L 237 108 C 240 100 242 89 242 80 Z',
                  'M 303.5 80 C 308 89 309 99 307 107 L 299 108 C 296 100 294 89 294 80 Z',
                ])}

                {/* Forearms */}
                {renderMuscle('forearms', [
                  'M 228 110.5 L 218.5 138 L 224.5 140 L 235.5 111.5 Z',
                  'M 308 110.5 L 317.5 138 L 311.5 140 L 300.5 111.5 Z',
                ])}

                {/* Glutes */}
                {renderMuscle(
                  'glutes',
                  [
                    'M 251.5 125.5 C 246 131.5 246 145 253.5 150.5 L 267 149 L 267 127 Z',
                    'M 284.5 125.5 C 290 131.5 290 145 282.5 150.5 L 269 149 L 269 127 Z',
                  ],
                  ['M 253 133 C 251 139 252 143 255 146', 'M 283 133 C 285 139 284 143 281 146']
                )}

                {/* Hamstrings */}
                {renderMuscle('hamstrings', [
                  'M 250 154 L 266.5 153 L 265.5 182.5 L 252.5 181.5 C 247.5 170.5 247.5 161 250 154 Z',
                  'M 286 154 L 269.5 153 L 270.5 182.5 L 283.5 181.5 C 288.5 170.5 288.5 161 286 154 Z',
                ])}

                {/* Calves */}
                {renderMuscle('calves', [
                  'M 251 187.5 L 264 187.5 L 261 224 L 252.5 224 C 248.5 210 248.5 198 251 187.5 Z',
                  'M 285 187.5 L 272 187.5 L 275 224 L 283.5 224 C 287.5 210 287.5 198 285 187.5 Z',
                ])}

                <text
                  x="268"
                  y="249"
                  textAnchor="middle"
                  className="fill-on-surface-variant font-label text-[10.5px] font-bold tracking-[0.16em]"
                >
                  BACK
                </text>
              </g>
            )}
          </svg>
        </div>

        {/* Bottom Legend Bar inside Stage Card */}
        <div className="pt-2 border-t border-outline-variant/80 flex items-center justify-between gap-2 px-1 flex-wrap">
          <div className="flex items-center gap-3.5">
            <span className="inline-flex items-center gap-1.5 font-label text-[11px] font-medium text-on-surface">
              <span
                className="w-2.5 h-2.5 rounded-full bg-primary border border-on-surface shrink-0"
                aria-hidden="true"
              />
              <span>Selected</span>
            </span>
            <span className="inline-flex items-center gap-1.5 font-label text-[11px] font-medium text-on-surface-variant">
              <span
                className="w-2.5 h-2.5 rounded-full bg-[#CBD2DE] border border-[#8D97AA] shrink-0"
                aria-hidden="true"
              />
              <span>Available</span>
            </span>
            {coveredMuscles.length > 0 && (
              <span className="inline-flex items-center gap-1.5 font-label text-[11px] font-medium text-brand-green">
                <span
                  className="w-2.5 h-2.5 rounded-full bg-[#86EFAC] border border-brand-green shrink-0"
                  aria-hidden="true"
                />
                <span>In day</span>
              </span>
            )}
          </div>

          <span className="font-mono text-xs font-semibold text-on-surface tabular-nums">
            {selectedMuscles.length === 0
              ? 'All muscles'
              : `${selectedMuscles.length} ${selectedMuscles.length === 1 ? 'muscle' : 'muscles'}`}
          </span>
        </div>
      </div>

      {/* Selected Muscle Tokens + 1-Tap Auto-Build Action */}
      {selectedLabels.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            {selectedLabels.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onToggleMuscle(m.id)}
                className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full bg-primary border border-primary text-on-primary px-3 py-1 font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all whitespace-nowrap shrink-0"
              >
                <span>{m.label}</span>
                <X className="w-3.5 h-3.5 text-on-primary/80 shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>

          {onAutoAddSelected && autoAddCount > 0 && (
            <button
              type="button"
              onClick={onAutoAddSelected}
              className="w-full min-h-11 px-3.5 py-2 rounded-2xl bg-primary text-on-primary font-label text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-secondary active:scale-[0.99] transition-all shadow-xs"
            >
              <Sparkles className="w-3.5 h-3.5 text-on-primary shrink-0" aria-hidden="true" />
              <span className="truncate">
                Auto-Add {autoAddCount} Balanced {autoAddCount === 1 ? 'Lift' : 'Lifts'} for{' '}
                {selectedLabels.map((m) => m.label).slice(0, 2).join(' + ')}
                {selectedLabels.length > 2 ? ` +${selectedLabels.length - 2}` : ''}
              </span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
