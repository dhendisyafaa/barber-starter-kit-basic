import { z } from "zod";
import { normalizeCurrency, normalizeLocale } from "@/lib/money";

const currencySchema = z
  .string()
  .refine((value) => normalizeCurrency(value) !== null, {
    message: "Mata uang harus berupa kode ISO 4217 yang valid, misalnya IDR atau USD",
  })
  .transform((value) => normalizeCurrency(value)!);

const localeSchema = z
  .string()
  .refine((value) => normalizeLocale(value) !== null, {
    message: "Locale harus berupa kode BCP 47 yang valid, misalnya id-ID atau en-US",
  })
  .transform((value) => normalizeLocale(value)!);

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

const optionalContactPhone = z
  .string()
  .trim()
  .max(32)
  .refine((value) => {
    if (!value) return true;
    if (!/^\+?[0-9\s()-]+$/.test(value)) return false;

    const digits = value.replace(/\D/g, "");
    return digits.length >= 8 && digits.length <= 15;
  }, "Nomor telepon harus berisi 8 sampai 15 digit");

const optionalEmail = z
  .string()
  .trim()
  .max(254)
  .refine((value) => value === "" || z.email().safeParse(value).success, "Alamat email tidak valid");

const hexColor = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Gunakan format warna hex, misalnya #D72F3F");

export const siteSettingsSchema = z.object({
  businessName: z.string().trim().min(1).max(80),
  tagline: z.string().trim().min(1).max(120),
  description: z.string().trim().min(1).max(500),
  currency: currencySchema,
  locale: localeSchema,
  primaryColor: hexColor,
  accentColor: hexColor,
  contactPhone: optionalContactPhone,
  contactEmail: optionalEmail,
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
}).strict();

export type SiteSettingsInput = z.infer<typeof siteSettingsSchema>;
