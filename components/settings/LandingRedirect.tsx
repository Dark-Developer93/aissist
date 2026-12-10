"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";

/**
 * After Google sign-in we land on /loggedin/start, then send the user to
 * Inbox or Today based on their saved preference.
 */
export default function LandingRedirect() {
  const router = useRouter();
  const prefs = useQuery(api.preferences.get);
  const redirected = useRef(false);

  useEffect(() => {
    if (!prefs || redirected.current) return;
    redirected.current = true;
    const target =
      prefs.defaultLandingPage === "today" ? "/loggedin/today" : "/loggedin";
    router.replace(target);
  }, [prefs, router]);

  return (
    <p role="status" className="text-sm text-brand-muted">
      Taking you to your workspace…
    </p>
  );
}
