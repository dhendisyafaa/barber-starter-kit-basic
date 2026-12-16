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
          borderRadius: 112,
          background: settings.accentColor,
          color: "#f5f7fb",
          fontSize: 360,
          fontWeight: 800,
          lineHeight: 1,
          position: "relative",
        }}
      >
        {settings.businessName.charAt(0).toUpperCase()}
        <div
          style={{
            position: "absolute",
            bottom: 42,
            left: 80,
            right: 80,
            height: 22,
            background: settings.primaryColor,
          }}
        />
      </div>
    ),
    size,
  );
}
