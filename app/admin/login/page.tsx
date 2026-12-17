import type { Metadata } from "next";
import Link from "next/link";
import { AdminLoginForm } from "@/components/admin/admin-login-form";
import { getSiteSettings } from "@/lib/site-settings";

export const metadata: Metadata = {
  title: "Admin Login",
  alternates: { canonical: "/admin/login" },
  robots: { index: false, follow: false },
};

export default async function AdminLoginPage() {
  const settings = await getSiteSettings();

  return (
    <main id="main-content" className="flex min-h-screen items-center justify-center bg-background px-5 py-12 text-foreground">
      <section className="grid w-full max-w-4xl overflow-hidden rounded-[2px] border border-border bg-card md:grid-cols-2">
        <div className="flex flex-col justify-between gap-10 border-b border-border bg-inset p-8 md:border-b-0 md:border-r md:p-10">
          <p className="eyebrow text-accent-ink">{settings.businessName}</p>
          <div>
            <h2 className="font-heading text-3xl font-medium leading-[1.05] text-foreground sm:text-4xl">
              Admin workspace
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
              Manage bookings, barbers, branches, and operational reports from a
              single dashboard.
            </p>
          </div>
          <Link
            href="/"
            className="text-[11px] font-bold uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground"
          >
            ← Back to home
          </Link>
        </div>
        <div className="space-y-6 p-8 md:p-10">
          <div>
            <p className="eyebrow text-muted-foreground">Restricted Access</p>
            <h1 className="mt-2 font-heading text-3xl font-medium leading-tight text-foreground">
              Sign in to the admin dashboard
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Use the dedicated admin account provided by the site operator.
            </p>
          </div>
          <AdminLoginForm />
        </div>
      </section>
    </main>
  );
}
