import { ensureWrappedCanvasFonts, preloadWrappedImages, renderWrappedFrame } from "./wrapped-canvas.ts";
import { TOTAL_DURATION_MS, getCardTimelineState } from "./wrapped-timeline.ts";
import type { WrappedSummary, WrappedThemeId } from "./wrapped-types.ts";

function pickRecorderMimeType(): { mimeType: string; extension: "mp4" | "webm" } {
  if (typeof MediaRecorder === "undefined") {
    throw new Error("Video recording is not supported in this browser.");
  }
  const candidates: Array<{ mimeType: string; extension: "mp4" | "webm" }> = [
    { mimeType: "video/mp4;codecs=avc1", extension: "mp4" },
    { mimeType: "video/mp4", extension: "mp4" },
    { mimeType: "video/webm;codecs=vp9", extension: "webm" },
    { mimeType: "video/webm", extension: "webm" },
  ];
  for (const candidate of candidates) {
    if (MediaRecorder.isTypeSupported(candidate.mimeType)) return candidate;
  }
  return { mimeType: "", extension: "webm" };
}

export async function exportWrappedVideo(
  summary: WrappedSummary,
  themeId: WrappedThemeId,
  options: {
    signal?: AbortSignal;
    onProgress?: (cardIndex: number, pct: number) => void;
  } = {},
): Promise<{ blob: Blob; extension: "mp4" | "webm"; mimeType: string }> {
  if (typeof document === "undefined") {
    throw new Error("Video export requires a browser environment.");
  }

  await ensureWrappedCanvasFonts();
  const images = await preloadWrappedImages(summary);
  const { mimeType, extension } = pickRecorderMimeType();

  const width = 1080;
  const height = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Unable to create 2D canvas context.");

  const stream = canvas.captureStream(30);
  const recorder = mimeType ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 6_000_000 }) : new MediaRecorder(stream);
  const chunks: BlobPart[] = [];

  return new Promise((resolve, reject) => {
    let rafId = 0;
    let onAbortRef: (() => void) | null = null;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      if (onAbortRef) options.signal?.removeEventListener("abort", onAbortRef);
      stream.getTracks().forEach((track) => track.stop());
    };

    const onAbort = () => {
      cleanup();
      if (recorder.state !== "inactive") recorder.stop();
      reject(new DOMException("Export cancelled", "AbortError"));
    };
    onAbortRef = onAbort;

    if (options.signal?.aborted) {
      onAbort();
      return;
    }
    options.signal?.addEventListener("abort", onAbort, { once: true });

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunks.push(event.data);
    };
    recorder.onerror = () => {
      cleanup();
      reject(new Error("Video recording failed."));
    };
    recorder.onstop = () => {
      cleanup();
      if (options.signal?.aborted) return;
      const resolvedMime = mimeType || (extension === "mp4" ? "video/mp4" : "video/webm");
      resolve({ blob: new Blob(chunks, { type: resolvedMime }), extension, mimeType: resolvedMime });
    };

    recorder.start(250);
    const start = performance.now();

    const tick = (now: number) => {
      if (options.signal?.aborted) return;
      const elapsed = now - start;
      const state = getCardTimelineState(elapsed);
      renderWrappedFrame(ctx, summary, themeId, state.cardIndex, state.localTimeMs, width, height, images);
      options.onProgress?.(state.cardIndex, Math.min(100, Math.round((elapsed / TOTAL_DURATION_MS) * 100)));

      if (elapsed >= TOTAL_DURATION_MS) {
        if (recorder.state !== "inactive") recorder.stop();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });
}
