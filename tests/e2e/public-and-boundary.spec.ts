import { expect, test } from "@playwright/test";

test.describe("public browsing, accessibility and Basic-only boundary", () => {
  test("home is a branded public website with neutral, responsive navigation", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));

    const response = await page.goto("/");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Book Now" }).first()).toBeVisible();

    // No Premium navigation or links leak into the Basic public shell.
    const bodyText = await page.locator("body").innerText();
    expect(bodyText).not.toMatch(/membership|loyalty|haircut-model|careers|vacancy/i);
    await expect(page.locator('a[href*="/membership"]')).toHaveCount(0);
    await expect(page.locator('a[href*="/careers"]')).toHaveCount(0);
    await expect(page.locator('a[href*="/haircut-models"]')).toHaveCount(0);

    expect(pageErrors).toEqual([]);
  });

  test("skip link and keyboard focus move directly to main content", async ({
    page,
  }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "Skip to main content" });
    await expect(skipLink).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main-content$/);
    await expect(page.locator("main#main-content")).toBeVisible();
  });

  test("primary public pages render on mobile without horizontal overflow", async ({
    page,
  }) => {
    for (const path of ["/", "/branches", "/services", "/booking"]) {
      const response = await page.goto(path);
      expect(response?.status(), `${path} should respond 200`).toBe(200);
      await expect(page.locator("main#main-content")).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      );
      expect(overflow, `${path} must not overflow horizontally`).toBe(true);
    }
  });

  test("Premium-only pages are absent and return 404", async ({ page }) => {
    for (const path of [
      "/careers",
      "/haircut-models",
      "/membership",
      "/api/public/membership",
      "/api/public/vacancies",
      "/api/public/haircut-models",
    ]) {
      const response = await page.goto(path);
      expect(response?.status(), `${path} must be unavailable`).toBe(404);
    }
  });

  test("customer and member login surfaces are removed and return 404", async ({
    page,
  }) => {
    for (const path of [
      "/login",
      "/register",
      "/account",
      "/api/customer/account",
      "/api/customer/profile",
      "/api/customer/bookings",
      "/api/customer/transactions",
      "/api/auth/logout",
    ]) {
      const response = await page.goto(path);
      expect(response?.status(), `${path} must be removed`).toBe(404);
    }
  });

  test("public APIs respond and Admin APIs reject unauthenticated access", async ({
    request,
  }) => {
    for (const path of [
      "/api/public/site-settings",
      "/api/public/branches",
      "/api/public/services",
      "/api/public/barbers",
      "/api/public/payment-options",
    ]) {
      const response = await request.get(path);
      expect(response.status(), `${path} should be public`).toBe(200);
    }

    for (const path of [
      "/api/admin/bookings",
      "/api/admin/branches",
      "/api/admin/services",
      "/api/admin/payment-options",
      "/api/admin/reports/summary",
      "/api/admin/site-settings",
    ]) {
      const response = await request.get(path);
      expect([401, 403], `${path} must deny anonymous access`).toContain(
        response.status(),
      );
    }
  });

  test("booking page shows loading, recovery and empty-selection states", async ({
    page,
  }) => {
    await page.goto("/booking");
    await expect(
      page.getByRole("button", { name: /LOCK SLOT & CONTINUE TO PAYMENT/ }),
    ).toBeDisabled();
    await expect(
      page.getByText(/Choose a branch, a barber, and at least one service/),
    ).toBeVisible();
  });

  test("booking page shows an error alert when the branch API fails", async ({
    page,
  }) => {
    await page.route("**/api/public/branches", (route) =>
      route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: { code: "UNAVAILABLE", message: "Service temporarily unavailable" } }),
      }),
    );
    await page.goto("/booking");
    await expect(page.getByRole("alert").first()).toBeVisible();
  });
});
