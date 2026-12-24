import type { DatingApp } from "@/types";

export function DatingAppIcon({
  app,
  className = "w-3.5 h-3.5 shrink-0",
}: {
  app: DatingApp;
  className?: string;
}) {
  switch (app) {
    case "Tinder":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
          className={className}
        >
          <path d="M12.92 1.85c.14-.38.65-.44.88-.11 2.74 3.92 6.7 7.12 6.7 12.14 0 4.65-3.7 8.27-8.5 8.27s-8.5-3.62-8.5-8.27c0-2.97 1.37-5.82 3.3-7.7.27-.26.72-.12.78.25.24 1.35.93 2.5 1.98 3.17.16.1.37-.02.35-.21-.24-2.67.92-5.4 3.01-7.54Z" />
        </svg>
      );

    case "Hinge":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          aria-hidden="true"
          className={className}
        >
          <path d="M5 3.5h5v6.75h4V3.5h5v17h-5v-6.5h-4v6.5H5v-17Z" />
        </svg>
      );

    case "Bumble":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          fillRule="evenodd"
          clipRule="evenodd"
          aria-hidden="true"
          className={className}
        >
          <path d="M10.42 2.45a3.2 3.2 0 0 1 3.16 0l6.26 3.55a3.2 3.2 0 0 1 1.61 2.78v6.44a3.2 3.2 0 0 1-1.61 2.78l-6.26 3.55a3.2 3.2 0 0 1-3.16 0l-6.26-3.55a3.2 3.2 0 0 1-1.61-2.78V8.78A3.2 3.2 0 0 1 4.16 6l6.26-3.55ZM9 7.8a1.1 1.1 0 1 0 0 2.2h6a1.1 1.1 0 1 0 0-2.2H9Zm-1.8 3.1a1.1 1.1 0 1 0 0 2.2h9.6a1.1 1.1 0 1 0 0-2.2H7.2Zm2.3 3.1a1.1 1.1 0 1 0 0 2.2h5a1.1 1.1 0 1 0 0-2.2h-5Z" />
        </svg>
      );

    case "OkCupid":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          fillRule="evenodd"
          clipRule="evenodd"
          aria-hidden="true"
          className={className}
        >
          <path d="M7.2 7.2a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 0 0 0-9.6Zm0 2.7a2.1 2.1 0 1 1 0 4.2 2.1 2.1 0 0 1 0-4.2ZM13.6 5.5h2.7v6.1l3.6-4.1h3.3l-4.1 4.6 4.4 4.7h-3.4l-3.8-4.2v4.2h-2.7V5.5Z" />
        </svg>
      );

    case "Other":
    default:
      return (
        <svg
          viewBox="0 0 24 24"
          fill="currentColor"
          fillRule="evenodd"
          clipRule="evenodd"
          aria-hidden="true"
          className={className}
        >
          <path d="M12 3C6.8 3 2.5 6.7 2.5 11.3c0 2.2 1 4.3 2.7 5.8-.2 1.4-.9 2.7-1.9 3.6-.2.2-.1.6.2.6 2.1.1 4.1-.5 5.6-1.5.9.2 1.9.4 2.9.4 5.2 0 9.5-3.7 9.5-8.3S17.2 3 12 3ZM8.5 12.6a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6Zm3.5 0a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6Zm3.5 0a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6Z" />
        </svg>
      );
  }
}
