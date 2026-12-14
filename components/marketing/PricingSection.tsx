"use client";

import { useState } from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { PRICING_TIERS } from "@/lib/marketing/pricing";
import { cn } from "@/lib/utils";

export function PricingSection({
  id = "pricing",
  className,
}: {
  id?: string;
  className?: string;
}) {
  const [yearly, setYearly] = useState(true);

  return (
    <section id={id} className={cn("bg-white py-20 md:py-28", className)}>
      <div className="container px-4 md:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-brand-ink sm:text-4xl">
            Simple pricing
          </h2>
          <p className="mt-4 text-lg text-brand-muted">
            Start free. Paid plans are listed for transparency — checkout is not
            live yet.
          </p>
          <div
            className="mt-6 inline-flex items-center gap-1 rounded-full border border-brand-ink/10 bg-brand-cream p-1"
            role="group"
            aria-label="Billing period"
          >
            <button
              type="button"
              onClick={() => setYearly(false)}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                !yearly
                  ? "bg-brand-ink text-brand-cream"
                  : "text-brand-muted hover:text-brand-ink",
              )}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setYearly(true)}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                yearly
                  ? "bg-brand-ink text-brand-cream"
                  : "text-brand-muted hover:text-brand-ink",
              )}
            >
              Yearly
            </button>
          </div>
        </div>

        <div className="mt-14 grid gap-6 lg:grid-cols-4">
          {PRICING_TIERS.map((tier) => {
            const price = yearly ? tier.priceYearly : tier.priceMonthly;
            return (
              <article
                key={tier.id}
                className={cn(
                  "flex flex-col border border-brand-ink/10 bg-brand-cream/40 p-6",
                  tier.available && "ring-1 ring-brand-accent/50",
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-display text-xl font-semibold text-brand-ink">
                    {tier.name}
                  </h3>
                  <span
                    className={cn(
                      "shrink-0 font-mono text-[10px] uppercase tracking-wide",
                      tier.available
                        ? "text-brand-accentDark"
                        : "text-brand-muted",
                    )}
                  >
                    {tier.badge}
                  </span>
                </div>
                <p className="mt-4 font-display text-3xl font-semibold tabular-nums text-brand-ink">
                  {price}
                  {tier.id !== "free" ? (
                    <span className="text-base font-normal text-brand-muted">
                      /mo
                    </span>
                  ) : null}
                </p>
                <p className="mt-1 text-xs text-brand-muted">
                  {tier.priceNote}
                </p>
                <p className="mt-4 text-sm font-medium text-brand-ink">
                  {tier.credits}
                </p>
                <p className="text-xs text-brand-muted">{tier.seats}</p>
                <ul className="mt-4 flex-1 space-y-2 text-sm text-brand-muted">
                  {tier.features.map((feature) => (
                    <li key={feature} className="flex gap-2">
                      <span
                        aria-hidden
                        className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-brand-accentDark"
                      />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-6">
                  {tier.available && tier.ctaHref ? (
                    <Link href={tier.ctaHref} className="block">
                      <Button className="w-full bg-brand-ink text-brand-cream hover:bg-brand-ink/90">
                        {tier.ctaLabel}
                      </Button>
                    </Link>
                  ) : (
                    <Button
                      className="w-full"
                      variant="outline"
                      disabled
                      aria-disabled
                    >
                      {tier.ctaLabel}
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
