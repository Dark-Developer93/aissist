/**
 * Parse EMAIL_FROM for Nodemailer.
 * Accepts either a bare address (`aissist@wemaad.net`) or the common
 * `Name <address@host>` form. Passing the full string as `address` while also
 * setting `name` produces a malformed header like
 * `AIssist <"aissist  aissist"@wemaad.net>`.
 */
export type ParsedEmailFrom = {
  name?: string;
  address: string;
};

const NAMED_FROM =
  /^\s*(?:"([^"]+)"|([^<]*?))?\s*<\s*([^>]+)\s*>\s*$/;

export function parseEmailFrom(raw: string): ParsedEmailFrom {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error("EMAIL_FROM is empty");
  }

  const named = NAMED_FROM.exec(trimmed);
  if (named) {
    const name = (named[1] ?? named[2] ?? "").trim();
    const address = named[3].trim();
    if (!address) {
      throw new Error("EMAIL_FROM has an empty address");
    }
    return name ? { name, address } : { address };
  }

  return { address: trimmed };
}
