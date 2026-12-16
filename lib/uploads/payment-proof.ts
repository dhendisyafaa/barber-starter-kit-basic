/**
 * Shared payment proof validation rules used by the UI and API.
 * Pure module (no server-only/database imports) so client validation and the
 * upload route enforce exactly the same size, MIME type and extension limits.
 */
export const PAYMENT_PROOF_BUCKET = 'payment-proofs';
export const PAYMENT_PROOF_MAX_BYTES = 5 * 1024 * 1024;
export const PAYMENT_PROOF_MAX_MB = PAYMENT_PROOF_MAX_BYTES / (1024 * 1024);
export const PAYMENT_PROOF_FILE_SIZE_LIMIT = `${PAYMENT_PROOF_MAX_MB}MB`;
export const PAYMENT_PROOF_MAX_REQUEST_BYTES = PAYMENT_PROOF_MAX_BYTES + 64 * 1024;
export const PAYMENT_PROOF_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type PaymentProofMimeType = (typeof PAYMENT_PROOF_MIME_TYPES)[number];

const ALLOWED_EXTENSIONS: Record<PaymentProofMimeType, readonly string[]> = {
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
};

export type PaymentProofMetadataError =
  | 'empty'
  | 'too_large'
  | 'unsupported_type'
  | 'invalid_extension';

export type PaymentProofMetadataResult =
  | { ok: true; mimeType: PaymentProofMimeType; extension: string }
  | { ok: false; reason: PaymentProofMetadataError };

export function getPaymentProofExtension(
  mimeType: string,
): string | null {
  if (mimeType === 'image/jpeg') return 'jpg';
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  return null;
}

export function getFilenameExtension(filename: string): string {
  const base = filename.split(/[\\/]/).pop() ?? '';
  const dot = base.lastIndexOf('.');
  if (dot <= 0 || dot === base.length - 1) return '';
  return base.slice(dot + 1).toLowerCase();
}

export function validatePaymentProofFileMetadata(file: {
  name: string;
  type: string;
  size: number;
}): PaymentProofMetadataResult {
  const mimeType = PAYMENT_PROOF_MIME_TYPES.find((candidate) => candidate === file.type);
  if (!mimeType) return { ok: false, reason: 'unsupported_type' };
  if (!Number.isSafeInteger(file.size) || file.size <= 0) {
    return { ok: false, reason: 'empty' };
  }
  if (file.size > PAYMENT_PROOF_MAX_BYTES) {
    return { ok: false, reason: 'too_large' };
  }
  const extension = getFilenameExtension(file.name);
  if (!extension || !ALLOWED_EXTENSIONS[mimeType].includes(extension)) {
    return { ok: false, reason: 'invalid_extension' };
  }
  return { ok: true, mimeType, extension: getPaymentProofExtension(mimeType)! };
}

const FILE_SIGNATURES: Record<PaymentProofMimeType, (bytes: Uint8Array) => boolean> = {
  'image/jpeg': (bytes) =>
    bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
  'image/png': (bytes) =>
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a,
  'image/webp': (bytes) =>
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50,
};

/** Checks the file magic bytes against the declared, allowlisted image MIME type. */
export function validatePaymentProofFileBytes(
  mimeType: string,
  bytes: Uint8Array,
): boolean {
  if (!(PAYMENT_PROOF_MIME_TYPES as readonly string[]).includes(mimeType)) {
    return false;
  }
  return FILE_SIGNATURES[mimeType as PaymentProofMimeType](bytes);
}
