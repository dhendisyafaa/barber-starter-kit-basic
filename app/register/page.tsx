import type { Metadata } from 'next';
import { CustomerAuthForm } from '@/components/customer/customer-auth-form';
import { getSiteSettings } from '@/lib/site-settings';

export const metadata: Metadata = {
  title: 'Daftar Akun',
  alternates: { canonical: '/register' },
  robots: { index: false, follow: false },
};

export default async function RegisterPage({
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
          <h1 className="mt-2 text-2xl font-bold">Buat akun</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Buat akun untuk mengelola informasi dan booking Anda.
          </p>
        </div>
        <CustomerAuthForm mode="register" error={params.error} />
      </section>
    </main>
  );
}
