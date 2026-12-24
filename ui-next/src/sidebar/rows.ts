import type { ThreadFeedRecord } from "../protocol/wire";
import { t, type StringId, type StringValues } from "../strings/strings";

// What a thread's row shows (SIDEBAR-ROW-01, SIDEBAR-STATUS-01), worked out from its feed record alone: the sidebar never works a status
// out from the frames it saw or from its own clock (PRIN-THIN-01). Only the age is the window's, as it reads the server's time against
// its own clock, through the clock's offset (PRIN-VOICE-02).

/** The row's state, the mark's: what waits on the person first, then a Stop, the turn at work or a send on its way, then unseen ends. */
export type RowState = "approval" | "question" | "form" | "stopping" | "working" | "sending" | "failed" | "finished" | "idle";

export function rowState(record: Pick<ThreadFeedRecord, "pending" | "run" | "unseen">): RowState {
  if (record.pending) return record.pending;
  if (record.run === "stopping") return "stopping";
  if (record.run === "working") return "working";
  if (record.run === "starting") return "sending";
  if (record.unseen === "failed") return "failed";
  if (record.unseen === "finished") return "finished";
  return "idle";
}

const STATE_WORDS: Readonly<Record<Exclude<RowState, "idle">, StringId>> = {
  approval: "sidebar.status.approval",
  question: "sidebar.status.question",
  form: "sidebar.status.form",
  stopping: "sidebar.status.stopping",
  working: "sidebar.status.working",
  sending: "sidebar.status.sending",
  failed: "sidebar.status.failed",
  finished: "sidebar.status.finished",
};

/** The word of a row's mark, which leads its tooltip and its name for a screen reader; none for a thread with no mark. */
export const stateWord = (state: RowState): StringId | null => (state === "idle" ? null : STATE_WORDS[state]);

/** Whether the row's mark pulses: the working mark while the turn works or a send is on its way (PRIN-MOTION-01 decides when it may). */
export const markPulses = (state: RowState): boolean => state === "working" || state === "sending";

/** A text the row shows: one of the string module's, with its values, or words that are data (a date in the person's locale). */
export type Shown = { readonly id: StringId; readonly values?: StringValues } | { readonly data: string };

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** A date as a list shows it, in the person's locale: the month and the day, and the year when it is not this year's. */
function listDate(atMs: number, nowMs: number, locale: string | undefined): string {
  const at = new Date(atMs);
  const sameYear = at.getFullYear() === new Date(nowMs).getFullYear();
  return new Intl.DateTimeFormat(locale, sameYear ? { month: "short", day: "numeric" } : { month: "short", day: "numeric", year: "numeric" }).format(at);
}

/** An age as lists read it (PRIN-VOICE-02): now, 5m, 3h, 2d, then the date in the person's locale past 7 days. */
export function ageOf(atMs: number, nowMs: number, locale?: string): Shown {
  const age = Math.max(0, nowMs - atMs);
  if (age < MINUTE) return { id: "format.age.now" };
  if (age < HOUR) return { id: "format.age.minutes", values: { minutes: Math.floor(age / MINUTE) } };
  if (age < DAY) return { id: "format.age.hours", values: { hours: Math.floor(age / HOUR) } };
  const days = Math.floor(age / DAY);
  if (days <= 7) return { id: "format.age.days", values: { days } };
  return { data: listDate(atMs, nowMs, locale) };
}

/** A date and time in full, in the person's locale, for a tooltip. */
export const fullDateTime = (atMs: number, locale?: string): string => new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(atMs));

/** When a snoozed thread wakes, as its row reads it: the day and the time within a week, else the date and the time. */
export function wakeTime(atMs: number, nowMs: number, locale?: string): string {
  const options: Intl.DateTimeFormatOptions = atMs - nowMs < 6 * DAY ? { weekday: "short", hour: "numeric", minute: "2-digit" } : { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" };
  return new Intl.DateTimeFormat(locale, options).format(new Date(atMs));
}

/**
 * What a row shows at its end: its age, or for a snoozed thread when it wakes, and "Due to wake" once that time has passed while it is
 * still snoozed (no window woke it, WIRE-COEXIST-04).
 */
export function rowEnd(record: Pick<ThreadFeedRecord, "section" | "snoozedUntil" | "activityAtMs">, nowMs: number, locale?: string): Shown {
  if (record.section.kind === "snoozed" && record.snoozedUntil !== null) {
    return record.snoozedUntil <= nowMs ? { id: "sidebar.row.wakeDue" } : { id: "sidebar.row.wakes", values: { time: wakeTime(record.snoozedUntil, nowMs, locale) } };
  }
  return ageOf(record.activityAtMs, nowMs, locale);
}

// A whole path that is a filesystem root: "/", "\", "C:", "C:\" or "C:/", also behind a "\\?\" or "\\.\" device prefix.
const ROOT = /^(?:[\\/]{2}[?.][\\/])?(?:[a-z]:)?[\\/]*$/i;

/**
 * A project's name as a row's tooltip gives it: its folder's own name (the classic's workspaceLabel, ui/src/workspace-label.js:6), or for
 * a root the path itself. The projects list's own names come with the read of the projects (LAYOUT-START-01).
 */
export function folderName(path: string): string {
  const trimmed = path.trim();
  if (ROOT.test(trimmed)) return trimmed;
  return trimmed.split(/[\\/]+/).filter(Boolean).pop() ?? trimmed;
}

const HARNESS_NAMES: Readonly<Record<string, StringId>> = {
  native: "harness.native",
  codex: "harness.codex",
  claude: "harness.claude",
  cursor: "harness.cursor",
  grok: "harness.grok",
  opencode: "harness.opencode",
  antigravity: "harness.antigravity",
  muse: "harness.muse",
};

/** A harness by the name the classic gives it (PRIN-NATIVE-01), or as its id says for one Trebell has no name for. */
export const harnessName = (harness: string): Shown => {
  if (!harness) return { id: "sidebar.harness.agent" };
  const id = Object.hasOwn(HARNESS_NAMES, harness) ? HARNESS_NAMES[harness] : undefined;
  return id ? { id } : { data: harness };
};
/** The same name as words, for a sentence or a label that holds it. */
export const harnessWords = (harness: string): string => {
  const name = harnessName(harness);
  return "data" in name ? name.data : t(name.id);
};

/** Whether a thread runs on another harness than Trebell Native, which its row names in a chip. */
export const otherHarness = (record: Pick<ThreadFeedRecord, "harness">): boolean => record.harness !== "native";

/** The pull request chip: the first one's number, and how many more ("#42", "#42 +1"); null for a thread with none. */
export function pullRequestChip(record: Pick<ThreadFeedRecord, "pullRequests">, format: (value: number) => string = String): string | null {
  const [first, ...more] = record.pullRequests;
  if (!first) return null;
  return more.length > 0 ? `#${format(first.number)} +${format(more.length)}` : `#${format(first.number)}`;
}
