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
    <header className="fixed left-0 right-0 top-0 z-40 flex h-16 items-center justify-between border-b border-border bg-card/95 pl-14 pr-3 backdrop-blur-md sm:px-6 sm:pl-16 lg:left-72 lg:pl-6">
      <div className="flex min-w-0 items-center gap-2 sm:gap-4">
        {/* Branch Selector */}
        <div className="flex min-w-0 items-center border border-border bg-background px-2 py-1.5 sm:px-3">
          <Store className="w-4 h-4 text-muted-foreground mr-2 shrink-0" />
          <label htmlFor="branch-select" className="sr-only">
            Cabang Operasional
          </label>
          <select
            id="branch-select"
            value={selectedBranch}
            onChange={(e) => onBranchChange(e.target.value)}
            className="max-w-[42vw] truncate bg-transparent text-[10px] font-semibold uppercase tracking-wider text-foreground focus:outline-none cursor-pointer pr-2 sm:max-w-none sm:pr-4 sm:text-xs"
          >
            <option value="all" className="bg-card text-foreground">
              SEMUA CABANG
            </option>
            {branches.map((b) => (
              <option
                key={b.id}
                value={b.id}
                className="bg-card text-foreground"
              >
                CABANG {b.name.toUpperCase()}
              </option>
            ))}
          </select>
        </div>

        {/* Date & Shift Badge */}
        <div className="hidden xl:flex items-center border border-border bg-background px-3 py-1.5 gap-2">
          <Calendar className="w-4 h-4 text-muted-foreground" />
          <span className="text-[11px] font-bold text-foreground uppercase tracking-wider">
            HARI INI: {currentDate}
          </span>
        </div>
      </div>
      <ThemeToggle />
    </header>
  );
}
