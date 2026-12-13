import { useMemo, useState } from 'react';
import { ArrowRight, Check, ChevronLeft, Plus, Search, X } from 'lucide-react';
import type { WorkoutPlanDay, WorkoutPlanExercise } from '../../types/calothrix';
import {
  EQUIPMENT_FILTERS,
  EXERCISE_CATALOG,
  MUSCLE_CATEGORIES,
  type CatalogExercise,
  type EquipmentFilter,
  type MuscleCategory,
} from './exerciseCatalog';

interface BrowseExercisesViewProps {
  day: WorkoutPlanDay;
  planDays?: WorkoutPlanDay[];
  stepByStep?: boolean;
  onSelectPlanDay?: (dayIndex: number, currentExercises: WorkoutPlanExercise[]) => void;
  onOpenBuildDay?: (currentExercises: WorkoutPlanExercise[]) => void;
  onClose: () => void;
  onCommitExercises: (exercises: WorkoutPlanExercise[]) => void;
  commitLabel?: string;
}

function getDefaultCategoryForFocus(focus: string): MuscleCategory {
  const lower = focus.toLowerCase();
  if (lower.includes('pull') || lower.includes('back')) return 'Back';
  if (lower.includes('leg') || lower.includes('lower')) return 'Legs';
  if (lower.includes('shoulder')) return 'Shoulders';
  if (lower.includes('bicep') || lower.includes('arm')) return 'Biceps';
  if (lower.includes('tricep')) return 'Triceps';
  if (lower.includes('glute')) return 'Glutes';
  if (lower.includes('core') || lower.includes('cardio')) return 'Core';
  return 'Chest';
}

export function BrowseExercisesView({
  day,
  planDays,
  stepByStep = false,
  onSelectPlanDay,
  onOpenBuildDay,
  onClose,
  onCommitExercises,
  commitLabel,
}: BrowseExercisesViewProps) {
  const [activeCat, setActiveCat] = useState<MuscleCategory>(() =>
    getDefaultCategoryForFocus(day.focus)
  );
  const [activeEq, setActiveEq] = useState<EquipmentFilter>('All');
  const [query, setQuery] = useState('');

  // Pre-seed selected items with exercises already on this day (matching by name)
  const [selectedList, setSelectedList] = useState<
    Array<{ id: string; name: string; shortName: string; muscleGroup: string; setsReps: string }>
  >(() =>
    day.exercises.map((ex) => {
      const catMatch = EXERCISE_CATALOG.find(
        (c) => c.name.trim().toLowerCase() === ex.name.trim().toLowerCase()
      );
      return {
        id: ex.id,
        name: ex.name,
        shortName: catMatch?.shortName ?? ex.name.split(' ').slice(0, 2).join(' '),
        muscleGroup: ex.muscleGroup,
        setsReps: ex.setsReps,
      };
    })
  );

  const trimmedQuery = query.trim().toLowerCase();

  const filteredCatalog = useMemo(() => {
    return EXERCISE_CATALOG.filter((ex) => {
      const matchCat = trimmedQuery ? true : ex.category === activeCat;
      const matchEq = activeEq === 'All' || ex.equipment === activeEq;
      const matchQ =
        !trimmedQuery ||
        ex.name.toLowerCase().includes(trimmedQuery) ||
        ex.category.toLowerCase().includes(trimmedQuery) ||
        ex.equipment.toLowerCase().includes(trimmedQuery);
      return matchCat && matchEq && matchQ;
    });
  }, [activeCat, activeEq, trimmedQuery]);

  const isSelected = (name: string) =>
    selectedList.some((s) => s.name.trim().toLowerCase() === name.trim().toLowerCase());

  const handleToggleCatalogItem = (ex: CatalogExercise) => {
    const norm = ex.name.trim().toLowerCase();
    if (selectedList.some((s) => s.name.trim().toLowerCase() === norm)) {
      setSelectedList((prev) =>
        prev.filter((s) => s.name.trim().toLowerCase() !== norm)
      );
      return;
    }
    setSelectedList((prev) => [
      ...prev,
      {
        id: `browse-${ex.id}-${Date.now()}`,
        name: ex.name,
        shortName: ex.shortName,
        muscleGroup: ex.subMuscle,
        setsReps: ex.defaultSetsReps,
      },
    ]);
  };

  const handleRemoveChip = (name: string) => {
    const norm = name.trim().toLowerCase();
    setSelectedList((prev) =>
      prev.filter((s) => s.name.trim().toLowerCase() !== norm)
    );
  };

  const buildCurrentExercises = (): WorkoutPlanExercise[] =>
    selectedList.map((s) => ({
      id: s.id,
      name: s.name,
      muscleGroup: s.muscleGroup,
      setsReps: s.setsReps,
    }));

  const handleConfirm = () => {
    onCommitExercises(buildCurrentExercises());
  };

  const activeCategoryMeta = MUSCLE_CATEGORIES.find((c) => c.name === activeCat);
  const currentPlanIdx = planDays
    ? planDays.findIndex((pd) => pd.dayIndex === day.dayIndex)
    : -1;
  const nextPlanDay =
    stepByStep && planDays && currentPlanIdx >= 0 && currentPlanIdx < planDays.length - 1
      ? planDays[currentPlanIdx + 1]
      : null;

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col">
      <div className="min-h-screen w-full max-w-md lg:max-w-3xl mx-auto bg-surface flex flex-col relative">
        {/* Header */}
        <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md px-5 lg:px-8 pt-4 pb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (stepByStep && planDays && currentPlanIdx > 0 && onSelectPlanDay) {
                  onSelectPlanDay(planDays[currentPlanIdx - 1].dayIndex, buildCurrentExercises());
                } else {
                  onClose();
                }
              }}
              aria-label="Back"
              className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="font-headline text-xl leading-[26px] font-semibold text-on-surface truncate">
                {stepByStep ? day.dayName : `Add to ${day.dayName}`}
              </h1>
              {planDays && planDays.length > 0 && (
                <p className="font-label text-xs text-on-surface-variant truncate">
                  {stepByStep && currentPlanIdx >= 0
                    ? `Day ${currentPlanIdx + 1} of ${planDays.length} · ${day.focus}`
                    : `${day.focus} · Design exercises`}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenBuildDay && (
              <button
                type="button"
                onClick={() => onOpenBuildDay(buildCurrentExercises())}
                className="px-3 h-9 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-xs font-semibold hover:bg-surface-container-low active:scale-95 transition-all"
              >
                Suggested
              </button>
            )}
            {stepByStep && (
              <button
                type="button"
                onClick={handleConfirm}
                className="px-3.5 h-9 rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all"
              >
                Edit plan
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-5 lg:px-8 pt-1 pb-6 flex flex-col gap-3">
          <div className="flex flex-col gap-3">
            {/* Multi-Day Plan Switcher (when designing each day of the plan) */}
            {planDays && planDays.length > 0 && onSelectPlanDay && (
              <div
                className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
                role="tablist"
                aria-label="Plan days"
              >
                {planDays.map((pd) => {
                  const isActive = pd.dayIndex === day.dayIndex;
                  const count = isActive ? selectedList.length : pd.exercises.length;
                  return (
                    <button
                      key={pd.dayIndex}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => {
                        if (!isActive) {
                          onSelectPlanDay(pd.dayIndex, buildCurrentExercises());
                        }
                      }}
                      className={`px-3 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                        isActive
                          ? 'bg-primary text-on-primary'
                          : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                      }`}
                    >
                      <span>
                        {pd.dayShort} · {pd.focus}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] tabular-nums ${
                          isActive
                            ? 'bg-secondary text-on-primary'
                            : 'bg-surface-container-low text-on-surface-variant'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
            {/* Search Bar */}
            <div className="h-11 rounded-2xl bg-surface-container-low px-3.5 flex items-center gap-2.5">
              <Search className="w-[18px] h-[18px] text-on-surface-variant shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search 200+ exercises"
                className="flex-1 min-w-0 border-0 bg-transparent p-0 font-body text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-0"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="text-on-surface-variant hover:text-on-surface"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* 4x2 Muscle Category Grid */}
            <div className="grid grid-cols-4 gap-2" role="group" aria-label="Muscle categories">
              {MUSCLE_CATEGORIES.map((cat) => {
                const active = activeCat === cat.name && !trimmedQuery;
                return (
                  <button
                    key={cat.name}
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setActiveCat(cat.name);
                    }}
                    aria-pressed={active}
                    className={`h-14 rounded-xl flex flex-col items-center justify-center transition-colors ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    <span className="font-label text-xs font-semibold leading-4">
                      {cat.name}
                    </span>
                    <span
                      className={`font-label text-[11px] font-medium leading-[14px] tabular-nums ${
                        active ? 'opacity-75' : 'text-on-surface-variant'
                      }`}
                    >
                      {cat.displayCount}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Equipment Filter Pills */}
            <div
              className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
              role="group"
              aria-label="Equipment filters"
            >
              {EQUIPMENT_FILTERS.map((eq) => {
                const active = activeEq === eq;
                return (
                  <button
                    key={eq}
                    type="button"
                    onClick={() => setActiveEq(eq)}
                    aria-pressed={active}
                    className={`px-3.5 py-1.5 rounded-full font-label text-xs font-semibold shrink-0 transition-colors ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    {eq}
                  </button>
                );
              })}
            </div>

            {/* Exercise List */}
            <div className="flex flex-col gap-2">
              <span className="font-label text-xs font-semibold text-on-surface-variant">
                {trimmedQuery
                  ? `${filteredCatalog.length} results`
                  : `${activeCat} · ${activeCategoryMeta?.displayCount ?? filteredCatalog.length} exercises`}
              </span>
              <div className="flex flex-col gap-2">
                {filteredCatalog.length === 0 ? (
                  <div className="rounded-[20px] border border-outline-variant bg-surface-container-low p-4 text-center">
                    <p className="font-body text-sm text-on-surface-variant">
                      No matching exercises for this filter.
                    </p>
                  </div>
                ) : (
                  filteredCatalog.map((ex) => {
                    const selected = isSelected(ex.name);
                    return (
                      <div
                        key={ex.id}
                        className="h-[52px] rounded-[20px] border border-outline-variant bg-surface px-3.5 flex items-center gap-3"
                      >
                        <div className="flex-1 min-w-0">
                          <p className="font-title text-[15px] font-semibold text-on-surface truncate">
                            {ex.name}
                          </p>
                          <p className="font-label text-xs text-on-surface-variant font-normal truncate">
                            {ex.equipment}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleToggleCatalogItem(ex)}
                          aria-label={
                            selected ? `Deselect ${ex.name}` : `Select ${ex.name}`
                          }
                          className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 active:scale-95 transition-all ${
                            selected
                              ? 'bg-primary text-on-primary'
                              : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                          }`}
                        >
                          {selected ? (
                            <Check className="w-4 h-4" aria-hidden="true" />
                          ) : (
                            <Plus className="w-4 h-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </main>

        {/* Docked Page Footer */}
        <footer className="sticky bottom-0 z-20 bg-surface/95 backdrop-blur-md border-t border-outline-variant px-5 lg:px-8 py-3.5 flex flex-col gap-2.5">
          {selectedList.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {selectedList.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => handleRemoveChip(item.name)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-low border border-outline-variant text-on-surface px-3 py-1 font-label text-xs font-semibold shrink-0 hover:bg-surface-container active:scale-95 transition-all"
                >
                  <span>{item.shortName}</span>
                  <X className="w-3.5 h-3.5 text-on-surface-variant" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2.5">
            {nextPlanDay && onSelectPlanDay ? (
              <>
                <button
                  type="button"
                  onClick={handleConfirm}
                  className="h-12 px-4 rounded-full border border-outline-variant bg-surface text-on-surface font-label text-xs font-semibold flex items-center justify-center hover:bg-surface-container-low active:scale-[0.98] transition-all shrink-0"
                >
                  Skip to edit
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onSelectPlanDay(nextPlanDay.dayIndex, buildCurrentExercises())
                  }
                  className="flex-1 h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all"
                >
                  <span>
                    Next: {nextPlanDay.dayName} ({selectedList.length})
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleConfirm}
                className="w-full h-12 rounded-full bg-primary text-on-primary font-label text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all"
              >
                <span>
                  {commitLabel ??
                    (stepByStep
                      ? 'Review & edit plan'
                      : `Add ${selectedList.length} ${
                          selectedList.length === 1 ? 'exercise' : 'exercises'
                        }`)}
                </span>
                {stepByStep && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
