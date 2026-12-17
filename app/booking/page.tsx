import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Navbar } from "@/components/home/navbar";
import { Footer } from "@/components/home/footer";
import { BookingFormWorkbench } from "@/components/booking/booking-form-workbench";
import { siteConfig } from "@/lib/site-config";
import { getSiteSettings } from "@/lib/site-settings";

export const metadata: Metadata = {
  title: "Book an Appointment Online",
  description:
    "Reserve your chair and preferred barber online with a 15-minute soft lock. No double bookings, fast and transparent.",
  alternates: {
    canonical: "/booking",
  },
  openGraph: {
    title: "Book an Appointment Online",
    description:
      "Reserve your chair and preferred barber online with a 15-minute soft lock.",
    url: "/booking",
    images: [siteConfig.ogImage],
  },
};

export default async function BookingPage() {
  await connection();
  const settings = await getSiteSettings();

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <Navbar logoUrl={settings.logoUrl} businessName={settings.businessName} />

      <main id="main-content" className="w-full flex-1 pt-[72px]">
        <Suspense
          fallback={
            <div className="flex w-full items-center justify-center py-32 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Loading booking system...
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
