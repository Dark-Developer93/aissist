import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  mark?: "light" | "dark";
}

/**
 * Wordmark used across the marketing pages, auth pages and app header.
 * Built entirely from markup/CSS so it stays crisp at any size and needs
 * no image asset.
 */
function Logo({ className, mark = "dark" }: LogoProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 font-display text-xl font-semibold tracking-tight",
        mark === "dark" ? "text-brand-ink" : "text-brand-cream",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex h-7 w-7 items-center justify-center rounded-md text-sm font-bold",
          mark === "dark"
            ? "bg-brand-ink text-brand-accent"
            : "bg-brand-cream text-brand-ink",
        )}
      >
        A
      </span>
      <span>
        AI
        <span
          className={
            mark === "dark" ? "text-brand-muted" : "text-brand-mutedOnInk"
          }
        >
          ssist
        </span>
      </span>
    </span>
  );
}

export default Logo;
