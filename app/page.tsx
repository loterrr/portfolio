import { Suspense } from "react";
import Portfolio, { PortfolioFallback } from "./portfolio";

export default function Home() {
  return (
    <Suspense fallback={<PortfolioFallback />}>
      <Portfolio githubStats={null} />
    </Suspense>
  );
}
