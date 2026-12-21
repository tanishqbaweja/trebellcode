import { test, expect } from "@playwright/test";
import { agentStandIn, feedRecord, standInFeed, storedThread, WITH_FEED } from "./agent-stand-in.js";
import { hook } from "./helpers.js";

const codex = { agentRuntime: "codex", agentRuntimeReady: true };
const native = { agentRuntime: "native", agentRuntimeReady: true, provider: "openai", providerReady: true };
const models = { agentRuntime: "native", provider: "openai", ready: true, models: ["gpt-5.6"], defaultModel: "gpt-5.6" };
const selected = { selected: { runtime: "native" }, selectedRuntime: "native", bootstrap: native, catalog: models };
const button = page => hook(page, "harness.switchNative");
const footer = page => hook(page, "sidebar.harness");
const focusWindow = page => page.evaluate(() => window.dispatchEvent(new Event("focus")));

// All API traffic, including each attempted selection, ends in this page's stand-ins. No selection may reach the GUI server.
async function workspace(page, { bootstrap = () => codex, select, catalog, settings = {}, liveTurn = null, projects = [], records = [], path = "/next/", thread = storedThread, beforeReady } = {}) {
  const selections = [], writes = [];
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
      return route.fulfill(select ? await select(selections.length) : { status: 400, json: { error: "Unexpected selection" } });
    }
    if (url === "/api/bootstrap") return route.fulfill({ json: await bootstrap() });
    if (url === "/api/state") return route.fulfill({ json: { projects, settings } });
    if (url === "/api/health") return route.fulfill({ json: { ok: true } });
    if (url === "/api/settings") return route.fulfill({ json: settings });
    if (url === "/api/models") return route.fulfill({ json: catalog ? await catalog() : (await bootstrap()).agentRuntime === "native" ? models : { agentRuntime: "codex", models: [] } });
    if (url === "/api/providers") return route.fulfill({ json: { selected: "openai", providers: [
      { id: "local", name: "Local test provider" }, { id: "openai", name: "OpenAI API" },
    ] } });
    if (url === "/api/projects") return route.fulfill({ json: { projects } });
    return route.fulfill({ json: {} });
  });
  await page.goto(path);
  await beforeReady?.(socket);
  await expect(hook(page, "layout.shell")).toHaveAttribute("data-tb-connection", "ready");
  return { socket, selections, writes };
}

test("PRIN-NATIVE-01 a, b: only a press selects Native, once, and Home uses the confirmed catalog without reloading", async ({ page }) => {
  const wait = Promise.withResolvers();
  const { socket, selections, writes } = await workspace(page, { select: async () => { await wait.promise; return { json: selected }; } });
  const lane = hook(page, "harness.notNative");
  await expect(lane).toContainText("The active harness is Codex.");
  await expect(hook(page, "empty.backToClassic")).toHaveAttribute("href", "/");
  await expect(hook(page, "composer.input")).toHaveCount(0);
  expect(writes).toEqual([]);
  await expect(button(page)).toHaveAccessibleName("Switch to Trebell Native");
  const document = await page.evaluateHandle(() => window.document);
  // A focus read started before the press can still name the previous harness after the selection answers.
  const stale = Promise.withResolvers();
  await page.route("**/api/bootstrap", async route => { await stale.promise; await route.fulfill({ json: codex }); }, { times: 1 });
  const previous = page.waitForRequest("**/api/bootstrap");
  await focusWindow(page);
  const pending = await previous;
  await button(page).focus();
  await page.keyboard.down("Enter");
  await expect(button(page)).toBeDisabled();
  await page.keyboard.down("Enter");
  await expect.poll(() => selections.length).toBe(1);
  await expect(lane).toBeVisible();
  await expect(hook(page, "composer.input")).toHaveCount(0);
  wait.resolve();
  await expect(hook(page, "composer.input")).toBeFocused();
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  stale.resolve();
  await (await pending.response()).finished();
  await expect(footer(page)).toContainText("Trebell Native");
  await expect(hook(page, "start")).toBeVisible();
  await expect(lane).toHaveCount(0);
  await hook(page, "composer.input").fill("A local draft");
  await expect(hook(page, "composer.send")).toHaveAttribute("data-tb-state", "ready");
  expect(await document.evaluate(doc => doc === window.document)).toBe(true);
  expect(selections).toEqual([{ method: "POST", body: { action: "select", runtime: "native" } }]);
  expect(writes).toEqual(["/api/agent-runtimes"]);
  expect(socket.sent("trebell/turn/submit")).toEqual([]);
  expect(socket.sent("thread/start")).toEqual([]);
});

test("PRIN-NATIVE-01: a refusal or an unconfirmed selection keeps the classic exit and lets the person try again", async ({ page }) => {
  let active = codex;
  const { selections } = await workspace(page, { bootstrap: () => active, select: count => {
    if (count === 1) return { status: 400, json: { error: "No Native profile is configured" } };
    if (count === 2) return { json: { ...selected, selectedRuntime: "codex", bootstrap: codex } };
    active = native;
    return { json: { selected: { runtime: "native" } } };
  } });
  await expect(button(page)).toBeVisible();
  await button(page).dblclick();
  const failure = hook(page, "harness.notNative").getByRole("alert");
  await expect(failure).toContainText("No Native profile is configured");
  await expect(button(page)).toBeEnabled();
  expect(selections).toHaveLength(1);
  await button(page).click();
  await expect(failure).not.toContainText("No Native profile is configured");
  await expect(failure).toBeVisible();
  await expect(hook(page, "empty.backToClassic")).toBeVisible();
  await expect(hook(page, "composer.input")).toHaveCount(0);
  expect(selections).toHaveLength(2);
  await button(page).click();
  await expect(hook(page, "start")).toBeVisible();
  await hook(page, "composer.input").fill("Try again");
  await expect(hook(page, "composer.send")).toHaveAttribute("data-tb-state", "ready");
  expect(selections).toHaveLength(3);
});

test("PRIN-NATIVE-01 c: Native can be selected without a usable key, but a catalog alone cannot make it ready", async ({ page }) => {
  let active = codex;
  const { selections, socket } = await workspace(page, { bootstrap: () => active, select: () => {
    active = { ...native, agentRuntimeReady: false, agentRuntimeStatus: { message: "Provider unavailable" }, providerReady: false };
    return { json: { ...selected, bootstrap: active, catalog: { ...models, ready: false } } };
  } });
  await expect(button(page)).toBeVisible();
  await button(page).click();
  await expect(hook(page, "start")).toBeVisible();
  await expect(page.locator('[data-tb-kind="native-key"]')).toContainText("Trebell Native has no API key");
  await expect(footer(page)).toHaveAttribute("data-tb-state", "disconnected");
  await footer(page).hover();
  await expect(hook(page, "tooltip")).toContainText("Provider unavailable");
  await hook(page, "composer.input").fill("Not yet");
  await expect(hook(page, "composer.send")).toHaveAttribute("data-tb-state", "off");
  active = { ...native, providerReady: false };
  await focusWindow(page);
  await expect(page.locator('[data-tb-kind="harness-not-ready"]')).toHaveCount(0);
  await hook(page, "composer.input").press("Enter");
  await expect(hook(page, "composer.input")).toHaveValue("Not yet");
  active = native;
  await focusWindow(page);
  await expect(hook(page, "notice")).toHaveCount(0);
  await expect(hook(page, "composer.send")).toHaveAttribute("data-tb-state", "ready");
  expect(socket.sent("trebell/turn/submit")).toEqual([]);
  expect(selections).toHaveLength(1);
});

for (const mode of ["send", "queue", "steer"]) {
  test(`COMPOSER-SEND-01: a Native switch keeps ${mode} off in a thread opened before confirmation`, async ({ page }) => {
    const wait = Promise.withResolvers();
    const liveTurn = mode === "send" ? null : { id: "running", status: "inProgress", itemsView: "full", items: [] };
    let active = codex;
    const { socket, selections } = await workspace(page, {
      records: [feedRecord("existing", { run: liveTurn ? "working" : "idle" })], liveTurn,
      settings: { followUpMode: mode === "steer" ? "steer" : "queue" },
      bootstrap: () => active,
      // The runtime changes before the server finishes preparing its snapshot and catalog.
      select: async () => { active = native; await wait.promise; return { json: selected }; },
    });
    const input = hook(page, "composer.input"), send = hook(page, "composer.send");
    try {
      await button(page).click();
      await expect.poll(() => selections.length).toBe(1);
      await hook(page, "sidebar.row").click();
      await expect(hook(page, "composer.model")).toHaveAttribute("data-tb-model", models.defaultModel);
      await input.fill("Keep this draft");
      await expect(send).toHaveAttribute("data-tb-mode", mode);
      const state = await send.getAttribute("data-tb-state"), reason = await send.getAttribute("data-tb-reason");
      await input.press("Enter");
      expect({ state, reason, draft: await input.inputValue(), submits: socket.sent("trebell/turn/submit").length })
        .toEqual({ state: "off", reason: "switching", draft: "Keep this draft", submits: 0 });
    } finally {
      wait.resolve();
    }
    await expect(send).toHaveAttribute("data-tb-state", "ready");
    await input.press("Enter");
    await expect.poll(() => socket.sent("trebell/turn/submit").length).toBe(1);
    expect(socket.sent("trebell/turn/submit")[0].params).toMatchObject({ target: { threadId: "existing" }, followUp: mode === "send" ? null : mode });
    expect(selections).toHaveLength(1);
  });
}

test("PRIN-NATIVE-01: the fallback after a switch never consumes the previous harness's startup catalog", async ({ page }) => {
  let active = codex;
  const reads = [];
  const { socket } = await workspace(page, {
    bootstrap: () => active,
    catalog: () => {
      reads.push(active.agentRuntime);
      return active === codex ? { agentRuntime: "codex", models: [] } : models;
    },
    select: () => { active = native; return { json: { selectedRuntime: "native", bootstrap: active } }; },
  });
  await expect.poll(() => reads).toEqual(["codex"]);
  await button(page).click();
  await expect(hook(page, "composer.model")).toHaveAttribute("data-tb-model", models.defaultModel);
  expect(reads).toEqual(["codex", "native"]);
  await hook(page, "composer.input").fill("Check this workspace");
  await hook(page, "composer.input").press("Enter");
  await expect.poll(() => socket.sent("trebell/turn/submit").map(request => request.params.provider)).toEqual([native.provider]);
});

test("COMPOSER-MODEL-01: a Native switch rejects another provider's inline and fallback lists until a matching read", async ({ page }) => {
  const other = { ...models, provider: "local", models: ["local-model"], defaultModel: "local-model" };
  let active = codex, list = other, reads = 0, startupReads = 0;
  const { socket, selections } = await workspace(page, {
    bootstrap: () => active,
    select: () => { active = native; return { json: { ...selected, catalog: other } }; },
    catalog: () => {
      if (active === codex) { startupReads++; return { agentRuntime: "codex", models: [] }; }
      reads++;
      return list;
    },
  });
  await expect.poll(() => startupReads).toBe(1);
  await button(page).click();
  await expect(footer(page)).toContainText("OpenAI API");
  const input = hook(page, "composer.input"), send = hook(page, "composer.send");
  await input.fill("Use the confirmed provider");
  await expect.poll(() => reads).toBe(1);
  await expect(send).toHaveAttribute("data-tb-reason", "no-models");
  await input.press("Enter");
  await expect(input).toHaveValue("Use the confirmed provider");
  expect(socket.sent("trebell/turn/submit")).toEqual([]);
  list = models;
  await focusWindow(page);
  await expect(send).toHaveAttribute("data-tb-state", "ready");
  await expect(footer(page)).toContainText("OpenAI API");
  await input.press("Enter");
  await expect.poll(() => socket.sent("trebell/turn/submit").length).toBe(1);
  expect(socket.sent("trebell/turn/submit")[0].params).toMatchObject({ provider: native.provider, model: models.defaultModel });
  expect(selections).toHaveLength(1);
});

test("COMPOSER-MODEL-01: a Native switch checks the provider in catalog metadata too", async ({ page }) => {
  const other = { agentRuntime: "native", metadata: { provider: "local" }, models: ["local-model"] };
  await workspace(page, { select: () => ({ json: { ...selected, catalog: other } }), catalog: () => models });
  await button(page).click();
  await expect(footer(page)).toContainText("OpenAI API");
  await expect(hook(page, "composer.model")).toHaveAttribute("data-tb-model", models.defaultModel);
});

for (const event of ["focus", "reconnect"]) {
  test(`PRIN-NATIVE-01: a Native switch rechecks readiness after ${event} during selection`, async ({ page }) => {
    const wait = Promise.withResolvers();
    let active = codex, reads = 0;
    const { socket, selections } = await workspace(page, {
      bootstrap: () => { reads++; return active; }, catalog: () => models,
      select: async () => { active = native; await wait.promise; return { json: selected }; },
    });
    try {
      await button(page).click();
      await expect.poll(() => selections.length).toBe(1);
      active = { ...native, providerReady: false };
      if (event === "focus") {
        await focusWindow(page);
        await focusWindow(page);
      } else {
        await socket.sockets[0].close();
        await expect.poll(() => socket.sent("trebell/threads/list").length).toBe(2);
      }
      await expect(button(page)).toBeDisabled();
      expect(reads).toBe(1);
    } finally {
      wait.resolve();
    }
    await expect(page.locator('[data-tb-kind="native-key"]')).toBeVisible();
    await hook(page, "composer.input").fill("Wait for a key");
    await expect(hook(page, "composer.send")).toHaveAttribute("data-tb-state", "off");
    expect(reads).toBe(2);
    active = native;
    await focusWindow(page);
    await expect(hook(page, "composer.send")).toHaveAttribute("data-tb-state", "ready");
    expect(selections).toHaveLength(1);
  });
}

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

test("PRIN-NATIVE-01: a late Native catalog cannot authorize a direct thread send with a different active harness", async ({ page }) => {
  const catalog = Promise.withResolvers();
  const { socket, selections } = await workspace(page, {
    path: "/next/thread/existing", records: [feedRecord("existing")], catalog: () => catalog.promise,
    select: () => ({ json: selected }),
  });
  const input = hook(page, "composer.input"), send = hook(page, "composer.send");
  await expect(footer(page)).toContainText("Codex");
  await input.fill("Keep this until I switch");
  catalog.resolve(models);
  const refresh = page.waitForResponse("**/api/bootstrap");
  await focusWindow(page);
  await (await refresh).finished();
  await input.press("Enter");
  await expect(input).toHaveValue("Keep this until I switch");
  await expect(send).toHaveAttribute("data-tb-state", "off");
  expect(socket.sent("trebell/turn/submit")).toHaveLength(0);
  expect(selections).toEqual([]);
  await button(page).click();
  await expect(input).toHaveValue("Keep this until I switch");
  await expect(send).toHaveAttribute("data-tb-state", "ready");
  await input.press("Enter");
  await expect.poll(() => socket.sent("trebell/turn/submit").map(m => [m.params.target.threadId, m.params.provider])).toEqual([["existing", native.provider]]);
  expect(selections).toHaveLength(1);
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
    await hook(page, hookName).click();
    await expect(hook(page, "dialog.classicSettings")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(hook(page, "dialog.classicSettings")).toHaveCount(0);
  }
  expect(writes).toEqual([]);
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
