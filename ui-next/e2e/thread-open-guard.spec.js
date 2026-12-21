import { test, expect } from "@playwright/test";
import { hook } from "./helpers.js";
import { agentStandIn, feedRecord, standInFeed, storedThread, WITH_FEED } from "./agent-stand-in.js";
import { gate, routeNativeModels } from "./relay-bridge.js";

// Use the app's actual socket and keyboard dispatch. Only the server's replies are held.
const model = "gpt-5.6";
const record = (id, level) => storedThread(id, { model, providerMeta: { permissionProfile: level, modelProvider: "agentrouter" } });
const done = (id, level, startedAtMs) => ({
  id, model, permissionProfile: level, startedAtMs, status: "completed", itemsView: "full",
  items: [{ id: `user-${id}`, type: "userMessage", content: [{ type: "text", text: id }] },
    { id: `reply-${id}`, type: "agentMessage", text: `Completed ${id}` }],
});

async function open(page, answer) {
  const socket = await agentStandIn(page, { features: [...WITH_FEED, "submit"], answer });
  await routeNativeModels(page);
  await page.route("**/api/settings", route => route.fulfill({ json: {
    defaultPermissionMode: "full", keybindingRules: [{ command: "threadStop", key: "Ctrl+Alt+X" }],
  } }));
  await page.goto("/next/thread/a");
  await expect(hook(page, "layout.shell")).toHaveAttribute("data-tb-connection", "ready");
  await expect(hook(page, "composer.input")).toBeVisible();
  return socket;
}

test("COMPOSER-ACCESS-01: reconnect cannot send with cached Full access before the new history arrives", async ({ page }) => {
  const resume = gate(), history = gate(), feed = standInFeed([feedRecord("a")]);
  const old = done("first", "full", 1000), newer = done("second", "read-only", 2000);
  let reconnect = false;
  try {
    const socket = await open(page, async method => {
      if (method === "trebell/threads/list") return feed.list({});
      if (method === "thread/resume") {
        if (reconnect) await resume.at();
        return { thread: record("a", reconnect ? "read-only" : "full") };
      }
      if (method === "thread/turns/list") {
        if (reconnect) await history.at();
        return { data: reconnect ? [newer, old] : [old], nextCursor: null };
      }
      if (method === "trebell/turn/submit") return { submissionId: "received" };
      return { data: [], nextCursor: null };
    });
    const input = hook(page, "composer.input"), send = hook(page, "composer.send"), access = hook(page, "composer.access");
    await expect(access).toHaveAttribute("data-tb-access", "full");
    await input.fill("Check the new files");
    await expect(send).toHaveAttribute("data-tb-state", "ready");
    reconnect = true;
    await socket.sockets[0].close();
    await resume.reached;
    await expect(hook(page, "layout.shell")).toHaveAttribute("data-tb-connection", "ready");
    await input.press("Enter");
    await expect(input).toHaveValue("Check the new files");
    await expect(send).toHaveAttribute("data-tb-reason", "opening");
    expect(socket.sent("trebell/turn/submit")).toHaveLength(0);
    resume.go();
    await history.reached;
    await input.press("Enter");
    await expect(send).toHaveAttribute("data-tb-reason", "opening");
    expect(socket.sent("trebell/turn/submit")).toHaveLength(0);
    history.go();
    await expect(access).toHaveAttribute("data-tb-access", "read-only");
    await expect(send).toHaveAttribute("data-tb-state", "ready");
    await input.press("Enter");
    await expect.poll(() => socket.sent("trebell/turn/submit").map(m => m.params.permissionMode)).toEqual(["read-only"]);
  } finally { resume.go(); history.go(); }
});

test("WIRE-RESYNC-02: opening another thread cannot send before its held permission change is applied", async ({ page }) => {
  const resumeA = gate(), feed = standInFeed([feedRecord("a"), feedRecord("b")]);
  const old = done("first", "full", 1000), fresh = done("second", "read-only", 2000);
  let reconnect = false;
  try {
    const socket = await open(page, async (method, params) => {
      if (method === "trebell/threads/list") return feed.list(params);
      if (method === "thread/resume") {
        if (params.threadId === "a" && reconnect) await resumeA.at();
        return { thread: record(params.threadId, params.threadId === "b" ? "full" : "supervised") };
      }
      if (method === "thread/turns/list") return { data: params.threadId === "b" ? [old] : [], nextCursor: null };
      if (method === "trebell/turn/submit") return { submissionId: "received" };
      return { data: [], nextCursor: null };
    });
    const input = hook(page, "composer.input"), send = hook(page, "composer.send"), access = hook(page, "composer.access");
    await expect(access).toHaveAttribute("data-tb-access", "supervised");
    reconnect = true;
    await socket.sockets[0].close();
    await resumeA.reached;
    await page.locator('[data-tb="sidebar.row"][data-tb-thread-id="b"]').press("Enter");
    await expect(hook(page, "thread")).toHaveAttribute("data-tb-thread-id", "b");
    await expect(hook(page, "turn.item").filter({ hasText: "Completed first" })).toBeVisible();
    const ws = socket.sockets.at(-1);
    ws.send(JSON.stringify({ method: "turn/started", params: { threadId: "b", turn: { ...fresh, items: fresh.items.slice(0, 1), status: "inProgress" } } }));
    ws.send(JSON.stringify({ method: "turn/completed", params: { threadId: "b", turn: fresh } }));
    await input.fill("Wait for the current level");
    await input.press("Enter");
    await expect(input).toHaveValue("Wait for the current level");
    await expect(send).toHaveAttribute("data-tb-reason", "opening");
    expect(socket.sent("trebell/turn/submit")).toHaveLength(0);
    resumeA.go();
    await expect(access).toHaveAttribute("data-tb-access", "read-only");
    await expect(send).toHaveAttribute("data-tb-state", "ready");
    await input.press("Enter");
    await expect.poll(() => socket.sent("trebell/turn/submit").map(m => [m.params.target, m.params.permissionMode])).toEqual([[{ threadId: "b" }, "read-only"]]);
  } finally { resumeA.go(); }
});

test("KEYS-TABLE-01: Stop while opening a working thread names its own feed turn once, never a different thread", async ({ page }) => {
  const held = gate();
  const feed = standInFeed([feedRecord("a"), feedRecord("b", { run: "working", activeTurnId: "turn-b" }), feedRecord("c", { run: "working" })]);
  try {
    const socket = await open(page, async (method, params) => {
      if (method === "trebell/threads/list") return feed.list(params);
      if (method === "thread/resume") {
        if (params.threadId !== "a") await held.at();
        return { thread: record(params.threadId, "supervised") };
      }
      if (method === "turn/interrupt") return { ok: true };
      return { data: [], nextCursor: null };
    });
    const row = id => page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"]`);
    await expect(hook(page, "composer.access")).toHaveAttribute("data-tb-access", "supervised");
    await row("b").press("Enter");
    await held.reached;
    await expect(hook(page, "thread")).toHaveAttribute("data-tb-thread-id", "b");
    await page.keyboard.press("Control+Alt+x");
    await page.keyboard.press("Control+Alt+x");
    const sent = () => socket.sent("turn/interrupt").map(message => message.params);
    await expect.poll(sent).toEqual([{ threadId: "b", turnId: "turn-b" }]);
    await row("c").press("Enter");
    await expect(hook(page, "thread")).toHaveAttribute("data-tb-thread-id", "c");
    await page.keyboard.press("Control+Alt+x");
    held.go();
    await expect(hook(page, "composer.access")).toHaveAttribute("data-tb-access", "supervised");
    expect(sent()).toEqual([{ threadId: "b", turnId: "turn-b" }]);
  } finally { held.go(); }
});
