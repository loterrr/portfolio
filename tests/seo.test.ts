import assert from "node:assert/strict";
import test from "node:test";
import { profile, projects } from "../lib/portfolio.ts";
import {
  SITE_ALTERNATE_NAMES,
  SITE_NAME,
  SITE_SHORT_NAME,
  buildHomeJsonLd,
  buildManifest,
  buildProjectJsonLd,
  buildRobots,
  buildSitemap,
  parsePublishedDate,
  serializeJsonLd,
  toAbsoluteUrl,
} from "../lib/seo.ts";
import { getSiteUrl, isPreviewDeployment } from "../lib/site-url.ts";

test("getSiteUrl trims whitespace, applies precedence, normalizes protocol, and falls back safely", () => {
  assert.equal(
    getSiteUrl({
      NEXT_PUBLIC_SITE_URL: "  https://portfolio.example.com  ",
      VERCEL_PROJECT_PRODUCTION_URL: "prod.vercel.app",
      VERCEL_URL: "preview.vercel.app",
    }).origin,
    "https://portfolio.example.com",
  );
  assert.equal(
    getSiteUrl({
      NEXT_PUBLIC_SITE_URL: "   ",
      VERCEL_PROJECT_PRODUCTION_URL: "loter.vercel.app",
      VERCEL_URL: "preview.vercel.app",
    }).origin,
    "https://loter.vercel.app",
  );
  assert.equal(
    getSiteUrl({
      VERCEL_URL: "preview-123.vercel.app",
    }).origin,
    "https://preview-123.vercel.app",
  );
  assert.equal(
    getSiteUrl({
      NEXT_PUBLIC_SITE_URL: "http://[invalid",
    }).origin,
    "http://127.0.0.1:3000",
  );
  assert.equal(getSiteUrl({}).origin, "http://127.0.0.1:3000");

  assert.equal(isPreviewDeployment({ VERCEL_ENV: "preview" }), true);
  assert.equal(isPreviewDeployment({ VERCEL_ENV: "production" }), false);
  assert.equal(isPreviewDeployment({}), false);
});

test("buildRobots enforces production allow/disallow rules and blocks preview deployments", () => {
  const prod = buildRobots({
    NEXT_PUBLIC_SITE_URL: "https://loter.example.com",
    VERCEL_ENV: "production",
  });
  assert.deepEqual(prod.rules, {
    userAgent: "*",
    allow: "/",
    disallow: ["/admin", "/api/"],
  });
  assert.equal(prod.sitemap, "https://loter.example.com/sitemap.xml");
  assert.equal(JSON.stringify(prod).includes("/documents"), false);

  const preview = buildRobots({
    VERCEL_URL: "loter-preview.vercel.app",
    VERCEL_ENV: "preview",
  });
  assert.deepEqual(preview.rules, {
    userAgent: "*",
    disallow: "/",
  });
  assert.equal(preview.sitemap, undefined);
});

test("parsePublishedDate and toAbsoluteUrl handle valid inputs without fabricating dates", () => {
  assert.equal(parsePublishedDate(null), undefined);
  assert.equal(parsePublishedDate("   "), undefined);
  assert.equal(parsePublishedDate("not-a-date"), undefined);
  assert.equal(parsePublishedDate("2026-12")?.toISOString(), "2026-12-01T00:00:00.000Z");
  assert.equal(parsePublishedDate("2026-10-17")?.toISOString(), "2026-10-17T00:00:00.000Z");

  assert.equal(toAbsoluteUrl("/media/test.png", "https://loter.example.com"), "https://loter.example.com/media/test.png");
  assert.equal(toAbsoluteUrl("https://cdn.example.com/a.png", "https://loter.example.com"), "https://cdn.example.com/a.png");
  assert.equal(toAbsoluteUrl("//evil.example/a.png", "https://loter.example.com"), undefined);
  assert.equal(toAbsoluteUrl("javascript:alert(1)", "https://loter.example.com"), undefined);
  assert.equal(toAbsoluteUrl(null, "https://loter.example.com"), undefined);
});

test("buildSitemap emits only absolute canonical URLs for home and published projects", () => {
  const origin = "https://loter.example.com";
  const sitemap = buildSitemap({ NEXT_PUBLIC_SITE_URL: origin });
  const published = projects.filter((project) => project.status === "published");
  const drafts = projects.filter((project) => project.status !== "published");

  assert.equal(sitemap.length, published.length + 1);
  assert.equal(sitemap[0]?.url, origin);
  assert.ok(sitemap[0]?.lastModified instanceof Date);

  for (const entry of sitemap) {
    assert.ok(entry.url.startsWith(`${origin}`), `Expected absolute URL: ${entry.url}`);
    assert.notEqual(entry.url, `${origin}/projects`);
    if (entry.images) {
      for (const img of entry.images) {
        assert.ok(img.startsWith("https://"), `Expected absolute image URL: ${img}`);
      }
    }
  }

  for (const draft of drafts) {
    assert.equal(sitemap.some((entry) => entry.url === `${origin}/projects/${draft.slug}`), false);
  }

  const undatedProject = published.find((project) => !project.published_at);
  if (undatedProject) {
    const entry = sitemap.find((item) => item.url === `${origin}/projects/${undatedProject.slug}`);
    assert.equal(entry?.lastModified, undefined);
  }
});

test("buildManifest matches agreed brand names and raster icon paths", () => {
  const manifest = buildManifest();
  assert.equal(manifest.name, SITE_NAME);
  assert.equal(manifest.short_name, SITE_SHORT_NAME);
  assert.equal(manifest.start_url, "/");
  assert.equal(manifest.display, "standalone");
  assert.deepEqual(manifest.icons, [
    { src: "/icons/192", sizes: "192x192", type: "image/png" },
    { src: "/icons/512", sizes: "512x512", type: "image/png" },
  ]);
});

test("buildHomeJsonLd emits WebSite, Person without email, and ProfilePage", () => {
  const jsonLd = buildHomeJsonLd("https://loter.example.com");
  assert.equal(jsonLd["@context"], "https://schema.org");

  const types = jsonLd["@graph"].map((node) => node["@type"]);
  assert.deepEqual(types, ["WebSite", "Person", "ProfilePage"]);

  const website = jsonLd["@graph"][0];
  assert.equal(website.name, SITE_NAME);
  assert.deepEqual(website.alternateName, SITE_ALTERNATE_NAMES);

  const person = jsonLd["@graph"][1] as Record<string, unknown>;
  assert.equal(person.name, profile.name);
  assert.equal("email" in person, false);
  assert.equal(JSON.stringify(jsonLd).includes(profile.email), false);
});

test("buildProjectJsonLd syncs project fields, omits private repos, and escapes script injection", () => {
  const origin = "https://loter.example.com";
  const webProject = projects.find((project) => project.slug === "tiny-farm");
  assert.ok(webProject);
  const webJsonLd = buildProjectJsonLd(webProject, origin);
  assert.deepEqual(webJsonLd["@graph"].map((node) => node["@type"]), ["BreadcrumbList", "SoftwareApplication"]);

  const app = webJsonLd["@graph"][1] as Record<string, unknown>;
  assert.equal(app.applicationCategory, "WebApplication");
  assert.equal(app.operatingSystem, "Web");
  assert.equal("downloadUrl" in app, false);
  assert.deepEqual(app.sameAs, [webProject.live_url]);

  const privateProject = {
    ...webProject,
    repository_url: "https://github.com/loterrr/private-repo",
    repository_visibility: "private" as const,
  };
  const privateJsonLd = buildProjectJsonLd(privateProject, origin);
  assert.equal("codeRepository" in (privateJsonLd["@graph"][1] as Record<string, unknown>), false);

  const windowsTool = projects.find((project) => project.slug === "alt-tab-wheel");
  if (windowsTool) {
    const toolJsonLd = buildProjectJsonLd(windowsTool, origin);
    const toolApp = toolJsonLd["@graph"][1] as Record<string, unknown>;
    assert.equal(toolApp.applicationCategory, "UtilitiesApplication");
    assert.equal(toolApp.operatingSystem, "Windows");
    assert.equal(toolApp.downloadUrl, windowsTool.live_url);
  }

  const escaped = serializeJsonLd({ text: "</script>\u2028\u2029" });
  assert.equal(escaped.includes("<"), false);
  assert.equal(escaped.includes("\u2028"), false);
  assert.equal(escaped.includes("\u2029"), false);
  assert.equal(escaped.includes("\\u003c/script>"), true);
  assert.deepEqual(JSON.parse(escaped), { text: "</script>\u2028\u2029" });
});
