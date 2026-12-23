"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent, type TouchEvent as ReactTouchEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, LayoutGroup, MotionConfig, animate, motion, useMotionValue, useReducedMotion } from "motion/react";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, BriefcaseBusiness, Check,
  Layers, Code2, Heart, ImageIcon,
  GitBranch, MessageCircle, MonitorPlay, Pause, Play, Search, UserRound,
  X,
} from "lucide-react";
import {
  profile, projects, technologies,
  type Project,
} from "@/lib/portfolio";
import type { GithubStats } from "@/lib/github";
import { interactionRequest, loadComments, useInteractions } from "@/lib/interactions";
import type { ProjectComment, ProjectInteraction } from "@/lib/interaction-types";
import { collectGalleryMediaUrls, projectReelUrl, projectsFeedUrl, reconcileCategory } from "@/lib/project-navigation";
import { buildTechnologyGroups, matchesTechnology, reconcileTechnology } from "@/lib/technologies";
import { resolveSwipeTab, swipeDragOffset } from "@/lib/tab-navigation";
import { isDownloadUrl, repositoryAvailable, validExternalUrl, validMediaUrl } from "@/lib/urls";
import Modal from "./modal";
import DownloadConfirm from "./download-confirm";
import TechStack from "./tech-stack";
import ProjectDetails from "./project-details";
import ProjectPreview from "./project-preview";
import LoadingFeedback from "./loading-feedback";
import ContactPanel from "./contact-panel";
import BrandLogo from "./brand-logo";
import ProfilePanel from "./profile-panel";
import GithubSection, { prefetchGithubStats } from "./github-section";
import { preloadProjectMedia, resolveLocalMedia } from "./project-media";
import { AboutSection, ExperienceSection } from "./portfolio-sections";

type Tab = "Projects" | "Tech Stack" | "Experience" | "About" | "GitHub";
const tabs: Tab[] = ["Projects", "Tech Stack", "Experience", "About", "GitHub"];
const tabIcons = { Projects: Code2, "Tech Stack": Layers, Experience: BriefcaseBusiness, About: UserRound, GitHub: GitBranch };
const tabIconMotion = {
  Projects: { scale: [1, 1.18, 0.96, 1], rotate: [0, -8, 4, 0], y: [0, -2, 0, 0] },
  "Tech Stack": { y: [0, -4, 1, 0], scale: [1, 1.14, 0.98, 1] },
  Experience: { rotate: [0, -12, 10, -4, 0], y: [0, -2, 0, 0, 0] },
  About: { y: [0, -3.5, 0.5, 0], scale: [1, 1.16, 0.98, 1] },
  GitHub: { rotate: [0, 14, -6, 0], scale: [1, 1.16, 0.98, 1] },
};

function formatCount(count: number) {
  return new Intl.NumberFormat().format(count);
}

function EmptyState({ title, text, actionLabel, onAction }: { title: string; text: string; actionLabel?: string; onAction?: () => void }) {
  return (
    <div className="empty-state">
      <span className="empty-mark"><Code2 size={20} /></span>
      <h3>{title}</h3>
      <p>{text}</p>
      {actionLabel && onAction && <button type="button" className="button button-outline empty-action" onClick={onAction}>{actionLabel}</button>}
    </div>
  );
}

function ProjectCard({ project, interaction, href, index }: { project: Project; interaction?: ProjectInteraction; href: string; index: number }) {
  const likeCount = interaction?.like_count ?? 0;
  const commentCount = interaction?.comment_count ?? 0;
  const localThumb = project.thumbnail_url ? resolveLocalMedia(project.thumbnail_url) : null;
  return (
    <Link href={href} prefetch={true} className="project-card-link">
      <motion.div className="project-card" whileHover={{ y: -4 }} whileTap={{ scale: 0.99 }}>
        <div className="project-cover">
          {project.thumbnail_url && (
            project.thumbnail_url.startsWith("/")
              ? <Image src={localThumb ?? project.thumbnail_url} alt={`${project.title} preview`} fill sizes="(max-width: 699px) 50vw, (max-width: 1179px) 380px, 280px" loading="eager" fetchPriority={index < 3 ? "high" : "auto"} placeholder={localThumb ? "blur" : "empty"} />
              : <img src={project.thumbnail_url} alt={`${project.title} preview`} loading="eager" decoding="async" />
          )}
          {!project.thumbnail_url && (
            <div className="cover-placeholder">
              <span className="cover-placeholder-type">{project.project_type || project.category || "Project"}</span>
              <strong className="cover-placeholder-title">{project.title}</strong>
              <span className="cover-placeholder-stack">{project.tech_stack.slice(0, 3).join(" · ")}</span>
            </div>
          )}
          {project.featured && <span className="featured-label">Featured</span>}
        </div>
        <div className="card-copy">
          <span className="card-category">{project.category || "Project"}</span>
          <div className="card-title-row"><h3>{project.title}</h3><ArrowUpRight size={16} className="card-arrow" aria-hidden="true" /></div>
          <p>{project.summary}</p>
          <div className="card-foot">
            <span><Heart size={14} aria-hidden="true" />{likeCount > 0 ? ` ${formatCount(likeCount)}` : null}</span>
            {commentCount > 0 && <span><MessageCircle size={14} aria-hidden="true" /> {formatCount(commentCount)}</span>}
          </div>
        </div>
        <span className="sr-only">Open {project.title} project reel</span>
      </motion.div>
    </Link>
  );
}

function CommentDrawer({ project, count, onClose }: { project: Project; count?: number; onClose: () => void }) {
  const [comments, setComments] = useState<ProjectComment[]>([]);
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [website, setWebsite] = useState("");
  const [nameError, setNameError] = useState("");
  const [bodyError, setBodyError] = useState("");
  const [message, setMessage] = useState("");
  const [messageKind, setMessageKind] = useState<"" | "error" | "success">("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const nameRef = useRef<HTMLInputElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  const refresh = useCallback(async (before?: string | null) => {
    setLoading(true);
    try {
      const result = await loadComments(project.id, before);
      setComments((current) => before ? [...current, ...result.comments] : result.comments);
      setCursor(result.nextCursor);
      setLoadError("");
    } catch {
      setLoadError("Could not load comments. Please try again.");
    } finally { setLoading(false); }
  }, [project.id]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = name.trim();
    const cleanBody = body.trim();
    if (website || saving) return;
    const nextNameError = cleanName.length < 2 || cleanName.length > 40 ? "Enter a display name between 2 and 40 characters." : "";
    const nextBodyError = cleanBody.length < 8 || cleanBody.length > 1000 ? "Enter a comment between 8 and 1,000 characters." : "";
    setNameError(nextNameError);
    setBodyError(nextBodyError);
    if (nextNameError || nextBodyError) {
      setMessage("");
      setMessageKind("");
      if (nextNameError) nameRef.current?.focus();
      else bodyRef.current?.focus();
      return;
    }
    setSaving(true);
    setMessage("");
    setMessageKind("");
    try {
      await interactionRequest("comments", "POST", { projectId: project.id, name: cleanName, body: cleanBody, website });
      setName("");
      setBody("");
      setNameError("");
      setBodyError("");
      setMessage("Submitted for owner review.");
      setMessageKind("success");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save this comment. Please try again.");
      setMessageKind("error");
    } finally { setSaving(false); }
  }

  return (
    <Modal kind="comments" labelId="comments-title" onClose={onClose}>
      <motion.aside className="comment-drawer" initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={{ duration: 0.2, ease: "easeOut" }}>
        <div className="drawer-head"><div><h2 id="comments-title">Comments{count !== undefined && count > 0 && ` (${formatCount(count)})`}</h2></div><button type="button" className="icon-button" onClick={onClose} aria-label="Close comments"><X size={20} /></button></div>
        <p className="drawer-project">{project.title}</p>
        <div className="comment-list">
          {comments.map((comment) => <article className="comment" key={comment.id}><div className="comment-avatar">{comment.name.slice(0, 1).toUpperCase()}</div><div><strong>{comment.name}</strong><p>{comment.body}</p><time dateTime={comment.createdAt}>{new Date(comment.createdAt).toLocaleDateString()}</time></div></article>)}
          {loading && <LoadingFeedback label="Loading comments" />}
          {!loading && !loadError && !comments.length && <p className="muted-empty">No approved comments yet. Leave the first one.</p>}
          {loadError && <p className="form-message form-message-error" role="alert">{loadError} <button type="button" className="text-link" onClick={() => void refresh(cursor)}>Retry</button></p>}
          {!loading && !loadError && cursor && <button type="button" className="text-link" onClick={() => void refresh(cursor)}>Load older comments</button>}
        </div>
        <form className="comment-form" onSubmit={submit} noValidate>
          <label>
            <span className="field-header"><span>Display name</span><span className="field-hint">2–40 chars</span></span>
            <input ref={nameRef} value={name} onChange={(event) => { setName(event.target.value); if (nameError) setNameError(""); }} minLength={2} maxLength={40} autoComplete="nickname" aria-invalid={Boolean(nameError)} aria-describedby={nameError ? "comment-name-error" : undefined} required />
            {nameError && <span id="comment-name-error" className="field-error" role="alert">{nameError}</span>}
          </label>
          <label>
            <span className="field-header"><span>Your comment</span><span id="comment-body-hint" className="field-hint">{body.trim().length}/1,000 · min 8</span></span>
            <textarea ref={bodyRef} value={body} onChange={(event) => { setBody(event.target.value); if (bodyError) setBodyError(""); }} minLength={8} maxLength={1000} rows={4} aria-invalid={Boolean(bodyError)} aria-describedby={bodyError ? "comment-body-error comment-body-hint" : "comment-body-hint"} required />
            {bodyError && <span id="comment-body-error" className="field-error" role="alert">{bodyError}</span>}
          </label>
          <label className="honeypot" aria-hidden="true">Website<input tabIndex={-1} value={website} onChange={(event) => setWebsite(event.target.value)} /></label>
          <button className="button button-primary" type="submit" disabled={saving} aria-busy={saving}>{saving ? "Submitting…" : "Submit comment"} <ArrowRight size={16} /></button>
          <p className="form-note">Comments are published after owner review.</p>
          {message && <p className={`form-message ${messageKind === "error" ? "form-message-error" : "form-message-success"}`} role={messageKind === "error" ? "alert" : "status"}>{message}</p>}
        </form>
      </motion.aside>
    </Modal>
  );
}

export function Reels({
  selected, category, technology, exitHref, onExit, onSelect, reactions,
}: { selected: Project; category: string; technology: string; exitHref: string; onExit: () => void; onSelect: (project: Project) => void; reactions: ReturnType<typeof useInteractions> }) {
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [downloadProject, setDownloadProject] = useState<Project | null>(null);
  const [paused, setPaused] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const initialSlug = useRef(selected.slug);
  const selectedSlug = useRef(selected.slug);
  const reduceMotion = useReducedMotion();
  const filtered = useMemo(() => projects.filter((project) => project.status === "published" && (!category || project.category === category) && matchesTechnology(project, technology)), [category, technology]);
  const activeIndex = filtered.findIndex((project) => project.slug === selected.slug);
  useEffect(() => { selectedSlug.current = selected.slug; }, [selected.slug]);
  const jumpTo = useCallback((index: number) => {
    const next = Math.max(0, Math.min(index, filtered.length - 1));
    const root = rootRef.current;
    root?.scrollTo({ top: next * root.clientHeight, behavior: reduceMotion ? "auto" : "smooth" });
  }, [filtered.length, reduceMotion]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const index = filtered.findIndex((project) => project.slug === initialSlug.current);
    root.scrollTo({ top: Math.max(0, index) * root.clientHeight, behavior: "auto" });
    let height = root.clientHeight;
    const resize = new ResizeObserver(() => {
      if (root.clientHeight === height) return;
      height = root.clientHeight;
      const current = filtered.findIndex((project) => project.slug === selectedSlug.current);
      root.scrollTo({ top: Math.max(0, current) * height, behavior: "auto" });
    });
    resize.observe(root);
    return () => resize.disconnect();
  }, [filtered]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new IntersectionObserver((entries) => {
      const top = entries.filter((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.5).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      const slug = top?.target.getAttribute("data-slug");
      if (slug) {
        const project = filtered.find((item) => item.slug === slug);
        if (project && project.id !== selected.id) onSelect(project);
      }
    }, { root, threshold: [0.5, 0.75] });
    root.querySelectorAll("[data-slug]").forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [filtered, selected, onSelect]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    let isPointerDown = false;
    let scrollTimer: ReturnType<typeof setTimeout> | null = null;

    function snapToClosest() {
      if (!root || isPointerDown) return;
      const height = root.clientHeight;
      if (!height) return;
      const targetIndex = Math.max(0, Math.min(Math.round(root.scrollTop / height), filtered.length - 1));
      const targetTop = targetIndex * height;
      if (Math.abs(root.scrollTop - targetTop) > 2) {
        root.scrollTo({ top: targetTop, behavior: reduceMotion ? "auto" : "smooth" });
      }
    }

    function onPointerDown() {
      isPointerDown = true;
      if (scrollTimer) clearTimeout(scrollTimer);
    }

    function onPointerUp() {
      if (!isPointerDown) return;
      isPointerDown = false;
      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(snapToClosest, 60);
    }

    function onScroll() {
      if (isPointerDown) return;
      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(snapToClosest, 120);
    }

    function onScrollEnd() {
      if (scrollTimer) clearTimeout(scrollTimer);
      snapToClosest();
    }

    root.addEventListener("pointerdown", onPointerDown, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });
    window.addEventListener("pointercancel", onPointerUp, { passive: true });
    root.addEventListener("scroll", onScroll, { passive: true });
    root.addEventListener("scrollend", onScrollEnd, { passive: true });

    return () => {
      if (scrollTimer) clearTimeout(scrollTimer);
      root.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      root.removeEventListener("scroll", onScroll);
      root.removeEventListener("scrollend", onScrollEnd);
    };
  }, [filtered.length, reduceMotion]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      const video = entry.target.querySelector("video");
      if (!video) return;
      if (entry.isIntersecting && entry.intersectionRatio >= 0.6 && entry.target.getAttribute("data-slug") === selected.slug && !paused) void video.play().catch(() => undefined);
      else video.pause();
    }), { root, threshold: 0.6 });
    root.querySelectorAll("[data-slug]").forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, [paused, filtered, selected.slug]);

  useEffect(() => {
    document.body.classList.add("reels-open");
    return () => document.body.classList.remove("reels-open");
  }, []);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (document.querySelector("dialog[open]") || (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable=true]"))) return;
      if (commentsOpen || detailsOpen || downloadProject) { if (event.key === "Escape") { setCommentsOpen(false); setDetailsOpen(false); setDownloadProject(null); } return; }
      if (event.key === "Escape") onExit();
      if (["ArrowDown", "PageDown", "ArrowUp", "PageUp"].includes(event.key)) {
        event.preventDefault();
        jumpTo(activeIndex + (event.key === "ArrowDown" || event.key === "PageDown" ? 1 : -1));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, commentsOpen, detailsOpen, downloadProject, jumpTo, onExit]);

  return (
    <motion.section
      id="reel-content"
      tabIndex={-1}
      aria-label="Project reels"
      className="reels-shell"
      initial={{ opacity: 0, scale: reduceMotion ? 1 : 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: reduceMotion ? 1 : 0.98 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
    >
      <header className="reels-top">
        <Link href={exitHref} replace scroll={false} prefetch={true} className="back-link"><ArrowLeft size={18} aria-hidden="true" /> <span>All projects</span></Link>
        <div className="reels-top-meta">
          {(category || technology) && <span className="reel-filter">{[category, technology].filter(Boolean).join(" · ")}</span>}
          <span className="reel-count">{Math.max(activeIndex + 1, 1)} <i>/</i> {filtered.length}</span>
        </div>
      </header>
      <div className="reels-scroll" ref={rootRef}>
        {filtered.map((project, index) => {
          const interaction = reactions.interactions.find((item) => item.projectId === project.id);
          const isLiked = Boolean(interaction?.liked);
          const validLive = validExternalUrl(project.live_url) || Boolean(project.download_via_email);
          const needsDownloadModal = isDownloadUrl(project.live_url) || Boolean(project.download_via_email);
          const validRepo = repositoryAvailable(project);
          const hasVideo = validMediaUrl(project.demo_video_url);
          const previewMounted = Math.abs(index - activeIndex) <= 1;
          return (
            <article className="reel" data-slug={project.slug} key={project.id} inert={project.id !== selected.id}>
              <div className="reel-content">
                {hasVideo ? <div className="reel-preview">
                  <video src={project.demo_video_url ?? undefined} muted loop playsInline poster={project.thumbnail_url ?? undefined} />
                  <button type="button" className="video-toggle" onClick={() => setPaused((value) => !value)} aria-label={paused ? "Play project video" : "Pause project video"}>{paused ? <Play size={18} /> : <Pause size={18} />}</button>
                </div> : previewMounted ? <ProjectPreview project={project} active={project.id === selected.id && !commentsOpen && !detailsOpen && !downloadProject} /> : <div className="reel-preview reel-preview-empty" aria-hidden="true" />}
                <div className="reel-copy"><span className="reel-handle">{profile.handle}</span>{project.id === selected.id ? <h1>{project.title}</h1> : <h2>{project.title}</h2>}<p className="reel-summary">{project.summary}</p><button type="button" className="text-link" onClick={() => setDetailsOpen(true)}>Project Details <ArrowRight size={16} /></button><div className="tag-list">{project.tech_stack.slice(0, 6).map((tag) => <span className="tag" key={tag}><BrandLogo name={tag} size={13} />{tag}</span>)}{project.tech_stack.length > 6 && <button type="button" className="tag" onClick={() => setDetailsOpen(true)}>+{project.tech_stack.length - 6} more<span className="sr-only"> technologies, view project details</span></button>}</div><p className="reel-description">{[project.category, project.project_type, project.role, project.development_status].filter(Boolean).join(" · ")}</p></div>
              </div>
              <div className="interaction-rail" aria-label="Project actions">
                <button type="button" className={`rail-action ${isLiked ? "is-liked" : ""}`} disabled={!reactions.ready || reactions.saving !== null} onClick={() => void reactions.like(project.id)} aria-pressed={isLiked} aria-busy={reactions.saving === project.id}><span className="rail-icon"><Heart size={23} fill={isLiked ? "currentColor" : "none"} /></span><span>{isLiked ? "Liked" : "Like"}</span>{Boolean(interaction?.like_count) && <small>{formatCount(interaction!.like_count)}</small>}</button>
                <button type="button" className="rail-action" onClick={() => setCommentsOpen(true)}><span className="rail-icon"><MessageCircle size={23} /></span><span>Comment</span>{Boolean(interaction?.comment_count) && <small>{formatCount(interaction!.comment_count)}</small>}</button>
                {validLive && (needsDownloadModal
                  ? <button type="button" className="rail-action rail-action-primary" onClick={() => setDownloadProject(project)}><span className="rail-icon"><MonitorPlay size={23} aria-hidden="true" /></span><span>Live View</span></button>
                  : <a href={project.live_url!} target="_blank" rel="noopener noreferrer" className="rail-action rail-action-primary"><span className="rail-icon"><MonitorPlay size={23} aria-hidden="true" /></span><span>Live View<span className="sr-only"> (opens in new tab)</span></span></a>)}
                {validRepo && <a href={project.repository_url!} target="_blank" rel="noopener noreferrer" className="rail-action rail-action-primary"><span className="rail-icon"><Code2 size={23} aria-hidden="true" /></span><span>Source Code<span className="sr-only"> (opens in new tab)</span></span></a>}
              </div>
              <div className="reel-hint">{index < filtered.length - 1 ? <><ArrowDown size={18} /><span>Next project</span></> : <><Check size={18} /><span>You're all caught up</span></>}</div>
            </article>
          );
        })}
      </div>
      <AnimatePresence>{commentsOpen && <CommentDrawer project={selected} count={reactions.interactions.find((item) => item.projectId === selected.id)?.comment_count} onClose={() => setCommentsOpen(false)} />}</AnimatePresence>
      <AnimatePresence>{detailsOpen && <ProjectDetails project={selected} onClose={() => setDetailsOpen(false)} />}</AnimatePresence>
      <AnimatePresence>{downloadProject && <DownloadConfirm project={downloadProject} onClose={() => setDownloadProject(null)} />}</AnimatePresence>
      {reactions.error && <div className="notice" role="alert">{reactions.error} <button type="button" className="text-link" onClick={() => void reactions.refresh()}>Retry</button></div>}
      {(!reactions.ready && !reactions.error || reactions.saving) && <LoadingFeedback key={reactions.saving ?? "initial"} label={reactions.saving ? "Saving reaction" : "Loading reactions"} className="reaction-loading" />}
    </motion.section>
  );
}

function PortfolioView({ searchQuery, githubStats }: { searchQuery: string; githubStats: GithubStats | null }) {
  const router = useRouter();
  const searchParams = useMemo(() => new URLSearchParams(searchQuery), [searchQuery]);
  const tabParam = searchParams.get("tab") as Tab | null;
  const tab: Tab = tabParam && tabs.includes(tabParam) ? tabParam : "Projects";
  const categoryParam = searchParams.get("category") ?? "";
  const category = reconcileCategory(projects, null, categoryParam);
  const technologyParam = searchParams.get("technology") ?? "";
  const technology = reconcileTechnology(projects, null, technologyParam);
  const technologyGroups = useMemo(() => buildTechnologyGroups(technologies, projects), []);
  const categories = Array.from(new Set(projects.filter((project) => project.status === "published" && matchesTechnology(project, technology)).map((project) => project.category).filter(Boolean)));
  const qParam = searchParams.get("q") ?? "";
  const [search, setSearch] = useState(qParam);
  const reactions = useInteractions();
  const [contactOpen, setContactOpen] = useState(false);
  const contentPanelRef = useRef<HTMLDivElement>(null);
  const tabsNavRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();
  const dragX = useMotionValue(0);
  const swipeRef = useRef<{
    startX: number;
    startY: number;
    startTime: number;
    intent: "pending" | "horizontal" | "vertical";
    scroller: HTMLElement | null;
    scrollerStartLeft: number;
  } | null>(null);

  const [iconPulse, setIconPulse] = useState<{ tab: Tab; seq: number }>({ tab, seq: 0 });
  const [tabTransition, setTabTransition] = useState<{ current: Tab; direction: number }>({ current: tab, direction: 0 });
  if (tabTransition.current !== tab) {
    const prevIndex = tabs.indexOf(tabTransition.current);
    const nextIndex = tabs.indexOf(tab);
    setTabTransition({ current: tab, direction: nextIndex > prevIndex ? 1 : -1 });
    setIconPulse((current) => ({ tab, seq: current.seq + 1 }));
  }

  useEffect(() => {
    if (!githubStats) void prefetchGithubStats();
  }, [githubStats]);

  useEffect(() => {
    preloadProjectMedia(collectGalleryMediaUrls(projects));
  }, []);

  useEffect(() => {
    const nav = tabsNavRef.current;
    if (!nav || nav.scrollWidth <= nav.clientWidth + 1) return;
    const activeButton = nav.querySelector<HTMLButtonElement>(`button[data-tab="${tab}"]`);
    activeButton?.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest", inline: "nearest" });
  }, [tab, reduceMotion]);

  useEffect(() => {
    setSearch(qParam);
  }, [qParam]);

  useEffect(() => {
    if (categoryParam === category && technologyParam === technology) return;
    const params = new URLSearchParams(searchQuery);
    if (category) params.set("category", category);
    else params.delete("category");
    if (technology) params.set("technology", technology);
    else params.delete("technology");
    router.replace(params.size ? `/?${params}` : "/", { scroll: false });
  }, [category, categoryParam, technology, technologyParam, router, searchQuery]);

  const visibleProjects = useMemo(() => projects.filter((project) => project.status === "published" && (!category || project.category === category) && matchesTechnology(project, technology) && (!search || `${project.title} ${project.summary} ${project.tags.join(" ")}`.toLowerCase().includes(search.toLowerCase()))), [category, search, technology]);
  const categoryCounts = categories.map((item) => ({ name: item, count: projects.filter((project) => project.status === "published" && project.category === item && matchesTechnology(project, technology)).length }));

  function buildUrl(values: { project?: string | null; category?: string; technology?: string; tab?: string; q?: string }) {
    const params = new URLSearchParams(searchParams.toString());
    params.delete("project");
    if (values.category !== undefined) values.category ? params.set("category", values.category) : params.delete("category");
    if (values.technology !== undefined) values.technology ? params.set("technology", values.technology) : params.delete("technology");
    if (values.q !== undefined) values.q.trim() ? params.set("q", values.q.trim()) : params.delete("q");
    if (values.tab) params.set("tab", values.tab);
    if (values.project) return projectReelUrl(values.project, params);
    const query = params.toString();
    return query ? `/?${query}` : "/";
  }

  function updateSearch(next: string) {
    setSearch(next);
    window.history.replaceState(null, "", buildUrl({ q: next }));
  }

  function openProject(project: Project) { router.push(buildUrl({ project: project.slug, category, tab: "Projects" }), { scroll: false }); }
  function selectTab(next: Tab) {
    if (next === tab) {
      setIconPulse((current) => ({ tab: next, seq: current.seq + 1 }));
    }
    if (next !== "Projects") setSearch("");
    const nextUrl =
      next === "Projects"
        ? buildUrl({ tab: next })
        : buildUrl({ tab: next, category: "", technology: "", q: "" });
    window.history.replaceState(null, "", nextUrl);
    const isDesktop = window.matchMedia("(min-width: 1024px)").matches;
    const panel = contentPanelRef.current;
    const targetTop = isDesktop
      ? 0
      : panel
        ? Math.max(0, Math.round(panel.getBoundingClientRect().top + window.scrollY))
        : 0;
    if (window.scrollY < targetTop - 2) {
      window.scrollTo({ top: targetTop, behavior: reduceMotion ? "instant" : "smooth" });
    } else if (window.scrollY > targetTop + 2) {
      window.scrollTo({ top: targetTop, behavior: "instant" });
    }
  }
  function selectCategory(next: string) { window.history.replaceState(null, "", buildUrl({ category: next })); }
  function selectTechnology(next: string, platform: "Web" | "Mobile") {
    setSearch("");
    const matchedCategory = next === "Git" ? "" : platform;
    const targetParams = new URLSearchParams();
    if (matchedCategory) targetParams.set("category", matchedCategory);
    targetParams.set("technology", next);
    router.push(projectsFeedUrl(targetParams), { scroll: false });
  }

  function clearFilters() {
    setSearch("");
    router.replace(buildUrl({ category: "", technology: "", q: "" }), { scroll: false });
  }

  const totalLikes = reactions.ready ? reactions.interactions.reduce((sum, item) => sum + item.like_count, 0) : 0;

  function findHorizontalScroller(target: EventTarget | null, boundary: HTMLElement | null): HTMLElement | null {
    let el = target instanceof Element ? target : null;
    while (el && el !== boundary) {
      if (el instanceof HTMLElement) {
        const overflowX = window.getComputedStyle(el).overflowX;
        if ((overflowX === "auto" || overflowX === "scroll") && el.scrollWidth > el.clientWidth + 1) {
          return el;
        }
      }
      el = el.parentElement;
    }
    return null;
  }

  function resetDragPosition() {
    if (reduceMotion) dragX.set(0);
    else animate(dragX, 0, { type: "spring", stiffness: 520, damping: 40 });
  }

  function onStageTouchStart(event: ReactTouchEvent<HTMLDivElement>) {
    if (event.touches.length !== 1 || document.querySelector("dialog[open]")) return;
    if (event.target instanceof Element && event.target.closest("input, textarea, select, [contenteditable='true']")) return;
    const touch = event.touches[0];
    const scroller = findHorizontalScroller(event.target, stageRef.current);
    swipeRef.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: event.timeStamp,
      intent: "pending",
      scroller,
      scrollerStartLeft: scroller ? scroller.scrollLeft : 0,
    };
  }

  function onStageTouchMove(event: ReactTouchEvent<HTMLDivElement>) {
    const gesture = swipeRef.current;
    if (!gesture || event.touches.length !== 1) return;
    const touch = event.touches[0];
    const dx = touch.clientX - gesture.startX;
    const dy = touch.clientY - gesture.startY;

    if (gesture.intent === "pending") {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      const scroller = gesture.scroller;
      const scrollerMoved = scroller ? Math.abs(scroller.scrollLeft - gesture.scrollerStartLeft) > 2 : false;
      const canScrollFurther = scroller
        ? (dx < 0 ? scroller.scrollLeft + scroller.clientWidth < scroller.scrollWidth - 2 : scroller.scrollLeft > 2)
        : false;
      if (Math.abs(dy) >= Math.abs(dx) || scrollerMoved || canScrollFurther) {
        gesture.intent = "vertical";
        return;
      }
      gesture.intent = "horizontal";
    }

    if (gesture.intent === "horizontal" && !reduceMotion) {
      const tabIndex = tabs.indexOf(tab);
      const atEdge = (tabIndex === 0 && dx > 0) || (tabIndex === tabs.length - 1 && dx < 0);
      dragX.set(swipeDragOffset(dx, atEdge));
    }
  }

  function onStageTouchEnd(event: ReactTouchEvent<HTMLDivElement>) {
    const gesture = swipeRef.current;
    swipeRef.current = null;
    if (!gesture) return;
    const touch = event.changedTouches[0];
    if (!touch) {
      resetDragPosition();
      return;
    }
    const dx = touch.clientX - gesture.startX;
    const dy = touch.clientY - gesture.startY;
    const scrollerMoved = gesture.scroller ? Math.abs(gesture.scroller.scrollLeft - gesture.scrollerStartLeft) > 2 : false;
    if (gesture.intent === "horizontal" && !scrollerMoved) {
      const tabIndex = tabs.indexOf(tab);
      const nextIndex = resolveSwipeTab(tabIndex, tabs.length, dx, dy, event.timeStamp - gesture.startTime);
      if (nextIndex !== null) {
        dragX.set(0);
        selectTab(tabs[nextIndex]);
        return;
      }
    }
    resetDragPosition();
  }

  function onStageTouchCancel() {
    swipeRef.current = null;
    resetDragPosition();
  }

  function onTabsKeyDown(event: ReactKeyboardEvent<HTMLElement>) {
    const currentIndex = tabs.indexOf(tab);
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % tabs.length;
    else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = tabs.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = tabs[nextIndex];
    selectTab(nextTab);
    tabsNavRef.current?.querySelector<HTMLButtonElement>(`button[data-tab="${nextTab}"]`)?.focus();
  }

  return (
    <MotionConfig reducedMotion="user">
      <main className="app-frame">
        <a className="skip-link" href="#portfolio-content">Skip to content</a>
        <ProfilePanel totalLikes={totalLikes} onContact={() => setContactOpen(true)} />

        <div ref={contentPanelRef} className="content-panel">
          <LayoutGroup id="portfolio-tabs">
            <nav ref={tabsNavRef} className="tabs" aria-label="Portfolio sections" onKeyDown={onTabsKeyDown}>{tabs.map((item) => {
              const Icon = tabIcons[item];
              const isActive = tab === item;
              const pulsing = !reduceMotion && iconPulse.seq > 0 && iconPulse.tab === item;
              return <button type="button" key={item} data-tab={item} className={isActive ? "active" : ""} aria-current={isActive ? "page" : undefined} onClick={() => selectTab(item)}>
                <span className="tab-item-inner">
                  <motion.span
                    key={pulsing ? `${item}-${iconPulse.seq}` : item}
                    className="tab-icon"
                    aria-hidden="true"
                    initial={pulsing ? { scale: 1, y: 0, rotate: 0 } : false}
                    animate={pulsing ? tabIconMotion[item] : { scale: 1, y: 0, rotate: 0 }}
                    transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <Icon size={18} strokeWidth={isActive ? 2.15 : 1.75} aria-hidden="true" />
                  </motion.span>
                  <span>{item}</span>
                </span>
                {isActive && <motion.span className="tab-indicator" layoutId="active-tab-indicator" aria-hidden="true" transition={reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 38, mass: 0.8 }} />}
              </button>;
            })}</nav>
          </LayoutGroup>

          <div
            ref={stageRef}
            className="tab-stage"
            onTouchStart={onStageTouchStart}
            onTouchMove={onStageTouchMove}
            onTouchEnd={onStageTouchEnd}
            onTouchCancel={onStageTouchCancel}
          >
            <motion.div className="tab-drag" style={{ x: dragX }}>
              <motion.section
                id="portfolio-content"
                tabIndex={-1}
                key={tab}
                className="tab-content"
                initial={reduceMotion || tabTransition.direction === 0 ? false : { opacity: 0.25, x: tabTransition.direction * 24 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: reduceMotion ? 0 : 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                {tab === "Projects" && <>
                  <div className="section-head">
                    <div><h2>Projects</h2><p>Selected work. Open a project for previews and details.</p></div>
                    <div className="section-actions">
                      <div className="search-field">
                        <Search size={17} aria-hidden="true" />
                        <input aria-label="Search projects" placeholder="Search projects" value={search} onChange={(event) => updateSearch(event.target.value)} />
                        {search && <button type="button" className="search-clear" aria-label="Clear search" onClick={() => updateSearch("")}><X size={15} /></button>}
                      </div>
                      {!search && visibleProjects[0] && <button type="button" className="button button-outline reel-entry" onClick={() => openProject(visibleProjects[0])}><Play size={14} aria-hidden="true" />View as reels</button>}
                    </div>
                  </div>
                  {technology && <div className="technology-filter"><span>Using {technology}</span><button type="button" className="icon-button" aria-label="Clear technology filter" onClick={() => router.replace(buildUrl({ technology: "" }), { scroll: false })}><X size={16} /></button></div>}
                  {categories.length > 0 && <div className="filters" aria-label="Filter projects by category"><button type="button" className={!category ? "selected" : ""} aria-pressed={!category} onClick={() => selectCategory("")}>All <span>{projects.filter((project) => project.status === "published" && matchesTechnology(project, technology)).length}</span></button>{categoryCounts.map((item) => <button type="button" className={category === item.name ? "selected" : ""} aria-pressed={category === item.name} key={item.name} onClick={() => selectCategory(item.name)}>{item.name} <span>{item.count}</span></button>)}</div>}
                  {visibleProjects.length ? <div className="project-grid">{visibleProjects.map((project, index) => <ProjectCard key={project.id} index={index} project={project} interaction={reactions.interactions.find((item) => item.projectId === project.id)} href={buildUrl({ project: project.slug, category, tab: "Projects", q: search })} />)}</div> : <EmptyState title={search || category || technology ? "No matching projects" : "No projects published yet"} text={technology ? `No published projects use ${technology} with these filters yet.` : search || category ? "Try another search or category." : "Published projects will appear here."} actionLabel={search || category || technology ? "Clear all filters" : undefined} onAction={search || category || technology ? clearFilters : undefined} />}
                </>}
                {tab === "Tech Stack" && <TechStack groups={technologyGroups} onSelect={selectTechnology} />}
                {tab === "Experience" && <ExperienceSection />}
                {tab === "About" && <AboutSection onContact={() => setContactOpen(true)} />}
                {tab === "GitHub" && <GithubSection initialStats={githubStats} />}
              </motion.section>
            </motion.div>
          </div>
        </div>
        {reactions.error && <div className="notice" role="alert">{reactions.error} <button type="button" className="text-link" onClick={() => void reactions.refresh()}>Retry</button></div>}
        <AnimatePresence>{contactOpen && <ContactPanel onClose={() => setContactOpen(false)} />}</AnimatePresence>
      </main>
    </MotionConfig>
  );
}

export default function Portfolio({ githubStats = null }: { githubStats?: GithubStats | null }) {
  const searchParams = useSearchParams();
  return <PortfolioView searchQuery={searchParams.toString()} githubStats={githubStats} />;
}

export function PortfolioFallback({ githubStats = null }: { githubStats?: GithubStats | null }) {
  return <PortfolioView searchQuery="" githubStats={githubStats} />;
}


