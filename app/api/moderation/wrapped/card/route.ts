import { readFile } from "node:fs/promises";
import { join, resolve, sep } from "node:path";
import { ImageResponse } from "next/og";
import { ApiError } from "@/lib/server/api-error";
import { interactionApi } from "@/lib/server/api";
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
    ]).catch((error) => {
      fontsPromise = null;
      throw error;
    });
  }
  return fontsPromise;
}

const mediaRoot = resolve(process.cwd(), "public", "media");

async function readLocalImageDataUri(publicPath: string | null): Promise<string | null> {
  if (!publicPath || !publicPath.startsWith("/media/")) return null;
  const resolved = resolve(mediaRoot, publicPath.slice("/media/".length));
  if (!resolved.startsWith(mediaRoot + sep)) return null;
  const lower = resolved.toLowerCase();
  const ext =
    lower.endsWith(".jpg") || lower.endsWith(".jpeg")
      ? "jpeg"
      : lower.endsWith(".webp")
        ? "webp"
        : "png";
  try {
    const base64 = await readFile(resolved, "base64");
    return `data:image/${ext};base64,${base64}`;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  let requestedCard = "cover";
  try {
    interactionApi.requireAdminRequest(request);
    const params = new URL(request.url).searchParams;
    const rawCard = params.get("card") ?? "cover";
    requestedCard = rawCard;
    if (!isWrappedCardId(rawCard)) {
      return Response.json({ error: "Invalid card ID." }, { status: 400, headers: { "Cache-Control": "no-store" } });
    }
    const rawTheme = params.get("theme") ?? DEFAULT_WRAPPED_THEME;
    const themeId = isWrappedThemeId(rawTheme) ? rawTheme : DEFAULT_WRAPPED_THEME;

    const summary = await interactionApi.buildWrappedSummaryForRequest(request);

    const needsAvatar = rawCard === "cover" || rawCard === "summary";
    const imagePaths = new Set<string>();
    if (rawCard === "likes" && summary.topBuild?.thumbnailUrl) {
      imagePaths.add(summary.topBuild.thumbnailUrl);
    } else if (rawCard === "builds") {
      for (const p of summary.projects) {
        if (p.thumbnailUrl && imagePaths.size < 3) imagePaths.add(p.thumbnailUrl);
      }
    }

    const [[bodoniData, jost400Data, jost500Data, monoData], avatarDataUri, ...loadedImages] = await Promise.all([
      loadFonts(),
      needsAvatar ? readLocalImageDataUri(summary.profile.avatarUrl) : Promise.resolve(null),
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
    if (!(error instanceof ApiError)) {
      console.error("[wrapped/card] render failed", { card: requestedCard, error });
    }
    const status = error instanceof ApiError ? error.status : 503;
    const message = error instanceof ApiError ? error.message : "Unable to render card.";
    return Response.json(
      { error: message },
      { status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } },
    );
  }
}
