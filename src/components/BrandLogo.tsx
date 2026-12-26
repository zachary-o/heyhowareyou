import { cn } from "@/lib/utils";

export const BRAND_FLAME_HEX = "#E5481E";
export const BRAND_CREAM_HEX = "#FFFDF9";

export const BRAND_SPEECH_BUBBLE_PATH =
  "M 123.8 334.4 A 163 163 0 1 1 183.4 390.3 Q 177.6 392.4 127.5 408 Q 104.5 415.4 110.2 391.9 Q 121.7 343.8 123.8 334.4 Z";

export const BRAND_INNER_FLAME_PATH =
  "M 242.4 143.1 C 244.5 136.9 251.8 135.8 257 141.1 C 286.3 169.3 297.8 202.7 290.5 234.1 C 288.4 243.5 295.7 249.7 303 243.5 C 309.3 238.2 313.5 229.9 315.6 221.5 C 317.7 215.2 325 214.2 329.1 220.5 C 339.6 238.2 344.8 257 344.8 274.8 C 344.8 317.7 308.3 350.1 262.3 350.1 C 216.3 350.1 179.7 317.7 179.7 274.8 C 179.7 241.4 198.5 215.2 220.5 192.3 C 234.1 177.6 240.3 159.9 242.4 143.1 Z";

export function BrandLogo({
  size = 28,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("shrink-0 inline-block", className)}
    >
      <rect width="512" height="512" rx="116" fill={BRAND_FLAME_HEX} />
      <path fill={BRAND_CREAM_HEX} d={BRAND_SPEECH_BUBBLE_PATH} />
      <path fill={BRAND_FLAME_HEX} d={BRAND_INNER_FLAME_PATH} />
    </svg>
  );
}
