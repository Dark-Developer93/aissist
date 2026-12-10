import clsx from "clsx";
import type { ReactNode } from "react";

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
}: {
  label: string;
  value: string;
  hint?: string;
  icon?: ReactNode;
  tone?: "default" | "warn";
}) {
  return (
    <div className="rounded-xl border border-brand-ink/10 bg-brand-paper p-4 shadow-sm">
      <div className="flex items-center gap-2 text-xs text-brand-muted">
        {icon}
        {label}
      </div>
      <p
        className={clsx(
          "mt-1 font-display text-2xl font-semibold tabular-nums",
          tone === "warn" ? "text-red-700 dark:text-red-300" : "text-brand-ink",
        )}
      >
        {value}
      </p>
      {hint ? (
        <p className="mt-0.5 text-[11px] text-brand-muted">{hint}</p>
      ) : null}
    </div>
  );
}
