/**
 * PostgreSQL integration tests for Issue #8/#9/#13 domain behavior:
 * holds, expiry, transitions, history, payment effects and ownership checks.
 * Skipped unless TEST_DATABASE_URL is set. Never uses DATABASE_URL as a
 * fallback and always cleans up fixture rows.
 */
import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import "./support/ts-alias-loader.mjs";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
const skip = testDatabaseUrl
  ? false
  : "TEST_DATABASE_URL tidak diset; integration test dilewati";

let db;
let createIntegrationFixture;
let createBooking;
let markBookingAwaitingConfirmation;
let confirmCashBooking;
let adminUpdateBookingStatus;
let AppError;
let canAccessBookingAsCustomerOrGuest;
let fixture;
let timezone;

function inputAt(time) {
  return {
    branchId: fixture.branch.id,
    barberId: fixture.barber.id,
    serviceIds: [fixture.service.id],
    startsAt: fixture.localTime(time).toISOString(),
    guestName: "Integration Guest",
    guestPhone: "081200000000",
  };
}

before(async () => {
  if (!testDatabaseUrl) return;
  process.env.DATABASE_URL = testDatabaseUrl;
  db = (await import("@/src/prisma/db")).db;
  timezone = await import("@/lib/timezone");
  ({ createIntegrationFixture } = await import("./support/integration-fixtures.mjs"));
  const bookingService = await import("@/lib/services/booking.service");
  createBooking = bookingService.createBooking;
  markBookingAwaitingConfirmation = bookingService.markBookingAwaitingConfirmation;
  confirmCashBooking = bookingService.confirmCashBooking;
  adminUpdateBookingStatus = bookingService.adminUpdateBookingStatus;
  AppError = (await import("@/lib/api/errors")).AppError;
  canAccessBookingAsCustomerOrGuest = (await import("@/lib/api/booking-access")).canAccessBookingAsCustomerOrGuest;
  fixture = await createIntegrationFixture(db, timezone);
});

after(async () => {
  if (!testDatabaseUrl || !db) return;
  try {
    if (fixture) await fixture.cleanup();
  } finally {
    await db.close();
  }
});

test("manual proof transitions booking atomically with history and no duplicate payment", { skip }, async () => {
  const booking = await createBooking(inputAt("09:00"), null);
  assert.equal(booking.status, "PENDING_PAYMENT");
  assert.equal(booking.bufferMinutesSnapshot, 10);

  const result = await markBookingAwaitingConfirmation(
    booking.id,
    "proofs/demo.jpg",
    fixture.bankOption.id,
  );
  assert.equal(result.payment.status, "PROOF_SUBMITTED");
  assert.equal(result.transaction.currency, "IDR");

  await assert.rejects(
    () => markBookingAwaitingConfirmation(booking.id, "proofs/demo2.jpg", fixture.bankOption.id),
    (error) => error instanceof AppError && error.status >= 400,
  );

  const row = await db.orm.public.Booking.where({ id: booking.id }).first();
  assert.equal(row.status, "AWAITING_CONFIRMATION");
  const events = await db.orm.public.BookingStatusEvent.where({ bookingId: booking.id }).all();
  assert.equal(events.length, 2);
  const payments = await db.orm.public.Payment.where({ transactionId: result.transaction.id }).all();
  assert.equal(payments.length, 1);

  await adminUpdateBookingStatus(booking.id, "CONFIRMED", fixture.actor.id, "verified");
  const confirmed = await db.orm.public.Booking.where({ id: booking.id }).first();
  const transaction = await db.orm.public.Transaction.where({ bookingId: booking.id }).first();
  const payment = await db.orm.public.Payment.where({ transactionId: transaction.id }).first();
  assert.equal(confirmed.status, "CONFIRMED");
  assert.equal(transaction.status, "PAID");
  assert.equal(payment.status, "VERIFIED");
  assert.ok(payment.verifiedAt);

  // Retried confirm is rejected without adding duplicate effects/history.
  await assert.rejects(
    () => adminUpdateBookingStatus(booking.id, "CONFIRMED", fixture.actor.id, "retry"),
    (error) => error instanceof AppError && error.code === "UNPROCESSABLE",
  );
  const confirmedEvents = await db.orm.public.BookingStatusEvent
    .where({ bookingId: booking.id, toStatus: "CONFIRMED" })
    .all();
  assert.equal(confirmedEvents.length, 1);
});

test("cash confirmation then completion settles transaction and pending cash payment", { skip }, async () => {
  const booking = await createBooking(inputAt("10:00"), null);
  const result = await confirmCashBooking(booking.id, fixture.cashOption.id);
  assert.equal(result.payment.status, "PENDING");
  assert.equal(result.transaction.status, "PENDING");

  const confirmed = await db.orm.public.Booking.where({ id: booking.id }).first();
  assert.equal(confirmed.status, "CONFIRMED");
  assert.equal(confirmed.holdExpiresAt, null);

  await adminUpdateBookingStatus(booking.id, "COMPLETED", fixture.actor.id, "done");
  const transaction = await db.orm.public.Transaction.where({ bookingId: booking.id }).first();
  const payment = await db.orm.public.Payment.where({ transactionId: transaction.id }).first();
  assert.equal(transaction.status, "PAID");
  assert.equal(payment.status, "VERIFIED");
});

test("reject voids transaction and rejects pending proof; cancel after verification refunds", { skip }, async () => {
  const rejectedBooking = await createBooking(inputAt("11:00"), null);
  const rejectedProof = await markBookingAwaitingConfirmation(
    rejectedBooking.id,
    "proofs/reject.jpg",
    fixture.bankOption.id,
  );
  await adminUpdateBookingStatus(rejectedBooking.id, "REJECTED", fixture.actor.id, "invalid proof");
  const rejectedTransaction = await db.orm.public.Transaction.where({ id: rejectedProof.transaction.id }).first();
  const rejectedPayment = await db.orm.public.Payment.where({ transactionId: rejectedProof.transaction.id }).first();
  assert.equal(rejectedTransaction.status, "VOIDED");
  assert.equal(rejectedPayment.status, "REJECTED");

  const cancelledBooking = await createBooking(inputAt("13:00"), null);
  const cancelledProof = await markBookingAwaitingConfirmation(
    cancelledBooking.id,
    "proofs/cancel.jpg",
    fixture.bankOption.id,
  );
  await adminUpdateBookingStatus(cancelledBooking.id, "CONFIRMED", fixture.actor.id, "ok");
  await adminUpdateBookingStatus(cancelledBooking.id, "CANCELLED", fixture.actor.id, "customer refund");
  const cancelledTransaction = await db.orm.public.Transaction.where({ id: cancelledProof.transaction.id }).first();
  const verifiedPayment = await db.orm.public.Payment.where({ transactionId: cancelledProof.transaction.id }).first();
  assert.equal(cancelledTransaction.status, "REFUNDED");
  assert.equal(verifiedPayment.status, "VERIFIED");
});

test("expired PENDING_PAYMENT hold is cancelled lazily and stops blocking the slot", { skip }, async () => {
  const expiredBooking = await createBooking(inputAt("14:00"), null);
  await db.orm.public.Booking.where({ id: expiredBooking.id }).update({
    holdExpiresAt: new Date(Date.now() - 60_000),
  });

  await assert.rejects(
    () => confirmCashBooking(expiredBooking.id, fixture.cashOption.id),
    (error) => error instanceof AppError && error.code === "UNPROCESSABLE",
  );
  const expiredRow = await db.orm.public.Booking.where({ id: expiredBooking.id }).first();
  assert.equal(expiredRow.status, "CANCELLED");
  const expiryEvents = await db.orm.public.BookingStatusEvent
    .where({ bookingId: expiredBooking.id, toStatus: "CANCELLED" })
    .all();
  assert.equal(expiryEvents.length, 1);

  const replacement = await createBooking(inputAt("14:00"), null);
  assert.equal(replacement.status, "PENDING_PAYMENT");
});

test("customer/guest access helper denies other customers for persisted bookings", { skip }, async () => {
  const booking = await createBooking(inputAt("15:00"), null);
  assert.equal(
    canAccessBookingAsCustomerOrGuest({
      profileRole: "CUSTOMER",
      profileCustomerId: "other-customer-id",
      bookingCustomerId: booking.customerId,
      guestTokenValid: false,
    }),
    false,
  );
  assert.equal(
    canAccessBookingAsCustomerOrGuest({
      profileRole: "CUSTOMER",
      profileCustomerId: "other-customer-id",
      bookingCustomerId: booking.customerId,
      guestTokenValid: true,
    }),
    true,
  );
  assert.equal(
    canAccessBookingAsCustomerOrGuest({
      profileRole: null,
      profileCustomerId: null,
      bookingCustomerId: booking.customerId,
      guestTokenValid: true,
    }),
    true,
  );
});
