import { profile, type Project } from "./portfolio.ts";
import { computeBuilderPersona } from "./wrapped-persona.ts";
import type {
  WrappedDbYearStats,
  WrappedGithubYearStats,
  WrappedProjectItem,
  WrappedSummary,
} from "./wrapped-types.ts";

const numberFormat = new Intl.NumberFormat("en-US");

export const WRAPPED_EXCLUDED_TOOLS = new Set([
  "Git",
  "GitHub",
  "GitHub Actions",
  "Vercel",
  "Render",
  "Docker",
]);

const KNOWN_PROGRAMMING_LANGUAGES = new Set([
  "TypeScript",
  "JavaScript",
  "C++",
  "Dart",
  "PHP",
  "Python",
  "Go",
  "Rust",
  "Java",
  "SQL",
  "HTML",
  "CSS",
]);

export function getDefaultWrappedYear(now = new Date()): number {
  return now.getUTCMonth() === 0 ? now.getUTCFullYear() - 1 : now.getUTCFullYear();
}

export function pluralize(count: number, singular: string, plural?: string): string {
  const resolvedPlural =
    plural ??
    (singular.endsWith("y") && !/[aeiou]y$/i.test(singular)
      ? `${singular.slice(0, -1)}ies`
      : `${singular}s`);
  return `${numberFormat.format(count)} ${count === 1 ? singular : resolvedPlural}`;
}

export function isDisplayableLocation(loc: { city: string; country: string }): boolean {
  const city = loc.city.trim().toLowerCase();
  const country = loc.country.trim().toLowerCase();
  if (!city || !country) return false;
  return city !== "local" && city !== "unknown" && country !== "local" && country !== "unknown";
}

export function formatCoverThesis(summary: Pick<WrappedSummary, "projects" | "github" | "db">): string {
  const clauses: string[] = [];
  if (summary.projects.length > 0) {
    clauses.push(`${pluralize(summary.projects.length, "build")} shipped`);
  }
  if (summary.github && summary.github.contributions.total > 0) {
    clauses.push(pluralize(summary.github.contributions.total, "contribution"));
  }
  if (summary.db.totalVisits > 0) {
    clauses.push(pluralize(summary.db.totalVisits, "portfolio visit"));
  }
  if (clauses.length === 0) return "Annual portfolio edition";
  if (clauses.length === 1) return clauses[0];
  if (clauses.length === 2) return `${clauses[0]} and ${clauses[1]}`;
  return `${clauses[0]}, ${clauses[1]}, and ${clauses[2]}`;
}

export function deriveLeadLanguage(
  projects: ReadonlyArray<WrappedProjectItem>,
  github: WrappedGithubYearStats | null,
): string {
  const githubLead = github?.languages[0]?.name;
  if (githubLead) return githubLead;

  const langCounts = new Map<string, number>();
  for (const project of projects) {
    for (const tech of project.techStack) {
      if (KNOWN_PROGRAMMING_LANGUAGES.has(tech)) {
        langCounts.set(tech, (langCounts.get(tech) ?? 0) + 1);
      }
    }
  }
  const topLang = [...langCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
  return topLang ?? "TypeScript";
}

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
      (a, b) =>
        b.likes - a.likes ||
        Number(b.featured) - Number(a.featured) ||
        Number(Boolean(b.thumbnailUrl)) - Number(Boolean(a.thumbnailUrl)) ||
        a.title.localeCompare(b.title),
    )[0] ?? null;

  const stackCounts = new Map<string, number>();
  let totalFilteredMentions = 0;
  for (const project of projects) {
    for (const tech of project.techStack) {
      if (WRAPPED_EXCLUDED_TOOLS.has(tech)) continue;
      stackCounts.set(tech, (stackCounts.get(tech) ?? 0) + 1);
      totalFilteredMentions += 1;
    }
  }
  const topStackEntries = [...stackCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5);
  const topStack = topStackEntries.map(([name]) => name);
  const stackBreakdown = topStackEntries.map(([name, count]) => ({
    name,
    count,
    percent: totalFilteredMentions > 0 ? Math.round((count / totalFilteredMentions) * 100) : 0,
  }));

  const categoryMap = new Map<string, number>();
  for (const project of projects) {
    categoryMap.set(project.category, (categoryMap.get(project.category) ?? 0) + 1);
  }
  const categoryCounts = [...categoryMap.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([category, count]) => ({ category, count }));

  const leadLanguage = deriveLeadLanguage(projects, input.github);

  const includedIds = new Set(projects.map((project) => project.id));
  const scopedTotalLikes = projects.reduce((sum, project) => sum + project.likes, 0);
  const scopedQuote =
    input.db.featuredQuote && (!input.db.featuredQuote.projectId || includedIds.has(input.db.featuredQuote.projectId))
      ? input.db.featuredQuote
      : null;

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
    topStack,
    leadLanguage,
    stackBreakdown,
    categoryCounts,
    github: input.github,
    db: {
      ...input.db,
      totalLikes: scopedTotalLikes,
      featuredQuote: scopedQuote,
    },
    persona: computeBuilderPersona(projects, input.github),
  };
}
