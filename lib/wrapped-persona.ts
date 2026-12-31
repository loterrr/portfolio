import type { WrappedGithubYearStats, WrappedPersona, WrappedProjectItem } from "./wrapped-types.ts";

const OFFLINE_RE = /\b(offline-first|offline|pwa|sqlite|indexeddb)\b/i;
const AI_RE = /\b(ai|ml|tensorflow|vision|ml kit|ocr)\b/i;

/** Derive a deterministic builder archetype and 3 evidence rows from real portfolio and GitHub stats. */
export function computeBuilderPersona(
  projects: ReadonlyArray<WrappedProjectItem>,
  github: WrappedGithubYearStats | null,
): WrappedPersona {
  const offlineCount = projects.filter(
    (p) => p.tags.some((t) => OFFLINE_RE.test(t)) || p.techStack.some((t) => OFFLINE_RE.test(t)),
  ).length;
  const categories = new Set(projects.map((p) => p.category));
  const aiCount = projects.filter(
    (p) => p.tags.some((t) => AI_RE.test(t)) || p.techStack.some((t) => AI_RE.test(t)),
  ).length;

  const streak = github?.contributions.longestStreak ?? 0;
  const activeDays = github?.contributions.activeDays ?? 0;
  const topLang = github?.languages[0]?.name ?? (projects[0]?.techStack[0] || "TypeScript");
  const categorySummary = [...categories].slice(0, 3).join(", ") || "Full-stack web";

  if (offlineCount >= 3) {
    return {
      title: "Offline-first craftsperson",
      evidence: [
        ["Offline-capable builds", `${offlineCount} shipped`],
        ["Primary mediums", categorySummary],
        ["Longest coding streak", streak > 0 ? `${streak} days` : `${projects.length} builds`],
      ],
    };
  }

  if (categories.size >= 3) {
    return {
      title: "Cross-platform builder",
      evidence: [
        ["Platforms shipped", categorySummary],
        ["Builds in edition", `${projects.length} projects`],
        ["Lead language", topLang],
      ],
    };
  }

  if (streak >= 21) {
    return {
      title: "Steady daily shipper",
      evidence: [
        ["Longest coding streak", `${streak} days`],
        ["Active coding days", `${activeDays} days`],
        ["Builds in edition", `${projects.length} projects`],
      ],
    };
  }

  if (aiCount >= 2) {
    return {
      title: "Applied AI builder",
      evidence: [
        ["AI-enabled builds", `${aiCount} projects`],
        ["Primary mediums", categorySummary],
        ["Lead language", topLang],
      ],
    };
  }

  return {
    title: "Full-stack systems builder",
    evidence: [
      ["Builds in edition", `${projects.length} projects`],
      ["Primary mediums", categorySummary],
      ["Lead language", topLang],
    ],
  };
}
