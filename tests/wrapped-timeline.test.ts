import assert from "node:assert/strict";
import test from "node:test";
import { CARD_DURATION_MS, TOTAL_DURATION_MS, getCardTimelineState } from "../lib/wrapped-timeline.ts";

test("wrapped timeline constants and boundaries map 9 cards over 27 seconds", () => {
  assert.equal(CARD_DURATION_MS, 3000);
  assert.equal(TOTAL_DURATION_MS, 27000);

  const start = getCardTimelineState(0);
  assert.equal(start.cardIndex, 0);
  assert.equal(start.localTimeMs, 0);
  assert.equal(start.enterProgress, 0);

  const endCard0 = getCardTimelineState(2999);
  assert.equal(endCard0.cardIndex, 0);
  assert.equal(endCard0.localTimeMs, 2999);
  assert.equal(endCard0.enterProgress, 1);

  const startCard1 = getCardTimelineState(3000);
  assert.equal(startCard1.cardIndex, 1);
  assert.equal(startCard1.localTimeMs, 0);

  const endDeck = getCardTimelineState(26999);
  assert.equal(endDeck.cardIndex, 8);

  const clamped = getCardTimelineState(35000);
  assert.equal(clamped.cardIndex, 8);
  assert.equal(clamped.localTimeMs, CARD_DURATION_MS);
  assert.equal(clamped.barProgress, 1);
  assert.equal(clamped.countProgress, 1);
});

test("wrapped timeline easing values increase monotonically within a card", () => {
  const t1 = getCardTimelineState(150);
  const t2 = getCardTimelineState(450);
  const t3 = getCardTimelineState(900);
  assert.ok(t1.enterProgress < t2.enterProgress && t2.enterProgress <= t3.enterProgress);
  assert.ok(t1.barProgress <= t2.barProgress && t2.barProgress <= t3.barProgress);
});
