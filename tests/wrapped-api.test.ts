import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { readAdminConfig } from "../lib/server/admin-auth.ts";
import { openDatabase } from "../lib/server/database.ts";
import { createInteractionApi } from "../lib/server/interaction-api.ts";
import { WRAPPED_THEMES } from "../lib/wrapped-themes.ts";
import { WRAPPED_CARD_IDS, type WrappedThemeId } from "../lib/wrapped-types.ts";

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
  } finally {
    db.close();
  }
});
