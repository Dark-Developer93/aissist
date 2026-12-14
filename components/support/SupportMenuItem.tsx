"use client";

import { useState } from "react";
import { Check, Copy, LifeBuoy, Mail } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { WeMaAdMark } from "@/components/brand/WeMaAdMark";
import { useToast } from "@/hooks/use-toast";

export const SUPPORT_EMAIL = "hello@wemaad.net";
export const SUPPORT_MAILTO = `mailto:${SUPPORT_EMAIL}?subject=aissist%20support`;

/**
 * Profile-menu Support entry that opens a help dialog instead of a missing
 * /support route.
 */
export default function SupportMenuItem() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(SUPPORT_EMAIL);
      setCopied(true);
      toast({ title: "Email copied", duration: 2000 });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({
        title: "Couldn't copy — select the email instead",
        duration: 3000,
      });
    }
  };

  return (
    <>
      <DropdownMenuItem
        className="cursor-pointer gap-2"
        onSelect={(event) => {
          event.preventDefault();
          setOpen(true);
        }}
      >
        <LifeBuoy className="h-4 w-4 text-brand-muted" aria-hidden />
        Support
      </DropdownMenuItem>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="border-brand-ink/10 bg-brand-paper text-brand-ink sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-brand-ink">
              Need help?
            </DialogTitle>
            <DialogDescription className="text-brand-muted">
              <WeMaAdMark
                variant="icon"
                height={14}
                className="mr-1 inline-block rounded-sm align-text-bottom"
              />
              The WeMaAd team is happy to help with aissist. Reach us at the
              email below and we&apos;ll get back to you.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-brand-ink/10 bg-brand-cream/80 px-3 py-2.5">
            <Mail
              className="h-4 w-4 shrink-0 text-brand-accentDark"
              aria-hidden
            />
            <a
              href={SUPPORT_MAILTO}
              className="min-w-0 flex-1 truncate font-mono text-sm text-brand-ink underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
            >
              {SUPPORT_EMAIL}
            </a>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0 gap-1.5 border-brand-ink/15"
              onClick={copyEmail}
              aria-label={`Copy ${SUPPORT_EMAIL}`}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden />
              )}
              {copied ? "Copied" : "Copy"}
            </Button>
          </div>

          <DialogFooter>
            <Button
              type="button"
              className="gap-2 bg-brand-ink text-brand-cream hover:bg-brand-ink/90"
              asChild
            >
              <a href={SUPPORT_MAILTO}>
                <Mail className="h-4 w-4" aria-hidden />
                Email us
              </a>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
