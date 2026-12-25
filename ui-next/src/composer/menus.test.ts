import assert from "node:assert/strict";
import test from "node:test";
import { Attacher, type StoredFile, type Uploader } from "./attach";
import { DraftStore, EMPTY_DRAFT } from "./drafts";
import * as sentDrafts from "./sent-drafts";
import { historyMove } from "./history";
import { fileOptions, insertMention, mentionAt, searchProject, type ProjectFile } from "./mentions";
import { commandAt, commandOptions, commandWords, harnessOptions } from "./slash";

const file = (relativePath: string): ProjectFile => ({ relativePath, path: `H:/work/${relativePath}` });
const log = file("src/login.js");
const json = file("src/login.json");
const notes = file("docs/Release  Notes.md");

function pick(text: string, caret: number, target = log, found = [target]) {
  const word = mentionAt(text, caret, []);
  assert.ok(word);
  return insertMention(text, word, target, found);
}

test("COMPOSER-MENTION-01: the caret sets the query and the complete word is replaced, never a mail address or punctuation", () => {
  assert.equal(mentionAt("someone@work", 12, []), null);
  assert.equal(mentionAt("@old and more", 13, []), null);
  const source = 'Try ("@app/(page)/route.ts"), please.';
  assert.equal(mentionAt(source, 9, [])?.query, "ap");
  assert.equal(pick(source, 9).text, 'Try ("@src/login.js"), please.');
  assert.equal(pick("[@log?!]", 4).text, "[@src/login.js?!]");
  assert.deepEqual(pick("@log", 3), { text: "@src/login.js ", caret: 14 });
  assert.equal(pick("@log too", 3).text, "@src/login.js too");
  assert.equal(pick("@rel", 4, notes).text, "@docs/Release Notes.md ");
  assert.equal(pick("@docs/Release Notes.md now", 10, notes).text, "@docs/Release Notes.md now");
  for (const caret of [5, 13, 18, 22]) assert.equal(mentionAt("@docs/Release Notes.md now", caret, [notes.relativePath]), null);
});

test("COMPOSER-MENTION-01: a pick keeps an ellipsis and both kinds of guillemets", () => {
  assert.equal(pick("See @log…", 8).text, "See @src/login.js…");
  assert.equal(pick("«@log»", 4).text, "«@src/login.js»");
  assert.equal(pick("‹@log…›", 5).text, "‹@src/login.js…›");
});

test("COMPOSER-MENTION-01: workspace searches name the environment, including an explicit local choice", async context => {
  const requests: URLSearchParams[] = [];
  context.mock.method(globalThis, "fetch", async (url: string) => {
    requests.push(new URL(url, "http://localhost").searchParams);
    return Response.json({ items: [] });
  });
  for (const environmentId of [null, "dev"]) {
    await searchProject({ path: "H:/work", environmentId }, "log", new AbortController().signal);
  }
  assert.deepEqual(requests.map(params => params.get("environmentId")), ["", "dev"]);
});

test("COMPOSER-MENTION-01: a pick keeps glued letters, unless they belong to a longer match. Files on the draft narrow that word only", () => {
  assert.equal(pick("@src/login.jsnow", 13).text, "@src/login.js now");
  assert.equal(pick("@src/login.json", 13, log, [log, json]).text, "@src/login.js ");
  const paths = [log.relativePath];
  assert.equal(mentionAt("@src/login.jsnow", 13, paths), null);
  const glued = mentionAt("@src/login.jsnow", 14, paths);
  assert.ok(glued);
  assert.deepEqual(fileOptions([log, json], glued), []);
  const longer = mentionAt("@src/login.json", 14, paths);
  assert.ok(longer);
  assert.deepEqual(fileOptions([log, json], longer), [json]);
  const next = mentionAt("@src/login.js @log", 18, paths);
  assert.ok(next);
  assert.deepEqual(fileOptions([json, log], next), [json, log]);
});

test("COMPOSER-MENTION-01: exact names come before prefixes, then the other matches in the server's order", () => {
  const exact = file("bin/log");
  const other = file("view/catalog.ts");
  const word = mentionAt("@log", 4, []);
  assert.ok(word);
  assert.deepEqual(fileOptions([other, log, exact, json], word), [exact, log, json, other]);
});

test("COMPOSER-MENTION-01: removed and replaced words, a new project and a cleared draft reject late imports even if the route ignores abort", async () => {
  for (const cancel of ["erase", "replace", "remove", "project", "clear"]) {
    const drafts = new DraftStore(null);
    let resolve!: (file: StoredFile) => void;
    const pending = new Promise<StoredFile>(done => { resolve = done; });
    const attacher = new Attacher(drafts, { blob: () => pending, text: () => pending, importPath: () => pending });
    const text = "@src/login.js @src/login.js ";
    drafts.setText("new", text);
    const request = attacher.mention("new", { file: log, start: 0, project: { path: "H:/work", environmentId: null } });
    assert.equal(drafts.get("new").files[0]?.state, "attaching");
    if (cancel === "erase") drafts.setText("new", text.slice(14), 0);
    if (cancel === "replace") {
      drafts.setText("new", "@other ");
      drafts.setText("new", text);
    }
    if (cancel === "remove") attacher.remove("new", drafts.get("new").files[0]!.id);
    if (cancel === "project") attacher.changeProject("new", { path: "H:/other", environmentId: null });
    if (cancel === "clear") drafts.clear("new");
    assert.deepEqual(drafts.get("new").files, [], cancel);
    const before = drafts.get("new");
    resolve({ path: log.path, name: "login.js", size: 42, mime: "" });
    await request;
    assert.equal(drafts.get("new"), before, cancel);
    assert.deepEqual(drafts.get("new").chips, []);
  }
});

const project = { path: "H:/work", environmentId: null };
const word = `@${log.relativePath} `;
const stored = (path: string): StoredFile => ({ path, name: path.split("/").at(-1)!, size: 10, mime: "" });

function imports(importPath: NonNullable<Uploader["importPath"]> = async path => stored(path)) {
  const drafts = new DraftStore(null);
  const unused = async (): Promise<never> => { throw new Error("Only file paths are imported"); };
  const attacher = new Attacher(drafts, { blob: unused, text: unused, importPath });
  const get = () => drafts.get("new");
  const choose = (start = 0, file = log) => attacher.mention("new", { file, start, project });
  drafts.setText("new", word);
  return { drafts, attacher, get, choose };
}

test("COMPOSER-MENTION-01: changing folders or environments invalidates a finished pick even at the same relative path", async () => {
  for (const next of [{ path: "H:/other", environmentId: null }, { path: project.path, environmentId: "dev" }]) {
    const requests: unknown[] = [];
    const { get, choose, attacher } = imports(async (path, _signal, environment) => {
      requests.push([path, environment]);
      return stored(path);
    });
    await choose();
    attacher.changeProject("new", next);
    assert.deepEqual(get().chips, []);
    const file = { ...log, path: `${next.path}/${log.relativePath}` };
    await attacher.mention("new", { file, start: 0, project: next });
    assert.deepEqual(requests, [[log.path, null], [file.path, next.environmentId]]);
    assert.deepEqual(get().files.map(item => item.path), [file.path]);
  }
});

test("COMPOSER-MENTION-01: one shared import belongs to both explicit picks, not a third unpicked copy of the word", async () => {
  for (const erase of ["first", "second", "both"]) {
    const signals: AbortSignal[] = [];
    const { get, drafts, choose } = imports(async (path, signal) => { signals.push(signal); return stored(path); });
    const first = choose();
    drafts.setText("new", word.repeat(3), word.length * 3);
    const second = choose(word.length);
    drafts.setText("new", erase === "both" ? word : word.repeat(2), erase === "second" ? word.length : 0);
    await Promise.all([first, second]);
    assert.equal(signals.length, 1);
    assert.equal(signals[0]!.aborted, erase === "both", erase);
    assert.deepEqual(get().files.map(item => item.path), erase === "both" ? [] : [log.path], erase);
  }
});

test("COMPOSER-MENTION-01: typing a prefix right against the @ moves the import instead of losing it", async () => {
  const { get, drafts, choose } = imports();
  const pending = choose();
  for (const prefix of ["S", "Se", "See", "See "]) drafts.setText("new", prefix + word, prefix.length);
  await pending;
  assert.deepEqual(get().files.map(item => item.path), [log.path]);
});

test("COMPOSER-MENTION-01: an extra s before the last s edits the pick, an s after it does not", async () => {
  for (const before of [false, true]) {
    const { get, drafts, choose } = imports();
    const pending = choose();
    drafts.setText("new", "@src/login.jss ", before ? word.length - 1 : word.length);
    await pending;
    assert.deepEqual(get().chips.map(item => item.path), before ? [] : [log.relativePath]);
  }
});

test("COMPOSER-MENTION-01: a desktop file already at this local path needs no second slot or upload and survives a project switch", async () => {
  const paths: string[] = [];
  const { get, attacher, choose } = imports(async path => { paths.push(path); return stored(path); });
  await attacher.attachPaths("new", [log.path]);
  const id = get().files[0]!.id;
  const repeated = choose();
  assert.deepEqual(get().files.map(item => item.id), [id]);
  await repeated;
  assert.deepEqual(get().chips.map(item => item.path), [log.relativePath]);
  assert.deepEqual(paths, [log.path]);
  attacher.changeProject("new", null);
  assert.deepEqual(get().files.map(item => item.id), [id]);
  assert.deepEqual(get().chips, []);
});

test("COMPOSER-MENTION-01: two failed imports keep separate retries as the draft moves and one word is erased", async () => {
  const { get, drafts, attacher, choose } = imports(async path => { throw Error(path); });
  const second = `@${json.relativePath} `;
  const first = choose();
  drafts.setText("new", word + "@log");
  await first;
  drafts.setText("new", word + second);
  const next = choose(word.length, json);
  assert.equal(get().mentionFailure?.reason, log.path);
  await next;
  assert.equal(get().mentionFailure?.reason, log.path);
  drafts.setText("new", second, 0);
  assert.equal(get().mentionFailure?.reason, json.path);
  assert.equal(get().mentionFailure?.pick.start, 0);
  attacher.changeProject("new", null);
  assert.equal(get().mentionFailure, null);
});

test("COMPOSER-MENTION-01: restoring a refused send remembers which index.ts was picked even if its stored path changed", async () => {
  for (const desktopFirst of [false, true]) {
    const picked = file("index.ts");
    const desktop = "H:/desktop/index.ts";
    const { drafts, attacher, get, choose } = imports(async path => stored(path === picked.path ? "H:/store/22-index.ts" : path));
    drafts.setText("new", "@index.ts ");
    if (desktopFirst) await attacher.attachPaths("new", [desktop]);
    await choose(0, picked);
    if (!desktopFirst) await attacher.attachPaths("new", [desktop]);
    const sent = sentDrafts.submitDraftOf(get());
    assert.deepEqual(sent.attachments.map(file => Object.keys(file).sort()), [["mime", "name", "path", "size"], ["mime", "name", "path", "size"]]);
    assert.deepEqual(sent.contextChips, [{ type: "mention", path: "index.ts" }]);
    const restored = sentDrafts.withDraftBack(EMPTY_DRAFT, sent, null);
    assert.deepEqual(sentDrafts.withDraftBack(EMPTY_DRAFT, structuredClone(sent), null, [], sent).files.map(item => item.mention),
      desktopFirst ? [undefined, "index.ts"] : ["index.ts", undefined]);
    drafts.update("new", () => restored);
    attacher.remove("new", get().files.find(item => item.path === desktop)!.id);
    assert.deepEqual(get().chips, [{ type: "mention", path: "index.ts" }]);
    attacher.remove("new", get().files[0]!.id);
    assert.deepEqual(get().chips, []);
  }
});

test("COMPOSER-MENTION-01: removing a returned file with the same name as another removes only its own context", () => {
  const paths = ["index.ts", "src/index.ts"];
  const restored = sentDrafts.withDraftBack(EMPTY_DRAFT, {
    text: "@index.ts @src/index.ts",
    attachments: paths.map(path => ({ path: `H:/work/${path}`, name: "index.ts", size: 5, mime: "" })),
    contextChips: paths.map(path => ({ type: "mention", path })),
  }, null);
  const drafts = new DraftStore(null);
  drafts.update("new", () => restored);
  const unused = async (): Promise<never> => { throw new Error("A removal never uploads a file"); };
  const attacher = new Attacher(drafts, { blob: unused, text: unused });
  attacher.remove("new", restored.files[1]!.id);
  assert.deepEqual(drafts.get("new").chips, [{ type: "mention", path: "index.ts" }]);
  assert.deepEqual(drafts.get("new").files.map(file => file.path), ["H:/work/index.ts"]);
});

test("COMPOSER-HISTORY-01: only plain arrows at the outer lines move between messages, never from someone's own draft or past a chip", () => {
  const move = (text: string, at: number, index: number, key = "ArrowUp", chips = false) => historyMove(key, text, at, index, chips);
  assert.equal(move("", 0, -1), 0);
  assert.equal(move("", 0, -1, "ArrowDown"), null);
  assert.equal(move("new", 0, -1), null);
  assert.equal(move("", 0, -1, "ArrowUp", true), null);
  assert.equal(move("a\nb\nc", 3, 0), null);
  assert.equal(move("a\nb\nc", 3, 0, "ArrowDown"), null);
  assert.equal(move("a\nb\nc", 1, 0), 1);
  assert.equal(move("a\nb\nc", 4, 0, "ArrowDown"), -1);
});

test("COMPOSER-SLASH-01: only a leading slash opens commands. The offered commands follow the page and a plan keeps the rest of the draft", () => {
  assert.equal(commandAt("path/plan"), null);
  assert.equal(commandAt(" /plan"), null);
  assert.deepEqual(commandAt("/plan add tests\nfirst"), { name: "plan", rest: "add tests\nfirst" });
  assert.deepEqual(commandOptions("", false, {}), ["plan", "model"]);
  assert.deepEqual(commandOptions("p", true, { commandPalette: () => undefined }), ["plan", "palette"]);
  assert.deepEqual(commandOptions("com", true, {}), ["compact"]);
  assert.deepEqual(commandOptions("com", false, {}), []);
  assert.deepEqual([commandOptions("u", false, { usage: () => undefined }), commandOptions("u", false, {})], [["usage"], []], "a page without Usage does not offer it");
});

test("COMPOSER-SLASH-01, LEDGER-COMP-66, LEDGER-COMP-71: a harness's own commands follow Trebell's, which win a name both have, and /model and /plan say what they do there", () => {
  const listed = [{ name: "review", description: "Review the changes" }, { name: "compact", description: "The harness's own" }, { name: "Plan", description: null }, { name: "retry", description: null }];
  const harness = { plans: true, listed };
  const names = (prefix: string, compact: boolean) => harnessOptions(prefix, commandOptions(prefix, compact, {}), harness).map(entry => entry.name);
  assert.deepEqual(names("", true), ["review", "retry"]);
  assert.deepEqual(names("", false), ["review", "compact", "retry"], "a harness Trebell cannot compact keeps its own command");
  assert.deepEqual(names("re", true), ["review", "retry"]);
  assert.deepEqual(names("rev", true), ["review"]);
  assert.deepEqual(harnessOptions("", ["plan"], undefined), []);
  assert.deepEqual([commandWords("model", undefined), commandWords("model", harness)], ["composer.slash.model", "composer.slash.pickModel"]);
  assert.deepEqual([undefined, { ...harness, plans: false }, harness].map(item => commandWords("plan", item)), ["composer.slash.plan", "composer.slash.plan", "composer.slash.planMode"]);
});
