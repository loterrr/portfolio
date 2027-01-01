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

test("wrapped timeline constants and boundaries map 12 cards over 33.6 seconds", () => {
  assert.equal(CARD_DURATION_MS, 2800);
  assert.equal(TOTAL_DURATION_MS, 33600);
  assert.equal(TRANSITION_DURATION_MS, 460);
  assert.equal(ACTIVE_MOTION_END_MS, 1260);

  const start = getCardTimelineState(0);
  assert.equal(start.cardIndex, 0);
  assert.equal(start.cardId, "cover");
  assert.equal(start.localTimeMs, 0);
  assert.equal(start.enterProgress, 0);
  assert.equal(start.transition, null);

  const endCard0 = getCardTimelineState(2799);
  assert.equal(endCard0.cardIndex, 0);
  assert.equal(endCard0.localTimeMs, 2799);
  assert.equal(endCard0.enterProgress, 1);
  assert.equal(endCard0.isStaticHold, true);

  const startCard1 = getCardTimelineState(2800);
  assert.equal(startCard1.cardIndex, 1);
  assert.equal(startCard1.cardId, "code");
  assert.equal(startCard1.localTimeMs, 0);

  const endDeck = getCardTimelineState(33599);
  assert.equal(endDeck.cardIndex, 11);
  assert.equal(endDeck.cardId, "summary");

  const clamped = getCardTimelineState(40000);
  assert.equal(clamped.cardIndex, 11);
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

test("wrapped timeline computes overlapping card transitions, kinds, and optional GIF loop seam", () => {
  const midSlide = getCardTimelineState(3030);
  assert.deepEqual(
    {
      from: midSlide.transition?.fromCardIndex,
      to: midSlide.transition?.toCardIndex,
      direction: midSlide.transition?.direction,
      kind: midSlide.transition?.kind,
    },
    { from: 0, to: 1, direction: 1, kind: "slide" },
  );
  assert.equal(midSlide.transition?.rawProgress, 0.5);
  assert.ok(midSlide.transition!.easedProgress > 0.5);
  assert.equal(midSlide.isStaticHold, false);

  // Card 2 (cadence) uses curtain transition
  const midCurtain = getCardTimelineState(2800 * 2 + 230);
  assert.equal(midCurtain.cardId, "cadence");
  assert.equal(midCurtain.transition?.kind, "curtain");

  // Card 9 (likes) uses depth transition
  const midDepth = getCardTimelineState(2800 * 9 + 230);
  assert.equal(midDepth.cardId, "likes");
  assert.equal(midDepth.transition?.kind, "depth");

  const afterTransition = getCardTimelineState(3260);
  assert.equal(afterTransition.transition, null);

  // Video ends cleanly on Colophon (loopSeam: false)
  const videoEnd = getCardTimelineState(33300, { loopSeam: false });
  assert.equal(videoEnd.cardIndex, 11);
  assert.equal(videoEnd.transition, null);

  // GIF transitions smoothly from Card 12 back into Card 01 (loopSeam: true)
  const gifSeamStart = getCardTimelineState(33140, { loopSeam: true });
  assert.equal(gifSeamStart.transition?.fromCardIndex, 11);
  assert.equal(gifSeamStart.transition?.toCardIndex, 0);
  assert.equal(gifSeamStart.transition?.rawProgress, 0);

  const gifSeamLate = getCardTimelineState(33599, { loopSeam: true });
  assert.equal(gifSeamLate.transition?.fromCardIndex, 11);
  assert.equal(gifSeamLate.transition?.toCardIndex, 0);
  assert.ok(gifSeamLate.transition!.rawProgress > 0.99);
});

test("buildGifFrameSchedule totals exactly 33600ms across 791 frames with 50fps active motion", () => {
  const schedule = buildGifFrameSchedule();
  assert.equal(schedule.length, 791);

  const totalDuration = schedule.reduce((sum, frame) => sum + frame.delayMs, 0);
  assert.equal(totalDuration, TOTAL_DURATION_MS);

  const activeFrames = schedule.filter((frame) => !frame.isHoldFrame);
  const holdFrames = schedule.filter((frame) => frame.isHoldFrame);
  assert.equal(holdFrames.length, 12);
  assert.ok(activeFrames.every((frame) => frame.delayMs === GIF_ACTIVE_DELAY_MS));
  assert.ok(schedule.every((frame) => frame.delayMs % 10 === 0));

  // Verify seamless loop frames at the end of card 11
  const lastFrame = schedule.at(-1)!;
  assert.equal(lastFrame.cardIndex, 11);
  assert.equal(lastFrame.isHoldFrame, false);
  assert.equal(lastFrame.elapsedMs, 33580);
  assert.equal(lastFrame.delayMs, 20);

  // Verify custom subset deck scheduling
  const customSchedule = buildGifFrameSchedule(["cover", "spotlight", "summary"]);
  assert.equal(customSchedule.reduce((sum, f) => sum + f.delayMs, 0), 3 * CARD_DURATION_MS);
});
