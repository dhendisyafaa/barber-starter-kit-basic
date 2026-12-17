"use client";

import { useState, useEffect } from "react";
import {
  Landmark,
  QrCode,
  Paperclip,
  Timer,
  CheckCircle,
  XCircle,
  Clock,
  RefreshCw,
} from "lucide-react";
import type { AdminBookingItem } from "./admin-types";
import { DEFAULT_CURRENCY, DEFAULT_LOCALE, formatMoney, sumMoney } from "@/lib/money";

interface VerificationQueueProps {
  bookings: AdminBookingItem[];
  onOpenReceipt: (booking: AdminBookingItem) => void;
  onApprove: (bookingId: string) => Promise<boolean>;
  onReject: (bookingId: string) => Promise<boolean>;
  isLoading?: boolean;
  currency?: string;
  locale?: string;
}

export function VerificationQueue({
  bookings,
  onOpenReceipt,
  onApprove,
  onReject,
  isLoading = false,
  currency = DEFAULT_CURRENCY,
  locale = DEFAULT_LOCALE,
}: VerificationQueueProps) {
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(() => Date.now());
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
    }, 30_000);
    return () => clearInterval(interval);
  }, []);

  const formatElapsed = (startedAt?: string | null) => {
    if (!startedAt) return "TIME UNAVAILABLE";
    const seconds = Math.max(0, Math.floor((currentTime - new Date(startedAt).getTime()) / 1000));
    const minutes = Math.floor(seconds / 60);
    return `${minutes} MIN WAITING`;
  };

  const handleApprove = async (id: string) => {
    setActionError("");
    setProcessingId(id);
    try {
      if (!await onApprove(id)) setActionError("Failed to verify payment. Check the message on the dashboard and try again.");
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (id: string) => {
    setActionError("");
    setProcessingId(id);
    try {
      if (!await onReject(id)) setActionError("Failed to reject payment proof. Check the message on the dashboard and try again.");
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="flex min-w-0 flex-col justify-between rounded-[2px] border border-border bg-card p-4 sm:p-5">
      <div>
        {actionError ? (
          <p
            role="alert"
            className="mb-3 rounded-[2px] border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {actionError}
          </p>
        ) : null}
        <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-1.5">
            <span className="eyebrow text-accent-ink">Manual payment console</span>
            <h2 className="break-words font-heading text-xl font-medium leading-tight text-foreground sm:text-2xl">
              Payment Proof Verification Queue
            </h2>
          </div>
          <span className="self-start rounded-[2px] border border-destructive/40 bg-background px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-destructive sm:self-auto sm:text-[11px]">
            {bookings.length} Awaiting Action
          </span>
        </div>

        <div className="mt-4 flex flex-col gap-3">
          {bookings.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-[2px] border border-border bg-background p-8 text-center">
              <CheckCircle className="mb-2 h-7 w-7 text-accent-ink" aria-hidden="true" />
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
                The Queue Is Clear
              </span>
              <span className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                No manual transfer proofs are waiting for admin verification.
              </span>
            </div>
          ) : (
            bookings.map((booking) => {
              const totalAmount =
                booking.transaction?.totalAmountMinor ??
                sumMoney(
                  booking.items.map((it) => it.unitPriceMinorSnapshot || 0),
                );
              const itemCurrency = booking.transaction?.currency ?? currency;
              const payments = booking.transaction?.payments || [];
              const latestPayment = payments[0];
              const isBca = latestPayment?.method === "BANK_TRANSFER";
              const isQris = latestPayment?.method === "QRIS";
              const waitingFrom = latestPayment?.proofUploadedAt ?? booking.createdAt;
              const waitingMinutes = Math.max(
                0,
                Math.floor((currentTime - new Date(waitingFrom).getTime()) / 60_000),
              );
              const isUrgent = waitingMinutes >= 10;
              const isBusy = processingId === booking.id || isLoading;

              return (
                <div
                  key={booking.id}
                  className={`flex flex-col justify-between gap-4 rounded-[2px] border bg-background p-4 transition-colors hover:border-primary/60 md:flex-row md:items-center ${
                    isUrgent ? "border-destructive/70" : "border-border"
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[2px] border ${
                        isUrgent
                          ? "border-destructive/50 bg-destructive/10"
                          : "border-border bg-card"
                      }`}
                    >
                      {isBca ? (
                        <Landmark className="h-5 w-5 text-accent-ink" aria-hidden="true" />
                      ) : isQris ? (
                        <QrCode className="h-5 w-5 text-accent-ink" aria-hidden="true" />
                      ) : (
                        <Clock className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                      )}
                    </div>

                    <div className="flex min-w-0 flex-col">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-foreground">
                          #BKG-{booking.id.slice(0, 6).toUpperCase()}
                        </span>
                        <span className="rounded-[2px] border border-border bg-card px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-foreground">
                          {booking.branch?.name || "Branch unavailable"}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Barber: {booking.barber?.name || "Not assigned"}
                        </span>
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-baseline gap-2">
                        <span className="font-heading text-lg font-medium text-foreground">
                          {booking.customer?.name || booking.guestName || "Guest customer"}
                        </span>
                        <span className="font-mono text-xs font-bold text-accent-ink">
                          {formatMoney(totalAmount, itemCurrency, locale)}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted-foreground">
                        <button
                          type="button"
                          onClick={() => onOpenReceipt(booking)}
                          className="flex items-center gap-1.5 font-semibold text-accent-ink underline decoration-primary/60 underline-offset-4 transition-colors hover:text-foreground"
                        >
                          <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                          {latestPayment?.proofStoragePath
                            ? latestPayment.proofStoragePath.split("/").pop()
                            : "Proof not available yet"}
                        </button>
                        <span className="hidden text-subtle sm:inline" aria-hidden="true">
                          |
                        </span>
                        <span
                          className={`flex items-center gap-1 font-mono text-[11px] font-bold ${
                            isUrgent ? "text-destructive" : "text-muted-foreground"
                          }`}
                        >
                          <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                          {formatElapsed(waitingFrom)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 self-end md:self-center">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleApprove(booking.id)}
                      className="flex items-center gap-1.5 rounded-[2px] border border-primary bg-primary px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-50"
                    >
                      {isBusy ? (
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <CheckCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      APPROVE
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleReject(booking.id)}
                      className="flex items-center gap-1.5 rounded-[2px] border border-destructive/60 bg-background px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.12em] text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                      REJECT
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
