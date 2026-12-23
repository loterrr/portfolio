import type { Metadata } from "next";
import { Suspense } from "react";
import { buildHomeJsonLd, serializeJsonLd } from "@/lib/seo";
import { getSiteUrl } from "@/lib/site-url";
import { getGithubStats } from "@/lib/server/github";
import Portfolio, { PortfolioFallback } from "./portfolio";

export const revalidate = 21600;

export const metadata: Metadata = {
  alternates: {
    canonical: "/",
  },
};

export default async function Home() {
  const githubStats = await getGithubStats();
  const homeJsonLd = serializeJsonLd(buildHomeJsonLd(getSiteUrl().origin));

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: homeJsonLd }} />
      <Suspense fallback={<PortfolioFallback githubStats={githubStats} />}>
        <Portfolio githubStats={githubStats} />
      </Suspense>
    </>
  );
}
