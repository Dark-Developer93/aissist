import type { Metadata } from "next";

import { PricingSection } from "@/components/marketing/PricingSection";

export const metadata: Metadata = {
  title: "Pricing · AIssist",
  description:
    "Free plan with 300 AI credits per month. Pro, Team, and Business coming soon.",
};

export default function PricingPage() {
  return (
    <div className="bg-brand-cream">
      <div className="container px-4 pt-12 md:px-6 md:pt-16">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-brand-accentDark">
          Pricing
        </p>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-brand-ink sm:text-5xl">
          Plans for every stage
        </h1>
        <p className="mt-4 max-w-2xl text-lg text-brand-muted">
          AIssist ships with a free tier today. Higher plans are published so
          you can see where we&apos;re headed — payments are not live yet.
        </p>
      </div>
      <PricingSection id="plans" className="bg-transparent pt-10" />
    </div>
  );
}
