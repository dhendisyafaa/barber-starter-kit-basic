/**
 * Shared booking blocked-interval semantics.
 *
 * Rule (`buffer-after-service`):
 * - A booking occupies `[startsAt, endsAt + bufferMinutesSnapshot)` for the same barber.
 * - The buffer is applied AFTER the service duration, never before it.
 * - `Booking.endsAt` stays the customer-visible service end. The buffer is tracked
 *   separately in `Booking.bufferMinutesSnapshot` (persisted at creation time).
 * - Each booking is compared using its own snapshot so later `BookingPolicy` changes
 *   do not rewrite historical bookings. New bookings reserve the current policy buffer.
 * - Intervals are half-open: `[a, b)` and `[b, c)` are adjacent and do not overlap.
 * - Buffer values are normalized to an integer between 0 and `MAX_BUFFER_MINUTES`.
 *   The upper bound also bounds the database lookback window used by availability
 *   and conflict queries.
 *
 * Break and time-off checks intentionally stay on the service interval; the buffer
 * only extends booking-to-booking occupancy (for example clean-up after a service
 * may run into a scheduled break or past closing time).
 */
export const MAX_BUFFER_MINUTES = 240;

export type BlockedInterval = {
  startsAt: Date;
  endsAt: Date;
};

export type BookingIntervalFields = {
  startsAt: Date;
  endsAt: Date;
  bufferMinutesSnapshot: number;
};

export type BookingHoldFields = {
  status: string;
  holdExpiresAt: Date | null;
};

export function normalizeBufferMinutes(value: number | null | undefined): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return 0;
  return Math.min(Math.floor(value), MAX_BUFFER_MINUTES);
}

export function getBlockedInterval(
  startsAt: Date,
  endsAt: Date,
  bufferMinutes: number | null | undefined,
): BlockedInterval {
  const buffer = normalizeBufferMinutes(bufferMinutes);
  return {
    startsAt,
    endsAt: new Date(endsAt.getTime() + buffer * 60_000),
  };
}

export function getBookingBlockedInterval(booking: BookingIntervalFields): BlockedInterval {
  return getBlockedInterval(booking.startsAt, booking.endsAt, booking.bufferMinutesSnapshot);
}

export function intervalsOverlap(
  leftStart: Date,
  leftEnd: Date,
  rightStart: Date,
  rightEnd: Date,
): boolean {
  return leftStart.getTime() < rightEnd.getTime() && leftEnd.getTime() > rightStart.getTime();
}

export function isBookingActiveHold(booking: BookingHoldFields, now: Date): boolean {
  if (booking.status === 'AWAITING_CONFIRMATION' || booking.status === 'CONFIRMED') {
    return true;
  }
  return (
    booking.status === 'PENDING_PAYMENT' &&
    booking.holdExpiresAt !== null &&
    booking.holdExpiresAt.getTime() > now.getTime()
  );
}

/**
 * Returns true when the candidate blocked interval overlaps the blocked interval
 * of any currently active booking. Used identically by slot generation, pre-check
 * conflict detection, and the transactional conflict guard.
 */
export function hasActiveBlockingOverlap(
  bookings: Array<BookingIntervalFields & BookingHoldFields>,
  candidate: BlockedInterval,
  now: Date,
): boolean {
  return bookings.some((booking) => {
    if (!isBookingActiveHold(booking, now)) return false;
    const blocked = getBookingBlockedInterval(booking);
    return intervalsOverlap(
      candidate.startsAt,
      candidate.endsAt,
      blocked.startsAt,
      blocked.endsAt,
    );
  });
}
