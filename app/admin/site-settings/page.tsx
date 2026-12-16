import type { Metadata } from "next";
import { AdminSiteSettingsWorkbench } from "@/components/admin/admin-site-settings-workbench";
import { requireAdminPage } from "@/lib/admin/page-auth";

export const metadata: Metadata = {
  title: "Pengaturan Situs",
  alternates: {
    canonical: "/admin/site-settings",
  },
};

export default async function AdminSiteSettingsPage() {
  await requireAdminPage();
  return <AdminSiteSettingsWorkbench />;
}
