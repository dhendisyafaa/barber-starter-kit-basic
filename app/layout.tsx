import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import type { CSSProperties } from "react";
import Script from "next/script";
import { AppQueryProvider } from "@/components/app-query-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { getSiteSettings } from "@/lib/site-settings";
import { siteConfig, siteVerification } from "@/lib/site-config";
import "./globals.css";

const googleAnalyticsId = process.env["NEXT_PUBLIC_GA_ID"]?.trim();

const verification: NonNullable<Metadata["verification"]> = {};

if (siteVerification.google) {
  verification.google = siteVerification.google;
}

if (siteVerification.bing) {
  verification.other = { "msvalidate.01": siteVerification.bing };
}

type BrandStyles = CSSProperties & {
  "--primary": string;
  "--primary-hover": string;
  "--ring": string;
  "--accent": string;
};

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const settings = await getSiteSettings();
  const defaultTitle = `${settings.businessName} | ${settings.tagline}`;

  return {
    metadataBase: new URL(siteConfig.url),
    title: {
      default: defaultTitle,
      template: `%s | ${settings.businessName}`,
    },
    description: settings.description,
    applicationName: settings.businessName,
    keywords: [...siteConfig.keywords],
    authors: [{ name: settings.businessName, url: siteConfig.url }],
    creator: settings.businessName,
    publisher: settings.businessName,
    category: "Beauty & Personal Care",
    alternates: {
      canonical: "/",
    },
    openGraph: {
      type: "website",
      locale: siteConfig.locale,
      url: siteConfig.url,
      siteName: settings.businessName,
      title: defaultTitle,
      description: settings.description,
      images: [
        {
          url: siteConfig.ogImage,
          width: 1200,
          height: 630,
          alt: "Barbershop website preview",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: defaultTitle,
      description: settings.description,
      images: [siteConfig.ogImage],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-snippet": -1,
        "max-video-preview": -1,
      },
    },
    ...(Object.keys(verification).length > 0 ? { verification } : {}),
  };
}

export async function generateViewport(): Promise<Viewport> {
  await connection();
  const settings = await getSiteSettings();
  return {
    width: "device-width",
    initialScale: 1,
    themeColor: settings.primaryColor,
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  const settings = await getSiteSettings();
  const brandStyles: BrandStyles = {
    "--primary": settings.primaryColor,
    "--primary-hover": `color-mix(in srgb, ${settings.primaryColor} 82%, black)`,
    "--ring": settings.primaryColor,
    "--accent": settings.accentColor,
  };

  return (
    <html
      lang={siteConfig.language}
      className="dark h-full antialiased"
      style={brandStyles}
      suppressHydrationWarning
    >
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin=""
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,opsz,wght@0,6..96,400;0,6..96,500;0,6..96,600;0,6..96,700;1,6..96,400&family=Manrope:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans selection:bg-primary selection:text-primary-foreground">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded focus:border focus:border-primary focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-foreground"
        >
          Skip to main content
        </a>
        {googleAnalyticsId ? (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${googleAnalyticsId}`}
              strategy="afterInteractive"
            />
            <Script
              id="google-analytics"
              strategy="afterInteractive"
              dangerouslySetInnerHTML={{
                __html: `
                  window.dataLayer = window.dataLayer || [];
                  function gtag(){dataLayer.push(arguments);}
                  gtag('js', new Date());
                  gtag('config', '${googleAnalyticsId}');
                `,
              }}
            />
          </>
        ) : null}
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
          storageKey="barber-starter-theme"
        >
          <AppQueryProvider>{children}</AppQueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
