import { afterEach, describe, expect, it } from "vitest";

import {
  aissistEmailLogoUrl,
  getAppOrigin,
  wemaadEmailLogoUrl,
} from "./appUrl";

const ORIGINAL_ENV = { ...process.env };

function resetEnv() {
  process.env = { ...ORIGINAL_ENV };
  delete process.env.BETTER_AUTH_URL;
  delete process.env.NEXT_PUBLIC_APP_URL;
}

describe("getAppOrigin", () => {
  afterEach(resetEnv);

  it("prefers BETTER_AUTH_URL over NEXT_PUBLIC_APP_URL", () => {
    resetEnv();
    process.env.BETTER_AUTH_URL = "https://aissist.wemaad.net/";
    process.env.NEXT_PUBLIC_APP_URL = "https://fallback.example.com";
    expect(getAppOrigin()).toBe("https://aissist.wemaad.net");
  });

  it("falls back to NEXT_PUBLIC_APP_URL when BETTER_AUTH_URL is unset", () => {
    resetEnv();
    process.env.NEXT_PUBLIC_APP_URL = "https://aissist.wemaad.net";
    expect(getAppOrigin()).toBe("https://aissist.wemaad.net");
  });

  it("falls back to localhost when neither is set", () => {
    resetEnv();
    expect(getAppOrigin()).toBe("http://localhost:3000");
  });
});

describe("wemaadEmailLogoUrl", () => {
  afterEach(resetEnv);

  it("builds an absolute URL under the app origin", () => {
    resetEnv();
    process.env.NEXT_PUBLIC_APP_URL = "https://aissist.wemaad.net";
    expect(wemaadEmailLogoUrl()).toBe(
      "https://aissist.wemaad.net/brand/wemaad/wemaad-lockup-light.png",
    );
  });
});

describe("aissistEmailLogoUrl", () => {
  afterEach(resetEnv);

  it("builds an absolute URL under the app origin", () => {
    resetEnv();
    process.env.NEXT_PUBLIC_APP_URL = "https://aissist.wemaad.net";
    expect(aissistEmailLogoUrl()).toBe(
      "https://aissist.wemaad.net/brand/aissist/aissist-lockup-light.png",
    );
  });
});
