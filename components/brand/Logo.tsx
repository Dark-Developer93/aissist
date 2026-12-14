import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  mark?: "light" | "dark";
}

// "Check-Spark" mark: a checkmark with an amber AI spark at its tip.
// Path data is the tight bounding box used across every AIssist icon asset
// (app/icon.svg, apple-icon, manifest icons) — keep them in sync.
const CHECK_SPARK_VIEWBOX = "-9.55 -13 126.55 115.21";
const CHECK_PATH =
  "M-9.55 61.55 L31.12 102.21 L80.54 40.43 L59.46 23.57 L28.88 61.79 L9.55 42.45 Z";
const SPARK_PATH =
  "M90 -13 L95.73 8.27 L117 14 L95.73 19.73 L90 41 L84.27 19.73 L63 14 L84.27 8.27 Z";

/**
 * Wordmark used across the marketing pages, auth pages and app header.
 * Built entirely from markup/CSS so it stays crisp at any size and needs
 * no image asset.
 *
 * Colors come from the brand-ink/brand-cream CSS variables, which invert
 * under `.dark` (see app/globals.css), so the default `mark="dark"` chip
 * keeps correct contrast in both light and dark mode without any theme
 * detection logic — only the spark stays a constant amber, since that
 * already reads clearly against both chip backgrounds.
 */
function Logo({ className, mark = "dark" }: LogoProps) {
  const chipBg = mark === "dark" ? "bg-brand-ink" : "bg-brand-cream";
  const checkFill = mark === "dark" ? "fill-brand-cream" : "fill-brand-ink";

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
          "flex h-7 w-7 items-center justify-center rounded-md",
          chipBg,
        )}
      >
        <svg
          width="17"
          height="15"
          viewBox={CHECK_SPARK_VIEWBOX}
          aria-hidden="true"
        >
          <path className={checkFill} d={CHECK_PATH} />
          <path className="fill-brand-accent" d={SPARK_PATH} />
        </svg>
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
