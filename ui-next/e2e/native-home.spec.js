import { test, expect } from "@playwright/test";
import { agentStandIn, feedRecord, standInFeed, storedThread, WITH_FEED } from "./agent-stand-in.js";
import { hook, providerRow } from "./helpers.js";

// The provider Trebell Native calls is part of the setup whichever harness is the app's default.
const codex = { agentRuntime: "codex", agentRuntimeReady: true, provider: "openai", providerReady: true };
const native = { ...codex, agentRuntime: "native" };
const models = { agentRuntime: "native", provider: "openai", ready: true, models: ["gpt-5.6"], defaultModel: "gpt-5.6" };
const footer = page => hook(page, "sidebar.harness");
const focusWindow = page => page.evaluate(() => window.dispatchEvent(new Event("focus")));

// All API traffic ends in this page's stand-ins. The new UI never selects the app's harness, so any attempt is a failure here.
async function workspace(page, { bootstrap = () => codex, catalog, settings = {}, liveTurn = null, projects = [], records = [], path = "/next/", thread = storedThread, beforeReady } = {}) {
  const selections = [], writes = [], lists = [];
  let hasKey = true;
  const feed = standInFeed(records);
  const socket = await agentStandIn(page, { features: [...WITH_FEED, "submit"], answer(method, params) {
    if (method === "trebell/threads/list") return feed.list(params);
    if (method === "thread/read" || method === "thread/resume") return { thread: thread(params.threadId), liveTurn };
    if (method === "thread/turns/list") return { data: liveTurn ? [liveTurn] : [], nextCursor: null };
    if (method === "thread/queue/list") return { data: [], nextCursor: null };
    if (method === "trebell/turn/submit") return { submissionId: "stand-in" };
    return {};
  } });
  await page.route("**/api/**", async route => {
    const request = route.request(), url = new URL(request.url()).pathname;
    if (request.method() !== "GET") writes.push(url);
    if (url === "/api/agent-runtimes") {
      selections.push({ method: request.method(), body: request.postDataJSON() });
      return route.fulfill({ status: 400, json: { error: "Unexpected selection" } });
    }
    if (url === "/api/bootstrap") {
      const answer = await bootstrap();
      hasKey = answer?.providerReady !== false;
      return route.fulfill({ json: answer });
    }
    if (url === "/api/state") return route.fulfill({ json: { projects, settings } });
    if (url === "/api/health") return route.fulfill({ json: { ok: true } });
    if (url === "/api/settings") return route.fulfill({ json: settings });
    if (url === "/api/models") {
      lists.push(new URL(request.url()).search);
      return route.fulfill({ json: catalog ? await catalog() : models });
    }
    if (url === "/api/providers") return route.fulfill({ json: { selected: "openai", providers: [
      providerRow("local", "Local test provider"), providerRow("openai", "OpenAI API", { hasKey }),
    ] } });
    if (url === "/api/projects") return route.fulfill({ json: { projects } });
    return route.fulfill({ json: {} });
  });
  await page.goto(path);
  await beforeReady?.(socket);
  await expect(hook(page, "layout.shell")).toHaveAttribute("data-tb-connection", "ready");
  return { socket, selections, writes, lists };
}

test("PRIN-NATIVE-01 a, b: with Codex the app's harness, a new thread and an open one run in Trebell Native at once, and nothing changes the app's harness", async ({ page }) => {
  const { socket, selections, writes, lists } = await workspace(page, { records: [feedRecord("existing")] });
  await expect(hook(page, "start.harnessPicker")).toContainText("Trebell Native");
  await expect(hook(page, "composer.input")).toBeFocused();
  await expect(footer(page)).toContainText("Codex");
  await expect(hook(page, "composer.model")).toHaveAttribute("data-tb-model", models.defaultModel);
  await hook(page, "composer.input").fill("Check this workspace");
  await expect(hook(page, "composer.send")).toHaveAttribute("data-tb-state", "ready");
  await hook(page, "composer.input").press("Enter");
  await expect.poll(() => socket.sent("trebell/turn/submit").map(({ params }) => [params.harness, params.provider, params.model])).toEqual([["native", "openai", models.defaultModel]]);
  await hook(page, "sidebar.row").click();
  await hook(page, "composer.input").fill("And this one");
  await expect(hook(page, "composer.send")).toHaveAttribute("data-tb-state", "ready");
  await hook(page, "composer.input").press("Enter");
  await expect.poll(() => socket.sent("trebell/turn/submit").map(({ params }) => params.target.threadId ?? null)).toEqual([null, "existing"]);
  expect(lists, "Native's own list, read once and shared").toEqual(["?harness=native"]);
  await expect(footer(page)).toContainText("Codex");
  expect(selections).toEqual([]);
  expect(writes).toEqual([]);
});

test("PRIN-NATIVE-01 c: Trebell Native without a usable key keeps Send off, whichever harness is the app's, until the key is there", async ({ page }) => {
  let active = { ...codex, providerReady: false };
  const { selections, socket } = await workspace(page, { bootstrap: () => active });
  await hook(page, "composer.input").fill("Not yet");
  await expect(hook(page, "composer.send")).toHaveAttribute("data-tb-state", "off");
  await expect(page.locator('[data-tb="composer.note"][data-tb-kind="models"]')).toContainText("OpenAI has no API key.");
  // With no model there is nothing to think with, and the next step is the provider's settings.
  await expect(hook(page, "composer.thinking")).toHaveCount(0);
  await expect(hook(page, "composer.speed")).toHaveCount(0);
  await hook(page, "composer.configure").click();
  await expect(hook(page, "modal.settings").getByRole("heading", { name: "Models" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(hook(page, "modal.settings")).toHaveCount(0);
  // The notice is for whoever writes to Trebell Native, whichever harness is the app's (LAYOUT-NOTICES-01).
  await expect(page.locator('[data-tb-kind="native-key"]')).toHaveCount(1);
  active = { ...native, agentRuntimeReady: false, agentRuntimeStatus: { message: "Provider unavailable" }, providerReady: false };
  await focusWindow(page);
  await expect(page.locator('[data-tb-kind="native-key"]')).toContainText("Trebell Native has no API key");
  await expect(footer(page)).toHaveAttribute("data-tb-state", "disconnected");
  await footer(page).hover();
  await expect(hook(page, "tooltip")).toContainText("Provider unavailable");
  await hook(page, "composer.input").press("Enter");
  await expect(hook(page, "composer.input")).toHaveValue("Not yet");
  active = codex;
  await focusWindow(page);
  await expect(hook(page, "notice")).toHaveCount(0);
  await expect(hook(page, "composer.send")).toHaveAttribute("data-tb-state", "ready");
  expect(socket.sent("trebell/turn/submit")).toEqual([]);
  expect(selections).toEqual([]);
});

for (const named of ["its own", "metadata only"]) {
  test(`COMPOSER-MODEL-01: a list of another provider than the confirmed one, named in ${named}, is not offered until a matching read`, async ({ page }) => {
    const other = named === "its own" ? { ...models, provider: "local", models: ["local-model"], defaultModel: "local-model" }
      : { agentRuntime: "native", metadata: { provider: "local" }, models: ["local-model"] };
    let list = other;
    const { socket, selections } = await workspace(page, { catalog: () => list });
    const input = hook(page, "composer.input"), send = hook(page, "composer.send");
    await input.fill("Use the confirmed provider");
    await expect(send).toHaveAttribute("data-tb-reason", "no-models");
    await input.press("Enter");
    await expect(input).toHaveValue("Use the confirmed provider");
    expect(socket.sent("trebell/turn/submit")).toEqual([]);
    list = models;
    await focusWindow(page);
    await expect(send).toHaveAttribute("data-tb-state", "ready");
    await input.press("Enter");
    await expect.poll(() => socket.sent("trebell/turn/submit").map(({ params }) => [params.provider, params.model])).toEqual([[native.provider, models.defaultModel]]);
    expect(selections).toEqual([]);
  });
}

test("PRIN-NATIVE-01: a check of the setup that comes back without a key after a reconnect turns Send off, and on again with one", async ({ page }) => {
  let active = codex;
  const { socket } = await workspace(page, { bootstrap: () => active });
  await hook(page, "composer.input").fill("Wait for a key");
  await expect(hook(page, "composer.send")).toHaveAttribute("data-tb-state", "ready");
  active = { ...codex, providerReady: false };
  await socket.sockets[0].close();
  await expect.poll(() => socket.sent("trebell/threads/list").length).toBe(2);
  await expect(hook(page, "composer.send")).toHaveAttribute("data-tb-reason", "no-models");
  active = codex;
  await focusWindow(page);
  await expect(hook(page, "composer.send")).toHaveAttribute("data-tb-state", "ready");
});

test("PRIN-NATIVE-01: reconnect confirms the provider before sending a model id that both providers offer", async ({ page }) => {
  const refreshing = Promise.withResolvers(), release = Promise.withResolvers();
  let active = native;
  const { socket } = await workspace(page, {
    path: "/next/thread/shared", records: [feedRecord("shared")],
    bootstrap: async () => {
      if (active !== native) { refreshing.resolve(); await release.promise; }
      return active;
    },
    catalog: () => ({ ...models, provider: active.provider }),
  });
  const input = hook(page, "composer.input"), send = hook(page, "composer.send");
  await input.fill("Use today's provider");
  await expect(send).toHaveAttribute("data-tb-state", "ready");
  await expect(footer(page)).toContainText("OpenAI API");
  try {
    active = { ...native, provider: "local" };
    await socket.sockets[0].close();
    await refreshing.promise;
    await expect.poll(() => socket.sent("thread/turns/list").length).toBe(2);
    await expect(hook(page, "layout.shell")).toHaveAttribute("data-tb-connection", "ready");
    await input.press("Enter");
    await expect(input).toHaveValue("Use today's provider");
    await expect(send).toHaveAttribute("data-tb-state", "off");
    expect(socket.sent("trebell/turn/submit")).toHaveLength(0);
  } finally { release.resolve(); }
  await expect(footer(page)).toContainText("Local test provider");
  await expect(send).toHaveAttribute("data-tb-state", "ready");
  await input.press("Enter");
  await expect.poll(() => socket.sent("trebell/turn/submit").map(m => [m.params.provider, m.params.model])).toEqual([["local", models.defaultModel]]);
});

test("PRIN-NATIVE-01: a failed provider refresh keeps the Home draft until Retry confirms the harness", async ({ page }) => {
  let valid = true;
  const { socket } = await workspace(page, { bootstrap: () => valid ? native : {}, catalog: () => models });
  const input = hook(page, "composer.input"), send = hook(page, "composer.send");
  await input.fill("Keep this draft");
  await expect(send).toHaveAttribute("data-tb-state", "ready");
  valid = false;
  const reading = page.waitForResponse("**/api/bootstrap");
  await socket.sockets[0].close();
  await (await reading).finished();
  await expect.poll(() => socket.sent("trebell/threads/list").length).toBe(2);
  await input.press("Enter");
  await expect(input).toHaveValue("Keep this draft");
  await expect(send).toHaveAttribute("data-tb-reason", "unconfirmed");
  expect(socket.sent("trebell/turn/submit")).toHaveLength(0);
  valid = true;
  await hook(page, "notice.setupRetry").click();
  await expect(send).toHaveAttribute("data-tb-state", "ready");
  await input.press("Enter");
  await expect.poll(() => socket.sent("trebell/turn/submit").map(m => m.params.provider)).toEqual([native.provider]);
});

test("SIDEBAR-FOOTER-01: the active provider and connection follow bootstrap and socket changes, and all three buttons open Settings", async ({ page }) => {
  const wait = Promise.withResolvers();
  let active = wait.promise;
  const harness = footer(page);
  await page.clock.install();
  const state = page.waitForResponse("**/api/state");
  const { socket, writes } = await workspace(page, { bootstrap: () => active, beforeReady: async pending => {
    // A slow harness is named only when its answer arrives. Until then no workspace runs on a guessed setup.
    try {
      await (await state).finished();
      await page.clock.fastForward(9_000);
      await expect(hook(page, "startup.waiting")).toBeVisible();
      await expect(harness).toHaveAttribute("data-tb-state", "starting");
      await expect(harness).toHaveText("Starting");
      await expect(harness).toBeDisabled();
      await expect(hook(page, "composer.input")).toHaveCount(0);
      await expect(hook(page, "layout.shell")).toHaveCount(0);
      expect(pending.sockets).toHaveLength(0);
    } finally {
      active = native;
      wait.resolve(native);
    }
  } });
  await expect(harness).toHaveAttribute("data-tb-state", "connected");
  await expect(harness).toContainText("Trebell Native");
  await expect(harness).toContainText("OpenAI API");
  await expect(harness).toHaveAccessibleName(/Connected/);
  await harness.hover();
  await expect(hook(page, "tooltip")).toContainText("Connected");
  await expect(hook(page, "tooltip")).toHaveText(/Configure Trebell Native$/);
  await socket.sockets[0].close();
  await expect(harness).toHaveAttribute("data-tb-state", "disconnected", { timeout: 1000 });
  await expect(harness).toHaveAccessibleName(/Not connected/);
  await expect(harness).toHaveAttribute("data-tb-state", "connected");
  await expect(harness).toContainText("OpenAI API");
  active = { ...native, provider: "local" };
  await focusWindow(page);
  await expect(harness).toContainText("Local test provider");
  const controls = page.locator("footer button");
  await expect(controls).toHaveCount(3);
  for (const hookName of ["sidebar.settings", "sidebar.usage", "sidebar.harness"]) {
    // Usage leads to the classic UI until its window is built.
    const opened = hook(page, hookName === "sidebar.usage" ? "dialog.classicSettings" : "modal.settings");
    await hook(page, hookName).click();
    await expect(opened).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(opened).toHaveCount(0);
  }
  expect(writes).toEqual([]);
});

for (const [what, rules, key] of [["its key", [], "Ctrl+,"], ["the key the person gave it", [{ command: "settings", key: "Ctrl+Alt+S" }], "Ctrl+Alt+S"], ["no key once the person took it away", [{ command: "settings", key: "" }], ""]]) test(`SIDEBAR-FOOTER-01: Settings shows ${what} beside its name, and Usage, whose command has none, only its name`, async ({ page }) => {
  await workspace(page, { bootstrap: () => native, settings: { keybindingRules: rules } });
  await expect(hook(page, "sidebar.settings")).toHaveText(`Settings${key}`);
  await expect(hook(page, "sidebar.usage")).toHaveText("Usage");
  await page.keyboard.press("Control+,");
  await expect(hook(page, "modal.settings")).toHaveCount(key === "Ctrl+," ? 1 : 0);
});

test("SIDEBAR-FOOTER-01: another harness owns its name and status, including a server still starting", async ({ page }) => {
  let active = { agentRuntime: "opencode", agentRuntimeReady: false, agentRuntimeStatus: { serverStarting: true, message: "Waiting for the server" } };
  const { selections } = await workspace(page, { bootstrap: () => active });
  const harness = footer(page);
  await expect(harness).toHaveAttribute("data-tb-state", "connecting");
  await expect(harness).toHaveAccessibleName(/Connecting/);
  await expect(harness).toContainText("OpenCode");
  await expect(harness).toContainText("Agent harness");
  active = { ...active, agentRuntimeStatus: "Not installed" };
  await focusWindow(page);
  await expect(harness).toHaveAttribute("data-tb-state", "disconnected");
  await harness.hover();
  await expect(hook(page, "tooltip")).toContainText("Not installed");
  await expect(hook(page, "tooltip")).toHaveText(/Configure OpenCode$/);
  expect(selections).toEqual([]);
});

test("LAYOUT-HEADER-01: saved project names use both folder and environment, while unknown and General stay distinct", async ({ page }) => {
  const path = "H:/work/parser";
  const local = { path, environmentId: null }, remote = { path, environmentId: "remote" };
  const records = [local, remote, { path, environmentId: "other" }, null].map((project, i) => feedRecord(String(i), { project }));
  await workspace(page, { bootstrap: () => native, path: "/next/thread/0", records, projects: [
    { id: "one", name: "Offset tools", ...local }, { id: "two", name: "Remote tools", ...remote },
  ] });
  const project = hook(page, "header.project");
  await expect(project).toHaveText("Offset tools");
  await expect(project).toHaveAttribute("title", path);
  for (const [id, name] of [[1, "Remote tools"], [2, "parser"], [3, "General chat"]]) {
    await page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"]`).click();
    await expect(project).toHaveText(name);
  }
});

test("LAYOUT-HEADER-01: a record outside the feed uses its own environment to find the saved name", async ({ page }) => {
  const path = "H:/work/parser";
  await workspace(page, { bootstrap: () => native, path: "/next/thread/outside", projects: [
    { id: "one", name: "Offset tools", path }, { id: "two", name: "Remote tools", path, environmentId: "remote" },
  ], thread: id => storedThread(id, { cwd: path, providerMeta: { environmentId: "remote" } }) });
  await expect(hook(page, "header.project")).toHaveText("Remote tools");
});
