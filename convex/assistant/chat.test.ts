import type { GenerateContentResponse, Part } from "@google/genai";
import { getFunctionName, type FunctionReference } from "convex/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Id } from "../_generated/dataModel";
import type { ChatEvent, ChatRequest } from "../lib/assistant/protocol";
import { streamWithFallback, embedWithMeta } from "../lib/gemini";
import { runAsk, runAssistant } from "./chat";

vi.mock("../lib/gemini", async (importOriginal) => {
  const original = await importOriginal<typeof import("../lib/gemini")>();
  return { ...original, streamWithFallback: vi.fn(), embedWithMeta: vi.fn() };
});

const userId = "users|alice" as Id<"users">;
const META = { model: "gemini-3.8-flash", attempts: 1, fallbackUsed: false };

/** Scripts what Gemini "streams" on each round. */
function scriptRounds(rounds: Part[][]) {
  const requests: unknown[] = [];
  vi.mocked(streamWithFallback).mockImplementation(async (request) => {
    requests.push(structuredClone(request.contents));
    const parts = rounds.shift() ?? [{ text: "" }];
    async function* chunks(): AsyncGenerator<GenerateContentResponse> {
      for (const part of parts) {
        yield {
          candidates: [{ content: { role: "model", parts: [part] } }],
          usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 3 },
        } as unknown as GenerateContentResponse;
      }
    }
    return { chunks: chunks(), meta: META };
  });
  return requests;
}

function fakeCtx(handlers: Record<string, (args: Record<string, unknown>) => unknown>) {
  const mutations: string[] = [];
  const ctx = {
    runQuery: vi.fn(async (ref: FunctionReference<"query">, args: Record<string, unknown>) => {
      const name = getFunctionName(ref);
      const handler = handlers[name];
      if (!handler) throw new Error(`unexpected query ${name}`);
      return handler(args);
    }),
    runMutation: vi.fn(async (ref: FunctionReference<"mutation">) => {
      mutations.push(getFunctionName(ref));
    }),
    vectorSearch: vi.fn(async () => []),
  };
  return { ctx: ctx as unknown as Parameters<typeof runAssistant>[0], mutations };
}

const body = (mode: ChatRequest["mode"], text: string): ChatRequest => ({
  mode,
  tzOffsetMinutes: -120,
  messages: [{ role: "user", text }],
});

describe("assistant loop", () => {
  beforeEach(() => vi.clearAllMocks());

  it("runs read tools, turns writes into proposals and never writes", async () => {
    const requests = scriptRounds([
      [{ functionCall: { id: "c1", name: "list_tasks", args: { scope: "overdue" } } }],
      [
        { functionCall: { id: "c2", name: "update_task", args: { taskId: "todos|a1", priority: 4 } } },
        { functionCall: { id: "c3", name: "delete_task", args: { taskId: "todos|b1" } } },
        { functionCall: { id: "c4", name: "update_task", args: { taskId: "todos|a1", priority: 9 } } },
      ],
      [{ text: "I proposed raising the priority. Confirm it above." }],
    ]);
    const previews: unknown[] = [];
    const { ctx, mutations } = fakeCtx({
      "assistant/data:listTasks": (args) => {
        expect(args).toMatchObject({ userId, scope: "overdue" });
        return { total: 1, tasks: [{ id: "todos|a1", title: "Invoice" }] };
      },
      "assistant/data:previewProposal": (args) => {
        previews.push(args.proposal);
        const proposal = args.proposal as { taskId: string };
        return proposal.taskId === "todos|a1"
          ? { ok: true, card: { proposal: args.proposal, title: "Update task “Invoice”", details: [], destructive: false } }
          : { ok: false, error: "No task with that id was found." };
      },
    });

    const events: ChatEvent[] = [];
    await runAssistant(ctx, userId, body("assistant", "bump overdue work"), async (event) => {
      events.push(event);
    });

    // Only the valid, owned change reaches the user as a card.
    const cards = events.filter((event) => event.type === "proposal");
    expect(cards).toHaveLength(1);
    // The out-of-range priority never got as far as a preview.
    expect(previews).toHaveLength(2);
    // Nothing but activity rows was written.
    expect(new Set(mutations)).toEqual(new Set(["aiCalls:record"]));
    expect(mutations).toHaveLength(3);
    // The model was told which calls failed, so it can recover.
    const lastRequest = JSON.stringify(requests[2]);
    expect(lastRequest).toContain("No task with that id was found.");
    expect(lastRequest).toContain("Not applied yet.");
    expect(lastRequest).toContain("priority");
    expect(events.filter((e) => e.type === "text").map((e) => (e as { delta: string }).delta).join("")).toContain(
      "Confirm it above",
    );
  });

  it("stops after the round limit", async () => {
    scriptRounds(
      Array.from({ length: 10 }, () => [
        { functionCall: { name: "list_projects", args: {} } },
      ]),
    );
    const { ctx } = fakeCtx({
      "assistant/data:listProjectsAndLabels": () => ({ projects: [], labels: [] }),
    });
    const events: ChatEvent[] = [];
    await runAssistant(ctx, userId, body("assistant", "loop forever"), async (event) => {
      events.push(event);
    });
    expect(vi.mocked(streamWithFallback)).toHaveBeenCalledTimes(5);
    expect(events.at(-1)).toMatchObject({ type: "text" });
  });
});

describe("ask your tasks", () => {
  beforeEach(() => vi.clearAllMocks());

  it("says it doesn't know when nothing relevant is found, without calling the model", async () => {
    vi.mocked(embedWithMeta).mockResolvedValue({ values: [1], meta: { ...META, model: "gemini-embedding-001" } });
    const { ctx } = fakeCtx({});
    const events: ChatEvent[] = [];
    await runAsk(ctx, userId, body("ask", "what about the moon base?"), async (event) => {
      events.push(event);
    });
    expect(vi.mocked(streamWithFallback)).not.toHaveBeenCalled();
    expect(events).toContainEqual({ type: "sources", sources: [] });
    expect(JSON.stringify(events)).toContain("I don't know");
  });

  it("filters weak matches and marks cited sources", async () => {
    vi.mocked(embedWithMeta).mockResolvedValue({ values: [1], meta: { ...META, model: "gemini-embedding-001" } });
    scriptRounds([[{ text: "You promised the mockups by Friday [1]." }]]);
    const { ctx } = fakeCtx({
      "assistant/data:getRetrievedDocs": (args) => {
        const hits = args.hits as { id: string; score: number }[];
        expect(hits.map((hit) => hit.id)).toEqual(["todos|t1"]);
        return [
          {
            id: "todos|t1",
            target: "task",
            title: "Send mockups to design team",
            projectId: "projects|p",
            projectName: "Work",
            dueDate: 0,
            priority: 3,
            isCompleted: false,
            score: 0.8,
          },
        ];
      },
    });
    const search = ctx.vectorSearch as unknown as ReturnType<typeof vi.fn>;
    search
      .mockResolvedValueOnce([
        { _id: "todos|t1", _score: 0.8 },
        { _id: "todos|t2", _score: 0.3 },
      ])
      .mockResolvedValueOnce([]);
    const events: ChatEvent[] = [];
    await runAsk(ctx, userId, body("ask", "what did I promise design?"), async (event) => {
      events.push(event);
    });
    const sources = events.find((event) => event.type === "sources");
    expect(sources).toMatchObject({ sources: [{ index: 1, id: "todos|t1", cited: true }] });
  });
});
