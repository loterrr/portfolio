"use client";

import localFont from "next/font/local";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Film,
  Image as ImageIcon,
  Layers,
  Pause,
  Play,
  Share2,
  X,
} from "lucide-react";
import {
  formatCoverThesis,
  getDefaultWrappedYear,
  isDisplayableLocation,
  pluralize,
} from "@/lib/wrapped-data";
import {
  DEFAULT_WRAPPED_THEME,
  WRAPPED_CHAPTER_TITLES,
  WRAPPED_THEMES,
} from "@/lib/wrapped-themes";
import {
  WRAPPED_CARD_IDS,
  type WrappedCardId,
  type WrappedSummary,
  type WrappedThemeId,
} from "@/lib/wrapped-types";
import LoadingFeedback from "../loading-feedback";

const bodoniModa = localFont({
  src: "../../public/fonts/wrapped/bodoni-moda-400.ttf",
  variable: "--font-wrapped-display",
  display: "swap",
  weight: "400",
});

const jost = localFont({
  src: [
    { path: "../../public/fonts/wrapped/jost-400.ttf", weight: "400", style: "normal" },
    { path: "../../public/fonts/wrapped/jost-500.ttf", weight: "500", style: "normal" },
  ],
  variable: "--font-wrapped-ui",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: "../../public/fonts/wrapped/jetbrains-mono-400.ttf",
  variable: "--font-wrapped-mono",
  display: "swap",
  weight: "400",
});

const numberFormat = new Intl.NumberFormat("en-US");
const CARD_MS = 3000;

function AnimatedNumber({ value, disabled }: { value: number; disabled: boolean }) {
  const [display, setDisplay] = useState(disabled ? value : 0);

  useEffect(() => {
    if (disabled || value <= 0) {
      setDisplay(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const duration = 520;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(value * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, disabled]);

  return <>{numberFormat.format(display)}</>;
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function WrappedPoster({
  summary,
  cardId,
  themeId,
  interactive,
  activeIndex,
  progressPct,
  reducedMotion,
  onStep,
  onJump,
}: {
  summary: WrappedSummary;
  cardId: WrappedCardId;
  themeId: WrappedThemeId;
  interactive: boolean;
  activeIndex: number;
  progressPct: number;
  reducedMotion: boolean;
  onStep?: (delta: number) => void;
  onJump?: (index: number) => void;
}) {
  const cardIndex = WRAPPED_CARD_IDS.indexOf(cardId);
  const indexLabel = `${String(cardIndex + 1).padStart(2, "0")} / 09`;
  const gh = summary.github;
  const db = summary.db;
  const topBuild = summary.topBuild;

  const renderBody = () => {
    switch (cardId) {
      case "cover": {
        const thesis = formatCoverThesis(summary);
        return (
          <div className="wrapped-poster-stack">
            <div className="wrapped-cover-top">
              {summary.profile.avatarUrl ? (
                <img
                  className="wrapped-avatar"
                  src={summary.profile.avatarUrl}
                  alt={summary.profile.name}
                />
              ) : null}
              <div className="wrapped-hero-num wrapped-hero-year">{summary.year}</div>
            </div>
            <div className="wrapped-cover-copy">
              <h2 className="wrapped-headline">{summary.profile.name}</h2>
              <p className="wrapped-lead">{thesis}</p>
            </div>
          </div>
        );
      }

      case "code": {
        if (!gh) {
          return (
            <div className="wrapped-poster-stack wrapped-center-stack">
              <h2 className="wrapped-headline">GitHub activity unavailable</h2>
              <p className="wrapped-lead">
                GitHub activity not connected for this edition
              </p>
            </div>
          );
        }
        return (
          <div className="wrapped-poster-stack">
            <div>
              <div className="wrapped-hero-num">
                <AnimatedNumber value={gh.contributions.total} disabled={!interactive || reducedMotion} />
              </div>
              <p className="wrapped-lead">
                {`contributions across ${pluralize(gh.contributions.activeDays, "active day")}${
                  gh.contributions.privateContributions > 0
                    ? ` · includes ${numberFormat.format(gh.contributions.privateContributions)} private`
                    : ""
                }`}
              </p>
            </div>
            <div className="wrapped-dot-matrix" aria-hidden="true">
              {gh.heatmap.map((lv, idx) => (
                <span
                  key={idx}
                  className="wrapped-dot"
                  data-lv={lv}
                  style={
                    interactive && !reducedMotion
                      ? { animationDelay: `${Math.floor(idx / 7) * 16}ms` }
                      : undefined
                  }
                />
              ))}
            </div>
            <div className="wrapped-tri-footer">
              <div>
                <span>Longest streak</span>
                <strong>{pluralize(gh.contributions.longestStreak, "day")}</strong>
              </div>
              <div>
                <span>Pull requests</span>
                <strong>{numberFormat.format(gh.contributions.pullRequests)}</strong>
              </div>
              <div>
                <span>Peak month</span>
                <strong>{gh.contributions.peakMonth}</strong>
              </div>
            </div>
          </div>
        );
      }

      case "repos": {
        const repos = gh?.topRepositories.slice(0, 3) ?? [];
        const maxCommits = repos[0]?.commits || 1;
        return (
          <div className="wrapped-poster-stack">
            <div>
              <h2 className="wrapped-headline">
                {gh ? pluralize(gh.publicRepositories, "public repository", "public repositories") : "Public repositories"}
              </h2>
              <p className="wrapped-lead">
                {gh
                  ? `${pluralize(gh.contributions.newRepositories, "new repository", "new repositories")} started in ${summary.year}`
                  : "Repository activity unavailable"}
              </p>
            </div>
            <div className="wrapped-rank-list">
              {repos.length > 0 ? (
                repos.map((repo, idx) => (
                  <div key={repo.name} className="wrapped-rank-row">
                    <div className="wrapped-rank-top">
                      <strong style={{ fontSize: idx === 0 ? "16px" : "14px" }}>
                        #{idx + 1} {repo.name}
                      </strong>
                      <span className="wrapped-caption">{`${repo.language} · ${pluralize(repo.commits, "commit")}`}</span>
                    </div>
                    <div className="wrapped-bar-track">
                      <div
                        className={`wrapped-bar-fill ${idx === 0 ? "is-accent" : ""}`}
                        style={{ width: `${Math.max(12, Math.round((repo.commits / maxCommits) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <p className="wrapped-caption">No public repository commits recorded in {summary.year}</p>
              )}
            </div>
          </div>
        );
      }

      case "stack": {
        const langs = gh?.languages ?? [];
        const lead = langs[0];
        const shades = [
          "var(--p-accent)",
          "var(--p-ink)",
          "var(--p-sec)",
          "var(--p-muted)",
          "var(--p-line)",
        ];
        return (
          <div className="wrapped-poster-stack">
            <div>
              <h2 className="wrapped-headline">
                {lead ? `${lead.name} led at ${lead.percent}%` : `${summary.topStack[0] ?? summary.leadLanguage} led the stack`}
              </h2>
              <p className="wrapped-lead">
                {lead ? "Current share across public repositories" : "Primary technologies across shipped builds"}
              </p>
            </div>
            {langs.length > 0 ? (
              <div className="wrapped-stack-body">
                <div className="wrapped-ribbon" aria-hidden="true">
                  {langs.map((l, idx) => (
                    <span
                      key={l.name}
                      style={{ width: `${Math.max(4, l.percent)}%`, background: shades[idx] ?? shades[4] }}
                    />
                  ))}
                </div>
                <div className="wrapped-rule-list">
                  {langs.map((l) => (
                    <div key={l.name} className="wrapped-rule-row">
                      <span>{l.name}</span>
                      <strong>{l.percent}%</strong>
                    </div>
                  ))}
                </div>
              </div>
            ) : summary.stackBreakdown.length > 0 ? (
              <div className="wrapped-stack-body">
                <div className="wrapped-ribbon" aria-hidden="true">
                  {summary.stackBreakdown.map((item, idx) => (
                    <span
                      key={item.name}
                      style={{ width: `${Math.max(4, item.percent)}%`, background: shades[idx] ?? shades[4] }}
                    />
                  ))}
                </div>
                <div className="wrapped-rule-list">
                  {summary.stackBreakdown.map((item) => (
                    <div key={item.name} className="wrapped-rule-row">
                      <span>{item.name}</span>
                      <strong>{pluralize(item.count, "build")}</strong>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="wrapped-caption wrapped-top-rule">
              {summary.topStack.join(" · ") || summary.leadLanguage}
            </div>
          </div>
        );
      }

      case "builds": {
        const images = summary.projects.filter((p) => Boolean(p.thumbnailUrl)).slice(0, 3);
        const roster = summary.projects.slice(0, 4).map((p) => p.title).join(" · ");
        const extra = summary.projects.length > 4 ? ` + ${summary.projects.length - 4} more` : "";
        const categoryLine = summary.categoryCounts
          .map((item) => `${numberFormat.format(item.count)} ${item.category}`)
          .join(" · ");
        return (
          <div className="wrapped-poster-stack">
            <div>
              <div className="wrapped-hero-num">
                <AnimatedNumber value={summary.projects.length} disabled={!interactive || reducedMotion} />
              </div>
              <p className="wrapped-lead">{`${pluralize(summary.projects.length, "project")} in this edition`}</p>
              {categoryLine ? <p className="wrapped-caption">{categoryLine}</p> : null}
            </div>
            {images.length > 0 ? (
              <div className={`wrapped-triptych count-${images.length}`}>
                {images.map((item, idx) => (
                  <img
                    key={item.id}
                    className={`wrapped-triptych-img ${idx === 0 ? "is-main" : ""}`}
                    src={item.thumbnailUrl!}
                    alt={item.title}
                  />
                ))}
              </div>
            ) : null}
            <div className="wrapped-caption wrapped-top-rule">
              {roster ? `${roster}${extra}` : `No projects matched ${summary.year}`}
            </div>
          </div>
        );
      }

      case "reach": {
        const places = db.topLocations.filter(isDisplayableLocation).slice(0, 4);
        const maxVisits = places[0]?.visits || 1;
        return (
          <div className="wrapped-poster-stack">
            <div>
              <div className="wrapped-hero-num">
                <AnimatedNumber value={db.uniqueVisitors} disabled={!interactive || reducedMotion} />
              </div>
              <p className="wrapped-lead">
                {`unique visitors across ${pluralize(db.totalVisits, "visit")}`}
              </p>
            </div>
            <div className="wrapped-rank-list">
              {places.length > 0 ? (
                places.map((pl, idx) => (
                  <div key={`${pl.country}-${pl.province}-${pl.city}`} className="wrapped-rank-row">
                    <div className="wrapped-rank-top">
                      <span>{pl.city}, {pl.country}</span>
                      <strong>{numberFormat.format(pl.visits)}</strong>
                    </div>
                    <div className="wrapped-bar-track">
                      <div
                        className={`wrapped-bar-fill ${idx === 0 ? "is-accent" : ""}`}
                        style={{ width: `${Math.max(10, Math.round((pl.visits / maxVisits) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <p className="wrapped-caption">
                  {db.totalVisits > 0
                    ? "Location details unavailable for these visits"
                    : `No visits recorded in ${summary.year} yet`}
                </p>
              )}
            </div>
          </div>
        );
      }

      case "likes":
        return (
          <div className="wrapped-poster-stack">
            <div className="wrapped-plate-wrap">
              {topBuild?.thumbnailUrl ? (
                <img className="wrapped-plate-img" src={topBuild.thumbnailUrl} alt={topBuild.title} />
              ) : null}
              <div className="wrapped-caption">
                {db.totalLikes > 0 && topBuild
                  ? `${topBuild.title} · ${numberFormat.format(topBuild.likes)} of ${pluralize(db.totalLikes, "total like")}`
                  : topBuild
                    ? `Featured build · ${topBuild.title}`
                    : pluralize(db.totalLikes, "total like")}
              </div>
            </div>
            {db.featuredQuote ? (
              <div className="wrapped-quote-wrap">
                <p className="wrapped-quote">“{db.featuredQuote.body}”</p>
                <div className="wrapped-caption">
                  {db.featuredQuote.name} · {db.featuredQuote.projectTitle}
                </div>
              </div>
            ) : (
              <p className="wrapped-quote">
                {db.totalLikes > 0 || db.approvedComments > 0
                  ? `${pluralize(db.totalLikes, "like")} and ${pluralize(db.approvedComments, "approved comment")} in ${summary.year}`
                  : `Featured edition highlight for ${summary.year}`}
              </p>
            )}
          </div>
        );

      case "persona":
        return (
          <div className="wrapped-poster-stack">
            <div>
              <div className="wrapped-caption">Earned from {summary.year} work</div>
              <h2 className="wrapped-headline wrapped-persona-title">{summary.persona.title}</h2>
            </div>
            <div className="wrapped-rule-list">
              {summary.persona.evidence.map(([label, val]) => (
                <div key={label} className="wrapped-rule-row">
                  <span>{label}</span>
                  <strong>{val}</strong>
                </div>
              ))}
            </div>
          </div>
        );

      case "summary":
      default: {
        const rows: Array<[string, string]> = [
          ["Top build", topBuild?.title ?? "Portfolio"],
          ["Lead language", summary.leadLanguage],
          ...(gh
            ? ([
                ["Contributions", numberFormat.format(gh.contributions.total)],
                ["Longest streak", pluralize(gh.contributions.longestStreak, "day")],
              ] as Array<[string, string]>)
            : []),
          ["Portfolio visits", numberFormat.format(db.totalVisits)],
          db.totalLikes > 0
            ? ["Total likes", numberFormat.format(db.totalLikes)]
            : ["Edition builds", String(summary.projects.length)],
        ];
        return (
          <div className="wrapped-poster-stack">
            <div className="wrapped-summary-head">
              {summary.profile.avatarUrl ? (
                <img className="wrapped-mini-avatar" src={summary.profile.avatarUrl} alt={summary.profile.name} />
              ) : null}
              <div>
                <div className="wrapped-summary-title">{summary.year} Wrapped</div>
                <div className="wrapped-caption">{summary.profile.name}</div>
              </div>
            </div>
            <div className="wrapped-rule-list">
              {rows.map(([label, val]) => (
                <div key={label} className="wrapped-rule-row">
                  <span>{label}</span>
                  <strong>{val}</strong>
                </div>
              ))}
            </div>
          </div>
        );
      }
    }
  };

  return (
    <article className="wrapped-poster" data-theme={themeId} aria-label={`${indexLabel} ${WRAPPED_CHAPTER_TITLES[cardId]}`}>
      {interactive ? (
        <>
          <div className="wrapped-story-bars">
            {WRAPPED_CARD_IDS.map((id, i) => (
              <button
                key={id}
                type="button"
                className={`wrapped-story-bar ${i < activeIndex ? "is-done" : ""}`}
                onClick={() => onJump?.(i)}
                aria-label={`Jump to ${WRAPPED_CHAPTER_TITLES[id]}`}
              >
                <span className="wrapped-story-bar-track">
                  <span style={i === activeIndex ? { width: `${progressPct}%` } : undefined} />
                </span>
              </button>
            ))}
          </div>
          <button
            type="button"
            className="wrapped-tap-zone is-prev"
            onClick={() => onStep?.(-1)}
            aria-label="Previous card"
          />
          <button
            type="button"
            className="wrapped-tap-zone is-next"
            onClick={() => onStep?.(1)}
            aria-label="Next card"
          />
        </>
      ) : null}

      <header className="wrapped-folio-head">
        <span className="wrapped-folio-idx">{indexLabel}</span>
        <span>{WRAPPED_CHAPTER_TITLES[cardId]}</span>
      </header>

      <div className="wrapped-poster-body">
        {interactive && !reducedMotion ? (
          <AnimatePresence mode="wait">
            <motion.div
              key={`${cardId}-${summary.year}-${summary.includeUndated}-${summary.includeDrafts}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              className="wrapped-poster-motion"
            >
              {renderBody()}
            </motion.div>
          </AnimatePresence>
        ) : (
          renderBody()
        )}
      </div>

      <footer className="wrapped-folio-foot">
        <span>{summary.watermark}</span>
        <span className="wrapped-folio-idx">{summary.year}</span>
      </footer>
    </article>
  );
}

export default function WrappedStudio({ onUnauthorized }: { onUnauthorized: () => void }) {
  const reducedMotion = Boolean(useReducedMotion());
  const defaultYear = getDefaultWrappedYear();
  const currentYear = new Date().getUTCFullYear();
  const years = useMemo(
    () => Array.from(new Set([defaultYear, currentYear, currentYear - 1, currentYear - 2])).sort((a, b) => b - a),
    [defaultYear, currentYear],
  );

  const [year, setYear] = useState(defaultYear);
  const [includeUndated, setIncludeUndated] = useState(false);
  const [includeDrafts, setIncludeDrafts] = useState(false);
  const [theme, setTheme] = useState<WrappedThemeId>(DEFAULT_WRAPPED_THEME);
  const [viewMode, setViewMode] = useState<"player" | "grid">("player");
  const [activeIndex, setActiveIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [included, setIncluded] = useState<boolean[]>(() => WRAPPED_CARD_IDS.map(() => true));

  const [summary, setSummary] = useState<WrappedSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState(
    "Ready to share to Instagram or Facebook Stories, or export as GIF, Video Reel, or ZIP",
  );
  const [exportProgress, setExportProgress] = useState<{ label: string; pct: number } | null>(null);
  const [readyVideo, setReadyVideo] = useState<{ file: File; filename: string } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const playStartRef = useRef(0);
  const requestSeqRef = useRef(0);

  const loadSummary = useCallback(
    async (externalSignal?: AbortSignal) => {
      const seq = ++requestSeqRef.current;
      setLoading(true);
      setError("");
      setReadyVideo(null);
      try {
        const params = new URLSearchParams({
          year: String(year),
          includeUndated: String(includeUndated),
          includeDrafts: String(includeDrafts),
        });
        const timeoutSignal = AbortSignal.timeout(15_000);
        const signal = externalSignal
          ? AbortSignal.any([externalSignal, timeoutSignal])
          : timeoutSignal;
        const response = await fetch(`/api/moderation/wrapped?${params}`, {
          credentials: "same-origin",
          cache: "no-store",
          signal,
        });
        if (seq !== requestSeqRef.current) return;
        if (response.status === 401) {
          onUnauthorized();
          return;
        }
        const payload = (await response.json()) as WrappedSummary & { error?: string };
        if (!response.ok) {
          throw new Error(payload.error || "Could not load Wrapped recap.");
        }
        if (seq === requestSeqRef.current) {
          setSummary(payload);
        }
      } catch (err) {
        if ((err as Error).name === "AbortError" || seq !== requestSeqRef.current) return;
        setError(err instanceof Error ? err.message : "Could not load Wrapped recap.");
      } finally {
        if (seq === requestSeqRef.current) setLoading(false);
      }
    },
    [year, includeUndated, includeDrafts, onUnauthorized],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadSummary(controller.signal);
    return () => controller.abort();
  }, [loadSummary]);

  useEffect(() => {
    setReadyVideo(null);
  }, [theme]);

  useEffect(() => () => {
    abortRef.current?.abort();
  }, []);

  useEffect(() => {
    if (!playing || reducedMotion || viewMode !== "player") return;
    let raf = 0;
    playStartRef.current = performance.now();
    const tick = (now: number) => {
      const elapsed = now - playStartRef.current;
      if (elapsed >= CARD_MS) {
        setActiveIndex((prev) => (prev + 1) % WRAPPED_CARD_IDS.length);
        setProgressPct(0);
        playStartRef.current = now;
      } else {
        setProgressPct(Math.round((elapsed / CARD_MS) * 100));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, reducedMotion, viewMode, activeIndex]);

  const stepCard = useCallback((delta: number) => {
    setPlaying(false);
    setProgressPct(0);
    setActiveIndex((prev) => (prev + delta + WRAPPED_CARD_IDS.length) % WRAPPED_CARD_IDS.length);
  }, []);

  const jumpCard = useCallback((index: number) => {
    setPlaying(false);
    setProgressPct(0);
    setActiveIndex(index);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (viewMode !== "player") return;
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(target.tagName)) return;
      if (event.key === "ArrowRight") stepCard(1);
      if (event.key === "ArrowLeft") stepCard(-1);
      if (event.key === " ") {
        event.preventDefault();
        if (!reducedMotion) setPlaying((p) => !p);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [viewMode, stepCard, reducedMotion]);

  const fetchCardPng = useCallback(
    async (
      cardId: WrappedCardId,
      target: { year: number; includeUndated: boolean; includeDrafts: boolean },
      externalSignal?: AbortSignal,
    ): Promise<Blob> => {
      const params = new URLSearchParams({
        card: cardId,
        year: String(target.year),
        theme,
        includeUndated: String(target.includeUndated),
        includeDrafts: String(target.includeDrafts),
      });
      const timeoutSignal = AbortSignal.timeout(30_000);
      const signal = externalSignal
        ? AbortSignal.any([externalSignal, timeoutSignal])
        : timeoutSignal;
      const response = await fetch(`/api/moderation/wrapped/card?${params}`, {
        credentials: "same-origin",
        cache: "no-store",
        signal,
      });
      if (response.status === 401) {
        onUnauthorized();
        throw new Error("Session expired. Sign in again.");
      }
      if (!response.ok) {
        throw new Error(`Could not render ${WRAPPED_CHAPTER_TITLES[cardId]} PNG.`);
      }
      return response.blob();
    },
    [theme, onUnauthorized],
  );

  const activeCardId = WRAPPED_CARD_IDS[activeIndex];
  const selectedZipCount = included.filter(Boolean).length;
  const isBusy = Boolean(exportProgress);
  const isSyncing =
    loading ||
    Boolean(
      summary &&
        (summary.year !== year ||
          summary.includeUndated !== includeUndated ||
          summary.includeDrafts !== includeDrafts),
    );

  async function handleShareStory() {
    if (!summary || isBusy || isSyncing) return;
    const editionYear = summary.year;
    setExportProgress({ label: "Preparing 1080×1920 PNG for Story Share", pct: 40 });
    try {
      const blob = await fetchCardPng(activeCardId, summary);
      const filename = `loter-wrapped-${editionYear}-${activeCardId}.png`;
      const file = new File([blob], filename, { type: "image/png" });
      if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${editionYear} Wrapped — ${WRAPPED_CHAPTER_TITLES[activeCardId]}` });
        setStatusMessage(`Shared ${filename} via Story Share Sheet`);
      } else {
        triggerDownload(blob, filename);
        setStatusMessage(`Saved ${filename} (open on mobile to share directly to IG/FB Stories)`);
      }
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setStatusMessage(err instanceof Error ? err.message : "Share cancelled.");
      }
    } finally {
      setExportProgress(null);
    }
  }

  async function handleSavePng() {
    if (!summary || isBusy || isSyncing) return;
    const editionYear = summary.year;
    setExportProgress({ label: "Rendering 1080×1920 PNG", pct: 50 });
    try {
      const blob = await fetchCardPng(activeCardId, summary);
      const filename = `loter-wrapped-${editionYear}-${activeCardId}.png`;
      triggerDownload(blob, filename);
      setStatusMessage(`Saved ${filename}`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "Could not save PNG.");
    } finally {
      setExportProgress(null);
    }
  }

  async function handleExportZip() {
    if (!summary || isBusy || isSyncing || selectedZipCount === 0) return;
    const editionYear = summary.year;
    const selectedCards = WRAPPED_CARD_IDS.filter((_, i) => included[i]);
    const controller = new AbortController();
    abortRef.current = controller;
    setExportProgress({ label: `Rendering card 1/${selectedCards.length}`, pct: 5 });
    try {
      const entries: Array<{ name: string; data: Uint8Array }> = [];
      for (let i = 0; i < selectedCards.length; i++) {
        if (controller.signal.aborted) {
          throw new DOMException("Export cancelled", "AbortError");
        }
        const cardId = selectedCards[i];
        setExportProgress({
          label: `Rendering card ${i + 1}/${selectedCards.length}`,
          pct: Math.round(((i + 0.5) / selectedCards.length) * 95),
        });
        const blob = await fetchCardPng(cardId, summary, controller.signal);
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const num = String(WRAPPED_CARD_IDS.indexOf(cardId) + 1).padStart(2, "0");
        entries.push({ name: `${num}-${cardId}.png`, data: bytes });
      }
      const { createStoreZip } = await import("@/lib/zip");
      const zipBytes = createStoreZip(entries);
      const zipCopy = new Uint8Array(zipBytes.byteLength);
      zipCopy.set(zipBytes);
      triggerDownload(new Blob([zipCopy], { type: "application/zip" }), `loter-wrapped-${editionYear}.zip`);
      setStatusMessage(`Saved loter-wrapped-${editionYear}.zip (${entries.length} PNGs)`);
    } catch (err) {
      setStatusMessage(
        (err as Error).name === "AbortError"
          ? "ZIP export cancelled"
          : err instanceof Error
            ? err.message
            : "Could not build ZIP.",
      );
    } finally {
      abortRef.current = null;
      setExportProgress(null);
    }
  }

  async function handleExportGif() {
    if (!summary || isBusy || isSyncing) return;
    const editionYear = summary.year;
    const controller = new AbortController();
    abortRef.current = controller;
    setExportProgress({ label: "Rendering 540×960 GIF (27s): card 1/9", pct: 2 });
    try {
      const { exportWrappedGif } = await import("@/lib/wrapped-gif");
      const blob = await exportWrappedGif(summary, theme, {
        signal: controller.signal,
        onProgress: (cardIdx, pct) =>
          setExportProgress({ label: `Rendering 540×960 GIF: card ${cardIdx + 1}/9`, pct }),
      });
      const filename = `loter-wrapped-${editionYear}.gif`;
      triggerDownload(blob, filename);
      setStatusMessage(`Saved ${filename} (27s animated recap)`);
    } catch (err) {
      setStatusMessage((err as Error).name === "AbortError" ? "GIF export cancelled" : "Could not render GIF.");
    } finally {
      abortRef.current = null;
      setExportProgress(null);
    }
  }

  async function handleExportVideo() {
    if (!summary || isBusy || isSyncing) return;
    const editionYear = summary.year;
    const controller = new AbortController();
    abortRef.current = controller;
    setReadyVideo(null);
    setExportProgress({ label: "Recording 1080×1920 Video Reel (keep tab active): card 1/9", pct: 2 });
    try {
      const { exportWrappedVideo } = await import("@/lib/wrapped-video");
      const { blob, extension, mimeType } = await exportWrappedVideo(summary, theme, {
        signal: controller.signal,
        onProgress: (cardIdx, pct) =>
          setExportProgress({
            label: `Recording 1080×1920 Video Reel (keep tab active): card ${cardIdx + 1}/9`,
            pct,
          }),
      });
      const filename = `loter-wrapped-${editionYear}.${extension}`;
      const file = new File([blob], filename, { type: mimeType });
      const canShareFile = typeof navigator !== "undefined" && Boolean(navigator.canShare?.({ files: [file] }));
      if (canShareFile) {
        setReadyVideo({ file, filename });
        try {
          await navigator.share({ files: [file], title: `${editionYear} Portfolio Wrapped` });
          setStatusMessage(`Shared ${filename} via Story Share Sheet`);
          return;
        } catch (shareErr) {
          if ((shareErr as Error).name === "AbortError") {
            triggerDownload(blob, filename);
            setStatusMessage(`Saved ${filename} (tap Share recorded video to post to IG/FB Stories)`);
            return;
          }
        }
      }
      triggerDownload(blob, filename);
      setStatusMessage(
        canShareFile
          ? `Saved ${filename} (tap Share recorded video to post to IG/FB Stories)`
          : `Saved ${filename} (27s 1080×1920 Story Reel)`,
      );
    } catch (err) {
      setStatusMessage(
        (err as Error).name === "AbortError"
          ? "Video export cancelled"
          : err instanceof Error
            ? err.message
            : "Could not record Video Reel.",
      );
    } finally {
      abortRef.current = null;
      setExportProgress(null);
    }
  }

  async function handleShareReadyVideo() {
    if (!readyVideo || isBusy || isSyncing) return;
    try {
      await navigator.share({ files: [readyVideo.file], title: `${readyVideo.file.name.match(/\d{4}/)?.[0] ?? year} Portfolio Wrapped` });
      setStatusMessage(`Shared ${readyVideo.filename} via Story Share Sheet`);
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setStatusMessage("Could not open share sheet for this video file.");
      }
    }
  }

  return (
    <section
      className={`wrapped-studio ${bodoniModa.variable} ${jost.variable} ${jetbrainsMono.variable}`}
      aria-label="Portfolio Wrapped studio"
      aria-busy={isSyncing}
    >
      <div className="wrapped-mode-bar">
        <p className="muted-empty">Private owner recap from real portfolio, GitHub, and analytics data.</p>
        <div className="wrapped-seg-row" role="group" aria-label="Studio layout">
          <button
            type="button"
            className="wrapped-seg-pill"
            aria-pressed={viewMode === "player"}
            disabled={isBusy}
            onClick={() => setViewMode("player")}
          >
            Story player
          </button>
          <button
            type="button"
            className="wrapped-seg-pill"
            aria-pressed={viewMode === "grid"}
            disabled={isBusy}
            onClick={() => {
              setPlaying(false);
              setViewMode("grid");
            }}
          >
            All 9 posters
          </button>
        </div>
      </div>

      {error ? (
        <p className="form-message form-message-error" role="alert">
          {error}{" "}
          <button type="button" className="text-link" onClick={() => void loadSummary()}>
            Retry
          </button>
        </p>
      ) : null}

      {loading && !summary ? <LoadingFeedback label="Loading Wrapped edition" /> : null}

      {summary ? (
        viewMode === "grid" ? (
          <div className="wrapped-grid-wrap">
            <div className="wrapped-ledger-panel wrapped-grid-toolbar">
              <div className="wrapped-seg-row" aria-label="Edition year">
                {years.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    className="wrapped-seg-pill"
                    aria-pressed={year === yr}
                    disabled={isBusy}
                    onClick={() => setYear(yr)}
                  >
                    {yr}
                  </button>
                ))}
              </div>
              <div className="wrapped-grid-scopes">
                <label className="wrapped-check-row">
                  <input
                    type="checkbox"
                    checked={includeUndated}
                    disabled={isBusy}
                    onChange={(e) => setIncludeUndated(e.target.checked)}
                  />
                  Include undated published projects
                </label>
                <label className="wrapped-check-row">
                  <input
                    type="checkbox"
                    checked={includeDrafts}
                    disabled={isBusy}
                    onChange={(e) => setIncludeDrafts(e.target.checked)}
                  />
                  Include draft projects
                </label>
              </div>
              <div className="wrapped-seg-row" aria-label="Poster theme">
                {Object.values(WRAPPED_THEMES).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="wrapped-seg-pill"
                    aria-pressed={theme === item.id}
                    disabled={isBusy}
                    onClick={() => setTheme(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="wrapped-contact-sheet">
              {WRAPPED_CARD_IDS.map((cardId, idx) => (
                <div key={cardId} className="wrapped-grid-card">
                  <WrappedPoster
                    summary={summary}
                    cardId={cardId}
                    themeId={theme}
                    interactive={false}
                    activeIndex={idx}
                    progressPct={0}
                    reducedMotion={reducedMotion}
                  />
                  <button
                    type="button"
                    className="wrapped-btn wrapped-btn-compact"
                    onClick={() => {
                      jumpCard(idx);
                      setViewMode("player");
                    }}
                  >
                    Open in player
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="wrapped-folio-spread">
            <div className="wrapped-player-col">
              <WrappedPoster
                summary={summary}
                cardId={activeCardId}
                themeId={theme}
                interactive={true}
                activeIndex={activeIndex}
                progressPct={progressPct}
                reducedMotion={reducedMotion}
                onStep={stepCard}
                onJump={jumpCard}
              />
              <div className="wrapped-player-controls">
                <button type="button" className="wrapped-btn" onClick={() => stepCard(-1)}>
                  <ChevronLeft size={16} strokeWidth={1.5} aria-hidden="true" /> Previous
                </button>
                <button
                  type="button"
                  className="wrapped-btn"
                  disabled={reducedMotion}
                  onClick={() => setPlaying((p) => !p)}
                >
                  {playing ? (
                    <>
                      <Pause size={16} strokeWidth={1.5} aria-hidden="true" /> Pause
                    </>
                  ) : (
                    <>
                      <Play size={16} strokeWidth={1.5} aria-hidden="true" /> Play
                    </>
                  )}
                </button>
                <button type="button" className="wrapped-btn" onClick={() => stepCard(1)}>
                  Next <ChevronRight size={16} strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
            </div>

            <aside className="wrapped-ledger-panel">
              <div className="wrapped-ledger-section">
                <span className="wrapped-ledger-label">Edition year</span>
                <div className="wrapped-seg-row">
                  {years.map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      className="wrapped-seg-pill"
                      aria-pressed={year === yr}
                      disabled={isBusy}
                      onClick={() => setYear(yr)}
                    >
                      {yr}
                    </button>
                  ))}
                </div>
              </div>

              <div className="wrapped-ledger-section">
                <span className="wrapped-ledger-label">Project scope</span>
                <label className="wrapped-check-row">
                  <input
                    type="checkbox"
                    checked={includeUndated}
                    disabled={isBusy}
                    onChange={(e) => setIncludeUndated(e.target.checked)}
                  />
                  Include undated published projects
                </label>
                <label className="wrapped-check-row">
                  <input
                    type="checkbox"
                    checked={includeDrafts}
                    disabled={isBusy}
                    onChange={(e) => setIncludeDrafts(e.target.checked)}
                  />
                  Include draft projects
                </label>
              </div>

              <div className="wrapped-ledger-section">
                <span className="wrapped-ledger-label">Poster theme</span>
                <div className="wrapped-seg-row">
                  {Object.values(WRAPPED_THEMES).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="wrapped-seg-pill"
                      aria-pressed={theme === item.id}
                      disabled={isBusy}
                      onClick={() => setTheme(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="wrapped-ledger-section">
                <span className="wrapped-ledger-label">Chapters ({selectedZipCount} of 9 in ZIP)</span>
                <div className="wrapped-deck-list">
                  {WRAPPED_CARD_IDS.map((cardId, idx) => (
                    <div
                      key={cardId}
                      className="wrapped-deck-item"
                      data-active={activeIndex === idx}
                    >
                      <input
                        type="checkbox"
                        checked={included[idx]}
                        disabled={isBusy}
                        onChange={(e) =>
                          setIncluded((prev) => prev.map((v, i) => (i === idx ? e.target.checked : v)))
                        }
                        aria-label={`Include ${WRAPPED_CHAPTER_TITLES[cardId]} in ZIP`}
                      />
                      <button
                        type="button"
                        className="wrapped-deck-jump"
                        aria-current={activeIndex === idx ? "step" : undefined}
                        onClick={() => jumpCard(idx)}
                      >
                        <span className="wrapped-deck-num">{String(idx + 1).padStart(2, "0")}</span>
                        <span>{WRAPPED_CHAPTER_TITLES[cardId]}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="wrapped-ledger-section">
                <span className="wrapped-ledger-label">Share and export</span>
                <div className="wrapped-export-grid">
                  <button
                    type="button"
                    className="wrapped-btn wrapped-btn-primary"
                    disabled={isBusy || isSyncing}
                    onClick={() => void handleShareStory()}
                  >
                    <Share2 size={16} strokeWidth={1.5} aria-hidden="true" /> Share Story (PNG)
                  </button>
                  <button
                    type="button"
                    className="wrapped-btn"
                    disabled={isBusy || isSyncing}
                    onClick={() => void handleSavePng()}
                  >
                    <Download size={16} strokeWidth={1.5} aria-hidden="true" /> Save PNG
                  </button>
                  <button
                    type="button"
                    className="wrapped-btn"
                    disabled={isBusy || isSyncing || selectedZipCount === 0}
                    onClick={() => void handleExportZip()}
                  >
                    <Layers size={16} strokeWidth={1.5} aria-hidden="true" /> Export ZIP ({selectedZipCount})
                  </button>
                  <button
                    type="button"
                    className="wrapped-btn wrapped-btn-accent"
                    disabled={isBusy || isSyncing}
                    onClick={() => void handleExportGif()}
                  >
                    <ImageIcon size={16} strokeWidth={1.5} aria-hidden="true" /> Save Full GIF (27s)
                  </button>
                  <button
                    type="button"
                    className="wrapped-btn"
                    disabled={isBusy || isSyncing}
                    onClick={() => void handleExportVideo()}
                  >
                    <Film size={16} strokeWidth={1.5} aria-hidden="true" /> Save Video Reel (27s)
                  </button>
                  {readyVideo ? (
                    <button
                      type="button"
                      className="wrapped-btn wrapped-btn-primary"
                      disabled={isBusy || isSyncing}
                      onClick={() => void handleShareReadyVideo()}
                    >
                      <Share2 size={16} strokeWidth={1.5} aria-hidden="true" /> Share recorded video
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="wrapped-status-bar" role="status" aria-live="polite">
                <div className="wrapped-status-top">
                  <span>
                    {exportProgress
                      ? exportProgress.label
                      : isSyncing
                        ? `Loading ${year} edition…`
                        : statusMessage}
                  </span>
                  {exportProgress && abortRef.current ? (
                    <button
                      type="button"
                      className="wrapped-btn wrapped-btn-compact"
                      onClick={() => abortRef.current?.abort()}
                    >
                      <X size={14} strokeWidth={1.5} aria-hidden="true" /> Cancel
                    </button>
                  ) : null}
                </div>
                {exportProgress ? (
                  <div className="wrapped-progress-track">
                    <div className="wrapped-progress-fill" style={{ width: `${exportProgress.pct}%` }} />
                  </div>
                ) : null}
              </div>
            </aside>
          </div>
        )
      ) : null}
    </section>
  );
}
