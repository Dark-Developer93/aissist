import { withAuthedDb, jsonOk, jsonError, readJsonBody } from "@/lib/data/http";
import {
  deleteLabel,
  getLabelById,
  renameLabel,
} from "@/lib/data/labels";

export const runtime = "nodejs";

type Params = { params: { labelId: string } };

export async function GET(request: Request, { params }: Params) {
  return withAuthedDb(request, async (db, userId) => {
    return jsonOk(await getLabelById(db, userId, params.labelId));
  });
}

export async function PATCH(request: Request, { params }: Params) {
  return withAuthedDb(request, async (db, userId) => {
    const body = await readJsonBody<{ name?: string }>(request);
    if (!body.name?.trim()) return jsonError("Name is required", 400);
    const id = await renameLabel(db, userId, params.labelId, body.name);
    if (!id) return jsonError("Not found", 404);
    return jsonOk({ id });
  });
}

export async function DELETE(request: Request, { params }: Params) {
  return withAuthedDb(request, async (db, userId) => {
    const id = await deleteLabel(db, userId, params.labelId);
    if (!id) return jsonError("Not found or protected", 404);
    return jsonOk({ id });
  });
}
