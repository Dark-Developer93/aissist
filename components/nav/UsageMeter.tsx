"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";

import { isNeonDataBackend } from "@/lib/data/backend";
import { useNeonMonthlyUsage } from "@/lib/query/hooks";
import { cn } from "@/lib/utils";

function meterTone(ratio: number): string {
  if (ratio >= 1) return "bg-red-600 dark:bg-red-400";
  if (ratio >= 0.85) return "bg-amber-500";
  return "bg-brand-accentDark";
}

function MeterBar({ used, limit }: { used: number; limit: number }) {
  const ratio = limit <= 0 ? 0 : Math.min(1, used / limit);
  const tone = meterTone(ratio);
  return (
    <div
      className="h-1.5 w-full overflow-hidden rounded-full bg-brand-ink/10"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={limit}
      aria-valuenow={used}
      aria-label="AI credits used this month"
    >
      <div
        className={cn("h-full rounded-full transition-[width]", tone)}
        style={{ width: `${Math.round(ratio * 100)}%` }}
      />
    </div>
  );
}

function UsageMeterNeon() {
  const { data, isLoading, isError } = useNeonMonthlyUsage(true);

  if (isLoading && !data) {
    return (
      <div className="rounded-xl border border-brand-ink/10 bg-brand-cream/80 p-3">
        <p className="text-xs text-brand-muted">Loading AI usage…</p>
      </div>
    );
  }

  if (isError || !data) {
    return null;
  }

  const exhausted = data.remaining <= 0;
  const { freeTier } = data;
  const showDaily =
    freeTier?.enabled === true && data.plan === "free" && freeTier.dailyCap > 0;

  return (
    <div className="rounded-xl border border-brand-ink/10 bg-brand-cream/80 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-brand-accentDark">
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          <p className="font-display text-sm font-semibold text-brand-ink">
            AI credits
          </p>
        </div>
        <Link
          href="/loggedin/settings"
          className="text-[11px] font-medium text-brand-muted hover:text-brand-ink"
        >
          Details
        </Link>
      </div>
      <p className="mt-1.5 text-xs tabular-nums text-brand-ink">
        {data.creditsUsed.toLocaleString()} /{" "}
        {data.creditsLimit.toLocaleString()}
        <span className="text-brand-muted"> this month</span>
      </p>
      <div className="mt-2">
        <MeterBar used={data.creditsUsed} limit={data.creditsLimit} />
      </div>
      <p className="mt-1.5 text-[11px] leading-relaxed text-brand-muted">
        {exhausted
          ? `Out of credits. Resets ${data.resetsLabel}.`
          : `Resets ${data.resetsLabel}.`}
      </p>
      {showDaily ? (
        <p className="mt-1.5 text-[11px] tabular-nums leading-relaxed text-brand-muted">
          {freeTier.remainingToday.toLocaleString()} free AI request
          {freeTier.remainingToday === 1 ? "" : "s"} left today
          <span className="text-brand-muted/80">
            {" "}
            (resets {freeTier.resetsLabel})
          </span>
        </p>
      ) : null}
    </div>
  );
}

/** Convex preview/dev path: unlimited (no Neon quota tables). */
function UsageMeterConvex() {
  return (
    <div className="rounded-xl border border-brand-ink/10 bg-brand-cream/80 p-3">
      <div className="flex items-center gap-1.5 text-brand-accentDark">
        <Sparkles className="h-3.5 w-3.5" aria-hidden />
        <p className="font-display text-sm font-semibold text-brand-ink">
          AI credits
        </p>
      </div>
      <p className="mt-1.5 text-xs text-brand-muted">
        Unlimited on the Convex preview backend.
      </p>
    </div>
  );
}

export default function UsageMeter() {
  if (isNeonDataBackend()) return <UsageMeterNeon />;
  return <UsageMeterConvex />;
}
