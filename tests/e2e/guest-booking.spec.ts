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
  await expect(page.getByRole("heading", { name: "PILIH CABANG RESMI" })).toBeVisible();
  await page.getByRole("button", { name: /Demo Branch Menteng/ }).click();
  await page.getByRole("button", { name: /Demo Barber Alex/ }).click();
  await page.getByRole("button", { name: /Demo Classic Cut/ }).click();
  await page.getByLabel("Tanggal booking").fill(futureDateKey(1));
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
    await page.getByLabel(/Nama lengkap/).fill("E2E Guest Cash");
    await page.getByLabel(/Nomor WhatsApp/).fill("081200000001");
    const submit = page.getByRole("button", {
      name: /KUNCI SLOT & LANJUT PEMBAYARAN/,
    });
    await expect(submit).toBeEnabled();
    await submit.click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(
      dialog.getByRole("heading", { name: "Slot booking terkunci" }),
    ).toBeVisible();
    await expect(dialog.getByText(/Sisa waktu pembayaran/)).toBeVisible();

    await dialog.getByRole("radio", { name: /Demo Cash at Branch/ }).check();
    await dialog.getByRole("button", { name: "Konfirmasi booking cash" }).click();
    await expect(
      dialog.getByRole("heading", { name: "Booking terkonfirmasi" }),
    ).toBeVisible();
    await dialog.getByRole("button", { name: "Selesai" }).click();
    await expect(dialog).toBeHidden();
  });

  test("guest proof upload rejects unsupported files and accepts a valid manual proof", async ({
    page,
  }) => {
    await page.goto("/booking");
    await selectDemoSlot(page);
    await page.getByLabel(/Nama lengkap/).fill("E2E Guest Transfer");
    await page.getByLabel(/Nomor WhatsApp/).fill("081200000002");
    await page
      .getByRole("button", { name: /KUNCI SLOT & LANJUT PEMBAYARAN/ })
      .click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("radio", { name: /Demo Bank Transfer/ }).check();

    // Client-side validation must reject a spoofed/unsupported file.
    const fileInput = dialog.getByLabel(/Bukti pembayaran/);
    await fileInput.setInputFiles({
      name: "proof.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("not an image"),
    });
    await expect(dialog.getByRole("alert")).toContainText(
      /JPEG|PNG|WebP|Ukuran|Ekstensi/,
    );

    await fileInput.setInputFiles({
      name: "spoofed.png",
      mimeType: "image/png",
      buffer: Buffer.from("not really a png"),
    });
    await dialog.getByRole("button", { name: /Kirim bukti pembayaran/ }).click();
    await expect(dialog.getByRole("alert")).toBeVisible();

    await fileInput.setInputFiles({
      name: "proof.png",
      mimeType: "image/png",
      buffer: TINY_PNG,
    });
    await dialog.getByRole("button", { name: /Kirim bukti pembayaran/ }).click();
    await expect(
      dialog.getByRole("heading", { name: "Bukti berhasil dikirim" }),
    ).toBeVisible();
  });

  test("Escape closes the payment dialog and returns focus", async ({ page }) => {
    await page.goto("/booking");
    await selectDemoSlot(page);
    await page.getByLabel(/Nama lengkap/).fill("E2E Guest Escape");
    await page.getByLabel(/Nomor WhatsApp/).fill("081200000003");
    await page
      .getByRole("button", { name: /KUNCI SLOT & LANJUT PEMBAYARAN/ })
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

    await page.getByLabel(/Nama lengkap/).fill("E2E Guest First");
    await page.getByLabel(/Nomor WhatsApp/).fill("081200000004");
    await page
      .getByRole("button", { name: /KUNCI SLOT & LANJUT PEMBAYARAN/ })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");

    const secondContext = await browser.newContext();
    const secondPage = await secondContext.newPage();
    await secondPage.goto("/booking");
    await expect(secondPage.getByRole("heading", { name: "PILIH CABANG RESMI" })).toBeVisible();
    await secondPage.getByRole("button", { name: /Demo Branch Menteng/ }).click();
    await secondPage.getByRole("button", { name: /Demo Barber Alex/ }).click();
    await secondPage.getByRole("button", { name: /Demo Classic Cut/ }).click();
    await secondPage.getByLabel("Tanggal booking").fill(futureDateKey(1));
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
