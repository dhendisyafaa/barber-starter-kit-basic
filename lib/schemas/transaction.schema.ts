import { z } from 'zod';
import { normalizeCurrency } from '@/lib/money';

const currencySchema = z
  .string()
  .refine((value) => normalizeCurrency(value) !== null, {
    message: 'Currency must be a valid ISO 4217 code, for example IDR or USD',
  })
  .transform((value) => normalizeCurrency(value)!);

const minorAmountSchema = z
  .number()
  .int('Amount must be an integer in minor units')
  .min(0)
  .max(Number.MAX_SAFE_INTEGER);

export const createTransactionSchema = z.object({
  branchId: z.string().uuid(),
  customerId: z.string().uuid().optional(),
  bookingId: z.string().uuid().optional(),
  currency: currencySchema.optional(),
  totalAmountMinor: minorAmountSchema,
  note: z.string().max(500).optional(),
  items: z
    .array(
      z.object({
        serviceId: z.string().uuid().optional(),
        nameSnapshot: z.string().min(1),
        quantity: z.number().int().min(1).default(1),
        unitPriceMinorSnapshot: minorAmountSchema,
      }),
    )
    .min(1, 'At least one transaction item is required'),
});

export const updatePaymentSchema = z.object({
  paymentId: z.string().uuid('Invalid paymentId'),
  status: z.enum(['VERIFIED', 'REJECTED']),
  note: z.string().max(500).optional(),
});

export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;
export type UpdatePaymentInput = z.infer<typeof updatePaymentSchema>;
