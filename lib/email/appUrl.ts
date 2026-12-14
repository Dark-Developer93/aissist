/**
 * Canonical app origin for absolute asset URLs in transactional email.
 * Email clients fetch images over HTTP, so logo references must be absolute
 * (unlike in-app `/brand/...` paths). Mirrors the precedence Better Auth
 * uses for its own base URL (see `lib/auth.ts`'s `appUrl()`), without
 * importing that module — `lib/auth.ts` pulls in the Drizzle/Postgres
 * client, which this module must not depend on.
 */
export function getAppOrigin(): string {
  const raw =
    process.env.BETTER_AUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

/** Absolute URL for the WeMaAd "Hook" lockup PNG used in email footers. */
export function wemaadEmailLogoUrl(): string {
  return `${getAppOrigin()}/brand/wemaad/wemaad-lockup-light.png`;
}

/** Absolute URL for the AIssist "Check-Spark" lockup PNG used in email headers. */
export function aissistEmailLogoUrl(): string {
  return `${getAppOrigin()}/brand/aissist/aissist-lockup-light.png`;
}
