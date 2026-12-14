/**
 * Marketing plan cards for the landing page and `/pricing`.
 * Payments are deferred — only Free is available; paid tiers show Coming soon.
 */

export type PricingTierId = "free" | "pro" | "team" | "business";

export type PricingTier = {
  id: PricingTierId;
  name: string;
  badge: "Available now" | "Coming soon";
  available: boolean;
  priceYearly: string;
  priceMonthly: string;
  priceNote: string;
  credits: string;
  seats: string;
  features: string[];
  ctaLabel: string;
  ctaHref?: string;
};

export const PRICING_TIERS: PricingTier[] = [
  {
    id: "free",
    name: "Free",
    badge: "Available now",
    available: true,
    priceYearly: "$0",
    priceMonthly: "$0",
    priceNote: "Forever free",
    credits: "300 AI credits / month",
    seats: "1 user",
    features: [
      "5 projects",
      "Assistant & capture within credits",
      "Semantic search",
    ],
    ctaLabel: "Get started free",
    ctaHref: "/auth/signup",
  },
  {
    id: "pro",
    name: "Pro",
    badge: "Coming soon",
    available: false,
    priceYearly: "$6",
    priceMonthly: "$8",
    priceNote: "per month, billed yearly",
    credits: "2,500 AI credits / month",
    seats: "1 user",
    features: [
      "Unlimited projects",
      "All smart features",
      "Plan my day & weekly review",
      "Calendar sync",
      "WhatsApp capture",
      "Export",
    ],
    ctaLabel: "Coming soon",
  },
  {
    id: "team",
    name: "Team",
    badge: "Coming soon",
    available: false,
    priceYearly: "$8",
    priceMonthly: "$10",
    priceNote: "per seat / month, billed yearly · 2-seat minimum",
    credits: "2,500 credits per seat (pooled)",
    seats: "2+ seats",
    features: [
      "Org workspace",
      "Shared projects",
      "Assignment, roles & invites",
      "Org AI usage dashboard",
    ],
    ctaLabel: "Coming soon",
  },
  {
    id: "business",
    name: "Business",
    badge: "Coming soon",
    available: false,
    priceYearly: "$14",
    priceMonthly: "$17",
    priceNote: "per seat / month, billed yearly",
    credits: "5,000 credits per seat (pooled)",
    seats: "2+ seats",
    features: ["Per-member AI caps", "Audit log", "SSO", "Priority support"],
    ctaLabel: "Coming soon",
  },
];
