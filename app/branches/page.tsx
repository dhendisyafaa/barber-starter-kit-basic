import type { Metadata } from "next";
import { connection } from "next/server";
import { BranchesSection } from "@/components/home/branches-section";
import { PublicPageFrame } from "@/components/home/public-page-frame";
import { StructuredData } from "@/components/seo/structured-data";
import { getHomePageData } from "@/lib/public-data";
import { buildSiteStructuredData } from "@/lib/structured-data";
import { getSiteSettings } from "@/lib/site-settings";
import { siteConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Branches & Locations",
  description:
    "View the address, phone number, opening hours, and directions for each branch.",
  alternates: {
    canonical: "/branches",
  },
  openGraph: {
    title: "Barbershop Branches & Locations",
    description:
      "Addresses, opening hours, and directions to every branch.",
    url: "/branches",
    images: [siteConfig.ogImage],
  },
};

export default async function BranchesPage() {
  await connection();
  const [{ branches }, settings] = await Promise.all([
    getHomePageData(),
    getSiteSettings(),
  ]);

  return (
    <PublicPageFrame>
      <StructuredData data={buildSiteStructuredData({ branches, settings })} />
      <BranchesSection branches={branches} />
    </PublicPageFrame>
  );
}
