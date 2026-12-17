"use client";

import type { ServiceDistributionItem } from "./admin-types";
import { DEFAULT_CURRENCY, DEFAULT_LOCALE, formatMoney } from "@/lib/money";

interface ServiceDistributionChartProps {
  totalOrders?: number;
  distribution?: ServiceDistributionItem[];
  currency?: string;
  locale?: string;
}

export function ServiceDistributionChart({
  totalOrders = 0,
  distribution = [],
  currency = DEFAULT_CURRENCY,
  locale = DEFAULT_LOCALE,
}: ServiceDistributionChartProps) {
  const circumference = 2 * Math.PI * 38;
  const segments = distribution.reduce<{
    item: ServiceDistributionItem;
    length: number;
    offset: number;
  }[]>((current, item) => {
    const previous = current[current.length - 1];
    const length = circumference * (item.percentage / 100);
    return [
      ...current,
      { item, length, offset: previous ? previous.offset + previous.length : 0 },
    ];
  }, []);

  return (
    <div className="flex h-full flex-col justify-between rounded-[2px] border border-border bg-card p-5 sm:p-6">
      <div className="border-b border-border pb-4">
        <span className="eyebrow text-accent-ink">Sales share</span>
        <h2 className="mt-2 font-heading text-2xl font-medium leading-tight text-foreground">
          Service Mix (This Week)
        </h2>
      </div>

      <div className="flex items-center justify-center py-5">
        <div className="relative h-44 w-44">
          <svg
            className="h-full w-full -rotate-90"
            viewBox="0 0 100 100"
            aria-hidden="true"
          >
            <circle
              cx="50"
              cy="50"
              fill="transparent"
              r="38"
              stroke="var(--border)"
              strokeWidth="10"
            />
            {segments.map(({ item, length, offset }) => (
              <circle
                key={item.id}
                cx="50"
                cy="50"
                fill="transparent"
                r="38"
                stroke={item.color}
                strokeDasharray={`${length} ${circumference - length}`}
                strokeDashoffset={-offset}
                strokeWidth="10"
              />
            ))}
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-heading text-3xl font-medium leading-none text-foreground">
              {totalOrders}
            </span>
            <span className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
              Total Orders
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-2.5 border-t border-border pt-4">
        {distribution.length === 0 ? (
          <p className="text-center text-xs text-muted-foreground">
            No service data yet.
          </p>
        ) : (
          distribution.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 text-xs">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />
                <span className="truncate font-medium text-foreground">
                  {item.name}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="font-mono text-muted-foreground">
                  {item.percentage}%
                </span>
                <span className="font-semibold text-foreground">
                  {formatMoney(item.priceMinor, currency, locale)}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
