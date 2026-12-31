import { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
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
} from '../utils/saveImage';
import { copyTextToClipboard } from '../utils/clipboard';
import { useAndroidBackHandler } from '../context/CalothrixContext';

export interface ShareFoodPayload {
  name: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

interface ShareFoodModalProps {
  food: ShareFoodPayload;
  onClose: () => void;
}

const SHARE_SLIDE_COUNT = 3;
const DEFAULT_CAPTION = 'Saves as a transparent PNG · drop it on any photo';

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 2
): number {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width <= maxWidth) {
      currentLine = testLine;
    } else {
      if (currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        lines.push(word);
        currentLine = '';
      }
      if (lines.length === maxLines) break;
    }
  }
  if (currentLine && lines.length < maxLines) {
    lines.push(currentLine);
  }

  lines.forEach((line, idx) => {
    let output = line;
    if (idx === maxLines - 1 && ctx.measureText(output).width > maxWidth) {
      while (output.length > 1 && ctx.measureText(`${output}…`).width > maxWidth) {
        output = output.slice(0, -1);
      }
      output = `${output}…`;
    }
    ctx.fillText(output, x, y + idx * lineHeight);
  });

  return lines.length;
}

export function ShareFoodModal({ food, onClose }: ShareFoodModalProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [caption, setCaption] = useState(DEFAULT_CAPTION);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const captionTimerRef = useRef<number | null>(null);
  const previewBlobRef = useRef<Blob | null>(null);

  const pRound = Math.round(food.protein);
  const cRound = Math.round(food.carbs);
  const fRound = Math.round(food.fat);
  const kcalRound = Math.round(food.kcal);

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
      if (captionTimerRef.current) {
        window.clearTimeout(captionTimerRef.current);
      }
    };
  }, [onClose, previewUrl]);

  const flashCaption = (msg: string) => {
    setCaption(msg);
    if (captionTimerRef.current) {
      window.clearTimeout(captionTimerRef.current);
    }
    captionTimerRef.current = window.setTimeout(() => {
      setCaption(DEFAULT_CAPTION);
    }, 1800);
  };

  const renderStickerCanvasBlob = async (activeSlide: number): Promise<Blob | null> => {
    const size = 1080;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#FFFFFF';
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';

    const pad = 110;
    const maxTextWidth = size - pad * 2;

    const drawDot = (x: number, y: number, radius: number, color: string) => {
      ctx.save();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    if (activeSlide === 0) {
      // Slide 0: Food Name + Large kcal + P/C/F 3-column grid + Calothrix
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = 1;
      ctx.font = '700 66px "Wix Madefor Display", system-ui, sans-serif';
      const lineCount = drawWrappedText(ctx, food.name, pad, 180, maxTextWidth, 78, 2);
      const afterNameY = 180 + lineCount * 78 + 38;

      ctx.font = '700 132px "Wix Madefor Display", system-ui, sans-serif';
      const kcalStr = `${kcalRound}`;
      ctx.fillText(kcalStr, pad, afterNameY);
      const kcalWidth = ctx.measureText(kcalStr).width;

      ctx.globalAlpha = 0.8;
      ctx.font = '600 44px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('kcal', pad + kcalWidth + 16, afterNameY + 72);

      const dividerY = afterNameY + 178;
      ctx.globalAlpha = 0.22;
      ctx.fillRect(pad, dividerY, maxTextWidth, 3);

      const cols = [
        { val: `${pRound}g`, label: 'P', color: '#FF7A66', x: pad },
        { val: `${cRound}g`, label: 'C', color: '#C6F24E', x: pad + maxTextWidth / 3 },
        { val: `${fRound}g`, label: 'F', color: '#5BC0FF', x: pad + (maxTextWidth * 2) / 3 },
      ];

      const colY = dividerY + 42;
      cols.forEach((col) => {
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 64px "Wix Madefor Display", system-ui, sans-serif';
        ctx.fillText(col.val, col.x, colY);

        drawDot(col.x + 11, colY + 90, 10, col.color);
        ctx.globalAlpha = 0.78;
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '600 34px "Instrument Sans", system-ui, sans-serif';
        ctx.fillText(col.label, col.x + 32, colY + 72);
      });

      ctx.globalAlpha = 1;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 46px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', pad, colY + 176);
    } else if (activeSlide === 1) {
      // Slide 1: Minimal Overlay
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = 1;
      ctx.font = '700 76px "Wix Madefor Display", system-ui, sans-serif';
      const lineCount = drawWrappedText(ctx, food.name, pad, 240, maxTextWidth, 88, 2);
      const afterNameY = 240 + lineCount * 88 + 26;

      ctx.font = '700 128px "Wix Madefor Display", system-ui, sans-serif';
      const kcalStr = `${kcalRound}`;
      ctx.fillText(kcalStr, pad, afterNameY);
      const kcalWidth = ctx.measureText(kcalStr).width;

      ctx.globalAlpha = 0.8;
      ctx.font = '600 44px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('kcal', pad + kcalWidth + 16, afterNameY + 70);

      ctx.globalAlpha = 0.9;
      ctx.font = '600 42px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(`P ${pRound}g  ·  C ${cRound}g  ·  F ${fRound}g`, pad, afterNameY + 156);

      ctx.globalAlpha = 1;
      ctx.font = '700 46px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', pad, afterNameY + 260);
    } else {
      // Slide 2: Macro Focus
      ctx.fillStyle = '#FFFFFF';
      ctx.globalAlpha = 0.9;
      ctx.font = '600 42px "Source Code Pro", monospace';
      const kcalBadge = `${kcalRound} kcal`;
      const badgeWidth = ctx.measureText(kcalBadge).width;
      ctx.textAlign = 'right';
      ctx.fillText(kcalBadge, size - pad, 204);

      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
      ctx.font = '700 50px "Instrument Sans", system-ui, sans-serif';
      drawWrappedText(ctx, food.name, pad, 198, maxTextWidth - badgeWidth - 28, 56, 1);

      const rows = [
        { label: 'PROTEIN', val: `${pRound}g`, color: '#FF7A66', y: 330 },
        { label: 'CARBS', val: `${cRound}g`, color: '#C6F24E', y: 460 },
        { label: 'FAT', val: `${fRound}g`, color: '#5BC0FF', y: 590 },
      ];

      rows.forEach((row) => {
        drawDot(pad + 14, row.y + 34, 14, row.color);

        ctx.globalAlpha = 0.8;
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'left';
        ctx.font = '600 40px "Instrument Sans", system-ui, sans-serif';
        ctx.fillText(row.label, pad + 52, row.y + 12);

        ctx.globalAlpha = 1;
        ctx.textAlign = 'right';
        ctx.font = '700 72px "Wix Madefor Display", system-ui, sans-serif';
        ctx.fillText(row.val, size - pad, row.y - 4);
      });

      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 46px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', pad, 750);
    }

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  };

  const handleDownload = async () => {
    const blob = await renderStickerCanvasBlob(slideIdx);
    if (!blob) {
      flashCaption('Could not create image right now');
      return;
    }
    const filename = `calothrix-${food.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    const result = await saveImageToGallery(blob, filename, `Calothrix — ${food.name}`);
    if (result === 'shared') {
      flashCaption('Share sheet opened — tap Save Image');
    } else if (result === 'downloaded') {
      flashCaption('Saved transparent PNG');
    } else if (result === 'preview') {
      previewBlobRef.current = blob;
      try {
        const dataUrl = await blobToDataUrl(blob);
        setPreviewUrl(dataUrl);
        flashCaption('Long-press the image to save to Photos');
      } catch {
        flashCaption('Could not save image — try More Share');
      }
    } else if (result === 'cancelled') {
      setCaption(DEFAULT_CAPTION);
    } else {
      flashCaption('Could not save image — try More Share');
    }
  };

  const handleCopy = async () => {
    const summaryText = `Calothrix · ${food.name} — ${kcalRound} kcal (P ${pRound}g · C ${cRound}g · F ${fRound}g)`;
    let copiedImage = false;
    let copiedText = false;
    try {
      const blob = await renderStickerCanvasBlob(slideIdx);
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
      flashCaption('Sticker copied — paste onto your story');
    } else if (copiedText) {
      flashCaption('Summary copied to clipboard');
    } else {
      flashCaption('Could not copy — try Save Image');
    }
  };

  const handleMoreShare = async () => {
    const summaryText = `Calothrix · ${food.name} — ${kcalRound} kcal (P ${pRound}g · C ${cRound}g · F ${fRound}g)`;
    flashCaption('Opening share sheet…');
    try {
      const blob = await renderStickerCanvasBlob(slideIdx);
      if (blob && navigator.share) {
        const file = new File([blob], 'calothrix-food.png', { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({
            title: `Calothrix — ${food.name}`,
            files: [file],
          });
          return;
        }
      }
      if (navigator.share) {
        await navigator.share({
          title: `Calothrix — ${food.name}`,
          text: summaryText,
        });
        return;
      }
      const copied = await copyTextToClipboard(summaryText);
      flashCaption(copied ? 'Summary copied to clipboard' : 'Could not share — try Save Image');
    } catch {
      // User dismissed native share sheet
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-food-title"
      className="fixed inset-0 z-50 bg-[#141619] text-white flex flex-col overflow-y-auto overflow-x-clip"
    >
      <div className="min-h-[100dvh] w-full max-w-md mx-auto flex flex-col px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {/* Top Header */}
        <header className="flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share screen"
            className="w-11 h-11 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/15 active:scale-95 transition-all duration-150"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
          <h1
            id="share-food-title"
            className="font-headline text-[17px] font-bold tracking-tight text-white"
          >
            Share food
          </h1>
          <span className="w-11" aria-hidden="true" />
        </header>

        {/* Main Centered Content */}
        <main className="flex-1 flex flex-col items-center justify-center gap-5 py-4">
          {/* Sticker Carousel Row */}
          <div className="w-full flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                setSlideIdx((prev) => (prev - 1 + SHARE_SLIDE_COUNT) % SHARE_SLIDE_COUNT)
              }
              aria-label="Previous sticker layout"
              className="w-11 h-11 rounded-full bg-white/10 text-white flex items-center justify-center shrink-0 hover:bg-white/20 active:scale-95 transition-all duration-150"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>

            {/* Transparent Sticker Box */}
            <div className="w-full max-w-[min(274px,calc(100vw-8.5rem))] rounded-[20px] checkerboard-dark p-4 sm:p-5 flex flex-col text-white select-none">
              {/* Slide 1: Calories + P / C / F Breakdown */}
              {slideIdx === 0 && (
                <div className="flex flex-col gap-4">
                  <h2 className="font-headline text-[18px] font-bold leading-snug tracking-tight text-white">
                    {food.name}
                  </h2>

                  <div className="flex items-baseline gap-1.5">
                    <span className="font-headline text-[36px] leading-none font-bold tracking-tight tabular-nums">
                      {kcalRound}
                    </span>
                    <span className="font-body text-[13px] font-semibold opacity-80">kcal</span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-white/20">
                    <div className="flex flex-col">
                      <span className="font-headline text-[18px] leading-tight font-bold tabular-nums">
                        {pRound}g
                      </span>
                      <span className="inline-flex items-center gap-1 mt-0.5">
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-macro-protein shrink-0"
                          aria-hidden="true"
                        />
                        <span className="font-label text-[10px] font-semibold tracking-wider uppercase opacity-75">
                          P
                        </span>
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="font-headline text-[18px] leading-tight font-bold tabular-nums">
                        {cRound}g
                      </span>
                      <span className="inline-flex items-center gap-1 mt-0.5">
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-macro-carbs shrink-0"
                          aria-hidden="true"
                        />
                        <span className="font-label text-[10px] font-semibold tracking-wider uppercase opacity-75">
                          C
                        </span>
                      </span>
                    </div>
                    <div className="flex flex-col">
                      <span className="font-headline text-[18px] leading-tight font-bold tabular-nums">
                        {fRound}g
                      </span>
                      <span className="inline-flex items-center gap-1 mt-0.5">
                        <span
                          className="w-1.5 h-1.5 rounded-full bg-brand-sky shrink-0"
                          aria-hidden="true"
                        />
                        <span className="font-label text-[10px] font-semibold tracking-wider uppercase opacity-75">
                          F
                        </span>
                      </span>
                    </div>
                  </div>

                  <span className="font-headline text-[13px] font-bold tracking-tight">
                    Calothrix
                  </span>
                </div>
              )}

              {/* Slide 2: Minimal Overlay */}
              {slideIdx === 1 && (
                <div className="flex flex-col gap-3.5">
                  <div className="flex flex-col gap-1.5">
                    <h2 className="font-headline text-[21px] font-bold leading-tight tracking-tight text-white">
                      {food.name}
                    </h2>
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-headline text-[34px] leading-none font-bold tracking-tight tabular-nums">
                        {kcalRound}
                      </span>
                      <span className="font-body text-[13px] font-semibold opacity-80">kcal</span>
                    </div>
                    <p className="font-label text-[12px] font-semibold tracking-wide opacity-90 tabular-nums mt-0.5">
                      P {pRound}g &nbsp;·&nbsp; C {cRound}g &nbsp;·&nbsp; F {fRound}g
                    </p>
                  </div>

                  <span className="font-headline text-[13px] font-bold tracking-tight">
                    Calothrix
                  </span>
                </div>
              )}

              {/* Slide 3: Macro Focus */}
              {slideIdx === 2 && (
                <div className="flex flex-col gap-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-title text-[14px] font-bold text-white truncate">
                      {food.name}
                    </span>
                    <span className="font-mono text-[12px] font-semibold text-white/90 tabular-nums shrink-0">
                      {kcalRound} kcal
                    </span>
                  </div>

                  <div className="flex flex-col gap-2">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 font-label text-[12px] font-semibold uppercase tracking-wider opacity-80">
                        <span
                          className="w-2 h-2 rounded-full bg-macro-protein"
                          aria-hidden="true"
                        />{' '}
                        Protein
                      </span>
                      <span className="font-headline text-[20px] font-bold tabular-nums">
                        {pRound}g
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 font-label text-[12px] font-semibold uppercase tracking-wider opacity-80">
                        <span
                          className="w-2 h-2 rounded-full bg-macro-carbs"
                          aria-hidden="true"
                        />{' '}
                        Carbs
                      </span>
                      <span className="font-headline text-[20px] font-bold tabular-nums">
                        {cRound}g
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-2 font-label text-[12px] font-semibold uppercase tracking-wider opacity-80">
                        <span
                          className="w-2 h-2 rounded-full bg-brand-sky"
                          aria-hidden="true"
                        />{' '}
                        Fat
                      </span>
                      <span className="font-headline text-[20px] font-bold tabular-nums">
                        {fRound}g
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
              onClick={() => setSlideIdx((prev) => (prev + 1) % SHARE_SLIDE_COUNT)}
              aria-label="Next sticker layout"
              className="w-11 h-11 rounded-full bg-white/10 text-white flex items-center justify-center shrink-0 hover:bg-white/20 active:scale-95 transition-all duration-150"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Slide Dots */}
          <div className="flex items-center gap-0.5 -mt-2" aria-label="Sticker style indicator">
            {[0, 1, 2].map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setSlideIdx(idx)}
                aria-label={`Sticker layout ${idx + 1}`}
                aria-pressed={slideIdx === idx}
                className="min-h-[44px] min-w-[44px] px-1.5 flex items-center justify-center"
              >
                <span
                  className={`w-2 h-2 rounded-full transition-opacity ${
                    slideIdx === idx ? 'bg-white' : 'bg-white/30 hover:bg-white/50'
                  }`}
                />
              </button>
            ))}
          </div>

          {/* Action Buttons + Caption */}
          <div className="flex flex-col items-center gap-3.5 w-full">
            <div className="flex items-center justify-center gap-3.5">
              {/* Share to Instagram */}
              <button
                type="button"
                onClick={() => {
                  flashCaption('Opening Instagram Stories…');
                  void handleMoreShare();
                }}
                aria-label="Share to Instagram Story"
                className="w-12 h-12 rounded-full border border-white/15 bg-white/5 text-white flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all duration-150"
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

              {/* Download PNG */}
              <button
                type="button"
                onClick={() => void handleDownload()}
                aria-label="Download transparent PNG"
                className="w-12 h-12 rounded-full border border-white/15 bg-white/5 text-white flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all duration-150"
              >
                <Download className="w-5 h-5" aria-hidden="true" />
              </button>

              {/* Copy Sticker */}
              <button
                type="button"
                onClick={() => void handleCopy()}
                aria-label="Copy sticker"
                className="w-12 h-12 rounded-full border border-white/15 bg-white/5 text-white flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all duration-150"
              >
                <Copy className="w-[19px] h-[19px]" aria-hidden="true" />
              </button>

              {/* More Options */}
              <button
                type="button"
                onClick={() => void handleMoreShare()}
                aria-label="More share options"
                className="w-12 h-12 rounded-full border border-white/15 bg-white/5 text-white flex items-center justify-center hover:bg-white/10 active:scale-95 transition-all duration-150"
              >
                <MoreHorizontal className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <p className="font-body text-[12px] text-white/55 text-center">{caption}</p>
          </div>
        </main>
      </div>

      {previewUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Save food sticker preview"
          onClick={() => setPreviewUrl(null)}
          className="fixed inset-0 z-60 bg-black/80 backdrop-blur-xs flex items-center justify-center p-5"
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
                alt={`${food.name} nutrition sticker`}
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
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
                  const filename = `calothrix-${food.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
                  if (isNativeMobileWebView() || !previewBlobRef.current || !triggerBlobDownload(previewBlobRef.current, filename)) {
                    void handleMoreShare();
                  } else {
                    flashCaption('Saved transparent PNG');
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
