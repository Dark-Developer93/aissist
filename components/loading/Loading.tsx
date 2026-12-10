import { Loader2 } from "lucide-react";

interface LoadingProps {
  title?: string;
  description?: string;
}

const Loading = ({
  title = "Loading your tasks",
  description = "Fetching your list…",
}: LoadingProps) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-1 flex-col items-center justify-center gap-4 py-16"
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-ink/5 text-brand-accentDark">
        <Loader2 className="h-6 w-6 animate-spin" aria-hidden />
      </div>
      <div className="space-y-1 text-center">
        <h2 className="font-display text-lg font-semibold text-brand-ink">
          {title}
        </h2>
        <p className="text-sm text-brand-muted">{description}</p>
      </div>
      <div className="mt-4 w-full max-w-sm space-y-2" aria-hidden>
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-12 animate-pulse rounded-lg bg-brand-ink/5"
            style={{ animationDelay: `${i * 100}ms` }}
          />
        ))}
      </div>
    </div>
  );
};

export default Loading;
