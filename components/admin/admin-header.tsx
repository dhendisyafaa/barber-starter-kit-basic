"use client";

import { Calendar, Store } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import type { BranchOption } from "./admin-types";
import { DEFAULT_LOCALE } from "@/lib/money";
import { DEFAULT_TIMEZONE, normalizeTimeZone } from "@/lib/timezone";

interface AdminHeaderProps {
  branches: BranchOption[];
  selectedBranch: string;
  onBranchChange: (branchId: string) => void;
  locale?: string;
}

export function AdminHeader({
  branches,
  selectedBranch,
  onBranchChange,
  locale = DEFAULT_LOCALE,
}: AdminHeaderProps) {
  const selectedBranchTimeZone = normalizeTimeZone(
    branches.find((branch) => branch.id === selectedBranch)?.timezone ?? "",
  ) ?? DEFAULT_TIMEZONE;
  const currentDate = new Intl.DateTimeFormat(locale, {
    timeZone: selectedBranchTimeZone,
    day: "numeric",
    month: "short",
    year: "numeric",
  })
    .format(new Date())
    .toUpperCase();

  return (
    <header className="fixed left-0 right-0 top-0 z-40 flex h-16 items-center justify-between border-b border-border bg-card pl-14 pr-3 sm:px-6 sm:pl-16 lg:left-72 lg:pl-6">
      <div className="flex min-w-0 items-center gap-2 sm:gap-4">
        <div className="flex min-w-0 items-center rounded-[2px] border border-border bg-background px-2 py-1.5 sm:px-3">
          <Store
            className="mr-2 h-4 w-4 shrink-0 text-accent-ink"
            aria-hidden="true"
          />
          <label htmlFor="branch-select" className="sr-only">
            Operating Branch
          </label>
          <select
            id="branch-select"
            value={selectedBranch}
            onChange={(e) => onBranchChange(e.target.value)}
            className="max-w-[42vw] cursor-pointer truncate bg-transparent pr-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-foreground focus:outline-none sm:max-w-none sm:pr-4 sm:text-[11px]"
          >
            <option value="all" className="bg-card text-foreground">
              ALL BRANCHES
            </option>
            {branches.map((b) => (
              <option
                key={b.id}
                value={b.id}
                className="bg-card text-foreground"
              >
                BRANCH {b.name.toUpperCase()}
              </option>
            ))}
          </select>
        </div>

        <div className="hidden items-center gap-2 rounded-[2px] border border-border bg-background px-3 py-1.5 xl:flex">
          <Calendar
            className="h-4 w-4 text-muted-foreground"
            aria-hidden="true"
          />
          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground">
            Today: {currentDate}
          </span>
        </div>
      </div>
      <ThemeToggle />
    </header>
  );
}
