import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { forbidden, notFound } from '@/lib/api/errors';
import { getSession } from '@/lib/api/auth';
import { assertSameOrigin, readJson } from '@/lib/api/request';
import { handleError, ok } from '@/lib/api/response';
import { verifyGuestBookingAccessToken } from '@/lib/api/guest-booking-access';
import { confirmCashBooking } from '@/lib/services/booking.service';
import { db } from '@/src/prisma/db';

const cashPaymentSchema = z.object({
  paymentOptionId: z.string().uuid(),
}).strict();

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const { id } = await params;
    z.string().uuid().parse(id);

    const booking = await db.orm.public.Booking.first({ id });
    if (!booking) throw notFound('Booking');

    const user = await getSession();
    let isOwner = false;
    if (user) {
      const profile = await db.orm.public.Profile.first({
        authUserId: user.id,
      });
      if (profile?.role === 'CUSTOMER') {
        const customer = await db.orm.public.Customer.first({
          profileId: profile.id,
        });
        isOwner = customer?.id === booking.customerId;
      }
    }

    const guestToken = request.headers.get('x-booking-access-token') ?? '';
    if (!isOwner && !verifyGuestBookingAccessToken(guestToken, booking.id)) {
      throw forbidden('Anda tidak memiliki akses untuk mengonfirmasi booking ini');
    }

    const input = cashPaymentSchema.parse(await readJson(request));
    const result = await confirmCashBooking(id, input.paymentOptionId);

    return ok({
      bookingId: id,
      bookingStatus: 'CONFIRMED',
      paymentId: result.payment.id,
    });
  } catch (error) {
    return handleError(error);
  }
}
