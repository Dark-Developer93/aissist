import type { Proposal } from "@/convex/lib/assistant/proposal";
import { applyProposal } from "@/lib/data/assistant";
import { withAuthedDb, jsonOk, jsonError, readJsonBody } from "@/lib/data/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withAuthedDb(request, async (db, userId) => {
    const body = await readJsonBody<{ proposal?: Proposal }>(request);
    if (!body.proposal?.action) {
      return jsonError("Missing proposal", 400);
    }
    return jsonOk(await applyProposal(db, userId, body.proposal));
  });
}
