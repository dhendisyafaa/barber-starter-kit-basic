import Link from "next/link";
import { ArrowRight, CheckCircle2, Clock } from "lucide-react";
import { DEFAULT_CURRENCY, DEFAULT_LOCALE, formatMoney } from "@/lib/money";

export type ServiceListItem = {
  id: string;
  name: string;
  description: string | null;
  durationMinutes: number;
  priceMinor: number;
};

export function ServiceCard({
  service,
  currency = DEFAULT_CURRENCY,
  locale = DEFAULT_LOCALE,
}: {
  service: ServiceListItem;
  currency?: string;
  locale?: string;
}) {
  return (
    <article className="flex flex-col justify-between rounded-3xl border border-border bg-card p-6 transition-colors hover:border-primary">
      <div>
        <div className="mb-3 flex items-center justify-between gap-3 text-xs text-muted-foreground">
          <span className="font-bold uppercase tracking-wider text-primary">
            LAYANAN
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {service.durationMinutes} menit
          </span>
        </div>
        <h3 className="mb-2 font-heading text-xl font-bold uppercase text-foreground">
          {service.name}
        </h3>
        <p className="min-h-12 text-sm leading-relaxed text-muted-foreground">
          {service.description ||
            "Layanan ini tersedia untuk booking di cabang aktif."}
        </p>
      </div>
      <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
        <div>
          <span className="block text-[10px] font-semibold uppercase text-muted-foreground">
            Harga
          </span>
          <span className="font-heading text-xl font-bold text-foreground">
            {formatMoney(service.priceMinor, currency, locale)}
          </span>
        </div>
        <Link
          href={`/booking?service=${encodeURIComponent(service.id)}`}
          className="inline-flex items-center gap-1 border border-primary bg-primary px-4 py-3 text-xs font-bold uppercase tracking-wider text-primary-foreground hover:bg-foreground hover:text-background"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          PILIH
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
    </article>
  );
}

export function ServicesSection({
  services,
  currency = DEFAULT_CURRENCY,
  locale = DEFAULT_LOCALE,
}: {
  services: ServiceListItem[];
  currency?: string;
  locale?: string;
}) {
  return (
    <section
      id="pricelist"
      className="w-full border-t border-border bg-background py-24"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 pb-8 text-center">
          <h2 className="font-heading text-4xl font-extrabold uppercase tracking-tight text-foreground sm:text-5xl">
            Layanan <span className="text-primary">&amp; Harga</span>
          </h2>
          <p className="mx-auto max-w-2xl text-sm text-muted-foreground sm:text-base">
            Harga dan durasi mengikuti layanan aktif yang tersedia saat ini.
          </p>
        </div>

        {services.length === 0 ? (
          <p className="border border-border bg-card p-6 text-sm text-muted-foreground">
            Belum ada layanan yang tersedia. Silakan cek kembali nanti.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <ServiceCard
                key={service.id}
                service={service}
                currency={currency}
                locale={locale}
              />
            ))}
          </div>
        )}

        <div className="flex flex-wrap gap-x-6 gap-y-3">
          <Link
            href="/services"
            className="border-b border-primary pb-1 text-sm font-bold uppercase tracking-wide text-foreground hover:text-muted-foreground"
          >
            Lihat semua layanan →
          </Link>
        </div>
      </div>
    </section>
  );
}
