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
function LandingRedirectView({
  defaultLandingPage,
}: {
  defaultLandingPage: "inbox" | "today" | undefined;
}) {
  const router = useRouter();
  const redirected = useRef(false);

  useEffect(() => {
    if (!defaultLandingPage || redirected.current) return;
    redirected.current = true;
    const target =
      defaultLandingPage === "today" ? "/loggedin/today" : "/loggedin";
    router.replace(target);
  }, [defaultLandingPage, router]);

  return (
    <p role="status" className="text-sm text-brand-muted">
      Taking you to your workspace…
    </p>
  );
}

function LandingRedirectConvex() {
  const prefs = useQuery(api.preferences.get);
  return (
    <LandingRedirectView defaultLandingPage={prefs?.defaultLandingPage} />
  );
}

function LandingRedirectNeon() {
  const neonPrefs = useNeonPreferences();
  return (
    <LandingRedirectView
      defaultLandingPage={neonPrefs.data?.defaultLandingPage}
    />
  );
}

export default function LandingRedirect() {
  if (isNeonDataBackend()) return <LandingRedirectNeon />;
  return <LandingRedirectConvex />;
}
