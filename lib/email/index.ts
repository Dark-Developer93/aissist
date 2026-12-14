import { render } from "@react-email/render";
import nodemailer, { type Transporter } from "nodemailer";
import { z } from "zod";

import { parseEmailFrom } from "./from";
import OrgInviteEmail from "./templates/orgInvite";
import ResetPasswordEmail from "./templates/resetPassword";
import VerifyEmail from "./templates/verifyEmail";
import WelcomeEmail from "./templates/welcome";

export type AuthEmailTemplate =
  | "verifyEmail"
  | "resetPassword"
  | "welcome"
  | "orgInvite";

type SendAuthEmailProps = {
  to: string;
  templateName: AuthEmailTemplate;
  variables: {
    name?: string;
    url: string;
    orgName?: string;
    inviterName?: string;
    role?: string;
  };
};

const SUBJECTS: Record<AuthEmailTemplate, string> = {
  verifyEmail: "Verify your email — AIssist",
  resetPassword: "Reset your password — AIssist",
  welcome: "Welcome to AIssist",
  orgInvite: "You're invited to an organization — AIssist",
};

let transporter: Transporter | null = null;

function emailEnv() {
  return {
    host: process.env.EMAIL_SERVER_HOST,
    port: Number(process.env.EMAIL_SERVER_PORT ?? "465"),
    user: process.env.EMAIL_SERVER_USER,
    pass: process.env.EMAIL_SERVER_PASSWORD,
    from: process.env.EMAIL_FROM,
  };
}

/** Lazy SMTP transporter so builds and unit tests don't open sockets. */
export function getEmailTransporter(): Transporter {
  if (transporter) return transporter;
  const env = emailEnv();
  if (!env.host || !env.user || !env.pass || !env.from) {
    throw new Error(
      "Email is not configured (EMAIL_SERVER_HOST / USER / PASSWORD / EMAIL_FROM)",
    );
  }
  transporter = nodemailer.createTransport({
    host: env.host,
    port: env.port,
    secure: env.port === 465,
    auth: { user: env.user, pass: env.pass },
  });
  return transporter;
}

/** Test-only: clear the lazy SMTP singleton between cases. */
export function resetEmailTransporterForTests(): void {
  transporter = null;
}

async function renderTemplate(
  templateName: AuthEmailTemplate,
  variables: {
    name?: string;
    url: string;
    orgName?: string;
    inviterName?: string;
    role?: string;
  },
): Promise<string> {
  switch (templateName) {
    case "verifyEmail":
      return render(VerifyEmail(variables));
    case "resetPassword":
      return render(ResetPasswordEmail(variables));
    case "welcome":
      return render(WelcomeEmail(variables));
    case "orgInvite":
      return render(
        OrgInviteEmail({
          name: variables.name,
          url: variables.url,
          orgName: variables.orgName || "an organization",
          inviterName: variables.inviterName,
          role: variables.role || "member",
        }),
      );
    default: {
      const exhaustive: never = templateName;
      throw new Error(`Unknown email template: ${exhaustive}`);
    }
  }
}

export async function sendAuthEmail({
  to,
  templateName,
  variables,
}: SendAuthEmailProps): Promise<void> {
  z.string().email().parse(to);
  const html = await renderTemplate(templateName, variables);
  const from = process.env.EMAIL_FROM;
  if (!from) {
    throw new Error("EMAIL_FROM is not set");
  }
  await getEmailTransporter().sendMail({
    // EMAIL_FROM may already be `Name <addr>`; parse so we don't nest names.
    from: parseEmailFrom(from),
    to,
    subject: SUBJECTS[templateName],
    html,
  });
}

/** Thrown when SMTP rejects or never accepts an auth email. */
export class AuthEmailDeliveryError extends Error {
  readonly template: AuthEmailTemplate;

  constructor(template: AuthEmailTemplate, cause: unknown) {
    super("We couldn't send the email. Please try again in a few minutes.");
    this.name = "AuthEmailDeliveryError";
    this.template = template;
    this.cause = cause;
  }
}

/**
 * Sends an auth email and waits until the SMTP server accepts it.
 *
 * This must be awaited: on Vercel the function can be frozen as soon as the
 * response is returned, so a fire-and-forget send may never reach Gmail.
 * Failures are logged and rethrown as `AuthEmailDeliveryError`.
 */
export async function deliverAuthEmail(
  props: SendAuthEmailProps,
): Promise<void> {
  try {
    await sendAuthEmail(props);
  } catch (error) {
    // eslint-disable-next-line no-console -- surface SMTP failures in Vercel logs
    console.error("Failed to send auth email", {
      template: props.templateName,
      error: error instanceof Error ? error.message : error,
    });
    throw new AuthEmailDeliveryError(props.templateName, error);
  }
}
