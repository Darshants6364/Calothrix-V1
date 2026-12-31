import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowLeftRight,
  ArrowUpRight,
  Camera,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Plus,
  Scale,
  Share,
  SlidersHorizontal,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { TrackerHeader } from '../components/TrackerHeader';
import { useAndroidBackHandler, useCalothrix } from '../context/CalothrixContext';
import type { WeightEntry } from '../types/calothrix';
import { copyTextToClipboard } from '../utils/clipboard';
import { isAllowedImageFile } from '../utils/recipeMedia';

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function formatShortDayMonth(dateISO: string): string {
  const parts = dateISO.split('-').map(Number);
  if (parts.length !== 3 || !parts[1] || !parts[2]) return dateISO;
  return `${parts[2]} ${MONTHS_SHORT[parts[1] - 1]}`;
}

function formatMonthYear(dateISO: string): string {
  const parts = dateISO.split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1]) return dateISO;
  return `${MONTHS_LONG[parts[1] - 1]} ${parts[0]}`;
}

function formatLongDate(dateISO: string): string {
  const parts = dateISO.split('-').map(Number);
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) return dateISO;
  return `${parts[2]} ${MONTHS_SHORT[parts[1] - 1]} ${parts[0]}`;
}

function daysBetweenISO(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  if (!ay || !am || !ad || !by || !bm || !bd) return 0;
  const msA = Date.UTC(ay, am - 1, ad);
  const msB = Date.UTC(by, bm - 1, bd);
  return Math.round(Math.abs(msB - msA) / 86400000);
}

async function compressCheckInImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Empty image data'));
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(dataUrl);
      img.onload = () => {
        const maxDim = 960;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

type CompareMode = 'slider' | 'side-by-side';
type TimelineFilter = 'all' | 'with-photos' | 'missing';

export function PhotosPage() {
  const {
    todayISO,
    goals,
    userProfile,
    weightEntries,
    latestWeight,
    attachWeightPhoto,
    removeWeightPhoto,
    addWeightEntry,
    photosReturnPage,
    navigateTo,
    showToast,
  } = useCalothrix();

  const weightUnit = userProfile.units === 'imperial' ? 'lb' : 'kg';
  const fmtWt = (kg: number) =>
    `${(weightUnit === 'lb' ? kg * 2.20462 : kg).toFixed(1)} ${weightUnit}`;

  const [compareMode, setCompareMode] = useState<CompareMode>('slider');
  const [comparePos, setComparePos] = useState<number>(50);
  const [beforeId, setBeforeId] = useState<string | null>(null);
  const [afterId, setAfterId] = useState<string | null>(null);
  const [filter, setFilter] = useState<TimelineFilter>('all');
  const [selectedCheckInId, setSelectedCheckInId] = useState<string | null>(null);
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null);
  const [failedPhotoUrls, setFailedPhotoUrls] = useState<Record<string, true>>({});
  const [isUploading, setIsUploading] = useState(false);

  const compareSectionRef = useRef<HTMLElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const targetEntryIdForPhotoRef = useRef<string | null>(null);

  const sortedDesc = useMemo(
    () =>
      [...weightEntries].sort((a, b) =>
        a.dateISO === b.dateISO ? b.id.localeCompare(a.id) : a.dateISO < b.dateISO ? 1 : -1
      ),
    [weightEntries]
  );

  const sortedAsc = useMemo(() => [...sortedDesc].reverse(), [sortedDesc]);

  const entriesWithPhotosDesc = useMemo(
    () => sortedDesc.filter((e) => Boolean(e.photoDataUrl)),
    [sortedDesc]
  );

  const defaultBeforeId = useMemo(() => {
    if (entriesWithPhotosDesc.length >= 2) {
      return entriesWithPhotosDesc[entriesWithPhotosDesc.length - 1].id;
    }
    return sortedAsc[0]?.id ?? null;
  }, [entriesWithPhotosDesc, sortedAsc]);

  const defaultAfterId = useMemo(() => {
    if (entriesWithPhotosDesc.length >= 2) {
      return entriesWithPhotosDesc[0].id;
    }
    return sortedDesc[0]?.id ?? null;
  }, [entriesWithPhotosDesc, sortedDesc]);

  const resolvedBefore = useMemo(() => {
    const match = beforeId ? sortedDesc.find((e) => e.id === beforeId) : undefined;
    if (match) return match;
    return defaultBeforeId ? sortedDesc.find((e) => e.id === defaultBeforeId) ?? null : null;
  }, [beforeId, sortedDesc, defaultBeforeId]);

  const resolvedAfter = useMemo(() => {
    const match = afterId ? sortedDesc.find((e) => e.id === afterId) : undefined;
    if (match) return match;
    return defaultAfterId ? sortedDesc.find((e) => e.id === defaultAfterId) ?? null : null;
  }, [afterId, sortedDesc, defaultAfterId]);

  const isGainGoal =
    goals.weightGoalType === 'Gain weight' ||
    goals.calorieGoalType === 'Muscle gain' ||
    (goals.weightGoalKg !== null &&
      goals.weightStartKg !== null &&
      goals.weightGoalKg > goals.weightStartKg);

  const compareDelta =
    resolvedBefore && resolvedAfter ? resolvedAfter.weight - resolvedBefore.weight : null;
  const compareDays =
    resolvedBefore && resolvedAfter
      ? daysBetweenISO(resolvedBefore.dateISO, resolvedAfter.dateISO)
      : 0;

  const overallOldest =
    entriesWithPhotosDesc.length >= 2
      ? entriesWithPhotosDesc[entriesWithPhotosDesc.length - 1]
      : sortedAsc[0] ?? null;
  const overallNewest =
    entriesWithPhotosDesc.length >= 2
      ? entriesWithPhotosDesc[0]
      : sortedDesc[0] ?? null;
  const overallDelta =
    overallOldest && overallNewest && overallOldest.id !== overallNewest.id
      ? overallNewest.weight - overallOldest.weight
      : null;

  const filteredEntries = useMemo(() => {
    if (filter === 'with-photos') return sortedDesc.filter((e) => Boolean(e.photoDataUrl));
    if (filter === 'missing') return sortedDesc.filter((e) => !e.photoDataUrl);
    return sortedDesc;
  }, [sortedDesc, filter]);

  const groupedByMonth = useMemo(() => {
    const groups: Array<{ key: string; label: string; items: WeightEntry[] }> = [];
    const byKey = new Map<string, WeightEntry[]>();
    for (const entry of filteredEntries) {
      const key = entry.dateISO.slice(0, 7);
      const list = byKey.get(key) ?? [];
      list.push(entry);
      byKey.set(key, list);
    }
    for (const [key, items] of byKey.entries()) {
      groups.push({ key, label: formatMonthYear(items[0].dateISO), items });
    }
    return groups;
  }, [filteredEntries]);

  const selectedIndex = useMemo(() => {
    if (!selectedCheckInId) return -1;
    return filteredEntries.findIndex((e) => e.id === selectedCheckInId);
  }, [filteredEntries, selectedCheckInId]);

  const selectedCheckIn =
    selectedCheckInId ? sortedDesc.find((e) => e.id === selectedCheckInId) ?? null : null;

  const closeDetailModal = () => {
    setSelectedCheckInId(null);
    setConfirmRemoveId(null);
  };

  useAndroidBackHandler(Boolean(selectedCheckInId), closeDetailModal);

  useEffect(() => {
    if (!selectedCheckInId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeDetailModal();
      } else if (e.key === 'ArrowLeft' && selectedIndex > 0) {
        setConfirmRemoveId(null);
        setSelectedCheckInId(filteredEntries[selectedIndex - 1].id);
      } else if (e.key === 'ArrowRight' && selectedIndex >= 0 && selectedIndex < filteredEntries.length - 1) {
        setConfirmRemoveId(null);
        setSelectedCheckInId(filteredEntries[selectedIndex + 1].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedCheckInId, selectedIndex, filteredEntries]);

  const handleOpenPhotoPicker = (entryId?: string) => {
    targetEntryIdForPhotoRef.current = entryId ?? null;
    if (photoInputRef.current) {
      photoInputRef.current.value = '';
      photoInputRef.current.click();
    }
  };

  const handleCheckInFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!isAllowedImageFile(file)) {
      showToast('Please choose an image file');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('Photo must be 10 MB or less');
      return;
    }
    setIsUploading(true);
    try {
      const compressed = await compressCheckInImage(file);
      const targetId = targetEntryIdForPhotoRef.current;
      const todayEntry = sortedDesc.find((entry) => entry.dateISO === todayISO);
      if (targetId) {
        attachWeightPhoto(targetId, compressed);
      } else if (todayEntry) {
        attachWeightPhoto(todayEntry.id, compressed);
      } else if (latestWeight !== null) {
        addWeightEntry(latestWeight, todayISO, compressed);
      } else {
        showToast('Log a weight first to attach a check-in photo');
      }
    } catch {
      showToast('Could not load selected photo');
    } finally {
      targetEntryIdForPhotoRef.current = null;
      setIsUploading(false);
    }
  };

  const handleSwapCompare = () => {
    if (!resolvedBefore || !resolvedAfter) return;
    setBeforeId(resolvedAfter.id);
    setAfterId(resolvedBefore.id);
  };

  const handleSetCompareSlot = (slot: 'before' | 'after', entryId: string) => {
    if (slot === 'before') {
      setBeforeId(entryId);
    } else {
      setAfterId(entryId);
    }
    closeDetailModal();
    window.setTimeout(() => {
      compareSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleShare = async (entry?: WeightEntry) => {
    const text = entry
      ? `Calothrix Check-in · ${formatLongDate(entry.dateISO)} · ${fmtWt(entry.weight)}`
      : `Calothrix Photos · ${entriesWithPhotosDesc.length} ${
          entriesWithPhotosDesc.length === 1 ? 'photo' : 'photos'
        }${
          overallDelta !== null
            ? ` · ${overallDelta <= 0 ? '-' : '+'}${fmtWt(Math.abs(overallDelta))} change`
            : ''
        }`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Calothrix Progress Photos', text });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }
    const copied = await copyTextToClipboard(text);
    showToast(copied ? 'Summary copied' : 'Could not share right now');
  };

  const markPhotoFailed = (url: string) => {
    setFailedPhotoUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  };

  const backLabel =
    photosReturnPage === 'progress'
      ? 'Back to Progress'
      : photosReturnPage === 'weight'
      ? 'Back to Weight'
      : 'Back to Today';

  const missingCount = sortedDesc.length - entriesWithPhotosDesc.length;

  const renderPhotoOrFallback = (
    entry: WeightEntry | null,
    variant: 'before' | 'after' | 'tile',
    altText: string
  ) => {
    const url = entry?.photoDataUrl;
    if (url && !failedPhotoUrls[url]) {
      return (
        <img
          src={url}
          alt={altText}
          referrerPolicy="no-referrer"
          onError={() => markPhotoFailed(url)}
          className="w-full h-full object-cover"
        />
      );
    }
    return (
      <div
        className={`w-full h-full flex flex-col items-center justify-center gap-2 ${
          variant === 'after'
            ? 'bg-gradient-to-b from-[#d9ee8f]/70 to-brand-lime/65 text-on-surface'
            : variant === 'before'
            ? 'bg-gradient-to-b from-surface-container to-outline-variant/60 text-on-surface-variant'
            : 'bg-surface-container-low text-on-surface-variant'
        }`}
      >
        <User className="w-14 h-14 opacity-45" aria-hidden="true" />
        <span className="font-label text-xs font-medium opacity-80">
          {entry ? 'No photo yet' : 'No check-in'}
        </span>
      </div>
    );
  };

  const renderDeltaBadge = (deltaKg: number, size: 'sm' | 'md' = 'sm') => {
    const favorable = isGainGoal ? deltaKg >= 0 : deltaKg <= 0;
    const isZero = Math.abs(deltaKg) < 0.05;
    const colorClass = isZero
      ? 'text-on-surface-variant'
      : favorable
      ? 'text-brand-green'
      : 'text-brand-coral';
    const Icon = deltaKg <= 0 ? ArrowDownRight : ArrowUpRight;
    return (
      <span
        className={`inline-flex items-center gap-0.5 font-mono font-semibold tabular-nums ${colorClass} ${
          size === 'md' ? 'text-base sm:text-lg' : 'text-xs sm:text-sm'
        }`}
      >
        {!isZero && <Icon className={size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5'} aria-hidden="true" />}
        <span>{isZero ? `0.0 ${weightUnit}` : fmtWt(Math.abs(deltaKg))}</span>
      </span>
    );
  };

  return (
    <div className="min-h-[100dvh] overflow-x-clip bg-surface-page text-on-surface flex flex-col">
      <div className="sticky top-0 z-20 bg-surface/95 backdrop-blur-md lg:border-b lg:border-outline-variant">
        <div className="max-w-md lg:max-w-5xl mx-auto">
          <TrackerHeader
            title="Photos"
            currentPage="photos"
            onBack={() => navigateTo(photosReturnPage)}
            backLabel={backLabel}
            rightSlot={
              <button
                type="button"
                onClick={() => handleShare()}
                aria-label="Share photos summary"
                className="w-10 h-10 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all duration-100 shrink-0"
              >
                <Share className="w-[18px] h-[18px]" aria-hidden="true" />
              </button>
            }
          />
        </div>
      </div>

      <main className="flex-1 w-full max-w-md lg:max-w-5xl mx-auto px-4 sm:px-5 lg:px-8 pt-4 pb-[max(2.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
        {/* Top Summary Strip + Primary Action */}
        <section
          aria-label="Progress photo summary"
          className="rounded-[20px] bg-surface border border-outline-variant overflow-hidden"
        >
          <div className="grid grid-cols-3 divide-x divide-outline-variant px-2 py-4 sm:px-5">
            <div className="px-2 sm:px-3 min-w-0">
              <div className="font-label text-[11px] font-medium text-on-surface-variant">
                Photos
              </div>
              <div className="font-headline text-xl sm:text-2xl font-bold text-on-surface tabular-nums leading-tight mt-0.5">
                {entriesWithPhotosDesc.length}
              </div>
              <div className="font-label text-[11px] text-on-surface-variant truncate mt-0.5 tabular-nums">
                {sortedDesc.length === 1
                  ? 'of 1 check-in'
                  : `of ${sortedDesc.length} check-ins`}
              </div>
            </div>

            <div className="px-2 sm:px-3 min-w-0">
              <div className="font-label text-[11px] font-medium text-on-surface-variant">
                Timeline
              </div>
              <div className="font-title text-sm sm:text-base font-semibold text-on-surface leading-tight mt-1 truncate">
                {overallOldest && overallNewest && overallOldest.id !== overallNewest.id
                  ? `${formatShortDayMonth(overallOldest.dateISO)} → ${formatShortDayMonth(
                      overallNewest.dateISO
                    )}`
                  : overallNewest
                  ? formatShortDayMonth(overallNewest.dateISO)
                  : 'No logs'}
              </div>
              <div className="font-label text-[11px] text-on-surface-variant truncate mt-0.5 tabular-nums">
                {overallOldest && overallNewest && overallOldest.id !== overallNewest.id
                  ? `${daysBetweenISO(overallOldest.dateISO, overallNewest.dateISO)} days`
                  : 'Start logging'}
              </div>
            </div>

            <div className="px-2 sm:px-3 min-w-0">
              <div className="font-label text-[11px] font-medium text-on-surface-variant">
                Change
              </div>
              <div className="mt-0.5">
                {overallDelta !== null ? (
                  renderDeltaBadge(overallDelta, 'md')
                ) : (
                  <span className="font-title text-sm sm:text-base font-semibold text-on-surface-variant">
                    —
                  </span>
                )}
              </div>
              <div className="font-label text-[11px] text-on-surface-variant truncate mt-0.5 tabular-nums">
                {latestWeight !== null ? `Latest ${fmtWt(latestWeight)}` : 'No weight'}
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 px-4 py-3 bg-surface-container-low/70 border-t border-outline-variant">
            <button
              type="button"
              disabled={isUploading}
              onClick={() => handleOpenPhotoPicker()}
              className="flex-1 min-h-[44px] rounded-full bg-primary text-on-primary px-5 font-label text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.99] transition-all disabled:opacity-60"
            >
              <Camera className="w-[18px] h-[18px]" aria-hidden="true" />
              <span>{isUploading ? 'Processing photo...' : 'Add check-in photo'}</span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo('log-weight', { returnTo: 'photos' })}
              className="min-h-[44px] rounded-full border border-outline-variant bg-surface px-4 font-label text-sm font-semibold text-on-surface inline-flex items-center justify-center gap-2 hover:bg-surface-container-low active:scale-[0.99] transition-all"
            >
              <Scale className="w-4 h-4 text-on-surface-variant" aria-hidden="true" />
              <span>Log weight</span>
            </button>
          </div>
        </section>

        {/* Interactive Comparison Studio */}
        <section
          ref={compareSectionRef}
          aria-labelledby="photos-compare-heading"
          className="rounded-[20px] bg-surface border border-outline-variant p-4 sm:p-5 scroll-mt-20"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2
                id="photos-compare-heading"
                className="font-title text-lg font-semibold text-on-surface"
              >
                Compare
              </h2>
              <p className="font-body text-xs text-on-surface-variant">
                {sortedDesc.length >= 2
                  ? compareMode === 'slider'
                    ? 'Drag across the frame to inspect changes'
                    : 'View two check-ins side by side'
                  : 'Add at least two check-ins to unlock comparison'}
              </p>
            </div>

            {sortedDesc.length >= 2 && (
              <div
                role="tablist"
                aria-label="Comparison mode"
                className="inline-flex items-center p-1 rounded-full bg-surface-container border border-outline-variant/60"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={compareMode === 'slider'}
                  onClick={() => setCompareMode('slider')}
                  className={`min-h-[36px] px-3 rounded-full font-label text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    compareMode === 'slider'
                      ? 'bg-surface text-on-surface shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Slider</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={compareMode === 'side-by-side'}
                  onClick={() => setCompareMode('side-by-side')}
                  className={`min-h-[36px] px-3 rounded-full font-label text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    compareMode === 'side-by-side'
                      ? 'bg-surface text-on-surface shadow-sm'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Side by side</span>
                </button>
              </div>
            )}
          </div>

          {sortedDesc.length < 2 ? (
            <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-container-low/60 px-5 py-10 text-center flex flex-col items-center gap-2.5">
              <div className="w-12 h-12 rounded-2xl bg-brand-lime/25 flex items-center justify-center text-on-surface">
                <Camera className="w-6 h-6" aria-hidden="true" />
              </div>
              <p className="font-title text-base font-semibold text-on-surface">
                Start your visual timeline
              </p>
              <p className="font-body text-xs sm:text-sm text-on-surface-variant max-w-sm">
                Log two weight check-ins with photos to compare progress with an interactive slider or side-by-side view.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {compareMode === 'slider' ? (
                <div className="relative aspect-[4/4.6] max-h-[52dvh] w-full max-w-lg mx-auto rounded-2xl overflow-hidden border border-outline-variant bg-surface-container-low select-none">
                  {/* Base Before Layer */}
                  <div className="absolute inset-0">
                    {renderPhotoOrFallback(
                      resolvedBefore,
                      'before',
                      resolvedBefore ? `Before ${resolvedBefore.dateISO}` : 'Before check-in'
                    )}
                  </div>

                  {/* Clipped After Layer */}
                  <div
                    className="absolute inset-0"
                    style={{ clipPath: `inset(0 0 0 ${comparePos}%)` }}
                  >
                    {renderPhotoOrFallback(
                      resolvedAfter,
                      'after',
                      resolvedAfter ? `After ${resolvedAfter.dateISO}` : 'After check-in'
                    )}
                  </div>

                  {/* Bottom scrim labels */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 via-black/35 to-transparent flex items-end justify-between px-3.5 pb-3 text-white">
                    <div className="min-w-0">
                      <div className="font-label text-[10px] font-semibold uppercase tracking-wider text-white/75">
                        Before
                      </div>
                      <div className="font-mono text-xs sm:text-sm font-semibold tabular-nums truncate">
                        {resolvedBefore
                          ? `${formatShortDayMonth(resolvedBefore.dateISO)} · ${fmtWt(
                              resolvedBefore.weight
                            )}`
                          : 'Not set'}
                      </div>
                    </div>
                    <div className="min-w-0 text-right">
                      <div className="font-label text-[10px] font-semibold uppercase tracking-wider text-brand-lime">
                        After
                      </div>
                      <div className="font-mono text-xs sm:text-sm font-semibold tabular-nums truncate">
                        {resolvedAfter
                          ? `${
                              resolvedAfter.dateISO === todayISO
                                ? 'Today'
                                : formatShortDayMonth(resolvedAfter.dateISO)
                            } · ${fmtWt(resolvedAfter.weight)}`
                          : 'Not set'}
                      </div>
                    </div>
                  </div>

                  {/* Divider Line + Handle */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 w-[2.5px] -ml-[1.25px] bg-white shadow-[0_0_8px_rgba(0,0,0,0.35)]"
                    style={{ left: `${comparePos}%` }}
                  >
                    <div className="w-10 h-10 rounded-full bg-surface border-2 border-primary text-primary shadow-md flex items-center justify-center absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
                      <ArrowLeftRight className="w-4 h-4" />
                    </div>
                  </div>

                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={comparePos}
                    onChange={(e) => setComparePos(Number(e.target.value))}
                    aria-label="Drag to compare before and after photos"
                    className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 max-w-2xl mx-auto w-full">
                  {[
                    { key: 'before' as const, label: 'Before', entry: resolvedBefore },
                    { key: 'after' as const, label: 'After', entry: resolvedAfter },
                  ].map(({ key, label, entry }) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => entry && setSelectedCheckInId(entry.id)}
                      className="group relative aspect-[3/4] rounded-2xl overflow-hidden border border-outline-variant bg-surface-container-low text-left"
                    >
                      {renderPhotoOrFallback(
                        entry,
                        key,
                        entry ? `${label} ${entry.dateISO}` : label
                      )}
                      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 via-black/35 to-transparent flex flex-col justify-end px-3 pb-3 text-white">
                        <span
                          className={`font-label text-[10px] font-semibold uppercase tracking-wider ${
                            key === 'after' ? 'text-brand-lime' : 'text-white/75'
                          }`}
                        >
                          {label}
                        </span>
                        <span className="font-mono text-xs sm:text-sm font-semibold tabular-nums truncate">
                          {entry
                            ? `${
                                entry.dateISO === todayISO
                                  ? 'Today'
                                  : formatShortDayMonth(entry.dateISO)
                              } · ${fmtWt(entry.weight)}`
                            : 'Not set'}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* Selector + Swap Row */}
              <div className="max-w-2xl mx-auto w-full flex flex-col gap-2.5 pt-1">
                <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                  <label className="flex flex-col gap-1 min-w-0">
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      Before
                    </span>
                    <select
                      value={resolvedBefore?.id ?? ''}
                      onChange={(e) => setBeforeId(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-3 text-base sm:text-sm font-medium text-on-surface focus:outline-none focus:border-primary"
                    >
                      {sortedDesc.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {formatShortDayMonth(entry.dateISO)} · {fmtWt(entry.weight)}
                          {entry.photoDataUrl ? ' • Photo' : ''}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button
                    type="button"
                    onClick={handleSwapCompare}
                    aria-label="Swap before and after check-ins"
                    className="w-11 h-11 rounded-full border border-outline-variant bg-surface flex items-center justify-center text-on-surface hover:bg-surface-container-low active:scale-95 transition-all shrink-0"
                  >
                    <ArrowLeftRight className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <label className="flex flex-col gap-1 min-w-0">
                    <span className="font-label text-[11px] font-medium text-on-surface-variant">
                      After
                    </span>
                    <select
                      value={resolvedAfter?.id ?? ''}
                      onChange={(e) => setAfterId(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-outline-variant bg-surface-container-low px-3 text-base sm:text-sm font-medium text-on-surface focus:outline-none focus:border-primary"
                    >
                      {sortedDesc.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {formatShortDayMonth(entry.dateISO)} · {fmtWt(entry.weight)}
                          {entry.photoDataUrl ? ' • Photo' : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {compareDelta !== null && (
                  <div className="flex items-center justify-center gap-2 text-center font-label text-xs sm:text-sm text-on-surface-variant pt-0.5 tabular-nums">
                    <span>
                      {compareDays} {compareDays === 1 ? 'day' : 'days'} apart
                    </span>
                    <span aria-hidden="true">·</span>
                    {renderDeltaBadge(compareDelta, 'sm')}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Month-Grouped Check-in Timeline */}
        <section aria-labelledby="photos-timeline-heading" className="flex flex-col gap-3 pt-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2
                id="photos-timeline-heading"
                className="font-title text-lg font-semibold text-on-surface"
              >
                Timeline
              </h2>
              <p className="font-label text-xs text-on-surface-variant tabular-nums">
                {entriesWithPhotosDesc.length}{' '}
                {entriesWithPhotosDesc.length === 1 ? 'photo' : 'photos'}
                {missingCount > 0 ? ` · ${missingCount} missing` : ''}
              </p>
            </div>

            {sortedDesc.length > 0 && (
              <div
                role="tablist"
                aria-label="Filter check-ins"
                className="inline-flex items-center p-1 rounded-full bg-surface-container border border-outline-variant/60"
              >
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'with-photos', label: 'With photos' },
                    { id: 'missing', label: 'Missing' },
                  ] as const
                ).map((item) => {
                  const active = filter === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setFilter(item.id)}
                      className={`min-h-[34px] px-3 rounded-full font-label text-xs font-semibold whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-surface text-on-surface shadow-sm'
                          : 'text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {filteredEntries.length === 0 ? (
            <div className="rounded-[20px] bg-surface border border-outline-variant px-5 py-10 text-center flex flex-col items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-surface-container-low flex items-center justify-center text-on-surface-variant">
                <Camera className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="font-title text-base font-semibold text-on-surface">
                  {filter === 'with-photos'
                    ? 'No photos uploaded yet'
                    : filter === 'missing'
                    ? 'Every check-in has a photo'
                    : 'No check-ins yet'}
                </p>
                <p className="font-body text-xs sm:text-sm text-on-surface-variant max-w-sm">
                  {filter === 'with-photos'
                    ? 'Upload a progress photo to start building your visual record.'
                    : filter === 'missing'
                    ? 'Great consistency — every logged weight check-in includes a photo.'
                    : 'Log your weight and snap a quick check-in photo to track your transformation.'}
                </p>
              </div>
              {filter !== 'missing' && (
                <button
                  type="button"
                  onClick={() =>
                    sortedDesc.length === 0
                      ? navigateTo('log-weight', { returnTo: 'photos' })
                      : handleOpenPhotoPicker()
                  }
                  className="min-h-[44px] rounded-full bg-primary text-on-primary px-5 font-label text-sm font-semibold inline-flex items-center gap-2 hover:bg-secondary transition-colors"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {sortedDesc.length === 0 ? 'Log first weight' : 'Add check-in photo'}
                  </span>
                </button>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {groupedByMonth.map((group) => (
                <div key={group.key} className="flex flex-col gap-2.5">
                  <div className="flex items-baseline justify-between">
                    <h3 className="font-title text-sm font-semibold text-on-surface">
                      {group.label}
                    </h3>
                    <span className="font-label text-xs text-on-surface-variant tabular-nums">
                      {group.items.length}{' '}
                      {group.items.length === 1 ? 'check-in' : 'check-ins'}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {group.items.map((entry) => {
                      const hasValidPhoto =
                        Boolean(entry.photoDataUrl) && !failedPhotoUrls[entry.photoDataUrl!];
                      const isBefore = resolvedBefore?.id === entry.id && sortedDesc.length >= 2;
                      const isAfter = resolvedAfter?.id === entry.id && sortedDesc.length >= 2;
                      const compareTag = isBefore && isAfter
                        ? 'Compared'
                        : isAfter
                        ? 'After'
                        : isBefore
                        ? 'Before'
                        : null;

                      if (!hasValidPhoto) {
                        return (
                          <button
                            key={entry.id}
                            type="button"
                            onClick={() => handleOpenPhotoPicker(entry.id)}
                            aria-label={`Add photo for ${formatLongDate(entry.dateISO)}`}
                            className="group relative aspect-[3/4] rounded-2xl border border-dashed border-outline-variant bg-surface hover:bg-surface-container-low/80 hover:border-primary/40 transition-colors p-3 flex flex-col items-center justify-center text-center gap-2"
                          >
                            <div className="w-11 h-11 rounded-full bg-surface-container-low flex items-center justify-center text-on-surface-variant group-hover:text-on-surface transition-colors">
                              <Camera className="w-5 h-5" aria-hidden="true" />
                            </div>
                            <div>
                              <div className="font-label text-xs font-semibold text-on-surface">
                                Add photo
                              </div>
                              <div className="font-mono text-[11px] text-on-surface-variant tabular-nums mt-0.5">
                                {formatShortDayMonth(entry.dateISO)} · {fmtWt(entry.weight)}
                              </div>
                            </div>
                            {compareTag && (
                              <span className="font-label text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                                {compareTag}
                              </span>
                            )}
                          </button>
                        );
                      }

                      return (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => {
                            setConfirmRemoveId(null);
                            setSelectedCheckInId(entry.id);
                          }}
                          aria-label={`Open check-in ${formatLongDate(entry.dateISO)}`}
                          className="group relative aspect-[3/4] rounded-2xl border border-outline-variant overflow-hidden bg-surface-container-low text-left"
                        >
                          <img
                            src={entry.photoDataUrl}
                            alt={`Check-in ${formatShortDayMonth(entry.dateISO)}`}
                            referrerPolicy="no-referrer"
                            onError={() => markPhotoFailed(entry.photoDataUrl!)}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                          <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/80 via-black/35 to-transparent flex flex-col justify-end px-3 pb-2.5 text-white">
                            {compareTag && (
                              <span
                                className={`font-label text-[10px] font-semibold uppercase tracking-wider mb-0.5 ${
                                  compareTag === 'After' ? 'text-brand-lime' : 'text-white/80'
                                }`}
                              >
                                {compareTag}
                              </span>
                            )}
                            <span className="font-title text-sm font-semibold leading-tight truncate">
                              {entry.dateISO === todayISO
                                ? 'Today'
                                : formatShortDayMonth(entry.dateISO)}
                            </span>
                            <span className="font-mono text-xs text-white/85 tabular-nums">
                              {fmtWt(entry.weight)}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}

          <p className="font-label text-xs text-on-surface-variant text-center pt-2">
            Photos are private to your account.
          </p>
        </section>
      </main>

      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        onChange={handleCheckInFileChange}
        className="hidden"
        aria-label="Upload check-in photo"
      />

      {/* Check-in Detail Modal */}
      {selectedCheckIn && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="photo-detail-title"
          className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={closeDetailModal}
        >
          <div
            className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface border border-outline-variant p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2
                  id="photo-detail-title"
                  className="font-headline text-xl font-bold text-on-surface"
                >
                  {formatLongDate(selectedCheckIn.dateISO)}
                </h2>
                <div className="flex items-center gap-2 mt-0.5 font-mono text-sm tabular-nums text-on-surface-variant">
                  <span className="font-semibold text-on-surface">
                    {fmtWt(selectedCheckIn.weight)}
                  </span>
                  {goals.weightStartKg !== null && (
                    <>
                      <span aria-hidden="true">·</span>
                      {renderDeltaBadge(selectedCheckIn.weight - goals.weightStartKg, 'sm')}
                    </>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={closeDetailModal}
                aria-label="Close"
                className="w-10 h-10 rounded-full border border-outline-variant flex items-center justify-center text-on-surface hover:bg-surface-container-low shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="relative aspect-[4/5] max-h-[50dvh] rounded-2xl bg-surface-container-low border border-outline-variant overflow-hidden flex items-center justify-center">
              {renderPhotoOrFallback(
                selectedCheckIn,
                'tile',
                `Check-in ${selectedCheckIn.dateISO}`
              )}

              {filteredEntries.length > 1 && (
                <>
                  <button
                    type="button"
                    disabled={selectedIndex <= 0}
                    onClick={() => {
                      setConfirmRemoveId(null);
                      setSelectedCheckInId(filteredEntries[selectedIndex - 1].id);
                    }}
                    aria-label="Previous check-in"
                    className="w-10 h-10 rounded-full bg-black/55 text-white flex items-center justify-center absolute left-2.5 top-1/2 -translate-y-1/2 hover:bg-black/75 disabled:opacity-25 transition-opacity"
                  >
                    <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={selectedIndex < 0 || selectedIndex >= filteredEntries.length - 1}
                    onClick={() => {
                      setConfirmRemoveId(null);
                      setSelectedCheckInId(filteredEntries[selectedIndex + 1].id);
                    }}
                    aria-label="Next check-in"
                    className="w-10 h-10 rounded-full bg-black/55 text-white flex items-center justify-center absolute right-2.5 top-1/2 -translate-y-1/2 hover:bg-black/75 disabled:opacity-25 transition-opacity"
                  >
                    <ChevronRight className="w-5 h-5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  const targetId = selectedCheckIn.id;
                  closeDetailModal();
                  handleOpenPhotoPicker(targetId);
                }}
                className="w-full min-h-[44px] rounded-full bg-primary text-on-primary py-3 font-label text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-secondary active:scale-[0.98] transition-all"
              >
                <Camera className="w-4 h-4" aria-hidden="true" />
                <span>{selectedCheckIn.photoDataUrl ? 'Replace photo' : 'Upload photo'}</span>
              </button>

              {sortedDesc.length >= 2 && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleSetCompareSlot('before', selectedCheckIn.id)}
                    className="min-h-[44px] rounded-full border border-outline-variant bg-surface px-3 font-label text-xs sm:text-sm font-semibold text-on-surface hover:bg-surface-container-low transition-colors"
                  >
                    Set as Before
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetCompareSlot('after', selectedCheckIn.id)}
                    className="min-h-[44px] rounded-full border border-outline-variant bg-surface px-3 font-label text-xs sm:text-sm font-semibold text-on-surface hover:bg-surface-container-low transition-colors"
                  >
                    Set as After
                  </button>
                </div>
              )}

              <div className="flex items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => handleShare(selectedCheckIn)}
                  className="flex-1 min-h-[44px] rounded-full border border-outline-variant bg-surface-container-low px-4 font-label text-sm font-semibold text-on-surface inline-flex items-center justify-center gap-1.5 hover:bg-surface-container transition-colors"
                >
                  <Share className="w-4 h-4" aria-hidden="true" />
                  <span>Share</span>
                </button>

                {selectedCheckIn.photoDataUrl &&
                  (confirmRemoveId === selectedCheckIn.id ? (
                    <div className="flex-1 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          removeWeightPhoto(selectedCheckIn.id);
                          closeDetailModal();
                        }}
                        className="flex-1 min-h-[44px] rounded-full bg-brand-coral text-white px-3 font-label text-xs font-semibold hover:opacity-90 transition-opacity"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveId(null)}
                        className="min-h-[44px] rounded-full border border-outline-variant px-3 font-label text-xs font-semibold text-on-surface-variant hover:text-on-surface"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRemoveId(selectedCheckIn.id)}
                      className="flex-1 min-h-[44px] rounded-full border border-outline-variant bg-surface px-4 font-label text-sm font-semibold text-brand-coral inline-flex items-center justify-center gap-1.5 hover:bg-brand-coral/5 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
