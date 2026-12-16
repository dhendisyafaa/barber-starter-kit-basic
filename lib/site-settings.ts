import "server-only";
import { db } from "@/src/prisma/db";
import { absoluteUrl, siteConfig } from "@/lib/site-config";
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

export async function getSiteSettings(): Promise<SiteSettingsData> {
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
    : getPhoneFromUrl(siteConfig.social.whatsapp);

  return {
    logoUrl,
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
}
