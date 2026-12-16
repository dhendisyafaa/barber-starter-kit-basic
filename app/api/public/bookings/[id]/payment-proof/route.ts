import type { NextRequest } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/api/auth";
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
import { canAccessBookingAsCustomerOrGuest } from "@/lib/api/booking-access";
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

    const user = await getSession();
    let profileRole: string | null = null;
    let profileCustomerId: string | null = null;
    if (user) {
      const profile = await db.orm.public.Profile.first({
        authUserId: user.id,
      });
      profileRole = profile?.role ?? null;
      if (profile) {
        const customer = await db.orm.public.Customer.first({
          profileId: profile.id,
        });
        profileCustomerId = customer?.id ?? null;
      }
    }

    const guestToken = request.headers.get("x-booking-access-token") ?? "";
    if (!canAccessBookingAsCustomerOrGuest({
      profileRole,
      profileCustomerId,
      bookingCustomerId: booking.customerId,
      guestTokenValid: verifyGuestBookingAccessToken(guestToken, booking.id),
    })) {
      throw forbidden(
        "Anda tidak memiliki akses untuk mengirim bukti booking ini",
      );
    }
    if (booking.status !== "PENDING_PAYMENT") {
      throw unprocessable("Booking ini tidak lagi menunggu pembayaran");
    }
    if (booking.holdExpiresAt && booking.holdExpiresAt <= new Date()) {
      await notifyBookingEvent({ event: "hold_expired", bookingId: id });
      throw unprocessable(
        "Waktu pembayaran telah habis. Silakan buat booking baru",
      );
    }

    const contentType =
      request.headers.get("content-type")?.toLowerCase() ?? "";
    if (
      !contentType.startsWith("multipart/form-data;") ||
      !contentType.includes("boundary=")
    ) {
      throw validationError("Request harus berupa multipart/form-data");
    }

    const contentLength = Number(request.headers.get("content-length"));
    if (!Number.isSafeInteger(contentLength) || contentLength <= 0) {
      throw validationError("Content-Length upload tidak valid");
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
        'File bukti transfer wajib diunggah dengan field "proof"',
      );
    }

    const metadata = validatePaymentProofFileMetadata({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (!metadata.ok) {
      if (metadata.reason === "unsupported_type") {
        throw validationError("Gunakan file JPEG, PNG, atau WebP");
      }
      if (metadata.reason === "invalid_extension") {
        throw validationError(
          "Ekstensi file harus sesuai dengan tipe gambar (jpg/jpeg, png, atau webp)",
        );
      }
      throw unprocessable(
        `Ukuran file harus lebih dari 0 dan maksimal ${PAYMENT_PROOF_MAX_MB} MB`,
      );
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!validatePaymentProofFileBytes(metadata.mimeType, bytes)) {
      throw validationError(
        "Isi file tidak sesuai dengan tipe gambar yang diizinkan",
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
