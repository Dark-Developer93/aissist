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

/**
 * Loads preferences (Convex by default, Neon when
 * `NEXT_PUBLIC_DATA_BACKEND=neon`), syncs theme to next-themes, and seeds
 * the browser time zone when none is saved yet.
 */
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const neon = isNeonDataBackend();
  const prefs = useQuery(api.preferences.get);
  const update = useMutation(api.preferences.update);
  const neonPrefs = useNeonPreferences(neon);
  const updateNeon = useUpdatePreferencesMutation();
  const { theme, setTheme } = useTheme();

  const resolved = neon ? neonPrefs.data : prefs;
  const preferences = resolved ?? DEFAULT_PREFERENCES;
  const loading = neon ? neonPrefs.isLoading : prefs === undefined;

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
    if (neon) {
      updateNeon.mutate({ timeZone: browserTz });
    } else {
      update({ timeZone: browserTz }).catch(() => undefined);
    }
  }, [resolved, update, neon, updateNeon]);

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
