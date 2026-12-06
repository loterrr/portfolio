import type { MetadataRoute } from "next";
import { projects } from "@/lib/portfolio";
import { getSiteUrl } from "@/lib/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getSiteUrl().origin;

  const projectRoutes: MetadataRoute.Sitemap = projects
    .filter((project) => project.status === "published")
    .map((project) => ({
      url: `${baseUrl}/projects/${project.slug}`,
      changeFrequency: "monthly",
      priority: 0.8,
    }));

  return [
    {
      url: baseUrl,
      changeFrequency: "monthly",
      priority: 1,
    },
    ...projectRoutes,
  ];
}
