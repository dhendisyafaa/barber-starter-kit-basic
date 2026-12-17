import { connection } from "next/server";
import { Navbar } from "@/components/home/navbar";
import { HeroSection } from "@/components/home/hero-section";
import { BookingFeatureSection } from "@/components/home/booking-feature-section";
import { ServicesSection } from "@/components/home/services-section";
import { BarbersSection } from "@/components/home/barbers-section";
import { BranchesSection } from "@/components/home/branches-section";
import { FeedbackSection } from "@/components/home/feedback-section";
import { Footer } from "@/components/home/footer";
import { StructuredData } from "@/components/seo/structured-data";
import { getHomePageData } from "@/lib/public-data";
import { buildSiteStructuredData } from "@/lib/structured-data";
import { getSiteSettings } from "@/lib/site-settings";

export default async function Home() {
  await connection();
  const [data, settings] = await Promise.all([
    getHomePageData(),
    getSiteSettings(),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <StructuredData
        data={buildSiteStructuredData({
          branches: data.branches,
          services: data.services,
          settings,
        })}
      />
      <Navbar logoUrl={settings.logoUrl} businessName={settings.businessName} />
      <main id="main-content" className="flex w-full flex-1 flex-col pt-[72px]">
        <HeroSection
          branchCount={data.branches.length}
          barberCount={data.barberCount}
          tagline={settings.tagline}
          description={settings.description}
        />
        <BookingFeatureSection />
        <ServicesSection
          services={data.services}
          currency={settings.currency}
          locale={settings.locale}
        />
        <BarbersSection barbers={data.barbers} />
        <BranchesSection branches={data.branches} />
        <FeedbackSection whatsappUrl={settings.whatsappUrl} />
      </main>

      <Footer settings={settings} />
    </div>
  );
}
