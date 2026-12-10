const ONBOARDING_PATH = "/loggedin/start";

/**
 * Ensure email-verification links send the user to onboarding after confirm,
 * even when Better Auth defaulted callbackURL to `/`.
 */
export function withOnboardingCallback(url: string): string {
  try {
    const parsed = new URL(url);
    const current = parsed.searchParams.get("callbackURL") || "/";
    if (
      current === "/" ||
      current === "/loggedin" ||
      current === "" ||
      current === "/loggedin/"
    ) {
      parsed.searchParams.set("callbackURL", ONBOARDING_PATH);
    }
    return parsed.toString();
  } catch {
    return url;
  }
}

export { ONBOARDING_PATH };
