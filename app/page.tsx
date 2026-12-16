import { connection } from "next/server";
import { Navbar } from "@/components/home/navbar";
import { HeroSection } from "@/components/home/hero-section";
import { CheckerboardDivider } from "@/components/home/checkerboard-divider";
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
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      <StructuredData
        data={buildSiteStructuredData({
          branches: data.branches,
          services: data.services,
          settings,
        })}
      />
      <Navbar logoUrl={settings.logoUrl} businessName={settings.businessName} />
      <main id="main-content" className="flex-1 w-full flex flex-col">
        <HeroSection
          branchCount={data.branches.length}
          barberCount={data.barberCount}
          logoUrl={settings.logoUrl}
          businessName={settings.businessName}
          tagline={settings.tagline}
          description={settings.description}
        />
        <CheckerboardDivider variant="crimson" />
        <ServicesSection
          services={data.services}
          currency={settings.currency}
          locale={settings.locale}
        />
        <BarbersSection barbers={data.barbers} />
        <BranchesSection branches={data.branches} />
        <FeedbackSection whatsappUrl={settings.whatsappUrl} />
      </main>

      {/* Footer */}
      <Footer settings={settings} />
    </div>
  );
}
