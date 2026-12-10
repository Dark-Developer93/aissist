/**
 * Pure helpers for the shared "add task" UX: keyboard shortcut gating and
 * default dialog context from the current route.
 */

export type AddTaskOpenOptions = {
  /** Prefill / lock the project when opening from a project page. */
  projectId?: string;
  /** Prefer today's date (Today page). */
  dueToday?: boolean;
  /** Prefill the task name (e.g. search "create as task"). */
  taskName?: string;
};

type ElementLike = {
  tagName: string;
  isContentEditable?: boolean;
  closest: (selectors: string) => unknown;
};

function asElementLike(target: EventTarget | null): ElementLike | null {
  if (!target || typeof target !== "object") return null;
  const maybe = target as Partial<ElementLike>;
  if (typeof maybe.tagName !== "string") return null;
  if (typeof maybe.closest !== "function") return null;
  return maybe as ElementLike;
}

/**
 * Returns true when Q / N should NOT open the add-task dialog.
 * Ignores while focus is in an editable field, or when a modifier is held.
 */
export function shouldIgnoreAddShortcut(event: {
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey?: boolean;
  target: EventTarget | null;
}): boolean {
  if (event.metaKey || event.ctrlKey || event.altKey) {
    return true;
  }

  const target = asElementLike(event.target);
  if (!target) {
    return false;
  }

  const tag = target.tagName.toUpperCase();
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
    return true;
  }

  if (target.isContentEditable) {
    return true;
  }

  // Contenteditable may sit on an ancestor (e.g. rich text wrappers).
  if (target.closest('[contenteditable="true"]')) {
    return true;
  }

  return false;
}

/**
 * Derive default add-task context from the logged-in pathname.
 * - Project page → that project
 * - Today → due today
 * - Otherwise → Inbox defaults (no special project / due)
 */
export function getDefaultAddContext(pathname: string): AddTaskOpenOptions {
  const normalized = pathname.replace(/\/+$/, "") || "/";

  const projectMatch = normalized.match(/^\/loggedin\/projects\/([^/]+)$/);
  if (projectMatch) {
    return { projectId: projectMatch[1] };
  }

  if (normalized === "/loggedin/today") {
    return { dueToday: true };
  }

  return {};
}

/** True when the key (ignoring case) should open add-task. */
export function isAddTaskShortcutKey(key: string): boolean {
  const lower = key.toLowerCase();
  return lower === "q" || lower === "n";
}
