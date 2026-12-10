// Every string the new UI shows, by id (PRIN-VOICE-03). Components never write visible text themselves: they take it from here with
// t(id, values), and the strings check (tests/ui-next-strings.test.mjs) fails when a component draws text that is not one of these.
// docs/ui-spec/strings.md will list the ids with their text (R1-3); until it exists, this module holds them, in the voice of
// PRIN-VOICE-01: short plain words in sentence case, no exclamation marks, dashes as punctuation, three dots or filler.
//
// A sentence is one string, with named placeholders ({count}) for what changes, never pieces joined in code. A string that counts has
// its one and other forms. Words that are data (a model's text, a file name, an error's own message, a report) are not strings of the
// UI: they show as they come, inside an element marked data-tb-data, which the strings check leaves out.

export interface Plural {
  readonly one: string;
  readonly other: string;
}
export type StringEntry = string | Plural;
export type StringValues = Readonly<Record<string, string | number>>;

const STRINGS = {
  "app.name": "Trebell Code",
  "action.backToClassic": "Back to classic",

  "sidebar.label": "Sidebar",
  "lane.label": "Conversation",
  "panel.name": "Right panel",
  "panel.noThread": "Open a thread to see its details here",

  "home.title": "No threads here yet",
  "thread.title": "This thread opens in the classic UI",
  "classic.threadsThere": "In this version, threads open in the classic UI.",

  "error.heading": "The new UI stopped working",
  "error.safe": "Your threads and any running turns are safe on Trebell's server.",
  "error.noMessage": "The error has no message.",
  "error.copy": "Copy error",
  "error.copied": "Copied",
  "error.copyFailed": "Copy failed",
  "error.reload": "Reload",
  "error.reportLabel": "Error report",
  "error.report.heading": "Trebell Code new UI error report",
  "error.report.error": "Error: {name}: {message}",
  "error.report.stack": "Stack:",
  "error.report.noStack": "Stack: none",
  "error.report.address": "Address: {address}",
  "error.report.build": "Build: {build}",
  "error.report.server": "Server version: {version}",
  "error.report.serverUnknown": "Server version: not known",
  "error.report.time": "Time: {time}",
  "error.report.platform": "Platform: {platform}",
  "error.report.platformUnknown": "Platform: not known",

  "gallery.title": "Gallery",
  "gallery.intro": "Each entry draws a part of the new UI in one state, for development and tests.",
  "gallery.index": "All entries",
  "gallery.missing": "The gallery has no entry named {entry}.",
  "gallery.entry.shell": "The shell with Home",
  "gallery.entry.shellPanel": "The shell with the right panel open",
  "gallery.entry.thread": "The shell with a thread",
  "gallery.entry.errorScreen": "The error screen",
  "gallery.entry.crash": "A part that fails while drawing",
  "gallery.sampleError": "A sample error the gallery shows",
  "gallery.crashError": "The gallery's crash entry failed while drawing",
  "gallery.entry.timelineVirtua": "A long timeline drawn by virtua",
  "gallery.entry.timelineTanstack": "A long timeline drawn by TanStack Virtual",
  "gallery.entry.timelineLegend": "A long timeline drawn by Legend List",
  "timeline.rows": { one: "{count} row", other: "{count} rows" },
} as const satisfies Record<string, StringEntry>;

export type StringId = keyof typeof STRINGS;

/** Every string by id, for the strings check and the gallery. */
export const strings: Readonly<Record<StringId, StringEntry>> = STRINGS;

const numbers = new Intl.NumberFormat("en-US");
const plurals = new Intl.PluralRules("en-US");

/** A string's text with its placeholders filled: a number reads with thousands separators, and a plural takes the form of its count. */
export function format(entry: StringEntry, values?: StringValues): string {
  const template = typeof entry === "string" ? entry : plurals.select(Number(values?.["count"] ?? 0)) === "one" ? entry.one : entry.other;
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) => {
    const value = values?.[name];
    if (value === undefined) return placeholder;
    return typeof value === "number" ? numbers.format(value) : value;
  });
}

/** The string with this id, its placeholders filled from values. */
export function t(id: StringId, values?: StringValues): string {
  return format(STRINGS[id], values);
}
