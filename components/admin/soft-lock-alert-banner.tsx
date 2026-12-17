"use client";

import { AlertTriangle, CheckCircle } from "lucide-react";

interface SoftLockAlertBannerProps {
  unverifiedCount: number;
  onScrollToQueue?: () => void;
}

export function SoftLockAlertBanner({
  unverifiedCount = 0,
  onScrollToQueue,
}: SoftLockAlertBannerProps) {
  if (unverifiedCount < 1) return null;

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    if (onScrollToQueue) {
      onScrollToQueue();
    } else {
      const el = document.getElementById("verifikasi-section");
      el?.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div className="flex w-full flex-col justify-between gap-4 rounded-[2px] border border-border border-l-2 border-l-destructive bg-card p-4 md:flex-row md:items-center">
      <div className="flex items-center gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[2px] border border-destructive/40 bg-destructive/10">
          <AlertTriangle className="h-5 w-5 text-destructive" aria-hidden="true" />
        </div>
        <div className="flex flex-col">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-destructive">
              Payment verification queue
            </span>
            <span
              className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive"
              aria-hidden="true"
            />
          </div>
          <span className="mt-0.5 font-heading text-lg font-medium leading-tight text-foreground">
            {unverifiedCount} payment {unverifiedCount === 1 ? "proof" : "proofs"} awaiting admin approval
          </span>
          <span className="mt-0.5 text-xs text-muted-foreground">
            Review the actually uploaded proof before confirming the booking.
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <a
          href="#verifikasi-section"
          onClick={handleClick}
          className="flex items-center gap-1.5 rounded-[2px] border border-primary bg-primary px-4 py-2.5 text-[11px] font-bold uppercase tracking-[0.12em] text-primary-foreground transition-colors hover:bg-primary-hover"
        >
          <CheckCircle className="h-4 w-4" aria-hidden="true" />
          Review Queue Now
        </a>
      </div>
    </div>
  );
}
