import { isProposal, isQuestionItem, isTextItem, isUserMessageItem, type ContextRoom, type ItemKind, type TurnRetry } from "../protocol/wire";
import { insertRequests, questionRow, requestsByTurn, type RequestRow } from "../requests/rows";
import type { CompactionRecord, ItemRecord, SendRecord, SubmissionRecord, TurnRecord } from "../store/records";
import { itemKey, openingClientId, openingMessage, selectChoices, threadOwner, turnItems, turnKey, type ThreadView, type TrebellState } from "../store/store";
import type { Visibility } from "../settings/next-ui";
import { planIsLong } from "./proposed-plan";
import { reasoningItemText } from "./reasoning-text";
import { stepAction, stepLines, stepStatus, TOOL_KINDS, type StepAction, type ToolItem } from "./steps";

// The conversation's rows (03-conversation): one column of rows in the order things happened, worked out from the store alone
// (PRIN-THIN-01). Each turn reads its message, then the turn's line (the working line while it runs, the fold line once it ends), then
// its items in the order they started, then how it ended when it ended without an answer, and, while it runs, the live tool line at its
// end; a compaction's divider sits between the turns where it happened. A send of this window whose turn has not started reads its
// message and its working line, after the thread's turns, from the press of Send on. Every row has one key from its first frame to its
// last (CONV-ROWS-01), which the virtual list keeps its measured height by: a send's message and line keep theirs once its turn starts.
//
// A row holds what decides that it is there and what it is, never what grows: a message, a text, a step or a thought reads its own item
// from the store, so a streamed delta draws its own row and changes no row here (PERF-P1). The rows are worked out again on every change
// of the store, and a row, a turn's rows and the whole list keep their objects while nothing in them changed, so the list draws again only
// when a row comes, goes or changes what it is.
//
// A turn's work folds under its line (CONV-FOLD-01): a turn that completed or failed folds by itself when it ends, a stopped one stays
// open while it is the thread's newest, and the person's press on the line folds or opens it whatever its state. Folded, a turn keeps in
// view what CONV-FOLD-02 keeps: its messages, notices, failed steps, its answer, how it ended and what it did to files. Opened again once it has ended, runs of
// two or more steps show as one group line each (CONV-GROUP-01). An item of a kind the window does not know shows as one line naming its
// kind (WIRE-SHAPE-02).

/**
 * The person's message: the turn's own, its first message, or one the person steered into the running turn, where it went in; or a
 * send of this window whose turn has not started, shown as the person sent it (CONV-MSG-01).
 */
export interface MessageRow {
  readonly kind: "message";
  readonly key: string;
  /** The message's item and its turn, or null while the row shows a send (sendId). */
  readonly itemKey: string | null;
  readonly turnKey: string | null;
  /** The client id of the send the row shows until its turn starts, or null. */
  readonly sendId: string | null;
  readonly turnId: string | null;
  readonly steered: boolean;
}

/**
 * The turn's line: the working line while the turn runs, the fold line once it ends, in the same place under one key (CONV-LIVE-01).
 * Before its turn exists it is the line of the send that starts it (sendId), and names the send's steps.
 */
export interface TurnLineRow {
  readonly kind: "turnLine";
  readonly key: string;
  readonly turnKey: string | null;
  readonly turnId: string | null;
  /** The client id of the send whose line it is until its turn starts, or null. */
  readonly sendId: string | null;
  /** Whether the turn's work shows: the person's choice, else CONV-FOLD-01's rules. */
  readonly open: boolean;
  /** The turn's tool steps, of every status, and those of them that read failed (CONV-FOLD-01, CONV-STEP-03). */
  readonly steps: number;
  readonly failed: number;
}

/** A stretch of the model's text: a text segment, or a turn's reply as one text (agentMessage). */
export interface TextRow {
  readonly kind: "text";
  readonly key: string;
  readonly itemKey: string;
  readonly turnKey: string;
  readonly turnId: string;
  /** A reply a restart of Trebell cut off: it reads as commentary under a note, and is never the turn's answer. */
  readonly restartCut: boolean;
  /** A plan its harness proposes (CONV-PROPOSAL-01), shown whole or, a long one of an earlier turn, by its beginning; null for any other text. */
  readonly proposal: "whole" | "folded" | null;
}

/** The model's reasoning: one quiet line that opens to the whole thought (CONV-REASON-01). */
export interface ReasoningRow {
  readonly kind: "reasoning";
  readonly key: string;
  readonly itemKey: string;
  readonly turnKey: string;
  readonly turnId: string;
}

/** A tool step on one line (CONV-STEP-01), which opens to what it did (CONV-STEP-02). */
export interface StepRow {
  readonly kind: "step";
  readonly key: string;
  readonly itemKey: string;
  readonly itemId: string;
  readonly turnKey: string;
  readonly turnId: string;
}

/** Two or more steps that followed each other with no text between them, in an opened fold of a finished turn (CONV-GROUP-01). */
export interface GroupRow {
  readonly kind: "group";
  readonly key: string;
  readonly turnId: string;
  readonly open: boolean;
  readonly steps: number;
  readonly failed: number;
  readonly command: number;
  readonly edit: number;
  readonly write: number;
  readonly search: number;
  readonly read: number;
  readonly other: number;
  /** The lines its edits added and removed, together. */
  readonly added: number;
  readonly removed: number;
}

/** That the rule of Storage deleted the turn's steps (SETTINGS-STORAGE-01): the first line of its work, once the turn is opened (CONV-FOLD-01). */
export interface StepsRemovedRow {
  readonly kind: "stepsRemoved";
  readonly key: string;
  readonly turnId: string;
  readonly count: number;
  readonly atMs: number;
}

/** The plan or to-do list a harness keeps for its turn (CONV-PLAN-01), in the place where its first one came. */
export interface PlanRow {
  readonly kind: "plan";
  readonly key: string;
  readonly turnKey: string;
  readonly turnId: string;
}

/** A request of the turn's that its harness sends again by itself (CONV-RETRY-01), in the place where it came. */
export interface RetryRow {
  readonly kind: "retry";
  readonly key: string;
  readonly turnKey: string;
  readonly turnId: string;
  readonly retryId: string;
}

/** A notice the turn keeps as an item: the repository context the message went with, the thread moving to a new session, or what the harness itself says to the person. */
export interface NoticeRow {
  readonly kind: "notice";
  readonly key: string;
  readonly itemKey: string;
  readonly turnKey: string;
  readonly turnId: string;
}

/** A step of the send that started the turn which failed but let the turn go on, in the server's words; the window that sent alone has it. */
export interface SendNoticeRow {
  readonly kind: "sendNotice";
  readonly key: string;
  /** The turn the send started, or null while it has not started. */
  readonly turnId: string | null;
  readonly step: string;
  readonly notice: string;
}

/**
 * That the thread goes on with another model or Thinking level than the turn before it ran with (CONV-CHOICE-01): a line across the lane
 * before the message that did. Each is null when it stayed as it was.
 */
export interface ChoiceRow {
  readonly kind: "choice";
  readonly key: string;
  /** The model's name. */
  readonly model: string | null;
  readonly effort: string | null;
}

/** What the harness said after the thread's last turn, in no turn of its own (CONV-NOTICE-01). */
export interface HostNoteRow {
  readonly kind: "hostNote";
  readonly key: string;
  readonly message: string;
}

/** Whether a turn is a compaction's own: every step of it is one, and its message, if it has any, is a harness's own /compact (CONV-COMPACT-01). */
const compactsOnly = (items: readonly ItemRecord[]): boolean => {
  const steps = items.filter(item => item.type !== "userMessage");
  return steps.length > 0 && steps.every(item => item.type === "contextCompaction") && items.every(item => item.type !== "userMessage" || asksToCompact(item));
};
const asksToCompact = (item: ItemRecord): boolean => isUserMessageItem(item) && item.content.map(part => ("text" in part ? part.text : "")).join("").trim() === "/compact";

/** How a turn that has no answer ended: its error, a usage limit of its harness's (CONV-LIMIT-01), what stopped it when the person did not, or that it finished without a reply (CONV-ERROR-01). */
export interface EndRow {
  readonly kind: "end";
  readonly key: string;
  readonly turnKey: string;
  readonly turnId: string;
  readonly state: "failed" | "limit" | "stopped" | "noReply";
}

/** What an ended turn did to files, all together (CONV-CHANGES-01): its last row, in view however its work is folded. */
export interface ChangesRow {
  readonly kind: "changes";
  readonly key: string;
  readonly turnKey: string;
  readonly turnId: string;
}

/** The live tool line at the end of a running turn: what the turn does now (CONV-LIVE-02). */
export interface LiveRow {
  readonly kind: "live";
  readonly key: string;
  readonly turnKey: string;
  readonly turnId: string;
}

/** A compaction's divider (CONV-COMPACT-01), between the turns or, for one its harness ran in a turn, where it happened there. */
export interface CompactionRow {
  readonly kind: "compaction";
  readonly key: string;
  readonly state: CompactionRecord["state"];
  readonly reason: string | null;
  readonly context: ContextRoom | null;
  /** When it started, for one between the turns. One that is an item of a turn has its start with the item's times. */
  readonly startedAtMs: number | null;
  readonly turnKey: string | null;
  readonly itemKey: string | null;
}

/** An item of a kind the window does not know: one step line naming its kind. */
export interface UnknownRow {
  readonly kind: "unknown";
  readonly key: string;
  readonly itemKey: string;
  readonly turnKey: string;
  readonly turnId: string;
  readonly itemKind: string;
}

export type ConversationRow =
  | MessageRow
  | TurnLineRow
  | TextRow
  | ReasoningRow
  | StepRow
  | GroupRow
  | StepsRemovedRow
  | PlanRow
  | RetryRow
  | NoticeRow
  | SendNoticeRow
  | RequestRow
  | EndRow
  | ChangesRow
  | LiveRow
  | CompactionRow
  | ChoiceRow
  | HostNoteRow
  | UnknownRow;
export type RowKind = ConversationRow["kind"];

// Every item kind of the wire contract (WIRE-SHAPE-02): a kind not listed here is one the window does not know. Written as a record of
// the contract's kinds, so a kind the contract adds fails the typecheck until it is placed here.
const KNOWN_KINDS: Readonly<Record<ItemKind, true>> = {
  userMessage: true,
  textSegment: true,
  agentMessage: true,
  reasoning: true,
  plan: true,
  commandExecution: true,
  fileChange: true,
  mcpToolCall: true,
  dynamicToolCall: true,
  webSearch: true,
  imageView: true,
  imageGeneration: true,
  context: true,
  contextCompaction: true,
  sessionHandoff: true,
  collabAgentToolCall: true,
  subAgentActivity: true,
  enteredReviewMode: true,
  exitedReviewMode: true,
  notice: true,
  question: true,
};
const isKnownKind = (kind: string): boolean => Object.hasOwn(KNOWN_KINDS, kind);

// The steps of a send whose failure lets the turn go on, with a notice (WIRE-SUBMIT-02).
const NOTICE_STEPS: ReadonlySet<string> = new Set(["checkpoint", "context"]);

/** A row's key, from the parts that name it: a JSON array, so no two parts can run together. */
export const rowKey = (...parts: readonly string[]): string => JSON.stringify(parts);

/**
 * The key of a turn's line, the working line and then the fold line (CONV-ROWS-01): its message's client id when the message has one
 * (from the press of Send on, and read back from the message's clientId after a reload), or for a message that has none the client id
 * of the send of this window whose submission names the turn (CONV-MSG-01), else the turn's id (a turn a classic window sent, or one
 * imported).
 */
export const turnLineKey = (threadId: string, turnId: string, clientId: string | null): string =>
  clientId === null ? rowKey("turn", threadId, "turn", turnId) : rowKey("turn", threadId, "message", clientId);

/** Whether an agentMessage is a reply a restart cut off: the turn's reply id with "-restart" and a count (keepCutReply on the server). */
export function isRestartCut(item: ItemRecord): boolean {
  if (item.type !== "agentMessage") return false;
  const prefix = `assistant-${item.turnId}-restart`;
  return item.id.startsWith(prefix) && /^\d+$/.test(item.id.slice(prefix.length));
}

/**
 * Whether an item is its turn's answer (CONV-TEXT-01, WIRE-SEGMENT-03): a final segment that is not superseded, or, in a turn without
 * segments, its reply as one text that no restart cut off. Text never stands as the answer because it came last. A plan that a harness
 * proposes in Plan mode is what the person asked for, so it is an answer too.
 */
export function isAnswer(item: ItemRecord): boolean {
  if (isProposal(item)) return true;
  if (item.type === "textSegment") return item.phase === "final" && item.superseded === null;
  return item.type === "agentMessage" && !isRestartCut(item);
}

// Turns imported from another app's history keep their messages only and read every turn as completed (src/agent-history-import.mjs
// names them "import-..."), so one of them never reads as finished without a reply.
const isImported = (turn: TurnRecord): boolean => turn.id.startsWith("import-");

/**
 * How a turn ended without an answer, or null: a turn the person stopped says so on its fold line alone, and a running one has not ended. A turn
 * whose items the window does not all hold may have an answer it lacks, so it never reads as finished without a reply until a read gives
 * it whole; one whose end came with its items keeps its end through a drop and the reads after it (CONV-SYNC-02). One its harness went on
 * from by itself has its reply in a turn after it.
 */
export function turnEnd(turn: TurnRecord, items: readonly ItemRecord[]): EndRow["state"] | null {
  if (turn.status === "failed") return turn.error?.usageLimit === true ? "limit" : "failed";
  if (turn.status === "cancelled" && turn.error?.message) return "stopped";
  if (turn.status !== "completed" || isImported(turn) || turn.wentOn || !turn.itemsWhole) return null;
  return items.some(isAnswer) || compactsOnly(items) ? null : "noReply";
}

/** What a turn's rows are worked out from besides its record and items: where it stands among the thread's turns and sends. */
interface TurnPlace {
  readonly relay: boolean;
  readonly requests: readonly RequestRow[];
  /**
   * The client id of the send of this window whose submission names the turn, for a turn whose message carries none (CONV-MSG-01): its
   * message and its line keep that send's keys. Null for any other turn.
   */
  readonly sentAs: string | null;
  readonly notices: readonly SendNoticeRow[];
  readonly choices: ThreadView["choices"];
  /** The thread's newest turn, with no send of this window waiting for a turn after it. */
  readonly newest: boolean;
  /** A stopped turn that has folded by the rules once: no turn opens by itself again (CONV-FOLD-01). */
  readonly foldedOnce: boolean;
  /** A running turn whose live tool line has shown: it stays until the turn ends, whatever a later read says of its phase. */
  readonly liveShown: boolean;
  /** How much of the work shows (CONV-VIS-01). */
  readonly visibility: Visibility;
}

/**
 * Whether a turn's work shows when the person has not pressed its line (CONV-FOLD-01): a running turn's does; a turn that completed or
 * failed folds when it ends; a stopped one stays open while it is the thread's newest and no send waits after it, and folds once that is
 * no longer so, for good.
 */
function openByRule(turn: TurnRecord, place: TurnPlace): boolean {
  if (turn.status === "inProgress") return true;
  return turn.status === "cancelled" && place.newest && !place.foldedOnce;
}

/** What the rows of a turn's steps need: what each step does and whether it reads failed, by the step's row key. */
type StepFacts = Map<string, { readonly action: StepAction; readonly failed: boolean; readonly over: boolean; readonly lines: ReturnType<typeof stepLines> }>;

// Runs of two or more steps with nothing else between them, each as its group line (CONV-GROUP-01), the steps under it when the person
// opened the group, else only its failed ones; a single step keeps its own line. A group is keyed by its first step, so it keeps its key
// as steps are added after it.
function groupedRows(threadId: string, turnId: string, work: readonly ConversationRow[], facts: StepFacts, choices: TurnPlace["choices"]): ConversationRow[] {
  const rows: ConversationRow[] = [];
  let run: StepRow[] = [];
  const close = (): void => {
    const first = run[0];
    if (run.length >= 2 && first) {
      const key = rowKey("group", threadId, turnId, first.itemId);
      const open = choices[key] === true;
      const counts: Record<StepAction, number> = { command: 0, edit: 0, write: 0, search: 0, read: 0, other: 0 };
      let failed = 0;
      let added = 0;
      let removed = 0;
      for (const step of run) {
        const fact = facts.get(step.key);
        counts[fact?.action ?? "other"] += 1;
        if (fact?.failed) failed += 1;
        added += fact?.lines?.added ?? 0;
        removed += fact?.lines?.removed ?? 0;
      }
      rows.push({ kind: "group", key, turnId, open, steps: run.length, failed, ...counts, added, removed });
      rows.push(...(open ? run : run.filter(step => facts.get(step.key)?.failed === true)));
    } else rows.push(...run);
    run = [];
  };
  for (const row of work) {
    if (row.kind === "step") {
      run.push(row);
      continue;
    }
    close();
    rows.push(row);
  }
  close();
  return rows;
}

/** The request a harness is sending again now, if any: the turn's last, while it runs. */
export function runningRetry(turn: Pick<TurnRecord, "retries" | "status">): TurnRetry | undefined {
  const last = turn.status === "inProgress" ? turn.retries?.at(-1) : undefined;
  return last?.state === "running" ? last : undefined;
}

/** The rows of what a turn keeps beside its items, by the item each stands after (null: before them all), or null when it keeps nothing. */
function besideItems(threadId: string, turn: TurnRecord, tKey: string, items: readonly ItemRecord[]): Map<string | null, ConversationRow[]> | null {
  const kept: { readonly after: string | null; readonly atMs: number; readonly row: ConversationRow }[] = [];
  if (turn.plan?.steps.length) kept.push({ after: turn.plan.afterItemId, atMs: turn.plan.startedAtMs, row: { kind: "plan", key: rowKey("plan", threadId, turn.id), turnKey: tKey, turnId: turn.id } });
  for (const { id, afterItemId, startedAtMs } of turn.retries ?? []) kept.push({ after: afterItemId, atMs: startedAtMs, row: { kind: "retry", key: rowKey("retry", threadId, turn.id, id), turnKey: tKey, turnId: turn.id, retryId: id } });
  if (kept.length === 0) return null;
  const held = new Set(items.map(item => item.id));
  const placed = new Map<string | null, ConversationRow[]>();
  for (const { after, row } of kept.sort((a, b) => a.atMs - b.atMs)) {
    const place = after !== null && held.has(after) ? after : null;
    placed.set(place, [...(placed.get(place) ?? []), row]);
  }
  return placed;
}

/**
 * The rows of one turn: its message, its line, its send's notices, its items as its fold shows them, its end and its live tool line.
 * opening: the message that opens it, or null for none (openingMessage).
 */
function turnRows(threadId: string, turn: TurnRecord, items: readonly ItemRecord[], opening: ItemRecord | null, place: TurnPlace): ConversationRow[] {
  const tKey = turnKey(threadId, turn.id);
  const ended = turn.status !== "inProgress";
  const work: ConversationRow[] = [];
  const facts: StepFacts = new Map();
  // What stays in view under a folded line besides the messages and notices (CONV-FOLD-02): the answer and the failed steps.
  const stays = new Set<string>();
  let message: MessageRow | null = null;
  // The turn's line takes its send's key also while the turn's message has not come.
  let clientId: string | null = place.sentAs;
  // The line counts what the turn did, also once its steps were deleted.
  let steps = turn.stepsRemoved?.count ?? 0;
  let failed = 0;
  // What the turn keeps beside its items, its plan and its retries, stands after the item that had started last as it came, or first in the
  // turn's work where nothing had.
  const beside = besideItems(threadId, turn, tKey, items);
  let previous: string | null = null;
  for (const item of items) {
    if (beside) work.push(...(beside.get(previous) ?? []));
    previous = item.id;
    // A window open since before the steps were deleted may still hold them.
    if (turn.stepsRemoved && (TOOL_KINDS.has(item.type) || item.type === "reasoning")) continue;
    const key = itemKey(threadId, turn.id, item.id);
    const own = rowKey("item", threadId, turn.id, item.id);
    if (item.type === "userMessage") {
      // A wake turn has no opening message. Its first steer stays where it arrived and cannot take over the turn's line.
      if (item !== opening) {
        work.push({ kind: "message", key: own, itemKey: key, turnKey: tKey, sendId: null, turnId: turn.id, steered: true });
        stays.add(own);
        continue;
      }
      // A message sent from a window keeps its client id's key from the press on; one that carries no client id takes that of the send of
      // this window whose submission names its turn (CONV-MSG-01).
      clientId = typeof item["clientId"] === "string" && item["clientId"] ? item["clientId"] : place.sentAs;
      message = { kind: "message", key: clientId === null ? own : rowKey("message", threadId, clientId), itemKey: key, turnKey: tKey, sendId: null, turnId: turn.id, steered: false };
      continue;
    }
    if (isTextItem(item)) {
      // A relay may hold the first words across a reconnect. Keep the item for its deltas, without an empty row.
      if (place.relay && !item.text) continue;
      const proposal = !isProposal(item) ? null : (place.choices[own] ?? (!ended || place.newest || !planIsLong(item.text))) ? "whole" : "folded";
      work.push({ kind: "text", key: own, itemKey: key, turnKey: tKey, turnId: turn.id, restartCut: isRestartCut(item), proposal });
      if (isAnswer(item)) stays.add(own);
      continue;
    }
    // A compaction in the turn never reads compacted unless it was: one its turn's end cut off stopped.
    if (item.type === "contextCompaction") {
      const { status, context, reason } = item as { readonly status?: string; readonly context?: ContextRoom; readonly reason?: string };
      const open = status === "inProgress" || status === "pending";
      const state = status === "failed" || status === "stopped" ? status : !open ? "done" : ended ? "stopped" : "running";
      work.push({ kind: "compaction", key: own, state, reason: reason ?? null, context: context ?? null, startedAtMs: null, turnKey: tKey, itemKey: key });
      stays.add(own);
      continue;
    }
    if (item.type === "context" || item.type === "sessionHandoff" || item.type === "notice") {
      work.push({ kind: "notice", key: own, itemKey: key, turnKey: tKey, turnId: turn.id });
      stays.add(own);
      continue;
    }
    // What an agent asked stays in its turn: its card while it waits here, then the question with its answer.
    if (isQuestionItem(item)) {
      const asked = questionRow(threadId, turn.id, own, item, place.requests);
      work.push(asked);
      stays.add(asked.key);
      continue;
    }
    // A thought with no words has no row; one whose words come later shows from its first word (CONV-REASON-01).
    if (item.type === "reasoning") {
      if (reasoningItemText(item)) work.push({ kind: "reasoning", key: own, itemKey: key, turnKey: tKey, turnId: turn.id });
      continue;
    }
    if (TOOL_KINDS.has(item.type)) {
      const tool = item as unknown as ToolItem;
      const status = stepStatus(tool, ended);
      const isFailed = status === "failed";
      work.push({ kind: "step", key: own, itemKey: key, itemId: item.id, turnKey: tKey, turnId: turn.id });
      // Only a change that went through added or removed anything.
      const over = status !== "running" && status !== "pending" && status !== "awaitingApproval";
      facts.set(own, { action: stepAction(tool), failed: isFailed, over, lines: status === "done" ? stepLines(tool) : null });
      steps += 1;
      if (isFailed) {
        failed += 1;
        stays.add(own);
      }
      continue;
    }
    if (!isKnownKind(item.type)) work.push({ kind: "unknown", key: own, itemKey: key, turnKey: tKey, turnId: turn.id, itemKind: item.type });
  }
  if (beside) work.push(...(beside.get(previous) ?? []));
  if (place.requests.length) insertRequests(work, place.requests, stays);
  // A compaction its harness ran as a turn of its own is no turn to the person: once done, its divider is all there is of it.
  if (turn.status === "completed" && message === null && compactsOnly(items)) return work;
  // One that waited for a model once more before it did anything is that wait alone.
  if (turn.wentOn && items.length === 0) return work;
  const lineKey = turnLineKey(threadId, turn.id, clientId);
  const choice = place.choices[lineKey];
  const byRule = openByRule(turn, place);
  const open = choice ?? byRule;
  // The setting only leaves rows out: the counts of the turn's line are those of all its work.
  const kept = place.visibility === "all" ? work : work.filter(row => place.visibility === "hideFinished" ? !facts.get(row.key)?.over || facts.get(row.key)!.failed : tells(row, items));
  // Steps group only in a finished turn's opened fold; a stopped turn that stays open as the thread's newest keeps them on their own lines.
  const grouped = ended && open && !(turn.status === "cancelled" && byRule);
  const shown = !open ? kept.filter(row => stays.has(row.key)) : grouped ? groupedRows(threadId, turn.id, kept, facts, place.choices) : kept;
  const rows: ConversationRow[] = [];
  const only = place.visibility === "repliesOnly";
  if (message) rows.push(message);
  if (!only || !ended) rows.push({ kind: "turnLine", key: lineKey, turnKey: tKey, turnId: turn.id, sendId: null, open, steps, failed });
  // The send's notices show first among the turn's own items, under its line, and stay in view when it folds.
  rows.push(...place.notices);
  if (turn.stepsRemoved && open && !only) rows.push({ kind: "stepsRemoved", key: rowKey("stepsRemoved", threadId, turn.id), turnId: turn.id, ...turn.stepsRemoved });
  rows.push(...shown);
  const end = turnEnd(turn, items);
  if (end) rows.push({ kind: "end", key: rowKey("end", threadId, turn.id), turnKey: tKey, turnId: turn.id, state: end });
  if (ended && !only && turn.changes?.files.length) rows.push({ kind: "changes", key: rowKey("changes", threadId, turn.id), turnKey: tKey, turnId: turn.id });
  // A relay may send a real step without a model-call phase. It needs the live line even with the work folded.
  if (!ended && (turn.phase !== null || place.liveShown || (place.relay && (steps > 0 || runningRetry(turn) !== undefined)))) rows.push({ kind: "live", key: rowKey("live", threadId, turn.id), turnKey: tKey, turnId: turn.id });
  return rows;
}

/** Whether a row of a turn's work shows with Replies only: what the person said, the answer, what waits on them or was answered, and warnings. */
function tells(row: ConversationRow, items: readonly ItemRecord[]): boolean {
  if (row.kind === "message" || row.kind === "request") return true;
  if (row.kind !== "text" && row.kind !== "notice") return false;
  const item = items.find(each => itemKey(each.threadId, each.turnId, each.id) === row.itemKey);
  return item !== undefined && (row.kind === "text" ? isAnswer(item) : item.type === "notice" && item.tone === "warning");
}

/** A send's steps that failed with a notice and let its turn go on (WIRE-SUBMIT-02), in the order they came; turnId: the turn it started. */
function noticeRows(threadId: string, submission: SubmissionRecord, turnId: string | null): SendNoticeRow[] {
  const rows: SendNoticeRow[] = [];
  for (const step of submission.steps) {
    const notice = step.detail?.["notice"];
    if (typeof notice !== "string" || !notice) continue;
    // A checkpoint can fail to link only after the turn exists. Its warning arrives with the successful turn, not a second capture event.
    const link = step.step === "turn" && step.state === "done";
    if (!link && (step.state !== "failed" || !NOTICE_STEPS.has(step.step))) continue;
    rows.push({ kind: "sendNotice", key: rowKey("notice", threadId, submission.id, step.step), turnId, step: link ? "checkpoint" : step.step, notice });
  }
  return rows;
}

/**
 * The notices of the sends that started the thread's turns, by turn. A send's turn is the one its submission names, or, before the
 * submission names it, the turn whose message carries the client id of this window's send of that submission.
 */
function sendNotices(threadId: string, state: TrebellState, turnOfClientId: ReadonlyMap<string, string>): Map<string, SendNoticeRow[]> {
  const turnOfSubmission = new Map<string, string>();
  for (const send of Object.values(state.sends.byClientId)) {
    const turnId = turnOfClientId.get(send.clientMessageId);
    if (send.submissionId !== null && turnId !== undefined) turnOfSubmission.set(send.submissionId, turnId);
  }
  const byTurn = new Map<string, SendNoticeRow[]>();
  for (const submission of Object.values(state.submissions.byId)) {
    const turnId = submission.turnId ?? turnOfSubmission.get(submission.id) ?? null;
    if (turnId === null || submission.threadId !== threadId) continue;
    const rows = noticeRows(threadId, submission, turnId);
    if (rows.length > 0) byTurn.set(turnId, [...(byTurn.get(turnId) ?? []), ...rows]);
  }
  return byTurn;
}

/**
 * The sends of this window to the thread whose turn has not started, in the order they were sent: a send that is not a follow-up (a
 * follow-up is queued, or steered into the running turn, CONV-MSG-01), that the server did not refuse, that the window still waits for
 * (its submit was answered, or is sent again: WIRE-SUBMIT-01), whose submission did not fail or get lost (WIRE-SUBMIT-04, WIRE-SUBMIT-05),
 * and whose turn the store does not hold: no turn's message carries its client id, and its submission names no turn the store holds.
 */
function waitingSends(threadId: string, state: TrebellState, turnOfClientId: ReadonlyMap<string, string>): SendRecord[] {
  return Object.values(state.sends.byClientId).filter(send => {
    if (send.followUp !== null || send.refused || send.unanswered || turnOfClientId.has(send.clientMessageId)) return false;
    const submission = send.submissionId === null ? undefined : state.submissions.byId[send.submissionId];
    if ((send.threadId ?? submission?.threadId ?? null) !== threadId) return false;
    if (submission?.state === "failed" || submission?.state === "unknown") return false;
    return !submission?.turnId || state.turns.byKey[turnKey(threadId, submission.turnId)] === undefined;
  });
}

/**
 * The rows of a send whose turn has not started: the message as the person sent it and its working line, under the keys its turn's
 * message and line take once the turn starts, then the notices of its steps so far. Its work shows unless the person folded the line.
 */
export function sendRows(threadId: string, send: SendRecord, state: TrebellState, choices: TurnPlace["choices"]): ConversationRow[] {
  const clientId = send.clientMessageId;
  const line = turnLineKey(threadId, "", clientId);
  const submission = send.submissionId === null ? undefined : state.submissions.byId[send.submissionId];
  return [
    { kind: "message", key: rowKey("message", threadId, clientId), itemKey: null, turnKey: null, sendId: clientId, turnId: null, steered: false },
    { kind: "turnLine", key: line, turnKey: null, turnId: null, sendId: clientId, open: choices[line] ?? true, steps: 0, failed: 0 },
    ...(submission ? noticeRows(threadId, submission, null) : []),
  ];
}

/**
 * Whether a send of this window waits for its turn in the thread: a send whose turn has not started, or a submission on its way whose
 * turn the store does not hold yet. A message steered into the running turn starts no turn of its own, so it is not one. Nor is one whose
 * turn already holds its message: its submission names that turn a moment later, after the turn's end when that comes at once.
 */
function sendWaits(threadId: string, state: TrebellState, sends: readonly SendRecord[], turnOfClientId: ReadonlyMap<string, string>): boolean {
  if (sends.length > 0) return true;
  const started = new Set(Object.values(state.sends.byClientId).map(send => (turnOfClientId.has(send.clientMessageId) ? send.submissionId : null)));
  return Object.values(state.submissions.byId).some(
    submission =>
      !started.has(submission.id) &&
      submission.threadId === threadId &&
      submission.state === "running" &&
      !submission.steps.some(step => step.step === "steer" || step.step === "queue") &&
      (submission.turnId === null || state.turns.byKey[turnKey(threadId, submission.turnId)] === undefined),
  );
}

const compactionRow = (threadId: string, record: CompactionRecord): CompactionRow => ({
  kind: "compaction",
  key: rowKey("compaction", threadId, record.key),
  state: record.state,
  reason: record.reason,
  context: record.context,
  startedAtMs: record.startedAtMs,
  turnKey: null,
  itemKey: null,
});

/** What a turn, or a send whose turn has not started, runs with; null for one that names no model. */
interface Choice {
  readonly model: string;
  readonly label: string;
  readonly effort: string | null;
}
const choiceOf = ({ model, modelLabel, effort }: Pick<TurnRecord, "model" | "modelLabel" | "effort">): Choice | null =>
  model ? { model, label: modelLabel || (model.split("/").pop() ?? model), effort: effort ?? null } : null;
// A model that moved in the middle of a turn has a notice of its own there (Codex's timeline), so the turn's message moved nothing.
const movedWithin = (items: readonly ItemRecord[]): boolean => items.some(item => item.type === "notice" && /^(?:model|rerouted)-/.test(item.id));

// Whether two rows say the same: the same fields with the same values (each card keeps its object until its state changes).
function sameRow(a: ConversationRow, b: ConversationRow): boolean {
  const fields = Object.keys(a) as (keyof ConversationRow)[];
  return fields.length === Object.keys(b).length && fields.every(field => a[field] === b[field]);
}

// The rows given, each replaced by the held row with its key when the two say the same, and the held list itself when every row is.
function kept<T extends ConversationRow>(held: readonly T[] | undefined, rows: readonly T[]): readonly T[] {
  if (!held) return rows;
  const byKey = new Map(held.map(row => [row.key, row]));
  const next = rows.map(row => {
    const old = byKey.get(row.key);
    return old && sameRow(old, row) ? old : row;
  });
  return next.length === held.length && next.every((row, index) => row === held[index]) ? held : next;
}

interface TurnInputs extends Omit<TurnPlace, "notices"> {
  readonly turn: TurnRecord;
  readonly keys: readonly string[];
  readonly items: readonly ItemRecord[];
  readonly notices: readonly SendNoticeRow[];
  readonly rows: readonly ConversationRow[];
}

const NO_NOTICES: readonly SendNoticeRow[] = Object.freeze([]);
const NO_REQUESTS: readonly RequestRow[] = Object.freeze([]);

/**
 * The thread's turns by the client ids of the sends that started them, both ways: a send whose client id is in byClientId has its turn.
 * A turn's send is the one its message's client id names, or, for a turn whose message carries none, the send of this window (not a
 * follow-up) whose submission names the turn (CONV-MSG-01, WIRE-SUBMIT-02).
 */
interface TurnSends {
  /** Each turn's id by the client id of its send. */
  readonly byClientId: ReadonlyMap<string, string>;
  /** The client id of the send of this window whose submission names a turn, by the turn's id, for a turn whose message carries none. */
  readonly sentAs: ReadonlyMap<string, string>;
}
const NO_TURN_SENDS: TurnSends = { byClientId: new Map(), sentAs: new Map() };

function turnSendsOf(state: TrebellState, threadId: string, order: readonly string[]): TurnSends {
  const byClientId = new Map<string, string>();
  const unnamed = new Set<string>();
  for (const tKey of order) {
    const clientId = openingClientId(turnItems(state, tKey));
    const turnId = state.turns.byKey[tKey]?.id;
    if (turnId === undefined) continue;
    if (clientId !== null) byClientId.set(clientId, turnId);
    else unnamed.add(turnId);
  }
  const sentAs = new Map<string, string>();
  if (unnamed.size === 0) return { byClientId, sentAs };
  for (const send of Object.values(state.sends.byClientId)) {
    // A steered follow-up's submission names the running turn too, but it did not start it.
    if (send.followUp !== null || send.submissionId === null || byClientId.has(send.clientMessageId)) continue;
    const submission = state.submissions.byId[send.submissionId];
    const turnId = submission?.turnId ?? null;
    if (turnId === null || !unnamed.has(turnId) || sentAs.has(turnId) || (send.threadId ?? submission?.threadId ?? null) !== threadId) continue;
    sentAs.set(turnId, send.clientMessageId);
    byClientId.set(send.clientMessageId, turnId);
  }
  return { byClientId, sentAs };
}
const NO_COMPACTIONS: readonly CompactionRecord[] = Object.freeze([]);
const sameList = <T>(a: readonly T[], b: readonly T[]): boolean => a.length === b.length && a.every((value, index) => value === b[index]);
// Whether the store still holds the same item records under the same keys as held: a delta writes a new record, so it fails this.
const sameItems = (held: TurnInputs, keys: readonly string[], byKey: Readonly<Record<string, ItemRecord>>): boolean =>
  held.keys === keys && held.items.length === keys.length && keys.every((key, index) => byKey[key] === held.items[index]);
const samePlace = (held: TurnInputs, place: TurnPlace): boolean =>
  held.relay === place.relay &&
  held.sentAs === place.sentAs &&
  held.notices === place.notices &&
  held.requests === place.requests &&
  held.choices === place.choices &&
  held.newest === place.newest &&
  held.foldedOnce === place.foldedOnce &&
  held.liveShown === place.liveShown &&
  held.visibility === place.visibility;

/**
 * Makes the function that gives a thread's rows from the store, for a selector: it gives the same list, row for row the same objects,
 * while the thread's rows have not changed, so a delta that grows one item's text changes nothing here. A turn's rows are worked out
 * again only when its record, its list of items, one of its items, its send's notices, its place among the thread's turns or the
 * person's choices changed; a drop and the reads after it change none of them for a turn they bring back as it was, so its rows keep
 * their objects and do not draw again (CONV-SYNC-02). The sends of this window whose turn has not started follow the thread's turns. It
 * keeps what the rules need to remember: the stopped turns that have folded, and the running turns whose live tool line has shown.
 */
export function threadRowsSelector(threadId: string, visibility: Visibility = "all"): (state: TrebellState) => readonly ConversationRow[] {
  const turns = new Map<string, TurnInputs>();
  const foldedOnce = new Set<string>();
  const liveShown = new Set<string>();
  let unplaced: readonly RequestRow[] = [];
  let dividers = new Map<string, CompactionRow>();
  let hostNote: HostNoteRow | null = null;
  let moves = new Map<string, ChoiceRow>();
  let held: ReadonlyMap<string, readonly ConversationRow[]> = new Map();
  let last: readonly ConversationRow[] = [];
  return state => {
    const order = state.turns.byThread[threadId] ?? [];
    const turnSends = Object.keys(state.sends.byClientId).length > 0 ? turnSendsOf(state, threadId, order) : NO_TURN_SENDS;
    const turnOfClientId = turnSends.byClientId;
    const sends = waitingSends(threadId, state, turnOfClientId);
    const noticesByTurn = sendNotices(threadId, state, turnOfClientId);
    const requests = requestsByTurn(state, threadId);
    const owner = threadOwner(state, threadId);
    const waiting = sendWaits(threadId, state, sends, turnOfClientId);
    const choices = selectChoices(threadId)(state);
    const byTurn = new Map<string, readonly ConversationRow[]>();
    const seen = new Set<string>();
    order.forEach((tKey, index) => {
      const turn = state.turns.byKey[tKey];
      if (!turn) return;
      seen.add(tKey);
      const newest = index === order.length - 1 && !waiting;
      if (turn.status === "cancelled" && !newest) foldedOnce.add(tKey);
      if (turn.status === "inProgress" && turn.phase !== null) liveShown.add(tKey);
      const { keys, byKey } = turnItems(state, tKey);
      const held = turns.get(tKey);
      const place: TurnPlace = {
        relay: owner !== null && owner !== "native",
        sentAs: turnSends.sentAs.get(turn.id) ?? null,
        notices: kept(held?.notices, noticesByTurn.get(turn.id) ?? NO_NOTICES),
        requests: requests.has(turn.id) ? kept(held?.requests, requests.get(turn.id)!) : NO_REQUESTS,
        choices,
        newest,
        foldedOnce: foldedOnce.has(tKey),
        liveShown: liveShown.has(tKey),
        visibility,
      };
      if (held && held.turn === turn && samePlace(held, place) && sameItems(held, keys, byKey)) {
        byTurn.set(turn.id, held.rows);
        return;
      }
      const items = keys.map(key => byKey[key]).filter((item): item is ItemRecord => item !== undefined);
      const rows = kept(held?.rows, turnRows(threadId, turn, items, openingMessage({ keys, byKey }), place));
      turns.set(tKey, { ...place, turn, keys, items, rows });
      byTurn.set(turn.id, rows);
    });
    for (const tKey of turns.keys()) if (!seen.has(tKey)) turns.delete(tKey);
    // The dividers, each after the turn it happened after: the compactions the window saw happen and those its reads of the thread gave,
    // which the store keeps, so a divider once drawn stays. One after a turn the window does not hold sits before the turns it holds,
    // which all came later, and one with no turn to follow (it started before the window read the thread's turns, or before the
    // thread's first turn) opens the list.
    const records = state.compactions.byThread[threadId] ?? NO_COMPACTIONS;
    const after = new Map<string | null, CompactionRow[]>();
    const nextDividers = new Map<string, CompactionRow>();
    for (const record of records) {
      // One a send waits for that its harness makes in a turn of its own (Grok Build) is that turn's, which shows it.
      const next = record.submissionId === null ? undefined : order[record.afterTurnId === null ? 0 : order.indexOf(turnKey(threadId, record.afterTurnId)) + 1];
      const items = next === undefined ? [] : (turns.get(next)?.items ?? []);
      if (items.some(asksToCompact) && items.some(item => item.type === "contextCompaction")) continue;
      const made = compactionRow(threadId, record);
      const held = dividers.get(made.key);
      const row = held && sameRow(held, made) ? held : made;
      nextDividers.set(row.key, row);
      const place = record.afterTurnId !== null && byTurn.has(record.afterTurnId) ? record.afterTurnId : null;
      after.set(place, [...(after.get(place) ?? []), row]);
    }
    dividers = nextDividers;
    // Where the thread goes on with another model or level, before the message that did.
    let before: Choice | null = null;
    const nextMoves = new Map<string, ChoiceRow>();
    const moved = (list: readonly ConversationRow[], now: Choice | null, within: () => boolean): ConversationRow[] => {
      const was = before;
      if (now) before = { ...now, effort: now.effort ?? was?.effort ?? null };
      const message = list[0];
      if (!was || !now || message?.kind !== "message" || message.steered) return [];
      const model = now.model !== was.model && !within() ? now.label : null;
      const effort = was.effort !== null && now.effort !== null && now.effort !== was.effort ? now.effort : null;
      if (model === null && effort === null) return [];
      const made: ChoiceRow = { kind: "choice", key: rowKey("choice", message.key), model, effort };
      const row = moves.get(made.key);
      nextMoves.set(made.key, row && sameRow(row, made) ? row : made);
      return [nextMoves.get(made.key)!];
    };
    const rows: ConversationRow[] = [...(after.get(null) ?? [])];
    for (const [turnId, list] of byTurn) {
      const turn = turns.get(turnKey(threadId, turnId));
      rows.push(...moved(list, turn ? choiceOf(turn.turn) : null, () => movedWithin(turn?.items ?? [])), ...list, ...(after.get(turnId) ?? []));
    }
    // What the harness said between turns stands under the last one, until another comes.
    const note = state.hostNotes.byThread[threadId];
    const said = note && note.afterTurnId === (state.turns.byKey[order[order.length - 1] ?? ""]?.id ?? null) ? note.message : null;
    if (said === null) hostNote = null;
    else if (hostNote?.message !== said) hostNote = { kind: "hostNote", key: rowKey("hostNote", threadId), message: said };
    if (hostNote) rows.push(hostNote);
    // The sends waiting for their turns come last, each keeping its rows' objects while they say the same.
    const nextSends = new Map<string, readonly ConversationRow[]>();
    for (const send of sends) {
      const list = kept(held.get(send.clientMessageId), sendRows(threadId, send, state, choices));
      nextSends.set(send.clientMessageId, list);
      rows.push(...moved(list, choiceOf(send), () => false), ...list);
    }
    held = nextSends;
    moves = nextMoves;
    unplaced = kept(unplaced, requests.get(null) ?? []);
    rows.push(...unplaced);
    // Between the turns Replies only leaves out the dividers and the lines that say what the thread went on with.
    if (visibility === "repliesOnly") for (let at = rows.length - 1; at >= 0; at--) if (rows[at]!.kind === "compaction" || rows[at]!.kind === "choice") rows.splice(at, 1);
    if (!sameList(rows, last)) last = rows;
    return last;
  };
}
