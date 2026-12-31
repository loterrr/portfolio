import { readFile } from "node:fs/promises";
import { join, normalize } from "node:path";
import { ImageResponse } from "next/og";
import { ApiError } from "@/lib/server/api-error";
import { interactionApi } from "@/lib/server/api";
import { renderWrappedCardElement } from "@/lib/server/wrapped-card-template";
import { DEFAULT_WRAPPED_THEME, isWrappedCardId, isWrappedThemeId } from "@/lib/wrapped-themes";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodoniFont = readFile(join(process.cwd(), "public/fonts/wrapped/bodoni-moda-400.ttf"));
const jostRegularFont = readFile(join(process.cwd(), "public/fonts/wrapped/jost-400.ttf"));
const jostMediumFont = readFile(join(process.cwd(), "public/fonts/wrapped/jost-500.ttf"));
const monoFont = readFile(join(process.cwd(), "public/fonts/wrapped/jetbrains-mono-400.ttf"));

async function readLocalImageDataUri(publicPath: string | null): Promise<string | null> {
  if (!publicPath || !publicPath.startsWith("/media/")) return null;
  const rel = normalize(publicPath.slice(1)).replace(/^(\.\.(\/|\\|$))+/, "");
  if (!rel.startsWith("media")) return null;
  const ext = rel.toLowerCase().endsWith(".jpg") || rel.toLowerCase().endsWith(".jpeg") ? "jpeg" : "png";
  try {
    const base64 = await readFile(join(process.cwd(), "public", rel), "base64");
    return `data:image/${ext};base64,${base64}`;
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
    if (summary.topBuild?.thumbnailUrl) imagePaths.add(summary.topBuild.thumbnailUrl);
    for (const p of summary.projects) {
      if (p.thumbnailUrl && imagePaths.size < 4) imagePaths.add(p.thumbnailUrl);
    }

    const [bodoniData, jost400Data, jost500Data, monoData, avatarDataUri, ...loadedImages] = await Promise.all([
      bodoniFont,
      jostRegularFont,
      jostMediumFont,
      monoFont,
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
