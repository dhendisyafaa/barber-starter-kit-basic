import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { forbidden, notFound } from '@/lib/api/errors';
import { getSession } from '@/lib/api/auth';
import { assertSameOrigin, readJson } from '@/lib/api/request';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/api/rate-limit';
import { handleError, ok } from '@/lib/api/response';
import { verifyGuestBookingAccessToken } from '@/lib/api/guest-booking-access';
import { canAccessBookingAsCustomerOrGuest } from '@/lib/api/booking-access';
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

    const guestToken = request.headers.get('x-booking-access-token') ?? '';
    if (!canAccessBookingAsCustomerOrGuest({
      profileRole,
      profileCustomerId,
      bookingCustomerId: booking.customerId,
      guestTokenValid: verifyGuestBookingAccessToken(guestToken, booking.id),
    })) {
      throw forbidden('Anda tidak memiliki akses untuk mengonfirmasi booking ini');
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
