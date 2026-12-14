"use client";

import { useState } from "react";
import { CalendarCheck, Loader2, ListOrdered } from "lucide-react";
import { useAction, useMutation } from "convex/react";

import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { isNeonDataBackend } from "@/lib/data/backend";
import { neonApi } from "@/lib/query/api-client";
import { getPriorityLabel } from "@/utils";

interface PlanItem {
  id: string;
  title: string;
  priority: number;
  reason: string;
  projectName?: string;
}

interface PlanResult {
  items: PlanItem[];
  summary: string;
  aiNote: string | null;
}

function PlanMyDayView({
  loading,
  accepting,
  plan,
  onRun,
  onAccept,
  onDismiss,
}: {
  loading: boolean;
  accepting: boolean;
  plan: PlanResult | null;
  onRun: () => void;
  onAccept: () => void;
  onDismiss: () => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRun}
          disabled={loading}
          className="gap-2 border-brand-ink/15 bg-brand-paper hover:bg-brand-ink/5"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ListOrdered className="h-4 w-4 text-brand-accentDark" />
          )}
          Plan my day
        </Button>
        {plan && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onDismiss}
            className="text-brand-muted hover:text-brand-ink"
          >
            Dismiss
          </Button>
        )}
      </div>

      {plan && plan.items.length > 0 && (
        <div className="space-y-3 rounded-xl border border-brand-ink/10 bg-brand-paper p-4 shadow-soft">
          <div>
            <p className="font-display text-sm font-semibold text-brand-ink">
              {plan.summary}
            </p>
            {plan.aiNote && (
              <p className="mt-1 text-xs text-brand-muted">{plan.aiNote}</p>
            )}
          </div>
          <ol className="space-y-2">
            {plan.items.map((item, index) => (
              <li
                key={item.id}
                className="flex gap-3 border-b border-brand-ink/5 pb-2 text-sm last:border-0 last:pb-0"
              >
                <span className="w-5 shrink-0 pt-0.5 font-mono text-xs text-brand-muted">
                  {index + 1}.
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-brand-ink">
                    {item.title}
                  </p>
                  <p className="text-xs text-brand-muted">
                    {getPriorityLabel(item.priority)}
                    {item.projectName ? ` · ${item.projectName}` : ""}
                    {" · "}
                    {item.reason}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              className="gap-2 bg-brand-accent text-brand-ink hover:bg-brand-accentLight"
              onClick={onAccept}
              disabled={accepting}
            >
              {accepting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CalendarCheck className="h-4 w-4" />
              )}
              Accept plan
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function PlanMyDayConvex() {
  const { toast } = useToast();
  const propose = useAction(api.smart.planDay.propose);
  const accept = useMutation(api.smart.planDay.accept);
  const [loading, setLoading] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [plan, setPlan] = useState<PlanResult | null>(null);

  const run = async () => {
    setLoading(true);
    try {
      const result = await propose({
        tzOffsetMinutes: new Date().getTimezoneOffset(),
        limit: 8,
        useAi: true,
      });
      setPlan({
        items: result.items,
        summary: result.summary,
        aiNote: result.aiNote,
      });
      if (result.items.length === 0) {
        toast({ title: "No open tasks to plan", duration: 3000 });
      }
    } catch {
      toast({
        title: "Couldn't plan your day. Try again shortly.",
        duration: 4000,
      });
    } finally {
      setLoading(false);
    }
  };

  const onAccept = async () => {
    if (!plan?.items.length) return;
    setAccepting(true);
    try {
      const { updated } = await accept({
        taskIds: plan.items.map((item) => item.id),
        tzOffsetMinutes: new Date().getTimezoneOffset(),
      });
      toast({
        title: `Scheduled ${updated} task${updated === 1 ? "" : "s"} for today`,
        duration: 3000,
      });
      setPlan(null);
    } catch {
      toast({
        title: "Couldn't apply the plan",
        duration: 3000,
      });
    } finally {
      setAccepting(false);
    }
  };

  return (
    <PlanMyDayView
      loading={loading}
      accepting={accepting}
      plan={plan}
      onRun={run}
      onAccept={onAccept}
      onDismiss={() => setPlan(null)}
    />
  );
}

function PlanMyDayNeon() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [plan, setPlan] = useState<PlanResult | null>(null);

  const run = async () => {
    setLoading(true);
    try {
      const result = (await neonApi.ai.planDay({
        tzOffsetMinutes: new Date().getTimezoneOffset(),
        limit: 8,
        useAi: true,
      })) as PlanResult;
      setPlan({
        items: result.items,
        summary: result.summary,
        aiNote: result.aiNote,
      });
      if (result.items.length === 0) {
        toast({ title: "No open tasks to plan", duration: 3000 });
      }
    } catch (error) {
      toast({
        title:
          error instanceof Error
            ? error.message
            : "Couldn't plan your day. Try again shortly.",
        duration: 4000,
      });
    } finally {
      setLoading(false);
    }
  };

  const onAccept = async () => {
    if (!plan?.items.length) return;
    setAccepting(true);
    try {
      await neonApi.ai.acceptPlan(plan.items.map((item) => item.id));
      toast({
        title: `Scheduled ${plan.items.length} task${plan.items.length === 1 ? "" : "s"} for today`,
        duration: 3000,
      });
      setPlan(null);
    } catch {
      toast({
        title: "Couldn't apply the plan",
        duration: 3000,
      });
    } finally {
      setAccepting(false);
    }
  };

  return (
    <PlanMyDayView
      loading={loading}
      accepting={accepting}
      plan={plan}
      onRun={run}
      onAccept={onAccept}
      onDismiss={() => setPlan(null)}
    />
  );
}

export default function PlanMyDay() {
  if (isNeonDataBackend()) return <PlanMyDayNeon />;
  return <PlanMyDayConvex />;
}
