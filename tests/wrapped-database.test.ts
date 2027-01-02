import assert from "node:assert/strict";
import test from "node:test";
import { openDatabase, truncateQuote } from "../lib/server/database.ts";
import { openSupabaseDatabase } from "../lib/server/supabase-database.ts";

const catalog = [
  { id: "tiny-farm", slug: "tiny-farm", title: "Tiny Farm", status: "published" as const },
  { id: "peer-drop", slug: "peer-drop", title: "Peer Drop", status: "published" as const },
];

test("truncateQuote keeps short text intact and caps long quotes at 160 chars", () => {
  assert.equal(truncateQuote("Short quote."), "Short quote.");
  const longText = "A".repeat(200);
  const truncated = truncateQuote(longText, 160);
  assert.equal(truncated.length, 160);
  assert.equal(truncated.endsWith("…"), true);
});

test("SQLite getWrappedAnalytics isolates UTC year boundaries, excludes pending comments, and truncates quotes", () => {
  const db = openDatabase(":memory:", catalog);
  try {
    const v1 = db.createVisitor();
    const v2 = db.createVisitor();
    const v3 = db.createVisitor();
    const v4 = db.createVisitor();

    db.recordVisit(v3, { city: "Old", province: "Old", country: "PH" }, Date.parse("2025-12-31T23:59:59.999Z"));
    db.recordVisit(v1, { city: "Manila", province: "Metro Manila", country: "PH" }, Date.parse("2026-01-01T00:00:00.000Z"));
    db.recordVisit(v2, { city: "Manila", province: "Metro Manila", country: "PH" }, Date.parse("2026-12-31T23:59:59.999Z"));
    db.recordVisit(v4, { city: "Future", province: "Future", country: "PH" }, Date.parse("2027-01-01T00:00:00.000Z"));

    const ts2026 = Date.parse("2026-06-15T12:00:00.000Z");
    const ts2025 = Date.parse("2025-12-31T23:59:59.000Z");

    // Likes in 2026 (plus out-of-year 2025 like)
    db.setLike("tiny-farm", v1, true, ts2026);
    db.setLike("tiny-farm", v2, true, ts2026);
    db.setLike("peer-drop", v1, true, ts2026);
    db.setLike("peer-drop", v3, true, ts2025);

    // Comments: one pending, one approved (>160 chars) in 2026, plus out-of-year 2025
    db.addComment("tiny-farm", v1, "PendingUser", "This pending comment must never appear.", ts2026);
    db.addComment("peer-drop", v2, "ApprovedUser", "B".repeat(190), ts2026);
    db.addComment("tiny-farm", v3, "OldUser", "Old year approved comment.", ts2025);
    const pendingList = db.listModeration("pending").comments;
    const approvedRow = pendingList.find((c) => c.name === "ApprovedUser")!;
    const oldRow = pendingList.find((c) => c.name === "OldUser")!;
    db.moderateComment(approvedRow.id, "approved");
    db.moderateComment(oldRow.id, "approved");

    const stats2026 = db.getWrappedAnalytics(2026);
    assert.equal(stats2026.year, 2026);
    assert.equal(stats2026.totalVisits, 2);
    assert.equal(stats2026.uniqueVisitors, 2);
    assert.equal(stats2026.topLocations[0]?.city, "Manila");
    assert.equal(stats2026.totalLikes, 3);
    assert.equal(stats2026.approvedComments, 1);
    assert.equal(stats2026.topProjects[0]?.projectId, "tiny-farm");
    assert.equal(stats2026.topProjects[0]?.likes, 2);
    assert.ok(stats2026.featuredQuote);
    assert.equal(stats2026.featuredQuote.projectId, "peer-drop");
    assert.equal(stats2026.featuredQuote.name, "ApprovedUser");
    assert.equal(stats2026.featuredQuote.body.length, 160);

    const emptyYear = db.getWrappedAnalytics(2020);
    assert.equal(emptyYear.totalVisits, 0);
    assert.equal(emptyYear.totalLikes, 0);
    assert.equal(emptyYear.approvedComments, 0);
    assert.equal(emptyYear.featuredQuote, null);
  } finally {
    db.close();
  }
});

test("Supabase getWrappedAnalytics filters year records and returns matching shape", async (context) => {
  context.mock.method(globalThis, "fetch", async (input: string | URL | Request, init?: RequestInit) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    const table = url.pathname.split("/").at(-1)!;
    if (table === "projects" && request.method === "POST") return Response.json(catalog);
    if (table === "projects") return Response.json(catalog);
    if (table === "visits") {
      return Response.json([
        { visitor_id: "v1", city: "Cebu", province: "Cebu", country: "PH", visited_at: Date.parse("2026-06-01T00:00:00Z") },
        { visitor_id: "v2", city: "Old", province: "Old", country: "PH", visited_at: Date.parse("2025-12-31T23:59:59Z") },
      ]);
    }
    if (table === "likes") {
      return Response.json([
        { project_id: "tiny-farm", created_at: Date.parse("2026-07-01T00:00:00Z") },
        { project_id: "peer-drop", created_at: Date.parse("2025-07-01T00:00:00Z") },
      ]);
    }
    if (table === "comments") {
      return Response.json([
        { project_id: "tiny-farm", name: "Ana", body: "Great voxel island world.", status: "approved", created_at: "2026-08-01T00:00:00.000Z" },
        { project_id: "tiny-farm", name: "Hidden", body: "Should stay hidden.", status: "pending", created_at: "2026-08-02T00:00:00.000Z" },
      ]);
    }
    return Response.json([]);
  });

  const db = await openSupabaseDatabase("https://fixture.supabase.co", "fixture-key", catalog);
  const stats = await db.getWrappedAnalytics(2026);
  assert.equal(stats.totalVisits, 1);
  assert.equal(stats.uniqueVisitors, 1);
  assert.equal(stats.totalLikes, 1);
  assert.equal(stats.approvedComments, 1);
  assert.equal(stats.featuredQuote?.name, "Ana");
});
