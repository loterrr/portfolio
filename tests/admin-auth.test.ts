import assert from "node:assert/strict";
import test from "node:test";
import {
  ADMIN_SESSION_TTL_SECONDS,
  createAdminSessionToken,
  createLoginRateLimiter,
  readAdminConfig,
  verifyAdminPassword,
  verifyAdminPath,
  verifyAdminSessionToken,
} from "../lib/server/admin-auth.ts";

test("readAdminConfig enforces minimum lengths, safe characters, and reserved slugs", () => {
  assert.equal(readAdminConfig({}), null);
  assert.equal(readAdminConfig({ ADMIN_PATH: "short", ADMIN_PASSWORD: "valid-password-123" }), null);
  assert.equal(readAdminConfig({ ADMIN_PATH: "admin", ADMIN_PASSWORD: "valid-password-123" }), null);
  assert.equal(readAdminConfig({ ADMIN_PATH: "invalid/slash/path123", ADMIN_PASSWORD: "valid-password-123" }), null);
  assert.equal(readAdminConfig({ ADMIN_PATH: "valid_random_path_1234", ADMIN_PASSWORD: "short" }), null);

  const valid = readAdminConfig({
    ADMIN_PATH: "valid_random_path_1234",
    ADMIN_PASSWORD: "valid-password-123",
  });
  assert.ok(valid);
  assert.equal(verifyAdminPath("valid_random_path_1234", valid), true);
  assert.equal(verifyAdminPath("wrong_random_path_1234", valid), false);
  assert.equal(verifyAdminPassword("valid-password-123", valid), true);
  assert.equal(verifyAdminPassword("wrong-password-123", valid), false);
});

test("session tokens verify, reject tampering/expiry, and invalidate on secret rotation", () => {
  const config = readAdminConfig({
    ADMIN_PATH: "valid_random_path_1234",
    ADMIN_PASSWORD: "valid-password-123",
  })!;
  const now = 1_750_000_000_000;
  const token = createAdminSessionToken(config, now);

  assert.equal(verifyAdminSessionToken(token, config, now + 60_000), true);
  assert.equal(verifyAdminSessionToken(`${token}tampered`, config, now + 60_000), false);
  assert.equal(
    verifyAdminSessionToken(token, config, now + (ADMIN_SESSION_TTL_SECONDS + 10) * 1000),
    false,
  );

  const rotated = readAdminConfig({
    ADMIN_PATH: "valid_random_path_1234",
    ADMIN_PASSWORD: "new-rotated-password-456",
  })!;
  assert.equal(verifyAdminSessionToken(token, rotated, now + 60_000), false);
});

test("login rate limiter blocks after max failures and resets after window or explicit reset", () => {
  const limiter = createLoginRateLimiter(1000, 2, 5);
  const t0 = 10_000;
  assert.equal(limiter.isBlocked("1.2.3.4", t0), false);
  limiter.recordFailure("1.2.3.4", t0);
  assert.equal(limiter.isBlocked("1.2.3.4", t0), false);
  limiter.recordFailure("1.2.3.4", t0);
  assert.equal(limiter.isBlocked("1.2.3.4", t0), true);
  assert.equal(limiter.isBlocked("1.2.3.4", t0 + 1001), false);

  limiter.recordFailure("5.6.7.8", t0 + 2000);
  limiter.recordFailure("5.6.7.8", t0 + 2000);
  assert.equal(limiter.isBlocked("5.6.7.8", t0 + 2000), true);
  limiter.reset("5.6.7.8");
  assert.equal(limiter.isBlocked("5.6.7.8", t0 + 2000), false);
});
