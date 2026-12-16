import "server-only";
import { cache } from "react";
import { db } from "@/src/prisma/db";
import { absoluteUrl, siteConfig } from "@/lib/site-config";
import {
  DEFAULT_CURRENCY,
  DEFAULT_LOCALE,
  normalizeCurrency,
  normalizeLocale,
} from "@/lib/money";
import {
  createSiteLogoSignedUrl,
  getSiteLogoStorage,
} from "@/lib/supabase/site-logo";
import type { SiteSettingsData } from "@/lib/site-settings-types";

export const SITE_SETTINGS_ID = "default";

function getPhoneFromUrl(url: string | undefined) {
  if (!url) return "";
  const parsedUrl = new URL(url);
  const phone =
    parsedUrl.hostname === "wa.me"
      ? parsedUrl.pathname.replace(/\D/g, "")
      : (parsedUrl.searchParams.get("phone") ?? "").replace(/\D/g, "");
  return phone ? `+${phone}` : "";
}

function formatPhone(phone: string | null) {
  const digits = phone?.replace(/\D/g, "") ?? "";
  return digits ? `+${digits}` : "";
}

function createWhatsappUrl(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits ? `https://wa.me/${digits}` : null;
}

export function normalizeWhatsappPhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits || null;
}

function getColor(value: string | null | undefined, fallback: string) {
  return value && /^#[0-9a-f]{6}$/i.test(value) ? value : fallback;
}

export const getSiteSettings = cache(async (): Promise<SiteSettingsData> => {
  const settings = await db.orm.public.SiteSetting.first({
    id: SITE_SETTINGS_ID,
  });
  let logoUrl = absoluteUrl(siteConfig.logo);

  if (settings?.logoPath) {
    const storage = await getSiteLogoStorage();
    logoUrl =
      (await createSiteLogoSignedUrl(storage, settings.logoPath)) ?? logoUrl;
  }

  const whatsappPhone = settings
    ? formatPhone(settings.whatsappPhone)
    : getPhoneFromUrl(siteConfig.social.whatsapp ?? undefined);

  return {
    businessName: settings?.businessName?.trim() || siteConfig.name,
    tagline: settings?.tagline?.trim() || siteConfig.tagline,
    description: settings?.description?.trim() || siteConfig.description,
    currency: normalizeCurrency(settings?.currency ?? "") ?? DEFAULT_CURRENCY,
    locale: normalizeLocale(settings?.locale ?? "") ?? DEFAULT_LOCALE,
    primaryColor: getColor(settings?.primaryColor, siteConfig.primaryColor),
    accentColor: getColor(settings?.accentColor, siteConfig.accentColor),
    logoUrl,
    contactPhone: settings?.contactPhone?.trim() ?? "",
    contactEmail: settings?.contactEmail?.trim() || null,
    instagramUrl: settings
      ? settings.instagramUrl
      : (siteConfig.social.instagram ?? null),
    tiktokUrl: settings ? settings.tiktokUrl : (siteConfig.social.tiktok ?? null),
    facebookUrl: settings
      ? settings.facebookUrl
      : (siteConfig.social.facebook ?? null),
    whatsappPhone,
    whatsappUrl: settings
      ? createWhatsappUrl(whatsappPhone)
      : (siteConfig.social.whatsapp ?? null),
  };
});
