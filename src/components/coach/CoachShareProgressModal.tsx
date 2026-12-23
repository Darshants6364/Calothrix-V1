import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Loader2,
  MoreHorizontal,
  Share,
  Star,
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

const CALOTHRIX_LOGO_SRC = '/assets/aistudio/calotrix-macro-c-app-icon_1x_1e4fec73.png';

interface CoachShareProgressModalProps {
  open: boolean;
  client: CoachClient;
  coachName: string;
  coachAvatarUrl?: string;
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

function drawImageCoverTop(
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
  const offsetY = y;
  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

function drawStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  color: string
) {
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const rad = i % 2 === 0 ? outerR : innerR;
    const px = cx + Math.cos(angle) * rad;
    const py = cy + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length === maxLines - 1) {
        const remaining = words.slice(i).join(' ');
        lines.push(truncateText(ctx, remaining, maxWidth));
        return lines;
      }
      current = words[i];
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'C';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getWeekNumber(weekText: string): number {
  const match = weekText.match(/\d+/);
  const parsed = match ? Number.parseInt(match[0], 10) : 4;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 4;
}

function getClientQuote(
  deltaKg: number,
  weekNumber: number,
  coachName: string
): string {
  const firstName = coachName.trim().split(/\s+/)[0] || 'Alex';
  const absDelta = Math.abs(deltaKg).toFixed(1);
  if (deltaKg < -0.05) {
    return `"Dropped ${absDelta} kg in ${weekNumber} weeks without feeling restricted. Coach ${firstName}'s macro targets kept me locked in."`;
  }
  if (deltaKg > 0.05) {
    return `"Added ${absDelta} kg of solid progress in ${weekNumber} weeks. Coach ${firstName}'s plan kept my training and macros locked in."`;
  }
  return `"Stayed dialed in for ${weekNumber} straight weeks. Coach ${firstName}'s macro targets and check-ins kept me consistent."`;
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
  coachName: string,
  logoImg: HTMLImageElement | null
) {
  // Divider
  ctx.fillStyle = '#E2E4E9';
  ctx.fillRect(x, y, w, 2);

  const rowCenterY = y + 60;

  // Real Calothrix app logo on the left
  const logoSize = 48;
  const logoX = x;
  const logoY = rowCenterY - logoSize / 2;
  if (logoImg) {
    ctx.save();
    drawRoundedRect(ctx, logoX, logoY, logoSize, logoSize, 13);
    ctx.clip();
    drawImageCover(ctx, logoImg, logoX, logoY, logoSize, logoSize);
    ctx.restore();
    drawRoundedRect(ctx, logoX, logoY, logoSize, logoSize, 13);
    ctx.strokeStyle = 'rgba(20, 22, 25, 0.08)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else {
    drawRoundedRect(ctx, logoX, logoY, logoSize, logoSize, 13);
    ctx.fillStyle = '#1E2025';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 28px "Wix Madefor Display", system-ui, sans-serif';
    ctx.fillText('C', logoX + logoSize / 2, rowCenterY + 1);
  }

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#141619';
  ctx.font = '700 32px "Wix Madefor Display", system-ui, -apple-system, sans-serif';
  ctx.fillText('Calothrix', logoX + logoSize + 16, rowCenterY);

  // Horizontal pill rating badge ([★ 4.9]) on the far right
  const pillW = 112;
  const pillH = 44;
  const pillX = x + w - pillW;
  const pillY = rowCenterY - pillH / 2;

  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
  ctx.fillStyle = '#FFFBEB';
  ctx.fill();
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Amber 5-point star on the left inside the pill
  drawStar(ctx, pillX + 28, rowCenterY, 10.5, 4.8, '#F59E0B');

  // Crisp dark mono "4.9" on the right inside the pill
  ctx.fillStyle = '#141619';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '700 22px "Source Code Pro", ui-monospace, monospace';
  ctx.fillText('4.9', pillX + 49, rowCenterY + 1);

  // Coach name right before the pill badge
  const textRightX = pillX - 16;
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#525660';
  ctx.font = '500 24px "Instrument Sans", system-ui, -apple-system, sans-serif';
  const calothrixLabelW = ctx.measureText('Calothrix').width;
  const maxCoachW = Math.max(80, textRightX - (logoX + logoSize + 16 + calothrixLabelW + 24));
  const coachLabel = truncateText(ctx, `Coach ${coachName}`, maxCoachW);
  ctx.fillText(coachLabel, textRightX, rowCenterY);
}

interface RenderCardParams {
  slideIdx: number;
  client: CoachClient;
  coachName: string;
  coachAvatarUrl?: string;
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
  coachAvatarUrl,
  weekText,
  metrics,
}: RenderCardParams): Promise<Blob | null> {
  const photos = client.progressPhotos ?? [];
  const beforePhoto = photos[0];
  const afterPhoto = photos[1] ?? photos[0];

  const [beforeImg, afterImg, logoImg, coachAvatarImg] = await Promise.all([
    slideIdx === 0 ? loadImageSafe(beforePhoto?.imageUrl) : Promise.resolve(null),
    slideIdx === 0 || slideIdx === 2
      ? loadImageSafe(afterPhoto?.imageUrl)
      : Promise.resolve(null),
    loadImageSafe(CALOTHRIX_LOGO_SRC),
    slideIdx === 2 ? loadImageSafe(coachAvatarUrl) : Promise.resolve(null),
  ]);

  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const weekNumber = getWeekNumber(weekText);
  const macroHitPct = Math.min(
    100,
    Math.max(0, Math.round((metrics.macroDaysHit / 7) * 100))
  );

  // Page backdrop
  ctx.fillStyle = '#F2F5F8';
  ctx.fillRect(0, 0, W, H);

  // Card dimensions
  const cardX = 64;
  const cardY = 96;
  const cardW = W - cardX * 2;
  const cardH = H - cardY * 2;

  if (slideIdx === 1) {
    // Slide 1: Stat Poster (matches calothrix_progress_card_magazine_split)
    ctx.save();
    ctx.shadowColor = 'rgba(17, 24, 39, 0.09)';
    ctx.shadowBlur = 52;
    ctx.shadowOffsetY = 20;
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 52);
    ctx.fillStyle = '#F4F6F9';
    ctx.fill();
    ctx.restore();

    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 52);
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 3;
    ctx.stroke();

    const pad = 44;
    const innerX = cardX + pad;
    const innerW = cardW - pad * 2;

    // Dark Stat Hero Block
    const heroX = innerX;
    const heroY = cardY + pad;
    const heroW = innerW;
    const heroH = 588;

    drawRoundedRect(ctx, heroX, heroY, heroW, heroH, 38);
    ctx.fillStyle = '#1E2025';
    ctx.fill();

    const hPad = 48;
    const hInnerX = heroX + hPad;
    const hInnerW = heroW - hPad * 2;

    // Header row: VERIFIED RESULT + green goal pill
    const headerRowY = heroY + 66;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#A1A6B0';
    ctx.font = '600 26px "Instrument Sans", system-ui, -apple-system, sans-serif';
    const verifiedLbl = 'VERIFIED RESULT';
    const verifiedW = ctx.measureText(verifiedLbl).width;
    ctx.fillText(verifiedLbl, hInnerX, headerRowY);

    ctx.font = '600 24px "Instrument Sans", system-ui, -apple-system, sans-serif';
    const pillPadX = 24;
    const maxGoalW = Math.max(120, hInnerW - verifiedW - 28 - pillPadX * 2);
    const goalText = truncateText(ctx, client.goalLabel, maxGoalW);
    const goalPillW = ctx.measureText(goalText).width + pillPadX * 2;
    const goalPillH = 50;
    const goalPillX = hInnerX + hInnerW - goalPillW;
    const goalPillY = headerRowY - goalPillH / 2;

    drawRoundedRect(ctx, goalPillX, goalPillY, goalPillW, goalPillH, goalPillH / 2);
    ctx.fillStyle = '#15803D';
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(goalText, goalPillX + goalPillW / 2, headerRowY + 1);

    // Oversized delta stat + weight progression
    const statY = heroY + 230;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 104px "Wix Madefor Display", system-ui, sans-serif';
    const deltaDrawW = ctx.measureText(metrics.deltaLabel).width;
    ctx.fillText(metrics.deltaLabel, hInnerX, statY);

    const progMaxW = Math.max(140, hInnerW - deltaDrawW - 28);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = '600 32px "Source Code Pro", ui-monospace, monospace';
    ctx.fillText(
      truncateText(
        ctx,
        `${metrics.startKg.toFixed(1)} → ${client.currentWeightKg.toFixed(1)} kg`,
        progMaxW
      ),
      hInnerX + hInnerW,
      statY - 12
    );

    // Progress bar
    const progY = heroY + 286;
    const progH = 20;
    drawRoundedRect(ctx, hInnerX, progY, hInnerW, progH, progH / 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.fill();

    const fillW = Math.max(progH, (hInnerW * metrics.pctToGoal) / 100);
    drawRoundedRect(ctx, hInnerX, progY, fillW, progH, progH / 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    // Divider above 3-col metrics strip
    const divY = heroY + 372;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(hInnerX, divY, hInnerW, 2);

    // 3-Column Metrics Strip
    const metricValY = heroY + 462;
    const metricLblY = heroY + 518;
    const colW = hInnerW / 3;

    // Col 1: Duration
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 46px "Wix Madefor Display", system-ui, sans-serif';
    ctx.fillText(`${weekNumber} Wks`, hInnerX, metricValY);
    ctx.fillStyle = '#A1A6B0';
    ctx.font = '500 26px "Instrument Sans", system-ui, sans-serif';
    ctx.fillText('Duration', hInnerX, metricLblY);

    // Col 2: Sessions
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 46px "Wix Madefor Display", system-ui, sans-serif';
    ctx.fillText(
      `${metrics.workoutsDone}/${metrics.plannedWorkouts}`,
      hInnerX + colW * 1.5,
      metricValY
    );
    ctx.fillStyle = '#A1A6B0';
    ctx.font = '500 26px "Instrument Sans", system-ui, sans-serif';
    ctx.fillText('Sessions', hInnerX + colW * 1.5, metricLblY);

    // Col 3: Macros Hit
    ctx.textAlign = 'right';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 46px "Wix Madefor Display", system-ui, sans-serif';
    ctx.fillText(`${macroHitPct}%`, hInnerX + hInnerW, metricValY);
    ctx.fillStyle = '#A1A6B0';
    ctx.font = '500 26px "Instrument Sans", system-ui, sans-serif';
    ctx.fillText('Macros Hit', hInnerX + hInnerW, metricLblY);

    // Client Review Quote Card
    const quoteX = innerX;
    const quoteY = heroY + heroH + 36;
    const quoteW = innerW;
    const quoteH = 310;

    drawRoundedRect(ctx, quoteX, quoteY, quoteW, quoteH, 36);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    drawRoundedRect(ctx, quoteX, quoteY, quoteW, quoteH, 36);
    ctx.strokeStyle = '#E5E7EB';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    const qPad = 42;
    const qInnerX = quoteX + qPad;
    const qInnerW = quoteW - qPad * 2;
    const starsY = quoteY + 62;

    for (let i = 0; i < 5; i += 1) {
      drawStar(ctx, qInnerX + 16 + i * 36, starsY, 14.5, 6.6, '#15803D');
    }

    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#525660';
    ctx.font = '600 26px "Instrument Sans", system-ui, sans-serif';
    ctx.fillText(
      truncateText(ctx, `${client.name} · Client`, qInnerW - 210),
      qInnerX + qInnerW,
      starsY + 1
    );

    const quoteStr = getClientQuote(metrics.deltaKg, weekNumber, coachName);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#141619';
    ctx.font = '500 34px "Instrument Sans", system-ui, -apple-system, sans-serif';
    const qLines = wrapTextLines(ctx, quoteStr, qInnerW, 3);
    qLines.forEach((line, idx) => {
      ctx.fillText(line, qInnerX, quoteY + 114 + idx * 50);
    });

    // Footer: Real Calothrix logo + Coach name + green-tinted [★ 4.9] pill
    const footCenterY = cardY + cardH - 84;
    const logoSize = 52;
    const logoX = innerX + 8;
    const logoY = footCenterY - logoSize / 2;

    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(logoX + logoSize / 2, footCenterY, logoSize / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      drawImageCover(ctx, logoImg, logoX, logoY, logoSize, logoSize);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(logoX + logoSize / 2, footCenterY, logoSize / 2, 0, Math.PI * 2);
      ctx.fillStyle = '#1E2025';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 28px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('C', logoX + logoSize / 2, footCenterY + 1);
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#141619';
    ctx.font = '700 34px "Wix Madefor Display", system-ui, sans-serif';
    const calothrixW = ctx.measureText('Calothrix').width;
    ctx.fillText('Calothrix', logoX + logoSize + 18, footCenterY);

    // Green-tinted [★ 4.9] pill
    const pillW = 114;
    const pillH = 48;
    const pillX = innerX + innerW - pillW - 8;
    const pillY = footCenterY - pillH / 2;

    drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fillStyle = '#E8F5EC';
    ctx.fill();
    ctx.strokeStyle = 'rgba(21, 128, 61, 0.2)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    drawStar(ctx, pillX + 29, footCenterY, 11, 5, '#15803D');

    ctx.fillStyle = '#141619';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '700 24px "Source Code Pro", ui-monospace, monospace';
    ctx.fillText('4.9', pillX + 50, footCenterY + 1);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#525660';
    ctx.font = '500 26px "Instrument Sans", system-ui, sans-serif';
    const maxCoachNameW = Math.max(80, pillX - 20 - (logoX + logoSize + 18 + calothrixW + 24));
    ctx.fillText(
      truncateText(ctx, `Coach ${coachName}`, maxCoachNameW),
      pillX - 20,
      footCenterY
    );
  } else if (slideIdx === 2) {
    // Slide 2: Hero Spotlight (matches calothrix_progress_card_dark_story)
    ctx.save();
    ctx.shadowColor = 'rgba(14, 17, 22, 0.28)';
    ctx.shadowBlur = 58;
    ctx.shadowOffsetY = 24;
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 52);
    ctx.fillStyle = '#141619';
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 52);
    ctx.clip();

    // Full-bleed portrait photo or clean dark fallback
    if (afterImg) {
      drawImageCoverTop(ctx, afterImg, cardX, cardY, cardW, cardH);
    } else {
      const bgGrad = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
      bgGrad.addColorStop(0, '#2A2D34');
      bgGrad.addColorStop(1, '#141619');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(cardX, cardY, cardW, cardH);

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.font = '700 240px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(client.initials, cardX + cardW / 2, cardY + cardH * 0.42);
    }

    // Top scrim
    const topScrim = ctx.createLinearGradient(cardX, cardY, cardX, cardY + 240);
    topScrim.addColorStop(0, 'rgba(12, 13, 16, 0.75)');
    topScrim.addColorStop(1, 'rgba(12, 13, 16, 0)');
    ctx.fillStyle = topScrim;
    ctx.fillRect(cardX, cardY, cardW, 240);

    // Bottom scrim
    const botScrimY = cardY + cardH - 580;
    const botScrim = ctx.createLinearGradient(cardX, botScrimY, cardX, cardY + cardH);
    botScrim.addColorStop(0, 'rgba(12, 13, 16, 0)');
    botScrim.addColorStop(0.5, 'rgba(12, 13, 16, 0.85)');
    botScrim.addColorStop(1, 'rgba(12, 13, 16, 1)');
    ctx.fillStyle = botScrim;
    ctx.fillRect(cardX, botScrimY, cardW, 580);

    // Top overlay pills
    const topY = cardY + 42;
    const brandPillX = cardX + 40;
    const brandPillH = 68;
    const bLogoSize = 44;
    ctx.font = '700 30px "Wix Madefor Display", system-ui, sans-serif';
    const bTextW = ctx.measureText('Calothrix').width;
    const brandPillW = 18 + bLogoSize + 14 + bTextW + 24;

    drawRoundedRect(ctx, brandPillX, topY, brandPillW, brandPillH, brandPillH / 2);
    ctx.fillStyle = 'rgba(20, 22, 25, 0.75)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const bLogoX = brandPillX + 18;
    const bLogoY = topY + (brandPillH - bLogoSize) / 2;
    if (logoImg) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(bLogoX + bLogoSize / 2, bLogoY + bLogoSize / 2, bLogoSize / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      drawImageCover(ctx, logoImg, bLogoX, bLogoY, bLogoSize, bLogoSize);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(bLogoX + bLogoSize / 2, bLogoY + bLogoSize / 2, bLogoSize / 2, 0, Math.PI * 2);
      ctx.fillStyle = '#2A2D34';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 24px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText('C', bLogoX + bLogoSize / 2, bLogoY + bLogoSize / 2 + 1);
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 30px "Wix Madefor Display", system-ui, sans-serif';
    ctx.fillText('Calothrix', bLogoX + bLogoSize + 14, topY + brandPillH / 2 + 1);

    // Right white win tag
    const winText = `${weekNumber}-WEEK WIN`;
    ctx.font = '700 24px "Instrument Sans", system-ui, sans-serif';
    const winW = ctx.measureText(winText).width + 52;
    const winH = 60;
    const winX = cardX + cardW - 40 - winW;
    const winY = topY + 4;

    drawRoundedRect(ctx, winX, winY, winW, winH, winH / 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();

    ctx.fillStyle = '#141619';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(winText, winX + winW / 2, winY + winH / 2 + 1);

    // Bottom floating glass card
    const glassX = cardX + 34;
    const glassW = cardW - 68;
    const glassH = 266;
    const glassY = cardY + cardH - 34 - glassH;

    drawRoundedRect(ctx, glassX, glassY, glassW, glassH, 38);
    ctx.fillStyle = 'rgba(20, 22, 25, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const gPad = 42;
    const gInnerX = glassX + gPad;
    const gInnerW = glassW - gPad * 2;

    // Client Name + metrics row
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 58px "Wix Madefor Display", system-ui, sans-serif';
    const deltaTextW = ctx.measureText(metrics.deltaLabel).width;
    ctx.fillText(metrics.deltaLabel, gInnerX + gInnerW, glassY + 86);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 42px "Wix Madefor Display", system-ui, sans-serif';
    ctx.fillText(
      truncateText(ctx, client.name, gInnerW - deltaTextW - 36),
      gInnerX,
      glassY + 66
    );

    ctx.fillStyle = '#A1A6B0';
    ctx.font = '500 26px "Source Code Pro", ui-monospace, monospace';
    ctx.fillText(
      truncateText(
        ctx,
        `${metrics.startKg.toFixed(1)} → ${client.currentWeightKg.toFixed(1)} kg · ${metrics.workoutsDone}/${metrics.plannedWorkouts} workouts`,
        gInnerW - deltaTextW - 28
      ),
      gInnerX,
      glassY + 120
    );

    // Subtle divider
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(gInnerX, glassY + 162, gInnerW, 2);

    // Bottom coach attribution + translucent [★ 4.9] pill
    const rowY = glassY + 212;
    const avSize = 46;
    const avX = gInnerX;
    const avY = rowY - avSize / 2;

    ctx.save();
    ctx.beginPath();
    ctx.arc(avX + avSize / 2, rowY, avSize / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    if (coachAvatarImg) {
      drawImageCoverTop(ctx, coachAvatarImg, avX, avY, avSize, avSize);
    } else {
      ctx.fillStyle = '#2A2D34';
      ctx.fillRect(avX, avY, avSize, avSize);
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 18px "Wix Madefor Display", system-ui, sans-serif';
      ctx.fillText(getInitials(coachName), avX + avSize / 2, rowY + 1);
    }
    ctx.restore();

    ctx.beginPath();
    ctx.arc(avX + avSize / 2, rowY, avSize / 2, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const rPillW = 110;
    const rPillH = 44;
    const rPillX = gInnerX + gInnerW - rPillW;
    const rPillY = rowY - rPillH / 2;

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.font = '600 28px "Instrument Sans", system-ui, sans-serif';
    const maxSpotlightCoachW = Math.max(80, rPillX - 18 - (avX + avSize + 16));
    ctx.fillText(
      truncateText(ctx, `Coach ${coachName}`, maxSpotlightCoachW),
      avX + avSize + 16,
      rowY
    );

    drawRoundedRect(ctx, rPillX, rPillY, rPillW, rPillH, rPillH / 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();

    drawStar(ctx, rPillX + 27, rowY, 10, 4.6, '#FFFFFF');

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '700 22px "Source Code Pro", ui-monospace, monospace';
    ctx.fillText('4.9', rPillX + 47, rowY + 1);

    ctx.restore();
  } else {
    // Slide 0: Before & After Transformation Photos (unchanged)
    ctx.save();
    ctx.shadowColor = 'rgba(20, 22, 25, 0.08)';
    ctx.shadowBlur = 44;
    ctx.shadowOffsetY = 18;
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 52);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();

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
    const segColors = ['#FF7A66', '#C6F24E', '#5BC0FF'];
    segColors.forEach((color, idx) => {
      drawRoundedRect(ctx, innerX + idx * (segW + barGap), barY, segW, 12, 6);
      ctx.fillStyle = color;
      ctx.fill();
    });

    const footerY = cardY + cardH - 128;
    // Slide 0: Before & After Transformation Photos
    const headerY = barY + 62;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#15803D';
    ctx.font = '700 32px "Source Code Pro", ui-monospace, monospace';
    const slide0DeltaW = ctx.measureText(metrics.deltaLabel).width;
    ctx.fillText(metrics.deltaLabel, innerX + innerW, headerY);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#525660';
    ctx.font = '600 28px "Instrument Sans", system-ui, -apple-system, sans-serif';
    const titleStr = truncateText(
      ctx,
      weekText ? `${client.name.toUpperCase()} · ${weekText.toUpperCase()}` : client.name.toUpperCase(),
      Math.max(120, innerW - slide0DeltaW - 28)
    );
    ctx.fillText(titleStr, innerX, headerY);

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
        label: afterPhoto?.label || weekText || 'Current',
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
    drawFooter(ctx, innerX, footerY, innerW, coachName, logoImg);
  }

  return new Promise((resolve) => {
    try {
      canvas.toBlob((blob) => resolve(blob), 'image/png');
    } catch {
      resolve(null);
    }
  });
}

function ShareCardFooter({
  coachName,
}: {
  coachName: string;
}) {
  return (
    <div className="pt-2.5 border-t border-outline-variant/70 flex items-center justify-between gap-2">
      <span className="inline-flex items-center gap-1.5 font-headline text-[13px] font-bold tracking-tight text-on-surface shrink-0">
        <CalothrixLogo className="w-5 h-5" />
        <span>Calothrix</span>
      </span>

      <span className="inline-flex items-center gap-1.5 min-w-0">
        <span className="font-label text-[11px] font-medium text-on-surface-variant truncate max-w-[122px]">
          Coach {coachName}
        </span>
        <span
          aria-label="Coach rating 4.9 out of 5"
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FFFBEB] border border-[#FDE68A] shrink-0"
        >
          <Star
            className="w-3 h-3 fill-[#F59E0B] text-[#F59E0B]"
            aria-hidden="true"
          />
          <span className="font-mono text-[11px] font-bold text-on-surface tabular-nums leading-none">
            4.9
          </span>
        </span>
      </span>
    </div>
  );
}

export function CoachShareProgressModal({
  open,
  client,
  coachName,
  coachAvatarUrl,
  onClose,
  onShowToast,
}: CoachShareProgressModalProps) {
  const [slideIdx, setSlideIdx] = useState(0);
  const [caption, setCaption] = useState(
    'Branded with Calothrix · Ready to share client progress'
  );
  const [isSaving, setIsSaving] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [beforeFailed, setBeforeFailed] = useState(false);
  const [afterFailed, setAfterFailed] = useState(false);
  const [coachAvatarFailed, setCoachAvatarFailed] = useState(false);
  const captionTimerRef = useRef<number | null>(null);
  const cachedBlobRef = useRef<{ key: string; blob: Blob } | null>(null);
  const previewBlobRef = useRef<Blob | null>(null);

  const metrics = useMemo(() => {
    const startKg =
      client.startWeightKg ??
      client.weightHistory7d[0]?.weightKg ??
      client.currentWeightKg;
    const deltaKg = Number((client.currentWeightKg - startKg).toFixed(1));
    const isGain = client.targetWeightKg > startKg;
    const totalNeeded = Math.abs(startKg - client.targetWeightKg);
    const achieved = isGain
      ? Math.max(0, client.currentWeightKg - startKg)
      : Math.max(0, startKg - client.currentWeightKg);
    const pctToGoal =
      totalNeeded > 0.1
        ? Math.min(100, Math.max(6, Math.round((achieved / totalNeeded) * 100)))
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

  const weekText = client.weekLabel || '';
  const totalWeeks = client.totalWeeks || 0;
  const filename = `calothrix-${client.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')}-progress.png`;
  const cacheKey = `${client.id}-${slideIdx}-${client.currentWeightKg}-${weekText}-${coachName}-${
    coachAvatarUrl || ''
  }-${(client.progressPhotos ?? []).map((p) => p.imageUrl).join('|')}`;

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

  useEffect(() => {
    if (!open) {
      setPreviewUrl(null);
      setIsSaving(false);
      previewBlobRef.current = null;
    }
  }, [open]);

  const photoUrlsKey = (client.progressPhotos ?? []).map((p) => p.imageUrl).join('|');
  useEffect(() => {
    setBeforeFailed(false);
    setAfterFailed(false);
  }, [photoUrlsKey]);

  useEffect(() => {
    setCoachAvatarFailed(false);
  }, [coachAvatarUrl]);

  // Pre-render the active slide PNG so iOS Safari's navigator.share() stays
  // strictly within the user tap gesture (avoids NotAllowedError).
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const renderAfterFonts = async () => {
      try {
        if (typeof document !== 'undefined' && document.fonts?.ready) {
          await document.fonts.ready;
        }
      } catch {
        // Proceed with fallback fonts if font loading API fails
      }
      if (cancelled) return;
      const blob = await renderProgressCardBlob({
        slideIdx,
        client,
        coachName,
        coachAvatarUrl,
        weekText,
        totalWeeks,
        metrics,
      });
      if (!cancelled && blob) {
        cachedBlobRef.current = { key: cacheKey, blob };
      }
    };
    renderAfterFonts().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [
    open,
    slideIdx,
    client,
    coachName,
    coachAvatarUrl,
    weekText,
    totalWeeks,
    metrics,
    cacheKey,
  ]);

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
  const weekNumber = getWeekNumber(weekText);
  const macroHitPct = Math.min(
    100,
    Math.max(0, Math.round((metrics.macroDaysHit / 7) * 100))
  );
  const clientQuote = getClientQuote(metrics.deltaKg, weekNumber, coachName);

  const shareSummaryText = `${client.name}${weekText ? ` · ${totalWeeks > 0 ? `${weekText} of ${totalWeeks}` : weekText}` : ''} with Coach ${coachName} on Calothrix — ${metrics.deltaLabel} (${metrics.pctToGoal}% to goal) · Workouts ${metrics.workoutsDone}/${metrics.plannedWorkouts}`;

  const getCardBlob = async (): Promise<Blob | null> => {
    if (cachedBlobRef.current?.key === cacheKey) {
      return cachedBlobRef.current.blob;
    }
    const blob = await renderProgressCardBlob({
      slideIdx,
      client,
      coachName,
      coachAvatarUrl,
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
        previewBlobRef.current = blob;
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
    const blob =
      previewBlobRef.current ??
      (cachedBlobRef.current?.key === cacheKey ? cachedBlobRef.current.blob : null);
    if (blob && triggerBlobDownload(blob, filename)) {
      onShowToast('Downloaded progress image');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share client progress"
      className="fixed inset-0 z-50 bg-surface-page text-on-surface flex flex-col overflow-y-auto overflow-x-clip"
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
        <main className="flex-1 flex flex-col items-center justify-center gap-4 sm:gap-6 py-4 sm:py-6">
          {/* Card Carousel Row */}
          <div className="w-full flex items-center justify-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={() => setSlideIdx((prev) => (prev + 2) % 3)}
              aria-label="Previous share layout"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-surface border border-outline-variant/80 text-on-surface flex items-center justify-center shrink-0 hover:bg-surface-container-low active:scale-95 transition-all"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>

            {/* Slide 0: Before & After Transformation Photos (unchanged) */}
            {slideIdx === 0 && (
              <div className="flex-1 min-w-0 max-w-[292px] rounded-3xl bg-surface border border-outline-variant/80 p-4 flex flex-col justify-between text-on-surface select-none shadow-[0_8px_24px_rgba(20,22,25,0.08)]">
                {/* Calothrix 3-ring accent bar */}
                <div className="grid grid-cols-3 gap-1 mb-3" aria-hidden="true">
                  <span className="h-1 rounded-full bg-brand-green" />
                  <span className="h-1 rounded-full bg-brand-coral" />
                  <span className="h-1 rounded-full bg-brand-sky" />
                </div>

                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-[11px] font-semibold tracking-wider uppercase text-on-surface-variant truncate">
                      {client.name}{weekText ? ` · ${weekText}` : ''}
                    </span>
                    <span className="font-mono text-xs font-bold text-brand-green tabular-nums shrink-0">
                      {metrics.deltaLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-2xl overflow-hidden bg-surface-container-low border border-outline-variant/80 flex flex-col">
                      {beforePhoto && !beforeFailed ? (
                        <img
                          src={beforePhoto.imageUrl}
                          alt={`${client.name} ${beforePhoto.label}`}
                          referrerPolicy="no-referrer"
                          onError={() => setBeforeFailed(true)}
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
                      {afterPhoto && !afterFailed ? (
                        <img
                          src={afterPhoto.imageUrl}
                          alt={`${client.name} ${afterPhoto.label}`}
                          referrerPolicy="no-referrer"
                          onError={() => setAfterFailed(true)}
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

                  <ShareCardFooter
                    coachName={coachName}
                  />
                </div>
              </div>
            )}

            {/* Slide 1: Stat Poster */}
            {slideIdx === 1 && (
              <div className="flex-1 min-w-0 max-w-[292px] min-h-[332px] sm:min-h-[348px] rounded-[20px] bg-[#F4F6F9] p-3.5 border border-[#E5E7EB] shadow-[0_10px_28px_rgba(17,24,39,0.08)] flex flex-col justify-between gap-2.5 text-[#141619] select-none">
                {/* Bold Dark Stat Hero Block */}
                <div className="rounded-[14px] bg-[#1E2025] p-3.5 text-white flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-[10px] font-semibold uppercase tracking-wider text-[#A1A6B0] shrink-0">
                      Verified Result
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#15803D] text-white font-label text-[10px] font-semibold truncate">
                      {client.goalLabel}
                    </span>
                  </div>

                  {/* Oversized Stat + Weight Drop Bar */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-headline text-[30px] font-bold leading-none tracking-tight text-white tabular-nums">
                        {metrics.deltaLabel}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-white/85 tabular-nums shrink-0">
                        {metrics.startKg.toFixed(1)} → {client.currentWeightKg.toFixed(1)} kg
                      </span>
                    </div>
                    <svg
                      viewBox="0 0 100 6"
                      preserveAspectRatio="none"
                      className="w-full h-1.5 rounded-full overflow-hidden"
                      role="progressbar"
                      aria-valuenow={metrics.pctToGoal}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Progress toward goal"
                    >
                      <rect x="0" y="0" width="100" height="6" rx="3" fill="rgba(255,255,255,0.15)" />
                      <rect
                        x="0"
                        y="0"
                        width={metrics.pctToGoal}
                        height="6"
                        rx="3"
                        fill="#FFFFFF"
                      />
                    </svg>
                  </div>

                  {/* 3-Column Metrics Strip */}
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/10">
                    <div className="flex flex-col">
                      <span className="font-headline text-[14px] font-bold text-white tabular-nums">
                        {weekNumber} Wks
                      </span>
                      <span className="font-label text-[10px] text-[#A1A6B0]">Duration</span>
                    </div>
                    <div className="flex flex-col items-center">
                      <span className="font-headline text-[14px] font-bold text-white tabular-nums">
                        {metrics.workoutsDone}/{metrics.plannedWorkouts}
                      </span>
                      <span className="font-label text-[10px] text-[#A1A6B0]">Sessions</span>
                    </div>
                    <div className="flex flex-col items-end">
                      <span className="font-headline text-[14px] font-bold text-white tabular-nums">
                        {macroHitPct}%
                      </span>
                      <span className="font-label text-[10px] text-[#A1A6B0]">Macros Hit</span>
                    </div>
                  </div>
                </div>

                {/* Client Review Quote Card */}
                <div className="rounded-[14px] bg-white p-3 border border-[#E5E7EB] flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className="flex items-center gap-0.5 shrink-0"
                      aria-label="5 out of 5 stars"
                    >
                      {[0, 1, 2, 3, 4].map((starIdx) => (
                        <Star
                          key={starIdx}
                          className="w-3 h-3 fill-[#15803D] text-[#15803D]"
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                    <span className="font-label text-[10px] font-semibold text-[#525660] truncate">
                      {client.name} · Client
                    </span>
                  </div>
                  <p className="font-body text-[12px] leading-[17px] text-[#141619] text-pretty">
                    {clientQuote}
                  </p>
                </div>

                {/* Brand & Coach Rating Footer */}
                <div className="px-0.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 shrink-0">
                    <CalothrixLogo className="w-5 h-5" />
                    <span className="font-headline text-[13px] font-bold tracking-tight text-[#141619]">
                      Calothrix
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-label text-[11px] font-medium text-[#525660] truncate max-w-[108px]">
                      Coach {coachName}
                    </span>
                    <span
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E8F5EC] border border-[#15803D]/20 shrink-0"
                      aria-label="Coach rating 4.9 out of 5"
                    >
                      <Star
                        className="w-3 h-3 fill-[#15803D] text-[#15803D]"
                        aria-hidden="true"
                      />
                      <span className="font-mono text-[11px] font-bold text-[#141619] tabular-nums leading-none">
                        4.9
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Slide 2: Hero Spotlight */}
            {slideIdx === 2 && (
              <div className="relative flex-1 min-w-0 max-w-[292px] h-[332px] sm:h-[352px] rounded-[20px] overflow-hidden bg-[#141619] shadow-[0_14px_34px_rgba(14,17,22,0.28)] text-white select-none">
                {/* Full-Bleed Portrait Photo */}
                {afterPhoto && !afterFailed ? (
                  <img
                    src={afterPhoto.imageUrl}
                    alt={`${client.name} transformation`}
                    referrerPolicy="no-referrer"
                    onError={() => setAfterFailed(true)}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-b from-[#2A2D34] to-[#141619] flex items-center justify-center">
                    <span className="font-headline text-6xl font-bold text-white/15">
                      {client.initials}
                    </span>
                  </div>
                )}

                {/* Top & Bottom Gradient Scrims */}
                <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#0C0D10]/75 to-transparent pointer-events-none" />
                <div className="absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-[#0C0D10] via-[#0C0D10]/85 to-transparent pointer-events-none" />

                {/* Top Brand & Tag Overlay */}
                <div className="absolute inset-x-3.5 top-3.5 flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#141619]/75 border border-white/15">
                    <CalothrixLogo className="w-4 h-4" />
                    <span className="font-headline text-[12px] font-bold tracking-tight text-white">
                      Calothrix
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white font-label text-[10px] font-bold uppercase tracking-wide text-[#141619]">
                    {weekNumber}-Week Win
                  </span>
                </div>

                {/* Compact Bottom Floating Glass Metric Card */}
                <div className="absolute inset-x-3 bottom-3 rounded-[14px] bg-[#141619]/88 border border-white/15 px-3 py-2.5 flex flex-col gap-2">
                  {/* Client Name + Weight Delta */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-col min-w-0">
                      <span className="font-headline text-[15px] font-bold text-white leading-tight truncate">
                        {client.name}
                      </span>
                      <span className="font-mono text-[10px] text-[#A1A6B0] tabular-nums truncate">
                        {metrics.startKg.toFixed(1)} → {client.currentWeightKg.toFixed(1)} kg ·{' '}
                        {metrics.workoutsDone}/{metrics.plannedWorkouts} workouts
                      </span>
                    </div>
                    <span className="shrink-0 font-headline text-[20px] font-bold leading-none tracking-tight text-white tabular-nums">
                      {metrics.deltaLabel}
                    </span>
                  </div>

                  {/* Coach Attribution & 4.9 Pill */}
                  <div className="pt-1.5 border-t border-white/10 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {coachAvatarUrl && !coachAvatarFailed ? (
                        <img
                          src={coachAvatarUrl}
                          alt={`Coach ${coachName}`}
                          referrerPolicy="no-referrer"
                          onError={() => setCoachAvatarFailed(true)}
                          className="w-4 h-4 rounded-full object-cover object-top border border-white/20 shrink-0"
                        />
                      ) : (
                        <span className="w-4 h-4 rounded-full bg-[#2A2D34] border border-white/20 text-[8px] font-headline font-bold text-white flex items-center justify-center shrink-0">
                          {getInitials(coachName)}
                        </span>
                      )}
                      <span className="font-label text-[11px] font-semibold text-white/90 truncate">
                        Coach {coachName}
                      </span>
                    </div>
                    <span
                      className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/15 border border-white/15"
                      aria-label="Coach rating 4.9 out of 5"
                    >
                      <Star
                        className="w-2.5 h-2.5 fill-white text-white"
                        aria-hidden="true"
                      />
                      <span className="font-mono text-[10px] font-bold text-white tabular-nums leading-none">
                        4.9
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setSlideIdx((prev) => (prev + 1) % 3)}
              aria-label="Next share layout"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-surface border border-outline-variant/80 text-on-surface flex items-center justify-center shrink-0 hover:bg-surface-container-low active:scale-95 transition-all"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Slide Dots */}
          <div
            className="flex items-center justify-center gap-0.5"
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
                className="p-2 inline-flex items-center justify-center"
              >
                <span
                  className={`block h-1.5 rounded-full transition-all ${
                    slideIdx === idx
                      ? 'w-5 bg-primary'
                      : 'w-2 bg-outline-variant hover:bg-on-surface-variant'
                  }`}
                />
              </button>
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
