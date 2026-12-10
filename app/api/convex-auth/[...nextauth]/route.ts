import { NextRequest, NextResponse } from "next/server";

import { isNeonDataBackend } from "@/lib/data/backend";

/**
 * Convex NextAuth side path. In neon mode Better Auth owns sessions at
 * `/api/auth`, so skip loading NextAuth / the Convex adapter (avoids needing
 * CONVEX_* secrets during `next build` page collection).
 */
async function notFound() {
  return NextResponse.json({ error: "Not found" }, { status: 404 });
}

export async function GET(request: NextRequest) {
  if (isNeonDataBackend()) return notFound();
  const { handlers } = await import("@/auth");
  return handlers.GET(request);
}

export async function POST(request: NextRequest) {
  if (isNeonDataBackend()) return notFound();
  const { handlers } = await import("@/auth");
  return handlers.POST(request);
}
