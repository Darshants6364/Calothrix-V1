import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Moon,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type { WorkoutPlanDay, WorkoutPlanExercise } from '../../types/calothrix';
import { ExerciseGuideView } from './ExerciseGuideView';
import {
  BODY_MUSCLE_META,
  WorkoutBodyMap,
  filterCatalogByBodyMuscles,
  focusToBodyMuscles,
  getCoveredBodyMuscles,
  suggestExercisesForBodyMuscles,
  type BodyMuscleId,
} from '../coach/WorkoutBodyMap';
import {
  EQUIPMENT_FILTERS,
  MUSCLE_CATEGORIES,
  getPrimaryMuscleCategory,
  type CatalogExercise,
  type EquipmentFilter,
  type MuscleCategory,
} from './exerciseCatalog';
import { useAndroidBackHandler } from '../../context/CalothrixContext';
import { useCatalogExercises } from '../../services/appCatalogService';

interface BrowseExercisesViewProps {
  day: WorkoutPlanDay;
  planDays?: WorkoutPlanDay[];
  stepByStep?: boolean;
  initialMuscles?: BodyMuscleId[];
  onSelectPlanDay?: (dayIndex: number, currentExercises: WorkoutPlanExercise[]) => void;
  onOpenBuildDay?: (currentExercises: WorkoutPlanExercise[]) => void;
  onClose: () => void;
  onCommitExercises: (exercises: WorkoutPlanExercise[]) => void;
  commitLabel?: string;
}

export function BrowseExercisesView({
  day,
  planDays,
  stepByStep = false,
  initialMuscles,
  onSelectPlanDay,
  onOpenBuildDay,
  onClose,
  onCommitExercises,
  commitLabel,
}: BrowseExercisesViewProps) {
  const [viewMode, setViewMode] = useState<'selected' | 'category'>(() =>
    initialMuscles && initialMuscles.length > 0
      ? 'category'
      : stepByStep || day.isRest
      ? 'selected'
      : 'category'
  );
  const [selectedMuscles, setSelectedMuscles] = useState<BodyMuscleId[]>(() =>
    initialMuscles && initialMuscles.length > 0
      ? initialMuscles
      : focusToBodyMuscles(day.focus)
  );
  const [activeCat, setActiveCat] = useState<'All' | MuscleCategory>('All');
  const [activeEq, setActiveEq] = useState<EquipmentFilter>('All');
  const [query, setQuery] = useState('');
  const { exercises: catalogExercises } = useCatalogExercises();
  const [inspectedExercise, setInspectedExercise] = useState<{
    name: string;
    setsReps?: string;
    muscleGroup?: string;
  } | null>(null);

  // Pre-seed selected items with exercises already on this day (matching by name)
  const [selectedList, setSelectedList] = useState<
    Array<{
      id: string;
      name: string;
      shortName: string;
      muscleGroup: string;
      setsReps: string;
      equipment: string;
    }>
  >(() =>
    day.exercises.map((ex) => {
      const catMatch = catalogExercises.find(
        (c) => c.name.trim().toLowerCase() === ex.name.trim().toLowerCase()
      );
      return {
        id: ex.id,
        name: ex.name,
        shortName: catMatch?.shortName ?? ex.name.split(' ').slice(0, 2).join(' '),
        muscleGroup: catMatch?.subMuscle ?? ex.muscleGroup,
        setsReps: ex.setsReps,
        equipment: catMatch?.equipment ?? 'Custom',
      };
    })
  );

  const trimmedQuery = query.trim().toLowerCase();

  const coveredBodyMuscles = useMemo(
    () => getCoveredBodyMuscles(selectedList),
    [selectedList]
  );

  const suggestedBodyLifts = useMemo(
    () =>
      suggestExercisesForBodyMuscles(
        selectedMuscles,
        selectedList.map((s) => s.name),
        activeEq
      ),
    [selectedMuscles, selectedList, activeEq]
  );

  const categoryCounts = useMemo(() => {
    const totals = new Map<MuscleCategory, number>();
    for (const cat of MUSCLE_CATEGORIES) {
      totals.set(cat, 0);
    }
    for (const ex of catalogExercises) {
      totals.set(ex.category, (totals.get(ex.category) ?? 0) + 1);
    }
    const selectedByCat = new Map<MuscleCategory, number>();
    for (const item of selectedList) {
      const primary = getPrimaryMuscleCategory(item.name, item.muscleGroup);
      selectedByCat.set(primary, (selectedByCat.get(primary) ?? 0) + 1);
    }
    return { totals, selectedByCat };
  }, [catalogExercises, selectedList]);

  const filteredCatalog = useMemo(() => {
    const base = filterCatalogByBodyMuscles(
      catalogExercises,
      trimmedQuery || activeCat !== 'All' ? [] : selectedMuscles,
      activeEq,
      query
    );
    if (activeCat === 'All') return base;
    return base.filter((ex) => ex.category === activeCat);
  }, [activeCat, activeEq, catalogExercises, query, selectedMuscles, trimmedQuery]);

  const filteredSelected = useMemo(() => {
    return selectedList.filter((item) => {
      if (activeEq !== 'All' && item.equipment !== activeEq) return false;
      if (trimmedQuery) {
        return (
          item.name.toLowerCase().includes(trimmedQuery) ||
          item.muscleGroup.toLowerCase().includes(trimmedQuery)
        );
      }
      return true;
    });
  }, [selectedList, activeEq, trimmedQuery]);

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
        equipment: ex.equipment,
      },
    ]);
  };

  const handleRemoveChip = (name: string) => {
    const norm = name.trim().toLowerCase();
    setSelectedList((prev) =>
      prev.filter((s) => s.name.trim().toLowerCase() !== norm)
    );
  };

  const handleToggleBodyMuscle = (muscleId: BodyMuscleId) => {
    setQuery('');
    setActiveCat('All');
    setViewMode('category');
    setSelectedMuscles((prev) =>
      prev.includes(muscleId) ? prev.filter((m) => m !== muscleId) : [...prev, muscleId]
    );
  };

  const handleAutoAddBodyLifts = () => {
    if (suggestedBodyLifts.length === 0) return;
    setSelectedList((prev) => {
      const existing = new Set(prev.map((s) => s.name.trim().toLowerCase()));
      const additions = suggestedBodyLifts
        .filter((ex) => !existing.has(ex.name.trim().toLowerCase()))
        .map((ex, idx) => ({
          id: `browse-bm-${ex.id}-${Date.now()}-${idx}`,
          name: ex.name,
          shortName: ex.shortName,
          muscleGroup: ex.subMuscle,
          setsReps: ex.defaultSetsReps,
          equipment: ex.equipment,
        }));
      return [...prev, ...additions];
    });
    setViewMode('category');
  };

  const handleResetFilters = () => {
    setQuery('');
    setActiveCat('All');
    setActiveEq('All');
    setSelectedMuscles([]);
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

  const currentPlanIdx = planDays
    ? planDays.findIndex((pd) => pd.dayIndex === day.dayIndex)
    : -1;
  const nextPlanDay =
    stepByStep && planDays && currentPlanIdx >= 0 && currentPlanIdx < planDays.length - 1
      ? planDays[currentPlanIdx + 1]
      : null;

  useAndroidBackHandler(
    !inspectedExercise,
    () => {
      if (stepByStep && planDays && currentPlanIdx > 0 && onSelectPlanDay) {
        onSelectPlanDay(planDays[currentPlanIdx - 1].dayIndex, buildCurrentExercises());
        return true;
      }
      onClose();
      return true;
    },
    0
  );

  if (inspectedExercise) {
    return (
      <ExerciseGuideView
        initialExerciseName={inspectedExercise.name}
        setsRepsOverride={inspectedExercise.setsReps}
        muscleGroupOverride={inspectedExercise.muscleGroup}
        dayExercises={buildCurrentExercises()}
        contextLabel={`${day.dayName} · ${day.focus || 'Workout'}`}
        onBack={() => setInspectedExercise(null)}
      />
    );
  }

  return (
    <div className="min-h-[100dvh] bg-surface text-on-surface flex flex-col overflow-x-clip">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-3xl mx-auto bg-surface flex flex-col relative">
        {/* Header */}
        <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md px-4 sm:px-5 lg:px-8 pt-[max(1rem,env(safe-area-inset-top))] pb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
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
              className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="font-headline text-lg sm:text-xl leading-[24px] sm:leading-[26px] font-semibold text-on-surface truncate">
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
                className="px-3 min-h-[44px] rounded-full border border-outline-variant bg-surface text-on-surface font-label text-xs font-semibold hover:bg-surface-container-low active:scale-95 transition-all whitespace-nowrap"
              >
                Suggested
              </button>
            )}
            {stepByStep && (
              <button
                type="button"
                onClick={handleConfirm}
                className="px-3.5 min-h-[44px] rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all whitespace-nowrap"
              >
                Edit plan
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-5 lg:px-8 pt-1 pb-4 flex flex-col gap-3">
          <div className="flex flex-col gap-3">
            {/* Multi-Day Plan Switcher */}
            {planDays && planDays.length > 0 && onSelectPlanDay && (
              <div
                className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5"
                role="tablist"
                aria-label="Plan days"
              >
                {planDays.map((pd) => {
                  const isActive = pd.dayIndex === day.dayIndex;
                  const count = isActive ? selectedList.length : pd.exercises.length;
                  const isRestTab = isActive ? count === 0 : pd.isRest || count === 0;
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
                      className={`px-3 min-h-[44px] py-1.5 rounded-full font-label text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                        isActive
                          ? 'bg-primary text-on-primary'
                          : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                      }`}
                    >
                      <span>
                        {pd.dayShort} · {isRestTab ? 'Rest' : pd.focus}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] tabular-nums inline-flex items-center justify-center ${
                          isActive
                            ? 'bg-secondary text-on-primary'
                            : 'bg-surface-container-low text-on-surface-variant'
                        }`}
                      >
                        {isRestTab ? (
                          <Moon className="w-3 h-3" aria-hidden="true" />
                        ) : (
                          count
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Interactive 3D Body Map */}
            <WorkoutBodyMap
              compact
              selectedMuscles={selectedMuscles}
              onToggleMuscle={handleToggleBodyMuscle}
              onReset={() => {
                setSelectedMuscles([]);
                setActiveCat('All');
              }}
              coveredMuscles={coveredBodyMuscles}
              onAutoAddSelected={handleAutoAddBodyLifts}
              autoAddCount={suggestedBodyLifts.length}
            />

            {/* Search Bar */}
            <div className="h-11 rounded-2xl bg-surface-container-low px-3.5 flex items-center gap-2.5 border border-outline-variant/60 focus-within:border-primary focus-within:bg-surface transition-colors">
              <Search className="w-[18px] h-[18px] text-on-surface-variant shrink-0" aria-hidden="true" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (e.target.value.trim()) setViewMode('category');
                }}
                placeholder="Search exercises by name or muscle"
                className="flex-1 min-w-0 border-0 bg-transparent p-0 font-body text-base sm:text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-0"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="w-11 h-11 -mr-2 rounded-full flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Muscle Category Filter Pills */}
            <div
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5"
              role="group"
              aria-label="Muscle categories"
            >
              {(['All', ...MUSCLE_CATEGORIES] as const).map((cat) => {
                const active =
                  viewMode === 'category' && activeCat === cat && !trimmedQuery;
                const ticked =
                  cat === 'All'
                    ? selectedList.length
                    : categoryCounts.selectedByCat.get(cat) ?? 0;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setQuery('');
                      setViewMode('category');
                      setActiveCat(cat);
                    }}
                    aria-pressed={active}
                    className={`px-3 min-h-[44px] py-1.5 rounded-full font-label text-xs font-semibold shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                      active
                        ? 'bg-primary text-on-primary'
                        : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                    }`}
                  >
                    <span>{cat}</span>
                    {ticked > 0 && (
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[10px] tabular-nums leading-none ${
                          active
                            ? 'bg-secondary text-on-primary'
                            : 'bg-surface-container-low text-primary'
                        }`}
                      >
                        {ticked}
                      </span>
                    )}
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
                    className={`px-3.5 min-h-[44px] py-1.5 rounded-full font-label text-xs font-semibold shrink-0 inline-flex items-center transition-colors ${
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
            {viewMode === 'selected' && !trimmedQuery ? (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-xs font-semibold text-on-surface-variant">
                    {filteredSelected.length === 0
                      ? `${day.dayName} · Rest day`
                      : `Ticked for ${day.dayName} · ${day.focus} (${filteredSelected.length})`}
                  </span>
                  <div className="flex items-center gap-3 shrink-0">
                    {stepByStep && filteredSelected.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedList([])}
                        className="min-h-[44px] inline-flex items-center font-label text-xs font-semibold text-on-surface-variant hover:text-on-surface"
                      >
                        Set as rest
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setViewMode('category');
                        setActiveCat('All');
                        if (selectedMuscles.length === 0) {
                          setSelectedMuscles(focusToBodyMuscles(day.focus));
                        }
                      }}
                      className="min-h-[44px] inline-flex items-center font-label text-xs font-semibold text-primary hover:underline"
                    >
                      + Add more
                    </button>
                  </div>
                </div>

                {filteredSelected.length === 0 ? (
                  <div className="rounded-[24px] border border-dashed border-outline-variant bg-surface-container-low/70 p-6 text-center flex flex-col items-center gap-2.5">
                    <span className="w-14 h-14 rounded-full bg-surface border border-outline-variant flex items-center justify-center text-on-surface">
                      <Moon className="w-6 h-6" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-headline text-base font-semibold text-on-surface">
                        Rest day
                      </p>
                      <p className="font-body text-xs text-on-surface-variant mt-1 max-w-[260px]">
                        {day.dayName} will be saved as a recovery day unless you pick exercises for it.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setViewMode('category')}
                      className="mt-1 px-4 min-h-[44px] rounded-full bg-primary text-on-primary font-label text-xs font-semibold hover:bg-secondary active:scale-95 transition-all"
                    >
                      Add workout exercises
                    </button>
                  </div>
                ) : (
                  filteredSelected.map((item) => {
                    const primary = getPrimaryMuscleCategory(item.name, item.muscleGroup);
                    return (
                      <div
                        key={item.id}
                        className="min-h-[58px] rounded-[20px] border border-primary/40 bg-surface px-3.5 py-2 flex items-center gap-2.5"
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setInspectedExercise({
                              name: item.name,
                              setsReps: item.setsReps,
                              muscleGroup: item.muscleGroup,
                            })
                          }
                          aria-label={`Open exercise guide for ${item.name}`}
                          className="flex-1 min-w-0 text-left group flex items-center gap-2 rounded-lg py-0.5 hover:bg-surface-container-low/70 transition-colors"
                        >
                          <div className="flex-1 min-w-0">
                            <p className="font-title text-[15px] font-semibold text-on-surface group-hover:text-brand-green transition-colors truncate">
                              {item.name}
                            </p>
                            <p className="font-label text-xs text-on-surface-variant font-normal truncate">
                              {primary} · {item.setsReps} · View guide
                            </p>
                          </div>
                          <ChevronRight
                            className="w-4 h-4 text-on-surface-variant/70 group-hover:text-brand-green shrink-0 transition-colors"
                            aria-hidden="true"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveChip(item.name)}
                          aria-label={`Deselect ${item.name}`}
                          className="w-11 h-11 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 active:scale-95 transition-all"
                        >
                          <Check className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-xs font-semibold text-on-surface-variant truncate">
                    {trimmedQuery
                      ? `${filteredCatalog.length} results`
                      : activeCat !== 'All'
                      ? `${activeCat} · ${filteredCatalog.length} exercises`
                      : selectedMuscles.length > 0
                      ? `${selectedMuscles.map((id) => BODY_MUSCLE_META[id].label).join(' + ')} · ${filteredCatalog.length} lifts`
                      : `All muscles · ${filteredCatalog.length} lifts`}
                  </span>
                  <div className="flex items-center gap-3 shrink-0">
                    {(selectedMuscles.length > 0 || activeCat !== 'All' || activeEq !== 'All' || trimmedQuery) && (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="min-h-[44px] inline-flex items-center font-label text-xs font-semibold text-on-surface-variant hover:text-on-surface"
                      >
                        Show all
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        setViewMode('selected');
                      }}
                      className="min-h-[44px] inline-flex items-center font-label text-xs font-semibold text-primary hover:underline"
                    >
                      {selectedList.length === 0
                        ? 'Rest day'
                        : `Selected (${selectedList.length})`}
                    </button>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  {filteredCatalog.length === 0 ? (
                    <div className="rounded-[20px] border border-outline-variant bg-surface-container-low p-4 text-center flex flex-col items-center gap-2">
                      <p className="font-body text-sm text-on-surface-variant">
                        No matching exercises for this filter.
                      </p>
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="px-4 min-h-[44px] rounded-full bg-surface border border-outline-variant font-label text-xs font-semibold text-on-surface hover:bg-surface-container"
                      >
                        Reset filters
                      </button>
                    </div>
                  ) : (
                    filteredCatalog.map((ex) => {
                      const selected = isSelected(ex.name);
                      return (
                        <div
                          key={ex.id}
                          className={`min-h-[58px] rounded-[20px] border bg-surface px-3.5 py-2 flex items-center gap-2.5 transition-colors ${
                            selected ? 'border-primary/50 bg-surface-container-low/40' : 'border-outline-variant'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setInspectedExercise({
                                name: ex.name,
                                setsReps: ex.defaultSetsReps,
                                muscleGroup: ex.subMuscle,
                              })
                            }
                            aria-label={`Open exercise guide for ${ex.name}`}
                            className="flex-1 min-w-0 text-left group flex items-center gap-2 rounded-lg py-0.5 hover:bg-surface-container-low/70 transition-colors"
                          >
                            <div className="flex-1 min-w-0">
                              <p className="font-title text-[15px] font-semibold text-on-surface group-hover:text-brand-green transition-colors truncate">
                                {ex.name}
                              </p>
                              <p className="font-label text-xs text-on-surface-variant font-normal truncate">
                                {ex.subMuscle} · {ex.equipment} · View guide
                              </p>
                            </div>
                            <ChevronRight
                              className="w-4 h-4 text-on-surface-variant/70 group-hover:text-brand-green shrink-0 transition-colors"
                              aria-hidden="true"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleCatalogItem(ex)}
                            aria-label={
                              selected ? `Deselect ${ex.name}` : `Select ${ex.name}`
                            }
                            className={`min-h-[44px] px-3.5 rounded-full inline-flex items-center justify-center gap-1 font-label text-xs font-semibold shrink-0 active:scale-95 transition-all ${
                              selected
                                ? 'bg-primary text-on-primary'
                                : 'border border-outline-variant bg-surface text-on-surface hover:bg-surface-container-low'
                            }`}
                          >
                            {selected ? (
                              <>
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Added</span>
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Add</span>
                              </>
                            )}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        </main>

        {/* Docked Page Footer */}
        <footer className="sticky bottom-0 z-20 bg-surface/95 backdrop-blur-md border-t border-outline-variant px-4 sm:px-5 lg:px-8 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] flex flex-col gap-2.5">
          {selectedList.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {selectedList.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => handleRemoveChip(item.name)}
                  className="min-h-[44px] inline-flex items-center gap-1.5 rounded-full bg-surface-container-low border border-outline-variant text-on-surface px-3 py-1.5 font-label text-xs font-semibold shrink-0 hover:bg-surface-container active:scale-95 transition-all"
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
                  className="flex-1 min-w-0 h-12 px-3 rounded-full bg-primary text-on-primary font-label text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all"
                >
                  <span className="truncate">
                    Next: {nextPlanDay.dayName} (
                    {selectedList.length === 0 ? 'Rest' : selectedList.length})
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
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
