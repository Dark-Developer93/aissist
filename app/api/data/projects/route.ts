import { withAuthedDb, jsonOk, jsonError, readJsonBody } from "@/lib/data/http";
import {
  createProject,
  getDefaultProject,
  listProjects,
} from "@/lib/data/projects";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return withAuthedDb(request, async (db, userId) => {
    const { searchParams } = new URL(request.url);
    if (searchParams.get("default") === "1") {
      return jsonOk(await getDefaultProject(db));
    }
    return jsonOk(await listProjects(db, userId));
  });
}

export async function POST(request: Request) {
  return withAuthedDb(request, async (db, userId) => {
    const body = await readJsonBody<{ name?: string }>(request);
    if (!body.name?.trim()) return jsonError("Name is required", 400);
    const id = await createProject(db, userId, body.name.trim());
    return jsonOk({ id }, { status: 201 });
  });
}
