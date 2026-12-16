import type { Metadata } from "next";
import { connection } from "next/server";
import { PublicPageFrame } from "@/components/home/public-page-frame";
import { CustomerAccountWorkbench } from "@/components/customer/customer-account-workbench";
import { getSiteSettings } from "@/lib/site-settings";

export const metadata: Metadata = {
  title: "Akun Member",
  description:
    "Kelola profil dan riwayat booking Anda.",
  alternates: {
    canonical: "/account",
  },
  robots: {
    index: false,
    follow: false,
  },
};

export default async function CustomerAccountPage() {
  await connection();
  const settings = await getSiteSettings();
  return (
    <PublicPageFrame>
      <CustomerAccountWorkbench
        currency={settings.currency}
        locale={settings.locale}
      />
    </PublicPageFrame>
  );
}
