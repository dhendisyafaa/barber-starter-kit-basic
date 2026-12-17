import { ImageResponse } from "next/og";
import { connection } from "next/server";
import { getSiteSettings } from "@/lib/site-settings";

export const size = {
  width: 512,
  height: 512,
};

export const contentType = "image/png";

export default async function Icon() {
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
          borderRadius: 24,
          background: "#1c1917",
          color: "#f4efe6",
          fontSize: 320,
          fontWeight: 600,
          lineHeight: 1,
          position: "relative",
        }}
      >
        {settings.businessName.charAt(0).toUpperCase()}
        <div
          style={{
            position: "absolute",
            inset: 26,
            borderRadius: 8,
            border: `2px solid ${settings.primaryColor}`,
            opacity: 0.55,
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: 62,
            left: 128,
            right: 128,
            height: 8,
            background: settings.primaryColor,
          }}
        />
      </div>
    ),
    size,
  );
}
