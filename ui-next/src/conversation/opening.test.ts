import assert from "node:assert/strict";
import test from "node:test";
import { AT_END } from "../list/place";
import type { HistoryRecord } from "../store/records";
import { turnKey } from "../store/store";
import { keptPlace, lastMessagePlace, openingPlace } from "./opening";
import { rowKey, turnLineKey, type ConversationRow } from "./rows";

// Where a thread's conversation opens again (CONV-SCROLL-04): the row the person read, the line of its turn when a fold hid the row
// meanwhile, the thread's earlier pages read when the cache dropped them, and else the end, never the top of rows that lack the place.

const THREAD = "th-1";
const line = (turnId: string): ConversationRow => ({ kind: "turnLine", key: turnLineKey(THREAD, turnId, null), turnKey: turnKey(THREAD, turnId), turnId, sendId: null, open: true, steps: 1, failed: 0 });
const message = (turnId: string): ConversationRow => ({ kind: "message", key: rowKey("item", THREAD, turnId, `user-${turnId}`), itemKey: null, turnKey: turnKey(THREAD, turnId), sendId: null, turnId, steered: false });
const step = (turnId: string, index: number): ConversationRow => ({
  kind: "step",
  key: rowKey("item", THREAD, turnId, `call-${turnId}-${String(index)}`),
  itemKey: `item-${String(index)}`,
  itemId: `call-${turnId}-${String(index)}`,
  turnKey: turnKey(THREAD, turnId),
  turnId,
});
const divider: ConversationRow = { kind: "compaction", key: rowKey("compaction", THREAD, "compact-1"), state: "done", reason: null, context: null, startedAtMs: null, turnKey: null, itemKey: null };
/** A turn's rows: its message, its line and, while its work shows, its steps. */
const turn = (turnId: string, steps = 0): ConversationRow[] => [message(turnId), line(turnId), ...Array.from({ length: steps }, (_, index) => step(turnId, index + 1))];
const history = (cursor: string | null, state: HistoryRecord["state"] = "idle"): HistoryRecord => ({ cursor, state, reason: null });

test("CONV-SCROLL-04: the place kept is the row at the view's top with its turn and that turn's line, and a row of no turn keeps neither", () => {
  const rows = [...turn("tu-1"), divider, ...turn("tu-2", 3)];
  assert.deepEqual(keptPlace({ end: false, key: step("tu-2", 2).key, into: 7 }, rows), { end: false, key: step("tu-2", 2).key, into: 7, turnId: "tu-2", line: line("tu-2").key });
  assert.deepEqual(keptPlace({ end: false, key: divider.key, into: 0 }, rows), { end: false, key: divider.key, into: 0, turnId: null, line: null });
  assert.equal(keptPlace(AT_END, rows), AT_END);
});

test("CONV-SCROLL-04: a thread opens at the row kept, or at the line of its turn at the view's top once a fold hid the row", () => {
  const kept = keptPlace({ end: false, key: step("tu-2", 3).key, into: 12 }, [...turn("tu-1"), ...turn("tu-2", 3)]);
  assert.deepEqual(openingPlace(kept, [...turn("tu-1"), ...turn("tu-2", 3)], history("turn:tu-0"), true), { end: false, key: step("tu-2", 3).key, into: 12 });
  // The turn ended and folded its steps away while another thread showed.
  assert.deepEqual(openingPlace(kept, [...turn("tu-1"), ...turn("tu-2")], history("turn:tu-0"), true), { end: false, key: line("tu-2").key, into: 0 });
  assert.equal(openingPlace(AT_END, turn("tu-2"), history("turn:tu-0"), true), AT_END);
});

test("CONV-SCROLL-04: a place whose turn is in an earlier page than those loaded waits for that page while one can be read, and else opens at the end", () => {
  const kept = keptPlace({ end: false, key: line("tu-15").key, into: 0 }, [...turn("tu-15"), ...turn("tu-16")]);
  const newest = [...turn("tu-26"), ...turn("tu-27")];
  assert.equal(openingPlace(kept, newest, history("turn:tu-25"), true), "seek", "the earlier pages are read until the turn is in");
  assert.equal(openingPlace(kept, newest, history("turn:tu-25", "loading"), true), "seek", "a page on its way is waited for");
  assert.equal(openingPlace(kept, newest, history("turn:tu-25", "failed"), true), AT_END, "a page that failed ends the wait");
  assert.equal(openingPlace(kept, newest, history(null), true), AT_END, "with the thread's start loaded, the turn is gone");
  assert.equal(openingPlace(kept, newest, null, true), AT_END, "a thread without pages has no earlier turn to read");
  assert.equal(openingPlace(kept, newest, history("turn:tu-25"), false), AT_END, "a conversation that reads no pages does not wait");
  // A place of no turn, or one whose turn is loaded but whose row and line are both gone, opens at the end too.
  assert.equal(openingPlace({ end: false, key: divider.key, into: 0, turnId: null, line: null }, newest, history("turn:tu-25"), true), AT_END);
  assert.equal(openingPlace({ end: false, key: step("tu-26", 1).key, into: 0, turnId: "tu-26", line: null }, newest, history("turn:tu-25"), true), AT_END);
  // A place kept before its turn and line were kept with it opens at its row alone.
  assert.equal(openingPlace({ end: false, key: line("tu-15").key, into: 0 }, newest, history("turn:tu-25"), true), AT_END);
  // Once the page with the turn is in, the place is found.
  assert.deepEqual(openingPlace(kept, [...turn("tu-15"), ...newest], history("turn:tu-5"), true), { end: false, key: line("tu-15").key, into: 0 });
});

test("CONV-SCROLL-04 d: at the person's last message a thread opens with it 16 px under the view's top, never at one steered in, and one without a message at its end", () => {
  const steered: ConversationRow = { ...(message("tu-2") as Extract<ConversationRow, { kind: "message" }>), key: rowKey("item", THREAD, "tu-2", "steer-1"), steered: true };
  assert.deepEqual(lastMessagePlace([...turn("tu-1"), ...turn("tu-2", 3), steered]), { end: false, key: message("tu-2").key, into: -16 });
  assert.equal(lastMessagePlace([divider]), AT_END);
  assert.equal(lastMessagePlace([]), AT_END);
});

test("USAGE-TURNS-01 e: a way to a turn opens the thread with that turn's first row a little under the view's top, once its page is in", () => {
  const way = { end: false, key: null, into: 0, turnId: "tu-15" } as const, newest = [...turn("tu-26"), ...turn("tu-27")];
  assert.deepEqual(openingPlace(way, [...turn("tu-14"), ...turn("tu-15", 2), ...newest], history(null), true), { end: false, key: message("tu-15").key, into: -16 });
  assert.deepEqual([openingPlace(way, newest, history("turn:tu-25"), true), openingPlace(way, newest, history(null), true)], ["seek", AT_END]);
});
