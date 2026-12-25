import type { Setting } from "../table";
import type { Settings } from "../values";

// Storage: what Trebell Code keeps on this computer, and the rules for what may go (SETTINGS-STORAGE-01, USAGE-HISTORY-01). The rules of the cleaning share one key, of which a change names its own alone.
const rules = (settings: Settings): Settings => (settings["storageCleanup"] ?? {}) as Settings;
const daysOf = (settings: Settings, rule: string): number | null => (typeof rules(settings)[rule] === "number" ? (rules(settings)[rule] as number) : null);
const DAYS = { kind: "number", min: 1, max: 3650, wrong: "settings.storage.days.wrong", empty: "settings.storage.never", unit: "settings.storage.days" } as const;
/** The value of Delete old steps while there is no such rule. */
export const NEVER = "never";
/** The value of Keep usage records while they are kept for good. */
export const ALWAYS = "always";

export const STORAGE: readonly Setting[] = [
  { id: "storage.shrink", name: "settings.storage.shrink", about: "settings.storage.shrink.about", place: "first", control: { kind: "own" }, words: "database disk size vacuum compact" },
  { id: "storage.now", name: "settings.storage.now", about: "settings.storage.now.about", place: "first", control: { kind: "own" }, words: "delete free space tidy" },
  {
    id: "storage.files", name: "settings.storage.files", about: "settings.storage.files.about", place: "first", came: null, control: DAYS,
    read: settings => daysOf(settings, "attachmentsAfterDays"), change: value => ({ storageCleanup: { attachmentsAfterDays: value } }), words: "attachments uploads pictures retention",
  },
  {
    id: "storage.terminals", name: "settings.storage.terminals", about: "settings.storage.terminals.about", place: "first", came: null, control: DAYS,
    read: settings => daysOf(settings, "terminalHistoryAfterDays"), change: value => ({ storageCleanup: { terminalHistoryAfterDays: value } }), words: "terminal history output retention",
  },
  {
    id: "storage.steps", name: "settings.storage.steps", about: "settings.storage.steps.about", place: "first", came: NEVER,
    control: {
      kind: "choice", options: [{ value: NEVER, name: "settings.storage.never" }, { value: "28", name: "settings.storage.steps.4weeks" }, { value: "56", name: "settings.storage.steps.8weeks" }, { value: "182", name: "settings.storage.steps.halfYear" }],
      // A number of days that was not set here still counts, so it shows as it is.
      other: value => ({ value, name: "settings.storage.steps.days", values: { count: Number(value) } }),
    },
    read: settings => String(daysOf(settings, "stepsAfterDays") ?? NEVER), change: value => ({ storageCleanup: { stepsAfterDays: value === NEVER ? null : Number(value) } }), words: "tool output commands history retention",
  },
  {
    id: "storage.usage", name: "usage.keep", about: "usage.keep.about", place: "more", came: ALWAYS,
    control: { kind: "choice", options: [{ value: ALWAYS, name: "usage.keep.always" }, { value: "365", name: "usage.time.years", values: { count: 1 } }, { value: "90", name: "usage.time.days", values: { count: 90 } }] },
    read: settings => String(settings["usageKeepDays"] ?? ALWAYS), change: value => ({ usageKeepDays: value === ALWAYS ? null : Number(value) }), words: "usage statistics retention history cost",
  },
];
