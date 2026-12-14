import { withAuthedWorkspace, jsonOk } from "@/lib/data/http";
import { formatLocalResetTime } from "@/lib/ai/freeTier";
import { formatResetDate, getWorkspaceMonthlyUsage } from "@/lib/ai/quota";
import { getFreeTierUsageForUser } from "@/lib/data/freeTierGuard";

export const runtime = "nodejs";

/** Current-month AI credit usage for the active workspace (Neon path). */
export async function GET(request: Request) {
  return withAuthedWorkspace(request, async (db, access) => {
    const usage = await getWorkspaceMonthlyUsage(db, access);
    const freeTier = await getFreeTierUsageForUser(db, access.userId);
    return jsonOk({
      plan: usage.plan,
      month: usage.month,
      creditsUsed: usage.creditsUsed,
      creditsLimit: usage.creditsLimit,
      remaining: usage.remaining,
      resetsAt: usage.resetsAt.toISOString(),
      resetsLabel: formatResetDate(usage.resetsAt),
      freeTier: {
        enabled: freeTier.enabled,
        model: freeTier.model,
        usedToday: freeTier.usedToday,
        dailyCap: freeTier.dailyCap,
        remainingToday: freeTier.remainingToday,
        resetsAt: freeTier.resetsAt.toISOString(),
        resetsLabel: formatLocalResetTime(freeTier.resetsAt),
        pacificDay: freeTier.pacificDay,
      },
      orgId: usage.orgId ?? null,
      memberCreditsUsed: usage.memberCreditsUsed ?? null,
      memberCreditsLimit: usage.memberCreditsLimit ?? null,
    });
  });
}
