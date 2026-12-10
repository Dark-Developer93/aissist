import { useCallback } from "react";
import { useSession } from "next-auth/react";

import { AiRequestError } from "@/lib/ai/client";

/**
 * Cookie-auth path for Neon: Next.js `/api/ai/*` routes read the Better Auth
 * session cookie. No Convex JWT is required.
 */
export function useNeonAiPassThrough() {
  return useCallback(
    async <T>(run: (token: string) => Promise<T>): Promise<T> => run(""),
    [],
  );
}

/**
 * Convex path: runs an AI request with the current Convex token, refreshing
 * the NextAuth session and retrying once if the token was rejected.
 *
 * Only call this under `SessionProvider` (Convex backend).
 */
export function useConvexAiToken() {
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

/** @deprecated Prefer useConvexAiToken / useNeonAiPassThrough after backend split. */
export function useAiToken() {
  return useConvexAiToken();
}
