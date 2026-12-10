import { eq } from "drizzle-orm";

import { auth } from "@/lib/auth";
import { withAdminDb } from "@/lib/admin/http";
import { writeAuditLog } from "@/lib/admin/audit";
import { AdminGuardError } from "@/lib/admin/roles";
import { user } from "@/db/schema";
import { jsonOk } from "@/lib/data/http";

export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

export async function POST(request: Request, context: Ctx) {
  const { id } = context.params;
  return withAdminDb(request, async (db, admin) => {
    const [target] = await db
      .select()
      .from(user)
      .where(eq(user.id, id))
      .limit(1);
    if (!target) {
      throw new AdminGuardError("not_found", "User not found");
    }
    if (target.emailVerified) {
      return jsonOk({ id: target.id, sent: false, reason: "already_verified" });
    }

    await auth.api.sendVerificationEmail({
      body: {
        email: target.email,
        callbackURL: "/loggedin/start",
      },
    });

    await writeAuditLog(db, {
      actorUserId: admin.id,
      actorEmail: admin.email,
      action: "resend_verification",
      targetUserId: target.id,
      targetEmail: target.email,
    });

    return jsonOk({ id: target.id, sent: true });
  });
}
