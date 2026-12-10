/**
 * ADMIN_EMAILS bootstrap helpers.
 *
 * Promotion is driven only by the env var (comma-separated). Documented
 * examples in `.env.example` include eng.abdullahhasan2016@gmail.com and
 * abdullah@wemaad.net — those are not hard-coded defaults.
 */

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Parses ADMIN_EMAILS; empty or unset means nobody is auto-promoted. */
export function parseAdminEmails(envValue: string | undefined): string[] {
  const fromEnv = (envValue ?? "")
    .split(",")
    .map(normalizeEmail)
    .filter((email) => email.length > 0);
  return [...new Set(fromEnv)];
}

/** True when the email is listed in ADMIN_EMAILS. */
export function isBootstrapAdminEmail(
  email: string | null | undefined,
  envValue: string | undefined = process.env.ADMIN_EMAILS,
): boolean {
  if (typeof email !== "string") return false;
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  return parseAdminEmails(envValue).includes(normalized);
}
