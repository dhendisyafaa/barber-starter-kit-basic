"use client";

import Image from "next/image";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { X, CheckCircle, XCircle, FileText, User, CreditCard, Clock } from "lucide-react";
import type { AdminBookingItem } from "./admin-types";
import { adminQueryKeys, fetchAdminPaymentProof } from "@/lib/admin/queries";
import { DEFAULT_CURRENCY, DEFAULT_LOCALE, formatMoney, sumMoney } from "@/lib/money";
import {
  DEFAULT_TIMEZONE,
  formatInTimeZone,
  normalizeTimeZone,
} from "@/lib/timezone";

interface ReceiptPreviewModalProps {
  booking: AdminBookingItem | null;
  isOpen: boolean;
  onClose: () => void;
  onApprove: (bookingId: string) => Promise<boolean>;
  onReject: (bookingId: string) => Promise<boolean>;
  currency?: string;
  locale?: string;
}

export function ReceiptPreviewModal({
  booking,
  isOpen,
  onClose,
  onApprove,
  onReject,
  currency = DEFAULT_CURRENCY,
  locale = DEFAULT_LOCALE,
}: ReceiptPreviewModalProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const bookingId = booking?.id;
  const hasProofPath = Boolean(
    booking?.transaction?.payments?.some((payment) => payment.proofStoragePath),
  );
  const proofQuery = useQuery({
    queryKey: adminQueryKeys.paymentProof(bookingId || ""),
    queryFn: () => {
      if (!bookingId) throw new Error("Booking ID is required to load payment proof.");
      return fetchAdminPaymentProof(bookingId);
    },
    enabled: Boolean(isOpen && bookingId && hasProofPath),
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
  });
  const proofUrl = proofQuery.data?.url ?? null;
  const proofError = proofQuery.error instanceof Error ? proofQuery.error.message : "";
  const isLoadingProof = Boolean(
    isOpen && hasProofPath && (proofQuery.isPending || proofQuery.isFetching),
  );

  if (!isOpen || !booking) return null;

  const receiptCurrency = booking.transaction?.currency ?? currency;
  const totalAmount =
    booking.transaction?.totalAmountMinor ??
    sumMoney(
      booking.items.map((it) => it.unitPriceMinorSnapshot || 0),
    );
  const branchTimeZone =
    normalizeTimeZone(booking.branch?.timezone ?? "") ?? DEFAULT_TIMEZONE;

  const payment = booking.transaction?.payments?.[0];
  const customerName = booking.customer?.name || booking.guestName || "Guest customer";
  const customerPhone = booking.customer?.phone || booking.guestPhone || "—";
  const paymentMethod = payment?.method || "Unavailable";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Verify payment proof"
        className="relative flex max-h-[90vh] w-full max-w-3xl flex-col rounded-[2px] border border-border bg-card"
      >
        <div className="flex items-center justify-between gap-4 border-b border-border bg-background px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="h-2 w-2 rounded-full bg-primary" aria-hidden="true" />
            <div className="flex flex-col">
              <span className="eyebrow text-muted-foreground">
                Manual payment document audit
              </span>
              <span className="mt-1 font-heading text-xl font-medium text-foreground sm:text-2xl">
                Verify Transfer Proof #{booking.id.slice(0, 8).toUpperCase()}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] border border-border bg-card text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-6 overflow-y-auto p-5 sm:p-6 md:grid-cols-12">
          <div className="flex flex-col gap-4 md:col-span-5">
            <div className="flex flex-col gap-3.5 rounded-[2px] border border-border bg-background p-4">
              <span className="eyebrow border-b border-border pb-2.5 text-muted-foreground">
                Transaction details
              </span>

              <div className="flex items-start gap-2.5">
                <User className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                    Customer Name
                  </span>
                  <span className="mt-0.5 text-sm font-semibold text-foreground">
                    {customerName}
                  </span>
                  <span className="text-xs text-muted-foreground">{customerPhone}</span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-accent-ink" aria-hidden="true" />
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                    Amount Transferred
                  </span>
                  <span className="mt-0.5 font-mono text-base font-bold text-accent-ink">
                    {formatMoney(totalAmount, receiptCurrency, locale)}
                  </span>
                  <span className="text-[11px] text-muted-foreground">{paymentMethod}</span>
                </div>
              </div>

              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <div className="flex flex-col">
                  <span className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                    Submitted At
                  </span>
                  <span className="mt-0.5 font-mono text-xs text-foreground">
                    {formatInTimeZone(
                      new Date(booking.createdAt),
                      branchTimeZone,
                      locale,
                      {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        timeZoneName: "short",
                      },
                    )}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 rounded-[2px] border border-border bg-background p-4">
              <span className="eyebrow text-muted-foreground">Selected services</span>
              <div className="flex flex-col gap-2">
                {booking.items.map((it, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-3 text-xs">
                    <span className="text-foreground">{it.serviceNameSnapshot}</span>
                    <span className="shrink-0 font-mono font-semibold text-muted-foreground">
                      {formatMoney(it.unitPriceMinorSnapshot, receiptCurrency, locale)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-col md:col-span-7">
            <span className="eyebrow mb-2.5 text-muted-foreground">
              Original payment proof preview
            </span>
            <div className="relative flex h-80 w-full flex-col items-center justify-center overflow-hidden rounded-[2px] border border-border bg-background p-4">
              {proofUrl ? (
                <Image
                  src={proofUrl}
                  alt="Uploaded payment proof"
                  fill
                  unoptimized
                  className="object-contain p-3"
                />
              ) : (
                <div className="flex max-w-sm flex-col items-center gap-2 text-center">
                  <FileText className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
                  <span className="text-sm font-semibold text-foreground">
                    {isLoadingProof ? "Loading payment proof..." : "Payment proof unavailable"}
                  </span>
                  {proofError ? (
                    <span role="alert" className="text-xs text-destructive">
                      {proofError}
                    </span>
                  ) : null}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background px-5 py-4 sm:px-6">
          <span className="text-xs leading-relaxed text-muted-foreground">
            Verifying will update the booking status to{" "}
            <b className="text-foreground">CONFIRMED</b> and settle the transaction as{" "}
            <b className="text-foreground">PAID</b>.
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                setIsSubmitting(true);
                const succeeded = await onReject(booking.id);
                setIsSubmitting(false);
                if (succeeded) onClose();
              }}
              disabled={isSubmitting}
              className="flex items-center gap-1.5 rounded-[2px] border border-destructive/60 bg-background px-4 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
            >
              <XCircle className="h-4 w-4" aria-hidden="true" />
              REJECT PROOF
            </button>
            <button
              type="button"
              onClick={async () => {
                setIsSubmitting(true);
                const succeeded = await onApprove(booking.id);
                setIsSubmitting(false);
                if (succeeded) onClose();
              }}
              disabled={isSubmitting || !proofUrl || isLoadingProof}
              className="flex items-center gap-1.5 rounded-[2px] border border-primary bg-primary px-5 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
            >
              <CheckCircle className="h-4 w-4" aria-hidden="true" />
              APPROVE PAYMENT
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
