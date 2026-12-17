"use client";

import { AlertTriangle, CalendarDays, Clock } from "lucide-react";
import { getLocalDateKey } from "@/lib/timezone";

interface StepDateTimeProps {
  timeZone: string;
  selectedDateKey: string;
  selectedTime: string;
  availableTimes: string[];
  canCheckAvailability: boolean;
  selectedServiceCount: number;
  totalDurationMinutes: number;
  isLoading: boolean;
  availabilityError: string;
  onRetry: () => void;
  onSelectDate: (date: string) => void;
  onSelectTime: (time: string) => void;
}

export function StepDateTime({
  timeZone,
  selectedDateKey,
  selectedTime,
  availableTimes,
  canCheckAvailability,
  selectedServiceCount,
  totalDurationMinutes,
  isLoading,
  availabilityError,
  onRetry,
  onSelectDate,
  onSelectTime,
}: StepDateTimeProps) {
  const today = getLocalDateKey(new Date(), timeZone);

  return (
    <section id="step-jadwal" className="flex flex-col gap-5">
      <div className="flex items-center gap-3 border-b border-border pb-3">
        <span className="flex h-7 w-7 items-center justify-center rounded-[2px] border border-primary/40 font-heading text-sm font-medium text-accent-ink">
          4
        </span>
        <h2 className="font-heading text-2xl font-medium uppercase tracking-tight text-foreground">
          CHOOSE A DATE &amp; TIME
        </h2>
      </div>

      <label className="block max-w-sm text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
        Booking date
        <span className="relative mt-2 block">
          <CalendarDays
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-accent-ink"
            aria-hidden="true"
          />
          <input
            type="date"
            required
            min={today}
            value={selectedDateKey}
            onChange={(event) => {
              onSelectDate(event.target.value);
              onSelectTime("");
            }}
            className="w-full rounded-[2px] border border-border bg-card py-2.5 pl-10 pr-3 text-sm text-foreground outline-none transition-colors focus:border-primary"
          />
        </span>
      </label>

      <div className="rounded-[2px] border border-border bg-card p-5">
        <h3 className="mb-4 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-foreground">
          <Clock className="h-4 w-4 text-accent-ink" aria-hidden="true" />
          Available slots
        </h3>
        {isLoading ? (
          <p
            role="status"
            className="rounded-[2px] border border-border bg-background p-4 text-sm text-muted-foreground"
          >
            Checking slots for {selectedServiceCount} {selectedServiceCount === 1 ? "service" : "services"} with a total
            duration of {totalDurationMinutes} minutes…
          </p>
        ) : availabilityError ? (
          <div
            role="alert"
            className="rounded-[2px] border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive"
          >
            <p className="flex items-center gap-2 font-bold uppercase tracking-wide">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              Failed to check availability
            </p>
            <p className="mt-2">{availabilityError}</p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 rounded-[2px] border border-destructive bg-transparent px-3 py-2 text-xs font-bold text-destructive transition-colors hover:bg-destructive/10"
            >
              Try again
            </button>
          </div>
        ) : !canCheckAvailability ? (
          <p
            role="status"
            className="rounded-[2px] border border-border bg-background p-4 text-sm text-muted-foreground"
          >
            Choose a branch, a barber, and at least one service to check
            available booking slots.
          </p>
        ) : availableTimes.length === 0 ? (
          <div
            role="status"
            className="rounded-[2px] border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive"
          >
            <p className="flex items-center gap-2 font-bold uppercase tracking-wide">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              No slots available
            </p>
            <p className="mt-2">
              There are no matching times for this date with a total duration of{" "}
              {totalDurationMinutes} minutes ({selectedServiceCount} {selectedServiceCount === 1 ? "service" : "services"}).
              The schedule may be full, the barber may not be working, or the
              services may not fit within opening hours.
            </p>
            <p className="mt-2 font-semibold">
              Choose another date or barber, or select fewer services.
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {availableTimes.map((time) => (
              <button
                type="button"
                key={time}
                onClick={() => onSelectTime(time)}
                aria-pressed={selectedTime === time}
                className={`rounded-[2px] border px-4 py-2.5 text-sm font-semibold tabular-nums transition-colors ${
                  selectedTime === time
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-foreground hover:border-primary"
                }`}
              >
                {time}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
