import type { Metadata } from "next";
import { connection } from "next/server";
import { PublicPageFrame } from "@/components/home/public-page-frame";
import { ServicesInfiniteList } from "@/components/services/services-infinite-list";
import { StructuredData } from "@/components/seo/structured-data";
import { getPublicServicesPage } from "@/lib/public-services";
import { buildSiteStructuredData } from "@/lib/structured-data";
import { getSiteSettings } from "@/lib/site-settings";
import { siteConfig } from "@/lib/site-config";

const SERVICES_PAGE_SIZE = 9;

export const metadata: Metadata = {
  title: "Services & Pricing",
  description:
    "Explore barbershop services, prices, and estimated durations before booking.",
  alternates: {
    canonical: "/services",
  },
  openGraph: {
    title: "Barbershop Services & Pricing",
    description:
      "Haircuts, fades, grooming, and personal care with transparent pricing.",
    url: "/services",
    images: [siteConfig.ogImage],
  },
};

export default async function ServicesPage() {
  await connection();
  const [initialPage, settings] = await Promise.all([
    getPublicServicesPage(1, SERVICES_PAGE_SIZE),
    getSiteSettings(),
  ]);

  return (
    <PublicPageFrame>
      <StructuredData
        data={buildSiteStructuredData({
          services: initialPage.items,
          settings,
        })}
      />
      <ServicesInfiniteList
        initialPage={initialPage}
        currency={settings.currency}
        locale={settings.locale}
      />
    </PublicPageFrame>
  );
}
