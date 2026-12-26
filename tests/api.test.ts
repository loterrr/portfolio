import assert from "node:assert/strict";
import test from "node:test";
import { readAdminConfig } from "../lib/server/admin-auth.ts";
import { createInteractionApi } from "../lib/server/interaction-api.ts";
import { openDatabase } from "../lib/server/database.ts";

const testAdminEnv = {
  ADMIN_PATH: "x9k2m7p4q8w1z6v3b5n0",
  ADMIN_PASSWORD: "correct-horse-battery-staple",
};

function setup(environment = "development", configured = true) {
  const db = openDatabase(":memory:", [{ id: "fixture", slug: "fixture", title: "Fixture", status: "published" }]);
  const adminConfig = configured ? readAdminConfig(testAdminEnv) : null;
  return { db, api: createInteractionApi(() => db, environment, () => adminConfig) };
}

function request(path: string, method = "GET", body?: object, cookie = "", origin = "http://127.0.0.1:3000") {
  return new Request(`http://127.0.0.1:3000/api/${path}`, {
    method,
    headers: { origin, cookie, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
}

async function loginAdmin(api: ReturnType<typeof createInteractionApi>) {
  const response = await api.loginAdmin(
    request("moderation/session", "POST", {
      path: testAdminEnv.ADMIN_PATH,
      password: testAdminEnv.ADMIN_PASSWORD,
    }),
  );
  assert.equal(response.status, 200);
  const setCookie = response.headers.get("set-cookie")!;
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Strict/);
  return setCookie.split(";")[0];
}

test("API uses issued cookies and idempotent likes with shared real counts", async () => {
  const { db, api } = setup();
  try {
    const initial = await api.getInteractions(request("interactions"));
    const cookie = initial.headers.get("set-cookie")!.split(";")[0];
    assert.match(initial.headers.get("set-cookie")!, /HttpOnly/);
    assert.match(initial.headers.get("set-cookie")!, /SameSite=Strict/);
    for (let index = 0; index < 2; index++) {
      const response = await api.like(request("interactions", "PUT", { projectId: "fixture", liked: true }, cookie));
      assert.equal(response.status, 200);
      assert.equal((await response.json()).interactions[0].like_count, 1);
    }
    const stranger = await api.getInteractions(request("interactions"));
    const other = (await stranger.json()).interactions[0];
    assert.equal(other.like_count, 1);
    assert.equal(other.liked, false);
  } finally { db.close(); }
});

test("cross-origin, unauthenticated, malformed, and oversized writes are rejected", async () => {
  const { db, api } = setup();
  try {
    assert.equal((await api.like(request("interactions", "PUT", { projectId: "fixture", liked: true }, "", "https://example.org"))).status, 403);
    assert.equal((await api.like(request("interactions", "PUT", { projectId: "fixture", liked: true }))).status, 401);
    assert.equal((await api.like(new Request("http://127.0.0.1:3000/api/interactions", { method: "PUT", headers: { origin: "http://127.0.0.1:3000", "content-type": "application/json" }, body: "{" }))).status, 400);
    assert.equal((await api.comment(request("comments", "POST", { body: "x".repeat(9000) }))).status, 413);
    assert.equal(db.listInteractions("")[0].like_count, 0);
  } finally { db.close(); }
});

test("API keeps pending comments private and rejects the honeypot", async () => {
  const { db, api } = setup();
  try {
    const initial = await api.getInteractions(request("interactions"));
    const cookie = initial.headers.get("set-cookie")!.split(";")[0];
    const comment = { projectId: "fixture", name: "Visitor", body: "Useful fixture project.", website: "" };
    assert.equal((await api.comment(request("comments", "POST", { ...comment, website: "spam" }, cookie))).status, 400);
    assert.equal((await api.comment(request("comments", "POST", comment, cookie))).status, 201);
    const publicResponse = await api.getComments(request("comments?projectId=fixture"));
    assert.deepEqual((await publicResponse.json()).comments, []);
    const adminCookie = await loginAdmin(api);
    const pending = await api.getModeration(request("moderation", "GET", undefined, adminCookie));
    const id = (await pending.json()).comments[0].id;
    assert.equal((await api.moderate(request("moderation", "PATCH", { id, status: "approved" }, adminCookie))).status, 200);
    const approved = await api.getComments(request("comments?projectId=fixture"));
    assert.equal((await approved.json()).comments.length, 1);
  } finally { db.close(); }
});

test("moderation requires auth, works in production, and rejects cross-site or unconfigured requests", async () => {
  for (const environment of ["production", "development"]) {
    const { db, api } = setup(environment);
    try {
      assert.equal((await api.getModeration(request("moderation"))).status, 401);
      assert.equal((await api.moderate(request("moderation", "PATCH", { id: "1", status: "approved" }))).status, 401);

      const adminCookie = await loginAdmin(api);
      assert.equal((await api.getModeration(request("moderation", "GET", undefined, adminCookie))).status, 200);

      assert.equal(
        (await api.getModeration(new Request("http://127.0.0.1:3000/api/moderation", {
          headers: { cookie: adminCookie, "sec-fetch-site": "cross-site" },
        }))).status,
        403,
      );
      assert.equal(
        (await api.logoutAdmin(new Request("http://127.0.0.1:3000/api/moderation/session", {
          method: "DELETE",
          headers: { origin: "https://example.org", cookie: adminCookie },
        }))).status,
        403,
      );

      const logout = await api.logoutAdmin(request("moderation/session", "DELETE", undefined, adminCookie));
      assert.equal(logout.status, 200);
      assert.match(logout.headers.get("set-cookie")!, /Max-Age=0/);
    } finally { db.close(); }
  }

  const { db, api } = setup("production", false);
  try {
    assert.equal((await api.getModeration(request("moderation"))).status, 403);
    assert.equal((await api.loginAdmin(request("moderation/session", "POST", { path: "x", password: "y" }))).status, 404);
  } finally { db.close(); }
});

test("admin login hides behind secret path, enforces password, and rate-limits failures", async () => {
  const { db, api } = setup("production");
  try {
    assert.equal(
      (await api.loginAdmin(request("moderation/session", "POST", { path: "wrong-path-12345678", password: testAdminEnv.ADMIN_PASSWORD }))).status,
      404,
    );
    for (let attempt = 0; attempt < 5; attempt++) {
      assert.equal(
        (await api.loginAdmin(request("moderation/session", "POST", { path: testAdminEnv.ADMIN_PATH, password: "wrong-password-123" }))).status,
        401,
      );
    }
    assert.equal(
      (await api.loginAdmin(request("moderation/session", "POST", { path: testAdminEnv.ADMIN_PATH, password: testAdminEnv.ADMIN_PASSWORD }))).status,
      429,
    );
  } finally { db.close(); }
});

test("database failures return a safe retry message without internal details", async () => {
  const api = createInteractionApi(() => { throw new Error("Internal database detail"); });
  const response = await api.getInteractions(request("interactions"));
  assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /Internal database detail/);
});

test("same-origin writes accept the public Host when Next uses an internal localhost URL", async () => {
  const { db, api } = setup();
  try {
    const initial = await api.getInteractions(request("interactions"));
    const cookie = initial.headers.get("set-cookie")!.split(";")[0];
    const response = await api.like(new Request("http://localhost:3000/api/interactions", {
      method: "PUT",
      headers: { host: "127.0.0.1:3000", origin: "http://127.0.0.1:3000", cookie, "content-type": "application/json" },
      body: JSON.stringify({ projectId: "fixture", liked: true }),
    }));
    assert.equal(response.status, 200);
    assert.equal((await response.json()).interactions[0].like_count, 1);
  } finally { db.close(); }
});

test("an internal localhost URL cannot disguise a remote moderation Host", async () => {
  const { db, api } = setup();
  try {
    const adminCookie = await loginAdmin(api);
    const response = await api.getModeration(new Request("http://localhost:3000/api/moderation", {
      headers: { host: "example.org", origin: "http://localhost:3000", cookie: adminCookie },
    }));
    assert.equal(response.status, 403);
  } finally { db.close(); }
});

test("visitor and admin cookies set Secure when forwarded over HTTPS", async () => {
  const { db, api } = setup("production");
  try {
    const response = await api.getInteractions(new Request("http://127.0.0.1:3000/api/interactions", {
      headers: { "x-forwarded-proto": "https" },
    }));
    assert.equal(response.status, 200);
    assert.match(response.headers.get("set-cookie")!, /; Secure\b/);

    const loginResponse = await api.loginAdmin(new Request("http://127.0.0.1:3000/api/moderation/session", {
      method: "POST",
      headers: {
        origin: "http://127.0.0.1:3000",
        "content-type": "application/json",
        "x-forwarded-proto": "https",
      },
      body: JSON.stringify({ path: testAdminEnv.ADMIN_PATH, password: testAdminEnv.ADMIN_PASSWORD }),
    }));
    assert.equal(loginResponse.status, 200);
    assert.match(loginResponse.headers.get("set-cookie")!, /; Secure\b/);
  } finally { db.close(); }
});

test("interactions record geo visits, skip bots, and analytics requires admin auth", async () => {
  const { db, api } = setup("production");
  try {
    assert.equal((await api.getAnalytics(request("moderation/analytics"))).status, 401);

    const botResponse = await api.getInteractions(
      new Request("https://loter.example.com/api/interactions", {
        headers: {
          "user-agent": "Googlebot/2.1",
          "x-vercel-ip-country": "US",
          "x-vercel-ip-country-region": "CA",
          "x-vercel-ip-city": "Mountain%20View",
        },
      }),
    );
    assert.equal(botResponse.status, 200);

    const visitorResponse = await api.getInteractions(
      new Request("https://loter.example.com/api/interactions", {
        headers: {
          "user-agent": "Mozilla/5.0",
          "x-vercel-ip-country": "PH",
          "x-vercel-ip-country-region": "ISA",
          "x-vercel-ip-city": "Cauayan%20City",
        },
      }),
    );
    assert.equal(visitorResponse.status, 200);
    const visitorCookie = visitorResponse.headers.get("set-cookie")!.split(";")[0];

    assert.equal(
      (await api.like(request("interactions", "PUT", { projectId: "fixture", liked: true }, visitorCookie))).status,
      200,
    );
    assert.equal(
      (await api.comment(request("comments", "POST", {
        projectId: "fixture",
        name: "Visitor",
        body: "Nice project analytics check.",
        website: "",
      }, visitorCookie))).status,
      201,
    );

    await api.getInteractions(
      new Request("https://loter.example.com/api/interactions", {
        headers: {
          cookie: visitorCookie,
          "user-agent": "Mozilla/5.0",
          "x-vercel-ip-country": "PH",
          "x-vercel-ip-country-region": "ISA",
          "x-vercel-ip-city": "Cauayan%20City",
        },
      }),
    );

    const adminCookie = await loginAdmin(api);
    assert.equal(
      (await api.getAnalytics(new Request("http://127.0.0.1:3000/api/moderation/analytics", {
        headers: { cookie: adminCookie, "sec-fetch-site": "cross-site" },
      }))).status,
      403,
    );

    const analyticsRes = await api.getAnalytics(request("moderation/analytics", "GET", undefined, adminCookie));
    assert.equal(analyticsRes.status, 200);
    const summary = await analyticsRes.json();
    assert.equal(summary.totalVisits, 1);
    assert.equal(summary.totalLikes, 1);
    assert.equal(summary.totalComments, 1);
    assert.equal(summary.approvedComments, 0);
    assert.equal(summary.pendingComments, 1);
    assert.deepEqual(summary.projectEngagement[0], {
      projectId: "fixture",
      title: "Fixture",
      likes: 1,
      approvedComments: 0,
      pendingComments: 1,
    });
    assert.equal(summary.locations[0].city, "Cauayan City");
    assert.equal(summary.locations[0].province, "Isabela");
    assert.equal(summary.locations[0].country, "Philippines");
  } finally { db.close(); }
});
