import Link from "next/link";
import {
  CalendarClock,
  FolderKanban,
  ListChecks,
  RefreshCw,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { PricingSection } from "@/components/marketing/PricingSection";
import { ProductPreview } from "@/components/marketing/ProductPreview";
import { ScrollToTopButton } from "@/components/marketing/ScrollToTopButton";

const features = [
  {
    icon: ListChecks,
    title: "Suggestions that read the room",
    description:
      "Gemini looks at a project's existing tasks and flags the ones you forgot — not generic reminders, items specific to what you're building.",
  },
  {
    icon: CalendarClock,
    title: "Priority baked in, not bolted on",
    description:
      "Every task gets a due date and a priority on the way in, so your Today view is already in the right order.",
  },
  {
    icon: FolderKanban,
    title: "Projects and labels that hold up",
    description:
      "Group work by project, tag it, and find anything again with search — built on a real schema, not a flat list.",
  },
  {
    icon: RefreshCw,
    title: "Always in sync",
    description:
      "Your tasks live in Neon Postgres. Changes save the moment you make them, and every tab and device catches up as soon as you come back to it.",
  },
];

const steps = [
  {
    step: "01",
    title: "Capture",
    description:
      "Add a task in a couple of seconds. AIssist fills in a sensible due date and priority so you don't have to think about it.",
  },
  {
    step: "02",
    title: "Analyze",
    description:
      "Gemini reads the rest of the project and proposes tasks that are missing — you accept, edit, or ignore each one.",
  },
  {
    step: "03",
    title: "Execute",
    description:
      "Work your prioritized list. Everything you check off, add, or reorder stays in sync across every device.",
  },
];

const stack = [
  "Next.js 14",
  "Neon Postgres",
  "Better Auth",
  "Gemini",
  "TypeScript",
];

export default function LandingPage() {
  return (
    <>
      <section className="relative overflow-hidden bg-brand-ink">
        <div className="container relative px-4 py-20 md:px-6 md:py-28 lg:py-32">
          <div className="grid grid-cols-1 items-center gap-16 lg:grid-cols-2 lg:gap-12">
            <div className="flex min-w-0 flex-col items-start text-left">
              <span className="font-mono text-xs uppercase tracking-[0.2em] text-brand-accentLight">
                AI-powered task manager
              </span>
              <h1 className="mt-4 font-display text-4xl font-semibold leading-[1.1] tracking-tight text-brand-cream sm:text-5xl lg:text-6xl">
                A to-do list that actually thinks ahead.
              </h1>
              <p className="mt-6 max-w-xl text-lg text-brand-mutedOnInk">
                AIssist organizes your tasks by project and priority, and uses
                Gemini to point out what you missed — so your list stays
                realistic, not just long.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link href="/auth/signup">
                  <Button
                    size="lg"
                    className="bg-brand-accent text-brand-ink hover:bg-brand-accentLight"
                  >
                    Get started free
                  </Button>
                </Link>
                <Link href="/auth/login">
                  <Button
                    size="lg"
                    variant="outline"
                    className="border-brand-cream/25 bg-transparent text-brand-cream hover:bg-brand-cream/10 hover:text-brand-cream"
                  >
                    Sign in
                  </Button>
                </Link>
              </div>
              <p className="mt-4 text-sm text-brand-mutedOnInk">
                Sign in with Google. No credit card, no newsletter.
              </p>
            </div>
            <ProductPreview />
          </div>
        </div>
      </section>

      <section className="border-y border-black/5 bg-brand-cream">
        <div className="container flex flex-col items-center gap-4 px-4 py-6 md:flex-row md:justify-between md:px-6">
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-brand-muted">
            Built with
          </span>
          <ul className="flex flex-wrap items-center justify-center gap-3">
            {stack.map((item) => (
              <li
                key={item}
                className="rounded-full border border-brand-ink/10 bg-white px-3 py-1 font-mono text-xs text-brand-ink"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="features" className="bg-white py-20 md:py-28">
        <div className="container px-4 md:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-3xl font-semibold tracking-tight text-brand-ink sm:text-4xl">
              What AIssist actually does
            </h2>
            <p className="mt-4 text-lg text-brand-muted">
              No fluff features. Four things it does well, every day.
            </p>
          </div>
          <div className="mt-14 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(({ icon: Icon, title, description }) => (
              <div key={title} className="flex flex-col items-start">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-ink/5 text-brand-accentDark">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-display text-lg font-semibold text-brand-ink">
                  {title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-brand-muted">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="how-it-works" className="bg-brand-cream py-20 md:py-28">
        <div className="container px-4 md:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="font-display text-3xl font-semibold tracking-tight text-brand-ink sm:text-4xl">
              How it works
            </h2>
          </div>
          <div className="mt-14 grid gap-10 lg:grid-cols-3 lg:gap-12">
            {steps.map(({ step, title, description }) => (
              <div key={step} className="flex flex-col items-start">
                <span className="font-mono text-sm text-brand-accentDark">
                  {step}
                </span>
                <h3 className="mt-3 font-display text-xl font-semibold text-brand-ink">
                  {title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-brand-muted">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <PricingSection />

      <section className="bg-brand-ink py-20 md:py-28">
        <div className="container px-4 text-center md:px-6">
          <h2 className="mx-auto max-w-2xl font-display text-3xl font-semibold tracking-tight text-brand-cream sm:text-4xl">
            Stop guessing what&apos;s left on your plate.
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-lg text-brand-mutedOnInk">
            Create a free account and let AIssist fill in the gaps in your next
            project.
          </p>
          <div className="mt-8 flex justify-center">
            <Link href="/auth/signup">
              <Button
                size="lg"
                className="bg-brand-accent text-brand-ink hover:bg-brand-accentLight"
              >
                Create your free account
              </Button>
            </Link>
          </div>
        </div>
      </section>

      <ScrollToTopButton />
    </>
  );
}
