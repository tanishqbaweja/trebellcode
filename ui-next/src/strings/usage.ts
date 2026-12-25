import type { StringEntry } from "./strings";

/** The words of Usage: so far how long its records are kept (docs/ui-spec/strings.md, 10-usage). */
export const USAGE_STRINGS = {
  "usage.time.days": { one: "{count} day", other: "{count} days" },
  "usage.time.years": { one: "{count} year", other: "{count} years" },
  "usage.keep": "Keep usage records",
  "usage.keep.about": "What each turn used and cost, for the Usage window.",
  "usage.keep.always": "Always",
  "usage.keep.question": { one: "Delete {count} record older than that?", other: "Delete {count} records older than that?" },
  "usage.keep.question.about": "They cannot be brought back.",
} as const satisfies Readonly<Record<string, StringEntry>>;
