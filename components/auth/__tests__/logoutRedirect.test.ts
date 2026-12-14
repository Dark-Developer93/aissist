import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const root = (path: string) =>
  fileURLToPath(new URL(`../../../${path}`, import.meta.url));

const LOGOUT_FILES = [
  "components/settings/SettingsView.tsx",
  "components/user-profile/UserProfile.tsx",
];

describe("logout redirect", () => {
  it("sends users to a sign-in page that exists", () => {
    expect(existsSync(root("app/auth/login/page.tsx"))).toBe(true);
    LOGOUT_FILES.forEach((file) => {
      const source = readFileSync(root(file), "utf8");
      expect(source).not.toContain('"/auth/signin"');
      expect(source).toContain('router.push("/auth/login")');
    });
  });
});
