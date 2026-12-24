import assert from "node:assert/strict";
import test from "node:test";
import type { ThreadFeedRecord } from "../protocol/wire";
import { createTrebellStore } from "../store/store";
import { withFeed } from "../store/timeline";
import { followSeen } from "./seen";

// The seen mark (WIRE-FEED-04, SIDEBAR-STATUS-01, SIDEBAR-OPEN-01 e): the window reports the shown thread's unseen mark while it is
// visible and focused, once each time the thread shows with that mark.

function feedRecord(id: string, patch: Partial<ThreadFeedRecord> = {}): ThreadFeedRecord {
  return {
    id,
    harness: "native",
    runtimeInstanceId: null,
    title: `Thread ${id}`,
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
    seq: 1,
    ...patch,
  };
}

/** A store with these records, the window's shown thread and attention as the test sets them, and the seen marks it sent. */
function seenWindow(records: readonly ThreadFeedRecord[]) {
  const store = createTrebellStore();
  let seq = 1;
  store.setState(state => withFeed(state, records, [], seq, { replace: true }));
  let shown: string | null = null;
  let attending = true;
  let taking = true;
  let changed: () => void = () => {};
  const sent: string[] = [];
  const stop = followSeen(store, {
    shown: () => shown,
    attending: () => attending,
    watch: listener => {
      changed = listener;
      return () => {
        changed = () => {};
      };
    },
    send: threadId => {
      if (!taking) return false;
      sent.push(threadId);
      return true;
    },
  });
  return {
    store,
    sent,
    stop,
    show: (threadId: string | null) => {
      shown = threadId;
      changed();
    },
    attend: (value: boolean) => {
      attending = value;
      changed();
    },
    /** Whether a seen mark can be sent: false stands for a window with no socket ready or no feed, which sends nothing. */
    take: (value: boolean) => {
      taking = value;
    },
    change: (id: string, patch: Partial<ThreadFeedRecord>) => {
      seq += 1;
      const held = store.getState().feed.records[id] ?? feedRecord(id);
      store.setState(state => withFeed(state, [{ ...held, ...patch, seq }], [], seq));
    },
  };
}

test("SIDEBAR-OPEN-01 e: the shown thread's unseen mark is sent once while the window is visible and focused, and never for a thread with none", () => {
  const window = seenWindow([feedRecord("th-done", { unseen: "finished" }), feedRecord("th-plain")]);
  window.attend(false);
  window.show("th-done");
  assert.deepEqual(window.sent, [], "nothing is sent while the window is hidden or not focused");
  window.attend(true);
  assert.deepEqual(window.sent, ["th-done"]);
  // Other changes of the store while the record still says unseen send nothing more.
  window.change("th-plain", { title: "Renamed" });
  window.attend(true);
  assert.deepEqual(window.sent, ["th-done"]);
  window.show("th-plain");
  assert.deepEqual(window.sent, ["th-done"], "a thread whose record has no unseen mark is not reported");
  window.stop();
});

test("WIRE-FEED-04: a turn that ends while its thread shows marks it unseen again, and that mark is sent too", () => {
  const window = seenWindow([feedRecord("th-a", { unseen: "finished" })]);
  window.show("th-a");
  window.change("th-a", { unseen: null });
  window.change("th-a", { unseen: "failed", activityAtMs: 1_765_350_060_000 });
  assert.deepEqual(window.sent, ["th-a", "th-a"]);
  window.stop();
});

test("WIRE-FEED-04: a seen mark the server did not take is sent again when the thread shows again, and one that could not be sent is sent at the next change", () => {
  const window = seenWindow([feedRecord("th-a", { unseen: "failed" }), feedRecord("th-b")]);
  window.show("th-a");
  assert.deepEqual(window.sent, ["th-a"]);
  // The server did not take it: the record still says unseen when the person comes back to the thread.
  window.show("th-b");
  window.show("th-a");
  assert.deepEqual(window.sent, ["th-a", "th-a"]);
  // No socket ready: nothing is sent, and the mark goes once the window can send it.
  window.show("th-b");
  window.take(false);
  window.show("th-a");
  assert.deepEqual(window.sent, ["th-a", "th-a"]);
  window.take(true);
  window.change("th-b", { title: "Another change" });
  assert.deepEqual(window.sent, ["th-a", "th-a", "th-a"]);
  window.stop();
});

test("WIRE-FEED-04: a relay view waits for an actual read and never reports the classic note as seen", () => {
  const window = seenWindow([feedRecord("work", { harness: "muse", unseen: "finished" })]);
  window.store.getState().patchConnection({ relayThreads: ["muse"] });
  window.show("work");
  window.store.setState({ sync: { byThread: { work: "outOfDate" } } });
  assert.deepEqual(window.sent, []);
  window.store.setState({ sync: { byThread: { work: "current" } } });
  assert.deepEqual(window.sent, ["work"]);
  window.store.getState().patchConnection({ relayThreads: [] });
  window.change("work", { unseen: "failed" });
  assert.deepEqual(window.sent, ["work"]);
  window.stop();
});

test("stopped, the follower sends nothing more", () => {
  const window = seenWindow([feedRecord("th-a", { unseen: "finished" })]);
  window.stop();
  window.show("th-a");
  window.change("th-a", { title: "Renamed" });
  assert.deepEqual(window.sent, []);
});

test("WIRE-FEED-04, PRIN-NATIVE-01: a thread of another harness, which shows only the lane's note in M1, keeps its unseen mark: nothing is sent for it", () => {
  const window = seenWindow([feedRecord("th-claude", { harness: "claude", unseen: "finished" }), feedRecord("th-codex", { harness: "codex", unseen: "failed" }), feedRecord("th-native", { unseen: "finished" })]);
  window.show("th-claude");
  window.show("th-codex");
  window.change("th-codex", { title: "Renamed" });
  assert.deepEqual(window.sent, [], "the person has seen nothing of these threads");
  window.show("th-native");
  assert.deepEqual(window.sent, ["th-native"]);
  window.stop();
});
