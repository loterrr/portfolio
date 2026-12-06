import type { Metadata } from "next";
import localFont from "next/font/local";
import { Analytics } from "@vercel/analytics/next";
import { profile } from "@/lib/portfolio";
import { getSiteUrl } from "@/lib/site-url";
import "./globals.css";

const geist = localFont({ src: "../public/fonts/geist-latin.woff2", variable: "--font-geist", display: "swap", weight: "100 900" });
const editorial = localFont({ src: "../public/fonts/instrument-serif-latin.ttf", variable: "--font-editorial", display: "swap", weight: "400", preload: false });
const siteDescription = "Junior full-stack web developer building full-stack web applications, mobile apps, and offline AI systems.";

export const metadata: Metadata = {
  metadataBase: getSiteUrl(),
  title: {
    default: profile.name,
    template: `%s | ${profile.name}`,
  },
  description: siteDescription,
  openGraph: {
    type: "website",
    siteName: profile.name,
    title: profile.name,
    description: siteDescription,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: profile.name,
    description: siteDescription,
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${geist.variable} ${editorial.variable}`} data-scroll-behavior="smooth">
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
