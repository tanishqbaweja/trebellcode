import assert from "node:assert/strict";
import test from "node:test";
import { createTrebellStore, turnKey } from "../store/store";
import { listedAfter, listedRecord, listedThreadOf } from "./thread-list";
import { TimelineAdapter } from "./timeline-adapter";

// The thread list until the server gives the feed (S1-11): the stored threads of thread/list and the status events, kept as records in the
// feed's own shape (WIRE-FEED-03), so the sidebar draws one kind of record either way.

const settle = (): Promise<void> => new Promise(resolve => setImmediate(resolve));

const stored = (id: string, patch: Record<string, unknown> = {}) => ({
  id,
  runtime: "native",
  cwd: "H:/work/parser",
  name: null,
  preview: `First message of ${id}`,
  providerMeta: null,
  createdAt: 1_765_000_000,
  updatedAt: 1_765_350_000,
  status: { type: "idle" },
  archived: false,
  section: null,
  turns: [],
  ...patch,
});

test("a stored thread becomes a record of the feed's shape: its title, project, section by the classic's rule, run and activity", () => {
  const record = listedRecord(listedThreadOf(stored("th-1", { name: "Fix the parser" }))!, 7);
  assert.deepEqual(record, {
    id: "th-1",
    harness: "native",
    runtimeInstanceId: null,
    title: "Fix the parser",
    project: { path: "H:/work/parser", environmentId: null },
    section: { kind: "active", name: null },
    snoozedUntil: null,
    archived: false,
    parentThreadId: null,
    run: "idle",
    pending: null,
    lastError: null,
    unseen: null,
    attention: null,
    activityAtMs: 1_765_350_000_000,
    pullRequests: [],
    seq: 7,
  });
  const of = (patch: Record<string, unknown>) => listedRecord(listedThreadOf(stored("th-2", patch))!, 1);
  assert.equal(of({}).title, "First message of th-2", "no name: the first message");
  assert.equal(of({ preview: null }).title, null, "neither: no title, which the row reads Untitled thread");
  assert.deepEqual(of({ providerMeta: { projectless: true } }).section, { kind: "general", name: null });
  assert.equal(of({ providerMeta: { projectless: true } }).project, null);
  assert.deepEqual(of({ section: { id: "Pinned", name: "Pinned" } }).section, { kind: "pinned", name: null });
  assert.deepEqual(of({ section: { id: "Snoozed", name: "Snoozed" } }).section, { kind: "snoozed", name: null });
  assert.deepEqual(of({ section: { id: "Settled", name: "Settled" } }).section, { kind: "settled", name: null });
  assert.deepEqual(of({ section: { id: "rel", name: "Release" } }).section, { kind: "named", name: "Release" });
  assert.equal(of({ status: { type: "active", activeFlags: [] } }).run, "working");
  assert.equal(of({ runtime: "claude" }).harness, "claude");
  assert.notEqual(of({ runtime: null }).harness, "native", "a missing owner cannot start a Native session");
  assert.equal(listedThreadOf(stored("th-3", { providerMeta: { threadSource: "trebell-git-text" } })), null, "a one-shot Git text thread is never listed");
  assert.equal(listedThreadOf({ name: "no id" }), null);
});

test("the status events move a listed thread: a turn's start and end and a rename move its activity, a status its run, a failure its error", () => {
  const held = listedThreadOf(stored("th-1"))!;
  const started = listedAfter(held, "turn/started", { threadId: "th-1", turn: { id: "tu-1", startedAtMs: 1_765_350_100_000 } }, 0);
  assert.equal(started.run, "working");
  assert.equal(started.activityAtMs, 1_765_350_100_000);
  const failed = listedAfter(started, "turn/completed", { threadId: "th-1", turn: { id: "tu-1", status: "failed", startedAtMs: 1_765_350_100_000, durationMs: 5000, error: { message: "The provider refused the key." } } }, 0);
  assert.equal(failed.run, "idle");
  assert.deepEqual(failed.lastError, { message: "The provider refused the key.", atMs: 1_765_350_105_000 });
  assert.equal(failed.activityAtMs, 1_765_350_105_000);
  const again = listedAfter(failed, "turn/started", { threadId: "th-1", turn: { id: "tu-2", startedAt: 1_765_350_200 } }, 0);
  assert.equal(again.lastError, null, "a new turn is not the last one's error");
  const renamed = listedAfter(again, "thread/name/updated", { threadId: "th-1", name: "Fix offsets" }, 1_765_350_300_000);
  assert.equal(listedRecord(renamed, 1).title, "Fix offsets");
  assert.equal(renamed.activityAtMs, 1_765_350_300_000, "a rename moves the thread's activity, as the store's rename does");
  assert.equal(listedRecord(listedAfter(renamed, "thread/name/updated", { threadId: "th-1", name: null }, 0), 1).title, "First message of th-1");
  const status = listedAfter(held, "thread/status/changed", { threadId: "th-1", status: { type: "idle" } }, 0);
  assert.equal(status, held, "a status that changes nothing keeps the thread as it was");
});

function listing(answer: (method: string, params: Record<string, unknown>) => unknown) {
  const store = createTrebellStore();
  const sent: { method: string; params: Record<string, unknown> }[] = [];
  const adapter = new TimelineAdapter({
    store,
    transport: {
      request: async (method, params) => {
        sent.push({ method, params: params as Record<string, unknown> });
        return answer(method, params as Record<string, unknown>);
      },
    },
    schedule: run => (run(), null),
    cancel: () => {},
    threadList: true,
  });
  return { store, adapter, sent };
}

const TIMELINE = ["timeline", "streamIdentity", "segments", "phases", "itemRead"];

test("SIDEBAR-OPEN-01: a safe read fills only a missing list owner and keeps it across events and refresh", async () => {
  const { adapter, store, sent } = listing((method, params) => {
    if (method === "thread/list") return { data: [stored("unknown", { runtime: undefined }), stored("known", { runtime: "cursor" })], nextCursor: null };
    if (method === "thread/read") return { thread: stored(String(params["threadId"]), { name: "Older title" }) };
    throw new Error(method);
  });
  const rows = () => store.getState().feed.records;
  adapter.connected(["timeline"]);
  await settle();
  assert.notEqual(rows()["unknown"]?.harness, "native");
  adapter.readThreadRecord("unknown");
  adapter.readThreadRecord("known");
  adapter.receive({ method: "thread/name/updated", params: { threadId: "unknown", name: "Current title" } });
  await settle();
  assert.equal(rows()["known"]?.harness, "cursor", "a read cannot replace an explicit list owner");
  assert.equal(rows()["unknown"]?.title, "Current title");
  assert.equal(rows()["unknown"]?.harness, "native");
  adapter.receive({ method: "thread/status/changed", params: { threadId: "unknown", status: { type: "active" } } });
  assert.equal(rows()["unknown"]?.run, "working");
  assert.equal(rows()["unknown"]?.harness, "native");
  adapter.readThreads();
  await settle();
  assert.equal(rows()["unknown"]?.harness, "native");
  assert.deepEqual(sent.map(r => r.method), ["thread/list", "thread/read", "thread/read", "thread/list"]);
});

test("SIDEBAR-LIST-01: a page of distinct hidden threads still advances the fallback list", async () => {
  const { adapter, sent, store } = listing((method, params) => {
    assert.equal(method, "thread/list");
    const start = Number(params["cursor"] ?? 0);
    return {
      data: Array.from({ length: start === 400 ? 1 : 200 }, (_, i) => stored(`row-${start + i}`, { ephemeral: start === 200, updatedAt: 500 - start - i })),
      nextCursor: start < 400 ? String(start + 200) : null,
    };
  });
  adapter.connected(TIMELINE);
  await settle();
  assert.deepEqual(sent.map(request => request.params["cursor"] ?? null), [null, "200", "400"]);
  assert.deepEqual(store.getState().threads.order, [...Array.from({ length: 200 }, (_, i) => `row-${i}`), "row-400"]);
  assert.equal(store.getState().threadList.failed, false);
});

test("SIDEBAR-LIST-01 e: without the feed the app's window reads every page of thread/list once, each thread once, and stops at a cursor it read", async () => {
  const pages: Record<string, { data: unknown[]; nextCursor: string | null }> = {
    first: { data: Array.from({ length: 200 }, (_, index) => stored(`th-${String(index)}`, { updatedAt: 1_765_350_000 - index })), nextCursor: "c-2" },
    "c-2": { data: Array.from({ length: 200 }, (_, index) => stored(`th-${String(200 + index)}`, { updatedAt: 1_765_340_000 - index })), nextCursor: "c-3" },
    "c-3": { data: [...Array.from({ length: 50 }, (_, index) => stored(`th-${String(400 + index)}`, { updatedAt: 1_765_330_000 - index })), stored("th-0")], nextCursor: "c-2" },
  };
  const { store, adapter, sent } = listing((method, params) => (method === "thread/list" ? pages[typeof params["cursor"] === "string" ? params["cursor"] : "first"] : null));
  assert.equal(store.getState().threadList.listed, false);
  adapter.connected(TIMELINE);
  assert.equal(store.getState().threadList.reading, true);
  await settle();
  await settle();
  assert.deepEqual(sent.map(request => request.params["cursor"] ?? null), [null, "c-2", "c-3"]);
  assert.deepEqual(sent[0]?.params, { limit: 200, sortKey: "updated_at", sortDirection: "desc" });
  const state = store.getState();
  assert.equal(state.threads.order.length, 450);
  assert.equal(new Set(state.threads.order).size, 450);
  assert.equal(state.threads.order[0], "th-0");
  assert.deepEqual(state.threadList, { listed: true, reading: false, failed: false, reason: null });
});

test("without the feed the events keep the list: a new thread once, a turn's start and end, a rename, archive and delete; the feed reads no thread/list", async () => {
  const { store, adapter } = listing(method => (method === "thread/list" ? { data: [stored("th-a", { updatedAt: 1_765_350_000 }), stored("th-b", { updatedAt: 1_765_340_000 })], nextCursor: null } : null));
  adapter.connected(TIMELINE);
  await settle();
  assert.deepEqual(store.getState().threads.order, ["th-a", "th-b"]);
  adapter.receive({ method: "thread/started", params: { thread: stored("th-new", { updatedAt: 1_765_360_000 }) } });
  adapter.receive({ method: "thread/started", params: { thread: stored("th-new", { updatedAt: 1_765_360_000 }) } });
  assert.deepEqual(store.getState().threads.order, ["th-new", "th-a", "th-b"], "a new thread is listed once, at the top");
  adapter.receive({ method: "turn/started", params: { threadId: "th-b", turn: { id: "tu-9", status: "inProgress", startedAtMs: 1_765_370_000_000, items: [] } } });
  assert.deepEqual(store.getState().threads.order, ["th-b", "th-new", "th-a"], "a turn's start takes its thread to the top");
  assert.equal(store.getState().feed.records["th-b"]?.run, "working");
  adapter.receive({ method: "turn/completed", params: { threadId: "th-b", turn: { id: "tu-9", status: "completed", startedAtMs: 1_765_370_000_000, durationMs: 4000, items: [] } } });
  assert.equal(store.getState().feed.records["th-b"]?.run, "idle");
  adapter.receive({ method: "thread/archived", params: { threadId: "th-a" } });
  adapter.receive({ method: "thread/deleted", params: { threadId: "th-new" } });
  assert.deepEqual(store.getState().threads.order, ["th-b"]);

  const fed = listing(method => (method === "trebell/threads/list" ? { threads: [], nextCursor: null, seq: 3 } : null));
  fed.adapter.connected([...TIMELINE, "threadFeed"]);
  await settle();
  assert.deepEqual(fed.sent.map(request => request.method), ["trebell/threads/list"]);
  fed.adapter.receive({ method: "thread/started", params: { thread: stored("th-new") } });
  assert.deepEqual(fed.store.getState().threads.order, [], "with the feed, the window lists nothing itself");
  assert.equal(fed.store.getState().threadList.listed, true);

  const gallery = createTrebellStore();
  const quiet: string[] = [];
  new TimelineAdapter({ store: gallery, transport: { request: async method => (quiet.push(method), null) } }).connected(TIMELINE);
  await settle();
  assert.deepEqual(quiet, [], "a window made without threadList lists nothing");
});

test("SIDEBAR-EMPTY-01: a first read that fails says so with the server's reason, Retry reads once, and a refresh that fails keeps the list", async () => {
  let fail: string | null = "database is locked";
  const { store, adapter, sent } = listing(method => {
    if (method !== "thread/list") return null;
    if (fail !== null) throw new Error(fail);
    return { data: [stored("th-a")], nextCursor: null };
  });
  adapter.connected(TIMELINE);
  await settle();
  assert.deepEqual(store.getState().threadList, { listed: false, reading: false, failed: true, reason: "database is locked" });
  fail = null;
  assert.equal(adapter.readThreads(), true);
  assert.equal(adapter.readThreads(), false, "a second Retry while the first reads sends nothing");
  await settle();
  assert.equal(sent.length, 2);
  assert.deepEqual(store.getState().threadList, { listed: true, reading: false, failed: false, reason: null });
  fail = "the socket closed";
  adapter.readThreads();
  await settle();
  assert.deepEqual(store.getState().threadList, { listed: true, reading: false, failed: true, reason: "the socket closed" });
  assert.deepEqual(store.getState().threads.order, ["th-a"], "the list stays as it was");
});

test("SIDEBAR-MOVE-01: a section move sends one thread/section/move, and the answer's thread moves the row while the window lists the threads itself", async () => {
  const { store, adapter, sent } = listing(method => {
    if (method === "thread/list") return { data: [stored("th-a"), stored("th-b", { updatedAt: 1_765_340_000 })], nextCursor: null };
    if (method === "thread/section/move") return { thread: stored("th-b", { updatedAt: 1_765_340_000, section: { id: "Pinned", name: "Pinned" } }) };
    return null;
  });
  adapter.connected(TIMELINE);
  await settle();
  await adapter.moveSection("th-b", "Pinned");
  assert.deepEqual(sent.at(-1), { method: "thread/section/move", params: { threadId: "th-b", sectionId: "Pinned", beforeThreadId: null } });
  assert.deepEqual(store.getState().feed.records["th-b"]?.section, { kind: "pinned", name: null });
  assert.deepEqual(store.getState().threads.order, ["th-a", "th-b"], "a move keeps the thread's place by activity");
});

/** A transport whose answers to the methods named wait until the test lets them go, each in the order it was asked. */
function heldAnswers(answer: (method: string, params: Record<string, unknown>) => unknown, held: ReadonlySet<string>) {
  const waiting: { method: string; release: () => void }[] = [];
  const sent: { method: string; params: Record<string, unknown> }[] = [];
  const request = async (method: string, params: unknown): Promise<unknown> => {
    sent.push({ method, params: params as Record<string, unknown> });
    if (held.has(method)) await new Promise<void>(release => waiting.push({ method, release }));
    return answer(method, params as Record<string, unknown>);
  };
  /** Lets the oldest waiting answer of a method go. */
  const release = (method: string): void => {
    const at = waiting.findIndex(item => item.method === method);
    assert.ok(at >= 0, `an answer of ${method} waits`);
    waiting.splice(at, 1)[0]?.release();
  };
  return { request, release, sent, waiting };
}

/** A turn that runs in a thread, its reply streamed so far; text() reads the reply as the store has it. */
function runningTurn(adapter: TimelineAdapter, store: ReturnType<typeof createTrebellStore>, threadId: string) {
  adapter.receive({ method: "turn/started", params: { threadId, turn: { id: "tu-1", status: "inProgress", items: [], startedAtMs: 1_765_350_100_000 } } });
  adapter.receive({ method: "item/started", params: { threadId, turnId: "tu-1", item: { type: "agentMessage", id: "msg-1", text: "" } } });
  let offset = 0;
  return {
    stream: (delta: string): void => {
      adapter.receive({ method: "item/agentMessage/delta", params: { threadId, turnId: "tu-1", itemId: "msg-1", offset, delta } });
      offset += delta.length;
      adapter.flush();
    },
    text: (): unknown => {
      const items = store.getState().items.byThread[threadId]?.[turnKey(threadId, "tu-1")];
      const key = items?.keys[0];
      return key ? (items.byKey[key] as unknown as { text?: unknown }).text : undefined;
    },
  };
}

test("a thread brought back from the archive in any window is read alone and listed, while the live turn streams on; the list's own events that come meanwhile apply after the read", async () => {
  const listed = [stored("th-a", { updatedAt: 1_765_350_000 }), stored("th-b", { updatedAt: 1_765_340_000 })];
  const transport = heldAnswers((method, params) => {
    if (method === "thread/list") return { data: listed, nextCursor: null };
    if (method === "thread/read") return { thread: stored(String(params["threadId"]), { updatedAt: 1_765_330_000 }) };
    return null;
  }, new Set(["thread/read"]));
  const store = createTrebellStore();
  const adapter = new TimelineAdapter({ store, transport, schedule: run => (run(), null), cancel: () => {}, threadList: true });
  adapter.connected(TIMELINE);
  await settle();
  const turn = runningTurn(adapter, store, "th-a");
  turn.stream("One. ");
  assert.equal(turn.text(), "One. ");

  adapter.receive({ method: "thread/unarchived", params: { threadId: "th-x" } });
  await settle();
  assert.deepEqual(transport.sent.slice(1).map(request => [request.method, request.params]), [["thread/read", { threadId: "th-x", includeTurns: false }]], "the one thread is read, not the whole list");
  turn.stream("Two. ");
  assert.equal(turn.text(), "One. Two. ", "the live turn's delta applies while the read is on its way");
  // A status of a listed thread that comes meanwhile is the list's own event: it waits for the read's answer.
  adapter.receive({ method: "thread/status/changed", params: { threadId: "th-b", status: { type: "active", activeFlags: [] } } });
  assert.equal(store.getState().feed.records["th-b"]?.run, "idle");
  transport.release("thread/read");
  await settle();
  assert.deepEqual(store.getState().threads.order, ["th-a", "th-b", "th-x"], "the thread is listed again, in its place by activity");
  assert.equal(store.getState().feed.records["th-b"]?.run, "working", "the event that waited applies after the answer");

  // Archived again before its read answers: the archive applies after the answer, and the thread is not listed.
  adapter.receive({ method: "thread/unarchived", params: { threadId: "th-y" } });
  await settle();
  adapter.receive({ method: "thread/archived", params: { threadId: "th-y" } });
  transport.release("thread/read");
  await settle();
  assert.equal(store.getState().feed.records["th-y"], undefined);
  turn.stream("Three. ");
  assert.equal(turn.text(), "One. Two. Three. ");
  assert.equal(transport.sent.filter(request => request.method === "thread/list").length, 1, "no read of the whole list");
});

test("SIDEBAR-EMPTY-01: Retry's read of the list holds no frame of the window: the live turn streams on, and the list's own events apply after the list's answer", async () => {
  let page: unknown[] = [stored("th-a", { updatedAt: 1_765_350_000 })];
  const transport = heldAnswers(method => (method === "thread/list" ? { data: page, nextCursor: null } : null), new Set(["thread/list"]));
  const store = createTrebellStore();
  const adapter = new TimelineAdapter({ store, transport, schedule: run => (run(), null), cancel: () => {}, threadList: true });
  adapter.connected(TIMELINE);
  transport.release("thread/list");
  await settle();
  const turn = runningTurn(adapter, store, "th-a");
  turn.stream("One. ");

  page = [stored("th-a", { updatedAt: 1_765_350_000 }), stored("th-b", { updatedAt: 1_765_340_000 })];
  assert.equal(adapter.readThreads(), true);
  await settle();
  turn.stream("Two. ");
  assert.equal(turn.text(), "One. Two. ", "the live turn's delta applies while thread/list is on its way");
  // A thread that starts meanwhile, which the list's answer does not hold, is listed once the answer has applied.
  adapter.receive({ method: "thread/started", params: { thread: stored("th-new", { updatedAt: 1_765_360_000 }) } });
  transport.release("thread/list");
  await settle();
  assert.deepEqual(store.getState().threads.order, ["th-new", "th-a", "th-b"]);
  assert.deepEqual(store.getState().threadList, { listed: true, reading: false, failed: false, reason: null });
});

test("SIDEBAR-LIST-01: the feed and thread/list reach the last of 10,001 threads on launch and reconnect", async () => {
  const template = listedRecord(listedThreadOf(stored("first"))!, 1);
  for (const feed of [true, false]) {
    const features = feed ? [...TIMELINE, "threadFeed"] : TIMELINE;
    const { adapter, store, sent } = listing((method, params) => {
      assert.equal(method, feed ? "trebell/threads/list" : "thread/list");
      assert.equal(params["limit"], 200);
      const at = Number(params["cursor"] ?? 0);
      const data = Array.from({ length: Math.min(200, 10_001 - at) }, (_, index) => {
        const id = `list-${at + index}`;
        return feed ? { ...template, id, activityAtMs: 1_765_000_000_000 - at - index } : stored(id, { updatedAt: 1_765_000_000 - at - index });
      });
      const nextCursor = at + 200 < 10_001 ? String(at + 200) : null;
      if (!feed) return { data, nextCursor };
      // The last page overlaps a record of the first, but the first copy is newer.
      const threads = nextCursor === null ? [...data, { ...template, id: "list-0", title: "Old title", seq: 0 }] : data;
      return { threads, nextCursor, seq: 1 };
    });
    for (const seq of [2, 3]) {
      adapter.connected(features);
      if (feed) adapter.receive({ method: "trebell/threads/changed", params: { threads: [{ ...template, id: "list-10000", seq, activityAtMs: 1, title: `Changed ${seq}` }], removed: [], seq } });
      await settle();
      assert.equal(sent.length, 51);
      assert.equal(store.getState().threads.order.length, 10_001);
      assert.equal(store.getState().threads.order.at(-1), "list-10000");
      if (feed) {
        assert.equal(store.getState().feed.records["list-0"]?.title, template.title);
        assert.equal(store.getState().feed.records["list-10000"]?.title, `Changed ${seq}`);
      }
      assert.deepEqual(store.getState().threadList, { listed: true, reading: false, failed: false, reason: null });
      adapter.dropped();
      sent.length = 0;
    }
  }
});

test("WIRE-FEED-01: an invalid continuation or pages making no progress cannot replace the last complete list", async () => {
  const saved = listedRecord(listedThreadOf(stored("saved"))!, 1);
  for (const cursor of [42, "", "  ", "no-progress"]) {
    let reads = 0;
    const { adapter, store } = listing(() => {
      reads += 1;
      if (reads === 1) return { threads: [saved], seq: 1, nextCursor: null };
      if (reads > 5) throw new Error("The client kept reading without progress");
      return { threads: [{ ...saved, id: "partial" }], seq: 2, nextCursor: cursor === "no-progress" ? `next-${reads}` : cursor };
    });
    adapter.connected([...TIMELINE, "threadFeed"]);
    await settle();
    adapter.dropped();
    adapter.connected([...TIMELINE, "threadFeed"]);
    adapter.receive({ method: "trebell/threads/changed", params: { threads: [{ ...saved, id: "later", seq: 3, activityAtMs: 1 }], removed: [], seq: 3 } });
    await settle();
    assert.ok(reads <= 5);
    assert.equal(store.getState().threadList.failed, true);
    assert.deepEqual(store.getState().threads.order, ["saved", "later"]);
  }
});

test("WIRE-RESYNC-02: a late list page from a dropped generation does not ask the new socket for its continuation", async () => {
  let release!: (value: unknown) => void;
  const late = new Promise<unknown>(resolve => { release = resolve; });
  const { adapter, sent, store } = listing(() => sent.length === 1 ? late : { threads: [], nextCursor: null, seq: 2 });
  adapter.connected([...TIMELINE, "threadFeed"]);
  adapter.dropped();
  adapter.connected([...TIMELINE, "threadFeed"]);
  release({ threads: [listedRecord(listedThreadOf(stored("stale"))!, 1)], nextCursor: "old", seq: 1 });
  await settle();
  assert.deepEqual(sent.map(request => request.params), [{ limit: 200 }, { limit: 200 }]);
  assert.deepEqual(store.getState().threads.order, []);
});

test("SIDEBAR-LIST-01: the feed's read stops at a cursor it has already read, and Retry's read of the feed holds only the feed's own frames", async () => {
  let reads = 0;
  const looping = listing(method => {
    if (method !== "trebell/threads/list") return null;
    reads += 1;
    return { threads: [], nextCursor: "same-cursor", seq: 1 };
  });
  looping.adapter.connected([...TIMELINE, "threadFeed"]);
  for (let wait = 0; wait < 10; wait += 1) await settle();
  assert.equal(reads, 2, "the second page names the cursor the first did, so the read stops there");

  const feedRecord = (id: string, seq: number, run: "idle" | "working" = "idle") => ({ ...listedRecord(listedThreadOf(stored(id))!, seq), run });
  let threads = [feedRecord("th-a", 1)];
  const transport = heldAnswers(method => (method === "trebell/threads/list" ? { threads, nextCursor: null, seq: 5 } : null), new Set(["trebell/threads/list"]));
  const store = createTrebellStore();
  const adapter = new TimelineAdapter({ store, transport, schedule: run => (run(), null), cancel: () => {}, threadList: true });
  adapter.connected([...TIMELINE, "threadFeed"]);
  transport.release("trebell/threads/list");
  await settle();
  const turn = runningTurn(adapter, store, "th-a");
  turn.stream("One. ");
  threads = [feedRecord("th-a", 5)];
  assert.equal(adapter.readThreads(), true);
  await settle();
  turn.stream("Two. ");
  assert.equal(turn.text(), "One. Two. ", "the live turn's delta applies while the feed is read again");
  adapter.receive({ method: "trebell/threads/changed", params: { seq: 6, threads: [feedRecord("th-a", 6, "working")], removed: [] } });
  assert.equal(store.getState().feed.records["th-a"]?.run, "idle", "the feed's changed frame waits for the read's answer");
  transport.release("trebell/threads/list");
  await settle();
  assert.equal(store.getState().feed.records["th-a"]?.run, "working", "and applies after it");
});
