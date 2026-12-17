"use client";

import { ArrowRight, MessageCircle } from "lucide-react";
import Link from "next/link";
import { BranchOption } from "./step-branch";
import { CapsterOption } from "./step-capster";
import { BookingServiceItem } from "./step-services";
import { DEFAULT_CURRENCY, DEFAULT_LOCALE, formatMoney, sumMoney } from "@/lib/money";

interface BookingSummarySlipProps {
  currency?: string;
  locale?: string;
  branch?: BranchOption;
  capster?: CapsterOption;
  dateLabel: string;
  timeSlot: string;
  selectedServices: BookingServiceItem[];
  totalDurationMinutes: number;
  onSubmit: () => void;
  isValidToSubmit: boolean;
  whatsappUrl: string | null;
}

export function BookingSummarySlip({
  currency = DEFAULT_CURRENCY,
  locale = DEFAULT_LOCALE,
  branch,
  capster,
  dateLabel,
  timeSlot,
  selectedServices,
  totalDurationMinutes,
  onSubmit,
  isValidToSubmit,
  whatsappUrl,
}: BookingSummarySlipProps) {
  const totalPrice = sumMoney(selectedServices.map((service) => service.price));
  const bookingHelpUrl = whatsappUrl
    ? `${whatsappUrl}${whatsappUrl.includes("?") ? "&" : "?"}text=${encodeURIComponent("Hello, I have a question about booking.")}`
    : undefined;

  return (
    <aside className="sticky top-24 flex flex-col gap-4 lg:col-span-4">
      <div className="relative flex flex-col gap-5 rounded-[2px] border border-border bg-card p-6">
        <div className="border-b border-border pb-4">
          <p className="eyebrow text-accent-ink">Booking Summary</p>
          <h2 className="mt-2 font-heading text-2xl font-medium leading-tight text-foreground">
            Reservation details
          </h2>
        </div>

        <div className="flex flex-col gap-3 text-xs">
          <div className="flex items-start justify-between gap-4">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Branch:
            </span>
            <span className="text-right font-semibold text-foreground">
              {branch ? `${branch.name} (${branch.city})` : "-"}
            </span>
          </div>

          <div className="flex items-start justify-between gap-4 border-t border-border/70 pt-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Barber:
            </span>
            <span className="text-right font-semibold text-foreground">
              {capster ? capster.nickname : "-"}
            </span>
          </div>

          <div className="flex items-start justify-between gap-4 border-t border-border/70 pt-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Booking date:
            </span>
            <div className="text-right">
              <span className="block font-semibold text-foreground">
                {dateLabel}
              </span>
            </div>
          </div>

          <div className="flex items-start justify-between gap-4 border-t border-border/70 pt-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Booking time:
            </span>
            <div className="text-right">
              <span className="block font-semibold tabular-nums text-foreground">
                {timeSlot}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-2 border-t border-border/70 pt-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Services ({selectedServices.length}):
            </span>
            <div className="flex flex-col gap-1.5">
              {selectedServices.length === 0 ? (
                <span className="italic text-muted-foreground">
                  No services selected yet
                </span>
              ) : (
                selectedServices.map((srv) => (
                  <div
                    key={srv.id}
                    className="flex items-center justify-between gap-2 text-foreground"
                  >
                    <span className="truncate">{srv.title}</span>
                    <span className="shrink-0 font-semibold">
                      {formatMoney(srv.price, currency, locale)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 border-t border-border/70 pt-3">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Estimated Duration:
            </span>
            <span className="text-right font-semibold text-foreground">
              {totalDurationMinutes} minutes ({selectedServices.length} {selectedServices.length === 1 ? "service" : "services"})
            </span>
          </div>

          <div className="mt-1 flex items-center justify-between gap-4 border border-border bg-background p-4">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
              Total:
            </span>
            <span className="font-heading text-2xl font-medium text-foreground">
              {formatMoney(totalPrice, currency, locale)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onSubmit}
          disabled={!isValidToSubmit}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-[2px] border border-primary bg-primary px-4 py-4 text-[11px] font-bold uppercase tracking-[0.14em] text-primary-foreground transition-colors hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span>LOCK SLOT &amp; CONTINUE TO PAYMENT</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>

        <p className="text-center text-[11px] leading-relaxed tracking-wide text-muted-foreground">
          After clicking the button, you have 15 minutes to complete the transfer
          and upload proof before the slot is released automatically.
        </p>
      </div>

      <div className="flex items-center justify-between gap-4 rounded-[2px] border border-border bg-card p-4">
        <div className="flex flex-col">
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-foreground">
            Need Booking Help?
          </span>
          <span className="text-[11px] text-muted-foreground">
            Contact admin via WhatsApp
          </span>
        </div>
        {bookingHelpUrl && (
          <Link
            href={bookingHelpUrl}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-[2px] border border-border bg-background px-3 py-2 text-[10px] font-bold uppercase tracking-[0.12em] text-foreground transition-colors hover:border-primary hover:text-accent-ink"
          >
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            Contact admin
          </Link>
        )}
      </div>
    </aside>
  );
}
