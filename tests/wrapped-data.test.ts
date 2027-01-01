import assert from "node:assert/strict";
import test from "node:test";
import type { Project } from "../lib/portfolio.ts";
import {
  buildWrappedSummary,
  buildYoyRows,
  filterWrappedProjects,
  formatWatermarkLabel,
} from "../lib/wrapped-data.ts";
import { computeBuilderPersona } from "../lib/wrapped-persona.ts";
import {
  DEFAULT_WRAPPED_THEME,
  WRAPPED_THEMES,
  isWrappedCardId,
  isWrappedThemeId,
} from "../lib/wrapped-themes.ts";
import { WRAPPED_CARD_IDS, type WrappedGithubYearStats, type WrappedProjectItem } from "../lib/wrapped-types.ts";

function makeProject(overrides: Partial<Project>): Project {
  return {
    id: "p1",
    slug: "p1",
    title: "Project One",
    summary: "Summary",
    description: "Description",
    category: "Web",
    tags: [],
    tech_stack: ["Next.js", "TypeScript"],
    thumbnail_url: "/media/projects/tiny-farm/tiny-farm-hero.png",
    demo_video_url: null,
    live_url: null,
    repository_url: null,
    status: "published",
    featured: false,
    published_at: "2026-12",
    like_count: 0,
    comment_count: 0,
    details: { problem: "", features: [], challenges: "" },
    ...overrides,
  };
}

test("WRAPPED_THEMES exposes all 5 calibrated themes with paper as default", () => {
  assert.equal(DEFAULT_WRAPPED_THEME, "paper");
  assert.deepEqual(Object.keys(WRAPPED_THEMES), ["paper", "carbon", "botanical", "swiss", "cyanotype"]);
  assert.equal(WRAPPED_THEMES.paper.bg, "#f5f5f2");
  assert.equal(WRAPPED_THEMES.paper.accent, "#2f6f4e");
  assert.equal(WRAPPED_THEMES.carbon.bg, "#111110");
  assert.equal(WRAPPED_THEMES.botanical.bg, "#112117");
  assert.equal(WRAPPED_THEMES.swiss.bg, "#fafafa");
  assert.equal(WRAPPED_THEMES.cyanotype.bg, "#0b1628");
  assert.equal(isWrappedThemeId("paper"), true);
  assert.equal(isWrappedThemeId("terracotta"), false);
  assert.equal(WRAPPED_CARD_IDS.length, 12);
  assert.equal(isWrappedCardId("cover"), true);
  assert.equal(isWrappedCardId("cadence"), true);
  assert.equal(isWrappedCardId("spotlight"), true);
  assert.equal(isWrappedCardId("yoy"), true);
  assert.equal(isWrappedCardId("unknown"), false);
});

test("filterWrappedProjects filters by published_at year, undated, and draft toggles", () => {
  const catalog = [
    makeProject({ id: "dated-2026", published_at: "2026-12", status: "published" }),
    makeProject({ id: "dated-2025", published_at: "2025-05", status: "published" }),
    makeProject({ id: "undated", published_at: null, status: "published" }),
    makeProject({ id: "draft-2026", published_at: "2026-10-17", status: "draft" }),
  ];

  assert.deepEqual(
    filterWrappedProjects(catalog, 2026, { includeUndated: false, includeDrafts: false }).map((p) => p.id),
    ["dated-2026"],
  );
  assert.deepEqual(
    filterWrappedProjects(catalog, 2026, { includeUndated: true, includeDrafts: false }).map((p) => p.id),
    ["dated-2026", "undated"],
  );
  assert.deepEqual(
    filterWrappedProjects(catalog, 2026, { includeUndated: false, includeDrafts: true }).map((p) => p.id),
    ["dated-2026", "draft-2026"],
  );
  assert.deepEqual(filterWrappedProjects([], 2026, { includeUndated: true, includeDrafts: true }), []);
});

test("computeBuilderPersona follows deterministic priority rules and handles empty input", () => {
  const offlineProjects: WrappedProjectItem[] = [
    { id: "a", title: "A", category: "Web", status: "published", featured: true, publishedAt: "2026-12", thumbnailUrl: null, tags: ["Offline-first"], techStack: ["PWA"], likes: 1 },
    { id: "b", title: "B", category: "Web", status: "published", featured: false, publishedAt: null, thumbnailUrl: null, tags: ["PWA"], techStack: [], likes: 0 },
    { id: "c", title: "C", category: "Mobile", status: "published", featured: false, publishedAt: null, thumbnailUrl: null, tags: ["Offline-first"], techStack: [], likes: 0 },
  ];
  assert.equal(computeBuilderPersona(offlineProjects, null).title, "Offline-first craftsperson");

  const crossPlatform: WrappedProjectItem[] = [
    { id: "a", title: "A", category: "Web", status: "published", featured: false, publishedAt: null, thumbnailUrl: null, tags: [], techStack: [], likes: 0 },
    { id: "b", title: "B", category: "Mobile", status: "published", featured: false, publishedAt: null, thumbnailUrl: null, tags: [], techStack: [], likes: 0 },
    { id: "c", title: "C", category: "Tools", status: "published", featured: false, publishedAt: null, thumbnailUrl: null, tags: [], techStack: [], likes: 0 },
  ];
  assert.equal(computeBuilderPersona(crossPlatform, null).title, "Cross-platform builder");

  const githubStreak: WrappedGithubYearStats = {
    username: "loterrr",
    year: 2026,
    contributions: { total: 400, commits: 350, pullRequests: 20, issues: 5, newRepositories: 3, privateContributions: 12, activeDays: 100, longestStreak: 21, peakMonth: "December" },
    publicRepositories: 10,
    topRepositories: [],
    languages: [],
    heatmap: [],
    monthly: [],
    busiestDay: null,
    weekdaySplit: { weekdayPct: 80, weekendPct: 20, peakDayName: "Wednesday" },
  };
  assert.equal(computeBuilderPersona([], githubStreak).title, "Steady daily shipper");

  const emptyPersona = computeBuilderPersona([], null);
  assert.equal(emptyPersona.title, "Full-stack systems builder");
  assert.equal(emptyPersona.evidence.length, 3);
});

test("formatWatermarkLabel omits localhost and loopback hosts", () => {
  assert.equal(formatWatermarkLabel(new URL("https://loter.dev")), "@loter · loter.dev");
  assert.equal(formatWatermarkLabel(new URL("http://127.0.0.1:3000")), "@loter");
  assert.equal(formatWatermarkLabel(new URL("http://localhost:3000")), "@loter");
});

test("buildWrappedSummary handles null github, spotlight override, and YoY deltas cleanly", () => {
  const summary = buildWrappedSummary({
    year: 2026,
    includeUndated: false,
    includeDrafts: false,
    catalog: [
      makeProject({ id: "tiny-farm", title: "Tiny Farm", published_at: "2026-12" }),
      makeProject({ id: "isked", title: "iSked", published_at: "2026-08" }),
      makeProject({ id: "old-proj", title: "Old", published_at: "2025-05" }),
    ],
    github: null,
    db: {
      year: 2026,
      totalVisits: 150,
      uniqueVisitors: 80,
      topLocations: [],
      totalLikes: 30,
      approvedComments: 4,
      topProjects: [{ projectId: "tiny-farm", likes: 20 }],
      featuredQuote: null,
    },
    previousDb: {
      year: 2025,
      totalVisits: 100,
      uniqueVisitors: 50,
      topLocations: [],
      totalLikes: 20,
      approvedComments: 2,
      topProjects: [],
      featuredQuote: null,
    },
    spotlightProjectId: "isked",
    siteUrl: new URL("https://loter.dev"),
  });

  assert.equal(summary.year, 2026);
  assert.equal(summary.projects.length, 2);
  assert.equal(summary.topBuild?.id, "tiny-farm");
  assert.equal(summary.spotlightBuild?.id, "isked");
  assert.equal(summary.previousYear?.totalVisits, 100);
  assert.equal(summary.previousYear?.projectCount, 1);
  assert.equal(summary.watermark, "@loter · loter.dev");
  assert.equal(summary.github, null);

  const yoy = buildYoyRows(summary);
  assert.equal(yoy[0].deltaLabel, "+50%");
  assert.equal(yoy[0].positive, true);
  assert.equal(yoy[3].deltaLabel, "+100%");
});
