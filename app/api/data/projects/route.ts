import {
  withAuthedWorkspace,
  jsonOk,
  jsonError,
  readJsonBody,
} from "@/lib/data/http";
import {
  createProject,
  getDefaultProject,
  listProjects,
} from "@/lib/data/projects";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return withAuthedWorkspace(request, async (db, access) => {
    const { searchParams } = new URL(request.url);
    if (searchParams.get("default") === "1") {
      return jsonOk(await getDefaultProject(db));
    }
    return jsonOk(await listProjects(db, access));
  });
}

export async function POST(request: Request) {
  return withAuthedWorkspace(request, async (db, access) => {
    const body = await readJsonBody<{ name?: string }>(request);
    if (!body.name?.trim()) return jsonError("Name is required", 400);
    const id = await createProject(db, access, body.name.trim());
    return jsonOk({ id }, { status: 201 });
  });
}
