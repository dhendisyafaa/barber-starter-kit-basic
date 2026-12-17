"use client";

import type { WeeklyTrendItem } from "./admin-types";
import { DEFAULT_CURRENCY, DEFAULT_LOCALE, formatMoney } from "@/lib/money";

interface RevenueTrendChartProps {
  trends?: WeeklyTrendItem[];
  currency?: string;
  locale?: string;
}

export function RevenueTrendChart({
  trends = [],
  currency = DEFAULT_CURRENCY,
  locale = DEFAULT_LOCALE,
}: RevenueTrendChartProps) {
  const maxRevenue = Math.max(0, ...trends.map((trend) => trend.revenue));

  return (
    <div className="flex h-full flex-col justify-between rounded-[2px] border border-border bg-card p-5 sm:p-6">
      <div className="flex flex-col gap-2 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="eyebrow text-accent-ink">Weekly diagnostics</span>
          <h2 className="mt-2 font-heading text-2xl font-medium leading-tight text-foreground">
            Daily booking and revenue trends
          </h2>
        </div>
        <span className="text-xs text-muted-foreground">
          Last 7 days · revenue and booking count
        </span>
      </div>

      {trends.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">
          No trend data for this period yet.
        </p>
      ) : (
        <div
          className="grid min-h-64 grid-cols-2 items-end gap-4 pt-6 sm:grid-cols-4 lg:grid-cols-7"
          role="img"
          aria-label="Revenue and booking count chart for the last seven days"
        >
          {trends.map((trend) => {
            const height = maxRevenue > 0
              ? Math.max(4, (trend.revenue / maxRevenue) * 100)
              : 4;

            return (
              <div key={trend.day} className="flex h-full min-w-0 flex-col items-center justify-end gap-1.5">
                <div className="flex h-40 w-full items-end justify-center border-b border-border">
                  <div
                    className="w-5/6 rounded-t-[2px] bg-primary transition-all duration-500"
                    style={{ height: `${height}%` }}
                    title={`${trend.day}: ${formatMoney(trend.revenue, currency, locale)}`}
                  />
                </div>
                <span className="text-center text-[10px] font-bold uppercase tracking-[0.1em] text-foreground">
                  {trend.day}
                </span>
                <span className="text-center text-[10px] text-muted-foreground">
                  {trend.bookings} booking
                </span>
                <span className="text-center text-[10px] tabular-nums text-muted-foreground">
                  {formatMoney(trend.revenue, currency, locale)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
