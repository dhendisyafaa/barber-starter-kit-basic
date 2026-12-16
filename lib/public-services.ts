import { db } from "@/src/prisma/db";

export type PublicService = {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  priceRupiah: number;
};

export type PublicServicesPage = {
  items: PublicService[];
  nextPage: number | null;
};

function publicServicesQuery() {
  return db.orm.public.Service.where({ isActive: true }).orderBy([
    (service) => service.sortOrder.asc(),
    (service) => service.name.asc(),
  ]);
}

export async function getPublicServices() {
  return publicServicesQuery().all();
}

export async function getPublicServicesPage(
  page: number,
  limit: number,
): Promise<PublicServicesPage> {
  const services = await publicServicesQuery()
    .select("id", "name", "description", "durationMinutes", "priceRupiah")
    .offset((page - 1) * limit)
    .limit(limit + 1)
    .all();
  const hasNextPage = services.length > limit;

  return {
    items: services.slice(0, limit),
    nextPage: hasNextPage ? page + 1 : null,
  };
}
