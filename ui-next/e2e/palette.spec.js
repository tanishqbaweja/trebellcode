import { expect, test } from "@playwright/test";
import { agentStandIn, feedRecord, standInFeed, storedThread, WITH_FEED } from "./agent-stand-in.js";
import { hook } from "./helpers.js";
import { gate, NATIVE_CATALOG } from "./relay-bridge.js";

const project = (id, name, path) => ({ id, name, path, environmentId: null, effectiveSettings: { defaultPermissionMode: "supervised" } });
const projects = [project("parser", "Offset tools", "H:/work/parser"), project("docs", "Docs", "H:/work/parser-docs")];
const field = page => hook(page, "palette.field");
const input = page => hook(page, "composer.input");
const item = (page, name) => page.locator(`[data-tb="palette.item"][data-tb-command="${name}"]`);
const group = (page, name) => page.locator(`[data-tb="palette.group"][data-tb-group="${name}"]`);
const selected = page => page.locator('[data-tb="palette.item"][aria-selected="true"]');
const open = async page => {
  await page.keyboard.press("Control+k");
  await expect(field(page)).toBeFocused();
  await expect(hook(page, "palette")).toHaveAttribute("data-tb-state", "open");
};

// Use the real route, shell and composer. The test controls the agent socket and every project and model answer.
async function workspace(page, { home = false, models, answerProjects, settings = {}, extra = 0, turns = [] } = {}) {
  const now = Date.now();
  const feed = standInFeed([
    feedRecord("a", { title: "Fix the offsets", activityAtMs: now }),
    feedRecord("b", { title: "Release notes", project: { path: projects[1].path, environmentId: null }, section: { kind: "settled", name: null } }),
    ...Array.from({ length: extra }, (_, i) => feedRecord(`old-${i}`, { activityAtMs: now - (i + 2) * 60_000, title: `Index entry ${i}` })),
  ]);
  const change = (id, patch) => socket.frame("trebell/threads/changed", feed.change(id, patch));
  const socket = await agentStandIn(page, { features: [...WITH_FEED, "submit"], answer: (method, params) => {
    if (method === "trebell/threads/list") return feed.list(params);
    if (method === "trebell/turn/submit") return { submissionId: "pending" };
    if (method === "thread/resume" || method === "thread/read") return { thread: storedThread(params.threadId, { model: "gpt-5.6" }) };
    if (method === "thread/turns/list") return { data: turns, nextCursor: null };
    if (method === "thread/section/move") change(params.threadId, { section: { kind: params.sectionId?.toLowerCase() ?? "active", name: null } });
    return {};
  } });
  let reads = 0;
  await page.route(/\/api\/bootstrap$/, route => route.fulfill({ json: { agentRuntime: "native", agentRuntimeReady: true, providerReady: true } }));
  await page.route(/\/api\/settings$/, route => route.fulfill({ json: settings }));
  await page.route(/\/api\/thread-meta$/, route => route.fulfill({ json: {} }));
  await page.route(/\/api\/models(\?|$)/, async route => { if (models) await models.at(); await route.fulfill({ json: NATIVE_CATALOG }); });
  await page.route(/\/api\/projects$/, async route => {
    reads++;
    const answer = await answerProjects?.(reads);
    await route.fulfill(answer ?? { json: { projects } });
  });
  await page.goto(home ? "/next/" : "/next/thread/a");
  await expect(hook(page, "layout.shell")).toHaveAttribute("data-tb-connection", "ready");
  await expect(input(page)).toBeFocused();
  await expect(hook(page, "sidebar.row").first()).toBeVisible();
  await expect.poll(() => reads).toBe(1);
  return { socket, change, reads: () => reads };
}

test("PALETTE-OPEN-01: typing and a held Enter reach the first lazy list once, never a dismissed opening", async ({ page }) => {
  const chunk = gate();
  let loads = 0;
  await page.route(/\/next\/assets\/PaletteList-[^/]*\.js$/, async route => { loads++; await chunk.at(); await route.continue(); });
  const { socket } = await workspace(page);
  expect(loads).toBe(0);
  await input(page).fill("Keep this draft");
  await input(page).evaluate(el => el.setSelectionRange(2, 5));
  try {
    await page.keyboard.press("Control+k");
    await page.keyboard.type("new");
    await page.keyboard.press("Enter");
    await expect(field(page)).toHaveValue("new");
    await expect(hook(page, "palette")).toHaveAttribute("data-tb-state", "loading");
    await expect(hook(page, "palette")).toContainText("Loading");
    await page.keyboard.press("Escape");
    await expect(input(page)).toBeFocused();
    await expect(input(page)).toHaveValue("Keep this draft");
    expect(await input(page).evaluate(el => [el.selectionStart, el.selectionEnd])).toEqual([2, 5]);
    await page.keyboard.press("Control+k");
    await expect(field(page)).toHaveValue("");
    await page.keyboard.type("pin the thread");
    await page.keyboard.down("Enter");
    await page.keyboard.down("Enter");
    await expect.poll(() => loads).toBe(1);
  } finally { chunk.go(); }
  await expect(input(page)).toBeFocused();
  await page.keyboard.down("Enter");
  await page.keyboard.up("Enter");
  await expect(hook(page, "toast.undo")).toBeVisible();
  expect(socket.sent("thread/section/move").map(call => call.params.threadId)).toEqual(["a"]);
  expect(socket.sent("trebell/turn/submit")).toEqual([]);
  await expect(input(page)).toHaveValue("Keep this draft");
  await expect(hook(page, "thread")).toHaveAttribute("data-tb-thread-id", "a");
});

test("SIDEBAR-TOP-01, KEYS-LAYER-01: the button and remapped key share a modal that blocks the page", async ({ page }) => {
  await workspace(page, { settings: { keybindingRules: [{ command: "commandPalette", key: "Ctrl+Shift+K" }, { command: "newChat", key: "Ctrl+Alt+N" }] } });
  const jump = hook(page, "sidebar.jump");
  await expect(jump).toHaveAttribute("data-tb-shortcut", "commandPalette");
  await expect(jump).toContainText("Search or jump to");
  await expect(jump).toContainText("Ctrl+Shift+K");
  await jump.click();
  await expect(field(page)).toBeFocused();
  await expect(item(page, "newChat")).toContainText("Ctrl+Alt+N");
  for (const key of ["Control+b", "Control+Alt+n", "Control+Shift+s", "Control+,", "F6", "Tab"]) await page.keyboard.press(key);
  await expect(field(page)).toBeFocused();
  await expect(hook(page, "thread")).toBeVisible();
  await expect(hook(page, "layout.sidebar")).toBeVisible();
  await expect(hook(page, "modal.settings")).toHaveCount(0);
  await page.keyboard.press("Control+Shift+k");
  await expect(jump).toBeFocused();
  await page.keyboard.press("Control+Shift+k");
  await expect(field(page)).toBeFocused();
  await page.mouse.click(15, 15);
  await expect(jump).toBeFocused();
});

for (const home of [true, false]) test(`COMPOSER-SLASH-01: /palette while models load on ${home ? "Home" : "a thread"}`, async ({ page }) => {
  const models = gate();
  const { socket } = await workspace(page, { models, home });
  try {
    await models.reached;
    await input(page).fill("/palette");
    await expect(page.locator('[data-tb="composer.menu.item"][data-tb-command="palette"]')).toBeVisible();
    await page.keyboard.down("Enter");
    await page.keyboard.down("Enter");
    await page.keyboard.up("Enter");
    await expect(field(page)).toBeFocused();
    await expect(item(page, "newChat")).toBeVisible();
    await expect(item(page, "threadPin")).toHaveCount(home ? 0 : 1);
    await expect(item(page, "threadStop")).toHaveCount(0);
    await expect(item(page, "modelPicker")).toHaveCount(0);
    await expect(input(page)).toHaveValue("");
  } finally { models.go(); }
  await expect(item(page, "modelPicker")).toBeVisible();
  await item(page, "modelPicker").click();
  await expect(hook(page, "composer.model")).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(hook(page, "composer.model")).toBeFocused();
  expect(socket.sent("trebell/turn/submit")).toEqual([]);
});

test("PALETTE-LIST-01: grouped results, pages, feed changes, empty results and opening a thread", async ({ page }, info) => {
  const { change, reads } = await workspace(page, { home: true, extra: 60 });
  await open(page);
  const threads = group(page, "threads").getByRole("option");
  await expect(threads).toHaveCount(8);
  await expect(threads.first()).toContainText("Fix the offsets");
  await expect(threads.first()).toContainText("Offset tools");
  await expect(item(page, "newChat")).toHaveAttribute("aria-selected", "true");
  await expect(group(page, "projects").getByRole("option")).toHaveText(["New thread in Offset tools", "New thread in Docs"]);
  await page.screenshot({ path: info.outputPath("palette.png") });
  await field(page).fill("index entry");
  await expect(threads).toHaveCount(50);
  await page.keyboard.press("PageDown");
  expect(await threads.evaluateAll(items => items.findIndex(el => el.ariaSelected === "true"))).toBeGreaterThan(3);
  await expect(selected(page)).toBeInViewport();
  await page.keyboard.press("PageUp");
  await expect(threads.first()).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowDown");
  await expect(threads.nth(1)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowUp");
  await expect(threads.first()).toHaveAttribute("aria-selected", "true");
  await field(page).fill("parser-docs");
  await expect(threads).toHaveCount(0);
  await expect(selected(page)).toHaveAttribute("data-tb-project", "docs");
  await field(page).fill("zzz");
  await expect(hook(page, "palette.none")).toHaveText("Nothing matches");
  await field(page).fill("DOCS   polished");
  change("b", { title: "Polished notes" });
  await expect(threads).toHaveCount(1);
  await expect(selected(page)).toHaveAttribute("data-tb-thread-id", "b");
  expect(reads()).toBe(2);
  await page.keyboard.press("Enter");
  await expect(hook(page, "thread")).toHaveAttribute("data-tb-thread-id", "b");
  await expect(input(page)).toBeFocused();
});

test("PALETTE-RUN-01: a failed read offers Retry, a fresh project, General chat and the start screen folder picker", async ({ page }) => {
  const wait = gate();
  const { reads, socket } = await workspace(page, { answerProjects: async n => {
    if (n === 2) { await wait.at(); return { status: 503, json: { error: "Drive offline" } }; }
    if (n > 2) return { json: { projects: [project("new", "Manual", "H:/new"), ...projects] } };
  } });
  try {
    await open(page);
    await field(page).fill("Manual");
    await expect(group(page, "projects")).toContainText("Loading projects");
    await expect(hook(page, "palette.none")).toHaveCount(0);
  } finally { wait.go(); }
  await expect(hook(page, "palette.projectsFailed")).toContainText("Could not load the projects. Drive offline");
  await hook(page, "palette.retry").click();
  await expect(field(page)).toBeFocused();
  await expect(selected(page)).toHaveText("New thread in Manual");
  expect(reads()).toBe(3);
  await selected(page).click();
  await expect(hook(page, "start.projectPicker")).toContainText("Manual");
  await expect(input(page)).toBeFocused();
  await open(page);
  await item(page, "newGeneral").click();
  await expect(hook(page, "start.projectPicker")).toContainText("General chat");
  await expect(input(page)).toBeFocused();
  await open(page);
  await item(page, "openFolder").click();
  await expect(hook(page, "start").locator("form input")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(hook(page, "start.projectPicker")).toContainText("General chat");
  expect(reads()).toBe(5);
  expect(socket.sent("trebell/turn/submit")).toEqual([]);
});

test("SIDEBAR-SEARCH-01: Search threads reveals the sidebar, filters by project and title and restores folds", async ({ page }) => {
  const { reads, change } = await workspace(page);
  const search = hook(page, "sidebar.search");
  await page.keyboard.press("Control+b");
  await expect(hook(page, "layout.sidebar")).toBeHidden();
  await open(page);
  await item(page, "projectSearch").click();
  await expect(search).toBeFocused();
  await search.fill("parser");
  await expect(hook(page, "sidebar.noMatch")).toHaveText("No matching threads");
  await search.fill("doCs notes");
  await expect(hook(page, "sidebar.row")).toHaveAttribute("data-tb-thread-id", "b");
  change("b", { title: "No longer matches" });
  await expect(hook(page, "sidebar.noMatch")).toBeVisible();
  await input(page).focus();
  await page.keyboard.press("Control+Shift+f");
  await expect(search).toBeFocused();
  expect(await search.evaluate(el => el.value.slice(el.selectionStart, el.selectionEnd))).toBe("doCs notes");
  await page.keyboard.press("Escape");
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("");
  await expect(hook(page, "sidebar.row")).toHaveAttribute("data-tb-thread-id", "a");
  await search.fill("tools");
  await hook(page, "sidebar.searchClear").click();
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("");
  expect(reads()).toBe(2);
});

test("PALETTE-RUN-01: rename uses the header, Settings and Usage return focus, Back to classic goes to the root", async ({ page }) => {
  await workspace(page);
  await input(page).fill("Leave me here");
  await open(page);
  await item(page, "rename").click();
  await expect(hook(page, "header.titleEdit")).toBeFocused();
  await page.keyboard.press("Control+k");
  await expect(hook(page, "palette")).toHaveCount(0);
  await page.keyboard.press("Escape");
  for (const name of ["settings", "usage"]) {
    await input(page).focus();
    await input(page).evaluate(el => el.setSelectionRange(3, 3));
    await open(page);
    await item(page, name).click();
    await expect(hook(page, name === "settings" ? "modal.settings" : "dialog.classicSettings")).toHaveCount(1);
    await expect(hook(page, name === "settings" ? "settings.search" : "dialog.cancel")).toBeFocused();
    await page.keyboard.press("Control+k");
    await expect(hook(page, "palette")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(input(page)).toBeFocused();
    await expect(input(page)).toHaveValue("Leave me here");
    expect(await input(page).evaluate(el => el.selectionStart)).toBe(3);
  }
  await page.route(url => url.pathname === "/", route => route.fulfill({ contentType: "text/html", body: "<main></main>" }));
  await open(page);
  await item(page, "backToClassic").click();
  await expect(page).toHaveURL(/:\d+\/$/);
});

test("LAYOUT-FOCUS-01: paging through matches leaves the reading place alone", async ({ page }) => {
  const turns = Array.from({ length: 20 }, (_, i) => ({ id: `turn-${i}`, status: "completed", startedAtMs: Date.now() - i * 20_000,
    durationMs: 1000, itemsView: "full", items: [{ type: "userMessage", id: `message-${i}`, content: [{ type: "text", text: `Question ${i}` }] },
      { type: "agentMessage", id: `reply-${i}`, text: `Answer ${i}` }] }));
  await workspace(page, { turns, extra: 60 });
  const view = hook(page, "conv.scroller");
  await expect(hook(page, "turn.item").first()).toBeVisible();
  await view.hover();
  await page.mouse.wheel(0, -700);
  await expect.poll(() => view.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeGreaterThan(600);
  const top = await view.evaluate(el => el.scrollTop);
  await open(page);
  await field(page).fill("Index");
  await page.keyboard.press("PageDown");
  await page.keyboard.press("PageDown");
  await page.keyboard.press("Escape");
  await expect(input(page)).toBeFocused();
  expect(Math.abs(await view.evaluate(el => el.scrollTop) - top)).toBeLessThanOrEqual(1);
});

test("DESKTOP-BACK-01: the palette asks the window's bridge to keep the classic UI once", async ({ page }) => {
  await page.addInitScript(() => {
    window.classicCalls = 0;
    window.trebellDesktop = { ui: { useClassic: () => { window.classicCalls++; } } };
  });
  await workspace(page);
  await open(page);
  const back = item(page, "backToClassic");
  await expect(back).toHaveAttribute("data-tb-action", "backToClassic");
  await back.click();
  await expect.poll(() => page.evaluate(() => window.classicCalls)).toBe(1);
  await expect(input(page)).toBeFocused();
});

test("KEYS-RETURN-01: hiding the jump button never leaves focus on the page", async ({ page }) => {
  await workspace(page);
  await hook(page, "sidebar.jump").click();
  await item(page, "sidebarToggle").click();
  await expect(hook(page, "header.sidebarToggle")).toBeFocused();
});

test("KEYS-RETURN-01: opening a thread from the panel overlay gives its composer focus", async ({ page }) => {
  await workspace(page);
  await page.setViewportSize({ width: 760, height: 620 });
  await open(page);
  await item(page, "rightPanelToggle").click();
  await expect(hook(page, "panel.tab")).toBeFocused();
  await open(page);
  await field(page).fill("Release notes");
  await page.keyboard.press("Enter");
  await expect(hook(page, "thread")).toHaveAttribute("data-tb-thread-id", "b");
  await expect(input(page)).toBeFocused();
});

test("KEYS-LAYER-01: a held Escape closes the palette alone above a picker", async ({ page }) => {
  await workspace(page);
  await hook(page, "composer.model").click();
  await expect(hook(page, "composer.model")).toHaveAttribute("aria-expanded", "true");
  await open(page);
  await page.keyboard.down("Escape");
  await page.keyboard.down("Escape");
  await page.keyboard.up("Escape");
  await expect(hook(page, "palette")).toHaveCount(0);
  await expect(hook(page, "composer.model")).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator('[data-tb="composer.model.option"]:focus')).toHaveCount(1);
});

test("PALETTE-OPEN-01: live text and command availability continue behind the modal", async ({ page }) => {
  const { socket, change } = await workspace(page);
  await open(page);
  await expect(item(page, "threadStop")).toHaveCount(0);
  const turn = { id: "live", status: "inProgress", startedAtMs: Date.now(), items: [] };
  change("a", { run: "working" });
  socket.frame("turn/started", { threadId: "a", turn });
  const itemData = { type: "textSegment", id: "reply", phase: null, text: "", reply: null, superseded: null };
  socket.frame("item/started", { threadId: "a", turnId: turn.id, item: itemData, startedAtMs: turn.startedAtMs });
  socket.frame("item/agentMessage/delta", { threadId: "a", turnId: turn.id, itemId: "reply", offset: 0, delta: "Still streaming" });
  await expect(hook(page, "conv.scroller")).toContainText("Still streaming");
  await expect(field(page)).toBeFocused();
  await expect(hook(page, "turn.stop")).toBeVisible();
  await item(page, "threadStop").click();
  await expect.poll(() => socket.sent("turn/interrupt").map(x => x.params)).toEqual([{ threadId: "a", turnId: "live" }]);
});

test.describe("Palette handoffs", () => {
  async function coverThread(page, state = "overlay") {
    if (state === "overlay") await page.setViewportSize({ width: 760, height: 620 });
    await hook(page, "header.panelToggle").click();
    if (state === "maximized") await hook(page, "panel.maximize").click();
    await expect(hook(page, "layout.panel")).toHaveAttribute("data-tb-state", state);
    await open(page);
  }

  for (const state of ["overlay", "maximized"]) test(`PALETTE-RUN-01: Rename uncovers the header under the ${state} panel`, async ({ page }) => {
    await workspace(page);
    await coverThread(page, state);
    await item(page, "rename").click();
    await expect(hook(page, "header.titleEdit")).toBeFocused();
    await expect(hook(page, "layout.panel")).toHaveAttribute("data-tb-state", state === "overlay" ? "closed" : "docked");
    await page.keyboard.press("Escape");
    await expect(hook(page, "header.title")).toBeFocused();
  });

  test("KEYS-RETURN-01: reselecting the covered thread gives its existing composer focus", async ({ page }) => {
    await workspace(page);
    await input(page).fill("Keep the draft");
    await coverThread(page);
    await field(page).fill("Fix the offsets");
    await expect(selected(page)).toHaveAttribute("data-tb-thread-id", "a");
    await page.keyboard.press("Enter");
    await expect(hook(page, "layout.panel")).toHaveAttribute("data-tb-state", "closed");
    await expect(input(page)).toBeFocused();
    await expect(input(page)).toHaveValue("Keep the draft");
  });

  async function openRowMenu(page, id) {
    await page.locator(`[data-tb="sidebar.row"][data-tb-thread-id="${id}"]`).press("Shift+F10");
    await expect(hook(page, "sidebar.menu")).toHaveAttribute("data-tb-thread-id", id);
    await expect(hook(page, "sidebar.menu.item").first()).toBeFocused();
  }

  async function rowMenu(page) {
    await openRowMenu(page, "a");
    await page.keyboard.press("ArrowDown");
    const choice = hook(page, "sidebar.menu.item").nth(1);
    await expect(choice).toBeFocused();
    return choice;
  }

  test("PALETTE-RUN-01: cancelling keeps the row menu but keyboard navigation replaces it", async ({ page }) => {
    const { socket } = await workspace(page);
    const choice = await rowMenu(page);
    await open(page);
    await page.keyboard.press("Escape");
    await expect(choice).toBeFocused();
    await open(page);
    await page.keyboard.type("Release notes");
    await page.keyboard.press("Enter");
    await expect(hook(page, "thread")).toHaveAttribute("data-tb-thread-id", "b");
    await expect(hook(page, "sidebar.menu")).toHaveCount(0);
    await expect(input(page)).toBeFocused();
    expect(socket.sent("thread/section/move")).toEqual([]);
  });

  for (const layer of ["model picker", "row menu"]) test(`KEYS-LAYER-01: a press in the palette leaves the ${layer} alone on Escape`, async ({ page }) => {
    await workspace(page);
    if (layer === "model picker") await hook(page, "composer.model").click();
    const choice = layer === "model picker" ? hook(page, "composer.model.option").first() : await rowMenu(page);
    await expect(choice).toBeFocused();
    await open(page);
    await field(page).click();
    await page.keyboard.press("Escape");
    await expect(choice).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(choice).toHaveCount(0);
  });

  test("KEYS-LAYER-01: showing the panel replaces the model picker and lets Escape close the overlay", async ({ page }) => {
    await workspace(page);
    await page.setViewportSize({ width: 760, height: 620 });
    await hook(page, "composer.model").click();
    await expect(page.locator('[data-tb="composer.model.option"]:focus')).toHaveCount(1);
    await open(page);
    await item(page, "rightPanelToggle").click();
    await expect(hook(page, "layout.panel")).toHaveAttribute("data-tb-state", "overlay");
    await expect(hook(page, "panel.tab")).toBeFocused();
    await expect(hook(page, "composer.model")).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("Escape");
    await expect(hook(page, "layout.panel")).toBeHidden();
    await expect(hook(page, "header.panelToggle")).toBeFocused();
  });

  test("KEYS-RETURN-01: hiding the sidebar closes the row menu and sends Enter to the header", async ({ page }) => {
    const { socket } = await workspace(page, { extra: 1 });
    await openRowMenu(page, "old-0");
    await expect(hook(page, "sidebar.menu.item").first()).toHaveAttribute("data-tb-action", "pin");
    await open(page);
    await item(page, "sidebarToggle").click();
    await expect(hook(page, "layout.sidebar")).toBeHidden();
    await expect(hook(page, "sidebar.menu")).toHaveCount(0);
    await expect(hook(page, "header.sidebarToggle")).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(hook(page, "sidebar.hide")).toBeFocused();
    await expect(hook(page, "thread")).toHaveAttribute("data-tb-thread-id", "a");
    expect(socket.sent("thread/section/move")).toEqual([]);
  });

  test("COMPONENT-MENU-01: choosing a model replaces another thread's row menu", async ({ page }) => {
    const { socket } = await workspace(page, { extra: 1 });
    await openRowMenu(page, "old-0");
    await open(page);
    await item(page, "modelPicker").click();
    await expect(page.locator('[data-tb="composer.model.option"][aria-checked="true"]')).toBeFocused();
    await expect(hook(page, "sidebar.menu")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(hook(page, "composer.model")).toBeFocused();
    await expect(hook(page, "thread")).toHaveAttribute("data-tb-thread-id", "a");
    expect(socket.sent("thread/section/move")).toEqual([]);
  });

  test("PALETTE-LIST-01: Open a folder is unavailable during a Home send", async ({ page }) => {
    const { socket } = await workspace(page, { home: true });
    await input(page).fill("Wait for the new thread");
    await expect(hook(page, "composer.send")).toHaveAttribute("data-tb-state", "ready");
    await input(page).press("Enter");
    await expect(hook(page, "start.projectPicker")).toHaveAttribute("aria-disabled", "true");
    await open(page);
    await expect(item(page, "openFolder")).toHaveCount(0);
    await expect(item(page, "newChat")).toBeVisible();
    expect(socket.sent("trebell/turn/submit")).toHaveLength(1);
  });

  test("PALETTE-LIST-01: Open a folder returns when the outstanding folder dialog closes", async ({ page }) => {
    await page.addInitScript(() => {
      window.trebellDesktop = { pickDirectory: () => new Promise(resolve => { window.cancelPicker = () => resolve(null); }) };
    });
    await workspace(page, { home: true });
    await open(page);
    await item(page, "openFolder").click();
    await expect(hook(page, "start.projectPicker")).toHaveAttribute("aria-disabled", "true");
    await open(page);
    await expect(item(page, "openFolder")).toHaveCount(0);
    await page.evaluate(() => window.cancelPicker());
    await expect(item(page, "openFolder")).toBeVisible();
    await expect(field(page)).toBeFocused();
  });

  test("KEYS-RETURN-01: showing the sidebar hands focus from the header to Hide", async ({ page }) => {
    await workspace(page);
    await hook(page, "sidebar.hide").click();
    await expect(hook(page, "header.sidebarToggle")).toBeFocused();
    await open(page);
    await item(page, "sidebarToggle").click();
    await expect(hook(page, "layout.sidebar")).toBeVisible();
    await expect(hook(page, "sidebar.hide")).toBeFocused();
  });
});
