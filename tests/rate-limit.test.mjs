import assert from "node:assert/strict";
import test from "node:test";
import "./support/ts-alias-loader.mjs";
const {
  RATE_LIMITS,
  checkRateLimit,
  enforceRateLimit,
  getClientIdentifier,
  resetRateLimitStore,
} = await import("../lib/api/rate-limit.ts");
const { AppError } = await import("../lib/api/errors.ts");

test("rate limiter allows up to the limit and rejects further requests in the window", () => {
  resetRateLimitStore();
  const rule = { limit: 3, windowMs: 60_000 };
  const now = 1_000_000;

  assert.equal(checkRateLimit("scope:1.2.3.4", rule, now).allowed, true);
  assert.equal(checkRateLimit("scope:1.2.3.4", rule, now + 10).remaining, 1);
  assert.equal(checkRateLimit("scope:1.2.3.4", rule, now + 20).allowed, true);

  const blocked = checkRateLimit("scope:1.2.3.4", rule, now + 30);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.equal(blocked.retryAfterSeconds, 60);

  assert.equal(checkRateLimit("scope:other", rule, now + 30).allowed, true);
});

test("rate limit window resets after expiry", () => {
  resetRateLimitStore();
  const rule = { limit: 1, windowMs: 1_000 };
  assert.equal(checkRateLimit("scope:k", rule, 10_000).allowed, true);
  assert.equal(checkRateLimit("scope:k", rule, 10_500).allowed, false);
  assert.equal(checkRateLimit("scope:k", rule, 11_000).allowed, true);
});

test("enforceRateLimit throws rate-limited AppError with Retry-After header", () => {
  resetRateLimitStore();
  const request = new Request("http://localhost/api/public/bookings", {
    headers: { "x-forwarded-for": "203.0.113.7, 10.0.0.1" },
  });

  const rule = { limit: 1, windowMs: 5_000 };
  assert.doesNotThrow(() => enforceRateLimit(request, "test", rule, { now: 100 }));
  assert.throws(
    () => enforceRateLimit(request, "test", rule, { now: 200 }),
    (error) => {
      assert.ok(error instanceof AppError);
      assert.equal(error.code, "RATE_LIMITED");
      assert.equal(error.status, 429);
      assert.equal(error.headers?.["Retry-After"], "5");
      return true;
    },
  );
});

test("client identifier reads forwarded/real IP headers and falls back to unknown", () => {
  assert.equal(
    getClientIdentifier(
      new Request("http://localhost", {
        headers: { "x-forwarded-for": "203.0.113.7, 10.0.0.1" },
      }),
    ),
    "203.0.113.7",
  );
  assert.equal(
    getClientIdentifier(
      new Request("http://localhost", { headers: { "x-real-ip": "198.51.100.2" } }),
    ),
    "198.51.100.2",
  );
  assert.equal(getClientIdentifier(new Request("http://localhost")), "unknown");
});

test("server rules limit mutating public endpoints", () => {
  assert.ok(RATE_LIMITS.publicBookingCreate.limit > 0);
  assert.ok(RATE_LIMITS.paymentProofUpload.limit > 0);
  assert.ok(RATE_LIMITS.cashPaymentConfirm.limit > 0);
  assert.ok(RATE_LIMITS.publicAvailability.limit >= RATE_LIMITS.publicBookingCreate.limit);
});
