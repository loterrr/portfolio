import { profile, type Project } from "./portfolio.ts";
import { computeBuilderPersona } from "./wrapped-persona.ts";
import type {
  WrappedDbYearStats,
  WrappedGithubYearStats,
  WrappedProjectItem,
  WrappedSummary,
} from "./wrapped-types.ts";

export function filterWrappedProjects(
  catalog: ReadonlyArray<Project>,
  year: number,
  options: { includeUndated: boolean; includeDrafts: boolean },
): WrappedProjectItem[] {
  const yearPrefix = String(year);
  return catalog
    .filter((project) => {
      if (project.status === "draft" && !options.includeDrafts) return false;
      if (project.published_at && project.published_at.startsWith(yearPrefix)) return true;
      if (!project.published_at && options.includeUndated) return true;
      return false;
    })
    .map((project) => ({
      id: project.id,
      title: project.title,
      category: project.category,
      status: project.status,
      featured: project.featured,
      publishedAt: project.published_at,
      thumbnailUrl: project.thumbnail_url,
      tags: project.tags,
      techStack: project.tech_stack,
      likes: project.like_count,
    }));
}

export function formatWatermarkLabel(siteUrl: URL): string {
  const hostname = siteUrl.hostname.toLowerCase();
  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1") {
    return profile.handle;
  }
  return `${profile.handle} · ${siteUrl.host}`;
}

export function buildWrappedSummary(input: {
  year: number;
  includeUndated: boolean;
  includeDrafts: boolean;
  catalog: ReadonlyArray<Project>;
  github: WrappedGithubYearStats | null;
  db: WrappedDbYearStats;
  previousDb?: WrappedDbYearStats | null;
  spotlightProjectId?: string | null;
  siteUrl: URL;
}): WrappedSummary {
  const likesByProject = new Map(input.db.topProjects.map((item) => [item.projectId, item.likes]));
  const projects = filterWrappedProjects(input.catalog, input.year, {
    includeUndated: input.includeUndated,
    includeDrafts: input.includeDrafts,
  }).map((project) => ({
    ...project,
    likes: likesByProject.get(project.id) ?? 0,
  }));

  const topBuild =
    [...projects].sort(
      (a, b) => b.likes - a.likes || Number(b.featured) - Number(a.featured) || a.title.localeCompare(b.title),
    )[0] ?? null;

  const spotlightBuild =
    (input.spotlightProjectId ? projects.find((p) => p.id === input.spotlightProjectId) : undefined) ?? topBuild;

  const previousYearProjects = filterWrappedProjects(input.catalog, input.year - 1, {
    includeUndated: false,
    includeDrafts: input.includeDrafts,
  });

  const previousYear = input.previousDb
    ? {
        year: input.year - 1,
        totalVisits: input.previousDb.totalVisits,
        uniqueVisitors: input.previousDb.uniqueVisitors,
        totalLikes: input.previousDb.totalLikes,
        approvedComments: input.previousDb.approvedComments,
        projectCount: previousYearProjects.length,
      }
    : null;

  const stackCounts = new Map<string, number>();
  for (const project of projects) {
    for (const tech of project.techStack) {
      stackCounts.set(tech, (stackCounts.get(tech) ?? 0) + 1);
    }
  }
  const topStack = [...stackCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([name]) => name);

  return {
    year: input.year,
    includeUndated: input.includeUndated,
    includeDrafts: input.includeDrafts,
    profile: {
      name: profile.name,
      handle: profile.handle,
      role: profile.role,
      avatarUrl: profile.avatarUrl,
    },
    watermark: formatWatermarkLabel(input.siteUrl),
    projects,
    topBuild,
    spotlightBuild,
    topStack,
    github: input.github,
    db: input.db,
    previousYear,
    persona: computeBuilderPersona(projects, input.github),
  };
}

export type WrappedYoyRow = {
  label: string;
  current: number;
  previous: number;
  deltaLabel: string;
  positive: boolean | null;
};

function formatDeltaLabel(current: number, previous: number): { deltaLabel: string; positive: boolean | null } {
  if (previous <= 0 && current <= 0) return { deltaLabel: "0%", positive: null };
  if (previous <= 0) return { deltaLabel: `+${current}`, positive: true };
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct > 0) return { deltaLabel: `+${pct}%`, positive: true };
  if (pct < 0) return { deltaLabel: `${pct}%`, positive: false };
  return { deltaLabel: "0%", positive: null };
}

export function buildYoyRows(summary: WrappedSummary): WrappedYoyRow[] {
  const prev = summary.previousYear;
  const rows: Array<[string, number, number]> = [
    ["Portfolio visits", summary.db.totalVisits, prev?.totalVisits ?? 0],
    ["Unique visitors", summary.db.uniqueVisitors, prev?.uniqueVisitors ?? 0],
    ["Total likes", summary.db.totalLikes, prev?.totalLikes ?? 0],
    ["Shipped builds", summary.projects.length, prev?.projectCount ?? 0],
  ];
  return rows.map(([label, current, previous]) => {
    const { deltaLabel, positive } = formatDeltaLabel(current, previous);
    return { label, current, previous, deltaLabel, positive };
  });
}

export function formatBusiestDate(isoDate: string): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}
