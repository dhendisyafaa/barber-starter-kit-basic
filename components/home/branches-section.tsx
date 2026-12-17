import Link from "next/link";
import { ArrowUpRight, Clock, MapPin } from "lucide-react";

type Branch = {
  id: string;
  name: string;
  address: string;
  city: string;
  phone: string | null;
  mapsUrl: string | null;
  schedules: { dayOfWeek: number; open: string; close: string }[];
};

const dayLabels = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export function BranchesSection({ branches }: { branches: Branch[] }) {
  return (
    <section
      id="locations"
      className="w-full border-t border-border bg-background py-20 sm:py-28"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-10 px-5 sm:px-8">
        <div className="flex flex-col justify-between gap-5 border-b border-border pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="eyebrow text-accent-ink">Locations</p>
            <h2 className="mt-3 font-heading text-4xl font-medium leading-[1.02] text-foreground sm:text-5xl">
              Official branches
            </h2>
          </div>
          <p className="max-w-md text-sm leading-6 text-muted-foreground sm:text-base lg:text-right">
            Location and opening hours from active branches.
          </p>
        </div>

        {branches.length === 0 ? (
          <p className="border border-border bg-card p-6 text-sm text-muted-foreground">
            Branch information is not available yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {branches.map((branch, index) => (
              <article
                key={branch.id}
                className="flex flex-col overflow-hidden rounded-[2px] border border-border bg-card"
              >
                <div className="border-b border-border p-6">
                  <span className="eyebrow text-accent-ink">
                    Branch {String(index + 1).padStart(2, "0")} · {branch.city}
                  </span>
                  <h3 className="mt-2 font-heading text-3xl font-medium leading-tight text-foreground">
                    {branch.name}
                  </h3>
                </div>
                <div className="flex flex-1 flex-col gap-4 p-6">
                  <p className="flex items-start gap-2.5 text-sm leading-6 text-muted-foreground">
                    <MapPin
                      className="mt-1 h-4 w-4 shrink-0 text-accent-ink"
                      aria-hidden="true"
                    />
                    {branch.address}
                  </p>
                  {branch.phone && (
                    <a
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                      href={`tel:${branch.phone}`}
                    >
                      {branch.phone}
                    </a>
                  )}
                  <div className="border-t border-border pt-4">
                    <span className="mb-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.16em] text-foreground">
                      <Clock
                        className="h-3.5 w-3.5 text-accent-ink"
                        aria-hidden="true"
                      />
                      Opening hours
                    </span>
                    {branch.schedules.length ? (
                      <ul className="space-y-1.5 text-xs text-muted-foreground">
                        {branch.schedules.map((schedule) => (
                          <li
                            key={schedule.dayOfWeek}
                            className="flex justify-between gap-3"
                          >
                            <span>
                              {dayLabels[schedule.dayOfWeek] ?? "Day"}
                            </span>
                            <span className="tabular-nums text-foreground/80">
                              {schedule.open}–{schedule.close}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Opening hours are not available yet.
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex gap-3 border-t border-border p-6 pt-5">
                  {branch.mapsUrl && (
                    <a
                      href={branch.mapsUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[2px] border border-border px-3 py-3 text-[11px] font-bold uppercase tracking-[0.14em] text-foreground transition-colors hover:border-primary"
                    >
                      Map
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                  <Link
                    href={`/booking?branch=${encodeURIComponent(branch.id)}`}
                    className="flex-1 rounded-[2px] bg-primary px-3 py-3 text-center text-[11px] font-bold uppercase tracking-[0.14em] text-primary-foreground transition-colors hover:bg-primary-hover"
                  >
                    Choose Branch
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
