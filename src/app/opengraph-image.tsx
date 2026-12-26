import {
  BRAND_CREAM_HEX,
  BRAND_FLAME_HEX,
  BRAND_INNER_FLAME_PATH,
  BRAND_SPEECH_BUBBLE_PATH,
} from "@/components/BrandLogo";
import { ImageResponse } from "next/og";
import { SITE_HOME_TITLE, SITE_NAME, SITE_TAGLINE } from "@/lib/site";

export const alt = SITE_HOME_TITLE;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#2A1714";
const PAPER = "#FCF5EC";
const SURFACE = "#FFFDF9";
const BORDER = "#E4D3BC";
const FLAME = "#E5481E";

function Ruler({ filled, color }: { filled: number; color: string }) {
  return (
    <div style={{ display: "flex", marginTop: "14px" }}>
      {Array.from({ length: 10 }, (_, i) => (
        <div
          key={i}
          style={{
            width: "22px",
            height: "10px",
            borderRadius: "3px",
            marginRight: i === 9 ? "0px" : "5px",
            backgroundColor: i < filled ? color : "#EAE0D2",
          }}
        />
      ))}
    </div>
  );
}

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
          backgroundColor: PAPER,
          color: INK,
          textAlign: "center",
        }}
      >
        {/* Top pill */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            padding: "10px 22px",
            borderRadius: "9999px",
            border: `1.5px solid ${BORDER}`,
            backgroundColor: SURFACE,
            marginBottom: "28px",
            fontSize: "18px",
            letterSpacing: "2px",
            color: "#5C463E",
            textTransform: "uppercase",
          }}
        >
          <span
            style={{
              width: "10px",
              height: "10px",
              borderRadius: "9999px",
              backgroundColor: FLAME,
              marginRight: "12px",
            }}
          />
          AI Dating App Opener Checker
        </div>

        {/* Brand title */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "82px",
            fontWeight: 700,
            letterSpacing: "-3px",
            lineHeight: 1.05,
            marginBottom: "18px",
            fontFamily: "Georgia, serif",
          }}
        >
          <svg
            width="74"
            height="74"
            viewBox="0 0 512 512"
            xmlns="http://www.w3.org/2000/svg"
            style={{ marginRight: "22px" }}
          >
            <rect width="512" height="512" rx="116" fill={BRAND_FLAME_HEX} />
            <path fill={BRAND_CREAM_HEX} d={BRAND_SPEECH_BUBBLE_PATH} />
            <path fill={BRAND_FLAME_HEX} d={BRAND_INNER_FLAME_PATH} />
          </svg>
          {SITE_NAME}
        </div>

        {/* Tagline */}
        <div
          style={{
            display: "flex",
            fontSize: "30px",
            color: "#5C463E",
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
              flexDirection: "column",
              alignItems: "flex-start",
              padding: "18px 26px",
              borderRadius: "20px",
              border: `1.5px solid ${BORDER}`,
              backgroundColor: SURFACE,
              fontSize: "24px",
              color: "#5C463E",
            }}
          >
            <div style={{ display: "flex", alignItems: "center" }}>
              <span
                style={{
                  display: "flex",
                  padding: "4px 14px",
                  borderRadius: "9999px",
                  backgroundColor: "#FEE2E2",
                  color: "#B91C1C",
                  fontWeight: 700,
                  fontSize: "22px",
                  marginRight: "14px",
                }}
              >
                2/10
              </span>
              &ldquo;Hey, how are you?&rdquo;
            </div>
            <Ruler filled={2} color="#E03131" />
          </div>

          <div
            style={{
              display: "flex",
              marginLeft: "22px",
              marginRight: "22px",
              fontSize: "34px",
              color: FLAME,
            }}
          >
            →
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-start",
              padding: "18px 26px",
              borderRadius: "20px",
              border: `2px solid ${FLAME}`,
              backgroundColor: "#FDEBE4",
              fontSize: "24px",
              color: INK,
            }}
          >
            <div style={{ display: "flex", alignItems: "center" }}>
              <span
                style={{
                  display: "flex",
                  padding: "4px 14px",
                  borderRadius: "9999px",
                  backgroundColor: "#DCFCE7",
                  color: "#15803D",
                  fontWeight: 700,
                  fontSize: "22px",
                  marginRight: "14px",
                }}
              >
                9/10
              </span>
              Specific, playful &amp; easy to reply
            </div>
            <Ruler filled={9} color="#16A34A" />
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
