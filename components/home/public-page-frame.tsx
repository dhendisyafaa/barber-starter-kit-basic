import type { ReactNode } from 'react';
import { connection } from 'next/server';
import { Navbar } from './navbar';
import { Footer } from './footer';
import { getSiteSettings } from '@/lib/site-settings';

export async function PublicPageFrame({ children }: { children: ReactNode }) {
  await connection();
  const settings = await getSiteSettings();

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <Navbar logoUrl={settings.logoUrl} businessName={settings.businessName} />
      <main id="main-content" className="w-full flex-1 pt-[72px]">{children}</main>
      <Footer settings={settings} />
    </div>
  );
}
