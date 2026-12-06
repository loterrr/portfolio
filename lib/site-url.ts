const LOCAL_FALLBACK_URL = "http://127.0.0.1:3000";

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function getSiteUrl(): URL {
  const candidate =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    LOCAL_FALLBACK_URL;

  try {
    return new URL(normalizeUrl(candidate));
  } catch {
    return new URL(LOCAL_FALLBACK_URL);
  }
}
