import { ImageResponse } from "next/og";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };

export default function OGImage() {
  return new ImageResponse(
    <div
      style={{
        background: "#0a0a0f",
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: "0 64px",
        textAlign: "center",
      }}
    >
      <h1 style={{ color: "white", fontSize: 72, marginBottom: 16 }}>
        {SITE_NAME}
      </h1>
      <p style={{ color: "rgba(255,255,255,0.55)", fontSize: 32 }}>
        {SITE_TAGLINE}
      </p>
    </div>
  );
}
