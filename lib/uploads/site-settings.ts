import { payloadTooLarge, unprocessable, validationError } from "@/lib/api/errors";
import { siteSettingsSchema } from "@/lib/schemas/site-settings.schema";
import { SITE_LOGO_MAX_BYTES, SITE_LOGO_TYPES } from "@/lib/supabase/site-logo";

const MAX_REQUEST_BYTES = SITE_LOGO_MAX_BYTES + 64 * 1024;
const FILE_SIGNATURES: Record<string, (bytes: Uint8Array) => boolean> = {
  "image/jpeg": (bytes) =>
    bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  "image/png": (bytes) =>
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a,
  "image/webp": (bytes) =>
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50,
};

function getTextField(formData: FormData, name: string) {
  const value = formData.get(name);
  if (value === null) return "";
  if (typeof value !== "string") {
    throw validationError(`Invalid field: ${name}`);
  }
  return value;
}

export async function readSiteSettingsUpload(request: Request) {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.startsWith("multipart/form-data;") || !contentType.includes("boundary=")) {
    throw validationError("Request must be multipart/form-data");
  }

  const contentLength = Number(request.headers.get("content-length"));
  if (!Number.isSafeInteger(contentLength) || contentLength <= 0) {
    throw validationError("Invalid upload Content-Length");
  }
  if (contentLength > MAX_REQUEST_BYTES) throw payloadTooLarge();

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    throw validationError("Invalid site settings form");
  }

  const logoEntry = formData.get("logo");
  if (logoEntry !== null && !(logoEntry instanceof File)) {
    throw validationError("Invalid logo file");
  }
  const file =
    logoEntry instanceof File && logoEntry.name !== "" ? logoEntry : null;
  if (file && (file.size <= 0 || file.size > SITE_LOGO_MAX_BYTES)) {
    throw unprocessable("Logo size must be greater than 0 and at most 5 MB");
  }
  if (file && !(SITE_LOGO_TYPES as readonly string[]).includes(file.type)) {
    throw validationError("Logo must be a JPEG, PNG, or WebP file");
  }

  const clearLogoValue = getTextField(formData, "clearLogo");
  if (clearLogoValue && clearLogoValue !== "true" && clearLogoValue !== "false") {
    throw validationError("Invalid clear logo option");
  }
  const clearLogo = clearLogoValue === "true";
  if (file && clearLogo) {
    throw validationError("Choose either a new logo upload or a logo reset, not both");
  }

  const input = siteSettingsSchema.parse({
    businessName: getTextField(formData, "businessName"),
    tagline: getTextField(formData, "tagline"),
    description: getTextField(formData, "description"),
    currency: getTextField(formData, "currency"),
    locale: getTextField(formData, "locale"),
    primaryColor: getTextField(formData, "primaryColor"),
    accentColor: getTextField(formData, "accentColor"),
    contactPhone: getTextField(formData, "contactPhone"),
    contactEmail: getTextField(formData, "contactEmail"),
    instagramUrl: getTextField(formData, "instagramUrl"),
    tiktokUrl: getTextField(formData, "tiktokUrl"),
    facebookUrl: getTextField(formData, "facebookUrl"),
    whatsappPhone: getTextField(formData, "whatsappPhone"),
  });
  const bytes = file ? new Uint8Array(await file.arrayBuffer()) : null;
  if (file && bytes && !FILE_SIGNATURES[file.type]?.(bytes)) {
    throw validationError("The file contents do not match an allowed logo type");
  }

  return { input, file, bytes, clearLogo };
}
