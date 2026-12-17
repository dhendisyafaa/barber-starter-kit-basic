import { z } from "zod";
import { normalizeCurrency, normalizeLocale } from "@/lib/money";

const currencySchema = z
  .string()
  .refine((value) => normalizeCurrency(value) !== null, {
    message: "Currency must be a valid ISO 4217 code, for example IDR or USD",
  })
  .transform((value) => normalizeCurrency(value)!);

const localeSchema = z
  .string()
  .refine((value) => normalizeLocale(value) !== null, {
    message: "Locale must be a valid BCP 47 code, for example en-US or en-GB",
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
  .refine((value) => value === "" || isHttpUrl(value), "URL must use http or https");

const optionalContactPhone = z
  .string()
  .trim()
  .max(32)
  .refine((value) => {
    if (!value) return true;
    if (!/^\+?[0-9\s()-]+$/.test(value)) return false;

    const digits = value.replace(/\D/g, "");
    return digits.length >= 8 && digits.length <= 15;
  }, "Phone number must contain 8 to 15 digits");

const optionalEmail = z
  .string()
  .trim()
  .max(254)
  .refine((value) => value === "" || z.email().safeParse(value).success, "Invalid email address");

const hexColor = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Use a hex color format, for example #B08D57");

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
    }, "Use an international WhatsApp number, for example +1 555 0100"),
}).strict();

export type SiteSettingsInput = z.infer<typeof siteSettingsSchema>;
