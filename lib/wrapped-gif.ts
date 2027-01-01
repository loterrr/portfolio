import { GIFEncoder, applyPalette, quantize } from "gifenc";
import {
  ensureWrappedCanvasFonts,
  preloadWrappedImages,
  renderWrappedTimelineFrame,
} from "./wrapped-canvas.ts";
import { CARD_DURATION_MS, buildGifFrameSchedule } from "./wrapped-timeline.ts";
import { WRAPPED_CARD_IDS, type WrappedCardId, type WrappedSummary, type WrappedThemeId } from "./wrapped-types.ts";

function yieldToMainThread(): Promise<void> {
  if (typeof MessageChannel !== "undefined") {
    return new Promise((resolve) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => resolve();
      channel.port2.postMessage(null);
    });
  }
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function buildSharedPalette(
  summary: WrappedSummary,
  themeId: WrappedThemeId,
  images: Map<string, HTMLImageElement>,
  cardIds: ReadonlyArray<WrappedCardId>,
): number[][] {
  const sampleW = 180;
  const sampleH = 320;
  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = sampleW;
  sampleCanvas.height = sampleH;
  const sampleCtx = sampleCanvas.getContext("2d", { willReadFrequently: true });
  if (!sampleCtx) throw new Error("Unable to create 2D palette sampling context.");

  const cardCount = cardIds.length;
  const stride = sampleW * sampleH * 4;
  const combined = new Uint8Array(cardCount * stride);

  for (let cardIndex = 0; cardIndex < cardCount; cardIndex++) {
    const settledElapsedMs = cardIndex * CARD_DURATION_MS + (CARD_DURATION_MS - 1);
    renderWrappedTimelineFrame(sampleCtx, summary, themeId, settledElapsedMs, sampleW, sampleH, images, {
      loopSeam: false,
      cardIds,
    });
    const { data } = sampleCtx.getImageData(0, 0, sampleW, sampleH);
    combined.set(data, cardIndex * stride);
  }

  return quantize(combined, 256);
}

export async function exportWrappedGif(
  summary: WrappedSummary,
  themeId: WrappedThemeId,
  options: {
    signal?: AbortSignal;
    cardIds?: ReadonlyArray<WrappedCardId>;
    onProgress?: (cardIndex: number, pct: number) => void;
  } = {},
): Promise<Blob> {
  if (typeof document === "undefined") {
    throw new Error("GIF export requires a browser environment.");
  }

  const cardIds = options.cardIds && options.cardIds.length > 0 ? options.cardIds : WRAPPED_CARD_IDS;
  await ensureWrappedCanvasFonts();
  const images = await preloadWrappedImages(summary);

  const width = 540;
  const height = 960;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Unable to create 2D canvas context.");

  if (options.signal?.aborted) {
    throw new DOMException("Export cancelled", "AbortError");
  }

  // One shared 256-color Global Color Table across all cards eliminates color shimmer
  const sharedPalette = buildSharedPalette(summary, themeId, images, cardIds);
  const schedule = buildGifFrameSchedule(cardIds);
  const totalFrames = schedule.length;
  const gif = GIFEncoder();

  for (let i = 0; i < totalFrames; i++) {
    if (options.signal?.aborted) {
      throw new DOMException("Export cancelled", "AbortError");
    }

    const frameSpec = schedule[i];
    renderWrappedTimelineFrame(ctx, summary, themeId, frameSpec.elapsedMs, width, height, images, {
      loopSeam: true,
      cardIds,
    });

    const { data } = ctx.getImageData(0, 0, width, height);
    const index = applyPalette(data, sharedPalette);

    // Frame 0 writes the Global Color Table + NETSCAPE2.0 loop extension; subsequent frames reuse it
    gif.writeFrame(index, width, height, {
      palette: i === 0 ? sharedPalette : undefined,
      delay: frameSpec.delayMs,
      repeat: i === 0 ? 0 : undefined,
    });

    if (i % 4 === 0 || i === totalFrames - 1) {
      const pct = Math.min(100, Math.round(((i + 1) / totalFrames) * 100));
      options.onProgress?.(frameSpec.cardIndex, pct);
      await yieldToMainThread();
    }
  }

  gif.finish();
  const bytes = gif.bytesView();
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy], { type: "image/gif" });
}
