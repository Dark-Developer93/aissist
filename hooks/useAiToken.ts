import { useCallback } from "react";
import { useSession } from "next-auth/react";

import { AiRequestError } from "@/lib/ai/client";

/**
 * Runs an AI request with the current Convex token, refreshing the session
 * and retrying once if the token was rejected (it expires after an hour).
 */
export function useAiToken() {
  const { data: session, update } = useSession();
  const token = session?.convexToken ?? null;

  return useCallback(
    async <T>(run: (token: string) => Promise<T>): Promise<T> => {
      let current = token;
      if (!current) {
        current = (await update())?.convexToken ?? null;
      }
      if (!current) {
        throw new AiRequestError("unauthorized");
      }
      try {
        return await run(current);
      } catch (error) {
        if (error instanceof AiRequestError && error.code === "unauthorized") {
          const refreshed = (await update())?.convexToken;
          if (refreshed) return run(refreshed);
        }
        throw error;
      }
    },
    [token, update],
  );
}
