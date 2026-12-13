import { Suspense } from "react";
import { getGithubStats } from "@/lib/server/github";
import Portfolio, { PortfolioFallback } from "./portfolio";

export const revalidate = 21600;

export default async function Home() {
  const githubStats = await getGithubStats();
  return (
    <Suspense fallback={<PortfolioFallback githubStats={githubStats} />}>
      <Portfolio githubStats={githubStats} />
    </Suspense>
  );
}
