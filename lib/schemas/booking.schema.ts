import { z } from 'zod';

export const createBookingSchema = z.object({
  branchId: z.string().uuid('Invalid branchId'),
  barberId: z.string().uuid('Invalid barberId'),
  serviceIds: z
    .array(z.string().uuid())
    .min(1, 'Select at least one service'),
  startsAt: z.string().datetime({ message: 'Invalid date/time format (ISO 8601)' }),
  note: z.string().max(500).optional(),
  // Guest fields — required for every public booking
  guestName: z.string().min(1).max(100).optional(),
  guestPhone: z.string().min(5).max(20).optional(),
}).strict();

export const updateBookingStatusSchema = z.object({
  status: z.enum(['CONFIRMED', 'REJECTED', 'COMPLETED', 'CANCELLED']),
  note: z.string().max(500).optional(),
}).strict();

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
export type UpdateBookingStatusInput = z.infer<typeof updateBookingStatusSchema>;
