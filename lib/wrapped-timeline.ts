import { WRAPPED_CARD_IDS } from "./wrapped-types.ts";

export const CARD_DURATION_MS = 3000;
export const TOTAL_DURATION_MS = WRAPPED_CARD_IDS.length * CARD_DURATION_MS;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export type CardTimelineState = {
  cardIndex: number;
  localTimeMs: number;
  enterProgress: number;
  barProgress: number;
  countProgress: number;
};

export function getCardTimelineState(elapsedMs: number): CardTimelineState {
  const clamped = Math.max(0, Math.min(TOTAL_DURATION_MS, elapsedMs));
  const rawIndex = Math.floor(clamped / CARD_DURATION_MS);
  const cardIndex = Math.min(WRAPPED_CARD_IDS.length - 1, rawIndex);
  const localTimeMs =
    clamped >= TOTAL_DURATION_MS ? CARD_DURATION_MS : clamped - cardIndex * CARD_DURATION_MS;

  return {
    cardIndex,
    localTimeMs,
    enterProgress: easeOutCubic(localTimeMs / 420),
    barProgress: easeOutCubic((localTimeMs - 140) / 560),
    countProgress: easeOutCubic(localTimeMs / 620),
  };
}
