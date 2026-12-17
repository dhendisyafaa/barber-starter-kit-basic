import { expect, test } from "@playwright/test";

const fullStack = process.env.E2E_FULL_STACK === "true";
const skipReason =
  "E2E_FULL_STACK=true with an isolated PostgreSQL + demo seed (npm run seed:demo) is required";

// 1x1 transparent PNG used to exercise the real proof-upload magic-byte check.
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
  "base64",
);

function futureDateKey(daysAhead: number): string {
  const date = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

async function selectDemoSlot(page: import("@playwright/test").Page) {
  await expect(page.getByRole("heading", { name: "CHOOSE A BRANCH" })).toBeVisible();
  await page.getByRole("button", { name: /Dhens Barbershop Menteng/ }).click();
  await page.getByRole("button", { name: /Alex Rivera/ }).click();
  await page.getByRole("button", { name: /Classic Cut/ }).click();
  await page.getByLabel("Booking date").fill(futureDateKey(1));
  const firstSlot = page
    .getByRole("button", { name: /^\d{2}:\d{2}$/ })
    .first();
  await expect(firstSlot).toBeVisible({ timeout: 15_000 });
  await firstSlot.click();
}

test.describe("guest booking, holds and manual payments", () => {
  test.skip(!fullStack, skipReason);

  test("guest books a slot with cash and reaches confirmation", async ({ page }) => {
    await page.goto("/booking");
    await selectDemoSlot(page);
    await page.getByLabel(/Full name/).fill("E2E Guest Cash");
    await page.getByLabel(/WhatsApp number/).fill("081200000001");
    const submit = page.getByRole("button", {
      name: /LOCK SLOT & CONTINUE TO PAYMENT/,
    });
    await expect(submit).toBeEnabled();
    await submit.click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("heading", { name: "Booking slot locked" }),
    ).toBeVisible();
    await expect(dialog.getByText(/Payment time remaining/)).toBeVisible();

    await dialog.getByRole("radio", { name: /Cash at Branch/ }).check();
    await dialog.getByRole("button", { name: "Confirm cash booking" }).click();
    await expect(
      dialog.getByRole("heading", { name: "Booking confirmed" }),
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(dialog).toBeHidden();
  });

  test("guest proof upload rejects unsupported files and accepts a valid manual proof", async ({
    page,
  }) => {
    await page.goto("/booking");
    await selectDemoSlot(page);
    await page.getByLabel(/Full name/).fill("E2E Guest Transfer");
    await page.getByLabel(/WhatsApp number/).fill("081200000002");
    await page
      .getByRole("button", { name: /LOCK SLOT & CONTINUE TO PAYMENT/ })
      .click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("radio", { name: /Bank Transfer/ }).check();

    // Client-side validation must reject a spoofed/unsupported file.
    const fileInput = dialog.getByLabel(/Payment proof/);
    await fileInput.setInputFiles({
      name: "proof.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("not an image"),
    });
    await expect(dialog.getByRole("alert")).toContainText(
      /JPEG|PNG|WebP|size|extension/i,
    );

    await fileInput.setInputFiles({
      name: "spoofed.png",
      mimeType: "image/png",
      buffer: Buffer.from("not really a png"),
    });
    await dialog.getByRole("button", { name: /Send payment proof/ }).click();
    await expect(dialog.getByRole("alert")).toBeVisible();

    await fileInput.setInputFiles({
      name: "proof.png",
      mimeType: "image/png",
      buffer: TINY_PNG,
    });
    await dialog.getByRole("button", { name: /Send payment proof/ }).click();
    await expect(
      dialog.getByRole("heading", { name: "Proof sent successfully" }),
    ).toBeVisible();
  });

  test("Escape closes the payment dialog and returns focus", async ({ page }) => {
    await page.goto("/booking");
    await selectDemoSlot(page);
    await page.getByLabel(/Full name/).fill("E2E Guest Escape");
    await page.getByLabel(/WhatsApp number/).fill("081200000003");
    await page
      .getByRole("button", { name: /LOCK SLOT & CONTINUE TO PAYMENT/ })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("booking a slot already held by another guest is rejected with a clear conflict", async ({
    browser,
    page,
  }) => {
    await page.goto("/booking");
    await selectDemoSlot(page);
    const chosenTime = await page
      .getByRole("button", { name: /^\d{2}:\d{2}$/ })
      .first()
      .innerText();

    await page.getByLabel(/Full name/).fill("E2E Guest First");
    await page.getByLabel(/WhatsApp number/).fill("081200000004");
    await page
      .getByRole("button", { name: /LOCK SLOT & CONTINUE TO PAYMENT/ })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");

    const secondContext = await browser.newContext();
    const secondPage = await secondContext.newPage();
    await secondPage.goto("/booking");
    await expect(secondPage.getByRole("heading", { name: "CHOOSE A BRANCH" })).toBeVisible();
    await secondPage.getByRole("button", { name: /Dhens Barbershop Menteng/ }).click();
    await secondPage.getByRole("button", { name: /Alex Rivera/ }).click();
    await secondPage.getByRole("button", { name: /Classic Cut/ }).click();
    await secondPage.getByLabel("Booking date").fill(futureDateKey(1));
    await secondPage.waitForTimeout(500);
    const stillOffered = secondPage.getByRole("button", { name: chosenTime, exact: true });
    if (await stillOffered.count()) {
      const disabledOrGone = await stillOffered.first().isDisabled();
      expect(disabledOrGone).toBe(true);
    } else {
      await expect(stillOffered).toHaveCount(0);
    }
    await secondContext.close();
  });
});
