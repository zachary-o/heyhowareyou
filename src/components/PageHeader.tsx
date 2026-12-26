import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

/**
 * Shared page heading: always left-aligned, always the first element of the
 * page content column, so the h1 sits at the same spot on every page.
 */
export function PageHeader({
  title,
  subtitle,
  children,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-8 text-left", className)}>
      <h1
        className="font-serif text-3xl sm:text-4xl font-bold leading-tight text-text-primary"
        style={{ letterSpacing: "-0.03em" }}
      >
        {title}
      </h1>
      {subtitle && (
        <p className="mt-3 max-w-2xl text-sm sm:text-base leading-relaxed text-text-secondary">
          {subtitle}
        </p>
      )}
      {children}
    </header>
  );
}
