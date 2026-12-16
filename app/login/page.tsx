import type { Metadata } from 'next';
import { CustomerAuthForm } from '@/components/customer/customer-auth-form';
import { getSiteSettings } from '@/lib/site-settings';

export const metadata: Metadata = {
  title: 'Masuk',
  alternates: { canonical: '/login' },
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const settings = await getSiteSettings();

  return (
    <main id="main-content" className="flex min-h-screen items-center justify-center bg-background px-4 py-10 text-foreground">
      <section className="w-full max-w-md space-y-6 border border-border bg-card p-8">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-info">
            {settings.businessName}
          </p>
          <h1 className="mt-2 text-2xl font-bold">Masuk akun</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Masuk untuk mengelola akun dan booking Anda.
          </p>
        </div>
        <CustomerAuthForm mode="login" error={params.error} />
      </section>
    </main>
  );
}
