import { readFile } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import { ImageResponse } from "next/og";
import { ApiError } from "@/lib/server/api-error";
import { interactionApi } from "@/lib/server/api";
import { detectImageMimeType } from "@/lib/server/image-mime";
import { renderWrappedCardElement } from "@/lib/server/wrapped-card-template";
import { DEFAULT_WRAPPED_THEME, isWrappedCardId, isWrappedThemeId } from "@/lib/wrapped-themes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let fontsPromise: Promise<[Buffer, Buffer, Buffer, Buffer]> | null = null;
function loadFonts() {
  if (!fontsPromise) {
    const dir = join(process.cwd(), "public", "fonts", "wrapped");
    fontsPromise = Promise.all([
      readFile(join(dir, "bodoni-moda-400.ttf")),
      readFile(join(dir, "jost-400.ttf")),
      readFile(join(dir, "jost-500.ttf")),
      readFile(join(dir, "jetbrains-mono-400.ttf")),
    ]);
  }
  return fontsPromise;
}

const mediaRoot = resolve(process.cwd(), "public", "media");

async function readLocalImageDataUri(publicPath: string | null): Promise<string | null> {
  if (!publicPath || !publicPath.startsWith("/media/")) return null;
  const resolved = resolve(mediaRoot, publicPath.slice("/media/".length));
  if (!resolved.startsWith(mediaRoot + sep)) return null;
  try {
    const bytes = await readFile(resolved);
    const mime = detectImageMimeType(bytes, resolved);
    return `data:${mime};base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  try {
    interactionApi.requireAdminRequest(request);
    const params = new URL(request.url).searchParams;
    const rawCard = params.get("card") ?? "cover";
    if (!isWrappedCardId(rawCard)) {
      return Response.json({ error: "Invalid card ID." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    }
    const rawTheme = params.get("theme") ?? DEFAULT_WRAPPED_THEME;
    const themeId = isWrappedThemeId(rawTheme) ? rawTheme : DEFAULT_WRAPPED_THEME;

    const summary = await interactionApi.buildWrappedSummaryForRequest(request);

    const imagePaths = new Set<string>();
    if (summary.spotlightBuild?.thumbnailUrl) imagePaths.add(summary.spotlightBuild.thumbnailUrl);
    if (summary.topBuild?.thumbnailUrl) imagePaths.add(summary.topBuild.thumbnailUrl);
    for (const p of summary.projects) {
      if (p.thumbnailUrl && imagePaths.size < 5) imagePaths.add(p.thumbnailUrl);
    }

    const [[bodoniData, jost400Data, jost500Data, monoData], avatarDataUri, ...loadedImages] = await Promise.all([
      loadFonts(),
      readLocalImageDataUri(summary.profile.avatarUrl),
      ...[...imagePaths].map(async (path) => [path, await readLocalImageDataUri(path)] as const),
    ]);

    const projectImages: Record<string, string> = {};
    for (const [path, uri] of loadedImages) {
      if (uri) projectImages[path] = uri;
    }

    const element = renderWrappedCardElement(summary, rawCard, themeId, { avatarDataUri, projectImages });

    return new ImageResponse(element, {
      width: 1080,
      height: 1920,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
      fonts: [
        { name: "Bodoni Moda", data: bodoniData, style: "normal", weight: 400 },
        { name: "Jost", data: jost400Data, style: "normal", weight: 400 },
        { name: "Jost", data: jost500Data, style: "normal", weight: 500 },
        { name: "JetBrains Mono", data: monoData, style: "normal", weight: 400 },
      ],
    });
  } catch (error) {
    const status = error instanceof ApiError ? error.status : 503;
    const message = error instanceof ApiError ? error.message : "Unable to render card.";
    return Response.json(
      { error: message },
      { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
    );
  }
}
