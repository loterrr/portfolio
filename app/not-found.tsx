import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Page not found",
  description: "The requested page could not be found.",
  robots: {
    index: false,
    follow: true,
  },
};

export default function NotFound() {
  return (
    <main className="not-found-page">
      <p className="not-found-code">404</p>
      <h1>Page not found</h1>
      <p className="not-found-copy">The page or project you requested does not exist or is no longer published.</p>
      <Link className="button button-primary" href="/">
        <ArrowLeft size={16} aria-hidden="true" />
        Back to portfolio
      </Link>
    </main>
  );
}
