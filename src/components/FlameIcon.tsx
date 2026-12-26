import { cn } from "@/lib/utils";

export function FlameIcon({
  size = 15,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn("shrink-0 inline-block", className)}
    >
      <path d="M12.92 1.85c.14-.38.65-.44.88-.11 2.74 3.92 6.7 7.12 6.7 12.14 0 4.65-3.7 8.27-8.5 8.27s-8.5-3.62-8.5-8.27c0-2.97 1.37-5.82 3.3-7.7.27-.26.72-.12.78.25.24 1.35.93 2.5 1.98 3.17.16.1.37-.02.35-.21-.24-2.67.92-5.4 3.01-7.54Z" />
    </svg>
  );
}
