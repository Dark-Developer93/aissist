import { describe, expect, it } from "vitest";

import {
  looksLikeQuickAdd,
  mapPriorityToken,
  parseQuickAdd,
} from "./parseQuickAdd";

// Thursday, Dec 10, 2026 12:00 UTC. Cairo (UTC+2) tzOffset = -120.
const NOW = Date.UTC(2026, 11, 10, 12, 0);
const CAIRO = -120;

const projects = [
  { id: "p_work", name: "Work" },
  { id: "p_home", name: "Home" },
];
const labels = [
  { id: "l_errands", name: "Errands" },
  { id: "l_work", name: "work" },
];

describe("mapPriorityToken", () => {
  it("maps Todoist-style p1 to highest (4)", () => {
    expect(mapPriorityToken("p1")).toBe(4);
    expect(mapPriorityToken("P2")).toBe(3);
    expect(mapPriorityToken("p3")).toBe(2);
    expect(mapPriorityToken("p4")).toBe(1);
  });

  it("maps words", () => {
    expect(mapPriorityToken("highest")).toBe(4);
    expect(mapPriorityToken("low")).toBe(1);
  });
});

describe("parseQuickAdd", () => {
  it("parses title, tomorrow, time, priority and #tag", () => {
    const result = parseQuickAdd({
      text: "call Sam tomorrow 3pm p1 #work",
      nowMs: NOW,
      tzOffsetMinutes: CAIRO,
      projects,
      labels,
    });
    expect(result.title).toBe("call Sam");
    expect(result.priority).toBe(4);
    expect(result.dueTimeMinutes).toBe(15 * 60);
    expect(result.labelId).toBe("l_work");
    expect(result.labelName).toBe("work");
    // Dec 11 2026 15:00 Cairo = Dec 11 13:00 UTC
    expect(result.dueDate).toBe(Date.UTC(2026, 11, 11, 13, 0));
  });

  it("matches @project and today without a time", () => {
    const result = parseQuickAdd({
      text: "buy milk today @Home",
      nowMs: NOW,
      tzOffsetMinutes: CAIRO,
      projects,
      labels,
    });
    expect(result.title).toBe("buy milk");
    expect(result.projectId).toBe("p_home");
    expect(result.dueTimeMinutes).toBeNull();
    expect(result.dueDate).toBe(Date.UTC(2026, 11, 9, 22, 0)); // Cairo midnight Dec 10
  });

  it("keeps unmatched #tag as a name hint", () => {
    const result = parseQuickAdd({
      text: "ship docs #launch",
      nowMs: NOW,
      tzOffsetMinutes: 0,
      projects,
      labels,
    });
    expect(result.title).toBe("ship docs");
    expect(result.tag).toBe("launch");
    expect(result.labelId).toBeNull();
    expect(result.labelName).toBe("launch");
  });

  it("parses ISO dates and priority words", () => {
    const result = parseQuickAdd({
      text: "file taxes 2027-04-15 high",
      nowMs: NOW,
      tzOffsetMinutes: 0,
    });
    expect(result.title).toBe("file taxes");
    expect(result.priority).toBe(3);
    expect(result.dueDate).toBe(Date.UTC(2027, 3, 15));
  });

  it("returns empty title when everything was consumed", () => {
    const result = parseQuickAdd({
      text: "tomorrow p2",
      nowMs: NOW,
      tzOffsetMinutes: 0,
    });
    expect(result.title).toBe("");
    expect(result.priority).toBe(3);
  });
});

describe("looksLikeQuickAdd", () => {
  it("detects shortcut signals", () => {
    expect(looksLikeQuickAdd("call Sam tomorrow")).toBe(true);
    expect(looksLikeQuickAdd("buy milk")).toBe(false);
    expect(looksLikeQuickAdd("p1")).toBe(true);
  });
});
