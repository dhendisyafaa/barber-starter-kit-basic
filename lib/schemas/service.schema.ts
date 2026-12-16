import { z } from 'zod';

export const createServiceSchema = z.object({
  name: z.string().min(1, 'Nama layanan wajib diisi').max(100),
  description: z.string().max(500).optional(),
  priceMinor: z
    .number()
    .int('Harga harus berupa bilangan bulat satuan minor')
    .min(0, 'Harga tidak boleh negatif')
    .max(Number.MAX_SAFE_INTEGER, 'Harga melebihi batas bilangan aman'),
  durationMinutes: z.number().int().min(1, 'Durasi minimal 1 menit'),
  sortOrder: z.number().int().default(0),
}).strict();

export const updateServiceSchema = createServiceSchema.partial().extend({
  isActive: z.boolean().optional(),
}).strict();

export type CreateServiceInput = z.infer<typeof createServiceSchema>;
export type UpdateServiceInput = z.infer<typeof updateServiceSchema>;
