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
          backgroundColor: "#0a0a0f",
          backgroundImage: "linear-gradient(135deg, #ec4899 0%, #8b5cf6 100%)",
          borderRadius: "40px",
        }}
      >
        <svg
          width="104"
          height="104"
          viewBox="0 0 24 24"
          fill="#ffffff"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M12.92 1.85c.14-.38.65-.44.88-.11 2.74 3.92 6.7 7.12 6.7 12.14 0 4.65-3.7 8.27-8.5 8.27s-8.5-3.62-8.5-8.27c0-2.97 1.37-5.82 3.3-7.7.27-.26.72-.12.78.25.24 1.35.93 2.5 1.98 3.17.16.1.37-.02.35-.21-.24-2.67.92-5.4 3.01-7.54Z" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
