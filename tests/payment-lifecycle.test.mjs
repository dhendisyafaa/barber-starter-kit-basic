import assert from "node:assert/strict";
import test from "node:test";
import {
  PAYMENT_STATUSES,
  TRANSACTION_STATUSES,
  assertPaymentMatchesTransaction,
  assertPaymentTransition,
  assertTransactionTransition,
  canTransitionPayment,
  canTransitionTransaction,
  isPaymentStatus,
  isTransactionStatus,
} from "../lib/services/payment-lifecycle.ts";
import {
  MANUAL_PAYMENT_PROVIDER_ID,
  getPaymentProofPolicy,
  manualPaymentProvider,
} from "../lib/payments/provider.ts";

test("payment state machine allows only documented transitions", () => {
  assert.deepEqual(PAYMENT_STATUSES, ["PENDING", "PROOF_SUBMITTED", "VERIFIED", "REJECTED"]);
  assert.equal(canTransitionPayment("PENDING", "PROOF_SUBMITTED"), true);
  assert.equal(canTransitionPayment("PENDING", "VERIFIED"), true);
  assert.equal(canTransitionPayment("PENDING", "REJECTED"), true);
  assert.equal(canTransitionPayment("PROOF_SUBMITTED", "VERIFIED"), true);
  assert.equal(canTransitionPayment("PROOF_SUBMITTED", "REJECTED"), true);

  assert.equal(canTransitionPayment("VERIFIED", "REJECTED"), false);
  assert.equal(canTransitionPayment("REJECTED", "VERIFIED"), false);
  assert.equal(canTransitionPayment("PROOF_SUBMITTED", "PENDING"), false);
  assert.equal(canTransitionPayment("PENDING", "PENDING"), false, "matrix lists explicit transitions only");

  assert.doesNotThrow(() => assertPaymentTransition("VERIFIED", "VERIFIED"));
  assert.throws(() => assertPaymentTransition("VERIFIED", "REJECTED"), /not allowed/);
  assert.equal(isPaymentStatus("VERIFIED"), true);
  assert.equal(isPaymentStatus("PAID"), false);
});

test("transaction state machine allows only documented transitions", () => {
  assert.deepEqual(TRANSACTION_STATUSES, [
    "PENDING",
    "PARTIALLY_PAID",
    "PAID",
    "VOIDED",
    "REFUNDED",
  ]);
  assert.equal(canTransitionTransaction("PENDING", "PARTIALLY_PAID"), true);
  assert.equal(canTransitionTransaction("PENDING", "PAID"), true);
  assert.equal(canTransitionTransaction("PARTIALLY_PAID", "PAID"), true);
  assert.equal(canTransitionTransaction("PENDING", "VOIDED"), true);
  assert.equal(canTransitionTransaction("PARTIALLY_PAID", "VOIDED"), true);
  assert.equal(canTransitionTransaction("PAID", "REFUNDED"), true);
  assert.equal(canTransitionTransaction("PARTIALLY_PAID", "REFUNDED"), true);

  assert.equal(canTransitionTransaction("PENDING", "REFUNDED"), false);
  assert.equal(canTransitionTransaction("VOIDED", "PAID"), false);
  assert.equal(canTransitionTransaction("REFUNDED", "PAID"), false);
  assert.equal(canTransitionTransaction("PAID", "VOIDED"), false);
  assert.equal(canTransitionTransaction("PAID", "PAID"), false, "matrix lists explicit transitions only");

  assert.doesNotThrow(() => assertTransactionTransition("PAID", "PAID"));
  assert.throws(() => assertTransactionTransition("VOIDED", "REFUNDED"), /not allowed/);
  assert.equal(isTransactionStatus("REFUNDED"), true);
  assert.equal(isTransactionStatus("VERIFIED"), false);
});

test("payment amount and currency must match the parent transaction", () => {
  const transaction = { totalAmountMinor: 75000, currency: "IDR" };
  assert.doesNotThrow(() =>
    assertPaymentMatchesTransaction({ amountMinor: 75000, currency: "IDR" }, transaction),
  );

  assert.throws(
    () => assertPaymentMatchesTransaction({ amountMinor: 70000, currency: "IDR" }, transaction),
    RangeError,
  );
  assert.throws(
    () => assertPaymentMatchesTransaction({ amountMinor: 75000, currency: "USD" }, transaction),
    RangeError,
  );
  assert.throws(
    () => assertPaymentMatchesTransaction({ amountMinor: -1, currency: "IDR" }, transaction),
    RangeError,
  );
  assert.throws(
    () => assertPaymentMatchesTransaction({ amountMinor: 75000.5, currency: "IDR" }, transaction),
    RangeError,
  );
  assert.throws(
    () => assertPaymentMatchesTransaction({ amountMinor: 75000, currency: "IDR" }, {
      totalAmountMinor: Number.MAX_SAFE_INTEGER + 1,
      currency: "IDR",
    }),
    RangeError,
  );
});

test("manual payment provider is provider-neutral and derives proof policy by method", () => {
  assert.equal(MANUAL_PAYMENT_PROVIDER_ID, "manual");
  assert.equal(manualPaymentProvider.id, "manual");
  assert.equal(manualPaymentProvider.supportsExternalCallbacks, false);
  assert.equal(manualPaymentProvider.supportsMethod("CASH"), true);
  assert.equal(manualPaymentProvider.supportsMethod("BANK_TRANSFER"), true);
  assert.equal(manualPaymentProvider.supportsMethod("QRIS"), true);

  assert.equal(manualPaymentProvider.requiresProof("CASH"), false);
  assert.equal(manualPaymentProvider.requiresProof("BANK_TRANSFER"), true);
  assert.equal(manualPaymentProvider.requiresProof("QRIS"), true);
  assert.equal(getPaymentProofPolicy("CASH"), "not_required");
  assert.equal(getPaymentProofPolicy("BANK_TRANSFER"), "proof_required");
  assert.equal(getPaymentProofPolicy("QRIS"), "proof_required");

  assert.equal(manualPaymentProvider.destinationKind("CASH"), "none");
  assert.equal(manualPaymentProvider.destinationKind("BANK_TRANSFER"), "bank_account");
  assert.equal(manualPaymentProvider.destinationKind("QRIS"), "qr_image");
});
