import assert from "node:assert/strict";
import test from "node:test";
import {
  PAYMENT_PROOF_BUCKET,
  PAYMENT_PROOF_FILE_SIZE_LIMIT,
  PAYMENT_PROOF_MAX_BYTES,
  PAYMENT_PROOF_MAX_MB,
  PAYMENT_PROOF_MAX_REQUEST_BYTES,
  PAYMENT_PROOF_MIME_TYPES,
  getPaymentProofExtension,
  getFilenameExtension,
  validatePaymentProofFileBytes,
  validatePaymentProofFileMetadata,
} from "../lib/uploads/payment-proof.ts";

const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]);
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const WEBP = Uint8Array.from([
  0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00,
  0x57, 0x45, 0x42, 0x50,
]);

test("proof upload limits are centralized and consistent", () => {
  assert.equal(PAYMENT_PROOF_BUCKET, "payment-proofs");
  assert.equal(PAYMENT_PROOF_MAX_BYTES, 5 * 1024 * 1024);
  assert.equal(PAYMENT_PROOF_MAX_MB, 5);
  assert.equal(PAYMENT_PROOF_FILE_SIZE_LIMIT, "5MB");
  assert.equal(PAYMENT_PROOF_MAX_REQUEST_BYTES, PAYMENT_PROOF_MAX_BYTES + 64 * 1024);
  assert.deepEqual([...PAYMENT_PROOF_MIME_TYPES], [
    "image/jpeg",
    "image/png",
    "image/webp",
  ]);
});

test("filename extension mapping is case-insensitive and rejects missing/unknown extensions", () => {
  assert.equal(getFilenameExtension("proof.JPG"), "jpg");
  assert.equal(getFilenameExtension("C:\\fakepath\\proof.jpeg"), "jpeg");
  assert.equal(getFilenameExtension("proof"), "");
  assert.equal(getFilenameExtension("proof."), "");
  assert.equal(getFilenameExtension(".png"), "");
  assert.equal(getPaymentProofExtension("image/jpeg"), "jpg");
  assert.equal(getPaymentProofExtension("image/png"), "png");
  assert.equal(getPaymentProofExtension("image/webp"), "webp");
  assert.equal(getPaymentProofExtension("application/pdf"), null);
});

test("metadata validation enforces size, MIME allowlist and matching extension", () => {
  const valid = validatePaymentProofFileMetadata({
    name: "receipt.PNG",
    type: "image/png",
    size: 1024,
  });
  assert.deepEqual(valid, { ok: true, mimeType: "image/png", extension: "png" });

  const exactLimit = validatePaymentProofFileMetadata({
    name: "receipt.jpg",
    type: "image/jpeg",
    size: PAYMENT_PROOF_MAX_BYTES,
  });
  assert.equal(exactLimit.ok, true);

  assert.deepEqual(
    validatePaymentProofFileMetadata({
      name: "receipt.jpg",
      type: "image/jpeg",
      size: PAYMENT_PROOF_MAX_BYTES + 1,
    }),
    { ok: false, reason: "too_large" },
  );
  assert.deepEqual(
    validatePaymentProofFileMetadata({ name: "receipt.jpg", type: "image/jpeg", size: 0 }),
    { ok: false, reason: "empty" },
  );
  assert.deepEqual(
    validatePaymentProofFileMetadata({
      name: "receipt.pdf",
      type: "application/pdf",
      size: 10,
    }),
    { ok: false, reason: "unsupported_type" },
  );
  assert.deepEqual(
    validatePaymentProofFileMetadata({
      name: "receipt.php.jpg",
      type: "image/png",
      size: 10,
    }),
    { ok: false, reason: "invalid_extension" },
  );
  assert.deepEqual(
    validatePaymentProofFileMetadata({ name: "receipt", type: "image/webp", size: 10 }),
    { ok: false, reason: "invalid_extension" },
  );
  assert.deepEqual(
    validatePaymentProofFileMetadata({ name: "receipt.webp", type: "image/png", size: 10 }),
    { ok: false, reason: "invalid_extension" },
  );
});

test("magic-byte validation rejects disguised or truncated files", () => {
  assert.equal(validatePaymentProofFileBytes("image/jpeg", JPEG), true);
  assert.equal(validatePaymentProofFileBytes("image/png", PNG), true);
  assert.equal(validatePaymentProofFileBytes("image/webp", WEBP), true);

  assert.equal(validatePaymentProofFileBytes("image/png", JPEG), false);
  assert.equal(validatePaymentProofFileBytes("image/jpeg", Uint8Array.from([0x3c, 0x3f, 0x70])), false);
  assert.equal(validatePaymentProofFileBytes("image/png", new Uint8Array()), false);
  assert.equal(validatePaymentProofFileBytes("application/pdf", JPEG), false);
});
