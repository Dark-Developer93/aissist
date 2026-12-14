/**
 * Static visual preview of the sidebar AI usage meter for screenshots.
 * Only available when ADMIN_UI_DEMO=1.
 */
export default function UsageMeterPreviewPage() {
  return (
    <div className="mx-auto flex max-w-sm flex-col gap-6 py-10">
      <h1 className="font-display text-xl font-semibold text-brand-ink">
        Usage meter preview
      </h1>
      <div className="w-[240px] space-y-3 rounded-none border border-brand-ink/10 bg-brand-paper p-4">
        <div className="rounded-xl border border-brand-ink/10 bg-brand-cream/80 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-display text-sm font-semibold text-brand-ink">
              AI credits
            </p>
            <span className="text-[11px] font-medium text-brand-muted">
              Details
            </span>
          </div>
          <p className="mt-1.5 text-xs tabular-nums text-brand-ink">
            124 / 200
            <span className="text-brand-muted"> this month</span>
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-brand-ink/10">
            <div
              className="h-full rounded-full bg-brand-accentDark"
              style={{ width: "62%" }}
            />
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-brand-muted">
            Resets January 1, 2027.
          </p>
          <p className="mt-1.5 text-[11px] tabular-nums leading-relaxed text-brand-muted">
            9 free AI requests left today (resets Dec 15, 12:00 AM)
          </p>
        </div>
        <div className="rounded-xl border border-brand-ink/10 bg-brand-cream/80 p-3">
          <div className="flex items-center justify-between gap-2">
            <p className="font-display text-sm font-semibold text-brand-ink">
              AI credits
            </p>
          </div>
          <p className="mt-1.5 text-xs tabular-nums text-brand-ink">
            200 / 200
            <span className="text-brand-muted"> this month</span>
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-brand-ink/10">
            <div
              className="h-full rounded-full bg-red-600 dark:bg-red-400"
              style={{ width: "100%" }}
            />
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-brand-muted">
            Out of credits. Resets January 1, 2027.
          </p>
        </div>
      </div>
    </div>
  );
}
