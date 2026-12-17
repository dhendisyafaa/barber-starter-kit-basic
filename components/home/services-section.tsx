import Link from "next/link";
import { ArrowRight, ArrowUpRight, Clock } from "lucide-react";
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
    <article className="flex flex-col justify-between border-b border-r border-border bg-card p-6 transition-colors hover:bg-hover">
      <div>
        <div className="mb-4 flex items-center justify-between gap-3 text-xs text-muted-foreground">
          <span className="eyebrow text-accent-ink">Service</span>
          <span className="inline-flex items-center gap-1.5">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            {service.durationMinutes} minutes
          </span>
        </div>
        <h3 className="mb-2 font-heading text-2xl font-medium leading-tight text-foreground">
          {service.name}
        </h3>
        <p className="min-h-12 text-sm leading-relaxed text-muted-foreground">
          {service.description ||
            "This service is available for booking at active branches."}
        </p>
      </div>
      <div className="mt-6 flex items-end justify-between gap-4 border-t border-border pt-4">
        <div>
          <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            Price
          </span>
          <span className="font-heading text-2xl font-medium text-foreground">
            {formatMoney(service.priceMinor, currency, locale)}
          </span>
        </div>
        <Link
          href={`/booking?service=${encodeURIComponent(service.id)}`}
          className="inline-flex items-center gap-1.5 rounded-[2px] border border-primary bg-primary px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.14em] text-primary-foreground transition-colors hover:bg-primary-hover"
        >
          Select
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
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
      className="w-full border-t border-border bg-background py-20 sm:py-28"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-10 px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-6 border-b border-border pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="eyebrow text-accent-ink">Services &amp; Pricing</p>
            <h2 className="mt-3 font-heading text-4xl font-medium leading-[1.02] text-foreground sm:text-5xl">
              Grooming menu
            </h2>
          </div>
          <div className="flex max-w-md flex-col gap-4 lg:items-end lg:text-right">
            <p className="text-sm leading-6 text-muted-foreground sm:text-base">
              Prices and durations follow the active services currently available.
            </p>
            <Link
              href="/services"
              className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-foreground underline decoration-primary decoration-2 underline-offset-4 transition-colors hover:text-accent-ink"
            >
              See all services
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {services.length === 0 ? (
          <p className="border border-border bg-card p-6 text-sm text-muted-foreground">
            No services are available yet. Please check back later.
          </p>
        ) : (
          <div className="grid grid-cols-1 border-l border-t border-border md:grid-cols-2 lg:grid-cols-3">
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
      </div>
    </section>
  );
}
