export type VisitLocation = {
  city: string;
  province: string;
  country: string;
};

const BOT_PATTERN =
  /bot|crawl|spider|slurp|headless|lighthouse|pingdom|uptime|vercel-screenshot|facebookexternalhit|twitterbot|linkedinbot|whatsapp/i;

const PH_REGION_MAP: Record<string, string> = {
  "00": "Metro Manila",
  "01": "Ilocos Region",
  "02": "Cagayan Valley",
  "03": "Central Luzon",
  "05": "Bicol Region",
  "06": "Western Visayas",
  "07": "Central Visayas",
  "08": "Eastern Visayas",
  "09": "Zamboanga Peninsula",
  "10": "Northern Mindanao",
  "11": "Davao Region",
  "12": "SOCCSKSARGEN",
  "13": "Caraga",
  "14": "BARMM",
  "15": "CAR",
  "40": "CALABARZON",
  "41": "MIMAROPA",
  ISA: "Isabela",
  CAG: "Cagayan",
  BUL: "Bulacan",
  CAV: "Cavite",
  LAG: "Laguna",
  RIZ: "Rizal",
  BTG: "Batangas",
  PAM: "Pampanga",
  CEB: "Cebu",
  DAS: "Davao del Sur",
  ILI: "Iloilo",
  BEN: "Benguet",
  PAN: "Pangasinan",
  NUE: "Nueva Ecija",
  NUV: "Nueva Vizcaya",
  QUE: "Quezon",
  TAR: "Tarlac",
  ALB: "Albay",
  NEC: "Negros Occidental",
  LEY: "Leyte",
  ZMB: "Zambales",
};

const regionDisplayNames = new Intl.DisplayNames(["en"], { type: "region" });

export function isLikelyBot(request: Request): boolean {
  const ua = request.headers.get("user-agent") ?? "";
  return BOT_PATTERN.test(ua);
}

function cleanHeader(value: string | null, decode = false): string {
  if (!value) return "";
  let text = value;
  if (decode) {
    try {
      text = decodeURIComponent(value);
    } catch {
      text = value;
    }
  }
  return text.replace(/[\u0000-\u001F\u007F]/g, "").replace(/\s+/g, " ").trim().slice(0, 80);
}

function countryName(code: string): string {
  if (/^[A-Za-z]{2}$/.test(code)) {
    try {
      return regionDisplayNames.of(code.toUpperCase()) ?? code.toUpperCase();
    } catch {
      return code.toUpperCase();
    }
  }
  return code;
}

function provinceName(countryCode: string, regionCode: string): string {
  if (countryCode.toUpperCase() === "PH") {
    const mapped = PH_REGION_MAP[regionCode.toUpperCase()];
    if (mapped) return mapped;
  }
  return regionCode;
}

function isLoopbackHost(request: Request): boolean {
  const hostHeader = request.headers.get("host");
  if (hostHeader) {
    const hostname = hostHeader.split(":")[0]?.toLowerCase() ?? "";
    if (["localhost", "127.0.0.1", "[::1]", "::1"].includes(hostname)) return true;
  }
  try {
    const hostname = new URL(request.url).hostname.toLowerCase();
    return ["localhost", "127.0.0.1", "[::1]", "::1"].includes(hostname);
  } catch {
    return false;
  }
}

export function extractVisitLocation(request: Request): VisitLocation {
  const rawCountry = cleanHeader(request.headers.get("x-vercel-ip-country") ?? request.headers.get("cf-ipcountry"));
  const rawRegion = cleanHeader(
    request.headers.get("x-vercel-ip-country-region") ?? request.headers.get("cf-region"),
    true,
  );
  const rawCity = cleanHeader(request.headers.get("x-vercel-ip-city") ?? request.headers.get("cf-ipcity"), true);

  if (!rawCountry && !rawRegion && !rawCity && isLoopbackHost(request)) {
    return { city: "Local", province: "Local", country: "Local" };
  }

  return {
    city: rawCity || "Unknown",
    province: rawRegion ? provinceName(rawCountry, rawRegion) : "Unknown",
    country: rawCountry ? countryName(rawCountry) : "Unknown",
  };
}
