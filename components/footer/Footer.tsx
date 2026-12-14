import Link from "next/link";

import Logo from "@/components/brand/Logo";
import { WeMaAdMark } from "@/components/brand/WeMaAdMark";

export default function Footer() {
  return (
    <footer className="border-t border-brand-ink/10 bg-brand-cream">
      <div className="container flex flex-col items-center gap-4 px-4 py-8 sm:flex-row sm:justify-between md:px-6">
        <div className="flex flex-col items-center gap-2 sm:items-start">
          <Logo />
          <p className="text-xs text-brand-muted">
            © {new Date().getFullYear()} AIssist. All rights reserved.
          </p>
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-brand-muted/80">
            <span>by</span>
            {/* Marketing pages are force-light, so always render the light lockup. */}
            <WeMaAdMark surface="light" height={20} />
          </div>
        </div>
        <nav className="flex gap-6">
          <Link
            className="text-xs text-brand-muted underline-offset-4 hover:text-brand-ink hover:underline"
            href="/pricing"
          >
            Pricing
          </Link>
          <Link
            className="text-xs text-brand-muted underline-offset-4 hover:text-brand-ink hover:underline"
            href="/terms"
          >
            Terms of Service
          </Link>
          <Link
            className="text-xs text-brand-muted underline-offset-4 hover:text-brand-ink hover:underline"
            href="/privacy"
          >
            Privacy
          </Link>
        </nav>
      </div>
    </footer>
  );
}
