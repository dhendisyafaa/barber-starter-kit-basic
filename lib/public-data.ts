import { db } from "@/src/prisma/db";
import { attachBarberPhotoUrls } from "@/lib/supabase/barber-photos";
import { getPublicServicesPage } from "@/lib/public-services";

const HOME_SERVICE_PREVIEW_LIMIT = 3;

function formatMinute(minute: number) {
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

export async function getHomePageData() {
  const [servicesPage, branches, barbers] = await Promise.all([
    getPublicServicesPage(1, HOME_SERVICE_PREVIEW_LIMIT),
    db.orm.public.Branch.where({ isActive: true })
      .include("schedules")
      .orderBy((branch) => branch.name.asc())
      .all(),
    getPublicBarbers(),
  ]);

  return {
    services: servicesPage.items,
    branches: branches.map((branch) => ({
      id: branch.id,
      slug: branch.slug,
      name: branch.name,
      address: branch.address,
      city: branch.city,
      phone: branch.phone,
      mapsUrl: branch.mapsUrl,
      timezone: branch.timezone,
      schedules: branch.schedules.map((schedule) => ({
        dayOfWeek: schedule.dayOfWeek,
        open: formatMinute(schedule.openMinute),
        close: formatMinute(schedule.closeMinute),
      })),
    })),
    barbers: barbers.map((barber) => ({
      id: barber?.id,
      name: barber?.name,
      bio: barber?.bio,
      photoUrl: barber?.photoUrl,
      branchId: barber?.branchId,
      branchName: barber?.branch?.name ?? "Cabang tidak tersedia",
    })),
    barberCount: barbers?.length,
  };
}

export async function getPublicBarbers(branchId?: string | null) {
  const barbers = await db.orm.public.Barber.where({
    isActive: true,
    ...(branchId ? { branchId } : {}),
  })
    .include("branch", (branch) => branch.select("id", "name", "slug"))
    .include("schedules")
    .orderBy((barber) => barber.name.asc())
    .all();

  const withPhotos = await attachBarberPhotoUrls(barbers);
  return withPhotos.map((barber) => ({
    id: barber.id,
    name: barber.name,
    bio: barber.bio,
    branchId: barber?.branchId,
    branch: barber?.branch,
    schedules: barber.schedules,
    photoUrl: barber.photoUrl,
  }));
}

export function formatOperatingHours(
  schedules: { dayOfWeek: number; open: string; close: string }[],
) {
  const dayLabels = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  return schedules.map((schedule) => ({
    ...schedule,
    dayLabel: dayLabels[schedule.dayOfWeek] ?? "Hari",
  }));
}
