import assert from "node:assert/strict";
import test from "node:test";
import type { Project } from "../lib/portfolio.ts";
import {
  buildWrappedSummary,
  deriveLeadLanguage,
  filterWrappedProjects,
  formatCoverThesis,
  formatWatermarkLabel,
  getDefaultWrappedYear,
  isDisplayableLocation,
  pluralize,
  WRAPPED_EXCLUDED_TOOLS,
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
  assert.equal(WRAPPED_CARD_IDS.length, 9);
  assert.equal(isWrappedCardId("cover"), true);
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

test("buildWrappedSummary handles null github and zero db activity cleanly", () => {
  const summary = buildWrappedSummary({
    year: 2026,
    includeUndated: false,
    includeDrafts: false,
    catalog: [makeProject({ id: "tiny-farm", title: "Tiny Farm" })],
    github: null,
    db: {
      year: 2026,
      totalVisits: 0,
      uniqueVisitors: 0,
      topLocations: [],
      totalLikes: 0,
      approvedComments: 0,
      topProjects: [],
      featuredQuote: null,
    },
    siteUrl: new URL("https://loter.dev"),
  });

  assert.equal(summary.year, 2026);
  assert.equal(summary.projects.length, 1);
  assert.equal(summary.topBuild?.id, "tiny-farm");
  assert.equal(summary.watermark, "@loter · loter.dev");
  assert.equal(summary.github, null);
});

test("buildWrappedSummary scopes totalLikes and featuredQuote to active edition projects", () => {
  const summary = buildWrappedSummary({
    year: 2026,
    includeUndated: false,
    includeDrafts: false,
    catalog: [
      makeProject({ id: "tiny-farm", title: "Tiny Farm", published_at: "2026-12" }),
      makeProject({ id: "undated-app", title: "Undated App", published_at: null }),
    ],
    github: null,
    db: {
      year: 2026,
      totalVisits: 10,
      uniqueVisitors: 5,
      topLocations: [],
      totalLikes: 25,
      approvedComments: 2,
      topProjects: [
        { projectId: "tiny-farm", likes: 4 },
        { projectId: "undated-app", likes: 21 },
      ],
      featuredQuote: {
        projectId: "undated-app",
        name: "Visitor",
        body: "Nice undated project.",
        projectTitle: "Undated App",
        createdAt: "2026-06-01T00:00:00.000Z",
      },
    },
    siteUrl: new URL("https://loter.dev"),
  });

  assert.equal(summary.db.totalLikes, 4);
  assert.equal(summary.db.featuredQuote, null);
});

test("getDefaultWrappedYear returns previous year in January UTC and current year otherwise", () => {
  assert.equal(getDefaultWrappedYear(new Date("2026-01-15T12:00:00Z")), 2025);
  assert.equal(getDefaultWrappedYear(new Date("2026-02-01T00:00:00Z")), 2026);
  assert.equal(getDefaultWrappedYear(new Date("2026-12-31T23:59:59Z")), 2026);
});

test("pluralize formats counts with en-US grouping and irregular repository plural", () => {
  assert.equal(pluralize(1, "build"), "1 build");
  assert.equal(pluralize(3, "build"), "3 builds");
  assert.equal(pluralize(1, "repository"), "1 repository");
  assert.equal(pluralize(2, "repository"), "2 repositories");
  assert.equal(pluralize(1200, "visit"), "1,200 visits");
});

test("isDisplayableLocation filters local and unknown locations", () => {
  assert.equal(isDisplayableLocation({ city: "Manila", country: "PH" }), true);
  assert.equal(isDisplayableLocation({ city: "Local", country: "PH" }), false);
  assert.equal(isDisplayableLocation({ city: "Manila", country: " unknown " }), false);
  assert.equal(isDisplayableLocation({ city: "", country: "PH" }), false);
});

test("formatCoverThesis omits zero clauses and applies Oxford comma for three clauses", () => {
  assert.equal(
    formatCoverThesis({
      projects: [],
      github: null,
      db: {
        year: 2026,
        totalVisits: 0,
        uniqueVisitors: 0,
        topLocations: [],
        totalLikes: 0,
        approvedComments: 0,
        topProjects: [],
        featuredQuote: null,
      },
    }),
    "Annual portfolio edition",
  );
  assert.equal(
    formatCoverThesis({
      projects: [{ id: "a", title: "A", category: "Web", status: "published", featured: false, publishedAt: "2026-01", thumbnailUrl: null, tags: [], techStack: [], likes: 0 }],
      github: null,
      db: {
        year: 2026,
        totalVisits: 0,
        uniqueVisitors: 0,
        topLocations: [],
        totalLikes: 0,
        approvedComments: 0,
        topProjects: [],
        featuredQuote: null,
      },
    }),
    "1 build shipped",
  );
  assert.equal(
    formatCoverThesis({
      projects: [{ id: "a", title: "A", category: "Web", status: "published", featured: false, publishedAt: "2026-01", thumbnailUrl: null, tags: [], techStack: [], likes: 0 }],
      github: null,
      db: {
        year: 2026,
        totalVisits: 1200,
        uniqueVisitors: 400,
        topLocations: [],
        totalLikes: 0,
        approvedComments: 0,
        topProjects: [],
        featuredQuote: null,
      },
    }),
    "1 build shipped and 1,200 portfolio visits",
  );
  assert.equal(
    formatCoverThesis({
      projects: [{ id: "a", title: "A", category: "Web", status: "published", featured: false, publishedAt: "2026-01", thumbnailUrl: null, tags: [], techStack: [], likes: 0 }],
      github: {
        username: "loterrr",
        year: 2026,
        contributions: { total: 420, commits: 380, pullRequests: 24, issues: 8, newRepositories: 6, privateContributions: 40, activeDays: 180, longestStreak: 25, peakMonth: "December" },
        publicRepositories: 18,
        topRepositories: [],
        languages: [],
        heatmap: [],
      },
      db: {
        year: 2026,
        totalVisits: 1200,
        uniqueVisitors: 400,
        topLocations: [],
        totalLikes: 0,
        approvedComments: 0,
        topProjects: [],
        featuredQuote: null,
      },
    }),
    "1 build shipped, 420 contributions, and 1,200 portfolio visits",
  );
});

test("buildWrappedSummary excludes infra tools, computes stackBreakdown, leadLanguage, categoryCounts, and topBuild tie-breaker", () => {
  for (const tool of ["Git", "GitHub", "GitHub Actions", "Vercel", "Render", "Docker"]) {
    assert.equal(WRAPPED_EXCLUDED_TOOLS.has(tool), true);
  }

  const summary = buildWrappedSummary({
    year: 2026,
    includeUndated: false,
    includeDrafts: false,
    catalog: [
      makeProject({
        id: "alpha",
        title: "Alpha",
        category: "Web",
        featured: true,
        thumbnail_url: null,
        tech_stack: ["Next.js", "Python", "Git", "Docker", "Vercel"],
      }),
      makeProject({
        id: "beta",
        title: "Beta",
        category: "Web",
        featured: true,
        thumbnail_url: "/media/beta.png",
        tech_stack: ["Next.js", "Python", "GitHub Actions"],
      }),
      makeProject({
        id: "gamma",
        title: "Gamma",
        category: "Tools",
        featured: false,
        thumbnail_url: null,
        tech_stack: ["Rust", "GitHub", "Render"],
      }),
    ],
    github: null,
    db: {
      year: 2026,
      totalVisits: 0,
      uniqueVisitors: 0,
      topLocations: [],
      totalLikes: 0,
      approvedComments: 0,
      topProjects: [],
      featuredQuote: null,
    },
    siteUrl: new URL("https://loter.dev"),
  });

  // Zero likes: featured=true beats false, thumbnailUrl present beats null -> Beta wins over Alpha
  assert.equal(summary.topBuild?.id, "beta");
  assert.equal(summary.leadLanguage, "Python");
  assert.deepEqual(summary.topStack, ["Next.js", "Python", "Rust"]);
  assert.deepEqual(summary.stackBreakdown, [
    { name: "Next.js", count: 2, percent: 40 },
    { name: "Python", count: 2, percent: 40 },
    { name: "Rust", count: 1, percent: 20 },
  ]);
  assert.deepEqual(summary.categoryCounts, [
    { category: "Web", count: 2 },
    { category: "Tools", count: 1 },
  ]);
});

test("deriveLeadLanguage prefers github language, then known project languages, else TypeScript", () => {
  const projects: WrappedProjectItem[] = [
    { id: "a", title: "A", category: "Web", status: "published", featured: false, publishedAt: "2026-01", thumbnailUrl: null, tags: [], techStack: ["Next.js", "Dart"], likes: 0 },
  ];
  assert.equal(deriveLeadLanguage(projects, null), "Dart");
  assert.equal(
    deriveLeadLanguage(
      [{ ...projects[0], techStack: ["Next.js", "Tailwind CSS"] }],
      null,
    ),
    "TypeScript",
  );
});

test("Offline-first craftsperson uses Builds in edition when streak is 0", () => {
  const offlineProjects: WrappedProjectItem[] = [
    { id: "a", title: "A", category: "Web", status: "published", featured: true, publishedAt: "2026-12", thumbnailUrl: null, tags: ["Offline-first"], techStack: ["PWA"], likes: 1 },
    { id: "b", title: "B", category: "Web", status: "published", featured: false, publishedAt: null, thumbnailUrl: null, tags: ["PWA"], techStack: [], likes: 0 },
    { id: "c", title: "C", category: "Mobile", status: "published", featured: false, publishedAt: null, thumbnailUrl: null, tags: ["Offline-first"], techStack: [], likes: 0 },
  ];
  const persona = computeBuilderPersona(offlineProjects, null);
  assert.equal(persona.title, "Offline-first craftsperson");
  assert.deepEqual(persona.evidence[2], ["Builds in edition", "3 builds"]);
});
