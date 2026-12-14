/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AppDb } from "@/db/client";
import {
  createEventParser,
  encodeEvent,
  type ChatEvent,
} from "@/convex/lib/assistant/protocol";

const trackedStream = vi.fn();
const trackedEmbed = vi.fn();
vi.mock("@/lib/ai/tracking", () => ({ trackedStream, trackedEmbed }));

const listTasksForAssistant = vi.fn();
const previewProposal = vi.fn();
vi.mock("./chatData", () => ({
  listTasksForAssistant,
  previewProposal,
  listProjectsAndLabels: vi.fn(),
  getTaskForAssistant: vi.fn(),
  retrieveTasksByVector: vi.fn(),
}));

const { runAssistant, chatErrorEvent } = await import("./chat");

const db = {} as AppDb;
const access = {
  userId: "u1",
  orgId: null,
  role: null,
  orgName: null,
  orgPlan: null,
  orgSeats: null,
  orgAiCap: null,
  memberAiCap: null,
};
const body = {
  mode: "assistant" as const,
  tzOffsetMinutes: -120,
  messages: [{ role: "user" as const, text: "What is due today?" }],
};

describe("Neon assistant chat", () => {
  beforeEach(() => {
    trackedStream.mockReset();
    listTasksForAssistant.mockReset();
    previewProposal.mockReset();
  });

  it("runs a tool round, then streams the answer", async () => {
    listTasksForAssistant.mockResolvedValue({ total: 1, tasks: [] });
    trackedStream
      .mockResolvedValueOnce({
        parts: [
          {
            functionCall: {
              id: "c1",
              name: "list_tasks",
              args: { scope: "today" },
            },
          },
        ],
        text: "",
      })
      .mockImplementationOnce(async (_db, _who, _req, onText) => {
        await onText("You have one task today.");
        return { parts: [{ text: "You have one task today." }], text: "x" };
      });

    const events: ChatEvent[] = [];
    await runAssistant(db, access, body, async (event) => {
      events.push(event);
    });

    expect(listTasksForAssistant).toHaveBeenCalledWith(
      db,
      access,
      expect.objectContaining({ scope: "today", tzOffsetMinutes: -120 }),
    );
    expect(events).toContainEqual({
      type: "status",
      label: "Looking through your tasks",
    });
    expect(events).toContainEqual({
      type: "text",
      delta: "You have one task today.",
    });
    // The tool result was sent back to the model in the same turn.
    const contents = trackedStream.mock.calls[1][2].contents as {
      role: string;
      parts: { functionResponse?: { name?: string } }[];
    }[];
    expect(
      contents.some(
        (content) => content.parts[0]?.functionResponse?.name === "list_tasks",
      ),
    ).toBe(true);
  });

  it("tags every Gemini call of one question with the same turn id", async () => {
    listTasksForAssistant.mockResolvedValue({ total: 0, tasks: [] });
    trackedStream
      .mockResolvedValue({ parts: [{ text: "Ok." }], text: "Ok." })
      .mockResolvedValueOnce({
        parts: [{ functionCall: { id: "c1", name: "list_tasks", args: {} } }],
        text: "",
      })
      .mockResolvedValueOnce({ parts: [{ text: "Done." }], text: "Done." });

    await runAssistant(db, access, body, async () => undefined);
    await runAssistant(db, access, body, async () => undefined);

    const turnIds = trackedStream.mock.calls.map((call) => call[1].turnId);
    expect(turnIds[0]).toMatch(/^turn_/);
    expect(turnIds[1]).toBe(turnIds[0]);
    // A new question gets a new turn id.
    expect(turnIds[2]).not.toBe(turnIds[0]);
  });

  it("sends write tools as confirmation cards, never applying them", async () => {
    previewProposal.mockResolvedValue({
      ok: true,
      card: {
        proposal: { action: "delete_task", target: "task", taskId: "todo_1" },
        title: "Delete task",
        details: [],
        destructive: true,
      },
    });
    trackedStream
      .mockResolvedValueOnce({
        parts: [
          {
            functionCall: {
              id: "c1",
              name: "delete_task",
              args: { target: "task", taskId: "todo_1" },
            },
          },
        ],
        text: "",
      })
      .mockResolvedValueOnce({ parts: [], text: "" });

    const events: ChatEvent[] = [];
    await runAssistant(db, access, body, async (event) => {
      events.push(event);
    });

    expect(events.some((event) => event.type === "proposal")).toBe(true);
    expect(events.at(-1)).toMatchObject({
      type: "text",
      delta: expect.stringContaining("Nothing changes until you confirm"),
    });
  });

  it("emits NDJSON the browser parser can read (not SSE)", () => {
    const wire =
      encodeEvent(chatErrorEvent(new Error("boom"))) +
      encodeEvent({ type: "done" });
    const parser = createEventParser();
    const parsed = [...parser.push(wire), ...parser.flush()];
    expect(parsed.map((event) => event.type)).toEqual(["error", "done"]);
    expect(wire).not.toContain("data:");
  });
});
