import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  forbidden,
  notFound,
  payloadTooLarge,
  unprocessable,
  validationError,
} from "@/lib/api/errors";
import { assertSameOrigin } from "@/lib/api/request";
import { enforceRateLimit, RATE_LIMITS } from "@/lib/api/rate-limit";
import { handleError, ok } from "@/lib/api/response";
import { verifyGuestBookingAccessToken } from "@/lib/api/guest-booking-access";
import { markBookingAwaitingConfirmation } from "@/lib/services/booking.service";
import { getPrivateStorageBucket } from "@/lib/supabase/private-storage";
import {
  PAYMENT_PROOF_BUCKET,
  PAYMENT_PROOF_FILE_SIZE_LIMIT,
  PAYMENT_PROOF_MAX_MB,
  PAYMENT_PROOF_MAX_REQUEST_BYTES,
  PAYMENT_PROOF_MIME_TYPES,
  validatePaymentProofFileBytes,
  validatePaymentProofFileMetadata,
} from "@/lib/uploads/payment-proof";
import { db } from "@/src/prisma/db";
import { notifyBookingEvent } from "@/lib/notifications/service";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    enforceRateLimit(request, "payment-proof", RATE_LIMITS.paymentProofUpload);
    const { id } = await params;
    z.string().uuid().parse(id);

    const booking = await db.orm.public.Booking.first({ id });
    if (!booking) throw notFound("Booking");

    const guestToken = request.headers.get("x-booking-access-token") ?? "";
    if (!verifyGuestBookingAccessToken(guestToken, booking.id)) {
      throw forbidden(
        "You do not have access to submit proof for this booking",
      );
    }
    if (booking.status !== "PENDING_PAYMENT") {
      throw unprocessable("This booking is no longer awaiting payment");
    }
    if (booking.holdExpiresAt && booking.holdExpiresAt <= new Date()) {
      await notifyBookingEvent({ event: "hold_expired", bookingId: id });
      throw unprocessable(
        "The payment window has expired. Please create a new booking",
      );
    }

    const contentType =
      request.headers.get("content-type")?.toLowerCase() ?? "";
    if (
      !contentType.startsWith("multipart/form-data;") ||
      !contentType.includes("boundary=")
    ) {
      throw validationError("Request must be multipart/form-data");
    }

    const contentLength = Number(request.headers.get("content-length"));
    if (!Number.isSafeInteger(contentLength) || contentLength <= 0) {
      throw validationError("Invalid upload Content-Length");
    }
    if (contentLength > PAYMENT_PROOF_MAX_REQUEST_BYTES) {
      throw payloadTooLarge();
    }

    const formData = await request.formData();
    const file = formData.get("proof");
    const paymentOptionId = z
      .string()
      .uuid()
      .parse(formData.get("paymentOptionId"));

    if (!file || !(file instanceof File)) {
      throw validationError(
        'A payment proof file must be uploaded in the "proof" field',
      );
    }

    const metadata = validatePaymentProofFileMetadata({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (!metadata.ok) {
      if (metadata.reason === "unsupported_type") {
        throw validationError("Use a JPEG, PNG, or WebP file");
      }
      if (metadata.reason === "invalid_extension") {
        throw validationError(
          "The file extension must match the image type (jpg/jpeg, png, or webp)",
        );
      }
      throw unprocessable(
        `File size must be greater than 0 and at most ${PAYMENT_PROOF_MAX_MB} MB`,
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!validatePaymentProofFileBytes(metadata.mimeType, bytes)) {
      throw validationError(
        "The file contents do not match an allowed image type",
      );
    }

    const storagePath = `${id}/${crypto.randomUUID()}.${metadata.extension}`;
    const storage = await getPrivateStorageBucket(PAYMENT_PROOF_BUCKET, {
      fileSizeLimit: PAYMENT_PROOF_FILE_SIZE_LIMIT,
      allowedMimeTypes: [...PAYMENT_PROOF_MIME_TYPES],
    });
    const { error: uploadError } = await storage.upload(storagePath, bytes, {
      contentType: metadata.mimeType,
      upsert: false,
    });
    if (uploadError) throw uploadError;

    let result;
    try {
      result = await markBookingAwaitingConfirmation(
        id,
        storagePath,
        paymentOptionId,
      );
    } catch (error) {
      const { error: cleanupError } = await storage.remove([storagePath]);
      if (cleanupError)
        console.error("[Payment proof cleanup failed]", cleanupError);
      throw error;
    }

    await notifyBookingEvent({
      event: "payment_proof_received",
      bookingId: id,
      paymentId: result.payment.id,
    });

    return ok({
      bookingId: id,
      bookingStatus: "AWAITING_CONFIRMATION",
      paymentId: result.payment.id,
      proofStoragePath: storagePath,
    });
  } catch (error) {
    return handleError(error);
  }
}
