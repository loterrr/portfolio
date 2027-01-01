import { ensureWrappedCanvasFonts, preloadWrappedImages, renderWrappedTimelineFrame } from "./wrapped-canvas.ts";
import { CARD_DURATION_MS, VIDEO_FPS, getTotalDurationMs } from "./wrapped-timeline.ts";
import { WRAPPED_CARD_IDS, type WrappedCardId, type WrappedSummary, type WrappedThemeId } from "./wrapped-types.ts";

export type WrappedVideoEngine = "webcodecs" | "mediarecorder";

export type WrappedVideoResult = {
  blob: Blob;
  extension: "mp4" | "webm";
  mimeType: string;
  engine: WrappedVideoEngine;
  fps: 60;
};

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

function isAbortError(err: unknown, signal?: AbortSignal): boolean {
  return Boolean(signal?.aborted) || (err instanceof DOMException && err.name === "AbortError") || (err as Error)?.name === "AbortError";
}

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

async function exportWithWebCodecs(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  summary: WrappedSummary,
  themeId: WrappedThemeId,
  images: Map<string, HTMLImageElement>,
  options: {
    signal?: AbortSignal;
    cardIds?: ReadonlyArray<WrappedCardId>;
    onProgress?: (cardIndex: number, pct: number) => void;
    onMode?: (engine: WrappedVideoEngine) => void;
  },
): Promise<WrappedVideoResult | null> {
  if (typeof VideoEncoder === "undefined") return null;

  const cardIds = options.cardIds && options.cardIds.length > 0 ? options.cardIds : WRAPPED_CARD_IDS;
  const totalDurationMs = getTotalDurationMs(cardIds.length);
  const width = canvas.width;
  const height = canvas.height;
  const bitrate = 10_000_000;

  let mb: typeof import("mediabunny");
  try {
    mb = await import("mediabunny");
  } catch {
    return null;
  }

  let supported = false;
  try {
    supported = await mb.canEncodeVideo("avc", {
      width,
      height,
      bitrate,
      frameRate: VIDEO_FPS,
    });
  } catch {
    return null;
  }
  if (!supported) return null;

  options.onMode?.("webcodecs");

  const target = new mb.BufferTarget();
  const output = new mb.Output({
    format: new mb.Mp4OutputFormat({ fastStart: "in-memory" }),
    target,
  });
  const videoSource = new mb.CanvasSource(canvas, {
    codec: "avc",
    bitrate,
    keyFrameInterval: 1.5,
  });
  output.addVideoTrack(videoSource, { frameRate: VIDEO_FPS });

  const totalFrames = Math.round((totalDurationMs / 1000) * VIDEO_FPS);
  const frameDurationSec = 1 / VIDEO_FPS;
  const lastCardIndex = cardIds.length - 1;

  await output.start();

  try {
    for (let i = 0; i < totalFrames; i++) {
      if (options.signal?.aborted) {
        await output.cancel().catch(() => undefined);
        throw new DOMException("Export cancelled", "AbortError");
      }

      const elapsedMs = (i / VIDEO_FPS) * 1000;
      renderWrappedTimelineFrame(ctx, summary, themeId, elapsedMs, width, height, images, {
        loopSeam: false,
        cardIds,
      });
      await videoSource.add(i * frameDurationSec, frameDurationSec);

      if (i % 15 === 0 || i === totalFrames - 1) {
        const cardIndex = Math.min(lastCardIndex, Math.floor(elapsedMs / CARD_DURATION_MS));
        const pct = Math.min(100, Math.round(((i + 1) / totalFrames) * 100));
        options.onProgress?.(cardIndex, pct);
        await yieldToMainThread();
      }
    }

    await output.finalize();
  } catch (err) {
    if (isAbortError(err, options.signal)) {
      throw new DOMException("Export cancelled", "AbortError");
    }
    await output.cancel().catch(() => undefined);
    throw err;
  }

  if (!target.buffer) {
    throw new Error("MP4 encoder produced an empty file.");
  }

  return {
    blob: new Blob([target.buffer], { type: "video/mp4" }),
    extension: "mp4",
    mimeType: "video/mp4",
    engine: "webcodecs",
    fps: 60,
  };
}

function exportWithMediaRecorder(
  canvas: HTMLCanvasElement,
  ctx: CanvasRenderingContext2D,
  summary: WrappedSummary,
  themeId: WrappedThemeId,
  images: Map<string, HTMLImageElement>,
  options: {
    signal?: AbortSignal;
    cardIds?: ReadonlyArray<WrappedCardId>;
    onProgress?: (cardIndex: number, pct: number) => void;
    onMode?: (engine: WrappedVideoEngine) => void;
  },
): Promise<WrappedVideoResult> {
  options.onMode?.("mediarecorder");
  const cardIds = options.cardIds && options.cardIds.length > 0 ? options.cardIds : WRAPPED_CARD_IDS;
  const totalDurationMs = getTotalDurationMs(cardIds.length);
  const { mimeType, extension } = pickRecorderMimeType();
  const width = canvas.width;
  const height = canvas.height;
  const lastCardIndex = cardIds.length - 1;

  // Draw frame 0 before recording starts so the stream opens with first card
  renderWrappedTimelineFrame(ctx, summary, themeId, 0, width, height, images, {
    loopSeam: false,
    cardIds,
  });

  const stream = canvas.captureStream(VIDEO_FPS);
  const recorder = mimeType
    ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 10_000_000 })
    : new MediaRecorder(stream);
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
      resolve({
        blob: new Blob(chunks, { type: resolvedMime }),
        extension,
        mimeType: resolvedMime,
        engine: "mediarecorder",
        fps: 60,
      });
    };

    recorder.start(250);
    const start = performance.now();

    const tick = (now: number) => {
      if (options.signal?.aborted) return;
      const elapsed = Math.min(totalDurationMs, now - start);
      renderWrappedTimelineFrame(ctx, summary, themeId, elapsed, width, height, images, {
        loopSeam: false,
        cardIds,
      });
      const cardIndex = Math.min(lastCardIndex, Math.floor(elapsed / CARD_DURATION_MS));
      options.onProgress?.(cardIndex, Math.min(100, Math.round((elapsed / totalDurationMs) * 100)));

      if (elapsed >= totalDurationMs) {
        if (recorder.state !== "inactive") recorder.stop();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });
}

export async function exportWrappedVideo(
  summary: WrappedSummary,
  themeId: WrappedThemeId,
  options: {
    signal?: AbortSignal;
    cardIds?: ReadonlyArray<WrappedCardId>;
    onProgress?: (cardIndex: number, pct: number) => void;
    onMode?: (engine: WrappedVideoEngine) => void;
  } = {},
): Promise<WrappedVideoResult> {
  if (typeof document === "undefined") {
    throw new Error("Video export requires a browser environment.");
  }

  await ensureWrappedCanvasFonts();
  const images = await preloadWrappedImages(summary);

  const width = 1080;
  const height = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Unable to create 2D canvas context.");

  if (options.signal?.aborted) {
    throw new DOMException("Export cancelled", "AbortError");
  }

  try {
    const webCodecsResult = await exportWithWebCodecs(canvas, ctx, summary, themeId, images, options);
    if (webCodecsResult) return webCodecsResult;
  } catch (err) {
    if (isAbortError(err, options.signal)) throw err;
    // Fall back to real-time 60fps MediaRecorder when WebCodecs fails at runtime
  }

  return exportWithMediaRecorder(canvas, ctx, summary, themeId, images, options);
}
