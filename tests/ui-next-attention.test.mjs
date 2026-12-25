import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate as settle } from "node:timers/promises";
import { feedRecord, standInFeed, WITH_FEED } from "../ui-next/e2e/agent-stand-in.js";
import { TimelineAdapter } from "../ui-next/src/adapter/timeline-adapter.ts";
import { appSavedPicks, readAppSettings } from "../ui-next/src/app/app-settings.ts";
import { followAttention } from "../ui-next/src/shell/attention.ts";
import { createTrebellStore } from "../ui-next/src/store/store.ts";

const attention = id => ({ id, kind: "needs-you", atMs: 1000 });
const enabled = { notifications: true, notificationSound: true };

// A hidden page with its own bridge. The list and the settings can answer independently of the feed's changed frames.
function page(t, records, settings = () => enabled) {
  const store = createTrebellStore();
  const feed = standInFeed(records);
  const notices = [];
  globalThis.document = { visibilityState: "hidden", hasFocus: () => false, title: "Trebell Code" };
  globalThis.trebellDesktop = { notify: notice => notices.push(notice) };
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, "/api/settings");
    return Response.json(await settings(init));
  });
  const stop = followAttention(store);
  let list;
  const adapter = new TimelineAdapter({ store, threadList: true, transport: {
    request(method) {
      assert.equal(method, "trebell/threads/list");
      return list.promise;
    },
  } });
  t.after(() => {
    stop();
    adapter.dispose();
    delete globalThis.document;
    delete globalThis.trebellDesktop;
  });
  const connect = () => {
    list = Promise.withResolvers();
    adapter.connected(WITH_FEED);
    return list;
  };
  const send = params => adapter.receive({ method: "trebell/threads/changed", params });
  const change = (id, patch) => send(feed.change(id, patch));
  return { adapter, connect, feed, send, change, notices };
}

test("PRIN-ATTENTION-01: only current requests in active threads notify when the startup settings finally arrive", async t => {
  const settings = Promise.withResolvers();
  const ids = ["removed", "snoozed", "resolved", "replaced", "waiting"];
  const { connect, feed, change, send, notices } = page(t, ids.map(id => feedRecord(id)), () => settings.promise);
  const reading = readAppSettings();
  connect().resolve(feed.list({}));
  await settle();
  for (const id of ids) change(id, { pending: "approval", attention: attention(id) });
  assert.equal(document.title, "(5) Trebell Code");
  assert.deepEqual(notices, []);
  change("snoozed", { section: { kind: "snoozed", name: null } });
  change("resolved", { pending: null });
  change("replaced", { pending: "question", attention: attention("new") });
  change("waiting", { title: "Renamed" });
  send({ seq: feed.seq + 1, threads: [], removed: ["removed"] });
  assert.equal(document.title, "(3) Trebell Code");
  settings.resolve(enabled);
  await reading;
  await settle();
  // The window plays its own sound, so the computer's alert is always a silent one (SETTINGS-ALERTS-01).
  assert.deepEqual(notices, [
    { id: "waiting", title: "Approval needed", body: "Renamed is waiting for your approval.", silent: true },
    { id: "new", title: "Question for you", body: "Thread replaced is waiting for your answer.", silent: true },
  ]);
});

test("WIRE-FEED-02: a drop during a reconnect releases a new event once, without playing list events", async t => {
  const { adapter, connect, feed, change, notices } = page(t, [feedRecord("one", { pending: "approval", attention: attention("old") })]);
  await readAppSettings();
  connect().resolve(feed.list({}));
  await settle();
  adapter.dropped();
  const interrupted = connect();
  change("one", { pending: "question", attention: attention("new") });
  assert.deepEqual(notices, []);
  adapter.dropped();
  interrupted.reject(new Error("Closed"));
  await settle();
  assert.deepEqual(notices.map(notice => notice.id), ["new"]);
  connect().resolve(feed.list({}));
  await settle();
  change("one", { title: "Renamed" });
  await settle();
  assert.deepEqual(notices.map(notice => notice.id), ["new"]);
});

test("DESKTOP-NOTIFY-01: a pick save can turn notices off or bring them back without sound", async t => {
  const saves = [];
  const { connect, feed, change, notices } = page(t, [feedRecord("one")], init => {
    if (init.method !== "POST") return enabled;
    const saved = JSON.parse(init.body);
    saves.push(Object.keys(saved));
    return { ...saved, notifications: saves.length > 1, notificationSound: false };
  });
  await readAppSettings();
  connect().resolve(feed.list({}));
  await settle();
  appSavedPicks.saveThinking("dummy", "test", "high");
  await settle();
  change("one", { pending: "question", attention: attention("off") });
  await settle();
  assert.deepEqual(saves, [["modelReasoningEfforts"]]);
  assert.deepEqual(notices, []);
  appSavedPicks.saveSpeed("dummy", "test", "fast");
  await settle();
  change("one", { title: "Renamed" });
  change("one", { attention: attention("quiet") });
  await settle();
  assert.deepEqual(saves, [["modelReasoningEfforts"], ["modelServiceTiers"]]);
  assert.deepEqual(notices, [{ id: "quiet", title: "Question for you", body: "Renamed is waiting for your answer.", silent: true }]);
});
