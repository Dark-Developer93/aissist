"use client";

import { useState } from "react";
import Link from "next/link";
import { Building2, Check, ChevronsUpDown, Plus, User } from "lucide-react";

import { useWorkspace } from "@/components/providers/WorkspaceProvider";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { isNeonDataBackend } from "@/lib/data/backend";
import { neonApi } from "@/lib/query/api-client";
import { cn } from "@/lib/utils";

export default function WorkspaceSwitcher() {
  const neon = isNeonDataBackend();
  const { orgId, org, orgs, setOrgId, isLoading, refresh } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);

  if (!neon) return null;

  const label = org ? org.name : "Personal";

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      const { org: created } = await neonApi.orgs.create(name.trim());
      setName("");
      setCreating(false);
      refresh();
      setOrgId(created.id);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create org");
    }
  }

  return (
    <div className="mb-3 px-1">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className="h-auto w-full justify-between gap-2 border-brand-ink/15 bg-brand-paper px-3 py-2 text-left font-normal"
            aria-label="Switch workspace"
          >
            <span className="flex min-w-0 items-center gap-2">
              {org ? (
                <Building2 className="h-4 w-4 shrink-0 text-brand-accentDark" />
              ) : (
                <User className="h-4 w-4 shrink-0 text-brand-accentDark" />
              )}
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-brand-ink">
                  {isLoading ? "Loading…" : label}
                </span>
                <span className="block text-[11px] text-brand-muted">
                  {org ? "Organization" : "Private workspace"}
                </span>
              </span>
            </span>
            <ChevronsUpDown className="h-4 w-4 shrink-0 text-brand-muted" />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="start"
          className="w-[min(100vw-2rem,16rem)] border-brand-ink/10 bg-brand-paper p-2"
        >
          <button
            type="button"
            className={cn(
              "flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm",
              !orgId
                ? "bg-brand-ink text-brand-cream"
                : "text-brand-ink hover:bg-brand-ink/5",
            )}
            onClick={() => {
              setOrgId(null);
              setOpen(false);
            }}
          >
            <User className="h-4 w-4" />
            <span className="flex-1">Personal</span>
            {!orgId ? <Check className="h-4 w-4" /> : null}
          </button>
          {orgs.map((item) => (
            <button
              key={item.id}
              type="button"
              className={cn(
                "flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm",
                orgId === item.id
                  ? "bg-brand-ink text-brand-cream"
                  : "text-brand-ink hover:bg-brand-ink/5",
              )}
              onClick={() => {
                setOrgId(item.id);
                setOpen(false);
              }}
            >
              <Building2 className="h-4 w-4" />
              <span className="min-w-0 flex-1 truncate">{item.name}</span>
              {orgId === item.id ? <Check className="h-4 w-4" /> : null}
            </button>
          ))}
          <div className="my-1 border-t border-brand-ink/10" />
          {org ? (
            <Link
              href={`/loggedin/org/${org.id}`}
              className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-brand-ink hover:bg-brand-ink/5"
              onClick={() => setOpen(false)}
            >
              Manage organization
            </Link>
          ) : null}
          {creating ? (
            <form onSubmit={handleCreate} className="space-y-2 p-1">
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Organization name"
                className="w-full rounded-md border border-brand-ink/15 bg-brand-cream px-2 py-1.5 text-sm text-brand-ink outline-none focus:border-brand-accentDark"
              />
              {error ? (
                <p className="text-xs text-red-600 dark:text-red-400">
                  {error}
                </p>
              ) : null}
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={!name.trim()}>
                  Create
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => setCreating(false)}
                >
                  Cancel
                </Button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-sm text-brand-ink hover:bg-brand-ink/5"
              onClick={() => setCreating(true)}
            >
              <Plus className="h-4 w-4" />
              Create organization
            </button>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}
