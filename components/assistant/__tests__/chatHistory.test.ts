/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
import { describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({ useSession: () => ({ data: null }) }));
vi.mock("@/lib/auth-client", () => ({
  authClient: { useSession: () => ({ data: null }) },
}));

const { chatStorageKey, restoreThreads } = await import("../useChatHistory");

describe("chat history restore", () => {
  it("returns empty threads for missing or broken storage", () => {
    expect(restoreThreads(null)).toEqual({ assistant: [], ask: [] });
    expect(restoreThreads("{not json")).toEqual({ assistant: [], ask: [] });
  });

  it("keeps finished messages and closes a reply cut off by a reload", () => {
    const saved = JSON.stringify({
      assistant: [
        { id: "1", role: "user", text: "Hi", proposals: [] },
        {
          id: "2",
          role: "model",
          text: "",
          proposals: [],
          streaming: true,
          status: "Thinking",
        },
      ],
      ask: [],
    });
    const { assistant } = restoreThreads(saved);
    expect(assistant[0].text).toBe("Hi");
    expect(assistant[1].streaming).toBe(false);
    expect(assistant[1].status).toBeUndefined();
    expect(assistant[1].error?.message).toMatch(/interrupted/);
  });

  it("puts a change that was being applied back to pending", () => {
    const saved = JSON.stringify({
      assistant: [
        {
          id: "2",
          role: "model",
          text: "Done",
          proposals: [{ card: { id: "p" }, status: "applying" }],
        },
      ],
      ask: [],
    });
    expect(restoreThreads(saved).assistant[0].proposals[0].status).toBe(
      "pending",
    );
  });

  it("keys storage by the signed-in user", () => {
    expect(chatStorageKey("u1")).not.toBe(chatStorageKey("u2"));
  });
});
