"use client";

import { useState } from "react";
import { CalendarCheck, Loader2, ListOrdered } from "lucide-react";
import { useAction, useMutation } from "convex/react";

import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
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

export default function PlanMyDay() {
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
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 justify-between">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={run}
          disabled={loading}
          className="gap-2"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <ListOrdered className="h-4 w-4 text-primary" />
          )}
          Plan my day
        </Button>
        {plan && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setPlan(null)}
          >
            Dismiss
          </Button>
        )}
      </div>

      {plan && plan.items.length > 0 && (
        <div className="rounded-xl border border-foreground/15 bg-background p-3 space-y-3">
          <div>
            <p className="text-sm font-medium">{plan.summary}</p>
            {plan.aiNote && (
              <p className="text-xs text-muted-foreground mt-1">
                {plan.aiNote}
              </p>
            )}
          </div>
          <ol className="space-y-2">
            {plan.items.map((item, index) => (
              <li
                key={item.id}
                className="flex gap-3 text-sm border-b border-foreground/5 pb-2 last:border-0"
              >
                <span className="font-mono text-xs text-muted-foreground w-5 shrink-0 pt-0.5">
                  {index + 1}.
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-medium truncate">{item.title}</p>
                  <p className="text-xs text-muted-foreground">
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
              className="gap-2"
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
