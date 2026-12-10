import { withAuthedDb, jsonOk } from "@/lib/data/http";
import { getLabelById } from "@/lib/data/labels";

export const runtime = "nodejs";

type Params = { params: { labelId: string } };

export async function GET(request: Request, { params }: Params) {
  return withAuthedDb(request, async (db, userId) => {
    return jsonOk(await getLabelById(db, userId, params.labelId));
  });
}
