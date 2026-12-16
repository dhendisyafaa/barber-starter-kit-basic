import { and } from '@prisma/orm-postgres/orm-client';
import { db } from '@/src/prisma/db';
import {
  DEFAULT_TIMEZONE,
  getDayBounds,
  getLocalWeekday,
  normalizeTimeZone,
  tryResolveLocalDateTime,
} from '@/lib/timezone';
import {
  getBlockedInterval,
  hasActiveBlockingOverlap,
  MAX_BUFFER_MINUTES,
  normalizeBufferMinutes,
} from './booking-intervals';

const SLOT_INTERVAL_MINUTES = 30;
const BUFFER_LOOKBACK_MS = MAX_BUFFER_MINUTES * 60 * 1000;

export async function getAvailableTimeSlots({
  branchId,
  barberId,
  date,
  durationMinutes,
  bufferMinutes,
}: {
  branchId: string;
  barberId: string;
  date: string;
  durationMinutes: number;
  /**
   * Current policy buffer. Pass the value being persisted by the caller so slot
   * generation sees the same buffer as the booking and conflict checks. When
   * omitted (public availability endpoint), the current BookingPolicy is loaded.
   */
  bufferMinutes?: number;
}) {
  const [branch, policy] = await Promise.all([
    db.orm.public.Branch.first({ id: branchId, isActive: true }),
    bufferMinutes === undefined
      ? db.orm.public.BookingPolicy.first({ id: 'default' })
      : Promise.resolve(null),
  ]);
  if (!branch) return [];

  const timeZone = normalizeTimeZone(branch.timezone) ?? DEFAULT_TIMEZONE;
  const dayOfWeek = getLocalWeekday(date);
  const { start: dayStart, end: dayEnd } = getDayBounds(date, timeZone);
  // A candidate slot may be followed by its buffer and an existing booking may
  // still occupy its own trailing buffer from before this day starts.
  const windowStart = new Date(dayStart.getTime() - BUFFER_LOOKBACK_MS);
  const windowEnd = new Date(dayEnd.getTime() + BUFFER_LOOKBACK_MS);

  const [barber, branchSchedule, barberSchedule, timeOff, bookings] =
    await Promise.all([
      db.orm.public.Barber.first({ id: barberId, branchId, isActive: true }),
      db.orm.public.BranchSchedule.first({ branchId, dayOfWeek }),
      db.orm.public.BarberSchedule.first({ barberId, dayOfWeek }),
      db.orm.public.BarberTimeOff
        .where({ barberId })
        .where((time) => time.startsAt.lt(dayEnd))
        .where((time) => time.endsAt.gt(dayStart))
        .all(),
      db.orm.public.Booking
        .where({ barberId })
        .where((booking) => and(
          booking.startsAt.lt(windowEnd),
          booking.endsAt.gt(windowStart),
        ))
        .select('startsAt', 'endsAt', 'status', 'holdExpiresAt', 'bufferMinutesSnapshot')
        .all(),
    ]);

  if (!barber || !branchSchedule || !barberSchedule) return [];

  const effectiveBuffer = normalizeBufferMinutes(bufferMinutes ?? policy?.bufferMinutes ?? 0);
  const openMinute = Math.max(branchSchedule.openMinute, barberSchedule.startMinute);
  const closeMinute = Math.min(branchSchedule.closeMinute, barberSchedule.endMinute);
  const now = new Date();
  const slots: string[] = [];

  for (
    let minute = Math.ceil(openMinute / SLOT_INTERVAL_MINUTES) * SLOT_INTERVAL_MINUTES;
    minute + durationMinutes <= closeMinute;
    minute += SLOT_INTERVAL_MINUTES
  ) {
    const localMinute = minute % (24 * 60);
    const hour = String(Math.floor(localMinute / 60)).padStart(2, '0');
    const minutes = String(localMinute % 60).padStart(2, '0');
    const time = `${hour}:${minutes}`;

    // Nonexistent wall-clock times during a DST spring-forward gap are skipped.
    // Ambiguous times during a fall-back overlap resolve to the earlier instant.
    const slotStart = tryResolveLocalDateTime(date, time, timeZone);
    if (!slotStart) continue;
    const slotEnd = new Date(slotStart.getTime() + durationMinutes * 60 * 1000);
    if (slotStart <= now) continue;

    const inBreak = barberSchedule.breakStartMinute !== null &&
      barberSchedule.breakEndMinute !== null &&
      minute < barberSchedule.breakEndMinute &&
      minute + durationMinutes > barberSchedule.breakStartMinute;
    if (inBreak) continue;

    const onTimeOff = timeOff.some((period) =>
      period.startsAt < slotEnd && period.endsAt > slotStart,
    );
    if (onTimeOff) continue;

    const blockedSlot = getBlockedInterval(slotStart, slotEnd, effectiveBuffer);
    if (hasActiveBlockingOverlap(bookings, blockedSlot, now)) continue;

    slots.push(time);
  }

  return slots;
}
