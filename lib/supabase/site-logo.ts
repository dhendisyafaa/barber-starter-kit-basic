import "server-only";
import { getPrivateStorageBucket } from "./private-storage";

export const SITE_LOGO_MAX_BYTES = 5 * 1024 * 1024;
export const SITE_LOGO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export async function getSiteLogoStorage() {
  return getPrivateStorageBucket("site-logos", {
    fileSizeLimit: "5MB",
    allowedMimeTypes: [...SITE_LOGO_TYPES],
  });
}

function isMissingStorageObject(error: unknown) {
  if (!error || typeof error !== "object") return false;

  const storageError = error as {
    code?: unknown;
    namespace?: unknown;
    statusCode?: unknown;
  };

  return (
    storageError.namespace === "storage" &&
    (storageError.statusCode === "404" || storageError.code === "NoSuchKey")
  );
}

export async function createSiteLogoSignedUrl(
  storage: Awaited<ReturnType<typeof getSiteLogoStorage>>,
  imagePath: string,
) {
  try {
    const { data, error } = await storage.createSignedUrl(imagePath, 3600);
    if (error) {
      if (isMissingStorageObject(error)) return null;
      throw error;
    }

    return data.signedUrl;
  } catch (error) {
    if (isMissingStorageObject(error)) return null;
    throw error;
  }
}
