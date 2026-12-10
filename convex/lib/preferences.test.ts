import { describe, expect, it } from "vitest";

import type { Id } from "../_generated/dataModel";
import {
  DEFAULT_PREFERENCES,
  applyPreferencesPatch,
  buildUserDataExport,
  isDefaultLandingPage,
  isThemePreference,
  isValidTimeZone,
  isWeekStartDay,
  resolvePreferences,
} from "./preferences";

describe("preference validators", () => {
  it("accepts known themes and landing pages", () => {
    expect(isThemePreference("light")).toBe(true);
    expect(isThemePreference("dark")).toBe(true);
    expect(isThemePreference("system")).toBe(true);
    expect(isThemePreference("neon")).toBe(false);
    expect(isDefaultLandingPage("inbox")).toBe(true);
    expect(isDefaultLandingPage("today")).toBe(true);
    expect(isDefaultLandingPage("projects")).toBe(false);
  });

  it("accepts week start days 0–6 only", () => {
    expect(isWeekStartDay(0)).toBe(true);
    expect(isWeekStartDay(6)).toBe(true);
    expect(isWeekStartDay(7)).toBe(false);
    expect(isWeekStartDay(1.5)).toBe(false);
    expect(isWeekStartDay("1")).toBe(false);
  });

  it("validates IANA-ish time zone strings", () => {
    expect(isValidTimeZone("America/New_York")).toBe(true);
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("")).toBe(false);
    expect(isValidTimeZone("bad zone")).toBe(false);
  });
});

describe("resolvePreferences", () => {
  it("returns defaults when nothing is stored", () => {
    expect(resolvePreferences(null)).toEqual(DEFAULT_PREFERENCES);
    expect(resolvePreferences(undefined)).toEqual(DEFAULT_PREFERENCES);
  });

  it("fills missing fields and ignores invalid ones", () => {
    expect(
      resolvePreferences({
        theme: "dark",
        weekStartDay: 99,
        autoSuggestOnNewTasks: false,
      }),
    ).toEqual({
      ...DEFAULT_PREFERENCES,
      theme: "dark",
      autoSuggestOnNewTasks: false,
    });
  });
});

describe("applyPreferencesPatch", () => {
  it("merges a valid patch", () => {
    const next = applyPreferencesPatch(DEFAULT_PREFERENCES, {
      theme: "light",
      weekStartDay: 1,
      defaultLandingPage: "today",
      duplicateDetection: false,
    });
    expect(next).toEqual({
      ...DEFAULT_PREFERENCES,
      theme: "light",
      weekStartDay: 1,
      defaultLandingPage: "today",
      duplicateDetection: false,
    });
  });

  it("rejects invalid patch values", () => {
    expect(() =>
      applyPreferencesPatch(DEFAULT_PREFERENCES, {
        theme: "neon",
      }),
    ).toThrow(/theme/i);
    expect(() =>
      applyPreferencesPatch(DEFAULT_PREFERENCES, {
        weekStartDay: 9,
      }),
    ).toThrow(/week start/i);
  });

  it("allows clearing timeZone to empty string", () => {
    const withTz = applyPreferencesPatch(DEFAULT_PREFERENCES, {
      timeZone: "Europe/London",
    });
    expect(withTz.timeZone).toBe("Europe/London");
    expect(
      applyPreferencesPatch(withTz, { timeZone: "" }).timeZone,
    ).toBe("");
  });
});

describe("buildUserDataExport", () => {
  it("omits embeddings and includes owned data", () => {
    const userId = "users|alice" as Id<"users">;
    const result = buildUserDataExport({
      userId,
      preferences: { ...DEFAULT_PREFERENCES, theme: "dark" },
      projects: [{ _id: "projects|1", name: "Work", type: "user" }],
      labels: [{ _id: "labels|1", name: "Urgent", type: "user" }],
      todos: [
        {
          _id: "todos|1",
          taskName: "Ship settings",
          dueDate: 1,
          priority: 2,
          isCompleted: false,
          projectId: "projects|1",
          labelId: "labels|1",
          planOrder: 0,
        },
      ],
      subTodos: [
        {
          _id: "subTodos|1",
          parentId: "todos|1",
          taskName: "Write tests",
          dueDate: 1,
          priority: 2,
          isCompleted: true,
          projectId: "projects|1",
          labelId: "labels|1",
        },
      ],
    });

    expect(result.userId).toBe(userId);
    expect(result.preferences.theme).toBe("dark");
    expect(result.projects).toHaveLength(1);
    expect(result.labels).toHaveLength(1);
    expect(result.todos[0]).toMatchObject({
      taskName: "Ship settings",
      planOrder: 0,
    });
    expect(result.todos[0]).not.toHaveProperty("embedding");
    expect(result.subTodos[0]).toMatchObject({
      parentId: "todos|1",
      taskName: "Write tests",
    });
    expect(typeof result.exportedAt).toBe("string");
  });
});
