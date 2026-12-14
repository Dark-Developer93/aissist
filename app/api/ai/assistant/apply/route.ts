import type { Proposal } from "@/convex/lib/assistant/proposal";
import { applyProposal } from "@/lib/data/assistant";
import {
  withAuthedWorkspace,
  jsonOk,
  jsonError,
  readJsonBody,
} from "@/lib/data/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withAuthedWorkspace(request, async (db, access) => {
    const body = await readJsonBody<{ proposal?: Proposal }>(request);
    if (!body.proposal?.action) {
      return jsonError("Missing proposal", 400);
    }
    return jsonOk(await applyProposal(db, access, body.proposal));
  });
}
