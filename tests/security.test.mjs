import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import "./support/ts-alias-loader.mjs";

const root = process.cwd();
const { assertSameOrigin } = await import("../lib/api/request.ts");
const { handleError } = await import("../lib/api/response.ts");
const { AppError } = await import("../lib/api/errors.ts");
const {
  canAccessBookingAsCustomerOrGuest,
  isCustomerBookingOwner,
} = await import("../lib/api/booking-access.ts");
const {
  createGuestBookingAccessToken,
  verifyGuestBookingAccessToken,
} = await import("../lib/api/guest-booking-access.ts");
const { createBookingSchema, updateBookingStatusSchema } = await import(
  "../lib/schemas/booking.schema.ts"
);

function listRouteFiles(dir) {
  const files = [];
  const walk = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name === "route.ts") files.push(full);
    }
  };
  walk(path.join(root, dir));
  return files;
}

function exportedHandlerBlocks(source) {
  const blocks = [];
  const pattern = /export async function (GET|POST|PUT|PATCH|DELETE)\b/g;
  const matches = [...source.matchAll(pattern)];
  for (let index = 0; index < matches.length; index += 1) {
    const start = matches[index].index;
    const end = matches[index + 1]?.index ?? source.length;
    blocks.push({ method: matches[index][1], body: source.slice(start, end) });
  }
  return blocks;
}

function requestOrigin(origin) {
  const headers = new Headers();
  if (origin !== undefined) headers.set("origin", origin);
  return new Request("https://app.example.test/api/test", { headers });
}

test("assertSameOrigin rejects missing and cross-origin requests and accepts same origin", () => {
  assert.throws(
    () => assertSameOrigin(requestOrigin(undefined)),
    (error) => error instanceof AppError && error.status === 403,
  );
  assert.throws(
    () => assertSameOrigin(requestOrigin("https://evil.example")),
    (error) => error instanceof AppError && error.status === 403,
  );
  assert.throws(
    () => assertSameOrigin(requestOrigin("null")),
    (error) => error instanceof AppError && error.status === 403,
  );
  assert.doesNotThrow(() =>
    assertSameOrigin(requestOrigin("https://app.example.test")),
  );
});

test("guest booking access tokens bind booking id, expiry and signature", () => {
  const previousSecret = process.env.SUPABASE_SECRET_KEY;
  process.env.SUPABASE_SECRET_KEY = "test-only-signing-secret-0123456789";
  try {
    const bookingId = "11111111-1111-4111-8111-111111111111";
    const otherBookingId = "22222222-2222-4222-8222-222222222222";
    const token = createGuestBookingAccessToken(
      bookingId,
      new Date(Date.now() + 60_000),
    );

    assert.equal(verifyGuestBookingAccessToken(token, bookingId), true);
    assert.equal(verifyGuestBookingAccessToken(token, otherBookingId), false);

    const expired = createGuestBookingAccessToken(
      bookingId,
      new Date(Date.now() - 1_000),
    );
    assert.equal(verifyGuestBookingAccessToken(expired, bookingId), false);

    const [payload, signature] = token.split(".");
    const tamperedPayload = Buffer.from(
      JSON.stringify({
        bookingId: otherBookingId,
        expiresAt: Date.now() + 60_000,
      }),
    ).toString("base64url");
    assert.equal(
      verifyGuestBookingAccessToken(`${tamperedPayload}.${signature}`, otherBookingId),
      false,
    );
    assert.equal(verifyGuestBookingAccessToken(`${payload}.bad`, bookingId), false);

    for (const malformed of ["", "abc", `${token}.extra`, "payload.", ".sig"]) {
      assert.equal(verifyGuestBookingAccessToken(malformed, bookingId), false);
    }
  } finally {
    if (previousSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
    else process.env.SUPABASE_SECRET_KEY = previousSecret;
  }
});

test("customer ownership checks block cross-customer access and require guest token otherwise", () => {
  assert.equal(isCustomerBookingOwner("CUSTOMER", "customer-a", "customer-a"), true);
  assert.equal(isCustomerBookingOwner("CUSTOMER", "customer-b", "customer-a"), false);
  assert.equal(isCustomerBookingOwner("CUSTOMER", null, null), false);
  assert.equal(isCustomerBookingOwner("ADMIN", "customer-a", "customer-a"), false);

  assert.equal(
    canAccessBookingAsCustomerOrGuest({
      profileRole: "CUSTOMER",
      profileCustomerId: "customer-a",
      bookingCustomerId: "customer-a",
      guestTokenValid: false,
    }),
    true,
  );
  assert.equal(
    canAccessBookingAsCustomerOrGuest({
      profileRole: "CUSTOMER",
      profileCustomerId: "customer-b",
      bookingCustomerId: "customer-a",
      guestTokenValid: false,
    }),
    false,
  );
  assert.equal(
    canAccessBookingAsCustomerOrGuest({
      profileRole: null,
      profileCustomerId: null,
      bookingCustomerId: null,
      guestTokenValid: true,
    }),
    true,
  );
  assert.equal(
    canAccessBookingAsCustomerOrGuest({
      profileRole: null,
      profileCustomerId: null,
      bookingCustomerId: "customer-a",
      guestTokenValid: false,
    }),
    false,
  );
});

test("write schemas reject unknown fields and accept documented cancellation transition", () => {
  const baseBooking = {
    branchId: "11111111-1111-4111-8111-111111111111",
    barberId: "22222222-2222-4222-8222-222222222222",
    serviceIds: ["33333333-3333-4333-8333-333333333333"],
    startsAt: new Date().toISOString(),
  };
  assert.equal(createBookingSchema.safeParse(baseBooking).success, true);
  assert.equal(
    createBookingSchema.safeParse({ ...baseBooking, isAdmin: true }).success,
    false,
  );
  assert.equal(
    updateBookingStatusSchema.safeParse({ status: "CANCELLED", note: "x" }).success,
    true,
  );
  assert.equal(
    updateBookingStatusSchema.safeParse({ status: "CANCELLED", actor: "admin" }).success,
    false,
  );
});

test("unhandled errors return a generic message and server logs stay sanitized", () => {
  const originalError = console.error;
  const logged = [];
  console.error = (...args) => logged.push(args);
  try {
    const response = handleError(
      new Error("postgres password=secret-value connection failed"),
    );
    assert.equal(response.status, 500);
    assert.equal(response.headers.get("Cache-Control"), "private, no-store, max-age=0");
    assert.equal(response.headers.get("X-Content-Type-Options"), "nosniff");
    assert.equal(logged.length, 1);
    assert.equal(JSON.stringify(logged[0]).includes("secret-value"), false);
    assert.match(logged[0][1].message, /password=\[redacted\]/);
    assert.equal(typeof logged[0][1], "object");
    assert.deepEqual(Object.keys(logged[0][1]).sort(), ["message", "name"]);
  } finally {
    console.error = originalError;
  }

  const response = handleError(
    new AppError("RATE_LIMITED", "Terlalu banyak permintaan", 429, undefined, {
      "Retry-After": "3",
    }),
  );
  assert.equal(response.headers.get("Retry-After"), "3");
});

test("admin routes enforce requireAdmin on every exported handler", () => {
  const files = listRouteFiles("app/api/admin");
  assert.ok(files.length > 0);
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    const relative = path.relative(root, file);
    const blocks = exportedHandlerBlocks(source);
    assert.ok(blocks.length > 0, `${relative} should export handlers`);
    for (const block of blocks) {
      assert.match(
        block.body,
        /requireAdmin\s*\(\s*(request|_request)\s*\)/,
        `${relative} ${block.method} must call requireAdmin(request)`,
      );
    }
  }
});

test("public mutation routes enforce same-origin and guest booking routes enforce ownership", () => {
  const files = listRouteFiles("app/api/public");
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    const relative = path.relative(root, file);
    for (const block of exportedHandlerBlocks(source)) {
      if (block.method === "GET") continue;
      assert.match(
        block.body,
        /assertSameOrigin\s*\(\s*request\s*\)/,
        `${relative} ${block.method} must enforce same-origin`,
      );
    }
    if (relative.includes("bookings") && relative !== path.join("app", "api", "public", "bookings", "route.ts")) {
      assert.match(source, /canAccessBookingAsCustomerOrGuest/);
      assert.match(source, /verifyGuestBookingAccessToken/);
    }
  }
});

test("customer routes require authentication on every handler", () => {
  for (const file of listRouteFiles("app/api/customer")) {
    const source = readFileSync(file, "utf8");
    const relative = path.relative(root, file);
    for (const block of exportedHandlerBlocks(source)) {
      assert.match(
        block.body,
        /requireAuth\s*\(|assertSameOrigin\s*\(/,
        `${relative} ${block.method} must require auth or same-origin+session`,
      );
    }
  }
});

test("admin pages are gated and client components never import server-only secrets", () => {
  for (const page of ["app/admin/page.tsx", "app/admin/[resource]/page.tsx"]) {
    const source = readFileSync(path.join(root, page), "utf8");
    assert.match(source, /requireAdminPage\(/, `${page} must call requireAdminPage`);
  }

  const serverOnlyImports = [
    "@/lib/supabase/admin",
    "@/lib/supabase/private-storage",
    "@/lib/api/guest-booking-access",
    "server-only",
  ];
  const walk = (dir, files = []) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (["node_modules", ".next", ".git"].includes(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full, files);
      else if (/\.(tsx?|jsx?)$/.test(entry.name)) files.push(full);
    }
    return files;
  };
  for (const file of walk(path.join(root, "app")).concat(walk(path.join(root, "components")), walk(path.join(root, "lib")))) {
    const source = readFileSync(file, "utf8");
    const isClient = /^\s*["']use client["']/.test(source);
    if (!isClient) continue;
    const relative = path.relative(root, file);
    for (const forbidden of serverOnlyImports) {
      assert.equal(
        source.includes(forbidden),
        false,
        `${relative} is a client component and must not import ${forbidden}`,
      );
    }
    assert.equal(
      source.includes("SUPABASE_SECRET_KEY"),
      false,
      `${relative} must not reference SUPABASE_SECRET_KEY`,
    );
  }
});
