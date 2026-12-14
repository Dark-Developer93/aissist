import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sendMail = vi.fn();

vi.mock("nodemailer", () => ({
  default: { createTransport: () => ({ sendMail }) },
}));

const {
  AuthEmailDeliveryError,
  deliverAuthEmail,
  resetEmailTransporterForTests,
} = await import("../index");
const { sendRequiredAuthEmail } = await import("../required");

const input = {
  to: "user@example.com",
  templateName: "verifyEmail" as const,
  variables: { name: "Test", url: "https://example.com/verify" },
};

describe("auth email delivery", () => {
  beforeEach(() => {
    vi.stubEnv("EMAIL_SERVER_HOST", "smtp.example.com");
    vi.stubEnv("EMAIL_SERVER_PORT", "465");
    vi.stubEnv("EMAIL_SERVER_USER", "user");
    vi.stubEnv("EMAIL_SERVER_PASSWORD", "pass");
    vi.stubEnv("EMAIL_FROM", "AIssist <noreply@example.com>");
    resetEmailTransporterForTests();
    sendMail.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("does not resolve until SMTP accepts the message", async () => {
    let accept!: () => void;
    sendMail.mockReturnValue(
      new Promise<void>((resolve) => {
        accept = resolve;
      }),
    );

    let done = false;
    const pending = deliverAuthEmail(input).then(() => {
      done = true;
    });

    await vi.waitFor(() => expect(sendMail).toHaveBeenCalledTimes(1));
    expect(done).toBe(false);

    accept();
    await pending;
    expect(done).toBe(true);
    expect(sendMail.mock.calls[0][0]).toMatchObject({
      to: "user@example.com",
      subject: "Verify your email — AIssist",
    });
  });

  it("rethrows SMTP failures instead of failing quietly", async () => {
    sendMail.mockRejectedValue(new Error("535 auth failed"));

    await expect(deliverAuthEmail(input)).rejects.toBeInstanceOf(
      AuthEmailDeliveryError,
    );
  });

  it('turns a failed required email into a "couldn\'t send" API error', async () => {
    sendMail.mockRejectedValue(new Error("timeout"));

    await expect(sendRequiredAuthEmail(input)).rejects.toMatchObject({
      status: "INTERNAL_SERVER_ERROR",
      message: expect.stringContaining("couldn't send"),
    });
  });

  it("lib/auth.ts never sends auth emails fire-and-forget", () => {
    const source = readFileSync(
      fileURLToPath(new URL("../../auth.ts", import.meta.url)),
      "utf8",
    );
    expect(source).not.toMatch(/queueAuthEmail/);
    const calls =
      source.match(/(await\s+)?(sendRequiredAuthEmail|deliverAuthEmail)\(/g) ??
      [];
    expect(calls.length).toBe(3);
    for (const call of calls) expect(call.startsWith("await")).toBe(true);
  });
});
