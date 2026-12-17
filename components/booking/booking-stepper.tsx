interface BookingStepperProps {
  currentStep?: number;
}

const steps = [
  { number: "01", label: "Branch", id: "step-cabang" },
  { number: "02", label: "Barber", id: "step-capster" },
  { number: "03", label: "Services", id: "step-layanan" },
  { number: "04", label: "Schedule", id: "step-jadwal" },
  { number: "05", label: "Guest Details", id: "step-pelanggan" },
];

export function BookingStepper({ currentStep = 1 }: BookingStepperProps) {
  return (
    <div className="overflow-x-auto border-t border-border bg-background">
      <div className="mx-auto max-w-7xl px-5 py-3.5 sm:px-8">
        <ol className="flex min-w-[640px] items-center gap-5 text-[11px] font-semibold uppercase tracking-[0.14em] sm:gap-7">
          {steps.map((step, idx) => {
            const stepNum = idx + 1;
            const isCompleted = stepNum < currentStep;
            const isCurrent = stepNum === currentStep;

            return (
              <li
                key={step.number}
                className={`flex items-center gap-2.5 transition-colors ${
                  isCurrent
                    ? "font-bold text-foreground"
                    : isCompleted
                      ? "text-foreground"
                      : "text-muted-foreground"
                }`}
              >
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-[2px] border text-[10px] font-bold tabular-nums transition-colors ${
                    isCurrent
                      ? "border-primary bg-primary text-primary-foreground"
                      : isCompleted
                        ? "border-primary/50 bg-transparent text-accent-ink"
                        : "border-border bg-transparent text-muted-foreground"
                  }`}
                >
                  {step.number}
                </span>
                <a
                  href={`#${step.id}`}
                  aria-current={isCurrent ? "step" : undefined}
                  className="transition-colors hover:text-foreground"
                >
                  {step.label}
                </a>
                {idx < steps.length - 1 && (
                  <span className="ml-2 h-px w-5 bg-border sm:w-8" aria-hidden="true" />
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
