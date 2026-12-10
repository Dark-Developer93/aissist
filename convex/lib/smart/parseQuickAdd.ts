// Deterministic natural-language quick-add parser.
// Handles phrases like: "call Sam tomorrow 3pm p1 #work"
// Title, due date/time, priority (Todoist-style p1=highest), and #tag.

import { isoDateToDueDate } from "../dates";

export type Priority = 1 | 2 | 3 | 4;

export interface NamedOption {
  id: string;
  name: string;
}

export interface QuickAddParseInput {
  text: string;
  /** Epoch ms "now" (injectable for tests). */
  nowMs: number;
  /** `Date.prototype.getTimezoneOffset` style. */
  tzOffsetMinutes: number;
  projects?: NamedOption[];
  labels?: NamedOption[];
}

export interface QuickAddParsed {
  title: string;
  /** Local midnight or timed due date as epoch ms, when detected. */
  dueDate: number | null;
  /** Minutes from local midnight when a clock time was found. */
  dueTimeMinutes: number | null;
  priority: Priority | null;
  /** Matched or suggested project id. */
  projectId: string | null;
  projectName: string | null;
  /** Matched or suggested label id. */
  labelId: string | null;
  labelName: string | null;
  /** Raw #tag text before matching. */
  tag: string | null;
  /** Tokens removed from the title (for preview). */
  consumed: string[];
}

const DAY_MS = 24 * 60 * 60 * 1000;

const WEEKDAYS: Record<string, number> = {
  sunday: 0,
  sun: 0,
  monday: 1,
  mon: 1,
  tuesday: 2,
  tue: 2,
  tues: 2,
  wednesday: 3,
  wed: 3,
  thursday: 4,
  thu: 4,
  thur: 4,
  thurs: 4,
  friday: 5,
  fri: 5,
  saturday: 6,
  sat: 6,
};

/** Todoist-style: p1 = highest urgency = app priority 4. */
export function mapPriorityToken(token: string): Priority | null {
  const normalized = token.trim().toLowerCase();
  const bare = normalized.replace(/^p(?:riority)?\s*/i, "");
  const map: Record<string, Priority> = {
    "1": 4,
    "2": 3,
    "3": 2,
    "4": 1,
    highest: 4,
    urgent: 4,
    high: 3,
    medium: 2,
    med: 2,
    normal: 2,
    low: 1,
  };
  return map[bare] ?? map[normalized] ?? null;
}

function localParts(nowMs: number, tzOffsetMinutes: number) {
  const shifted = new Date(nowMs - tzOffsetMinutes * 60_000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    weekday: shifted.getUTCDay(),
    hours: shifted.getUTCHours(),
    minutes: shifted.getUTCMinutes(),
  };
}

function localMidnight(
  year: number,
  month: number,
  day: number,
  tzOffsetMinutes: number,
): number {
  return Date.UTC(year, month, day) + tzOffsetMinutes * 60_000;
}

function addDaysLocal(
  nowMs: number,
  tzOffsetMinutes: number,
  days: number,
): number {
  const { year, month, day } = localParts(nowMs, tzOffsetMinutes);
  return localMidnight(year, month, day + days, tzOffsetMinutes);
}

function nextWeekday(
  nowMs: number,
  tzOffsetMinutes: number,
  target: number,
  weekOffset = 0,
): number {
  const { weekday } = localParts(nowMs, tzOffsetMinutes);
  let delta = (target - weekday + 7) % 7;
  if (delta === 0) delta = 7;
  delta += weekOffset * 7;
  return addDaysLocal(nowMs, tzOffsetMinutes, delta);
}

function parseClockToken(token: string): number | null {
  const cleaned = token.toLowerCase().replace(/\./g, "");
  const match = cleaned.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = match[2] ? Number(match[2]) : 0;
  const meridiem = match[3];
  if (minutes > 59) return null;
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    if (meridiem === "pm" && hours !== 12) hours += 12;
    if (meridiem === "am" && hours === 12) hours = 0;
  } else if (hours > 23) {
    return null;
  }
  return hours * 60 + minutes;
}

function matchNamed(
  needle: string,
  options: NamedOption[],
): NamedOption | null {
  const target = needle.trim().toLowerCase();
  if (!target) return null;
  const exact = options.find((o) => o.name.toLowerCase() === target);
  if (exact) return exact;
  const starts = options.filter((o) =>
    o.name.toLowerCase().startsWith(target),
  );
  if (starts.length === 1) return starts[0];
  const includes = options.filter((o) =>
    o.name.toLowerCase().includes(target),
  );
  if (includes.length === 1) return includes[0];
  return null;
}

/**
 * Tokenizes on whitespace while keeping #tags and attached punctuation
 * that belongs to priority/time tokens.
 */
export function tokenize(text: string): string[] {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

export function parseQuickAdd(input: QuickAddParseInput): QuickAddParsed {
  const projects = input.projects ?? [];
  const labels = input.labels ?? [];
  const tokens = tokenize(input.text);
  const consumed: string[] = [];
  const titleParts: string[] = [];

  let dueDate: number | null = null;
  let dueTimeMinutes: number | null = null;
  let priority: Priority | null = null;
  let tag: string | null = null;
  let projectId: string | null = null;
  let projectName: string | null = null;
  let labelId: string | null = null;
  let labelName: string | null = null;

  const take = (token: string) => {
    consumed.push(token);
  };

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const lower = token.toLowerCase();

    // Priority: p1, priority 1, !!
    if (/^p[1-4]$/i.test(token) || /^(highest|urgent|high|medium|med|normal|low)$/i.test(token)) {
      const mapped = mapPriorityToken(token);
      if (mapped !== null) {
        priority = mapped;
        take(token);
        continue;
      }
    }
    if (/^priority$/i.test(token) && tokens[i + 1]) {
      const mapped = mapPriorityToken(tokens[i + 1]);
      if (mapped !== null) {
        priority = mapped;
        take(token);
        take(tokens[i + 1]);
        i += 1;
        continue;
      }
    }

    // #tag → label first, else project
    if (token.startsWith("#") && token.length > 1) {
      const raw = token.slice(1).replace(/[_-]/g, " ");
      tag = raw;
      const asLabel = matchNamed(raw, labels);
      const asProject = matchNamed(raw, projects);
      if (asLabel) {
        labelId = asLabel.id;
        labelName = asLabel.name;
      } else if (asProject) {
        projectId = asProject.id;
        projectName = asProject.name;
      } else {
        labelName = raw;
        projectName = projectName ?? raw;
      }
      take(token);
      continue;
    }

    // @project (optional Todoist-like)
    if (token.startsWith("@") && token.length > 1) {
      const raw = token.slice(1).replace(/[_-]/g, " ");
      const asProject = matchNamed(raw, projects);
      if (asProject) {
        projectId = asProject.id;
        projectName = asProject.name;
      } else {
        projectName = raw;
      }
      take(token);
      continue;
    }

    // Relative dates
    if (lower === "today") {
      dueDate = addDaysLocal(input.nowMs, input.tzOffsetMinutes, 0);
      take(token);
      continue;
    }
    if (lower === "tomorrow" || lower === "tmr" || lower === "tmrw") {
      dueDate = addDaysLocal(input.nowMs, input.tzOffsetMinutes, 1);
      take(token);
      continue;
    }
    if (lower === "yesterday") {
      dueDate = addDaysLocal(input.nowMs, input.tzOffsetMinutes, -1);
      take(token);
      continue;
    }

    // "next friday" / "this monday"
    if ((lower === "next" || lower === "this") && tokens[i + 1]) {
      const dayName = tokens[i + 1].toLowerCase();
      const weekday = WEEKDAYS[dayName];
      if (weekday !== undefined) {
        const { weekday: today } = localParts(
          input.nowMs,
          input.tzOffsetMinutes,
        );
        if (lower === "this") {
          dueDate =
            today === weekday
              ? addDaysLocal(input.nowMs, input.tzOffsetMinutes, 0)
              : nextWeekday(input.nowMs, input.tzOffsetMinutes, weekday, 0);
        } else if (today === weekday) {
          // "next <today's weekday>" → one week from today
          dueDate = addDaysLocal(input.nowMs, input.tzOffsetMinutes, 7);
        } else {
          dueDate = nextWeekday(input.nowMs, input.tzOffsetMinutes, weekday, 0);
        }
        take(token);
        take(tokens[i + 1]);
        i += 1;
        continue;
      }
    }

    // Bare weekday
    if (WEEKDAYS[lower] !== undefined) {
      const weekday = WEEKDAYS[lower];
      const { weekday: today } = localParts(input.nowMs, input.tzOffsetMinutes);
      dueDate =
        today === weekday
          ? addDaysLocal(input.nowMs, input.tzOffsetMinutes, 0)
          : nextWeekday(input.nowMs, input.tzOffsetMinutes, weekday, 0);
      take(token);
      continue;
    }

    // ISO date YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(token)) {
      const ms = isoDateToDueDate(token, input.tzOffsetMinutes);
      if (ms !== null) {
        dueDate = ms;
        take(token);
        continue;
      }
    }

    // Time: 3pm, 15:00, 3:30pm — optionally preceded by "at"
    if (lower === "at" && tokens[i + 1]) {
      const mins = parseClockToken(tokens[i + 1]);
      if (mins !== null) {
        dueTimeMinutes = mins;
        if (dueDate === null) {
          dueDate = addDaysLocal(input.nowMs, input.tzOffsetMinutes, 0);
        }
        take(token);
        take(tokens[i + 1]);
        i += 1;
        continue;
      }
    }
    const clock = parseClockToken(token);
    if (clock !== null && /(am|pm|:)/i.test(token)) {
      dueTimeMinutes = clock;
      if (dueDate === null) {
        dueDate = addDaysLocal(input.nowMs, input.tzOffsetMinutes, 0);
      }
      take(token);
      continue;
    }

    titleParts.push(token);
  }

  // Apply time of day onto the due date when both are known.
  if (dueDate !== null && dueTimeMinutes !== null) {
    dueDate += dueTimeMinutes * 60_000;
  }

  const title = titleParts.join(" ").replace(/\s+/g, " ").trim();

  return {
    title,
    dueDate,
    dueTimeMinutes,
    priority,
    projectId,
    projectName,
    labelId,
    labelName,
    tag,
    consumed,
  };
}

/** True when the text looks like it has NL shortcuts worth parsing. */
export function looksLikeQuickAdd(text: string): boolean {
  const t = text.trim();
  if (t.length < 2) return false;
  return (
    /\b(today|tomorrow|tmr|tmrw|yesterday|next|monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|wed|thu|fri|sat|sun)\b/i.test(
      t,
    ) ||
    /\b(p[1-4]|priority\s*[1-4]|highest|urgent|high|medium|low)\b/i.test(t) ||
    /#[\w-]+/.test(t) ||
    /@[\w-]+/.test(t) ||
    /\b\d{1,2}(:\d{2})?\s*(am|pm)\b/i.test(t) ||
    /\b\d{4}-\d{2}-\d{2}\b/.test(t)
  );
}
