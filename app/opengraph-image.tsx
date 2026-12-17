import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { getSiteSettings } from "@/lib/site-settings";

export const alt = "Barbershop website preview";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function Image() {
  await connection();
  const settings = await getSiteSettings();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#12100e",
          color: "#f4efe6",
          padding: "64px 72px 56px",
          position: "relative",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: 8,
            background: settings.primaryColor,
          }}
        />

        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 64,
              height: 64,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: `1px solid ${settings.primaryColor}`,
              background: "#1a1714",
              fontSize: 36,
              fontWeight: 600,
              color: settings.primaryColor,
            }}
          >
            {settings.businessName.charAt(0).toUpperCase()}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 20,
              fontWeight: 600,
              letterSpacing: 5,
              color: settings.primaryColor,
            }}
          >
            ONLINE BOOKING • BARBER SERVICES
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div
            style={{
              display: "flex",
              maxWidth: 1000,
              wordBreak: "break-word",
              fontSize: 76,
              fontWeight: 500,
              letterSpacing: -1,
              lineHeight: 1.02,
            }}
          >
            {settings.businessName.toUpperCase()}
          </div>
          <div
            style={{
              display: "flex",
              maxWidth: 1000,
              wordBreak: "break-word",
              fontSize: 30,
              fontWeight: 500,
              letterSpacing: 1,
              color: "#b8ada0",
            }}
          >
            {settings.tagline.toUpperCase()}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid #2e2822",
            paddingTop: 26,
          }}
        >
          <div
            style={{
              display: "flex",
              maxWidth: 760,
              overflow: "hidden",
              fontSize: 20,
              fontWeight: 500,
              color: "#b8ada0",
              letterSpacing: 0.5,
            }}
          >
            {settings.description.slice(0, 100)}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: `1px solid ${settings.primaryColor}`,
              background: settings.primaryColor,
              color: "#16120e",
              fontSize: 18,
              fontWeight: 700,
              letterSpacing: 3,
              padding: "14px 24px",
            }}
          >
            BOOK ONLINE
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
