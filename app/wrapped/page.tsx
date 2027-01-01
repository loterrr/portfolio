import type { Metadata } from "next";
import { interactionApi } from "@/lib/server/api";
import { DEFAULT_WRAPPED_THEME, isWrappedThemeId } from "@/lib/wrapped-themes";
import WrappedPublicViewer from "./wrapped-public-viewer";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Portfolio Wrapped",
  description: "Annual editorial recap of shipped builds, code rhythm, and portfolio reach.",
};

export default async function PublicWrappedPage({
  searchParams,
}: {
  searchParams: Promise<{ theme?: string }>;
}) {
  const { theme } = await searchParams;
  const year = new Date().getUTCFullYear();
  const initialTheme = theme && isWrappedThemeId(theme) ? theme : DEFAULT_WRAPPED_THEME;
  const summary = await interactionApi.buildPublicWrappedSummary(year);

  return <WrappedPublicViewer summary={summary} initialTheme={initialTheme} />;
}
