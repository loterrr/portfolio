import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";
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
            peakMonth: "Aug",
          },
          publicRepositories: 19,
          topRepositories: [],
          languages: [],
          heatmap: Array.from({ length: 112 }, () => 1 as const),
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
    persona: {
      title: "Full-Stack Builder",
      evidence: [],
    },
  };
}

test("renderWrappedCardElement renders redesigned cover across all 5 themes with GitHub data", () => {
  const summary = makeSummary(true);
  const themes = Object.keys(WRAPPED_THEMES) as WrappedThemeId[];
  for (const themeId of themes) {
    const tree = renderWrappedCardElement(summary, "cover", themeId, {
      avatarDataUri: "data:image/png;base64,AAAA",
      projectImages: {},
    });
    const text = collectText(tree).join(" ");
    assert.match(text, /ANNUAL EDITION · 09 CHAPTERS/);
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
