import {
  withAuthedWorkspace,
  jsonOk,
  jsonError,
  readJsonBody,
} from "@/lib/data/http";
import { listLabels } from "@/lib/data/labels";
import { listProjects } from "@/lib/data/projects";
import { isValidTzOffset } from "@/convex/lib/dates";
import { parseQuickAdd } from "@/convex/lib/smart/parseQuickAdd";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withAuthedWorkspace(request, async (db, access) => {
    const body = await readJsonBody<{
      text?: string;
      tzOffsetMinutes?: number;
      nowMs?: number;
    }>(request);

    if (!body.text?.trim()) return jsonError("text is required", 400);
    if (
      body.tzOffsetMinutes === undefined ||
      !isValidTzOffset(body.tzOffsetMinutes)
    ) {
      return jsonError("Invalid timezone offset", 400);
    }

    const [projects, labels] = await Promise.all([
      listProjects(db, access),
      listLabels(db, access),
    ]);

    const parsed = parseQuickAdd({
      text: body.text,
      nowMs: body.nowMs ?? Date.now(),
      tzOffsetMinutes: body.tzOffsetMinutes,
      projects: projects.map((p) => ({ id: p._id, name: p.name })),
      labels: labels.map((l) => ({ id: l._id, name: l.name })),
    });

    return jsonOk(parsed);
  });
}
