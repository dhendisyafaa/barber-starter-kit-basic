import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/api/auth';
import { validationError } from '@/lib/api/errors';
import { handleError, ok } from '@/lib/api/response';
import { getBlockedInterval } from '@/lib/services/booking-intervals';
import {
  DEFAULT_CURRENCY,
  DEFAULT_LOCALE,
  normalizeCurrency,
  normalizeLocale,
} from '@/lib/money';
import {
  DEFAULT_TIMEZONE,
  getDayBounds,
  getLocalDateKey,
  normalizeTimeZone,
} from '@/lib/timezone';
import { db } from '@/src/prisma/db';

const branchIdSchema = z.string().uuid();
const REPORT_WINDOW_MS = 48 * 60 * 60 * 1000;

export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    const rawBranchId = request.nextUrl.searchParams.get('branchId');
    const branchId = rawBranchId && rawBranchId !== 'all'
      ? branchIdSchema.parse(rawBranchId)
      : undefined;

    const siteSettings = await db.orm.public.SiteSetting.first({ id: 'default' });
    const currency = normalizeCurrency(siteSettings?.currency ?? '') ?? DEFAULT_CURRENCY;
    const locale = normalizeLocale(siteSettings?.locale ?? '') ?? DEFAULT_LOCALE;

    const now = new Date();
    // Each barber's "today" is evaluated in its own branch timezone. Fetch a
    // broad absolute window that covers the local day in every timezone, then
    // filter precisely per barber below.
    const windowStart = new Date(now.getTime() - REPORT_WINDOW_MS);
    const windowEnd = new Date(now.getTime() + REPORT_WINDOW_MS);

    const barbers = await db.orm.public.Barber
      .where({ isActive: true, ...(branchId ? { branchId } : {}) })
      .include('branch', (branch) =>
        branch.select('id', 'name', 'slug', 'timezone'),
      )
      .include('bookings', (bookings) =>
        bookings
          .where((booking) => booking.startsAt.gte(windowStart))
          .where((booking) => booking.startsAt.lt(windowEnd))
          .select('id', 'status', 'startsAt', 'endsAt', 'bufferMinutesSnapshot')
          .include('customer', (customer) => customer.select('name'))
          .include('items', (items) => items.select('serviceNameSnapshot')),
      )
      .orderBy((barber) => barber.name.asc())
      .all();

    const roster = barbers.map((barber) => {
      const timeZone =
        normalizeTimeZone(barber.branch?.timezone ?? '') ?? DEFAULT_TIMEZONE;
      const todayDateKey = getLocalDateKey(now, timeZone);
      const { start: dayStart, end: dayEnd } = getDayBounds(todayDateKey, timeZone);
      const todayBookings = barber.bookings.filter(
        (booking) => booking.startsAt >= dayStart && booking.startsAt < dayEnd,
      );

      // Occupancy (including the booking's trailing buffer) decides whether the
      // barber is currently busy. Customer-visible duration/progress stay based
      // on the service interval [startsAt, endsAt).
      const currentBooking = todayBookings.find((booking) => {
        if (booking.status !== 'CONFIRMED') return false;
        const blocked = getBlockedInterval(
          booking.startsAt,
          booking.endsAt,
          booking.bufferMinutesSnapshot,
        );
        return booking.startsAt <= now && blocked.endsAt > now;
      });
      const nextBooking = todayBookings
        .filter((booking) => booking.startsAt > now)
        .sort((left, right) => left.startsAt.getTime() - right.startsAt.getTime())[0];
      const booking = currentBooking ?? nextBooking;
      const duration = booking
        ? Math.max(0, Math.round((booking.endsAt.getTime() - booking.startsAt.getTime()) / 60_000))
        : 0;
      const elapsed = currentBooking
        ? Math.min(
            Math.max(0, Math.round((now.getTime() - currentBooking.startsAt.getTime()) / 60_000)),
            duration,
          )
        : 0;
      const formatTime = (date: Date) =>
        new Intl.DateTimeFormat(locale, {
          timeZone,
          hour: '2-digit',
          minute: '2-digit',
        }).format(date);

      return {
        id: barber.id,
        name: barber.name,
        nickname: barber.name.toUpperCase().slice(0, 12),
        branch: barber.branch?.name ?? '',
        branchCode: barber.branch?.slug.toUpperCase() ?? '',
        chairNo: 'CAPSTER',
        status: currentBooking ? 'IN_SERVICE' : 'AVAILABLE',
        statusText: currentBooking ? 'SEDANG MELAYANI' : 'SIAP MELAYANI',
        customerName: currentBooking?.customer?.name ?? '-',
        serviceName: booking?.items.map((item) => item.serviceNameSnapshot).join(' + ') ??
          (nextBooking ? 'PESANAN BERIKUTNYA' : 'BELUM ADA PESANAN'),
        startTime: booking ? formatTime(booking.startsAt) : '-',
        estimatedFinish: booking ? formatTime(booking.endsAt) : '-',
        elapsedMinutes: elapsed,
        totalMinutes: duration,
        progressPercent: duration ? Math.min(100, Math.round((elapsed / duration) * 100)) : 0,
        todayCuts: todayBookings.filter((item) => item.status === 'COMPLETED').length,
      };
    });

    return ok({
      currency,
      locale,
      barbers,
      roster,
      totalOnDuty: roster.filter((item) => item.status === 'IN_SERVICE').length,
      totalChairs: roster.length,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return handleError(validationError('branchId tidak valid'));
    }
    return handleError(error);
  }
}
