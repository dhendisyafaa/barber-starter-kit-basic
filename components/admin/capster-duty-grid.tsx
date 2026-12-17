"use client";

import { Scissors, Coffee, Check, Clock } from "lucide-react";
import type { CapsterDutyItem } from "./admin-types";

interface CapsterDutyGridProps {
  roster: CapsterDutyItem[];
}

export function CapsterDutyGrid({ roster }: CapsterDutyGridProps) {
  return (
    <div
      className="flex min-w-0 flex-col justify-between rounded-[2px] border border-border bg-card p-4 sm:p-5"
      id="roster-section"
    >
      <div>
        <div className="flex min-w-0 flex-col justify-between gap-3 border-b border-border pb-4 sm:flex-row sm:items-start">
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className="eyebrow text-accent-ink">
              Barber operations overview
            </span>
            <h2 className="break-words font-heading text-xl font-medium leading-tight text-foreground sm:text-2xl">
              Real-Time Chair &amp; Barber Status
            </h2>
          </div>
          <span className="w-fit max-w-full shrink-0 break-words rounded-[2px] border border-border bg-background px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-accent-ink sm:text-[11px]">
            {roster.filter((item) => item.status === "IN_SERVICE").length} IN SERVICE / {roster.length} BARBERS
          </span>
        </div>

        {roster.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No barber data for this branch yet.
          </p>
        ) : (
          <div className="mt-4 grid min-w-0 grid-cols-1 gap-3 2xl:grid-cols-2">
            {roster.map((capster) => {
              const isInService = capster.status === "IN_SERVICE";
              const isAvailable = capster.status === "AVAILABLE";

              return (
                <div
                  key={capster.id}
                  className={`flex min-w-0 flex-col justify-between rounded-[2px] border bg-background p-3 transition-colors sm:p-4 ${
                    isInService
                      ? "border-primary"
                      : isAvailable
                        ? "border-border hover:border-primary/60"
                        : "border-border opacity-80"
                  }`}
                >
                  <div>
                    <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 flex-col">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <span className="break-words font-heading text-lg font-medium leading-tight text-foreground">
                            {capster.name}
                          </span>
                          <span className="w-fit shrink-0 rounded-[2px] bg-muted px-1.5 py-0.5 font-mono text-[10px] font-bold text-muted-foreground">
                            {capster.branchCode}
                          </span>
                        </div>
                        <span className="break-words text-xs text-muted-foreground">
                          {capster.branch} - {capster.chairNo}
                        </span>
                      </div>

                      <span
                        className={`flex w-fit max-w-full shrink-0 items-center gap-1.5 rounded-[2px] border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.1em] ${
                          isInService
                            ? "border-primary/50 bg-background text-accent-ink"
                            : isAvailable
                              ? "border-border bg-card text-foreground"
                              : "border-destructive/40 bg-destructive/10 text-destructive"
                        }`}
                      >
                        {isInService ? (
                          <>
                            <Scissors className="h-3 w-3" aria-hidden="true" />
                            IN SERVICE
                          </>
                        ) : isAvailable ? (
                          <>
                            <Check className="h-3 w-3" aria-hidden="true" />
                            AVAILABLE
                          </>
                        ) : (
                          <>
                            <Coffee className="h-3 w-3" aria-hidden="true" />
                            BREAK
                          </>
                        )}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-col gap-1 rounded-[2px] border border-border bg-card p-3">
                      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-2 text-xs">
                        <span className="break-words text-muted-foreground">
                          {isInService ? "Current Customer:" : "Chair Status:"}
                        </span>
                        <span className="break-words text-right font-semibold text-foreground">
                          {capster.customerName}
                        </span>
                      </div>
                      <span className="break-words text-xs font-medium text-accent-ink">
                        {capster.serviceName}
                      </span>

                      {isInService && (
                        <div className="mt-1.5 flex flex-col gap-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 font-mono text-[10px] text-muted-foreground">
                            <span>Started {capster.startTime}</span>
                            <span>Est. Finish {capster.estimatedFinish}</span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-background">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${capster.progressPercent}%` }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 text-xs text-muted-foreground">
                    <span className="flex min-w-0 items-center gap-1.5 text-[11px]">
                      <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {isInService
                        ? `${capster.elapsedMinutes} / ${capster.totalMinutes} minutes`
                        : "Today's schedule"}
                    </span>
                    <span className="break-words text-right font-semibold text-foreground">
                      {capster.todayCuts} Cuts Today
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
