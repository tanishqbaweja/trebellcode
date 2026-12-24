import assert from "node:assert/strict";
import test from "node:test";
import type { TimelineItem } from "../protocol/wire";
import type { TrebellState } from "../store/store";
import { emptyTimeline } from "../store/store";
import {
  withCompactionEnd,
  withCompactionStarted,
  withItems,
  withPhase,
  withSendAnswered,
  withSendStarted,
  withSendUnanswered,
  withSubmissionFailed,
  withSubmissionPhase,
  withSubmissionUnknown,
  withTurnRecord,
} from "../store/timeline";
import { DraftStore } from "./drafts";
import { ComposerSession } from "./session";
import { composerCompacting, composerSendId, composerSending, composerSendMode, composerStopKeys, composerTurn, composerTurnId, composerTurnSendId, sendStopKey, turnStopKey, turnToCarryOut, turnToContinue } from "./turn-state";

// What the composer reads of a thread from the store (CONV-STOP-01, COMPOSER-SEND-01, COMPOSER-CONTEXT-01): whether its turn runs or
// stops, whether a send of this window to it is on its way before its turn starts, and whether its context is being compacted.

type Slices = ReturnType<typeof emptyTimeline>;
const apply = (state: Slices, change: Partial<Slices>): Slices => ({ ...state, ...change });
const asState = (slices: Slices): TrebellState => slices as unknown as TrebellState;
const turn = (id: string, status: "inProgress" | "completed" | "cancelled" = "inProgress") => ({ id, status, items: [] });
const send = (clientMessageId: string, threadId: string | null, followUp: "queue" | "steer" | null = null) => ({
  clientMessageId,
  threadId,
  draft: { text: "Fix", attachments: [], contextChips: [] },
  harness: "native",
  model: "gpt-5.6",
  modelLabel: "GPT-5.6",
  permissionMode: "supervised",
  followUp,
  submissionId: null,
  refused: false,
  reason: null,
  unanswered: false,
});
/** A turn's first item, the person's message, under the client id of the send that started the turn. */
const message = (turnId: string, clientId: string): TimelineItem => ({ type: "userMessage", id: `user-${turnId}`, clientId, content: [{ type: "text", text: "Fix" }] });

test("CONV-STOP-01: a thread's turn runs while its last turn is in progress, and stops once the server's stopping phase comes, until it ends", () => {
  let state = emptyTimeline();
  assert.equal(composerTurn(asState(state), "th-a"), "none");
  state = apply(state, withTurnRecord(state, "th-a", turn("tu-1", "completed")));
  assert.equal(composerTurn(asState(state), "th-a"), "none");
  state = apply(state, withTurnRecord(state, "th-a", turn("tu-2")));
  assert.equal(composerTurn(asState(state), "th-a"), "running");
  assert.equal(composerTurn(asState(state), "th-b"), "none", "another thread's turn is not this one's");
  state = apply(state, withPhase(state, "th-a", "tu-2", { kind: "stopping", startedAtMs: 1 }));
  assert.equal(composerTurn(asState(state), "th-a"), "stopping");
  state = apply(state, withPhase(state, "th-a", "tu-2", { kind: "stop-unanswered", startedAtMs: 1 }));
  assert.equal(composerTurn(asState(state), "th-a"), "stopping");
  state = apply(state, withTurnRecord(state, "th-a", turn("tu-2", "cancelled"), { ended: true }));
  assert.equal(composerTurn(asState(state), "th-a"), "none");
});

test("COMPOSER-SEND-01: a send of this window is on its way from the press until its submission's turn is in the store, and ends with a refusal or a failure", () => {
  let state = emptyTimeline();
  state = apply(state, withSendStarted(state, send("c-1", "th-a")));
  assert.equal(composerSending(asState(state), "th-a"), true);
  assert.equal(composerSending(asState(state), "th-b"), false);
  state = apply(state, withSendAnswered(state, "c-1", "sub-1"));
  state = apply(state, withSubmissionPhase(state, { submissionId: "sub-1", step: "turn", state: "running", atMs: 1, threadId: "th-a" }));
  assert.equal(composerSending(asState(state), "th-a"), true, "the turn step runs");
  state = apply(state, withSubmissionPhase(state, { submissionId: "sub-1", step: "turn", state: "done", atMs: 2, threadId: "th-a", turnId: "tu-9" }));
  assert.equal(composerSending(asState(state), "th-a"), true, "the submission names its turn before the store holds it");
  state = apply(state, withTurnRecord(state, "th-a", turn("tu-9")));
  assert.equal(composerSending(asState(state), "th-a"), false, "its turn has started");

  let refused = emptyTimeline();
  refused = apply(refused, withSendStarted(refused, send("c-2", "th-a")));
  refused = apply(refused, withSendAnswered(refused, "c-2", null));
  assert.equal(composerSending(asState(refused), "th-a"), false, "a send the server refused is not on its way");

  let failed = emptyTimeline();
  failed = apply(failed, withSendStarted(failed, send("c-3", "th-a")));
  failed = apply(failed, withSendAnswered(failed, "c-3", "sub-3"));
  failed = apply(failed, withSubmissionFailed(failed, { submissionId: "sub-3", threadId: "th-a", reason: "error", error: { code: "provider", message: "No key" }, draft: { text: "Fix", attachments: [], contextChips: [] } }));
  assert.equal(composerSending(asState(failed), "th-a"), false, "a send whose submission failed is not on its way");
});

test("WIRE-SUBMIT-01 k, COMPOSER-SEND-01: a send whose submit was never answered, sent again too, is no longer on its way, so the composer is free; one whose submission the reconnect read back as unknown neither", () => {
  let state = emptyTimeline();
  state = apply(state, withSendStarted(state, send("c-1", "th-a")));
  assert.equal(composerSendId(asState(state), "th-a"), "c-1");
  state = apply(state, withSendUnanswered(state, "c-1"));
  assert.equal(composerSendId(asState(state), "th-a"), null, "the window waits for it no longer");
  assert.equal(composerSendMode(asState(state), "th-a"), null);

  let unknown = emptyTimeline();
  unknown = apply(unknown, withSendStarted(unknown, send("c-2", "th-a")));
  unknown = apply(unknown, withSendAnswered(unknown, "c-2", "sub-2"));
  assert.equal(composerSendId(asState(unknown), "th-a"), "c-2", "answered, before any of its submission's events");
  unknown = apply(unknown, withSubmissionUnknown(unknown, "sub-2"));
  assert.equal(composerSendId(asState(unknown), "th-a"), null, "the server no longer has its submission");
});

test("COMPOSER-SEND-01: a send from the new draft is on its way in the new draft's composer until its submission names the thread it made, then in that thread's composer until its turn is in the store", () => {
  let state = emptyTimeline();
  state = apply(state, withSendStarted(state, send("c-new", null)));
  assert.equal(composerSendId(asState(state), null), "c-new", "from the press");
  state = apply(state, withSendAnswered(state, "c-new", "sub-new"));
  state = apply(state, withSubmissionPhase(state, { submissionId: "sub-new", step: "thread", state: "running", atMs: 1 }));
  assert.equal(composerSendId(asState(state), null), "c-new", "while its thread is being made");
  assert.equal(composerSendId(asState(state), "th-new"), null);
  state = apply(state, withSubmissionPhase(state, { submissionId: "sub-new", step: "thread", state: "done", atMs: 2, threadId: "th-new" }));
  assert.equal(composerSendId(asState(state), null), null, "the new draft has no send on its way once the thread exists");
  assert.equal(composerSendId(asState(state), "th-new"), "c-new", "the new thread's composer has it on its way");
  assert.equal(composerSendId(asState(state), "th-a"), null, "another thread's composer does not");
  state = apply(state, withSubmissionPhase(state, { submissionId: "sub-new", step: "turn", state: "done", atMs: 3, threadId: "th-new", turnId: "tu-1" }));
  assert.equal(composerSendId(asState(state), "th-new"), "c-new", "the submission names its turn before the store holds it");
  state = apply(state, withTurnRecord(state, "th-new", turn("tu-1")));
  assert.equal(composerSendId(asState(state), "th-new"), null, "its turn has started");
  state = apply(state, withTurnRecord(state, "th-new", turn("tu-1", "completed"), { ended: true }));
  assert.equal(composerSendId(asState(state), null), null, "nor is it the new draft's once its turn has ended");
  assert.equal(composerSendId(asState(state), "th-new"), null);
});

test("COMPOSER-SEND-01: in the new thread's composer, a send ends its way once its turn starts with its message, before its submission names the turn; one that failed before its thread existed is on its way nowhere", () => {
  let state = emptyTimeline();
  state = apply(state, withSendStarted(state, send("c-new", null)));
  state = apply(state, withSendAnswered(state, "c-new", "sub-new"));
  state = apply(state, withSubmissionPhase(state, { submissionId: "sub-new", step: "thread", state: "done", atMs: 1, threadId: "th-new" }));
  state = apply(state, withTurnRecord(state, "th-new", turn("tu-1")));
  assert.equal(composerSendId(asState(state), "th-new"), "c-new", "a turn without the send's message may be another's");
  state = apply(state, withItems(state, "th-new", "tu-1", [message("tu-1", "c-new")], "insert"));
  assert.equal(composerSendId(asState(state), "th-new"), null);
  assert.equal(composerSendId(asState(state), null), null);

  let failed = emptyTimeline();
  failed = apply(failed, withSendStarted(failed, send("c-gone", null)));
  failed = apply(failed, withSendAnswered(failed, "c-gone", "sub-gone"));
  failed = apply(failed, withSubmissionFailed(failed, { submissionId: "sub-gone", threadId: null, reason: "error", error: { code: "clone-failed", message: "The clone failed" }, draft: { text: "Fix", attachments: [], contextChips: [] } }));
  assert.equal(composerSendId(asState(failed), null), null);
});

test("COMPOSER-FOLLOW-01: a follow-up on its way counts until the server queued or steered it", () => {
  let state = emptyTimeline();
  state = apply(state, withSendStarted(state, send("c-4", "th-a", "queue")));
  assert.equal(composerSending(asState(state), "th-a"), true);
  state = apply(state, withSendAnswered(state, "c-4", "sub-4"));
  state = apply(state, withSubmissionPhase(state, { submissionId: "sub-4", step: "queue", state: "done", atMs: 1, threadId: "th-a" }));
  assert.equal(composerSending(asState(state), "th-a"), false);
});

test("COMPOSER-CONTEXT-01: a thread is compacting while a compaction of its own runs", () => {
  let state = emptyTimeline();
  assert.equal(composerCompacting(asState(state), "th-a"), false);
  state = apply(state, withCompactionStarted(state, "th-a", "compact-1"));
  assert.equal(composerCompacting(asState(state), "th-a"), true);
  assert.equal(composerCompacting(asState(state), "th-b"), false);
  state = apply(state, withCompactionEnd(state, "th-a", "compact-1", { state: "done", id: "cmp-1" }));
  assert.equal(composerCompacting(asState(state), "th-a"), false);
});

test("CONV-STOP-01: a Stop is the Stop of the send on its way until its turn is in the store, then of that turn, so the next send has a Stop of its own", () => {
  let state = emptyTimeline();
  state = apply(state, withSendStarted(state, send("c-5", "th-a")));
  assert.equal(composerSendId(asState(state), "th-a"), "c-5");
  assert.equal(composerTurnId(asState(state), "th-a"), null);
  state = apply(state, withSendAnswered(state, "c-5", "sub-5"));
  state = apply(state, withSubmissionPhase(state, { submissionId: "sub-5", step: "turn", state: "done", atMs: 1, threadId: "th-a", turnId: "tu-5" }));
  state = apply(state, withTurnRecord(state, "th-a", turn("tu-5")));
  assert.equal(composerSendId(asState(state), "th-a"), null);
  assert.equal(composerTurnId(asState(state), "th-a"), "tu-5");
  state = apply(state, withTurnRecord(state, "th-a", turn("tu-5", "completed"), { ended: true }));
  assert.equal(composerTurnId(asState(state), "th-a"), null);
  state = apply(state, withSendStarted(state, send("c-6", "th-a")));
  assert.equal(composerSendId(asState(state), "th-a"), "c-6", "the next send is a send of its own");
});

test("CONV-STOP-01: a Stop pressed for a send before its turn exists reads Stopping in the composer of the thread its submission made and on into the turn the send starts, until it ends; the thread's next send and its turn have a Stop of their own", () => {
  const never = new Promise<never>(() => {});
  const session = new ComposerSession(new DraftStore(null, { schedule: () => null, cancel: () => {} }), { blob: () => never, text: () => never });
  const keys = (state: Slices, threadId: string | null) =>
    composerStopKeys(threadId, composerTurnId(asState(state), threadId), composerTurnSendId(asState(state), threadId), composerSendId(asState(state), threadId));
  const stopping = (state: Slices, threadId: string | null) => keys(state, threadId).some(key => session.stopPressed(key));
  let state = emptyTimeline();
  state = apply(state, withSendStarted(state, send("c-new", null)));
  const pressed = keys(state, null)[0];
  assert.ok(pressed !== undefined, "the new draft's Stop is the send's");
  session.pressStop(pressed);
  assert.equal(stopping(state, null), true);
  state = apply(state, withSendAnswered(state, "c-new", "sub-new"));
  state = apply(state, withSubmissionPhase(state, { submissionId: "sub-new", step: "thread", state: "done", atMs: 1, threadId: "th-new" }));
  assert.equal(stopping(state, "th-new"), true, "the composer of the thread the submission made");
  state = apply(state, withTurnRecord(state, "th-new", turn("tu-1")));
  state = apply(state, withItems(state, "th-new", "tu-1", [message("tu-1", "c-new")], "insert"));
  assert.equal(composerSendId(asState(state), "th-new"), null);
  assert.equal(stopping(state, "th-new"), true, "the turn the send started, which runs for a moment before it stops");
  state = apply(state, withTurnRecord(state, "th-new", turn("tu-1", "cancelled"), { ended: true }));
  assert.deepEqual(keys(state, "th-new"), [], "nothing to stop once the turn ended");
  state = apply(state, withSendStarted(state, send("c-next", "th-new")));
  assert.equal(stopping(state, "th-new"), false, "the thread's next send");
  state = apply(state, withSendAnswered(state, "c-next", "sub-next"));
  state = apply(state, withSubmissionPhase(state, { submissionId: "sub-next", step: "turn", state: "done", atMs: 2, threadId: "th-new", turnId: "tu-2" }));
  state = apply(state, withTurnRecord(state, "th-new", turn("tu-2")));
  assert.equal(stopping(state, "th-new"), false, "and its turn");
});

test("CONV-STOP-01: a running turn's send is the one its opening message names, else the send whose submission names the turn, never a follow-up steered into it; while a turn runs a Stop is the turn's", () => {
  let state = emptyTimeline();
  state = apply(state, withSendStarted(state, send("c-1", "th-a")));
  state = apply(state, withSendAnswered(state, "c-1", "sub-1"));
  state = apply(state, withSubmissionPhase(state, { submissionId: "sub-1", step: "turn", state: "done", atMs: 1, threadId: "th-a", turnId: "tu-1" }));
  state = apply(state, withTurnRecord(state, "th-a", turn("tu-1")));
  assert.equal(composerTurnSendId(asState(state), "th-a"), "c-1", "named by its submission");
  assert.equal(composerTurnSendId(asState(state), "th-b"), null);

  let steered = emptyTimeline();
  steered = apply(steered, withTurnRecord(steered, "th-a", turn("tu-5")));
  steered = apply(steered, withSendStarted(steered, send("c-2", "th-a", "steer")));
  steered = apply(steered, withSendAnswered(steered, "c-2", "sub-2"));
  steered = apply(steered, withSubmissionPhase(steered, { submissionId: "sub-2", step: "steer", state: "done", atMs: 1, threadId: "th-a", turnId: "tu-5" }));
  assert.equal(composerTurnSendId(asState(steered), "th-a"), null, "a steered follow-up did not start the turn");
  steered = apply(steered, withItems(steered, "th-a", "tu-5", [message("tu-5", "c-other")], "insert"));
  assert.equal(composerTurnSendId(asState(steered), "th-a"), "c-other", "the send of the window that started it");
  assert.deepEqual(composerStopKeys("th-a", "tu-5", null, "c-3"), [turnStopKey("th-a", "tu-5")], "a follow-up on its way leaves the Stop to the turn");
  assert.deepEqual(composerStopKeys("th-a", null, null, "c-3"), [sendStopKey("c-3")]);
  assert.notEqual(turnStopKey("th-a", "c-3"), sendStopKey("c-3"), "a turn's key is never a send's");
});

test("CONV-STOP-01, COMPOSER-SEND-01: a send is on its way no more once its turn holds its message, also when the harness said something in the turn before it", () => {
  let state = emptyTimeline();
  state = apply(state, withSendStarted(state, send("c-1", "th-a")));
  assert.equal(composerSendId(asState(state), "th-a"), "c-1");
  state = apply(state, withTurnRecord(state, "th-a", turn("tu-1")));
  state = apply(state, withItems(state, "th-a", "tu-1", [{ type: "notice", id: "n-1", title: "A tool did not start.", tone: "warning" }, message("tu-1", "c-1")], "insert"));
  assert.equal(composerSendId(asState(state), "th-a"), null);
  assert.equal(composerTurnSendId(asState(state), "th-a"), "c-1");
});

test("COMPOSER-CONTINUE-01: only the thread's last turn can go on, once it was stopped or failed, with no message on its way behind it", () => {
  let state = emptyTimeline();
  const ending = (id: string, status: "completed" | "cancelled" | "failed", item: TimelineItem = message(id, "c-" + id)) => {
    state = apply(state, withTurnRecord(state, "th-a", { id, status: "inProgress", items: [] }));
    state = apply(state, withItems(state, "th-a", id, [item], "insert"));
    state = apply(state, withTurnRecord(state, "th-a", { id, status, items: [] }, { ended: true }));
    return turnToContinue(asState(state), "th-a");
  };
  assert.equal(turnToContinue(asState(state), "th-a"), null);
  assert.equal(ending("tu-1", "cancelled"), "tu-1");
  assert.equal(ending("tu-2", "failed"), "tu-2");
  assert.equal(ending("tu-3", "completed"), null);
  assert.equal(ending("tu-4", "cancelled", { type: "contextCompaction", id: "k" } as TimelineItem), null, "a compaction alone");
  assert.equal(ending("import-5", "cancelled"), null);
  assert.equal(ending("tu-6", "cancelled"), "tu-6");
  state = apply(state, withSendStarted(state, send("c-next", "th-a")));
  assert.equal(turnToContinue(asState(state), "th-a"), null);
  assert.equal(turnToContinue(asState(state), null), null);
});

test("CONV-PROPOSAL-01 d: a plan is offered to carry out behind the thread's last turn alone, when that turn ended by itself and did nothing after the plan", () => {
  let state = emptyTimeline();
  const plan = { type: "textSegment", id: "plan", phase: "commentary", text: "# Plan", reply: null, superseded: null, plan: true } as TimelineItem;
  const words = { type: "textSegment", id: "words", phase: "final", text: "Say what to change.", reply: null, superseded: null } as TimelineItem;
  const step = { type: "commandExecution", id: "call", command: "npm test", status: "completed" } as TimelineItem;
  const ending = (id: string, items: readonly TimelineItem[], status: "completed" | "cancelled" | "failed" = "completed") => {
    state = apply(state, withTurnRecord(state, "th-a", { id, status: "inProgress", items: [] }));
    state = apply(state, withItems(state, "th-a", id, items, "insert"));
    assert.equal(turnToCarryOut(asState(state), "th-a"), null, "not while it runs");
    state = apply(state, withTurnRecord(state, "th-a", { id, status, items: [] }, { ended: true }));
    return turnToCarryOut(asState(state), "th-a");
  };
  assert.equal(turnToCarryOut(asState(state), "th-a"), null);
  assert.equal(ending("tu-1", [plan, words]), "tu-1");
  assert.equal(ending("tu-2", [{ type: "plan", id: "codex", text: "# Plan" } as TimelineItem]), "tu-2", "Codex's own item");
  assert.equal(ending("tu-3", [step, plan]), "tu-3");
  assert.equal(ending("tu-4", [plan, step, words]), null, "the agent went on to do it");
  assert.equal(ending("tu-5", [words]), null);
  assert.equal(ending("tu-6", [plan], "cancelled"), null, "Continue is offered there");
  assert.equal(ending("tu-7", [{ ...plan, superseded: { reason: "replaced" } } as TimelineItem]), null);
  assert.equal(ending("tu-8", [plan]), "tu-8");
  state = apply(state, withSendStarted(state, send("c-next", "th-a")));
  assert.equal(turnToCarryOut(asState(state), "th-a"), null, "a message of the person's is on its way");
  assert.equal(turnToCarryOut(asState(state), null), null);
});

test("COMPOSER-FOLLOW-01 c: a steer that missed its turn is an ordinary send from the moment the server says so: on its way as Send until the turn it starts is there", () => {
  let state = emptyTimeline();
  state = apply(state, withSendStarted(state, send("c-7", "th-a", "steer")));
  state = apply(state, withSendAnswered(state, "c-7", "sub-7"));
  state = apply(state, withSubmissionPhase(state, { submissionId: "sub-7", step: "steer", state: "running", atMs: 1, threadId: "th-a" }));
  assert.equal(composerSendMode(asState(state), "th-a"), "steer");
  state = apply(state, withSubmissionPhase(state, { submissionId: "sub-7", step: "steer", state: "skipped", atMs: 2, threadId: "th-a" }));
  assert.deepEqual([composerSendMode(asState(state), "th-a"), state.sends.byClientId["c-7"]?.followUp], ["send", null]);
  state = apply(state, withSubmissionPhase(state, { submissionId: "sub-7", step: "turn", state: "running", atMs: 3, threadId: "th-a" }));
  assert.equal(composerSendId(asState(state), "th-a"), "c-7");
  state = apply(state, withTurnRecord(state, "th-a", turn("tu-9")));
  state = apply(state, withItems(state, "th-a", "tu-9", [message("tu-9", "c-7")], "insert"));
  assert.equal(composerSendId(asState(state), "th-a"), null);
  // Another turn runs by then: it waits in the queue behind that one.
  state = apply(state, withSendStarted(state, send("c-8", "th-a", "steer")));
  state = apply(state, withSendAnswered(state, "c-8", "sub-8"));
  for (const [step, stepped] of [["steer", "skipped"], ["queue", "running"]] as const) state = apply(state, withSubmissionPhase(state, { submissionId: "sub-8", step, state: stepped, atMs: 4, threadId: "th-a" }));
  assert.equal(composerSendMode(asState(state), "th-a"), "queue");
  state = apply(state, withSubmissionPhase(state, { submissionId: "sub-8", step: "queue", state: "done", atMs: 5, threadId: "th-a" }));
  assert.equal(composerSendId(asState(state), "th-a"), null);
});

test("COMPOSER-FOLLOW-01: the send on its way went as sent, queued or steered, which the button's word keeps", () => {
  let state = emptyTimeline();
  assert.equal(composerSendMode(asState(state), "th-a"), null);
  state = apply(state, withSendStarted(state, send("c-7", "th-a", "queue")));
  assert.equal(composerSendMode(asState(state), "th-a"), "queue");
  state = apply(state, withSendAnswered(state, "c-7", "sub-7"));
  state = apply(state, withSubmissionPhase(state, { submissionId: "sub-7", step: "queue", state: "done", atMs: 1, threadId: "th-a" }));
  assert.equal(composerSendMode(asState(state), "th-a"), null, "queued, it is on its way no more");
  state = apply(state, withSendStarted(state, send("c-8", "th-a", "steer")));
  assert.equal(composerSendMode(asState(state), "th-a"), "steer");
  state = apply(state, withSendStarted(state, send("c-9", null)));
  assert.equal(composerSendMode(asState(state), null), "send");
});
