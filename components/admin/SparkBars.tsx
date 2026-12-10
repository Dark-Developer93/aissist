"use client";

export function SparkBars({
  values,
  label,
  formatValue = (n) => String(n),
}: {
  values: { date: string; value: number }[];
  label: string;
  formatValue?: (value: number) => string;
}) {
  const max = Math.max(1, ...values.map((entry) => entry.value));
  return (
    <div className="rounded-xl border border-brand-ink/10 bg-brand-paper p-4 shadow-sm">
      <p className="text-xs font-medium text-brand-muted">{label}</p>
      <div
        className="mt-3 flex h-28 items-end gap-0.5 sm:gap-1"
        role="img"
        aria-label={label}
      >
        {values.map((entry) => (
          <div
            key={entry.date}
            className="group relative flex h-full min-w-0 flex-1 flex-col items-center justify-end"
          >
            <div
              className="w-full rounded-sm bg-brand-accent transition-colors group-hover:bg-brand-accentDark"
              style={{
                height: `${Math.max(entry.value > 0 ? 4 : 0, (entry.value / max) * 100)}%`,
              }}
              title={`${entry.date}: ${formatValue(entry.value)}`}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-brand-muted">
        <span>{values[0]?.date?.slice(5)}</span>
        <span>{values[values.length - 1]?.date?.slice(5)}</span>
      </div>
    </div>
  );
}
