import { withAuthedDb, jsonOk, readJsonBody } from "@/lib/data/http";
import {
  exportUserData,
  getPreferences,
  updatePreferences,
} from "@/lib/data/preferences";
import type { PreferencesPatch } from "@/lib/preferences";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return withAuthedDb(request, async (db, userId) => {
    const { searchParams } = new URL(request.url);
    if (searchParams.get("export") === "1") {
      return jsonOk(await exportUserData(db, userId));
    }
    return jsonOk(await getPreferences(db, userId));
  });
}

export async function PATCH(request: Request) {
  return withAuthedDb(request, async (db, userId) => {
    const patch = await readJsonBody<PreferencesPatch>(request);
    return jsonOk(await updatePreferences(db, userId, patch));
  });
}
