// Every string the new UI shows, by id (PRIN-VOICE-03). Components never write visible text themselves: they take it from here with
// t(id, values), and the strings check (tests/ui-next-strings.test.mjs) fails when a component draws text that is not one of these.
// docs/ui-spec/strings.md will list the ids with their text (R1-3); until it exists, this module holds them, in the voice of
// PRIN-VOICE-01: short plain words in sentence case, no exclamation marks, dashes as punctuation, three dots or filler.
//
// A sentence is one string, with named placeholders ({count}) for what changes, never pieces joined in code. A string that counts has
// its one and other forms. Words that are data (a model's text, a file name, an error's own message, a report) are not strings of the
// UI: they show as they come, inside an element marked data-tb-data, which the strings check leaves out.
//
// strings.md writes a step's status words, a file change's kinds and "under 1s" in lower case; the strings check takes every string as
// a sentence starts, so they are written here with a capital, the rest of their words as strings.md has them. For the same reason the
// one form of a count that starts with its number is written with {count} ("{count} step"), which reads "1 step", and a fold line whose
// turn took under a second is a whole sentence of its own (conv.fold.*UnderSecond), so "under 1s" reads in lower case inside it. A brand
// that starts in lower case keeps its maker's capitals (xAI): the strings check lists each such string, the only ones that start so.

export interface Plural {
  readonly one: string;
  readonly other: string;
}
export type StringEntry = string | Plural;
export type StringValues = Readonly<Record<string, string | number>>;

const STRINGS = {
  "app.name": "Trebell Code",
  "action.backToClassic": "Back to classic",
  "action.retry": "Retry",

  "sidebar.label": "Sidebar",
  "lane.label": "Conversation",
  "panel.name": "Right panel",
  "panel.noThread": "Open a thread to see its details here",

  "home.title": "No threads here yet",
  "thread.title": "This thread opens in the classic UI",
  "classic.threadsThere": "In this version, threads open in the classic UI.",

  "lane.opening": "Opening thread",

  "conv.toEnd": "Go to the end of the thread",
  "conv.toEnd.new": { one: "{count} new", other: "{count} new" },
  "conv.toEnd.withNew": { one: "Go to the end of the thread, 1 new", other: "Go to the end of the thread, {count} new" },
  "conv.history.loadEarlier": "Load earlier messages",
  "conv.history.loading": "Loading earlier messages",
  "conv.history.failed": "Could not load earlier messages.",

  "conv.row.failed": "This part of the conversation could not be shown.",
  "conv.row.reload": "Reload",
  "conv.step.unknown": "Unknown step: {kind}",
  "conv.message.steered": "Sent during the turn",
  "conv.message.files": "Files sent with this message",
  "conv.text.restartCut": "Cut off when Trebell restarted",
  "conv.code.language": "Code",
  "conv.code.copy": "Copy code",
  "conv.code.copied": "Copied",
  "conv.code.copyFailed": "Copy failed",
  "conv.context": { one: "Trebell context, 1 file", other: "Trebell context, {count} files" },
  "conv.context.tokens": { one: "{count} token", other: "{count} tokens" },
  "conv.notice.warning": "Warning",
  "conv.error.noMessage": "The turn failed without saying why.",
  "conv.end.noReply": "The turn finished without a reply.",
  "conv.compaction.running": "Compacting the thread's context",
  "conv.compaction.done": "Compacted the thread's context",
  "conv.compaction.failed": "Could not compact the thread's context",
  "conv.compaction.stopped": "The compaction stopped before it finished",

  "conv.reasoning": "Reasoning",
  "conv.reasoning.show": "Show the reasoning",
  "conv.reasoning.hide": "Hide the reasoning",

  "conv.step.read": "Read {file}",
  "conv.step.readFile": "Read file",
  "conv.step.edited": "Edited {file}",
  "conv.step.edit": "Edit {file}",
  "conv.step.wrote": "Wrote {file}",
  "conv.step.write": "Write {file}",
  "conv.step.editedFiles": { one: "Edited 1 file", other: "Edited {count} files" },
  "conv.step.editFiles": { one: "Edit 1 file", other: "Edit {count} files" },
  "conv.step.lookedFor": "Looked for {text}",
  "conv.step.lookedForIn": "Looked for {text} in {folder}",
  "conv.step.listed": "Listed {pattern}",
  "conv.step.listedIn": "Listed {pattern} in {folder}",
  "conv.step.lookedIn": "Looked in {folder}",
  "conv.step.lookedThrough": "Looked through the files",
  "conv.step.commandUnnamed": "A command",
  "conv.step.tool": "{namespace} / {tool}",
  "conv.step.mcpTool": "{server} / {tool}",
  "conv.step.webSearch": "Web search: {query}",
  "conv.step.webSearchUnnamed": "Web search",
  "conv.step.imageView": "Looked at {file}",
  "conv.step.imageViewUnnamed": "Looked at an image",
  "conv.step.imageGeneration": "Made an image",
  "conv.step.show": "Show the step's details",
  "conv.step.hide": "Hide the step's details",
  "conv.step.exitCode": "Exit code {code}",
  "conv.step.cutAfter": { one: "{count} more line not shown", other: "{count} more lines not shown" },
  "conv.step.cutBefore": { one: "{count} earlier line not shown", other: "{count} earlier lines not shown" },
  "conv.step.change.added": "Added",
  "conv.step.change.changed": "Changed",
  "conv.step.change.deleted": "Deleted",
  "conv.step.change.moved": "Moved to {path}",

  "conv.status.running": "Running",
  "conv.status.done": "Done",
  "conv.status.failed": "Failed",
  "conv.status.declined": "Declined",
  "conv.status.notAllowed": "Not allowed",
  "conv.status.notRun": "Not run",
  "conv.status.awaitingApproval": "Waiting for approval",
  "conv.status.stopped": "Stopped",
  "conv.status.pending": "Waiting to start",

  "conv.group.line.1": "{steps}: {kind1}",
  "conv.group.line.2": "{steps}: {kind1}, {kind2}",
  "conv.group.line.3": "{steps}: {kind1}, {kind2}, {kind3}",
  "conv.group.line.4": "{steps}: {kind1}, {kind2}, {kind3}, {kind4}",
  "conv.group.line.5": "{steps}: {kind1}, {kind2}, {kind3}, {kind4}, {kind5}",
  "conv.group.line.6": "{steps}: {kind1}, {kind2}, {kind3}, {kind4}, {kind5}, {kind6}",
  "conv.group.steps": { one: "{count} step", other: "{count} steps" },
  "conv.group.kind.command": { one: "{count} command", other: "{count} commands" },
  "conv.group.kind.edit": { one: "{count} edit", other: "{count} edits" },
  "conv.group.kind.write": { one: "{count} write", other: "{count} writes" },
  "conv.group.kind.search": { one: "{count} search", other: "{count} searches" },
  "conv.group.kind.read": { one: "{count} read", other: "{count} reads" },
  "conv.group.kind.other": { one: "{count} other step", other: "{count} other steps" },
  "conv.group.failed": { one: "{count} failed", other: "{count} failed" },

  "conv.wait.rateLimit": "{provider} is limiting requests. Trying again in {countdown}.",
  "conv.wait.network": "Waiting for the network. Trying again in {countdown}.",
  "conv.wait.server": "{provider} answered with a server error. Trying again in {countdown}.",
  "conv.wait.provider": "{provider} is busy. Trying again in {countdown}.",
  "conv.wait.try": "Try {attempt} of {maxAttempts}",
  "conv.wait.someProvider": "Your model provider",

  "conv.working.sending": "Sending",
  "conv.working.step.clone": "Waiting for the repository to finish cloning",
  "conv.working.step.files": "Checking the attached files",
  "conv.working.step.compaction": "Compacting the thread first",
  "conv.working.step.thread": "Creating the thread",
  "conv.working.step.worktree": "Preparing a worktree",
  "conv.working.step.checkpoint": "Saving a checkpoint",
  "conv.working.step.context": "Reading the repository",
  "conv.working.step.goal": "Setting the goal",
  "conv.working.step.turn": "Starting the turn",
  "conv.working": "Working",
  "conv.working.waiting": "Waiting for you",
  "conv.working.stopping": "Stopping",
  "conv.live.call": "Calling {model}",
  "conv.live.answering": "{model} is answering",
  "conv.live.steps": { one: "{step} and 1 more", other: "{step} and {count} more" },
  "conv.turn.meta": "{harness}, {model}, {access}",
  "conv.turn.metaNoAccess": "{harness}, {model}",
  "conv.forceStop": "Force stop",
  "conv.stop.unanswered": {
    one: "{harness} has not stopped this turn 1 second after Stop. Force stop ends the turn and closes its session, and your next message starts it again.",
    other: "{harness} has not stopped this turn {count} seconds after Stop. Force stop ends the turn and closes its session, and your next message starts it again.",
  },

  "conv.fold.finished": { one: "Finished in {duration}, 1 step", other: "Finished in {duration}, {count} steps" },
  "conv.fold.finishedNoSteps": "Finished in {duration}",
  "conv.fold.finishedUntimed": { one: "Finished, 1 step", other: "Finished, {count} steps" },
  "conv.fold.finishedBare": "Finished",
  "conv.fold.stopped": { one: "Stopped in {duration}, 1 step", other: "Stopped in {duration}, {count} steps" },
  "conv.fold.stoppedNoSteps": "Stopped in {duration}",
  "conv.fold.stoppedUntimed": { one: "Stopped, 1 step", other: "Stopped, {count} steps" },
  "conv.fold.stoppedBare": "Stopped",
  "conv.fold.failed": { one: "Failed in {duration}, 1 step", other: "Failed in {duration}, {count} steps" },
  "conv.fold.failedNoSteps": "Failed in {duration}",
  "conv.fold.failedUntimed": { one: "Failed, 1 step", other: "Failed, {count} steps" },
  "conv.fold.failedBare": "Failed",
  "conv.fold.finishedUnderSecond": { one: "Finished in under 1s, 1 step", other: "Finished in under 1s, {count} steps" },
  "conv.fold.finishedUnderSecondNoSteps": "Finished in under 1s",
  "conv.fold.stoppedUnderSecond": { one: "Stopped in under 1s, 1 step", other: "Stopped in under 1s, {count} steps" },
  "conv.fold.stoppedUnderSecondNoSteps": "Stopped in under 1s",
  "conv.fold.failedUnderSecond": { one: "Failed in under 1s, 1 step", other: "Failed in under 1s, {count} steps" },
  "conv.fold.failedUnderSecondNoSteps": "Failed in under 1s",
  "conv.fold.show": "Show the turn's work",
  "conv.fold.hide": "Hide the turn's work",

  "harness.native": "Trebell Native",
  "harness.codex": "Codex",
  "harness.claude": "Claude Code",
  "harness.cursor": "Cursor",
  "harness.grok": "Grok Build",
  "harness.opencode": "OpenCode",
  "harness.antigravity": "Antigravity",
  "harness.muse": "Muse Code",
  "access.supervised": "Supervised",
  "access.edits": "Auto-accept edits",
  "access.auto": "Auto",
  "access.full": "Full access",
  "access.readOnly": "Read only",
  "provider.openai": "OpenAI",
  "provider.anthropic": "Anthropic",
  "provider.gemini": "Google Gemini",
  "provider.xai": "xAI",
  "provider.meta": "Meta",
  "provider.agentrouter": "AgentRouter",
  "provider.justworker": "JustWorker.icu",
  "provider.hcnsec": "HCNSec.cn",
  "provider.vyceai": "VyceAi",

  "format.duration.underSecond": "Under 1s",
  "format.duration.seconds": "{seconds}s",
  "format.duration.minutes": "{minutes}m {seconds}s",
  "format.duration.minutesOnly": "{minutes}m",
  "format.duration.hours": "{hours}h {minutes}m",
  "format.duration.hoursOnly": "{hours}h",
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
  "gallery.entry.threads": "Threads opened in turn, with their earlier turns, their places and the cache",
  "gallery.threads.list": "Threads",
  "gallery.threads.notice": "A notice above the conversation",
  "gallery.threads.draft": "A draft under the conversation",
  "gallery.conversation.reload": "Open it again after a reload",
  "gallery.conversation.sequence.liveTurn": "A Native turn with its context, a warning, a steered message and its reply",
  "gallery.conversation.sequence.storedTurns": "A thread opened again: imported replies, a reply a restart cut off and an unknown step",
  "gallery.conversation.sequence.turnEnds": "Turns that failed, finished without a reply or stopped",
  "gallery.conversation.sequence.compactions": "Compactions: the person's Compact, a send's and a refused one",
  "gallery.conversation.sequence.reopenedCompaction": "A thread compacted through its third turn, opened again",
  "gallery.conversation.sequence.outOfDate": "The shown thread out of date, read again",
  "gallery.conversation.sequence.brokenRow": "A row that breaks while drawing",
  "gallery.conversation.sequence.longReplies": "Long replies and code blocks",
  "gallery.conversation.sequence.toolTurn": "A Native turn of tools: a search, a read, the tests and a write",
  "gallery.conversation.sequence.parallel": "Reads side by side, and writes that wait on their approval",
  "gallery.conversation.sequence.reasoning": "A turn that thinks before it writes",
  "gallery.conversation.sequence.folds": "Stored turns that fold, their steps grouped and opened",
  "gallery.conversation.sequence.stopped": "A turn that ended while its step ran, and a stopped turn",
  "gallery.conversation.sequence.stopping": "A Stop the turn does not answer",
  "gallery.conversation.sequence.resumedRunning": "A thread opened while its command runs",
  "gallery.conversation.sequence.clock": "The working line's clock, and each turn's model",
  "gallery.conversation.sequence.waits": "Waits to send a call again",
  "gallery.conversation.sequence.brokenStep": "A command step that breaks while drawing",
  "gallery.conversation.sequence.markdownReply": "A reply in Markdown whose code block closes as it streams",
  "gallery.conversation.sequence.markdownStream": "A 20 KB reply in Markdown at the server's pace",
  "gallery.conversation.sequence.markdownFirst": "The first reply after a load, in Markdown",
  "gallery.conversation.sequence.markdownResync": "A missing piece of a Markdown reply, read again",
  "gallery.conversation.sequence.markdownKinds": "A reply in Markdown with a heading, a list, a table, links and a code block",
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
