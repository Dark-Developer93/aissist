import { NextResponse } from "next/server";

import { ForbiddenError, UnauthorizedError } from "@/lib/auth-errors";
import { requireAdmin } from "@/lib/admin/require-admin";
import { getAdminAiRateLimitDefaults } from "@/lib/admin/settings";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireAdmin();
    return NextResponse.json({
      aiRateLimits: getAdminAiRateLimitDefaults(),
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
