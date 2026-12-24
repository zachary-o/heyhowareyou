import { ImageResponse } from "next/og";
import { SITE_HOME_TITLE, SITE_NAME, SITE_TAGLINE } from "@/lib/site";

export const alt = SITE_HOME_TITLE;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OGImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "56px 72px",
          backgroundColor: "#0a0a0f",
          backgroundImage:
            "radial-gradient(circle at 18% 20%, rgba(236, 72, 153, 0.22), transparent 45%), radial-gradient(circle at 82% 80%, rgba(139, 92, 246, 0.22), transparent 45%)",
          color: "#ffffff",
          textAlign: "center",
        }}
      >
        {/* Top pill */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            padding: "10px 20px",
            borderRadius: "9999px",
            border: "1px solid rgba(255, 255, 255, 0.14)",
            backgroundColor: "rgba(255, 255, 255, 0.05)",
            marginBottom: "28px",
            fontSize: "18px",
            letterSpacing: "2px",
            color: "rgba(255, 255, 255, 0.7)",
            textTransform: "uppercase",
          }}
        >
          <span
            style={{
              width: "10px",
              height: "10px",
              borderRadius: "9999px",
              backgroundColor: "#4ade80",
              marginRight: "12px",
            }}
          />
          AI Dating App Opener Checker
        </div>

        {/* Brand title */}
        <div
          style={{
            display: "flex",
            fontSize: "78px",
            fontWeight: 700,
            letterSpacing: "-2px",
            lineHeight: 1.05,
            marginBottom: "18px",
            fontFamily: "Georgia, serif",
          }}
        >
          {SITE_NAME}
        </div>

        {/* Tagline */}
        <div
          style={{
            display: "flex",
            fontSize: "30px",
            color: "rgba(255, 255, 255, 0.62)",
            marginBottom: "44px",
            maxWidth: "880px",
          }}
        >
          {SITE_TAGLINE}
        </div>

        {/* Score contrast strip */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "14px 22px",
              borderRadius: "18px",
              border: "1px solid rgba(255, 255, 255, 0.12)",
              backgroundColor: "rgba(255, 255, 255, 0.04)",
              fontSize: "22px",
              color: "rgba(255, 255, 255, 0.55)",
            }}
          >
            <span
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "4px 12px",
                borderRadius: "9999px",
                backgroundColor: "rgba(255, 77, 77, 0.16)",
                color: "#ff4d4d",
                fontWeight: 700,
                fontSize: "20px",
                marginRight: "14px",
              }}
            >
              2/10
            </span>
            &ldquo;Hey, how are you?&rdquo;
          </div>

          <div
            style={{
              display: "flex",
              marginLeft: "20px",
              marginRight: "20px",
              fontSize: "28px",
              color: "rgba(255, 255, 255, 0.35)",
            }}
          >
            →
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "14px 22px",
              borderRadius: "18px",
              border: "1px solid rgba(236, 72, 153, 0.4)",
              backgroundColor: "rgba(236, 72, 153, 0.1)",
              fontSize: "22px",
              color: "rgba(255, 255, 255, 0.92)",
            }}
          >
            <span
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "4px 12px",
                borderRadius: "9999px",
                backgroundColor: "rgba(74, 222, 128, 0.18)",
                color: "#4ade80",
                fontWeight: 700,
                fontSize: "20px",
                marginRight: "14px",
              }}
            >
              9/10
            </span>
            Specific, playful &amp; easy to reply
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
