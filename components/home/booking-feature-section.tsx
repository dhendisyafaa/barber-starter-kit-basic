import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Lock,
  Store,
} from "lucide-react";

export function BookingFeatureSection() {
  const steps = [
    {
      step: "01",
      title: "Choose a Branch & Barber",
      description:
        "Select an active branch, see available barbers, and pick a time that fits each location's hours.",
      icon: Store,
    },
    {
      step: "02",
      title: "Lock the Slot for 15 Minutes",
      description:
        "Pick a date and time. As soon as you confirm, that slot is locked for 15 minutes just for you, so no one else can take it.",
      icon: Lock,
      highlight: true,
    },
    {
      step: "03",
      title: "Upload Proof & You're Set",
      description:
        "Complete the manual transfer and upload your payment proof before the 15 minutes are up. Admin confirms your schedule and you just arrive on time.",
      icon: CalendarCheck2,
    },
  ];

  return (
    <section
      id="booking-info"
      className="w-full border-t border-border bg-card py-20 sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mb-12 flex flex-col justify-between gap-8 border-b border-border pb-8 lg:flex-row lg:items-end">
          <div>
            <p className="eyebrow flex items-center gap-2 text-accent-ink">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              Precise Booking System
            </p>
            <h2 className="mt-3 max-w-3xl font-heading text-4xl font-medium leading-[1.02] text-foreground sm:text-5xl">
              Fast booking with no scheduling conflicts
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">
              No extra app to download and no complicated account setup. You can
              book as a guest in just a few moments.
            </p>
          </div>

          <Link
            href="/booking"
            className="inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-[2px] bg-primary px-6 py-3.5 text-[11px] font-bold uppercase tracking-[0.16em] text-primary-foreground transition-colors hover:bg-primary-hover lg:self-end"
          >
            Start Booking Now
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="mb-12 grid grid-cols-1 border-t border-border md:grid-cols-3">
          {steps.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className={`flex flex-col justify-between border-b border-border p-6 md:border-r md:last:border-r-0 ${
                  item.highlight ? "bg-background" : ""
                }`}
              >
                <div>
                  <div className="mb-7 flex items-start justify-between gap-4">
                    <span className="font-heading text-4xl font-medium leading-none text-accent-ink">
                      {item.step}
                    </span>
                    <Icon
                      className="h-5 w-5 text-muted-foreground"
                      aria-hidden="true"
                    />
                  </div>
                  <h3 className="mb-3 font-heading text-2xl font-medium leading-tight text-foreground">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>

                {item.highlight && (
                  <div className="mt-6 flex items-center gap-2 border-t border-border pt-4 text-xs font-semibold text-accent-ink">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Countdown timer active at checkout</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-col items-start justify-between gap-4 border border-border bg-background p-6 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-accent-ink"
              aria-hidden="true"
            />
            <p className="text-sm leading-6 text-foreground">
              <strong className="font-bold">Guest booking available:</strong> No
              account or password needed. Book your schedule directly!
            </p>
          </div>
          <Link
            href="/booking"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[11px] font-bold uppercase tracking-[0.16em] text-accent-ink underline decoration-primary decoration-2 underline-offset-4 transition-colors hover:text-foreground"
          >
            Open Booking Form
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
