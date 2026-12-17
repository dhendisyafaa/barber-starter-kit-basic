import type { NextRequest } from 'next/server';
import { requireAdmin } from '@/lib/api/auth';
import { db } from '@/src/prisma/db';
import { ok, noContent, handleError } from '@/lib/api/response';
import { notFound, validationError } from '@/lib/api/errors';
import {
  updateBranchScheduleSchema,
  updateBarberScheduleSchema,
} from '@/lib/schemas/schedule.schema';
import { parseUuid, readJson } from '@/lib/api/request';

/**
 * PATCH /api/admin/schedules/[id]
 * Body must include `scheduleType: 'branch' | 'barber'`
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin(request);
    const { id: rawId } = await params;
    const id = parseUuid(rawId, 'schedule ID');
    const body = await readJson(request);
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      throw validationError('Request body must be a JSON object');
    }
    const { scheduleType, ...rest } = body as { scheduleType?: string; [key: string]: unknown };

    if (scheduleType === 'branch') {
      const input = updateBranchScheduleSchema.parse(rest);
      const existing = await db.orm.public.BranchSchedule.first({ id });
      if (!existing) throw notFound('Branch schedule');
      const updated = await db.orm.public.BranchSchedule.where({ id }).update(input);
      if (!updated) throw notFound('Branch schedule');
      return ok(updated);
    }

    if (scheduleType === 'barber') {
      const input = updateBarberScheduleSchema.parse(rest);
      const existing = await db.orm.public.BarberSchedule.first({ id });
      if (!existing) throw notFound('Barber schedule');
      const updated = await db.orm.public.BarberSchedule.where({ id }).update(input);
      if (!updated) throw notFound('Barber schedule');
      return ok(updated);
    }

    throw validationError('scheduleType must be "branch" or "barber"');
  } catch (error) {
    return handleError(error);
  }
}

/**
 * DELETE /api/admin/schedules/[id]
 * Query param: type=branch|barber
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireAdmin(request);
    const { id: rawId } = await params;
    const id = parseUuid(rawId, 'schedule ID');
    const type = request.nextUrl.searchParams.get('type');

    if (type === 'branch') {
      const existing = await db.orm.public.BranchSchedule.first({ id });
      if (!existing) throw notFound('Branch schedule');
      await db.orm.public.BranchSchedule.where({ id }).delete();
      return noContent();
    }

    if (type === 'barber') {
      const existing = await db.orm.public.BarberSchedule.first({ id });
      if (!existing) throw notFound('Barber schedule');
      await db.orm.public.BarberSchedule.where({ id }).delete();
      return noContent();
    }

    throw validationError('Query param "type" must be "branch" or "barber"');
  } catch (error) {
    return handleError(error);
  }
}
