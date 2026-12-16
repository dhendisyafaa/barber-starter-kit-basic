import { notFound } from "next/navigation";
import { connection } from "next/server";
import { AdminResourceWorkbench } from "@/components/admin/admin-resource-workbench";
import { requireAdminPage } from "@/lib/admin/page-auth";
import { getSiteSettings } from "@/lib/site-settings";

const resources = [
  "bookings",
  "branches",
  "services",
  "barbers",
  "schedules",
  "reports",
  "payment-options",
] as const;

export default async function AdminResourcePage({
  params,
}: {
  params: Promise<{ resource: string }>;
}) {
  await requireAdminPage();
  const { resource } = await params;
  const selectedResource = resources.find((candidate) => candidate === resource);
  if (!selectedResource) notFound();

  await connection();
  const settings = await getSiteSettings();
  return (
    <AdminResourceWorkbench
      resource={selectedResource}
      currency={settings.currency}
      locale={settings.locale}
    />
  );
}
