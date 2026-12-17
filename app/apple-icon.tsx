import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { getSiteSettings } from "@/lib/site-settings";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

export default async function AppleIcon() {
  await connection();
  const settings = await getSiteSettings();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          borderRadius: 16,
          background: "#1c1917",
          color: "#f4efe6",
          fontSize: 112,
          fontWeight: 600,
          lineHeight: 1,
          position: "relative",
        }}
      >
        {settings.businessName.charAt(0).toUpperCase()}
        <div
          style={{
            position: "absolute",
            inset: 10,
            borderRadius: 6,
            border: `2px solid ${settings.primaryColor}`,
            opacity: 0.55,
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: 24,
            left: 46,
            right: 46,
            height: 4,
            background: settings.primaryColor,
          }}
        />
      </div>
    ),
    size,
  );
}
