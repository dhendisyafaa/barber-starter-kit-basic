"use client";

import { Check, Clock } from "lucide-react";
import { DEFAULT_CURRENCY, DEFAULT_LOCALE, formatMoney } from "@/lib/money";

export interface BookingServiceItem {
  id: string;
  title: string;
  description: string;
  duration: number;
  price: number;
}

interface StepServicesProps {
  services: BookingServiceItem[];
  selectedServiceIds: string[];
  onToggleService: (serviceId: string) => void;
  currency?: string;
  locale?: string;
}

export function StepServices({
  services,
  selectedServiceIds,
  onToggleService,
  currency = DEFAULT_CURRENCY,
  locale = DEFAULT_LOCALE,
}: StepServicesProps) {
  return (
    <section id="step-layanan" className="flex flex-col gap-5">
      <div className="flex items-center gap-3 border-b border-border pb-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-[2px] border border-primary/40 font-heading text-sm font-medium text-accent-ink">
          3
        </span>
        <h2 className="font-heading text-2xl font-medium uppercase tracking-tight text-foreground">
          SERVICES &amp; PACKAGES
        </h2>
      </div>

      {services.length === 0 ? (
        <p className="rounded-[2px] border border-border bg-card p-4 text-sm text-muted-foreground">
          No services are available yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {services.map((service) => {
            const isSelected = selectedServiceIds.includes(service.id);
            return (
              <button
                type="button"
                key={service.id}
                onClick={() => onToggleService(service.id)}
                aria-pressed={isSelected}
                className={`flex flex-col justify-between rounded-[2px] border bg-card p-4 text-left transition-colors ${
                  isSelected
                    ? "border-primary"
                    : "border-border hover:border-primary/60"
                }`}
              >
                <span>
                  <span className="block font-heading text-xl font-medium leading-tight text-foreground">
                    {service.title}
                  </span>
                  <span className="mt-1.5 block text-xs leading-relaxed text-muted-foreground">
                    {service.description || "Available to book."}
                  </span>
                </span>
                <span className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-3">
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    {service.duration} minutes
                  </span>
                  <span className="flex items-center gap-2.5 font-heading text-lg font-medium text-foreground">
                    {formatMoney(service.price, currency, locale)}
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-[2px] border ${
                        isSelected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border"
                      }`}
                    >
                      <Check
                        className={`h-3.5 w-3.5 ${isSelected ? "opacity-100" : "opacity-0"}`}
                        aria-hidden="true"
                      />
                    </span>
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
