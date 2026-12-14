"use client";

import { useQuery } from "@tanstack/react-query";
import { UserRound } from "lucide-react";

import { useWorkspace } from "@/components/providers/WorkspaceProvider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { neonApi } from "@/lib/query/api-client";
import { queryKeys } from "@/lib/query/keys";

/** Compact assignee control for org workspaces. */
export default function AssigneePicker({
  value,
  onChange,
}: {
  value: string | null | undefined;
  onChange: (assigneeId: string | null) => void;
}) {
  const { orgId } = useWorkspace();
  const membersQuery = useQuery({
    queryKey: queryKeys.orgs.members(orgId ?? ""),
    queryFn: async () => (await neonApi.orgs.members(orgId!)).members,
    enabled: Boolean(orgId),
  });

  if (!orgId) return null;

  return (
    <div className="flex items-center gap-2 px-1 py-2 text-sm">
      <UserRound className="h-3.5 w-3.5 text-brand-muted" aria-hidden />
      <span className="w-16 shrink-0 text-brand-muted">Assignee</span>
      <Select
        value={value || "__none__"}
        onValueChange={(next) => onChange(next === "__none__" ? null : next)}
      >
        <SelectTrigger className="h-8 border-brand-ink/15 bg-brand-paper">
          <SelectValue placeholder="Unassigned" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__none__">Unassigned</SelectItem>
          {(membersQuery.data ?? []).map((member) => (
            <SelectItem key={member.userId} value={member.userId}>
              {member.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
