"use client";

import { ArrowRight, Check, Loader2, Trash2, X } from "lucide-react";
import clsx from "clsx";

import { Button } from "@/components/ui/button";
import type { ProposalItem } from "./types";

interface ProposalCardViewProps {
  item: ProposalItem;
  onConfirm: () => void;
  onDismiss: () => void;
}

const STATUS_TEXT: Record<ProposalItem["status"], string> = {
  pending: "Waiting for your confirmation",
  applying: "Applying",
  applied: "Done",
  dismissed: "Dismissed",
  failed: "Not applied",
};

const ProposalCardView = ({
  item,
  onConfirm,
  onDismiss,
}: ProposalCardViewProps) => {
  const { card, status, message } = item;
  const titleId = `proposal-${card.id}`;
  const settled = status === "applied" || status === "dismissed";

  return (
    <section
      aria-labelledby={titleId}
      className={clsx(
        "rounded-xl border bg-brand-paper p-3 shadow-sm transition-opacity",
        card.destructive ? "border-red-200" : "border-brand-ink/10",
        status === "dismissed" && "opacity-60",
      )}
    >
      <div className="flex items-start gap-2">
        {card.destructive ? (
          <Trash2
            aria-hidden
            className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400"
          />
        ) : (
          <ArrowRight
            aria-hidden
            className="mt-0.5 h-4 w-4 shrink-0 text-brand-accentDark"
          />
        )}
        <h4
          id={titleId}
          className="min-w-0 break-words text-sm font-medium text-brand-ink"
        >
          {card.title}
        </h4>
      </div>

      {card.details.length > 0 && (
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
          {card.details.map((detail) => (
            <div key={detail.label} className="contents">
              <dt className="text-brand-muted">{detail.label}</dt>
              <dd className="min-w-0 break-words text-brand-ink">
                {detail.before !== undefined && (
                  <>
                    <span className="text-brand-muted line-through">
                      {detail.before}
                    </span>
                    <span aria-hidden className="px-1 text-brand-muted">
                      →
                    </span>
                    <span className="sr-only"> changes to </span>
                  </>
                )}
                {detail.after}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p
          className={clsx(
            "text-xs",
            status === "failed"
              ? "text-red-700 dark:text-red-300"
              : "text-brand-muted",
          )}
          role={status === "failed" ? "alert" : undefined}
        >
          {status === "applied" && (
            <Check aria-hidden className="mr-1 inline h-3 w-3" />
          )}
          {message ?? STATUS_TEXT[status]}
        </p>
        {!settled && (
          <div className="flex gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-8 px-2 text-brand-muted"
              onClick={onDismiss}
              disabled={status === "applying"}
              aria-label={`Dismiss: ${card.title}`}
            >
              <X aria-hidden className="mr-1 h-3.5 w-3.5" />
              Dismiss
            </Button>
            <Button
              type="button"
              size="sm"
              className={clsx(
                "h-8 px-3",
                card.destructive
                  ? "bg-red-600 text-white hover:bg-red-700"
                  : "bg-brand-ink text-brand-cream hover:bg-brand-ink/90",
              )}
              onClick={onConfirm}
              disabled={status === "applying"}
              aria-label={`Confirm: ${card.title}`}
            >
              {status === "applying" ? (
                <Loader2
                  aria-hidden
                  className="mr-1 h-3.5 w-3.5 animate-spin"
                />
              ) : (
                <Check aria-hidden className="mr-1 h-3.5 w-3.5" />
              )}
              {status === "failed" ? "Retry" : "Confirm"}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
};

export default ProposalCardView;
