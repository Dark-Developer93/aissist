"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5">
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.81Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.94-2.92l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.29 14.28a7.2 7.2 0 0 1 0-4.56v-3.1H1.28a12 12 0 0 0 0 10.76l4.01-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.77c1.76 0 3.34.61 4.59 1.8l3.44-3.44A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.28 6.62l4.01 3.1C6.23 6.88 8.88 4.77 12 4.77Z"
      />
    </svg>
  );
}

/** Better Auth Google OAuth (new redirect: /api/auth/callback/google). */
export function GoogleAuthButton({
  label,
  callbackURL = "/loggedin/start",
}: {
  label: string;
  callbackURL?: string;
}) {
  const [pending, setPending] = useState(false);

  const onClick = async () => {
    setPending(true);
    try {
      await authClient.signIn.social({
        provider: "google",
        callbackURL,
      });
    } catch {
      setPending(false);
    }
  };

  return (
    <Button
      type="button"
      size="lg"
      disabled={pending}
      onClick={onClick}
      className="w-full gap-3 bg-brand-ink text-brand-cream hover:bg-brand-ink/90"
    >
      {pending ? (
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
      ) : (
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white">
          <GoogleMark />
        </span>
      )}
      {pending ? "Redirecting to Google" : label}
    </Button>
  );
}
