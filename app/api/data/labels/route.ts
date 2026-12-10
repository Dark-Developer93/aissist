import { withAuthedDb, jsonOk, jsonError, readJsonBody } from "@/lib/data/http";
import { createLabel, getDefaultLabel, listLabels } from "@/lib/data/labels";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return withAuthedDb(request, async (db, userId) => {
    const { searchParams } = new URL(request.url);
    if (searchParams.get("default") === "1") {
      return jsonOk(await getDefaultLabel(db));
    }
    return jsonOk(await listLabels(db, userId));
  });
}

export async function POST(request: Request) {
  return withAuthedDb(request, async (db, userId) => {
    const body = await readJsonBody<{ name?: string }>(request);
    if (!body.name?.trim()) return jsonError("Name is required", 400);
    const id = await createLabel(db, userId, body.name.trim());
    return jsonOk({ id }, { status: 201 });
  });
}
