import {
  BRAND_CREAM_HEX,
  BRAND_FLAME_HEX,
  BRAND_INNER_FLAME_PATH,
  BRAND_SPEECH_BUBBLE_PATH,
} from "@/components/BrandLogo";
import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: BRAND_FLAME_HEX,
        }}
      >
        <svg
          width="180"
          height="180"
          viewBox="0 0 512 512"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path fill={BRAND_CREAM_HEX} d={BRAND_SPEECH_BUBBLE_PATH} />
          <path fill={BRAND_FLAME_HEX} d={BRAND_INNER_FLAME_PATH} />
        </svg>
      </div>
    ),
    { ...size }
  );
}
