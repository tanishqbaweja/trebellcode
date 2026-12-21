import assert from "node:assert/strict";
import test from "node:test";
import { DraftStore, NEW_DRAFT_KEY, threadDraftKey } from "../composer/drafts";
import { giveBackEndedDrafts } from "../composer/sent-drafts";
import { ComposerSession } from "../composer/session";
import { followDraftSend, restorePrevious } from "./draft-send";
import { requestNewDraft } from "./new-draft";
import { composerSendId } from "../composer/turn-state";
import { createTrebellStore } from "../store/store";
import { withSendAnswered, withSendStarted, withSubmissionFailed, withSubmissionPhase } from "../store/timeline";

const first = {
  clientMessageId: "c-1",
  threadId: null,
  draft: { text: "First message", attachments: [], contextChips: [] },
  harness: "native",
  model: "gpt-5.6",
  modelLabel: "GPT-5.6",
  permissionMode: "read-only",
  followUp: null,
  submissionId: null,
  refused: false,
  reason: null,
  unanswered: false,
  previousDraft: "new:c-1",
};

test("SIDEBAR-NEW-01 c: a send from a previous draft never holds the next draft's Send or takes its Stop", () => {
  const store = createTrebellStore();
  store.setState(state => withSendStarted(state, first));
  assert.equal(composerSendId(store.getState(), null), null);
  store.setState(state => withSendStarted(state, { ...first, clientMessageId: "c-2", previousDraft: null }));
  assert.equal(composerSendId(store.getState(), null), "c-2");
  store.setState(state => withSendAnswered(state, "c-1", "s-1"));
  store.setState(state => withSubmissionPhase(state, { submissionId: "s-1", step: "thread", state: "done", threadId: "th-first", atMs: 1 }));
  assert.equal(composerSendId(store.getState(), "th-first"), "c-1");
  assert.equal(composerSendId(store.getState(), null), "c-2");
});

test("COMPOSER-SENT-01: an older failure goes back to its draft or the thread it made, never into a newer draft", () => {
  for (const threadId of [null, "th-first"]) {
    const store = createTrebellStore();
    const drafts = new DraftStore(null);
    const stop = giveBackEndedDrafts(store, drafts);
    drafts.setText(NEW_DRAFT_KEY, "Second message");
    store.setState(state => withSendStarted(state, first));
    store.setState(state => withSendAnswered(state, "c-1", "s-1"));
    store.setState(state => withSubmissionFailed(state, { submissionId: "s-1", threadId, reason: "error", error: { code: "error", message: "No folder" }, draft: first.draft }));
    const back = drafts.get(threadId === null ? first.previousDraft : threadDraftKey(threadId));
    assert.equal(drafts.get(NEW_DRAFT_KEY).text, "Second message");
    assert.equal(back.text, "First message");
    assert.equal(back.note?.lines[0]?.reason, "No folder");
    stop();
  }
});

const folder = { path: "H:/fixtures/first", environmentId: "test" };
function pending(beforeSend?: (session: ComposerSession) => void) {
  const store = createTrebellStore();
  const drafts = new DraftStore(null);
  const upload = async () => ({ path: "H:/fixtures/notes", name: "notes", size: 1, mime: "text/plain" });
  const session = new ComposerSession(drafts, { blob: upload, text: upload });
  const opened: string[] = [];
  giveBackEndedDrafts(store, drafts);
  beforeSend?.(session);
  store.setState(state => withSendStarted(state, { ...first, previousDraft: null }));
  followDraftSend(store, session, first.clientMessageId, folder, id => opened.push(id));
  return { store, session, drafts, opened };
}

test("COMPOSER-DRAFT-01: typing and an upload begun during the send follow only the matching submission, even before the submit answer", async () => {
  const { store, drafts, session, opened } = pending();
  drafts.setText(NEW_DRAFT_KEY, "And a file");
  const uploading = session.attacher.attach(NEW_DRAFT_KEY, [{ name: "notes", type: "text/plain", size: 1, folder: false, read: async () => "WA==" }]);
  const phase = (submissionId: string, threadId: string) => store.setState(state => withSubmissionPhase(state, { submissionId, threadId, step: "thread", state: "done", atMs: 1 }));
  phase("s-other", "other");
  phase("s-1", "right");
  assert.deepEqual(opened, []);
  store.setState(state => withSendAnswered(state, "c-1", "s-1"));
  phase("s-1", "right");
  assert.deepEqual(opened, ["right"]);
  drafts.setText(NEW_DRAFT_KEY, "The next draft");
  await uploading;
  const moved = drafts.get(threadDraftKey("right"));
  assert.equal(moved.text, "And a file");
  assert.equal(moved.files[0]?.state, "attached");
  assert.equal(moved.files[0]?.path, "H:/fixtures/notes");
  assert.deepEqual(drafts.get(NEW_DRAFT_KEY).files, []);
  assert.equal(drafts.get(NEW_DRAFT_KEY).text, "The next draft");
});

test("COMPOSER-PICKS-01: the follow-up's new picks move with it, without replacing a pick made in the destination", () => {
  for (const parked of [false, true]) {
    const { store, drafts, session } = pending();
    const to = threadDraftKey("right");
    drafts.setText(NEW_DRAFT_KEY, "Inspect only");
    session.picks.pickAccess(NEW_DRAFT_KEY, "read-only");
    session.picks.pickModel(NEW_DRAFT_KEY, "native", "small");
    if (parked) {
      requestNewDraft(store.getState(), null);
      session.picks.pickAccess(NEW_DRAFT_KEY, "full");
      session.picks.pickModel(to, "native", "large");
    }
    store.setState(state => withSendAnswered(state, "c-1", "s-1"));
    store.setState(state => withSubmissionPhase(state, { submissionId: "s-1", threadId: "right", step: "thread", state: "done", atMs: 1 }));
    assert.equal(drafts.get(to).text, "Inspect only");
    assert.deepEqual(session.picks.get(to), { access: "read-only", model: parked ? "large" : "small" });
    assert.deepEqual(session.picks.get(NEW_DRAFT_KEY), { access: parked ? "full" : null, model: null });
  }
});

test("COMPOSER-PICKS-01: a level picked again after Send follows the text, but the first message's model is not an override", () => {
  const { store, session, drafts } = pending(({ picks }) => {
    picks.pickAccess(NEW_DRAFT_KEY, "read-only");
    picks.pickModel(NEW_DRAFT_KEY, "native", first.model);
  });
  drafts.setText(NEW_DRAFT_KEY, "Still only inspect");
  session.picks.pickAccess(NEW_DRAFT_KEY, "read-only");
  store.setState(state => withSendAnswered(state, "c-1", "s-1"));
  store.setState(state => withSubmissionPhase(state, { submissionId: "s-1", threadId: "right", step: "thread", state: "done", atMs: 1 }));
  assert.deepEqual(session.picks.get(threadDraftKey("right")), { access: "read-only", model: null });
});

test("SIDEBAR-NEW-01 c: New thread keeps an earlier refusal recoverable in its original folder without replacing fresh typing", () => {
  const { store, drafts, opened, session } = pending();
  drafts.setText(NEW_DRAFT_KEY, "More");
  requestNewDraft(store.getState(), null);
  assert.equal(composerSendId(store.getState(), null), null);
  assert.equal(drafts.get(NEW_DRAFT_KEY).text, "");
  drafts.setText(NEW_DRAFT_KEY, "Fresh typing");
  store.setState(state => withSendAnswered(state, "c-1", null, "Offline"));
  assert.deepEqual(opened, []);
  assert.equal(drafts.get(NEW_DRAFT_KEY).text, "Fresh typing");
  const key = drafts.previousKeys()[0];
  assert.ok(key);
  assert.deepEqual(restorePrevious(session, key, null), folder);
  assert.equal(drafts.get(NEW_DRAFT_KEY).text, "First message\n\nMore");
  assert.equal(drafts.get(NEW_DRAFT_KEY).note?.lines[0]?.reason, "Offline");
  assert.equal(drafts.get(drafts.previousKeys()[0] ?? "").text, "Fresh typing");
});
