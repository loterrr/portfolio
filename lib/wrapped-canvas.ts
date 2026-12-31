import { WRAPPED_CHAPTER_TITLES, WRAPPED_THEMES } from "./wrapped-themes.ts";
import { getCardTimelineState } from "./wrapped-timeline.ts";
import { WRAPPED_CARD_IDS, type WrappedSummary, type WrappedThemeId } from "./wrapped-types.ts";

const numberFormat = new Intl.NumberFormat("en-US");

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

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  borderColor: string,
) {
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.clip();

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
  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.stroke();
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

/** Draw one deterministic frame in 1080x1920 reference space scaled to target canvas dimensions. */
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
  const theme = WRAPPED_THEMES[themeId];
  const cardId = WRAPPED_CARD_IDS[cardIndex] ?? "cover";
  const timeline = getCardTimelineState(cardIndex * 3000 + Math.max(0, Math.min(3000, localTimeMs)));

  ctx.save();
  ctx.scale(width / 1080, height / 1920);

  // Background
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, 1080, 1920);

  const padX = 72;
  const contentW = 1080 - padX * 2;
  const yOffset = (1 - timeline.enterProgress) * 18;

  // Folio header
  ctx.fillStyle = theme.muted;
  ctx.font = '400 28px "JetBrains Mono", monospace';
  ctx.textBaseline = "alphabetic";
  ctx.fillText(`${String(cardIndex + 1).padStart(2, "0")} / 09`, padX, 94);

  const chapterTitle = WRAPPED_CHAPTER_TITLES[cardId];
  ctx.font = '400 28px "Jost", sans-serif';
  const titleW = ctx.measureText(chapterTitle).width;
  ctx.fillText(chapterTitle, 1080 - padX - titleW, 94);

  ctx.strokeStyle = theme.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, 120);
  ctx.lineTo(1080 - padX, 120);
  ctx.stroke();

  // Animated body block
  ctx.save();
  ctx.globalAlpha = Math.max(0.05, timeline.enterProgress);
  ctx.translate(0, yOffset);

  const gh = summary.github;
  const db = summary.db;
  const topBuild = summary.topBuild;

  if (cardId === "cover") {
    const avatar = images.get(summary.profile.avatarUrl);
    if (avatar) {
      drawCoverImage(ctx, avatar, padX, 220, 168, 168, 84, theme.line);
    }
    ctx.fillStyle = theme.ink;
    ctx.font = '400 220px "Bodoni Moda", Georgia, serif';
    ctx.fillText(String(summary.year), padX, 620);

    ctx.font = '400 72px "Bodoni Moda", Georgia, serif';
    const nameLines = wrapTextLines(ctx, summary.profile.name, contentW, 2);
    nameLines.forEach((line, i) => ctx.fillText(line, padX, 1420 + i * 82));

    const thesis = gh
      ? `${summary.projects.length} builds shipped, ${numberFormat.format(gh.contributions.total)} contributions, and ${numberFormat.format(db.totalVisits)} portfolio visits`
      : `${summary.projects.length} builds shipped and ${numberFormat.format(db.totalVisits)} portfolio visits`;
    ctx.fillStyle = theme.secondary;
    ctx.font = '400 34px "Jost", sans-serif';
    wrapTextLines(ctx, thesis, contentW, 3).forEach((line, i) => ctx.fillText(line, padX, 1610 + i * 48));
  } else if (cardId === "code") {
    if (!gh) {
      ctx.fillStyle = theme.ink;
      ctx.font = '400 76px "Bodoni Moda", Georgia, serif';
      wrapTextLines(ctx, "GitHub stats unavailable", contentW, 2).forEach((line, i) =>
        ctx.fillText(line, padX, 820 + i * 88),
      );
    } else {
      const animatedTotal = Math.round(gh.contributions.total * timeline.countProgress);
      ctx.fillStyle = theme.ink;
      ctx.font = '400 168px "Bodoni Moda", Georgia, serif';
      ctx.fillText(numberFormat.format(animatedTotal), padX, 370);

      ctx.fillStyle = theme.secondary;
      ctx.font = '400 34px "Jost", sans-serif';
      ctx.fillText(`contributions across ${numberFormat.format(gh.contributions.activeDays)} active days`, padX, 430);

      // 16x7 dot matrix wave-in
      const cols = 16;
      const rows = 7;
      const cell = 48;
      const gap = 10;
      const startY = 590;
      for (let c = 0; c < cols; c++) {
        const wave = Math.max(0, Math.min(1, (localTimeMs - c * 22) / 240));
        if (wave <= 0) continue;
        for (let r = 0; r < rows; r++) {
          const lv = gh.heatmap[c * rows + r] ?? 0;
          ctx.save();
          ctx.fillStyle = lv >= 3 ? theme.accent : lv === 2 ? theme.secondary : lv === 1 ? theme.muted : theme.line;
          ctx.globalAlpha = (lv === 3 ? 0.65 : lv === 1 ? 0.45 : 1) * wave;
          ctx.beginPath();
          ctx.roundRect(padX + c * (cell + gap), startY + r * (cell + gap), cell, cell, 6);
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.strokeStyle = theme.line;
      ctx.beginPath();
      ctx.moveTo(padX, 1520);
      ctx.lineTo(1080 - padX, 1520);
      ctx.stroke();

      const stats: Array<[string, string]> = [
        ["Longest streak", `${gh.contributions.longestStreak} days`],
        ["Pull requests", numberFormat.format(gh.contributions.pullRequests)],
        ["Peak month", gh.contributions.peakMonth],
      ];
      stats.forEach(([label, val], idx) => {
        const x = padX + idx * (contentW / 3);
        ctx.fillStyle = theme.muted;
        ctx.font = '400 26px "Jost", sans-serif';
        ctx.fillText(label, x, 1580);
        ctx.fillStyle = theme.ink;
        ctx.font = '500 36px "Jost", sans-serif';
        ctx.fillText(val, x, 1632);
      });
    }
  } else if (cardId === "repos") {
    ctx.fillStyle = theme.ink;
    ctx.font = '400 78px "Bodoni Moda", Georgia, serif';
    const heading = gh ? `${numberFormat.format(gh.publicRepositories)} public repositories` : "Public repositories";
    wrapTextLines(ctx, heading, contentW, 2).forEach((line, i) => ctx.fillText(line, padX, 310 + i * 86));

    ctx.fillStyle = theme.secondary;
    ctx.font = '400 32px "Jost", sans-serif';
    ctx.fillText(
      gh ? `${numberFormat.format(gh.contributions.newRepositories)} new repositories started in ${summary.year}` : "Repository activity unavailable",
      padX,
      500,
    );

    const repos = gh?.topRepositories.slice(0, 3) ?? [];
    const maxCommits = repos[0]?.commits || 1;
    repos.forEach((repo, idx) => {
      const y = 860 + idx * 210;
      ctx.fillStyle = theme.ink;
      ctx.font = `500 ${idx === 0 ? 44 : 36}px "Jost", sans-serif`;
      ctx.fillText(`#${idx + 1} ${repo.name}`, padX, y);

      ctx.fillStyle = theme.muted;
      ctx.font = '400 26px "Jost", sans-serif';
      const lw = ctx.measureText(repo.language).width;
      ctx.fillText(repo.language, 1080 - padX - lw, y);

      ctx.fillStyle = theme.line;
      ctx.beginPath();
      ctx.roundRect(padX, y + 26, contentW, 10, 5);
      ctx.fill();

      if (timeline.barProgress > 0) {
        const fillW = Math.max(8, contentW * (repo.commits / maxCommits) * timeline.barProgress);
        ctx.fillStyle = idx === 0 ? theme.accent : theme.ink;
        ctx.beginPath();
        ctx.roundRect(padX, y + 26, fillW, 10, 5);
        ctx.fill();
      }
    });
  } else if (cardId === "stack") {
    const langs = gh?.languages ?? [];
    const lead = langs[0];
    ctx.fillStyle = theme.ink;
    ctx.font = '400 78px "Bodoni Moda", Georgia, serif';
    const headline = lead ? `${lead.name} led at ${lead.percent}%` : `${summary.topStack[0] ?? "TypeScript"} led the stack`;
    wrapTextLines(ctx, headline, contentW, 2).forEach((line, i) => ctx.fillText(line, padX, 310 + i * 88));

    ctx.fillStyle = theme.secondary;
    ctx.font = '400 30px "Jost", sans-serif';
    ctx.fillText(lead ? "Share of public repository bytes" : "Primary technologies across shipped builds", padX, 490);

    if (langs.length > 0) {
      const shades = [theme.accent, theme.ink, theme.secondary, theme.muted, theme.line];
      if (timeline.barProgress > 0) {
        let cursorX = padX;
        const totalBarW = contentW * timeline.barProgress;
        langs.forEach((l, idx) => {
          const segW = Math.max(4, (l.percent / 100) * totalBarW - 4);
          ctx.fillStyle = shades[idx] ?? shades[4];
          ctx.fillRect(cursorX, 660, segW, 28);
          cursorX += segW + 4;
        });
      }

      langs.forEach((l, idx) => {
        const y = 780 + idx * 96;
        ctx.fillStyle = theme.secondary;
        ctx.font = '400 32px "Jost", sans-serif';
        ctx.fillText(l.name, padX, y);
        ctx.fillStyle = theme.ink;
        ctx.font = '500 32px "Jost", sans-serif';
        const pctText = `${l.percent}%`;
        ctx.fillText(pctText, 1080 - padX - ctx.measureText(pctText).width, y);
      });
    }

    ctx.fillStyle = theme.muted;
    ctx.font = '400 28px "Jost", sans-serif';
    ctx.fillText(summary.topStack.join(" · ") || "TypeScript · React · Next.js", padX, 1660);
  } else if (cardId === "builds") {
    const countVal = Math.round(summary.projects.length * timeline.countProgress);
    ctx.fillStyle = theme.ink;
    ctx.font = '400 168px "Bodoni Moda", Georgia, serif';
    ctx.fillText(String(countVal), padX, 370);

    ctx.fillStyle = theme.secondary;
    ctx.font = '400 34px "Jost", sans-serif';
    ctx.fillText("projects in this edition", padX, 430);

    const imgs = summary.projects
      .map((p) => (p.thumbnailUrl ? images.get(p.thumbnailUrl) : undefined))
      .filter((img): img is HTMLImageElement => Boolean(img))
      .slice(0, 3);

    if (imgs.length === 1 && imgs[0]) {
      drawCoverImage(ctx, imgs[0], padX, 560, contentW, 540, 16, theme.line);
    } else {
      if (imgs[0]) drawCoverImage(ctx, imgs[0], padX, 560, 520, 540, 16, theme.line);
      if (imgs[1]) drawCoverImage(ctx, imgs[1], padX + 536, 560, 400, 262, 16, theme.line);
      if (imgs[2]) drawCoverImage(ctx, imgs[2], padX + 536, 838, 400, 262, 16, theme.line);
    }

    const roster = summary.projects.slice(0, 4).map((p) => p.title).join(" · ");
    const extra = summary.projects.length > 4 ? ` + ${summary.projects.length - 4} more` : "";
    ctx.fillStyle = theme.muted;
    ctx.font = '400 28px "Jost", sans-serif';
    wrapTextLines(ctx, roster ? `${roster}${extra}` : `No projects matched ${summary.year}`, contentW, 2).forEach(
      (line, i) => ctx.fillText(line, padX, 1600 + i * 40),
    );
  } else if (cardId === "reach") {
    const animatedVisitors = Math.round(db.uniqueVisitors * timeline.countProgress);
    ctx.fillStyle = theme.ink;
    ctx.font = '400 168px "Bodoni Moda", Georgia, serif';
    ctx.fillText(numberFormat.format(animatedVisitors), padX, 370);

    ctx.fillStyle = theme.secondary;
    ctx.font = '400 34px "Jost", sans-serif';
    ctx.fillText(`people explored ${numberFormat.format(db.totalVisits)} visits`, padX, 430);

    const places = db.topLocations.slice(0, 4);
    const maxVisits = places[0]?.visits || 1;
    places.forEach((pl, idx) => {
      const y = 840 + idx * 170;
      ctx.fillStyle = theme.secondary;
      ctx.font = '400 32px "Jost", sans-serif';
      ctx.fillText(`${pl.city}, ${pl.country}`, padX, y);

      ctx.fillStyle = theme.ink;
      ctx.font = '500 32px "Jost", sans-serif';
      const val = numberFormat.format(pl.visits);
      ctx.fillText(val, 1080 - padX - ctx.measureText(val).width, y);

      ctx.fillStyle = theme.line;
      ctx.beginPath();
      ctx.roundRect(padX, y + 24, contentW, 8, 4);
      ctx.fill();

      if (timeline.barProgress > 0) {
        ctx.fillStyle = idx === 0 ? theme.accent : theme.ink;
        ctx.beginPath();
        ctx.roundRect(padX, y + 24, Math.max(8, contentW * (pl.visits / maxVisits) * timeline.barProgress), 8, 4);
        ctx.fill();
      }
    });
  } else if (cardId === "likes") {
    const hero = topBuild?.thumbnailUrl ? images.get(topBuild.thumbnailUrl) : undefined;
    if (hero) {
      drawCoverImage(ctx, hero, padX, 240, contentW, 480, 18, theme.line);
    }
    ctx.fillStyle = theme.muted;
    ctx.font = '400 30px "Jost", sans-serif';
    const caption = topBuild
      ? `${topBuild.title} · ${numberFormat.format(Math.round(topBuild.likes * timeline.countProgress))} of ${numberFormat.format(db.totalLikes)} total likes`
      : `${numberFormat.format(db.totalLikes)} total likes`;
    ctx.fillText(caption, padX, hero ? 775 : 340);

    if (db.featuredQuote) {
      ctx.fillStyle = theme.ink;
      ctx.font = '400 54px "Bodoni Moda", Georgia, serif';
      wrapTextLines(ctx, `“${db.featuredQuote.body}”`, contentW, 5).forEach((line, i) =>
        ctx.fillText(line, padX, 1140 + i * 66),
      );
      ctx.fillStyle = theme.muted;
      ctx.font = '400 28px "Jost", sans-serif';
      ctx.fillText(`${db.featuredQuote.name} · ${db.featuredQuote.projectTitle}`, padX, 1560);
    } else {
      ctx.fillStyle = theme.secondary;
      ctx.font = '400 52px "Bodoni Moda", Georgia, serif';
      wrapTextLines(
        ctx,
        `${numberFormat.format(db.totalLikes)} likes and ${numberFormat.format(db.approvedComments)} approved comments in ${summary.year}`,
        contentW,
        3,
      ).forEach((line, i) => ctx.fillText(line, padX, 1200 + i * 66));
    }
  } else if (cardId === "persona") {
    ctx.fillStyle = theme.muted;
    ctx.font = '400 30px "Jost", sans-serif';
    ctx.fillText(`Earned from ${summary.year} work`, padX, 310);

    ctx.fillStyle = theme.ink;
    ctx.font = '400 108px "Bodoni Moda", Georgia, serif';
    wrapTextLines(ctx, summary.persona.title, contentW, 3).forEach((line, i) =>
      ctx.fillText(line, padX, 440 + i * 114),
    );

    summary.persona.evidence.forEach(([label, value], idx) => {
      const y = 1260 + idx * 110;
      ctx.fillStyle = theme.secondary;
      ctx.font = '400 34px "Jost", sans-serif';
      ctx.fillText(label, padX, y);
      ctx.fillStyle = theme.ink;
      ctx.font = '500 34px "Jost", sans-serif';
      ctx.fillText(value, 1080 - padX - ctx.measureText(value).width, y);
      if (idx < summary.persona.evidence.length - 1) {
        ctx.strokeStyle = theme.line;
        ctx.beginPath();
        ctx.moveTo(padX, y + 36);
        ctx.lineTo(1080 - padX, y + 36);
        ctx.stroke();
      }
    });
  } else {
    const avatar = images.get(summary.profile.avatarUrl);
    if (avatar) {
      drawCoverImage(ctx, avatar, padX, 240, 104, 104, 52, theme.line);
    }
    ctx.fillStyle = theme.ink;
    ctx.font = '400 64px "Bodoni Moda", Georgia, serif';
    ctx.fillText(`${summary.year} Wrapped`, avatar ? padX + 132 : padX, 294);
    ctx.fillStyle = theme.muted;
    ctx.font = '400 28px "Jost", sans-serif';
    ctx.fillText(summary.profile.name, avatar ? padX + 132 : padX, 338);

    const rows: Array<[string, string]> = [
      ["Top build", topBuild?.title ?? "Portfolio"],
      ["Lead language", gh?.languages[0]?.name ?? summary.topStack[0] ?? "TypeScript"],
      ["Contributions", gh ? numberFormat.format(gh.contributions.total) : "—"],
      ["Longest streak", gh ? `${gh.contributions.longestStreak} days` : "—"],
      ["Portfolio visits", numberFormat.format(db.totalVisits)],
      ["Total likes", numberFormat.format(db.totalLikes)],
    ];
    rows.forEach(([label, value], idx) => {
      const y = 780 + idx * 140;
      ctx.fillStyle = theme.secondary;
      ctx.font = '400 34px "Jost", sans-serif';
      ctx.fillText(label, padX, y);
      ctx.fillStyle = theme.ink;
      ctx.font = '500 34px "Jost", sans-serif';
      ctx.fillText(value, 1080 - padX - ctx.measureText(value).width, y);
      if (idx < rows.length - 1) {
        ctx.strokeStyle = theme.line;
        ctx.beginPath();
        ctx.moveTo(padX, y + 42);
        ctx.lineTo(1080 - padX, y + 42);
        ctx.stroke();
      }
    });
  }

  ctx.restore();

  // Folio footer
  ctx.strokeStyle = theme.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, 1796);
  ctx.lineTo(1080 - padX, 1796);
  ctx.stroke();

  ctx.fillStyle = theme.muted;
  ctx.font = '400 26px "Jost", sans-serif';
  ctx.fillText(summary.watermark, padX, 1850);

  ctx.font = '400 26px "JetBrains Mono", monospace';
  const yrStr = String(summary.year);
  ctx.fillText(yrStr, 1080 - padX - ctx.measureText(yrStr).width, 1850);

  ctx.restore();
}
