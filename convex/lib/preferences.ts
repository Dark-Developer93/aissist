import type { Id } from "../_generated/dataModel";

/** Theme preference stored per user. */
export type ThemePreference = "light" | "dark" | "system";

/** First day of the week: 0 = Sunday … 6 = Saturday (matches react-day-picker). */
export type WeekStartDay = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Where signed-in users land after login. */
export type DefaultLandingPage = "inbox" | "today";

export type UserPreferences = {
  theme: ThemePreference;
  weekStartDay: WeekStartDay;
  /** IANA time zone, e.g. "America/New_York". Empty means use the browser. */
  timeZone: string;
  defaultLandingPage: DefaultLandingPage;
  autoSuggestOnNewTasks: boolean;
  duplicateDetection: boolean;
};

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: "system",
  weekStartDay: 0,
  timeZone: "",
  defaultLandingPage: "inbox",
  autoSuggestOnNewTasks: true,
  duplicateDetection: true,
};

const THEMES: readonly ThemePreference[] = ["light", "dark", "system"];
const LANDING_PAGES: readonly DefaultLandingPage[] = ["inbox", "today"];

export function isThemePreference(value: unknown): value is ThemePreference {
  return typeof value === "string" && (THEMES as string[]).includes(value);
}

export function isWeekStartDay(value: unknown): value is WeekStartDay {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= 6
  );
}

export function isDefaultLandingPage(
  value: unknown,
): value is DefaultLandingPage {
  return (
    typeof value === "string" && (LANDING_PAGES as string[]).includes(value)
  );
}

export function isValidTimeZone(value: unknown): value is string {
  if (typeof value !== "string" || value.length === 0 || value.length > 100) {
    return false;
  }
  // Allow empty string separately; here we require a plausible IANA-ish id.
  return /^[A-Za-z0-9_+\-/]+$/.test(value);
}

/** Loose stored shape — Convex stores weekStartDay as number. */
export type StoredPreferences = {
  theme?: string;
  weekStartDay?: number;
  timeZone?: string;
  defaultLandingPage?: string;
  autoSuggestOnNewTasks?: boolean;
  duplicateDetection?: boolean;
};

/**
 * Merge a stored preferences document (or null) with defaults.
 * Unknown / invalid fields fall back to defaults.
 */
export function resolvePreferences(
  stored: StoredPreferences | null | undefined,
): UserPreferences {
  if (!stored) {
    return { ...DEFAULT_PREFERENCES };
  }

  return {
    theme: isThemePreference(stored.theme)
      ? stored.theme
      : DEFAULT_PREFERENCES.theme,
    weekStartDay: isWeekStartDay(stored.weekStartDay)
      ? stored.weekStartDay
      : DEFAULT_PREFERENCES.weekStartDay,
    timeZone:
      typeof stored.timeZone === "string" && stored.timeZone.length <= 100
        ? stored.timeZone
        : DEFAULT_PREFERENCES.timeZone,
    defaultLandingPage: isDefaultLandingPage(stored.defaultLandingPage)
      ? stored.defaultLandingPage
      : DEFAULT_PREFERENCES.defaultLandingPage,
    autoSuggestOnNewTasks:
      typeof stored.autoSuggestOnNewTasks === "boolean"
        ? stored.autoSuggestOnNewTasks
        : DEFAULT_PREFERENCES.autoSuggestOnNewTasks,
    duplicateDetection:
      typeof stored.duplicateDetection === "boolean"
        ? stored.duplicateDetection
        : DEFAULT_PREFERENCES.duplicateDetection,
  };
}

/** Patch args for updatePreferences — only defined fields are applied. */
export type PreferencesPatch = {
  theme?: string;
  weekStartDay?: number;
  timeZone?: string;
  defaultLandingPage?: string;
  autoSuggestOnNewTasks?: boolean;
  duplicateDetection?: boolean;
};

export function applyPreferencesPatch(
  current: UserPreferences,
  patch: PreferencesPatch,
): UserPreferences {
  const next = { ...current };

  if (patch.theme !== undefined) {
    if (!isThemePreference(patch.theme)) {
      throw new Error("Invalid theme");
    }
    next.theme = patch.theme;
  }
  if (patch.weekStartDay !== undefined) {
    if (!isWeekStartDay(patch.weekStartDay)) {
      throw new Error("Invalid week start day");
    }
    next.weekStartDay = patch.weekStartDay;
  }
  if (patch.timeZone !== undefined) {
    if (patch.timeZone !== "" && !isValidTimeZone(patch.timeZone)) {
      throw new Error("Invalid time zone");
    }
    next.timeZone = patch.timeZone;
  }
  if (patch.defaultLandingPage !== undefined) {
    if (!isDefaultLandingPage(patch.defaultLandingPage)) {
      throw new Error("Invalid default landing page");
    }
    next.defaultLandingPage = patch.defaultLandingPage;
  }
  if (patch.autoSuggestOnNewTasks !== undefined) {
    if (typeof patch.autoSuggestOnNewTasks !== "boolean") {
      throw new Error("Invalid auto-suggest setting");
    }
    next.autoSuggestOnNewTasks = patch.autoSuggestOnNewTasks;
  }
  if (patch.duplicateDetection !== undefined) {
    if (typeof patch.duplicateDetection !== "boolean") {
      throw new Error("Invalid duplicate detection setting");
    }
    next.duplicateDetection = patch.duplicateDetection;
  }

  return next;
}

type ExportTodo = {
  _id: string;
  taskName: string;
  description?: string;
  dueDate: number;
  priority: number;
  isCompleted: boolean;
  projectId: string;
  labelId: string;
  planOrder?: number;
};

type ExportSubTodo = ExportTodo & { parentId: string };

type ExportProject = {
  _id: string;
  name: string;
  type: "user" | "system";
};

type ExportLabel = {
  _id: string;
  name: string;
  type: "user" | "system";
};

export type UserDataExport = {
  exportedAt: string;
  userId: Id<"users">;
  preferences: UserPreferences;
  projects: ExportProject[];
  labels: ExportLabel[];
  todos: ExportTodo[];
  subTodos: ExportSubTodo[];
};

/** Build a JSON-serializable export without embeddings. */
export function buildUserDataExport(input: {
  userId: Id<"users">;
  preferences: UserPreferences;
  projects: ExportProject[];
  labels: ExportLabel[];
  todos: Array<{
    _id: string;
    taskName: string;
    description?: string;
    dueDate: number;
    priority: number;
    isCompleted: boolean;
    projectId: string;
    labelId: string;
    planOrder?: number;
  }>;
  subTodos: Array<{
    _id: string;
    parentId: string;
    taskName: string;
    description?: string;
    dueDate: number;
    priority: number;
    isCompleted: boolean;
    projectId: string;
    labelId: string;
  }>;
}): UserDataExport {
  return {
    exportedAt: new Date().toISOString(),
    userId: input.userId,
    preferences: resolvePreferences(input.preferences),
    projects: input.projects.map((p) => ({
      _id: p._id,
      name: p.name,
      type: p.type,
    })),
    labels: input.labels.map((l) => ({
      _id: l._id,
      name: l.name,
      type: l.type,
    })),
    todos: input.todos.map((t) => ({
      _id: t._id,
      taskName: t.taskName,
      description: t.description,
      dueDate: t.dueDate,
      priority: t.priority,
      isCompleted: t.isCompleted,
      projectId: t.projectId,
      labelId: t.labelId,
      ...(t.planOrder !== undefined ? { planOrder: t.planOrder } : {}),
    })),
    subTodos: input.subTodos.map((t) => ({
      _id: t._id,
      parentId: t.parentId,
      taskName: t.taskName,
      description: t.description,
      dueDate: t.dueDate,
      priority: t.priority,
      isCompleted: t.isCompleted,
      projectId: t.projectId,
      labelId: t.labelId,
    })),
  };
}
