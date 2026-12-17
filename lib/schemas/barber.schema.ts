import { z } from 'zod';

export const createBarberSchema = z.object({
  branchId: z.string().uuid('branchId must be a valid UUID'),
  name: z.string().trim().min(1, 'Barber name is required').max(100),
  bio: z.string().max(500).nullable().optional(),
}).strict();

export const updateBarberSchema = createBarberSchema.partial().extend({
  isActive: z.boolean().optional(),
}).strict();

export type CreateBarberInput = z.infer<typeof createBarberSchema>;
export type UpdateBarberInput = z.infer<typeof updateBarberSchema>;
