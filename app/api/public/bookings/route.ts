import type { NextRequest } from 'next/server';
import { createBookingSchema } from '@/lib/schemas/booking.schema';
import { createBooking } from '@/lib/services/booking.service';
import { assertSameOrigin, readJson } from '@/lib/api/request';
import { enforceRateLimit, RATE_LIMITS } from '@/lib/api/rate-limit';
import { created, handleError } from '@/lib/api/response';
import { createGuestBookingAccessToken } from '@/lib/api/guest-booking-access';
import { notifyBookingEvent } from '@/lib/notifications/service';

export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    enforceRateLimit(request, 'booking-create', RATE_LIMITS.publicBookingCreate);
    const body = await readJson(request, 16 * 1024);
    const input = createBookingSchema.parse(body);

    const booking = await createBooking(input, null);
    await notifyBookingEvent({ event: 'booking_created', bookingId: booking.id });
    return created({
      id: booking.id,
      status: booking.status,
      holdExpiresAt: booking.holdExpiresAt,
      startsAt: booking.startsAt,
      endsAt: booking.endsAt,
      branchId: booking.branchId,
      barberId: booking.barberId,
      currency: booking.currency,
      items: booking.items,
      ...(booking.holdExpiresAt
        ? { guestAccessToken: createGuestBookingAccessToken(booking.id, booking.holdExpiresAt) }
        : {}),
    });
  } catch (error) {
    return handleError(error);
  }
}
