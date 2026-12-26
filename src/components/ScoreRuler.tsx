import { cn } from "@/lib/utils";
import { getScoreTier } from "@/utils";

export function ScoreRuler({
  score,
  verdict,
  variant = "full",
  className,
}: {
  score: number;
  verdict?: string;
  variant?: "full" | "compact";
  className?: string;
}) {
  const clampedScore = Math.max(0, Math.min(10, Math.round(score)));
  const tier = getScoreTier(clampedScore);

  if (variant === "compact") {
    return (
      <div
        role="img"
        aria-label={`Score ${score} out of 10 (${tier.label})`}
        className={cn("inline-flex items-center gap-2.5", className)}
      >
        <span
          className="inline-flex items-baseline gap-0.5 px-2.5 py-0.5 rounded-full text-xs font-bold border"
          style={{
            backgroundColor: tier.softBg,
            borderColor: tier.softBorder,
            color: tier.softText,
          }}
        >
          <span className="font-serif text-sm leading-none">{score}</span>
          <span className="opacity-75 font-sans text-[11px]">/10</span>
        </span>

        <div
          aria-hidden="true"
          className="flex items-center gap-0.5 w-16 sm:w-20"
        >
          {Array.from({ length: 10 }, (_, idx) => {
            const filled = idx < clampedScore;
            return (
              <span
                key={idx}
                className="flex-1 h-1.5 rounded-[2px]"
                style={{
                  backgroundColor: filled ? tier.color : "var(--score-track)",
                }}
              />
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div
      role="region"
      aria-label={`Rating score: ${score} out of 10`}
      className={cn("space-y-3", className)}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2.5 min-w-0">
          <span
            className="font-serif text-4xl sm:text-5xl font-bold leading-none tracking-tight"
            style={{ color: tier.color }}
          >
            {score}
          </span>
          <span className="text-xs sm:text-sm font-semibold text-text-secondary truncate">
            / 10{verdict ? ` · ${verdict}` : ""}
          </span>
        </div>

        <span
          className="px-3 py-1 rounded-full text-xs font-bold border shrink-0"
          style={{
            backgroundColor: tier.softBg,
            borderColor: tier.softBorder,
            color: tier.softText,
          }}
        >
          {tier.pillLabel}
        </span>
      </div>

      <div className="space-y-1.5">
        <div
          aria-hidden="true"
          className="flex items-center gap-1 sm:gap-1.5"
        >
          {Array.from({ length: 10 }, (_, idx) => {
            const filled = idx < clampedScore;
            return (
              <div
                key={idx}
                className="flex-1 h-2.5 sm:h-3 rounded-sm transition-colors duration-300"
                style={{
                  backgroundColor: filled ? tier.color : "var(--score-track)",
                }}
              />
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[11px] font-medium text-text-muted">
          <span>1 · Weak</span>
          <span>4–6 · Average</span>
          <span>7+ · Strong</span>
        </div>
      </div>
    </div>
  );
}
