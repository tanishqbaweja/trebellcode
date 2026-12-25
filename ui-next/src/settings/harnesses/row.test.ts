import assert from "node:assert/strict";
import test from "node:test";
import { HARNESS_NOTES, HARNESS_REASONS, HARNESS_STATES } from "../../../../src/ui-protocol/harnesses.mjs";
import { runsOn } from "../../harness/account";
import { harnessChanged, learnStatus, notReady, useKnown, type HarnessStatus } from "../../harness/status";
import { stateAbout, stateWord, versionNumber } from "../../harness/words";
import { t } from "../../strings/strings";
import { isOwn, nameOf, PROJECT_SETTINGS, rowName, SETTINGS, type ValueSetting } from "../table";
import { whyNot, whyNotSignedIn } from "./failures";
import { isOver } from "./newest-job";
import { rowOf, rowOfAll, speaksFor } from "./row";

// What a harness's row says (HARNESS-LIST-01, HARNESS-STATE-01) and its switch (HARNESS-USE-01), as the window works them out.
const status = (more: Partial<HarnessStatus>): HarnessStatus => ({ id: "claude-default", kind: "claude", state: "ready", why: null, note: null, checking: false, checkedAtMs: 1, available: true, authenticated: true, ...more });
const account = (by: NonNullable<HarnessStatus["account"]>["by"], more: Partial<NonNullable<HarnessStatus["account"]>> = {}) => ({ by, label: null, address: null, organization: null, ...more });
const line = (more: Partial<HarnessStatus>) => { const { mark, words, version, newer, runsOn, action } = rowOf(status(more)); return [mark, words, version, newer, runsOn && ("name" in runsOn ? runsOn.name : runsOn.words), action?.does ?? null]; };

test("HARNESS-STATE-01: every state has its word, its mark and the one action that helps, and only a sign-in that was read as missing offers Sign in", () => {
  const drawn = Object.fromEntries(HARNESS_STATES.map(state => [state, [stateWord({ state }), rowOf(status({ state })).mark, rowOf(status({ state })).action?.does ?? null]]));
  assert.deepEqual(drawn, {
    off: ["Off", "empty", null], checking: ["Checking", "working", null], "not-installed": ["Not installed", "empty", "install"], installing: ["Installing", "working", "install"], "signed-out": ["Signed out", "needs", "signIn"],
    "signing-in": ["Signing in", "working", null], "no-key": ["No API key", "needs", "addKey"], "key-refused": ["Key refused", "failed", "replaceKey"], "wrong-version": ["This version does not work here", "failed", "refresh"],
    starting: ["Starting", "working", "refresh"], "no-models": ["No models", "needs", "refresh"], "not-answering": ["Not answering", "failed", "refresh"], ready: ["Ready", "done", null],
  });
});

test("HARNESS-STATE-01: each reason and each note has its sentence, what the program said stands under it, and what this window has no words for is told in the server's", () => {
  const about = (more: Partial<HarnessStatus>) => stateAbout(status(more), "OpenCode", null);
  for (const why of HARNESS_REASONS) assert.ok(about({ state: "not-answering", why, seconds: 10 }).words, why);
  assert.deepEqual(about({ state: "not-answering", why: "timed-out", seconds: 1 }), { words: "OpenCode did not answer in 1 second. A slow computer can need longer.", said: null });
  assert.deepEqual(about({ state: "not-answering", why: "ended", said: "Error: no such file" }), { words: "OpenCode stopped with an error when it was checked.", said: "Error: no such file" });
  assert.deepEqual(HARNESS_NOTES.map(note => about({ note, detail: "Your key moved to Models." })).map(({ words, said }) => [words !== null, said]), [[true, null], [true, null], [true, null], [false, "Your key moved to Models."]]);
  assert.deepEqual([about({}), about({ state: "checking", detail: "x" }), about({ state: "wrong-version", detail: "OpenCode 3 is not supported yet." })], [{ words: null, said: null }, { words: null, said: null }, { words: null, said: "OpenCode 3 is not supported yet." }]);
  assert.deepEqual((["too-old", "too-new", "fault"] as const).map(why => about({ state: "wrong-version", why, version: "opencode 3.1.0" }).words), ["OpenCode 3.1.0 is older than Trebell Code can use.", "OpenCode 3.1.0 is newer than Trebell Code can use.", "OpenCode 3.1.0 has a fault that stops it here."]);
  assert.deepEqual(about({ state: "installing", work: "install", detail: "Codex CLI was not found." }), { words: null, said: null }, "what the check before said is over");
  assert.equal(about({ state: "sleeping" as "off", why: "tired" as "ended", detail: "It sleeps." }).said, "It sleeps.");
  assert.equal(stateAbout(status({ state: "key-refused", said: "Incorrect API key" }), "Codex", "OpenAI API").words, "OpenAI API refused the saved key.");
});

test("HARNESS-LIST-01: a row has the version's number, what the harness runs on without a mail address, and Update only for a version Trebell Code can put in place", () => {
  assert.deepEqual(["2.1.330 (Claude Code)", "codex-cli 0.181.0", "2026.12.15-1a2b3c", "grok 1.0.41 (abc)", "", null].map(versionNumber), ["2.1.330", "0.181.0", "2026.12.15-1a2b3c", "1.0.41", null, null]);
  assert.deepEqual(line({ version: "0.181.0", account: account("sign-in", { label: "ChatGPT Plus" }), update: { latest: "0.183.0", newer: true, canUpdate: true } }), ["done", "Ready", "0.181.0", null, "ChatGPT Plus", "update"]);
  assert.deepEqual(line({ version: "0.181.0", account: account("sign-in", { address: "sam@example.com" }), update: { latest: "0.183.0", newer: true, canUpdate: false } }), ["done", "Ready", "0.181.0", "0.183.0", "Signed in", null]);
  assert.deepEqual([line({ account: account("provider", { count: 1 }) })[4], line({ account: account("provider", { count: 3 }) })[4], line({ note: "own-endpoint", account: account("endpoint"), authenticated: null })[4], line({ authenticated: null })[4]], ["1 provider", "3 providers", "An address of your own", null]);
  // A harness that is not ready keeps its own next step, whatever is newer.
  assert.deepEqual(line({ state: "signed-out", version: "1.0.0", update: { latest: "1.1.0", newer: true, canUpdate: true } }).slice(3), ["1.1.0", null, "signIn"]);
});

test("HARNESS-INSTALL-01, HARNESS-UPDATE-01, HARNESS-VERSION-01: while its program is changed a row says how and takes no press, one its maker's page installs leads there, and one that does not work here offers the version that does", () => {
  const pressed = (more: Partial<HarnessStatus>, installWith?: "npm" | "page") => { const { words, action } = rowOf(status(more), installWith); return [words, action?.does, action && t(action.words.id, action.words.values), action?.busy]; };
  assert.deepEqual(pressed({ state: "installing", work: "install" }), ["Installing", "install", "Installing", true]);
  assert.deepEqual(pressed({ state: "installing", work: "update" }), ["Updating", "update", "Updating", true]);
  assert.deepEqual(pressed({ state: "installing", work: "remove" }), ["Removing", "remove", "Removing", true]);
  assert.deepEqual(pressed({ kind: "cursor", state: "not-installed" }, "page"), ["Not installed", "page", "Open Cursor's page", undefined]);
  const faulty = { state: "wrong-version", why: "fault", version: "0.176.0", install: "0.176.1" } as const;
  assert.deepEqual(pressed({ ...faulty, update: { latest: "0.176.1", newer: true, canUpdate: true } }), ["This version does not work here", "version", "Install 0.176.1", undefined]);
  assert.deepEqual(pressed({ ...faulty, update: { latest: "0.176.1", newer: true, canUpdate: false } })[1], "refresh");
  assert.equal(rowOf(status({ ...faulty, update: { latest: "0.176.1", newer: true, canUpdate: false } })).newer, null, "its sentence names the version, which can be an older one");
  assert.equal(rowOf(status({ state: "installing", work: "update", update: { latest: "0.183.0", newer: true, canUpdate: true } })).newer, null, "it is on its way");
  // One that is only being updated takes a message all the same.
  assert.deepEqual([true, false].map(available => notReady(status({ state: "installing", work: "update", available }))), [false, true]);
  // So does one that signs in to another account, which has the one before until then.
  assert.deepEqual([true, false].map(available => notReady(status({ state: "signing-in", available }))), [false, true]);
  const both = rowOfAll([status({ state: "installing", work: "update" }), status({ id: "work", state: "installing", work: "update" })]);
  assert.deepEqual([both.words, both.action?.busy], ["Updating", true]);
});

test("HARNESS-SIGNIN-01, HARNESS-KEY-01: what a harness runs on reads the same everywhere: a plan, with its organisation where there is room, a provider's key, a cloud or a provider by its name, and never a mail address", () => {
  const says = (...given: Parameters<typeof runsOn>) => { const on = runsOn(...given); return on && ("name" in on ? on.name : on.words); };
  const team = account("sign-in", { label: "Claude Team", address: "ada@example.com", organization: "Lovelace Ltd" });
  assert.deepEqual([says(team), says(team, true), says(account("sign-in", { address: "ada@example.com" }), true), says(null)], ["Claude Team", "Claude Team at Lovelace Ltd", "Signed in", null]);
  assert.deepEqual([says(account("key", { label: "anthropic" })), says(account("service", { label: "Amazon Bedrock" })), says(account("provider", { label: "OpenRouter", count: 1 }))], ["Anthropic API key", "Amazon Bedrock", "OpenRouter"]);
});

test("HARNESS-SIGNIN-01: each reason a sign-in did not go through has its words, with what the program said where that tells more", () => {
  const said = (code: string | null, facts: Record<string, unknown> = {}) => whyNotSignedIn({ code, message: "the program's words", facts }, "Codex");
  assert.deepEqual([said("not-finished", { minutes: 10 }), said("not-finished", { minutes: 1 }).words, said("no-page")], [{ words: "It was not finished in 10 minutes.", said: null }, "It was not finished in 1 minute.", { words: "Codex gave no page and no code.", said: null }]);
  assert.deepEqual([said("no-plan"), said("no-start"), said("refused"), said(null)].map(({ words, said: more }) => [words, more]), [["This account's plan does not include Codex.", "the program's words"], ["The sign-in went through, and Codex could not start with it.", "the program's words"], [null, "the program's words"], [null, "the program's words"]]);
  for (const code of ["cannot-start", "no-folder", "no-ipv6"]) assert.equal(typeof said(code).words, "string", code);
});

test("HARNESS-SIGNIN-01: what a sign-in came to is told while it holds: until its account goes or a key takes its place, and a failure that left nobody signed in until somebody is", () => {
  const target = { harness: "claude", profile: "claude-default" }, own = { account: account("sign-in", { own: true }) }, key = { account: account("key", { label: "anthropic" }) };
  const over = (state: "done" | "failed" | "cancelled" | "running", now: Partial<HarnessStatus>, nobody = false, provider?: string) => isOver({ state, target: provider ? { ...target, provider } : target }, status(now), nobody);
  assert.deepEqual([over("done", own), over("done", { note: "sign-in-unchecked", authenticated: null }), over("done", { state: "signed-out" }), over("done", key)], [false, false, true, true]);
  assert.deepEqual([over("failed", { state: "signed-out" }, true), over("failed", own, true), over("failed", own), over("failed", key)], [false, true, false, true], "one for another account has the account before it beside it");
  assert.deepEqual([over("running", { state: "signing-in" }), over("cancelled", { state: "signed-out" }, true)], [false, false]);
  const connected = { kind: "opencode", account: account("provider", { count: 2 }) };
  assert.deepEqual([over("done", connected, false, "openrouter"), over("failed", connected, false, "openrouter")], [true, false], "the row counts the providers itself");
});

test("HARNESS-INSTALL-01, HARNESS-UPDATE-01 e: each reason a program was not changed has its words with what they name, and only where they leave it open stands what the program said", () => {
  const said = (code: string | null, facts: Record<string, unknown> = {}) => whyNot({ code, message: "the program's words", facts }, "Codex");
  assert.deepEqual(said("no-room", { neededMb: 764, freeMb: 120, folder: "H:\\trebell" }), { words: "Codex needs 764.0 MB and 120.0 MB is free on the drive of H:\\trebell.", said: null });
  assert.deepEqual(said("unmoved", { version: "0.181.0", path: "/usr/bin/codex" }), { words: "The update ran, and Codex is still 0.181.0. It runs from /usr/bin/codex.", said: null });
  assert.deepEqual([said("too-long", { minutes: 10 }).words, said("tool-behind", { tool: "WinGet" }).words], ["It did not finish in 10 minutes, so Trebell Code stopped it.", "WinGet has no newer version yet."]);
  assert.deepEqual([said("tool-failed", { tool: "npm" }), said("did-not-start"), said(null)], [{ words: "npm ended with an error.", said: "the program's words" }, { words: "Codex was put in place and did not start.", said: "the program's words" }, { words: null, said: "the program's words" }]);
  for (const code of ["no-npm", "bad-download", "not-for-here", "offline", "in-use"]) assert.deepEqual([typeof said(code).words, said(code).said], ["string", null], code);
});

test("HARNESS-AUTO-01 d: the switch that keeps harnesses up to date is off as it comes, and cannot be on while new versions are not looked for, which it says with the way there", () => {
  const setting = SETTINGS.find(({ id }) => id === "harnesses.keepUpdated") as ValueSetting;
  assert.deepEqual([setting.read({}), setting.read({ harnessAutoUpdate: true }), setting.change(true), setting.off?.({})], [false, true, { harnessAutoUpdate: true }, null]);
  const none = { harnessAutoUpdate: true, backgroundChecks: { harnessVersions: false } };
  assert.deepEqual([setting.read(none), setting.off?.(none)], [false, { id: "harnesses.keepUpdated.off", go: "general.versions" }]);
});

test("HARNESS-LIST-01 e: a harness with several profiles counts the ready ones of those that are on, and what one of them needs is not its row's to do", () => {
  const work = status({ id: "work", state: "signed-out", authenticated: false }), off = status({ id: "old", state: "off" });
  const { words, mark, action } = rowOfAll([status({}), work, off]);
  assert.deepEqual([words, mark, action], ["1 of 2 profiles ready", "done", null]);
  assert.deepEqual([rowOfAll([work, status({ id: "b", state: "no-key" })]).mark, rowOfAll([work, off]).words, speaksFor([work, status({})])?.id], ["needs", "Signed out", "claude-default"]);
  assert.equal(rowOfAll([status({ state: "not-installed" }), status({ id: "b", state: "not-installed" })]).action?.does, "install");
});

test("WIRE-HARNESS-01: a status the server sends takes the place of the one before, a list that changed is counted, and anything else changes nothing", () => {
  const before = useKnown.getState().lists;
  harnessChanged({ status: status({ state: "starting" }) });
  harnessChanged({ status: { id: "claude-default" } });
  harnessChanged(null);
  assert.deepEqual([useKnown.getState().of["claude-default"]?.state, useKnown.getState().lists], ["starting", before]);
  harnessChanged({ list: true });
  assert.equal(useKnown.getState().lists, before + 1);
  assert.deepEqual([learnStatus(undefined), notReady(null), notReady(status({})), notReady(status({ state: "checking" })), notReady(status({ state: "off" })), notReady(status({ state: "no-key" }))], [null, false, false, false, false, true]);
});

test("WIRE-HARNESS-01 b, HARNESS-KEPT-01: an answer that was on its way while a check ended never undoes what that check said", () => {
  useKnown.setState({ of: {}, lists: 0 });
  const state = () => useKnown.getState().of["claude-default"]?.state;
  learnStatus(status({ state: "checking", checkedAtMs: null }));
  learnStatus(status({ state: "ready", checkedAtMs: 20 }));
  assert.equal(learnStatus(status({ state: "signed-out", checkedAtMs: 10 }))?.state, "ready");
  learnStatus(status({ state: "checking", checkedAtMs: null }));
  assert.equal(state(), "ready");
  // What is known changes without a new check too, and a switch counts at once.
  learnStatus(status({ state: "installing", work: "update", checkedAtMs: 20 }));
  assert.equal(state(), "installing");
  learnStatus(status({ state: "off", checkedAtMs: null }));
  assert.equal(state(), "off");
});

test("HARNESS-USE-01: each harness but Trebell Native has its switch, all of them make one list, and a project has them as one setting", () => {
  const own = SETTINGS.filter((setting): setting is ValueSetting => rowName(setting) === "harness.use" && !isOwn(setting));
  assert.deepEqual(own.map(nameOf), ["Use Codex", "Use Claude Code", "Use Cursor", "Use Grok Build", "Use OpenCode", "Use Antigravity", "Use Muse Code"]);
  const cursor = own.find(({ of }) => of === "cursor")!, change = cursor.change(false);
  assert.ok(typeof change === "function" && cursor.follow);
  assert.deepEqual([change({ harnessesOff: ["muse"] }), change({}), cursor.read({ harnessesOff: ["cursor"] }), cursor.read({})], [{ harnessesOff: ["cursor", "muse"] }, { harnessesOff: ["cursor"] }, false, true]);
  // One harness follows the general list again: the rest of the place's own list stays, and one that says nothing of its own any more goes.
  assert.deepEqual([cursor.follow({ harnessesOff: ["cursor", "muse"] }, {}), cursor.follow({ harnessesOff: ["cursor"] }, {}), cursor.follow({ harnessesOff: ["muse"] }, { harnessesOff: ["cursor", "muse"] })],
    [{ harnessesOff: ["muse"] }, { harnessesOff: undefined }, { harnessesOff: undefined }]);
  const all = PROJECT_SETTINGS.filter(setting => setting.project?.includes("harnessesOff"));
  assert.deepEqual(all.map(({ id }) => id), ["harness.use"]);
  assert.ok(!isOwn(all[0]!));
  assert.deepEqual((all[0] as ValueSetting).change({ codex: true, claude: false, cursor: true, grok: true, opencode: true, antigravity: true, muse: false }), { harnessesOff: ["claude", "muse"] });
});
