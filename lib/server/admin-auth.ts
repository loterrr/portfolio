import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE_NAME = "loter_admin";
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 12;
export const MIN_ADMIN_PATH_LENGTH = 16;
export const MIN_ADMIN_PASSWORD_LENGTH = 12;

const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "projects",
  "icons",
  "robots.txt",
  "sitemap.xml",
  "manifest.webmanifest",
  "opengraph-image",
  "apple-icon",
  "icon.svg",
]);

export type AdminConfig = {
  path: string;
  password: string;
  signingKey: Buffer;
};

export function readAdminConfig(env: Record<string, string | undefined> = process.env): AdminConfig | null {
  const path = env.ADMIN_PATH?.trim() ?? "";
  const password = env.ADMIN_PASSWORD ?? "";

  if (path.length < MIN_ADMIN_PATH_LENGTH || path.length > 128) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(path)) return null;
  if (RESERVED_SLUGS.has(path.toLowerCase())) return null;
  if (password.length < MIN_ADMIN_PASSWORD_LENGTH || password.length > 256) return null;

  const secretInput = env.ADMIN_SESSION_SECRET
    ? `${env.ADMIN_SESSION_SECRET}\0${password}`
    : `${password}\0${path}`;
  const signingKey = createHmac("sha256", "loter-admin-session-key-v1").update(secretInput).digest();

  return { path, password, signingKey };
}

function safeEqualString(a: string, b: string): boolean {
  const hashA = createHash("sha256").update(a).digest();
  const hashB = createHash("sha256").update(b).digest();
  return timingSafeEqual(hashA, hashB);
}

export function verifyAdminPath(candidate: string, config: AdminConfig | null): boolean {
  return Boolean(config && candidate && safeEqualString(candidate, config.path));
}

export function verifyAdminPassword(candidate: string, config: AdminConfig | null): boolean {
  return Boolean(config && candidate && safeEqualString(candidate, config.password));
}

export function createAdminSessionToken(config: AdminConfig, nowMs = Date.now()): string {
  const issuedAt = Math.floor(nowMs / 1000);
  const expiresAt = issuedAt + ADMIN_SESSION_TTL_SECONDS;
  const nonce = randomBytes(16).toString("base64url");
  const payload = `v1.${issuedAt}.${expiresAt}.${nonce}`;
  const sig = createHmac("sha256", config.signingKey).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyAdminSessionToken(
  token: string | undefined,
  config: AdminConfig | null,
  nowMs = Date.now(),
): boolean {
  if (!token || !config) return false;
  const parts = token.split(".");
  if (parts.length !== 5) return false;

  const [version, issuedStr, expiresStr, nonce, sig] = parts;
  if (
    version !== "v1" ||
    !/^[1-9]\d{8,11}$/.test(issuedStr) ||
    !/^[1-9]\d{8,11}$/.test(expiresStr) ||
    !/^[A-Za-z0-9_-]{16,64}$/.test(nonce) ||
    !sig
  ) {
    return false;
  }

  const nowSec = Math.floor(nowMs / 1000);
  const issuedAt = Number(issuedStr);
  const expiresAt = Number(expiresStr);
  if (expiresAt <= nowSec || issuedAt > nowSec + 60 || expiresAt - issuedAt > ADMIN_SESSION_TTL_SECONDS + 60) {
    return false;
  }

  const payload = `${version}.${issuedStr}.${expiresStr}.${nonce}`;
  const expectedSig = createHmac("sha256", config.signingKey).update(payload).digest("base64url");
  return safeEqualString(sig, expectedSig);
}

export function extractCookie(request: Request, name: string): string {
  return (
    request.headers
      .get("cookie")
      ?.split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${name}=`))
      ?.slice(name.length + 1) ?? ""
  );
}

export function isHttpsRequest(request: Request): boolean {
  return new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https";
}

export function buildAdminSessionCookie(token: string, isHttps: boolean): string {
  const secure = isHttps ? "; Secure" : "";
  return `${ADMIN_COOKIE_NAME}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${ADMIN_SESSION_TTL_SECONDS}${secure}`;
}

export function buildClearAdminCookie(isHttps: boolean): string {
  const secure = isHttps ? "; Secure" : "";
  return `${ADMIN_COOKIE_NAME}=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0${secure}`;
}

export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  return realIp || "local";
}

type RateEntry = { windowStart: number; count: number };

export function createLoginRateLimiter(windowMs = 15 * 60_000, maxPerIp = 5, maxGlobal = 25) {
  const entries = new Map<string, RateEntry>();
  const globalKey = "__global__";

  function activeCount(key: string, nowMs: number): number {
    const entry = entries.get(key);
    if (!entry) return 0;
    if (nowMs - entry.windowStart >= windowMs) {
      entries.delete(key);
      return 0;
    }
    return entry.count;
  }

  function increment(key: string, nowMs: number) {
    const entry = entries.get(key);
    if (!entry || nowMs - entry.windowStart >= windowMs) {
      if (entries.size >= 500 && !entries.has(key)) {
        for (const [k, v] of entries) {
          if (k !== globalKey && nowMs - v.windowStart >= windowMs) entries.delete(k);
        }
        if (entries.size >= 500) {
          const oldestKey = entries.keys().next().value;
          if (oldestKey && oldestKey !== globalKey) entries.delete(oldestKey);
        }
      }
      entries.set(key, { windowStart: nowMs, count: 1 });
      return;
    }
    entry.count += 1;
  }

  return {
    isBlocked(key: string, nowMs = Date.now()): boolean {
      return activeCount(key, nowMs) >= maxPerIp || activeCount(globalKey, nowMs) >= maxGlobal;
    },
    recordFailure(key: string, nowMs = Date.now()): void {
      increment(key, nowMs);
      increment(globalKey, nowMs);
    },
    reset(key: string): void {
      entries.delete(key);
    },
  };
}
