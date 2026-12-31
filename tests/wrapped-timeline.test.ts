import assert from "node:assert/strict";
import test from "node:test";
import {
  ACTIVE_MOTION_END_MS,
  CARD_DURATION_MS,
  GIF_ACTIVE_DELAY_MS,
  TOTAL_DURATION_MS,
  TRANSITION_DURATION_MS,
  buildGifFrameSchedule,
  getCardTimelineState,
} from "../lib/wrapped-timeline.ts";

test("wrapped timeline constants and boundaries map 9 cards over 27 seconds", () => {
  assert.equal(CARD_DURATION_MS, 3000);
  assert.equal(TOTAL_DURATION_MS, 27000);
  assert.equal(TRANSITION_DURATION_MS, 460);
  assert.equal(ACTIVE_MOTION_END_MS, 1260);

  const start = getCardTimelineState(0);
  assert.equal(start.cardIndex, 0);
  assert.equal(start.localTimeMs, 0);
  assert.equal(start.enterProgress, 0);
  assert.equal(start.transition, null);

  const endCard0 = getCardTimelineState(2999);
  assert.equal(endCard0.cardIndex, 0);
  assert.equal(endCard0.localTimeMs, 2999);
  assert.equal(endCard0.enterProgress, 1);
  assert.equal(endCard0.isStaticHold, true);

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
  assert.equal(clamped.transition, null);
});

test("wrapped timeline easing and choreography channels increase monotonically and settle by ACTIVE_MOTION_END_MS", () => {
  const t1 = getCardTimelineState(150);
  const t2 = getCardTimelineState(450);
  const t3 = getCardTimelineState(900);
  const settled = getCardTimelineState(ACTIVE_MOTION_END_MS);

  assert.ok(t1.enterProgress < t2.enterProgress && t2.enterProgress <= t3.enterProgress);
  assert.ok(t1.barProgress <= t2.barProgress && t2.barProgress <= t3.barProgress);
  assert.ok(t1.headlineProgress <= t2.headlineProgress && t2.headlineProgress <= t3.headlineProgress);
  assert.ok(t1.leadProgress <= t2.leadProgress && t2.leadProgress <= t3.leadProgress);
  assert.ok(t1.ruleProgress <= t2.ruleProgress && t2.ruleProgress <= t3.ruleProgress);
  assert.ok(t1.mediaProgress <= t2.mediaProgress && t2.mediaProgress <= t3.mediaProgress);
  assert.ok(t1.countProgress <= t2.countProgress && t2.countProgress <= t3.countProgress);
  assert.ok(t1.footerProgress <= t2.footerProgress && t2.footerProgress <= t3.footerProgress);

  assert.equal(settled.enterProgress, 1);
  assert.equal(settled.headlineProgress, 1);
  assert.equal(settled.leadProgress, 1);
  assert.equal(settled.ruleProgress, 1);
  assert.equal(settled.mediaProgress, 1);
  assert.equal(settled.barProgress, 1);
  assert.equal(settled.countProgress, 1);
  assert.equal(settled.footerProgress, 1);
  assert.equal(settled.isStaticHold, true);
});

test("wrapped timeline computes overlapping card transitions and optional GIF loop seam", () => {
  const midTransition = getCardTimelineState(3230);
  assert.deepEqual(
    {
      from: midTransition.transition?.fromCardIndex,
      to: midTransition.transition?.toCardIndex,
      direction: midTransition.transition?.direction,
    },
    { from: 0, to: 1, direction: 1 },
  );
  assert.equal(midTransition.transition?.rawProgress, 0.5);
  assert.ok(midTransition.transition!.easedProgress > 0.5);
  assert.equal(midTransition.isStaticHold, false);

  const afterTransition = getCardTimelineState(3460);
  assert.equal(afterTransition.transition, null);

  // Video ends cleanly on Colophon (loopSeam: false)
  const videoEnd = getCardTimelineState(26700, { loopSeam: false });
  assert.equal(videoEnd.cardIndex, 8);
  assert.equal(videoEnd.transition, null);

  // GIF transitions smoothly from Card 09 back into Card 01 (loopSeam: true)
  const gifSeamStart = getCardTimelineState(26540, { loopSeam: true });
  assert.equal(gifSeamStart.transition?.fromCardIndex, 8);
  assert.equal(gifSeamStart.transition?.toCardIndex, 0);
  assert.equal(gifSeamStart.transition?.rawProgress, 0);

  const gifSeamLate = getCardTimelineState(26999, { loopSeam: true });
  assert.equal(gifSeamLate.transition?.fromCardIndex, 8);
  assert.equal(gifSeamLate.transition?.toCardIndex, 0);
  assert.ok(gifSeamLate.transition!.rawProgress > 0.99);
});

test("buildGifFrameSchedule totals exactly 27000ms across 599 frames with 50fps active motion", () => {
  const schedule = buildGifFrameSchedule();
  assert.equal(schedule.length, 599);

  const totalDuration = schedule.reduce((sum, frame) => sum + frame.delayMs, 0);
  assert.equal(totalDuration, TOTAL_DURATION_MS);

  const activeFrames = schedule.filter((frame) => !frame.isHoldFrame);
  const holdFrames = schedule.filter((frame) => frame.isHoldFrame);
  assert.equal(holdFrames.length, 9);
  assert.ok(activeFrames.every((frame) => frame.delayMs === GIF_ACTIVE_DELAY_MS));
  assert.ok(schedule.every((frame) => frame.delayMs % 10 === 0));

  // Verify seamless loop frames at the end of card 8
  const lastFrame = schedule.at(-1)!;
  assert.equal(lastFrame.cardIndex, 8);
  assert.equal(lastFrame.isHoldFrame, false);
  assert.equal(lastFrame.elapsedMs, 26980);
  assert.equal(lastFrame.delayMs, 20);
});
