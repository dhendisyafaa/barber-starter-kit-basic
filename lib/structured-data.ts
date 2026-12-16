import { absoluteUrl, siteConfig } from "@/lib/site-config";
import {
  DEFAULT_CURRENCY,
  DEFAULT_LOCALE,
  normalizeCurrency,
  normalizeLocale,
  toMajorString,
} from "@/lib/money";
import type { SiteSettingsData } from "@/lib/site-settings-types";

type BranchInput = {
  slug: string;
  name: string;
  address: string;
  city: string;
  phone: string | null;
  mapsUrl: string | null;
  schedules: { dayOfWeek: number; open: string; close: string }[];
};

type ServiceInput = {
  name: string;
  description: string | null;
  priceMinor: number;
  durationMinutes: number;
};

const dayNames = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

export function buildSiteStructuredData({
  branches = [],
  services = [],
  settings,
}: {
  branches?: BranchInput[];
  services?: ServiceInput[];
  settings?: Pick<
    SiteSettingsData,
    | "businessName"
    | "tagline"
    | "description"
    | "contactPhone"
    | "contactEmail"
    | "logoUrl"
    | "instagramUrl"
    | "tiktokUrl"
    | "facebookUrl"
    | "whatsappUrl"
    | "currency"
    | "locale"
  >;
}) {
  const currency = normalizeCurrency(settings?.currency ?? "") ?? DEFAULT_CURRENCY;
  const locale = normalizeLocale(settings?.locale ?? "") ?? DEFAULT_LOCALE;
  const organizationId = `${siteConfig.url}/#organization`;
  const websiteId = `${siteConfig.url}/#website`;
  const sameAs = Array.from(
    new Set(
      (settings
        ? [
            settings.instagramUrl,
            settings.tiktokUrl,
            settings.facebookUrl,
            settings.whatsappUrl,
          ]
        : Object.values(siteConfig.social)
      ).filter(
        (value): value is string =>
          typeof value === "string" && /^https?:\/\//i.test(value),
      ),
    ),
  );

  const phoneNumbers = Array.from(
    new Set(
      [
        settings?.contactPhone ?? null,
        ...branches
        .map((branch) => branch.phone)
      ].filter((phone): phone is string => Boolean(phone)),
    ),
  );

  const contactPoints = [
    ...phoneNumbers.map((phone) => ({
      "@type": "ContactPoint",
      telephone: phone,
      contactType: "reservations",
      areaServed: "ID",
      availableLanguage: ["id"],
    })),
    ...(settings?.contactEmail
      ? [
          {
            "@type": "ContactPoint",
            email: settings.contactEmail,
            contactType: "customer support",
            areaServed: "ID",
            availableLanguage: ["id"],
          },
        ]
      : []),
  ];

  const organization = {
    "@type": "Organization",
    "@id": organizationId,
    name: settings?.businessName ?? siteConfig.name,
    url: siteConfig.url,
    logo: settings?.logoUrl ?? absoluteUrl(siteConfig.logo),
    image: settings?.logoUrl ?? absoluteUrl(siteConfig.logo),
    description: settings?.description ?? siteConfig.description,
    slogan: settings?.tagline ?? siteConfig.tagline,
    ...(sameAs.length > 0 ? { sameAs } : {}),
    ...(contactPoints.length > 0 ? { contactPoint: contactPoints } : {}),
    ...(services.length > 0
      ? {
          hasOfferCatalog: {
            "@type": "OfferCatalog",
            "@id": `${siteConfig.url}/#services`,
            name: `Layanan ${settings?.businessName ?? siteConfig.name}`,
            itemListElement: services.map((service, index) => ({
              "@type": "Offer",
              position: index + 1,
              price: toMajorString(service.priceMinor, currency, locale),
              priceCurrency: currency,
              availability: "https://schema.org/InStock",
              url: absoluteUrl("/services"),
              itemOffered: {
                "@type": "Service",
                name: service.name,
                ...(service.description
                  ? { description: service.description }
                  : {}),
                serviceType: "Haircut & grooming",
                provider: { "@id": organizationId },
                ...(service.durationMinutes > 0
                  ? {
                      termsOfService: `Durasi layanan ${service.durationMinutes} menit`,
                    }
                  : {}),
              },
            })),
          },
        }
      : {}),
  };

  const website = {
    "@type": "WebSite",
    "@id": websiteId,
    url: siteConfig.url,
    name: settings?.businessName ?? siteConfig.name,
    description: settings?.description ?? siteConfig.description,
    inLanguage: locale,
    publisher: { "@id": organizationId },
  };

  const locations = branches.map((branch) => ({
    "@type": "HairSalon",
    "@id": `${siteConfig.url}/#branch-${branch.slug}`,
    name: `${settings?.businessName ?? siteConfig.name} ${branch.name}`,
    url: absoluteUrl("/branches"),
    image: settings?.logoUrl ?? absoluteUrl(siteConfig.logo),
    ...(branch.phone ? { telephone: branch.phone } : {}),
    ...(branch.mapsUrl ? { hasMap: branch.mapsUrl } : {}),
    address: {
      "@type": "PostalAddress",
      streetAddress: branch.address,
      addressLocality: branch.city,
      addressCountry: "ID",
    },
    areaServed: branch.city,
    priceRange: currency,
    currenciesAccepted: currency,
    parentOrganization: { "@id": organizationId },
    ...(branch.schedules.length > 0
      ? {
          openingHoursSpecification: branch.schedules.map((schedule) => ({
            "@type": "OpeningHoursSpecification",
            dayOfWeek: dayNames[schedule.dayOfWeek] ?? "Monday",
            opens: schedule.open,
            closes: schedule.close,
          })),
        }
      : {}),
  }));

  return {
    "@context": "https://schema.org",
    "@graph": [organization, website, ...locations],
  };
}
