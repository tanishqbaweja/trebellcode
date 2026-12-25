import assert from "node:assert/strict";
import test from "node:test";
import type { TokenUsage } from "../protocol/wire";
import { contextCosts, contextReading, contextShown, contextTip } from "./context-meter";
import { enterAction, type EnterKey } from "./keys";
import { LONG_PASTE_CHARS, MAX_DRAFT_CHARS } from "./limits";
import { pasteRoute } from "./paste";
import { agentCommandIn, type HarnessCommands } from "./slash";
import { composerButton, sendReasonText, type ComposerStatus, type DraftMeasure } from "./send-state";

// The composer's rules that need no page: what Enter does (COMPOSER-KEYS-01), where a paste goes (COMPOSER-PASTE-01), what the button
// is and why Send is off (COMPOSER-SEND-01, CONV-STOP-01), and how the context meter reads (COMPOSER-CONTEXT-01).

const key = (overrides: Partial<EnterKey> = {}): EnterKey => ({ key: "Enter", shiftKey: false, altKey: false, ctrlKey: false, metaKey: false, repeat: false, isComposing: false, keyCode: 13, ...overrides });

test("COMPOSER-KEYS-01: Enter sends, Shift+Enter starts a new line, Ctrl+Enter and Cmd+Enter do what Enter does in M1, and other keys are not the composer's", () => {
  assert.equal(enterAction(key()), "send");
  assert.equal(enterAction(key({ shiftKey: true })), "line");
  assert.equal(enterAction(key({ ctrlKey: true })), "send");
  assert.equal(enterAction(key({ metaKey: true })), "send");
  assert.equal(enterAction(key({ key: "a", keyCode: 65 })), null);
  assert.equal(enterAction(key({ altKey: true })), null);
});

test("COMPOSER-KEYS-01 b: no Enter sends while an input method composes: Enter during a composition, or the key the input method took (229), is the input method's", () => {
  assert.equal(enterAction(key({ isComposing: true })), "compose");
  assert.equal(enterAction(key({ keyCode: 229 })), "compose");
  assert.equal(enterAction(key({ isComposing: true, shiftKey: true })), "compose");
  assert.equal(enterAction(key({ isComposing: true, repeat: true })), "compose");
});

test("COMPOSER-KEYS-01 c: a held Enter acts once: its repeats are held back and do nothing, not even a new line", () => {
  assert.equal(enterAction(key({ repeat: true })), "repeat");
  assert.equal(enterAction(key({ repeat: true, ctrlKey: true })), "repeat");
  assert.equal(enterAction(key({ repeat: true, shiftKey: true })), "line", "a held Shift+Enter types its new lines as any held key types");
});

test("COMPOSER-PASTE-01: text goes into the draft, from 32,768 characters or past the draft's 200,000 it attaches as a file, and files attach as files", () => {
  assert.equal(LONG_PASTE_CHARS, 32_768);
  assert.equal(MAX_DRAFT_CHARS, 200_000);
  const text = (length: number) => ({ files: 0, plain: "x".repeat(length), html: "" });
  assert.equal(pasteRoute(text(32_767), 0, 0), "insert");
  assert.equal(pasteRoute(text(32_768), 0, 0), "attach");
  assert.equal(pasteRoute(text(40_000), 0, 0), "attach");
  assert.equal(pasteRoute(text(20_000), 180_000, 0), "insert", "exactly 200,000 fits");
  assert.equal(pasteRoute(text(20_001), 180_000, 0), "attach", "one past 200,000 attaches");
  assert.equal(pasteRoute(text(20_001), 180_000, 10), "insert", "the selection it replaces leaves room");
  assert.equal(pasteRoute({ files: 1, plain: "", html: "" }, 0, 0), "files");
  assert.equal(pasteRoute({ files: 1, plain: "", html: '<img src="https://example.test/a.png">' }, 0, 0), "files", "a picture copied from a page is a file");
  assert.equal(pasteRoute({ files: 0, plain: "", html: "" }, 0, 0), "insert");
  assert.equal(pasteRoute({ files: 0, plain: "", html: "" }, 200_001, 0), "insert", "a paste with no text attaches nothing, even to a draft over the limit");
});

test("COMPOSER-PASTE-01: a copy from an office suite, its text, its HTML and a picture of what was copied, pastes as text, and a long one attaches as text", () => {
  const cells = "Name\tTotal\nOffsets\t42\n";
  const html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><body><table><tr><td>Name</td><td>Total</td></tr></table></body></html>';
  assert.equal(pasteRoute({ files: 1, plain: cells, html }, 0, 0), "insert");
  assert.equal(pasteRoute({ files: 1, plain: "z".repeat(40_000), html }, 0, 0), "attach");
});

const READY: ComposerStatus = { connected: true, sending: false, sendingMode: null, turn: "none", followUpMode: "queue", models: { state: "ready", reason: null }, thread: "read" };
const draft = (text: string, files = 0, uploading = 0): DraftMeasure => ({ length: text.length, blank: text.trim() === "", files, uploading });

test("CONV-PROPOSAL-01 d: with nothing typed or attached the button carries the plan out, once it could send", () => {
  const planned: ComposerStatus = { ...READY, proposal: true };
  assert.deepEqual(composerButton(planned, draft("")), { kind: "carryOut" });
  assert.equal(composerButton(planned, draft("Wait")).kind, "send");
  assert.equal(composerButton(planned, draft("", 1)).kind, "send");
  assert.deepEqual(composerButton({ ...planned, connected: false }, draft("")).reason, "connecting");
  for (const waits of [{ thread: "opening" }, { models: { state: "loading", reason: null } }, { setupBlock: "checking" }, { levelOff: true }] as const) assert.equal(composerButton({ ...planned, ...waits }, draft("")).kind, "send");
  assert.equal(composerButton({ ...READY, carryOn: "offered", levelOff: true }, draft("")).kind, "send", "nor is Continue");
  assert.equal(composerButton({ ...planned, turn: "running" }, draft("")).kind, "stop");
});

test("COMPOSER-SEND-01: Send is ready for a draft with text or a file, and off, with its reason, while the draft is empty, over the limit or its files upload", () => {
  assert.deepEqual(composerButton(READY, draft("Fix the offsets")), { kind: "send", mode: "send", state: "ready", reason: null });
  assert.deepEqual(composerButton(READY, draft("", 1)), { kind: "send", mode: "send", state: "ready", reason: null }, "a file alone can be sent");
  assert.deepEqual(composerButton(READY, draft("   \n ")), { kind: "send", mode: "send", state: "off", reason: "empty" });
  assert.deepEqual(composerButton(READY, draft("x".repeat(200_001))), { kind: "send", mode: "send", state: "off", reason: "too-long" });
  assert.equal(composerButton(READY, draft("x".repeat(200_000))).reason, null);
  assert.deepEqual(composerButton(READY, draft("Notes", 1, 1)), { kind: "send", mode: "send", state: "off", reason: "uploading" });
});

test("COMPOSER-SEND-01: Send waits for the connection first, then a send on its way, a setup being checked and the models, each with its reason", () => {
  const text = draft("Fix the offsets");
  assert.equal(composerButton({ ...READY, connected: false }, text).reason, "connecting");
  assert.deepEqual(composerButton({ ...READY, sending: true }, text), { kind: "send", mode: "send", state: "sending", reason: "sending" });
  assert.equal(composerButton({ ...READY, setupBlock: "checking" }, text).reason, "checking");
  assert.equal(composerButton({ ...READY, setupBlock: "unconfirmed" }, text).reason, "unconfirmed");
  assert.equal(composerButton({ ...READY, models: { state: "loading", reason: null } }, text).reason, "models-loading");
  assert.equal(composerButton({ ...READY, models: { state: "failed", reason: "401" } }, text).reason, "no-models");
  assert.equal(composerButton({ ...READY, models: { state: "empty", reason: null } }, text).reason, "no-models");
  assert.equal(composerButton({ ...READY, connected: false, models: { state: "failed", reason: "401" } }, draft("")).reason, "connecting", "the connection comes first");
});

test("COMPOSER-SEND-01, COMPOSER-PICKS-01: until its thread is read every press waits, a follow-up too, with a reason of its own, and a thread whose read failed says so; the connection still comes first, and Stop is Stop", () => {
  const text = draft("Then the docs");
  const opening = { ...READY, thread: "opening" as const };
  assert.deepEqual(composerButton(opening, text), { kind: "send", mode: "send", state: "off", reason: "opening" });
  // A queued follow-up starts a turn of its own at the access level it carries once the thread is idle, so it waits too.
  assert.deepEqual(composerButton({ ...opening, turn: "running" }, text), { kind: "send", mode: "queue", state: "off", reason: "opening" });
  assert.deepEqual(composerButton({ ...opening, turn: "stopping", followUpMode: "steer" }, text), { kind: "send", mode: "steer", state: "off", reason: "opening" });
  assert.deepEqual(composerButton({ ...READY, thread: "failed" }, text), { kind: "send", mode: "send", state: "off", reason: "open-failed" });
  assert.deepEqual(composerButton({ ...READY, thread: "failed", turn: "running" }, text), { kind: "send", mode: "queue", state: "off", reason: "open-failed" });
  assert.equal(composerButton({ ...opening, models: { state: "loading", reason: null } }, text).reason, "opening", "the thread's own reason, not the models'");
  assert.equal(composerButton({ ...opening, connected: false }, text).reason, "connecting");
  assert.equal(composerButton({ ...opening, setupBlock: "checking" }, text).reason, "checking");
  assert.equal(composerButton(opening, draft("")).reason, "empty");
  assert.deepEqual(composerButton({ ...opening, turn: "running" }, draft("")), { kind: "stop", stopping: false });
  assert.equal(sendReasonText("opening", 0, "Trebell Native", { state: "ready", reason: null }), "Opening the thread");
  assert.equal(sendReasonText("open-failed", 0, "Trebell Native", { state: "ready", reason: null }), "Could not open this thread.");
});

test("CONV-STOP-01: while a turn runs, or a send is on its way, and the draft is empty, the button is Stop, and Stopping once pressed or once the server says so", () => {
  assert.deepEqual(composerButton({ ...READY, turn: "running" }, draft("")), { kind: "stop", stopping: false });
  assert.deepEqual(composerButton({ ...READY, sending: true }, draft("")), { kind: "stop", stopping: false });
  assert.deepEqual(composerButton({ ...READY, turn: "running" }, draft(""), true), { kind: "stop", stopping: true });
  assert.deepEqual(composerButton({ ...READY, turn: "stopping" }, draft("")), { kind: "stop", stopping: true });
  assert.deepEqual(composerButton({ ...READY, turn: "running", connected: false }, draft("")), { kind: "stop", stopping: false }, "Stop shows while the connection is down");
});

test("COMPOSER-CONTINUE-01: behind a turn that was stopped or failed the empty composer's button is Continue, which gives way to a draft, a running turn, a lost connection and a thread still opening", () => {
  const stopped = { ...READY, carryOn: "offered" as const };
  assert.deepEqual(composerButton(stopped, draft("")), { kind: "continue", pressed: false });
  assert.deepEqual(composerButton({ ...stopped, carryOn: "pressed" }, draft("")), { kind: "continue", pressed: true });
  assert.deepEqual(composerButton(stopped, draft("And the docs")), { kind: "send", mode: "send", state: "ready", reason: null });
  assert.equal(composerButton(stopped, draft("", 1)).kind, "send", "a file is a message too");
  assert.equal(composerButton({ ...stopped, turn: "running" }, draft("")).kind, "stop");
  assert.equal(composerButton({ ...stopped, sending: true }, draft("")).kind, "stop");
  for (const [status, reason] of [[{ ...stopped, connected: false }, "connecting"], [{ ...stopped, thread: "opening" as const }, "empty"], [{ ...stopped, setupBlock: "checking" as const }, "empty"]] as const) assert.equal(composerButton(status, draft("")).reason, reason);
});

test("COMPOSER-FOLLOW-01's button: with a draft while the turn runs the button is Queue or Steer by the setting, and a follow-up needs no model list", () => {
  const text = draft("Then run the tests");
  assert.deepEqual(composerButton({ ...READY, turn: "running" }, text), { kind: "send", mode: "queue", state: "ready", reason: null });
  assert.deepEqual(composerButton({ ...READY, turn: "running", followUpMode: "steer" }, text), { kind: "send", mode: "steer", state: "ready", reason: null });
  assert.equal(composerButton({ ...READY, turn: "running", models: { state: "loading", reason: null } }, text).reason, null);
  assert.deepEqual(composerButton({ ...READY, turn: "running", sending: true }, text), { kind: "send", mode: "queue", state: "sending", reason: "sending" }, "a draft waits while this composer's send is on its way");
});

test("COMPOSER-FOLLOW-01 f: a message that starts with a command of the agent's is queued during a turn, whatever the setting says, as it runs as a turn of its own", () => {
  const listed = [{ name: "review", description: "" }, { name: "git/commit", description: "" }, { name: "Model", description: "" }] as unknown as HarnessCommands["listed"], harness = { plans: false, listed };
  for (const [text, command] of [["/review the parser", "review"], ["/Review", "review"], ["/git/commit now", "git/commit"], ["/usr/bin/env node", null], ["/model fast", null], ["Run /review", null], ["review", null], ["", null]] as const) assert.equal(agentCommandIn(text, harness), command, text);
  assert.equal(agentCommandIn("/review", undefined), null, "Trebell Native lists none");
  const text = { ...draft("/review the parser"), command: true };
  assert.deepEqual(composerButton({ ...READY, turn: "running", followUpMode: "steer" }, text), { kind: "send", mode: "queue", state: "ready", reason: null });
  assert.deepEqual(composerButton({ ...READY, followUpMode: "steer" }, text), { kind: "send", mode: "send", state: "ready", reason: null });
});

test("COMPOSER-FOLLOW-01: while a press is on its way the button keeps its word, Queue or Steer for a follow-up and Send for a message, off with its reason, whatever the turn or the setting does meanwhile", () => {
  const text = draft("And the docs");
  const queued = { ...READY, turn: "running" as const, sending: true, sendingMode: "queue" as const };
  assert.deepEqual(composerButton(queued, text), { kind: "send", mode: "queue", state: "sending", reason: "sending" });
  assert.deepEqual(composerButton({ ...queued, followUpMode: "steer" }, text), { kind: "send", mode: "queue", state: "sending", reason: "sending" }, "the setting changed meanwhile");
  assert.deepEqual(composerButton({ ...queued, turn: "none" }, text), { kind: "send", mode: "queue", state: "sending", reason: "sending" }, "the turn ended meanwhile");
  assert.deepEqual(composerButton({ ...READY, sending: true, sendingMode: "steer", turn: "running", followUpMode: "steer" }, text), { kind: "send", mode: "steer", state: "sending", reason: "sending" });
  assert.deepEqual(composerButton({ ...READY, sending: true, sendingMode: "send", turn: "running" }, text), { kind: "send", mode: "send", state: "sending", reason: "sending" }, "a turn started meanwhile");
  assert.deepEqual(composerButton({ ...READY, turn: "running", followUpMode: "steer" }, text), { kind: "send", mode: "steer", state: "ready", reason: null }, "once it has gone the word is the turn's and the setting's");
});

test("COMPOSER-SEND-01: each reason reads as strings.md words it", () => {
  const harness = "Trebell Native";
  const models = (state: "ready" | "loading" | "empty" | "failed") => ({ state, reason: null });
  assert.equal(sendReasonText("connecting", 0, harness, models("ready")), "Connecting to Trebell's server");
  assert.equal(sendReasonText("sending", 0, harness, models("ready")), "A message is being sent");
  assert.equal(sendReasonText("empty", 0, harness, models("ready")), "Type a message or attach a file to send");
  assert.equal(sendReasonText("too-long", 1, harness, models("ready")), "The message is 1 character over the limit of 200,000. Shorten it or attach it as a file.");
  assert.equal(sendReasonText("too-long", 1234, harness, models("ready")), "The message is 1,234 characters over the limit of 200,000. Shorten it or attach it as a file.");
  assert.equal(sendReasonText("uploading", 0, harness, models("ready")), "Waiting for the attached files to upload");
  assert.equal(sendReasonText("unconfirmed", 0, harness, models("ready")), "Could not confirm the active harness and provider.");
  assert.equal(sendReasonText("models-loading", 0, harness, models("loading")), "Loading the models");
  assert.equal(sendReasonText("no-models", 0, harness, models("empty")), "Trebell Native has no models to offer.");
  assert.equal(sendReasonText("no-models", 0, harness, models("failed")), "Could not load the models of Trebell Native.");
});

const counts = (inputTokens: number, totalTokens = inputTokens) => ({ totalTokens, inputTokens, cachedInputTokens: 0, cacheWriteInputTokens: 0, outputTokens: 0, reasoningOutputTokens: 0 });
const usage = (last: number, window: number | null, total: number): TokenUsage => ({ total: counts(total), last: counts(last), modelContextWindow: window, cost: null });

test("COMPOSER-CONTEXT-01 a: three model calls reading 40k, 45k and 49.1k against 272k read 15%, 17% and 18%, and the tooltip ends with the turn's total", () => {
  assert.deepEqual([40_000, 45_000, 49_100].map(last => contextReading(usage(last, 272_000, last))?.share), [15, 17, 18]);
  const reading = contextReading(usage(49_100, 272_000, 134_100));
  assert.ok(reading);
  assert.equal(contextShown(reading), "18%");
  assert.equal(contextTip(reading), "49.1k of 272k tokens in the last request, 134k in this turn so far");
});

test("COMPOSER-CONTEXT-01: with no window known the meter reads the tokens alone, and a thread with no reading has none", () => {
  const reading = contextReading(usage(49_100, null, 60_000));
  assert.ok(reading);
  assert.equal(reading.share, null);
  assert.equal(contextShown(reading), "49.1k");
  assert.equal(contextTip(reading), "49.1k tokens in the last request, 60.0k in this turn so far");
  assert.equal(contextReading(null), null);
  assert.equal(contextReading(usage(0, 272_000, 0)), null, "a call that read nothing is no reading");
  assert.equal(contextReading(usage(300_000, 272_000, 300_000))?.share, 100, "the share never reads past full");
});

test("COMPOSER-CONTEXT-01 e, USAGE-COUNT-01: the tooltip says what the turn and the thread cost, each only while it is known, about where prices tell it and at least where a turn has none", () => {
  const cost = (turn: number | null, thread: number | null, { about = true, noPrice = 0 } = {}) => contextCosts({ turn: { amount: turn, about }, thread: { amount: thread, about, noPrice } });
  assert.deepEqual(cost(0.42, 3.1), ["This turn cost about $0.42", "This thread cost about $3.10 so far"]);
  assert.deepEqual(cost(0.5, 1234.5, { about: false }), ["This turn cost $0.50", "This thread cost $1,234.50 so far"]);
  assert.deepEqual(cost(0.00114, 0.0023), ["This turn cost under $0.01", "This thread cost under $0.01 so far"]);
  assert.deepEqual(cost(null, 3.1, { noPrice: 2 }), ["This thread cost at least $3.10 so far"]);
  assert.deepEqual(cost(null, 0.004, { noPrice: 1 }), [], "less than a cent beside a turn nobody can price says nothing");
  assert.deepEqual([cost(null, null), cost(0, 0), contextCosts(null)], [[], [], []], "a cost nobody knows, and none, is never said as $0.00");
});
