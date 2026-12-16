import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { requireAdmin } from '@/lib/api/auth';
import { validationError } from '@/lib/api/errors';
import { handleError, ok } from '@/lib/api/response';
import {
  DEFAULT_CURRENCY,
  DEFAULT_LOCALE,
  normalizeCurrency,
  normalizeLocale,
  sumMoney,
} from '@/lib/money';
import {
  DEFAULT_TIMEZONE,
  addDaysToDateKey,
  formatInTimeZone,
  getDayBounds,
  getLocalDateKey,
  normalizeTimeZone,
} from '@/lib/timezone';
import { db } from '@/src/prisma/db';

const branchIdSchema = z.string().uuid();
const REVENUE_TARGET_MINOR = 4_000_000;

export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    const rawBranchId = request.nextUrl.searchParams.get('branchId');
    const branchId = rawBranchId && rawBranchId !== 'all'
      ? branchIdSchema.parse(rawBranchId)
      : undefined;

    const [siteSettings, branch] = await Promise.all([
      db.orm.public.SiteSetting.first({ id: 'default' }),
      branchId
        ? db.orm.public.Branch.first({ id: branchId })
        : Promise.resolve(null),
    ]);
    const currency = normalizeCurrency(siteSettings?.currency ?? '') ?? DEFAULT_CURRENCY;
    const locale = normalizeLocale(siteSettings?.locale ?? '') ?? DEFAULT_LOCALE;
    const timeZone = normalizeTimeZone(branch?.timezone ?? '') ?? DEFAULT_TIMEZONE;

    const now = new Date();
    const todayDateKey = getLocalDateKey(now, timeZone);
    const yesterdayDateKey = addDaysToDateKey(todayDateKey, -1);
    const weekStartDateKey = addDaysToDateKey(todayDateKey, -6);
    const { start: todayStart, end: tomorrowStart } = getDayBounds(todayDateKey, timeZone);
    const { start: yesterdayStart } = getDayBounds(yesterdayDateKey, timeZone);
    const { start: weekStart } = getDayBounds(weekStartDateKey, timeZone);

    const todayBookingsQuery = db.orm.public.Booking
      .where((booking) => booking.startsAt.gte(todayStart))
      .where((booking) => booking.startsAt.lt(tomorrowStart))
      .where((booking) => branchId ? booking.branchId.eq(branchId) : booking.id.isNotNull());
    const weekBookingsQuery = db.orm.public.Booking
      .where((booking) => booking.startsAt.gte(weekStart))
      .where((booking) => booking.startsAt.lt(tomorrowStart))
      .where((booking) => branchId ? booking.branchId.eq(branchId) : booking.id.isNotNull());
    const yesterdayBookingsQuery = db.orm.public.Booking
      .where((booking) => booking.startsAt.gte(yesterdayStart))
      .where((booking) => booking.startsAt.lt(todayStart))
      .where((booking) => branchId ? booking.branchId.eq(branchId) : booking.id.isNotNull());
    const barbersQuery = branchId
      ? db.orm.public.Barber.where({ branchId })
      : db.orm.public.Barber;

    const [todayBookings, yesterdayBookingCount, weekBookings, activeBarbers, totalBarbers] = await Promise.all([
      todayBookingsQuery
        .select('status')
        .include('transaction', (transaction) =>
          transaction.select('status', 'totalAmountMinor'),
        )
        .all(),
      yesterdayBookingsQuery.aggregate((aggregate) => ({ total: aggregate.count() })),
      weekBookingsQuery
        .select('startsAt', 'status')
        .include('transaction', (transaction) =>
          transaction.select('status', 'totalAmountMinor'),
        )
        .all(),
      barbersQuery
        .where((barber) => barber.isActive.eq(true))
        .aggregate((aggregate) => ({ total: aggregate.count() })),
      barbersQuery.aggregate((aggregate) => ({ total: aggregate.count() })),
    ]);

    const queueCount = todayBookings.filter((booking) =>
      booking.status === 'AWAITING_CONFIRMATION' ||
      (booking.status === 'PENDING_PAYMENT' && booking.transaction?.status === 'PENDING'),
    ).length;
    const revenueToday = sumMoney(
      todayBookings
        .filter((booking) => booking.transaction?.status === 'PAID')
        .map((booking) => booking.transaction!.totalAmountMinor),
    );

    const weeklyTrends = Array.from({ length: 7 }, (_, index) => {
      const dateKey = addDaysToDateKey(weekStartDateKey, index);
      const { start: dayStart, end: dayEnd } = getDayBounds(dateKey, timeZone);
      const dayBookings = weekBookings.filter(
        (booking) => booking.startsAt >= dayStart && booking.startsAt < dayEnd,
      );
      const revenue = sumMoney(
        dayBookings
          .filter((booking) => booking.transaction?.status === 'PAID')
          .map((booking) => booking.transaction!.totalAmountMinor),
      );

      return {
        day: formatInTimeZone(dayStart, timeZone, locale, {
          weekday: 'short',
          day: '2-digit',
        }).toUpperCase(),
        revenue,
        bookings: dayBookings.length,
      };
    });

    const completedCount = todayBookings.filter((booking) => booking.status === 'COMPLETED').length;
    const inProgressCount = todayBookings.filter((booking) => booking.status === 'CONFIRMED').length;
    const growthPercentage = yesterdayBookingCount.total
      ? Math.round(((todayBookings.length - yesterdayBookingCount.total) / yesterdayBookingCount.total) * 100)
      : todayBookings.length > 0 ? 100 : 0;
    const revenueTarget = REVENUE_TARGET_MINOR;

    return ok({
      currency,
      locale,
      timeZone,
      metrics: {
        totalBookingsToday: todayBookings.length,
        growthPercentage,
        completedCount,
        inProgressCount,
        queueCount,
        revenueToday,
        revenueTarget,
        targetAchievedPercent: Math.min(
          100,
          Math.round((revenueToday / revenueTarget) * 1000) / 10,
        ),
        chairUtilizationPercent: activeBarbers.total
          ? Math.round((inProgressCount / activeBarbers.total) * 1000) / 10
          : 0,
        activeChairs: inProgressCount,
        totalChairs: totalBarbers.total,
        softLockAlertCount: todayBookings.filter((booking) =>
          booking.status === 'AWAITING_CONFIRMATION',
        ).length,
      },
      weeklyTrends,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return handleError(validationError('branchId tidak valid'));
    }
    return handleError(error);
  }
}
