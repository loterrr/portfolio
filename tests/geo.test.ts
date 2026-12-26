import assert from "node:assert/strict";
import test from "node:test";
import { extractVisitLocation, isLikelyBot } from "../lib/server/geo.ts";

test("extractVisitLocation parses Vercel geo headers and maps PH regions", () => {
  const req = new Request("https://loter.example.com/api/interactions", {
    headers: {
      "x-vercel-ip-country": "PH",
      "x-vercel-ip-country-region": "ISA",
      "x-vercel-ip-city": "Cauayan%20City",
    },
  });
  assert.deepEqual(extractVisitLocation(req), {
    city: "Cauayan City",
    province: "Isabela",
    country: "Philippines",
  });

  const metro = new Request("https://loter.example.com/api/interactions", {
    headers: {
      "x-vercel-ip-country": "PH",
      "x-vercel-ip-country-region": "00",
      "x-vercel-ip-city": "Quezon%20City",
    },
  });
  assert.deepEqual(extractVisitLocation(metro), {
    city: "Quezon City",
    province: "Metro Manila",
    country: "Philippines",
  });
});

test("extractVisitLocation handles Cloudflare headers, loopback, unknown, and malformed encoding", () => {
  const cf = new Request("https://loter.example.com/api/interactions", {
    headers: {
      "cf-ipcountry": "US",
      "cf-region": "California",
      "cf-ipcity": "San%20Francisco",
    },
  });
  assert.deepEqual(extractVisitLocation(cf), {
    city: "San Francisco",
    province: "California",
    country: "United States",
  });

  assert.deepEqual(
    extractVisitLocation(new Request("http://127.0.0.1:3000/api/interactions", { headers: { host: "127.0.0.1:3000" } })),
    { city: "Local", province: "Local", country: "Local" },
  );

  assert.deepEqual(
    extractVisitLocation(new Request("https://loter.example.com/api/interactions", { headers: { "x-vercel-ip-city": "%E0%A4%A" } })),
    { city: "%E0%A4%A", province: "Unknown", country: "Unknown" },
  );
});

test("isLikelyBot detects crawlers and allows normal browsers", () => {
  assert.equal(isLikelyBot(new Request("https://loter.example.com", { headers: { "user-agent": "Googlebot/2.1" } })), true);
  assert.equal(isLikelyBot(new Request("https://loter.example.com", { headers: { "user-agent": "Mozilla/5.0 Chrome/130.0" } })), false);
});
