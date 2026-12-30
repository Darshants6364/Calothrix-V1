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
import {
  OutdoorActivityIcon,
  drawOutdoorActivityGlyph,
} from './OutdoorActivityIcon';

interface ShareOutdoorModalProps {
  session: OutdoorActivitySession;
  isImperial: boolean;
  onClose: () => void;
}

const SLIDES = [
  { id: 0, label: 'Poster' },
  { id: 1, label: 'Overlay' },
  { id: 2, label: 'Stats' },
] as const;

export function ShareOutdoorModal({
  session,
  isImperial,
  onClose,
}: ShareOutdoorModalProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [caption, setCaption] = useState('Choose a style to share or overlay on your photo');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const captionTimerRef = useRef<number | null>(null);
  const previewBlobRef = useRef<Blob | null>(null);

  const profile = ACTIVITY_PROFILES[session.type];
  const isCycling = session.type === 'cycling';
  const hasRealRoute = (session.routePoints?.length ?? 0) >= 2;
  const distValue = formatDistanceValue(session.distanceKm, isImperial);
  const distUnit = isImperial ? 'mi' : 'km';
  const distFull = formatDistanceWithUnit(session.distanceKm, isImperial);
  const durationText = formatDurationHMS(session.durationSeconds);
  const paceText = formatPace(session.avgSpeedKmh, isImperial);
  const speedText = formatSpeedWithUnit(session.avgSpeedKmh, isImperial);
  const maxSpeedRaw = Math.max(session.maxSpeedKmh ?? 0, session.avgSpeedKmh);
  const maxSpeedText = formatSpeedWithUnit(maxSpeedRaw, isImperial);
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
    if (!hasRealRoute) return null;
    return projectRoutePointsToCanvas(session.routePoints!, 200, 108, 16);
  }, [hasRealRoute, session.routePoints]);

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
      setCaption('Choose a style to share or overlay on your photo');
    }, 2200);
  };

  const renderCardBlob = async (activeIdx: number): Promise<Blob | null> => {
    const size = 1080;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.clearRect(0, 0, size, size);
    const pad = 80;
    const center = size / 2;

    if (activeIdx === 0) {
      // Slide 0: Strava-inspired Dark Obsidian Route Poster
      const bgGrad = ctx.createLinearGradient(0, 0, 0, size);
      bgGrad.addColorStop(0, '#0D1118');
      bgGrad.addColorStop(1, '#090C11');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, size, size);

      // Ambient top-right accent glow
      const glow = ctx.createRadialGradient(size - 160, 140, 20, size - 160, 140, 520);
      glow.addColorStop(0, `${profile.accentColor}22`);
      glow.addColorStop(1, `${profile.accentColor}00`);
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, size, size);

      // Subtle card border
      ctx.strokeStyle = 'rgba(255,255,255,0.10)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(38, 38, size - 76, size - 76, 54);
      ctx.stroke();

      // Header pill: sport icon + label
      ctx.fillStyle = `${profile.accentColor}24`;
      ctx.beginPath();
      ctx.roundRect(pad, 84, 240, 56, 28);
      ctx.fill();
      drawOutdoorActivityGlyph(ctx, session.type, pad + 32, 112, 28, profile.accentColor);

      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = profile.accentColor;
      ctx.font = '700 28px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(profile.label.toUpperCase(), pad + 62, 113);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#9CA3AF';
      ctx.font = '500 28px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(dateDisplay, size - pad, 113);

      // Route Map Panel
      const mapX = pad;
      const mapY = 172;
      const mapW = size - pad * 2;
      const mapH = 420;
      ctx.fillStyle = '#11161F';
      ctx.beginPath();
      ctx.roundRect(mapX, mapY, mapW, mapH, 36);
      ctx.fill();

      // Clip subtle grid inside map panel
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(mapX, mapY, mapW, mapH, 36);
      ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,0.045)';
      ctx.lineWidth = 2;
      for (let gx = mapX + 64; gx < mapX + mapW; gx += 64) {
        ctx.beginPath();
        ctx.moveTo(gx, mapY);
        ctx.lineTo(gx, mapY + mapH);
        ctx.stroke();
      }
      for (let gy = mapY + 64; gy < mapY + mapH; gy += 64) {
        ctx.beginPath();
        ctx.moveTo(mapX, gy);
        ctx.lineTo(mapX + mapW, gy);
        ctx.stroke();
      }

      if (hasRealRoute) {
        const canvasPts = projectRoutePointsToCanvas(session.routePoints!, mapW, mapH, 60).map(
          ([x, y]) => [mapX + x, mapY + y] as [number, number]
        );

        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // Outer glow
        ctx.strokeStyle = `${profile.accentColor}30`;
        ctx.lineWidth = 34;
        ctx.beginPath();
        canvasPts.forEach(([x, y], i) => {
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        // Dark casing
        ctx.strokeStyle = '#090C11';
        ctx.lineWidth = 18;
        ctx.beginPath();
        canvasPts.forEach(([x, y], i) => {
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        // Vibrant route line
        ctx.strokeStyle = profile.accentColor;
        ctx.lineWidth = 10;
        ctx.beginPath();
        canvasPts.forEach(([x, y], i) => {
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        // Start & finish markers
        const firstPt = canvasPts[0];
        const lastPt = canvasPts[canvasPts.length - 1];
        ctx.fillStyle = '#FFFFFF';
        ctx.strokeStyle = '#090C11';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(firstPt[0], firstPt[1], 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = profile.accentColor;
        ctx.beginPath();
        ctx.arc(lastPt[0], lastPt[1], 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Indoor / no-GPS emblem
        ctx.strokeStyle = `${profile.accentColor}40`;
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 12]);
        ctx.beginPath();
        ctx.arc(center, mapY + mapH / 2, 122, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#151B26';
        ctx.strokeStyle = profile.accentColor;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(center, mapY + mapH / 2, 74, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawOutdoorActivityGlyph(ctx, session.type, center, mapY + mapH / 2, 76, profile.accentColor);
      }
      ctx.restore();

      ctx.strokeStyle = 'rgba(255,255,255,0.09)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(mapX, mapY, mapW, mapH, 36);
      ctx.stroke();

      // Primary Hero Stats
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#9CA3AF';
      ctx.font = '600 24px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('DISTANCE', pad, 636);
      ctx.fillText('DURATION', center + 40, 636);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 84px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(distFull, pad, 672);
      ctx.fillText(durationText, center + 40, 672);

      // Divider
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(pad, 790, size - pad * 2, 2);

      // Secondary 3-column metrics
      ctx.fillStyle = '#9CA3AF';
      ctx.font = '600 24px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(isCycling ? 'MAX SPEED' : 'AVG PACE', pad, 818);
      ctx.fillText('AVG SPEED', pad + 320, 818);
      ctx.fillText('CALORIES', pad + 640, 818);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 40px "Source Code Pro", monospace';
      ctx.fillText(isCycling ? maxSpeedText : paceText, pad, 856);
      ctx.fillStyle = '#54BEF7';
      ctx.fillText(speedText, pad + 320, 856);
      ctx.fillStyle = '#FC7059';
      ctx.fillText(`${session.caloriesBurned} kcal`, pad + 640, 856);

      // Footer Brand
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 34px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', pad, 954);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#6B7280';
      ctx.font = '500 24px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(session.gpsMode === 'indoor' ? 'INDOOR SESSION' : 'GPS VERIFIED', size - pad, 960);
    } else if (activeIdx === 1) {
      // Slide 1: Transparent Photo Overlay Sticker (Route + Big Stat)
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 6;

      if (hasRealRoute) {
        const pts = projectRoutePointsToCanvas(session.routePoints!, 560, 260, 28).map(
          ([x, y]) => [center - 280 + x, 130 + y] as [number, number]
        );
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = profile.accentColor;
        ctx.lineWidth = 14;
        ctx.beginPath();
        pts.forEach(([x, y], i) => {
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
      } else {
        drawOutdoorActivityGlyph(ctx, session.type, center, 270, 150, profile.accentColor);
      }

      const startY = hasRealRoute ? 430 : 395;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 144px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(distFull, center, startY);

      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = '600 34px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(
        `${profile.label.toUpperCase()} · ${durationText} · ${isCycling ? speedText : paceText}`,
        center,
        startY + 166
      );

      ctx.fillStyle = profile.accentColor;
      ctx.font = '700 36px "Source Code Pro", monospace';
      ctx.fillText(`${session.caloriesBurned} KCAL`, center, startY + 224);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 50px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', center, startY + 306);
      ctx.restore();
    } else {
      // Slide 2: Transparent Bold Left Ticker Stack (Nike Run Club style)
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.62)';
      ctx.shadowBlur = 20;
      ctx.shadowOffsetY = 5;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'left';

      drawOutdoorActivityGlyph(ctx, session.type, pad + 26, 128, 52, profile.accentColor);
      ctx.fillStyle = profile.accentColor;
      ctx.font = '700 32px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(profile.label.toUpperCase(), pad + 72, 112);

      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.font = '600 30px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('DISTANCE', pad, 198);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 124px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(distFull, pad, 238);

      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.font = '600 30px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText(isCycling ? 'DURATION · AVG SPEED' : 'DURATION · AVG PACE', pad, 412);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 78px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(`${durationText} · ${isCycling ? speedText : paceText}`, pad, 454);

      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.font = '600 30px "Instrument Sans", system-ui, sans-serif';
      ctx.fillText('CALORIES BURNED', pad, 588);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 94px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(`${session.caloriesBurned} kcal`, pad, 630);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '700 50px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('Calothrix', pad, 824);
      ctx.restore();
    }

    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  };

  const summaryText = isCycling
    ? `Calothrix · ${profile.label} (${dateDisplay}) — ${distFull} in ${durationText} · Avg ${speedText} · ${session.caloriesBurned} kcal`
    : `Calothrix · ${profile.label} (${dateDisplay}) — ${distFull} in ${durationText} · ${paceText} · ${session.caloriesBurned} kcal`;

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
      setCaption('Choose a style to share or overlay on your photo');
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
    <div className="fixed inset-0 z-50 bg-[#0B0E13] text-white flex flex-col overflow-y-auto overflow-x-clip">
      <div className="min-h-[100dvh] w-full max-w-md lg:max-w-lg mx-auto flex flex-col px-4 pt-[max(1.1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {/* Header */}
        <header className="flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share screen"
            className="w-10 h-10 rounded-full bg-[#141820] border border-white/12 text-white flex items-center justify-center hover:bg-[#1E2430] active:scale-95 transition-all"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
          <div className="flex flex-col items-center">
            <h1 className="font-headline text-[17px] font-bold tracking-tight text-white">
              Share {profile.label}
            </h1>
            <span className="font-label text-[11px] text-[#9CA3AF]">{dateDisplay}</span>
          </div>
          <span className="w-10" aria-hidden="true" />
        </header>

        {/* Main Card Carousel */}
        <main className="flex-1 flex flex-col items-center justify-center gap-5 py-6">
          <div className="w-full flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setSlideIdx((prev) => (prev - 1 + SLIDES.length) % SLIDES.length)}
              aria-label="Previous share layout"
              className="w-10 h-10 rounded-full bg-[#141820] border border-white/12 text-white flex items-center justify-center shrink-0 hover:bg-[#1E2430] active:scale-95 transition-all"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>

            {/* Card Preview */}
            <div
              className={`w-full max-w-[min(300px,calc(100vw-8.5rem))] aspect-square rounded-[26px] p-4 flex flex-col justify-between select-none relative overflow-hidden ${
                slideIdx === 0
                  ? 'bg-gradient-to-b from-[#0E131B] to-[#090C11] border border-white/12 shadow-[0_24px_60px_rgba(0,0,0,0.6)]'
                  : 'checkerboard-dark border border-white/12'
              }`}
            >
              {slideIdx === 0 && (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full blur-2xl opacity-25"
                    style={{ backgroundColor: profile.accentColor }}
                  />

                  <div className="relative flex items-center justify-between text-[11px]">
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-label font-bold uppercase tracking-wider text-[10px]"
                      style={{
                        backgroundColor: `${profile.accentColor}22`,
                        color: profile.accentColor,
                      }}
                    >
                      <OutdoorActivityIcon type={session.type} className="w-3 h-3" strokeWidth={2.4} />
                      <span>{profile.label}</span>
                    </span>
                    <span className="font-label text-[10px] text-[#9CA3AF]">{dateDisplay}</span>
                  </div>

                  <div className="relative my-2.5 flex-1 rounded-2xl bg-[#11161F] border border-white/8 overflow-hidden flex items-center justify-center">
                    {hasRealRoute && previewRoutePoints ? (
                      <svg viewBox="0 0 200 108" className="w-full h-full" aria-hidden="true">
                        <defs>
                          <pattern id="shareGrid" width="20" height="20" patternUnits="userSpaceOnUse">
                            <path
                              d="M 20 0 L 0 0 0 20"
                              fill="none"
                              stroke="rgba(255,255,255,0.05)"
                              strokeWidth="0.7"
                            />
                          </pattern>
                        </defs>
                        <rect width="200" height="108" fill="url(#shareGrid)" />
                        {(() => {
                          const d = previewRoutePoints
                            .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`)
                            .join(' ');
                          const first = previewRoutePoints[0];
                          const last = previewRoutePoints[previewRoutePoints.length - 1];
                          return (
                            <>
                              <path
                                d={d}
                                fill="none"
                                stroke={profile.accentColor}
                                strokeWidth="10"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                opacity="0.2"
                              />
                              <path
                                d={d}
                                fill="none"
                                stroke="#090C11"
                                strokeWidth="5.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                              <path
                                d={d}
                                fill="none"
                                stroke={profile.accentColor}
                                strokeWidth="3.2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                              <circle
                                cx={first[0]}
                                cy={first[1]}
                                r="3.5"
                                fill="#FFFFFF"
                                stroke="#090C11"
                                strokeWidth="1.5"
                              />
                              <circle
                                cx={last[0]}
                                cy={last[1]}
                                r="4"
                                fill={profile.accentColor}
                                stroke="#090C11"
                                strokeWidth="1.5"
                              />
                            </>
                          );
                        })()}
                      </svg>
                    ) : (
                      <div
                        className="w-16 h-16 rounded-full flex items-center justify-center border border-dashed"
                        style={{
                          borderColor: `${profile.accentColor}66`,
                          color: profile.accentColor,
                        }}
                      >
                        <OutdoorActivityIcon type={session.type} className="w-8 h-8" strokeWidth={2.2} />
                      </div>
                    )}
                  </div>

                  <div className="relative flex flex-col gap-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="block font-label text-[9px] uppercase tracking-wider text-[#9CA3AF]">
                          Distance
                        </span>
                        <span className="font-headline text-lg font-bold text-white tabular-nums">
                          {distFull}
                        </span>
                      </div>
                      <div className="pl-2 border-l border-white/10">
                        <span className="block font-label text-[9px] uppercase tracking-wider text-[#9CA3AF]">
                          Duration
                        </span>
                        <span className="font-mono text-base font-bold text-white tabular-nums">
                          {durationText}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-1.5 border-t border-white/10 text-[10px]">
                      <span className="font-mono text-white/90 tabular-nums">
                        {isCycling ? maxSpeedText : paceText}
                      </span>
                      <span className="font-mono text-[#FC7059] tabular-nums">
                        {session.caloriesBurned} kcal
                      </span>
                      <span className="font-headline font-bold text-white">Calothrix</span>
                    </div>
                  </div>
                </>
              )}

              {slideIdx === 1 && (
                <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 drop-shadow-[0_4px_12px_rgba(0,0,0,0.7)]">
                  {hasRealRoute && previewRoutePoints ? (
                    <svg viewBox="0 0 200 108" className="w-36 h-16" aria-hidden="true">
                      <path
                        d={previewRoutePoints
                          .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p[0]} ${p[1]}`)
                          .join(' ')}
                        fill="none"
                        stroke={profile.accentColor}
                        strokeWidth="4.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : (
                    <div style={{ color: profile.accentColor }}>
                      <OutdoorActivityIcon type={session.type} className="w-11 h-11" strokeWidth={2.2} />
                    </div>
                  )}
                  <div className="flex items-baseline gap-1">
                    <span className="font-headline text-4xl font-bold text-white tabular-nums">
                      {distValue}
                    </span>
                    <span className="font-label text-sm font-semibold text-white/90">
                      {distUnit}
                    </span>
                  </div>
                  <p className="font-label text-[10px] font-semibold uppercase tracking-wider text-white/85">
                    {profile.label} · {durationText} · {isCycling ? speedText : paceText}
                  </p>
                  <span
                    className="font-mono text-[11px] font-bold tabular-nums"
                    style={{ color: profile.accentColor }}
                  >
                    {session.caloriesBurned} kcal
                  </span>
                  <span className="font-headline text-xs font-bold text-white/95 pt-1">
                    Calothrix
                  </span>
                </div>
              )}

              {slideIdx === 2 && (
                <div className="flex-1 flex flex-col justify-center gap-2.5 drop-shadow-[0_4px_12px_rgba(0,0,0,0.7)]">
                  <div
                    className="inline-flex items-center gap-1.5 font-label text-[11px] font-bold uppercase tracking-wider"
                    style={{ color: profile.accentColor }}
                  >
                    <OutdoorActivityIcon type={session.type} className="w-4 h-4" strokeWidth={2.4} />
                    <span>{profile.label}</span>
                  </div>
                  <div>
                    <span className="block font-label text-[9px] font-semibold uppercase tracking-wider text-white/75">
                      Distance
                    </span>
                    <span className="font-headline text-[30px] leading-tight font-bold text-white tabular-nums">
                      {distFull}
                    </span>
                  </div>
                  <div>
                    <span className="block font-label text-[9px] font-semibold uppercase tracking-wider text-white/75">
                      {isCycling ? 'Duration · Avg Speed' : 'Duration · Avg Pace'}
                    </span>
                    <span className="font-headline text-lg leading-tight font-bold text-white tabular-nums">
                      {durationText} · {isCycling ? speedText : paceText}
                    </span>
                  </div>
                  <div>
                    <span className="block font-label text-[9px] font-semibold uppercase tracking-wider text-white/75">
                      Calories
                    </span>
                    <span className="font-headline text-xl leading-tight font-bold text-white tabular-nums">
                      {session.caloriesBurned} kcal
                    </span>
                  </div>
                  <span className="font-headline text-xs font-bold text-white pt-1">
                    Calothrix
                  </span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSlideIdx((prev) => (prev + 1) % SLIDES.length)}
              aria-label="Next share layout"
              className="w-10 h-10 rounded-full bg-[#141820] border border-white/12 text-white flex items-center justify-center shrink-0 hover:bg-[#1E2430] active:scale-95 transition-all"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Subtle Pagination Dots */}
          <div className="flex items-center justify-center gap-1" aria-label="Share card indicator">
            {SLIDES.map((s) => {
              const active = slideIdx === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSlideIdx(s.id)}
                  aria-label={s.label}
                  aria-current={active ? 'true' : undefined}
                  className="min-w-[32px] min-h-[36px] flex items-center justify-center rounded-full"
                >
                  <span
                    className={`h-1.5 rounded-full transition-all duration-150 ${
                      active ? 'w-5 bg-white' : 'w-1.5 bg-white/25'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          {/* Primary Share CTA + Secondary Save/Copy */}
          <div className="w-full max-w-xs flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              style={{ backgroundColor: profile.accentColor }}
              className="w-full min-h-[52px] rounded-full text-[#121316] font-headline text-sm font-bold uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg hover:brightness-95 active:scale-[0.98] transition-all"
            >
              <Share2 className="w-4 h-4" aria-hidden="true" />
              <span>Share Now</span>
            </button>

            <div className="w-full grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => void handleSaveImage()}
                aria-label="Save card PNG"
                className="min-h-11 px-4 rounded-full border border-white/12 bg-[#141820] text-white font-label text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#1E2430] active:scale-95 transition-all"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Save PNG</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopySummary()}
                aria-label="Copy activity card"
                className="min-h-11 px-4 rounded-full border border-white/12 bg-[#141820] text-white font-label text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#1E2430] active:scale-95 transition-all"
              >
                <Copy className="w-4 h-4" aria-hidden="true" />
                <span>Copy</span>
              </button>
            </div>

            <p className="font-body text-[12px] text-[#9CA3AF] text-center">{caption}</p>
          </div>
        </main>
      </div>

      {previewUrl && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Save outdoor card preview"
          onClick={() => setPreviewUrl(null)}
          className="fixed inset-0 z-60 bg-black/80 backdrop-blur-xs flex items-center justify-center px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-3xl bg-[#141820] text-white p-4 flex flex-col gap-3 border border-white/15 shadow-2xl"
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
