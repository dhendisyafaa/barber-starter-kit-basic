import type { Metadata } from "next";
import { connection } from "next/server";
import { requireAdminPage } from "@/lib/admin/page-auth";
import { AdminDashboardWorkbench } from "@/components/admin/admin-dashboard-workbench";
import { getSiteSettings } from "@/lib/site-settings";

export const metadata: Metadata = {
  title: "Admin Operations Console",
  description: "HQ Operations Dashboard untuk manajemen booking, verifikasi pembayaran soft-lock, jadwal capster, dan ringkasan transaksi.",
  alternates: {
    canonical: "/admin",
  },
};

export default async function AdminPage() {
  await requireAdminPage();
  await connection();
  const settings = await getSiteSettings();
  return (
    <AdminDashboardWorkbench
      currency={settings.currency}
      locale={settings.locale}
    />
  );
}
