import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Share2,
  X,
} from 'lucide-react';
import { useAndroidBackHandler } from '../../context/CalothrixContext';
import type { OutdoorActivitySession } from '../../types/calothrix';
import { copyTextToClipboard } from '../../utils/clipboard';
import {
  ACTIVITY_PROFILES,
  formatDistanceValue,
  formatDistanceWithUnit,
  formatDurationHMS,
  formatPace,
  formatSpeedWithUnit,
  projectRoutePointsToCanvas,
} from '../../utils/outdoorMetrics';
import {
  blobToDataUrl,
  isIosDevice,
  isNativeMobileWebView,
  saveImageToGallery,
  triggerBlobDownload,
} from '../../utils/saveImage';

interface ShareOutdoorModalProps {
  session: OutdoorActivitySession;
  isImperial: boolean;
  onClose: () => void;
}

const SLIDE_COUNT = 3;

export function ShareOutdoorModal({
  session,
  isImperial,
  onClose,
}: ShareOutdoorModalProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [caption, setCaption] = useState('Share card or transparent sticker to any app');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const captionTimerRef = useRef<number | null>(null);
  const previewBlobRef = useRef<Blob | null>(null);

  const profile = ACTIVITY_PROFILES[session.type];
  const distValue = formatDistanceValue(session.distanceKm, isImperial);
  const distUnit = isImperial ? 'mi' : 'km';
  const distFull = formatDistanceWithUnit(session.distanceKm, isImperial);
  const durationText = formatDurationHMS(session.durationSeconds);
  const paceText = formatPace(session.avgSpeedKmh, isImperial);
  const speedText = formatSpeedWithUnit(session.avgSpeedKmh, isImperial);
  const dateDisplay = useMemo(() => {
    const parsed = new Date(session.completedAtISO);
    if (Number.isNaN(parsed.getTime())) return session.dateISO;
    return parsed.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }, [session.completedAtISO, session.dateISO]);

  const previewRoutePoints = useMemo(() => {
    const pts = session.routePoints ?? [];
    if (pts.length < 2) return null;
    return projectRoutePointsToCanvas(pts, 180, 96, 12);
  }, [session.routePoints]);

  useAndroidBackHandler(true, () => {
    if (previewUrl) {
      setPreviewUrl(null);
    } else {
      onClose();
    }
    return true;
  });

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
      setCaption('Share card or transparent sticker to any app');
    }, 2000);
  };

  const renderCardBlob = async (activeIdx: number): Promise<Blob | null> => {
    const size = 1080;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.clearRect(0, 0, size, size);
    const pad = 88;
    const center = size / 2;

    if (activeIdx === 0) {
      // Slide 0: Full Obsidian Route & Stats Card
      ctx.fillStyle = '#0E1116';
      ctx.fillRect(0, 0, size, size);

      // Subtle rounded inner frame
      ctx.strokeStyle = '#2C3038';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(44, 44, size - 88, size - 88, 56);
      ctx.stroke();

      // Header metadata
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.fillStyle = profile.accentColor;
      ctx.font = '700 32px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(profile.label.toUpperCase(), pad, 102);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#A1A6B0';
      ctx.font = '500 30px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(dateDisplay, size - pad, 104);

      // Route Map Box
      const mapX = pad;
      const mapY = 176;
      const mapW = size - pad * 2;
      const mapH = 420;
      ctx.fillStyle = '#141820';
      ctx.beginPath();
      ctx.roundRect(mapX, mapY, mapW, mapH, 36);
      ctx.fill();
      ctx.strokeStyle = '#232833';
      ctx.lineWidth = 2;
      ctx.stroke();

      const canvasPts =
        session.routePoints && session.routePoints.length >= 2
          ? projectRoutePointsToCanvas(session.routePoints, mapW, mapH, 54).map(
              ([x, y]) => [mapX + x, mapY + y] as [number, number]
            )
          : ([
              [mapX + 120, mapY + 310],
              [mapX + 260, mapY + 250],
              [mapX + 410, mapY + 215],
              [mapX + 540, mapY + 140],
              [mapX + 760, mapY + 115],
            ] as Array<[number, number]>);

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0B0D11';
      ctx.lineWidth = 20;
      ctx.beginPath();
      canvasPts.forEach(([x, y], i) => {
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      ctx.strokeStyle = profile.accentColor;
      ctx.lineWidth = 11;
      ctx.beginPath();
      canvasPts.forEach(([x, y], i) => {
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      const firstPt = canvasPts[0];
      const lastPt = canvasPts[canvasPts.length - 1];
      ctx.fillStyle = '#121316';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(firstPt[0], firstPt[1], 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#54BEF7';
      ctx.beginPath();
      ctx.arc(lastPt[0], lastPt[1], 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Primary Hero Stat: Distance & Duration
      ctx.textAlign = 'left';
      ctx.fillStyle = '#A1A6B0';
      ctx.font = '600 28px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('DISTANCE', pad, 646);
      ctx.fillText('DURATION', center + 36, 646);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 84px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(distFull, pad, 686);
      ctx.fillText(durationText, center + 36, 686);

      // Divider
      ctx.fillStyle = '#2C3038';
      ctx.fillRect(pad, 804, size - pad * 2, 2);

      // Secondary row
      ctx.fillStyle = '#A1A6B0';
      ctx.font = '600 26px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('AVG PACE', pad, 834);
      ctx.fillText('SPEED', pad + 310, 834);
      ctx.fillText('CALORIES', pad + 600, 834);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 42px "Source Code Pro", monospace';
      ctx.fillText(paceText, pad, 872);
      ctx.fillStyle = '#54BEF7';
      ctx.fillText(speedText, pad + 310, 872);
      ctx.fillStyle = '#FC7059';
      ctx.fillText(`${session.caloriesBurned} kcal`, pad + 600, 872);

      // Footer brand
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 36px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', pad, 956);
    } else if (activeIdx === 1) {
      // Slide 1: Transparent Route + Stats Overlay Sticker
      ctx.textBaseline = 'top';
      ctx.textAlign = 'center';

      if (session.routePoints && session.routePoints.length >= 2) {
        const pts = projectRoutePointsToCanvas(session.routePoints, 560, 260, 24).map(
          ([x, y]) => [center - 280 + x, 130 + y] as [number, number]
        );
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = profile.accentColor;
        ctx.lineWidth = 12;
        ctx.beginPath();
        pts.forEach(([x, y], i) => {
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }

      const startY = session.routePoints && session.routePoints.length >= 2 ? 430 : 260;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 132px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(distFull, center, startY);

      ctx.globalAlpha = 0.78;
      ctx.font = '600 36px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(
        `${profile.label.toUpperCase()} · ${durationText} · ${session.caloriesBurned} KCAL`,
        center,
        startY + 156
      );
      ctx.globalAlpha = 1;

      ctx.font = '700 54px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', center, startY + 250);
    } else {
      // Slide 2: Transparent Bold Left Ticker Sticker
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#FFFFFF';

      ctx.globalAlpha = 0.72;
      ctx.font = '600 32px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(`${profile.label.toUpperCase()} DISTANCE`, pad, 170);
      ctx.globalAlpha = 1;
      ctx.font = '700 116px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(distFull, pad, 214);

      ctx.globalAlpha = 0.72;
      ctx.font = '600 32px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('DURATION · PACE', pad, 380);
      ctx.globalAlpha = 1;
      ctx.font = '700 84px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(`${durationText} · ${paceText}`, pad, 424);

      ctx.globalAlpha = 0.72;
      ctx.font = '600 32px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('CALORIES BURNED', pad, 560);
      ctx.globalAlpha = 1;
      ctx.font = '700 96px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(`${session.caloriesBurned} kcal`, pad, 604);

      ctx.font = '700 54px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', pad, 780);
    }

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  };

  const summaryText = `Calothrix · ${profile.label} (${dateDisplay}) — ${distFull} in ${durationText} · ${paceText} · ${session.caloriesBurned} kcal`;

  const handleNativeShare = async () => {
    flashCaption('Opening share sheet…');
    try {
      const blob = await renderCardBlob(slideIdx);
      const filename = `calothrix-${session.type}-${session.dateISO}.png`;
      if (blob && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        const file = new File([blob], filename, { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({
            title: `Calothrix — ${profile.label}`,
            text: summaryText,
            files: [file],
          });
          return;
        }
      }
      if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        await navigator.share({
          title: `Calothrix — ${profile.label}`,
          text: summaryText,
        });
        return;
      }
      if (blob && triggerBlobDownload(blob, filename)) {
        flashCaption('Saved PNG card for sharing');
        return;
      }
      const copied = await copyTextToClipboard(summaryText);
      flashCaption(copied ? 'Activity summary copied' : 'Could not share right now');
    } catch {
      // User dismissed share sheet
    }
  };

  const handleSaveImage = async () => {
    const blob = await renderCardBlob(slideIdx);
    if (!blob) {
      flashCaption('Could not create image right now');
      return;
    }
    const filename = `calothrix-${session.type}-${session.dateISO}.png`;
    const result = await saveImageToGallery(blob, filename, `Calothrix — ${profile.label}`);
    if (result === 'shared') {
      flashCaption('Share sheet opened — tap Save Image');
    } else if (result === 'downloaded') {
      flashCaption('Saved PNG card');
    } else if (result === 'preview') {
      previewBlobRef.current = blob;
      try {
        const dataUrl = await blobToDataUrl(blob);
        setPreviewUrl(dataUrl);
        flashCaption('Long-press the image to save');
      } catch {
        flashCaption('Could not save image right now');
      }
    } else if (result === 'cancelled') {
      setCaption('Share card or transparent sticker to any app');
    } else {
      flashCaption('Could not save image right now');
    }
  };

  const handleCopySummary = async () => {
    let copiedImage = false;
    let copiedText = false;
    try {
      const blob = await renderCardBlob(slideIdx);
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
      flashCaption('Image copied — paste anywhere');
    } else if (copiedText) {
      flashCaption('Summary copied to clipboard');
    } else {
      flashCaption('Could not copy right now');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0E1116] text-white flex flex-col overflow-y-auto overflow-x-clip">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-lg mx-auto flex flex-col px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {/* Header */}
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
            Share {profile.label}
          </h1>
          <span className="w-10" aria-hidden="true" />
        </header>

        {/* Main Card Carousel */}
        <main className="flex-1 flex flex-col items-center justify-center gap-6 py-5">
          <div className="w-full flex flex-col items-center gap-3.5">
            <div className="w-full flex items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setSlideIdx((prev) => (prev - 1 + SLIDE_COUNT) % SLIDE_COUNT)}
                aria-label="Previous share layout"
                className="w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center shrink-0 hover:bg-white/20 active:scale-95 transition-all"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>

              {/* Card Preview */}
              <div
                className={`w-full max-w-[min(286px,calc(100vw-8.5rem))] aspect-square rounded-[22px] p-4 flex flex-col justify-between select-none ${
                  slideIdx === 0
                    ? 'bg-[#0E1116] border border-[#2C3038] shadow-xl'
                    : 'checkerboard-dark border border-white/10'
                }`}
              >
                {slideIdx === 0 && (
                  <>
                    <div className="flex items-center justify-between text-[11px]">
                      <span
                        className="font-label font-bold uppercase tracking-wider"
                        style={{ color: profile.accentColor }}
                      >
                        {profile.label}
                      </span>
                      <span className="font-label text-[#A1A6B0]">{dateDisplay}</span>
                    </div>

                    <div className="my-2 flex-1 rounded-xl bg-[#141820] border border-[#232833] overflow-hidden flex items-center justify-center">
                      <svg viewBox="0 0 180 96" className="w-full h-full" aria-hidden="true">
                        {(() => {
                          const pts =
                            previewRoutePoints ??
                            ([
                              [24, 72],
                              [58, 56],
                              [94, 48],
                              [122, 30],
                              [156, 24],
                            ] as Array<[number, number]>);
                          const d = pts
                            .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`)
                            .join(' ');
                          const first = pts[0];
                          const last = pts[pts.length - 1];
                          return (
                            <>
                              <path
                                d={d}
                                fill="none"
                                stroke={profile.accentColor}
                                strokeWidth="3.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                              <circle
                                cx={first[0]}
                                cy={first[1]}
                                r="3.5"
                                fill="#121316"
                                stroke="#FFFFFF"
                                strokeWidth="1.5"
                              />
                              <circle
                                cx={last[0]}
                                cy={last[1]}
                                r="4"
                                fill="#54BEF7"
                                stroke="#FFFFFF"
                                strokeWidth="1.5"
                              />
                            </>
                          );
                        })()}
                      </svg>
                    </div>

                    <div className="flex flex-col gap-2">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <span className="block font-label text-[9px] uppercase tracking-wider text-[#A1A6B0]">
                            Distance
                          </span>
                          <span className="font-headline text-lg font-bold text-white tabular-nums">
                            {distFull}
                          </span>
                        </div>
                        <div className="pl-2 border-l border-[#2C3038]">
                          <span className="block font-label text-[9px] uppercase tracking-wider text-[#A1A6B0]">
                            Duration
                          </span>
                          <span className="font-mono text-base font-bold text-white tabular-nums">
                            {durationText}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-1.5 border-t border-[#2C3038] text-[10px]">
                        <span className="font-mono text-white/90 tabular-nums">{paceText}</span>
                        <span className="font-mono text-[#FC7059] tabular-nums">
                          {session.caloriesBurned} kcal
                        </span>
                        <span className="font-headline font-bold text-white">Calothrix</span>
                      </div>
                    </div>
                  </>
                )}

                {slideIdx === 1 && (
                  <div className="flex-1 flex flex-col items-center justify-center text-center gap-2">
                    {previewRoutePoints && (
                      <svg viewBox="0 0 180 96" className="w-36 h-16" aria-hidden="true">
                        <path
                          d={previewRoutePoints
                            .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`)
                            .join(' ')}
                          fill="none"
                          stroke={profile.accentColor}
                          strokeWidth="4"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                    <div className="flex items-baseline gap-1">
                      <span className="font-headline text-4xl font-bold text-white tabular-nums">
                        {distValue}
                      </span>
                      <span className="font-label text-sm font-semibold text-white/85">
                        {distUnit}
                      </span>
                    </div>
                    <p className="font-label text-[11px] font-medium text-white/75">
                      {profile.label} · {durationText} · {session.caloriesBurned} kcal
                    </p>
                    <span className="font-headline text-sm font-bold text-white pt-1">
                      Calothrix
                    </span>
                  </div>
                )}

                {slideIdx === 2 && (
                  <div className="flex-1 flex flex-col justify-center gap-3">
                    <div>
                      <span className="block font-label text-[9px] font-semibold uppercase tracking-wider text-white/65">
                        {profile.label} Distance
                      </span>
                      <span className="font-headline text-[30px] leading-tight font-bold text-white tabular-nums">
                        {distFull}
                      </span>
                    </div>
                    <div>
                      <span className="block font-label text-[9px] font-semibold uppercase tracking-wider text-white/65">
                        Duration · Pace
                      </span>
                      <span className="font-headline text-xl leading-tight font-bold text-white tabular-nums">
                        {durationText} · {paceText}
                      </span>
                    </div>
                    <div>
                      <span className="block font-label text-[9px] font-semibold uppercase tracking-wider text-white/65">
                        Calories
                      </span>
                      <span className="font-headline text-xl leading-tight font-bold text-white tabular-nums">
                        {session.caloriesBurned} kcal
                      </span>
                    </div>
                    <span className="font-headline text-sm font-bold text-white pt-1">
                      Calothrix
                    </span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setSlideIdx((prev) => (prev + 1) % SLIDE_COUNT)}
                aria-label="Next share layout"
                className="w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center shrink-0 hover:bg-white/20 active:scale-95 transition-all"
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex items-center justify-center gap-0.5" aria-label="Layout selector">
              {[0, 1, 2].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSlideIdx(idx)}
                  aria-label={`Share layout ${idx + 1}`}
                  aria-pressed={slideIdx === idx}
                  className="min-h-[44px] min-w-[36px] px-1 flex items-center justify-center"
                >
                  <span
                    className={`h-1.5 rounded-full transition-all ${
                      slideIdx === idx ? 'w-5 bg-white' : 'w-1.5 bg-white/30'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          {/* Primary Share CTA + Secondary Save/Copy */}
          <div className="w-full max-w-xs flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              className="w-full min-h-12 rounded-full bg-[#C2E846] text-[#121316] font-label text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 hover:brightness-95 active:scale-[0.98] transition-all"
            >
              <Share2 className="w-4 h-4" aria-hidden="true" />
              <span>Share Now</span>
            </button>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => void handleSaveImage()}
                aria-label="Save card PNG"
                className="min-h-11 px-4 rounded-full border border-white/15 bg-white/5 text-white font-label text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-white/10 active:scale-95 transition-all"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Save PNG</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopySummary()}
                aria-label="Copy activity card"
                className="min-h-11 px-4 rounded-full border border-white/15 bg-white/5 text-white font-label text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-white/10 active:scale-95 transition-all"
              >
                <Copy className="w-4 h-4" aria-hidden="true" />
                <span>Copy</span>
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
          aria-label="Save outdoor card preview"
          onClick={() => setPreviewUrl(null)}
          className="fixed inset-0 z-60 bg-black/80 backdrop-blur-xs flex items-center justify-center p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-3xl bg-[#1E2025] text-white p-4 flex flex-col gap-3 border border-white/15 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="font-headline text-[16px] font-bold text-white block">
                  Save to {isIosDevice() ? 'Photos' : 'Gallery'}
                </span>
                <span className="font-body text-xs text-white/70">
                  Press and hold the image to save
                </span>
              </div>
              <button
                type="button"
                aria-label="Close save preview"
                onClick={() => setPreviewUrl(null)}
                className="w-10 h-10 rounded-full bg-white/10 border border-white/15 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="rounded-2xl overflow-hidden border border-white/15 checkerboard-dark">
              <img
                src={previewUrl}
                alt={`${profile.label} share card`}
                className="w-full h-auto block"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="min-h-11 rounded-full bg-white text-[#141619] font-label text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Share2 className="w-4 h-4" aria-hidden="true" />
                <span>Share Sheet</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const filename = `calothrix-${session.type}-${session.dateISO}.png`;
                  if (
                    isNativeMobileWebView() ||
                    !previewBlobRef.current ||
                    !triggerBlobDownload(previewBlobRef.current, filename)
                  ) {
                    void handleNativeShare();
                  } else {
                    flashCaption('Saved PNG card');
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
