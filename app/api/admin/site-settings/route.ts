import type { NextRequest } from "next/server";
import { assertSameOrigin } from "@/lib/api/request";
import { requireAdmin } from "@/lib/api/auth";
import { notFound } from "@/lib/api/errors";
import { handleError, ok } from "@/lib/api/response";
import { getSiteSettings, normalizeWhatsappPhone, SITE_SETTINGS_ID } from "@/lib/site-settings";
import { getSiteLogoStorage } from "@/lib/supabase/site-logo";
import { readSiteSettingsUpload } from "@/lib/uploads/site-settings";
import { db } from "@/src/prisma/db";

export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    return ok(await getSiteSettings());
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: NextRequest) {
  let storage: Awaited<ReturnType<typeof getSiteLogoStorage>> | null = null;
  let newLogoPath: string | null = null;
  let uploaded = false;
  let settingsSaved = false;

  try {
    assertSameOrigin(request);
    await requireAdmin(request);

    const { input, file, bytes, clearLogo } = await readSiteSettingsUpload(request);
    const existing = await db.orm.public.SiteSetting.first({
      id: SITE_SETTINGS_ID,
    });

    if (file && bytes) {
      storage = await getSiteLogoStorage();
      const extension = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
      newLogoPath = `${crypto.randomUUID()}.${extension}`;
      const { error } = await storage.upload(newLogoPath, bytes, {
        contentType: file.type,
        upsert: false,
      });
      if (error) throw error;
      uploaded = true;
    }

    const logoPath = clearLogo
      ? null
      : (newLogoPath ?? existing?.logoPath ?? null);
    const values = {
      businessName: input.businessName,
      tagline: input.tagline,
      description: input.description,
      currency: input.currency,
      locale: input.locale,
      primaryColor: input.primaryColor.toLowerCase(),
      accentColor: input.accentColor.toLowerCase(),
      contactPhone: input.contactPhone || null,
      contactEmail: input.contactEmail || null,
      instagramUrl: input.instagramUrl || null,
      tiktokUrl: input.tiktokUrl || null,
      facebookUrl: input.facebookUrl || null,
      whatsappPhone: normalizeWhatsappPhone(input.whatsappPhone),
      logoPath,
    };

    const saved = existing
      ? await db.transaction(async (tx) =>
          tx.orm.public.SiteSetting.where({ id: SITE_SETTINGS_ID }).update(values),
        )
      : await db.transaction(async (tx) =>
          tx.orm.public.SiteSetting.create({
            id: SITE_SETTINGS_ID,
            ...values,
          }),
        );
    if (!saved) throw notFound("Pengaturan situs");
    settingsSaved = true;

    if (existing?.logoPath && existing.logoPath !== logoPath) {
      storage ??= await getSiteLogoStorage();
      const { error } = await storage.remove([existing.logoPath]);
      if (error) console.error("[Old site logo cleanup failed]", error);
    }

    return ok(await getSiteSettings());
  } catch (error) {
    if (uploaded && !settingsSaved && storage && newLogoPath) {
      const { error: cleanupError } = await storage.remove([newLogoPath]);
      if (cleanupError) {
        console.error("[Site logo upload cleanup failed]", cleanupError);
      }
    }
    return handleError(error);
  }
}
