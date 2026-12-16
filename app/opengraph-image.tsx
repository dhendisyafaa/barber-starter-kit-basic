import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { getSiteSettings } from "@/lib/site-settings";

export const alt = "Barbershop website preview";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

const checkerBlocks = Array.from({ length: 30 }, (_, index) => index);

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
          background: "#09090b",
          color: "#fafafa",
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
            height: 20,
            display: "flex",
          }}
        >
          {checkerBlocks.map((block) => (
            <div
              key={block}
              style={{
                flex: 1,
                height: "100%",
                background: block % 2 === 0 ? settings.primaryColor : "#fafafa",
              }}
            />
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 64,
              height: 64,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: `3px solid ${settings.primaryColor}`,
              background: "#1a1a1d",
              fontSize: 36,
              fontWeight: 800,
              color: settings.primaryColor,
            }}
          >
            {settings.businessName.charAt(0).toUpperCase()}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: 4,
              color: settings.primaryColor,
            }}
          >
            ONLINE BOOKING • BARBER SERVICES
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              display: "flex",
              maxWidth: 1000,
              wordBreak: "break-word",
              fontSize: 64,
              fontWeight: 800,
              letterSpacing: -2,
              lineHeight: 1,
            }}
          >
            {settings.businessName.toUpperCase()}
          </div>
          <div
            style={{
              display: "flex",
              maxWidth: 1000,
              wordBreak: "break-word",
              fontSize: 36,
              fontWeight: 700,
              letterSpacing: 1,
              color: "#fafafa",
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
            borderTop: "2px solid #27272a",
            paddingTop: 26,
          }}
        >
          <div
            style={{
              display: "flex",
              maxWidth: 760,
              overflow: "hidden",
              fontSize: 20,
              fontWeight: 600,
              color: "#a1a1aa",
              letterSpacing: 1,
            }}
          >
            {settings.description.slice(0, 100)}
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: settings.accentColor,
              color: "#fafafa",
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: 2,
              padding: "14px 24px",
            }}
          >
            BOOKING ONLINE
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 12,
            display: "flex",
          }}
        >
          {checkerBlocks.map((block) => (
            <div
              key={block}
              style={{
                flex: 1,
                height: "100%",
                background: block % 2 === 0 ? "#fafafa" : "#ff2a2a",
              }}
            />
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
