import assert from "node:assert/strict";
import test from "node:test";
import type { TrebellState } from "../store/store";
import { emptyTimeline } from "../store/store";
import { withCompactionEnd, withCompactionStarted, withPhase, withSendAnswered, withSendStarted, withSubmissionFailed, withSubmissionPhase, withTurnRecord } from "../store/timeline";
import { composerCompacting, composerSendId, composerSending, composerTurn, composerTurnId } from "./turn-state";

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
});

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
