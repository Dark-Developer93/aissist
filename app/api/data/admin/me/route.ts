import { NextResponse } from "next/server";

import { viewerIsAdmin } from "@/lib/data/admin";
import { withAuthedDb, jsonOk } from "@/lib/data/http";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return withAuthedDb(request, async () => {
    return jsonOk({ isAdmin: await viewerIsAdmin() });
  });
}

/** Unauthenticated probe — always 401 via withAuthedDb when signed out. */
export async function HEAD() {
  return new NextResponse(null, { status: 405 });
}
