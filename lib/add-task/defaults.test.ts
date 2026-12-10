import { describe, expect, it } from "vitest";

import {
  getDefaultAddContext,
  isAddTaskShortcutKey,
  shouldIgnoreAddShortcut,
} from "./defaults";

function fakeElement(tagName: string, opts?: { contentEditable?: boolean }) {
  const el = {
    tagName,
    isContentEditable: Boolean(opts?.contentEditable),
    closest: (selector: string) => {
      if (selector === '[contenteditable="true"]' && opts?.contentEditable) {
        return el;
      }
      return null;
    },
  };
  return el as unknown as Element;
}

describe("shouldIgnoreAddShortcut", () => {
  it("ignores when meta/ctrl/alt are held", () => {
    const body = fakeElement("BODY");
    expect(
      shouldIgnoreAddShortcut({
        metaKey: true,
        ctrlKey: false,
        altKey: false,
        target: body,
      }),
    ).toBe(true);
    expect(
      shouldIgnoreAddShortcut({
        metaKey: false,
        ctrlKey: true,
        altKey: false,
        target: body,
      }),
    ).toBe(true);
    expect(
      shouldIgnoreAddShortcut({
        metaKey: false,
        ctrlKey: false,
        altKey: true,
        target: body,
      }),
    ).toBe(true);
  });

  it("ignores when typing in input, textarea, or select", () => {
    expect(
      shouldIgnoreAddShortcut({
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        target: fakeElement("INPUT"),
      }),
    ).toBe(true);
    expect(
      shouldIgnoreAddShortcut({
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        target: fakeElement("TEXTAREA"),
      }),
    ).toBe(true);
    expect(
      shouldIgnoreAddShortcut({
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        target: fakeElement("SELECT"),
      }),
    ).toBe(true);
  });

  it("ignores contenteditable targets and ancestors", () => {
    const editable = fakeElement("DIV", { contentEditable: true });
    expect(
      shouldIgnoreAddShortcut({
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        target: editable,
      }),
    ).toBe(true);

    const child = {
      tagName: "SPAN",
      isContentEditable: false,
      closest: (selector: string) =>
        selector === '[contenteditable="true"]' ? editable : null,
    } as unknown as Element;
    expect(
      shouldIgnoreAddShortcut({
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        target: child,
      }),
    ).toBe(true);
  });

  it("allows Q/N when focus is on the page body", () => {
    expect(
      shouldIgnoreAddShortcut({
        metaKey: false,
        ctrlKey: false,
        altKey: false,
        target: fakeElement("BODY"),
      }),
    ).toBe(false);
  });
});

describe("getDefaultAddContext", () => {
  it("returns projectId on a project page", () => {
    expect(getDefaultAddContext("/loggedin/projects/abc123")).toEqual({
      projectId: "abc123",
    });
  });

  it("returns dueToday on Today", () => {
    expect(getDefaultAddContext("/loggedin/today")).toEqual({
      dueToday: true,
    });
  });

  it("returns empty defaults for Inbox and other pages", () => {
    expect(getDefaultAddContext("/loggedin")).toEqual({});
    expect(getDefaultAddContext("/loggedin/")).toEqual({});
    expect(getDefaultAddContext("/loggedin/upcoming")).toEqual({});
    expect(getDefaultAddContext("/loggedin/search/foo")).toEqual({});
    expect(getDefaultAddContext("/loggedin/settings")).toEqual({});
  });
});

describe("isAddTaskShortcutKey", () => {
  it("matches Q and N case-insensitively", () => {
    expect(isAddTaskShortcutKey("q")).toBe(true);
    expect(isAddTaskShortcutKey("Q")).toBe(true);
    expect(isAddTaskShortcutKey("n")).toBe(true);
    expect(isAddTaskShortcutKey("N")).toBe(true);
    expect(isAddTaskShortcutKey("j")).toBe(false);
  });
});
