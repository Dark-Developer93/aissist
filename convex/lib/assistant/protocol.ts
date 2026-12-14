import { z } from "zod";

import type { ProposalCard, TaskTarget } from "./proposal";

// Wire format between the chat panel and the Convex HTTP actions. Shared
// by both sides so a change to an event shape is a type error everywhere.

export const CHAT_MODES = ["assistant", "ask"] as const;
export type ChatMode = (typeof CHAT_MODES)[number];

export const MAX_TURN_LENGTH = 4000;
export const MAX_HISTORY_TURNS = 16;
export const MAX_CHAT_BODY_BYTES = 96 * 1024;

export const chatRequestSchema = z
  .object({
    mode: z.enum(CHAT_MODES),
    tzOffsetMinutes: z.number().int().min(-840).max(840),
    messages: z
      .array(
        z
          .object({
            role: z.enum(["user", "model"]),
            text: z.string().max(MAX_TURN_LENGTH),
          })
          .strict(),
      )
      .min(1)
      .max(MAX_HISTORY_TURNS)
      .refine(
        (messages) => messages[messages.length - 1]?.role === "user",
        "The last message must be from the user",
      )
      .refine(
        (messages) => messages[messages.length - 1]?.text.trim().length > 0,
        "The message is empty",
      ),
  })
  .strict();
export type ChatRequest = z.infer<typeof chatRequestSchema>;
export type ChatTurn = ChatRequest["messages"][number];

export interface SourceRef {
  /** 1-based number the answer cites, e.g. [2]. */
  index: number;
  id: string;
  target: TaskTarget;
  title: string;
  projectId: string;
  /** Parent task, for sub-tasks. */
  parentId?: string;
  parentTitle?: string;
  dueDate: number;
  isCompleted: boolean;
  score: number;
  cited: boolean;
}

export const AI_ERROR_CODES = [
  "rate_limited",
  "quota_exceeded",
  "daily_limit",
  "unavailable",
  "bad_request",
  "unauthorized",
  "too_large",
  "unsupported_type",
  "internal",
] as const;
export type AiErrorCode = (typeof AI_ERROR_CODES)[number];

export interface AiErrorBody {
  error: {
    code: AiErrorCode;
    message: string;
    retryAfterSeconds?: number;
    /** Set on `quota_exceeded` / `daily_limit`: ISO instant when the budget resets. */
    resetsAt?: string;
  };
}

export type ChatEvent =
  | { type: "text"; delta: string }
  | { type: "status"; label: string }
  | { type: "proposal"; card: ProposalCard }
  | { type: "sources"; sources: SourceRef[] }
  | {
      type: "error";
      code: AiErrorCode;
      message: string;
      retryAfterSeconds?: number;
      resetsAt?: string;
    }
  | { type: "done" };

const CHAT_EVENT_TYPES = new Set<ChatEvent["type"]>([
  "text",
  "status",
  "proposal",
  "sources",
  "error",
  "done",
]);

export function encodeEvent(event: ChatEvent): string {
  return `${JSON.stringify(event)}\n`;
}

function isChatEvent(value: unknown): value is ChatEvent {
  if (typeof value !== "object" || value === null || !("type" in value)) {
    return false;
  }
  const { type } = value as { type: unknown };
  return (
    typeof type === "string" && CHAT_EVENT_TYPES.has(type as ChatEvent["type"])
  );
}

/**
 * Incremental NDJSON decoder: feed it text chunks as they arrive, get back
 * every complete event. Partial lines are buffered until their newline;
 * malformed lines are skipped rather than killing the stream.
 */
export function createEventParser() {
  let buffer = "";
  const parseLines = (lines: string[]): ChatEvent[] =>
    lines.flatMap((line) => {
      const trimmed = line.trim();
      if (!trimmed) return [];
      try {
        const parsed: unknown = JSON.parse(trimmed);
        return isChatEvent(parsed) ? [parsed] : [];
      } catch {
        return [];
      }
    });
  return {
    push(chunk: string): ChatEvent[] {
      buffer += chunk;
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      return parseLines(lines);
    },
    flush(): ChatEvent[] {
      const rest = buffer;
      buffer = "";
      return parseLines([rest]);
    },
  };
}

/** Pulls the [n] citations out of an answer. */
export function citedIndexes(answer: string): Set<number> {
  const cited = new Set<number>();
  for (const match of answer.matchAll(/\[(\d{1,2})\]/g)) {
    cited.add(Number(match[1]));
  }
  return cited;
}

// ---------------------------------------------------------------- capture

export const CAPTURE_MAX_BYTES = 5 * 1024 * 1024;
export const CAPTURE_MAX_AUDIO_SECONDS = 90;
export const CAPTURE_MAX_TASKS = 15;
export const CAPTURE_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
] as const;
export const CAPTURE_AUDIO_TYPES = [
  "audio/wav",
  "audio/mp3",
  "audio/mpeg",
  "audio/aac",
  "audio/ogg",
  "audio/flac",
] as const;

export type CaptureKind = "image" | "audio";

/** "audio/webm;codecs=opus" -> "audio/webm". */
export function normalizeMimeType(value: string | null | undefined): string {
  return (value ?? "").split(";")[0].trim().toLowerCase();
}

export type UploadCheck =
  | { ok: true; kind: CaptureKind; mimeType: string }
  | {
      ok: false;
      code: "too_large" | "unsupported_type" | "bad_request";
      message: string;
    };

export function checkCaptureUpload(
  contentType: string | null | undefined,
  byteLength: number,
): UploadCheck {
  const mimeType = normalizeMimeType(contentType);
  const isImage = (CAPTURE_IMAGE_TYPES as readonly string[]).includes(mimeType);
  const isAudio = (CAPTURE_AUDIO_TYPES as readonly string[]).includes(mimeType);
  if (!isImage && !isAudio) {
    return {
      ok: false,
      code: "unsupported_type",
      message: "Use a JPEG, PNG, WebP or HEIC photo, or a voice note.",
    };
  }
  if (!Number.isFinite(byteLength) || byteLength <= 0) {
    return { ok: false, code: "bad_request", message: "The file is empty." };
  }
  if (byteLength > CAPTURE_MAX_BYTES) {
    return {
      ok: false,
      code: "too_large",
      message: `Files must be under ${CAPTURE_MAX_BYTES / (1024 * 1024)} MB.`,
    };
  }
  return { ok: true, kind: isImage ? "image" : "audio", mimeType };
}

export interface CapturedTask {
  title: string;
  description?: string;
  /** YYYY-MM-DD in the user's timezone, or null when none was mentioned. */
  dueDate: string | null;
  priority: number;
  /** Matched project id, or null for the default project. */
  projectId: string | null;
  /** The project name the model guessed, when it didn't match one. */
  projectGuess: string | null;
}

export interface CaptureResponse {
  summary: string;
  tasks: CapturedTask[];
}
