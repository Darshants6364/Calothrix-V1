import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Loader2,
  MoreHorizontal,
  Share,
  X,
} from 'lucide-react';
import type { CoachClient } from '../../types/coach';
import { CalothrixLogo } from '../Icons';
import {
  blobToDataUrl,
  canShareImageFile,
  isAndroidDevice,
  isIosDevice,
  saveImageToGallery,
  triggerBlobDownload,
} from '../../utils/saveImage';

interface CoachShareProgressModalProps {
  open: boolean;
  client: CoachClient;
  coachName: string;
  onClose: () => void;
  onShowToast: (msg: string) => void;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;
  if (!imgW || !imgH) return;
  const scale = Math.max(w / imgW, h / imgH);
  const drawW = imgW * scale;
  const drawH = imgH * scale;
  const offsetX = x + (w - drawW) / 2;
  const offsetY = y + (h - drawH) / 2;
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

function truncateText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let clipped = text;
  while (clipped.length > 1 && ctx.measureText(`${clipped}…`).width > maxWidth) {
    clipped = clipped.slice(0, -1);
  }
  return `${clipped}…`;
}

function loadImageSafe(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.decoding = 'async';
    try {
      const isDataOrBlob = src.startsWith('data:') || src.startsWith('blob:');
      if (!isDataOrBlob) {
        const parsed = new URL(src, window.location.href);
        if (parsed.origin !== window.location.origin) {
          img.crossOrigin = 'anonymous';
        }
      }
    } catch {
      // Keep default same-origin loading
    }
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  coachName: string
) {
  // Divider
  ctx.fillStyle = '#E2E4E9';
  ctx.fillRect(x, y, w, 2);

  // Calothrix 3-dot emblem
  const logoY = y + 44;
  ctx.fillStyle = '#15803D';
  ctx.beginPath();
  ctx.arc(x + 12, logoY - 2, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FC7059';
  ctx.beginPath();
  ctx.arc(x + 26, logoY - 2, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#54BEF7';
  ctx.beginPath();
  ctx.arc(x + 19, logoY - 12, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#141619';
  ctx.font = '700 32px "Wix Madefor Display", system-ui, -apple-system, sans-serif';
  ctx.fillText('Calothrix', x + 50, logoY - 5);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#525660';
  ctx.font = '500 26px "Instrument Sans", system-ui, -apple-system, sans-serif';
  const coachLabel = truncateText(ctx, `Coach ${coachName}`, w - 260);
  ctx.fillText(coachLabel, x + w, logoY - 5);
}

interface RenderCardParams {
  slideIdx: number;
  client: CoachClient;
  coachName: string;
  weekText: string;
  totalWeeks: number;
  metrics: {
    startKg: number;
    deltaKg: number;
    deltaLabel: string;
    pctToGoal: number;
    workoutsDone: number;
    plannedWorkouts: number;
    macroDaysHit: number;
  };
}

async function renderProgressCardBlob({
  slideIdx,
  client,
  coachName,
  weekText,
  totalWeeks,
  metrics,
}: RenderCardParams): Promise<Blob | null> {
  const photos = client.progressPhotos ?? [];
  const beforePhoto = photos[0];
  const afterPhoto = photos[1] ?? photos[0];

  const [beforeImg, afterImg] = await Promise.all([
    slideIdx === 0 ? loadImageSafe(beforePhoto?.imageUrl) : Promise.resolve(null),
    slideIdx === 0 || slideIdx === 2
      ? loadImageSafe(afterPhoto?.imageUrl)
      : Promise.resolve(null),
  ]);

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Page backdrop
  ctx.fillStyle = '#F2F5F8';
  ctx.fillRect(0, 0, W, H);

  // Subtle card shadow
  const cardX = 64;
  const cardY = 96;
  const cardW = W - cardX * 2;
  const cardH = H - cardY * 2;

  ctx.save();
  ctx.shadowColor = 'rgba(20, 22, 25, 0.08)';
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 18;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 52);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // Crisp card border
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 52);
  ctx.strokeStyle = '#E2E4E9';
  ctx.lineWidth = 3;
  ctx.stroke();

  const innerX = cardX + 60;
  const innerW = cardW - 120;

  // Top 3-color accent bar (green / coral / sky)
  const barY = cardY + 56;
  const barGap = 16;
  const segW = (innerW - barGap * 2) / 3;
  const segColors = ['#15803D', '#FC7059', '#54BEF7'];
  segColors.forEach((color, idx) => {
    drawRoundedRect(ctx, innerX + idx * (segW + barGap), barY, segW, 12, 6);
    ctx.fillStyle = color;
    ctx.fill();
  });

  const footerY = cardY + cardH - 128;

  if (slideIdx === 0) {
    // Slide 0: Before & After Transformation Photos
    const headerY = barY + 62;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#525660';
    ctx.font = '600 28px "Instrument Sans", system-ui, -apple-system, sans-serif';
    const titleStr = truncateText(
      ctx,
      `${client.name.toUpperCase()} · ${weekText.toUpperCase()}`,
      innerW - 190
    );
    ctx.fillText(titleStr, innerX, headerY);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#15803D';
    ctx.font = '700 32px "Source Code Pro", ui-monospace, monospace';
    ctx.fillText(metrics.deltaLabel, innerX + innerW, headerY);

    // Side-by-side photo tiles
    const tileGap = 28;
    const tileW = (innerW - tileGap) / 2;
    const tileY = headerY + 56;
    const tileH = footerY - tileY - 48;
    const imgH = tileH - 86;

    const tiles = [
      {
        img: beforeImg,
        label: beforePhoto?.label || 'Start',
        weight: `${(beforePhoto?.weightKg ?? metrics.startKg).toFixed(1)} kg`,
        isAfter: false,
      },
      {
        img: afterImg,
        label: afterPhoto?.label || weekText,
        weight: `${client.currentWeightKg.toFixed(1)} kg`,
        isAfter: true,
      },
    ];

    tiles.forEach((tile, idx) => {
      const tx = innerX + idx * (tileW + tileGap);
      ctx.save();
      drawRoundedRect(ctx, tx, tileY, tileW, tileH, 32);
      ctx.fillStyle = '#F6F7F9';
      ctx.fill();
      ctx.clip();

      if (tile.img) {
        drawImageCover(ctx, tile.img, tx, tileY, tileW, imgH);
      } else {
        ctx.fillStyle = tile.isAfter ? '#E2E4E9' : '#EDEEF2';
        ctx.fillRect(tx, tileY, tileW, imgH);
        ctx.fillStyle = tile.isAfter ? '#1E2025' : '#525660';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = '700 72px "Wix Madefor Display", system-ui, sans-serif';
        ctx.fillText(client.initials, tx + tileW / 2, tileY + imgH / 2);
      }

      // Label row
      const labelY = tileY + imgH + 43;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = tile.isAfter ? '#141619' : '#525660';
      ctx.font = `${tile.isAfter ? 600 : 500} 26px "Instrument Sans", system-ui, sans-serif`;
      ctx.fillText(truncateText(ctx, tile.label, tileW * 0.5), tx + 24, labelY);

      ctx.textAlign = 'right';
      ctx.fillStyle = tile.isAfter ? '#15803D' : '#141619';
      ctx.font = `${tile.isAfter ? 700 : 600} 26px "Source Code Pro", ui-monospace, monospace`;
      ctx.fillText(tile.weight, tx + tileW - 24, labelY);

      ctx.restore();

      drawRoundedRect(ctx, tx, tileY, tileW, tileH, 32);
      ctx.strokeStyle = '#E2E4E9';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    });
  } else if (slideIdx === 1) {
    // Slide 1: Progress & Adherence Stats
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#525660';
    ctx.font = '600 28px "Instrument Sans", system-ui, sans-serif';
    const goalLine = truncateText(
      ctx,
      `${client.goalLabel.split('·')[0].trim().toUpperCase()} · ${weekText.toUpperCase()} OF ${totalWeeks}`,
      innerW
    );
    ctx.fillText(goalLine, innerX, barY + 86);

    ctx.fillStyle = '#141619';
    ctx.font = '700 54px "Wix Madefor Display", system-ui, sans-serif';
    ctx.fillText(truncateText(ctx, client.name, innerW), innerX, barY + 170);

    const midY = cardY + cardH * 0.48;
    const leftCenter = innerX;
    const dividerX = innerX + innerW / 2;

    ctx.textAlign = 'left';
    ctx.fillStyle = '#141619';
    ctx.font = '700 132px "Wix Madefor Display", system-ui, sans-serif';
    const deltaShort = `${metrics.deltaKg > 0 ? '+' : ''}${metrics.deltaKg.toFixed(1)}`;
    ctx.fillText(deltaShort, leftCenter, midY);

    ctx.fillStyle = '#525660';
    ctx.font = '600 26px "Instrument Sans", system-ui, sans-serif';
    ctx.fillText(metrics.deltaKg <= 0 ? 'KG LOST' : 'KG GAINED', leftCenter, midY + 96);

    ctx.fillStyle = '#E2E4E9';
    ctx.fillRect(dividerX - 1.5, midY - 78, 3, 190);

    const rightX = dividerX + 56;
    ctx.fillStyle = '#15803D';
    ctx.font = '700 132px "Wix Madefor Display", system-ui, sans-serif';
    ctx.fillText(`${metrics.pctToGoal}%`, rightX, midY);

    ctx.fillStyle = '#525660';
    ctx.font = '600 26px "Instrument Sans", system-ui, sans-serif';
    ctx.fillText('TO GOAL', rightX, midY + 96);

    // Adherence row
    const statsY = footerY - 84;
    ctx.fillStyle = '#E2E4E9';
    ctx.fillRect(innerX, statsY - 46, innerW, 2);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#525660';
    ctx.font = '500 30px "Instrument Sans", system-ui, sans-serif';
    ctx.fillText(`Workouts · ${metrics.workoutsDone}/${metrics.plannedWorkouts}`, innerX, statsY);

    ctx.textAlign = 'right';
    ctx.fillText(`Macros · ${metrics.macroDaysHit}/7 days`, innerX + innerW, statsY);
  } else {
    // Slide 2: Milestone Spotlight
    const photoY = barY + 56;
    const photoH = footerY - photoY - 148;

    ctx.save();
    drawRoundedRect(ctx, innerX, photoY, innerW, photoH, 36);
    ctx.fillStyle = '#F6F7F9';
    ctx.fill();
    ctx.clip();

    if (afterImg) {
      drawImageCover(ctx, afterImg, innerX, photoY, innerW, photoH);
    } else {
      ctx.fillStyle = '#EDEEF2';
      ctx.fillRect(innerX, photoY, innerW, photoH);
      ctx.fillStyle = '#1E2025';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 112px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(`${metrics.pctToGoal}%`, innerX + innerW / 2, photoY + photoH / 2 - 20);
      ctx.fillStyle = '#525660';
      ctx.font = '600 32px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('Goal milestone', innerX + innerW / 2, photoY + photoH / 2 + 58);
    }

    // Badge
    const badgeText = `${weekText} Check-in`;
    ctx.font = '600 26px "Instrument Sans", system-ui, sans-serif';
    const badgeW = ctx.measureText(badgeText).width + 48;
    drawRoundedRect(ctx, innerX + 32, photoY + 32, badgeW, 56, 28);
    ctx.fillStyle = '#1E2025';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, innerX + 56, photoY + 60);

    ctx.restore();

    drawRoundedRect(ctx, innerX, photoY, innerW, photoH, 36);
    ctx.strokeStyle = '#E2E4E9';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    const nameY = photoY + photoH + 68;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#141619';
    ctx.font = '700 50px "Wix Madefor Display", system-ui, sans-serif';
    ctx.fillText(truncateText(ctx, client.name, innerW - 220), innerX, nameY);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#15803D';
    ctx.font = '700 36px "Source Code Pro", ui-monospace, monospace';
    ctx.fillText(`${client.currentWeightKg.toFixed(1)} kg`, innerX + innerW, nameY);
  }

  drawFooter(ctx, innerX, footerY, innerW, coachName);

  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    } catch {
      resolve(null);
    }
  });
}

export function CoachShareProgressModal({
  open,
  client,
  coachName,
  onClose,
  onShowToast,
}: CoachShareProgressModalProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [caption, setCaption] = useState(
    'Branded with Calothrix · Ready to share client progress'
  );
  const [isSaving, setIsSaving] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const captionTimerRef = useRef<number | null>(null);
  const cachedBlobRef = useRef<{ key: string; blob: Blob } | null>(null);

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

  const weekText = client.weekLabel || 'Week 4';
  const totalWeeks = client.totalWeeks || 12;
  const filename = `calothrix-${client.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}-progress.png`;
  const cacheKey = `${client.id}-${slideIdx}-${client.currentWeightKg}-${weekText}-${coachName}-${(
    client.progressPhotos ?? []
  )
    .map((p) => p.imageUrl)
    .join('|')}`;

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (previewUrl) {
          setPreviewUrl(null);
        } else {
          onClose();
        }
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [open, onClose, previewUrl]);

  useEffect(() => {
    return () => {
      if (captionTimerRef.current !== null) {
        window.clearTimeout(captionTimerRef.current);
      }
    };
  }, []);

  // Pre-render the active slide PNG so iOS Safari's navigator.share() stays
  // strictly within the user tap gesture (avoids NotAllowedError).
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    renderProgressCardBlob({
      slideIdx,
      client,
      coachName,
      weekText,
      totalWeeks,
      metrics,
    })
      .then((blob) => {
        if (!cancelled && blob) {
          cachedBlobRef.current = { key: cacheKey, blob };
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, slideIdx, client, coachName, weekText, totalWeeks, metrics, cacheKey]);

  const flashCaption = useCallback((text: string) => {
    setCaption(text);
    if (captionTimerRef.current !== null) {
      window.clearTimeout(captionTimerRef.current);
    }
    captionTimerRef.current = window.setTimeout(() => {
      setCaption('Branded with Calothrix · Ready to share client progress');
    }, 2600);
  }, []);

  if (!open) return null;

  const photos = client.progressPhotos ?? [];
  const beforePhoto = photos[0];
  const afterPhoto = photos[1] ?? photos[0];

  const shareSummaryText = `${client.name} · ${weekText} of ${totalWeeks} with Coach ${coachName} on Calothrix — ${metrics.deltaLabel} (${metrics.pctToGoal}% to goal) · Workouts ${metrics.workoutsDone}/${metrics.plannedWorkouts}`;

  const getCardBlob = async (): Promise<Blob | null> => {
    if (cachedBlobRef.current?.key === cacheKey) {
      return cachedBlobRef.current.blob;
    }
    const blob = await renderProgressCardBlob({
      slideIdx,
      client,
      coachName,
      weekText,
      totalWeeks,
      metrics,
    });
    if (blob) {
      cachedBlobRef.current = { key: cacheKey, blob };
    }
    return blob;
  };

  const handleCopy = () => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(shareSummaryText).catch(() => {});
    }
    flashCaption('Progress summary copied — ready to paste');
    onShowToast('Copied progress card summary');
  };

  const handleDownloadCard = async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      // Use cached blob synchronously if ready so iOS preserves user activation
      const syncBlob =
        cachedBlobRef.current?.key === cacheKey ? cachedBlobRef.current.blob : null;
      const blob = syncBlob ?? (await getCardBlob());
      if (!blob) {
        flashCaption('Could not generate image — please try again');
        onShowToast('Could not generate progress image');
        return;
      }

      const result = await saveImageToGallery(
        blob,
        filename,
        `${client.name} — Calothrix Progress`
      );

      if (result === 'shared') {
        flashCaption('Tap "Save Image" in share sheet to save to Photos');
        onShowToast('Ready to save to Photos');
      } else if (result === 'downloaded') {
        const msg = isAndroidDevice()
          ? 'Saved to Gallery / Downloads'
          : 'Progress image saved as PNG';
        flashCaption(msg);
        onShowToast(msg);
      } else if (result === 'preview') {
        const dataUrl = await blobToDataUrl(blob);
        setPreviewUrl(dataUrl);
        flashCaption('Long-press the image to save to Photos');
      }
      // If 'cancelled', stay silent.
    } catch {
      flashCaption('Could not save image — please try again');
      onShowToast('Could not save progress image');
    } finally {
      setIsSaving(false);
    }
  };

  const handleNativeShare = async () => {
    try {
      const syncBlob =
        cachedBlobRef.current?.key === cacheKey ? cachedBlobRef.current.blob : null;
      const blob = syncBlob ?? (await getCardBlob());
      if (blob) {
        const file = new File([blob], filename, { type: 'image/png' });
        if (canShareImageFile(file)) {
          await navigator.share({
            title: `${client.name} — Calothrix Progress`,
            text: shareSummaryText,
            files: [file],
          });
          flashCaption('Shared progress image');
          return;
        }
      }
      if (typeof navigator.share === 'function') {
        await navigator.share({
          title: `${client.name} — Calothrix Progress`,
          text: shareSummaryText,
        });
        flashCaption('Shared via device share sheet');
        return;
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
    }
    handleCopy();
  };

  const handlePreviewDirectDownload = () => {
    const blob = cachedBlobRef.current?.key === cacheKey ? cachedBlobRef.current.blob : null;
    if (blob && triggerBlobDownload(blob, filename)) {
      onShowToast('Downloaded progress image');
    }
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
                      Workouts ·{' '}
                      <strong className="text-on-surface">
                        {metrics.workoutsDone}/{metrics.plannedWorkouts}
                      </strong>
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
                        <span className="font-label text-xs text-on-surface-variant">
                          Goal milestone
                        </span>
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
          <div
            className="flex items-center justify-center gap-2"
            role="tablist"
            aria-label="Share card layout"
          >
            {[0, 1, 2].map((idx) => (
              <button
                key={idx}
                type="button"
                role="tab"
                aria-selected={slideIdx === idx}
                aria-label={`Layout ${idx + 1}`}
                onClick={() => setSlideIdx(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  slideIdx === idx
                    ? 'w-5 bg-primary'
                    : 'w-2 bg-outline-variant hover:bg-on-surface-variant'
                }`}
              />
            ))}
          </div>

          {/* Action Buttons + Caption */}
          <div className="flex flex-col items-center gap-3.5 w-full">
            <div className="flex items-center justify-center gap-3.5">
              <button
                type="button"
                onClick={() => void handleNativeShare()}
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
                onClick={() => void handleDownloadCard()}
                disabled={isSaving}
                aria-label="Save progress image"
                className="w-12 h-12 rounded-full border border-outline-variant/80 bg-surface text-on-surface flex items-center justify-center shadow-[0_1px_3px_rgba(20,22,25,0.04)] hover:bg-surface-container-low active:scale-95 transition-all disabled:opacity-60"
              >
                {isSaving ? (
                  <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                ) : (
                  <Download className="w-5 h-5" aria-hidden="true" />
                )}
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
                onClick={() => void handleNativeShare()}
                aria-label="More share options"
                className="w-12 h-12 rounded-full border border-outline-variant/80 bg-surface text-on-surface flex items-center justify-center shadow-[0_1px_3px_rgba(20,22,25,0.04)] hover:bg-surface-container-low active:scale-95 transition-all"
              >
                <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <p className="font-body text-xs text-on-surface-variant text-center min-h-4">
              {caption}
            </p>
          </div>
        </main>
      </div>

      {/* Long-Press Save Fallback Sheet (iOS / WebViews blocking direct download) */}
      {previewUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Save progress image preview"
          onClick={() => setPreviewUrl(null)}
          className="fixed inset-0 z-60 bg-on-surface/75 backdrop-blur-xs flex items-center justify-center p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-surface p-4 flex flex-col gap-3 border border-outline-variant shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col">
                <span className="font-headline text-[16px] font-bold text-on-surface">
                  Save to {isIosDevice() ? 'Photos' : 'Gallery'}
                </span>
                <span className="font-body text-xs text-on-surface-variant">
                  Press and hold the image to save directly
                </span>
              </div>
              <button
                type="button"
                aria-label="Close save preview"
                onClick={() => setPreviewUrl(null)}
                className="w-9 h-9 rounded-full bg-surface-container-low border border-outline-variant flex items-center justify-center text-on-surface"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden border border-outline-variant bg-surface-page">
              <img
                src={previewUrl}
                alt={`${client.name} progress card`}
                className="w-full h-auto block"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="min-h-11 rounded-full bg-primary text-on-primary font-label text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Share className="w-4 h-4" aria-hidden="true" />
                <span>Share Sheet</span>
              </button>
              <button
                type="button"
                onClick={handlePreviewDirectDownload}
                className="min-h-11 rounded-full bg-surface-container-low border border-outline-variant text-on-surface font-label text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Download File</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
