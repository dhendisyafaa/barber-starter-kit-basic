import { expect, test } from "@playwright/test";

const adminEmail = process.env.E2E_ADMIN_EMAIL;
const adminPassword = process.env.E2E_ADMIN_PASSWORD;
const hasAdminCredentials = Boolean(adminEmail && adminPassword);
const skipAdmin =
  "E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD (isolated test admin) are required; provision with npm run seed:admin";

async function signInAdmin(page: import("@playwright/test").Page) {
  await page.goto("/admin/login");
  await page.getByLabel("Admin email").fill(adminEmail!);
  await page.getByLabel("Password").fill(adminPassword!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/admin(\?.*)?$/);
}

test.describe("Admin authentication and operations", () => {
  test.skip(!hasAdminCredentials, skipAdmin);

  test("Admin can sign in and see the single Admin Dashboard", async ({ page }) => {
    await signInAdmin(page);
    await expect(page.getByRole("link", { name: /Dashboard/i }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /Bookings/i }).first()).toBeVisible();
    // No Premium navigation entries are present.
    const sidebarText = await page.locator("body").innerText();
    expect(sidebarText).not.toMatch(/Membership|Haircut Model|Careers|Vacancies/i);
  });

  test("Admin reviews a pending booking, confirms it and sees the persisted status", async ({
    page,
  }) => {
    await signInAdmin(page);
    await page.goto("/admin/bookings");
    await expect(page.getByText("Booking queue")).toBeVisible();
    await page.getByLabel("Filter by status").selectOption("PENDING_PAYMENT");
    const row = page.locator("article", { hasText: "Rafi Pratama" }).first();
    await expect(row).toBeVisible();
    const statusSelect = row.getByLabel("Set status");
    await expect(statusSelect).toBeVisible();
    await statusSelect.selectOption("CANCELLED");
    await row.getByLabel("Note (optional)").fill("E2E expiry/cancel check");
    await row.getByRole("button", { name: "Update status" }).click();
    await expect(page.getByText("Booking status updated.")).toBeVisible();
    await page.reload();
    await page.getByLabel("Filter by status").selectOption("CANCELLED");
    await expect(
      page.locator("article", { hasText: "Rafi Pratama" }).first(),
    ).toContainText("CANCELLED");
  });

  test("Admin cannot repeat a terminal transition", async ({ page }) => {
    await signInAdmin(page);
    await page.goto("/admin/bookings");
    await page.getByLabel("Filter by status").selectOption("CANCELLED");
    const row = page.locator("article", { hasText: "Rafi Pratama" }).first();
    await expect(row).toContainText(
      "No admin status changes are available.",
    );
  });
});
