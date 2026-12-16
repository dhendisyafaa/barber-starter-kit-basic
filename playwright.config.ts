import { defineConfig, devices } from "@playwright/test";

/**
 * Playwright E2E configuration for Barber Starter Kit Basic.
 *
 * The app under test must be reachable at E2E_BASE_URL. When E2E_BASE_URL is
 * unset the config starts the already-built production server (`npm run
 * build` first) and reuses an existing local server when available.
 *
 * Flow-specific suites skip unless their prerequisites are provided:
 * - E2E_FULL_STACK=true plus seeded demo data for guest booking.
 * - E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD for Admin operations.
 *
 * Never commit test credentials. Use only an isolated test deployment.
 */
const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },
  projects: [
    {
      name: "desktop-chromium",
      use: { ...devices["Desktop Chrome"] },
      testMatch: /.*\.spec\.ts/,
    },
    {
      name: "mobile-chromium",
      use: { ...devices["Pixel 7"] },
      testMatch: /(public-and-boundary|guest-booking)\.spec\.ts/,
    },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: "npm run start",
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
      },
});
