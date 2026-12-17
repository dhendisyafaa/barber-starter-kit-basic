import { z } from 'zod';

export const createServiceSchema = z.object({
  name: z.string().min(1, 'Service name is required').max(100),
  description: z.string().max(500).optional(),
  priceMinor: z
    .number()
    .int('Price must be an integer in minor units')
    .min(0, 'Price cannot be negative')
    .max(Number.MAX_SAFE_INTEGER, 'Price exceeds the safe integer limit'),
  durationMinutes: z.number().int().min(1, 'Duration must be at least 1 minute'),
  sortOrder: z.number().int().default(0),
}).strict();

export const updateServiceSchema = createServiceSchema.partial().extend({
  isActive: z.boolean().optional(),
}).strict();

export type CreateServiceInput = z.infer<typeof createServiceSchema>;
export type UpdateServiceInput = z.infer<typeof updateServiceSchema>;
