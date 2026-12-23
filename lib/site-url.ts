const LOCAL_FALLBACK_URL = "http://127.0.0.1:3000";

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

type SiteEnv = Record<string, string | undefined>;

export function isPreviewDeployment(env: SiteEnv = process.env): boolean {
  return env.VERCEL_ENV === "preview";
}

export function getSiteUrl(env: SiteEnv = process.env): URL {
  const candidates = [
    env.NEXT_PUBLIC_SITE_URL,
    env.VERCEL_PROJECT_PRODUCTION_URL,
    env.VERCEL_URL,
    LOCAL_FALLBACK_URL,
  ];
  const candidate = candidates.map((value) => value?.trim()).find(Boolean) ?? LOCAL_FALLBACK_URL;

  try {
    return new URL(normalizeUrl(candidate));
  } catch {
    return new URL(LOCAL_FALLBACK_URL);
  }
}
