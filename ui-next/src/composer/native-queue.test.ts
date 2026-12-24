import assert from "node:assert/strict";
import test from "node:test";
import { TimelineAdapter } from "../adapter/timeline-adapter";
import { RpcAnswerError } from "../socket/agent-socket";
import { trebellStore } from "../store/store";
import { withThread, withTurnRecord } from "../store/timeline";
import { serverUploader } from "./browser-files";
import { DraftStore, EMPTY_DRAFT, threadDraftKey } from "./drafts";
import { NativeQueue } from "./native-queue";
import { editedInput, queuedDraft, readQueue, type QueuedMessage } from "./queue-input";
import { giveBackEndedDrafts, withDraftBack } from "./sent-drafts";
import { ComposerSession } from "./session";

const threadId = "parser";
const queued = (id: string): QueuedMessage => ({ id, clientUserMessageId: `trebell-queue-${id}`, input: [{ type: "text", text: id, textElements: [] }] });
const tick = (): Promise<void> => new Promise(resolve => setImmediate(resolve));
function setup(request: (method: string, params: Record<string, unknown>) => Promise<unknown>) {
  const adapter = new TimelineAdapter({ store: trebellStore, transport: { request: (method, params) => request(method, params as Record<string, unknown>) } });
  adapter.connected(["timeline", "submit"]);
  const session = new ComposerSession(new DraftStore(null), serverUploader);
  const queue = new NativeQueue(threadId, session);
  return { adapter, session, queue };
}

test("COMPOSER-QUEUE-01: read all pages once in order and reject a repeated cursor", async () => {
  const cursors: unknown[] = [];
  const { adapter } = setup(async (method, params) => {
    assert.equal(method, "thread/queue/list");
    cursors.push(params.cursor);
    if (params.cursor === null) return { data: [queued("a")], nextCursor: "1" };
    return { data: [queued("b")], nextCursor: cursors.length > 2 ? "1" : null };
  });
  assert.deepEqual((await readQueue(adapter, threadId)).map(item => item.id), ["a", "b"]);
  assert.deepEqual(cursors, [null, "1"]);
  await assert.rejects(readQueue(adapter, threadId), /read the queue/);
});

test("COMPOSER-QUEUE-01: another window's change wins over a stale read and does not replace an edit", async () => {
  let release!: (result: unknown) => void;
  const first = new Promise(resolve => { release = resolve; });
  let reads = 0;
  const { adapter, queue, session } = setup(async () => ++reads === 1 ? first : { data: reads === 2 ? [queued("second")] : [] });
  const stop = queue.watch(adapter, null);
  const change = () => adapter.receive({ method: "thread/queue/changed", params: { threadId } });
  change();await tick();
  release({ data: [queued("first")] });await tick();
  const item = queue.view.getState().items[0]!;
  assert.equal(item.id, "second");
  const key = threadDraftKey(threadId);
  session.drafts.setText(key, "Waiting draft");
  queue.edit(item);
  const drafts = queue.view.getState().edit!.session.drafts;
  drafts.setText(key, "My changes");
  change();await tick();
  assert.equal(queue.changed(), true);
  assert.equal(session.drafts.get(key).text, "Waiting draft");
  queue.save(drafts.get(key));
  assert.equal(session.drafts.get(key).text, "My changes\n\nWaiting draft");
  assert.equal(reads, 3, "no writes to a removed item");
  stop();
});

for (const action of ["save", "send now"]) {
  test(`COMPOSER-QUEUE-01: a classic edit blocks ${action} while the changed list is on its way`, async t => {
    const row = (text: string, file: string) => ({ ...queued("one"), input: [{ type: "text", text }, { type: "mention", path: `H:/fixture/${file}`, name: file }] });
    const old = row("Original", "old.txt");
    const latest = row("Changed in classic", "latest.txt");
    let answer!: (result: unknown) => void;
    const pending = new Promise(resolve => { answer = resolve; });
    const writes: string[] = [];
    let reads = 0;
    const { adapter, queue, session } = setup(async method => {
      if (method === "thread/queue/list") return ++reads === 1 ? { data: [old] } : pending;
      writes.push(method);
      return { deleted: true };
    });
    t.mock.method(globalThis, "fetch", async () => ({ ok: true, json: async () => ({ files: [old.input[1]] }) }));
    t.after(queue.watch(adapter, null));
    await tick();
    const key = threadDraftKey(threadId);
    session.drafts.setText(key, "My draft");
    if (action === "save") queue.edit(old);
    adapter.receive({ method: "thread/queue/changed", params: { threadId } });
    const drafts = queue.view.getState().edit?.session.drafts;
    if (drafts) {
      drafts.setText(key, "My edit");
      queue.save(drafts.get(key));
    } else queue.sendNow(old);
    await tick();
    answer({ data: [latest] });
    await tick();
    assert.deepEqual(writes, []);
    assert.deepEqual(queue.view.getState().items, [latest]);
    if (drafts) {
      assert.equal(queue.changed(), true);
      queue.save(drafts.get(key));
      assert.equal(session.drafts.get(key).text, "My edit\n\nMy draft");
      assert.deepEqual(session.drafts.get(key).files.map(file => file.name), ["old.txt"]);
    }
    assert.deepEqual(writes, []);
  });
}

test("COMPOSER-QUEUE-01, LEDGER-COMP-159: a queued message opens for editing with its text and its local files, and saved again each part keeps its kind, one from another client that has no chip here too", () => {
  const picture = { type: "localImage", path: "H:/fixture/shot.png" };
  const notes = { type: "mention", name: "notes.md", path: "H:/fixture/notes.md" };
  const remote = { type: "image", url: "https://example.invalid/a.png" };
  const message: QueuedMessage = { ...queued("one"), dynamicToolNamespaces: ["trebell_browser"], input: [{ type: "text", text: "Follow up", textElements: [] }, picture, notes, remote] };
  const draft = queuedDraft(message);
  assert.equal(draft.text, "Follow up");
  assert.deepEqual(draft.attachments.map(file => [file.path, file.name]), [[picture.path, "shot.png"], [notes.path, "notes.md"]]);
  const opened = withDraftBack(EMPTY_DRAFT, draft, null);
  assert.deepEqual(editedInput(message, { ...opened, text: "Follow up, please" }), [{ type: "text", text: "Follow up, please", textElements: [] }, picture, notes, remote]);
  // Only the file the person takes off goes.
  const kept = opened.files.filter(file => file.path !== picture.path);
  assert.deepEqual(editedInput(message, { ...opened, files: kept }).slice(1), [notes, remote]);
});

test("COMPOSER-QUEUE-01: a missing sole attachment leaves no runnable empty message", async t => {
  const file = { type: "mention", name: "missing.txt", path: "H:/fixture/missing.txt" };
  const message = { ...queued("one"), input: [{ type: "text", text: "" }, file] };
  let items = [message];
  const writes: string[] = [];
  const { adapter, session, queue } = setup(async method => {
    if (method === "thread/queue/list") return { data: items };
    writes.push(method);
    if (method === "thread/queue/delete") items = [];
    return { deleted: true };
  });
  t.mock.method(globalThis, "fetch", async () => ({ ok: false, json: async () => ({ missing: [file.path] }) }));
  session.drafts.setText(threadDraftKey(threadId), "Do not replace");
  t.after(queue.watch(adapter, null));
  await tick();
  queue.sendNow(message);
  await tick();
  assert.deepEqual(writes, ["thread/queue/delete"]);
  assert.deepEqual(queue.view.getState().items, []);
  assert.match(queue.view.getState().note ?? "", /missing.txt/);
  assert.equal(session.drafts.get(threadDraftKey(threadId)).text, "Do not replace");
});

test("COMPOSER-QUEUE-01: a claimed row blocks all presses even before the feed arrives", async t => {
  const message = { ...queued("one"), starting: true };
  const writes: string[] = [];
  const { adapter, queue } = setup(async method => {
    if (method === "thread/queue/list") return { data: [message, queued("other")] };
    writes.push(method);
    return {};
  });
  t.after(queue.watch(adapter, null));
  await tick();
  queue.sendNow(message);
  await tick();
  queue.remove(message);
  await tick();
  queue.move(message, 1);
  await tick();
  queue.edit(message);
  assert.deepEqual(writes, []);
  assert.equal(queue.view.getState().edit, null);
});

test("COMPOSER-QUEUE-01: a refused Send now returns to its place before the next queued message with its tool scope", async () => {
  const first = { ...queued("first"), dynamicToolNamespaces: ["trebell_workspace"] };
  const second = queued("second");
  let items: QueuedMessage[] = [first, second];
  const { adapter, queue } = setup(async (method, params) => {
    if (method === "thread/queue/list") return { data: items };
    if (method === "thread/queue/delete") { items = [second]; return { deleted: true }; }
    if (method === "turn/steer") throw new RpcAnswerError(method, { code: -32000, message: "Not accepted" });
    if (method === "thread/queue/add") {
      assert.deepEqual(params.dynamicToolNamespaces, first.dynamicToolNamespaces);
      assert.equal(params.clientUserMessageId, first.clientUserMessageId);
      const restored = { ...first, id: "back" };
      items = [...items, restored];
      return { queuedSubmission: restored };
    }
    if (method === "thread/queue/reorder") {
      items = (params.queuedSubmissionIds as string[]).map(id => items.find(item => item.id === id)!);
      return {};
    }
    throw new Error(method);
  });
  adapter.receive({ method: "turn/started", params: { threadId, turn: { id: "running", status: "inProgress", items: [] } } });
  const stop = queue.watch(adapter, null);
  await tick();
  queue.sendNow(first);await tick();
  assert.equal(queue.view.getState().note, "Not accepted");
  assert.deepEqual(queue.view.getState().items.map(item => item.id), ["back", "second"]);
  stop();
});

test("COMPOSER-QUEUE-01, LEDGER-COMP-81: a queued message its harness cannot take now stays queued and says so in the words for a queued one", async () => {
  const calls: string[] = [];
  const item = { ...queued("a"), clientMessageId: "client-a" };
  const { adapter, queue } = setup(async (method, params) => {
    calls.push(method + (params.fromQueuedSubmissionId ? " moved" : ""));
    if (method === "thread/queue/list") return { data: [item], nextCursor: null };
    if (method === "thread/queue/delete") return { deleted: true };
    if (method === "turn/steer") throw new RpcAnswerError(method, { code: -31000, message: "The message was not sent.", data: { queued: "It stays queued and goes once the report ends." } });
    return { queuedSubmission: item };
  });
  trebellStore.setState(withTurnRecord(trebellStore.getState(), threadId, { id: "report", status: "inProgress", items: [] }));
  const stop = queue.watch(adapter, null);
  await tick();
  queue.sendNow(queue.view.getState().items[0]!);
  for (let turn = 0; turn < 6; turn += 1) await tick();
  assert.equal(queue.view.getState().note, "It stays queued and goes once the report ends.");
  assert.deepEqual(queue.view.getState().items.map(entry => entry.id), ["a"]);
  assert.deepEqual(calls.filter(call => call !== "thread/queue/list"), ["thread/queue/delete", "turn/steer moved", "thread/queue/add moved"]);
  stop();
  trebellStore.setState({ turns: { byKey: {}, byThread: {} } });
});

test("COMPOSER-QUEUE-01, LEDGER-COMP-81: a note about a queued message goes as that message leaves the queue, also put back under another id, and stays while it waits", async t => {
  const item = { ...queued("a"), clientMessageId: "client-a" };
  let items: QueuedMessage[] = [item, queued("b")];
  const { adapter, queue } = setup(async method => {
    if (method === "thread/queue/list") return { data: items };
    if (method === "thread/queue/delete") { items = [queued("b")]; return { deleted: true }; }
    if (method === "turn/steer") throw new RpcAnswerError(method, { code: -31000, message: "Not now." });
    if (method === "thread/queue/add") { items = [{ ...item, id: "back" }, queued("b")]; return { queuedSubmission: items[0] }; }
    return {};
  });
  trebellStore.setState(withTurnRecord(trebellStore.getState(), threadId, { id: "report", status: "inProgress", items: [] }));
  t.after(() => trebellStore.setState({ turns: { byKey: {}, byThread: {} } }));
  t.after(queue.watch(adapter, null));
  const changed = async (next: QueuedMessage[]) => { items = next; adapter.receive({ method: "thread/queue/changed", params: { threadId } }); await tick(); };
  await tick();
  queue.sendNow(item);
  for (let turn = 0; turn < 8; turn += 1) await tick();
  assert.equal(queue.view.getState().note, "Not now.");
  await changed([items[0]!, queued("c")]);
  assert.equal(queue.view.getState().note, "Not now.");
  await changed([queued("c")]);
  assert.equal(queue.view.getState().note, null);
});

test("COMPOSER-QUEUE-01, CONV-MSG-01, LEDGER-COMP-65: a message sent now into the turn comes back, once, to the window that pressed Send now when its harness reports that it never took it in", async t => {
  const file = { type: "mention", path: "H:/home/attachments/1761500000000-ab12cd34-spec.docx", name: "1761500000000-ab12cd34-spec.docx" };
  const item: QueuedMessage = { ...queued("a"), clientMessageId: "client-a", input: [{ type: "text", text: "Then the lexer" }, file] };
  let items = [item];
  const { adapter, queue, session } = setup(async method => {
    if (method === "thread/queue/list") return { data: items };
    if (method === "thread/queue/delete") { items = []; return { deleted: true }; }
    return { turnId: "running" };
  });
  t.mock.method(globalThis, "fetch", async () => ({ ok: true, json: async () => ({ files: [file] }) }));
  trebellStore.setState(withThread(trebellStore.getState(), { id: threadId, runtime: "claude", status: { type: "active" } }));
  trebellStore.setState(withTurnRecord(trebellStore.getState(), threadId, { id: "running", status: "inProgress", items: [] }));
  t.after(() => trebellStore.setState({ threads: { byId: {}, order: [] }, turns: { byKey: {}, byThread: {} }, items: { byThread: {} }, sends: { byClientId: {} }, submissions: { byId: {} } }));
  t.after(giveBackEndedDrafts(trebellStore, session.drafts));
  t.after(queue.watch(adapter, null));
  await tick();
  const key = threadDraftKey(threadId), at = { threadId, turnId: "running" };
  session.drafts.setText(key, "Typed since");
  queue.sendNow(item);
  for (let turn = 0; turn < 8; turn += 1) await tick();
  adapter.receive({ method: "item/completed", params: { ...at, item: { type: "userMessage", id: "steer-9", clientId: "client-a", content: item.input }, completedAtMs: 1 } });
  assert.equal(session.drafts.get(key).text, "Typed since", "the turn has it");
  for (let report = 0; report < 2; report += 1) adapter.receive({ method: "item/notSent", params: { ...at, itemId: "steer-9", notSent: "Not sent: it was still waiting." } });
  assert.equal(session.drafts.get(key).text, "Then the lexer\n\nTyped since");
  assert.deepEqual(session.drafts.get(key).files.map(entry => [entry.name, entry.path]), [["spec.docx", file.path]]);
  assert.deepEqual(session.drafts.get(key).note, { kind: "not-sent", lines: [{ id: "composer.notSent" }] });
});
