import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { ImageResponse } from "next/og.js";
import ts from "typescript";
import { readAdminConfig } from "../lib/server/admin-auth.ts";
import { openDatabase } from "../lib/server/database.ts";
import { createInteractionApi } from "../lib/server/interaction-api.ts";
import { getDefaultWrappedYear } from "../lib/wrapped-data.ts";
import { WRAPPED_THEMES } from "../lib/wrapped-themes.ts";
import { WRAPPED_CARD_IDS, type WrappedSummary, type WrappedThemeId } from "../lib/wrapped-types.ts";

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

const testAdminEnv = {
  ADMIN_PATH: "x9k2m7p4q8w1z6v3b5n0",
  ADMIN_PASSWORD: "correct-horse-battery-staple",
};

function setup() {
  const db = openDatabase(":memory:", [{ id: "tiny-farm", slug: "tiny-farm", title: "Tiny Farm", status: "published" }]);
  const adminConfig = readAdminConfig(testAdminEnv);
  const api = createInteractionApi(() => db, "test", () => adminConfig, async () => null);
  return { db, api };
}

function req(path: string, method = "GET", body?: object, cookie = "", extraHeaders: Record<string, string> = {}) {
  return new Request(`http://127.0.0.1:3000/api/${path}`, {
    method,
    headers: { origin: "http://127.0.0.1:3000", cookie, "content-type": "application/json", ...extraHeaders },
    body: body ? JSON.stringify(body) : undefined,
  });
}

async function loginAdmin(api: ReturnType<typeof createInteractionApi>) {
  const res = await api.loginAdmin(
    req("moderation/session", "POST", { path: testAdminEnv.ADMIN_PATH, password: testAdminEnv.ADMIN_PASSWORD }),
  );
  assert.equal(res.status, 200);
  return res.headers.get("set-cookie")!.split(";")[0];
}

test("wrapped API enforces admin auth, validates year, and handles null github / empty db", async () => {
  const { db, api } = setup();
  try {
    // Unauthenticated
    assert.equal((await api.getWrapped(req("moderation/wrapped?year=2026"))).status, 401);
    assert.throws(() => api.requireAdminRequest(req("moderation/wrapped/card")), /Sign in/);

    const adminCookie = await loginAdmin(api);

    // Cross-site blocked
    assert.equal(
      (await api.getWrapped(req("moderation/wrapped?year=2026", "GET", undefined, adminCookie, { "sec-fetch-site": "cross-site" }))).status,
      403,
    );

    // Invalid years rejected
    assert.equal((await api.getWrapped(req("moderation/wrapped?year=1999", "GET", undefined, adminCookie))).status, 400);
    assert.equal((await api.getWrapped(req("moderation/wrapped?year=abc", "GET", undefined, adminCookie))).status, 400);

    // Default year and opt-in includeUndated when omitted
    const defaultsRes = await api.getWrapped(req("moderation/wrapped", "GET", undefined, adminCookie));
    assert.equal(defaultsRes.status, 200);
    const defaultsPayload = await defaultsRes.json();
    assert.equal(defaultsPayload.year, getDefaultWrappedYear());
    assert.equal(defaultsPayload.includeUndated, false);

    // Valid authenticated request with null github & empty DB
    const ok = await api.getWrapped(req("moderation/wrapped?year=2026&includeUndated=false&includeDrafts=false", "GET", undefined, adminCookie));
    assert.equal(ok.status, 200);
    assert.equal(ok.headers.get("cache-control"), "no-store");
    const payload = await ok.json();
    assert.equal(payload.year, 2026);
    assert.equal(payload.github, null);
    assert.equal(payload.db.totalVisits, 0);
    assert.ok(Array.isArray(payload.projects));
    assert.equal(payload.persona.evidence.length, 3);

    // Exercise server card template across all 9 cards and all 5 themes
    for (const themeId of Object.keys(WRAPPED_THEMES) as WrappedThemeId[]) {
      for (const cardId of WRAPPED_CARD_IDS) {
        const element = renderWrappedCardElement(payload, cardId, themeId, {
          avatarDataUri: null,
          projectImages: {},
        });
        assert.ok(element);
      }
    }

    // Exercise actual Satori ImageResponse PNG rendering for all 9 cards (rich + empty states)
    const fonts = [
      { name: "Bodoni Moda", data: readFileSync("public/fonts/wrapped/bodoni-moda-400.ttf"), style: "normal" as const, weight: 400 as const },
      { name: "Jost", data: readFileSync("public/fonts/wrapped/jost-400.ttf"), style: "normal" as const, weight: 400 as const },
      { name: "Jost", data: readFileSync("public/fonts/wrapped/jost-500.ttf"), style: "normal" as const, weight: 500 as const },
      { name: "JetBrains Mono", data: readFileSync("public/fonts/wrapped/jetbrains-mono-400.ttf"), style: "normal" as const, weight: 400 as const },
    ];
    const richSummary: WrappedSummary = {
      ...payload,
      projects: [
        {
          id: "tiny-farm",
          title: "Tiny Farm",
          category: "Web",
          status: "published",
          featured: true,
          publishedAt: "2026-12",
          thumbnailUrl: "/media/projects/tiny-farm/tiny-farm-hero.png",
          tags: ["3D"],
          techStack: ["Three.js", "TypeScript"],
          likes: 12,
        },
      ],
      topBuild: {
        id: "tiny-farm",
        title: "Tiny Farm",
        category: "Web",
        status: "published",
        featured: true,
        publishedAt: "2026-12",
        thumbnailUrl: "/media/projects/tiny-farm/tiny-farm-hero.png",
        tags: ["3D"],
        techStack: ["Three.js", "TypeScript"],
        likes: 12,
      },
      topStack: ["Three.js", "TypeScript"],
      leadLanguage: "TypeScript",
      stackBreakdown: [
        { name: "Three.js", count: 1, percent: 50 },
        { name: "TypeScript", count: 1, percent: 50 },
      ],
      categoryCounts: [{ category: "Web", count: 1 }],
      github: {
        username: "loterrr",
        year: 2026,
        contributions: {
          total: 420,
          commits: 380,
          pullRequests: 24,
          issues: 8,
          newRepositories: 6,
          privateContributions: 40,
          activeDays: 180,
          longestStreak: 25,
          peakMonth: "December",
        },
        publicRepositories: 18,
        topRepositories: [{ name: "tab-wheel", language: "C++", color: "#f34b7d", commits: 60 }],
        languages: [{ name: "TypeScript", color: "#3178c6", percent: 100 }],
        heatmap: Array.from({ length: 112 }, (_, i) => (i % 5) as 0 | 1 | 2 | 3 | 4),
      },
      db: {
        year: 2026,
        totalVisits: 1200,
        uniqueVisitors: 450,
        topLocations: [{ city: "Manila", province: "Metro Manila", country: "PH", visits: 300, uniqueVisitors: 120 }],
        totalLikes: 12,
        approvedComments: 3,
        topProjects: [{ projectId: "tiny-farm", likes: 12 }],
        featuredQuote: {
          projectId: "tiny-farm",
          name: "Ana",
          body: "Really clean offline voxel game!",
          projectTitle: "Tiny Farm",
          createdAt: "2026-12-15T00:00:00.000Z",
        },
      },
    };
    const noGithubRichSummary: WrappedSummary = {
      ...richSummary,
      github: null,
      db: {
        ...richSummary.db,
        totalLikes: 0,
        featuredQuote: null,
        topLocations: [{ city: "Local", province: "", country: "Local", visits: 10, uniqueVisitors: 5 }],
      },
    };
    const emptySummary: WrappedSummary = {
      ...payload,
      projects: [],
      topBuild: null,
      topStack: [],
      leadLanguage: "TypeScript",
      stackBreakdown: [],
      categoryCounts: [],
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
    };

    for (const summaryVariant of [richSummary, noGithubRichSummary, emptySummary]) {
      for (const cardId of WRAPPED_CARD_IDS) {
        const element = renderWrappedCardElement(summaryVariant, cardId, "paper", {
          avatarDataUri: null,
          projectImages: {},
        });
        const png = new ImageResponse(element, { width: 1080, height: 1920, fonts });
        const bytes = Buffer.from(await png.arrayBuffer());
        assert.equal(bytes.subarray(0, 4).toString("hex"), "89504e47");
      }
    }
  } finally {
    db.close();
  }
});
