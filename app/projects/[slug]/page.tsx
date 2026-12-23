import type { Metadata, ResolvingMetadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { profile, projects } from "@/lib/portfolio";
import { buildProjectJsonLd, serializeJsonLd } from "@/lib/seo";
import { getSiteUrl } from "@/lib/site-url";
import ProjectReelPage, { ProjectReelFallback } from "../reel-page";

export const dynamicParams = false;

export function generateStaticParams() {
  return projects.filter((item) => item.status === "published").map((item) => ({ slug: item.slug }));
}

export async function generateMetadata(
  { params }: { params: Promise<{ slug: string }> },
  parent: ResolvingMetadata,
): Promise<Metadata> {
  const { slug } = await params;
  const project = projects.find((item) => item.slug === slug && item.status === "published");
  if (!project) return { title: "Project not found" };

  const parentMetadata = await parent;
  const title = `${project.title} | ${profile.name}`;
  const ogImages = project.thumbnail_url
    ? [{ url: project.thumbnail_url, alt: `${project.title} preview` }]
    : parentMetadata.openGraph?.images;
  const twitterImages = project.thumbnail_url
    ? [project.thumbnail_url]
    : parentMetadata.twitter?.images;

  return {
    title: project.title,
    description: project.summary,
    alternates: { canonical: `/projects/${project.slug}` },
    openGraph: {
      type: "article",
      title,
      description: project.summary,
      url: `/projects/${project.slug}`,
      ...(ogImages ? { images: ogImages } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: project.summary,
      ...(twitterImages ? { images: twitterImages } : {}),
    },
  };
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = projects.find((item) => item.slug === slug && item.status === "published");
  if (!project) notFound();
  const projectJsonLd = serializeJsonLd(buildProjectJsonLd(project, getSiteUrl().origin));
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: projectJsonLd }} />
      <Suspense fallback={<ProjectReelFallback selected={project} />}><ProjectReelPage selected={project} /></Suspense>
    </>
  );
}
