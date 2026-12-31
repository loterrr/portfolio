import { WRAPPED_CHAPTER_TITLES, WRAPPED_THEMES, type WrappedThemeTokens } from "./wrapped-themes.ts";
import {
  CARD_DURATION_MS,
  easeOutCubic,
  easeOutExpo,
  easeOutQuart,
  getCardTimelineState,
  windowProgress,
} from "./wrapped-timeline.ts";
import { WRAPPED_CARD_IDS, type WrappedSummary, type WrappedThemeId } from "./wrapped-types.ts";

const numberFormat = new Intl.NumberFormat("en-US");

const PAD_X = 72;
const REF_W = 1080;
const REF_H = 1920;
const CONTENT_W = REF_W - PAD_X * 2;
const HEADER_RULE_Y = 120;
const FOOTER_RULE_Y = 1796;

let fontsPromise: Promise<void> | null = null;

export function ensureWrappedCanvasFonts(): Promise<void> {
  if (typeof document === "undefined" || typeof FontFace === "undefined") {
    return Promise.resolve();
  }
  if (!fontsPromise) {
    const specs: Array<[string, string, string]> = [
      ["Bodoni Moda", "/fonts/wrapped/bodoni-moda-400.ttf", "400"],
      ["Jost", "/fonts/wrapped/jost-400.ttf", "400"],
      ["Jost", "/fonts/wrapped/jost-500.ttf", "500"],
      ["JetBrains Mono", "/fonts/wrapped/jetbrains-mono-400.ttf", "400"],
    ];
    fontsPromise = Promise.allSettled(
      specs.map(async ([family, url, weight]) => {
        const face = new FontFace(family, `url(${url})`, { weight, style: "normal" });
        const loaded = await face.load();
        document.fonts.add(loaded);
      }),
    ).then(() => document.fonts.ready.then(() => undefined));
  }
  return fontsPromise;
}

function loadImageWithTimeout(src: string, timeoutMs: number): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), timeoutMs);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

export async function preloadWrappedImages(
  summary: WrappedSummary,
  timeoutMs = 4000,
): Promise<Map<string, HTMLImageElement>> {
  const urls = new Set<string>();
  if (summary.profile.avatarUrl) urls.add(summary.profile.avatarUrl);
  if (summary.topBuild?.thumbnailUrl) urls.add(summary.topBuild.thumbnailUrl);
  for (const project of summary.projects) {
    if (project.thumbnailUrl && urls.size < 5) urls.add(project.thumbnailUrl);
  }

  const loaded = await Promise.all(
    [...urls].map(async (url) => [url, await loadImageWithTimeout(url, timeoutMs)] as const),
  );

  const map = new Map<string, HTMLImageElement>();
  for (const [url, img] of loaded) {
    if (img) map.set(url, img);
  }
  return map;
}

function drawAnimatedCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  borderColor: string,
  progress: number,
  scaleFrom = 1.045,
) {
  const p = Math.max(0, Math.min(1, progress));
  if (p <= 0.01) return;

  const zoom = scaleFrom - (scaleFrom - 1) * p;
  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = w / Math.max(1, h);
  let drawW = w;
  let drawH = h;
  let drawX = x;
  let drawY = y;
  if (imgRatio > boxRatio) {
    drawW = h * imgRatio;
    drawX = x - (drawW - w) / 2;
  } else {
    drawH = w / imgRatio;
    drawY = y - (drawH - h) / 2;
  }

  ctx.save();
  ctx.globalAlpha *= p;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();

  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.translate(cx, cy);
  ctx.scale(zoom, zoom);
  ctx.translate(-cx, -cy);
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  ctx.restore();

  ctx.save();
  ctx.globalAlpha *= p;
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.stroke();
  ctx.restore();
}

function drawAnimatedRule(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  color: string,
  progress: number,
  lineWidth = 2,
) {
  const p = Math.max(0, Math.min(1, progress));
  if (p <= 0.005) return;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + width * p, y);
  ctx.stroke();
  ctx.restore();
}

function drawMaskedTextLine(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  baselineY: number,
  fontSize: number,
  progress: number,
  options: {
    align?: "left" | "right";
    clipWidth?: number;
    minAlpha?: number;
    riseMultiplier?: number;
  } = {},
) {
  const p = Math.max(0, Math.min(1, progress));
  const minAlpha = options.minAlpha ?? 0;
  const alpha = minAlpha + (1 - minAlpha) * Math.min(1, p * 1.15);
  if (alpha <= 0.01) return;

  const clipTop = baselineY - fontSize * 1.08;
  const clipHeight = fontSize * 1.42;
  const clipX = options.align === "right" ? x - (options.clipWidth ?? CONTENT_W) : x - 8;
  const clipW = options.clipWidth ?? CONTENT_W + 16;
  const rise = (1 - p) * fontSize * (options.riseMultiplier ?? 0.72);
  const drawX = options.align === "right" ? x - ctx.measureText(text).width : x;

  ctx.save();
  ctx.beginPath();
  ctx.rect(clipX, clipTop, clipW, clipHeight);
  ctx.clip();
  ctx.globalAlpha *= alpha;
  ctx.fillText(text, drawX, baselineY + rise);
  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  return lines.slice(0, maxLines);
}

function drawFolioSlotText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  color: string,
  align: "left" | "right",
  yOffset = 0,
  alpha = 1,
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textBaseline = "alphabetic";
  ctx.globalAlpha *= alpha;
  const drawX = align === "right" ? x - ctx.measureText(text).width : x;
  ctx.fillText(text, drawX, y + yOffset);
  ctx.restore();
}

function drawFolioChrome(
  ctx: CanvasRenderingContext2D,
  summary: WrappedSummary,
  theme: WrappedThemeTokens,
  activeCardIndex: number,
  transition: ReturnType<typeof getCardTimelineState>["transition"],
) {
  // Header clipped slots for rolling index & chapter title handoff
  ctx.save();
  ctx.beginPath();
  ctx.rect(PAD_X - 4, 48, CONTENT_W + 8, 62);
  ctx.clip();

  const idxFont = '400 28px "JetBrains Mono", monospace';
  const titleFont = '400 28px "Jost", sans-serif';
  const headerY = 94;

  if (transition) {
    const p = transition.easedProgress;
    const fromIdxLabel = `${String(transition.fromCardIndex + 1).padStart(2, "0")} / 09`;
    const toIdxLabel = `${String(transition.toCardIndex + 1).padStart(2, "0")} / 09`;
    const fromTitle = WRAPPED_CHAPTER_TITLES[WRAPPED_CARD_IDS[transition.fromCardIndex] ?? "cover"];
    const toTitle = WRAPPED_CHAPTER_TITLES[WRAPPED_CARD_IDS[transition.toCardIndex] ?? "cover"];

    const outAlpha = Math.max(0, 1 - p * 1.45);
    const inAlpha = Math.min(1, p * 1.35);
    const rollDist = 38;

    drawFolioSlotText(ctx, fromIdxLabel, PAD_X, headerY, idxFont, theme.muted, "left", -rollDist * p, outAlpha);
    drawFolioSlotText(
      ctx,
      toIdxLabel,
      PAD_X,
      headerY,
      idxFont,
      theme.muted,
      "left",
      rollDist * (1 - p),
      inAlpha,
    );

    drawFolioSlotText(
      ctx,
      fromTitle,
      REF_W - PAD_X,
      headerY,
      titleFont,
      theme.muted,
      "right",
      -rollDist * 0.75 * p,
      outAlpha,
    );
    drawFolioSlotText(
      ctx,
      toTitle,
      REF_W - PAD_X,
      headerY,
      titleFont,
      theme.muted,
      "right",
      rollDist * 0.75 * (1 - p),
      inAlpha,
    );
  } else {
    const cardId = WRAPPED_CARD_IDS[activeCardIndex] ?? "cover";
    const idxLabel = `${String(activeCardIndex + 1).padStart(2, "0")} / 09`;
    drawFolioSlotText(ctx, idxLabel, PAD_X, headerY, idxFont, theme.muted, "left");
    drawFolioSlotText(
      ctx,
      WRAPPED_CHAPTER_TITLES[cardId],
      REF_W - PAD_X,
      headerY,
      titleFont,
      theme.muted,
      "right",
    );
  }
  ctx.restore();

  // Top anchored hairline rule
  ctx.strokeStyle = theme.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(PAD_X, HEADER_RULE_Y);
  ctx.lineTo(REF_W - PAD_X, HEADER_RULE_Y);
  ctx.stroke();

  // Bottom anchored hairline rule & footer
  ctx.beginPath();
  ctx.moveTo(PAD_X, FOOTER_RULE_Y);
  ctx.lineTo(REF_W - PAD_X, FOOTER_RULE_Y);
  ctx.stroke();

  ctx.fillStyle = theme.muted;
  ctx.font = '400 26px "Jost", sans-serif';
  ctx.textBaseline = "alphabetic";
  ctx.fillText(summary.watermark, PAD_X, 1850);

  ctx.font = '400 26px "JetBrains Mono", monospace';
  const yrStr = String(summary.year);
  ctx.fillText(yrStr, REF_W - PAD_X - ctx.measureText(yrStr).width, 1850);
}

function drawCardBody(
  ctx: CanvasRenderingContext2D,
  summary: WrappedSummary,
  theme: WrappedThemeTokens,
  cardIndex: number,
  localTimeMs: number,
  images: Map<string, HTMLImageElement>,
) {
  const cardId = WRAPPED_CARD_IDS[cardIndex] ?? "cover";
  const t = Math.max(0, Math.min(CARD_DURATION_MS, localTimeMs));
  const gh = summary.github;
  const db = summary.db;
  const topBuild = summary.topBuild;

  ctx.textBaseline = "alphabetic";

  if (cardId === "cover") {
    // Non-blank Frame 0: backdrop, pill, monumental year, and creator card stay legible at t=0
    const motifSettle = windowProgress(t, 0, 900, easeOutCubic);
    const yearSettle = windowProgress(t, 0, 460, easeOutQuart);
    const subtitleRuleP = windowProgress(t, 140, 480, easeOutQuart);
    const cardSettle = windowProgress(t, 60, 460, easeOutCubic);
    const avatarSettle = windowProgress(t, 40, 500, easeOutCubic);
    const ledgerRuleP = windowProgress(t, 220, 460, easeOutQuart);

    // 1. Soft dual radial accent glows
    const drawAura = (cx: number, cy: number, radius: number) => {
      ctx.save();
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      grad.addColorStop(0, theme.accentSoft);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, HEADER_RULE_Y + 2, REF_W, FOOTER_RULE_Y - HEADER_RULE_Y - 4);
      ctx.restore();
    };
    drawAura(840, 480, 620);
    drawAura(200, 1460, 520);

    // 2. Concentric orbital rings & print registration crosshairs
    ctx.save();
    ctx.globalAlpha *= 0.72 + 0.28 * motifSettle;
    ctx.translate(820, 480);
    const ringScale = 0.95 + 0.05 * motifSettle;
    ctx.scale(ringScale, ringScale);
    ctx.rotate(((1 - motifSettle) * 10 * Math.PI) / 180);

    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 390, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 530, 0, Math.PI * 2);
    ctx.stroke();

    ctx.save();
    ctx.strokeStyle = theme.accent;
    ctx.globalAlpha *= 0.42;
    ctx.setLineDash([12, 18]);
    ctx.beginPath();
    ctx.arc(0, 0, 285, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    ctx.restore();

    const drawRegistrationMark = (x: number, y: number, arm = 24) => {
      ctx.save();
      ctx.strokeStyle = theme.muted;
      ctx.globalAlpha *= 0.45;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - arm, y);
      ctx.lineTo(x + arm, y);
      ctx.moveTo(x, y - arm);
      ctx.lineTo(x, y + arm);
      ctx.stroke();
      ctx.restore();
    };
    drawRegistrationMark(980, 210);
    drawRegistrationMark(100, 1460);

    // 3. Edition masthead pill
    const pillText = "FULL RECAP · 09 CHAPTERS";
    ctx.save();
    ctx.font = '400 24px "JetBrains Mono", monospace';
    const pillTextW = ctx.measureText(pillText).width;
    const pillW = pillTextW + 78;
    const pillH = 56;
    const pillX = PAD_X;
    const pillY = 200;

    ctx.fillStyle = theme.accentSoft;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 28);
    ctx.fill();

    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 28);
    ctx.stroke();

    ctx.fillStyle = theme.accent;
    ctx.beginPath();
    ctx.arc(pillX + 28, pillY + pillH / 2, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = theme.ink;
    ctx.textBaseline = "middle";
    ctx.fillText(pillText, pillX + 50, pillY + pillH / 2 + 1);
    ctx.restore();

    // 4. Monumental year & subtitle row
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = theme.ink;
    ctx.font = '400 286px "Bodoni Moda", Georgia, serif';
    drawMaskedTextLine(ctx, String(summary.year), PAD_X, 545, 286, yearSettle, {
      minAlpha: 0.94,
      riseMultiplier: 0.06,
    });

    const subLabel = "Portfolio Wrapped";
    const stampLabel = "YEAR IN REVIEW";
    ctx.font = '400 48px "Bodoni Moda", Georgia, serif';
    const subW = ctx.measureText(subLabel).width;
    ctx.fillStyle = theme.ink;
    drawMaskedTextLine(ctx, subLabel, PAD_X, 635, 48, windowProgress(t, 80, 440, easeOutQuart), {
      minAlpha: 0.92,
      riseMultiplier: 0.14,
      clipWidth: subW + 24,
    });

    ctx.font = '400 22px "JetBrains Mono", monospace';
    const stampW = ctx.measureText(stampLabel).width;
    ctx.save();
    ctx.globalAlpha *= 0.85 + 0.15 * subtitleRuleP;
    ctx.fillStyle = theme.muted;
    ctx.fillText(stampLabel, REF_W - PAD_X - stampW, 628);
    ctx.restore();

    const midRuleStartX = PAD_X + subW + 28;
    const midRuleEndX = REF_W - PAD_X - stampW - 28;
    if (midRuleEndX > midRuleStartX) {
      ctx.save();
      ctx.globalAlpha *= 0.72;
      drawAnimatedRule(ctx, midRuleStartX, 622, midRuleEndX - midRuleStartX, theme.accent, subtitleRuleP, 2);
      ctx.restore();
    }

    // 5. Elevated creator card
    const cardX = PAD_X;
    const cardY = 875;
    const cardW = CONTENT_W;
    const cardH = 290;
    const cardDy = (1 - cardSettle) * 18;

    ctx.save();
    ctx.globalAlpha *= 0.9 + 0.1 * cardSettle;
    ctx.translate(0, cardDy);

    ctx.fillStyle = theme.surface;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 34);
    ctx.fill();

    ctx.strokeStyle = theme.border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 34);
    ctx.stroke();

    const avatar = images.get(summary.profile.avatarUrl);
    const metaX = avatar ? cardX + 40 + 210 + 36 : cardX + 44;
    const metaMaxW = REF_W - PAD_X - 36 - metaX;

    if (avatar) {
      drawAnimatedCoverImage(
        ctx,
        avatar,
        cardX + 40,
        cardY + 40,
        210,
        210,
        34,
        theme.accent,
        0.94 + 0.06 * avatarSettle,
        1.035,
      );
    }

    ctx.fillStyle = theme.ink;
    ctx.font = '400 50px "Bodoni Moda", Georgia, serif';
    const nameLines = wrapTextLines(ctx, summary.profile.name, metaMaxW, 2);
    const nameStartY = nameLines.length > 1 ? cardY + 104 : cardY + 128;
    nameLines.forEach((line, i) => {
      const lp = windowProgress(t, 120 + i * 60, 440, easeOutQuart);
      drawMaskedTextLine(ctx, line, metaX, nameStartY + i * 56, 50, lp, {
        minAlpha: 0.92,
        riseMultiplier: 0.18,
        clipWidth: metaMaxW + 16,
      });
    });

    const handleY = nameStartY + (nameLines.length - 1) * 56 + 48;
    const handleP = windowProgress(t, 200, 400, easeOutCubic);
    ctx.save();
    ctx.globalAlpha *= 0.8 + 0.2 * handleP;
    ctx.fillStyle = theme.accent;
    ctx.font = '400 30px "JetBrains Mono", monospace';
    ctx.fillText(summary.profile.handle, metaX, handleY + (1 - handleP) * 10);
    ctx.restore();

    const roleP = windowProgress(t, 260, 400, easeOutCubic);
    ctx.save();
    ctx.globalAlpha *= 0.75 + 0.25 * roleP;
    ctx.fillStyle = theme.muted;
    ctx.font = '400 30px "Jost", sans-serif';
    wrapTextLines(ctx, summary.profile.role, metaMaxW, 1).forEach((line) => {
      ctx.fillText(line, metaX, handleY + 46 + (1 - roleP) * 10);
    });
    ctx.restore();
    ctx.restore();

    // 6. Bottom 3-stat editorial ledger (settles cleanly at 140 + 160 + 700 = 1000ms)
    drawAnimatedRule(ctx, PAD_X, 1495, CONTENT_W, theme.line, ledgerRuleP, 2);

    const coverStats: Array<[string, number]> = gh
      ? [
          ["BUILDS", summary.projects.length],
          ["CONTRIBUTIONS", gh.contributions.total],
          ["VISITS", db.totalVisits],
        ]
      : [
          ["BUILDS", summary.projects.length],
          ["VISITS", db.totalVisits],
          ["LIKES", db.totalLikes],
        ];
    const colW = CONTENT_W / 3;

    coverStats.forEach(([label, targetValue], idx) => {
      const colX = PAD_X + idx * colW;
      const textX = idx === 0 ? colX : colX + 28;
      const rowP = windowProgress(t, 140 + idx * 80, 420, easeOutCubic);
      const countP = windowProgress(t, 140 + idx * 80, 700, easeOutQuart);
      const animatedVal = numberFormat.format(Math.round(targetValue * countP));

      if (idx > 0) {
        ctx.save();
        ctx.strokeStyle = theme.line;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(colX, 1538);
        ctx.lineTo(colX, 1538 + 132 * ledgerRuleP);
        ctx.stroke();
        ctx.restore();
      }

      if (rowP <= 0.01) return;

      ctx.save();
      ctx.globalAlpha *= rowP;
      ctx.translate(0, (1 - rowP) * 12);
      ctx.fillStyle = theme.ink;
      ctx.font = '400 68px "Bodoni Moda", Georgia, serif';
      ctx.fillText(animatedVal, textX, 1612);

      ctx.fillStyle = theme.muted;
      ctx.font = '400 24px "JetBrains Mono", monospace';
      ctx.fillText(label, textX, 1662);
      ctx.restore();
    });
  } else if (cardId === "code") {
    if (!gh) {
      const headP = windowProgress(t, 40, 480, easeOutQuart);
      ctx.fillStyle = theme.ink;
      ctx.font = '400 76px "Bodoni Moda", Georgia, serif';
      wrapTextLines(ctx, "GitHub stats unavailable", CONTENT_W, 2).forEach((line, i) =>
        drawMaskedTextLine(ctx, line, PAD_X, 820 + i * 88, 76, headP),
      );
    } else {
      const heroP = windowProgress(t, 40, 480, easeOutQuart);
      const countP = windowProgress(t, 60, 740, easeOutQuart);
      const leadP = windowProgress(t, 150, 420, easeOutCubic);
      const footerRuleP = windowProgress(t, 320, 480, easeOutQuart);

      const animatedTotal = Math.round(gh.contributions.total * countP);
      ctx.fillStyle = theme.ink;
      ctx.font = '400 168px "Bodoni Moda", Georgia, serif';
      drawMaskedTextLine(ctx, numberFormat.format(animatedTotal), PAD_X, 370, 168, heroP, {
        riseMultiplier: 0.42,
      });

      ctx.save();
      ctx.globalAlpha *= leadP;
      ctx.fillStyle = theme.secondary;
      ctx.font = '400 34px "Jost", sans-serif';
      ctx.fillText(
        `contributions across ${numberFormat.format(gh.contributions.activeDays)} active days`,
        PAD_X,
        430 + (1 - leadP) * 14,
      );
      ctx.restore();

      // 16x7 diagonal dot matrix wave-in (finishes at 15*16 + 6*18 + 260 = 608ms)
      const cols = 16;
      const rows = 7;
      const cell = 48;
      const gap = 10;
      const startY = 590;
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < rows; r++) {
          const delay = c * 16 + r * 18;
          const wave = windowProgress(t, delay, 260, easeOutCubic);
          if (wave <= 0.01) continue;
          const lv = gh.heatmap[c * rows + r] ?? 0;
          const dotX = PAD_X + c * (cell + gap);
          const dotY = startY + r * (cell + gap);
          const scale = 0.65 + 0.35 * wave;
          const cx = dotX + cell / 2;
          const cy = dotY + cell / 2;

          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(scale, scale);
          ctx.fillStyle = lv >= 3 ? theme.accent : lv === 2 ? theme.secondary : lv === 1 ? theme.muted : theme.line;
          ctx.globalAlpha *= (lv === 3 ? 0.65 : lv === 1 ? 0.45 : 1) * wave;
          ctx.beginPath();
          ctx.roundRect(-cell / 2, -cell / 2, cell, cell, 6);
          ctx.fill();
          ctx.restore();
        }
      }

      drawAnimatedRule(ctx, PAD_X, 1520, CONTENT_W, theme.line, footerRuleP);

      const stats: Array<[string, string]> = [
        ["Longest streak", `${gh.contributions.longestStreak} days`],
        ["Pull requests", numberFormat.format(gh.contributions.pullRequests)],
        ["Peak month", gh.contributions.peakMonth],
      ];
      stats.forEach(([label, val], idx) => {
        const sp = windowProgress(t, 420 + idx * 80, 380, easeOutCubic);
        if (sp <= 0.01) return;
        const x = PAD_X + idx * (CONTENT_W / 3);
        ctx.save();
        ctx.globalAlpha *= sp;
        ctx.translate(0, (1 - sp) * 16);
        ctx.fillStyle = theme.muted;
        ctx.font = '400 26px "Jost", sans-serif';
        ctx.fillText(label, x, 1580);
        ctx.fillStyle = theme.ink;
        ctx.font = '500 36px "Jost", sans-serif';
        ctx.fillText(val, x, 1632);
        ctx.restore();
      });
    }
  } else if (cardId === "repos") {
    const leadP = windowProgress(t, 160, 420, easeOutCubic);
    ctx.fillStyle = theme.ink;
    ctx.font = '400 78px "Bodoni Moda", Georgia, serif';
    const heading = gh ? `${numberFormat.format(gh.publicRepositories)} public repositories` : "Public repositories";
    wrapTextLines(ctx, heading, CONTENT_W, 2).forEach((line, i) => {
      const hp = windowProgress(t, 40 + i * 70, 460, easeOutQuart);
      drawMaskedTextLine(ctx, line, PAD_X, 310 + i * 86, 78, hp);
    });

    ctx.save();
    ctx.globalAlpha *= leadP;
    ctx.fillStyle = theme.secondary;
    ctx.font = '400 32px "Jost", sans-serif';
    ctx.fillText(
      gh ? `${numberFormat.format(gh.contributions.newRepositories)} new repositories started in ${summary.year}` : "Repository activity unavailable",
      PAD_X,
      500 + (1 - leadP) * 14,
    );
    ctx.restore();

    const repos = gh?.topRepositories.slice(0, 3) ?? [];
    const maxCommits = repos[0]?.commits || 1;
    repos.forEach((repo, idx) => {
      const rowP = windowProgress(t, 200 + idx * 105, 420, easeOutCubic);
      const barP = windowProgress(t, 280 + idx * 115, 580, easeOutExpo);
      const y = 860 + idx * 210;

      ctx.save();
      ctx.globalAlpha *= rowP;
      ctx.translate(0, (1 - rowP) * 18);

      ctx.fillStyle = theme.ink;
      ctx.font = `500 ${idx === 0 ? 44 : 36}px "Jost", sans-serif`;
      ctx.fillText(`#${idx + 1} ${repo.name}`, PAD_X, y);

      ctx.fillStyle = theme.muted;
      ctx.font = '400 26px "Jost", sans-serif';
      const lw = ctx.measureText(repo.language).width;
      ctx.fillText(repo.language, REF_W - PAD_X - lw, y);

      ctx.fillStyle = theme.line;
      ctx.beginPath();
      ctx.roundRect(PAD_X, y + 26, CONTENT_W, 10, 5);
      ctx.fill();

      if (barP > 0.005) {
        const fillW = Math.max(8, CONTENT_W * (repo.commits / maxCommits) * barP);
        ctx.fillStyle = idx === 0 ? theme.accent : theme.ink;
        ctx.beginPath();
        ctx.roundRect(PAD_X, y + 26, fillW, 10, 5);
        ctx.fill();
      }
      ctx.restore();
    });
  } else if (cardId === "stack") {
    const langs = gh?.languages ?? [];
    const lead = langs[0];
    const leadP = windowProgress(t, 160, 420, easeOutCubic);

    ctx.fillStyle = theme.ink;
    ctx.font = '400 78px "Bodoni Moda", Georgia, serif';
    const headline = lead ? `${lead.name} led at ${lead.percent}%` : `${summary.topStack[0] ?? "TypeScript"} led the stack`;
    wrapTextLines(ctx, headline, CONTENT_W, 2).forEach((line, i) => {
      const hp = windowProgress(t, 40 + i * 70, 460, easeOutQuart);
      drawMaskedTextLine(ctx, line, PAD_X, 310 + i * 88, 78, hp);
    });

    ctx.save();
    ctx.globalAlpha *= leadP;
    ctx.fillStyle = theme.secondary;
    ctx.font = '400 30px "Jost", sans-serif';
    ctx.fillText(
      lead ? "Share of public repository bytes" : "Primary technologies across shipped builds",
      PAD_X,
      490 + (1 - leadP) * 14,
    );
    ctx.restore();

    if (langs.length > 0) {
      const shades = [theme.accent, theme.ink, theme.secondary, theme.muted, theme.line];
      const ribbonP = windowProgress(t, 200, 620, easeOutExpo);
      if (ribbonP > 0.005) {
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(PAD_X, 660, CONTENT_W * ribbonP, 28, 6);
        ctx.clip();
        let cursorX = PAD_X;
        langs.forEach((l, idx) => {
          const segW = Math.max(4, (l.percent / 100) * CONTENT_W - 4);
          ctx.fillStyle = shades[idx] ?? shades[4];
          ctx.fillRect(cursorX, 660, segW, 28);
          cursorX += segW + 4;
        });
        ctx.restore();
      }

      langs.forEach((l, idx) => {
        const rowP = windowProgress(t, 280 + idx * 80, 400, easeOutCubic);
        const y = 780 + idx * 96;
        ctx.save();
        ctx.globalAlpha *= rowP;
        ctx.translate(0, (1 - rowP) * 14);
        ctx.fillStyle = theme.secondary;
        ctx.font = '400 32px "Jost", sans-serif';
        ctx.fillText(l.name, PAD_X, y);
        ctx.fillStyle = theme.ink;
        ctx.font = '500 32px "Jost", sans-serif';
        const pctText = `${l.percent}%`;
        ctx.fillText(pctText, REF_W - PAD_X - ctx.measureText(pctText).width, y);
        ctx.restore();

        if (idx < langs.length - 1) {
          drawAnimatedRule(ctx, PAD_X, y + 32, CONTENT_W, theme.line, windowProgress(t, 300 + idx * 80, 400, easeOutQuart));
        }
      });
    }

    const footRuleP = windowProgress(t, 520, 440, easeOutQuart);
    const footTextP = windowProgress(t, 600, 400, easeOutCubic);
    drawAnimatedRule(ctx, PAD_X, 1608, CONTENT_W, theme.line, footRuleP);
    ctx.save();
    ctx.globalAlpha *= footTextP;
    ctx.fillStyle = theme.muted;
    ctx.font = '400 28px "Jost", sans-serif';
    ctx.fillText(summary.topStack.join(" · ") || "TypeScript · React · Next.js", PAD_X, 1660 + (1 - footTextP) * 10);
    ctx.restore();
  } else if (cardId === "builds") {
    const heroP = windowProgress(t, 40, 480, easeOutQuart);
    const countP = windowProgress(t, 60, 680, easeOutQuart);
    const leadP = windowProgress(t, 150, 420, easeOutCubic);

    const countVal = Math.round(summary.projects.length * countP);
    ctx.fillStyle = theme.ink;
    ctx.font = '400 168px "Bodoni Moda", Georgia, serif';
    drawMaskedTextLine(ctx, String(countVal), PAD_X, 370, 168, heroP, { riseMultiplier: 0.42 });

    ctx.save();
    ctx.globalAlpha *= leadP;
    ctx.fillStyle = theme.secondary;
    ctx.font = '400 34px "Jost", sans-serif';
    ctx.fillText("projects in this edition", PAD_X, 430 + (1 - leadP) * 14);
    ctx.restore();

    const imgs = summary.projects
      .map((p) => (p.thumbnailUrl ? images.get(p.thumbnailUrl) : undefined))
      .filter((img): img is HTMLImageElement => Boolean(img))
      .slice(0, 3);

    if (imgs.length === 1 && imgs[0]) {
      drawAnimatedCoverImage(ctx, imgs[0], PAD_X, 560, CONTENT_W, 540, 16, theme.line, windowProgress(t, 140, 600, easeOutCubic));
    } else {
      if (imgs[0]) {
        drawAnimatedCoverImage(ctx, imgs[0], PAD_X, 560, 520, 540, 16, theme.line, windowProgress(t, 140, 580, easeOutCubic));
      }
      if (imgs[1]) {
        drawAnimatedCoverImage(ctx, imgs[1], PAD_X + 536, 560, 400, 262, 16, theme.line, windowProgress(t, 240, 560, easeOutCubic));
      }
      if (imgs[2]) {
        drawAnimatedCoverImage(ctx, imgs[2], PAD_X + 536, 838, 400, 262, 16, theme.line, windowProgress(t, 340, 560, easeOutCubic));
      }
    }

    const footRuleP = windowProgress(t, 440, 440, easeOutQuart);
    const footTextP = windowProgress(t, 520, 420, easeOutCubic);
    drawAnimatedRule(ctx, PAD_X, 1548, CONTENT_W, theme.line, footRuleP);

    const roster = summary.projects.slice(0, 4).map((p) => p.title).join(" · ");
    const extra = summary.projects.length > 4 ? ` + ${summary.projects.length - 4} more` : "";
    ctx.save();
    ctx.globalAlpha *= footTextP;
    ctx.fillStyle = theme.muted;
    ctx.font = '400 28px "Jost", sans-serif';
    wrapTextLines(ctx, roster ? `${roster}${extra}` : `No projects matched ${summary.year}`, CONTENT_W, 2).forEach(
      (line, i) => ctx.fillText(line, PAD_X, 1600 + i * 40 + (1 - footTextP) * 10),
    );
    ctx.restore();
  } else if (cardId === "reach") {
    const heroP = windowProgress(t, 40, 480, easeOutQuart);
    const countP = windowProgress(t, 60, 740, easeOutQuart);
    const leadP = windowProgress(t, 150, 420, easeOutCubic);

    const animatedVisitors = Math.round(db.uniqueVisitors * countP);
    ctx.fillStyle = theme.ink;
    ctx.font = '400 168px "Bodoni Moda", Georgia, serif';
    drawMaskedTextLine(ctx, numberFormat.format(animatedVisitors), PAD_X, 370, 168, heroP, {
      riseMultiplier: 0.42,
    });

    ctx.save();
    ctx.globalAlpha *= leadP;
    ctx.fillStyle = theme.secondary;
    ctx.font = '400 34px "Jost", sans-serif';
    ctx.fillText(`people explored ${numberFormat.format(db.totalVisits)} visits`, PAD_X, 430 + (1 - leadP) * 14);
    ctx.restore();

    const places = db.topLocations.slice(0, 4);
    const maxVisits = places[0]?.visits || 1;
    places.forEach((pl, idx) => {
      const rowP = windowProgress(t, 200 + idx * 95, 400, easeOutCubic);
      const barP = windowProgress(t, 270 + idx * 100, 560, easeOutExpo);
      const y = 840 + idx * 170;

      ctx.save();
      ctx.globalAlpha *= rowP;
      ctx.translate(0, (1 - rowP) * 16);
      ctx.fillStyle = theme.secondary;
      ctx.font = '400 32px "Jost", sans-serif';
      ctx.fillText(`${pl.city}, ${pl.country}`, PAD_X, y);

      ctx.fillStyle = theme.ink;
      ctx.font = '500 32px "Jost", sans-serif';
      const val = numberFormat.format(pl.visits);
      ctx.fillText(val, REF_W - PAD_X - ctx.measureText(val).width, y);

      ctx.fillStyle = theme.line;
      ctx.beginPath();
      ctx.roundRect(PAD_X, y + 24, CONTENT_W, 8, 4);
      ctx.fill();

      if (barP > 0.005) {
        ctx.fillStyle = idx === 0 ? theme.accent : theme.ink;
        ctx.beginPath();
        ctx.roundRect(PAD_X, y + 24, Math.max(8, CONTENT_W * (pl.visits / maxVisits) * barP), 8, 4);
        ctx.fill();
      }
      ctx.restore();
    });
  } else if (cardId === "likes") {
    const hero = topBuild?.thumbnailUrl ? images.get(topBuild.thumbnailUrl) : undefined;
    const plateP = windowProgress(t, 80, 580, easeOutCubic);
    const capP = windowProgress(t, 200, 420, easeOutCubic);
    const countP = windowProgress(t, 120, 680, easeOutQuart);

    if (hero) {
      drawAnimatedCoverImage(ctx, hero, PAD_X, 240, CONTENT_W, 480, 18, theme.line, plateP);
    }

    ctx.save();
    ctx.globalAlpha *= capP;
    ctx.fillStyle = theme.muted;
    ctx.font = '400 30px "Jost", sans-serif';
    const caption = topBuild
      ? `${topBuild.title} · ${numberFormat.format(Math.round(topBuild.likes * countP))} of ${numberFormat.format(db.totalLikes)} total likes`
      : `${numberFormat.format(Math.round(db.totalLikes * countP))} total likes`;
    ctx.fillText(caption, PAD_X, (hero ? 775 : 340) + (1 - capP) * 12);
    ctx.restore();

    if (db.featuredQuote) {
      ctx.fillStyle = theme.ink;
      ctx.font = '400 54px "Bodoni Moda", Georgia, serif';
      const lines = wrapTextLines(ctx, `“${db.featuredQuote.body}”`, CONTENT_W, 5);
      lines.forEach((line, i) => {
        const lp = windowProgress(t, 280 + i * 75, 440, easeOutQuart);
        drawMaskedTextLine(ctx, line, PAD_X, 1140 + i * 66, 54, lp);
      });
      const attrP = windowProgress(t, 360 + lines.length * 70, 400, easeOutCubic);
      ctx.save();
      ctx.globalAlpha *= attrP;
      ctx.fillStyle = theme.muted;
      ctx.font = '400 28px "Jost", sans-serif';
      ctx.fillText(`${db.featuredQuote.name} · ${db.featuredQuote.projectTitle}`, PAD_X, 1560 + (1 - attrP) * 10);
      ctx.restore();
    } else {
      ctx.fillStyle = theme.secondary;
      ctx.font = '400 52px "Bodoni Moda", Georgia, serif';
      wrapTextLines(
        ctx,
        `${numberFormat.format(db.totalLikes)} likes and ${numberFormat.format(db.approvedComments)} approved comments in ${summary.year}`,
        CONTENT_W,
        3,
      ).forEach((line, i) => {
        const lp = windowProgress(t, 260 + i * 75, 440, easeOutQuart);
        drawMaskedTextLine(ctx, line, PAD_X, 1200 + i * 66, 52, lp);
      });
    }
  } else if (cardId === "persona") {
    const eyebrowP = windowProgress(t, 40, 380, easeOutCubic);
    ctx.save();
    ctx.globalAlpha *= eyebrowP;
    ctx.fillStyle = theme.muted;
    ctx.font = '400 30px "Jost", sans-serif';
    ctx.fillText(`Earned from ${summary.year} work`, PAD_X, 310 + (1 - eyebrowP) * 12);
    ctx.restore();

    ctx.fillStyle = theme.ink;
    ctx.font = '400 108px "Bodoni Moda", Georgia, serif';
    wrapTextLines(ctx, summary.persona.title, CONTENT_W, 3).forEach((line, i) => {
      const hp = windowProgress(t, 120 + i * 80, 500, easeOutQuart);
      drawMaskedTextLine(ctx, line, PAD_X, 440 + i * 114, 108, hp);
    });

    summary.persona.evidence.forEach(([label, value], idx) => {
      const rowP = windowProgress(t, 360 + idx * 95, 400, easeOutCubic);
      const y = 1260 + idx * 110;
      ctx.save();
      ctx.globalAlpha *= rowP;
      ctx.translate(0, (1 - rowP) * 16);
      ctx.fillStyle = theme.secondary;
      ctx.font = '400 34px "Jost", sans-serif';
      ctx.fillText(label, PAD_X, y);
      ctx.fillStyle = theme.ink;
      ctx.font = '500 34px "Jost", sans-serif';
      ctx.fillText(value, REF_W - PAD_X - ctx.measureText(value).width, y);
      ctx.restore();

      if (idx < summary.persona.evidence.length - 1) {
        drawAnimatedRule(ctx, PAD_X, y + 36, CONTENT_W, theme.line, windowProgress(t, 390 + idx * 95, 420, easeOutQuart));
      }
    });
  } else {
    const avatar = images.get(summary.profile.avatarUrl);
    const headP = windowProgress(t, 60, 460, easeOutQuart);
    if (avatar) {
      drawAnimatedCoverImage(ctx, avatar, PAD_X, 240, 104, 104, 52, theme.line, headP, 1.04);
    }

    ctx.fillStyle = theme.ink;
    ctx.font = '400 64px "Bodoni Moda", Georgia, serif';
    drawMaskedTextLine(ctx, `${summary.year} Wrapped`, avatar ? PAD_X + 132 : PAD_X, 294, 64, headP);

    ctx.save();
    ctx.globalAlpha *= headP;
    ctx.fillStyle = theme.muted;
    ctx.font = '400 28px "Jost", sans-serif';
    ctx.fillText(summary.profile.name, avatar ? PAD_X + 132 : PAD_X, 338 + (1 - headP) * 10);
    ctx.restore();

    const rows: Array<[string, string]> = [
      ["Top build", topBuild?.title ?? "Portfolio"],
      ["Lead language", gh?.languages[0]?.name ?? summary.topStack[0] ?? "TypeScript"],
      ["Contributions", gh ? numberFormat.format(gh.contributions.total) : "—"],
      ["Longest streak", gh ? `${gh.contributions.longestStreak} days` : "—"],
      ["Portfolio visits", numberFormat.format(db.totalVisits)],
      ["Total likes", numberFormat.format(db.totalLikes)],
    ];
    rows.forEach(([label, value], idx) => {
      // Latest row settles at 320 + 5*85 + 400 = 1145ms (< 1260ms)
      const rowP = windowProgress(t, 280 + idx * 80, 400, easeOutCubic);
      const y = 780 + idx * 140;
      ctx.save();
      ctx.globalAlpha *= rowP;
      ctx.translate(0, (1 - rowP) * 14);
      ctx.fillStyle = theme.secondary;
      ctx.font = '400 34px "Jost", sans-serif';
      ctx.fillText(label, PAD_X, y);
      ctx.fillStyle = theme.ink;
      ctx.font = '500 34px "Jost", sans-serif';
      ctx.fillText(value, REF_W - PAD_X - ctx.measureText(value).width, y);
      ctx.restore();

      if (idx < rows.length - 1) {
        drawAnimatedRule(ctx, PAD_X, y + 42, CONTENT_W, theme.line, windowProgress(t, 320 + idx * 80, 400, easeOutQuart));
      }
    });
  }
}

/**
 * Draw one deterministic timeline frame in 1080x1920 reference space scaled to target dimensions.
 * Handles anchored folio chrome, rolling chapter header, editorial sheet-slide transitions,
 * and optional Card 09 -> Card 01 loop seam for seamless GIFs.
 */
export function renderWrappedTimelineFrame(
  ctx: CanvasRenderingContext2D,
  summary: WrappedSummary,
  themeId: WrappedThemeId,
  elapsedMs: number,
  width: number,
  height: number,
  images: Map<string, HTMLImageElement>,
  options: { loopSeam?: boolean } = {},
): void {
  const theme = WRAPPED_THEMES[themeId];
  const timeline = getCardTimelineState(elapsedMs, options);

  ctx.save();
  ctx.scale(width / REF_W, height / REF_H);

  // Full solid editorial background
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, REF_W, REF_H);

  // Clipped stage between anchored header rule and footer rule
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, HEADER_RULE_Y + 2, REF_W, FOOTER_RULE_Y - HEADER_RULE_Y - 4);
  ctx.clip();

  if (timeline.transition) {
    const { fromCardIndex, toCardIndex, easedProgress: p } = timeline.transition;
    const isLoopSeam = toCardIndex === 0 && fromCardIndex === WRAPPED_CARD_IDS.length - 1;

    // Outgoing chapter recedes slightly to the left
    ctx.save();
    const outScale = 1 - 0.035 * p;
    const outAlpha = Math.max(0, 1 - p * 1.15);
    const outTx = -120 * p;
    ctx.globalAlpha = outAlpha;
    ctx.translate(REF_W / 2 + outTx, REF_H / 2);
    ctx.scale(outScale, outScale);
    ctx.translate(-REF_W / 2, -REF_H / 2);
    drawCardBody(ctx, summary, theme, fromCardIndex, CARD_DURATION_MS, images);
    ctx.restore();

    // Incoming sheet slides across with a subtle leading editorial hairline
    const incomingTx = (1 - p) * REF_W;
    ctx.save();
    ctx.translate(incomingTx, 0);

    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, HEADER_RULE_Y + 2, REF_W, FOOTER_RULE_Y - HEADER_RULE_Y - 4);

    ctx.strokeStyle = theme.line;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, HEADER_RULE_Y + 2);
    ctx.lineTo(0, FOOTER_RULE_Y - 2);
    ctx.stroke();

    ctx.globalAlpha = 0.25 + 0.75 * Math.min(1, p * 1.45);
    const incomingLocalMs = isLoopSeam ? 0 : timeline.localTimeMs;
    drawCardBody(ctx, summary, theme, toCardIndex, incomingLocalMs, images);
    ctx.restore();
  } else {
    drawCardBody(ctx, summary, theme, timeline.cardIndex, timeline.localTimeMs, images);
  }

  ctx.restore();

  // Draw anchored folio header/footer on top of stage transitions
  drawFolioChrome(ctx, summary, theme, timeline.cardIndex, timeline.transition);

  ctx.restore();
}

/** Backwards-compatible wrapper rendering one card at a local card timestamp. */
export function renderWrappedFrame(
  ctx: CanvasRenderingContext2D,
  summary: WrappedSummary,
  themeId: WrappedThemeId,
  cardIndex: number,
  localTimeMs: number,
  width: number,
  height: number,
  images: Map<string, HTMLImageElement>,
): void {
  const clampedCard = Math.max(0, Math.min(WRAPPED_CARD_IDS.length - 1, cardIndex));
  const clampedLocal = Math.max(0, Math.min(CARD_DURATION_MS, localTimeMs));
  renderWrappedTimelineFrame(
    ctx,
    summary,
    themeId,
    clampedCard * CARD_DURATION_MS + clampedLocal,
    width,
    height,
    images,
    { loopSeam: false },
  );
}
