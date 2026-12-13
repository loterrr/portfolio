import test from "node:test";
import assert from "node:assert/strict";
import { resolveSwipeTab, swipeDragOffset } from "../lib/tab-navigation.ts";

test("left swipe advances and right swipe goes back", () => {
  assert.equal(resolveSwipeTab(1, 5, -60, 8, 220), 2);
  assert.equal(resolveSwipeTab(1, 5, 60, -10, 220), 0);
});

test("swipes clamp at first and last tab without wraparound", () => {
  assert.equal(resolveSwipeTab(0, 5, 70, 0, 200), null);
  assert.equal(resolveSwipeTab(4, 5, -70, 0, 200), null);
});

test("vertical and diagonal gestures do not switch tabs", () => {
  assert.equal(resolveSwipeTab(1, 5, -20, 80, 200), null);
  assert.equal(resolveSwipeTab(1, 5, -60, 50, 200), null);
});

test("quick short flick triggers while slow short drag does not", () => {
  assert.equal(resolveSwipeTab(2, 5, -32, 4, 60), 3);
  assert.equal(resolveSwipeTab(2, 5, -32, 4, 300), null);
});

test("swipeDragOffset damps and clamps edge and non-edge drags", () => {
  assert.equal(swipeDragOffset(100, false), 45);
  assert.equal(swipeDragOffset(-400, false), -90);
  assert.equal(swipeDragOffset(100, true), 20);
  assert.equal(swipeDragOffset(-400, true), -28);
});
