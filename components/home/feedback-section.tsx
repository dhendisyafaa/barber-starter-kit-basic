import { MessageCircle } from "lucide-react";

export function FeedbackSection({ whatsappUrl }: { whatsappUrl: string | null }) {
  return (
    <section
      id="kritik"
      className="w-full border-t border-border bg-background py-20 sm:py-28"
    >
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="flex flex-col items-center border border-border bg-card px-6 py-14 text-center sm:px-12">
          <p className="eyebrow text-accent-ink">Customer Feedback</p>
          <h2 className="mt-4 font-heading text-4xl font-medium leading-[1.02] text-foreground sm:text-5xl">
            Feedback &amp; Suggestions
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-muted-foreground sm:text-base">
            Help us improve. Share your experience directly with our team.
          </p>
          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-8 inline-flex items-center gap-2 rounded-[2px] bg-primary px-6 py-3.5 text-[11px] font-bold uppercase tracking-[0.16em] text-primary-foreground transition-colors hover:bg-primary-hover"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Send Feedback via WhatsApp
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
