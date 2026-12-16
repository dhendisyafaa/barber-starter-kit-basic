/**
 * Provider-neutral payment boundary.
 *
 * Basic ships only manual payments configured by the business through Payment
 * Options. No external payment gateway is implemented or advertised. Future
 * gateway integrations must implement PaymentProviderAdapter and keep
 * credentials server-side; they must not leak provider-specific fields into
 * booking/transaction domain logic.
 */
export type PaymentMethod = 'CASH' | 'BANK_TRANSFER' | 'QRIS';

export type PaymentProofPolicy = 'not_required' | 'proof_required';

export type PaymentDestinationKind = 'none' | 'bank_account' | 'qr_image';

export interface PaymentProviderAdapter {
  readonly id: string;
  readonly supportsExternalCallbacks: boolean;
  supportsMethod(method: PaymentMethod): boolean;
  requiresProof(method: PaymentMethod): boolean;
  destinationKind(method: PaymentMethod): PaymentDestinationKind;
}

export const MANUAL_PAYMENT_PROVIDER_ID = 'manual';

/**
 * Built-in manual provider. Cash is confirmed at booking time and paid at the
 * branch; bank transfer and QRIS require customer proof upload and Admin
 * verification. All destination details come from buyer-configured
 * PaymentOption rows, never from source code.
 */
export const manualPaymentProvider: PaymentProviderAdapter = {
  id: MANUAL_PAYMENT_PROVIDER_ID,
  supportsExternalCallbacks: false,
  supportsMethod(method) {
    return method === 'CASH' || method === 'BANK_TRANSFER' || method === 'QRIS';
  },
  requiresProof(method) {
    return method === 'BANK_TRANSFER' || method === 'QRIS';
  },
  destinationKind(method) {
    if (method === 'BANK_TRANSFER') return 'bank_account';
    if (method === 'QRIS') return 'qr_image';
    return 'none';
  },
};

export function getPaymentProofPolicy(method: PaymentMethod): PaymentProofPolicy {
  return manualPaymentProvider.requiresProof(method) ? 'proof_required' : 'not_required';
}
