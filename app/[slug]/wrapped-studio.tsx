"use client";

import localFont from "next/font/local";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, type MotionValue } from "motion/react";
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
import { exportWrappedGif } from "@/lib/wrapped-gif";
import { exportWrappedVideo, type WrappedVideoEngine } from "@/lib/wrapped-video";
import {
  DEFAULT_WRAPPED_THEME,
  WRAPPED_CHAPTER_TITLES,
  WRAPPED_THEMES,
} from "@/lib/wrapped-themes";
import { CARD_DURATION_MS } from "@/lib/wrapped-timeline";
import {
  WRAPPED_CARD_IDS,
  type WrappedCardId,
  type WrappedSummary,
  type WrappedThemeId,
} from "@/lib/wrapped-types";
import { createStoreZip } from "@/lib/zip";
import LoadingFeedback from "../loading-feedback";
import {
  AnimatedBar,
  AnimatedPlate,
  AnimatedRule,
  DelayedAnimatedNumber,
  EDITORIAL_EASE,
  MaskedReveal,
  SHEET_TRANSITION_S,
  StaggerRow,
} from "./wrapped-motion";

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

const sheetVariants = {
  enter: (direction: number) => ({
    x: `${direction * 100}%`,
    scale: 1,
    opacity: 0.35,
  }),
  center: {
    x: "0%",
    scale: 1,
    opacity: 1,
    transition: {
      x: { duration: SHEET_TRANSITION_S, ease: EDITORIAL_EASE },
      opacity: { duration: 0.32, ease: EDITORIAL_EASE },
    },
  },
  exit: (direction: number) => ({
    x: `${direction * -14}%`,
    scale: 0.965,
    opacity: 0,
    transition: {
      duration: SHEET_TRANSITION_S,
      ease: EDITORIAL_EASE,
    },
  }),
};

const folioVariants = {
  enter: (direction: number) => ({
    y: direction * 18,
    opacity: 0,
  }),
  center: {
    y: 0,
    opacity: 1,
    transition: {
      duration: 0.34,
      ease: EDITORIAL_EASE,
    },
  },
  exit: (direction: number) => ({
    y: direction * -18,
    opacity: 0,
    transition: {
      duration: 0.28,
      ease: EDITORIAL_EASE,
    },
  }),
};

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
  direction = 1,
  reducedMotion,
  holding = false,
  dragX,
  activeBarFillRef,
  onStep,
  onJump,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onLostPointerCapture,
  shouldSuppressClick,
}: {
  summary: WrappedSummary;
  cardId: WrappedCardId;
  themeId: WrappedThemeId;
  interactive: boolean;
  activeIndex: number;
  direction?: 1 | -1;
  reducedMotion: boolean;
  holding?: boolean;
  dragX?: MotionValue<number>;
  activeBarFillRef?: RefObject<HTMLSpanElement | null>;
  onStep?: (delta: number) => void;
  onJump?: (index: number) => void;
  onPointerDown?: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerMove?: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerUp?: (event: ReactPointerEvent<HTMLElement>) => void;
  onPointerCancel?: (event: ReactPointerEvent<HTMLElement>) => void;
  onLostPointerCapture?: (event: ReactPointerEvent<HTMLElement>) => void;
  shouldSuppressClick?: () => boolean;
}) {
  const cardIndex = WRAPPED_CARD_IDS.indexOf(cardId);
  const indexLabel = `${String(cardIndex + 1).padStart(2, "0")} / 09`;
  const motionActive = interactive && !reducedMotion;
  const gh = summary.github;
  const db = summary.db;
  const topBuild = summary.topBuild;

  const handleZoneClick = (delta: number) => {
    if (shouldSuppressClick?.()) return;
    onStep?.(delta);
  };

  const renderBody = () => {
    switch (cardId) {
      case "cover": {
        const coverStats: Array<[string, number]> = gh
          ? [
              ["Builds", summary.projects.length],
              ["Contributions", gh.contributions.total],
              ["Visits", db.totalVisits],
            ]
          : [
              ["Builds", summary.projects.length],
              ["Visits", db.totalVisits],
              ["Likes", db.totalLikes],
            ];

        const ringsContent = (
          <>
            <circle cx={260} cy={135} r={126} fill="none" stroke="var(--p-line)" strokeWidth={1} />
            <circle cx={260} cy={135} r={170} fill="none" stroke="var(--p-line)" strokeWidth={1} />
            <circle
              cx={260}
              cy={135}
              r={92}
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth={1}
              strokeDasharray="4 6"
              strokeOpacity={0.42}
            />
            <line x1={298} y1={48} x2={314} y2={48} stroke="var(--p-muted)" strokeWidth={1} strokeOpacity={0.45} />
            <line x1={306} y1={40} x2={306} y2={56} stroke="var(--p-muted)" strokeWidth={1} strokeOpacity={0.45} />
            <line x1={26} y1={412} x2={42} y2={412} stroke="var(--p-muted)" strokeWidth={1} strokeOpacity={0.45} />
            <line x1={34} y1={404} x2={34} y2={420} stroke="var(--p-muted)" strokeWidth={1} strokeOpacity={0.45} />
          </>
        );

        const creatorCardInner = (
          <>
            {summary.profile.avatarUrl ? (
              <AnimatedPlate
                active={motionActive}
                delay={0.04}
                duration={0.5}
                nonBlank={true}
                className="wrapped-portrait-clip"
              >
                <img
                  className="wrapped-avatar"
                  src={summary.profile.avatarUrl}
                  alt={summary.profile.name}
                />
              </AnimatedPlate>
            ) : null}
            <div className="wrapped-creator-meta">
              <MaskedReveal active={motionActive} delay={0.14} duration={0.46} nonBlank={true}>
                <h2 className="wrapped-creator-name">{summary.profile.name}</h2>
              </MaskedReveal>
              <StaggerRow active={motionActive} delay={0.22} duration={0.4} offsetY={8}>
                <div className="wrapped-creator-handle">{summary.profile.handle}</div>
              </StaggerRow>
              <StaggerRow active={motionActive} delay={0.28} duration={0.4} offsetY={8}>
                <div className="wrapped-creator-role">{summary.profile.role}</div>
              </StaggerRow>
            </div>
          </>
        );

        return (
          <div className="wrapped-cover-stage">
            <div className="wrapped-cover-backdrop" aria-hidden="true">
              <div className="wrapped-cover-aura" />
              {motionActive ? (
                <motion.svg
                  className="wrapped-cover-rings"
                  viewBox="0 0 340 532"
                  preserveAspectRatio="xMidYMid slice"
                  initial={{ scale: 0.95, rotate: 10, opacity: 0.72 }}
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  transition={{ duration: 0.9, ease: EDITORIAL_EASE }}
                >
                  {ringsContent}
                </motion.svg>
              ) : (
                <svg
                  className="wrapped-cover-rings"
                  viewBox="0 0 340 532"
                  preserveAspectRatio="xMidYMid slice"
                >
                  {ringsContent}
                </svg>
              )}
            </div>

            <div className="wrapped-cover-content">
              <div className="wrapped-cover-masthead">
                <div className="wrapped-edition-pill">
                  <span className="wrapped-edition-dot" aria-hidden="true" />
                  <span>Full recap · 09 chapters</span>
                </div>
                <MaskedReveal active={motionActive} delay={0} duration={0.46} nonBlank={true}>
                  <div className="wrapped-hero-num wrapped-hero-year">{summary.year}</div>
                </MaskedReveal>
                <div className="wrapped-cover-subtitle-row">
                  <span className="wrapped-cover-subtitle">Portfolio Wrapped</span>
                  <div className="wrapped-cover-subtitle-rule">
                    <AnimatedRule
                      active={motionActive}
                      delay={0.14}
                      duration={0.48}
                      className="is-accent"
                    />
                  </div>
                  <span className="wrapped-cover-stamp">Year in review</span>
                </div>
              </div>

              {motionActive ? (
                <motion.div
                  className="wrapped-creator-card"
                  initial={{ opacity: 0.9, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.48, delay: 0.08, ease: EDITORIAL_EASE }}
                >
                  {creatorCardInner}
                </motion.div>
              ) : (
                <div className="wrapped-creator-card">{creatorCardInner}</div>
              )}

              <div className="wrapped-cover-ledger">
                <AnimatedRule active={motionActive} delay={0.22} duration={0.46} />
                <div className="wrapped-cover-stats">
                  {coverStats.map(([label, value], idx) => (
                    <StaggerRow
                      key={label}
                      active={motionActive}
                      delay={0.24 + idx * 0.08}
                      duration={0.4}
                      offsetY={10}
                      className="wrapped-cover-stat"
                    >
                      <strong className="wrapped-cover-stat-val">
                        <DelayedAnimatedNumber
                          value={value}
                          disabled={!motionActive}
                          delayMs={140 + idx * 80}
                          durationMs={700}
                        />
                      </strong>
                      <span className="wrapped-cover-stat-label">{label}</span>
                    </StaggerRow>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );
      }

      case "code": {
        if (!gh) {
          return (
            <div className="wrapped-poster-stack wrapped-center-stack">
              <MaskedReveal active={motionActive} delay={0.04} duration={0.48}>
                <h2 className="wrapped-headline">GitHub stats unavailable</h2>
              </MaskedReveal>
              <StaggerRow active={motionActive} delay={0.16} duration={0.42} offsetY={10}>
                <p className="wrapped-lead">
                  Configure GITHUB_TOKEN to include annual repository and streak telemetry
                </p>
              </StaggerRow>
            </div>
          );
        }
        return (
          <div className="wrapped-poster-stack">
            <div>
              <MaskedReveal active={motionActive} delay={0.04} duration={0.46}>
                <div className="wrapped-hero-num">
                  <DelayedAnimatedNumber
                    value={gh.contributions.total}
                    disabled={!motionActive}
                    delayMs={60}
                    durationMs={740}
                  />
                </div>
              </MaskedReveal>
              <StaggerRow active={motionActive} delay={0.15} duration={0.42} offsetY={10}>
                <p className="wrapped-lead">
                  contributions across {numberFormat.format(gh.contributions.activeDays)} active days
                </p>
              </StaggerRow>
            </div>
            <div className="wrapped-dot-matrix" aria-hidden="true">
              {gh.heatmap.map((lv, idx) => {
                const col = Math.floor(idx / 7);
                const row = idx % 7;
                return (
                  <span
                    key={idx}
                    className={`wrapped-dot ${motionActive ? "is-animated" : ""}`}
                    data-lv={lv}
                    style={
                      motionActive
                        ? { animationDelay: `${col * 16 + row * 18}ms` }
                        : undefined
                    }
                  />
                );
              })}
            </div>
            <div className="wrapped-tri-wrap">
              <AnimatedRule active={motionActive} delay={0.32} duration={0.48} />
              <div className="wrapped-tri-footer">
                <StaggerRow active={motionActive} delay={0.42} duration={0.38} offsetY={10}>
                  <span>Longest streak</span>
                  <strong>{gh.contributions.longestStreak} days</strong>
                </StaggerRow>
                <StaggerRow active={motionActive} delay={0.5} duration={0.38} offsetY={10}>
                  <span>Pull requests</span>
                  <strong>{numberFormat.format(gh.contributions.pullRequests)}</strong>
                </StaggerRow>
                <StaggerRow active={motionActive} delay={0.58} duration={0.38} offsetY={10}>
                  <span>Peak month</span>
                  <strong>{gh.contributions.peakMonth}</strong>
                </StaggerRow>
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
              <MaskedReveal active={motionActive} delay={0.04} duration={0.46}>
                <h2 className="wrapped-headline">
                  {gh ? `${numberFormat.format(gh.publicRepositories)} public repositories` : "Public repositories"}
                </h2>
              </MaskedReveal>
              <StaggerRow active={motionActive} delay={0.16} duration={0.42} offsetY={10}>
                <p className="wrapped-lead">
                  {gh
                    ? `${numberFormat.format(gh.contributions.newRepositories)} new repositories started in ${summary.year}`
                    : "Repository activity unavailable"}
                </p>
              </StaggerRow>
            </div>
            <div className="wrapped-rank-list">
              {repos.length > 0 ? (
                repos.map((repo, idx) => (
                  <StaggerRow
                    key={repo.name}
                    active={motionActive}
                    delay={0.2 + idx * 0.1}
                    duration={0.42}
                    offsetY={12}
                    className="wrapped-rank-row"
                  >
                    <div className="wrapped-rank-top">
                      <strong style={{ fontSize: idx === 0 ? "16px" : "14px" }}>
                        #{idx + 1} {repo.name}
                      </strong>
                      <span className="wrapped-caption">{repo.language}</span>
                    </div>
                    <div className="wrapped-bar-track">
                      <AnimatedBar
                        widthPct={Math.max(12, Math.round((repo.commits / maxCommits) * 100))}
                        accent={idx === 0}
                        active={motionActive}
                        delay={0.28 + idx * 0.11}
                        duration={0.58}
                      />
                    </div>
                  </StaggerRow>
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
              <MaskedReveal active={motionActive} delay={0.04} duration={0.46}>
                <h2 className="wrapped-headline">
                  {lead ? `${lead.name} led at ${lead.percent}%` : `${summary.topStack[0] ?? "TypeScript"} led the stack`}
                </h2>
              </MaskedReveal>
              <StaggerRow active={motionActive} delay={0.16} duration={0.42} offsetY={10}>
                <p className="wrapped-lead">
                  {lead ? "Share of public repository bytes" : "Primary technologies across shipped builds"}
                </p>
              </StaggerRow>
            </div>
            {langs.length > 0 ? (
              <div className="wrapped-stack-body">
                {motionActive ? (
                  <motion.div
                    className="wrapped-ribbon"
                    aria-hidden="true"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.62, delay: 0.2, ease: EDITORIAL_EASE }}
                    style={{ transformOrigin: "left" }}
                  >
                    {langs.map((l, idx) => (
                      <span
                        key={l.name}
                        style={{ width: `${Math.max(4, l.percent)}%`, background: shades[idx] ?? shades[4] }}
                      />
                    ))}
                  </motion.div>
                ) : (
                  <div className="wrapped-ribbon" aria-hidden="true">
                    {langs.map((l, idx) => (
                      <span
                        key={l.name}
                        style={{ width: `${Math.max(4, l.percent)}%`, background: shades[idx] ?? shades[4] }}
                      />
                    ))}
                  </div>
                )}
                <div className="wrapped-rule-list">
                  {langs.map((l, idx) => (
                    <div key={l.name} className="wrapped-rule-item">
                      <StaggerRow
                        active={motionActive}
                        delay={0.28 + idx * 0.08}
                        duration={0.4}
                        offsetY={10}
                        className="wrapped-rule-row"
                      >
                        <span>{l.name}</span>
                        <strong>{l.percent}%</strong>
                      </StaggerRow>
                      {idx < langs.length - 1 ? (
                        <AnimatedRule active={motionActive} delay={0.3 + idx * 0.08} duration={0.4} />
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            <div>
              <AnimatedRule active={motionActive} delay={0.52} duration={0.44} />
              <StaggerRow active={motionActive} delay={0.6} duration={0.4} offsetY={8}>
                <div className="wrapped-caption wrapped-top-copy">
                  {summary.topStack.join(" · ") || "TypeScript · React · Next.js"}
                </div>
              </StaggerRow>
            </div>
          </div>
        );
      }

      case "builds": {
        const images = summary.projects.filter((p) => Boolean(p.thumbnailUrl)).slice(0, 3);
        const roster = summary.projects.slice(0, 4).map((p) => p.title).join(" · ");
        const extra = summary.projects.length > 4 ? ` + ${summary.projects.length - 4} more` : "";
        return (
          <div className="wrapped-poster-stack">
            <div>
              <MaskedReveal active={motionActive} delay={0.04} duration={0.46}>
                <div className="wrapped-hero-num">
                  <DelayedAnimatedNumber
                    value={summary.projects.length}
                    disabled={!motionActive}
                    delayMs={60}
                    durationMs={680}
                  />
                </div>
              </MaskedReveal>
              <StaggerRow active={motionActive} delay={0.15} duration={0.42} offsetY={10}>
                <p className="wrapped-lead">projects in this edition</p>
              </StaggerRow>
            </div>
            {images.length > 0 ? (
              <div className={`wrapped-triptych count-${images.length}`}>
                {images.map((item, idx) => (
                  <AnimatedPlate
                    key={item.id}
                    active={motionActive}
                    delay={0.14 + idx * 0.1}
                    duration={0.56}
                    className={`wrapped-triptych-clip ${idx === 0 ? "is-main" : ""}`}
                  >
                    <img
                      className="wrapped-triptych-img"
                      src={item.thumbnailUrl!}
                      alt={item.title}
                    />
                  </AnimatedPlate>
                ))}
              </div>
            ) : null}
            <div>
              <AnimatedRule active={motionActive} delay={0.44} duration={0.44} />
              <StaggerRow active={motionActive} delay={0.52} duration={0.42} offsetY={8}>
                <div className="wrapped-caption wrapped-top-copy">
                  {roster ? `${roster}${extra}` : `No projects matched ${summary.year}`}
                </div>
              </StaggerRow>
            </div>
          </div>
        );
      }

      case "reach": {
        const places = db.topLocations.slice(0, 4);
        const maxVisits = places[0]?.visits || 1;
        return (
          <div className="wrapped-poster-stack">
            <div>
              <MaskedReveal active={motionActive} delay={0.04} duration={0.46}>
                <div className="wrapped-hero-num">
                  <DelayedAnimatedNumber
                    value={db.uniqueVisitors}
                    disabled={!motionActive}
                    delayMs={60}
                    durationMs={740}
                  />
                </div>
              </MaskedReveal>
              <StaggerRow active={motionActive} delay={0.15} duration={0.42} offsetY={10}>
                <p className="wrapped-lead">
                  people explored {numberFormat.format(db.totalVisits)} visits
                </p>
              </StaggerRow>
            </div>
            <div className="wrapped-rank-list">
              {places.length > 0 ? (
                places.map((pl, idx) => (
                  <StaggerRow
                    key={`${pl.country}-${pl.province}-${pl.city}`}
                    active={motionActive}
                    delay={0.2 + idx * 0.09}
                    duration={0.4}
                    offsetY={12}
                    className="wrapped-rank-row"
                  >
                    <div className="wrapped-rank-top">
                      <span>{pl.city}, {pl.country}</span>
                      <strong>{numberFormat.format(pl.visits)}</strong>
                    </div>
                    <div className="wrapped-bar-track">
                      <AnimatedBar
                        widthPct={Math.max(10, Math.round((pl.visits / maxVisits) * 100))}
                        accent={idx === 0}
                        active={motionActive}
                        delay={0.27 + idx * 0.1}
                        duration={0.56}
                      />
                    </div>
                  </StaggerRow>
                ))
              ) : (
                <p className="wrapped-caption">No visits recorded in {summary.year} yet</p>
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
                <AnimatedPlate
                  active={motionActive}
                  delay={0.08}
                  duration={0.58}
                  className="wrapped-hero-plate-clip"
                >
                  <img className="wrapped-plate-img" src={topBuild.thumbnailUrl} alt={topBuild.title} />
                </AnimatedPlate>
              ) : null}
              <StaggerRow active={motionActive} delay={0.2} duration={0.42} offsetY={8}>
                <div className="wrapped-caption">
                  {topBuild ? (
                    <>
                      {topBuild.title} ·{" "}
                      <DelayedAnimatedNumber
                        value={topBuild.likes}
                        disabled={!motionActive}
                        delayMs={120}
                        durationMs={680}
                      />{" "}
                      of {numberFormat.format(db.totalLikes)} total likes
                    </>
                  ) : (
                    <>
                      <DelayedAnimatedNumber
                        value={db.totalLikes}
                        disabled={!motionActive}
                        delayMs={120}
                        durationMs={680}
                      />{" "}
                      total likes
                    </>
                  )}
                </div>
              </StaggerRow>
            </div>
            {db.featuredQuote ? (
              <div className="wrapped-quote-wrap">
                <MaskedReveal active={motionActive} delay={0.28} duration={0.5}>
                  <p className="wrapped-quote">“{db.featuredQuote.body}”</p>
                </MaskedReveal>
                <StaggerRow active={motionActive} delay={0.48} duration={0.4} offsetY={8}>
                  <div className="wrapped-caption">
                    {db.featuredQuote.name} · {db.featuredQuote.projectTitle}
                  </div>
                </StaggerRow>
              </div>
            ) : (
              <MaskedReveal active={motionActive} delay={0.26} duration={0.5}>
                <p className="wrapped-quote">
                  {numberFormat.format(db.totalLikes)} likes and {numberFormat.format(db.approvedComments)} approved comments in {summary.year}
                </p>
              </MaskedReveal>
            )}
          </div>
        );

      case "persona":
        return (
          <div className="wrapped-poster-stack">
            <div>
              <StaggerRow active={motionActive} delay={0.04} duration={0.38} offsetY={8}>
                <div className="wrapped-caption">Earned from {summary.year} work</div>
              </StaggerRow>
              <MaskedReveal active={motionActive} delay={0.12} duration={0.5}>
                <h2 className="wrapped-headline wrapped-persona-title">{summary.persona.title}</h2>
              </MaskedReveal>
            </div>
            <div className="wrapped-rule-list">
              {summary.persona.evidence.map(([label, val], idx) => (
                <div key={label} className="wrapped-rule-item">
                  <StaggerRow
                    active={motionActive}
                    delay={0.34 + idx * 0.09}
                    duration={0.4}
                    offsetY={12}
                    className="wrapped-rule-row"
                  >
                    <span>{label}</span>
                    <strong>{val}</strong>
                  </StaggerRow>
                  {idx < summary.persona.evidence.length - 1 ? (
                    <AnimatedRule active={motionActive} delay={0.38 + idx * 0.09} duration={0.42} />
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        );

      case "summary":
      default: {
        const rows: Array<[string, string]> = [
          ["Top build", topBuild?.title ?? "Portfolio"],
          ["Lead language", gh?.languages[0]?.name ?? summary.topStack[0] ?? "TypeScript"],
          ["Contributions", gh ? numberFormat.format(gh.contributions.total) : "—"],
          ["Longest streak", gh ? `${gh.contributions.longestStreak} days` : "—"],
          ["Portfolio visits", numberFormat.format(db.totalVisits)],
          ["Total likes", numberFormat.format(db.totalLikes)],
        ];
        return (
          <div className="wrapped-poster-stack">
            <div className="wrapped-summary-head">
              {summary.profile.avatarUrl ? (
                <AnimatedPlate active={motionActive} delay={0.06} duration={0.46} className="wrapped-mini-avatar-clip">
                  <img className="wrapped-mini-avatar" src={summary.profile.avatarUrl} alt={summary.profile.name} />
                </AnimatedPlate>
              ) : null}
              <div>
                <MaskedReveal active={motionActive} delay={0.06} duration={0.46}>
                  <div className="wrapped-summary-title">{summary.year} Wrapped</div>
                </MaskedReveal>
                <StaggerRow active={motionActive} delay={0.14} duration={0.38} offsetY={6}>
                  <div className="wrapped-caption">{summary.profile.name}</div>
                </StaggerRow>
              </div>
            </div>
            <div className="wrapped-rule-list">
              {rows.map(([label, val], idx) => (
                <div key={label} className="wrapped-rule-item">
                  <StaggerRow
                    active={motionActive}
                    delay={0.28 + idx * 0.08}
                    duration={0.4}
                    offsetY={10}
                    className="wrapped-rule-row"
                  >
                    <span>{label}</span>
                    <strong>{val}</strong>
                  </StaggerRow>
                  {idx < rows.length - 1 ? (
                    <AnimatedRule active={motionActive} delay={0.32 + idx * 0.08} duration={0.4} />
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        );
      }
    }
  };

  return (
    <article
      className={`wrapped-poster ${interactive ? "is-interactive" : ""}`}
      data-theme={themeId}
      data-holding={holding ? "true" : undefined}
      aria-label={`${indexLabel} ${WRAPPED_CHAPTER_TITLES[cardId]}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onLostPointerCapture={onLostPointerCapture}
    >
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
                <span ref={i === activeIndex ? activeBarFillRef : undefined} />
              </button>
            ))}
          </div>
          <button
            type="button"
            className="wrapped-tap-zone is-prev"
            onClick={() => handleZoneClick(-1)}
            aria-label="Previous card"
          />
          <button
            type="button"
            className="wrapped-tap-zone is-next"
            onClick={() => handleZoneClick(1)}
            aria-label="Next card"
          />
        </>
      ) : null}

      <header className="wrapped-folio-head">
        <div className="wrapped-folio-slot">
          {motionActive ? (
            <AnimatePresence initial={false} custom={direction} mode="popLayout">
              <motion.span
                key={indexLabel}
                custom={direction}
                variants={folioVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="wrapped-folio-idx"
              >
                {indexLabel}
              </motion.span>
            </AnimatePresence>
          ) : (
            <span className="wrapped-folio-idx">{indexLabel}</span>
          )}
        </div>
        <div className="wrapped-folio-slot is-right">
          {motionActive ? (
            <AnimatePresence initial={false} custom={direction} mode="popLayout">
              <motion.span
                key={cardId}
                custom={direction}
                variants={folioVariants}
                initial="enter"
                animate="center"
                exit="exit"
              >
                {WRAPPED_CHAPTER_TITLES[cardId]}
              </motion.span>
            </AnimatePresence>
          ) : (
            <span>{WRAPPED_CHAPTER_TITLES[cardId]}</span>
          )}
        </div>
      </header>

      <div className="wrapped-poster-body">
        {motionActive ? (
          <motion.div className="wrapped-poster-stage" style={dragX ? { x: dragX } : undefined}>
            <AnimatePresence initial={false} custom={direction} mode="popLayout">
              <motion.div
                key={`${cardId}-${summary.year}-${summary.includeUndated}-${summary.includeDrafts}`}
                custom={direction}
                variants={sheetVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className="wrapped-poster-motion"
              >
                {renderBody()}
              </motion.div>
            </AnimatePresence>
          </motion.div>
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
  const currentYear = new Date().getUTCFullYear();
  const years = useMemo(() => [currentYear, currentYear - 1, currentYear - 2], [currentYear]);

  const [year, setYear] = useState(currentYear);
  const [includeUndated, setIncludeUndated] = useState(true);
  const [includeDrafts, setIncludeDrafts] = useState(false);
  const [theme, setTheme] = useState<WrappedThemeId>(DEFAULT_WRAPPED_THEME);
  const [viewMode, setViewMode] = useState<"player" | "grid">("player");
  const [{ index: activeIndex, direction }, setSlide] = useState<{ index: number; direction: 1 | -1 }>({
    index: 0,
    direction: 1,
  });
  const [playing, setPlaying] = useState(false);
  const [holding, setHolding] = useState(false);
  const [included, setIncluded] = useState<boolean[]>(() => WRAPPED_CARD_IDS.map(() => true));

  const [summary, setSummary] = useState<WrappedSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState(
    "Ready to share to Instagram or Facebook Stories, or export as 50fps GIF, 60fps MP4, or ZIP",
  );
  const [exportProgress, setExportProgress] = useState<{ label: string; pct: number } | null>(null);
  const [readyVideo, setReadyVideo] = useState<{ file: File; filename: string } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);
  const activeBarFillRef = useRef<HTMLSpanElement | null>(null);
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;
  const accumulatedMsRef = useRef(0);
  const segmentStartRef = useRef(0);
  const videoEngineRef = useRef<WrappedVideoEngine>("webcodecs");

  const dragX = useMotionValue(0);
  const holdTimerRef = useRef<number | null>(null);
  const suppressClickRef = useRef(false);
  const suppressClickTimerRef = useRef<number | null>(null);
  const gestureRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startTime: number;
    dragged: boolean;
    held: boolean;
  } | null>(null);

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

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  }, []);

  const scheduleClearSuppressClick = useCallback(() => {
    if (suppressClickTimerRef.current !== null) {
      window.clearTimeout(suppressClickTimerRef.current);
    }
    suppressClickTimerRef.current = window.setTimeout(() => {
      suppressClickTimerRef.current = null;
      suppressClickRef.current = false;
    }, 0);
  }, []);

  useEffect(() => {
    return () => {
      clearHoldTimer();
      if (suppressClickTimerRef.current !== null) {
        window.clearTimeout(suppressClickTimerRef.current);
        suppressClickTimerRef.current = null;
      }
    };
  }, [clearHoldTimer]);

  // Safety net: always release hold/drag if pointer releases outside poster or window blurs
  useEffect(() => {
    if (!holding) return;
    const resetGesture = () => {
      clearHoldTimer();
      const wasActive = Boolean(gestureRef.current?.held || gestureRef.current?.dragged);
      gestureRef.current = null;
      setHolding(false);
      animate(dragX, 0, { duration: 0.2, ease: EDITORIAL_EASE });
      if (wasActive) scheduleClearSuppressClick();
    };
    window.addEventListener("pointerup", resetGesture);
    window.addEventListener("pointercancel", resetGesture);
    window.addEventListener("blur", resetGesture);
    return () => {
      window.removeEventListener("pointerup", resetGesture);
      window.removeEventListener("pointercancel", resetGesture);
      window.removeEventListener("blur", resetGesture);
    };
  }, [holding, clearHoldTimer, dragX, scheduleClearSuppressClick]);

  // Reset active bar progress on slide change or layout toggle
  useEffect(() => {
    accumulatedMsRef.current = 0;
    if (activeBarFillRef.current) {
      activeBarFillRef.current.style.transform = "scaleX(0)";
    }
  }, [activeIndex, viewMode]);

  // Compositor-driven 60fps story progress bar (no React setState per frame)
  useEffect(() => {
    if (!playing || holding || reducedMotion || viewMode !== "player") return;
    const effectIndex = activeIndex;
    let raf = 0;
    segmentStartRef.current = performance.now();

    if (activeBarFillRef.current) {
      activeBarFillRef.current.style.transform = `scaleX(${Math.max(
        0,
        Math.min(1, accumulatedMsRef.current / CARD_DURATION_MS),
      )})`;
    }

    const tick = (now: number) => {
      const elapsed = accumulatedMsRef.current + (now - segmentStartRef.current);
      if (elapsed >= CARD_DURATION_MS) {
        accumulatedMsRef.current = 0;
        if (activeBarFillRef.current) {
          activeBarFillRef.current.style.transform = "scaleX(0)";
        }
        setSlide((prev) => ({
          index: (prev.index + 1) % WRAPPED_CARD_IDS.length,
          direction: 1,
        }));
        return;
      }
      if (activeBarFillRef.current) {
        activeBarFillRef.current.style.transform = `scaleX(${Math.max(0, Math.min(1, elapsed / CARD_DURATION_MS))})`;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      if (activeIndexRef.current === effectIndex && viewMode === "player") {
        accumulatedMsRef.current = Math.min(
          CARD_DURATION_MS,
          accumulatedMsRef.current + (performance.now() - segmentStartRef.current),
        );
      } else {
        accumulatedMsRef.current = 0;
      }
    };
  }, [playing, holding, reducedMotion, viewMode, activeIndex]);

  const stepCard = useCallback((delta: number) => {
    setPlaying(false);
    accumulatedMsRef.current = 0;
    if (activeBarFillRef.current) {
      activeBarFillRef.current.style.transform = "scaleX(0)";
    }
    setSlide((prev) => ({
      index: (prev.index + delta + WRAPPED_CARD_IDS.length) % WRAPPED_CARD_IDS.length,
      direction: delta >= 0 ? 1 : -1,
    }));
  }, []);

  const jumpCard = useCallback((targetIndex: number) => {
    setPlaying(false);
    accumulatedMsRef.current = 0;
    if (activeBarFillRef.current) {
      activeBarFillRef.current.style.transform = "scaleX(0)";
    }
    setSlide((prev) => {
      if (prev.index === targetIndex) return prev;
      return {
        index: targetIndex,
        direction: targetIndex > prev.index ? 1 : -1,
      };
    });
  }, []);

  const handlePosterPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (reducedMotion || viewMode !== "player") return;
      if (event.pointerType === "mouse" && event.button !== 0) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest(".wrapped-story-bars")) return;

      if (suppressClickTimerRef.current !== null) {
        window.clearTimeout(suppressClickTimerRef.current);
        suppressClickTimerRef.current = null;
      }
      suppressClickRef.current = false;
      clearHoldTimer();
      gestureRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startTime: performance.now(),
        dragged: false,
        held: false,
      };

      holdTimerRef.current = window.setTimeout(() => {
        const gesture = gestureRef.current;
        if (gesture && !gesture.dragged) {
          gesture.held = true;
          suppressClickRef.current = true;
          setHolding(true);
        }
      }, 180);
    },
    [reducedMotion, viewMode, clearHoldTimer],
  );

  const handlePosterPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      const gesture = gestureRef.current;
      if (!gesture || gesture.pointerId !== event.pointerId) return;
      const dx = event.clientX - gesture.startX;
      const dy = event.clientY - gesture.startY;
      if (Math.hypot(dx, dy) > 8) {
        clearHoldTimer();
      }
      if (!gesture.held && Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        if (!gesture.dragged) {
          gesture.dragged = true;
          suppressClickRef.current = true;
          try {
            event.currentTarget.setPointerCapture?.(event.pointerId);
          } catch {
            // Ignore capture errors on synthetic or unsupported pointers
          }
        }
        dragX.set(Math.max(-140, Math.min(140, dx * 0.65)));
      }
    },
    [clearHoldTimer, dragX],
  );

  const finishGesture = useCallback(
    (event: ReactPointerEvent<HTMLElement>, cancelled: boolean) => {
      const gesture = gestureRef.current;
      if (!gesture || gesture.pointerId !== event.pointerId) return;
      clearHoldTimer();
      gestureRef.current = null;

      if (gesture.held) {
        scheduleClearSuppressClick();
        setHolding(false);
        return;
      }

      if (gesture.dragged) {
        scheduleClearSuppressClick();
        const dx = event.clientX - gesture.startX;
        const dt = Math.max(1, performance.now() - gesture.startTime);
        const velocity = Math.abs(dx) / dt;
        animate(dragX, 0, { duration: 0.24, ease: EDITORIAL_EASE });
        if (!cancelled && (Math.abs(dx) > 56 || velocity > 0.35)) {
          stepCard(dx < 0 ? 1 : -1);
        }
      }
    },
    [clearHoldTimer, dragX, stepCard, scheduleClearSuppressClick],
  );

  const shouldSuppressClick = useCallback(() => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      if (suppressClickTimerRef.current !== null) {
        window.clearTimeout(suppressClickTimerRef.current);
        suppressClickTimerRef.current = null;
      }
      return true;
    }
    return false;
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
    async (cardId: WrappedCardId, externalSignal?: AbortSignal): Promise<Blob> => {
      const params = new URLSearchParams({
        card: cardId,
        year: String(year),
        theme,
        includeUndated: String(includeUndated),
        includeDrafts: String(includeDrafts),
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
    [year, theme, includeUndated, includeDrafts, onUnauthorized],
  );

  const activeCardId = WRAPPED_CARD_IDS[activeIndex];
  const selectedZipCount = included.filter(Boolean).length;

  async function handleShareStory() {
    if (!summary || exportProgress) return;
    setExportProgress({ label: "Preparing 1080×1920 PNG for Story Share", pct: 40 });
    try {
      const blob = await fetchCardPng(activeCardId);
      const filename = `loter-wrapped-${year}-${activeCardId}.png`;
      const file = new File([blob], filename, { type: "image/png" });
      if (typeof navigator !== "undefined" && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${year} Wrapped — ${WRAPPED_CHAPTER_TITLES[activeCardId]}` });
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
    if (!summary || exportProgress) return;
    setExportProgress({ label: "Rendering 1080×1920 PNG", pct: 50 });
    try {
      const blob = await fetchCardPng(activeCardId);
      const filename = `loter-wrapped-${year}-${activeCardId}.png`;
      triggerDownload(blob, filename);
      setStatusMessage(`Saved ${filename}`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : "Could not save PNG.");
    } finally {
      setExportProgress(null);
    }
  }

  async function handleExportZip() {
    if (!summary || exportProgress || selectedZipCount === 0) return;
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
        const blob = await fetchCardPng(cardId, controller.signal);
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const num = String(WRAPPED_CARD_IDS.indexOf(cardId) + 1).padStart(2, "0");
        entries.push({ name: `${num}-${cardId}.png`, data: bytes });
      }
      const zipBytes = createStoreZip(entries);
      const zipCopy = new Uint8Array(zipBytes.byteLength);
      zipCopy.set(zipBytes);
      triggerDownload(new Blob([zipCopy], { type: "application/zip" }), `loter-wrapped-${year}.zip`);
      setStatusMessage(`Saved loter-wrapped-${year}.zip (${entries.length} PNGs)`);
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
    if (!summary || exportProgress) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setExportProgress({ label: "Preparing 50fps seamless-loop GIF palette…", pct: 2 });
    try {
      const blob = await exportWrappedGif(summary, theme, {
        signal: controller.signal,
        onProgress: (cardIdx, pct) =>
          setExportProgress({ label: `Rendering 540×960 50fps GIF: card ${cardIdx + 1}/9`, pct }),
      });
      const filename = `loter-wrapped-${year}.gif`;
      triggerDownload(blob, filename);
      setStatusMessage(`Saved ${filename} (27s 50fps seamless-loop recap)`);
    } catch (err) {
      setStatusMessage((err as Error).name === "AbortError" ? "GIF export cancelled" : "Could not render GIF.");
    } finally {
      abortRef.current = null;
      setExportProgress(null);
    }
  }

  async function handleExportVideo() {
    if (!summary || exportProgress) return;
    const controller = new AbortController();
    abortRef.current = controller;
    videoEngineRef.current = "webcodecs";
    setReadyVideo(null);
    setExportProgress({ label: "Preparing 1080×1920 60fps MP4 encoder…", pct: 2 });
    try {
      const { blob, extension, mimeType, engine, fps } = await exportWrappedVideo(summary, theme, {
        signal: controller.signal,
        onMode: (mode) => {
          videoEngineRef.current = mode;
          setExportProgress({
            label:
              mode === "webcodecs"
                ? "Encoding 1080×1920 60fps MP4: card 1/9"
                : "Recording 1080×1920 60fps Video Reel (keep tab active): card 1/9",
            pct: 2,
          });
        },
        onProgress: (cardIdx, pct) =>
          setExportProgress({
            label:
              videoEngineRef.current === "webcodecs"
                ? `Encoding 1080×1920 60fps MP4: card ${cardIdx + 1}/9`
                : `Recording 1080×1920 60fps Video Reel (keep tab active): card ${cardIdx + 1}/9`,
            pct,
          }),
      });
      const filename = `loter-wrapped-${year}.${extension}`;
      const file = new File([blob], filename, { type: mimeType });
      const canShareFile = typeof navigator !== "undefined" && Boolean(navigator.canShare?.({ files: [file] }));
      if (canShareFile) {
        setReadyVideo({ file, filename });
        try {
          await navigator.share({ files: [file], title: `${year} Portfolio Wrapped` });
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
      const label = engine === "webcodecs" ? `${fps}fps H.264 MP4` : `${fps}fps Story Reel`;
      setStatusMessage(
        canShareFile
          ? `Saved ${filename} (tap Share recorded video to post to IG/FB Stories)`
          : `Saved ${filename} (27s 1080×1920 ${label})`,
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
    if (!readyVideo) return;
    try {
      await navigator.share({ files: [readyVideo.file], title: `${year} Portfolio Wrapped` });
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
    >
      <div className="wrapped-mode-bar">
        <p className="muted-empty">Private owner recap from real portfolio, GitHub, and analytics data.</p>
        <div className="wrapped-seg-row" role="group" aria-label="Studio layout">
          <button
            type="button"
            className="wrapped-seg-pill"
            aria-pressed={viewMode === "player"}
            onClick={() => setViewMode("player")}
          >
            Story player
          </button>
          <button
            type="button"
            className="wrapped-seg-pill"
            aria-pressed={viewMode === "grid"}
            onClick={() => {
              clearHoldTimer();
              setHolding(false);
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
        <AnimatePresence mode="wait">
          {viewMode === "grid" ? (
            <motion.div
              key="grid"
              className="wrapped-grid-wrap"
              initial={reducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: reducedMotion ? 0 : 0.24, ease: EDITORIAL_EASE }}
            >
              <div className="wrapped-ledger-panel wrapped-grid-toolbar">
                <div className="wrapped-seg-row" aria-label="Edition year">
                  {years.map((yr) => (
                    <button
                      key={yr}
                      type="button"
                      className="wrapped-seg-pill"
                      aria-pressed={year === yr}
                      onClick={() => setYear(yr)}
                    >
                      {yr}
                    </button>
                  ))}
                </div>
                <div className="wrapped-seg-row" aria-label="Poster theme">
                  {Object.values(WRAPPED_THEMES).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="wrapped-seg-pill"
                      aria-pressed={theme === item.id}
                      onClick={() => setTheme(item.id)}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="wrapped-contact-sheet">
                {WRAPPED_CARD_IDS.map((cardId, idx) => (
                  <motion.div
                    key={cardId}
                    initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: reducedMotion ? 0 : 0.36,
                      delay: reducedMotion ? 0 : idx * 0.035,
                      ease: EDITORIAL_EASE,
                    }}
                  >
                    <WrappedPoster
                      summary={summary}
                      cardId={cardId}
                      themeId={theme}
                      interactive={false}
                      activeIndex={idx}
                      reducedMotion={reducedMotion}
                    />
                  </motion.div>
                ))}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="player"
              className="wrapped-folio-spread"
              initial={reducedMotion ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
              transition={{ duration: reducedMotion ? 0 : 0.24, ease: EDITORIAL_EASE }}
            >
              <div className="wrapped-player-col">
                <WrappedPoster
                  summary={summary}
                  cardId={activeCardId}
                  themeId={theme}
                  interactive={true}
                  activeIndex={activeIndex}
                  direction={direction}
                  reducedMotion={reducedMotion}
                  holding={holding}
                  dragX={dragX}
                  activeBarFillRef={activeBarFillRef}
                  onStep={stepCard}
                  onJump={jumpCard}
                  onPointerDown={handlePosterPointerDown}
                  onPointerMove={handlePosterPointerMove}
                  onPointerUp={(e) => finishGesture(e, false)}
                  onPointerCancel={(e) => finishGesture(e, true)}
                  onLostPointerCapture={(e) => finishGesture(e, true)}
                  shouldSuppressClick={shouldSuppressClick}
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
                      onChange={(e) => setIncludeUndated(e.target.checked)}
                    />
                    Include undated published projects
                  </label>
                  <label className="wrapped-check-row">
                    <input
                      type="checkbox"
                      checked={includeDrafts}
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
                        onClick={(e) => {
                          if ((e.target as HTMLElement).tagName === "INPUT") return;
                          jumpCard(idx);
                        }}
                      >
                        <span className="wrapped-deck-left">
                          <input
                            type="checkbox"
                            checked={included[idx]}
                            onChange={(e) =>
                              setIncluded((prev) => prev.map((v, i) => (i === idx ? e.target.checked : v)))
                            }
                            aria-label={`Include ${WRAPPED_CHAPTER_TITLES[cardId]} in ZIP`}
                          />
                          <span className="wrapped-deck-num">{String(idx + 1).padStart(2, "0")}</span>
                          <span>{WRAPPED_CHAPTER_TITLES[cardId]}</span>
                        </span>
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
                      disabled={Boolean(exportProgress)}
                      onClick={() => void handleShareStory()}
                    >
                      <Share2 size={16} strokeWidth={1.5} aria-hidden="true" /> Share Story (PNG)
                    </button>
                    <button
                      type="button"
                      className="wrapped-btn"
                      disabled={Boolean(exportProgress)}
                      onClick={() => void handleSavePng()}
                    >
                      <Download size={16} strokeWidth={1.5} aria-hidden="true" /> Save PNG
                    </button>
                    <button
                      type="button"
                      className="wrapped-btn"
                      disabled={Boolean(exportProgress) || selectedZipCount === 0}
                      onClick={() => void handleExportZip()}
                    >
                      <Layers size={16} strokeWidth={1.5} aria-hidden="true" /> Export ZIP ({selectedZipCount})
                    </button>
                    <button
                      type="button"
                      className="wrapped-btn wrapped-btn-accent"
                      disabled={Boolean(exportProgress)}
                      onClick={() => void handleExportGif()}
                    >
                      <ImageIcon size={16} strokeWidth={1.5} aria-hidden="true" /> Save Full GIF (50fps)
                    </button>
                    <button
                      type="button"
                      className="wrapped-btn"
                      disabled={Boolean(exportProgress)}
                      onClick={() => void handleExportVideo()}
                    >
                      <Film size={16} strokeWidth={1.5} aria-hidden="true" /> Save Video Reel (60fps)
                    </button>
                    {readyVideo ? (
                      <button
                        type="button"
                        className="wrapped-btn wrapped-btn-primary"
                        disabled={Boolean(exportProgress)}
                        onClick={() => void handleShareReadyVideo()}
                      >
                        <Share2 size={16} strokeWidth={1.5} aria-hidden="true" /> Share recorded video
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="wrapped-status-bar" role="status" aria-live="polite">
                  <div className="wrapped-status-top">
                    <span>{exportProgress ? exportProgress.label : statusMessage}</span>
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
            </motion.div>
          )}
        </AnimatePresence>
      ) : null}
    </section>
  );
}
