import type { ItemKind } from "../protocol/wire";
import type { CompactionRecord, ItemRecord, SubmissionRecord, ThreadSync, TurnRecord } from "../store/records";
import { itemKey, turnKey, type TrebellState } from "../store/store";

// The conversation's rows (03-conversation): one column of rows in the order things happened, worked out from the store alone
// (PRIN-THIN-01). Each turn reads its message, then its items in the order they started, then how it ended when it ended without an
// answer; a compaction's divider sits between the turns where it happened. Every row has one key from its first frame to its last
// (CONV-ROWS-01), which the virtual list keeps its measured height by.
//
// A row holds what decides that it is there and what it is, never what grows: a message, a text or a notice reads its own item from the
// store, so a streamed delta draws its own row and changes no row here (PERF-P1). The rows are worked out again on every change of the
// store, and a row, a turn's rows and the whole list keep their objects while nothing in them changed, so the list draws again only when
// a row comes, goes or changes what it is.
//
// This part draws the person's messages, the model's text, the notices, how a turn ended and the compaction dividers; the kinds of items
// the later parts draw (reasoning, tool steps) have no row here yet, and an item of a kind the window does not know shows as one line
// naming its kind (WIRE-SHAPE-02).

/** The person's message: the turn's own, its first message, or one the person steered into the running turn, where it went in. */
export interface MessageRow {
  readonly kind: "message";
  readonly key: string;
  readonly itemKey: string;
  readonly turnId: string;
  readonly steered: boolean;
}

/** A stretch of the model's text: a text segment, or a turn's reply as one text (agentMessage). */
export interface TextRow {
  readonly kind: "text";
  readonly key: string;
  readonly itemKey: string;
  readonly turnId: string;
  /** A reply a restart of Trebell cut off: it reads as commentary under a note, and is never the turn's answer. */
  readonly restartCut: boolean;
}

/** A notice the turn keeps as an item: the repository context the message went with, or the thread moving to a new session. */
export interface NoticeRow {
  readonly kind: "notice";
  readonly key: string;
  readonly itemKey: string;
  readonly turnId: string;
}

/** A step of the send that started the turn which failed but let the turn go on, in the server's words; the window that sent alone has it. */
export interface SendNoticeRow {
  readonly kind: "sendNotice";
  readonly key: string;
  readonly turnId: string;
  readonly step: string;
  readonly notice: string;
}

/** How a turn that has no answer ended: its error, or that it finished without a reply (CONV-ERROR-01). */
export interface EndRow {
  readonly kind: "end";
  readonly key: string;
  readonly turnKey: string;
  readonly turnId: string;
  readonly state: "failed" | "noReply";
}

/** A compaction's divider (CONV-COMPACT-01). */
export interface CompactionRow {
  readonly kind: "compaction";
  readonly key: string;
  readonly state: CompactionRecord["state"];
  readonly reason: string | null;
}

/** An item of a kind the window does not know: one step line naming its kind. */
export interface UnknownRow {
  readonly kind: "unknown";
  readonly key: string;
  readonly itemKey: string;
  readonly turnId: string;
  readonly itemKind: string;
}

export type ConversationRow = MessageRow | TextRow | NoticeRow | SendNoticeRow | EndRow | CompactionRow | UnknownRow;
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
};
const isKnownKind = (kind: string): boolean => Object.hasOwn(KNOWN_KINDS, kind);

// The steps of a send whose failure lets the turn go on, with a notice (WIRE-SUBMIT-02).
const NOTICE_STEPS: ReadonlySet<string> = new Set(["checkpoint", "context"]);

/** A row's key, from the parts that name it: a JSON array, so no two parts can run together. */
export const rowKey = (...parts: readonly string[]): string => JSON.stringify(parts);

/** Whether an agentMessage is a reply a restart cut off: the turn's reply id with "-restart" and a count (keepCutReply on the server). */
export function isRestartCut(item: ItemRecord): boolean {
  if (item.type !== "agentMessage") return false;
  const prefix = `assistant-${item.turnId}-restart`;
  return item.id.startsWith(prefix) && /^\d+$/.test(item.id.slice(prefix.length));
}

/**
 * Whether an item is its turn's answer (CONV-TEXT-01, WIRE-SEGMENT-03): a final segment that is not superseded, or, in a turn without
 * segments, its reply as one text that no restart cut off. Text never stands as the answer because it came last.
 */
export function isAnswer(item: ItemRecord): boolean {
  if (item.type === "textSegment") return item.phase === "final" && item.superseded === null;
  return item.type === "agentMessage" && !isRestartCut(item);
}

// Turns imported from another app's history keep their messages only and read every turn as completed (src/agent-history-import.mjs
// names them "import-..."), so one of them never reads as finished without a reply.
const isImported = (turn: TurnRecord): boolean => turn.id.startsWith("import-");

/** How a turn ended without an answer, or null: a stopped turn says so on its fold line alone, and a running one has not ended. */
export function turnEnd(turn: TurnRecord, items: readonly ItemRecord[], sync: ThreadSync | null): EndRow["state"] | null {
  if (turn.status === "failed") return "failed";
  if (turn.status !== "completed" || isImported(turn)) return null;
  // A copy of the thread being read again, or out of date, may lack items: no turn of it reads as finished without a reply until then.
  if (sync === "reading" || sync === "outOfDate") return null;
  return items.some(isAnswer) ? null : "noReply";
}

/** The rows of one turn's items and end, in the order they started. */
function turnRows(threadId: string, turn: TurnRecord, items: readonly ItemRecord[], notices: readonly SendNoticeRow[], sync: ThreadSync | null): ConversationRow[] {
  const rows: ConversationRow[] = [];
  // The turn's own message is its first; any later one the person steered into the turn while it ran.
  let ownMessage = false;
  for (const item of items) {
    const key = itemKey(threadId, turn.id, item.id);
    const own = rowKey("item", threadId, turn.id, item.id);
    switch (item.type) {
      case "userMessage": {
        const steered = ownMessage;
        ownMessage = true;
        // A message sent from a window keeps its client id's key from the press on.
        const clientId = !steered && typeof item.clientId === "string" && item.clientId ? item.clientId : null;
        rows.push({ kind: "message", key: clientId === null ? own : rowKey("message", threadId, clientId), itemKey: key, turnId: turn.id, steered });
        // The send's notices show first among the turn's own items, under its message.
        if (!steered) rows.push(...notices);
        break;
      }
      case "textSegment":
      case "agentMessage":
        rows.push({ kind: "text", key: own, itemKey: key, turnId: turn.id, restartCut: isRestartCut(item) });
        break;
      case "context":
      case "sessionHandoff":
        rows.push({ kind: "notice", key: own, itemKey: key, turnId: turn.id });
        break;
      default:
        if (!isKnownKind(item.type)) rows.push({ kind: "unknown", key: own, itemKey: key, turnId: turn.id, itemKind: item.type });
    }
  }
  // A turn whose message the window does not hold still shows its send's notices, first.
  if (!ownMessage) rows.unshift(...notices);
  const end = turnEnd(turn, items, sync);
  if (end) rows.push({ kind: "end", key: rowKey("end", threadId, turn.id), turnKey: turnKey(threadId, turn.id), turnId: turn.id, state: end });
  return rows;
}

/** The notices of the sends that started the thread's turns, by turn: each step that failed with a notice and let the turn go on. */
function sendNotices(threadId: string, submissions: Readonly<Record<string, SubmissionRecord>>): Map<string, SendNoticeRow[]> {
  const byTurn = new Map<string, SendNoticeRow[]>();
  for (const submission of Object.values(submissions)) {
    const { turnId } = submission;
    if (turnId === null || submission.threadId !== threadId) continue;
    for (const step of submission.steps) {
      const notice = step.detail?.["notice"];
      if (step.state !== "failed" || !NOTICE_STEPS.has(step.step) || typeof notice !== "string" || !notice) continue;
      const row: SendNoticeRow = { kind: "sendNotice", key: rowKey("notice", threadId, submission.id, step.step), turnId, step: step.step, notice };
      byTurn.set(turnId, [...(byTurn.get(turnId) ?? []), row]);
    }
  }
  return byTurn;
}

/** The latest compaction a thread record keeps (Native's), placed after the last turn it kept, else the turn it summarised through. */
function storedCompaction(threadId: string, providerMeta: unknown): CompactionRecord | null {
  const stored = providerMeta !== null && typeof providerMeta === "object" ? (providerMeta as { nativeCompaction?: unknown }).nativeCompaction : null;
  if (stored === null || typeof stored !== "object") return null;
  const { id, throughTurnId, retainedTurnIds } = stored as { id?: unknown; throughTurnId?: unknown; retainedTurnIds?: unknown };
  if (typeof id !== "string" || !id) return null;
  const retained = Array.isArray(retainedTurnIds) ? retainedTurnIds.filter((turnId): turnId is string => typeof turnId === "string" && turnId.length > 0) : [];
  const after = retained.at(-1) ?? (typeof throughTurnId === "string" && throughTurnId ? throughTurnId : null);
  return { key: `compaction-${id}`, threadId, id, state: "done", reason: null, afterTurnId: after, submissionId: null };
}

/** The thread's dividers: those the window saw happen, and the thread record's latest unless the window saw that one. */
function compactions(threadId: string, seen: readonly CompactionRecord[], providerMeta: unknown): readonly CompactionRecord[] {
  const stored = storedCompaction(threadId, providerMeta);
  return stored && !seen.some(record => record.id === stored.id) ? [stored, ...seen] : seen;
}

const compactionRow = (threadId: string, record: CompactionRecord): CompactionRow => ({
  kind: "compaction",
  key: rowKey("compaction", threadId, record.key),
  state: record.state,
  reason: record.reason,
});

// Whether two rows say the same: the same fields with the same values (every field of a row is a string, a boolean or null).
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

interface TurnInputs {
  readonly turn: TurnRecord;
  readonly keys: readonly string[];
  readonly items: readonly ItemRecord[];
  readonly notices: readonly SendNoticeRow[];
  readonly sync: ThreadSync | null;
  readonly rows: readonly ConversationRow[];
}

const NO_NOTICES: readonly SendNoticeRow[] = Object.freeze([]);
const sameList = <T>(a: readonly T[], b: readonly T[]): boolean => a.length === b.length && a.every((value, index) => value === b[index]);
// Whether the store still holds the same item records under the same keys as held: a delta writes a new record, so it fails this.
const sameItems = (held: TurnInputs, keys: readonly string[], byKey: TrebellState["items"]["byKey"]): boolean =>
  held.keys === keys && held.items.length === keys.length && keys.every((key, index) => byKey[key] === held.items[index]);

/**
 * Makes the function that gives a thread's rows from the store, for a selector: it gives the same list, row for row the same objects,
 * while the thread's rows have not changed, so a delta that grows one item's text changes nothing here. A turn's rows are worked out
 * again only when its record, its list of items, one of its items, its send's notices or the thread's sync changed.
 */
export function threadRowsSelector(threadId: string): (state: TrebellState) => readonly ConversationRow[] {
  const turns = new Map<string, TurnInputs>();
  let dividers = new Map<string, CompactionRow>();
  let last: readonly ConversationRow[] = [];
  return state => {
    const sync = state.sync.byThread[threadId] ?? null;
    const noticesByTurn = sendNotices(threadId, state.submissions.byId);
    const order = state.turns.byThread[threadId] ?? [];
    const byTurn = new Map<string, readonly ConversationRow[]>();
    const seen = new Set<string>();
    for (const tKey of order) {
      const turn = state.turns.byKey[tKey];
      if (!turn) continue;
      seen.add(tKey);
      const keys = state.items.byTurn[tKey] ?? [];
      const held = turns.get(tKey);
      const notices = kept(held?.notices, noticesByTurn.get(turn.id) ?? NO_NOTICES);
      if (held && held.turn === turn && held.sync === sync && held.notices === notices && sameItems(held, keys, state.items.byKey)) {
        byTurn.set(turn.id, held.rows);
        continue;
      }
      const items = keys.map(key => state.items.byKey[key]).filter((item): item is ItemRecord => item !== undefined);
      const rows = kept(held?.rows, turnRows(threadId, turn, items, notices, sync));
      turns.set(tKey, { turn, keys, items, notices, sync, rows });
      byTurn.set(turn.id, rows);
    }
    for (const tKey of turns.keys()) if (!seen.has(tKey)) turns.delete(tKey);
    // The dividers, each after the turn it happened after; one after a turn the window does not hold sits before the turns it holds,
    // which all came later, and one before the thread's first turn opens the list.
    const records = compactions(threadId, state.compactions.byThread[threadId] ?? [], state.threads.byId[threadId]?.providerMeta);
    const after = new Map<string | null, CompactionRow[]>();
    const nextDividers = new Map<string, CompactionRow>();
    for (const record of records) {
      const made = compactionRow(threadId, record);
      const held = dividers.get(made.key);
      const row = held && sameRow(held, made) ? held : made;
      nextDividers.set(row.key, row);
      const place = record.afterTurnId !== null && byTurn.has(record.afterTurnId) ? record.afterTurnId : null;
      after.set(place, [...(after.get(place) ?? []), row]);
    }
    dividers = nextDividers;
    const rows: ConversationRow[] = [...(after.get(null) ?? [])];
    for (const [turnId, list] of byTurn) rows.push(...list, ...(after.get(turnId) ?? []));
    if (!sameList(rows, last)) last = rows;
    return last;
  };
}
