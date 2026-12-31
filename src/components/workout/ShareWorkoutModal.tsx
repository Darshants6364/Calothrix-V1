import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Flame,
  MoreHorizontal,
  Share,
  X,
} from 'lucide-react';
import {
  blobToDataUrl,
  isIosDevice,
  isNativeMobileWebView,
  saveImageToGallery,
  triggerBlobDownload,
} from '../../utils/saveImage';
import { copyTextToClipboard } from '../../utils/clipboard';
import { formatWeight, type WeightUnit } from '../../utils/units';
import { useAndroidBackHandler } from '../../context/CalothrixContext';

interface ShareWorkoutModalProps {
  focusHeadline: string;
  dateLabel: string;
  caloriesBurned: number;
  durationDisplay: string;
  totalVolumeKg: number;
  weightUnit?: WeightUnit;
  exercisesCount: number;
  setsCount: number;
  onClose: () => void;
}

const SHARE_SLIDE_COUNT = 4;

export function ShareWorkoutModal({
  focusHeadline,
  dateLabel,
  caloriesBurned,
  durationDisplay,
  totalVolumeKg,
  weightUnit = 'kg',
  exercisesCount,
  setsCount,
  onClose,
}: ShareWorkoutModalProps) {
  const [shareSlideIdx, setShareSlideIdx] = useState(0);
  const [shareCaption, setShareCaption] = useState(
    'Saves as a transparent PNG · drop it on any photo'
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const shareCaptionTimerRef = useRef<number | null>(null);
  const previewBlobRef = useRef<Blob | null>(null);

  useAndroidBackHandler(
    true,
    () => {
      if (previewUrl) {
        setPreviewUrl(null);
      } else {
        onClose();
      }
      return true;
    },
    10
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (previewUrl) {
          setPreviewUrl(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (shareCaptionTimerRef.current) {
        window.clearTimeout(shareCaptionTimerRef.current);
      }
    };
  }, [onClose, previewUrl]);

  const flashShareCaption = (msg: string) => {
    setShareCaption(msg);
    if (shareCaptionTimerRef.current) {
      window.clearTimeout(shareCaptionTimerRef.current);
    }
    shareCaptionTimerRef.current = window.setTimeout(() => {
      setShareCaption('Saves as a transparent PNG · drop it on any photo');
    }, 1800);
  };

  const renderStickerCanvasBlob = async (
    slideIdx: number
  ): Promise<Blob | null> => {
    const size = 1080;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'top';

    const pad = 96;
    const center = size / 2;

    if (slideIdx === 0) {
      // Slide 0: Side-by-side Calories & Duration with Calothrix tightly below
      // Left: Calories
      ctx.textAlign = 'center';
      ctx.globalAlpha = 1;
      ctx.font = '700 124px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(`${caloriesBurned}`, 285, 385);
      ctx.globalAlpha = 0.78;
      ctx.font = '600 36px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('KCAL · CALORIES', 285, 530);

      // Center vertical hairline
      ctx.globalAlpha = 0.25;
      ctx.fillRect(center - 1.5, 380, 3, 195);

      // Right: Duration
      ctx.globalAlpha = 1;
      ctx.font = '700 124px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(durationDisplay, 795, 385);
      ctx.globalAlpha = 0.78;
      ctx.font = '600 36px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('DURATION', 795, 530);

      // Brand wordmark tightly below stats
      ctx.globalAlpha = 1;
      ctx.font = '700 54px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', center, 655);
    } else if (slideIdx === 1) {
      // Slide 1: Strava Vertical Stack — Calories & Duration with Calothrix tightly below
      ctx.textAlign = 'center';

      // Calories
      ctx.globalAlpha = 1;
      ctx.font = '700 128px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(`${caloriesBurned} kcal`, center, 200);
      ctx.globalAlpha = 0.72;
      ctx.font = '600 34px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('CALORIES', center, 340);

      // Subtle divider
      ctx.globalAlpha = 0.25;
      ctx.fillRect(pad + 140, 435, size - (pad + 140) * 2, 3);

      // Duration
      ctx.globalAlpha = 1;
      ctx.font = '700 128px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(durationDisplay, center, 490);
      ctx.globalAlpha = 0.72;
      ctx.font = '600 34px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('DURATION', center, 630);

      // Calothrix + summary tightly below
      ctx.globalAlpha = 1;
      ctx.font = '700 52px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', center, 735);

      ctx.globalAlpha = 0.78;
      ctx.font = '500 36px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(
        `${exercisesCount} ${exercisesCount === 1 ? 'exercise' : 'exercises'} · ${setsCount} sets`,
        center,
        808
      );
    } else if (slideIdx === 2) {
      // Slide 2: Strava Left-Aligned Bold Stat Ticker — Calothrix tightly below
      ctx.textAlign = 'left';

      ctx.globalAlpha = 0.7;
      ctx.font = '600 32px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('CALORIES', pad, 175);
      ctx.globalAlpha = 1;
      ctx.font = '700 112px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(`${caloriesBurned} kcal`, pad, 219);

      ctx.globalAlpha = 0.7;
      ctx.font = '600 32px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('DURATION', pad, 375);
      ctx.globalAlpha = 1;
      ctx.font = '700 112px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(durationDisplay, pad, 419);

      ctx.globalAlpha = 0.7;
      ctx.font = '600 32px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('VOLUME', pad, 575);
      ctx.globalAlpha = 1;
      ctx.font = '700 88px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(formatWeight(totalVolumeKg, weightUnit, 0), pad, 619);

      ctx.globalAlpha = 1;
      ctx.font = '700 54px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', pad, 775);
    } else {
      // Slide 3: Strava Horizontal Stat Strip + Calothrix tightly below
      ctx.textAlign = 'center';

      ctx.globalAlpha = 0.25;
      ctx.fillRect(pad, 350, size - pad * 2, 3);
      ctx.fillRect(pad, 610, size - pad * 2, 3);

      ctx.globalAlpha = 1;
      ctx.font = '700 100px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(`${caloriesBurned} kcal`, 310, 405);
      ctx.fillText(durationDisplay, 770, 405);

      ctx.globalAlpha = 0.72;
      ctx.font = '600 32px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('CALORIES', 310, 528);
      ctx.fillText('DURATION', 770, 528);

      ctx.globalAlpha = 0.25;
      ctx.fillRect(center - 1.5, 405, 3, 155);

      ctx.globalAlpha = 1;
      ctx.font = '700 62px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', center, 675);
    }

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  };

  const handleDownloadSticker = async () => {
    const blob = await renderStickerCanvasBlob(shareSlideIdx);
    if (!blob) {
      flashShareCaption('Could not create image right now');
      return;
    }
    const filename = `calothrix-${focusHeadline.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    const result = await saveImageToGallery(blob, filename, `Calothrix — ${focusHeadline}`);
    if (result === 'shared') {
      flashShareCaption('Share sheet opened — tap Save Image');
    } else if (result === 'downloaded') {
      flashShareCaption('Saved transparent PNG');
    } else if (result === 'preview') {
      previewBlobRef.current = blob;
      try {
        const dataUrl = await blobToDataUrl(blob);
        setPreviewUrl(dataUrl);
        flashShareCaption('Long-press the image to save to Photos');
      } catch {
        flashShareCaption('Could not save image — try More Share');
      }
    } else if (result === 'cancelled') {
      setShareCaption('Saves as a transparent PNG · drop it on any photo');
    } else {
      flashShareCaption('Could not save image — try More Share');
    }
  };

  const handleCopySticker = async () => {
    const volumeText = formatWeight(totalVolumeKg, weightUnit, 0);
    const summaryText = `Calothrix · ${focusHeadline} (${dateLabel}) — ${caloriesBurned} kcal · ${durationDisplay} · ${volumeText} volume`;
    let copiedImage = false;
    let copiedText = false;
    try {
      const blob = await renderStickerCanvasBlob(shareSlideIdx);
      if (blob && navigator.clipboard && 'ClipboardItem' in window) {
        const ItemCtor = window.ClipboardItem;
        await navigator.clipboard.write([new ItemCtor({ 'image/png': blob })]);
        copiedImage = true;
      } else {
        copiedText = await copyTextToClipboard(summaryText);
      }
    } catch {
      copiedText = await copyTextToClipboard(summaryText);
    }
    if (copiedImage) {
      flashShareCaption('Sticker copied — paste onto your story');
    } else if (copiedText) {
      flashShareCaption('Summary copied to clipboard');
    } else {
      flashShareCaption('Could not copy — try Save Image');
    }
  };

  const handleMoreShare = async () => {
    const volumeText = formatWeight(totalVolumeKg, weightUnit, 0);
    const summaryText = `Calothrix · ${focusHeadline} (${dateLabel}) — ${caloriesBurned} kcal · ${durationDisplay} · ${volumeText} volume`;
    flashShareCaption('Opening share sheet…');
    try {
      const blob = await renderStickerCanvasBlob(shareSlideIdx);
      if (blob && navigator.share) {
        const file = new File([blob], 'calothrix-workout.png', {
          type: 'image/png',
        });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({
            title: `Calothrix — ${focusHeadline}`,
            files: [file],
          });
          return;
        }
      }
      if (navigator.share) {
        await navigator.share({
          title: `Calothrix — ${focusHeadline}`,
          text: summaryText,
        });
        return;
      }
      const copied = await copyTextToClipboard(summaryText);
      flashShareCaption(copied ? 'Summary copied to clipboard' : 'Could not share — try Save Image');
    } catch {
      // User dismissed native share sheet
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#141619] text-white flex flex-col overflow-y-auto overflow-x-clip">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-lg mx-auto flex flex-col px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {/* Top Header */}
        <header className="flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share screen"
            className="w-11 h-11 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/15 active:scale-95 transition-all"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
          <h1 className="font-headline text-[17px] font-bold tracking-tight text-white">
            Share workout
          </h1>
          <span className="w-11" aria-hidden="true" />
        </header>

        {/* Main Centered Content */}
        <main className="flex-1 flex flex-col items-center justify-center gap-7 py-6">
          <div className="w-full flex flex-col items-center gap-4">
            {/* Sticker Carousel Row */}
            <div className="w-full flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setShareSlideIdx(
                    (prev) => (prev - 1 + SHARE_SLIDE_COUNT) % SHARE_SLIDE_COUNT
                  )
                }
                aria-label="Previous sticker layout"
                className="w-11 h-11 rounded-full bg-white/10 text-white flex items-center justify-center shrink-0 hover:bg-white/20 active:scale-95 transition-all"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>

              {/* Transparent Sticker Box */}
              <div className="w-full max-w-[min(274px,calc(100vw-8.5rem))] aspect-square rounded-[20px] checkerboard-dark p-4 sm:p-5 flex flex-col justify-between text-white select-none">
                {/* Format 1: Side-by-side Calories & Duration with Calothrix tightly below */}
                {shareSlideIdx === 0 && (
                  <div className="flex-1 flex flex-col justify-center gap-4">
                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
                      <div className="flex flex-col items-center text-center">
                        <Flame
                          className="w-5 h-5 fill-current mb-1"
                          aria-hidden="true"
                        />
                        <div className="flex items-baseline gap-0.5">
                          <span className="font-headline text-[30px] leading-none font-bold tracking-tight tabular-nums">
                            {caloriesBurned}
                          </span>
                          <span className="font-body text-[12px] font-semibold opacity-85">
                            kcal
                          </span>
                        </div>
                        <span className="font-label text-[9px] font-semibold tracking-wider uppercase opacity-70 mt-1.5">
                          CALORIES
                        </span>
                      </div>

                      <span
                        className="w-px h-14 bg-white/25"
                        aria-hidden="true"
                      />

                      <div className="flex flex-col items-center text-center">
                        <span className="h-5 mb-1" aria-hidden="true" />
                        <span className="font-headline text-[30px] leading-none font-bold tracking-tight tabular-nums">
                          {durationDisplay}
                        </span>
                        <span className="font-label text-[9px] font-semibold tracking-wider uppercase opacity-70 mt-1.5">
                          DURATION
                        </span>
                      </div>
                    </div>

                    <span className="font-headline text-[15px] font-bold tracking-tight text-center">
                      Calothrix
                    </span>
                  </div>
                )}

                {/* Format 2: Strava Vertical Stack — Calories & Duration with Calothrix tightly below */}
                {shareSlideIdx === 1 && (
                  <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center">
                    <div className="flex flex-col items-center">
                      <div className="flex items-baseline gap-1">
                        <span className="font-headline text-[34px] leading-none font-bold tracking-tight tabular-nums">
                          {caloriesBurned}
                        </span>
                        <span className="font-body text-[13px] font-semibold opacity-85">
                          kcal
                        </span>
                      </div>
                      <span className="font-label text-[9px] font-semibold tracking-wider uppercase opacity-70 mt-1">
                        CALORIES
                      </span>
                    </div>

                    <span
                      className="w-20 h-px bg-white/25"
                      aria-hidden="true"
                    />

                    <div className="flex flex-col items-center">
                      <span className="font-headline text-[34px] leading-none font-bold tracking-tight tabular-nums">
                        {durationDisplay}
                      </span>
                      <span className="font-label text-[9px] font-semibold tracking-wider uppercase opacity-70 mt-1">
                        DURATION
                      </span>
                    </div>

                    <div className="flex flex-col items-center gap-0.5 pt-1">
                      <span className="font-headline text-[14px] font-bold tracking-tight">
                        Calothrix
                      </span>
                      <p className="font-body text-[11px] opacity-75">
                        {exercisesCount}{' '}
                        {exercisesCount === 1 ? 'exercise' : 'exercises'} ·{' '}
                        {setsCount} sets
                      </p>
                    </div>
                  </div>
                )}

                {/* Format 3: Strava Left-Aligned Bold Ticker — Calothrix tightly below */}
                {shareSlideIdx === 2 && (
                  <div className="flex-1 flex flex-col justify-center gap-4">
                    <div className="flex flex-col gap-2.5">
                      <div className="flex flex-col">
                        <span className="font-label text-[9px] font-semibold tracking-wider uppercase opacity-65">
                          CALORIES
                        </span>
                        <span className="font-headline text-[26px] leading-tight font-bold tracking-tight tabular-nums">
                          {caloriesBurned} kcal
                        </span>
                      </div>
                      <div className="flex flex-col">
                        <span className="font-label text-[9px] font-semibold tracking-wider uppercase opacity-65">
                          DURATION
                        </span>
                        <span className="font-headline text-[26px] leading-tight font-bold tracking-tight tabular-nums">
                          {durationDisplay}
                        </span>
                      </div>
                      <div className="flex flex-col">
                        <span className="font-label text-[9px] font-semibold tracking-wider uppercase opacity-65">
                          VOLUME
                        </span>
                        <span className="font-headline text-[20px] leading-tight font-bold tracking-tight tabular-nums">
                          {formatWeight(totalVolumeKg, weightUnit, 0)}
                        </span>
                      </div>
                    </div>

                    <span className="font-headline text-[15px] font-bold tracking-tight">
                      Calothrix
                    </span>
                  </div>
                )}

                {/* Format 4: Strava Horizontal Stat Strip + Calothrix tightly below */}
                {shareSlideIdx === 3 && (
                  <div className="flex-1 flex flex-col justify-center gap-4 text-center">
                    <div className="border-y border-white/25 py-3.5 flex items-center justify-between gap-2">
                      <div className="flex-1 flex flex-col items-center">
                        <span className="font-headline text-[24px] leading-none font-bold tracking-tight tabular-nums">
                          {caloriesBurned}
                          <span className="text-[12px] font-semibold opacity-85 ml-0.5">
                            kcal
                          </span>
                        </span>
                        <span className="font-label text-[9px] font-semibold tracking-wider uppercase opacity-65 mt-1">
                          CALORIES
                        </span>
                      </div>

                      <span
                        className="w-px h-8 bg-white/25 shrink-0"
                        aria-hidden="true"
                      />

                      <div className="flex-1 flex flex-col items-center">
                        <span className="font-headline text-[24px] leading-none font-bold tracking-tight tabular-nums">
                          {durationDisplay}
                        </span>
                        <span className="font-label text-[9px] font-semibold tracking-wider uppercase opacity-65 mt-1">
                          DURATION
                        </span>
                      </div>
                    </div>

                    <span className="font-headline text-[17px] leading-tight font-bold tracking-tight">
                      Calothrix
                    </span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  setShareSlideIdx((prev) => (prev + 1) % SHARE_SLIDE_COUNT)
                }
                aria-label="Next sticker layout"
                className="w-11 h-11 rounded-full bg-white/10 text-white flex items-center justify-center shrink-0 hover:bg-white/20 active:scale-95 transition-all"
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Slide Format Dots */}
            <div
              className="flex items-center justify-center gap-0.5"
              aria-label="Sticker layout selector"
            >
              {[0, 1, 2, 3].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setShareSlideIdx(idx)}
                  aria-label={`Sticker layout ${idx + 1}`}
                  aria-pressed={shareSlideIdx === idx}
                  className="min-h-[44px] min-w-[44px] px-1 flex items-center justify-center"
                >
                  <span
                    className={`h-1.5 rounded-full transition-all ${
                      shareSlideIdx === idx
                        ? 'w-5 bg-white'
                        : 'w-1.5 bg-white/30 hover:bg-white/50'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Action Buttons + Caption */}
          <div className="flex flex-col items-center gap-3.5 w-full">
            <div className="flex items-center justify-center gap-3.5">
              {/* Share to Instagram */}
              <button
                type="button"
                onClick={() => {
                  flashShareCaption('Opening Instagram Stories…');
                  void handleMoreShare();
                }}
                aria-label="Share to Instagram Story"
                className="w-12 h-12 rounded-full border border-white/15 bg-white/5 text-white flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all"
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
                  <circle
                    cx="17.5"
                    cy="6.5"
                    r="1"
                    fill="currentColor"
                    stroke="none"
                  />
                </svg>
              </button>

              {/* Download PNG */}
              <button
                type="button"
                onClick={() => void handleDownloadSticker()}
                aria-label="Download transparent PNG"
                className="w-12 h-12 rounded-full border border-white/15 bg-white/5 text-white flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all"
              >
                <Download className="w-5 h-5" aria-hidden="true" />
              </button>

              {/* Copy Sticker */}
              <button
                type="button"
                onClick={() => void handleCopySticker()}
                aria-label="Copy sticker"
                className="w-12 h-12 rounded-full border border-white/15 bg-white/5 text-white flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all"
              >
                <Copy className="w-[19px] h-[19px]" aria-hidden="true" />
              </button>

              {/* More Options */}
              <button
                type="button"
                onClick={() => void handleMoreShare()}
                aria-label="More share options"
                className="w-12 h-12 rounded-full border border-white/15 bg-white/5 text-white flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all"
              >
                <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <p className="font-body text-[12px] text-white/55 text-center">
              {shareCaption}
            </p>
          </div>
        </main>
      </div>

      {previewUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Save workout sticker preview"
          onClick={() => setPreviewUrl(null)}
          className="fixed inset-0 z-60 bg-black/80 backdrop-blur-xs flex items-center justify-center px-4 sm:px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-3xl bg-[#1E2025] text-white p-4 flex flex-col gap-3 border border-white/15 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col">
                <span className="font-headline text-[16px] font-bold text-white">
                  Save to {isIosDevice() ? 'Photos' : 'Gallery'}
                </span>
                <span className="font-body text-xs text-white/70">
                  Press and hold the sticker to save directly
                </span>
              </div>
              <button
                type="button"
                aria-label="Close save preview"
                onClick={() => setPreviewUrl(null)}
                className="w-11 h-11 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden border border-white/15 checkerboard-dark">
              <img
                src={previewUrl}
                alt={`${focusHeadline} workout sticker`}
                onError={() => setPreviewUrl(null)}
                className="w-full h-auto block"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleMoreShare()}
                className="min-h-11 rounded-full bg-white text-[#141619] font-label text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Share className="w-4 h-4" aria-hidden="true" />
                <span>Share Sheet</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const filename = `calothrix-${focusHeadline.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
                  if (isNativeMobileWebView() || !previewBlobRef.current || !triggerBlobDownload(previewBlobRef.current, filename)) {
                    void handleMoreShare();
                  } else {
                    flashShareCaption('Saved transparent PNG');
                  }
                }}
                className="min-h-11 rounded-full bg-white/10 border border-white/15 text-white font-label text-xs font-semibold inline-flex items-center justify-center gap-1.5"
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
