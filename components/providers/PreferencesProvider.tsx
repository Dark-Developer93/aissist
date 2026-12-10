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
import {
  DEFAULT_PREFERENCES,
  type UserPreferences,
} from "@/convex/lib/preferences";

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
 * Loads Convex preferences for the signed-in user, syncs theme to next-themes,
 * and seeds the browser time zone when none is saved yet.
 */
export function PreferencesProvider({ children }: { children: ReactNode }) {
  const prefs = useQuery(api.preferences.get);
  const update = useMutation(api.preferences.update);
  const { theme, setTheme } = useTheme();

  const preferences = prefs ?? DEFAULT_PREFERENCES;
  const loading = prefs === undefined;

  useEffect(() => {
    if (!prefs) return;
    if (prefs.theme && prefs.theme !== theme) {
      setTheme(prefs.theme);
    }
  }, [prefs, setTheme, theme]);

  useEffect(() => {
    if (!prefs) return;
    if (prefs.timeZone) return;
    const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!browserTz) return;
    update({ timeZone: browserTz }).catch(() => undefined);
  }, [prefs, update]);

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
