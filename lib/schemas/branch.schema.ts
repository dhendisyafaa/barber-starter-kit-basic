import { z } from 'zod';
import { normalizeTimeZone } from '@/lib/timezone';

const timezoneSchema = z
  .string()
  .refine((value) => normalizeTimeZone(value) !== null, {
    message:
      'Time zone must be a valid IANA name, for example Asia/Jakarta or America/New_York',
  })
  .transform((value) => normalizeTimeZone(value)!);

export const createBranchSchema = z.object({
  name: z.string().min(1, 'Branch name is required').max(100),
  slug: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9-]+$/, 'Slug may only contain lowercase letters, numbers, and hyphens'),
  address: z.string().min(1, 'Address is required'),
  city: z.string().min(1, 'City is required'),
  phone: z.string().max(20).optional(),
  mapsUrl: z.string().url('Invalid Google Maps URL').optional().or(z.literal('')),
  timezone: timezoneSchema.optional(),
}).strict();

export const updateBranchSchema = createBranchSchema.partial().extend({
  isActive: z.boolean().optional(),
}).strict();

export type CreateBranchInput = z.infer<typeof createBranchSchema>;
export type UpdateBranchInput = z.infer<typeof updateBranchSchema>;
