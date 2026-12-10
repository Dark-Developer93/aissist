"use client";

import Image from "next/image";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useSession } from "next-auth/react";
import { useMutation, useQuery } from "convex/react";
import { useTheme } from "next-themes";
import { Download, Loader2, LogOut } from "lucide-react";

import { signOutAction } from "@/app/actions/auth-action";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/convex/_generated/api";
import { isNeonDataBackend } from "@/lib/data/backend";
import {
  DEFAULT_PREFERENCES,
  type DefaultLandingPage,
  type ThemePreference,
  type WeekStartDay,
} from "@/lib/preferences";
import {
  useNeonExport,
  useNeonPreferences,
  useUpdatePreferencesMutation,
} from "@/lib/query/hooks";

const WEEK_DAYS: { value: string; label: string }[] = [
  { value: "0", label: "Sunday" },
  { value: "1", label: "Monday" },
  { value: "2", label: "Tuesday" },
  { value: "3", label: "Wednesday" },
  { value: "4", label: "Thursday" },
  { value: "5", label: "Friday" },
  { value: "6", label: "Saturday" },
];

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="surface-paper space-y-4 p-5 sm:p-6">
      <div className="space-y-1">
        <h2 className="font-display text-lg font-semibold text-brand-ink">
          {title}
        </h2>
        {description ? (
          <p className="text-sm text-brand-muted">{description}</p>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function SettingRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0 space-y-0.5">
        <Label className="text-brand-ink">{label}</Label>
        {hint ? <p className="text-xs text-brand-muted">{hint}</p> : null}
      </div>
      <div className="w-full shrink-0 sm:w-56">{children}</div>
    </div>
  );
}

export default function SettingsView() {
  const { data: session } = useSession();
  const { toast } = useToast();
  const { setTheme } = useTheme();
  const neon = isNeonDataBackend();
  const prefs = useQuery(api.preferences.get);
  const update = useMutation(api.preferences.update);
  const exportPayload = useQuery(api.preferences.exportData);
  const neonPrefs = useNeonPreferences(neon);
  const updateNeon = useUpdatePreferencesMutation();
  const neonExport = useNeonExport(neon);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [browserTz, setBrowserTz] = useState("UTC");

  useEffect(() => {
    setBrowserTz(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
  }, []);

  const resolvedPrefs = neon ? neonPrefs.data : prefs;
  const preferences = resolvedPrefs ?? DEFAULT_PREFERENCES;
  const loading = neon ? neonPrefs.isLoading : prefs === undefined;
  const exportData = neon ? neonExport.data : exportPayload;

  const timeZones = useMemo(() => {
    const supported =
      typeof Intl !== "undefined" && "supportedValuesOf" in Intl
        ? (
            Intl as typeof Intl & {
              supportedValuesOf: (k: string) => string[];
            }
          ).supportedValuesOf("timeZone")
        : [];
    const list = supported.length > 0 ? supported : [browserTz, "UTC"];
    if (preferences.timeZone && !list.includes(preferences.timeZone)) {
      return [preferences.timeZone, ...list];
    }
    return list;
  }, [browserTz, preferences.timeZone]);

  const patch = async (
    next: Partial<{
      theme: ThemePreference;
      weekStartDay: WeekStartDay;
      timeZone: string;
      defaultLandingPage: DefaultLandingPage;
      autoSuggestOnNewTasks: boolean;
      duplicateDetection: boolean;
    }>,
  ) => {
    setSaving(true);
    try {
      if (neon) {
        await updateNeon.mutateAsync(next);
      } else {
        await update(next);
      }
      if (next.theme) {
        setTheme(next.theme);
      }
    } catch {
      toast({
        title: "Couldn't save preferences",
        duration: 3000,
      });
    } finally {
      setSaving(false);
    }
  };

  const downloadExport = () => {
    if (!exportData) {
      toast({ title: "Export isn't ready yet", duration: 2500 });
      return;
    }
    setExporting(true);
    try {
      const blob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      const stamp = new Date().toISOString().slice(0, 10);
      anchor.href = url;
      anchor.download = `aissist-export-${stamp}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      toast({ title: "Export downloaded", duration: 2500 });
    } finally {
      setExporting(false);
    }
  };

  const name = session?.user?.name ?? "—";
  const email = session?.user?.email ?? "—";
  const imageUrl = session?.user?.image;

  if (loading) {
    return (
      <p
        role="status"
        className="flex items-center gap-2 text-sm text-brand-muted"
      >
        <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
        Loading settings…
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Account"
        title="Settings"
        description="Profile, preferences, AI helpers, and data export."
      />

      <Section title="Profile" description="From your Google account.">
        <div className="flex items-center gap-4">
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt=""
              width={56}
              height={56}
              className="rounded-full ring-1 ring-brand-ink/10"
            />
          ) : (
            <span
              aria-hidden
              className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-ink font-display text-lg font-semibold text-brand-accent"
            >
              {name.charAt(0).toUpperCase()}
            </span>
          )}
          <div className="min-w-0 space-y-1">
            <p className="truncate font-medium text-brand-ink">{name}</p>
            <p className="truncate text-sm text-brand-muted">{email}</p>
            <p className="text-xs text-brand-muted">Read-only</p>
          </div>
        </div>
      </Section>

      <Section
        title="Preferences"
        description="Saved to your account and applied across devices."
      >
        <div className="space-y-5">
          <SettingRow label="Theme" hint="Light, dark, or match the system.">
            <Select
              value={preferences.theme}
              onValueChange={async (value) => {
                await patch({ theme: value as ThemePreference });
              }}
              disabled={saving}
            >
              <SelectTrigger className="border-brand-ink/15 bg-brand-paper">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="light">Light</SelectItem>
                <SelectItem value="dark">Dark</SelectItem>
                <SelectItem value="system">System</SelectItem>
              </SelectContent>
            </Select>
          </SettingRow>

          <SettingRow label="Week starts on" hint="Used by the task calendar.">
            <Select
              value={String(preferences.weekStartDay)}
              onValueChange={async (value) => {
                await patch({
                  weekStartDay: Number(value) as WeekStartDay,
                });
              }}
              disabled={saving}
            >
              <SelectTrigger className="border-brand-ink/15 bg-brand-paper">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WEEK_DAYS.map((day) => (
                  <SelectItem key={day.value} value={day.value}>
                    {day.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingRow>

          <SettingRow
            label="Time zone"
            hint="Defaults to your browser’s time zone."
          >
            <Select
              value={preferences.timeZone || browserTz}
              onValueChange={async (value) => {
                await patch({ timeZone: value });
              }}
              disabled={saving}
            >
              <SelectTrigger className="border-brand-ink/15 bg-brand-paper">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                {timeZones.map((tz) => (
                  <SelectItem key={tz} value={tz}>
                    {tz}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </SettingRow>

          <SettingRow
            label="Default landing page"
            hint="Where you go after signing in."
          >
            <Select
              value={preferences.defaultLandingPage}
              onValueChange={async (value) => {
                await patch({
                  defaultLandingPage: value as DefaultLandingPage,
                });
              }}
              disabled={saving}
            >
              <SelectTrigger className="border-brand-ink/15 bg-brand-paper">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="inbox">Inbox</SelectItem>
                <SelectItem value="today">Today</SelectItem>
              </SelectContent>
            </Select>
          </SettingRow>
        </div>
      </Section>

      <Section
        title="AI"
        description="Control smart helpers when adding tasks."
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <Label htmlFor="auto-suggest" className="text-brand-ink">
                Smart add & auto-suggest
              </Label>
              <p className="text-xs text-brand-muted">
                Parse natural language on Enter/submit (date, time, priority)
                and suggest project, label, and priority from similar tasks.
              </p>
            </div>
            <Switch
              id="auto-suggest"
              checked={preferences.autoSuggestOnNewTasks}
              disabled={saving}
              onCheckedChange={async (checked) => {
                await patch({ autoSuggestOnNewTasks: checked });
              }}
            />
          </div>
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <Label htmlFor="duplicate-detection" className="text-brand-ink">
                Duplicate detection
              </Label>
              <p className="text-xs text-brand-muted">
                Warn when a new task looks like one you already have.
              </p>
            </div>
            <Switch
              id="duplicate-detection"
              checked={preferences.duplicateDetection}
              disabled={saving}
              onCheckedChange={async (checked) => {
                await patch({ duplicateDetection: checked });
              }}
            />
          </div>
        </div>
      </Section>

      <Section
        title="Data"
        description="Download your tasks, projects, and labels as JSON."
      >
        <Button
          type="button"
          variant="outline"
          className="gap-2 border-brand-ink/15"
          onClick={downloadExport}
          disabled={exporting || exportPayload === undefined}
        >
          {exporting || exportPayload === undefined ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          Export my data
        </Button>
      </Section>

      <Section title="Account">
        <form action={signOutAction}>
          <Button
            type="submit"
            variant="outline"
            className="gap-2 border-brand-ink/15"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </Button>
        </form>
      </Section>
    </div>
  );
}
