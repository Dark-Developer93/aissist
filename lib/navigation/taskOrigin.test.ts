import { describe, expect, it } from "vitest";

import {
  buildNestedPageCrumbs,
  buildTaskDetailCrumbs,
  getTaskDialogOrigin,
} from "./taskOrigin";

describe("getTaskDialogOrigin", () => {
  it("maps inbox, today, and upcoming", () => {
    expect(getTaskDialogOrigin("/loggedin")).toMatchObject({
      label: "Inbox",
      kind: "inbox",
    });
    expect(getTaskDialogOrigin("/loggedin/today")).toMatchObject({
      label: "Today",
      href: "/loggedin/today",
      kind: "today",
    });
    expect(getTaskDialogOrigin("/loggedin/upcoming")).toMatchObject({
      label: "Upcoming",
      kind: "upcoming",
    });
  });

  it("maps project list and project detail with name context", () => {
    expect(getTaskDialogOrigin("/loggedin/projects")).toMatchObject({
      label: "Projects",
      kind: "projects",
    });
    expect(
      getTaskDialogOrigin("/loggedin/projects/abc123", {
        projectName: "Get Started",
      }),
    ).toMatchObject({
      label: "Get Started",
      href: "/loggedin/projects/abc123",
      kind: "project",
    });
    expect(getTaskDialogOrigin("/loggedin/projects/abc123")).toMatchObject({
      label: "Project",
      kind: "project",
    });
  });

  it("maps Filters & Labels, label detail, and quick filters", () => {
    expect(getTaskDialogOrigin("/loggedin/filter-labels")).toMatchObject({
      label: "Filters & Labels",
      kind: "filter-labels",
    });
    expect(
      getTaskDialogOrigin("/loggedin/filter-labels/label1", {
        labelName: "Work",
      }),
    ).toMatchObject({
      label: "Work",
      href: "/loggedin/filter-labels/label1",
      kind: "label",
    });
    expect(
      getTaskDialogOrigin("/loggedin/filter-labels/filters/overdue"),
    ).toMatchObject({
      label: "Overdue",
      kind: "filter",
    });
  });

  it("maps search, review, settings, and activity", () => {
    expect(getTaskDialogOrigin("/loggedin/search/plan%20launch")).toMatchObject(
      {
        label: "Search: plan launch",
        kind: "search",
      },
    );
    expect(getTaskDialogOrigin("/loggedin/review")).toMatchObject({
      label: "Weekly review",
      kind: "review",
    });
    expect(getTaskDialogOrigin("/loggedin/settings")).toMatchObject({
      label: "Settings",
      kind: "settings",
    });
    expect(getTaskDialogOrigin("/loggedin/activity")).toMatchObject({
      label: "AI activity",
      kind: "activity",
    });
  });

  it("falls back for unknown paths", () => {
    expect(getTaskDialogOrigin("/loggedin/unknown-place")).toMatchObject({
      label: "Workspace",
      href: "/loggedin",
      kind: "other",
    });
  });
});

describe("buildTaskDetailCrumbs", () => {
  it("builds Today › project", () => {
    expect(
      buildTaskDetailCrumbs({
        origin: {
          label: "Today",
          href: "/loggedin/today",
          kind: "today",
        },
        project: { id: "p1", name: "Get Started" },
      }),
    ).toEqual([
      { label: "Today", href: "/loggedin/today", closesDialog: true },
      {
        label: "Get Started",
        href: "/loggedin/projects/p1",
        closesDialog: true,
      },
    ]);
  });

  it("includes a parent crumb for sub-tasks", () => {
    expect(
      buildTaskDetailCrumbs({
        origin: {
          label: "Inbox",
          href: "/loggedin",
          kind: "inbox",
        },
        parent: { id: "t1", name: "Launch plan" },
        project: { id: "p1", name: "Work" },
      }),
    ).toEqual([
      { label: "Inbox", href: "/loggedin", closesDialog: true },
      { label: "Launch plan", href: "#task-t1", closesDialog: true },
      { label: "Work", href: "/loggedin/projects/p1", closesDialog: true },
    ]);
  });

  it("dedupes when origin is already the project page", () => {
    expect(
      buildTaskDetailCrumbs({
        origin: {
          label: "Get Started",
          href: "/loggedin/projects/p1",
          kind: "project",
        },
        project: { id: "p1", name: "Get Started" },
      }),
    ).toEqual([
      {
        label: "Get Started",
        href: "/loggedin/projects/p1",
        closesDialog: true,
      },
    ]);
  });
});

describe("buildNestedPageCrumbs", () => {
  it("builds Filters & Labels › current", () => {
    expect(
      buildNestedPageCrumbs({
        parent: {
          label: "Filters & Labels",
          href: "/loggedin/filter-labels",
        },
        current: "Work",
      }),
    ).toEqual([
      { label: "Filters & Labels", href: "/loggedin/filter-labels" },
      { label: "Work", current: true },
    ]);
  });
});
