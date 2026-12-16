/**
 * Payment and transaction state machines (pure, no database imports).
 *
 * PaymentStatus:
 * - PENDING -> PROOF_SUBMITTED (customer uploaded proof for an existing pending payment)
 * - PENDING -> VERIFIED (cash/offline settlement at completion)
 * - PENDING -> REJECTED
 * - PROOF_SUBMITTED -> VERIFIED
 * - PROOF_SUBMITTED -> REJECTED
 * VERIFIED and REJECTED are terminal.
 *
 * TransactionStatus:
 * - PENDING -> PARTIALLY_PAID -> PAID
 * - PENDING/PARTIALLY_PAID -> PAID
 * - PENDING/PARTIALLY_PAID -> VOIDED
 * - PAID/PARTIALLY_PAID -> REFUNDED (manual/offline refund)
 * VOIDED and REFUNDED are terminal.
 */
export const PAYMENT_STATUSES = [
  'PENDING',
  'PROOF_SUBMITTED',
  'VERIFIED',
  'REJECTED',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const TRANSACTION_STATUSES = [
  'PENDING',
  'PARTIALLY_PAID',
  'PAID',
  'VOIDED',
  'REFUNDED',
] as const;
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[number];

export const PAYMENT_TRANSITIONS: Record<
  PaymentStatus,
  Partial<Record<PaymentStatus, readonly PaymentStatus[]>>
> = {
  PENDING: {
    PROOF_SUBMITTED: ['PENDING'],
    VERIFIED: ['PENDING'],
    REJECTED: ['PENDING'],
  },
  PROOF_SUBMITTED: {
    VERIFIED: ['PROOF_SUBMITTED'],
    REJECTED: ['PROOF_SUBMITTED'],
  },
  VERIFIED: {},
  REJECTED: {},
};

export const TRANSACTION_TRANSITIONS: Record<
  TransactionStatus,
  Partial<Record<TransactionStatus, readonly TransactionStatus[]>>
> = {
  PENDING: {
    PARTIALLY_PAID: ['PENDING'],
    PAID: ['PENDING', 'PARTIALLY_PAID'],
    VOIDED: ['PENDING'],
  },
  PARTIALLY_PAID: {
    PAID: ['PARTIALLY_PAID', 'PENDING'],
    VOIDED: ['PARTIALLY_PAID'],
    REFUNDED: ['PARTIALLY_PAID', 'PAID'],
  },
  PAID: {
    REFUNDED: ['PAID', 'PARTIALLY_PAID'],
  },
  VOIDED: {},
  REFUNDED: {},
};

export function isPaymentStatus(value: unknown): value is PaymentStatus {
  return (
    typeof value === 'string' &&
    (PAYMENT_STATUSES as readonly string[]).includes(value)
  );
}

export function isTransactionStatus(value: unknown): value is TransactionStatus {
  return (
    typeof value === 'string' &&
    (TRANSACTION_STATUSES as readonly string[]).includes(value)
  );
}

export function canTransitionPayment(from: PaymentStatus, to: PaymentStatus): boolean {
  return (PAYMENT_TRANSITIONS[from][to]?.includes(from) ?? false);
}

export function canTransitionTransaction(
  from: TransactionStatus,
  to: TransactionStatus,
): boolean {
  return (TRANSACTION_TRANSITIONS[from][to]?.includes(from) ?? false);
}

export function assertPaymentTransition(from: PaymentStatus, to: PaymentStatus): void {
  if (from === to) return;
  if (!canTransitionPayment(from, to)) {
    throw new Error(`Payment transition ${from} -> ${to} is not allowed`);
  }
}

export function assertTransactionTransition(
  from: TransactionStatus,
  to: TransactionStatus,
): void {
  if (from === to) return;
  if (!canTransitionTransaction(from, to)) {
    throw new Error(`Transaction transition ${from} -> ${to} is not allowed`);
  }
}

export type MoneySnapshot = {
  amountMinor: number;
  currency: string;
};

export type TransactionMoneySnapshot = {
  totalAmountMinor: number;
  currency: string;
};

/**
 * Cross-checks that a payment matches the amount and currency snapshot of its
 * parent transaction. Throws RangeError for invalid/mismatched values so the
 * service layer can map it to an unprocessable response.
 */
export function assertPaymentMatchesTransaction(
  payment: MoneySnapshot,
  transaction: TransactionMoneySnapshot,
): void {
  if (!Number.isSafeInteger(payment.amountMinor) || payment.amountMinor < 0) {
    throw new RangeError('Nominal pembayaran tidak valid');
  }
  if (!Number.isSafeInteger(transaction.totalAmountMinor) || transaction.totalAmountMinor < 0) {
    throw new RangeError('Nominal transaksi tidak valid');
  }
  if (payment.amountMinor !== transaction.totalAmountMinor) {
    throw new RangeError('Nominal pembayaran tidak sesuai dengan total transaksi');
  }
  if (payment.currency !== transaction.currency) {
    throw new RangeError('Mata uang pembayaran tidak sesuai dengan transaksi');
  }
}
