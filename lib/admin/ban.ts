/**
 * Whether a ban is currently in force. Permanent bans (no expires) stay
 * active; timed bans expire once `banExpires` is in the past.
 */
export function isBanCurrentlyActive(
  banned: boolean | null | undefined,
  banExpires: Date | string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!banned) return false;
  if (banExpires == null || banExpires === "") return true;
  const expires =
    banExpires instanceof Date ? banExpires : new Date(banExpires);
  if (Number.isNaN(expires.getTime())) return true;
  return expires.getTime() > now.getTime();
}
