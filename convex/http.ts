import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { capture } from "./assistant/capture";
import { chat } from "./assistant/chat";
import { preflightResponse } from "./lib/http";

const http = httpRouter();

http.route({
  path: "/.well-known/openid-configuration",
  method: "GET",
  handler: httpAction(async () => {
    return new Response(
      JSON.stringify({
        issuer: process.env.CONVEX_SITE_URL,
        jwks_uri: process.env.CONVEX_SITE_URL + "/.well-known/jwks.json",
        authorization_endpoint:
          process.env.CONVEX_SITE_URL + "/oauth/authorize",
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control":
            "public, max-age=15, stale-while-revalidate=15, stale-if-error=86400",
        },
      }
    );
  }),
});

http.route({
  path: "/.well-known/jwks.json",
  method: "GET",
  handler: httpAction(async () => {
    if (process.env.JWKS === undefined) {
      throw new Error("Missing JWKS Convex environment variable");
    }
    return new Response(process.env.JWKS, {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control":
          "public, max-age=15, stale-while-revalidate=15, stale-if-error=86400",
      },
    });
  }),
});

// AI endpoints (streaming assistant / "Ask your tasks", and voice/photo
// capture). Called from the browser with the Convex auth token.
http.route({ path: "/ai/chat", method: "POST", handler: chat });
http.route({ path: "/ai/capture", method: "POST", handler: capture });
for (const path of ["/ai/chat", "/ai/capture"]) {
  http.route({
    path,
    method: "OPTIONS",
    handler: httpAction(async (_ctx, request) => preflightResponse(request)),
  });
}

export default http;
