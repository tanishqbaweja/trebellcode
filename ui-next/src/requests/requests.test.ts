import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate as settle } from "node:timers/promises";
import { TimelineAdapter, type Transport } from "../adapter/timeline-adapter";
import { threadRowsSelector } from "../conversation/rows";
import type { FileSource, Uploader } from "../composer/attach";
import type { RpcServerRequest } from "../socket/agent-socket";
import { RequestInbox } from "./inbox";
import { approvalOf, questionsOf } from "./answers";
import { countWords } from "./form-sheet";
import { QuestionSheet, type ValidateFiles } from "./question-sheet";
import { ANSWERED_REQUESTS } from "../socket/agent-socket";
import { createTrebellStore } from "../store/store";

const approval = { id: "agent-14", method: "item/tool/requestApproval", params: { threadId: "east", command: "npm test" } };

function windowStore(transport?: Transport) {
  const store = createTrebellStore();
  const adapter = new TimelineAdapter({ store, transport: transport ?? { request: async () => ({}) }, newestTurnsOnOpen: !!transport });
  adapter.connected(["timeline"]);
  return { store, adapter };
}

test("REQUEST-METHODS-01: the three person requests and the window's tool calls have answers on this agent socket", () => {
  assert.deepEqual(ANSWERED_REQUESTS, ["item/tool/requestApproval", "item/tool/requestUserInput", "mcpServer/elicitation/request", "item/tool/call"]);
});

// The server works out what a card shows (tests/approval-card.test.mjs); the window takes it as it comes.
test("REQUEST-APPROVAL-01: a card has the command, its parts, the files with their lines and the access as the server sent them, and works out nothing of its own", () => {
  const script = "echo first\necho second\n", parts = ["rm ", { hidden: "right-to-left override", code: "U+202E" }, "x"];
  const plain = approvalOf({ command: script }), marked = approvalOf({ command: "rm [U+202E right-to-left override]x", trebellCommand: parts, trebellAccess: ["Use the network"] });
  assert.deepEqual([plain?.command, plain?.parts, plain?.access, plain?.files], [script, [script], [], []]);
  assert.deepEqual([marked?.parts, marked?.access], [parts, ["Use the network"]]);
  assert.equal(approvalOf({ toolCall: { kind: "execute", rawInput: { command: "npm test" } } })?.command, "");
  const file = { path: "a.ts", kind: "update", movePath: null, added: 1, removed: 0, lines: ["+x"], more: 3 };
  assert.deepEqual(approvalOf({ trebellFileChanges: [file, { path: ".env", kind: "update", secret: true }, {}] })?.files, [
    { ...file, movePath: "", secret: false }, { path: ".env", kind: "update", movePath: "", secret: true, added: 0, removed: 0, lines: [], more: 0 },
  ]);
});

test("REQUEST-APPROVAL-01: a card names the host before the words about it, says how many files it leaves out, and links only a page of the web", () => {
  const network = approvalOf({ networkApprovalContext: { host: "registry.npmjs.org", protocol: "https" }, reason: "To install a package", command: "npm ci" });
  assert.deepEqual([network?.title, network?.reason, network?.command], ["Network access needs approval", "registry.npmjs.org\nTo install a package", "npm ci"]);
  const change = approvalOf({ trebellFileChanges: [{ path: "a.ts" }, { path: "b.ts", movePath: "c.ts" }], trebellFileChangesMore: 41, toolCall: { kind: "edit" } });
  assert.deepEqual([change?.files.map(file => [file.path, file.movePath]), change?.moreFiles], [[["a.ts", ""], ["b.ts", "c.ts"]], 41]);
  const page = (trebellLink: string) => approvalOf({ trebellTitle: "docs asks you to open a page", reason: "Sign in", trebellLink, approvalOptions: [{ decision: "accept", label: "I have done it" }] });
  assert.deepEqual([page("https://example.com/sign-in?x=1")?.link, page("https://example.com/sign-in?x=1")?.reason], ["https://example.com/sign-in?x=1", "Sign in"]);
  for (const other of ["javascript:alert(1)", "file:///C:/Windows", "https://"]) assert.deepEqual([page(other)?.link, page(other)?.reason], [null, "Sign in\n" + other], other);
});

test("REQUEST-APPROVAL-01, LEDGER-REQ-64: a card is titled by the harness's own words, else by what it asks, names the files a change touches, and offers the harness's choices or else Deny, a session's Allow in its scope and Allow once", () => {
  const titled = (params: Record<string, unknown>) => {
    const card = approvalOf(params);
    assert.ok(card);
    return { title: card.title, reason: card.reason, command: card.command, files: card.files.map(file => [file.path, file.movePath].filter(Boolean).join(" to ")) };
  };
  assert.deepEqual(titled({ command: "npm test", reason: "Run the parser tests" }), { title: "Command needs approval", reason: "Run the parser tests", command: "npm test", files: [] });
  const changes = [{ path: "src/one.mjs" }, { path: "src/old.mjs", movePath: "src/new.mjs" }];
  assert.deepEqual(titled({ trebellFileChanges: changes }), { title: "File changes need approval", reason: "", command: "", files: ["src/one.mjs", "src/old.mjs to src/new.mjs"] });
  for (const kind of ["write", "edit"]) assert.equal(titled({ toolCall: { kind }, reason: "Edit the parser" }).title, "File changes need approval");
  assert.deepEqual(titled({ networkApprovalContext: { host: "registry.npmjs.org", protocol: "https" } }), { title: "Network access needs approval", reason: "registry.npmjs.org", command: "", files: [] });
  assert.equal(titled({ trebellTitle: "Read a file outside the project", networkApprovalContext: { host: "example.com" } }).title, "Read a file outside the project");
  const labels = (params: Record<string, unknown>) => approvalOf(params)?.options.map(option => [option.decision, option.label]);
  assert.deepEqual(labels({}), [["decline", "Deny"], ["acceptForSession", "Allow session"], ["accept", "Allow once"]]);
  assert.equal(labels({ trebellSessionScope: "command" })?.[1]?.[1], "Allow commands this session");
  assert.equal(labels({ trebellSessionScope: "fileChange" })?.[1]?.[1], "Allow edits this session");
  const own = [{ label: "Not now", decision: "decline" }, { label: "Run it once", decision: "accept" }, { label: "Run commands like this", decision: "acceptForSession", warning: "Every matching command runs without asking." }];
  assert.deepEqual(labels({ approvalOptions: own, trebellSessionScope: "command" }), own.map(({ decision, label }) => [decision, label]));
  assert.equal(approvalOf({ approvalOptions: own })?.options[2]?.warning, "Every matching command runs without asking.");
});

test("a resolution names the request in its own thread, not another thread's pending approval", () => {
  const { store, adapter } = windowStore();
  assert.equal(adapter.serverRequest(approval), true);
  const resolve = (threadId: string) => adapter.receive({ method: "serverRequest/resolved", params: { requestId: approval.id, threadId } });
  resolve("west");
  assert.equal(store.getState().requests.byId[approval.id]?.threadId, "east");
  resolve("east");
  assert.deepEqual(store.getState().requests.byId, {});
});

function inboxFor(validate?: ValidateFiles, transport?: Transport) {
  const { store, adapter } = windowStore(transport);
  const replies: { request: RpcServerRequest; result: unknown }[] = [];
  const refused: { request: RpcServerRequest; code: number; message: string }[] = [];
  let writable = true;
  const inbox = new RequestInbox(store, adapter, {
    answer(request, result) {
      if (!writable) return false;
      replies.push({ request, result });
      return true;
    },
    refuse(request, code, message) {
      refused.push({ request, code, message });
      return true;
    },
  }, validate);
  const cards = (threadId = "east") => store.getState().requestCards[threadId] ?? [];
  const session = (id = approval.id) => {
    const card = cards().find(card => card.id === id);
    assert.ok(card?.state === "waiting");
    return card.session;
  };
  const drop = () => {
    inbox.dropped();
    adapter.dropped();
    adapter.connected(["timeline"]);
  };
  return { store, adapter, replies, refused, inbox, cards, session, drop, writable: (value: boolean) => { writable = value; } };
}

const submit = { id: "ask", method: "item/tool/requestUserInput", params: { threadId: "east", questions: [{ id: "q", question: "Which file?" }] } };

test("only the socket's original request object can take the answer, once, even for two windows with the same ids", async () => {
  const first = inboxFor(), second = inboxFor();
  first.inbox.receive(approval);
  second.inbox.receive({ ...approval });
  const card = first.session();
  first.inbox.receive({ ...approval });
  assert.equal(first.cards().length, 1);
  await Promise.all([card.answer({ decision: "acceptForSession" }), card.answer({ decision: "decline" })]);
  first.inbox.receive({ ...approval });
  first.adapter.receive({ method: "serverRequest/resolved", params: { requestId: approval.id, threadId: "east" } });
  assert.equal(first.replies.length, 1);
  assert.equal(first.replies[0]?.request, approval);
  assert.deepEqual(first.replies[0]?.result, { decision: "acceptForSession" });
  assert.equal(first.cards()[0]?.state, "answered");
  assert.deepEqual(first.store.getState().requests.byId, {});
  assert.equal(second.cards()[0]?.state, "waiting");
  assert.deepEqual(second.replies, []);
  assert.equal(first.inbox.receive({ ...approval, method: "item/tool/call" }), false);
  assert.equal(first.inbox.receive({ ...approval, method: "applyPatchApproval" }), false);
});

test("a lost reply waits for a fresh delivery and a fresh press. A changed command with the same id cannot inherit it", async () => {
  const { session, cards, drop, replies, writable, inbox } = inboxFor();
  inbox.receive(approval);
  const old = session();
  writable(false);
  await old.answer({ decision: "accept" });
  assert.deepEqual(old.sending.getState().retry?.press, { decision: "accept" });
  writable(true);
  drop();
  await old.answer({ decision: "accept" });
  assert.deepEqual([...replies], []);
  const fresh = { ...approval };
  inbox.receive(fresh);
  inbox.firstAnswer();
  assert.equal(session(), old);
  assert.equal(cards().length, 1);
  await session().answer(old.sending.getState().retry!.press);
  assert.equal(replies[0]?.request, fresh);
  assert.equal(replies.length, 1);
  const second = { ...approval, id: "next" };
  inbox.receive(second);
  const other = session("next");
  drop();
  inbox.receive({ ...second, params: { ...approval.params, command: "npm run build" } });
  inbox.firstAnswer();
  await other.answer({ decision: "accept" });
  assert.notEqual(session("next"), other);
  assert.equal(replies.length, 1);
  assert.equal(cards().length, 2);
});

test("only offered decisions go out. A withdrawal closes the card even before the initial read finishes", async () => {
  const { inbox, session, adapter, cards, replies } = inboxFor();
  adapter.showThread("east");
  inbox.receive({ ...approval, params: { ...approval.params, approvalOptions: [{ label: "Reject", decision: "reject-once" }] } });
  const ticket = session();
  await ticket.answer({ decision: "accept" });
  adapter.receive({ method: "serverRequest/resolved", params: { requestId: approval.id, threadId: "east" } });
  await ticket.answer({ decision: "reject-once" });
  assert.equal(cards()[0]?.state, "settled");
  assert.deepEqual([...replies], []);
});

test("a form handed over on initialized is refused once and leaves no pending request", () => {
  const { inbox, drop, cards, refused, store } = inboxFor();
  drop();
  const form = { id: "tracker", method: "mcpServer/elicitation/request", params: { threadId: "west", serverName: "tracker", message: "Board?", requestedSchema: {} } };
  inbox.receive(form);
  inbox.receive({ ...form });
  inbox.firstAnswer();
  assert.deepEqual(refused, [{ request: form, code: -32601, message: "The new UI of Trebell Code cannot show forms yet, so this form was not filled in." }]);
  assert.deepEqual(store.getState().requests.byId, {});
  assert.equal(cards("west")[0]?.state, "refused");
  assert.equal(cards().length, 0);
});

test("drafts survive leaving the thread, are private to their question and never invalidate the timeline selector", async () => {
  const { store, inbox, session, replies } = inboxFor();
  inbox.receive(submit);
  const rows = threadRowsSelector("east");
  const held = rows(store.getState());
  assert.equal(held.length, 1);
  const ticket = session("ask");
  const sheet = ticket.sheet!;
  await ticket.answer("submit");
  assert.deepEqual([...replies], []);
  sheet.write(sheet.questions[0]!, "notes.md");
  inbox.receive({ ...submit, id: "hidden", params: { ...submit.params, threadId: "west" } });
  assert.equal(rows(store.getState()), held);
  const next = threadRowsSelector("east")(store.getState())[0];
  assert.ok(next?.kind === "request" && next.card.state === "waiting");
  assert.equal(next.card.session.sheet, sheet);
  await Promise.all([ticket.answer("submit"), ticket.answer("cancel")]);
  assert.deepEqual(replies.map(reply => reply.result), [{ answers: { q: { answers: ["notes.md"] } } }]);
});

const file = (name: string, size = 12): FileSource => ({ name, size, type: "text/plain", folder: false, read: async () => "ZmlsZQ==" });
const upload: Uploader = {
  blob: async ({ name }) => ({ name, path: `H:/docs/${name}`, size: 12, mime: "text/plain" }),
  text: async () => { throw new Error("No paste expected"); },
};

test("question file setup holds Submit immediately, respects a close and cannot replace words typed while files load", async () => {
  const prompt = questionsOf({ questions: [{ id: "a", question: "Files?" }, { id: "b", question: "Other?" }] });
  assert.ok(prompt?.kind === "question");
  const [a, b] = prompt.questions;
  assert.ok(a && b);
  const calls: string[] = [];
  const files = { ...upload, blob: async (...args: Parameters<Uploader["blob"]>) => {
    calls.push(args[0].name);
    return upload.blob(...args);
  } };
  const closed = new QuestionSheet(prompt.questions, files);
  const late = closed.attach(a, [file("lost.md")]);
  assert.equal(closed.uploading, true);
  closed.close();
  await late;
  assert.deepEqual(calls, []);
  const sheet = new QuestionSheet(prompt.questions, files);
  sheet.write(a, "Before");
  const first = sheet.attach(a, [file("a.md")]);
  const second = sheet.attach(b, [file("b.md")]);
  sheet.write(a, "After");
  assert.equal(sheet.uploading, true);
  await Promise.all([first, second]);
  assert.equal(sheet.uploading, false);
  assert.deepEqual(calls, ["a.md", "b.md"]);
  assert.deepEqual(sheet.parts.getState().map(part => [part.draft.text, part.draft.files.map(f => f.name)]), [["After", ["a.md"]], ["", ["b.md"]]]);
});

test("removing an earlier question attachment or finishing its upload keeps a later picker error", async () => {
  const prompt = questionsOf({ questions: [{ id: "a", question: "Which file?" }] });
  assert.ok(prompt?.kind === "question");
  const q = prompt.questions[0]!;
  let release!: () => void, uploading!: () => void;
  const held = new Promise<void>(resolve => { release = resolve; });
  const started = new Promise<void>(resolve => { uploading = resolve; });
  const sheet = new QuestionSheet(prompt.questions, { ...upload, blob: async (...args) => {
    uploading();
    await held;
    return upload.blob(...args);
  } });
  const draft = () => sheet.parts.getState()[0]!.draft;
  const first = sheet.attach(q, [file("first.md")]);
  await started;
  sheet.pickerFailed(q, new Error("Picker unavailable"));
  release();
  await first;
  assert.equal(draft().files[0]!.state, "attached");
  assert.equal(draft().note?.lines[0]?.reason, "Picker unavailable");
  sheet.pickerFailed(q, new Error("Picker still unavailable"));
  sheet.remove(q, draft().files[0]!.id);
  assert.equal(sheet.count, 0);
  assert.equal(draft().note?.lines[0]?.reason, "Picker still unavailable");
  await sheet.attach(q, [file("retry.md")]);
  assert.equal(draft().files[0]!.name, "retry.md");
  assert.equal(draft().note, null);
});

test("browser and picker files are checked and answered in the asking thread's environment, one copy per answer", async t => {
  const { inbox, session, replies, adapter } = inboxFor();
  const checks: unknown[] = [];
  const local = "H:/docs/data.txt";
  const remote = ["/lab/uploads/one.txt", "/lab/uploads/two.txt"];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const { paths, environmentId } = JSON.parse(String(init.body));
    if (url === "/api/attachments/blob") return Response.json({ path: local });
    if (url === "/api/attachments/import" && !environmentId) return Response.json({ files: [{ path: local }] });
    checks.push([url, environmentId, paths]);
    return Response.json({ files: remote.map(path => ({ path })) });
  });
  adapter.receive({ method: "trebell/threads/changed", params: { seq: 1, threads: [
    { id: "east", harness: "opencode", project: { environmentId: "lab" }, seq: 1 },
    { id: "west", harness: "native", project: { environmentId: "other" }, seq: 1 },
  ] } });
  inbox.receive({ ...submit, params: { threadId: "east", questions: [{ id: "browser", question: "Input?" }, { id: "picker", question: "Example?" }] } });
  const ticket = session("ask"), sheet = ticket.sheet!;
  await sheet.attach(sheet.questions[0]!, [file("data.txt")]);
  await sheet.attach(sheet.questions[1]!, [local]);
  adapter.showThread("west");
  await ticket.answer("submit");
  assert.deepEqual(checks, [["/api/attachments/import", "lab", [local, local]], ["/api/attachments/validate", "lab", remote]]);
  assert.deepEqual(replies.map(reply => reply.result), [{ answers: {
    browser: { answers: [`Attached files:\n- ${remote[0]}`] }, picker: { answers: [`Attached files:\n- ${remote[1]}`] },
  } }]);
});

test("a missing copy keeps the attachment for a retry and never sends a local path to the other host", async t => {
  const { inbox, session, replies, adapter } = inboxFor();
  const local = "H:/docs/data.txt", path = "/lab/uploads/data.txt";
  const validated: unknown[] = [];
  let failed = true;
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    if (url === "/api/attachments/blob") return Response.json({ path: local });
    if (url === "/api/attachments/import") return Response.json({ files: [failed ? {} : { path }] });
    validated.push(JSON.parse(String(init.body)));
    return Response.json({ files: [{ path }] });
  });
  adapter.receive({ method: "trebell/threads/changed", params: { seq: 1, threads: [{ id: "east", harness: "opencode", project: { environmentId: "lab" }, seq: 1 }] } });
  inbox.receive(submit);
  const ticket = session("ask"), sheet = ticket.sheet!;
  await sheet.attach(sheet.questions[0]!, [file("data.txt")]);
  await ticket.answer("submit");
  assert.deepEqual([...validated], []);
  assert.equal(replies.length, 0);
  assert.equal(sheet.count, 1);
  assert.equal(ticket.sending.getState().retry?.press, "submit");
  failed = false;
  await ticket.answer("submit");
  assert.deepEqual(validated, [{ paths: [path], environmentId: "lab" }]);
  assert.deepEqual(replies.map(reply => reply.result), [{ answers: { q: { answers: [`Attached files:\n- ${path}`] } } }]);
});

test("an interrupted environment import cannot validate or answer a redelivered question", async t => {
  const { inbox, session, adapter, drop, replies } = inboxFor();
  const calls: string[] = [];
  let release!: (response: Response) => void;
  const copy = new Promise<Response>(resolve => { release = resolve; });
  t.mock.method(globalThis, "fetch", async (url: string) => {
    calls.push(url);
    if (url === "/api/attachments/blob") return Response.json({ path: "H:/docs/data.txt" });
    return copy;
  });
  adapter.receive({ method: "trebell/threads/changed", params: { seq: 1, threads: [{ id: "east", harness: "opencode", project: { environmentId: "lab" }, seq: 1 }] } });
  inbox.receive(submit);
  const ticket = session("ask"), sheet = ticket.sheet!;
  await sheet.attach(sheet.questions[0]!, [file("data.txt")]);
  const sent = ticket.answer("submit");
  drop();
  inbox.receive({ ...submit });
  inbox.firstAnswer();
  release(Response.json({ files: [{ path: "/lab/uploads/stale.txt" }] }));
  await sent;
  assert.deepEqual(calls, ["/api/attachments/blob", "/api/attachments/import"]);
  assert.equal(session("ask"), ticket);
  assert.equal(ticket.sending.getState().retry?.press, "submit");
  assert.deepEqual(replies, []);
});

test("the 100 files are shared across questions, oversize files are named and a removal takes only its own file", async () => {
  const prompt = questionsOf({ questions: [{ id: "a", question: "Files?" }, { id: "b", question: "Other files?" }, { id: "c", question: "Other?", allowCustomAnswer: false, options: [{ label: "No" }] }] });
  assert.ok(prompt?.kind === "question");
  const sheet = new QuestionSheet(prompt.questions, upload);
  const a = sheet.questions[0]!, b = sheet.questions[1]!, c = sheet.questions[2]!;
  await sheet.attach(a, [file("big.md", 51 * 1024 * 1024), file("small.md")]);
  const small = sheet.parts.getState()[0]!.draft;
  assert.equal(small.note?.lines[0]?.values?.["name"], "big.md");
  assert.equal(small.files.length, 1);
  await sheet.attach(b, Array.from({ length: 101 }, (_, n) => file(`${n}.md`)));
  assert.equal(sheet.count, 100);
  sheet.remove(b, sheet.parts.getState()[1]!.draft.files[0]!.id);
  assert.equal(sheet.count, 99);
  assert.equal(sheet.parts.getState()[0]!.draft, small);
  await sheet.attach(c, [file("not allowed.md")]);
  sheet.write(c, "not allowed");
  assert.equal(sheet.count, 99);
  assert.equal(sheet.complete, false);
  sheet.choose(c, "No");
  assert.equal(sheet.complete, true);
  const result = await sheet.result(async paths => {
    assert.equal(paths.length, 99);
    return new Map();
  }, null, new AbortController().signal);
  assert.deepEqual(result.answers.a, { answers: ["Attached files:\n- H:/docs/small.md"] });
  assert.deepEqual(result.answers.c, { answers: ["No"] });
});

const thread = { id: "east", runtime: "native", status: { type: "active" } };
const write = { type: "dynamicToolCall", id: "write", tool: "write_file", namespace: "trebell_workspace", status: "inProgress", awaitingApproval: true };
const writeRequest = { ...approval, params: { threadId: "east", reason: "Write notes", toolCall: { toolCallId: write.id, kind: "write" } } };

test("an approval on initialized waits for the resumed turn, not the one cached at disconnect", async () => {
  const before = { id: "before", status: "inProgress", items: [{ type: "agentMessage", id: "old", text: "Previous" }] };
  const live = { id: "live", status: "inProgress", items: [write, { ...write, id: "later", awaitingApproval: false }] };
  let current = false;
  const { adapter, store, inbox, cards, drop, session } = inboxFor(undefined, { request: async method => {
    if (method === "thread/resume") return { thread, liveTurn: current ? live : before };
    return { data: current ? [live, { ...before, status: "completed" }] : [before], nextCursor: null };
  } });
  adapter.openThread("east");
  await settle();
  const rows = threadRowsSelector("east");
  const cached = rows(store.getState()).at(-1);
  assert.ok(cached?.kind === "text" && cached.turnId === "before");
  current = true;
  drop();
  assert.equal(store.getState().sync.byThread.east, "reading");
  inbox.receive(writeRequest);
  inbox.firstAnswer();
  const provisional = cards()[0]?.turnId;
  await settle();
  assert.equal(store.getState().sync.byThread.east, "current");
  assert.deepEqual(rows(store.getState()).slice(-3).map(row => [row.kind, "turnId" in row ? row.turnId : null]), [["step", "live"], ["request", "live"], ["step", "live"]]);
  assert.equal(provisional, null);
  await session().answer({ decision: "accept" });
  assert.equal(cards()[0]?.turnId, "live");
});

test("a write answered during reconnect can finish before the resume brings back its step", async () => {
  const before = { id: "before", status: "inProgress", items: [] };
  const done = { id: "done", status: "completed", items: [{ ...write, status: "completed", awaitingApproval: false }] };
  let reconnect = false;
  const { adapter, inbox, cards, drop, session } = inboxFor(undefined, { request: async method => {
    if (method === "thread/resume") return { thread, liveTurn: reconnect ? null : before };
    return { data: reconnect ? [done, { ...before, status: "completed" }] : [before], nextCursor: null };
  } });
  adapter.openThread("east");
  await settle();
  reconnect = true;
  drop();
  inbox.receive(writeRequest);
  await session().answer({ decision: "accept" });
  await settle();
  adapter.receive({ method: "turn/started", params: { threadId: "east", turn: { ...before, id: "next" } } });
  assert.deepEqual(cards().map(card => [card.state, card.turnId, card.after]), [["answered", "done", "write"]]);
});

test("forms keep the held step at the time they arrived, not a later turn in the same batch", async () => {
  const { adapter, inbox, cards, store } = inboxFor(undefined, { request: async method => method === "thread/resume" ? { thread, liveTurn: null } : { data: [], nextCursor: null } });
  const send = (method: string, params: object) => adapter.receive({ method, params: { threadId: "east", ...params } });
  const form = (id: string) => inbox.receive({ id, method: "mcpServer/elicitation/request", params: { threadId: "east", serverName: "tracker" } });
  adapter.openThread("east");
  form("idle");
  for (const id of ["first", "second"]) {
    const turn = { id, status: "inProgress", items: [{ ...write, id: `step-${id}` }] };
    send("turn/started", { turn });
    form(id);
    send("turn/completed", { turn: { ...turn, status: "completed" } });
  }
  await settle();
  assert.deepEqual(cards().map(card => [card.id, card.turnId, card.after]), [["idle", null, null], ["first", "first", "step-first"], ["second", "second", "step-second"]]);
  // A turn with no final reply still ends with its end line, after the warning (CONV-ERROR-01).
  const rows = threadRowsSelector("east")(store.getState());
  assert.deepEqual(rows.map(row => [row.kind, "turnId" in row ? row.turnId : null]), [
    ["turnLine", "first"], ["request", "first"], ["end", "first"],
    ["turnLine", "second"], ["request", "second"], ["end", "second"],
    ["request", null],
  ]);
});

test("a form and a write answered before the history read ends keep their held step through the next turn", async () => {
  let release!: (page: unknown) => void;
  const page = new Promise(resolve => { release = resolve; });
  const { store, adapter, inbox, session, cards, refused, replies } = inboxFor(undefined, {
    request: async method => method === "thread/resume" ? { thread, liveTurn: null } : page,
  });
  const send = (method: string, params: object) => adapter.receive({ method, params: { threadId: "east", ...params } });
  const first = { id: "first", status: "inProgress", items: [] };
  adapter.openThread("east");
  await settle();
  assert.equal(store.getState().sync.byThread.east, "reading");
  send("turn/started", { turn: first });
  send("item/started", { turnId: first.id, item: write });
  inbox.receive({ id: "form", method: "mcpServer/elicitation/request", params: { threadId: "east", serverName: "tracker" } });
  inbox.receive(writeRequest);
  await session().answer({ decision: "accept" });
  assert.equal(refused[0]?.code, -32601);
  assert.equal(replies.length, 1);
  const rows = threadRowsSelector("east");
  assert.deepEqual(rows(store.getState()).map(row => row.kind), ["request", "request"]);
  release({ data: [{ ...first, items: [write] }], nextCursor: null });
  await settle();
  send("turn/completed", { turn: { ...first, status: "completed", items: [{ ...write, status: "completed", awaitingApproval: false }, { type: "agentMessage", id: "done", text: "Finished" }] } });
  send("turn/started", { turn: { id: "next", status: "inProgress", items: [] } });
  assert.deepEqual(rows(store.getState()).map(row => [row.kind, "turnId" in row ? row.turnId : null]), [["turnLine", "first"], ["request", "first"], ["request", "first"], ["text", "first"], ["turnLine", "next"]]);
  assert.deepEqual(cards().map(card => [card.state, card.after]), [["refused", "write"], ["answered", "write"]]);
});

test("a card while the first read waits gets its step when it comes, and keeps that place through folding", async () => {
  const { inbox, session, adapter, store } = inboxFor();
  const select = threadRowsSelector("east");
  const call = { type: "dynamicToolCall", id: "call", tool: "write_file", namespace: "trebell_workspace", status: "inProgress", awaitingApproval: true };
  const later = { ...call, id: "later", awaitingApproval: false };
  const turn = { id: "turn", status: "inProgress", items: [call, later] };
  inbox.receive({ ...approval, params: { ...approval.params, toolCall: { toolCallId: "call" } } });
  const first = select(store.getState())[0];
  assert.equal(first?.kind, "request");
  adapter.receive({ method: "turn/started", params: { threadId: "east", turn } });
  const rows = select(store.getState());
  assert.deepEqual(rows.map(row => row.kind), ["turnLine", "step", "request", "step"]);
  assert.equal(rows[2]?.key, first?.key);
  await session().answer({ decision: "accept" });
  adapter.receive({ method: "turn/completed", params: { threadId: "east", turn: { ...turn, status: "completed", items: [call, later].map(item => ({ ...item, status: "completed", awaitingApproval: false })) } } });
  const folded = select(store.getState()).find(row => row.kind === "request");
  assert.ok(folded?.kind === "request" && folded.card.state === "answered");
  assert.equal(folded.turnId, "turn");
  assert.equal(folded.key, first?.key);
});

const board = { type: "string", title: "Board", enum: ["review", "ship"], default: "review" };
const boardSchema = { type: "object", properties: { board }, required: ["board"] };
const formRequest = (id: string, extra: Record<string, unknown> = {}) => ({
  id, method: "mcpServer/elicitation/request",
  params: { threadId: "east", serverName: "Tracker", message: "Choose a board.", requestedSchema: boardSchema, ...extra },
});

test("REQUEST-FORM-01: accept carries only requested values, and only ACP omits content on decline and cancel", async () => {
  for (const source of ["native", "claude", "acp"]) {
    const { inbox, session, replies, refused, cards, store } = inboxFor();
    for (const press of ["submit", "decline", "cancel"] as const) {
      const request = formRequest(press, { ...(source === "native" ? {} : { mode: "form" }), _meta: { trebell_source: source } });
      inbox.receive(request);
      const ticket = session(press);
      assert.equal(ticket.prompt.kind, "form");
      assert.equal(store.getState().requests.byId[press]?.threadId, "east");
      ticket.form!.write("notRequested", "private-note");
      await Promise.all([ticket.answer(press), ticket.answer("submit")]);
      assert.equal(replies.at(-1)?.request, request);
      assert.deepEqual(replies.at(-1)?.result, press === "submit"
        ? { action: "accept", content: { board: "review" }, _meta: null }
        : { action: press, ...(source === "acp" ? {} : { content: null }), _meta: null });
    }
    assert.equal(replies.length, 3);
    assert.deepEqual(refused, []);
    assert.deepEqual(store.getState().requests.byId, {});
    assert.deepEqual(cards().map(card => card.state === "answered" && card.line), ["Answered", "Declined", "Cancelled"]);
    assert.doesNotMatch(JSON.stringify(cards()), /private-note|review/);
  }
});

test("REQUEST-FORM-01: a form reads as it was asked: choices of one name are told apart, a list and the field for another answer are one question, a wanted number of choices is said, and a yes or no may stay unanswered", async () => {
  const { inbox, session, replies } = inboxFor(), string = { type: "string" };
  const properties = {
    server: { type: "string", title: "Server", oneOf: [{ const: "eu-1", title: "Production" }, { const: "us-1", title: "Production" }, { const: "test", title: "Staging" }] },
    server_other: { type: "string", title: "Another server", description: "Its address" },
    checks: { type: "array", title: "Checks", minItems: 2, items: { enum: ["types", "lint", "tests"] } }, checksCustom: string, notes: string,
    dry: { type: "boolean", title: "Dry run" }, notify: { type: "boolean", title: "Notify", default: true },
  };
  inbox.receive(formRequest("asked", { requestedSchema: { type: "object", properties, required: ["checks"] } }));
  const ticket = session("asked"), form = ticket.form!, field = (id: string) => form.fields.find(entry => entry.id === id)!;
  assert.deepEqual(form.fields.map(entry => [entry.id, entry.own?.id]), [["server", "server_other"], ["checks", "checksCustom"], ["notes", undefined], ["dry", undefined], ["notify", undefined]]);
  assert.deepEqual(field("server").options.map(option => option.label), ["Production (eu-1)", "Production (us-1)", "Staging"]);
  assert.deepEqual([countWords(field("checks")), countWords(field("server")), countWords({ type: "multiselect", max: 1, options: [1, 2, 3] }), countWords({ type: "multiselect", min: 2, max: 2, options: [1, 2, 3] }), countWords({ type: "multiselect", min: 2, max: 3, options: [1, 2, 3, 4] }), countWords({ type: "multiselect", min: 1, options: [1, 2] })],
    ["Choose at least 2", "", "Choose at most 1", "Choose 2", "Choose 2 to 3", ""]);
  // Only an untouched yes or no without a default stays out of the answer, also once it was picked and taken back.
  assert.deepEqual([field("dry").options.map(option => option.label), field("notify").options], [["Yes", "No"], []]);
  form.write("server_other", "db.example.com"); form.write("checks", ["types", "tests"]); form.write("dry", false); form.write("dry", "");
  await ticket.answer("submit");
  assert.deepEqual(replies.at(-1)?.result, { action: "accept", content: { server_other: "db.example.com", checks: ["types", "tests"], notify: true }, _meta: null });
  // A field that only looks alike, or that must be filled in, is a question of its own.
  inbox.receive(formRequest("apart", { requestedSchema: { type: "object", required: ["b_other"], properties: { a: { enum: ["x", "y"], type: "string" }, a_reason: string, b: { enum: ["x", "y"], type: "string" }, b_other: string } } }));
  assert.deepEqual(session("apart").form!.fields.map(entry => entry.id), ["a", "a_reason", "b", "b_other"]);
});

test("REQUEST-QUESTION-01: a question that wants at least two choices is answered by two, or by words alone, and by no more than it takes", () => {
  const prompt = questionsOf({ questions: [{ id: "q", question: "Which?", allowMultiple: true, minChoices: 2, maxChoices: 2, options: [{ label: "a" }, { label: "b" }, { label: "c" }] }, { id: "r", question: "And?", required: false, allowMultiple: true, minChoices: 2, options: [{ label: "a" }, { label: "b" }] }] });
  assert.ok(prompt?.kind === "question");
  const sheet = new QuestionSheet(prompt.questions), [q, r] = prompt.questions as [(typeof prompt.questions)[number], (typeof prompt.questions)[number]];
  assert.deepEqual([countWords(q), countWords(r)], ["Choose 2", "Choose at least 2"]);
  const complete: boolean[] = [sheet.complete];
  for (const value of ["a", "b", "c", "c"]) { sheet.choose(q, value); complete.push(sheet.complete); }
  sheet.choose(r, "a"); complete.push(sheet.complete); sheet.choose(r, "b"); complete.push(sheet.complete);
  assert.deepEqual(complete, [false, false, true, false, true, false, true]);
  const words = new QuestionSheet([q]); words.write(q, "None of them"); assert.equal(words.complete, true);
});

test("REQUEST-FORM-01: a usable field never turns an unowned, mixed or partly unreadable request into a form", () => {
  const { inbox, refused, replies, cards, store } = inboxFor();
  const bad: Record<string, unknown>[] = [
    { threadId: undefined, sessionId: "east" }, { threadId: "   " }, { serverName: "" }, { message: {} },
    { mode: "url" }, { mode: "openai/userVerification" }, { mode: "other" }, { url: "about:blank" }, { challenge: "sample" },
    { approvalOptions: [{ label: "Allow", decision: "accept" }] }, { _meta: { codex_approval_kind: "mcp_tool_call" } },
    { _meta: { codex_request_type: "approval_request" } }, { _meta: { trebell_source: "codex" } },
    ...[
      { type: "array" }, { required: "board" }, { required: ["missing"] }, { required: ["board", 3] },
      { properties: { board, nested: { type: "object", properties: { board } } } },
      { properties: { board, tags: { type: "array", items: { type: "string" } } } },
      { properties: { board, choice: { type: "string", oneOf: [{ const: "a" }, { title: "No value" }] } } },
      { properties: { board: { ...board, default: "not-offered" } } },
      ...["", "  ", "__proto__", "constructor", "prototype"].map(key => ({ properties: { board, [key]: board }, required: [key] })),
    ].map(change => ({ requestedSchema: { ...boardSchema, ...change } })),
  ];
  for (const [index, params] of bad.entries()) {
    const request = formRequest(String(index), { mode: "form", ...params });
    inbox.receive(request);
    assert.equal(refused.at(-1)?.request, request, JSON.stringify(params));
    assert.equal(refused.at(-1)?.code, -32601);
  }
  assert.equal(refused.length, bad.length);
  assert.deepEqual(replies, []);
  assert.deepEqual(store.getState().requests.byId, {});
  assert.ok(cards().every(card => card.state === "refused"));
  assert.equal(cards("").length + cards("   ").length, 0);
  inbox.receive(formRequest("valid", { mode: "form" }));
  assert.equal(cards().at(-1)?.state, "waiting");
});

test("REQUEST-FORM-01: each constraint blocks submission until corrected, without dropping zero, false or a required selection", async () => {
  const { inbox, session, replies } = inboxFor();
  const choices = { type: "array", items: { type: "string", enum: ["one", "two", "three"] } };
  const properties = {
    title: { type: "string", minLength: 2, maxLength: 5, default: "Draft" },
    contact: { type: "string", format: "email" }, count: { type: "integer", minimum: 0, maximum: 4, default: 1 },
    ratio: { type: "number", minimum: 0, maximum: 1, default: 0.5 }, notify: { type: "boolean", default: false },
    board, targets: { ...choices, default: ["one"] }, pair: { ...choices, minItems: 2, maxItems: 2, default: ["one", "two"] },
    tags: choices, note: { type: "string" },
  };
  inbox.receive(formRequest("edit", { requestedSchema: { type: "object", properties, required: ["title", "count", "notify", "board", "targets", "pair"] } }));
  const ticket = session("edit"), sheet = ticket.form!;
  const edits: [string, (string | string[])[], string | string[]][] = [
    ["title", ["", "x", "too long"], "Ready"], ["contact", ["not-an-address"], ""],
    ["count", ["", "-1", "1.5", "5"], "0"], ["ratio", ["1e500", "1.1"], "0.25"],
    ["board", ["", "unknown"], "ship"], ["targets", [[], ["other"]], ["two"]],
    ["pair", [["one"], ["one", "one"], ["one", "two", "three"]], ["two", "three"]],
  ];
  for (const [key, invalid, valid] of edits) {
    for (const value of invalid) {
      sheet.write(key, value);
      await ticket.answer("submit");
      assert.equal(replies.length, 0, `${key}: ${JSON.stringify(value)}`);
      assert.equal(ticket.sending.getState().retry, null);
    }
    sheet.write(key, valid);
  }
  sheet.write("tags", []);
  await ticket.answer("submit");
  assert.deepEqual(replies.map(reply => reply.result), [{ action: "accept", content: {
    title: "Ready", count: 0, ratio: 0.25, notify: false, board: "ship", targets: ["two"], pair: ["two", "three"],
  }, _meta: null }]);
});

test("REQUEST-ANSWER-01: a replacement form cannot inherit a choice or a retry even if the same field and id return", async () => {
  const { inbox, drop, session, writable, replies, cards, adapter } = inboxFor();
  const request = formRequest("edit");
  inbox.receive(request);
  const old = session("edit");
  old.form!.write("board", "ship");
  writable(false);
  await old.answer("submit");
  assert.equal(old.sending.getState().retry?.press, "submit");
  drop();
  writable(true);
  const replacement = formRequest("edit", { message: "Choose a different board." });
  inbox.receive(replacement);
  inbox.firstAnswer();
  const fresh = session("edit");
  assert.notEqual(fresh, old);
  assert.equal(fresh.sending.getState().retry, null);
  await old.answer("submit");
  assert.equal(replies.length, 0);
  await fresh.answer("submit");
  assert.deepEqual(replies, [{ request: replacement, result: { action: "accept", content: { board: "review" }, _meta: null } }]);
  inbox.receive(formRequest("withdrawn"));
  const withdrawn = session("withdrawn");
  adapter.receive({ method: "serverRequest/resolved", params: { threadId: "east", requestId: "withdrawn" } });
  await withdrawn.answer("submit");
  assert.deepEqual(cards().map(card => card.state), ["answered", "settled"]);
  assert.equal(replies.length, 1);
});

test("REQUEST-PLACE-01: a form between a pushed step and its approval keeps that order when the turn folds", async () => {
  const { adapter, store, inbox, session, replies } = inboxFor();
  const turn = { id: "edit", status: "inProgress", items: [write] };
  const next = { ...write, id: "next", awaitingApproval: false };
  const send = (method: string, params: object) => adapter.receive({ method, params: { threadId: "east", ...params } });
  send("turn/started", { turn });
  inbox.receive(formRequest("board"));
  inbox.receive(writeRequest);
  send("item/started", { turnId: turn.id, item: next });
  const rows = threadRowsSelector("east");
  const order = () => rows(store.getState()).map(row => row.kind === "request" ? `${row.card.id}/${row.card.state}` : row.kind);
  assert.deepEqual(order(), ["turnLine", "step", "board/waiting", "agent-14/waiting", "step"]);
  await session("board").answer("submit");
  assert.deepEqual(order(), ["turnLine", "step", "board/answered", "agent-14/waiting", "step"]);
  assert.equal(replies.length, 1);
  await session().answer({ decision: "decline" });
  send("turn/completed", { turn: { ...turn, status: "completed", items: [
    ...[write, next].map(item => ({ ...item, status: "completed", awaitingApproval: false })),
    { type: "agentMessage", id: "reply", text: "Done" },
  ] } });
  assert.deepEqual(order(), ["turnLine", "board/answered", "agent-14/answered", "text"]);
});

for (const [reason, field] of Object.entries({
  "a password field": { type: "string", format: "password" },
  "a default whose carriage return would be lost": { type: "string", default: "first\rsecond" },
  "a required choice with no value long enough": { type: "string", minLength: 3, enum: ["a", "bb"] },
  "a required group that allows no selections": { type: "array", maxItems: 0, items: { type: "string", enum: ["a"] } },
})) test(`REQUEST-FORM-01: refuse the whole form for ${reason}`, () => {
  const { inbox, refused, replies, store, cards } = inboxFor();
  const request = formRequest("invalid", { requestedSchema: {
    type: "object", properties: { board, extra: field }, required: "format" in field ? ["board"] : ["board", "extra"],
  } });
  inbox.receive(request);
  assert.deepEqual(refused.map(({ request, code }) => [request.id, code]), [["invalid", -32601]]);
  assert.equal(cards()[0]?.state, "refused");
  assert.deepEqual(store.getState().requests.byId, {});
  assert.deepEqual(replies, []);
});

test("REQUEST-FORM-01: accept an escaped URI but never let the address parser silently repair a space", async () => {
  const { inbox, session, replies } = inboxFor();
  const address = { type: "string", format: "uri", title: "Address" };
  const target = { type: "string", minLength: 3, oneOf: [{ const: "x" }, { const: "ship" }] };
  inbox.receive(formRequest("uri", { requestedSchema: { type: "object", properties: { address, target }, required: ["address", "target"] } }));
  const ticket = session("uri");
  ticket.form!.write("target", "ship");
  for (const value of ["https://example.test/a b", " https://example.test/a", "https://example.test/a\tb"]) {
    ticket.form!.write("address", value);
    await ticket.answer("submit");
    assert.equal(replies.length, 0);
    assert.equal(ticket.form!.draft.getState().problem?.id, "address");
  }
  const valid = "https://example.test/a%20b";
  ticket.form!.write("address", valid);
  await ticket.answer("submit");
  assert.deepEqual(replies.map(reply => reply.result), [{ action: "accept", content: { address: valid, target: "ship" }, _meta: null }]);
});

const sessionOffer = { trebell_source: "claude", persist: ["session"] };
const emptySchema = { type: "object", properties: {} };
const consentRequest = (id: string, extra: Record<string, unknown> = {}) => formRequest(id, {
  mode: "form", message: "Continue with the board review?", requestedSchema: emptySchema, _meta: sessionOffer, ...extra,
});
const consentOwners = (adapter: TimelineAdapter, harness = "claude", seq = 1) => adapter.receive({
  method: "trebell/threads/changed", params: { seq, threads: [{ id: "east", harness, seq }, { id: "west", harness: "native", seq }] },
});

test("LEDGER-REQ-18: only an explicit Allow session persists, and the window must ask again for each new request", async () => {
  const { inbox, adapter, session, replies, refused, cards, store } = inboxFor();
  consentOwners(adapter);
  for (const [id, press, action, meta] of [
    ["session", { decision: "acceptForSession" }, "accept", { persist: "session" }],
    ["once", { decision: "accept" }, "accept", null],
    ["decline", "decline", "decline", null],
    ["cancel", "cancel", "cancel", null],
  ] as const) {
    const request = consentRequest(id);
    inbox.receive(request);
    const ticket = session(id), before = replies.length;
    await ticket.answer("submit");
    await ticket.answer({ decision: "not-offered" });
    assert.equal(replies.length, before);
    await Promise.all([ticket.answer(press), ticket.answer({ decision: "acceptForSession" })]);
    assert.equal(replies.length, before + 1);
    assert.equal(replies.at(-1)?.request, request);
    assert.deepEqual(replies.at(-1)?.result, { action, content: null, _meta: meta });
  }
  assert.deepEqual(cards().map(card => card.state === "answered" && card.line), ["Allowed for this session", "Allowed once", "Declined", "Cancelled"]);
  assert.doesNotMatch(JSON.stringify(cards()), /persist|Tracker|board review/);
  inbox.receive(formRequest("board", { mode: "form", _meta: { trebell_source: "claude" } }));
  const typed = session("board");
  await typed.answer({ decision: "acceptForSession" });
  assert.equal(replies.length, 4);
  await typed.answer("submit");
  assert.deepEqual(replies[4]?.result, { action: "accept", content: { board: "review" }, _meta: null });
  assert.deepEqual(refused, []);
  assert.deepEqual(store.getState().requests.byId, {});
});

test("REQUEST-FORM-01: never infer consent from an empty or malformed schema, a mixed request or the wrong owner", () => {
  const { inbox, adapter, refused, replies, store } = inboxFor();
  consentOwners(adapter);
  const bad: Record<string, unknown>[] = [
    { threadId: "west" }, { threadId: undefined, sessionId: "east" }, { threadId: " east" }, { threadId: "__proto__" },
    { serverName: " " }, { message: "\n " }, { message: false }, { mode: undefined }, { mode: "url" }, { mode: "openai/userVerification" },
    { url: "blocked" }, { challenge: "sample" }, { approvalOptions: [{ decision: "accept", label: "Allow" }] },
    ...[
      undefined, { trebell_source: "claude" }, { persist: ["session"] },
      ...["native", "acp", "codex"].map(trebell_source => ({ ...sessionOffer, trebell_source })),
      ...["session", [], ["always"], ["session", "always"], ["session", "session"]].map(persist => ({ ...sessionOffer, persist })),
      { ...sessionOffer, verification: true }, { ...sessionOffer, codex_approval_kind: "mcp_tool_call" }, { ...sessionOffer, other: true },
    ].map(_meta => ({ _meta })),
    ...[
      undefined, {}, { type: "object" }, { type: "array", properties: {} }, boardSchema,
      ...[null, [], "", { nested: boardSchema }, { ["__proto__"]: board }].map(properties => ({ type: "object", properties })),
      { ...emptySchema, required: ["missing"] }, { ...emptySchema, additionalProperties: board }, { ...emptySchema, oneOf: [boardSchema] },
    ].map(requestedSchema => ({ requestedSchema })),
  ];
  for (const [index, extra] of bad.entries()) {
    const request = consentRequest(`unsafe-${index}`, extra);
    inbox.receive(request);
    assert.equal(refused.at(-1)?.request, request, JSON.stringify(extra));
    assert.equal(refused.at(-1)?.code, -32601);
  }
  assert.equal(refused.length, bad.length);
  assert.ok(Object.values(store.getState().requestCards).flat().every(card => card.state === "refused"));
  assert.deepEqual(store.getState().requests.byId, {});
  assert.deepEqual(replies, []);
});

test("REQUEST-ANSWER-01: a handover before the first list keeps the Claude Code question but refuses a conflicting owner", async () => {
  const { inbox, adapter, session, refused, replies, cards } = inboxFor();
  const held = consentRequest("early"), wrong = consentRequest("wrong", { threadId: "west" });
  inbox.receive(held);
  inbox.receive(wrong);
  consentOwners(adapter);
  inbox.firstAnswer();
  assert.deepEqual(refused.map(({ request, code }) => [request, code]), [[wrong, -32601]]);
  assert.equal(cards("west")[0]?.state, "refused");
  assert.equal(replies.length, 0);
  await session("early").answer({ decision: "accept" });
  assert.deepEqual(replies, [{ request: held, result: { action: "accept", content: null, _meta: null } }]);
});

test("REQUEST-PLACE-01: a consent question keeps its step between a form and an approval until its own thread withdraws it", async () => {
  const { inbox, adapter, session, replies, store } = inboxFor();
  consentOwners(adapter);
  adapter.receive({ method: "turn/started", params: { threadId: "east", turn: { id: "live", status: "inProgress", items: [write] } } });
  inbox.receive(formRequest("board", { mode: "form", _meta: { trebell_source: "claude" } }));
  inbox.receive(consentRequest("continue"));
  inbox.receive(writeRequest);
  const ticket = session("continue");
  const rows = threadRowsSelector("east");
  const order = () => rows(store.getState()).flatMap(row => row.kind === "request" ? [[row.card.id, row.card.state, row.turnId, row.card.after]] : []);
  const withdraw = (threadId: string) => adapter.receive({ method: "serverRequest/resolved", params: { requestId: "continue", threadId } });
  withdraw("west");
  assert.deepEqual(order(), [["board", "waiting", "live", "write"], ["continue", "waiting", "live", "write"], [approval.id, "waiting", "live", "write"]]);
  withdraw("east");
  await ticket.answer({ decision: "acceptForSession" });
  assert.deepEqual(order(), [["board", "waiting", "live", "write"], ["continue", "settled", "live", "write"], [approval.id, "waiting", "live", "write"]]);
  assert.deepEqual(replies, []);
});

test("REQUEST-ANSWER-01: a lost session grant cannot follow a reused id to another question or a different harness", async () => {
  for (const changedOwner of [false, true]) {
    const { inbox, adapter, session, writable, drop, replies, refused, cards } = inboxFor();
    consentOwners(adapter);
    inbox.receive(consentRequest("retry"));
    const old = session("retry"), grant = { decision: "acceptForSession" };
    writable(false);
    await old.answer(grant);
    assert.deepEqual(old.sending.getState().retry?.press, grant);
    drop();
    writable(true);
    if (changedOwner) consentOwners(adapter, "opencode", 2);
    const next = consentRequest("retry", changedOwner ? {} : { message: "Continue with another board?" });
    inbox.receive(next);
    inbox.firstAnswer();
    await old.answer(grant);
    assert.deepEqual(replies, []);
    if (changedOwner) {
      assert.equal(cards()[0]?.state, "refused");
      assert.equal(refused[0]?.request, next);
      assert.equal(refused[0]?.code, -32601);
    } else {
      assert.notEqual(session("retry"), old);
      assert.equal(session("retry").sending.getState().retry, null);
      assert.deepEqual(refused, []);
    }
  }
});
