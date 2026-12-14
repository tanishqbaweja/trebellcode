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

  "conv.row.failed": "This part of the conversation could not be shown.",
  "conv.row.reload": "Reload",
  "conv.step.unknown": "Unknown step: {kind}",
  "conv.message.steered": "Sent during the turn",
  "conv.message.files": "Files sent with this message",
  "conv.text.restartCut": "Cut off when Trebell restarted",
  "conv.context": { one: "Trebell context, 1 file", other: "Trebell context, {count} files" },
  "conv.context.tokens": { one: "{count} token", other: "{count} tokens" },
  "conv.notice.warning": "Warning",
  "conv.error.noMessage": "The turn failed without saying why.",
  "conv.end.noReply": "The turn finished without a reply.",
  "conv.compaction.running": "Compacting the thread's context",
  "conv.compaction.done": "Compacted the thread's context",
  "conv.compaction.failed": "Could not compact the thread's context",
  "conv.compaction.stopped": "The compaction stopped before it finished",

  "format.tokens.thousands": "{value}k",
  "format.tokens.millions": "{value}M",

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
  "gallery.entry.timeline": "A long timeline in a virtual list",
  "gallery.timeline.rows": { one: "{count} row", other: "{count} rows" },
  "gallery.entry.player": "A frame player that replays the server's frames into a store",
  "gallery.player.intro": "Plays a sequence of the server's frames into a store of this page's own. Each row draws one item from the store, and counts how often it drew.",
  "gallery.player.sequences": "Sequences",
  "gallery.player.sequence.nativeTurn": "A Native turn with commentary, tools and a final reply",
  "gallery.player.sequence.approval": "An approval request",
  "gallery.player.sequence.replacedAttempt": "A replaced attempt",
  "gallery.player.sequence.reconnectGap": "A reconnect with a gap",
  "gallery.player.sequence.endedDuringDrop": "A turn that ends while the socket is down",
  "gallery.player.sequence.outOfOrder": "Deltas out of order and repeated",
  "gallery.player.step": "Step",
  "gallery.player.play": "Play at its pace",
  "gallery.player.playFaster": "Play faster",
  "gallery.player.pause": "Pause",
  "gallery.player.restart": "Start again",
  "gallery.player.position": "Step {step} of {steps}",
  "gallery.player.items": "Items",
  "gallery.player.state": "The store",
  "gallery.player.sent": "Requests the window sent",
  "gallery.entry.conversation": "A conversation drawn from the server's frames",
  "gallery.entry.conversationRows": "The conversation's rows, one of each kind",
  "gallery.conversation.reload": "Open it again after a reload",
  "gallery.conversation.sequence.liveTurn": "A Native turn with its context, a warning, a steered message and its reply",
  "gallery.conversation.sequence.storedTurns": "A thread opened again: imported replies, a reply a restart cut off and an unknown step",
  "gallery.conversation.sequence.turnEnds": "Turns that failed, finished without a reply or stopped",
  "gallery.conversation.sequence.compactions": "Compactions: the person's Compact, a send's and a refused one",
  "gallery.conversation.sequence.reopenedCompaction": "A thread compacted through its third turn, opened again",
  "gallery.conversation.sequence.outOfDate": "The shown thread out of date, read again",
  "gallery.conversation.sequence.brokenRow": "A row that breaks while drawing",
  "gallery.conversation.sequence.longReplies": "Long replies and code blocks",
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
