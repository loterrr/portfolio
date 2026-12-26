import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import test from "node:test";
import { openDatabase } from "../lib/server/database.ts";

const catalog = [
  { id: "published", slug: "published", title: "Fixture", status: "published" as const },
  { id: "draft", slug: "draft", title: "Draft fixture", status: "draft" as const },
];

test("likes persist across connections and repeated likes count only once", () => {
  const directory = mkdtempSync(join(tmpdir(), "scrollfolio-test-"));
  const path = join(directory, "test.sqlite");
  try {
    const first = openDatabase(path, catalog);
    const visitor = first.createVisitor();
    first.setLike("published", visitor, true);
    first.setLike("published", visitor, true);
    first.close();
    const second = openDatabase(path, catalog);
    try {
      assert.equal(second.listInteractions(visitor)[0].like_count, 1);
      const other = second.createVisitor();
      assert.equal(second.listInteractions(other)[0].liked, false);
      second.setLike("published", other, true);
      assert.equal(second.listInteractions(visitor)[0].like_count, 2);
      second.setLike("published", visitor, false);
      second.setLike("published", visitor, false);
      assert.equal(second.listInteractions(visitor)[0].like_count, 1);
    } finally { second.close(); }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test("pending comments stay private until approved; deletion updates real counts", () => {
  const db = openDatabase(":memory:", catalog);
  try {
    db.addComment("published", db.createVisitor(), "Visitor", "Useful project example.");
    assert.equal(db.listComments("published").comments.length, 0);
    assert.equal(db.listInteractions("")[0].comment_count, 0);
    const pending = db.listModeration("pending").comments[0];
    db.moderateComment(pending.id, "approved");
    const approved = db.listComments("published").comments[0];
    assert.equal(approved.body, "Useful project example.");
    assert.equal("visitorId" in approved, false);
    assert.equal(db.listInteractions("")[0].comment_count, 1);
    db.moderateComment(pending.id, "deleted");
    assert.equal(db.listComments("published").comments.length, 0);
    assert.equal(db.listInteractions("")[0].comment_count, 0);
  } finally { db.close(); }
});

test("unknown projects, drafts, unknown visitors, and invalid comments are rejected", () => {
  const db = openDatabase(":memory:", catalog);
  try {
    const visitor = db.createVisitor();
    for (const id of ["missing", "draft"]) {
      assert.throws(() => db.setLike(id, visitor, true), /Project unavailable/);
      assert.throws(() => db.addComment(id, visitor, "Visitor", "A valid comment body."), /Project unavailable/);
    }
    assert.throws(() => db.setLike("published", "invented", true), /Reload/);
    assert.throws(() => db.addComment("published", visitor, " ", "short"), /name|comment/i);
    assert.equal(db.listInteractions(visitor)[0].like_count, 0);
  } finally { db.close(); }
});

test("comment cooldown survives changing names, deletion, and another connection", () => {
  const directory = mkdtempSync(join(tmpdir(), "scrollfolio-test-"));
  try {
    const path = join(directory, "test.sqlite");
    const first = openDatabase(path, catalog);
    const visitor = first.createVisitor();
    first.addComment("published", visitor, "Visitor", "First useful comment.");
    first.moderateComment(first.listModeration("pending").comments[0].id, "deleted");
    first.close();
    const second = openDatabase(path, catalog);
    try {
      assert.throws(() => second.addComment("published", visitor, "Different alias", "Another useful comment."), /wait/i);
    } finally { second.close(); }
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test("removed projects retain data without accepting interactions", () => {
  const directory = mkdtempSync(join(tmpdir(), "scrollfolio-test-"));
  try {
    const path = join(directory, "test.sqlite");
    const first = openDatabase(path, catalog);
    const visitor = first.createVisitor();
    first.setLike("published", visitor, true);
    first.close();
    const second = openDatabase(path, []);
    assert.equal(second.listInteractions(visitor).length, 0);
    assert.throws(() => second.setLike("published", visitor, true), /Project unavailable/);
    second.close();
    const restored = openDatabase(path, catalog);
    assert.equal(restored.listInteractions(visitor)[0].like_count, 1);
    restored.close();
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test("comment pagination does not hide older submissions", () => {
  const db = openDatabase(":memory:", catalog);
  try {
    for (let index = 0; index < 51; index++) {
      db.addComment("published", db.createVisitor(), "Visitor", `Fixture comment number ${index}.`);
    }
    const first = db.listModeration("pending");
    assert.equal(first.comments.length, 50);
    assert.ok(first.nextCursor);
    const second = db.listModeration("pending", first.nextCursor!);
    assert.equal(second.comments.length, 1);
    assert.equal(second.nextCursor, null);
    assert.notEqual(first.comments[49].id, second.comments[0].id);
  } finally { db.close(); }
});

test("visit recording deduplicates within 30 minutes and aggregates analytics safely", () => {
  const db = openDatabase(":memory:", catalog);
  try {
    const t0 = 1_750_000_000_000;
    const v1 = db.createVisitor();
    const v2 = db.createVisitor();

    db.recordVisit(v1, { city: "Cauayan City", province: "Isabela", country: "Philippines" }, t0);
    db.recordVisit(v1, { city: "Cauayan City", province: "Isabela", country: "Philippines" }, t0 + 5 * 60_000);
    db.recordVisit(v1, { city: "Cauayan City", province: "Isabela", country: "Philippines" }, t0 + 31 * 60_000);
    db.recordVisit(v2, { city: "Makati", province: "Metro Manila", country: "Philippines" }, t0 + 40 * 60_000);

    db.setLike("published", v1, true);
    db.setLike("published", v2, true);
    db.addComment("published", v1, "Alice", "Great portfolio project!");
    db.addComment("published", v2, "Bob", "Very clean implementation.");
    const pendingId = db.listModeration("pending").comments[0].id;
    db.moderateComment(pendingId, "approved");

    const summary = db.getAnalytics(t0 + 45 * 60_000);
    assert.equal(summary.totalVisits, 3);
    assert.equal(summary.uniqueVisitors, 2);
    assert.equal(summary.visitsLast24h, 3);
    assert.equal(summary.visitsLast7d, 3);
    assert.equal(summary.totalLikes, 2);
    assert.equal(summary.totalComments, 2);
    assert.equal(summary.approvedComments, 1);
    assert.equal(summary.pendingComments, 1);
    assert.deepEqual(summary.projectEngagement, [
      {
        projectId: "published",
        title: "Fixture",
        likes: 2,
        approvedComments: 1,
        pendingComments: 1,
      },
    ]);
    assert.equal(summary.locations.length, 2);
    assert.deepEqual(summary.locations[0], {
      city: "Cauayan City",
      province: "Isabela",
      country: "Philippines",
      visits: 2,
      uniqueVisitors: 1,
      lastVisitedAt: new Date(t0 + 31 * 60_000).toISOString(),
    });
    assert.equal(summary.recentVisits.length, 3);
    assert.equal("visitorId" in summary.recentVisits[0], false);
  } finally { db.close(); }
});
