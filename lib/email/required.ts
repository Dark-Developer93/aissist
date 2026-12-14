import { APIError } from "better-auth/api";

import { deliverAuthEmail, type AuthEmailTemplate } from "./index";

type AuthEmailInput = {
  to: string;
  templateName: AuthEmailTemplate;
  variables: { name?: string; url: string };
};

/**
 * Awaits the SMTP send so Vercel can't freeze the function before Gmail
 * accepts the message. A failure becomes an API error, so the Resend button
 * shows "couldn't send" instead of a false "sent".
 */
export async function sendRequiredAuthEmail(
  input: AuthEmailInput,
): Promise<void> {
  try {
    await deliverAuthEmail(input);
  } catch (error) {
    throw new APIError("INTERNAL_SERVER_ERROR", {
      message:
        error instanceof Error
          ? error.message
          : "We couldn't send the email. Please try again in a few minutes.",
    });
  }
}
