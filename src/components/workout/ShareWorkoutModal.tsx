import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Flame,
  MoreHorizontal,
  X,
} from 'lucide-react';

interface ShareWorkoutModalProps {
  focusHeadline: string;
  dateLabel: string;
  shortDateUpper: string;
  caloriesBurned: number;
  durationDisplay: string;
  totalVolumeKg: number;
  exercisesCount: number;
  setsCount: number;
  onClose: () => void;
}

const SHARE_SLIDE_COUNT = 4;

export function ShareWorkoutModal({
  focusHeadline,
  dateLabel,
  shortDateUpper,
  caloriesBurned,
  durationDisplay,
  totalVolumeKg,
  exercisesCount,
  setsCount,
  onClose,
}: ShareWorkoutModalProps) {
  const [shareSlideIdx, setShareSlideIdx] = useState(0);
  const [shareCaption, setShareCaption] = useState(
    'Saves as a transparent PNG · drop it on any photo'
  );
  const shareCaptionTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (shareCaptionTimerRef.current) {
        window.clearTimeout(shareCaptionTimerRef.current);
      }
    };
  }, []);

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
    const headerText = `${focusHeadline.toUpperCase()} · ${shortDateUpper}`;

    if (slideIdx === 0) {
      // Slide 0: Side-by-side Calories & Duration with clean vertical divider
      ctx.textAlign = 'center';
      ctx.globalAlpha = 0.8;
      ctx.font = '600 40px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(headerText, center, pad);

      // Left: Calories
      ctx.textAlign = 'center';
      ctx.globalAlpha = 1;
      ctx.font = '700 124px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(`${caloriesBurned}`, 285, 420);
      ctx.globalAlpha = 0.78;
      ctx.font = '600 36px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('KCAL · CALORIES', 285, 566);

      // Center vertical hairline
      ctx.globalAlpha = 0.25;
      ctx.fillRect(center - 1.5, 415, 3, 195);

      // Right: Duration
      ctx.globalAlpha = 1;
      ctx.font = '700 124px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(durationDisplay, 795, 420);
      ctx.globalAlpha = 0.78;
      ctx.font = '600 36px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('DURATION', 795, 566);

      // Bottom brand wordmark
      ctx.globalAlpha = 1;
      ctx.font = '700 48px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', center, size - pad - 48);
    } else if (slideIdx === 1) {
      // Slide 1: Strava Vertical Stack with centered Calothrix wordmark in the middle
      ctx.textAlign = 'center';
      ctx.globalAlpha = 0.8;
      ctx.font = '600 38px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(headerText, center, pad);

      // Top stat: Calories
      ctx.globalAlpha = 1;
      ctx.font = '700 128px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(`${caloriesBurned} kcal`, center, 235);
      ctx.globalAlpha = 0.72;
      ctx.font = '600 34px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('CALORIES', center, 375);

      // Middle divider with Calothrix wordmark
      ctx.globalAlpha = 0.25;
      ctx.fillRect(pad, 495, 270, 3);
      ctx.fillRect(size - pad - 270, 495, 270, 3);
      ctx.globalAlpha = 1;
      ctx.textAlign = 'center';
      ctx.font = '700 48px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', center, 470);

      // Bottom stat: Duration
      ctx.textAlign = 'center';
      ctx.globalAlpha = 1;
      ctx.font = '700 128px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(durationDisplay, center, 600);
      ctx.globalAlpha = 0.72;
      ctx.font = '600 34px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('DURATION', center, 740);

      ctx.globalAlpha = 0.85;
      ctx.font = '500 38px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(
        `${exercisesCount} ${exercisesCount === 1 ? 'exercise' : 'exercises'} · ${setsCount} sets`,
        center,
        size - pad - 44
      );
    } else if (slideIdx === 2) {
      // Slide 2: Strava Left-Aligned Bold Stat Ticker
      ctx.textAlign = 'left';
      ctx.globalAlpha = 0.8;
      ctx.font = '600 38px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(headerText, pad, pad);

      ctx.globalAlpha = 0.7;
      ctx.font = '600 32px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('CALORIES', pad, 250);
      ctx.globalAlpha = 1;
      ctx.font = '700 112px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(`${caloriesBurned} kcal`, pad, 294);

      ctx.globalAlpha = 0.7;
      ctx.font = '600 32px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('DURATION', pad, 460);
      ctx.globalAlpha = 1;
      ctx.font = '700 112px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(durationDisplay, pad, 504);

      ctx.globalAlpha = 0.7;
      ctx.font = '600 32px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('VOLUME', pad, 670);
      ctx.globalAlpha = 1;
      ctx.font = '700 88px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(`${totalVolumeKg.toLocaleString()} kg`, pad, 714);

      ctx.globalAlpha = 1;
      ctx.font = '700 48px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', pad, size - pad - 48);
    } else {
      // Slide 3: Strava Centered Title + Horizontal Stat Strip
      ctx.textAlign = 'center';

      ctx.globalAlpha = 1;
      ctx.font = '700 68px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(focusHeadline, center, 215);

      ctx.globalAlpha = 0.75;
      ctx.font = '600 38px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(shortDateUpper, center, 305);

      ctx.globalAlpha = 0.25;
      ctx.fillRect(pad, 445, size - pad * 2, 3);
      ctx.fillRect(pad, 695, size - pad * 2, 3);

      ctx.globalAlpha = 1;
      ctx.font = '700 100px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(`${caloriesBurned} kcal`, 310, 495);
      ctx.fillText(durationDisplay, 770, 495);

      ctx.globalAlpha = 0.72;
      ctx.font = '600 32px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('CALORIES', 310, 618);
      ctx.fillText('DURATION', 770, 618);

      ctx.globalAlpha = 0.25;
      ctx.fillRect(center - 1.5, 495, 3, 155);

      ctx.globalAlpha = 1;
      ctx.font = '700 48px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', center, size - pad - 48);
    }

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  };

  const handleDownloadSticker = async () => {
    const blob = await renderStickerCanvasBlob(shareSlideIdx);
    if (blob) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `calothrix-${focusHeadline.toLowerCase().replace(/\s+/g, '-')}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    flashShareCaption('Saved transparent PNG to Photos');
  };

  const handleCopySticker = async () => {
    const summaryText = `Calothrix · ${focusHeadline} (${dateLabel}) — ${caloriesBurned} kcal · ${durationDisplay} · ${totalVolumeKg.toLocaleString()} kg volume`;
    try {
      const blob = await renderStickerCanvasBlob(shareSlideIdx);
      if (blob && navigator.clipboard && 'ClipboardItem' in window) {
        const ItemCtor = window.ClipboardItem;
        await navigator.clipboard.write([new ItemCtor({ 'image/png': blob })]);
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText);
      }
    } catch {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText).catch(() => {});
      }
    }
    flashShareCaption('Sticker copied — paste onto your story');
  };

  const handleMoreShare = async () => {
    const summaryText = `Calothrix · ${focusHeadline} (${dateLabel}) — ${caloriesBurned} kcal · ${durationDisplay} · ${totalVolumeKg.toLocaleString()} kg volume`;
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
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText);
      }
    } catch {
      // User dismissed native share sheet
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#141619] text-white flex flex-col overflow-y-auto">
      <div className="min-h-screen w-full max-w-md lg:max-w-lg mx-auto flex flex-col px-4 pt-6 pb-8">
        {/* Top Header */}
        <header className="flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share screen"
            className="w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/15 active:scale-95 transition-all"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
          <h1 className="font-headline text-[17px] font-bold tracking-tight text-white">
            Share workout
          </h1>
          <span className="w-10" aria-hidden="true" />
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
                className="w-9 h-9 rounded-full bg-white/10 text-white flex items-center justify-center shrink-0 hover:bg-white/20 active:scale-95 transition-all"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>

              {/* Transparent Sticker Box */}
              <div className="w-full max-w-[274px] aspect-square rounded-[20px] checkerboard-dark p-5 flex flex-col justify-between text-white select-none">
                {/* Format 1: Side-by-side Calories & Duration */}
                {shareSlideIdx === 0 && (
                  <div className="flex-1 flex flex-col justify-between">
                    <p className="font-label text-[11px] font-semibold tracking-wider uppercase opacity-80 text-center">
                      {focusHeadline.toUpperCase()} · {shortDateUpper}
                    </p>

                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 my-auto">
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

                    <span className="font-headline text-[13px] font-bold tracking-tight text-center">
                      Calothrix
                    </span>
                  </div>
                )}

                {/* Format 2: Strava Vertical Stack — Calories above, Calothrix in middle, Duration below */}
                {shareSlideIdx === 1 && (
                  <div className="flex-1 flex flex-col justify-between text-center">
                    <p className="font-label text-[10px] font-semibold tracking-wider uppercase opacity-80">
                      {focusHeadline.toUpperCase()} · {shortDateUpper}
                    </p>

                    <div className="flex flex-col items-center my-auto gap-3">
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

                      <div className="w-full flex items-center gap-2.5">
                        <span
                          className="flex-1 h-px bg-white/25"
                          aria-hidden="true"
                        />
                        <span className="font-headline text-[13px] font-bold tracking-tight">
                          Calothrix
                        </span>
                        <span
                          className="flex-1 h-px bg-white/25"
                          aria-hidden="true"
                        />
                      </div>

                      <div className="flex flex-col items-center">
                        <span className="font-headline text-[34px] leading-none font-bold tracking-tight tabular-nums">
                          {durationDisplay}
                        </span>
                        <span className="font-label text-[9px] font-semibold tracking-wider uppercase opacity-70 mt-1">
                          DURATION
                        </span>
                      </div>
                    </div>

                    <p className="font-body text-[11px] opacity-75">
                      {exercisesCount}{' '}
                      {exercisesCount === 1 ? 'exercise' : 'exercises'} ·{' '}
                      {setsCount} sets
                    </p>
                  </div>
                )}

                {/* Format 3: Strava Left-Aligned Bold Ticker */}
                {shareSlideIdx === 2 && (
                  <div className="flex-1 flex flex-col justify-between">
                    <p className="font-label text-[10px] font-semibold tracking-wider uppercase opacity-80">
                      {focusHeadline.toUpperCase()} · {shortDateUpper}
                    </p>

                    <div className="flex flex-col gap-2.5 my-auto">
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
                          {totalVolumeKg.toLocaleString()} kg
                        </span>
                      </div>
                    </div>

                    <span className="font-headline text-[13px] font-bold tracking-tight">
                      Calothrix
                    </span>
                  </div>
                )}

                {/* Format 4: Strava Centered Title + Horizontal Stat Strip */}
                {shareSlideIdx === 3 && (
                  <div className="flex-1 flex flex-col justify-between text-center">
                    <div className="flex flex-col items-center gap-1 pt-2">
                      <p className="font-headline text-[18px] leading-tight font-bold">
                        {focusHeadline}
                      </p>
                      <span className="font-label text-[10px] font-semibold tracking-wider uppercase opacity-70">
                        {shortDateUpper}
                      </span>
                    </div>

                    <div className="border-y border-white/25 py-3 flex items-center justify-between gap-2 my-auto">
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

                    <span className="font-headline text-[13px] font-bold tracking-tight">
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
                className="w-9 h-9 rounded-full bg-white/10 text-white flex items-center justify-center shrink-0 hover:bg-white/20 active:scale-95 transition-all"
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Slide Format Dots */}
            <div
              className="flex items-center justify-center gap-1.5"
              aria-label="Sticker layout selector"
            >
              {[0, 1, 2, 3].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setShareSlideIdx(idx)}
                  aria-label={`Sticker layout ${idx + 1}`}
                  aria-pressed={shareSlideIdx === idx}
                  className={`h-1.5 rounded-full transition-all ${
                    shareSlideIdx === idx
                      ? 'w-5 bg-white'
                      : 'w-1.5 bg-white/30 hover:bg-white/50'
                  }`}
                />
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
    </div>
  );
}
