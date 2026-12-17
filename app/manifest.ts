import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { getSiteSettings } from "@/lib/site-settings";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  await connection();
  const settings = await getSiteSettings();
  return {
    name: settings.businessName,
    short_name: settings.businessName.slice(0, 12),
    description: settings.description,
    start_url: "/",
    display: "standalone",
    background_color: "#12100e",
    theme_color: settings.primaryColor,
    lang: "en",
    categories: ["beauty", "lifestyle"],
    icons: [
      {
        src: "/icon",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/brand-mark.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
    ],
  };
}
