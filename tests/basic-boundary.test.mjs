import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const appPathsManifest = JSON.parse(
  readFileSync(new URL("../.next/server/app-paths-manifest.json", import.meta.url), "utf8"),
);
const builtRoutes = new Set(Object.keys(appPathsManifest));
const adminResourcePage = readFileSync(
  new URL("../app/admin/[resource]/page.tsx", import.meta.url),
  "utf8",
);
const excludedRoutes = [
  "/careers/page",
  "/haircut-models/page",
  "/api/admin/career/applications/route",
  "/api/admin/career/applications/[id]/route",
  "/api/admin/career/applications/[id]/documents/[documentId]/route",
  "/api/admin/career/vacancies/route",
  "/api/admin/career/vacancies/[id]/route",
  "/api/admin/haircut-models/route",
  "/api/admin/haircut-models/[id]/route",
  "/api/admin/memberships/route",
  "/api/admin/memberships/[id]/route",
  "/api/admin/memberships/[id]/points/route",
  "/api/admin/memberships/customers/route",
  "/api/admin/memberships/policy/route",
  "/api/customer/membership/route",
  "/api/public/haircut-models/route",
  "/api/public/job-applications/route",
  "/api/public/membership/route",
  "/api/public/vacancies/route",
];

test("Premium pages and APIs are absent from the production route manifest", () => {
  for (const route of excludedRoutes) {
    assert.equal(builtRoutes.has(route), false, `${route} must not be built`);
  }
});

test("customer and member login routes are absent from the production route manifest", () => {
  for (const route of [
    "/login/page",
    "/register/page",
    "/account/page",
    "/auth/callback/route",
    "/api/customer/account/route",
    "/api/customer/profile/route",
    "/api/customer/bookings/route",
    "/api/customer/transactions/route",
    "/api/auth/logout/route",
  ]) {
    assert.equal(builtRoutes.has(route), false, `${route} must not be built`);
  }
});

test("Premium models are absent from the emitted Prisma contract", () => {
  const contract = readFileSync(
    new URL("../src/prisma/contract.json", import.meta.url),
    "utf8",
  );
  for (const model of [
    "Membership",
    "MembershipPointPolicy",
    "MembershipPointTransaction",
    "HaircutModel",
    "CareerVacancy",
    "JobApplication",
    "JobApplicationStatusEvent",
    "ApplicationDocument",
    "SiteContent",
  ]) {
    assert.equal(contract.includes(`"${model}"`), false, `${model} must not be in the contract`);
  }
});

test("Premium slugs are not accepted by the dynamic Admin resource page", () => {
  for (const slug of ["haircut-models", "membership", "career"]) {
    assert.equal(adminResourcePage.includes(`"${slug}"`), false, `${slug} must not be allowlisted`);
  }
});
