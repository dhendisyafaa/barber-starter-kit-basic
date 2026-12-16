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
} from '@/lib/money';
import {
  DEFAULT_TIMEZONE,
  addDaysToDateKey,
  getDayBounds,
  getLocalDateKey,
  normalizeTimeZone,
} from '@/lib/timezone';
import { db } from '@/src/prisma/db';

const CHART_COLORS = ['#0033A0', '#2563EB', '#B91C1C', '#64748B', '#B45309'];

export async function GET(request: NextRequest) {
  try {
    await requireAdmin(request);
    const rawBranchId = request.nextUrl.searchParams.get('branchId');
    let branchId: string | undefined;
    if (rawBranchId && rawBranchId !== 'all') {
      const parsed = z.string().uuid().safeParse(rawBranchId);
      if (!parsed.success) throw validationError('branchId tidak valid');
      branchId = parsed.data;
    }

    const [siteSettings, branch] = await Promise.all([
      db.orm.public.SiteSetting.first({ id: 'default' }),
      branchId
        ? db.orm.public.Branch.first({ id: branchId })
        : Promise.resolve(null),
    ]);
    const currency = normalizeCurrency(siteSettings?.currency ?? '') ?? DEFAULT_CURRENCY;
    const locale = normalizeLocale(siteSettings?.locale ?? '') ?? DEFAULT_LOCALE;
    const timeZone = normalizeTimeZone(branch?.timezone ?? '') ?? DEFAULT_TIMEZONE;

    const todayDateKey = getLocalDateKey(new Date(), timeZone);
    const sinceDateKey = addDaysToDateKey(todayDateKey, -30);
    const since = getDayBounds(sinceDateKey, timeZone).start;

    const bookingsQuery = db.orm.public.Booking
      .where({ status: 'COMPLETED' })
      .where((booking) => booking.startsAt.gte(since));
    const bookings = await (branchId
      ? bookingsQuery.where({ branchId })
      : bookingsQuery)
      .include('items', (items) =>
        items.select('serviceId', 'serviceNameSnapshot', 'unitPriceMinorSnapshot'),
      )
      .all();
    const items = bookings.flatMap((booking) => booking.items);

    const totals = new Map<string, {
      id: string;
      name: string;
      priceMinor: number;
      orderCount: number;
    }>();

    for (const item of items) {
      const current = totals.get(item.serviceId) ?? {
        id: item.serviceId,
        name: item.serviceNameSnapshot,
        priceMinor: item.unitPriceMinorSnapshot,
        orderCount: 0,
      };
      current.orderCount += 1;
      totals.set(item.serviceId, current);
    }

    const totalOrders = items.length;
    const distribution = Array.from(totals.values())
      .sort((left, right) => right.orderCount - left.orderCount)
      .map((service, index) => ({
        ...service,
        percentage: totalOrders ? Math.round((service.orderCount / totalOrders) * 100) : 0,
        color: CHART_COLORS[index % CHART_COLORS.length],
      }));

    return ok({
      currency,
      locale,
      timeZone,
      totalOrders,
      services: distribution,
      distribution,
    });
  } catch (error) {
    return handleError(error);
  }
}
