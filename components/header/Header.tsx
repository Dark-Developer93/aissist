"use client";

import { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import Logo from "@/components/brand/Logo";

const sectionNav = [
  { id: "features", label: "Features" },
  { id: "how-it-works", label: "How it works" },
] as const;

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const scrollToSection = (id: string) => {
    setIsMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <>
      <header className="sticky top-0 z-40 flex h-16 items-center border-b border-brand-ink/10 bg-brand-cream/95 px-4 backdrop-blur lg:px-6">
        <Link href="/" className="flex items-center">
          <Logo />
        </Link>
        <nav className="ml-auto flex items-center gap-1 sm:gap-2">
          {sectionNav.map(({ id, label }) => (
            <Button
              key={id}
              variant="ghost"
              className="hidden text-brand-ink hover:bg-brand-ink/5 hover:text-brand-ink md:flex"
              onClick={() => scrollToSection(id)}
            >
              {label}
            </Button>
          ))}
          <Link href="/pricing" className="hidden md:flex">
            <Button
              variant="ghost"
              className="text-brand-ink hover:bg-brand-ink/5 hover:text-brand-ink"
            >
              Pricing
            </Button>
          </Link>
          <Link href="/auth/login" className="hidden md:flex">
            <Button
              variant="ghost"
              className="text-brand-ink hover:bg-brand-ink/5 hover:text-brand-ink"
            >
              Sign in
            </Button>
          </Link>
          <Link href="/auth/signup" className="hidden md:flex">
            <Button className="bg-brand-ink text-brand-cream hover:bg-brand-ink/90">
              Get started
            </Button>
          </Link>
          <Button
            variant="outline"
            size="icon"
            className="border-brand-ink/15 md:hidden"
            aria-label={isMenuOpen ? "Close menu" : "Open menu"}
            aria-expanded={isMenuOpen}
            onClick={() => setIsMenuOpen((open) => !open)}
          >
            {isMenuOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </Button>
        </nav>
      </header>
      {isMenuOpen && (
        <div className="border-b border-brand-ink/10 bg-brand-cream md:hidden">
          <nav className="flex flex-col items-stretch gap-1 p-4">
            {sectionNav.map(({ id, label }) => (
              <Button
                key={id}
                variant="ghost"
                className="justify-start text-brand-ink hover:bg-brand-ink/5"
                onClick={() => scrollToSection(id)}
              >
                {label}
              </Button>
            ))}
            <Link href="/pricing" onClick={() => setIsMenuOpen(false)}>
              <Button
                variant="ghost"
                className="w-full justify-start text-brand-ink hover:bg-brand-ink/5"
              >
                Pricing
              </Button>
            </Link>
            <Link href="/auth/login" onClick={() => setIsMenuOpen(false)}>
              <Button
                variant="ghost"
                className="w-full justify-start text-brand-ink hover:bg-brand-ink/5"
              >
                Sign in
              </Button>
            </Link>
            <Link href="/auth/signup" onClick={() => setIsMenuOpen(false)}>
              <Button className="w-full bg-brand-ink text-brand-cream hover:bg-brand-ink/90">
                Get started
              </Button>
            </Link>
          </nav>
        </div>
      )}
    </>
  );
}
