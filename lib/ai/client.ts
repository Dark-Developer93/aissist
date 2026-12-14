import {
  AI_ERROR_CODES,
  createEventParser,
  type AiErrorBody,
  type AiErrorCode,
  type CaptureResponse,
  type ChatEvent,
  type ChatRequest,
} from "@/convex/lib/assistant/protocol";
import { isNeonDataBackend } from "@/lib/data/backend";

// Browser side of the AI endpoints. Convex mode uses HTTP actions on the
// .site domain with a JWT; Neon mode uses cookie-auth Next.js routes.

export function convexSiteUrl(): string {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL ?? "";
  return url.replace(/\.cloud\/?$/, ".site");
}

const FRIENDLY_MESSAGES: Record<AiErrorCode, string> = {
  rate_limited: "AI is busy, try again in a minute",
  quota_exceeded:
    "You've used all your AI credits for this month. They'll refresh next month, or ask an admin to change your plan.",
  daily_limit: "Daily free AI limit reached, resets later today",
  unavailable: "Gemini is busy right now. Please try again in a moment.",
  bad_request: "That request couldn't be processed.",
  unauthorized: "Your session expired. Refresh the page and sign in again.",
  too_large: "That file is too large.",
  unsupported_type: "That file type isn't supported.",
  internal: "Something went wrong on our side. Please try again.",
};

export class AiRequestError extends Error {
  readonly code: AiErrorCode;

  readonly retryAfterSeconds?: number;

  readonly resetsAt?: string;

  constructor(
    code: AiErrorCode,
    message?: string,
    retryAfterSeconds?: number,
    resetsAt?: string,
  ) {
    super(message || FRIENDLY_MESSAGES[code]);
    this.name = "AiRequestError";
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
    this.resetsAt = resetsAt;
  }
}

function isErrorCode(value: unknown): value is AiErrorCode {
  return (
    typeof value === "string" &&
    (AI_ERROR_CODES as readonly string[]).includes(value)
  );
}

function codeForStatus(status: number): AiErrorCode {
  if (status === 401 || status === 403) return "unauthorized";
  if (status === 402) return "quota_exceeded";
  if (status === 413) return "too_large";
  if (status === 415) return "unsupported_type";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "unavailable";
  return "bad_request";
}

function formatDailyLimitMessage(resetsAt?: string): string {
  if (!resetsAt) return FRIENDLY_MESSAGES.daily_limit;
  const when = new Date(resetsAt);
  if (Number.isNaN(when.getTime())) return FRIENDLY_MESSAGES.daily_limit;
  return `Daily free AI limit reached, resets at ${when.toLocaleString(
    undefined,
    {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    },
  )}`;
}

async function toError(response: Response): Promise<AiRequestError> {
  const retryHeader = Number(response.headers.get("Retry-After"));
  try {
    const body = (await response.json()) as Partial<AiErrorBody>;
    const code = isErrorCode(body.error?.code)
      ? body.error.code
      : codeForStatus(response.status);
    const resetsAt = body.error?.resetsAt;
    const message =
      code === "daily_limit"
        ? body.error?.message ?? formatDailyLimitMessage(resetsAt)
        : body.error?.message;
    return new AiRequestError(
      code,
      message,
      body.error?.retryAfterSeconds ??
        (Number.isFinite(retryHeader) && retryHeader > 0
          ? retryHeader
          : undefined),
      resetsAt,
    );
  } catch {
    return new AiRequestError(codeForStatus(response.status));
  }
}

function networkError(error: unknown): Error {
  if (error instanceof DOMException && error.name === "AbortError") {
    return error;
  }
  return new AiRequestError(
    "unavailable",
    "Couldn't reach the AI service. Check your connection and try again.",
  );
}

export async function streamChat(options: {
  token: string;
  body: ChatRequest;
  signal?: AbortSignal;
  onEvent: (event: ChatEvent) => void;
}): Promise<void> {
  const neon = isNeonDataBackend();
  let response: Response;
  try {
    response = await fetch(
      neon ? "/api/ai/chat" : `${convexSiteUrl()}/ai/chat`,
      {
        method: "POST",
        credentials: neon ? "include" : "same-origin",
        headers: {
          ...(neon ? {} : { Authorization: `Bearer ${options.token}` }),
          "Content-Type": "application/json",
        },
        body: JSON.stringify(options.body),
        signal: options.signal,
      },
    );
  } catch (error) {
    throw networkError(error);
  }
  if (!response.ok || !response.body) {
    throw await toError(response);
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const parser = createEventParser();
  try {
    for (;;) {
      // eslint-disable-next-line no-await-in-loop
      const { value, done } = await reader.read();
      if (done) break;
      parser
        .push(decoder.decode(value, { stream: true }))
        .forEach(options.onEvent);
    }
  } catch (error) {
    throw networkError(error);
  }
  parser.push(decoder.decode()).forEach(options.onEvent);
  parser.flush().forEach(options.onEvent);
}

export async function uploadCapture(options: {
  token: string;
  file: Blob;
  signal?: AbortSignal;
}): Promise<CaptureResponse> {
  const neon = isNeonDataBackend();
  let response: Response;
  try {
    response = await fetch(
      neon ? "/api/ai/capture" : `${convexSiteUrl()}/ai/capture`,
      {
        method: "POST",
        credentials: neon ? "include" : "same-origin",
        headers: {
          ...(neon ? {} : { Authorization: `Bearer ${options.token}` }),
          "Content-Type": options.file.type,
          "X-Timezone-Offset": String(new Date().getTimezoneOffset()),
        },
        body: options.file,
        signal: options.signal,
      },
    );
  } catch (error) {
    throw networkError(error);
  }
  if (!response.ok) {
    throw await toError(response);
  }
  return (await response.json()) as CaptureResponse;
}

export function describeAiError(error: unknown): {
  code: AiErrorCode;
  message: string;
  retryAfterSeconds?: number;
  resetsAt?: string;
} {
  if (error instanceof AiRequestError) {
    return {
      code: error.code,
      message: error.message,
      retryAfterSeconds: error.retryAfterSeconds,
      resetsAt: error.resetsAt,
    };
  }
  return { code: "internal", message: FRIENDLY_MESSAGES.internal };
}
