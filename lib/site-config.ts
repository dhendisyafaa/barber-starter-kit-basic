const fallbackSiteUrl = "https://example.com";

export const siteConfig = {
  name: "Demo Barbershop",
  shortName: "Demo Barber",
  tagline: "Book your next cut online.",
  description: "A demo barbershop website with services, branches, and online booking.",
  url: (process.env.NEXT_PUBLIC_APP_URL || fallbackSiteUrl).replace(/\/$/, ""),
  locale: "id_ID",
  language: "id",
  logo: "/brand-mark.svg",
  ogImage: "/opengraph-image",
  keywords: ["barbershop", "online booking", "haircut", "barber services"],
  primaryColor: "#d72f3f",
  accentColor: "#26344d",
  social: {
    instagram: null,
    tiktok: null,
    whatsapp: null,
    facebook: null,
  },
} as const;

export const siteVerification = {
  google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
  bing: process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION,
} as const;

export function absoluteUrl(path = "/") {
  return `${siteConfig.url}${path.startsWith("/") ? path : `/${path}`}`;
}
