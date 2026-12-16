import type { NextRequest } from 'next/server';
import { ok, handleError } from '@/lib/api/response';
import { parsePagination } from '@/lib/api/pagination';
import {
  getPublicServices,
  getPublicServicesPage,
} from '@/lib/public-services';

export async function GET(request: NextRequest) {
  try {
    const hasPaginationParams =
      request.nextUrl.searchParams.has('page') ||
      request.nextUrl.searchParams.has('limit');
    if (!hasPaginationParams) {
      return ok(await getPublicServices());
    }

    const { page, limit } = parsePagination(request);
    return ok(await getPublicServicesPage(page, limit));
  } catch (error) {
    return handleError(error);
  }
}
