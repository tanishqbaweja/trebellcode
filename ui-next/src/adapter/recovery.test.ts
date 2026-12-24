import assert from "node:assert/strict";
import test from "node:test";
import { threadRowsSelector } from "../conversation/rows";
import { createTrebellStore, itemKey, turnKey } from "../store/store";
import { TimelineAdapter } from "./timeline-adapter";

const threadId = "history";
const features = ["timeline", "segments", "streamIdentity", "itemRead"];
const settle = (): Promise<void> => new Promise(resolve => setImmediate(resolve));
const key = (n: number) => turnKey(threadId, `turn-${n}`);
const keys = (from: number, through: number) => Array.from({ length: through - from + 1 }, (_, index) => key(from + index));
const message = (n: number) => ({ type: "userMessage", id: `user-${n}`, content: [{ type: "text", text: `Step ${n}` }] });
const final = (n: number) => ({ type: "textSegment", id: `answer-${n}`, phase: "final", text: `Done ${n}`, superseded: null, reply: { itemId: `assistant-${n}`, offset: 0 } });
const turn = (n: number) => ({ id: `turn-${n}`, status: "completed", itemsView: "full", items: [message(n), final(n)] });

test("WIRE-RESYNC-02: a shown relay thread cannot fall back to resume before the screen sees a replacement hello", async () => {
  const store = createTrebellStore();
  const thread = { id: threadId, runtime: "muse", status: { type: "idle" as const } };
  store.setState({ threads: { byId: { [threadId]: thread }, order: [] } });
  const sent: string[] = [];
  const adapter = new TimelineAdapter({ store, transport: { async request(method) { sent.push(method); return { thread }; } } });
  store.getState().patchConnection({ status: "ready", protocol: 1, features, relayThreads: ["muse"] });
  adapter.connected(features);
  adapter.openThread(threadId);
  await settle();
  assert.deepEqual(sent, ["trebell/thread/view"]);
  adapter.dropped();
  store.getState().patchConnection({ relayThreads: [] });
  adapter.connected(features);
  adapter.showThread(threadId);
  await settle();
  assert.deepEqual(sent, ["trebell/thread/view"]);
  assert.equal(adapter.shownThread, null);
});

test("WIRE-RESUME-01: a view with another owner is not a Native record and does not load pages", async () => {
  const store = createTrebellStore(), sent: string[] = [];
  const thread = { id: threadId, runtime: "cursor", status: { type: "idle" as const } };
  store.setState({ threads: { byId: { [threadId]: thread }, order: [] } });
  store.getState().patchConnection({ status: "ready", protocol: 1, features, relayThreads: ["cursor"] });
  const adapter = new TimelineAdapter({ store, newestTurnsOnOpen: true, transport: { async request(method) {
    sent.push(method);
    return { thread: { ...thread, runtime: "native", providerMeta: { permissionProfile: "full" } } };
  } } });
  adapter.connected(features);
  adapter.openThread(threadId);
  await settle();
  assert.deepEqual(sent, ["trebell/thread/view"]);
  assert.deepEqual(store.getState().threads.byId[threadId], thread);
  assert.equal(store.getState().sync.byThread[threadId], "outOfDate");
});

test("WIRE-CLAUDE-02 d: a window that comes back to a Claude Code thread has the server look at it once, and asks nothing for a thread of another harness or for none", async () => {
  for (const [runtime, looks] of [["claude", ["trebell/thread/view"]], ["cursor", []]] as const) {
    const store = createTrebellStore(), sent: string[] = [];
    const thread = { id: threadId, runtime, status: { type: "idle" as const } };
    store.setState({ threads: { byId: { [threadId]: thread }, order: [] } });
    store.getState().patchConnection({ status: "ready", protocol: 1, features, relayThreads: [runtime] });
    const adapter = new TimelineAdapter({ store, transport: { async request(method) { sent.push(method); return { thread }; } } });
    adapter.connected(features);
    adapter.comeBack();
    adapter.openThread(threadId);
    await settle();
    sent.length = 0;
    adapter.comeBack();
    adapter.showThread(null);
    adapter.comeBack();
    await settle();
    assert.deepEqual(sent, looks);
  }
});

// The server can run more turns between sockets and pause a page while the new socket streams.
async function opened(count: number) {
  const store = createTrebellStore();
  const server = {
    count,
    live: null as null | ReturnType<typeof turn>,
    cursors: [] as (string | null)[],
    answer: (cursor: string | null): unknown => {
      const at = cursor ? Number(cursor.slice(5)) : server.count;
      return { data: Array.from({ length: Math.min(20, at) }, (_, index) => turn(at - index)), nextCursor: at > 20 ? `from:${at - 20}` : null };
    },
  };
  const adapter = new TimelineAdapter({
    store,
    newestTurnsOnOpen: true,
    transport: {
      async request(method, params) {
        if (method === "thread/resume") return { thread: { id: threadId, runtime: "native", status: { type: server.live ? "active" : "idle" }, turns: [] }, liveTurn: server.live };
        assert.equal(method, "thread/turns/list");
        const cursor = (params as { cursor?: string }).cursor ?? null;
        server.cursors.push(cursor);
        return server.answer(cursor);
      },
    },
  });
  adapter.connected(features);
  adapter.openThread(threadId);
  await settle();
  assert.deepEqual(server.cursors, [null]);
  server.cursors.length = 0;
  return { adapter, server, state: store.getState };
}

test("WIRE-SEGMENT-02: a completed segment replaced offline keeps its place but not its reply when the turn ends", async () => {
  const { adapter, server, state } = await opened(1);
  const rows = threadRowsSelector(threadId);
  const first = final(2);
  const firstKey = itemKey(threadId, "turn-2", first.id);
  const reply = { ...first, id: "replacement", text: "A different answer" };
  const replacement = itemKey(threadId, "turn-2", reply.id);
  const completed = { ...turn(2), items: [message(2), { ...first, reply: null, superseded: { reason: "replaced" } }, reply] };
  adapter.receive({ method: "turn/started", params: { threadId, turn: { id: "turn-2", status: "inProgress", items: [message(2)] } } });
  adapter.receive({ method: "item/completed", params: { threadId, turnId: "turn-2", item: first, completedAtMs: 250 } });
  const before = rows(state());
  const oldItems = state().items.byThread[threadId]?.[key(2)];
  assert.ok(oldItems && before.some(row => row.kind === "text" && row.itemKey === firstKey));
  adapter.dropped();
  server.answer = () => ({ data: [completed, turn(1)], nextCursor: null });
  adapter.connected(features);
  await settle();
  const items = state().items.byThread[threadId]?.[key(2)];
  assert.deepEqual(items?.byKey[firstKey], { ...first, threadId, turnId: "turn-2", reply: null, superseded: { reason: "replaced" } });
  assert.deepEqual(items?.keys, [...oldItems.keys, replacement]);
  assert.equal(items?.times, oldItems.times);
  const after = rows(state());
  for (const row of before.filter(row => "turnId" in row && row.turnId === "turn-1")) assert.equal(after.find(next => next.key === row.key), row);
  assert.deepEqual(after.flatMap(row => row.kind === "text" && row.turnId === "turn-2" ? [row.itemKey] : []), [replacement]);
  adapter.receive({ method: "item/completed", params: { threadId, turnId: "turn-2", item: first } });
  assert.deepEqual(state().items.byThread[threadId]?.[key(2)]?.byKey[firstKey], items?.byKey[firstKey], "an older copy cannot undo the mark");
});

test("CONV-SYNC-02: a reconnect bridges 21 missed turns back to a null cursor before releasing the next turn's frames", async () => {
  const { adapter, server, state } = await opened(1);
  assert.equal(state().history.byThread[threadId]?.cursor, null);
  const old = state().items.byThread[threadId]?.[key(1)];
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const page = server.answer;
  server.answer = async cursor => {
    if (cursor) await gate;
    return page(cursor);
  };
  adapter.dropped();
  server.count = 22;
  adapter.connected(features);
  await settle();
  assert.deepEqual(server.cursors, [null, "from:2"]);
  adapter.receive({ method: "turn/started", params: { threadId, turn: { id: "turn-23", status: "inProgress", items: [message(23), { ...final(23), text: "", phase: null, reply: null }] } } });
  adapter.receive({ method: "item/agentMessage/delta", params: { threadId, turnId: "turn-23", itemId: "answer-23", offset: 0, delta: "Later" } });
  assert.deepEqual(state().turns.byThread[threadId], keys(1, 1));
  release();
  await settle();
  adapter.flush();
  assert.deepEqual(state().turns.byThread[threadId], keys(1, 23));
  const streamed = state().items.byThread[threadId]?.[key(23)]?.byKey[itemKey(threadId, "turn-23", "answer-23")];
  assert.ok(streamed && "text" in streamed);
  assert.equal(streamed.text, "Later");
  assert.equal(state().items.byThread[threadId]?.[key(1)], old);
  assert.equal(state().sync.byThread[threadId], "current");
  assert.equal(adapter.readEarlier(threadId), false);
});

test("CONV-HISTORY-01: reopening a hidden thread after a hover bridges only to the pre-drop turns and keeps its earlier pages", async () => {
  const { adapter, server, state } = await opened(105);
  assert.equal(adapter.readEarlier(threadId), true);
  await settle();
  assert.deepEqual(state().turns.byThread[threadId], keys(66, 105));
  const earlier = state().history.byThread[threadId];
  const old = state().turns.byKey[key(105)];
  adapter.showThread(null);
  adapter.dropped();
  server.count = 148;
  adapter.connected(features);
  adapter.receive({ method: "turn/completed", params: { threadId, turn: turn(148) } });
  assert.equal(adapter.readAhead(threadId), true);
  await settle();
  assert.deepEqual(server.cursors, ["from:85", null], "hover reads one page only");
  server.cursors.length = 0;
  adapter.openThread(threadId);
  await settle();
  assert.deepEqual(server.cursors, [null, "from:128", "from:108"], "new frames and a hover do not hide the gap");
  assert.deepEqual(state().turns.byThread[threadId], keys(66, 148));
  assert.equal(state().turns.byKey[key(105)], old);
  assert.equal(state().history.byThread[threadId], earlier);
  assert.equal(adapter.readEarlier(threadId), true);
  await settle();
  assert.equal(server.cursors.at(-1), "from:65");
  assert.deepEqual(state().turns.byThread[threadId], keys(46, 148));
  adapter.dropped();
  adapter.connected(features);
  await settle();
  assert.deepEqual(server.cursors.slice(4), [null], "a caught-up thread only reads its newest page");
});

test("WIRE-HISTORY-01: a thread that was empty before a drop gets its first real history cursor", async () => {
  const { adapter, server, state } = await opened(0);
  adapter.dropped();
  server.count = 23;
  adapter.connected(features);
  await settle();
  assert.deepEqual(server.cursors, [null]);
  assert.deepEqual(state().turns.byThread[threadId], keys(4, 23));
  assert.equal(adapter.readEarlier(threadId), true);
  await settle();
  assert.deepEqual(state().turns.byThread[threadId], keys(1, 23));
});

test("WIRE-HISTORY-01: an empty page knows the start through live turns, without hiding turns missed offline", async () => {
  const { adapter, server, state } = await opened(0);
  assert.deepEqual(state().history.byThread[threadId], { state: "idle", cursor: null, reason: null });
  for (let n = 1; n <= 21; n++) adapter.receive({ method: "turn/completed", params: { threadId, turn: turn(n) } });
  adapter.dropped();
  server.count = 21;
  adapter.connected(features);
  await settle();
  assert.deepEqual(state().turns.byThread[threadId], keys(1, 21));
  assert.equal(adapter.readEarlier(threadId), false);
  assert.deepEqual(server.cursors, [null]);
});

test("CONV-SYNC-02: Retry puts a held completion before the live turn from the failed resume", async () => {
  const { adapter, server, state } = await opened(1);
  const live = { ...turn(23), status: "inProgress", items: [message(23)] };
  adapter.dropped();
  server.live = live;
  let failing = true;
  server.answer = cursor => {
    if (cursor && failing) throw Object.assign(new Error("Missing page"), { code: -32603 });
    return cursor ? { data: [turn(3), turn(2), turn(1)], nextCursor: null }
      : { data: [live, ...Array.from({ length: 19 }, (_, i) => turn(22 - i))], nextCursor: "older" };
  };
  adapter.connected(features);
  adapter.receive({ method: "turn/completed", params: { threadId, turn: turn(22) } });
  adapter.receive({ method: "turn/started", params: { threadId, turn: live } });
  await settle();
  assert.equal(state().sync.openFailures?.[threadId], "Missing page");
  failing = false;
  adapter.showThread(threadId);
  await settle();
  assert.equal(state().sync.byThread[threadId], "current");
  assert.deepEqual(state().turns.byThread[threadId], keys(1, 23));
  assert.equal(state().turns.byKey[key(23)]?.status, "inProgress");
});

for (const issue of ["alternating", "expired", "renamed"] as const) {
  test(`CONV-HISTORY-01: ${issue} cursors cannot keep the automatic read running, and Retry still works`, async () => {
    const { adapter, server, state } = await opened(21);
    const original = server.answer;
    server.answer = cursor => {
      if (!cursor) return original(null);
      if (issue === "expired") throw Object.assign(new Error("Cursor expired"), { code: -32602 });
      const nextCursor = issue === "renamed" ? `next:${server.cursors.length}` : cursor === "from:1" ? "other" : "from:1";
      return { data: [turn(2)], nextCursor };
    };
    const history = () => state().history.byThread[threadId];
    for (let i = 0; i < 6 && history()?.state === "idle"; i++) {
      assert.equal(adapter.readEarlier(threadId), true);
      await settle();
    }
    assert.equal(history()?.state, "failed");
    assert.ok(server.cursors.length <= 3, "at most one resume after an expired cursor");
    server.answer = () => ({ data: [turn(1)], nextCursor: null });
    assert.equal(adapter.readEarlier(threadId), true);
    await settle();
    assert.deepEqual(state().turns.byThread[threadId], keys(1, 21));
    assert.equal(adapter.readEarlier(threadId), false);
  });
}

test("WIRE-HISTORY-01: a cursor forgotten during catch-up starts over once without losing a held turn", async () => {
  for (const persistent of [false, true]) {
    const { adapter, server, state } = await opened(1);
    const page = server.answer;
    adapter.dropped();
    server.count = 22;
    server.answer = cursor => {
      if (server.cursors.length > 4) throw new Error("Restarted more than once");
      if (cursor && (persistent || server.cursors.length === 2)) throw Object.assign(new Error("Cursor expired"), { code: -32602 });
      return page(cursor);
    };
    adapter.connected(features);
    adapter.receive({ method: "turn/completed", params: { threadId, turn: turn(23) } });
    await settle();
    assert.deepEqual(server.cursors, [null, "from:2", null, "from:2"]);
    assert.deepEqual(state().turns.byThread[threadId], persistent ? [key(1), key(23)] : keys(1, 23));
    assert.equal(state().sync.openFailures?.[threadId], persistent ? "Cursor expired" : undefined);
  }
});

test("WIRE-HISTORY-01: a cyclic page while catching up leaves the old rows, releases held frames and permits a fresh read", async () => {
  const { adapter, server, state } = await opened(1);
  const page = server.answer;
  adapter.dropped();
  server.count = 42;
  server.answer = cursor => {
    if (server.cursors.length > 2) throw new Error("Read past the cycle");
    return cursor ? { data: [turn(22)], nextCursor: cursor } : page(null);
  };
  adapter.connected(features);
  adapter.receive({ method: "turn/completed", params: { threadId, turn: turn(43) } });
  await settle();
  assert.deepEqual(server.cursors, [null, "from:22"]);
  assert.equal(state().sync.byThread[threadId], "outOfDate");
  assert.notEqual(state().sync.openFailures?.[threadId], undefined);
  assert.deepEqual(state().turns.byThread[threadId], [key(1), key(43)]);
  server.count = 43;
  server.answer = page;
  adapter.showThread(threadId);
  await settle();
  assert.deepEqual(state().turns.byThread[threadId], keys(1, 43));
  assert.equal(state().sync.byThread[threadId], "current");
});
