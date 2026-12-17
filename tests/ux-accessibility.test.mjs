import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (relativePath) =>
  readFileSync(new URL(`../${relativePath}`, import.meta.url), "utf8");

test("root layout exposes a skip link and configurable viewport", () => {
  const layout = read("app/layout.tsx");
  assert.match(layout, /href="#main-content"/);
  assert.match(layout, /Skip to main content/);
  assert.match(layout, /export async function generateViewport/);
});

test("primary public and Admin views mark their main landmark", () => {
  const files = [
    "app/page.tsx",
    "app/booking/page.tsx",
    "app/admin/login/page.tsx",
    "components/home/public-page-frame.tsx",
    "components/admin/admin-dashboard-workbench.tsx",
    "components/admin/admin-resource-workbench.tsx",
    "components/admin/admin-site-settings-workbench.tsx",
    "components/admin/admin-payment-options-workbench.tsx",
  ];
  for (const file of files) {
    assert.match(read(file), /<main id="main-content"/, `${file} needs main#main-content`);
  }
});

test("booking step controls are keyboard-operable buttons with pressed state", () => {
  const branchStep = read("components/booking/step-branch.tsx");
  assert.match(branchStep, /<button[\s\S]*?type="button"[\s\S]*?aria-pressed=\{isSelected\}/);
  assert.doesNotMatch(branchStep, /<div[^>]*onClick=/);
  const capsterStep = read("components/booking/step-capster.tsx");
  assert.match(capsterStep, /aria-pressed=\{isSelected\}/);
  const servicesStep = read("components/booking/step-services.tsx");
  assert.match(servicesStep, /aria-pressed=\{isSelected\}/);
});

test("payment modal supports Escape, focus management and status announcements", () => {
  const modal = read("components/booking/soft-lock-modal.tsx");
  assert.match(modal, /event\.key === "Escape"/);
  assert.match(modal, /dialogRef\.current\?\.focus\(\)/);
  assert.match(modal, /role="dialog"/);
  assert.match(modal, /aria-modal="true"/);
  assert.match(modal, /role="status"/);
});

test("global styles include visible focus outlines and reduced-motion handling", () => {
  const css = read("app/globals.css");
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion/);
});

test("public navigation exposes no Premium-only destinations", () => {
  const navbar = read("components/home/navbar.tsx");
  for (const forbidden of ["/careers", "/haircut-models", "/membership"]) {
    assert.ok(!navbar.includes(forbidden), `navbar must not link ${forbidden}`);
  }
  assert.match(navbar, /aria-expanded=\{menuOpen\}/);
  assert.match(navbar, /aria-controls="mobile-navigation"/);

  const hero = read("components/home/hero-section.tsx");
  assert.match(hero, /\{tagline\}/);
  assert.match(hero, /\{description\}/);
  assert.match(hero, /href="\/booking"/);
  assert.match(hero, /href="#pricelist"/);
  assert.match(hero, /src="\/hero-background\.jpg"/);
  assert.match(hero, /alt=""/);
  assert.doesNotMatch(hero, /MASTER THE CUT|GENTLEMEN'S BARBER SHOP/i);
  assert.doesNotMatch(hero, /hero-wordmark/);

  const footer = read("components/home/footer.tsx");
  assert.doesNotMatch(footer, /facebookUrl|Facebook/);

  const siteConfig = read("lib/site-config.ts");
  assert.match(siteConfig, /Dhens Barbershop/);
  assert.doesNotMatch(siteConfig, /Demo Barbershop|demo\.example/);

  const themeToggle = read("components/theme-toggle.tsx");
  assert.match(themeToggle, /aria-label="Toggle theme"/);
  assert.doesNotMatch(themeToggle, /Ganti tema/);
});

test("E2E specs stay within Basic-only journeys and avoid committed credentials", () => {
  const specs = [
    read("tests/e2e/public-and-boundary.spec.ts"),
    read("tests/e2e/guest-booking.spec.ts"),
    read("tests/e2e/admin-operations.spec.ts"),
  ].join("\n");
  assert.match(specs, /Premium-only pages are absent/);
  assert.match(specs, /guest booking/);
  assert.match(specs, /Admin can sign in/);
  assert.doesNotMatch(specs, /@gmail\.com|@yahoo\.com/);
  assert.match(specs, /process\.env\.E2E_ADMIN_EMAIL/);
});
