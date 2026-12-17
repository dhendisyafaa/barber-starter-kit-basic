import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { forbidden, notFound } from '@/lib/api/errors';
import { assertSameOrigin, readJson } from '@/lib/api/request';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/api/rate-limit';
import { handleError, ok } from '@/lib/api/response';
import { verifyGuestBookingAccessToken } from '@/lib/api/guest-booking-access';
import { confirmCashBooking } from '@/lib/services/booking.service';
import { db } from '@/src/prisma/db';
import { notifyBookingEvent } from '@/lib/notifications/service';

const cashPaymentSchema = z.object({
  paymentOptionId: z.string().uuid(),
}).strict();

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    enforceRateLimit(request, "cash-payment", RATE_LIMITS.cashPaymentConfirm);
    const { id } = await params;
    z.string().uuid().parse(id);

    const booking = await db.orm.public.Booking.first({ id });
    if (!booking) throw notFound('Booking');

    const guestToken = request.headers.get('x-booking-access-token') ?? '';
    if (!verifyGuestBookingAccessToken(guestToken, booking.id)) {
      throw forbidden('You do not have access to confirm this booking');
    }

    const input = cashPaymentSchema.parse(await readJson(request));
    if (booking.holdExpiresAt && booking.holdExpiresAt <= new Date()) {
      await notifyBookingEvent({ event: 'hold_expired', bookingId: id });
    }
    const result = await confirmCashBooking(id, input.paymentOptionId);
    await notifyBookingEvent({
      event: 'booking_confirmed',
      bookingId: id,
      paymentId: result.payment.id,
    });

    return ok({
      bookingId: id,
      bookingStatus: 'CONFIRMED',
      paymentId: result.payment.id,
    });
  } catch (error) {
    return handleError(error);
  }
}
