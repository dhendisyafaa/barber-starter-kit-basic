/**
 * Booking state machine (pure, no database imports).
 *
 * The matrix below is the single source of truth for allowed BookingStatus
 * transitions and the actors permitted to perform them. Routes and services
 * must go through `canTransitionBooking`/`assertBookingTransition` instead of
 * comparing status strings ad hoc.
 *
 * Effects on related records are applied atomically by the booking service:
 * - PENDING_PAYMENT -> AWAITING_CONFIRMATION: customer/guest submits payment proof.
 * - PENDING_PAYMENT -> CONFIRMED: customer/guest selects cash; recorded immediately.
 * - PENDING_PAYMENT -> CANCELLED: system expires an unpaid hold, or Admin cancels.
 * - AWAITING_CONFIRMATION -> CONFIRMED: Admin verifies submitted payment proof.
 * - AWAITING_CONFIRMATION -> REJECTED: Admin rejects proof; transaction VOIDED,
 *   unverified payments REJECTED.
 * - CONFIRMED -> COMPLETED: Admin completes service; transaction PAID and cash
 *   payments can be marked VERIFIED if still PENDING.
 * - CONFIRMED -> CANCELLED: Admin cancels a confirmed booking; paid transactions
 *   become REFUNDED (refund settlement remains a manual/offline action) and
 *   unverified payments are REJECTED.
 * REJECTED, COMPLETED and CANCELLED are terminal states.
 */
export const BOOKING_STATUSES = [
  'PENDING_PAYMENT',
  'AWAITING_CONFIRMATION',
  'CONFIRMED',
  'REJECTED',
  'COMPLETED',
  'CANCELLED',
] as const;

export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export const BOOKING_ACTORS = ['SYSTEM', 'CUSTOMER', 'GUEST', 'ADMIN'] as const;
export type BookingActor = (typeof BOOKING_ACTORS)[number];

type TransitionRule = Partial<Record<BookingStatus, readonly BookingActor[]>>;

export const BOOKING_TRANSITIONS: Record<BookingStatus, TransitionRule> = {
  PENDING_PAYMENT: {
    AWAITING_CONFIRMATION: ['CUSTOMER', 'GUEST'],
    CONFIRMED: ['SYSTEM', 'CUSTOMER', 'GUEST'],
    CANCELLED: ['SYSTEM', 'ADMIN'],
  },
  AWAITING_CONFIRMATION: {
    CONFIRMED: ['ADMIN'],
    REJECTED: ['ADMIN'],
  },
  CONFIRMED: {
    COMPLETED: ['ADMIN'],
    CANCELLED: ['ADMIN'],
  },
  REJECTED: {},
  COMPLETED: {},
  CANCELLED: {},
};

export const ADMIN_BOOKING_TARGET_STATUSES = [
  'CONFIRMED',
  'REJECTED',
  'COMPLETED',
  'CANCELLED',
] as const;

export type AdminBookingTargetStatus =
  (typeof ADMIN_BOOKING_TARGET_STATUSES)[number];

/** Returns the Admin-allowed target statuses from a given current status. */
export function getAdminBookingTargetStatuses(
  from: BookingStatus,
): AdminBookingTargetStatus[] {
  return ADMIN_BOOKING_TARGET_STATUSES.filter((to) =>
    canTransitionBooking(from, to, 'ADMIN'),
  );
}

export function isBookingStatus(value: unknown): value is BookingStatus {
  return (
    typeof value === 'string' &&
    (BOOKING_STATUSES as readonly string[]).includes(value)
  );
}

export function canTransitionBooking(
  from: BookingStatus,
  to: BookingStatus,
  actor: BookingActor,
): boolean {
  return BOOKING_TRANSITIONS[from][to]?.includes(actor) ?? false;
}

export function assertBookingTransition(
  from: BookingStatus,
  to: BookingStatus,
  actor: BookingActor,
): void {
  if (!canTransitionBooking(from, to, actor)) {
    throw new Error(`Booking transition ${from} -> ${to} is not allowed for ${actor}`);
  }
}

export type BookingHoldState = {
  status: BookingStatus;
  holdExpiresAt: Date | null;
};

/**
 * A hold expires only while the booking is still PENDING_PAYMENT and its
 * holdExpiresAt is at or before `now`. Expired holds are non-blocking even
 * before a cleanup/lazy transition writes CANCELLED.
 */
export function isBookingHoldExpired(
  booking: BookingHoldState,
  now: Date = new Date(),
): boolean {
  return (
    booking.status === 'PENDING_PAYMENT' &&
    booking.holdExpiresAt !== null &&
    booking.holdExpiresAt.getTime() <= now.getTime()
  );
}

export function getBookingEffectTargets(
  to: BookingStatus,
): {
  transactionStatus: 'PAID' | 'VOIDED' | 'REFUNDED' | null;
  settlePendingPayments: 'VERIFIED' | 'REJECTED' | null;
} {
  if (to === 'CONFIRMED' || to === 'COMPLETED') {
    return { transactionStatus: 'PAID', settlePendingPayments: 'VERIFIED' };
  }
  if (to === 'REJECTED') {
    return { transactionStatus: 'VOIDED', settlePendingPayments: 'REJECTED' };
  }
  if (to === 'CANCELLED') {
    // Callers choose REFUNDED vs VOIDED based on whether a verified payment
    // already exists (see resolveCancellationTransactionStatus).
    return { transactionStatus: null, settlePendingPayments: 'REJECTED' };
  }
  return { transactionStatus: null, settlePendingPayments: null };
}

export function resolveCancellationTransactionStatus(
  currentTransactionStatus: string | null | undefined,
  hasVerifiedPayment: boolean,
): 'REFUNDED' | 'VOIDED' | null {
  if (!currentTransactionStatus) return null;
  if (currentTransactionStatus === 'VOIDED' || currentTransactionStatus === 'REFUNDED') {
    return currentTransactionStatus;
  }
  if (
    currentTransactionStatus === 'PAID' ||
    (hasVerifiedPayment && currentTransactionStatus === 'PARTIALLY_PAID')
  ) {
    return 'REFUNDED';
  }
  return 'VOIDED';
}
