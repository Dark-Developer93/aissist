import { describe, expect, it } from "vitest";
import { render } from "@react-email/render";

import OrgInviteEmail from "../templates/orgInvite";
import ResetPasswordEmail from "../templates/resetPassword";
import VerifyEmail from "../templates/verifyEmail";
import WelcomeEmail from "../templates/welcome";

describe("auth email templates", () => {
  it("renders verify, reset, and welcome with brand colors", async () => {
    const verify = await render(
      VerifyEmail({ name: "Abdullah", url: "https://example.com/verify" }),
    );
    const reset = await render(
      ResetPasswordEmail({ url: "https://example.com/reset" }),
    );
    const welcome = await render(
      WelcomeEmail({ name: "Abdullah", url: "https://example.com/" }),
    );

    expect(verify).toContain("Confirm your email");
    expect(verify).toContain("#19140F");
    expect(verify).toContain("#EEA02B");
    expect(reset).toContain("Reset your password");
    expect(welcome).toContain("Welcome to AIssist");
    expect(welcome).toContain("#FAF6EE");
  });

  it("includes the WeMaAd byline logo as an absolute PNG URL", async () => {
    const verify = await render(
      VerifyEmail({ name: "Abdullah", url: "https://example.com/verify" }),
    );

    expect(verify).toContain("/brand/wemaad/wemaad-lockup-light.png");
    expect(verify).toContain('alt="WeMaAd"');
  });

  it("renders org invite email with accept CTA", async () => {
    const invite = await render(
      OrgInviteEmail({
        name: "Abdullah",
        orgName: "Acme",
        inviterName: "Sam",
        role: "member",
        url: "https://example.com/invite/token",
      }),
    );
    expect(invite).toMatch(/You(&#x27;|')re invited/);
    expect(invite).toContain("Acme");
    expect(invite).toContain("Accept invite");
  });

  it("includes the AIssist header logo as an absolute PNG URL", async () => {
    const verify = await render(
      VerifyEmail({ name: "Abdullah", url: "https://example.com/verify" }),
    );

    expect(verify).toContain("/brand/aissist/aissist-lockup-light.png");
    expect(verify).toContain('alt="AIssist"');
  });
});
