import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const {
  assertDemoSeedGuard,
  DEMO_BRANCH_SLUGS,
  DEMO_EMAIL_DOMAIN,
  DEMO_SERVICE_NAMES,
  DEMO_NOTE_PREFIX,
} = await import("../scripts/seed-demo.mjs");

const localUrl = "postgresql://demo:demo@localhost:5432/barber_demo";
const baseEnv = {
  DATABASE_URL: localUrl,
  NODE_ENV: "development",
};

test("demo seed refuses production environments", () => {
  assert.throws(
    () => assertDemoSeedGuard({ argv: [], env: { ...baseEnv, NODE_ENV: "production" } }),
    /production/,
  );
  assert.throws(
    () => assertDemoSeedGuard({ argv: [], env: { ...baseEnv, VERCEL_ENV: "production" } }),
    /production/,
  );
});

test("demo reset requires explicit confirmation and local database by default", () => {
  assert.throws(
    () => assertDemoSeedGuard({ argv: ["--reset"], env: baseEnv }),
    /DEMO_SEED_CONFIRM/,
  );
  assert.throws(
    () =>
      assertDemoSeedGuard({
        argv: ["--reset"],
        env: {
          ...baseEnv,
          DEMO_SEED_CONFIRM: "RESET_DEMO_DATA",
          DATABASE_URL: "postgresql://demo:demo@db.example.com:5432/barber_demo",
        },
      }),
    /ALLOW_NON_LOCAL/,
  );
  assert.deepEqual(
    assertDemoSeedGuard({
      argv: ["--reset"],
      env: { ...baseEnv, DEMO_SEED_CONFIRM: "RESET_DEMO_DATA" },
    }),
    { reset: true },
  );
  assert.deepEqual(
    assertDemoSeedGuard({
      argv: ["--reset"],
      env: {
        ...baseEnv,
        DEMO_SEED_CONFIRM: "RESET_DEMO_DATA",
        DATABASE_URL: "postgresql://demo:demo@db.example.com:5432/barber_demo",
        ALLOW_NON_LOCAL_DEMO_DATABASE: "true",
      },
    }),
    { reset: true },
  );
});

test("demo seed refuses production-looking database names and hosts", () => {
  assert.throws(
    () =>
      assertDemoSeedGuard({
        argv: [],
        env: { ...baseEnv, DATABASE_URL: "postgresql://demo:demo@localhost:5432/barber_production" },
      }),
    /production/,
  );
  assert.throws(
    () =>
      assertDemoSeedGuard({
        argv: [],
        env: { ...baseEnv, DATABASE_URL: "postgresql://demo:demo@prod-db.example.com:5432/barber" },
      }),
    /production/,
  );
});

test("starter seed data is Core-only and does not create credentials", () => {
  const source = readFileSync(new URL("../scripts/seed-demo.mjs", import.meta.url), "utf8");
  assert.ok(source.includes(DEMO_NOTE_PREFIX));
  assert.ok(source.includes(DEMO_EMAIL_DOMAIN));
  for (const slug of DEMO_BRANCH_SLUGS) assert.ok(source.includes(slug));
  for (const service of DEMO_SERVICE_NAMES) assert.ok(source.includes(service));
  for (const premium of ["Membership", "HaircutModel", "CareerVacancy", "JobApplication"]) {
    assert.ok(!source.includes(`orm.public.${premium}`), `seed must not use ${premium}`);
  }
  assert.ok(!/createUser\s*\(/.test(source), "seed must not create Auth users");
  assert.ok(!/ADMIN_PASSWORD\s*=/.test(source), "seed must not contain an admin password");
  assert.match(source, /dhensbarbershop\.test/, "seed contact details must use a reserved domain");
});
