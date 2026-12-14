import type { AiErrorBody, AiErrorCode } from "./assistant/protocol";

// CORS for the AI HTTP actions. Requests carry a bearer token (never
// cookies), and only the app's own origins are allowed. Extra origins can
// be added with the optional AI_ALLOWED_ORIGINS env var (comma separated).
const DEFAULT_ALLOWED_ORIGINS = [
  /^https:\/\/aissist-sadaqa\.vercel\.app$/,
  /^https:\/\/aissist\.wemaad\.net$/,
  /^https:\/\/aissist(-[a-z0-9-]+)?-abdullah-sadaqas-projects\.vercel\.app$/,
  /^http:\/\/localhost:\d+$/,
];

export function isAllowedOrigin(origin: string | null): origin is string {
  if (!origin) return false;
  const extra = (process.env.AI_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  return (
    extra.includes(origin) ||
    DEFAULT_ALLOWED_ORIGINS.some((pattern) => pattern.test(origin))
  );
}

export function corsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = { Vary: "Origin" };
  if (isAllowedOrigin(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] = "POST, OPTIONS";
    headers["Access-Control-Allow-Headers"] =
      "Authorization, Content-Type, X-Timezone-Offset";
    headers["Access-Control-Max-Age"] = "86400";
  }
  return headers;
}

export function preflightResponse(request: Request): Response {
  const origin = request.headers.get("Origin");
  return new Response(null, {
    status: isAllowedOrigin(origin) ? 204 : 403,
    headers: corsHeaders(origin),
  });
}

export function jsonResponse(
  request: Request,
  status: number,
  body: unknown,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(request.headers.get("Origin")),
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}

const STATUS_BY_CODE: Record<AiErrorCode, number> = {
  rate_limited: 429,
  quota_exceeded: 402,
  daily_limit: 429,
  unavailable: 503,
  bad_request: 400,
  unauthorized: 401,
  too_large: 413,
  unsupported_type: 415,
  internal: 500,
};

export function errorResponse(
  request: Request,
  code: AiErrorCode,
  message: string,
  retryAfterSeconds?: number,
  resetsAt?: string,
): Response {
  const body: AiErrorBody = {
    error: { code, message, retryAfterSeconds, resetsAt },
  };
  return jsonResponse(
    request,
    STATUS_BY_CODE[code],
    body,
    retryAfterSeconds ? { "Retry-After": String(retryAfterSeconds) } : {},
  );
}

/** Base64 of raw bytes, in chunks (no Buffer in the Convex runtime). */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}
