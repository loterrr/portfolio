import type { MetadataRoute } from "next";
import { about, profile, projects, type Project } from "./portfolio.ts";
import { getSiteUrl, isPreviewDeployment } from "./site-url.ts";
import { isDownloadUrl, repositoryAvailable, validExternalUrl, validMediaUrl } from "./urls.ts";

export const SITE_NAME = profile.name;
export const SITE_SHORT_NAME = "LOTER";
export const SITE_ALTERNATE_NAMES = [SITE_SHORT_NAME, profile.handle];

export function parsePublishedDate(value: string | null): Date | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;

  let normalized = trimmed;
  if (/^\d{4}-\d{2}$/.test(trimmed)) {
    normalized = `${trimmed}-01T00:00:00.000Z`;
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    normalized = `${trimmed}T00:00:00.000Z`;
  }

  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

export function toAbsoluteUrl(pathOrUrl: string | null | undefined, origin: string): string | undefined {
  if (!pathOrUrl) return undefined;
  if (!validMediaUrl(pathOrUrl) && !validExternalUrl(pathOrUrl)) return undefined;
  try {
    return new URL(pathOrUrl, origin).toString();
  } catch {
    return undefined;
  }
}

type SeoEnv = Record<string, string | undefined>;

export function buildRobots(env: SeoEnv = process.env): MetadataRoute.Robots {
  if (isPreviewDeployment(env)) {
    return {
      rules: {
        userAgent: "*",
        disallow: "/",
      },
    };
  }

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api/"],
    },
    sitemap: `${getSiteUrl(env).origin}/sitemap.xml`,
  };
}

export function buildSitemap(env: SeoEnv = process.env): MetadataRoute.Sitemap {
  const origin = getSiteUrl(env).origin;
  const publishedProjects = projects.filter((project) => project.status === "published");

  let latestPublished: Date | undefined;
  const projectRoutes: MetadataRoute.Sitemap = publishedProjects.map((project) => {
    const lastModified = parsePublishedDate(project.published_at);
    if (lastModified && (!latestPublished || lastModified.getTime() > latestPublished.getTime())) {
      latestPublished = lastModified;
    }
    const image = toAbsoluteUrl(project.thumbnail_url, origin);

    return {
      url: `${origin}/projects/${project.slug}`,
      ...(lastModified ? { lastModified } : {}),
      ...(image ? { images: [image] } : {}),
    };
  });

  return [
    {
      url: origin,
      ...(latestPublished ? { lastModified: latestPublished } : {}),
    },
    ...projectRoutes,
  ];
}

export function buildManifest(): MetadataRoute.Manifest {
  return {
    name: SITE_NAME,
    short_name: SITE_SHORT_NAME,
    description: profile.bio,
    start_url: "/",
    display: "standalone",
    background_color: "#0d0e12",
    theme_color: "#0d0e12",
    icons: [
      {
        src: "/icons/192",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/icons/512",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}

function applicationCategoryFor(category: string): string {
  switch (category) {
    case "Web":
      return "WebApplication";
    case "Mobile":
      return "MobileApplication";
    case "Tools":
      return "UtilitiesApplication";
    default:
      return "DeveloperApplication";
  }
}

export function buildHomeJsonLd(origin: string) {
  const baseOrigin = new URL(origin).origin;
  const sameAs = Object.values(profile.socialLinks).filter((url) => validExternalUrl(url));
  const avatar = toAbsoluteUrl(profile.avatarUrl, baseOrigin);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${baseOrigin}/#website`,
        url: baseOrigin,
        name: SITE_NAME,
        alternateName: SITE_ALTERNATE_NAMES,
        description: profile.bio,
        inLanguage: "en",
        publisher: { "@id": `${baseOrigin}/#person` },
      },
      {
        "@type": "Person",
        "@id": `${baseOrigin}/#person`,
        name: profile.name,
        alternateName: SITE_ALTERNATE_NAMES,
        url: baseOrigin,
        ...(avatar ? { image: avatar } : {}),
        jobTitle: profile.role,
        description: profile.bio,
        ...(sameAs.length > 0 ? { sameAs } : {}),
        ...(about.specializations.length > 0 ? { knowsAbout: about.specializations } : {}),
        homeLocation: {
          "@type": "Country",
          name: "Philippines",
        },
      },
      {
        "@type": "ProfilePage",
        "@id": `${baseOrigin}/#profile`,
        url: baseOrigin,
        name: profile.name,
        description: profile.bio,
        isPartOf: { "@id": `${baseOrigin}/#website` },
        mainEntity: { "@id": `${baseOrigin}/#person` },
      },
    ],
  };
}

export function buildProjectJsonLd(project: Project, origin: string) {
  const baseOrigin = new URL(origin).origin;
  const projectUrl = `${baseOrigin}/projects/${project.slug}`;
  const image = toAbsoluteUrl(project.thumbnail_url, baseOrigin);
  const operatingSystem = project.category === "Web"
    ? "Web"
    : project.tags.includes("Windows")
      ? "Windows"
      : undefined;
  const hasLiveUrl = validExternalUrl(project.live_url);
  const liveIsDownload = hasLiveUrl && isDownloadUrl(project.live_url);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "Portfolio",
            item: baseOrigin,
          },
          {
            "@type": "ListItem",
            position: 2,
            name: project.title,
            item: projectUrl,
          },
        ],
      },
      {
        "@type": "SoftwareApplication",
        "@id": `${projectUrl}#project`,
        name: project.title,
        description: project.description || project.summary,
        url: projectUrl,
        applicationCategory: applicationCategoryFor(project.category),
        author: {
          "@type": "Person",
          "@id": `${baseOrigin}/#person`,
          name: profile.name,
          url: baseOrigin,
        },
        ...(project.tech_stack.length > 0 ? { keywords: project.tech_stack } : {}),
        ...(image ? { image } : {}),
        ...(project.published_at?.trim() ? { datePublished: project.published_at.trim() } : {}),
        ...(repositoryAvailable(project) ? { codeRepository: project.repository_url } : {}),
        ...(liveIsDownload ? { downloadUrl: project.live_url } : {}),
        ...(hasLiveUrl && !liveIsDownload ? { sameAs: [project.live_url] } : {}),
        ...(operatingSystem ? { operatingSystem } : {}),
      },
    ],
  };
}

export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
