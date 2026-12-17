import { db } from '@/src/prisma/db';
import { and } from '@prisma/orm-postgres/orm-client';
import { AppError, conflict, notFound, unprocessable } from '@/lib/api/errors';
import type { CreateBookingInput } from '@/lib/schemas/booking.schema';
import { DEFAULT_CURRENCY, normalizeCurrency, sumMoney } from '@/lib/money';
import {
  DEFAULT_TIMEZONE,
  getLocalDateTimeParts,
  normalizeTimeZone,
  resolveLocalDateTime,
} from '@/lib/timezone';
import {
  getBlockedInterval,
  hasActiveBlockingOverlap,
  MAX_BUFFER_MINUTES,
  normalizeBufferMinutes,
} from './booking-intervals';
import {
  assertTransactionTransition,
  assertPaymentMatchesTransaction,
  assertPaymentTransition,
  type TransactionStatus,
} from './payment-lifecycle';
import {
  type AdminBookingTargetStatus,
  canTransitionBooking,
  getBookingEffectTargets,
  resolveCancellationTransactionStatus,
} from './booking-lifecycle';
import { manualPaymentProvider } from '@/lib/payments/provider';
import { getAvailableTimeSlots } from './availability.service';

type BookingQueryClient = {
  orm: {
    public: {
      Booking: typeof db.orm.public.Booking;
    };
  };
};

const BOOKING_CONFLICT_MESSAGE = 'This barber is not available at that time';

function normalizeStoredCurrency(currency: string | null | undefined): string {
  return normalizeCurrency(currency ?? '') ?? DEFAULT_CURRENCY;
}

function isDatabaseConcurrencyError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const record = error as {
    code?: unknown;
    driverCode?: unknown;
    cause?: unknown;
    originalError?: unknown;
  };
  for (const code of [record.code, record.driverCode]) {
    // serialization_failure, deadlock_detected, unique_violation
    if (code === '40001' || code === '40P01' || code === '23505') return true;
  }
  return (
    isDatabaseConcurrencyError(record.cause) ||
    isDatabaseConcurrencyError(record.originalError)
  );
}

/**
 * Checks if a candidate booking's blocked interval overlaps any active booking
 * for the given barber. Uses the shared buffer-after-service semantics and lazy
 * evaluation for soft-lock expiry. Pass `client: tx` to run the same guard inside
 * a transaction.
 */
export async function checkBarberConflict(
  barberId: string,
  startsAt: Date,
  endsAt: Date,
  bufferMinutes: number,
  options: { excludeBookingId?: string; client?: BookingQueryClient } = {},
): Promise<boolean> {
  const { excludeBookingId, client = db } = options;
  const now = new Date();
  const candidate = getBlockedInterval(startsAt, endsAt, bufferMinutes);
  const windowStart = new Date(candidate.startsAt.getTime() - MAX_BUFFER_MINUTES * 60_000);
  const windowEnd = candidate.endsAt;

  const bookings = await client.orm.public.Booking
    .where({ barberId })
    .where((booking) =>
      excludeBookingId ? booking.id.neq(excludeBookingId) : booking.id.isNotNull(),
    )
    .where((booking) => and(
      booking.startsAt.lt(windowEnd),
      booking.endsAt.gt(windowStart),
    ))
    .select('startsAt', 'endsAt', 'status', 'holdExpiresAt', 'bufferMinutesSnapshot')
    .all();

  return hasActiveBlockingOverlap(bookings, candidate, now);
}

/**
 * Creates a new booking with PENDING_PAYMENT status and soft-lock.
 * Validates availability, branch/barber active state, and schedules.
 */
export async function createBooking(
  input: CreateBookingInput,
  customerId: string | null,
) {
  // 1. Load policy and business currency
  const [policy, siteSettings] = await Promise.all([
    db.orm.public.BookingPolicy.first({ id: 'default' }),
    db.orm.public.SiteSetting.first({ id: 'default' }),
  ]);
  const bufferMinutes = normalizeBufferMinutes(policy?.bufferMinutes);
  const softLockMinutes = policy?.softLockMinutes ?? 15;
  const currency = normalizeStoredCurrency(siteSettings?.currency);

  // 2. Validate branch
  const branch = await db.orm.public.Branch.first({ id: input.branchId });
  if (!branch || !branch.isActive) throw notFound('Branch');
  const timeZone = normalizeTimeZone(branch.timezone) ?? DEFAULT_TIMEZONE;

  // 3. Validate barber belongs to branch and is active
  const barber = await db.orm.public.Barber.first({ id: input.barberId });
  if (!barber || !barber.isActive) throw notFound('Barber');
  if (barber.branchId !== input.branchId)
    throw unprocessable('The barber is not assigned to the selected branch');

  // 4. Load services
  const services = await db.orm.public.Service
    .where((service) => service.id.in(input.serviceIds))
    .where({ isActive: true })
    .all();

  if (services.length !== input.serviceIds.length) {
    throw unprocessable('One or more services were not found or are inactive');
  }

  // 5. Calculate time range
  const totalDuration = services.reduce((acc, service) => acc + service.durationMinutes, 0);
  const startsAt = new Date(input.startsAt);
  if (Number.isNaN(startsAt.getTime())) {
    throw unprocessable('This barber is not available at that time');
  }
  const endsAt = new Date(startsAt.getTime() + totalDuration * 60 * 1000);
  const holdExpiry = new Date(Date.now() + softLockMinutes * 60 * 1000);

  // Interpret the absolute instant in the branch timezone. Ambiguous local
  // wall-clock times deterministically map to the earlier occurrence, and
  // nonexistent local times are rejected.
  const localStart = getLocalDateTimeParts(startsAt, timeZone);
  let canonicalStart: Date;
  try {
    canonicalStart = resolveLocalDateTime(localStart.date, localStart.time, timeZone);
  } catch {
    throw unprocessable('This barber is not available at that time');
  }
  if (canonicalStart.getTime() !== startsAt.getTime()) {
    throw unprocessable('This barber is not available at that time');
  }

  const availableSlots = await getAvailableTimeSlots({
    branchId: input.branchId,
    barberId: input.barberId,
    date: localStart.date,
    durationMinutes: totalDuration,
    bufferMinutes,
  });
  if (!availableSlots.includes(localStart.time)) {
    throw unprocessable('This barber is not available at that time');
  }

  // 6. Guest validation
  if (!customerId && (!input.guestName || !input.guestPhone)) {
    throw unprocessable('Name and phone number are required for guest bookings');
  }

  // 7. Check for an existing overlapping booking (including buffer).
  const hasConflict = await checkBarberConflict(
    input.barberId,
    startsAt,
    endsAt,
    bufferMinutes,
  );
  if (hasConflict) throw conflict(BOOKING_CONFLICT_MESSAGE);

  // 8. Create booking with items in a transaction.
  // Concurrency guard: acquire a row-level lock on the barber before the conflict
  // re-check. Concurrent booking creations for the same barber serialize on this
  // lock until commit/rollback; under READ COMMITTED the next transaction's
  // conflict query sees the booking committed by the previous lock holder.
  // Non-overlapping bookings for other barbers are unaffected.
  let booking;
  try {
    booking = await db.transaction(async (tx) => {
      const lockedBarber = await tx.orm.public.Barber
        .where({ id: input.barberId })
        .forNoKeyUpdate()
        .select('id')
        .first();
      if (!lockedBarber) throw notFound('Barber');

      // Re-check conflict inside the locked transaction using the exact same
      // interval semantics as slot generation and the pre-check.
      const conflicting = await checkBarberConflict(
        input.barberId,
        startsAt,
        endsAt,
        bufferMinutes,
        { client: tx },
      );
      if (conflicting) throw conflict(BOOKING_CONFLICT_MESSAGE);

      if (customerId && (input.guestName || input.guestPhone)) {
        await tx.orm.public.Customer.where({ id: customerId }).update({
          ...(input.guestName ? { name: input.guestName.trim() } : {}),
          ...(input.guestPhone ? { phone: input.guestPhone.trim() } : {}),
        });
      }

      const newBooking = await tx.orm.public.Booking
        .include('items')
        .include('branch')
        .include('barber')
        .include('customer')
        .create({
          customerId,
          branchId: input.branchId,
          barberId: input.barberId,
          guestName: customerId ? null : (input.guestName ?? null),
          guestPhone: customerId ? null : (input.guestPhone ?? null),
          startsAt,
          endsAt,
          bufferMinutesSnapshot: bufferMinutes,
          currency,
          status: 'PENDING_PAYMENT',
          holdExpiresAt: holdExpiry,
          note: input.note ?? null,
          items: (items) => items.create(
            input.serviceIds.map((serviceId, index) => {
              const svc = services.find((service) => service.id === serviceId)!;
              return {
                serviceId,
                serviceNameSnapshot: svc.name,
                unitPriceMinorSnapshot: svc.priceMinor,
                durationMinutesSnapshot: svc.durationMinutes,
                sortOrder: index,
              };
            }),
          ),
          statusEvents: (events) => events.create({
            fromStatus: null,
            toStatus: 'PENDING_PAYMENT',
          }),
        });

      return newBooking;
    });
  } catch (error) {
    if (!(error instanceof AppError) && isDatabaseConcurrencyError(error)) {
      throw conflict(BOOKING_CONFLICT_MESSAGE);
    }
    throw error;
  }

  return booking;
}

/**
 * Lazily materializes expiry of a PENDING_PAYMENT hold: status CANCELLED and
 * history event are written atomically. Callers still reject the request as an
 * expired hold; expired holds never block availability even before cleanup.
 */
async function expirePendingHold(bookingId: string, now: Date): Promise<void> {
  await db.transaction(async (tx) => {
    const expired = await tx.orm.public.Booking
      .where({ id: bookingId, status: 'PENDING_PAYMENT' })
      .where((row) => row.holdExpiresAt.lte(now))
      .updateAndCount({ status: 'CANCELLED' });
    if (expired > 0) {
      await tx.orm.public.BookingStatusEvent.create({
        bookingId,
        fromStatus: 'PENDING_PAYMENT',
        toStatus: 'CANCELLED',
        note: 'Soft lock expired automatically',
      });
    }
  });
}

function assertPaymentMatchesOrUnprocessable(
  payment: { amountMinor: number; currency: string },
  transaction: { totalAmountMinor: number; currency: string },
): void {
  try {
    assertPaymentMatchesTransaction(payment, transaction);
  } catch (error) {
    if (error instanceof RangeError) throw unprocessable(error.message);
    throw error;
  }
}

function assertTransactionTargetOrUnprocessable(
  from: string,
  to: TransactionStatus,
): void {
  try {
    assertTransactionTransition(from as TransactionStatus, to);
  } catch (error) {
    if (error instanceof Error) throw unprocessable(error.message);
    throw error;
  }
}

/**
 * Marks a PENDING_PAYMENT booking as AWAITING_CONFIRMATION after proof upload.
 * Validates that the booking is not expired.
 */
export async function markBookingAwaitingConfirmation(
  bookingId: string,
  proofStoragePath: string,
  paymentOptionId: string,
) {
  const booking = await db.orm.public.Booking.first({ id: bookingId });
  if (!booking) throw notFound('Booking');

  const actor = booking.customerId ? 'CUSTOMER' : 'GUEST';
  if (
    booking.status !== 'PENDING_PAYMENT' ||
    !canTransitionBooking(booking.status, 'AWAITING_CONFIRMATION', actor)
  ) {
    throw unprocessable(
      `Payment proof can only be uploaded while the booking status is PENDING_PAYMENT. Current status: ${booking.status}`,
    );
  }

  const now = new Date();
  if (booking.holdExpiresAt && booking.holdExpiresAt <= now) {
    await expirePendingHold(bookingId, now);
    throw unprocessable('The payment window has expired. The booking was cancelled automatically');
  }

  const updated = await db.transaction(async (tx) => {
    const paymentOption = await tx.orm.public.PaymentOption.first({
      id: paymentOptionId,
      isActive: true,
    });
    if (
      !paymentOption ||
      !manualPaymentProvider.supportsMethod(paymentOption.method) ||
      !manualPaymentProvider.requiresProof(paymentOption.method)
    ) {
      throw unprocessable('This payment method is not available. Reload the payment options.');
    }
    if (
      paymentOption.method === 'BANK_TRANSFER' &&
      (!paymentOption.bankName || !paymentOption.accountNumber || !paymentOption.accountHolder)
    ) {
      throw unprocessable('Bank account details for this payment method are incomplete');
    }
    if (paymentOption.method === 'QRIS' && !paymentOption.qrImagePath) {
      throw unprocessable('QRIS does not have a valid payment image');
    }

    const now = new Date();
    const claimed = await tx.orm.public.Booking
      .where({ id: bookingId, status: 'PENDING_PAYMENT' })
      .where((row, { fns }) =>
        fns.or(row.holdExpiresAt.isNull(), row.holdExpiresAt.gt(now)),
      )
      .updateAndCount({ status: 'AWAITING_CONFIRMATION' });
    if (claimed !== 1) {
      throw conflict('This booking has already been processed or the payment window has expired');
    }

    await tx.orm.public.BookingStatusEvent.create({
      bookingId,
      fromStatus: 'PENDING_PAYMENT',
      toStatus: 'AWAITING_CONFIRMATION',
      note: 'Payment proof uploaded',
    });

    // Find or create transaction for this booking
    let transaction = await tx.orm.public.Transaction.first({ bookingId });

    if (!transaction) {
      // Calculate total from booking items using exact integer minor units.
      const items = await tx.orm.public.BookingItem.where({ bookingId }).all();
      const totalAmountMinor = sumMoney(
        items.map((item) => item.unitPriceMinorSnapshot),
      );
      const currency = normalizeStoredCurrency(booking.currency);

      transaction = await tx.orm.public.Transaction.create({
        bookingId,
        branchId: booking.branchId,
        customerId: booking.customerId,
        totalAmountMinor,
        currency,
        status: 'PENDING',
        items: (transactionItems) => transactionItems.create(
          items.map((item) => ({
            serviceId: item.serviceId,
            nameSnapshot: item.serviceNameSnapshot,
            quantity: 1,
            unitPriceMinorSnapshot: item.unitPriceMinorSnapshot,
          })),
        ),
      });
    }

    const destinationSnapshot = manualPaymentProvider.destinationKind(paymentOption.method) === 'bank_account'
      ? `${paymentOption.bankName} - ${paymentOption.accountNumber} (account holder: ${paymentOption.accountHolder})`
      : `QRIS - ${paymentOption.qrImagePath}`;
    const paymentDraft = {
      amountMinor: transaction.totalAmountMinor,
      currency: normalizeStoredCurrency(transaction.currency),
    };
    assertPaymentMatchesOrUnprocessable(paymentDraft, transaction);
    assertPaymentTransition('PENDING', 'PROOF_SUBMITTED');
    const payment = await tx.orm.public.Payment.create({
      transactionId: transaction.id,
      paymentOptionId: paymentOption.id,
      method: paymentOption.method,
      methodLabelSnapshot: paymentOption.label,
      destinationSnapshot,
      status: 'PROOF_SUBMITTED',
      amountMinor: paymentDraft.amountMinor,
      currency: paymentDraft.currency,
      proofStoragePath,
      proofUploadedAt: new Date(),
      statusEvents: (events) => events.create({
        fromStatus: 'PENDING',
        toStatus: 'PROOF_SUBMITTED',
      }),
    });

    return { payment, transaction };
  });

  return updated;
}

export async function confirmCashBooking(
  bookingId: string,
  paymentOptionId: string,
) {
  const booking = await db.orm.public.Booking.first({ id: bookingId });
  if (!booking) throw notFound('Booking');

  const actor = booking.customerId ? 'CUSTOMER' : 'GUEST';
  if (
    booking.status !== 'PENDING_PAYMENT' ||
    !canTransitionBooking(booking.status, 'CONFIRMED', actor)
  ) {
    throw unprocessable(
      `Cash payment can only be selected while the booking status is PENDING_PAYMENT. Current status: ${booking.status}`,
    );
  }

  const now = new Date();
  if (booking.holdExpiresAt && booking.holdExpiresAt <= now) {
    await expirePendingHold(bookingId, now);
    throw unprocessable('The payment window has expired. The booking was cancelled automatically');
  }

  return db.transaction(async (tx) => {
    const paymentOption = await tx.orm.public.PaymentOption.first({
      id: paymentOptionId,
      method: 'CASH',
      isActive: true,
    });
    if (
      !paymentOption ||
      !manualPaymentProvider.supportsMethod('CASH') ||
      manualPaymentProvider.requiresProof('CASH')
    ) {
      throw unprocessable('Cash payment is not available. Reload the payment options.');
    }

    const claimNow = new Date();
    const claimed = await tx.orm.public.Booking
      .where({ id: bookingId, status: 'PENDING_PAYMENT' })
      .where((row, { fns }) =>
        fns.or(row.holdExpiresAt.isNull(), row.holdExpiresAt.gt(claimNow)),
      )
      .updateAndCount({ status: 'CONFIRMED', holdExpiresAt: null });
    if (claimed !== 1) {
      throw conflict('This booking has already been processed or the payment window has expired');
    }

    await tx.orm.public.BookingStatusEvent.create({
      bookingId,
      fromStatus: 'PENDING_PAYMENT',
      toStatus: 'CONFIRMED',
      note: 'Cash booking confirmed automatically; payment is made at the branch',
    });

    let transaction = await tx.orm.public.Transaction.first({ bookingId });
    if (!transaction) {
      const items = await tx.orm.public.BookingItem.where({ bookingId }).all();
      const totalAmountMinor = sumMoney(
        items.map((item) => item.unitPriceMinorSnapshot),
      );
      const currency = normalizeStoredCurrency(booking.currency);

      transaction = await tx.orm.public.Transaction.create({
        bookingId,
        branchId: booking.branchId,
        customerId: booking.customerId,
        totalAmountMinor,
        currency,
        status: 'PENDING',
        items: (transactionItems) => transactionItems.create(
          items.map((item) => ({
            serviceId: item.serviceId,
            nameSnapshot: item.serviceNameSnapshot,
            quantity: 1,
            unitPriceMinorSnapshot: item.unitPriceMinorSnapshot,
          })),
        ),
      });
    }

    const paymentDraft = {
      amountMinor: transaction.totalAmountMinor,
      currency: normalizeStoredCurrency(transaction.currency),
    };
    assertPaymentMatchesOrUnprocessable(paymentDraft, transaction);
    const payment = await tx.orm.public.Payment.create({
      transactionId: transaction.id,
      paymentOptionId: paymentOption.id,
      method: 'CASH',
      methodLabelSnapshot: paymentOption.label,
      destinationSnapshot: 'Cash at the branch when the service is completed',
      status: 'PENDING',
      amountMinor: paymentDraft.amountMinor,
      currency: paymentDraft.currency,
      statusEvents: (events) => events.create({
        fromStatus: null,
        toStatus: 'PENDING',
        note: 'Awaiting cash payment at the branch',
      }),
    });

    return { payment, transaction };
  });
}

/**
 * Admin updates booking status.
 */
export async function adminUpdateBookingStatus(
  bookingId: string,
  newStatus: AdminBookingTargetStatus,
  actorProfileId: string,
  note?: string,
) {
  const booking = await db.orm.public.Booking
    .where({ id: bookingId })
    .first();
  if (!booking) throw notFound('Booking');

  if (!canTransitionBooking(booking.status, newStatus, 'ADMIN')) {
    throw unprocessable(
      `Cannot change status from ${booking.status} to ${newStatus}`,
    );
  }

  await db.transaction(async (tx) => {
    const changed = await tx.orm.public.Booking
      .where({ id: bookingId, status: booking.status })
      .updateAndCount({
        status: newStatus,
        ...(newStatus === 'CONFIRMED' ? { holdExpiresAt: null } : {}),
      });
    if (changed !== 1) throw conflict('The booking status has changed. Reload the data.');

    await tx.orm.public.BookingStatusEvent.create({
      bookingId,
      fromStatus: booking.status,
      toStatus: newStatus,
      actorProfileId,
      note: note ?? null,
    });

    const transaction = await tx.orm.public.Transaction
      .where({ bookingId })
      .include('payments')
      .first();

    if (
      newStatus === 'CONFIRMED' &&
      (!transaction || !transaction.payments.some(
        (payment) =>
          (payment.status === 'PROOF_SUBMITTED' || payment.status === 'PENDING') &&
          payment.proofStoragePath,
      ))
    ) {
      throw unprocessable('This booking has no payment proof to verify');
    }

    if (!transaction) return;

    const effects = getBookingEffectTargets(newStatus);
    let transactionTarget = effects.transactionStatus;
    if (newStatus === 'CANCELLED') {
      transactionTarget = resolveCancellationTransactionStatus(
        transaction.status,
        transaction.payments.some((payment) => payment.status === 'VERIFIED'),
      );
    }

    if (transactionTarget) {
      assertTransactionTargetOrUnprocessable(
        transaction.status,
        transactionTarget,
      );
      if (transaction.status !== transactionTarget) {
        await tx.orm.public.Transaction
          .where({ id: transaction.id })
          .update({ status: transactionTarget });
      }
    }

    if (!effects.settlePendingPayments) return;
    const paymentTarget = effects.settlePendingPayments;

    for (const payment of transaction.payments) {
      if (payment.status !== 'PROOF_SUBMITTED' && payment.status !== 'PENDING') {
        continue;
      }
      assertPaymentTransition(payment.status, paymentTarget);
      await tx.orm.public.Payment.where({ id: payment.id }).update({
        status: paymentTarget,
        ...(paymentTarget === 'VERIFIED' ? { verifiedAt: new Date() } : {}),
        statusEvents: (events) => events.create({
          fromStatus: payment.status,
          toStatus: paymentTarget,
          actorProfileId,
          note: note ?? (
            paymentTarget === 'VERIFIED'
              ? 'Payment verified by admin'
              : newStatus === 'CANCELLED'
                ? 'Payment cancelled because the booking was cancelled'
                : 'Payment proof rejected by admin'
          ),
        }),
      });
    }
  });

  return db.orm.public.Booking
    .where({ id: bookingId })
    .include('items')
    .include('barber')
    .include('branch')
    .include('customer')
    .first();
}
