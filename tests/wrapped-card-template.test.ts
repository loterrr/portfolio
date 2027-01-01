import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { detectImageMimeType } from "../lib/server/image-mime.ts";
import { WRAPPED_THEMES } from "../lib/wrapped-themes.ts";
import type { WrappedSummary, WrappedThemeId } from "../lib/wrapped-types.ts";

registerHooks({
  load(url, context, nextLoad) {
    if (!url.endsWith(".tsx")) return nextLoad(url, context);
    const source = readFileSync(fileURLToPath(url), "utf8");
    const transpiled = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.ESNext,
        target: ts.ScriptTarget.ES2022,
        jsx: ts.JsxEmit.ReactJSX,
      },
      fileName: fileURLToPath(url),
    });
    return { format: "module", source: transpiled.outputText, shortCircuit: true };
  },
});

const { renderWrappedCardElement } = await import("../lib/server/wrapped-card-template.tsx");

function collectText(node: unknown): string[] {
  if (node === null || node === undefined || typeof node === "boolean") return [];
  if (typeof node === "string" || typeof node === "number") return [String(node)];
  if (Array.isArray(node)) return node.flatMap(collectText);
  if (typeof node === "object" && "props" in node) {
    const props = (node as { props?: { children?: unknown } }).props;
    return props ? collectText(props.children) : [];
  }
  return [];
}

function makeSummary(withGithub: boolean): WrappedSummary {
  return {
    year: 2026,
    includeUndated: true,
    includeDrafts: false,
    profile: {
      name: "Luther John Allen Concepcion",
      handle: "@loter",
      role: "Full-Stack Web Developer",
      avatarUrl: "/media/luther-profile.png",
    },
    watermark: "@loter · loter.dev",
    projects: [
      {
        id: "p1",
        title: "Portfolio",
        category: "Web App",
        status: "published",
        featured: true,
        publishedAt: "2026-06-01",
        thumbnailUrl: null,
        tags: [],
        techStack: ["TypeScript"],
        likes: 12,
      },
      {
        id: "p2",
        title: "iSked",
        category: "Mobile",
        status: "published",
        featured: false,
        publishedAt: "2026-08-01",
        thumbnailUrl: null,
        tags: [],
        techStack: ["Flutter"],
        likes: 8,
      },
    ],
    topBuild: null,
    spotlightBuild: null,
    topStack: ["TypeScript"],
    github: withGithub
      ? {
          username: "loterrr",
          year: 2026,
          contributions: {
            total: 1234,
            commits: 980,
            pullRequests: 42,
            issues: 10,
            newRepositories: 5,
            privateContributions: 120,
            activeDays: 190,
            longestStreak: 28,
            peakMonth: "August",
          },
          publicRepositories: 19,
          topRepositories: [],
          languages: [],
          heatmap: Array.from({ length: 112 }, () => 1 as const),
          monthly: [
            { month: "Jan", commits: 40 },
            { month: "Feb", commits: 60 },
            { month: "Mar", commits: 80 },
            { month: "Apr", commits: 100 },
            { month: "May", commits: 90 },
            { month: "Jun", commits: 110 },
            { month: "Jul", commits: 120 },
            { month: "Aug", commits: 210 },
            { month: "Sep", commits: 130 },
            { month: "Oct", commits: 110 },
            { month: "Nov", commits: 94 },
            { month: "Dec", commits: 90 },
          ],
          busiestDay: { date: "2026-08-14", count: 24 },
          weekdaySplit: { weekdayPct: 78, weekendPct: 22, peakDayName: "Wednesday" },
        }
      : null,
    db: {
      year: 2026,
      totalVisits: 5678,
      uniqueVisitors: 432,
      topLocations: [],
      totalLikes: 20,
      approvedComments: 4,
      topProjects: [],
      featuredQuote: null,
    },
    previousYear: {
      year: 2025,
      totalVisits: 3200,
      uniqueVisitors: 250,
      totalLikes: 10,
      approvedComments: 2,
      projectCount: 1,
    },
    persona: {
      title: "Full-Stack Builder",
      evidence: [],
    },
  };
}

test("detectImageMimeType sniffs magic bytes for misnamed JPEGs and standard formats", () => {
  const realAvatar = readFileSync("public/media/luther-profile.png");
  const realTara = readFileSync("public/media/projects/tara-ba/tara-hero.png");
  assert.equal(detectImageMimeType(realAvatar, "public/media/luther-profile.png"), "image/jpeg");
  assert.equal(detectImageMimeType(realTara, "public/media/projects/tara-ba/tara-hero.png"), "image/jpeg");

  assert.equal(detectImageMimeType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), "fake.png"), "image/jpeg");
  assert.equal(
    detectImageMimeType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "fake.jpg"),
    "image/png",
  );
  assert.equal(
    detectImageMimeType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]), "img.bin"),
    "image/webp",
  );
  assert.equal(detectImageMimeType(new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]), "img.bin"), "image/gif");

  assert.equal(detectImageMimeType(new Uint8Array([0x01, 0x02]), "photo.jpeg"), "image/jpeg");
  assert.equal(detectImageMimeType(new Uint8Array([0x01, 0x02]), "anim.gif"), "image/gif");
  assert.equal(detectImageMimeType(new Uint8Array([0x01, 0x02]), "pic.webp"), "image/webp");
  assert.equal(detectImageMimeType(new Uint8Array([0x01, 0x02]), "unknown.bin"), "image/png");
});

function collectStyles(node: unknown): Array<Record<string, unknown>> {
  if (node === null || node === undefined || typeof node !== "object") return [];
  if (Array.isArray(node)) return node.flatMap(collectStyles);
  if ("props" in node) {
    const props = (node as { props?: { style?: Record<string, unknown>; children?: unknown } }).props;
    if (!props) return [];
    const own = props.style ? [props.style] : [];
    return [...own, ...collectStyles(props.children)];
  }
  return [];
}

test("renderWrappedCardElement renders redesigned cover across all 5 themes with GitHub data", () => {
  const summary = makeSummary(true);
  const themes = Object.keys(WRAPPED_THEMES) as WrappedThemeId[];
  for (const themeId of themes) {
    const theme = WRAPPED_THEMES[themeId];
    const tree = renderWrappedCardElement(summary, "cover", themeId, {
      avatarDataUri: "data:image/jpeg;base64,AAAA",
      projectImages: {},
    });
    const text = collectText(tree).join(" ");
    assert.doesNotMatch(text, /FULL RECAP · 09 CHAPTERS/);
    assert.doesNotMatch(text, /ANNUAL EDITION · 09 CHAPTERS/);
    assert.match(text, /YEAR IN REVIEW/);
    assert.match(text, /2026/);
    assert.match(text, /Portfolio Wrapped/);
    assert.match(text, /Luther John Allen Concepcion/);
    assert.match(text, /@loter/);
    assert.match(text, /Full-Stack Web Developer/);
    assert.match(text, /BUILDS/);
    assert.match(text, /CONTRIBUTIONS/);
    assert.match(text, /1,234/);
    assert.match(text, /VISITS/);
    assert.match(text, /5,678/);

    const styles = collectStyles(tree);
    assert.equal(
      styles.some((s) => s.backgroundColor === theme.accentSoft && s.borderRadius === "999px"),
      false,
      `unexpected accentSoft rounded pill in theme ${themeId}`,
    );
    assert.equal(
      styles.some((s) => s.height === 2 && s.backgroundColor === theme.accent),
      false,
      `unexpected accent divider line in theme ${themeId}`,
    );
  }
});

test("renderWrappedCardElement renders redesigned cover cleanly without GitHub data (Likes fallback)", () => {
  const summary = makeSummary(false);
  const tree = renderWrappedCardElement(summary, "cover", "paper", {
    avatarDataUri: null,
    projectImages: {},
  });
  const text = collectText(tree).join(" ");
  assert.match(text, /BUILDS/);
  assert.match(text, /VISITS/);
  assert.match(text, /LIKES/);
  assert.match(text, /20/);
  assert.doesNotMatch(text, /CONTRIBUTIONS/);
});

test("renderWrappedCardElement renders cadence, spotlight, and yoy cards", () => {
  const summary = makeSummary(true);
  summary.spotlightBuild = summary.projects[1];

  const cadenceText = collectText(
    renderWrappedCardElement(summary, "cadence", "paper", { avatarDataUri: null, projectImages: {} }),
  ).join(" ");
  assert.match(cadenceText, /PEAK SHIPPING MONTH/);
  assert.match(cadenceText, /August/);
  assert.match(cadenceText, /78\s*%\s*\/\s*22\s*%/);

  const spotlightText = collectText(
    renderWrappedCardElement(summary, "spotlight", "carbon", { avatarDataUri: null, projectImages: {} }),
  ).join(" ");
  assert.match(spotlightText, /MOBILE\s+·\s+SPOTLIGHT/);
  assert.match(spotlightText, /iSked/);
  assert.match(spotlightText, /PROJECT LIKES/);

  const yoyText = collectText(
    renderWrappedCardElement(summary, "yoy", "swiss", { avatarDataUri: null, projectImages: {} }),
  ).join(" ");
  assert.match(yoyText, /2025\s+→\s+2026/);
  assert.match(yoyText, /\+77%/);
  assert.match(yoyText, /Portfolio visits/);
});
