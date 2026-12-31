import { GIFEncoder, applyPalette, quantize } from "gifenc";
import { ensureWrappedCanvasFonts, preloadWrappedImages, renderWrappedFrame } from "./wrapped-canvas.ts";
import { CARD_DURATION_MS, TOTAL_DURATION_MS, getCardTimelineState } from "./wrapped-timeline.ts";
import type { WrappedSummary, WrappedThemeId } from "./wrapped-types.ts";

export async function exportWrappedGif(
  summary: WrappedSummary,
  themeId: WrappedThemeId,
  options: {
    signal?: AbortSignal;
    onProgress?: (cardIndex: number, pct: number) => void;
  } = {},
): Promise<Blob> {
  if (typeof document === "undefined") {
    throw new Error("GIF export requires a browser environment.");
  }

  await ensureWrappedCanvasFonts();
  const images = await preloadWrappedImages(summary);

  const width = 540;
  const height = 960;
  const fps = 12;
  const frameDelayMs = Math.round(1000 / fps);
  const totalFrames = Math.round((TOTAL_DURATION_MS / 1000) * fps);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Unable to create 2D canvas context.");

  const gif = GIFEncoder();

  for (let frame = 0; frame < totalFrames; frame++) {
    if (options.signal?.aborted) {
      throw new DOMException("Export cancelled", "AbortError");
    }
    const elapsedMs = (frame / fps) * 1000;
    const timeline = getCardTimelineState(elapsedMs);
    renderWrappedFrame(ctx, summary, themeId, timeline.cardIndex, timeline.localTimeMs, width, height, images);

    const { data } = ctx.getImageData(0, 0, width, height);
    const palette = quantize(data, 256);
    const index = applyPalette(data, palette);
    gif.writeFrame(index, width, height, {
      palette,
      delay: frameDelayMs,
      repeat: frame === 0 ? 0 : undefined,
    });

    if (frame % 6 === 0 || frame === totalFrames - 1) {
      const pct = Math.min(100, Math.round(((frame + 1) / totalFrames) * 100));
      options.onProgress?.(Math.min(8, Math.floor(elapsedMs / CARD_DURATION_MS)), pct);
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    }
  }

  gif.finish();
  const bytes = gif.bytesView();
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy], { type: "image/gif" });
}
