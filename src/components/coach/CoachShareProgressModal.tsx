import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  MoreHorizontal,
  X,
} from 'lucide-react';
import type { CoachClient } from '../../types/coach';
import { CalothrixLogo } from '../Icons';

interface CoachShareProgressModalProps {
  open: boolean;
  client: CoachClient;
  coachName: string;
  onClose: () => void;
  onShowToast: (msg: string) => void;
}

export function CoachShareProgressModal({
  open,
  client,
  coachName,
  onClose,
  onShowToast,
}: CoachShareProgressModalProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [caption, setCaption] = useState('Branded with Calothrix · Ready to share client progress');

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  const metrics = useMemo(() => {
    const startKg =
      client.startWeightKg ??
      client.weightHistory7d[0]?.weightKg ??
      client.currentWeightKg;
    const deltaKg = Number((client.currentWeightKg - startKg).toFixed(1));
    const totalNeeded = Math.abs(startKg - client.targetWeightKg);
    const achieved = Math.abs(client.currentWeightKg - startKg);
    const pctToGoal =
      totalNeeded > 0.1
        ? Math.min(100, Math.max(8, Math.round((achieved / totalNeeded) * 100)))
        : 100;
    const workoutsDone = client.days7.filter((d) => Boolean(d.workout)).length;
    const plannedWorkouts = Math.max(
      1,
      client.weeklySchedule.filter((s) => !s.isRest).length
    );
    const macroDaysHit = client.days7.filter((d) =>
      d.meals.some((m) => m.kcal > 0)
    ).length;

    return {
      startKg,
      deltaKg,
      deltaLabel: `${deltaKg > 0 ? '+' : ''}${deltaKg.toFixed(1)} kg`,
      pctToGoal,
      workoutsDone,
      plannedWorkouts,
      macroDaysHit,
    };
  }, [client]);

  if (!open) return null;

  const photos = client.progressPhotos ?? [];
  const beforePhoto = photos[0];
  const afterPhoto = photos[1] ?? photos[0];
  const weekText = client.weekLabel || 'Week 4';
  const totalWeeks = client.totalWeeks || 12;

  const flashCaption = (text: string) => {
    setCaption(text);
    window.setTimeout(() => {
      setCaption('Branded with Calothrix · Ready to share client progress');
    }, 2200);
  };

  const shareSummaryText = `${client.name} · ${weekText} of ${totalWeeks} with Coach ${coachName} on Calothrix — ${metrics.deltaLabel} (${metrics.pctToGoal}% to goal) · Workouts ${metrics.workoutsDone}/${metrics.plannedWorkouts}`;

  const handleCopy = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareSummaryText).catch(() => {});
    }
    flashCaption('Progress summary copied — ready to paste');
    onShowToast('Copied progress card summary');
  };

  const handleDownloadCard = () => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 720;
      canvas.height = 900;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#F2F5F8';
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(36, 36, canvas.width - 72, canvas.height - 72);

        // Calothrix 3-color logo accent bar (green / coral / sky)
        ctx.fillStyle = '#15803D';
        ctx.fillRect(36, 36, 216, 10);
        ctx.fillStyle = '#FC7059';
        ctx.fillRect(252, 36, 216, 10);
        ctx.fillStyle = '#54BEF7';
        ctx.fillRect(468, 36, 216, 10);

        ctx.fillStyle = '#141619';
        ctx.font = '700 28px sans-serif';
        ctx.fillText('CALOTHRIX', 72, 110);

        ctx.fillStyle = '#141619';
        ctx.font = '700 46px sans-serif';
        ctx.fillText(client.name, 72, 195);

        ctx.fillStyle = '#525660';
        ctx.font = '600 24px sans-serif';
        ctx.fillText(`${weekText} of ${totalWeeks} · ${client.goalLabel}`, 72, 240);

        ctx.fillStyle = '#1E2025';
        ctx.font = '700 92px sans-serif';
        ctx.fillText(metrics.deltaLabel, 72, 395);

        ctx.fillStyle = '#15803D';
        ctx.font = '700 50px sans-serif';
        ctx.fillText(`${metrics.pctToGoal}% to goal`, 72, 475);

        ctx.fillStyle = '#525660';
        ctx.font = '500 26px sans-serif';
        ctx.fillText(
          `Workouts: ${metrics.workoutsDone}/${metrics.plannedWorkouts}  ·  Macros logged: ${metrics.macroDaysHit}/7 days`,
          72,
          575
        );

        ctx.fillStyle = '#141619';
        ctx.font = '600 24px sans-serif';
        ctx.fillText(`Coach ${coachName}`, 72, 815);

        const link = document.createElement('a');
        link.download = `calothrix-${client.name.toLowerCase().replace(/\s+/g, '-')}-progress.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();
      }
    } catch {
      // Canvas download fallback
    }
    flashCaption('Saved branded progress card image');
    onShowToast('Saved progress card PNG');
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${client.name} — Calothrix Progress`,
          text: shareSummaryText,
        });
        flashCaption('Shared via device share sheet');
        return;
      } catch {
        // User cancelled or unsupported; fallback to copy
      }
    }
    handleCopy();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share client progress"
      className="fixed inset-0 z-50 bg-surface-page text-on-surface flex flex-col overflow-y-auto"
    >
      <div className="w-full max-w-md mx-auto flex-1 flex flex-col px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
        {/* Top Header */}
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share screen"
            className="w-11 h-11 rounded-full bg-surface border border-outline-variant/80 shadow-[0_1px_3px_rgba(20,22,25,0.04)] text-on-surface flex items-center justify-center hover:bg-surface-container-low active:scale-95 transition-all"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
          <h1 className="font-headline text-[17px] font-bold tracking-tight text-on-surface">
            Share progress
          </h1>
          <span className="w-11" aria-hidden="true" />
        </header>

        {/* Main Centered Content */}
        <main className="flex-1 flex flex-col items-center justify-center gap-6 py-6">
          {/* Card Carousel Row */}
          <div className="w-full flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setSlideIdx((prev) => (prev + 2) % 3)}
              aria-label="Previous share layout"
              className="w-10 h-10 rounded-full bg-surface border border-outline-variant/80 text-on-surface flex items-center justify-center shrink-0 hover:bg-surface-container-low active:scale-95 transition-all"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>

            <div className="w-full max-w-[292px] rounded-3xl bg-surface border border-outline-variant/80 p-4 flex flex-col justify-between text-on-surface select-none shadow-[0_8px_24px_rgba(20,22,25,0.08)]">
              {/* Calothrix 3-ring accent bar */}
              <div className="grid grid-cols-3 gap-1 mb-3" aria-hidden="true">
                <span className="h-1 rounded-full bg-brand-green" />
                <span className="h-1 rounded-full bg-brand-coral" />
                <span className="h-1 rounded-full bg-brand-sky" />
              </div>

              {/* Slide 0: Before & After Transformation Photos */}
              {slideIdx === 0 && (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-[11px] font-semibold tracking-wider uppercase text-on-surface-variant truncate">
                      {client.name} · {weekText}
                    </span>
                    <span className="font-mono text-xs font-bold text-brand-green tabular-nums shrink-0">
                      {metrics.deltaLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-2xl overflow-hidden bg-surface-container-low border border-outline-variant/80 flex flex-col">
                      {beforePhoto ? (
                        <img
                          src={beforePhoto.imageUrl}
                          alt={`${client.name} ${beforePhoto.label}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-32 object-cover"
                        />
                      ) : (
                        <div className="w-full h-32 flex items-center justify-center bg-surface-container font-headline text-2xl font-bold text-on-surface-variant">
                          {client.initials}
                        </div>
                      )}
                      <div className="px-2 py-1.5 flex items-center justify-between text-[11px]">
                        <span className="font-label text-on-surface-variant">
                          {beforePhoto?.label || 'Start'}
                        </span>
                        <span className="font-mono text-on-surface tabular-nums">
                          {(beforePhoto?.weightKg ?? metrics.startKg).toFixed(1)} kg
                        </span>
                      </div>
                    </div>

                    <div className="rounded-2xl overflow-hidden bg-surface-container-low border border-outline-variant/80 flex flex-col">
                      {afterPhoto ? (
                        <img
                          src={afterPhoto.imageUrl}
                          alt={`${client.name} ${afterPhoto.label}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-32 object-cover"
                        />
                      ) : (
                        <div className="w-full h-32 flex items-center justify-center bg-primary/10 font-headline text-2xl font-bold text-primary">
                          {client.initials}
                        </div>
                      )}
                      <div className="px-2 py-1.5 flex items-center justify-between text-[11px]">
                        <span className="font-label font-semibold text-on-surface">
                          {afterPhoto?.label || weekText}
                        </span>
                        <span className="font-mono font-semibold text-brand-green tabular-nums">
                          {client.currentWeightKg.toFixed(1)} kg
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-outline-variant/70 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-headline text-[13px] font-bold tracking-tight text-on-surface">
                      <CalothrixLogo className="w-4 h-4" />
                      <span>Calothrix</span>
                    </span>
                    <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                      Coach {coachName}
                    </span>
                  </div>
                </div>
              )}

              {/* Slide 1: Progress & Adherence Stats */}
              {slideIdx === 1 && (
                <div className="flex flex-col gap-4">
                  <p className="font-label text-[11px] font-semibold tracking-wider uppercase text-on-surface-variant truncate">
                    {client.goalLabel.split('·')[0].trim()} · {weekText} OF {totalWeeks}
                  </p>

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-col">
                      <span className="font-headline text-[32px] leading-none font-bold tracking-tight text-on-surface tabular-nums">
                        {metrics.deltaKg > 0 ? '+' : ''}
                        {metrics.deltaKg.toFixed(1)}
                      </span>
                      <span className="font-label text-[10px] font-semibold tracking-wider uppercase text-on-surface-variant mt-1.5">
                        KG {metrics.deltaKg <= 0 ? 'LOST' : 'GAINED'}
                      </span>
                    </div>

                    <span className="w-px h-11 bg-outline-variant shrink-0" aria-hidden="true" />

                    <div className="flex flex-col">
                      <span className="font-headline text-[32px] leading-none font-bold tracking-tight text-brand-green tabular-nums">
                        {metrics.pctToGoal}%
                      </span>
                      <span className="font-label text-[10px] font-semibold tracking-wider uppercase text-on-surface-variant mt-1.5">
                        TO GOAL
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-outline-variant/70 text-[11px] tabular-nums">
                    <span className="font-label text-on-surface-variant">
                      Workouts · <strong className="text-on-surface">{metrics.workoutsDone}/{metrics.plannedWorkouts}</strong>
                    </span>
                    <span className="font-label text-on-surface-variant text-right">
                      Macros · <strong className="text-on-surface">{metrics.macroDaysHit}/7</strong>
                    </span>
                  </div>

                  <div className="pt-2.5 border-t border-outline-variant/70 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-headline text-[13px] font-bold tracking-tight text-on-surface">
                      <CalothrixLogo className="w-4 h-4" />
                      <span>Calothrix</span>
                    </span>
                    <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                      Coach {coachName}
                    </span>
                  </div>
                </div>
              )}

              {/* Slide 2: Milestone Spotlight */}
              {slideIdx === 2 && (
                <div className="flex flex-col gap-3">
                  <div className="relative rounded-2xl overflow-hidden bg-surface-container-low border border-outline-variant/80">
                    {afterPhoto ? (
                      <img
                        src={afterPhoto.imageUrl}
                        alt={`${client.name} ${weekText}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-40 object-cover"
                      />
                    ) : (
                      <div className="w-full h-40 flex flex-col items-center justify-center bg-surface-container gap-1">
                        <span className="font-headline text-3xl font-bold text-primary">
                          {metrics.pctToGoal}%
                        </span>
                        <span className="font-label text-xs text-on-surface-variant">Goal milestone</span>
                      </div>
                    )}
                    <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-primary text-on-primary font-label text-[11px] font-semibold shadow-sm">
                      {weekText} Check-in
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-headline text-[18px] font-bold text-on-surface truncate">
                      {client.name}
                    </span>
                    <span className="font-mono text-[13px] font-semibold text-brand-green tabular-nums shrink-0">
                      {client.currentWeightKg.toFixed(1)} kg
                    </span>
                  </div>

                  <div className="pt-2.5 border-t border-outline-variant/70 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-headline text-[13px] font-bold tracking-tight text-on-surface">
                      <CalothrixLogo className="w-4 h-4" />
                      <span>Calothrix</span>
                    </span>
                    <span className="font-label text-[11px] font-medium text-on-surface-variant truncate">
                      Coach {coachName}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSlideIdx((prev) => (prev + 1) % 3)}
              aria-label="Next share layout"
              className="w-10 h-10 rounded-full bg-surface border border-outline-variant/80 text-on-surface flex items-center justify-center shrink-0 hover:bg-surface-container-low active:scale-95 transition-all"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Slide Dots */}
          <div className="flex items-center justify-center gap-2" role="tablist" aria-label="Share card layout">
            {[0, 1, 2].map((idx) => (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={slideIdx === idx}
                aria-label={`Layout ${idx + 1}`}
                onClick={() => setSlideIdx(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  slideIdx === idx ? 'w-5 bg-primary' : 'w-2 bg-outline-variant hover:bg-on-surface-variant'
                }`}
              />
            ))}
          </div>

          {/* Action Buttons + Caption */}
          <div className="flex flex-col items-center gap-3.5 w-full">
            <div className="flex items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={handleNativeShare}
                aria-label="Share to Instagram Story"
                className="w-12 h-12 rounded-full border border-outline-variant/80 bg-surface text-on-surface flex items-center justify-center shadow-[0_1px_3px_rgba(20,22,25,0.04)] hover:bg-surface-container-low active:scale-95 transition-all"
              >
                <svg
                  className="w-5 h-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.85"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
                  <circle cx="12" cy="12" r="4.2" />
                  <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                </svg>
              </button>

              <button
                type="button"
                onClick={handleDownloadCard}
                aria-label="Save progress image"
                className="w-12 h-12 rounded-full border border-outline-variant/80 bg-surface text-on-surface flex items-center justify-center shadow-[0_1px_3px_rgba(20,22,25,0.04)] hover:bg-surface-container-low active:scale-95 transition-all"
              >
                <Download className="w-5 h-5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={handleCopy}
                aria-label="Copy share summary"
                className="w-12 h-12 rounded-full border border-outline-variant/80 bg-surface text-on-surface flex items-center justify-center shadow-[0_1px_3px_rgba(20,22,25,0.04)] hover:bg-surface-container-low active:scale-95 transition-all"
              >
                <Copy className="w-[19px] h-[19px]" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={handleNativeShare}
                aria-label="More share options"
                className="w-12 h-12 rounded-full border border-outline-variant/80 bg-surface text-on-surface flex items-center justify-center shadow-[0_1px_3px_rgba(20,22,25,0.04)] hover:bg-surface-container-low active:scale-95 transition-all"
              >
                <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <p className="font-body text-xs text-on-surface-variant text-center min-h-4">{caption}</p>
          </div>
        </main>
      </div>
    </div>
  );
}
