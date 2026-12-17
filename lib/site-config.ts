const fallbackSiteUrl = "https://example.com";

export const siteConfig = {
  name: "Dhens Barbershop",
  shortName: "Dhens Barber",
  tagline: "Cut with intention.",
  description:
    "Classic cuts, clean fades, and hot-towel shaves in a calm, considered space. Book your chair online in a few minutes.",
  url: (process.env.NEXT_PUBLIC_APP_URL || fallbackSiteUrl).replace(/\/$/, ""),
  locale: "en_US",
  language: "en",
  logo: "/brand-mark.svg",
  ogImage: "/opengraph-image",
  keywords: ["barbershop", "online booking", "haircut", "barber services"],
  primaryColor: "#b08d57",
  accentColor: "#2a241d",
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
