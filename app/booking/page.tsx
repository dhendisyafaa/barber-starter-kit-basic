import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Navbar } from "@/components/home/navbar";
import { Footer } from "@/components/home/footer";
import { BookingFormWorkbench } from "@/components/booking/booking-form-workbench";
import { siteConfig } from "@/lib/site-config";
import { getSiteSettings } from "@/lib/site-settings";

export const metadata: Metadata = {
  title: "Booking Jadwal Online",
  description:
    "Reservasi kursi dan capster andalan secara online dengan sistem soft-lock 15 menit. Anti double-booking, cepat, dan transparan.",
  alternates: {
    canonical: "/booking",
  },
  openGraph: {
    title: "Booking Jadwal Online",
    description:
      "Reservasi kursi dan capster andalan secara online dengan sistem soft-lock 15 menit.",
    url: "/booking",
    images: [siteConfig.ogImage],
  },
};

export default async function BookingPage() {
  await connection();
  const settings = await getSiteSettings();

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      {/* Header Navigation */}
      <Navbar logoUrl={settings.logoUrl} businessName={settings.businessName} />

      {/* Main Content with Suspense Boundary for useSearchParams */}
      <main id="main-content" className="flex-1 w-full pt-20">
        <Suspense
          fallback={
            <div className="w-full py-32 flex items-center justify-center text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Memuat Sistem Reservasi ...
            </div>
          }
        >
          <BookingFormWorkbench
            whatsappUrl={settings.whatsappUrl}
            currency={settings.currency}
            locale={settings.locale}
          />
        </Suspense>
      </main>

      {/* Footer */}
      <Footer settings={settings} />
    </div>
  );
}
