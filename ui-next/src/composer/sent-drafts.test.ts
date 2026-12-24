import assert from "node:assert/strict";
import test from "node:test";
import type { SubmitDraft, UserMessageItem } from "../protocol/wire";
import type { SendRecord } from "../store/records";
import { createTrebellStore, itemKey, turnKey, type TrebellStore } from "../store/store";
import { withItemFields, withItems, withSendAnswered, withSendStarted, withSendUnanswered, withSubmissionFailed, withSubmissionPhase, withSubmissionUnknown, withThread, withTurnRecord } from "../store/timeline";
import { NEW_DRAFT_KEY, threadDraftKey, DraftStore } from "./drafts";
import { giveBackEndedDrafts, textBefore } from "./sent-drafts";

// The drafts of the sends that end before their turn starts, given back to the composer they came from (COMPOSER-SENT-01,
// COMPOSER-FOLLOW-01, CONV-STOP-01, WIRE-SUBMIT-01, WIRE-SUBMIT-04, WIRE-SUBMIT-05): in front of what was typed since, with their files
// and chips, a file the server named gone left out, and the note that says what became of them; once each, and never for a send whose
// turn started.

const LOG = { path: "H:/trebell-home/attachments/1-log.txt", name: "log.txt", mime: "text/plain", size: 40_960 };
const TRACE = { path: "H:/trebell-home/attachments/2-trace.json", name: "trace.json", mime: "application/json", size: 1_200 };
const PASTED = { path: "H:/trebell-home/attachments/3-pasted-context.txt", name: "pasted-context.txt", mime: "text/plain", size: 40_000 };
const DRAFT: SubmitDraft = { text: "Fix the offsets", attachments: [LOG, TRACE, PASTED], contextChips: [{ type: "mention", path: "src/parser.mjs" }] };

const sendOf = (clientMessageId: string, threadId: string | null, followUp: SendRecord["followUp"] = null): SendRecord => ({
  clientMessageId,
  threadId,
  draft: DRAFT,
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
const change = (store: TrebellStore, step: (state: ReturnType<TrebellStore["getState"]>) => object): void => store.setState(step(store.getState()));

function setUp() {
  const store = createTrebellStore();
  const drafts = new DraftStore(null);
  const stop = giveBackEndedDrafts(store, drafts);
  const brief = (key: string) => {
    const draft = drafts.get(key);
    return { text: draft.text, files: draft.files.map(file => `${file.name} ${file.kind} ${file.state} ${String(file.path)}`), chips: draft.chips.map(chip => chip.path), note: draft.note };
  };
  return { store, drafts, stop, brief };
}

test("COMPOSER-SENT-01: a send the server refused comes back in front of what was typed since, with its files and chips, and the note says it was not sent, in the server's words; once", () => {
  const { store, drafts, brief } = setUp();
  change(store, state => withSendStarted(state, sendOf("c-1", "th-a")));
  drafts.setText(threadDraftKey("th-a"), "and the docs");
  change(store, state => withSendAnswered(state, "c-1", null, "The send's params could not be read."));
  assert.deepEqual(brief(threadDraftKey("th-a")), {
    text: "Fix the offsets\n\nand the docs",
    files: [`log.txt file attached ${LOG.path}`, `trace.json file attached ${TRACE.path}`, `pasted-context.txt pasted attached ${PASTED.path}`],
    chips: ["src/parser.mjs"],
    note: { kind: "not-sent", lines: [{ id: "composer.notSent", reason: "The send's params could not be read." }] },
  });
  // Another change of the store gives nothing back a second time.
  drafts.setText(threadDraftKey("th-a"), "");
  change(store, state => withSendStarted(state, sendOf("c-2", "th-a")));
  assert.equal(drafts.get(threadDraftKey("th-a")).text, "");
});

test("COMPOSER-SENT-01 b, WIRE-SUBMIT-04 a: a submission that fails with files-missing gives its draft back without the files it names, the others kept, and the server's message in the note", () => {
  const { store, brief } = setUp();
  change(store, state => withSendStarted(state, sendOf("c-1", "th-a")));
  change(store, state => withSendAnswered(state, "c-1", "sub-1"));
  change(store, state =>
    withSubmissionFailed(state, { submissionId: "sub-1", threadId: "th-a", reason: "refused", error: { code: "files-missing", message: "log.txt is gone. Attach it again or remove it to send.", files: ["log.txt"] }, draft: DRAFT }),
  );
  const back = brief(threadDraftKey("th-a"));
  assert.deepEqual(back.files, [`trace.json file attached ${TRACE.path}`, `pasted-context.txt pasted attached ${PASTED.path}`]);
  assert.equal(back.text, "Fix the offsets");
  assert.deepEqual(back.note, { kind: "not-sent", lines: [{ id: "composer.notSent", reason: "log.txt is gone. Attach it again or remove it to send." }] });
});

test("CONV-STOP-01 c, WIRE-SUBMIT-03: a send the person's Stop cancelled before its turn gives its draft back to the thread its submission made, or to the new draft when it made none", () => {
  const { store, brief } = setUp();
  const cancelled = (submissionId: string, threadId: string | null) =>
    withSubmissionFailed(store.getState(), { submissionId, threadId, reason: "cancelled", error: { code: "cancelled", message: "Stop was pressed before the turn started, so the message was not sent." }, draft: DRAFT });
  change(store, state => withSendStarted(state, sendOf("c-1", null)));
  change(store, state => withSendAnswered(state, "c-1", "sub-1"));
  change(store, state => withSubmissionPhase(state, { submissionId: "sub-1", step: "thread", state: "done", atMs: 1, threadId: "th-new" }));
  change(store, () => cancelled("sub-1", "th-new"));
  assert.equal(brief(threadDraftKey("th-new")).text, "Fix the offsets");
  assert.equal(brief(NEW_DRAFT_KEY).text, "");
  change(store, state => withSendStarted(state, sendOf("c-2", null)));
  change(store, state => withSendAnswered(state, "c-2", "sub-2"));
  change(store, () => cancelled("sub-2", null));
  assert.equal(brief(NEW_DRAFT_KEY).text, "Fix the offsets");
  assert.equal(brief(NEW_DRAFT_KEY).note?.lines[0]?.reason, "Stop was pressed before the turn started, so the message was not sent.");
});

test("WIRE-SUBMIT-01 k, WIRE-SUBMIT-05 (DECISIONS, R1-5 repair question 3): a send whose submit was never answered, or whose submission the server no longer knows, gives its draft back with the note that its turn may still start; one whose turn the window holds gives nothing back", () => {
  const { store, brief } = setUp();
  const unknownNote = { kind: "unanswered", lines: [{ id: "composer.sendUnknown" }] };
  change(store, state => withSendStarted(state, sendOf("c-1", "th-a")));
  change(store, state => withSendUnanswered(state, "c-1"));
  assert.equal(brief(threadDraftKey("th-a")).text, "Fix the offsets");
  assert.deepEqual(brief(threadDraftKey("th-a")).note, unknownNote);

  change(store, state => withSendStarted(state, sendOf("c-2", "th-b")));
  change(store, state => withSendAnswered(state, "c-2", "sub-2"));
  change(store, state => withSubmissionUnknown(state, "sub-2"));
  assert.equal(brief(threadDraftKey("th-b")).text, "Fix the offsets");
  assert.deepEqual(brief(threadDraftKey("th-b")).note, unknownNote);

  // The turn of c-3 started before the window stopped waiting for its submit: its message is in the conversation, and the draft stays gone.
  change(store, state => withSendStarted(state, sendOf("c-3", "th-c")));
  change(store, state => withTurnRecord(state, "th-c", { id: "tu-1", status: "inProgress", items: [] }));
  change(store, state => withItems(state, "th-c", "tu-1", [{ type: "userMessage", id: "user-tu-1", clientId: "c-3", content: [{ type: "text", text: "Fix the offsets" }] }], "insert"));
  change(store, state => withSendUnanswered(state, "c-3"));
  assert.equal(brief(threadDraftKey("th-c")).text, "");
});

test("COMPOSER-FOLLOW-01: a steer found inside the resumed turn is not returned as an unanswered draft", () => {
  const { store, drafts } = setUp();
  const key = threadDraftKey("th-a");
  change(store, state => withSendStarted(state, sendOf("c-2", "th-a", "steer")));
  drafts.setText(key, "Write a test too");
  change(store, state => withTurnRecord(state, "th-a", { id: "tu-1", status: "inProgress", items: [] }));
  change(store, state => withItems(state, "th-a", "tu-1", [
    { type: "userMessage", id: "user-1", clientId: "c-1", content: [{ type: "text", text: "Read the parser" }] },
    { type: "userMessage", id: "steer-1", clientId: "c-2", content: [{ type: "text", text: DRAFT.text }] },
  ], "insert"));
  change(store, state => withSendUnanswered(state, "c-2"));
  assert.equal(drafts.get(key).text, "Write a test too");
  assert.equal(drafts.get(key).files.length, 0);
});

test("CONV-MSG-01: only the sending window's matching steer comes back, never a text match or another turn's send", t => {
  const { store, drafts, stop } = setUp();
  t.after(stop);
  t.after(() => drafts.flush());
  const threadId = "th-a", turnId = "tu-a", key = threadDraftKey(threadId);
  change(store, state => withThread(state, { id: threadId, runtime: "claude", status: { type: "active" } }));
  const record = (clientMessageId: string, patch: Partial<SendRecord> = {}, targetTurn = turnId, step: "steer" | "turn" | "queue" = "steer") => {
    const submissionId = `sub-${clientMessageId}`;
    const send = { ...sendOf(clientMessageId, threadId, "steer"), harness: "claude", submissionId, ...patch };
    change(store, state => withSendStarted(state, send));
    change(store, state => withSubmissionPhase(state, { submissionId, step, state: "done", atMs: 4, threadId: send.threadId, turnId: targetTurn }));
  };
  const marked = (clientId: string | null, text = DRAFT.text): UserMessageItem => ({
    type: "userMessage", id: `steer-${String(clientId)}`, clientId, content: [{ type: "text", text }], notSent: "Not sent: this message was still waiting.",
  });
  const opening: UserMessageItem = { type: "userMessage", id: "ask", content: [{ type: "text", text: "Read the parser" }] };
  const coldTurn = { id: "cold", status: "cancelled" as const, items: [opening, marked("someone-else")] };
  change(store, state => withTurnRecord(state, threadId, coldTurn, { ended: true, whole: true }));
  change(store, state => withItems(state, threadId, coldTurn.id, coldTurn.items, "insert"));
  assert.equal(drafts.get(key).text, "", "reading another sender's history creates no draft");
  drafts.setText(key, "Keep this");
  const held = drafts.get(key);
  record("mine");
  record("elsewhere", { threadId: "th-b" });
  record("different-owner", { harness: "muse" });
  record("different-turn", {}, "tu-b");
  record("new-message", { followUp: null }, turnId, "turn");
  record("queued", { followUp: "queue" }, turnId, "queue");
  record("started-instead", {}, turnId, "turn");
  const others = [null, "another-window", "elsewhere", "different-owner", "different-turn", "new-message", "queued", "started-instead"];
  change(store, state => withItems(state, threadId, turnId, [opening, ...others.map(id => marked(id)), { type: "agentMessage", id: "reply", text: "" }], "insert"));
  assert.equal(drafts.get(key), held);
  assert.equal(drafts.get(threadDraftKey("th-b")).text, "");
  assert.equal(drafts.get(NEW_DRAFT_KEY).text, "");

  // A streamed change to the current reply must not walk unrelated turns looking for missed notices.
  const turns = store.getState().items.byThread[threadId]!;
  const coldKey = turnKey(threadId, "cold"), cold = turns[coldKey]!;
  let reads = 0;
  const watched = { ...cold, get byKey() { reads++; return cold.byKey; } };
  store.setState({ items: { byThread: { [threadId]: { ...turns, [coldKey]: watched } } } });
  reads = 0;
  change(store, state => withItemFields(state, [[turnKey(threadId, turnId), itemKey(threadId, turnId, "reply"), { text: "Checking" }]]));
  assert.equal(reads, 0);

  change(store, state => withItems(state, threadId, turnId, [marked("mine", "Server copy")], "insert"));
  assert.equal(drafts.get(key).text, `${DRAFT.text}\n\nKeep this`, "return the local draft, not the server's copy");
  assert.deepEqual(drafts.get(key).files.map(file => file.path), DRAFT.attachments.map(file => file.path));
});

test("COMPOSER-SENT-01: a send whose turn started, and one still on its way, give nothing back", () => {
  const { store, brief } = setUp();
  change(store, state => withSendStarted(state, sendOf("c-1", "th-a")));
  change(store, state => withSendAnswered(state, "c-1", "sub-1"));
  change(store, state => withSubmissionPhase(state, { submissionId: "sub-1", step: "turn", state: "done", atMs: 1, threadId: "th-a", turnId: "tu-1" }));
  change(store, state => withSendStarted(state, sendOf("c-2", "th-a", "queue")));
  assert.deepEqual(brief(threadDraftKey("th-a")), { text: "", files: [], chips: [], note: null });
});

test("a draft that comes back goes before the text typed since, a blank line between them, and is not put in twice", () => {
  assert.equal(textBefore("Fix the offsets", ""), "Fix the offsets");
  assert.equal(textBefore("Fix the offsets", "  "), "Fix the offsets");
  assert.equal(textBefore("Fix the offsets\n", "and the docs"), "Fix the offsets\n\nand the docs");
  assert.equal(textBefore("Fix the offsets", "Fix the offsets and the docs"), "Fix the offsets and the docs");
  assert.equal(textBefore("", "and the docs"), "and the docs");
});
