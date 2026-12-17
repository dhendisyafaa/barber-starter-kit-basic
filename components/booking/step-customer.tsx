"use client";

export interface CustomerFormData {
  name: string;
  phone: string;
  notes: string;
}

interface StepCustomerProps {
  formData: CustomerFormData;
  onChange: (field: keyof CustomerFormData, value: string) => void;
}

const fieldClass =
  "mt-2 w-full rounded-[2px] border border-border bg-background px-3.5 py-2.5 text-sm text-foreground outline-none transition-colors placeholder:text-subtle focus:border-primary focus:bg-card";

export function StepCustomer({ formData, onChange }: StepCustomerProps) {
  return (
    <section id="step-pelanggan" className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-4 border-b border-border pb-3">
        <div className="flex items-center gap-3">
          <span className="flex h-7 w-7 items-center justify-center rounded-[2px] border border-primary/40 font-heading text-sm font-medium text-accent-ink">
            5
          </span>
          <h2 className="font-heading text-2xl font-medium uppercase tracking-tight text-foreground">
            GUEST DETAILS
          </h2>
        </div>
        <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-destructive">
          Required
        </span>
      </div>
      <p className="text-sm text-muted-foreground">
        No account needed. Enter your details so we can confirm your booking.
      </p>
      <div className="grid gap-4 rounded-[2px] border border-border bg-card p-5 md:grid-cols-2">
        <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          Full name *
          <input
            type="text"
            autoComplete="name"
            required
            maxLength={100}
            value={formData.name}
            onChange={(event) => onChange("name", event.target.value)}
            placeholder="Name as shown on your ID"
            className={fieldClass}
          />
        </label>
        <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          WhatsApp number *
          <input
            type="tel"
            autoComplete="tel"
            required
            minLength={5}
            maxLength={20}
            value={formData.phone}
            onChange={(event) => onChange("phone", event.target.value)}
            placeholder="08xxxxxxxxxx"
            className={fieldClass}
          />
        </label>
        <label className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground md:col-span-2">
          Cut notes (optional)
          <textarea
            rows={3}
            maxLength={500}
            value={formData.notes}
            onChange={(event) => onChange("notes", event.target.value)}
            placeholder="Example: low fade, keep the top not too short."
            className={`${fieldClass} resize-y`}
          />
        </label>
      </div>
    </section>
  );
}
