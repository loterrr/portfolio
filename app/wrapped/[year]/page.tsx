import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { interactionApi } from "@/lib/server/api";
import { DEFAULT_WRAPPED_THEME, isWrappedThemeId } from "@/lib/wrapped-themes";
import WrappedPublicViewer from "../wrapped-public-viewer";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ year: string }>;
}): Promise<Metadata> {
  const { year } = await params;
  return {
    title: `${year} Portfolio Wrapped`,
    description: `${year} annual editorial recap of shipped builds, code rhythm, and portfolio reach.`,
  };
}

export default async function PublicWrappedYearPage({
  params,
  searchParams,
}: {
  params: Promise<{ year: string }>;
  searchParams: Promise<{ theme?: string }>;
}) {
  const { year: rawYear } = await params;
  const { theme } = await searchParams;
  const currentYear = new Date().getUTCFullYear();
  const year = Number(rawYear);

  if (!Number.isInteger(year) || year < 2020 || year > currentYear + 1) {
    notFound();
  }

  const initialTheme = theme && isWrappedThemeId(theme) ? theme : DEFAULT_WRAPPED_THEME;
  const summary = await interactionApi.buildPublicWrappedSummary(year);

  return <WrappedPublicViewer summary={summary} initialTheme={initialTheme} />;
}
