import { describe, expect, it } from "vitest";

import {
  chatRequestSchema,
  checkCaptureUpload,
  citedIndexes,
  createEventParser,
  encodeEvent,
} from "./protocol";

describe("event stream", () => {
  it("reassembles events split across chunks and skips junk", () => {
    const wire =
      encodeEvent({ type: "text", delta: "Hel" }) +
      "not json\n" +
      encodeEvent({ type: "text", delta: "lo" }) +
      encodeEvent({ type: "done" });
    const parser = createEventParser();
    const events = [
      wire.slice(0, 10),
      wire.slice(10, 31),
      wire.slice(31),
    ].flatMap((chunk) => parser.push(chunk));
    expect([...events, ...parser.flush()]).toEqual([
      { type: "text", delta: "Hel" },
      { type: "text", delta: "lo" },
      { type: "done" },
    ]);
  });

  it("finds citations", () => {
    expect([...citedIndexes("Due Friday [1], see also [3][1].")]).toEqual([
      1, 3,
    ]);
  });
});

describe("chat request", () => {
  it("requires the last turn to be a non-empty user message", () => {
    const ok = {
      mode: "ask",
      tzOffsetMinutes: -120,
      messages: [{ role: "user", text: "hi" }],
    };
    expect(chatRequestSchema.safeParse(ok).success).toBe(true);
    expect(
      chatRequestSchema.safeParse({
        ...ok,
        messages: [{ role: "model", text: "hi" }],
      }).success,
    ).toBe(false);
    expect(
      chatRequestSchema.safeParse({
        ...ok,
        messages: [{ role: "user", text: "  " }],
      }).success,
    ).toBe(false);
    expect(chatRequestSchema.safeParse({ ...ok, mode: "admin" }).success).toBe(
      false,
    );
  });
});

describe("capture upload limits", () => {
  it("accepts supported photos and voice notes", () => {
    expect(checkCaptureUpload("image/jpeg", 1000)).toEqual({
      ok: true,
      kind: "image",
      mimeType: "image/jpeg",
    });
    expect(checkCaptureUpload("audio/wav; rate=16000", 1000)).toMatchObject({
      ok: true,
      kind: "audio",
    });
  });

  it("rejects other types, empty and oversized files", () => {
    expect(checkCaptureUpload("application/pdf", 1000)).toMatchObject({
      ok: false,
      code: "unsupported_type",
    });
    expect(checkCaptureUpload("image/svg+xml", 1000)).toMatchObject({
      ok: false,
      code: "unsupported_type",
    });
    expect(checkCaptureUpload("image/png", 0)).toMatchObject({
      ok: false,
      code: "bad_request",
    });
    expect(checkCaptureUpload("image/png", 6 * 1024 * 1024)).toMatchObject({
      ok: false,
      code: "too_large",
    });
  });
});
