"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import { isNeonDataBackend } from "@/lib/data/backend";
import { useNeonPreferences } from "@/lib/query/hooks";

/**
 * After sign-in we land on /loggedin/start, then send the user to
 * Inbox or Today based on their saved preference.
 */
export default function LandingRedirect() {
  const router = useRouter();
  const neon = isNeonDataBackend();
  const prefs = useQuery(api.preferences.get);
  const neonPrefs = useNeonPreferences(neon);
  const resolved = neon ? neonPrefs.data : prefs;
  const redirected = useRef(false);

  useEffect(() => {
    if (!resolved || redirected.current) return;
    redirected.current = true;
    const target =
      resolved.defaultLandingPage === "today" ? "/loggedin/today" : "/loggedin";
    router.replace(target);
  }, [resolved, router]);

  return (
    <p role="status" className="text-sm text-brand-muted">
      Taking you to your workspace…
    </p>
  );
}
