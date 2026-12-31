import { WRAPPED_CARD_IDS } from "./wrapped-types.ts";

export const CARD_DURATION_MS = 3000;
export const TOTAL_DURATION_MS = WRAPPED_CARD_IDS.length * CARD_DURATION_MS;
export const TRANSITION_DURATION_MS = 460;
export const ACTIVE_MOTION_END_MS = 1260;
export const VIDEO_FPS = 60;
export const GIF_ACTIVE_FPS = 50;
export const GIF_ACTIVE_DELAY_MS = 20;

export function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export function easeOutCubic(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

export function easeOutQuart(t: number): number {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 4);
}

export function easeOutExpo(t: number): number {
  const x = clamp01(t);
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return 1 - Math.pow(2, -10 * x);
}

export function easeEditorial(t: number): number {
  // Smooth editorial deceleration approximating cubic-bezier(0.22, 1, 0.36, 1)
  const x = clamp01(t);
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return 1 - Math.pow(1 - x, 3.6);
}

export function windowProgress(
  localTimeMs: number,
  startMs: number,
  durationMs: number,
  easing: (t: number) => number = easeOutCubic,
): number {
  if (durationMs <= 0) return localTimeMs >= startMs ? 1 : 0;
  return easing(clamp01((localTimeMs - startMs) / durationMs));
}

export type CardTransitionState = {
  active: true;
  fromCardIndex: number;
  toCardIndex: number;
  rawProgress: number;
  easedProgress: number;
  direction: 1 | -1;
};

export type CardTimelineOptions = {
  loopSeam?: boolean;
};

export type CardTimelineState = {
  cardIndex: number;
  localTimeMs: number;
  enterProgress: number;
  headlineProgress: number;
  leadProgress: number;
  ruleProgress: number;
  mediaProgress: number;
  barProgress: number;
  countProgress: number;
  footerProgress: number;
  transition: CardTransitionState | null;
  isStaticHold: boolean;
};

export type GifFrameSpec = {
  elapsedMs: number;
  delayMs: number;
  cardIndex: number;
  isHoldFrame: boolean;
};

export function getCardTimelineState(
  elapsedMs: number,
  options: CardTimelineOptions = {},
): CardTimelineState {
  const lastIndex = WRAPPED_CARD_IDS.length - 1;
  const clamped = Math.max(0, Math.min(TOTAL_DURATION_MS, elapsedMs));
  const rawIndex = Math.floor(clamped / CARD_DURATION_MS);
  const cardIndex = Math.min(lastIndex, rawIndex);
  const localTimeMs =
    clamped >= TOTAL_DURATION_MS ? CARD_DURATION_MS : clamped - cardIndex * CARD_DURATION_MS;

  let transition: CardTransitionState | null = null;
  if (cardIndex > 0 && localTimeMs < TRANSITION_DURATION_MS) {
    const rawProgress = clamp01(localTimeMs / TRANSITION_DURATION_MS);
    transition = {
      active: true,
      fromCardIndex: cardIndex - 1,
      toCardIndex: cardIndex,
      rawProgress,
      easedProgress: easeEditorial(rawProgress),
      direction: 1,
    };
  } else if (
    options.loopSeam &&
    cardIndex === lastIndex &&
    localTimeMs >= CARD_DURATION_MS - TRANSITION_DURATION_MS &&
    clamped < TOTAL_DURATION_MS
  ) {
    const rawProgress = clamp01(
      (localTimeMs - (CARD_DURATION_MS - TRANSITION_DURATION_MS)) / TRANSITION_DURATION_MS,
    );
    transition = {
      active: true,
      fromCardIndex: lastIndex,
      toCardIndex: 0,
      rawProgress,
      easedProgress: easeEditorial(rawProgress),
      direction: 1,
    };
  }

  return {
    cardIndex,
    localTimeMs,
    enterProgress: easeOutCubic(localTimeMs / 420),
    headlineProgress: windowProgress(localTimeMs, 40, 500, easeOutQuart),
    leadProgress: windowProgress(localTimeMs, 140, 440, easeOutCubic),
    ruleProgress: windowProgress(localTimeMs, 100, 460, easeOutQuart),
    mediaProgress: windowProgress(localTimeMs, 120, 620, easeOutCubic),
    barProgress: windowProgress(localTimeMs, 200, 640, easeOutExpo),
    countProgress: windowProgress(localTimeMs, 60, 740, easeOutQuart),
    footerProgress: windowProgress(localTimeMs, 240, 520, easeOutCubic),
    transition,
    isStaticHold: transition === null && localTimeMs >= ACTIVE_MOTION_END_MS,
  };
}

/**
 * Build a variable-delay 50fps GIF schedule across all 9 cards totaling 27,000ms.
 * Every motion/transition frame runs at 20ms (50fps), while static reading holds
 * collapse into a single frame so file size and encode time stay practical.
 */
export function buildGifFrameSchedule(): GifFrameSpec[] {
  const frames: GifFrameSpec[] = [];
  const lastIndex = WRAPPED_CARD_IDS.length - 1;
  const seamStartLocalMs = CARD_DURATION_MS - TRANSITION_DURATION_MS;

  for (let cardIndex = 0; cardIndex <= lastIndex; cardIndex++) {
    const cardBaseMs = cardIndex * CARD_DURATION_MS;

    // 63 active frames: 0, 20, 40, ..., 1240 (1260ms total)
    for (let localMs = 0; localMs < ACTIVE_MOTION_END_MS; localMs += GIF_ACTIVE_DELAY_MS) {
      frames.push({
        elapsedMs: cardBaseMs + localMs,
        delayMs: GIF_ACTIVE_DELAY_MS,
        cardIndex,
        isHoldFrame: false,
      });
    }

    if (cardIndex < lastIndex) {
      frames.push({
        elapsedMs: cardBaseMs + ACTIVE_MOTION_END_MS,
        delayMs: CARD_DURATION_MS - ACTIVE_MOTION_END_MS,
        cardIndex,
        isHoldFrame: true,
      });
    } else {
      // Hold until the Card 09 -> Card 01 seamless slide starts
      frames.push({
        elapsedMs: cardBaseMs + ACTIVE_MOTION_END_MS,
        delayMs: seamStartLocalMs - ACTIVE_MOTION_END_MS,
        cardIndex,
        isHoldFrame: true,
      });

      // 23 loop-seam transition frames: 2540, 2560, ..., 2980 (460ms total)
      for (let localMs = seamStartLocalMs; localMs < CARD_DURATION_MS; localMs += GIF_ACTIVE_DELAY_MS) {
        frames.push({
          elapsedMs: cardBaseMs + localMs,
          delayMs: GIF_ACTIVE_DELAY_MS,
          cardIndex,
          isHoldFrame: false,
        });
      }
    }
  }

  return frames;
}
