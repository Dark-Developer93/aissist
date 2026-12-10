"use client";

import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useMemo,
} from "react";
import { useMutation, useQuery } from "convex/react";
import { useTheme } from "next-themes";

import { api } from "@/convex/_generated/api";
import { isNeonDataBackend } from "@/lib/data/backend";
import { DEFAULT_PREFERENCES, type UserPreferences } from "@/lib/preferences";
import {
  useNeonPreferences,
  useUpdatePreferencesMutation,
} from "@/lib/query/hooks";

type PreferencesContextValue = {
  preferences: UserPreferences;
  loading: boolean;
};

const PreferencesContext = createContext<PreferencesContextValue>({
  preferences: DEFAULT_PREFERENCES,
  loading: true,
});

export function usePreferences() {
  return useContext(PreferencesContext);
}

function PreferencesProviderNeon({ children }: { children: ReactNode }) {
  const neonPrefs = useNeonPreferences(true);
  const updateNeon = useUpdatePreferencesMutation();
  const { theme, setTheme } = useTheme();
  const resolved = neonPrefs.data;
  const preferences = resolved ?? DEFAULT_PREFERENCES;
  const loading = neonPrefs.isLoading;

  useEffect(() => {
    if (!resolved) return;
    if (resolved.theme && resolved.theme !== theme) {
      setTheme(resolved.theme);
    }
  }, [resolved, setTheme, theme]);

  useEffect(() => {
    if (!resolved) return;
    if (resolved.timeZone) return;
    const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!browserTz) return;
    updateNeon.mutate({ timeZone: browserTz });
  }, [resolved, updateNeon]);

  const value = useMemo(
    () => ({ preferences, loading }),
    [preferences, loading],
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

function PreferencesProviderConvex({ children }: { children: ReactNode }) {
  const prefs = useQuery(api.preferences.get);
  const update = useMutation(api.preferences.update);
  const { theme, setTheme } = useTheme();
  const resolved = prefs;
  const preferences = resolved ?? DEFAULT_PREFERENCES;
  const loading = prefs === undefined;

  useEffect(() => {
    if (!resolved) return;
    if (resolved.theme && resolved.theme !== theme) {
      setTheme(resolved.theme);
    }
  }, [resolved, setTheme, theme]);

  useEffect(() => {
    if (!resolved) return;
    if (resolved.timeZone) return;
    const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!browserTz) return;
    update({ timeZone: browserTz }).catch(() => undefined);
  }, [resolved, update]);

  const value = useMemo(
    () => ({ preferences, loading }),
    [preferences, loading],
  );

  return (
    <PreferencesContext.Provider value={value}>
      {children}
    </PreferencesContext.Provider>
  );
}

/**
 * Loads preferences (Convex by default, Neon when
 * `NEXT_PUBLIC_DATA_BACKEND=neon`), syncs theme to next-themes, and seeds
 * the browser time zone when none is saved yet.
 *
 * Convex and Neon trees are separate components so Convex hooks are never
 * called without a ConvexProvider (neon mode skips that provider).
 */
export function PreferencesProvider({ children }: { children: ReactNode }) {
  if (isNeonDataBackend()) {
    return <PreferencesProviderNeon>{children}</PreferencesProviderNeon>;
  }
  return <PreferencesProviderConvex>{children}</PreferencesProviderConvex>;
}
