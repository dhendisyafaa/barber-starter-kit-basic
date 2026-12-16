import { z } from "zod";

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

const optionalUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((value) => value === "" || isHttpUrl(value), "URL harus menggunakan http atau https");

export const siteSettingsSchema = z.object({
  instagramUrl: optionalUrl,
  tiktokUrl: optionalUrl,
  facebookUrl: optionalUrl,
  whatsappPhone: z
    .string()
    .trim()
    .max(32)
    .refine((value) => {
      if (!value) return true;
      if (!/^\+?[0-9\s()-]+$/.test(value)) return false;

      const digits = value.replace(/\D/g, "");
      return digits.length >= 8 && digits.length <= 15 && !digits.startsWith("0");
    }, "Gunakan nomor WhatsApp berformat internasional, misalnya +6281234567890"),
});

export type SiteSettingsInput = z.infer<typeof siteSettingsSchema>;
