"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, MotionConfig } from "motion/react";
import { profile, projects, type Project } from "@/lib/portfolio";
import { collectGalleryMediaUrls, projectReelUrl, profileProjectsUrl, reconcileCategory } from "@/lib/project-navigation";
import { reconcileTechnology } from "@/lib/technologies";
import { useInteractions } from "@/lib/interactions";
import { Reels } from "../portfolio";
import ProfilePanel from "../profile-panel";
import ContactPanel from "../contact-panel";
import { preloadProjectMedia } from "../project-media";

function ProjectReelView({ selected, searchQuery }: { selected: Project; searchQuery: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const activeProject = projects.find((project) => project.status === "published" && pathname === `/projects/${project.slug}`) ?? selected;
  const searchParams = useMemo(() => new URLSearchParams(searchQuery), [searchQuery]);
  const reactions = useInteractions();
  const [contactOpen, setContactOpen] = useState(false);
  const category = reconcileCategory(projects, activeProject.slug, searchParams.get("category") ?? "");
  const technology = reconcileTechnology(projects, activeProject.slug, searchParams.get("technology") ?? "");
  const q = searchParams.get("q") ?? "";
  const params = new URLSearchParams(searchQuery);
  if (category) params.set("category", category);
  else params.delete("category");
  if (technology) params.set("technology", technology);
  else params.delete("technology");
  const canonicalUrl = projectReelUrl(activeProject.slug, params);

  useEffect(() => {
    document.title = `${activeProject.title} | ${profile.name}`;
  }, [activeProject.title]);

  useEffect(() => {
    preloadProjectMedia(collectGalleryMediaUrls(projects));
  }, []);

  useEffect(() => {
    const current = searchQuery ? `${pathname}?${searchQuery}` : pathname;
    if (current !== canonicalUrl) router.replace(canonicalUrl, { scroll: false });
  }, [canonicalUrl, pathname, router, searchQuery]);

  const select = useCallback((project: Project) => {
    const filters = new URLSearchParams();
    if (category) filters.set("category", category);
    if (technology) filters.set("technology", technology);
    if (q) filters.set("q", q);
    window.history.replaceState(null, "", projectReelUrl(project.slug, filters));
  }, [category, q, technology]);

  const totalLikes = reactions.ready ? reactions.interactions.reduce((sum, item) => sum + item.like_count, 0) : 0;
  const exitHref = profileProjectsUrl(params);
  return <MotionConfig reducedMotion="user">
    <main className="app-frame reel-layout">
      <a className="skip-link" href="#reel-content">Skip to project reel</a>
      <ProfilePanel totalLikes={totalLikes} headingLevel="p" onContact={() => setContactOpen(true)} />
      <div className="content-panel"><Reels selected={activeProject} category={category} technology={technology} reactions={reactions} exitHref={exitHref} onSelect={select} onExit={() => router.replace(exitHref, { scroll: false })} /></div>
      <AnimatePresence>{contactOpen && <ContactPanel onClose={() => setContactOpen(false)} />}</AnimatePresence>
    </main>
  </MotionConfig>;
}

export default function ProjectReelPage({ selected }: { selected: Project }) {
  const searchParams = useSearchParams();
  return <ProjectReelView selected={selected} searchQuery={searchParams.toString()} />;
}

export function ProjectReelFallback({ selected }: { selected: Project }) {
  return <ProjectReelView selected={selected} searchQuery="" />;
}
