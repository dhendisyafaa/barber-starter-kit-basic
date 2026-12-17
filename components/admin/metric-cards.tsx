"use client";

import { CreditCard, Armchair } from "lucide-react";
import type { OperationalMetrics } from "./admin-types";
import { DEFAULT_CURRENCY, DEFAULT_LOCALE, formatMoney } from "@/lib/money";

interface MetricCardsProps {
  metrics: OperationalMetrics;
  currency?: string;
  locale?: string;
}

export function MetricCards({
  metrics,
  currency = DEFAULT_CURRENCY,
  locale = DEFAULT_LOCALE,
}: MetricCardsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      <div className="flex flex-col justify-between rounded-[2px] border border-border bg-card p-5 transition-colors hover:border-primary/60">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Total bookings today
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-heading text-4xl font-medium leading-none text-foreground sm:text-5xl">
                {metrics.totalBookingsToday}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                Bookings
              </span>
            </div>
          </div>
          <span className="rounded-[2px] border border-primary/40 bg-background px-2 py-1 text-[10px] font-bold tabular-nums text-accent-ink">
            +{metrics.growthPercentage}% vs yesterday
          </span>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-[11px] font-semibold">
          <span className="flex items-center gap-1.5 text-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
            {metrics.completedCount} Completed
          </span>
          <span className="flex items-center gap-1.5 text-foreground">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-hidden="true" />
            {metrics.inProgressCount} In Progress
          </span>
          <span className="flex items-center gap-1.5 font-bold text-destructive">
            <span className="h-1.5 w-1.5 rounded-full bg-destructive" aria-hidden="true" />
            {metrics.queueCount} In Queue
          </span>
        </div>
      </div>

      <div className="flex flex-col justify-between rounded-[2px] border border-border bg-card p-5 transition-colors hover:border-primary/60">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Estimated revenue today
            </span>
            <div className="mt-2 flex items-baseline gap-1">
              <span className="font-heading text-3xl font-medium leading-tight tracking-tight text-foreground sm:text-4xl">
                {formatMoney(metrics.revenueToday, currency, locale)}
              </span>
            </div>
          </div>
          <CreditCard
            className="h-5 w-5 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
        </div>
        <div className="mt-5 flex flex-col gap-2 border-t border-border pt-3">
          <div className="flex items-center justify-between gap-3 text-[11px] font-semibold">
            <span className="text-muted-foreground">
              Target {formatMoney(metrics.revenueTarget, currency, locale)}
            </span>
            <span className="font-bold text-foreground">
              {metrics.targetAchievedPercent}% ACHIEVED
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-background">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500"
              style={{ width: `${Math.min(100, metrics.targetAchievedPercent)}%` }}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-col justify-between rounded-[2px] border border-border bg-card p-5 transition-colors hover:border-primary/60">
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-col">
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Average chair utilization
            </span>
            <div className="mt-2 flex items-baseline gap-1">
              <span className="font-heading text-4xl font-medium leading-none text-foreground sm:text-5xl">
                {metrics.chairUtilizationPercent}
              </span>
              <span className="font-heading text-xl text-muted-foreground">%</span>
            </div>
          </div>
          <Armchair className="h-5 w-5 shrink-0 text-accent-ink" aria-hidden="true" />
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-[11px] font-semibold">
          <span className="text-muted-foreground">CAPACITY</span>
          <span className="font-bold text-foreground">
            {metrics.activeChairs} OF {metrics.totalChairs} CHAIRS ACTIVE
          </span>
        </div>
      </div>
    </div>
  );
}
