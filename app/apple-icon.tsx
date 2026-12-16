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
          borderRadius: 40,
          background: settings.accentColor,
          color: "#f5f7fb",
          fontSize: 126,
          fontWeight: 800,
          lineHeight: 1,
          position: "relative",
        }}
      >
        {settings.businessName.charAt(0).toUpperCase()}
        <div
          style={{
            position: "absolute",
            bottom: 14,
            left: 28,
            right: 28,
            height: 8,
            background: settings.primaryColor,
          }}
        />
      </div>
    ),
    size,
  );
}
