import 'server-only';
import { createSupabaseAdminClient } from './admin';

type BucketPolicy = {
  fileSizeLimit: string;
  allowedMimeTypes: string[];
};

function fileSizeLimitToBytes(limit: string): number | null {
  const match = /^(\d+)\s*(KB|MB|GB)?$/i.exec(limit.trim());
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = (match[2] ?? '').toUpperCase();
  const multiplier =
    unit === 'GB'
      ? 1024 * 1024 * 1024
      : unit === 'MB'
        ? 1024 * 1024
        : unit === 'KB'
          ? 1024
          : 1;
  return amount * multiplier;
}

function sameMimeSet(
  existing: string[] | null | undefined,
  expected: string[],
): boolean {
  if (!existing || existing.length !== expected.length) return false;
  const existingSet = new Set(existing.map((type) => type.toLowerCase()));
  return expected.every((type) => existingSet.has(type.toLowerCase()));
}

/**
 * Returns a server-only client for a PRIVATE storage bucket and enforces the
 * requested bucket policy (private visibility, max file size, MIME allowlist).
 * Existing buckets are updated when their policy drifted so limits configured
 * in older deployments cannot stay looser than the application validation.
 */
export async function getPrivateStorageBucket(
  bucketName: string,
  policy: BucketPolicy,
) {
  const storage = createSupabaseAdminClient().storage;
  const existing = await storage.getBucket(bucketName);

  if (existing.error) {
    const created = await storage.createBucket(bucketName, {
      public: false,
      fileSizeLimit: policy.fileSizeLimit,
      allowedMimeTypes: policy.allowedMimeTypes,
    });

    if (created.error) {
      const verified = await storage.getBucket(bucketName);
      if (verified.error) throw created.error;
      if (verified.data.public) {
        throw new Error(`Storage bucket "${bucketName}" must be private`);
      }
    }
  } else if (existing.data.public) {
    throw new Error(`Storage bucket "${bucketName}" must be private`);
  }

  const expectedBytes = fileSizeLimitToBytes(policy.fileSizeLimit);
  const needsUpdate =
    !existing.data ||
    expectedBytes === null ||
    existing.data.file_size_limit !== expectedBytes ||
    !sameMimeSet(existing.data.allowed_mime_types, policy.allowedMimeTypes);

  if (needsUpdate) {
    const updated = await storage.updateBucket(bucketName, {
      public: false,
      fileSizeLimit: policy.fileSizeLimit,
      allowedMimeTypes: policy.allowedMimeTypes,
    });
    if (updated.error) throw updated.error;
  }

  return storage.from(bucketName);
}
