// Admins are signed-in users whose email is on an allowlist. The default
// list is in code, so it works without any environment variable. The
// optional ADMIN_EMAILS Convex env var (comma separated) replaces it.

export const DEFAULT_ADMIN_EMAILS: readonly string[] = [
  "eng.abdullahhasan2016@gmail.com",
];

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Parses ADMIN_EMAILS; empty or unset means "use the default list". */
export function parseAdminEmails(envValue: string | undefined): string[] {
  const fromEnv = (envValue ?? "")
    .split(",")
    .map(normalizeEmail)
    .filter((email) => email.length > 0);
  return fromEnv.length > 0
    ? [...new Set(fromEnv)]
    : DEFAULT_ADMIN_EMAILS.map(normalizeEmail);
}

/** True only when there is an email and it is on the allowlist. */
export function isAdminEmail(
  email: string | null | undefined,
  envValue: string | undefined = process.env.ADMIN_EMAILS,
): boolean {
  if (typeof email !== "string") return false;
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  return parseAdminEmails(envValue).includes(normalized);
}
