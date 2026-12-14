import {
  withAuthedWorkspace,
  jsonOk,
  jsonError,
  readJsonBody,
} from "@/lib/data/http";
import { deleteLabel, getLabelById, renameLabel } from "@/lib/data/labels";

export const runtime = "nodejs";

type Params = { params: { labelId: string } };

export async function GET(request: Request, { params }: Params) {
  return withAuthedWorkspace(request, async (db, access) => {
    return jsonOk(await getLabelById(db, access, params.labelId));
  });
}

export async function PATCH(request: Request, { params }: Params) {
  return withAuthedWorkspace(request, async (db, access) => {
    const body = await readJsonBody<{ name?: string }>(request);
    if (!body.name?.trim()) return jsonError("Name is required", 400);
    const id = await renameLabel(db, access, params.labelId, body.name);
    if (!id) return jsonError("Not found", 404);
    return jsonOk({ id });
  });
}

export async function DELETE(request: Request, { params }: Params) {
  return withAuthedWorkspace(request, async (db, access) => {
    const id = await deleteLabel(db, access, params.labelId);
    if (!id) return jsonError("Not found or protected", 404);
    return jsonOk({ id });
  });
}
