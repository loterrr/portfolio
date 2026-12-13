"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { ImageIcon, Maximize2, Pause, Play } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { Project } from "@/lib/portfolio";
import { validMediaUrl } from "@/lib/urls";
import ImagePreview from "./image-preview";
import LoadingFeedback from "./loading-feedback";
import { REEL_PREVIEW_SIZES, resolveLocalMedia } from "./project-media";

export default function ProjectPreview({ project, active }: { project: Project; active: boolean }) {
  const images = (project.details.gallery ?? []).filter((image) => validMediaUrl(image.url));
  if (validMediaUrl(project.thumbnail_url) && !images.some((image) => image.url === project.thumbnail_url)) {
    images.unshift({ url: project.thumbnail_url!, alt: `${project.title} project preview` });
  }
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const reduceMotion = useReducedMotion();
  const [paused, setPaused] = useState(() => Boolean(reduceMotion));
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [held, setHeld] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const pointerStart = useRef<{ x: number; y: number; time: number } | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [loadedUrls, setLoadedUrls] = useState<string[]>([]);
  const image = images[index];
  const localImage = image ? resolveLocalMedia(image.url) : null;
  const recordImage = useCallback((element: HTMLImageElement | null, url: string) => {
    if (!element?.complete) return;
    if (element.naturalWidth > 0) setLoadedUrls((current) => current.includes(url) ? current : [...current, url]);
    else setFailedUrl(url);
  }, []);

  useEffect(() => {
    if (reduceMotion) setPaused(true);
  }, [reduceMotion]);

  useEffect(() => {
    if (!active || paused || expanded || hovered || focused || held || images.length < 2 || (!loadedUrls.includes(image.url) && failedUrl !== image.url)) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        setDirection(1);
        setIndex((current) => (current + 1) % images.length);
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [active, paused, expanded, hovered, focused, held, images.length, index, image?.url, loadedUrls, failedUrl]);

  function move(direction: number) {
    setDirection(direction);
    setIndex((current) => (current + direction + images.length) % images.length);
  }

  return <>
    <div className="reel-preview" role="region" aria-roledescription="carousel" aria-label={`${project.title} previews`}
    tabIndex={image ? 0 : undefined}
    aria-description={image ? images.length > 1 ? "Tap the center or press Enter to open the full image. Tap the edges or swipe to change preview. Hold to pause. Use Left and Right arrow keys when focused." : "Tap or press Enter to open the full image." : undefined}
    onPointerDown={(event) => {
      if (!event.isPrimary || event.button !== 0 || !image || failedUrl === image.url || (event.target as Element).closest("button") || pointerStart.current) return;
      pointerStart.current = { x: event.clientX, y: event.clientY, time: event.timeStamp };
      setHeld(true);
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerUp={(event) => {
      const start = pointerStart.current;
      if (!event.isPrimary || !start) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (images.length > 1 && Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) move(dx < 0 ? 1 : -1);
      else if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && event.timeStamp - start.time < 500) {
        const box = event.currentTarget.getBoundingClientRect();
        const position = (event.clientX - box.left) / box.width;
        if (images.length < 2 || (position >= 0.25 && position <= 0.75)) setExpanded(true);
        else move(position < 0.25 ? -1 : 1);
      }
      pointerStart.current = null;
      setHeld(false);
    }}
    onPointerCancel={() => { pointerStart.current = null; setHeld(false); }}
    onLostPointerCapture={() => { pointerStart.current = null; setHeld(false); }}
    onKeyDown={(event) => {
      if (event.target === event.currentTarget && image && ["Enter", " "].includes(event.key)) {
        event.preventDefault();
        setExpanded(true);
        return;
      }
      if (images.length < 2 || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
    }}
    onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(true); }}
    onPointerLeave={(event) => { if (event.pointerType === "mouse") setHovered(false); }}
    onContextMenu={(event) => { if (held) event.preventDefault(); }}
    onFocusCapture={(event) => setFocused(event.target.matches(":focus-visible"))} onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    {image ? failedUrl === image.url
      ? <div className="reel-preview-empty"><ImageIcon size={34} /><span>Image unavailable</span></div>
      : <AnimatePresence initial={false} custom={direction}>
        <motion.div key={image.url} className="preview-slide"
          custom={direction}
          variants={{ enter: (step: number) => ({ x: step > 0 ? "100%" : "-100%" }), visible: { x: "0%" }, exit: (step: number) => ({ x: step > 0 ? "-100%" : "100%" }) }}
          initial={reduceMotion ? false : "enter"} animate="visible" exit={reduceMotion ? { x: "0%" } : "exit"}
          transition={{ duration: reduceMotion ? 0 : 0.3, ease: "easeOut" }}>
          {image.url.startsWith("/")
            ? <Image ref={(el) => recordImage(el, image.url)} src={localImage ?? image.url} alt={image.alt} fill sizes={REEL_PREVIEW_SIZES} style={{ objectFit: "contain" }} draggable={false} loading="eager" placeholder={localImage ? "blur" : "empty"} onLoad={(event) => recordImage(event.currentTarget, image.url)} onError={() => setFailedUrl(image.url)} />
            : <img ref={(el) => recordImage(el, image.url)} className="preview-image" src={image.url} alt={image.alt} draggable={false} loading="eager" decoding="async" onLoad={(event) => recordImage(event.currentTarget, image.url)} onError={() => setFailedUrl(image.url)} />}
        </motion.div>
      </AnimatePresence>
      : <div className="cover-placeholder">
          <span className="cover-placeholder-type">{project.project_type || project.category || "Project"}</span>
          <strong className="cover-placeholder-title">{project.title}</strong>
          <span className="cover-placeholder-stack">{project.tech_stack.slice(0, 3).join(" · ")}</span>
        </div>}
    {active && image && !localImage && failedUrl !== image.url && !loadedUrls.includes(image.url) && <LoadingFeedback key={image.url} label="Loading preview" className="preview-loading" />}
    {images.length > 1 && image && failedUrl !== image.url && <button type="button" className="icon-button preview-pause" aria-label={paused ? "Resume preview slideshow" : "Pause preview slideshow"} aria-pressed={paused} title={paused ? "Play slideshow" : "Pause slideshow"} onClick={() => setPaused((value) => !value)}>{paused ? <Play size={16} aria-hidden="true" /> : <Pause size={16} aria-hidden="true" />}</button>}
    {image && failedUrl !== image.url && <button type="button" className="icon-button preview-expand" aria-label="Expand image preview" title="View full image" onClick={() => setExpanded(true)}><Maximize2 size={18} /></button>}
    {images.length > 1 && <>
      <div className="preview-dots" role="group" aria-label="Choose preview">{images.map((item, position) => <button type="button" key={item.url} className="preview-dot" aria-label={`Show preview ${position + 1} of ${images.length}`} aria-current={index === position ? "true" : undefined} onClick={() => { setDirection(position > index ? 1 : -1); setIndex(position); }}><span /></button>)}</div>
    </>}
  </div>{expanded && image && <ImagePreview image={image} onClose={() => setExpanded(false)} />}</>;
}
