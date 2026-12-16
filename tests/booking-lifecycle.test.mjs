import assert from "node:assert/strict";
import test from "node:test";
import {
  ADMIN_BOOKING_TARGET_STATUSES,
  BOOKING_STATUSES,
  BOOKING_TRANSITIONS,
  assertBookingTransition,
  canTransitionBooking,
  getAdminBookingTargetStatuses,
  getBookingEffectTargets,
  isBookingHoldExpired,
  isBookingStatus,
  resolveCancellationTransactionStatus,
} from "../lib/services/booking-lifecycle.ts";

const NOW = new Date("2026-12-16T08:00:00.000Z");

test("booking transition matrix is centralized and rejects undeclared transitions/actors", () => {
  assert.deepEqual(BOOKING_STATUSES, [
    "PENDING_PAYMENT",
    "AWAITING_CONFIRMATION",
    "CONFIRMED",
    "REJECTED",
    "COMPLETED",
    "CANCELLED",
  ]);
  assert.equal(canTransitionBooking("PENDING_PAYMENT", "AWAITING_CONFIRMATION", "CUSTOMER"), true);
  assert.equal(canTransitionBooking("PENDING_PAYMENT", "AWAITING_CONFIRMATION", "GUEST"), true);
  assert.equal(canTransitionBooking("PENDING_PAYMENT", "AWAITING_CONFIRMATION", "ADMIN"), false);
  assert.equal(canTransitionBooking("PENDING_PAYMENT", "CONFIRMED", "CUSTOMER"), true);
  assert.equal(canTransitionBooking("PENDING_PAYMENT", "CANCELLED", "SYSTEM"), true);
  assert.equal(canTransitionBooking("AWAITING_CONFIRMATION", "CONFIRMED", "ADMIN"), true);
  assert.equal(canTransitionBooking("AWAITING_CONFIRMATION", "CONFIRMED", "CUSTOMER"), false);
  assert.equal(canTransitionBooking("AWAITING_CONFIRMATION", "REJECTED", "ADMIN"), true);
  assert.equal(canTransitionBooking("CONFIRMED", "COMPLETED", "ADMIN"), true);
  assert.equal(canTransitionBooking("CONFIRMED", "CANCELLED", "ADMIN"), true);
  assert.equal(canTransitionBooking("CONFIRMED", "COMPLETED", "SYSTEM"), false);

  assert.throws(
    () => assertBookingTransition("COMPLETED", "CANCELLED", "ADMIN"),
    /not allowed/,
  );
  assert.throws(
    () => assertBookingTransition("REJECTED", "CONFIRMED", "ADMIN"),
    /not allowed/,
  );

  for (const status of ["REJECTED", "COMPLETED", "CANCELLED"]) {
    assert.deepEqual(BOOKING_TRANSITIONS[status], {}, `${status} must be terminal`);
  }
});

test("admin target statuses are derived from the shared matrix", () => {
  assert.deepEqual(ADMIN_BOOKING_TARGET_STATUSES, [
    "CONFIRMED",
    "REJECTED",
    "COMPLETED",
    "CANCELLED",
  ]);
  assert.deepEqual(getAdminBookingTargetStatuses("PENDING_PAYMENT"), ["CANCELLED"]);
  assert.deepEqual(getAdminBookingTargetStatuses("AWAITING_CONFIRMATION"), ["CONFIRMED", "REJECTED"]);
  assert.deepEqual(getAdminBookingTargetStatuses("CONFIRMED"), ["COMPLETED", "CANCELLED"]);
  assert.deepEqual(getAdminBookingTargetStatuses("COMPLETED"), []);
});

test("hold expiry is evaluated lazily at the exact expiry boundary", () => {
  const hold = (overrides = {}) => ({
    status: "PENDING_PAYMENT",
    holdExpiresAt: NOW,
    ...overrides,
  });

  assert.equal(isBookingHoldExpired(hold(), NOW), true, "exact expiry instant is expired");
  assert.equal(
    isBookingHoldExpired(hold({ holdExpiresAt: new Date(NOW.getTime() + 1) }), NOW),
    false,
  );
  assert.equal(isBookingHoldExpired(hold({ status: "CONFIRMED" }), NOW), false);
  assert.equal(isBookingHoldExpired(hold({ holdExpiresAt: null }), NOW), false);

  assert.equal(isBookingStatus("CANCELLED"), true);
  assert.equal(isBookingStatus("UNKNOWN"), false);
});

test("transition effects define transaction and payment synchronization", () => {
  assert.deepEqual(getBookingEffectTargets("CONFIRMED"), {
    transactionStatus: "PAID",
    settlePendingPayments: "VERIFIED",
  });
  assert.deepEqual(getBookingEffectTargets("COMPLETED"), {
    transactionStatus: "PAID",
    settlePendingPayments: "VERIFIED",
  });
  assert.deepEqual(getBookingEffectTargets("REJECTED"), {
    transactionStatus: "VOIDED",
    settlePendingPayments: "REJECTED",
  });
  assert.deepEqual(getBookingEffectTargets("CANCELLED"), {
    transactionStatus: null,
    settlePendingPayments: "REJECTED",
  });
  assert.deepEqual(getBookingEffectTargets("PENDING_PAYMENT"), {
    transactionStatus: null,
    settlePendingPayments: null,
  });
});

test("cancellation voids unpaid transactions and marks captured money refunded", () => {
  assert.equal(resolveCancellationTransactionStatus(null, false), null);
  assert.equal(resolveCancellationTransactionStatus("PENDING", false), "VOIDED");
  assert.equal(resolveCancellationTransactionStatus("PARTIALLY_PAID", false), "VOIDED");
  assert.equal(resolveCancellationTransactionStatus("PARTIALLY_PAID", true), "REFUNDED");
  assert.equal(resolveCancellationTransactionStatus("PAID", false), "REFUNDED");
  assert.equal(resolveCancellationTransactionStatus("PAID", true), "REFUNDED");
  assert.equal(resolveCancellationTransactionStatus("VOIDED", false), "VOIDED");
  assert.equal(resolveCancellationTransactionStatus("REFUNDED", true), "REFUNDED");
});
